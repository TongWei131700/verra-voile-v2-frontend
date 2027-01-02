import {start,add,at,box,quad,instance,curve,pillar,blob,rod,cos,sin,pi,tau,rand,pick,tint,light,abs} from './geometry.mjs'
import {palace,rubble} from './pascalette-palace.mjs'
import {ceremony} from './pascalette-ceremony.mjs'
import {posy} from './pascalette-flora.mjs'
export {dayMaps as surfaceMaps} from './pascalette-surfaces.mjs'
export const atmosphere='pascalette-day-exterior'
const iron=0x637568,limestone=0xe7d5ba

function coast(){
  const point=(a,b)=>[54*sin(a)*cos(b),54*sin(b),-54*cos(a)*cos(b)]
  for(let i=0;i<72;i++)for(let j=0;j<32;j++){
    const u=i/72,t=(i+1)/72,v=j/32,w=(j+1)/32,a=(u-.5)*tau,b=(t-.5)*tau,c=pi/2-v*2,d=pi/2-w*2
    quad(point(a,c),point(a,d),point(b,d),point(b,c),0xffffff,'Riviera',[[u,v],[u,w],[t,w],[t,v]])
  }
  for(let k=0;k<3;k++){
    const p=a=>{
      const r=44-k*3,high=4.7+1.44*cos(6*a+k)+.66*sin(15*a)+.431*sin(26*a+k)+.192*cos(a*88)
      return [r*sin(a),high-1.042*k,-r*cos(a)]
    }
    for(let i=0;i<360;i++){
      const a=p(i*.012-2.16),b=p((i+1)*.012-2.16)
      quad([a[0],-5,a[2]],[b[0],-5,b[2]],b,a,[0x869eaa,0x75897d,0x5d7357][k],3)
    }
  }
  // A thin blue band and layered low islands beyond the garden.
  quad([-42,-1.68,27],[-42,.7,43],[42,.7,43],[42,-1.68,27],[0x629f99,0x3e94ce,0x589dcb,0x4a928e],3)
  for(let j=0;j<3;j++){
    const p=t=>[-24+j*18+14*t,.53+sin(pi*t)*(.953+.211*sin(19*t)+.147*cos(31*t)+.063*sin(97*t)),40]
    for(let i=0;i<88;i++){
      const a=p(i/88),b=p((i+1)/88)
      quad([a[0],0,40],[b[0],0,40],b,a,0x7a9dc2,3)
    }
  }
  for(let i=0;i<450;i++){
    const x=rand()*43-21,z=30+rand()*11
    box(x,.019-1.68+(z-27)*2.38/16,z,.23+rand()*.7,.012,.039,0xa8cdd6,3)
  }
}

