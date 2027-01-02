import {rand,pick,pi,tau,cos,sin,sqrt,light,at,box,curve,pillar,blob,rod,instance,glow,quad,add,mix,mul,unit,cross,tint,sub} from './geometry.mjs'
export const gold=0xe5ad61,cream=0xfff4dc,leaf=0x457056
const rose=[0xffc1ac,0xfff4e0,0xf58387,0xfffbf3,0xf9a4af,0xffd5bc]
function flower(p,normal,size,c,full){
  const right=unit(cross(normal,[.1,1,.03])),up=cross(normal,right)
  const pt=(a,r,h)=>add(p,mul(add(add(mul(right,cos(a)*r),mul(up,sin(a)*r)),mul(normal,h)),size))
  // Overlapping petal cups curl outward in a spiral. Smaller blossoms use four lobes.
  const n=full?(light?8:14):4
  for(let j=0;j<n;j++){
    const a=j*2.39996+(full?0:-j*.82916),t=full?(j+1)/n:1
    const b=(.33+.69*t),h=.95-.63*t,a0=a-.85,a1=a+.85
    const centre=pt(a,.16*t,.03),l=pt(a0,b*.74,h*.68),r=pt(a1,b*.74,h*.8),top=pt(a,b,h)
    const col=tint(c,.8+rand()*.33)
    if(full&&!light){
      const mid=pt(a,b*.69,h*.56)
      quad(centre,l,pt(a-.45,b*.97,h),mid,[tint(col,.42),col,tint(col,1.17),tint(col,.74)],1)
      quad(mid,pt(a-.45,b*.97,h),top,pt(a+.51,b*.96,h*1.09),[tint(col,.73),col,col,col],1)
      quad(centre,mid,pt(a+.51,b*.96,h*1.09),r,[tint(col,.46),tint(col,.74),col,col],1)
    }else quad(centre,l,top,r,[tint(col,.28),col,tint(col,1.23),col],1)
  }
  if(full){
    const center=pt(0,0,.62)
    quad(pt(0,.17,.57),pt(pi*.5,.17,.57),center,pt(-pi*.5,.17,.57),0xffc573,'Brass')
    quad(pt(pi,.17,.57),pt(-pi*.5,.17,.57),center,pt(pi*.5,.17,.57),0xffb663,'Brass')
  }
}
function blade(p,dir,width,c){
  const d=unit(dir),right=mul(unit(cross(d,[.17,1,.1])),width)
  const tip=add(p,dir),mid=mix(p,tip,.51),ridge=add(mid,[0,width*.45,0])
  for(const s of [-1,1])quad(p,add(mid,mul(right,s)),tip,ridge,[tint(c,.45),c,tint(c,1.4),tint(c,.71)],'Leaf')
}
export function bouquet(x,y,z,r,count=15){
  const kind=Math.floor(rand()*5)
  instance('GardenRose'+kind,x,y,z,rand()*tau,r,()=>{
    blob(0,.15,0,.86,.65,.83,0x294431,'Leaf',1)
    for(let i=0;i<(light?22:38);i++){
      const a=i*2.4,l=.8+rand()*.56
      blade([.26*cos(a),.23,.26*sin(a)],[l*cos(a),rand()*1.16-.5,l*sin(a)],.14+rand()*.16,pick([leaf,0x254a38,0x80955e,0x698977]))
    }
    const n=light?11:18
    for(let i=0;i<n;i++){
      const a=2.4*i,h=1-1.2*(i+.5)/n,d=sqrt(1-h*h),normal=[cos(a)*d,h,sin(a)*d]
      const p=add([0,.29,0],mul(normal,.84+rand()*.21))
      flower(p,normal,.27+rand()*.15,rose[(i+kind)%6],true)
    }
    for(let i=0;i<(light?5:10);i++){
      const a=i*2.4,p=[cos(a),.29+rand()*.62,sin(a)]
      const top=mul(p,1.13+rand()*.27)
      rod(mul(p,.59),top,.013,0x607c40,'Leaf',.5,3)
      for(let j=0;j<(light?4:7);j++){
        const axis=unit([rand()-.5,rand()-.22,rand()-.5])
        flower(add(top,mul(axis,.141)),axis,.114,kind%2?0xfffaf1:0xffd4cc,false)
      }
    }
  })
}
export function chair(x,z,rotate=0,y=0){
  instance('LouisXVI',x,y,z,rotate,1,()=>{
    const oak=0xcd8b50
    for(const i of [-1,1])for(const j of [-1,1]){
      const a=i*.212,b=j*.206
      rod([a*1.13,.018,b*1.15],[a,.44,b],.014,oak,'Timber',1.66,8)
      for(const v of [.065,.367,.413])pillar(a*(1.13-.29*v),v,b*(1.15-.34*v),.024,.023,gold,'Brass')
      if(j>0)rod([a,.42,b],[a*.71,.682,b+.036],.019,oak,'Timber',.9)
    }
    box(0,.432,0,.481,.055,.457,oak,'Timber')
    blob(0,.489,0,.322,.067,.31,cream,'Satin',2)
    for(let i=0;i<3;i++)curve(t=>[(.245-i*.014)*cos(t*tau),.827+(.29-i*.016)*sin(t*tau),.25+.023*sin(t*tau)],light?15:26,i===1?.009:.015,i===1?0xffcf86:oak,i===1?'Brass':'Timber',light?4:6)
    for(let i=-2;i<=2;i++){
      const x0=i*.061,h=.251*sqrt(1-(x0/.207)**2)
      rod([x0,.83-h,.234],[x0,.83+h,.268],.006,gold,'Brass',1,5)
    }
    for(const s of [-1,1])curve(t=>[s*.17*sin(pi*t),.58+t*.494,.26],10,.008,gold)
    blob(0,.827,.249,.039,.048,.018,gold,'Brass',1)
  })
}
export function lamp(x,y,z,r=.043,reach=r*6){
  blob(x,y,z,r,r*1.16,r,0xfff8d5,2,1)
  glow(x,y,z,reach,0xffba5a)
}
export function candle(x,y,z,h,r=.043){
  pillar(x,y,z,r*1.35,.026,gold,'Brass')
  pillar(x,y+.026,z,r,h,0xffeacc,'Candle')
  pillar(x,y+h+.02,z,r*.11,.025,0x563126,'Timber')
  const top=y+h+.071
  blob(x,top,z,.015,.04,.015,0xffffcc,2)
  glow(x,top,z,.185,0xffa32c)
}
export function festoon(a,b,sag,n){
  const f=t=>add(mix(a,b,t),[0,-4*t*(1-t)*sag,0])
  curve(f,n,.008,0x543d2a,'Timber',4)
  for(let i=0;i<n;i++){
    const [x,y,z]=f((i+.5)/n),drop=.079+rand()*.042
    pillar(x,y-drop,z,.018,drop,gold,'Brass',1,5)
    lamp(x,y-drop-.04,z,.047,.33)
  }
}
export function garland(fn,n,size){
  for(let i=0;i<=n;i++){
    const [x,y,z]=fn(i/n)
    bouquet(x+(rand()-.5)*size*.66,y,z+rand()*.11,size*(.63+.49*rand()))
  }
}
export function archway(z,base,r,leg,sz){
  const p=(a,radius,depth)=>[radius*cos(a),base+leg+radius*sin(a),z+depth]
  for(const [offset,d] of [[0,0],[sz*.72,-sz],[-sz*.51,.08]]){
    curve(t=>p(t*pi,r+offset,d),54,sz*.078,0xffcd8b)
    for(const s of [-1,1]){
      pillar(s*(r+offset),base,z+d,sz*.081,leg,gold,'Brass')
      for(let i=0;i<3;i++)pillar(s*(r+offset),base+i*sz*.24,z+d,sz*(.44-.09*i),sz*.22,gold,'Brass')
    }
  }
  for(const s of [-1,1]){
    const a=s===1?0:pi
    garland(t=>[s*r,base+leg*t,z],Math.ceil(leg/sz),sz*.93)
    const end=s===1?.41:.65
    garland(t=>p(a+s*pi*t*end,r,0),Math.ceil(r*end*pi/sz),sz)
    garland(t=>p(a+s*pi*t*.37,r+sz*.7,.04),Math.ceil(r/sz),sz*.73)
    for(let i=0;i<6;i++)bouquet(s*(r+sz*(rand()-.5)*2.45),base+.18*sz,z+rand()*sz*1.5,sz)
    for(let i=0;i<7;i++)candle(s*(r+sz*(rand()-.4)*2.56),base,z+sz*(1.3+rand()),(.69+rand()*1.51)*sz,sz*.127)
  }
  for(let i=0;i<=24;i++){
    const a=pi*i/24
    bouquet(...p(a,r-sz*.51,sz*.63),sz*(.46+rand()*.23))
  }
  for(let j=0;j<21;j++){
    const a=.16*pi+j*.034*pi,[x,y,zz]=p(a,r-.24*sz,-.02)
    const drop=sz*(.97+rand()*2.2)
    pillar(x,y-drop,zz,.004,drop,gold,'Brass',1,4)
    blob(x,y-drop,zz,sz*.084,sz*.227,sz*.084,0xffedcb,'Crystal',1)
    if(j%2)lamp(x,y-drop,zz,.039*sz,.43*sz)
  }
}
export function aisle(inside){
  const start=inside?-3.63:5.08,end=inside?5.34:26
  const y=inside?.018:.029,w=inside?.774:1.48,r=inside?.153:.266
  quad([-w,y,start],[-w,y,end],[w,y,end],[w,y,start],inside?0xffe7d0:0xfff4e9,'Runner')
  for(const s of [-1,1]){
    for(const off of [.023,.066])box(s*(w-off),y+.003,(start+end)/2,off>.05?.014:.03,.005,end-start,gold,'Brass')
    for(let z=start;z<(inside?4:20.3);z+=r*1.37){
      const x=s*(w+.48*r+rand()*.37*r)
      bouquet(x,r*.49,z,r*(.76+rand()*.36))
      if(rand()>.39)bouquet(x+s*r*.86,r*.54,z-.09,r*.77)
    }
    for(let z=start+.21;z<(inside?4:20);z+=inside?.91:1.39){
      const x=s*(w-.014),h=r*(1.9+rand()*.59)
      pillar(x,y,z,.014,h,gold,'Brass')
      lamp(x,y+h,z,.237*r,1.32*r)
      candle(x-s*.117,y,z+.15,r*1.11,r*.179)
    }
    for(let j=0;j<210;j++){
      const x=s*w*(1-rand()**3),z=start+(end-start)*rand(),d=(.008+rand()*.022)*(inside?.71:1)
      quad([x-d,y+.008,z],[x,y+.009,z+d],[x+d,y+.008,z],[x+d*.55,y+.015,z-d*1.64],pick(rose),1)
    }
  }
}
export function motes(inside){
  for(let i=0;i<(inside?124:244);i++){
    const x=(rand()-.5)*(inside?6.1:22),z=(rand()-.5)*(inside?9:16)+(inside?0:10),y=.32+rand()*(inside?2.56:7)
    const r=(inside?.004:.01)*(rand()+.4)
    blob(x,y,z,r,r*1.32,r,pick([0xffe38b,0xfff9cc,0xffba94]),'Pollen')
  }
}

// A branching, tapering spray of individual florets, hanging below the cornice.
export function spray(x,y,z,length){
  const kind=Math.floor(rand()*4)
  instance('Wisteria'+kind,x,y,z,rand()*tau,length,()=>{
    const lilac=[0xffebe3,0xeaa5b8,0xfff5eb,0xc9829b]
    const path=t=>[.065*sin(4*t),-t,.035*sin(t*7)]
    curve(path,8,.007,0x527344,'Leaf',4)
    const count=light?17:32
    for(let j=0;j<count;j++){
      const t=j/count,a=2.4*j,r=.098*(1-.69*t)
      const n=[cos(a)*.803,-.596,sin(a)*.803]
      const p=add(path(t),mul(n,r))
      flower(p,n,r*1.14,lilac[(kind+Math.floor(j/10))%4],false)
      if(j%6===0)blade(path(t),[r*1.63*cos(a),-r*1.96,r*1.63*sin(a)],r*.51,0x487053)
    }
  })
}
