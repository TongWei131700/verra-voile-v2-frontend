// La Pascalette, south elevation. The entrance axis is off-centre, between
// the high pavilion and the three dormers. Model coordinates in metres, estimated from clp-011.
import {at,box,quad,rod,curve,pillar,blob,pi,tau,cos,sin,abs,light,instance,rand,tint} from './geometry.mjs'
const gold=0xb48856
const clay=0xa7523c,shadow=0x713d32,linen=0xf5e5ca,iron=0x3e3737

// Aspect-correct mapping for the local fieldstone and the recessed reflective panes.
export function rubble(w,h,scale=3.65,col=0xffffff){
  const u=w/scale,v=h/scale
  quad([-w/2,0,.006],[w/2,0,.006],[w/2,h,.006],[-w/2,h,.006],col,'Masonry',[[0,v],[u,v],[u,0],[0,0]])
}
export function windowGlass(w,h,z){
  const u=rand()*.53,hue=tint(0xe6eff5,.547+rand()*.454)
  quad([-w/2,0,z],[w/2,0,z],[w/2,h,z],[-w/2,h,z],hue,'ReflectedPane',[[u,.987],[u+.46,.987],[u+.46,.133],[u,.133]])
}

function tileRoof(x,z,w,d,h,rise,ridge){
  const half=w/2,L=ridge/2
  for(const [y,over,c] of [[h-.29,.04,shadow],[h-.18,.14,linen],[h-.06,.23,clay]]){
    box(x,y,z,w+over,.13,d+over,c)
  }
  const terracotta=0xe06c4d
  for(const side of [-1,1]){
    const row=(u,t)=>[x+u*(half+(L-half)*t),h+rise*t,z+side*d*.5*(1-t)]
    const point=(u,t)=>[x+side*(half+(L-half)*t),h+rise*t,z+u*d*.5*(1-t)]
    quad(row(-1,0),row(1,0),row(1,1),row(-1,1),terracotta)
    quad(point(-1,0),point(1,0),point(1,1),point(1,1),terracotta)
    for(const k of [-1,1])rod(row(k,0),row(k,1),.093,clay)
    for(let i=1;i<20;i++){
      const t=i/20
      rod(row(-1,t),row(1,t),.022,shadow,0,1,4)
      rod(point(-1,t),point(1,t),.022,shadow,0,1,4)
    }
    for(let a=-half+.07;a<half;a+=light?.314:.151){
      const t=Math.min(1,(half-abs(a))/(half-L)),end=row(0,t)
      rod([x+a,h,z+side*d/2],[x+a,end[1],end[2]],.043,tint(terracotta,.82+.35*rand()),0,1,5)
    }
  }
  rod([x-L,h+rise,z],[x+L,h+rise,z],.132,clay)
}
function pane(w,h){
  const wood=0x724b34
  box(0,h/2,.057,w+.14,h+.11,.088,shadow,'Ash')
  windowGlass(w,h,.161)
  for(const s of [-1,1]){
    box(s*w/2,h/2,.174,.063,h+.064,.08,linen)
    box(s*w*.25,.731*h,.174,w*.5,.026,.034,wood,'Ash')
  }
  for(let i=0;i<2;i++)box(0,h*i,.17,w+.054,.072,.076,linen,'Ash')
  box(0,h/2,.19,.065,h,.081,wood,'Ash')
}
function frenchWindow(shutters){
  const w=1.39,h=2.67
  pane(w,h)
  for(const s of [-1,1]){
    box(s*.834,h/2,.09,.194,h+.18,.18,clay)
    if(shutters){
      const x=s*1.237
      box(x,1.322,.119,.633,h,.092,0x293c36,'Ash')
      for(let j=0;j<23;j++)box(x,.115+j*.11,.182,.522,.051,.085,0x536556,'Ash')
      for(const i of [-1,1])box(x+.277*i,1.33,.2,.057,h,.085,0x556654,'Ash')
      for(const y of [.071,1.31,2.59])box(x,y,.205,.553,.072,.089,0x526651,'Ash')
    }
  }
  box(0,-.051,.14,1.93,.143,.32,linen)
  box(0,h+.12,.11,1.86,.25,.2,clay)
  for(let i=-6;i<=6;i++){
    const t=i/6
    box(.146*i,h+.23+.18*(1-t*t),.13,.144,.228,.24,i===0||abs(i)===6?linen:clay,0,-t*.39)
  }
  curve(t=>[(t-.5)*2,h+.307+.217*sin(pi*t),.21],18,.047,linen,0)
}
function dormer(small){
  const w=small?1.38:1.97,h=small?1.33:1.81,r=w/2
  box(0,h/2,-.99,w,h,2.11,clay)
  box(0,.014,.01,w+.244,.162,.57,linen)
  at(0,.104,.076,0,()=>pane(w-.471,h-.23))
  box(0,h,.075,w+.25,.137,.446,shadow)
  for(const s of [-1,1]){
    box(s*(r-.116),h*.5,.19,.119,h,.151,linen)
    const atTop=t=>[s*(r+.1)*(1-t),h+.119+.598*(small?t:t*t),.18]
    for(let i=0;i<12;i++){
      const a=atTop(i/12),b=atTop((i+1)/12)
      quad([a[0],h,.18],[b[0],h,.18],b,a,clay)
      quad(a,b,[b[0],b[1],-1.88],[a[0],a[1],-1.88],clay)
    }
    curve(atTop,14,.083,small?clay:linen,0)
    if(!small)blob(s*r,h+.2,.15,.092,.161,.09,linen,0,1)
  }
  box(0,h+.381,.209,.315,.259,.142,linen)
  if(!small){
    for(const s of [-1,1]){
      curve(t=>[s*(r+.151)*(1-t),h+.209+.584*t*t,.272],19,.036,0xffefda,0)
      curve(t=>[s*(r+.156)*(1-t),h+.135+.584*t*t,.272],19,.026,shadow,0)
      box(s*.462,h-.169,.231,.599,.115,.172,linen)
    }
    box(0,h/2,.236,.162,h,.16,clay)
  }
  blob(0,h+.76,.168,.111,.131,.111,linen,0,1)
}

