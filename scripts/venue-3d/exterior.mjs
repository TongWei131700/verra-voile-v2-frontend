import {start,at,cos,sin,curve,glow,pick,tint,rand,box,blob,quad,pillar,rod} from './geometry.mjs'
import {landscape,pine,cypress,bush,blocks} from './garden.mjs'
import {bouquet,chair,festoon,aisle,archway,lamp,candle,garland,motes,gold,spray} from './decor.mjs'
const stone=0xc6ad96, cream=0xffeac9,grey=0x998976,dark=0x283138,pi=Math.PI
function arch(x,y,z,r,trim,depth,color,n=15,fill=dark){
  for(let i=0;i<n;i++){
    const a=pi*i/n,b=pi*(i+1)/n,t=(a+b)/2
    const p=t=>[x+Math.cos(t)*r,y+Math.sin(t)*r,z]
    if(fill)quad([x,y-.018,z],p(a),p(b),[x,y-.018,z],fill)
    box(x+Math.cos(t)*(r+trim/2),y+Math.sin(t)*(r+trim/2),z,(r+trim)*pi/n,trim*(i===Math.floor(n/2)?1.42:1),depth,tint(color,.9+rand()*.15),0,t-pi/2)
  }
}
function opening(x,y,z,w,h,paired=true,head=true){
  const frame=paired?.135:.085
  box(x,y+h/2,z,w+frame*2,h+frame*2,.15,cream)
  box(x,y+h*.5,z+.079,w,h,.06,dark)
  const n=paired?2:1
  for(let i=0;i<n;i++){
    const xx=x-w/2+w/n*(i+.5),ww=w/n
    box(xx,y+h*.47,z+.114,ww-.095,h*.86,.04,pick([0xffae65,0xffce79,0x8395ab]),'Window')
    box(xx,y+h*.24,z+.14,ww-.11,h*.41,.02,0xa36b44,'Window')
    for(let j of [-1,1])box(xx+j*(ww/2-.032),y+h/2,z+.15,.049,h,.1,stone)
    for(const step of [.18,.35,.52,.84])box(xx,y+h*step,z+.159,ww,.032,.04,0x744b31,'Timber')
    box(xx,y+h*.49,z+.159,.028,h,.04,0x714a39,'Timber')
    box(xx,y+h*.68,z+.17,ww,.075,.08,cream)
  }
  box(x,y-.10,z+.1,w+frame*3,.12,.29,cream)
  if(head){
    box(x,y+h+.16,z+.09,w+frame*3.6,.17,.32,cream)
    box(x,y+h+.29,z+.085,w+frame*5,.088,.37,stone)
  }
}
function facade(w,h,front){
  blocks(0,0,.013,w,h,.265,stone)
  for(const x of [-w*.31,0,w*.31]){
    opening(x,8.08,.126,front?1.66:1.21,front?2.46:1.62,true,front)
    if(front||x!==0)opening(x,3.16,.125,front?1.39:1.04,front?2.66:1.7,false,front)
    else {
      box(0,4.05,.13,2.19,2.36,.21,0x43312b)
      arch(0,5.23,.16,1.09,.21,.31,cream,17,0x49352e)
      for(let i of [-1,1])box(i*1.19,4.05,.19,.2,2.37,.32,cream)
    }
    if(front)opening(x,.91,.105,.45,.83,false,false)
  }
  for(let y of [2.84,7.43,11.87,h])box(0,y,.118,w+.17,.149,.37,cream)
  const count=Math.round(w/.61)
  for(let i=0;i<count;i++){
    const x=-w/2+(i+.5)*w/count
    box(x,11.72,.16,.224,.66,.52,cream)
    box(x,11.36,.12,.184,.27,.33,stone)
    box(x,11.91,.18,.355,.24,.5,cream)
    box(x,11.28,.188,.121,.21,.24,tint(stone,.8))
  }
  if(front)for(let i=-4;i<=4;i++){
    const f=Math.max(0,3-Math.abs(i))*.49
    box(i*1.19,h+f*.5+.18,.02,.892,.6+f,.5,stone)
    box(i*1.19,h+f+.51,.02,.88,.094,.62,cream)
    if(f>.4)box(i*1.19,h+f*.5-.19,.282,.16,f*.8,.05,dark)
  }
}
function crenels(w,h){
  const n=Math.ceil(w/1.37)
  for(let i=0;i<n;i++){
    const x=-w/2+(i+.5)*w/n
    box(x,h+.46,0,w/n*.62,.94,.45,stone)
    box(x,h+.94,0,w/n*.66,.094,.51,cream)
    box(x,h-.22,.123,.24,.45,.49,grey)
  }
}
function roof(x,z,y,w,d){
  const a=[x-w/2,y,z+d/2],b=[x+w/2,y,z+d/2],c=[x+w/2,y,z-d/2],e=[x-w/2,y,z-d/2]
  const f=[x-w*.31,y+1.24,z],g=[x+w*.31,y+1.24,z]
  quad(a,b,g,f,0xbd714c);quad(b,c,g,g,0xaa593b);quad(c,e,f,g,0xb8623e);quad(e,a,f,f,0xc97e54)
  for(let i=0;i<w*4;i++){
    const xx=x-w/2+i*.25,fraction=Math.min(1,(w/2-Math.abs(xx-x))/(w*.19))
    if(fraction>.01)rod([xx,y,z+d/2],[xx,y+fraction*1.24,z+d/2*(1-fraction)],.063,pick([0xbb7352,0xc27a58,0xd18158]),0,1,5)
  }
  for(const s of [-1,1]){
    box(x+s*w*.26,y+1.54,z,.5,1.7,.53,stone)
    box(x+s*w*.26,y+2.39,z,.66,.14,.64,cream)
  }
}
function castle(){
  at(-12.3,0,.24,0,()=>{
    box(0,6.39,-6.15,11.4,12.78,12.3,grey)
    facade(11.4,12.78,true)
    at(5.7,0,-6.15,pi/2,()=>facade(12.3,12.78,false))
    at(-5.7,0,-6.15,-pi/2,()=>facade(12.3,12.78,false))
    roof(0,-6.15,12.72,11.33,11.64)
    for(const s of [-1,1]){
      const x=s*5.56
      pillar(x,9.5,0,.11,1.61,stone,0,4.7,8)
      pillar(x,11,0,.52,2.76,cream,0,1,8)
      for(const y of [10.98,11.29,12.56,13.72])pillar(x,y,0,.64,.18,stone,0,1,8)
      box(x,13.21,.49,.089,.66,.02,0x453e36)
    }
    box(0,2.89,.65,3.26,.27,1.4,cream)
    box(0,3.77,1.30,3.32,.15,.23,cream)
    for(let j=-5;j<=5;j++)pillar(j*.3,3,1.3,.071,.72,cream)
    for(let i of [-1,1])for(let j=0;j<4;j++)box(i*.99,2.62-j*.18,.52,.38,.2,1.45-j*.23,stone)
  })
  // The square stair tower sits just behind the junction of the two wings.
  at(-4,0,-9.84,0,()=>{
    box(0,8,-2.6,5.2,16,5.2,grey)
    for(const turn of [0,1]){
      at(turn*2.6,0,-turn*2.6,turn*pi/2,()=>{
        blocks(0,2,.021,5.2,13.7,.32,0xcdb68f)
        for(const y of [4.8,8.12,11.13,13.75])opening(0,y,.122,y===8.12?1.68:.88,1.47,y===8.12,false)
      })
    }
    for(const y of [15.6,16.09])box(0,y,-2.6,5.69,.28,5.65,cream)
    pillar(-1.12,16,-2.96,.93,1.82,0xc7a57e,0,1,8)
    pillar(-1.12,17.82,-2.96,1.26,.83,0xa06446,0,.02,8)
    box(-1.12,17,-2.06,.48,.84,.1,dark)
  })
  at(7.64,0,-11.48,0,()=>{
    box(0,5,-3.3,18.45,10,6.6,grey)
    blocks(0,2.7,.012,18.45,7.3,.26,stone)
    crenels(18.45,10)
    for(let i=-3;i<=3;i++){
      const xx=i*2.52
      opening(xx,7.48,.11,.78,1.22,false)
      box(xx,4.12,.104,1.99,2.49,.16,0xffbe81,'Window')
      arch(xx,5.36,.17,.994,.118,.24,cream,11,0xe8a867)
      for(let t=-2;t<=2;t++)box(xx+t*.345,4.15,.216,.042,2.46,.081,0x53382d,'Timber')
      for(let j=0;j<5;j++)box(xx,3.06+.542*j,.22,2,.044,.063,0x53382d,'Timber')
      for(let j=0;j<7;j++)rod([xx,5.36,.22],[xx+.98*cos(pi*j/6),5.36+.98*sin(pi*j/6),.22],.018,0x694131,'Timber')
    }
    roof(0,-3.5,9.96,18.34,7.02)
  })
  at(13.42,0,.4,0,()=>{
    box(0,3.42,-6,8.45,6.84,12,grey)
    blocks(0,0,.023,8.45,6.84,.24,0xcdb993)
    crenels(8.45,6.84)
    box(.71,4.55,.13,3.58,1.69,.17,0xffd174,'Window')
    box(.71,3.65,.18,3.85,.18,.45,cream)
    box(.71,5.48,.18,3.86,.14,.49,cream)
    for(const s of [-1,1])box(.71+s*1.86,4.55,.16,.146,1.8,.36,stone)
    for(let i=0;i<7;i++)box(-1+i*.567,4.55,.262,.035,1.67,.044,0x724831,'Timber')
    for(let j=0;j<3;j++){
      const x=-.4+j*1.11
      blob(x,4.24,.234,.151,.214,.008,0x3d4640)
      box(x,3.925,.238,.044,.334,.012,0x39423c)
    }
    opening(-2.46,3.16,.125,.69,2,false,false)
    at(4.22,0,-6,pi/2,()=>{
      blocks(0,0,.035,12,6.84,.28,stone);crenels(12,6.84)
      for(const x of [-3.7,0,3.7])opening(x,3.6,.125,.91,1.9,false)
    })
    pillar(-4.12,3.52,-.23,.64,3.64,stone,0,1,12)
    pillar(-4.12,7.09,-.23,.81,.68,0x99664b,0,.03,12)
    box(-4.07,6.36,.423,.135,.56,.09,dark)
  })
}
function terrace(){
  box(1.28,1.437,-5.73,15.96,2.874,11.5,grey)
  blocks(1.28,.08,.051,15.96,2.7,.245,0xd4bc98)
  box(1.28,2.89,-5.7,16.12,.16,11.63,cream)
  for(let a=0;a<40;a++)for(let b=0;b<29;b++){
    const x=-6.78+a*.403,z=-11.51+b*.401
    quad([x,2.996,z],[x,2.996,z+.4],[x+.402,2.996,z+.4],[x+.402,2.996,z],tint(cream,.84+rand()*.08))
  }
  at(0,0,.21,0,()=>{
    box(0,1.41,.71,5.34,2.82,1.58,grey)
    blocks(0,0,1.51,5.34,2.79,.199,stone)
    box(0,.71,1.575,2.34,1.5,.105,0x51402f)
    arch(0,1.46,1.611,1.17,.28,.23,cream,19,0x473a2a)
    box(0,2.91,.74,5.48,.18,1.93,cream)
    // Back-lit fanlight and bronze grille inside the stone arch.
    for(let j=0;j<30;j++){
      const p=a=>[1.135*cos(a),1.456+1.135*sin(a),1.633]
      const center=[0,1.456,1.633]
      quad(center,p(pi*j/30),p(pi*(j+1)/30),center,0xffcf72,'Window')
      if(j%2===0)rod(center.map((v,i)=>v+(i===2?.041:0)),p(pi*j/30),.013,0x664325,'Brass')
    }
    for(const r of [.24,.58,1.125])curve(t=>[r*cos(t*pi),1.46+r*sin(t*pi),1.71],26,.022,gold)
    box(0,.736,1.66,2.23,1.45,.036,0xffc275,'Window')
    for(let j=-3;j<=3;j++)box(j*.367,.78,1.706,.058,1.51,.058,0x533426,'Timber')
    for(const y of [.18,.62,1.04,1.462])box(0,y,1.706,2.26,.073,.071,0x684429,'Timber')
    for(let i=0;i<4;i++)box(0,.08+i*.17,4.66-i*.34,9.66-i*.15,.18,.38,cream)
    box(0,.33,2.48,9.14,.67,1.99,stone)
    for(const s of [-1,1]){
      for(let i=0;i<13;i++){
        const h=.68+(i+1)*2.32/13,x=s*(4.42-.276*i)
        box(x,h*.5,.775,.28,h,1.8,stone)
        box(x,h-.04,.81,.3,.095,1.87,cream)
      }
      rod([s*4.45,1.55,1.75],[s*1.08,3.82,1.75],.03,0x674e34)
      for(let i=0;i<4;i++)pillar(s*(4.45-i*1.123),.78+i*.76,1.75,.023,.78,0x674e34)
    }
  })
  for(const s of [-1,1])for(let j=0;j<11;j++){
    const x=s*(4.5-j*.32), y=.78+j*.22
    bouquet(x,y,1.935,.27,11)
  }
  for(const x of [-4.71,6.48]){
    pillar(x,3,-.73,.31,.65,grey,0,1.35)
    pillar(x,3.62,-.73,.042,1.2,0x745332)
    bush(x,4.86,-.73,.54)
  }
  for(let i=0;i<5;i++){
    const x=-5.7+i*3.465
    pillar(x,3,-.37,.045,3.66,0x816343)
    festoon([x,6.6,-.37],[x,7.22,-11.34],1.08,15)
    if(i<4)festoon([x,6.6,-.37],[x+3.465,6.6,-.37],.34,6)
  }
  for(const x of [-2.6,4.54]){
    box(x,3.43,-5.64,1.42,.85,7.5,0xfff6e2,'Satin')
    box(x,3.866,-5.64,.28,.03,7.5,0xc49873)
    for(let i=0;i<8;i++){
      const z=-2.41-i*.94
      for(let s of [-1,1])chair(x+s*1.01,z,s*pi/2,3)
      bouquet(x,3.97,z,.23)
      for(const s of [-1,1]){
        const xx=x+s*.475
        pillar(xx,3.865,z,.185,.014,0xe4ac68,'Brass')
        pillar(xx,3.878,z,.164,.011,cream,'Satin')
        pillar(xx+.08,3.87,z-.24,.009,.108,cream,'Crystal')
        pillar(xx+.08,3.978,z-.24,.049,.076,cream,'Crystal',1.23)
        rod([xx-.1,3.89,z+.225],[xx+.1,3.89,z+.225],.008,0xfcd691,'Brass')
      }
      candle(x,3.89,z+.34,.46,.031)
    }
  }
}
function garden(){
  landscape()
  box(0,-.21,0,82,.42,82,0x6b873e,'Grass')
  for(const s of [-1,1]){
    for(let j=0;j<7;j++)cypress(s*(16+j*.43),4+j*3.9,8.5+rand()*5)
    for(let j=0;j<5;j++)pine(s*(21+rand()*6),j*6-11,11+rand()*5)
    for(let j=0;j<4;j++)pine(s*(5+j*6),-21,12+rand()*4)
    for(let j=0;j<14;j++){
      const x=s*(5.44+j*.92),z=1.8+rand()*.99
      bush(x,.44,z,.83,.72+rand()*.49)
      if(j%2===0)bouquet(x,1.03,z,.4)
    }
    for(let j=0;j<6;j++){
      const z=9.52+j*1.26
      for(let n=0;n<6;n++)chair(s*(2.41+n*.785),z+n*.14,s*.158)
      bush(s*8.62,.42,z,.92,.86)
      bouquet(s*8.41,.99,z,.37)
    }
    pine(s*12.45,10.7,9.5+rand())
    pine(s*12.7,18.8,9.9)
    cypress(s*6.41,4.29,6.82)
    for(let j=0;j<6;j++)bouquet(s*(4.48+j*.27),.21+j*.17,5.24-j*.47,.38)
    for(let j=0;j<3;j++){
      const z=6.9+j*5.76
      pillar(s*7.4,0,z,.049,6.72,0x754832,'Timber')
      lamp(s*7.4,6.78,z,.111)
      if(j<2)festoon([s*7.4,6.7,z],[s*7.4,6.7,z+5.76],.96,12)
      festoon([s*7.4,6.7,z],[s*2.24,8.78,z+3.26],1.46,15)
      if(j!==2)festoon([s*2.24,8.78,z+3.26],[s*2.24,8.78,z+9.02],1.3,14)
    }
    for(let j=0;j<3;j++){
      const z=7.6+j*4.3
      festoon([s*8.6,4.7,z+4.3],[s*8.6,4.7,z],1.4,14)
    }
    for(let i=0;i<15;i++)candle(s*(2.74+rand()*1.27),0,5.89+rand()*.9,.15+rand()*.74,.071)
    for(let j=0;j<6;j++)bouquet(s*(2.85+j*.54),.24,6.89+.6*Math.sin(j),.48)
    for(const [x,y] of [[s*3.85,.68],[s*4.78,.01]]){
      const z=y>.6?3.11:5.69
      pillar(x,y,z,.46,.145,cream)
      pillar(x,y+.14,z,.26,.82,cream,0,.66)
      pillar(x,y+.92,z,.21,.37,gold,'Brass',2.56,18)
      pillar(x,y+1.25,z,.55,.079,cream)
      bouquet(x,y+1.56,z,.61)
    }
  }
  for(let i=0;i<3;i++){
    const z=10.16+i*5.76
    festoon([-2.24,8.78,z],[2.24,8.78,z],.74,12)
  }
  for(const x of [-24,-15,21,28])pine(x,32,11+rand()*4)
  garland(t=>[-5.9+t*14,3.15,-.13],26,.286)
  for(const s of [-1,1])for(let i=0;i<3;i++)candle(s*(3.89-i*.26),.17+i*.17,4.85-i*.34,.44-i*.07,.07)
  for(let i=0;i<3;i++){
    const r=2.91-i*.16
    pillar(0,.02+i*.117,6.28,r,.117,cream,0,1,72)
    pillar(0,.114+i*.117,6.28,r+.007,.016,gold,'Brass',1,72)
  }
  archway(6.39,.371,2.06,1.98,.381)
  // Pearl drops at the altar and tassels along the elevated string-light canopy.
  pillar(0,3.42,6.38,.012,.95,gold,'Brass')
  for(const r of [.15,.295,.47]){
    const y=3.08+r
    curve(t=>[r*cos(t*pi*2),y,6.38+r*sin(t*pi*2)],30,.016,gold)
    for(let j=0;j<18;j++){
      const a=pi*j/9,x=r*cos(a),z=6.38+r*sin(a)
      const h=.12+.08*cos(a*6)
      pillar(x,y-h,z,.006,h,gold,'Brass')
      blob(x,y-h,z,.024,.086,.024,0xffeabf,'Crystal',1)
      if(j%3===0)lamp(x,y-h+.024,z,.027,.173)
      if(r===.47&&j%2===0)rod([x,y,z],[0,4.032,6.38],.008,gold,'Brass')
    }
  }
  lamp(0,3.049,6.38,.059,.284)
  for(let s of [-1,1]){
    for(let i=0;i<6;i++){
      const x=s*(.97+i*.135),z=6.03,y=2.35+Math.sqrt(3.83-x*x)
      rod([x,.38,z],[x,y,z],.006,gold,'Brass',1,4)
      for(let j=0;j<11;j++)lamp(x,.57+j*(y-.57)/11,z,.013,.105)
    }
    for(let j=0;j<4;j++)bouquet(s*(1.31+.127*j),.48,6.33,.274)
    for(let i=0;i<16;i++){
      const t=(i+.16)/16,x=s*(7.4-5.16*t),z=6.9+3.26*t,y=6.7+2.08*t-5.84*t*(1-t)
      const drop=.18+.72*rand()
      pillar(x,y-drop,z,.004,drop,gold,'Brass',1,4)
      lamp(x,y-drop,z,.028,.199)
      blob(x,y-drop-.11,z,.026,.096,.026,0xffdb98,'Crystal')
    }
  }
  aisle(false)
  for(const s of [-1,1]){
    // The top wires share real tie points with the garden poles.
    for(const z of [10.16,15.92,21.68]){
      rod([s*2.24,8.78,z],[s*7.4,6.7,z-3.26],.008,0x65503b,'Timber',1,4)
    }
    for(let j=0;j<3;j++){
      const z=7.6+4.3*j
      pillar(s*8.6,0,z,.031,4.7,0x785a3c,'Timber')
    }
    pillar(s*8.6,0,20.5,.031,4.7,0x785a3c,'Timber')
    for(let i=0;i<38;i++){
      const t=i/37,x=s*(7.4-5.16*t),z=12.66+3.26*t,y=6.7+2.08*t-5.84*t*(1-t)
      bouquet(x,y,z,.173+rand()*.041)
      for(let j=0;j<2;j++)spray(x+.16*(rand()-.5),y,z+.12*j,.5+rand()*1.15)
    }
    for(let i=0;i<13;i++){
      const a=i*.13+(s===1?0:1.53)
      const r=1.91
      spray(r*cos(a),2.28+r*sin(a),6.59,.24+rand()*.37)
    }
  }
  motes(false)
}
export const camera={
 views:[['花路',0,1.58,20.72,0,.141,54],['石阶',-3.62,1.62,11.6,.39,.19,61],['露台',.87,4.43,-.52,0,.039,65],['草坪',5.8,1.79,16.38,-.477,.128,55],['庭院',1.6,9.7,30,-.06,-.112,47]],
 portrait:[1.9,-.064,-11,.76],bounds:[-13,13,-.1,32],
 tour:[[0,1.61,16.88,0,.135,52],[-.64,1.58,13.9,.093,.168,54],[.02,2.48,17.6,.011,.108,52]]
}
export function assemble(){start(false);garden();castle();terrace()}
