import {at,quad,box,pillar,curve,rod,instance,cos,sin,pi,tau,add,mix,tint,blob} from './geometry.mjs'
import {pot,posy} from './plume-garden.mjs'
const iron=0x413e3a, cane=0xc09a69, fabric=0xfffdf0, mint=0xc1cfb8

export const parasols=[[-10.31,3.07],[-6.832,4.31],[7.177,3.47],[10.671,4.13]]
function parasol(){
  box(0,.047,0,.673,.077,.673,0x836e54,'Iron')
  pillar(0,.081,0,.04,2.99,0xac733e,'Reed')
  for(const y of [.16,1.35,2.29,2.38,2.959])pillar(0,y,0,.064,.078,0x805435,'Iron')
  blob(0,3.106,0,.068,.12,.068,0xb87b41,'Reed',2)
  for(let i=0;i<4;i++)at(0,0,0,i*pi/2,()=>{
    const p=(u,t)=>[u*1.627*t,3.061-.55*t-.048*sin(pi*t)-.039*sin(pi*Math.abs(u))*t,1.627*t]
    for(let j=0;j<12;j++){
      const a=j/6-1,b=(j+1)/6-1
      for(const [l,h] of [[.07,.34],[.34,.74],[.74,1]]){
        quad(p(a,l),p(b,l),p(b,h),p(a,h),tint(fabric,.91+.09*cos(j*.9)),'Pennant')
      }
      const cap=t=>add(p(t,.289),[0,.068,0])
      quad(cap(a),cap(b),[0,3.09,0],[0,3.09,0],fabric,'Pennant')
      quad(p(a,1),p(b,1),add(p(b,1),[0,-.052,0]),add(p(a,1),[0,-.052,0]),0xece4d3,'Pennant')
    }
    for(const u of [0,1]){
      rod([0,2.99,0],add(p(u,1),[0,-.043,0]),.018,cane,'Reed')
      rod([0,2.31,0],add(p(u,.47),[0,-.062,0]),.018,cane,'Reed')
      rod(p(u,.09),p(u,1),.007,0xe0d4bb,'Pennant')
    }
  })
}
function bistro(){
  pillar(0,.426,0,.206,.035,mint,'Iron',1,22)
  for(const s of [-1,1]){
    for(const q of [-1,1])rod([s*.196,0,q*.183],[s*.127,.438,q*.119],.012,mint,'Iron')
    curve(t=>[s*(.166+.061*sin(pi*t)),.423+.527*t,.122+t*.121],8,.012,mint,'Iron')
    curve(t=>[s*(.097+.09*cos(t*7.7)*(1-.65*t)),.783+.123*sin(t*7.7)*(1-.63*t),.201],16,.009,mint,'Iron')
    curve(t=>[s*.16*cos(pi*t/2),.949+.062*sin(t*pi/2),.243],7,.012,mint,'Iron')
    curve(t=>[s*(.22-.139*t),.421+.19*sin(t*pi),.143],8,.012,mint,'Iron')
    rod([s*.17,.636,.172],[0,.54,.158],.01,mint,'Iron')
  }
  rod([0,.449,.156],[0,.955,.242],.011,mint,'Iron')
}
function seating(x,z,a){
  at(x,0,z,a,()=>{
    pillar(0,.718,0,.439,.036,mint,'Iron',1,32)
    pillar(0,.297,0,.042,.43,mint,'Iron')
    for(let j=0;j<3;j++){
      const a=j*tau/3
      curve(t=>[.29*t*cos(a),.379*(1-Math.sqrt(t))+.014,.29*t*sin(a)],7,.017,mint,'Iron')
      instance('Volute',.644*sin(a),0,.644*cos(a),a,1,bistro)
    }
    pillar(0,.754,0,.067,.128,0xe4dfc5,'Enamel',.82)
    posy(0,.858,0,.57,2)
  })
}
function bench(){
  for(const s of [-1,1]){
    for(const z of [-.31,.31])box(s*.757,.211,z,.054,.41,.053,cane,'Reed')
    box(s*.757,.548,.02,.05,.041,.749,cane,'Reed')
    box(s*.757,.653,-.316,.049,.509,.052,cane,'Reed')
    box(s*.757,.458,.32,.052,.208,.05,cane,'Reed')
    for(let j=0;j<9;j++)pillar(.757*s,.34,-.27+j*.064,.009,.21,0xdaa571,'Reed',1,5)
  }
  box(0,.321,0,1.583,.07,.681,cane,'Reed')
  box(0,.398,0,1.45,.103,.624,0xe5d9c6,'Linen')
  box(0,.89,-.316,1.57,.054,.057,cane,'Reed')
  for(let i=0;i<23;i++)box(.063*i-.694,.6,-.316,.019,.55,.021,cane,'Reed')
  for(const s of [-1,1])box(.343*s,.609,-.204,.657,.327,.144,0xd1bdac,'Linen')
}
function rail(a,b){
  for(const y of [.114,.96,1.023])rod(add(a,[0,y,0]),add(b,[0,y,0]),.019,iron,'Iron')
  const n=Math.ceil(Math.hypot(a[0]-b[0],a[2]-b[2])/.139)
  for(let i=0;i<n;i++){
    const [x,,z]=mix(a,b,i/n)
    const post=i%10===0
    pillar(x,post?-.07:.099,z,post?.024:.011,post?1.11:.88,iron,'Iron',1,5)
  }
}
function baseArch(point){
  const p=(t,y)=>point(t,y)
  const h=t=>-3.58+2.95*Math.sqrt(Math.max(0,1-(2*t-1)**2))
  const mullion=0xd6d4b9
  for(let i=0;i<36;i++){
    const a=i/36,b=(i+1)/36
    quad(p(a,h(a)),p(b,h(b)),p(b,-.183),p(a,-.183),0xe5dcc9,'Shale')
    quad(p(a,-3.6),p(b,-3.6),p(b,h(b)),p(a,h(a)),0x859894,'Casement',[[a,1],[b,1],[b,-h(b)/3.6],[a,-h(a)/3.6]])
    rod(p(a,h(a)),p(b,h(b)),.059,mullion,'Sash')
    if(i>0&&i%6===0)rod(p(a,-3.61),p(a,h(a)),.039,mullion,'Sash')
    rod(p(a,-2.97),p(b,-2.97),.024,mullion,'Sash')
    if(i>=5&&i<31)rod(p(a,-1.57),p(b,-1.57),.035,mullion,'Sash')
  }
}
export function terrace(){
  const slab=(x,z,w,d)=>{
    const p=(s,t)=>[x+w*s,0,z+d*t]
    quad(p(0,0),p(0,1),p(1,1),p(1,0),0xe0dad2,'Pavers',[[x/2,z/2],[x/2,(z+d)/2],[(x+w)/2,(z+d)/2],[(x+w)/2,z/2]])
    box(x+w/2,-.111,z+d/2,w,.211,d,0xe2d3bf,'Render')
  }
  slab(-14,-11,24,19.4)
  slab(10,-11,3.4,16)
  const arc=(t,y)=>[10+3.4*sin(t*pi/2),y,5+3.4*cos(t*pi/2)]
  for(let i=0;i<24;i++){
    const a=i/24,b=(i+1)/24
    const p=arc(a,0),q=arc(b,0),o=[10,0,5]
    const uv=([x,,z])=>[x/2,z/2]
    quad(o,p,q,q,0xe0dad2,'Pavers',[uv(o),uv(p),uv(q),uv(q)])
    quad(p,arc(a,-.21),arc(b,-.21),q,0xe2d3bf,'Render')
    rail(p,q)
  }
  baseArch(arc)
  for(let j=0;j<4;j++){
    const x=-14+j*6
    box(x+.45,-1.895,8.02,.91,3.42,.751,0xede2ce,'Shale')
    baseArch((t,y)=>[x+.9+5.1*t,y,8.4])
  }
  box(13.04,-1.9,-2.963,.72,3.45,15.927,0xe4d8c7,'Shale')
  box(-13.63,-1.9,-1.3,.731,3.45,19.4,0xe4d8c7,'Shale')
  rail([-14,0,8.338],[10,0,8.338])
  for(const x of [-13.927,13.315])rail([x,0,5],[x,0,-9])
  rail([-13.927,0,5],[-13.927,0,8.338])
  for(const [x,z] of parasols)
    instance('Canvas',x,0,z,.012*x,1,parasol)
  for(const [x,z,a] of [[-9.318,4.16,.62],[-6.699,5.59,.05],[7.157,4.93,.13],[9.361,5.01,.49]])seating(x,z,a)
  for(const [x,z,a] of [[4.616,.78,0],[-6.184,.77,0],[11.92,3.94,-pi/2],[10.97,6.74,-2.78],[-10.57,7.49,pi],[-5.6,7.52,pi]])
    instance('RopeSeat',x,0,z,a,1,bench)
  for(const x of [-12.31,-7.83,-3.53,3.197,7.27,9.37])pot(x,7.91,.85)
  for(const x of [-11.55,12.2])pot(x,1.7,1.27)
}