// Irregular clusters on the ends of forking boughs. The foliage silhouette is made
// of many overlapping, differently tilted sprays, with a separate shaded core.
function crown(x,y,z,r,h,olive=false){
  const variant=Math.floor(rand()*5)
  instance((olive?'Olive':'PinParasol')+variant,x,y,z,rand()*tau,[r,h,r],()=>{
    const base=olive?pick([0x4a7232,0x718c38,0x879747,0x62824a]):pick([0x62723f,0x79883f,0x517343,0x537344])
    blob(0,0,0,.74,.73,.72,tint(base,.54),'Leaf',2)
    const n=olive?(light?83:179):(light?55:106)
    for(let i=0;i<n;i++){
      const a=i*2.399,y=(i+.5)*2/n-1,p=Math.sqrt(1-y*y),r=.61+.383*rand()
      const x=r*p*cos(a),z=r*p*sin(a),h=r*y
      at(x,h,z,rand()*tau,()=>{
        const s=(olive?.146:.256)+rand()*.154,l=rand()*.62-.31,c=tint(base,(.91+.47*y)*(.74+rand()*.64))
        quad([-s,-s,-l],[s,-s,-l],[s,s,l],[-s,s,l],c,'Pine',[[0,1],[1,1],[1,0],[0,0]])
        if(!light)quad([-s,l,-s],[-s,-l,s],[s,-l,s],[s,l,-s],c,'Pine',[[0,1],[1,1],[1,0],[0,0]])
      })
    }
  })
}
function pine(x,z,h,y=0){
  const end=[x+.43,y+h*.677,z-.16]
  rod([x,y,z],end,h*.027,0x6a5846,'Ash',.543,10)
  for(let j=0;j<11;j++){
    const a=j*2.39,r=(.071+rand()*.289)*h
    const joint=[x+r*cos(a)*.607,y+h*(.621+.161*rand()),z+r*sin(a)*.73]
    rod([x+.246,y+h*(.36+rand()*.212),z],joint,h*.013,0x705443,'Ash',.39)
    for(const s of [-1,1]){
      const b=a+.213*s,p=[x+r*cos(b),y+h*(.968-.417*r/h+rand()*.117),z+r*sin(b)]
      rod(joint,p,h*.0079,0x745e4b,'Ash',.38)
      crown(...p,(.126+rand()*.097)*h,h*(.103+.047*rand()))
    }
  }
}
function fanPalm(x,z,h){
  instance('SilverFan',x,0,z,rand()*tau,[h/5.06,h/4.74,h/5.06],()=>{
    pillar(0,0,0,.211,4.48,0x5e4236,'Ash',.783)
    for(let i=0;i<73;i++){
      const r=.193-.00061*i
      pillar(0,i*.057,0,r,.073,0x744f37,'Ash',1.136,8)
    }
    for(let i=0;i<47;i++){
      at(0,4.307,0,i*2.39,()=>{
        const angle=-.767+i*.0454+rand()*.169,a=cos(angle),b=sin(angle)
        const c=pick([0x879c92,0x789584,0x5e7a66,0xb9c4ac,0x7e9286])
        const base=[.743*a,.743*b,0]
        rod([0,0,0],base,.035,0x9a8657,'Ash',.487)
        const n=light?11:22
        for(let j=0;j<n;j++){
          const t=(j/n-.5)*1.798,l=.59+rand()*.331
          const f=(q,d,y)=>[base[0]+d*a*cos(q),base[1]+d*b*cos(q)+y, d*sin(q)]
          const p=f(t,l,-.206),q=f(t+.049,l*.98,-.109)
          quad(base,p,q,base,c,'Leaf')
          quad(base,q,f(t+.094,l*.78,-.174),base,tint(c,.647),'Leaf')
          quad(p,f(t,l*1.09,-.31-rand()*.27),q,p,c,'Leaf')
        }
      })
    }
  })
}
function agave(x,y,z,s){
  instance('Agave',x,y,z,rand()*tau,s,()=>{
    for(let i=0;i<57;i++)at(0,0,0,2.4*i,()=>{
      const t=i/57,h=.171+1.1*t,w=1.119-.912*t,c=pick([0x668273,0x88a396,0x4c6453])
      const base=[0,0,0],tip=[w,h,0]
      for(const j of [-1,1]){
        const mid=[w*.631,h*.52+.11,.098*j],ridge=[.539*w,.476*h,0]
        quad(base,mid,tip,ridge,j>0?c:tint(c,.71),'Leaf')
        rod(mid,tip,.005,0xafbd95,'Leaf',.03,3)
      }
    })
  })
}
function urn(x,y,z,r){
  pillar(x,y,z,r*.747,r*1.19,0xb77450,'Ash',1.267,26)
  pillar(x,y+r*1.147,z,r,.153*r,0xc38759,0,1,28)
  pillar(x,y+r*1.27,z,r*.931,.032,0x605144,0,1,24)
}
function wicker(x,z,a){
  instance('Cane',x,1.073,z,a,1,()=>{
    const wood=0xb68753
    for(const s of [-1,1])for(const q of [-1,1])rod([s*.297,0,q*.265],[s*.238,.401,q*.218],.022,wood,'Ash',1.45)
    pillar(0,.342,0,.363,.071,wood,'Ash',1,32)
    blob(0,.44,0,.334,.074,.314,0xfffcf8,'Satin',2)
    const cane=(t,h)=>[.366*cos(t*pi),.37+h*(.29+.151*sin(t*pi)),.368*sin(t*pi)-.056]
    for(let j=0;j<27;j++)curve(t=>cane(t,j/26),31,j===26?.019:.012,tint(wood,.894+rand()*.45),'Rattan',5)
    for(let j=0;j<=36;j++)rod(cane(j/36,0),cane(j/36,1),.009,wood,'Rattan',1,5)
    blob(0,.647,.081,.289,.196,.117,0xfff7e7,'Satin',2)
  })
}
function porticoFurniture(){
  // Ochre and blue ceramic inlay, café table and curved woven cane backs.
  for(let i=-9;i<=9;i++)for(let j=0;j<12;j++){
    const x=i*.186,z=.286+j*.177
    if(Math.hypot(x,z-.385)>1.78)continue
    box(x,1.068,z,.183,.009,.174,tint(0xdca968,.864+rand()*.227),'Limestone')
    const a=x+.09,b=z+.084
    quad([a-.038,1.075,b],[a,1.075,b+.038],[a+.038,1.075,b],[a,1.075,b-.038],0x536a7e,'Porcelain')
  }
  for(const s of [-1,1]){
    wicker(s*.735,1.162,s*2.318)
    urn(s*1.024,1.077,.421,.264)
  }
  pillar(0,1.08,1.362,.043,.49,iron,'Ash')
  pillar(0,1.546,1.362,.374,.046,limestone,'Porcelain',1,36)
  posy(0,1.592,1.514,.341)
  for(const s of [-1,1]){
    pillar(s*.223,1.593,1.286,.091,.012,0xf5f2dc,'Porcelain',1,24)
    pillar(s*.223,1.605,1.286,.042,.071,0xfff9ec,'Porcelain',1.33,22)
    pillar(s*.223,1.675,1.286,.051,.002,0x58301e,'Porcelain',1,22)
    curve(t=>[s*(.273+.026*sin(t*pi)),1.639+.022*cos(t*pi),1.286],12,.006,0xfffbf8,'Porcelain',6)
  }
  pillar(0,1.592,1.267,.113,.017,0xfffaee,'Porcelain',1.066,24)
  for(let j=0;j<3;j++)blob((j-1)*.056,1.642,1.266,.051,.038,.044,0xdca057,'Ash',2)
}
function wroughtChair(x,y,z,a){
  instance('IronChair',x,y,z,a,1,()=>{
    for(const s of [-1,1]){
      for(const i of [-1,1])rod([.253*s,.013,i*.216],[.213*s,.44,.185*i],.014,iron,'Brass')
      rod([.213*s,.44,.186],[.23*s,.826,.265],.016,iron,'Brass')
      curve(t=>[s*(.103+.079*cos(t*tau)),.663+.144*sin(t*tau),.232+.027*sin(t*tau)],18,.009,iron)
    }
    curve(t=>[.23*cos(t*pi),.823+.136*sin(t*pi),.267],19,.017,iron)
    box(0,.448,0,.46,.037,.452,iron,'Brass')
    blob(0,.48,0,.302,.038,.278,0xfff2d5,'Satin',2)
  })
}
function cafeSet(x,y,z,r,umbrella){
  pillar(x,y,z,.234,.057,iron,'Brass',.61,24)
  pillar(x,y,z,.043,.784,iron,'Brass')
  pillar(x,y+.772,z,r,.045,limestone,'Porcelain',1,42)
  if(umbrella){
    pillar(x,y+.781,z,.031,2.182,0x9f7547,'Ash')
    for(let j=0;j<8;j++){
      const p=i=>[x+1.336*cos(i*pi/4),y+2.511,z+1.336*sin(i*pi/4)]
      const peak=[x,y+2.911,z]
      quad(peak,p(j),p(j+1),peak,j%2?0xfffdf7:0xf7f0de,'Satin')
      rod(p(j),peak,.013,0x96765a,'Ash')
    }
  }
  posy(x+.197,y+.821,z,.532)
  for(let i=0;i<3;i++){
    const a=i*tau/3
    wroughtChair(x+(r+.32)*sin(a),y,z+(r+.32)*cos(a),a)
  }
}

