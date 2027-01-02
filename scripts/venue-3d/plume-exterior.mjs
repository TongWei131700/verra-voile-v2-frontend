import {start,quad,box,rand,sin,cos,pillar,tint} from './geometry.mjs'
import {palette,surfaces} from './plume-surfaces.mjs'
import {valley,tree,herb} from './plume-garden.mjs'
import {villa} from './plume-villa.mjs'
import {terrace} from './plume-terrace.mjs'
import {ceremony} from './plume-ceremony.mjs'
export const atmosphere='plume-dusk-exterior'
export const surfaceMaps=()=>surfaces(false)

function grounds(){
  valley(false)
  const height=(x,z)=>-3.605-Math.max(0,z-11)*.341+Math.max(0,-z-6)*.35+.29*cos(x*.5)*Math.min(1,Math.max(0,z-11))*Math.min(1,Math.abs(x-3)/8)
  const p=(x,z)=>[x,height(x,z),z]
  const c=(x,z)=>tint(z<11&&z>8?0xdec599:z<11?0x889438:0xc3b965,.81+.145*sin(x)*cos(z)+.24*rand())
  for(let x=-38;x<38;x++)for(let z=-32;z<34;z++)
    quad(p(x,z),p(x,z+1),p(x+1,z+1),p(x+1,z),[c(x,z),c(x,z+1),c(x+1,z+1),c(x+1,z)],'Field')
  for(let i=0;i<37;i++){
    const x=-35+i*1.94,z=-14-rand()*14
    tree(...p(x,z),.77+rand()*.41,i%3)
  }
  for(const s of [-1,1])for(let i=0;i<15;i++){
    const x=s*(18+rand()*13),z=-13+2.53*i
    tree(...p(x,z),.44+rand()*.42,i%3)
  }
  tree(16.19,-3.62,3.87,1.20,1)
  tree(-18.16,-3.66,10.22,.86,0)
  tree(-15.66,-5.36,17.29,.68,2)
  for(let i=0;i<154;i++){
    const x=rand()*41-20,z=11.21+rand()*11
    if(Math.abs(x-3)<1.53)continue
    herb(...p(x,z),.36+.48*rand())
  }
  for(let i=0;i<17;i++){
    const x=2.33*(i-8)
    if(i===9){pillar(x,-4,11.06,.074,1.289,0x936a48,'Reed');continue}
    pillar(x,-4,11.06,.074,1.289,0x936a48,'Reed')
    for(const y of [-3.391,-2.99])box(x+1.168,y,11.06,2.334,.112,.051,0x8d6847,'Reed')
  }
  for(let i=0;i<21;i++)box(3,-3.693-.169*i,11.3+.494*i,2.55,.382,.537,0xc3b296,'Render')
}
export function assemble(){
  start(false,palette)
  grounds()
  villa()
  terrace()
  ceremony()
}
export const camera={
  views:[
    ['花园婚礼',0,1.527,8.184,0,.029,51],
    ['誓言花门',.185,1.478,5.429,-.053,.118,62],
    ['观礼席',-4.695,1.54,6.882,.696,-.081,53],
    ['山谷',.079,1.726,2.975,-3.128,-.09,65],
    ['庄园',8.68,9.392,31.61,-.27,-.219,40]
  ],
  bounds:[-13.4,13.14,.4,39],portrait:[.042,-.041,3,.015],
  tour:[[-.139,1.36,7.329,.044,.064,53],[.167,1.497,5.89,-.047,.076,56],
    [.237,1.672,4.736,-.236,.196,58],[-.18,1.315,4.19,-1.495,-.076,59],
    [.03,1.622,3.016,-3.105,-.062,61],[.184,1.441,5.18,-4.996,-.12,58],
    [-.23,1.601,6.87,-6.095,.036,57]]
}