function wing(x,z,w,h,high){
  const d=9.2
  const wall=(l,r,y,height)=>{
    box((l+r)/2,y+height/2,z-d/2,r-l,height,d,0x9e866e)
    at((l+r)/2,y,z,0,()=>rubble(r-l,height))
  }
  if(high)wall(x-w/2,x+w/2,0,h)
  else{
    wall(x-w/2,-1.14,0,h)
    wall(1.14,x+w/2,0,h)
    wall(-1.14,1.14,0,1.04)
    wall(-1.14,1.14,4.15,h-4.15)
    box(0,2.58,-3.74,2.302,3.16,.162,0x392d25,'Ash')
  }
  tileRoof(x,z-d/2,w+.61,d+.74,h,high?1.72:2.07,high?1.24:w-7.46)
  for(const s of [-1,1]){
    at(x+s*w/2,0,z-d/2,s*pi/2,()=>{
      rubble(d,h)
      for(const xx of [-3.13,0,3.13])for(const y of high?[1.24,4.86]:[1.24]){
        instance('SideWindow',xx,y,0,0,1,()=>frenchWindow(false))
      }
      for(const y of [.95,4.27,h-.44])box(0,y,.05,d,.138,.21,clay)
    })
    for(let i=0;i<(h-.27)/.31;i++){
      box(x+s*(w/2-.16),.15+i*.31,z,.49+(i%2)*.132,.297,.24,tint(clay,.91+rand()*.17))
    }
    if(high||s>0)pillar(x+s*(w/2-.74),0,z+.201,.05,h-.22,0x825435,'Brass')
    const xx=x+s*(w/2-1.15)
    box(xx,h+.526,z-4.38,.6,2.037,.6,clay)
    for(let i=0;i<3;i++)box(xx,h+1.22+i*.2,z-4.38,.77,.11,.77,i===0?linen:shadow)
  }
  for(const y of [.29,.98,4.31,h-.65]){
    box(x,y,z+.042,w,.141,.22,clay)
    box(x,y+.081,z+.069,w,.034,.19,linen)
  }
  for(let i=-w/2+.21;i<w/2;i+=.381)box(x+i,h-.431,z+.125,.12,.183,.263,linen)
}
function portico(){
  // Two inward-opening glazed leaves frame the view from the threshold in clp-000.
  for(const s of [-1,1]){
    box(1.12*s,2.581,.027,.172,3.194,.246,linen)
    at(1.022*s,1.064,-.027,s*1.335,()=>{
      const mid=.503*s
      box(mid,.345,0,1.013,.69,.079,0xa88a73,'Ash')
      box(mid,.345,.057,.796,.523,.042,0xbfa88e,'Ash')
      box(mid,.345,-.057,.796,.523,.042,0xbfa88e,'Ash')
      for(const y of [.072,.715,3.04])box(mid,y,0,1.042,.084,.144,0xf4e5cf,'Ash')
      for(const x of [0,s*1.018])box(x,1.519,0,.072,3.094,.144,0xd0b597,'Ash')
      at(mid,.742,0,0,()=>windowGlass(.946,2.286,.018))
      pillar(s*.931,.793,.089,.021,.244,0xc79949,'Brass')
      rod([s*.931,.969,.089],[s*.783,.969,.116],.018,gold,'Brass')
    })
  }
  // The stairs lead to the right-hand terrace. The portico itself is enclosed.
  for(let i=0;i<5;i++){
    box(7.83,.104*(i+1),4.092-i*.289,6.31,.208*(i+1),.314,0xe1c4a5)
    box(7.83,.208*(i+1)-.026,4.239-i*.289,6.37,.057,.054,linen)
  }
  box(7.835,.513,1.422,11.123,1.026,2.801,0xc1987d)
  box(7.835,1.012,1.439,11.139,.057,2.833,0xf0d0b3)
  box(0,.52,.99,3.33,1.04,2.04,0xd8b591)
  for(const [y,r,h,c] of [[0,2,1.02,0xcaa782],[.98,2.04,.086,linen],[4.61,2.018,.19,linen],[4.79,2.079,.138,0xb99069],[4.923,2.12,.165,linen]]){
    pillar(0,y,.385,r,h,c,0,1,48)
  }
  for(const s of [-1,1])for(const a of [.639,1.48]){
    const x=1.812*s*sin(a),z=.385+1.812*cos(a)
    box(x,1.22,z,.421,.41,.429,linen)
    pillar(x,1.41,z,.169,3.02,linen,0,.859,28)
    for(const [y,r,h,f] of [[1.406,.231,.087,.9],[1.49,.216,.069,.84],[4.27,.172,.095,1.04],[4.36,.169,.157,1.49],[4.516,.274,.103,.99]]){
      pillar(x,y,z,r,h,linen,0,f,24)
    }
  }
  for(let i=0;i<=27;i++){
    const a=pi*i/27,x=1.874*cos(a),z=.385+1.874*sin(a)
    pillar(x,1.051,z,.089,.12,linen,0,.696)
    pillar(x,1.163,z,.063,.149,linen,0,.653)
    blob(x,1.261,z,.078,.107,.078,linen,0,1)
    pillar(x,1.29,z,.038,.244,linen,0,1.376)
    pillar(x,1.514,z,.07,.071,linen)
  }
  for(const y of [1.119,1.608,1.685]){
    curve(t=>[1.874*cos(t*pi),y,.385+1.874*sin(t*pi)],56,.089,linen,0,9)
  }
  for(const y of [5.12,5.68,5.81]){
    curve(t=>[1.93*cos(t*pi),y,.385+1.93*sin(t*pi)],44,.022,iron,'Brass')
  }
  for(let j=0;j<=34;j++){
    const a=j*pi/34,x=1.93*cos(a),z=.385+1.93*sin(a)
    pillar(x,5.1,z,.013,.71,iron,'Brass')
    blob(x,5.63,z,.032,.042,.032,gold,'Brass')
  }
  at(0,-.156,0,0,()=>{
    pillar(0,4.01,1.49,.014,.89,iron,'Brass')
    blob(0,4.01,1.49,.133,.186,.133,0xdde9fc,'Crystal',2)
    for(let j=0;j<6;j++){
      const a=tau*j/6
      rod([.16*cos(a),4.21,1.49+.16*sin(a)],[.104*cos(a),3.81,1.49+.104*sin(a)],.011,iron,'Brass')
    }
    pillar(0,4.21,1.49,.196,.139,iron,'Brass',.14)
    pillar(0,3.736,1.49,.027,.091,iron,'Brass',4.41)
  })
}

