// The La Plume wedding palette is drawn from the rose and apricot table flowers in dlp-027.
import {add,mul,mix,unit,cross,quad,blob,instance,curve,rod,rand,pick,pi,tau,sin,cos,light,tint} from './geometry.mjs'
const garden=[0xfff4dc,0xffc4ae,0xf78589,0xfff8ee,0xf8acc5,0xe3726a]
const foliage=[0x658256,0x36593a,0x8b9b72,0xa6b784,0x497054,0x5a803e]
const ivory=0xfff5dc

// A local tangent plane makes petals unfurl outwards from a tilted calyx.
function frame(p,n,r){
  const z=unit(n),x=unit(cross([0,1,.01],z)),y=cross(z,x)
  return (a,d,h)=>add(p,mul(add(mul(z,h),add(mul(x,d*cos(a)),mul(y,d*sin(a)))),r))
}
function rose(p,n,r,c){
  const pt=frame(p,n,r)
  const rows=light?[5,7]:[4,5,7,8]
  blob(...pt(0,0,.13),.47*r,.4*r,.43*r,tint(c,.56),'Flowers',1)
  for(let j=0;j<rows.length;j++){
    const q=j/(rows.length-1)
    for(let k=0;k<rows[j];k++){
      const angle=k*tau/rows[j]+j*1.39+rand()*.17,w=4.22/rows[j],d=.34+.74*q
      const f=(u,v)=>{
        const lift=v*(.74-.32*q+.12*cos(u*pi))-.13*u*u
        const spread=d*(.187+v*.794)*(1-.19*u*u)
        return pt(angle+w*(u+.16*v),spread,lift)
      }
      const steps=light?2:4
      for(let i=0;i<steps;i++){
        const a=2*i/steps-1,b=2*(i+1)/steps-1
        const dark=tint(c,.32+.22*q),rim=tint(c,.97+.09*cos(k))
        quad(f(a,0),f(b,0),f(b,.83),f(a,.83),[dark,dark,rim,rim],'Flowers')
        if(!light)quad(f(a,.83),f(b,.83),f(b,1),f(a,1),rim,'Flowers')
      }
    }
  }
  if(!light)for(let i=0;i<7;i++)blob(...pt(2.4*i,.13,.66),r*.038,r*.034,r*.04,0xf5b85e,'Bud')
}
function lace(p,r,c){
  const n=light?15:30
  for(let j=0;j<n;j++){
    const a=j*2.4,k=1-(j+.5)/n*1.87,f=Math.sqrt(1-k*k)
    const dir=[f*sin(a),k,f*cos(a)],base=add(p,mul(dir,r*.78))
    const pt=frame(base,dir,r*(.32+.19*rand()))
    for(let i=0;i<5;i++){
      const t=a+i*tau/5
      quad(base,pt(t-.62,.77,.24),pt(t,1,.46),pt(t+.62,.78,.21),tint(c,.8+.2*rand()),'Flowers')
    }
    if(!light)blob(...pt(a,0,.12),r*.065,r*.065,r*.067,0xffd88f,'Alba')
  }
}
function leaf(a,b,w){
  const spine=add(mix(a,b,.52),[0,w*.7,0])
  const side=mul(unit(cross([.07,1,0],unit(add(b,mul(a,-1))))),w)
  const color=pick(foliage)
  for(const s of [-1,1]){
    const outer=add(spine,mul(side,s)),edge=add(outer,[0,-.41*w,0])
    quad(a,edge,b,spine,[tint(color,.45),color,color,tint(color,1.2)],'Fronds')
  }
  if(!light)rod(a,spine,w*.027,tint(color,1.5),'Fronds',.24,3)
}
function sprig(base,end,white){
  const dir=unit(add(end,mul(base,-1)))
  rod(base,end,.0024,0x779151,'Fronds',.57,4)
  for(let i=0;i<7;i++){
    const a=i*2.4,p=mix(base,end,i/7)
    const tip=add(add(p,mul(dir,.096)),[.078*cos(a),.036*sin(a*1.56),.078*sin(a)])
    leaf(p,tip,.03)
    if(white){
      const bud=add(mix(base,end,.58+i*.068),[.026*cos(a),.027,.026*sin(a)])
      blob(...bud,.024,.03,.025,ivory,'Alba',1)
    }
  }
}
function gardenSpray(variant){
  // Larger roses have individually rolled petal edges. The lace heads fill the gaps.
  for(let i=0;i<11;i++){
    const a=i*2.4+variant,b=rand()*.98-.29,d=Math.sqrt(1-b*b)
    const n=[d*cos(a),b,d*sin(a)]
    sprig([0,0,0],mul(n,.27+.107*rand()),i%4===0)
  }
  for(let i=0;i<12;i++){
    const a=i*2.4+.692*variant,b=1-1.52*(i+.5)/12,t=Math.sqrt(1-b*b)
    const dir=[t*cos(a),b,t*sin(a)],p=mul(dir,.159+.042*rand())
    const col=garden[(i+variant*2)%garden.length]
    if(i%4===1)lace(p,.137,i===1?0xf6bdce:ivory)
    else rose(p,dir,.084+.036*rand(),col)
  }
}
export function spray(x,y,z,size,variant=0,yaw=rand()*tau){
  instance('Garland'+variant,x,y,z,yaw,size,()=>gardenSpray(variant))
}
export function bloom(x,y,z,size,variant=0,yaw=0){
  instance('Rose'+variant,x,y,z,yaw,size,()=>rose([0,0,0],[.05,.42,1],.115,garden[variant]))
}
export function cascade(x,y,z,size){
  instance('PendantLilac',x,y,z,rand()*tau,size,()=>{
    const path=t=>[.074*sin(3.93*t),-t,.045*sin(3*t)]
    curve(path,6,.0042,0x6b8444,'Fronds',4)
    for(let i=0;i<24;i++){
      const t=(i+.26)/24,a=i*2.4,r=.062*(1.1-.78*t)
      const p=add(path(t),[r*.7*sin(a),0,r*.7*cos(a)])
      const petal=frame(p,[sin(a),-.7,cos(a)],r)
      for(let j=0;j<4;j++){
        const b=j*pi/2
        quad(p,petal(b-.81,.8,.57),petal(b,1.17,.73),petal(b+.81,.8,.57),i%3?ivory:0xffc9cb,'Flowers')
      }
    }
  })
}
