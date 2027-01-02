import {start,at,add,pick,tint,rand,box,blob,quad,pillar,rod,curve,glow,cos,sin,tau,light} from './geometry.mjs'
import {landscape,pine,cypress,blocks} from './garden.mjs'
import {bouquet,chair,aisle,archway,lamp,candle,garland,motes,gold,spray} from './decor.mjs'
const cream=0xfff2d4,wall=0xf1e3d7, ivory=0xfffdf2, trim=0xe8d8ba, wood=0xb08354, pi=Math.PI
function windows(){
  // Horizontal picture window and adjacent glazed opening on the short wall.
  for(const [x,w] of [[-3.096,1.34],[1.4,1.92],[3.35,.82]]){
    box(x,1.68,-5.52,w,3.36,.24,wall)
    box(x,.063,-5.38,w,.126,.09,trim)
  }
  for (const [x,w,b,t] of [[-.9925,2.88,.915,2.398],[2.65,.64,.12,2.43]]){
    box(x,b/2,-5.52,w,b,.24,wall)
    box(x,(3.36+t)/2,-5.52,w,3.36-t,.24,wall)
    box(x,b,-5.39,w+.19,.093,.32,trim)
    box(x,t+.109,-5.37,w+.15,.095,.18,0xd8cdb9)
    for(let s of [-1,1]){
      box(x+s*w/2,(t+b)/2,-5.42,.065,t-b,.28,ivory)
      box(x,(b+t)/2+s*(t-b)/2,-5.42,w,.062,.31,ivory)
    }
  }
  for(let i=0;i<5;i++)box(-2.42+.716*i,1.65,-5.366,.028,1.45,.042,trim)
  box(-.99,1.91,-5.366,2.88,.026,.042,trim)
  at(-3.67,0,0,pi/2,()=>{
    for(const [low,high] of [[-5.5,-3.76],[-2.49,-1.39],[-.24,1.10],[2.53,5.52]]){
      box((low+high)/2,1.68,0,high-low,3.36,.22,wall)
      box((low+high)/2,.085,.11,high-low,.17,.08,trim)
    }
    for(const [x,w,b] of [[-3.125,1.29,1.25],[-.815,1.18,.07],[1.815,1.46,1.25]]){
      const top=2.59
      box(x,b/2,0,w,b,.22,wall)
      box(x,(3.36+top)/2,0,w,3.36-top,.22,wall)
      box(x,b,.024,w+.18,.084,.41,wood)
      box(x,top+.116,.189,w+.21,.13,.145,trim)
      for(const s of [-1,1]){
        box(x+s*w/2,(top+b)/2,.078,.108,top-b,.29,ivory)
        box(x,(b+top)/2+s*(top-b)/2,.08,w,.123,.26,ivory)
      }
      box(x,(top+b)*.5,.174,.026,top-b,.035,ivory)
      for(const h of [.34,.69])box(x,b+(top-b)*h,.171,w,.033,.035,trim)
      if(b<1){
        box(x,1.01,.106,w,.066,.11,wall)
        box(x+.44,1.097,.24,.197,.054,.085,wood)
      }else{
        pillar(x-.19,b+.05,.18,.089,.17,0xb3946f);bouquet(x-.19,b+.24,.18,.195)
      }
    }
  })
}
function niche(){
  at(3.605,0,0,-pi/2,()=>{
    for(let i=0;i<22;i++)box(-5.25+i*.5,1.68,-.19,.501,3.40,.33,wall)
    box(-1.46,1.39,-.019,1.68,1.86,.039,0xa9967a)
    blocks(-1.46,.52,.015,1.63,1.79,.175,0xb69977)
    box(0,.07,.023,11,.14,.12,trim)

    for(const s of [-1,1]){
      box(-1.46+s*.95,.91,.113,.39,1.82,.49,0xb4a282)
      blocks(-1.46+s*.95,0,.368,.382,1.82,.151,0xead6b4)
    }
    box(-1.46,.17,.22,2.37,.35,.79,trim)
    for(let i=0;i<15;i++){
      const a=(i+.5)*pi/15
      box(-1.46+Math.cos(a)*.946,1.81+.443*Math.sin(a),.16,.209,.34,.49,tint(0xe9d8b8,.8+rand()*.25),0,Math.atan2(-.443*Math.cos(a),.946*Math.sin(a)))
    }
    box(-1.46,.82,.17,1.52,.89,.27,0xb6a384)
    blocks(-1.46,.35,.316,1.51,.91,.136,0xc5b08a)
    for(let i=0;i<11;i++){
      const x=-2.05+rand()*1.12,z=.36+rand()*.2
      candle(x,.35,z,.13+rand()*.29,.052)
    }
    for(let j=0;j<7;j++)box(.702+j*.49,1.68,.16,.495,3.36,.5,0xbbad98)
    blocks(2.17,0,.42,3.44,3.36,.138,0xdfc8a6,.046)
    at(.45,0,.16,-pi/2,()=>blocks(0,0,.007,.5,3.36,.15,0xdac9ae))
    at(3.89,0,.16,pi/2,()=>blocks(0,0,.007,.5,3.36,.15,0xdac9ae))

  })
}
function chandelier(z,scale){
  const cy=2.696
  pillar(0,cy,z,.026,.72,gold,'Brass')
  for(const [rad,dy] of [[.51,0],[.315,-.169],[.164,-.284],[.14,.411]]){
    const r=rad*scale,y=cy+dy*scale
    curve(t=>[r*cos(t*tau),y,z+r*sin(t*tau)],32,.014,gold)
    const n=Math.ceil(rad*(light?52:90))
    for(let i=0;i<n;i++){
      const a=i*tau/n,x=r*cos(a),zz=z+r*sin(a),h=(i%2?.147:.102)*scale
      pillar(x,y-h,zz,.004,h,gold,'Brass',1,4)
      blob(x,y-h,zz,.024,h*.55,.024,0xfff2d8,'Crystal')
      blob(x+.004,y-h*.8,zz+.015,.01,.016,.01,0xfff5d3,2)
      if(i%4===1)glow(x,y-h,zz,.139)
    }
  }
  for(let j=0;j<10;j++){
    const a=j*tau/10,s=sin(a),c=cos(a)
    const point=(r,h)=>[r*c*scale,cy+h*scale,z+r*s*scale]
    curve(t=>point(.15+.34*t,.414-.412*t-.118*sin(pi*t)),10,.009,gold)
    curve(t=>point(.054+.55*t,-.145-.137*sin(pi*t)+.195*t**4),10,.014,gold)
    for(let k=1;k<12;k++)blob(...point(.15+.34*k/12,.414-.412*k/12-.118*sin(pi*k/12)),.02,.02,.02,0xfaf5ef,'Crystal')
    const [x,y,zz]=point(.604,.045)
    pillar(x,y,zz,.045,.052,gold,'Brass',1.21)
    pillar(x,y+.05,zz,.025,.114,ivory,'Candle')
    lamp(x,y+.185,zz,.029,.232)
  }
  lamp(0,cy-.357*scale,z,.049,.36)
}
function swags(){
  // Gathered silk vault flowing from the spine to the carved side cornices.
  for(const side of [-1,1]){
    for(let i=0;i<5;i++){
      const z=-5.45+i*2.19
      const point=(u,v)=>{
        const wave=sin(pi*u),fold=cos(50.26*v+1.4*wave)
        return [side*(.11+3.44*u),3.161-.426*wave+.06*fold-.146*sin(pi*v)*wave,z+2.18*v+.04*wave]
      }
      for(let a=0;a<19;a++)for(let b=0;b<41;b++){
        const u=a/19,v=b/41,t=(a+1)/19,w=(b+1)/41
        quad(point(u,v),point(t,v),point(t,w),point(u,w),tint(0xfff9f4,.84+.16*cos(v*50.26)),'Satin')
      }
      curve(t=>point(t,.002),20,.009,gold)
      for(let k=0;k<9;k++){
        const [x,y,zz]=point(.12+k*.092,.003)
        lamp(x,y-.052,zz,.017,.094)
      }
    }
    // Suspended flowered borders above the side aisles, clear of the centre sightline.
    for(let i=0;i<=38;i++){
      const z=-4.85+i*.246,x=side*(2.67+.093*sin(i*.43))
      const y=2.696+.031*cos(i*1.33)
      bouquet(x,y,z,.151+.059*rand())
      for(let j=0;j<3;j++)spray(x+.28*(rand()-.5),y,z+j*.076,.17+rand()*.32+.19*(1+sin(i*.56)))
      if(i%2===0)lamp(x-side*.107,y-.196,z,.022,.155)
    }
    for(const [h,d] of [[.156,.093],[.76,.047],[2.69,.14],[2.82,.19],[3.068,.273]]){
      box(side*3.48,h,0,d,.083,10.92,trim)
      box(side*(3.48-d*.5),h-.038,0,.02,.019,10.92,gold,'Brass')
    }
    for(const z of [-4.47,-.46,2.99,4.93]){
      const x=side*3.369
      pillar(x,0,z,.096,2.74,cream)
      for(const h of [.08,.17,2.53,2.67])pillar(x,h,z,.139,.068,gold,'Brass')
      for(const d of [-1,1]){
        rod([x,1.43,z],[x-side*.21,1.67,z+d*.124],.017,gold,'Brass')
        candle(x-side*.21,1.67,z+d*.124,.167,.031)
      }
    }
  }
  box(0,3.16,0,.26,.116,11,trim)
  for(const z of [-1.41,1.78])chandelier(z,z===1.78?.88:.72)
}
function curtain(cx,z,w,height,side){
  const p=(u,v)=>{
    const f=sin(pi*v),fold=cos(u*13*pi+.4*v)
    return [cx+side*w*((u-.5)*(1-.76*f)+.29*f),height*(1-v),z+.056*fold+.08*f]
  }
  for(let i=0;i<40;i++)for(let j=0;j<15;j++){
    const u=i/40,v=j/15,t=(i+1)/40,r=(j+1)/15
    quad(p(u,v),p(t,v),p(t,r),p(u,r),tint(0xfff4ea,.93+.07*cos(u*13*pi)),'Veil')
  }
  for(let j=0;j<3;j++)curve(t=>add(p(t,.565+.009*j),[0,0,.034]),22,.014,gold)
}
function room(){
  // Oak parquet, picture opening, recessed stone hearth and a dressed door.
  for(let i=0;i<40;i++){
    const x=-3.65+.184*i
    for(let j=0;j<11;j++){
      const z=-6.65+1.22*j+(i%3)*.4
      quad([x,0,z],[x,0,z+1.218],[x+.182,0,z+1.218],[x+.182,0,z],tint(0xbd7851,.66+rand()*.5),'Floor')
    }
  }
  box(0,-.08,0,7.68,.15,11.32,0x4e3326,'Floor')
  box(0,1.68,5.59,7.56,3.36,.25,wall)
  box(0,1.27,5.416,1.94,2.54,.155,wood,'Timber')
  for(const s of [-1,1]){
    for(let j=0;j<2;j++){
      box(s*.48,.66+1.22*j,5.326,.84,1.11,.042,gold,'Brass')
      box(s*.48,.66+1.22*j,5.292,.76,1.03,.028,wood,'Timber')
    }
    blob(s*.107,1.15,5.21,.065,.065,.083,0xe6bd70,'Brass',1)
  }
  box(0,3.42,0,7.64,.14,11.43,ivory)
  windows();niche();swags()
  for(const s of [-1,1]){
    curtain(s*1.608,-4.97,1.37,2.9,s)
    curtain(s*1.17,5.03,.78,2.91,s)
    for(const z of [-3.04,-.44,3.07])at(-3.39,0,z,pi/2,()=>curtain(0,0,.56,2.76,1))
  }
  for(const z of [-4.35,4.48])for(const s of [-1,1]){
    const x=s*2.74
    pillar(x,0,z,.228,.163,trim)
    pillar(x,.15,z,.145,.87,ivory,0,.72,16)
    pillar(x,1,z,.192,.21,gold,'Brass',1.5)
    bouquet(x,1.31,z,.41)
  }
  for(let i=0;i<16;i++)candle(-2.19+i*.17,.96,-5.29,.093+rand()*.32,.033)
  garland(t=>[3.006,2.1+.26*sin(pi*t),-2.5+t*2.07],10,.172)
  for(let j=0;j<11;j++)candle(2.89,.35,-2.2+j*.14,.18+rand()*.4,.05)
}
function style(){
  aisle(true)
  archway(-3.65,.026,1.17,1.27,.202)
  // Pleated silk behind the vows table. The original picture window remains visible.
  const panel=(u,v)=>[(u-.5)*3.2*(1+.12*(1-v)),.012+v*2.97,-4.827+.052*cos(u*93+.42*v)]
  for(let i=0;i<120;i++){
    const u=i/120,t=(i+1)/120
    quad(panel(u,0),panel(t,0),panel(t,1),panel(u,1),tint(0xfff1e8,.85+.15*cos(93*u)),'Veil')
  }
  for(let i=-7;i<=7;i++){
    const x=i*.21
    pillar(x,.1,-4.68,.003,2.72,gold,'Brass',1,4)
    for(let j=0;j<12;j++){
      const y=.14+j*.219+rand()*.089
      lamp(x,y,-4.68,.009,.061)
    }
  }
  for(let j=0;j<110;j++){
    const x=j*.015-.82
    box(x,.393,-4.11+.026*cos(x*54),.017,.782,.036,tint(ivory,.87+.13*cos(x*54)),'Satin')
  }
  for(const s of [-1,1])for(let i=0;i<7;i++){
    const x=s*(1.27+i*.312),z=-4.16+.44*cos(i*1.73)
    bouquet(x,.211,z,.29)
  }
  for(let i=0;i<5;i++){
    const z=-1.65+i*1.23
    for(const s of [-1,1])for(let j=0;j<3;j++)chair(s*(1.338+j*.705),z+.062*j,s*.106)
  }
  for(const s of [-1,1]){
    for(let j=0;j<4;j++){
      const x=s*(1.7+j*.27),z=-3.24+rand()*.24
      bouquet(x,.146,z,.246)
      candle(x,0,z+.26,.286+rand()*.32)
    }
    for(let j=0;j<5;j++){
      const x=s*(1.76+j*.27),h=1.09+rand()*.37,z=-3.79
      pillar(x,0,z,.11,.08,gold,'Brass')
      pillar(x,0,z,.018,h,gold,'Brass')
      candle(x,h,z,.31+rand()*.18)
    }
  }
  box(0,.797,-4.37,1.64,.073,.56,ivory,'Satin')
  for(const s of [-1,1])for(const z of [-4.6,-4.18])pillar(s*.661,0,z,.037,.79,gold,'Brass')
  garland(t=>[t*1.24-.62,.915,-4.247],8,.163)
  for(const x of [-.776,.776])candle(x,.83,-4.35,.432)
  motes(true)
}
export function assemble(){
  start(true);landscape()
  box(0,-3.12,0,80,.12,80,0x99aa5b,'Grass')
  for(let i=-6;i<7;i++)cypress(i*3.89+.19,-21,4.26+rand()*2.12,-3)
  for(let j=-4;j<5;j++)cypress(-17,j*3,5+rand()*3,-3)
  pine(-8.99,-15.4,6.7,-3.1);pine(-13,4,8.004,-3.1)
  room();style()
}
export const camera={views:[['临窗厅',0,1.42,4.92,0,.069,58],['横窗',-.79,1.43,-.25,.205,.046,54],['石龛',.09,1.54,-.5,1.254,.018,66],['宾客席',-1.55,1.385,2.647,.239,.05,60],['入口',0,1.485,-2.255,pi,0,63]],bounds:[-2.8,2.8,-3.9,4.91],portrait:[.051,.005,-18,.008],tour:[[.04,1.489,3.75,-.017,.04,57],[-.39,1.42,1.77,.082,.044,57],[.16,1.57,.67,-.04,.062,58]]}
