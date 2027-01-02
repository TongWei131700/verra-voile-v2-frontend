// Render the real player and cover views with the draft files before switching the local pointer.
import {venue} from './venue.mjs'
import {chromium} from 'playwright-core'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve,join,basename} from 'node:path'
import sharp from 'sharp'
import {inspectAsset} from '../../server/scenes/storage.ts'
const dir=resolve(process.argv[2]||venue.output)
const template=await readFile('server/scenes/player.html','utf8')
const browser=await chromium.launch({args:process.platform==='darwin'?['--use-angle=metal']:[]})
const pair={scope:venue.scope}
const read=async file=>JSON.parse(await readFile(join(dir,file),'utf8'))
const empty='data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='
const errors=[]
try{
  for(const space of process.argv.length>3?process.argv.slice(3):['exterior','interior']){
    if(!['exterior','interior'].includes(space))throw Error('Unknown space')
    const light=await read(space+'-light.json')
    const {key,camera,scope}=await read(space+'-standard.json')
    if(scope!==venue.scope || light.scope!==scope)throw Error('Mismatched venue bundles')
    if(JSON.stringify(light.camera)!==JSON.stringify(camera))throw Error('Inconsistent cameras')
    const levels={light:light.key,standard:key},covers=[]
    for(const file of Object.values(levels)){
      if(!/^[a-f0-9]{64}\.glb$/.test(file)||await inspectAsset(await readFile(join(dir,file)),true)!==file)throw Error('Bad GLB')
    }
    const config={id:venue.id+'-'+space,name:venue.name,label:venue[space]+' · 婚礼设计',
      description:'根据场地照片估算空间和布置，仅作设计参考。',fallbackLabel:'布置示意',covers,concepts:[],originals:[],
      model:{type:'glb',levels,background:'#4b5367',flowerMaterial:'Flowers'},camera}
    const page=await browser.newPage({viewport:{width:1440,height:810},reducedMotion:'reduce'})
    page.on('pageerror',e=>{console.error(e);errors.push(e)})
    page.on('console',msg=>{
      if(msg.type()==='error'||msg.text().includes('失败')){console.log(msg.text().slice(0,1350));errors.push(msg.text())}
    })
    const values={NAME:config.name,LABEL:config.label,DESCRIPTION:config.description,PHONE:empty,PORTRAIT:empty,WIDE:empty,
      LIGHTING:"await import('./local-atmosphere.js').then(m=>m.illuminate(M)),",
      CONFIG:JSON.stringify({...config,covers:[empty,empty,empty],concepts:[empty]})}
    const html=template.replace(/\{\{([A-Z]+)\}\}/g,(_,name)=>values[name]||'')
    await page.route('**/*',r=>{
      const file=basename(new URL(r.request().url()).pathname)
      if(file==='studio.html')return r.fulfill({body:html,contentType:'text/html'})
      if(Object.values(levels).includes(file))return r.fulfill({path:join(dir,file),contentType:'model/gltf-binary'})
      if(/^[\w.-]+\.(js|png|gif)$/.test(file))return r.fulfill({path:'public/design/3d/'+file})
      return r.abort()
    })
    await page.goto('http://localhost/design/3d/studio.html')
    const quality=venue.id==='plume'?'[data-quality=standard]':'[data-quality]'
    await page.locator('#room'+quality).waitFor({timeout:30000})
    await page.addStyleTag({content:'body>*:not(#room),body::before,body::after{visibility:hidden!important}#room{visibility:visible!important;filter:none!important}'})
    await page.waitForTimeout(1250)
    console.log(space,await page.locator('#room').getAttribute('data-quality'))
    for(const [w,h,name] of [[1440,810,'wide'],[660,880,'portrait'],[480,1024,'phone']]){
      await page.setViewportSize({width:w,height:h})
      await page.locator('[data-pose]').first().evaluate(b=>b.click())
      await page.waitForTimeout(350)
      const png=await page.screenshot({path:join(dir,space+'-'+name+'.png')})
      if((await sharp(png).stats()).channels[0].stdev<8)throw Error('Empty render')
      const img=await sharp(png).webp({quality:92}).toBuffer()
      const hash=await inspectAsset(img,false)
      await writeFile(join(dir,hash),img)
      covers.unshift(hash)
    }
    if(process.env.ALL_VIEWS){
      await page.setViewportSize({width:960,height:540})
      for(let i=1;i<=4;i++){
        await page.locator('[data-pose]').nth(i).evaluate(b=>b.click())
        await page.waitForTimeout(340)
        await page.screenshot({path:join(dir,space+'-'+i+'.png')})
      }
    }
    config.concepts=[covers[2]]
    pair[space]=config
    await page.close()
  }
} finally {await browser.close()}
if(errors.length)throw Error('Preview failed')
if(pair.exterior&&pair.interior)await writeFile(join(dir,'local-spaces.json'),JSON.stringify(pair,null,2))
