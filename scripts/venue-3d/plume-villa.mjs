import {at,quad,box,pillar,curve,rod,instance,cos,sin,pi,light,rand,tint,blob} from './geometry.mjs'
import {pot,herb} from './plume-garden.mjs'
const wash=0xfabcae, trim=0xf4ebda, sage=0xb3bfac, iron=0x484340

function shutter(side,h,closed){
  const w=.591
  at(side*.627,0,.183,closed?pi:side*-.146,()=>{
    const x=side*w/2
    box(x,0,0,w,h,.047,0x6f8078,'Sash')
    for(const s of [-1,1])box(x+s*.261,0,.002,.066,h,.087,sage,'Sash')
    for(const y of [-h/2+.04,0,h/2-.04])box(x,y,.001,w,.107,.09,sage,'Sash')
    const n=Math.floor((h-.18)/(light?.099:.061))
    for(let j=0;j<n;j++){
      const y=(j+.5)*(h-.18)/n-h/2+.09
      if(Math.abs(y)<.064)continue
      const f=closed?-1:1
      quad([x-.234,y-.018,.056*f],[x+.234,y-.018,.056*f],[x+.234,y+.029,.017*f],[x-.234,y+.029,.017*f],sage,'Sash')
    }
    for(const s of [-1,1])box(side*.107,s*(h/2-.2),closed?-.05:.05,.214,.034,.02,iron,'Iron')
  })
}
function windowBay(level,closed){
  const h=[2.51,1.99,1.51][level]
  box(0,0,.009,1.56,h+.3,.068,trim,'Render')
  box(0,0,.052,1.287,h+.08,.069,0x5c5447,'Sash')
  quad([-.59,-h/2,.091],[.59,-h/2,.091],[.59,h/2,.091],[-.59,h/2,.091],0xc8d5d6,'Casement',[[0,1],[1,1],[1,0],[0,0]])
  for(const s of [-1,1]){
    box(.594*s,0,.112,.078,h,.082,sage,'Sash')
    box(0,s*h*.5,.112,1.25,.08,.075,sage,'Sash')
    shutter(s,h+.068,closed)
  }
  box(0,0,.124,.057,h,.06,sage,'Sash')
  const rows=4-level
  for(let j=1;j<rows;j++)box(0,h*(j/rows-.5),.119,1.17,.035,.034,sage,'Sash')
  box(0,-h*.5-.091,.091,1.54,.1,.315,0xe9dfd2,'Render')
  if(level)for(const y of [-h/2+.19,-h/2+.24])box(0,y,.235,1.38,.019,.02,iron,'Iron')
}
function entry(){
  const blue=0x8eaaa5
  const arch=(t,r,z)=>[r*sin(t),1.49+r*cos(t),z]
  box(0,1.19,.085,1.94,2.38,.14,0x596b69,'Sash')
  for(let i=0;i<26;i++){
    const a=i*.056-.728,b=a+.056
    quad(arch(a,1.337,.164),arch(b,1.337,.164),[1.337*sin(b),2.29,.164],[1.337*sin(a),2.29,.164],0x79918c,'Casement')
    quad(arch(a,1.341,.237),arch(b,1.341,.237),[1.341*sin(b),3.11,.237],[1.341*sin(a),3.11,.237],i%5?trim:0xe1d6c5,'Render')
    quad(arch(a,1.341,.155),arch(b,1.341,.155),arch(b,1.341,.237),arch(a,1.341,.237),0xb3a698,'Render')
  }
  curve(t=>arch(t*1.48-.74,1.308,.182),24,.036,blue,'Sash')
  for(const s of [-1,1]){
    for(const x of [.064,.847])box(s*x,1.19,.17,.11,2.38,.052,blue,'Sash')
    for(const [y,h] of [[.1,.13],[1,.13],[2.27,.135]])box(s*.45,y,.178,.84,h,.058,blue,'Sash')
    for(const [y,h] of [[.55,.672],[1.64,1.07]]){
      box(s*.455,y,.158,.623,h,.04,0x9eae9e,'Sash')
      for(const q of [-1,1]){
        box(s*.455+.289*q,y,.185,.024,h,.026,blue,'Sash')
        box(s*.455,y+h*.47*q,.185,.586,.034,.024,blue,'Sash')
      }
    }
    for(let j=0;j<4;j++){
      const x=s*(.09+j*.215),h=Math.sqrt(1.28**2-x*x)-.804
      box(x,2.304+h/2,.197,.022,h,.016,blue,'Sash')
    }
    box(1.06*s,1.204,.125,.31,2.408,.27,trim,'Render')
    for(const [y,w,h] of [[.175,.386,.35],[2.366,.37,.14],[2.472,.435,.065]])box(s*1.06,y,.166,w,h,.35,trim,'Render')
    for(const y of [.72,1.43,2.15])box(s*1.06,y,.262,.31,.01,.01,0xc9bba8,'Render')
    box(1.536*s,2.83,.097,.173,.533,.155,iron,'Iron')
    for(const q of [-1,1])box(1.536*s+q*.11,2.83,.211,.016,.58,.015,iron,'Iron')
    box(1.536*s,2.83,.193,.11,.3,.092,0xffefc8,'Enamel')
    // Slim shaped boxwood and a pair of fluted urns in the wedding portrait.
    herb(s*1.19,.079,.343,.36,1)
    pillar(s*1.21,0,.421,.158,.094,iron,'Iron')
    const x=1.52*s,z=.537
    box(x,.045,z,.291,.09,.293,trim,'Render')
    pillar(x,.09,z,.104,.19,trim,'Render',.63)
    pillar(x,.225,z,.107,.245,trim,'Render',1.97,24)
    pillar(x,.46,z,.232,.054,trim,'Render',1.05,24)
    for(let i=0;i<19;i++){
      const a=i*.331
      rod([x+.091*cos(a),.234,z+.091*sin(a)],[x+.207*cos(a),.456,z+.207*sin(a)],.014,trim,'Render',1.07,5)
    }
  }
  for(const [y,w,h,d] of [[3.04,2.47,.16,.34],[3.15,2.65,.072,.43],[3.221,2.77,.085,.48]])box(0,y,.14,w,h,d,trim,'Render')
  for(const s of [-1,1])for(const [x,z,h] of [[1.46,.79,1.03],[1.92,.62,.738]]){
    instance('Gypsophila',s*x,0,z,x,[1,h,1],()=>{
      box(0,.009,0,.211,.018,.211,0xfaf8eb,'Iron')
      pillar(0,.016,0,.012,.93,0xfffee9,'Iron')
      for(let i=0;i<(light?104:282);i++){
        const a=i*2.4,t=rand()*2-1,r=.167*Math.sqrt(1-t*t)*(.73+.27*rand())
        const end=[r*cos(a),.959+.154*t,r*sin(a)]
        if(i%3===0)rod([0,.89,0],end,.002,0xa9947a,'Reed',1,3)
        blob(...end,.014,.011,.014,i%4?0xfffbec:0xf7d7cc,i%4?'Flowers':'Bud')
      }
    })
  }
  box(0,.025,.377,2.21,.05,.76,0xcbbaa3,'Render')
  blob(.124,1.01,.247,.046,.049,.059,0xb0853b,'Silver',2)
}
export function villa(){
  box(0,4.95,-5,22.36,10.1,10,wash,'Render')
  for(const [i,y] of [1.399,5.033,8.528].entries()){
    for(let j=-3;j<=3;j++){
      if(i===0&&j===0)continue
      const shut=(i===1&&j===1)||(i===0&&j===-3)
      instance('Persiennes'+i+shut,j*3.06,y,0,0,1,()=>windowBay(i,shut))
    }
    for(const s of [-1,1])for(const z of [-2.07,-5.01,-7.95]){
      instance('Persiennes'+i+'false',11.18*s,y,z,s*pi/2,1,()=>windowBay(i,false))
    }
  }
  entry()
  for(const s of [-1,1]){
    pillar(s*11.04,0,.069,.054,10.24,0x846f61,'Iron')
    for(let j=0;j<6;j++)pillar(s*11.04,.47+j*1.75,.069,.067,.038,iron,'Iron')
    for(let j=0;j<3;j++)pot(s*(2.26+3.52*j),.62,.73+.15*j)
  }
  for(const [y,h,d,c] of [[9.91,.186,.15,0xf1daca],[10.059,.151,.37,trim],[10.18,.092,.58,0x75615e]])
    box(0,y,-5,22.36+d,h,10+d,c,'Render')
  const a=[-11.5,10.22,.34],b=[11.5,10.22,.34],c=[11.5,10.22,-10.34],d=[-11.5,10.22,-10.34]
  const e=[-6.16,11.87,-5],f=[6.16,11.87,-5]
  for(const [p,q,h,k] of [[a,b,f,e],[b,c,f,f],[c,d,e,f],[d,a,e,e]]){
    quad(p,q,h,k,0xab645b,'Roof',[[0,3],[4,3],[2.99,0],[1.01,0]])
    rod(q,h,.064,0xa96052,'Roof')
    rod(p,q,.076,iron,'Iron')
  }
  rod(e,f,.094,0x8e544f,'Roof')
  box(-3.71,11.551,-3.74,1.22,.28,.95,0x734f48,'Roof')
  box(-3.71,11.721,-3.74,1.31,.085,1,0xd9ddd6,'Sash')
}
