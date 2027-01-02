// Install an already previewed bundle in local disk storage, atomically and without publishing.
import {venue} from './venue.mjs'
import {readFile,writeFile,mkdir,rename} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {homedir} from 'node:os'
import {randomUUID} from 'node:crypto'
import {sceneConfig,keys} from '../../server/scenes/schema.ts'
import {inspectAsset,checkPack} from '../../server/scenes/storage.ts'
const source=resolve(process.argv[2]||venue.output)
const dir=join(homedir(),'Library','Application Support','VerraVoile','scene-objects')
const load=async path=>JSON.parse(await readFile(path,'utf8'))
const target=join(dir,venue.file),pair=await load(join(source,'local-spaces.json'))
const backup=await readFile(target,'utf8').catch(e=>{if(e.code!=='ENOENT')throw e})
if(pair.scope!==venue.scope||(backup&&JSON.parse(backup).scope!==pair.scope))throw Error('Wrong venue')
await mkdir(dir,{recursive:true})
for(const space of ['exterior','interior']){
  const config=sceneConfig.parse(pair[space])
  if(config.id!==venue.id+'-'+space||config.model.type!=='glb')throw Error('Wrong space')
  for(const key of keys(config)){
    if(!/^[a-f0-9]{64}\.(webp|glb|bin)$/.test(key))throw Error('Unexpected asset')
    const bytes=await readFile(join(source,key))
    if(key.endsWith('.bin'))checkPack(bytes,key)
    else if(key!==await inspectAsset(bytes,key.endsWith('.glb')))throw Error('Inconsistent content')
    await writeFile(join(dir,key),bytes,{flag:'wx',mode:0o600}).catch(async e=>{
      if(e.code!=='EEXIST'||!(await readFile(join(dir,key))).equals(bytes))throw e
    })
  }
}
const token=randomUUID()
if(backup){
  const previous=join(dir,'.local-spaces-'+token+'.json')
  await writeFile(previous,backup,{flag:'wx',mode:0o600})
  console.log('Previous selection:',previous)
}
const next=join(dir,'.draft-'+token)
await writeFile(next,JSON.stringify(pair,null,2),{flag:'wx',mode:0o600})
await rename(next,target)
console.log('Local only:',pair.scope)
