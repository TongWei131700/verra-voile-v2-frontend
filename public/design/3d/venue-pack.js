// Only for the atelier GLB layout. PNG views precede geometry, aligned to four bytes.
export function layout(bytes) {
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
  if (view.getUint32(0,true)!==0x46546c67 || view.getUint32(8,true)!==bytes.length ||
      bytes.length>32*1024*1024) throw Error('Invalid scene size')
  const end = 20+view.getUint32(12,true)
  const gltf = JSON.parse(new TextDecoder().decode(bytes.subarray(20,end)))
  const count = gltf.images.length
  const slots = gltf.bufferViews.slice(0,count)
  const size = gltf.bufferViews[count].byteOffset
  if (!count || gltf.asset.generator!=='Verra Voile atelier' || size+end+8>bytes.length ||
      gltf.images.some((image,i)=>image.bufferView!==i || image.mimeType!=='image/png' ||
        slots[i].byteOffset+slots[i].byteLength>(slots[i+1]?.byteOffset ?? size)))
    throw Error('Unsupported scene layout')
  return {gltf, slots, offset:end+8, size}
}

// The exporter writes dense, independent unsigned triangle indices. Deltas wrap
// at the original bit width so gzip sees repeated triangle patterns without loss.
export function transformIndices(bytes,encode) {
  const {gltf,offset} = layout(bytes)
  const seen = new Set()
  for (const mesh of gltf.meshes) for (const {indices} of mesh.primitives) {
    const a = gltf.accessors[indices]
    const v = gltf.bufferViews[a.bufferView]
    const Type = a.componentType===5123 ? Uint16Array : Uint32Array
    if (a.type!=='SCALAR' || ![5123,5125].includes(a.componentType) || v.byteStride ||
        a.byteOffset || v.byteLength!==a.count*Type.BYTES_PER_ELEMENT) throw Error('Unsupported indices')
    if (seen.has(a.bufferView)) continue
    seen.add(a.bufferView)
    const values = new Type(bytes.buffer,bytes.byteOffset+offset+v.byteOffset,a.count)
    if (encode) for (let i=values.length-1;i>0;i--) values[i]-=values[i-1]
    else for (let i=1;i<values.length;i++) values[i]+=values[i-1]
  }
  return bytes
}

export const unpackModel = bytes => transformIndices(bytes,false)

export function writeHeader(bytes,{gltf,offset}) {
  const json = new TextEncoder().encode(JSON.stringify(gltf))
  if (json.length>offset-28) throw Error('Scene header overflow')
  bytes.set(json,20)
  bytes.fill(32,20+json.length,offset-8)
}

// Identical rooms use one length table + aligned PNG block. For partially
// shared sets, the room table addresses the shared and unique blocks as one.
export function restoreTextures(bytes,textures) {
  const info = layout(bytes)
  const {slots,offset,size} = info
  const grouped = Array.isArray(textures)
  const [shared,local] = grouped ? textures : [null,textures]
  const header = slots.length*(grouped ? 8 : 4)
  if (local.length<header || (!grouped && local.length!==header+size)) throw Error('Incomplete texture pack')
  const table = new DataView(local.buffer,local.byteOffset,header)
  const own = local.subarray(header)
  slots.forEach((slot,i)=>{
    const length = table.getUint32(i*(grouped ? 8 : 4),true)
    const allocated = (slots[i+1]?.byteOffset ?? size)-slot.byteOffset
    if (!length || Math.ceil(length/4)*4!==allocated) throw Error('Texture layout mismatch')
    slot.byteLength=length
    if (grouped) {
      const at = table.getUint32(8*i+4,true)
      const common = at<shared.length
      const source = common ? shared : own
      const start = common ? at : at-shared.length
      if (start%4 || start+allocated>source.length) throw Error('Invalid texture offset')
      bytes.set(source.subarray(start,start+allocated),offset+slot.byteOffset)
    }
  })
  writeHeader(bytes,info)
  if (!grouped) bytes.set(own,offset)
  return bytes
}
