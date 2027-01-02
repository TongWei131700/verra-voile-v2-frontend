// Run in the actual web-app root with Node 24. Output is independent of the live manifest.
import {venue} from './venue.mjs'
import {writeFile,mkdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {inspectAsset} from '../../server/scenes/storage.ts'
import {encode,light} from './geometry.mjs'
const dir=resolve(process.argv[2]||venue.output)
await mkdir(dir,{recursive:true})
const level=light?'light':'standard'
for(const space of process.argv.length>3?process.argv.slice(3):['exterior','interior']){
  if(!['exterior','interior'].includes(space))throw Error('Unknown space')
  const {assemble,camera,atmosphere,surfaceMaps}=await import('./'+venue.prefix+space+'.mjs')
  const [left,right,near,far]=venue.shotBounds?.[space]??camera.bounds
  const [back,,,extra]=camera.portrait
  const first=camera.views[0].slice(1)
  const phone=[...first]
  phone[2]+=back+extra
  for(const [x,,z] of [...camera.views.map(v=>v.slice(1)),...camera.tour,phone]){
    if(x<left||x>right||z<near||z>far)throw Error('Camera outside scene bounds: '+[x,z])
  }
  assemble()
  const data=await encode(space==='interior',atmosphere,surfaceMaps)
  const key=await inspectAsset(data,true)
  await writeFile(join(dir,key),data)
  await writeFile(join(dir,space+'-'+level+'.json'),JSON.stringify({key,camera,scope:venue.scope},null,2))
  console.log(space,level,data.length,key)
}
