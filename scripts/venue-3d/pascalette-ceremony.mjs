// A removable wedding arrangement for the south terrace of La Pascalette.
// Architectural axes are taken from clp-011. The guest layout is a design study.
import {at,box,rod,pillar,curve,quad,blob,instance,pi,tau,sin,cos,rand,pick,light,
  add,mul,cross,unit,mix,tint} from './geometry.mjs'

const honey=0xcf9b6d, linen=0xfff9eb, sage=0x798f7b, gilt=0xc19657

// The light bentwood chairs have a bowed crest rail, lap joint, turned legs and piped seats.
function guest(){
  for(const side of [-1,1]){
    for(const q of [-1,1]){
      const foot=[.213*side,0,.222*q],tenon=[.192*side,.432,.184*q]
      rod(foot,tenon,.016,honey,'Ash',1.62,10)
      rod(foot,mix(foot,tenon,.044),.017,gilt,'Brass',1,10)
      curve(t=>[side*(.202-.018*sin(t*pi)),.36-.167*sin(t*pi),.183*q*(1-t)],7,.014,honey,'Ash')
    }
    rod([side*.19,.414,.182],[side*.221,.867,.262],.021,honey,'Ash',.873,10)
    curve(t=>[side*(.187-.394*t),.458+.371*t,.21+t*.058+.061*sin(t*pi)+.009*side],11,.0147,honey,'Ash',8)
    curve(t=>[side*.191*cos(pi*t),.385-.112*sin(t*pi),side*.195],10,.013,honey,'Ash')
  }
  rod([0,.65,.302],[0,.65,.354],.013,gilt,'Brass',1,12)
  const crest=(t,h)=>[(t-.5)*.497,.805+.046*sin(t*pi)+h,.25+.059*sin(t*pi)]
  for(let i=0;i<18;i++){
    const a=i/18,b=(i+1)/18
    for(const s of [0,.021])quad(...[crest(a,0),crest(a,.065),crest(b,.065),crest(b,0)].map(p=>add(p,[0,0,s])),honey,'Ash')
  }
  for(const y of [0,.065])curve(t=>add(crest(t,y),[0,0,.01]),18,.011,honey,'Ash')
  for(const s of [0,1])rod(crest(s,0),crest(s,.065),.013,honey,'Ash')
  pillar(0,.386,0,.248,.056,honey,'Ash',1.015,32)
  pillar(0,.442,0,.238,.042,linen,'Satin',.99,32)
  blob(0,.484,0,.236,.025,.236,linen,'Satin',2)
  curve(t=>[.234*cos(t*tau),.484,.234*sin(t*tau)],28,.0056,0xe7cdaa,'Satin')
}

// Green iron scrolls echo the garden bench in the venue's wedding photographs.
function settee(){
  const back=(x,y)=>[x,y,-.224-.162*(y-.41)]
  for(const s of [-1,1]){
    for(const q of [-1,1]){
      curve(t=>[s*(.611+.08*cos(pi*t)),.432*t,q*(.19+.057*cos(pi*t))],12,.019,sage)
      pillar(s*.69,0,q*.247,.026,.017,sage,'Brass')
    }
    curve(t=>[s*.692,.447+.249*sin(t*pi*.82),.235-.512*t],21,.018,sage)
    curve(t=>[s*.684,.543+.083*sin(t*tau),.018+.167*cos(t*tau)],24,.011,sage)
    rod(back(s*.626,.414),back(s*.626,.861),.024,sage,'Brass')
    blob(...back(s*.626,.881),.034,.041,.034,gilt,'Brass',1)
    for(let i=0;i<3;i++){
      const x=s*(.105+.204*i)
      curve(t=>back(x+.091*cos(t*tau),.653+.174*sin(t*tau)),24,.011,sage)
      curve(t=>back(x+.046*cos(t*tau),.655+.062*sin(t*tau)),19,.009,sage)
      blob(...back(x,.655),.026,.032,.025,gilt,'Brass',1)
    }
    for(let j=0;j<2;j++)curve(t=>back(s*.632*t,.829+.135*sin(pi*t)+.039*j),19,.014,sage)
    bloom(s*.636,.804,-.293,.442,1.1*s,2)
  }
  // Gathered silk on the backrest, pulled up at the two floral ties.
  const silk=(t,w)=>{
    const drop=sin(t*pi)
    return [(t-.5)*1.26,.852-(.19+.104*w)*drop-.018*w,-.272+drop*(.072+.021*sin(16*w+t*2))]
  }
  for(let i=0;i<30;i++)for(let j=0;j<15;j++){
    const a=i/30,b=(i+1)/30,u=j/15,v=(j+1)/15
    quad(silk(a,u),silk(a,v),silk(b,v),silk(b,u),linen,'Satin')
  }
  box(0,.401,0,1.356,.055,.484,sage,'Brass')
  box(0,.453,0,1.322,.074,.471,linen,'Satin')
  for(const s of [-1,1]){
    blob(s*.322,.481,0,.34,.036,.244,linen,'Satin',2)
    rod([-.659,.48,s*.233],[.659,.48,s*.233],.009,0xe6c398,'Satin')
  }
}

