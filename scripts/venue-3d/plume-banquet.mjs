import {at,quad,box,pillar,rod,curve,blob,instance,pi,tau,sin,cos,tint,light} from './geometry.mjs'
import {spray,bloom,cascade} from './plume-flowers.mjs'
import {gilt,ribbon,crestChair,rings,pillarLight,lamp} from './plume-ornaments.mjs'
import {posy} from './plume-garden.mjs'
const hazel=0xc1915d, ivory=0xfffdf4, nickel=0xdde0db
const wicker=[0x67a897,0xb1b6ad,0xe3b97e]
const circle=(r,y,a)=>[r*sin(a),y,r*cos(a)]
function lathe(x,y,z,profile,c,m,n=light?12:24){
  const pt=([r,h],t)=>[x+r*cos(t),y+h,z+r*sin(t)]
  for(let i=1;i<profile.length;i++)for(let j=0;j<n;j++){
    const a=tau*j/n,b=tau*(j+1)/n,u=profile[i-1],v=profile[i]
    quad(pt(u,a),pt(v,a),pt(v,b),pt(u,b),c,m)
  }
}

// Bistro chair with a bowed, woven insert, bound joints and curved foot rails.
function chair(type){
  const colour=wicker[type],reed=type===2?hazel:colour
  const rim=(u,v)=>[u*(.152+.061*v+.019*sin(pi*v)),.492+.442*v+(.062*v-.032)*(1-u*u)*2,.196+.076*v-.102*u*u]
  const n=light?8:16
  for(let j=0;j<n;j++){
    const a=2*j/n-1,b=2*(j+1)/n-1
    for(let l=0;l<5;l++){
      const t=l/5,h=(l+1)/5
      quad(rim(a,t),rim(b,t),rim(b,h),rim(a,h),colour,'Cane',[[a*2,t*4],[b*2,t*4],[b*2,h*4],[a*2,h*4]])
    }
    for(const v of [0,1])rod(rim(a,v),rim(b,v),.019,reed,'Reed',1,7)
  }
  pillar(0,.425,0,.215,.041,colour,'Reed',1,24)
  pillar(0,.419,0,.217,.012,hazel,'Reed',1,24)
  for(const s of [-1,1]){
    curve(t=>rim(s,t),8,.018,reed,'Reed',7)
    for(const q of [-1,1]){
      const foot=[s*.195,.004,.192*q],top=[s*.141,.43,.141*q]
      rod(foot,top,.013,hazel,'Reed',1.37)
      for(const h of [.05,.52,.9,.95]){
        const p=t=>[s*(.195-.054*t),.004+.426*t,q*(.192-.051*t)]
        rod(p(h),p(h+.036),.019,h>.1?reed:0x655441,'Reed')
      }
      curve(t=>[s*.165,.195+.123*sin(pi*t/2),q*.166*cos(pi*t/2)],5,.011,hazel,'Reed',5)
    }
    rod([s*.137,.403,.138],rim(s,0),.018,reed,'Reed')
    rod([-.17,.203,s*.173],[.17,.203,s*.173],.011,hazel,'Reed')
    if(!light)curve(t=>[s*.144,.22,.178-.356*t],4,.008,reed,'Reed')
  }
}
function lay(){
  // Coral scalloped linen with a contrasting stitched edge, from dlp-030.
  const edge=(a,s,y)=>{
    const shape=t=>Math.sign(t)*Math.pow(Math.abs(t),.37)
    const r=s*(1+.027*sin(12*a))
    return [.229*r*shape(sin(a)),y,.169*r*shape(cos(a))]
  }
  const n=light?72:140,o=[0,.002,0]
  for(let i=0;i<n;i++){
    const a=i*tau/n,b=(i+1)*tau/n
    quad(o,edge(a,1,.002),edge(b,1,.002),o,0xf5ad98,'Linen')
    quad(edge(a,.985,.003),edge(a,1.014,.003),edge(b,1.014,.003),edge(b,.985,.003),0xb74c4b,'Linen')
  }
  pillar(0,.004,0,.103,.009,ivory,'Enamel',1,24)
  lathe(0,0,0,[[.101,.013],[.122,.024],[.131,.026],[.135,.023],[.113,.009]],ivory,'Enamel')
  box(0,.033,0,.134,.013,.226,0x839063,'Linen')
  box(.007,.041,-.021,.103,.002,.131,ivory,'Alba')
  for(let i=0;i<4;i++)box(.007,.0422,-.056+i*.015,i===0?.068:.05,.0004,.002,0x827664,'Reed')
  for(const x of [-.177,.16,.197]){
    rod([x,.01,.116],[x,.011,-.039],.007,nickel,'Silver',.69)
    if(x<0){
      box(x,.012,-.051,.024,.006,.03,nickel,'Silver')
      for(const j of [-1,0,1])box(x+.01*j,.015,-.092,.004,.004,.06,nickel,'Silver')
    }else if(x>.18)blob(x,.011,-.078,.022,.007,.041,nickel,'Silver',1)
    else box(x,.011,-.079,.016,.008,.093,nickel,'Silver')
  }
  // Water glass: turned foot, stem, curved bowl and thin highlight around the lip.
  const x=.124,z=-.226
  pillar(x,.001,z,.039,.004,0xd2e2d9,'Coupe',1,16)
  pillar(x,.005,z,.004,.088,nickel,'Coupe')
  lathe(x,0,z,[[.004,.093],[.03,.102],[.044,.125],[.04,.17],[.035,.187]],0xc0d3d6,'Coupe')
  if(!light)curve(t=>[x+.035*sin(t*tau),.187,z+.035*cos(t*tau)],18,.00095,0xf8ffff,'Silver',3)
}
function centerpiece(x,z,variant){
  instance('Vase',x,.78,z,0,1,()=>{
    lathe(0,0,0,[[.071,.004],[.094,.026],[.103,.103],[.061,.201],[.068,.209]],0xacccc6,'Coupe')
    pillar(0,.011,0,.069,.085,0xaccac2,'Coupe',1.41,20)
  })
  posy(x,.797,z,1.02,variant)
  for(const s of [-1,1]){
    const a=x+.342*s,b=z+.104*s
    pillar(a,.78,b,.058,.021,0xd2ad68,'Silver',.79,20)
    pillar(a,.8,b,.016,.126,0xdfb371,'Silver',.44)
    pillar(a,.914,b,.029,.031,0xc39c66,'Silver',1,12)
    pillar(a,.943,b,.013,.224+.024*s,s>0?0xb46968:0xf7f1d9,'Alba',.85,12)
    pillar(a,1.167+.024*s,b,.0018,.01,0x493e35,'Bud')
    lamp(a,1.19+.024*s,b,.013,.146)
    spray(x+.191*s,.887,z-.092*s,.432,s+1)
  }
}
function round(){
  pillar(0,.011,0,.451,.717,0xab7951,'Reed',.71,24)
  pillar(0,.732,0,1.009,.048,ivory,'Linen',1,72)
  const n=light?92:216
  const cloth=(a,t)=>{
    const flare=.031*sin(a*23)+.019*sin(a*37+.4)+.009*cos(41*a)
    const r=1.006+t*(.07+flare)+.006*sin(2*a)
    return circle(r,.779-t*(.349+.024*sin(4*a)+.016*sin(7*a)),a)
  }
  for(let i=0;i<n;i++){
    const a=tau*i/n,b=tau*(i+1)/n
    for(const [j,k] of [[0,.035],[.035,.5],[.5,1]]){
      const shade=t=>tint(ivory,.94+.08*sin(t*23)+.03*cos(t*37))
      quad(cloth(a,j),cloth(a,k),cloth(b,k),cloth(b,j),[shade(a),shade(a),shade(b),shade(b)],'Linen')
    }
  }
}
function oak(){
  for(let i=0;i<6;i++)box((i-2.5)*.24,.747,0,.238,.066,2.824,tint(0xe8c296,.96+.07*sin(i*4)),'Reed')
  for(const x of [-.63,.63])for(const z of [-1.314,1.314])box(x,.358,z,.087,.714,.087,hazel,'Reed')
}

