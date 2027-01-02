// The import map redirects only the viewer entry. Keep its original material,
// colour, disposal and input handling, including the old two-GLB fallback.
import { importHall as original } from './imported-JOI4XUFK.js?original'
import { layout, unpackModel, restoreTextures } from './venue-pack.js'
export { setLighting } from './imported-JOI4XUFK.js?original'

const limit = 32*1024*1024
async function verify(bytes,url) {
  const hash = await crypto.subtle.digest('SHA-256',bytes)
  const hex = Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
  if (!url.split('/').pop().startsWith(hex+'.')) throw Error('Scene checksum mismatch')
}

async function readPack(url,compressed=false) {
  // Only immutable, content-addressed data uses this policy. Even a stale
  // browser cache entry is verified against its full digest before use.
  const reply = await fetch(url,{cache:'force-cache',signal:AbortSignal.timeout(60000)})
  if (!reply.ok || Number(reply.headers.get('content-length'))>limit) throw Error('Scene pack unavailable')
  const data = new Uint8Array(await reply.arrayBuffer())
  await verify(data,url)
  if (!compressed) return data
  const size = new DataView(data.buffer).getUint32(data.length-4,true)
  if (size>limit || size<28) throw Error('Invalid compressed scene size')
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
  const bytes = new Uint8Array(size)
  const reader = stream.getReader()
  let pos = 0
  try {
    while (true) {
      const {done,value} = await reader.read()
      if (done) break
      bytes.set(value,pos)
      pos+=value.length
    }
  } finally { reader.cancel().catch(()=>{}) }
  if (pos!==size) throw Error('Incomplete scene')
  return unpackModel(bytes)
}

async function show(swap,bytes) {
  const url = URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}))
  try { await swap(url) } finally { URL.revokeObjectURL(url) }
}

// Match the viewer's limits so constrained devices only parse light geometry.
function limited(canvas) {
  const gl = canvas.getContext('webgl2')
  const debug = gl.getExtension('WEBGL_debug_renderer_info')
  return navigator.connection?.saveData || navigator.deviceMemory<=2 || navigator.hardwareConcurrency<=2 ||
    gl.getParameter(gl.MAX_TEXTURE_SIZE)<4096 ||
    (debug && /swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)))
}

async function sharpen(hall,scene,bytes) {
  const {gltf,slots,offset} = layout(bytes)
  const textures = new Set()
  hall.root.traverse(node=>{
    if (!node.isMesh) return
    for (const material of [].concat(node.material)) {
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value)
    }
  })
  // Match GLTFLoader's PNG decoding. Decode all images before touching a live
  // material so a failed image leaves the entire preview usable.
  const images = new Map()
  for (const texture of textures) {
    const slot = slots[gltf.images.findIndex(image=>image.name===texture.name)]
    if (!slot || !texture.image) throw Error('Unexpected texture')
    if (images.has(texture.name)) continue
    const start = offset+slot.byteOffset
    const png = new Blob([bytes.subarray(start,start+slot.byteLength)],{type:'image/png'})
    images.set(texture.name,createImageBitmap(png,{premultiplyAlpha:'none',colorSpaceConversion:'none'}))
  }
  await Promise.all(images.values())
  for (const texture of textures) {
    const image = await images.get(texture.name)
    // Three caches immutable texture sizes. Release only the old GPU allocation.
    texture.dispose()
    texture.image = image
    texture.needsUpdate = true
  }
  const before = scene.onBeforeRender
  scene.onBeforeRender = (renderer,...args)=>{
    renderer.shadowMap.needsUpdate = true
    scene.onBeforeRender = before
    before.call(scene,renderer,...args)
  }
}

export function importHall(config,scene) {
  const hall = original(config,scene)
  const {packs,model:{levels}} = config
  if (!packs || !globalThis.DecompressionStream || !globalThis.crypto?.subtle) return hall
  const swap = hall.swap
  const canvas = document.getElementById('room')
  let preview
  async function refine(lite) {
    const bytes = preview
    preview = null
    const maps = lite && packs.liteTextures || packs.textures
    const textures = Array.isArray(maps) ? await Promise.all(maps.map(key=>readPack(key))) : await readPack(maps)
    restoreTextures(bytes,textures)
    await verify(bytes,lite ? levels.light : levels.standard)
    try { await sharpen(hall,scene,bytes) }
    catch { await show(swap,bytes) }
    canvas.dataset.transfer = lite ? 'lite' : 'complete'
  }
  hall.swap = async url=>{
    if (url===levels.light) {
      try {
        const lite = limited(canvas) || levels.light===levels.standard
        const bytes = await readPack(lite ? packs.lite : packs.base,true)
        await show(swap,bytes)
        preview = bytes
        // The viewer never requests a second model in its light-only mode.
        if (lite) hall.root.refineLight = ()=>refine(true)
        canvas.dataset.transfer = lite ? 'lite-base' : 'base'
        return
      } catch {
        console.warn('无法使用压缩场景，改用原模型')
      }
    } else if (preview && url===levels.standard) {
      return refine(false)
    }
    await swap(url)
  }
  return hall
}