// Individual cups face outwards. Spiral petals curl back towards the outer rim.
function rose(p,n,r,color){
  const right=unit(cross(n,[.021,1,.012])),up=cross(n,right)
  const point=(a,d,h)=>add(p,mul(add(mul(n,h),add(mul(right,d*cos(a)),mul(up,d*sin(a)))),r))
  const k=light?8:15
  for(let i=0;i<k;i++){
    const t=(i+1)/k,a=i*2.4,h=.74-.34*t+.14*rand(),d=.12+.916*t,b=.98-.33*t
    const root=point(a,.31*t,-.313),mid=point(a,.69*d,.21),lip=point(a,d,h+.053)
    const c=tint(color,.74+.28*t+.095*sin(i))
    for(const s of [-1,1]){
      const wing=point(a+s*b,d*.858,h-.067)
      quad(root,point(a+s*b,d*.527,.112),wing,mid,[tint(c,.46),tint(c,.81),c,c],'Flowers')
      quad(mid,wing,point(a+s*b*.55,d*.982,h+.063),lip,[tint(c,.78),c,color,color],'Flowers')
    }
  }
  blob(...add(p,mul(n,r*.425)),r*.195,r*.203,r*.196,0xeab67d,'Flowers')
}
function olive(p,n,length,c){
  const end=add(p,mul(n,length)),b=add(mix(p,end,.524),[0,.027,0])
  const v=mul(unit(cross(n,[0,1,0])),length*.159)
  for(const s of [-1,1])quad(p,add(b,mul(v,s)),end,add(b,[0,.012,0]),[tint(c,.7),c,tint(c,1.27),tint(c,1.16)],'Leaf')
  if(!light)rod(p,add(b,[0,.012,0]),.0017,0xb4b779,'Leaf',.27,3)
}
function bunch(variant){
  const greens=[0x466143,0x738155,0x98a887,0x526349,0x628276]
  const palette=[0xfff8e8,0xfffbef,0xfda39a,0xffc69f,0xe77576,0xffecdc,0xffe7e1]
  // Silvery olive branches and airy white sprays break up the large flower heads.
  for(let j=0;j<21;j++){
    const a=j*2.399+variant*1.17,d=.154+rand()*.227
    const p=[cos(a)*d,.091+rand()*.28,sin(a)*d]
    const c=pick(greens)
    rod([0,0,0],p,.004,c,'Leaf',.37,4)
    for(let i=0;i<6;i++){
      const b=a+(.57+.077*i)*(i%2?1:-1)
      olive(mul(p,.26+.131*i),unit([cos(b),rand()-.28,sin(b)]),.127+rand()*.07,c)
    }
    if(j%3===1){
      for(let i=0;i<7;i++){
        const b=i*2.39,q=add(p,[cos(b)*.058,.054*rand(),sin(b)*.058])
        rod(mul(p,.82),q,.0019,0x8d9a67,'Leaf',.43,3)
        blob(...q,.016,.021,.016,i%2?0xfffdf3:0xffefd7,'Flowers')
      }
    }
  }
  for(let j=0;j<19;j++){
    const a=j*2.399+variant*.872,h=1-(j+.45)/19,d=Math.sqrt(1-h*h)
    const n=[cos(a)*d,h,sin(a)*d]
    const p=add(mul(n,.201+rand()*.073),[0,.102,0])
    const c=pick(palette),r=.079+rand()*.054
    rod([0,0,0],p,.006,0x567056,'Leaf',.64,4)
    if(j%3!==0)rose(p,n,r,c)
    else{
      // A star of small open flowers with warm centres between the roses.
      const u=unit(cross(n,[0,1,0])),v=cross(u,n)
      for(let i=0;i<8;i++){
        const petal=(a,l,t)=>add(p,mul(add(add(mul(u,cos(a)),mul(v,sin(a))),mul(n,t)),r*l))
        const b=i*pi/4
        quad(p,petal(b-.433,.84,.36),petal(b,1,.32),petal(b+.433,.833,.49),i%2?0xfffef8:0xfff0df,'Flowers')
      }
      blob(...p,.025,.023,.024,0xe1a656,'Flowers')
    }
  }
}
function bloom(x,y,z,s,angle,variant){
  instance(['Vows','Blush','Pearl'][variant%3],x,y,z,angle,s,()=>bunch(variant%3))
}

