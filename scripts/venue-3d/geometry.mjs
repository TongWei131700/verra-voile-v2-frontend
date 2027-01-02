// Metric, Y-up coordinates. Pack repeated floral/furniture parts as GPU instances.
// Each material is a single draw per template. No external buffers or texture URLs.
export const pi=Math.PI, tau=2*pi, {sin,cos,sqrt,abs}=Math
export const light=process.env.MESH_DETAIL==='light'
export const add=(a,b)=>a.map((x,i)=>x+b[i]), sub=(a,b)=>a.map((x,i)=>x-b[i])
export const mul=(a,f)=>a.map(x=>x*f), unit=a=>mul(a,1/(Math.hypot(...a)||1))
export const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
export const mix=(a,b,f)=>add(a,mul(sub(b,a),f))
let seed, batches, current, origin, angle, materials
export function start(inside, palette={}){
  materials={...defaults,...palette}
  seed=inside?1827:1224
  batches=new Map()
  current=group('Building')
  origin=[0,0,0];angle=0
}
export const rand=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
export const pick=a=>a[Math.floor(rand()*a.length)]
const rgb=c=>Array.isArray(c)?c:[c>>16,(c>>8)&255,c&255].map(t=>(t/255)**2.2)
export const tint=(c,v)=>mul(rgb(c),v)
const rotate=([x,y,z])=>[cos(angle)*x+sin(angle)*z,y,cos(angle)*z-sin(angle)*x]
const pos=p=>add(origin,rotate(p))
function group(name){
  const g={name,parts:new Map(),placements:[]}
  batches.set(name,g)
  return g
}
export function at(x,y,z,a,fn){
  const prev=origin,old=angle
  origin=pos([x,y,z]);angle+=a
  fn()
  origin=prev;angle=old
}
export function instance(name,x,y,z,a,size,build){
  if(!batches.has(name)){
    const prev=current,save=origin,old=angle,rng=seed
    current=group(name);origin=[0,0,0];angle=0
    build()
    current=prev;origin=save;angle=old;seed=rng
  }
  batches.get(name).placements.push([pos([x,y,z]),[0,sin((a+angle)/2),0,cos((a+angle)/2)],Array.isArray(size)?size:[size,size,size]])
}
const defaults={
  Masonry:['fieldstone',.97], Limestone:['lime',.94], Drape:['linen',.81], ReflectedPane:['grille',.19,.18],
  Plaster:['lime',.89], Pine:['needles',.96], Riviera:['morning',1,0,true], Gravel:['terrazzo',.93],
  Ash:['oak',.65], Rattan:['oak',.81], Porcelain:[null,.28], HallTile:['lime',.49],
  Stone:['lime',.91], Flowers:[null,.78], Light:[null,1,0,true], Backdrop:[null,1,0,true],
  Grass:['grass',.97], Brass:[null,.23,.62], Timber:['oak',.45,.07],
  Satin:['linen',.54], Glass:[null,.12,.25], Leaf:[null,.86], Crystal:[null,.1,.32,false,.72],
  Runner:['marble',.25,.12], Floor:['oak',.38], Velvet:['linen',.88], Candle:[null,.42],
  Luminous:[null,1,0,true], Flare:['halo',1,0,true,.98], Sky:['dusk',1,0,true],
  Pollen:[null,1,0,true], Veil:['linen',.64,0,false,.76], Window:['glass',.2,.06],
}
function part(k){
  const key=typeof k==='number'?['Stone','Flowers','Light','Backdrop'][k]:k
  if(!materials[key])throw Error('Unknown material '+k)
  if(!current.parts.has(key))current.parts.set(key,{key,p:[],n:[],c:[],uv:[],i:[]})
  return current.parts.get(key)
}
function vertex(m,p,n,c,u,v){
  m.p.push(...pos(p));m.n.push(...rotate(n))
  m.c.push(...rgb(c).map(x=>Math.max(0,Math.min(255,Math.round(x*255)))))
  if(materials[m.key][0])m.uv.push(u,v)
}
export function quad(a,b,c,d,col,k=0,uv){
  const m=part(k),j=m.p.length/3,n=unit(cross(sub(b,a),sub(c,a)))
  if(!Math.hypot(...n))return
  const cs=Array.isArray(col)&&col.length===4?col:[col,col,col,col]
  for(const [i,p] of [a,b,c,d].entries()){
    const map=uv?.[i]||[abs(n[0])>.7?p[2]:p[0],abs(n[1])>.7?p[2]:-p[1]]
    vertex(m,p,n,cs[i],...map)
  }
  m.i.push(j,j+1,j+2)
  if(d!==c&&Math.hypot(...sub(d,c))>1e-8&&Math.hypot(...sub(d,a))>1e-8)m.i.push(j,j+2,j+3)
}
export function box(x,y,z,w,h,d,c,k=0,rz=0){
  const f=(a,b,l)=>[x+cos(rz)*a*w*.5-sin(rz)*b*h*.5,y+sin(rz)*a*w*.5+cos(rz)*b*h*.5,z+l*d*.5]
  for(const s of [-1,1]){
    quad(f(-s,-1,s),f(s,-1,s),f(s,1,s),f(-s,1,s),c,k)
    quad(f(s,-1,s),f(s,-1,-s),f(s,1,-s),f(s,1,s),c,k)
    quad(f(-1,s,s),f(1,s,s),f(1,s,-s),f(-1,s,-s),c,k)
  }
}
export function rod(a,b,r,c,k=0,ratio=1,n=7){
  const axis=unit(sub(b,a)),u=unit(cross(axis,abs(axis[2])<.8?[0,0,1]:[1,0,0])),v=cross(axis,u)
  if(Math.hypot(...axis)===0)return
  const m=part(k),j=m.p.length/3
  for(let i=0;i<=n;i++){
    const t=i/n*tau,dir=add(mul(u,cos(t)),mul(v,sin(t)))
    const l=j+i*2
    vertex(m,add(a,mul(dir,r)),dir,c,i/n,0)
    vertex(m,add(b,mul(dir,r*ratio)),dir,c,i/n,1)
    if(i<n)m.i.push(l,l+2,l+1,l+2,l+3,l+1)
    if(n<20&&i>=2&&i<n)m.i.push(j,l,l-2,j+1,l-1,l+1)
  }
  // Give broad stone platforms their own horizontal normals and planar UVs.
  if(n>=20){
    const base=m.p.length/3
    for(let i=0;i<n;i++){
      const t=i/n*tau,dir=add(mul(u,cos(t)),mul(v,sin(t)))
      vertex(m,add(a,mul(dir,r)),mul(axis,-1),c,r*cos(t),r*sin(t))
      vertex(m,add(b,mul(dir,r*ratio)),axis,c,r*cos(t),r*sin(t))
      const l=base+i*2
      if(i>=2)m.i.push(base,l,l-2,base+1,l-1,l+1)
    }
  }
}
export const pillar=(x,y,z,r,h,c,k,ratio,n)=>rod([x,y,z],[x,y+h,z],r,c,k,ratio,n||12)
export function curve(fn,n,r,c,k='Brass',sides=6){
  let p=fn(0)
  for(let i=1;i<=n;i++){const q=fn(i/n);rod(p,q,r,c,k,1,sides);p=q}
}
export function blob(x,y,z,w,h,d,col,k=0,s=0){
  const m=part(k),base=m.p.length/3
  if((light&&s===0)||k===3||k==='Pollen'){
    const points=[[w,0,0],[0,0,d],[-w,0,0],[0,0,-d],[0,h,0],[0,-h,0]]
    for(const p of points)vertex(m,add([x,y,z],p),unit(p),col,0,0)
    for(let j=0;j<4;j++){
      const l=base+(j+1)%4
      m.i.push(base+4,l,base+j,base+5,base+j,l)
    }
    return
  }
  const n=(light?[4,6,12]:[5,8,16])[s],rows=(light?[3,4,6]:[3,5,9])[s]
  for(let j=0;j<=rows;j++)for(let i=0;i<=n;i++){
    const a=i*tau/n,t=pi*(j/rows-.5),nx=cos(a)*cos(t),ny=sin(t),nz=sin(a)*cos(t)
    vertex(m,[x+w*nx,y+h*ny,z+d*nz],unit([nx/w,ny/h,nz/d]),col,i/n,1-j/rows)
    if(i<n&&j<rows){
      const l=base+j*(n+1)+i
      if(j)m.i.push(l,l+n+1,l+1)
      if(j<rows-1)m.i.push(l+1,l+n+1,l+n+2)
    }
  }
}
export function glow(x,y,z,r,col=0xffc16c){
  // Corner vectors become camera-facing offsets in the local lighting layer.
  quad([x-r,y-r,z],[x+r,y-r,z],[x+r,y+r,z],[x-r,y+r,z],col,'Flare',[[0,1],[1,1],[1,0],[0,0]])
}
// Hand the finished batches to a renderer without first encoding a model file.
export function geometryBatches(){
  return {batches:batches.values(),materials}
}
export async function encode(inside,atmosphere=inside?'salon':'courtyard',surfaceMaps){
  surfaceMaps ??= (await import('./textures.mjs')).maps
  const ext='EXT_mesh_gpu_instancing'
  const gltf={asset:{version:'2.0',generator:'Verra Voile atelier'},extensionsUsed:['KHR_materials_unlit',ext],extensionsRequired:[ext],
    scene:0,scenes:[{nodes:[],extras:{detail:light?'light':'standard',atmosphere}}],nodes:[],materials:[],textures:[],images:[],meshes:[],bufferViews:[],accessors:[],buffers:[]}
  const chunks=[]
  let size=0
  function view(data,target){
    const b=Buffer.from(data.buffer,data.byteOffset,data.byteLength)
    const pad=Buffer.alloc((4-b.length%4)%4)
    chunks.push(b,pad)
    const id=gltf.bufferViews.push({buffer:0,byteOffset:size,byteLength:b.length,target})-1
    size+=b.length+pad.length
    return id
  }
  function acc(data,width,indices=false,bounds=false,color=false){
    const big=indices&&data.some(x=>x>65535)
    const arr=color?new Uint8Array(data):indices?(big?new Uint32Array(data):new Uint16Array(data)):new Float32Array(data)
    const a={bufferView:view(arr,indices?34963:34962),componentType:color?5121:indices?(big?5125:5123):5126,count:arr.length/width,type:['','SCALAR','VEC2','VEC3','VEC4'][width]}
    if(color)a.normalized=true
    if(bounds){
      a.min=[Infinity,Infinity,Infinity];a.max=a.min.map(v=>-v)
      for(let i=0;i<arr.length;i++){a.min[i%3]=Math.min(a.min[i%3],arr[i]);a.max[i%3]=Math.max(a.max[i%3],arr[i])}
    }
    return gltf.accessors.push(a)-1
  }
  const textures={}
  for(const [name,png] of Object.entries(await surfaceMaps())){
    const source=gltf.images.push({name,bufferView:view(png),mimeType:'image/png'})-1
    textures[name]={index:gltf.textures.push({source})-1}
  }
  const used=new Map()
  function material(name){
    if(used.has(name))return used.get(name)
    const [map,roughnessFactor,metallicFactor=0,unlit,opacity]=materials[name]
    const pbr={metallicFactor,roughnessFactor,baseColorTexture:textures[map]}
    const m={name,doubleSided:true,pbrMetallicRoughness:pbr}
    if(opacity){m.alphaMode='BLEND';pbr.baseColorFactor=[1,1,1,opacity]}
    if(unlit)m.extensions={KHR_materials_unlit:{}}
    if(name==='Window'||name==='Candle')m.emissiveFactor=name==='Window'?[.52,.21,.053]:[.24,.09,.017]
    if(name==='Window')m.emissiveTexture=textures.glass
    if(name==='Pine'||materials[name][5]){m.alphaMode='MASK';m.alphaCutoff=materials[name][5]??.5}
    if(name==='Masonry')m.normalTexture={...textures.stoneRelief,scale:.84}
    if(name==='Stone'&&textures.relief)m.normalTexture={...textures.relief,scale:.68}
    used.set(name,gltf.materials.push(m)-1)
    return used.get(name)
  }
  let faces=0
  for(const batch of batches.values()){
    const instances=batch.placements
    const inst=instances.length?{[ext]:{attributes:{TRANSLATION:acc(instances.flatMap(p=>p[0]),3,false,true),ROTATION:acc(instances.flatMap(p=>p[1]),4),SCALE:acc(instances.flatMap(p=>p[2]),3)}}}:undefined
    for(const {key,p,n,c,uv,i} of batch.parts.values()){
      if(!i.length)continue
      const colors=new Uint8Array(c.length/3*4).fill(255)
      for(let j=0;j<c.length;j++)colors[Math.floor(j/3)*4+j%3]=c[j]
      const attributes={POSITION:acc(p,3,false,true),NORMAL:acc(n,3),COLOR_0:acc(colors,4,false,false,true)}
      if(uv.length)attributes.TEXCOORD_0=acc(uv,2)
      const name=batch.name+'_'+key
      const mesh=gltf.meshes.push({name,primitives:[{attributes,indices:acc(i,1,true),material:material(key)}]})-1
      gltf.scenes[0].nodes.push(gltf.nodes.push({mesh,name,extensions:inst})-1)
      faces+=i.length/3*(instances.length||1)
    }
  }
  gltf.buffers.push({byteLength:size})
  let json=JSON.stringify(gltf)
  json+=' '.repeat((4-Buffer.byteLength(json)%4)%4)
  const header=Buffer.alloc(20),bin=Buffer.alloc(8)
  header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+Buffer.byteLength(json)+size,8)
  header.writeUInt32LE(Buffer.byteLength(json),12);header.write('JSON',16)
  bin.writeUInt32LE(size);bin.write('BIN',4)
  console.log(atmosphere,light?'light':'standard',faces,'triangles',gltf.meshes.length,'batches')
  return Buffer.concat([header,Buffer.from(json),bin,...chunks])
}
