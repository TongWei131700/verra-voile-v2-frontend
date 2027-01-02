// Exercise the real local player with an intentionally stalled detail response.
// Run with VENUE set to the installed pair. No application writes.
import {venue} from './venue.mjs'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { chromium } from 'playwright-core'
import sharp from 'sharp'

const out = resolve(process.argv[2]||'.generated/venue-3d/progressive-review')
await mkdir(out,{recursive:true})
const url = 'http://127.0.0.1:3000/design?category=venue&venue='+venue.scope
const browser = await chromium.launch({args:process.platform==='darwin'?['--use-angle=metal']:[]})
const errors = []
const touch = process.env.TOUCH==='1'
const phone = {viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}
// Playwright's touchscreen helper only supports taps. Send a held contact to
// this isolated Chromium test page to cover a drag spanning texture upload.
async function pointer(page) {
  if (!touch) {
    return {
      start:async()=>{await page.mouse.move(485,385);await page.mouse.down()},
      drag:()=>page.mouse.move(735,390,{steps:14}),
      end:async()=>{await page.mouse.move(850,390,{steps:8});await page.mouse.up()}
    }
  }
  const session = await page.context().newCDPSession(page)
  const send = (type,x)=>session.send('Input.dispatchTouchEvent',{
    type,touchPoints:x==null?[]:[{x,y:408,id:1}]
  })
  return {
    start:()=>send('touchStart',116),
    drag:async()=>{for(let x=126;x<=256;x+=10)await send('touchMove',x)},
    end:async()=>{for(let x=266;x<=336;x+=10)await send('touchMove',x);await send('touchEnd')}
  }
}
async function open(options={},setup) {
  const page = await browser.newPage({viewport:{width:1200,height:760},reducedMotion:'reduce',...options})
  page.setDefaultTimeout(12000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',msg=>{
    if (/GL_INVALID|INVALID_OPERATION|WebGLProgram|shader error|灯光加载失败/.test(msg.text())) errors.push(msg.text())
    if (msg.type()==='warning') console.log('warning',msg.text().slice(0,140))
  })
  if (setup) await setup(page)
  await page.goto(url,{waitUntil:'domcontentloaded'})
  const f = page.frameLocator('iframe').first()
  const room = f.locator('#room[aria-busy=false]')
  await room.waitFor()
  return {page,f,room}
}
async function snapshot(room,name) {
  const bytes = await room.page().screenshot({path:join(out,name+'.png')})
  return sharp(bytes).resize(64,40,{fit:'fill'}).greyscale().raw().toBuffer()
}
function distance(a,b) {
  return a.reduce((sum,v,i)=>sum+Math.abs(v-b[i]),0)/a.length
}
async function report(room) {
  const result = await room.evaluate(c=>{
    const resources = performance.getEntriesByType('resource')
    const packs = resources.filter(x=>x.name.endsWith('.bin'))
    return {stage:c.dataset.transfer,glbs:resources.filter(x=>x.name.endsWith('.glb')).length,
      expected:1+[].concat((p=>c.dataset.transfer==='lite'&&p.liteTextures||p.textures)(
        JSON.parse(document.getElementById('venue-config').textContent).packs)).length,
      packs:packs.map(r=>[r.name.split('/').pop().slice(0,10),r.transferSize,r.encodedBodySize]),
      marks:performance.getEntriesByType('mark').filter(x=>x.name.startsWith('venue:')).map(x=>[x.name,Math.round(x.startTime)])}
  })
  console.log(JSON.stringify(result))
  return result
}
try {
  for (const space of ['exterior','interior']) {
    let release
    const gate = new Promise(resolve=>{release=resolve})
    const {page,room,f} = await open(touch?phone:{},p=>p.route('**/*.bin',async route=>{
      const frame = route.request().frame()
      const hold = await frame.evaluate(space=>{
        const config = JSON.parse(document.getElementById('venue-config').textContent)
        return config.id.endsWith(space) && config.packs.textures
      },space)
      if (hold && [].concat(hold).some(url=>route.request().url().endsWith(url))) await gate
      await route.continue()
    }))
    if(space==='interior'){
      await f.locator('#room[data-quality=standard]').waitFor()
      await f.locator('[data-space=interior]').click()
      await f.locator('[data-space=interior][aria-pressed=true]').waitFor()
    }
    await room.waitFor()
    await report(room)
    assert.equal(await room.getAttribute('data-transfer'),'base')
    const pose = f.locator('[data-pose="0"]')
    await pose.click()
    await page.waitForTimeout(550)
    const first = await snapshot(room,space+'-start')
    const gesture = await pointer(page)
    await gesture.start()
    await gesture.drag()
    await page.waitForTimeout(520)
    const moved = await snapshot(room,space+'-drag')
    assert.equal(await pose.getAttribute('aria-pressed'),'false')
    assert.equal(await room.getAttribute('data-quality'),'light')
    release()
    await f.locator('#room[data-transfer=complete][data-quality=standard]').waitFor()
    await page.waitForTimeout(480)
    const ready = await snapshot(room,space+'-ready')
    const delta = distance(first,moved), upgrade = distance(moved,ready)
    console.log(space,'drag delta',delta,'upgrade delta',upgrade)
    assert.ok(delta>8 && upgrade<delta/2,'Camera changed on upgrade or did not move')
    await gesture.end()
    await page.waitForTimeout(420)
    assert.ok(distance(ready,await snapshot(room,space+'-continue'))>6)
    assert.equal(await f.locator('#tour').getAttribute('aria-label'),'自动漫游')
    const result = await report(room)
    assert.equal(result.glbs,0)
    assert.equal(result.packs.length,result.expected)
    await page.close()
  }
  // Route interception disables HTTP cache. Verify actual cache reuse separately.
  const {page,f,room} = await open(phone)
  let shared
  for (const space of ['exterior','interior','exterior']) {
    if (shared) await f.locator('[data-space='+space+']').click()
    await f.locator('[data-space='+space+'][aria-pressed=true]').waitFor()
    await f.locator('#room[data-transfer=complete]').waitFor()
    const result = await report(room)
    assert.equal(result.glbs,0)
    assert.equal(result.packs.length,result.expected)
    const maps = result.packs.slice(1)
    if (shared) {
      const reused = maps.filter(([id])=>shared.has(id))
      assert.ok(reused.length && reused.every(([,size])=>size===0),'Shared PNG bytes transferred twice')
      if(space==='exterior')assert.ok(result.packs.every(([,size])=>size===0))
    } else {
      shared = new Set(maps.map(([id])=>id))
      assert.ok(maps.every(([,size])=>size>0))
    }
  }
  await page.close()
  for (const mode of ['lite','broken-base','broken-textures','legacy']) {
    let requests = 0
    const {page,f,room} = await open({},async p=>{
      if(mode==='lite')await p.addInitScript(()=>Object.defineProperty(navigator,'deviceMemory',{value:2}))
      if(mode==='legacy')await p.addInitScript(()=>Object.defineProperty(window,'DecompressionStream',{value:undefined}))
      if(mode.startsWith('broken'))await p.route('**/*.bin',route=>{
        if (++requests===(mode==='broken-base'?1:2))return route.fulfill({body:'bad bytes'})
        return route.continue()
      })
    })
    if(mode==='legacy'||mode==='broken-base')await f.locator('#room[data-quality=standard]').waitFor()
    else if(mode==='lite')await f.locator('#room[data-transfer=lite]').waitFor()
    else await page.waitForTimeout(800)
    const result = await report(room)
    if(mode==='lite'||mode==='broken-textures'){
      assert.equal(result.stage,mode==='lite'?'lite':'base')
      assert.equal(result.glbs,0)
      assert.equal(result.packs.length,result.expected)
      if(mode==='broken-textures')assert.equal(requests,result.expected)
      if(mode==='lite'){
        assert.equal(await room.getAttribute('data-quality'),'light')
        await f.locator('[data-space=interior]').click()
        await f.locator('[data-space=interior][aria-pressed=true]').waitFor()
        await f.locator('#room[data-transfer=lite]').waitFor()
        const next = await report(room)
        const reused = next.packs.filter(([id])=>result.packs.some(([first])=>first===id))
        assert.ok(reused.length && reused.every(([,size])=>size===0))
        assert.equal(next.glbs,0)
      }
    }else assert.equal(result.glbs,2)
    await f.locator('[data-pose="2"]').click()
    assert.equal(await f.locator('[data-pose="2"]').getAttribute('aria-pressed'),'true')
    console.log(mode,'OK')
    await page.close()
  }
  assert.deepEqual(errors,[])
} finally { await browser.close() }