// Loose silk tails on the aisle posts. Every fold is modelled on both edges.
function tie(side,phase){
  const x=-side*.222
  for(const s of [-1,1]){
    const ribbon=(t,w)=>{
      const a=sin(t*7+phase)*.74
      return [x+.058*s*t+w*.032*cos(a)+.025*sin(t*9+phase),
        .853-(s===1?.577:.675)*t+.013*w,.295+.031*cos(t*11+phase)+w*.032*sin(a)+.064*t]
    }
    for(let i=0;i<19;i++)quad(ribbon(i/19,-1),ribbon(i/19,1),ribbon((i+1)/19,1),ribbon((i+1)/19,-1),0xffeee5,'Drape')
    curve(t=>[x+.063*s*(1-cos(t*tau)),.843+.047*sin(t*tau),.316+.038*sin(t*pi)],16,.014,linen,'Satin')
  }
  bloom(x,.819,.298,.354,phase,1)
}
function vows(side){
  // Two independent stems leave the twin columns and central doorway open.
  const high=side===-1
  const arc=t=>[side*(1.325+.22*sin(pi*t)-(high?.63:.32)*t**4),.08+(high?2.71:2.113)*t,4.842+.189*cos(t*4.24)]
  const [x,,z]=arc(0)
  pillar(x,0,z,.267,.059,gilt,'Brass',.77,24)
  curve(arc,26,.026,gilt)
  const count=high?17:13
  for(let i=0;i<count;i++){
    const t=i/(count-1),[x,y,z]=arc(t)
    const scale=.943+.164*cos(t*11)+.423*(1-t)**3-.33*t**9
    const stems=[[.069*sin(i*2.18),0,.082*cos(i*2.24),scale]]
    if(i%2===0&&i<count-1)stems.push([side*.138,.043,.118,scale*.692])
    if(t>.74&&i>0){
      const [a,b,c]=arc(t-.5/(count-1))
      stems.push([a-x,b-y,c-z+.034,scale*.761])
    }
    stems.forEach(([dx,dy,dz,size],j)=>{
      rod([x,y,z],[x+dx,y+dy,z+dz],.013,sage,'Leaf',.69)
      bloom(x+dx,y+dy,z+dz,size,side*i*2.399+j*1.5,i+2*j)
    })
  }
  for(let i=0;i<8;i++){
    const t=i/7
    bloom(side*(1.263+1.204*t),0,4.98+.706*t*t,.913+.597*sin(t*pi)+.16*sin(i*4),i*1.73,i)
  }
}
function aisle(){
  // A woven ivory path with double ochre selvedges, laid over the two gravel tones.
  const y=.012, z0=4.317, z1=12.63
  const strip=(a,b,h,color)=>quad([a,h,z0],[a,h,z1],[b,h,z1],[b,h,z0],color,'Satin')
  strip(-.903,.903,y,0xfffbf0)
  for(const s of [-1,1]){
    for(const x of [.823,.86])strip(s*x,s*(x+.012),y+.002,0xc99c6d)
    for(let i=0;i<97;i++){
      const x=s*(.902-.009*i)
      rod([x,y,z1],[x+.008*sin(i),y,z1+.055+.014*sin(i*5)],.003,0xf5e3c9,'Satin',.71,3)
    }
    for(let i=0;i<195;i++){
      const x=s*(.9-.83*rand()**3),z=5.38+rand()*7.08,a=tau*rand(),r=.008+rand()*.023
      const c=pick([0xff927b,0xffc4bb,0xe48f83,0xfff8dc])
      const p=(t,h)=>[x+r*cos(t+a),y+.005+h,z+r*sin(t+a)]
      const mid=[x,y+.006,z]
      for(let j=0;j<3;j++){
        const a0=tau*j/3
        quad(mid,p(a0,.005),p(a0+pi/3,.001),p(a0+tau/3,.005),c,'Flowers')
      }
    }
  }
}
export function ceremony(){
  aisle()
  at(0,.012,5.036,0,settee)
  for(const s of [-1,1]){
    vows(s)
    for(let row=0;row<4;row++){
      const z=7.155+row*1.031
      for(let col=0;col<4;col++){
        const x=s*(1.603+.606*col+.025*row)
        at(x,row<2?0:.002,z-.039*col*col,s*(.048+.082*col),()=>{
          instance('TerraceGuest',0,0,0,0,1,guest)
          if(col===0)tie(s,row*1.97)
        })
      }
      for(let k=0;k<3;k++){
        const scale=[.532,.792,.613][k]*(row===3?1.26:1)
        bloom(s*(1.123+.063*sin(row*2+k)),.005,z-.252+.249*k,scale,row+2.44*k,k+row)
      }
    }
    for(let i=0;i<5;i++)bloom(s*(1.142+.132*i),.002,10.657+.045*i,.786+.32*sin(.84*i),s*i*1.739,i)
  }
}
