import {light,pi,cos,sin} from './geometry.mjs'

// Pigments and surface responses for La Plume. The canopy and the bistro weave use cut-outs.
export const palette={
  Chiffon:['cotton',.82,0,false,.91], Silk:['cotton',.57], Ribbon:['cotton',.43], Gilt:[null,.23,.38], Embroidery:[null,.54,.21],
  Globe:[null,.08,.12,false,.18], Wax:[null,.57], Wick:[null,1,0,true], Aura:['glowpoint',1,0,true,.94],
  Render:['stucco',.91], Sash:['paint',.57], Pennant:['cotton',.77],
  Downland:['valley',1,0,true], Sycamore:['canopy',.9,0,false,0,.44],
  Bark:['plane',.94], Reed:['paint',.56], Iron:[null,.43,.28],
  Casement:['reflection',.21,.14], Pavers:['paving',.91], Parquet:['planks',.51],
  Field:['earth',.97], Cane:['mesh',.63,0,false,0,.39],
  Sheer:[null,.13,.27,false,.16], Coupe:[null,.09,.18,false,.29],
  Alba:[null,.61], Fronds:[null,.68], Bud:[null,.78],
  Silver:[null,.22,.46], Linen:['cotton',.81], Enamel:[null,.24],
  Roof:['roof',.66,.13], Shale:['ashlar',.95]
}
const frac=x=>x-Math.floor(x)
const clamp=x=>Math.max(0,Math.min(1,x))
const lerp=(a,b,t)=>a+(b-a)*t
const blend=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],clamp(t)))
let seed
const random=()=> (seed=(Math.imul(seed,1103515245)+12345)>>>0)/4294967296
const table=/* @__PURE__ */ Float32Array.from({length:65536},(_,i)=>frac(sin(15.319*i+.88)*45392.381))
const hash=(i,j)=>table[(i*139+j*14113)&65535]
function noise(u,v,n=4,m=n){
  const x=u*n,y=v*m,i=Math.floor(x),j=Math.floor(y)
  const smooth=t=>t*t*(3-2*t)
  const at=(a,b)=>hash(((i+a)%n+n)%n,((j+b)%m+m)%m)
  return lerp(lerp(at(0,0),at(1,0),smooth(x-i)),lerp(at(0,1),at(1,1),smooth(x-i)),smooth(y-j))
}
const grain=(u,v)=>noise(u,v,5)*.45+noise(u,v,13)*.25+noise(u,v,39)*.17+noise(u,v,87)*.13
async function texture(w,h,fn){
  const {default:sharp}=await import('sharp')
  const data=Buffer.alloc(w*h*3)
  let k=0
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const c=fn(x/w,y/h,x,y)
    for(let j=0;j<3;j++)data[k++]=Math.round(Math.min(255,Math.max(0,c[j]??c)))
  }
  return sharp(data,{raw:{width:w,height:h,channels:3}}).png().toBuffer()
}
async function svg(w,body){
  const {default:sharp}=await import('sharp')
  return sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+w+'" viewBox="0 0 512 512">'+body+'</svg>')).png().toBuffer()
}
function crown(){
  let marks=''
  for(let i=0;i<31;i++){
    const a=i*2.4,r=177*Math.sqrt(i/31),x=256+r*cos(a),y=256+r*sin(a)
    const hue=.44+.43*random()+.23*(1-y/512)
    for(let j=0;j<23;j++){
      const b=random()*pi*2,d=72*Math.sqrt(random()),t=9+random()*16
      const c=Math.min(255,Math.round(225*hue*(.66+.55*random())))
      marks+='<path transform="translate('+(x+d*cos(b))+' '+(y+d*sin(b))+') rotate('+(random()*160-80)+') scale('+t/20+')" fill="rgb('+c+','+c+','+(c*.89)+')" d="M0 9L-10 6 -8 2 -17 -7 -6 -5 -4 -12 -1 -10 2 -19 7 -6 15 -9 12 0 16 4 6 6 1 9 0 16Z"/>'
    }
  }
  return svg(light?256:512,marks)
}
function cane(){
  let body=''
  for(const angle of [45,-45])for(let i=-4;i<=12;i++){
    const x=i*64
    body+='<g transform="rotate('+angle+' 256 256)"><path d="M'+x+' -150v840" stroke="#a3a194" stroke-width="31"/><path d="M'+(x-4)+' -150v840" stroke="#faf9ef" stroke-width="19"/></g>'
  }
  return svg(192,body)
}
// Cylindrical panorama. Five irregular ridgelines with finer sunlit crowns towards the valley floor.
function hills(u,v){
  const sky=blend([73,136,191],[255,240,210],(v-.09)*1.67)
  const clouds=grain(u*5,v*4)
  let c=blend(sky,[255,252,245],clamp((clouds-.53)*3)*.57)
  if(v<.38)return blend([73,136,191],c,(v-.033)*5)
  for(let i=0;i<5;i++){
    const k=u+.143*i
    const edge=.459+.054*i+.038*sin(k*31.41593)+.092*(noise(k,.25,13)-.5)+.042*(noise(k,.37,37)-.5)+.015*(noise(k,.63,103)-.5)+(.004+.002*i)*(noise(k,.77,830)-.5)
    if(v<edge)continue
    const f=grain(k*4+.032*v,v*1.5)
    const glade=noise(k+v*.036,v,26,11)*.64+f*.36
    const detail=(noise(k,v,493,137)+noise(k,v,897,270)+random())/3
    const light=clamp(.2+1.5*(f-.4)+1.36*(detail-.45)+.4*(glade-.5))
    const cover=blend([37,59,44],[157,158,71],light)
    c=blend([153,176,191],blend(cover,[205,184,113],clamp((glade-.635)*11)),.09+.215*i)
  }
  return c
}
export async function surfaces(inside){
  seed=897
  const n=light?256:512
  const maps={
    glowpoint:await texture(2,2,()=>255),
    valley:await texture(light?1280:2560,light?448:832,hills),
    canopy:await crown(),
    plane:await texture(n,n,(u,v)=>{
      const t=grain(u,v*.65)
      return (t<.41?153:t<.55?189:231)+21*random()
    }),
    stucco:await texture(n,n,(u,v)=>inside?231+17*grain(u,v)+12*random():217+38*grain(u,v)+16*random()),
    paint:await texture(n,n,(u,v)=>211+25*noise(u,v,57,3)+14*random()+15*grain(u,v)),
    cotton:await texture(256,256,(u,v,x,y)=>229+9*sin(2.45*x)*cos(1.87*y)+18*random())
  }
  if(inside){
    maps.mesh=await cane()
    maps.planks=await texture(n,2*n,(u,v)=>{
      const row=Math.floor(u*8),t=v*2+hash(row,5),s=hash(row,Math.floor(t)%2)
      const x=u+.003*sin(12.566*v+row)+.003*noise(u,v,12,4)
      const mark=noise(x,v,213,4)*.58+noise(x,v,66,2)*.42
      return (frac(u*8)<.01||frac(t)<.003?173:204+18*s+24*mark)+11*random()
    })
  }else{
    maps.reflection=await texture(n,n,(u,v)=>{
      const t=.43+.072*sin(6.28*u)+.085*grain(u*4,v*3)
      const col=v<t?blend([85,133,170],[220,223,197],v*1.7):blend([30,51,51],[122,137,98],grain(u*4,v*2))
      return blend(col,[214,211,188],.36*noise(u,v,10,1))
    })
    maps.paving=await texture(n,n,(u,v)=>{
      const i=Math.floor(4*u),j=Math.floor(4*v)
      return (frac(u*4)<.014||frac(v*4)<.014?145:192+23*hash(i,j))+36*grain(u,v)+20*random()
    })
    maps.earth=await texture(n,n,(u,v)=>134+119*grain(u,v)+32*random())
    maps.ashlar=await texture(n,n,(u,v)=>{
      const y=v*7+.48*noise(u,v,22)+.17*noise(u,v,36),x=u*5+.28*noise(v,u,29)+.5*(Math.floor(y)%2)
      return (frac(x)<.054||frac(y)<.082?152:172+54*hash(Math.floor(x)%5,Math.floor(y)%7))+random()*21+24*grain(u,v)
    })
    maps.roof=await texture(n,n,(u,v)=>{
      const y=v*5,x=u*7+.5*(Math.floor(y)%2)
      return (frac(y)<.07||frac(x)<.021?108:169+64*hash(Math.floor(x),Math.floor(y)))+random()*13
    })
  }
  return maps
}
