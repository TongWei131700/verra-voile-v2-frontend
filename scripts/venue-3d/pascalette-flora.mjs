import {instance,rod,quad,blob,pillar,rand,pick,pi,tau,sin,cos,light,tint,add,mul,unit,cross} from './geometry.mjs'

function floret(p,n,r,c,petals){
  const side=unit(cross(n,[.05,.73,.141])),axis=cross(side,n)
  const point=(a,d,h)=>add(p,mul(add(mul(n,h),add(mul(side,d*cos(a)),mul(axis,d*sin(a)))),r))
  for(let i=0;i<petals;i++){
    const a=tau*i/petals,b=2.96/petals,h=.121+rand()*.491
    const mid=point(a,.681,h-.213),tip=point(a,1,h)
    for(const q of [-1,1]){
      quad(p,point(a+b*q,.576,h-.016),point(a+.694*b*q,.941,h+.064),mid,tint(c,q>0?.844:1),1)
      quad(mid,point(a+.694*b*q,.941,h+.064),tip,tip,c,1)
    }
  }
  blob(...add(p,mul(n,.13*r)),r*.191,r*.179,r*.193,0xe9ab37,'Porcelain')
}
function spray(){
  for(let i=0;i<28;i++){
    const a=2.399*i,r=.13+rand()*.084
    const p=[r*cos(a),rand()*.25+.122,r*sin(a)]
    rod([0,0,0],p,.0027,0x456849,'Leaf',.76,4)
    const dir=unit([p[0],.051,p[2]]),b=[-.022*sin(a),0,.022*cos(a)]
    for(let j=0;j<4;j++){
      const x=mul(p,.577+.123*j)
      const end=add(x,mul(dir,.117))
      const mid=add(add(x,mul(dir,.066)),[0,.023,0])
      quad(x,add(mid,b),end,add(mid,mul(b,-1)),pick([0x39593f,0x657745,0x89a46b]),'Leaf')
    }
  }
  // Blue hydrangeas, white daisies, yellow centres and upright delphiniums.
  for(let i=0;i<14;i++){
    const a=i*2.4,r=.219*Math.sqrt((i+.51)/14),p=[r*cos(a),.242+.27*(1-r/.27),r*sin(a)]
    rod([0,0,0],p,.003,0x4e6739,'Leaf',.681,4)
    const color=pick([0x76a1cd,0xb3c9f4,0xfefefd,0xfffef5,0xfffdf1])
    if(i%3){
      const count=light?8:19
      for(let j=0;j<count;j++){
        const t=j*2.4,h=1-1.3*j/count,d=Math.sqrt(1-h*h),n=[d*cos(t),h,d*sin(t)]
        floret(add(p,mul(n,.068)),n,.041,tint(color,.81+rand()*.316),4)
      }
    }else floret(p,unit([p[0],.186,p[2]]),.084,i%2?0xffce42:0xfffdee,13)
  }
  for(let i=0;i<3;i++){
    const end=[.147*cos(i*2.399),.658+rand()*.28,.159*sin(i*2.399)]
    rod([0,0,0],end,.003,0x557836,'Leaf',.389,4)
    for(let j=0;j<18;j++){
      const n=unit([cos(j*2.399),.424,sin(j*2.399)])
      floret(add(mul(end,1-j*.023),mul(n,.022)),n,.018+.00153*j,i===0?0xfffefa:0x8faeeb,5)
    }
  }
}
export function flowers(x,y,z,s){
  instance('Delphinium'+Math.floor(rand()*3),x,y,z,tau*rand(),s,spray)
}
export function posy(x,y,z,s){
  pillar(x,y,z,.097*s,.181*s,0xafd3d3,'Crystal',.657,12)
  flowers(x,y+.12*s,z,s*.583)
}