function conservatory(){
  const r=2.39
  pillar(0,.03,0,r,1.07,0xd7b797,0,1,10)
  pillar(0,4.15,0,r+.247,1.349,0x54494c,'Ash',.058,10)
  pillar(0,5.51,0,.061,.235,gold,'Brass')
  for(let i=0;i<5;i++){
    const a=pi*(i+.5)/5,rho=r*cos(pi/10)
    at(rho*cos(a),0,rho*sin(a),pi/2-a,()=>{
      const w=r*2*sin(pi/10)
      at(0,1.07,0,0,()=>windowGlass(w,3.08,.011))
      for(const s of [-1,1])box(w*.24*s,1.245,.033,.641,.271,.069,0xb19580)
      for(let j=-2;j<=2;j++)box(j*w/4,2.59,.041,.036,3.16,.081,iron,'Brass')
      for(const y of [1.07,1.41,2.21,3.53,4.111])box(0,y,.053,w,.047,.081,iron,'Brass')
      for(let j=-2;j<=1;j++)curve(t=>[(j+.5+cos(pi*t)*.5)*w/4,3.53+.29*sin(pi*t),.061],9,.011,iron)
      rod([w/2,4.141,.19],[0,5.553,-rho],.052,iron,'Brass')
    })
  }
}
export function palace(){
  wing(-5.537,.51,8.17,8.47,true)
  wing(8.302,0,19.51,5.77,false)
  for(const x of [-7.43,-3.72])for(const y of [1.29,4.89]){
    at(x,y,.51,0,()=>frenchWindow(false))
  }
  for(const x of [3.24,6.96,10.68]){
    at(x,1.298,0,0,()=>frenchWindow(true))
    at(x,5.55,.143,0,()=>dormer(false))
  }
  at(0,5.55,.162,0,()=>dormer(true))
  at(14.75,0,.08,0,conservatory)
  portico()
}
