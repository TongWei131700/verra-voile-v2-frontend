import {quad,at,curve,box,pillar,rod,blob,instance,rand,pick,light,tau,pi,cos,sin,tint} from './geometry.mjs'
import {spray,bloom,cascade} from './plume-flowers.mjs'
import {gilt,pearl,ribbon,crestChair,rings,pillarLight,lamp} from './plume-ornaments.mjs'

// Two scalloped plinths leave a clear space under the garland for the couple.
function altar(){
  for(const [y,r,d] of [[.004,2.19,1.29],[.083,2.047,1.164]]){
    const pt=(a,h)=>[r*cos(a),y+h,1.782+d*sin(a)]
    for(let j=0;j<80;j++){
      const a=tau*j/80,b=tau*(j+1)/80
      quad(pt(a,0),pt(b,0),pt(b,.08),pt(a,.08),0xffebd0,'Enamel')
      quad(pt(a,.08),pt(b,.08),[0,y+.08,1.782],[0,y+.08,1.782],pearl,'Silk')
      rod(pt(a,.058),pt(b,.058),.006,gilt,'Gilt',1,4)
    }
  }
}
function drape(fn,n,m){
  for(let i=0;i<n;i++)for(let j=0;j<m;j++){
    const a=i/n,b=(i+1)/n,u=j/m,v=(j+1)/m
    const shade=k=>tint(pearl,.835+.164*cos(12*pi*k))
    quad(fn(a,u),fn(b,u),fn(b,v),fn(a,v),[shade(u),shade(u),shade(v),shade(v)],'Silk')
  }
}
// A pleated scrim screens the blue door without changing the original facade.
function backdrop(){
  const n=light?88:176
  const pt=(u,t)=>[(u-.5)*(2.672+.326*t),.168+3.047*t+.091*cos((u-.5)*pi)*t,
    .938+.053*sin(36*pi*u+.51*t)+.022*cos(16*pi*u)+.092*Math.exp(-13*t)]
  for(let i=0;i<n;i++)for(let j=0;j<9;j++){
    const a=i/n,b=(i+1)/n,k=j/9,l=(j+1)/9
    const shade=u=>tint(0xf7d1c1,.83+.163*cos(36*pi*u))
    quad(pt(a,k),pt(b,k),pt(b,l),pt(a,l),[shade(a),shade(b),shade(b),shade(a)],'Chiffon')
  }
  for(let i=-4;i<=4;i++){
    const x=.269*i,y=.33+.263*(1+.77*sin(31*i))
    rod([x,y,1.049],[x,3.17,1.049],.0018,gilt,'Gilt',1,4)
    for(let h=y;h<3.15;h+=.274)lamp(x,h,1.049,.013,.099)
  }
}
function weddingBower(){
  backdrop()
  for(const side of [-1,1]){
    const x=side*1.742
    pillar(x,.144,1.451,.042,1.84,gilt,'Gilt')
    // Tie back the two wings just above the flower mounds.
    drape((t,u)=>{
      const w=.176+1.13*(t-.39)**2+.24*Math.exp(-13*t)
      return [side*(1.612-.66*t*t+.19*sin(t*5)+w*(u-.5)),.167+3.10*t,
        1.346+.042*cos(12*pi*u+.36*sin(t*4))+.198*Math.exp(-11*t)]
    },light?14:23,light?24:48)
    for(let i=0;i<=6;i++){
      const scale=.89+.33*sin(i*.87+side)
      spray(x+side*.083*sin(i),.324+i*.269,1.467,scale,i%3)
    }
    for(let j=0;j<9;j++){
      const f=j/8
      spray(side*(1.28+1.613*f),.31+.28*sin(pi*f),1.94+.213*sin(j*3),1.19+.21*sin(j),j%3)
      if(j%2===0)pillarLight(side*(2.11+.17*j),.008,2.439,.31+.063*j)
    }
    for(let j=0;j<4;j++){
      const x=side*(2.25+.43*j),h=1.21+.586*cos(j*1.54+.51*side)
      pillar(x,0,1.555,.015,h,gilt,'Gilt')
      pillar(x,0,1.555,.113,.027,gilt,'Gilt')
      pillar(x,h-.018,1.555,.094,.026,gilt,'Gilt')
      pillarLight(x,h,1.555,.354)
    }
  }
  const arch=t=>[-1.742*cos(pi*t),1.954+1.652*sin(pi*t),1.452]
  curve(arch,48,.024,gilt,'Gilt')
  drape((t,u)=>[(t-.5)*2.546,3.15-(.35+.404*u)*sin(t*pi)+.122*t,1.218+.054*cos(12*pi*u)+.064*t],36,light?24:48)
  for(let i=0;i<=24;i++){
    const t=i/24,[x,y,z]=arch(t)
    const radius=1.01+.22*cos(14*t)+.18*sin(23*t)
    spray(x,y,z,radius,i%3)
    bloom(x+.131*sin(i),y+.12*cos(i*3),z+.268,.89+.158*cos(i),i%5)
    if(i>2&&i<22){
      cascade(x,y-.069,1.613,.28+.46*(.5+.5*cos(18*t)))
      if(i%2){
        const low=y-.76-.33*cos(7*i)
        rod([x,y,1.21],[x,low,1.21],.0026,gilt,'Gilt')
        lamp(x,low,1.21,.031,.17)
      }
    }
  }
  for(const s of [-1,1])rod([s*.223,2.39,1.647],[s*.223,3.534,1.647],.0038,gilt,'Gilt')
  rings(0,2.227,1.647,.217)
}
function aisle(){
  box(0,.011,5.595,1.856,.018,5.004,0xffe5d9,'Silk')
  for(const side of [-1,1]){
    for(const d of [.787,.823])box(side*d,.022,5.59,.009,.002,4.986,gilt,'Embroidery')
    for(let j=0;j<23;j++){
      const z=3.123+.214*j,x=side*(1.127+.047*sin(j*1.21)),scale=.929+.22*cos(j*1.46+side)
      spray(x,.178+.04*sin(j*.944),z,scale,j%3)
      if(j%2===0)bloom(x*.861,.348+.075*cos(j),z,1.02,j%5,side*-.35)
      if(j%4===1){
        pillarLight(.856*side,.026,z,.419+.11*cos(j))
        pillarLight(.979*side,.023,z+.129,.623+.123*sin(j))
      }
    }
    for(let i=0;i<141;i++){
      const x=side*(.87-.81*rand()**2),y=.025+rand()*.006,z=3.13+4.907*rand()
      at(x,y,z,tau*rand(),()=>{
        const c=pick([0xc04b58,0xf6938d,0xffc6bf,0xfff2e2])
        for(const s of [-1,1])quad([0,0,-.026],[s*.018,.003,.004],[s*.016,.005,.019],[0,.009,.025],c,'Bud')
      })
    }
  }
}
function chairs(){
  for(const s of [-1,1])for(let row=0;row<4;row++)for(let i=0;i<5;i++){
    const x=s*(1.82+.626*i),z=3.758+row*.925-.134*i
    const a=-s*(.063+.045*i)
    instance('Medallion',x,0,z,a,1,crestChair)
    ribbon(x+.257*sin(a),.751,z+.257*cos(a),1,a)
    if(i===0)spreadFlowers(x,z,a,s)
  }
}
function spreadFlowers(x,z,a,side){
  const dx=x-side*.17
  spray(dx,.869,z+.216,.436,1,a)
  cascade(dx,.825,z+.261,.283)
}
function festoon(){
  const corners=[1.05,7.62]
  for(const s of [-1,1])for(const z of corners){
    const x=5.36*s
    pillar(x,0,z,.149,.055,gilt,'Gilt')
    pillar(x,.05,z,.033,4.439,gilt,'Gilt',.72)
    blob(x,4.539,z,.071,.107,.071,gilt,'Gilt',2)
    spray(x,.224,z,1.09,0)
  }
  for(const s of [-1,1])rod([s*5.36,4.417,corners[0]],[s*5.36,4.417,corners[1]],.009,gilt,'Gilt')
  for(let i=0;i<5;i++){
    const z=1.05+1.626*i
    const cable=t=>[(2*t-1)*5.36,4.417-(.48+.33*i)*4*t*(1-t),z]
    curve(cable,32,.006,0xa68b68,'Gilt',5)
    for(let j=1;j<=29;j++){
      const [x,y]=cable(j/30),d=j%2?.069:.128
      pillar(x,y-d,z,.007,d,gilt,'Gilt')
      pillar(x,y-d-.021,z,.017,.032,gilt,'Gilt')
      lamp(x,y-d-.052,z,.036,.213)
    }
  }
}
export function ceremony(){
  altar()
  weddingBower()
  aisle()
  chairs()
  festoon()
}