function grounds(){
  coast()
  box(0,-.316,-2.86,54,.623,30.54,0xdac397,'Gravel')
  box(0,-.059,.9,42,.113,16.94,0xf0c7a3,'Gravel')
  box(5.02,-.162,12.082,20.134,.328,6.243,0xf4e9d9,'Gravel')
  // Entrance to the lower hall on the west side of the gravel garden.
  at(-6.998,-2.588,12.467,0,()=>{
    box(0,1.314,-.15,4,2.636,.266,0x947c6b)
    rubble(4,2.635)
    box(0,.621,.023,2.41,1.264,.028,0x171a19,3)
    for(let j=0;j<23;j++){
      const p=(i,r)=>[r*cos(pi*i/23),1.24+r*sin(pi*i/23),.039],b=[0,1.24,.039]
      quad(p(j,1.21),p(j+1,1.21),b,b,0x171a19,3)
      quad(p(j,1.21),p(j+1,1.21),p(j+1,1.382),p(j,1.382),tint(0xb4886b,rand()*.37+.73))
    }
    for(let i=0;i<27;i++)pillar(-1.926+i*.15,2.64,0,.014,.806,iron,'Brass')
    box(0,3.431,0,4,.031,.046,iron,'Brass')
  })
  box(5.074,-1.391,13.46,20.33,2.74,3.557,0xc9b69b,'Gravel')
  at(5.074,-2.752,15.246,0,()=>rubble(20.33,2.778))
  box(0,-3.157,18.768,58,1.023,6.97,0xe8b894,'Gravel')
  box(0,-3.641,19.23,67,1.089,28,0x899769,'Gravel')
  box(0,-3.03,24.8,64,.83,13.54,0x8a9c54,'Gravel')
  for(const [x,w] of [[-15.943,13.88],[20.982,11.667]]){
    box(x,-1.436,13.721,w,2.836,3.414,0x97804f,'Gravel')
    for(let j=0;j<6;j++)crown(x+(rand()-.5)*w,.15,14.32+rand()*.95,1.521,1.214,true)
  }
  box(-7.021,-2.867,14.953,4.034,.537,5.133,0xe4bc93,'Gravel')
  for(let i=0;i<38;i++)box(-4.88+.531*i,.044,15.187,.523,.089,.243,tint(0xcebea9,.82+rand()*.3))
  for(const [x,z,h] of [[-4.47,14.67,4.392],[5.821,14.335,3.363],[17.166,5.314,6.14]])fanPalm(x,z,h)
  for(const [x,z,s] of [[-7.593,2.6,1.27],[2.62,3.411,1.034],[14.85,3.52,1.12],[12.856,11.34,1.2],[1.761,11.46,.61],[-2.81,11.43,.66],[9.824,13.57,.691]])agave(x,0,z,s)
  for(const x of [-4,11.79]){
    urn(x,0,8.721,.384)
    for(let j=0;j<11;j++){
      const a=j*2.39
      const height=1.23+rand()*.867
      // The potted plants alongside the chairs have narrow, arcing leaves.
      const root=[x,.422,8.721],top=[x+.245*sin(a),height-.241,8.721+.246*cos(a)]
      rod(root,top,.026,0x677442,'Ash',.41)
      for(let k=0;k<16;k++){
        const theta=k*2.4+a,d=.11+.284*k/16,h=.48-.026*k
        const leaf=(t,w)=>{
          const r=t*d,b=.032*w*sin(pi*t)
          return add(top,[r*cos(theta)-b*sin(theta),h*t-.237*t**3+.017*Math.abs(w)*sin(t*pi),r*sin(theta)+b*cos(theta)])
        }
        for(let j=0;j<4;j++)for(const w of [-1,1]){
          const t=j/4,q=t+.25
          quad(leaf(q,0),leaf(t,0),leaf(t,w),leaf(q,w),tint(0x688042,.94+.24*cos(theta*w)),'Leaf')
          if(j===0)quad(top,leaf(q,0),leaf(q,w),top,0x667845,'Leaf')
        }
      }
    }
  }
  for(const [x,z] of [[-3.84,3.33],[-1.817,3.746],[3.56,3.191],[12.127,3.317],[13.68,2.713],[15.711,2.69],[-9.433,2.818],[9.06,11.817],[4.23,14.27]])crown(x,.51,z,.782,.686,true)
  for(let j=0;j<13;j++){
    const x=-9.49+j*.703
    crown(x,.39,2.457,.719,.483,true)
  }
  for(const s of [-1,1]){
    for(let i=0;i<6;i++)pine(3.57+s*(17.642+rand()*5.3),i*4.051-11.648,7.158+rand()*4.524)
    for(let j=0;j<11;j++){
      const x=3+s*(14.06+rand()*4.63)
      crown(x,1.09,j*2.3-6,2.17,1.821,true)
    }
    for(let j=0;j<5;j++)pine(s*(15.941+j*2.23),19.171,6.234+rand()*4.882,-3.141)
  }
  for(let i=0;i<9;i++)pine(-17.944+i*5.123,-14.93,6.641+rand()*6.313)
  box(0,-3.41,-17.6,69,4.91,33.091,0x8b9953,'Gravel')
  for(let j=0;j<18;j++){
    const x=-29+3.512*j
    crown(x,1.539,-19.747,3.29,2.594,true)
    for(const s of [-1,1])crown(s*21.58,1.736,j*1.836-20.4,2.849,2.725,true)
  }
  for(let i=0;i<19;i++)crown(-25.2+i*2.84,-1.513,21.53,2.31,1.539,true)
  // The tree belt and orchard below the terrace reveal only a sliver of sea.
  for(let i=0;i<23;i++){
    const x=-25+i*2.23,h=1.219+.73*rand()+.493*sin(i*2.454)
    crown(x,h-1.662,19.511+rand()*2.13,1.887,h,true)
    if(i%3===0)crown(x+.973,.239,22.944,1.739,1.218,true)
  }
  for(let j=0;j<13;j++){
    const x=-19+j*3.146
    for(let i=0;i<6;i++)crown(x,-2.48,23+1.017*i,.919,1.361,true)
  }
  for(let i=0;i<6;i++){
    const x=-4.36+3.49*i
    crown(x,-2.06,15.8,.823,.891,true)
    for(let j=0;j<3;j++)crown(x+.517*j,-2.46,15.78,.56,.468,true)
  }
  for(let j=0;j<56;j++){
    const x=-4.92+20*rand(),z=9.4+rand()*5.67
    if(Math.abs(x)<.975 && z<12.73)continue
    blob(x,.012,z,.043,.027,.042,0xdbcebf,'Gravel',1)
  }
  cafeSet(4.617,1.041,1.521,.513,true)
  cafeSet(10.245,1.041,1.511,.52,true)
  cafeSet(7.381,1.041,1.521,.472,false)
  // The loose bistro chairs at the centre of clp-011 are cleared for the ceremony.
  // Freestanding pale iron swing, visible to the right of the seats in clp-011.
  for(const s of [-1,1]){
    const x=8.81+.863*s
    for(const q of [-1,1])rod([x,.023,8.11+.53*q],[x,2.119,8.11],.026,iron,'Brass')
    rod([8.81+.65*s,2.106,8.11],[8.81+.65*s,.433,8.11],.009,iron,'Brass')
  }
  box(8.81,2.134,8.11,1.849,.063,.064,iron,'Brass')
  box(8.81,.433,8.11,1.414,.042,.434,0xc6b387,'Ash')
}
export function assemble(){
  start(false)
  grounds()
  palace()
  porticoFurniture()
  ceremony()
}
export const camera={
  views:[
    ['庭院仪式',0,1.674,14.25,0,.073,54],
    ['门廊花艺',-.572,1.352,8.903,.217,.038,55],
    ['玻璃花房',10.193,2.31,8.81,.41,.138,61],
    ['海景',0,2.494,-1.575,pi,-.036,57],
    ['正立面',3.49,8.14,34.86,0,-.105,40]
  ],
  portrait:[.26,-.031,-9,.12],bounds:[-17,21,-1.59,36],
  tour:[[.04,1.44,10.296,-.034,.072,55],[-.21,1.519,8.614,.172,.008,57],[-1.41,3.21,12.82,.173,-.096,56]]
}