// An oval of fresh flowers over the aisle, hung clear of the ceiling and guest seating.
function pendant(z,offset){
  const pt=(a,h=2.889)=>[.794*cos(a),h,z+.668*sin(a)]
  curve(t=>pt(t*tau),48,.019,gilt,'Gilt')
  for(let i=0;i<4;i++)rod([0,3.367,z],pt(i*pi/2),.005,gilt,'Gilt')
  pillar(0,3.342,z,.091,.028,gilt,'Gilt',1,16)
  for(let i=0;i<18;i++){
    const a=i*tau/18,[x,y,v]=pt(a)
    spray(x,y,v,.545+.075*sin(5*a+offset),(i+offset)%3)
    const drop=.26+.093*cos(3*a+offset)
    if(i%2===0)cascade(x,y,v,drop+.157)
    else {
      rod(pt(a),pt(a,y-drop),.004,gilt,'Gilt')
      pillar(x,y-drop-.018,v,.023,.038,gilt,'Gilt')
      lamp(x,y-drop-.055,v,.039,.236)
    }
  }
}
function cloth(){
  box(0,.75,0,2.16,.06,.938,ivory,'Linen')
  for(const s of [-1,1])for(const face of [true,false]){
    const length=face?2.16:.938,n=face?144:60
    const point=(u,t)=>{
      const a=u*pi*(face?36:16),w=(u-.5)*(length+.174*t)
      const d=s*((face?.469:1.08)+t*(.087+.03*sin(a)+.012*sin(2*a))*sin(pi*u)**.19)
      const y=.779-t*(.738+.012*sin(a*.75))
      return face?[w,y,d]:[d,y,w]
    }
    for(let j=0;j<n;j++){
      const a=j/n,b=(j+1)/n
      for(const [u,v] of [[0,.23],[.23,.9],[.9,.917],[.917,1]]){
        const band=u===.9
        quad(point(a,u),point(b,u),point(b,v),point(a,v),band?gilt:ivory,band?'Gilt':'Linen')
      }
    }
  }
}
function sweetheart(){
  const z=-7.234
  instance('Sweetheart',0,0,z,0,1,cloth)
  for(const s of [-1,1]){
    const x=.468*s
    instance('Medallion',x,0,z-.763,pi,1,crestChair)
    instance('PetitePlace',x,.78,z-.196,pi,1,lay)
    for(let i=0;i<3;i++)pillarLight(s*(.976-i*.11),.78,z-.285+i*.156,.547-i*.11)
    for(let i=0;i<4;i++){
      const k=s*(1.226+i*.138)
      pillarLight(k,0,z+.489-.14*i,.393+i*.137)
      spray(k,.172,z+.103,.76,i%3)
    }
  }
  for(let i=-5;i<=5;i++){
    const size=.535+.365*Math.abs(i/5)
    spray(.196*i,.802,z+.339,size,(i+6)%3)
    if(i%2)bloom(.193*i,.879,z+.478,.84,(i+5)%5)
    if(Math.abs(i)>=3)cascade(.191*i,.793,z+.513,size*.786)
  }
  for(const s of [-1,1]){
    const x=s*1.314
    rod([x,0,z-.935],[x,2.396,z-.935],.018,gilt,'Gilt')
    pillar(x,0,z-.935,.129,.035,gilt,'Gilt')
    rod([.18*s,1.871,z-.923],[.18*s,2.355,z-.923],.003,gilt,'Gilt')
    for(let i=0;i<4;i++)cascade(s*(.897+.149*i),2.368,z-.837,.487+.242*sin(i*2+s))
  }
  rings(0,1.751,z-.923,.206)
  rod([-1.314,2.396,z-.935],[1.314,2.396,z-.935],.016,gilt,'Gilt')
  for(let i=-6;i<=6;i++){
    const size=.657+.314*cos(i*.992)
    spray(i*.222,2.408,z-.935,size,(i+6)%3)
    if(i%2===0)lamp(.213*i,2.224,z-.75,.022,.15)
  }
}
export function banquet(){
  for(const side of [-1,1]){
    for(let i=-2;i<=2;i++)spray(3.164*side+i*.224,1.018,8.354,.617+.21*cos(i*2),i%2===0?1:2)
    for(const j of [-1,1])pillarLight(3.164*side+j*.831,.897,8.392,.534)
  }
  sweetheart()
  for(let j=-1;j<=1;j++)pendant(j*4.32,j+1)
  for(const s of [-1,1])for(let j=-1;j<=1;j++){
    const x=2.22*s,z=4.32*j,wood=s===1&&j===-1,type=wood||j===-1?2:j===0?1:0
    instance(wood?'OakTable':'LinenTable',x,0,z,0,1,wood?oak:round)
    centerpiece(x,z,j+1)
    const setting=(dx,dz,a,d)=>{
      ribbon(x+dx+(d+.266)*sin(a),.738,z+dz+(d+.266)*cos(a),.791,a)
      instance('Bistro'+type,x+dx+d*sin(a),0,z+dz+d*cos(a),a,1,()=>chair(type))
      instance('PetitePlace',x+dx,.78,z+dz,a,1,lay)
    }
    if(wood){
      for(const q of [-1,1])for(let i=0;i<4;i++)setting(q*.501,(i-1.5)*.69,q*pi/2,.451)
    }else for(let i=0;i<8;i++){
      const a=i*pi/4
      setting(.77*sin(a),.77*cos(a),a,.462)
    }
  }
}
