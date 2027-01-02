// Run against the local design page. Only interact with the viewer, no saves or API writes.
import {venue} from './venue.mjs'
import {chromium} from 'playwright-core'
import {mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'
const out=resolve(process.argv[2]||venue.output)
const terrace=venue.id==='pascalette'
const study=terrace && ['day','dusk','night'].includes(process.env.LIGHTING)
async function checkLighting(room,space){
  if(!terrace)return
  // The first frame is interactive before the asynchronously imported lighting is ready.
  await room.and(room.page().frameLocator('iframe').first().locator('[aria-busy=false]')).waitFor()
  const lamps=await room.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('pascalette-night.js')))
  assert.equal(lamps,space==='exterior'&&process.env.LIGHTING!=='day','Unexpected terrace lighting on '+space)
}
const url='http://localhost:3000/design?category=venue&venue='+venue.scope+(study?'&lighting='+process.env.LIGHTING:'')
await mkdir(out,{recursive:true})
const browser=await chromium.launch({args:process.platform==='darwin'?['--use-angle=metal']:[]})
const errors=[]
try{
  for(const [width,height,mode] of [[1440,810,'desktop'],[390,844,'mobile']]){
    const desktop=mode==='desktop'
    const page=await browser.newPage({viewport:{width,height},isMobile:!desktop,hasTouch:!desktop,
      deviceScaleFactor:desktop?1:2,reducedMotion:desktop?'no-preference':'reduce'})
    page.setDefaultTimeout(16000)
    page.on('pageerror',e=>{console.log(e);errors.push(e.message)})
    page.on('console',m=>{if(/GL_INVALID|INVALID_OPERATION|WebGLProgram|shader error|灯光加载失败|精细模型未载入/i.test(m.text()))errors.push(m.text())})
    await page.goto(url,{waitUntil:'domcontentloaded'})
    const f=page.frameLocator('iframe').first()
    const button=space=>f.locator('[data-space="'+space+'"]')
    for(const space of ['exterior','interior']){
      if(space==='interior')await button(space).click()
      await f.locator('[data-space="'+space+'"][aria-pressed="true"]').waitFor()
      const room=f.locator('#room[data-quality]')
      await room.waitFor()
      if(desktop){
        await f.locator('#tour[aria-label="暂停漫游"]').waitFor()
        await f.locator('#tour').click()
        await f.locator('[data-pose]').first().click()
        if(terrace)await page.waitForTimeout(1380)
      }else{
        await page.waitForTimeout(1250)
        assert.equal(await f.locator('#tour').getAttribute('aria-label'),'自动漫游')
      }
      const info=await room.evaluate(c=>{
        const gl=c.getContext('webgl2'),m=gl.getExtension('WEBGL_debug_renderer_info')
        return {quality:c.dataset.quality,renderer:m?gl.getParameter(m.UNMASKED_RENDERER_WEBGL):'webgl2',
        marks:performance.getEntriesByType('mark').filter(x=>x.name.startsWith('venue:')).map(x=>[x.name,Math.round(x.startTime)])}
      })
      console.log(mode,space,info)
      await checkLighting(room,space)
      const rects=await Promise.all(['.brand','#spaces','#rail','#dock'].map(s=>f.locator(s).boundingBox()))
      assert.ok(rects.every(r=>r&&r.x>=-1&&r.y>=-1&&r.x+r.width<=width+1&&r.y+r.height<=height+1))
      assert.ok(rects[0].x+rects[0].width<=rects[1].x&&rects[1].y+rects[1].height<=rects[2].y)
      await page.screenshot({path:join(out,space+'-'+mode+'.png')})
      if(!desktop){
        await page.setViewportSize({width:320,height})
        const singleLine=await f.locator('h1').evaluate(title=>{
          const range=document.createRange()
          range.selectNodeContents(title)
          return new Set([...range.getClientRects()].map(r=>r.top)).size===1
        })
        assert.ok(singleLine,'The venue title must fit next to the space controls')
        await page.setViewportSize({width,height})
      }
      const buttons=f.locator('[data-pose]')
      assert.equal(await buttons.count(),5)
      for(const i of [1,2,3,4,0]){
        await buttons.nth(i).click()
        assert.equal(await buttons.nth(i).getAttribute('aria-pressed'),'true')
        await page.waitForTimeout(desktop||terrace?1360:195)
        await page.screenshot({path:join(out,space+(desktop?'-view':'-mobile-view')+i+'.png')})
      }
      if(desktop){
        await f.locator('#tour').click()
        await f.locator('#tour[aria-label="暂停漫游"]').waitFor()
        await page.waitForTimeout(2200)
        const fps=await room.evaluate(async canvas=>{
          const gl=canvas.getContext('webgl2'),orig=gl.fenceSync
          let frames=0
          gl.fenceSync=function(...args){frames++;return orig.apply(this,args)}
          const start=performance.now()
          await new Promise(r=>setTimeout(r,2800))
          gl.fenceSync=orig
          return Math.round(frames*1000/(performance.now()-start))
        })
        console.log(space,'tour fps',fps)
        await f.locator('#tour').click()
        await f.locator('#tour[aria-label="自动漫游"]').waitFor()
      }
      await f.locator('#startDesign').click()
      await f.locator('#dock:not(.collapsed)').waitFor()
      if(desktop){
        console.log('Design controls',await f.locator('#quickList button').evaluateAll(items=>items.slice(0,4).map(b=>b.innerText)))
        await page.screenshot({path:join(out,space+'-design.png')})
        // The carousel slides continuously. Use the keyboard to activate the named preset.
        const rose=f.locator('#quickList button').filter({hasText:'粉霞暮色'}).first()
        await rose.press('Enter')
        assert.equal(await rose.getAttribute('aria-pressed'),'true')
        await page.waitForTimeout(500)
        assert.equal(await room.evaluate(c=>c.style.filter),'brightness(78%)')
        await page.screenshot({path:join(out,space+'-rose.png')})
        await rose.press('Enter')
      }
      await f.locator('#fold').click()
      await f.locator('#dock.collapsed').waitFor()
      assert.equal(page.url(),url)
    }
    await button('exterior').click()
    await f.locator('[data-space="exterior"][aria-pressed="true"]').waitFor()
    await f.locator('#room[data-quality]').waitFor()
    await checkLighting(f.locator('#room'),'exterior')
    await f.locator('#openVenue').click()
    await page.getByText(venue.name,{exact:true}).first().waitFor()
    console.log(mode,'round trip and detail ok')
    await page.close()
  }
  // Force the existing low-memory path without changing files or browser preferences.
  const compact=await browser.newPage({viewport:{width:900,height:560},reducedMotion:'reduce'})
  compact.on('pageerror',e=>errors.push(e.message))
  await compact.addInitScript(()=>Object.defineProperty(navigator,'deviceMemory',{value:2}))
  await compact.goto(url,{waitUntil:'domcontentloaded'})
  const f=compact.frameLocator('iframe').first()
  for(const space of ['exterior','interior']){
    if(space==='interior')await f.locator('[data-space=interior]').click()
    await f.locator('[data-space="'+space+'"][aria-pressed=true]').waitFor()
    await f.locator('#room[data-quality]').waitFor()
    await compact.waitForTimeout(920)
    await checkLighting(f.locator('#room'),space)
    assert.equal(await f.locator('#room').getAttribute('data-quality'),'light')
    await compact.screenshot({path:join(out,space+'-light.png')})
    console.log(space,'light ok')
  }
  await f.locator('#returnToApp').click()
  await compact.waitForURL(target=>target.pathname!=='/design',{timeout:5000})
  console.log('Returned to',new URL(compact.url()).pathname)
  assert.deepEqual(errors,[])
}finally{await browser.close()}
