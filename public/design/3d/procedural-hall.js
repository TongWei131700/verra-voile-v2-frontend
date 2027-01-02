// La Plume, garden and banquet hall. Share Three, scene controls and light rigs with the existing player.
import { D as Texture, K as Object3D, N as Basic, O as Attribute, R as Geometry,
  S as Mesh, W as Group, da as InstancedMesh, pa as Standard } from './chunk-WG6QNOPC.js'
import {p as quality} from './chunk-IMO5Z4FW.js'
import {setLighting,importHall as originalHall} from './imported-JOI4XUFK.js?original'
import {catalogViewer} from './viewer-4bc1be2abda5.js'
import {illuminate} from './plume-dusk.js'
export {setLighting}

function detail(canvas) {
  const gl = canvas.getContext('webgl2')
  const debug = gl.getExtension('WEBGL_debug_renderer_info')
  const software = debug && /swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
  return !software && quality(navigator,gl.getParameter(gl.MAX_TEXTURE_SIZE)) ? 'standard' : 'light'
}

async function generate(program,level,signal) {
  const worker = new Worker(program.worker,{name:level,type:'module'})
  const room = new Promise((resolve,reject)=>{
    worker.onmessage = event=>resolve(event.data)
    worker.onerror = worker.onmessageerror = ()=>reject(Error('庄园建模失败'))
    signal.addEventListener('abort',()=>reject(signal.reason),{once:true})
  })
  async function decode(url,timeout) {
    const response = await fetch(url,{signal:timeout,cache:'force-cache'})
    if (!response.ok) throw Error('庄园材质加载失败')
    const blob = await response.blob()
    return createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'})
  }
  try {
    worker.postMessage({inside:program.inside})
    const textures = Object.entries(program[level]).map(async ([name,[first,full]])=>{
      const map = new Texture(await decode(first,signal))
      map.name = name
      map.colorSpace = 'srgb'
      map.flipY = false
      map.wrapS = map.wrapT = 1000 // RepeatWrapping
      map.needsUpdate = true
      return {map,full:full ? timeout=>decode(full,timeout) : null}
    })
    return await Promise.all([room,Promise.all(textures)])
  } finally { worker.terminate() }
}

function build({batches,materials,atmosphere,detail},images) {
  const group = new Group()
  group.userData = {atmosphere,detail}
  const maps = new Map(images.map(({map})=>[map.name,map])), cache = new Map()
  function material(key) {
    if (cache.has(key)) return cache.get(key)
    const [name,roughness,metalness=0,unlit,opacity,alphaTest] = materials[key]
    if (name && !maps.has(name)) throw Error('缺少庄园材质 '+name)
    const opts = {name:key,vertexColors:true,side:2,map:maps.get(name)??null}
    if (opacity) Object.assign(opts,{opacity,transparent:true,depthWrite:false})
    if (alphaTest) opts.alphaTest = alphaTest
    const mat = unlit ? new Basic(opts) : new Standard({...opts,roughness,metalness})
    cache.set(key,mat)
    return mat
  }
  const transform = new Object3D()
  for (const {name,placements,surfaces} of batches) {
    for (const {key,position,normal,color,uv,index} of surfaces) {
      const geometry = new Geometry()
      geometry.setAttribute('position',new Attribute(position,3))
      geometry.setAttribute('normal',new Attribute(normal,3))
      geometry.setAttribute('color',new Attribute(color,3,true))
      if (uv) geometry.setAttribute('uv',new Attribute(uv,2))
      geometry.setIndex(new Attribute(index,1))
      const mesh = placements.length ? new InstancedMesh(geometry,material(key),placements.length)
        : new Mesh(geometry,material(key))
      mesh.name = name+'_'+key
      placements.forEach(([p,q,s],i)=>{
        transform.position.fromArray(p)
        transform.quaternion.fromArray(q)
        transform.scale.fromArray(s)
        transform.updateMatrix()
        mesh.setMatrixAt(i,transform.matrix)
      })
      group.add(mesh)
    }
  }
  return {group,cache}
}

// Only opaque surface detail changes. No camera reset, mesh swap or canvas resize.
async function refine(images,paint) {
  const signal = AbortSignal.timeout(30000)
  const updates = await Promise.all(images.filter(item=>item.full).map(async ({map,full})=>{
    const image = await full(signal)
    if (image.width!==map.image.width || image.height!==map.image.height) throw Error('贴图尺寸不符')
    return {image,map}
  }))
  for (const {map,image} of updates) {
    map.image.close()
    map.image = image
    map.needsUpdate = true
  }
  paint()
  performance.mark('plume:full')
}

export function importHall(config,scene) {
  const fallback = originalHall(config,scene)
  const {root,tint:adjustTint} = fallback
  let imported = false
  const canvas = document.getElementById('room')
  // The editor sends its neutral defaults during startup, after our dusk setup.
  function tint(value) {
    if (canvas.getAttribute('aria-busy')==='false') adjustTint(value)
  }
  root.name = config.name
  let flowers, original
  function style(index) {
    if (imported) return fallback.style(index)
    if (!flowers) return
    if (index) flowers.color.set([null,16746929,16763778,15525631][index])
    else flowers.color.copy(original)
  }
  async function swap() {
    // The viewer can resize its drawing buffer after startup. Never rebuild the hall for that.
    if (root.children.length) return
    const level = detail(canvas)
    let images
    try {
      const signal = AbortSignal.timeout(15000)
      const [room,maps] = await generate(config.procedural,level,signal)
      if (room.detail!==level) throw Error('画质档位不符')
      const {group,cache} = build(room,maps)
      flowers = cache.get(config.model.flowerMaterial)
      original = flowers?.color.clone()
      images = maps
      root.add(group)
    } catch {
      // First-frame recovery only. Load one original matching this device, behind the cover.
      await fallback.swap(config.model.levels[level])
      imported = true
    }
    // At fractional DPR the shadow pass can round a light viewport one pixel
    // past its physical canvas. Keep the edges aligned when the user drags.
    if (level==='light') {
      const before = scene.onBeforeRender
      scene.onBeforeRender = function(renderer,...args) {
        before.call(this,renderer,...args)
        const ratio = renderer.getPixelRatio()
        renderer.setViewport(0,0,canvas.width/ratio,canvas.height/ratio)
      }
    }
    // Prepare billboards, dusk shaders and the shadow pass before the first render.
    illuminate({...catalogViewer(),ready:Promise.resolve()})
    canvas.dataset.transfer = (imported ? 'original-' : 'procedural-')+level
    root.present = async ()=>{
      // A resize clears the canvas. A GPU fence can postpone the next draw for several frames.
      const {paint} = catalogViewer()
      if (level==='standard') await new Promise(resolve=>{
        const after = scene.onAfterRender
        scene.onAfterRender = function(...args) {
          scene.onAfterRender = after
          after.apply(this,args)
          resolve()
        }
        paint()
      })
      performance.mark('plume:visible')
      delete root.present
      if (images) refine(images,paint).catch(()=>console.warn('保留庄园首帧材质'))
    }
  }
  return {root,style,tint,swap}
}
