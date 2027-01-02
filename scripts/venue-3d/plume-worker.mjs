import {assemble as interior,atmosphere as indoors} from './plume-interior.mjs'
import {assemble as exterior,atmosphere as outdoors} from './plume-exterior.mjs'
import {geometryBatches,light} from './geometry.mjs'

// One worker per visit. Transfer the arrays, never a serialized or downloaded GLB.
export function buildRoom({inside=true}={}){
  const atmosphere=inside?indoors:outdoors
  if(inside)interior()
  else exterior()
  const {batches:groups,materials}=geometryBatches()
  const batches=[],buffers=[]
  function take(Type,values){
    const array=new Type(values)
    buffers.push(array.buffer)
    return array
  }
  for(const {name,placements,parts} of groups){
    const surfaces=[]
    for(const {key,p,n,c,uv,i} of parts.values()){
      if(!i.length)continue
      surfaces.push({key,position:take(Float32Array,p),normal:take(Float32Array,n),
        color:take(Uint8Array,c),uv:uv.length?take(Float32Array,uv):null,
        index:take(i.some(v=>v>65535)?Uint32Array:Uint16Array,i)})
    }
    batches.push({name,placements:placements.map(p=>p.map(v=>v.map(Math.fround))),surfaces})
  }
  return {room:{batches,materials,atmosphere,detail:light?'light':'standard'},buffers}
}
if(typeof self!=='undefined')self.onmessage=({data})=>{
  const {room,buffers}=buildRoom(data)
  self.postMessage(room,buffers)
}
