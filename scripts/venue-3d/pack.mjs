// Build alongside the original assets outside the web app. Do not publish here.
import { createHash } from 'node:crypto'
import { gzipSync, gunzipSync } from 'node:zlib'
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import sharp from 'sharp'
import { keys, sceneConfig } from '../../server/scenes/schema.ts'
import { inspectAsset } from '../../server/scenes/storage.ts'
import { venue } from './venue.mjs'
import { layout, writeHeader, transformIndices, unpackModel, restoreTextures } from '../../public/design/3d/venue-pack.js'

const compress = bytes=>gzipSync(transformIndices(bytes,true),{level:9})
async function split(model) {
  const bytes = Buffer.from(model)
  const info = layout(bytes)
  const {slots,offset,size} = info
  const header = Buffer.alloc(4*slots.length)
  const originals = bytes.subarray(offset,offset+size)
  slots.forEach((slot,i)=>header.writeUInt32LE(slot.byteLength,i*4))
  const textures = Buffer.concat([header,originals])
  for (const slot of slots) {
    const region = originals.subarray(slot.byteOffset,slot.byteOffset+slot.byteLength)
    const thumb = await sharp(region).resize(64,64,{fit:'inside',withoutEnlargement:true}).png().toBuffer()
    if (thumb.length>=region.length) continue
    region.fill(0)
    region.set(thumb)
    slot.byteLength = thumb.length
  }
  writeHeader(bytes,info)
  const packed = compress(bytes)
  const preview = unpackModel(gunzipSync(packed))
  if (!restoreTextures(preview,textures).equals(model)) throw Error('Lossless scene round trip failed')
  return {packed,textures}
}

export async function packModel(standard,light) {
  const {packed:base,textures} = await split(standard)
  const compact = await split(light)
  const packs = {base,textures,lite:compact.packed}
  if (!textures.equals(compact.textures)) packs.liteTextures=compact.textures
  return packs
}

const digest = bytes=>createHash('sha256').update(bytes).digest('hex')

function images(model,block) {
  const {slots,size} = layout(gunzipSync(model))
  const payload = block.subarray(4*slots.length)
  return slots.map(({byteOffset:start},i)=>{
    const bytes = payload.subarray(start,slots[i+1]?.byteOffset ?? size)
    const length = block.readUInt32LE(i*4)
    return {bytes,length,key:digest(bytes.subarray(0,length))}
  })
}

// The same PNG can have different names or slots. Cache by bytes, never by name.
// Keep one detail request if both rooms already use exactly the same block.
export function shareTextures(outside,inside) {
  if (outside.liteTextures || inside.liteTextures) {
    outside.liteTextures ??= outside.textures
    inside.liteTextures ??= inside.textures
  }
  for (const [level,key] of [['base','textures'],['lite','liteTextures']]) {
    if (!outside[key] || outside[key].equals(inside[key])) continue
    const rooms = [outside,inside].map(p=>images(p[level],p[key]))
    const other = new Set(rooms[1].map(image=>image.key))
    const offsets = new Map(), common = []
    let size = 0
    for (const image of rooms[0]) {
      if (other.has(image.key) && !offsets.has(image.key)) {
        offsets.set(image.key,size)
        common.push(image.bytes)
        size+=image.bytes.length
      }
    }
    if (!common.length) continue
    const shared = Buffer.concat(common)
    for (const [i,packs] of [outside,inside].entries()) {
      const table = Buffer.alloc(8*rooms[i].length)
      const own = [table]
      let pos = size
      rooms[i].forEach((image,j)=>{
        const at = offsets.get(image.key)
        table.writeUInt32LE(image.length,8*j)
        table.writeUInt32LE(at ?? pos,8*j+4)
        if (at===undefined) {
          own.push(image.bytes)
          pos+=image.bytes.length
        }
      })
      packs[key]=[shared,Buffer.concat(own)]
    }
  }
}

export async function packVenue(pair,dir,out) {
  if (pair.scope!==venue.scope) throw Error('Wrong venue')
  await mkdir(out,{recursive:true,mode:0o700})
  const save = (key,bytes)=>writeFile(join(out,key),bytes,{mode:0o600})
  const models = {}
  for (const space of ['exterior','interior']) {
    const config = sceneConfig.parse(pair[space])
    if (config.id!==venue.id+'-'+space || config.model.type!=='glb') throw Error('Unexpected model')
    delete config.model.stream
    const originals = new Map()
    for (const key of keys(config)) {
      const bytes = await readFile(join(dir,key))
      if (await inspectAsset(bytes,key.endsWith('.glb'))!==key) throw Error('Asset mismatch')
      originals.set(key,bytes)
      if (resolve(dir)!==resolve(out)) await save(key,bytes)
    }
    const {levels} = config.model
    const standard = originals.get(levels.standard), light = originals.get(levels.light)
    const packs = await packModel(standard,light)
    models[space]={standard,light,packs}
  }
  shareTextures(models.exterior.packs,models.interior.packs)
  const savePack = async bytes=>{
    const key = digest(bytes)+'.bin'
    await save(key,bytes)
    return key
  }
  for (const [space,{standard,light,packs}] of Object.entries(models)) {
    for (const [data,maps,target] of [[packs.base,packs.textures,standard],[packs.lite,packs.liteTextures??packs.textures,light]]) {
      const bytes = unpackModel(gunzipSync(data))
      await inspectAsset(bytes,true)
      if (!restoreTextures(bytes,maps).equals(target)) throw Error('Shared texture round trip failed')
    }
    const stream = {}
    for (const [name,bytes] of Object.entries(packs))
      stream[name] = Array.isArray(bytes) ? await Promise.all(bytes.map(savePack)) : await savePack(bytes)
    pair[space].model.stream = stream
    sceneConfig.parse(pair[space])
    const sizes = data=>[].concat(data).map(b=>b.length).join('+')
    console.log(space,'original',light.length,standard.length,'base',packs.base.length,
      'textures',sizes(packs.textures),'lite',packs.lite.length,
      'liteTextures',sizes(packs.liteTextures??packs.textures),'round trip OK')
  }
  await save('local-spaces.json',JSON.stringify(pair,null,2))
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  if (!process.argv[2]) throw Error('Specify an external output directory')
  const dir = join(homedir(),'Library','Application Support','VerraVoile','scene-objects')
  const pair = JSON.parse(await readFile(join(dir,venue.file),'utf8'))
  await packVenue(pair,dir,resolve(process.argv[2]))
}
