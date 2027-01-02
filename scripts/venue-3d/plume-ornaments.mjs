import {quad,rod,curve,box,blob,pillar,instance,pi,tau,sin,cos,light,tint} from './geometry.mjs'

export const gilt=0xe5b166,pearl=0xfff2dc,blush=0xe7a19f

// Encode halo size in each quad. The dusk shader turns these into soft camera-facing points.
export function lamp(x,y,z,r,spread){
  blob(x,y,z,r,r*1.2,r,0xffefd2,'Wick',1)
  const d=spread
  quad([x-d,y-d,z],[x+d,y-d,z],[x+d,y+d,z],[x-d,y+d,z],0xffbd63,'Aura',[[0,0],[1,0],[1,1],[0,1]])
}
export function pillarLight(x,y,z,h){
  instance('Hurricane',x,y,z,0,[1,h,1],()=>{
    pillar(0,0,0,.075,.042,gilt,'Gilt',1,18)
    pillar(0,.041,0,.051,.655,pearl,'Wax',1,18)
    pillar(0,.024,0,.073,.972,0xf4dcba,'Globe',1,24)
    for(const t of [.984,.06])curve(a=>[.073*cos(a*tau),t,.073*sin(a*tau)],18,.0039,gilt,'Gilt',4)
  })
  lamp(x,y+.785*h,z,.019,.256)
}
export function rings(x,y,z,r){
  for(const s of [-1,1])curve(t=>[x+r*(.553*s+sin(t*tau)),y+r*cos(t*tau),z+s*.013*cos(t*tau)],42,r*.068,0xffca6e,'Gilt',8)
  for(let i=0;i<9;i++){
    const a=(i-4)*.137
    blob(x+r*(.553+sin(a)),y+r*cos(a),z+.018,r*.081,r*.093,r*.087,pearl,'Enamel',1)
  }
}
export function ribbon(x,y,z,size,angle=0){
  instance('Rosette',x,y,z,angle,size,()=>{
    blob(0,0,0,.046,.041,.037,blush,'Ribbon',2)
    for(const s of [-1,1]){
      const tip=t=>[s*(.039+.162*sin(pi*t)),.027+.061*sin(t*tau),.047*sin(pi*t)+.028*cos(pi*t)]
      for(let i=0;i<12;i++){
        const a=tip(i/12),b=tip((i+1)/12)
        const low=([x,y,z])=>[x,y-.054,z+.008]
        quad(a,b,low(b),low(a),tint(blush,.93+.054*sin(i)),'Ribbon')
      }
      const tail=(t,w)=>[s*(.026+.076*t+.023*sin(6*t)+w*.033),-.42*t+.022*w*t,.022+.043*t+.023*cos(t*10+w)]
      for(let i=0;i<13;i++)quad(tail(i/13,-1),tail(i/13,1),tail((i+1)/13,1),tail((i+1)/13,-1),blush,'Ribbon')
    }
  })
}
export function crestChair(){
  const oval=(a,r=1)=>[.226*r*sin(a),.799+.262*r*cos(a),.218+.033*cos(a)]
  for(const [r,w,c,k] of [[1,.018,gilt,'Gilt'],[.904,.009,pearl,'Enamel']])
    curve(t=>oval(t*tau,r),light?24:40,w,c,k,7)
  blob(0,.794,.213,.198,.239,.033,pearl,'Silk',2)
  blob(0,.446,.007,.248,.058,.235,pearl,'Silk',2)
  pillar(0,.393,0,.227,.033,gilt,'Gilt',1,22)
  for(const s of [-1,1]){
    rod([s*.146,.412,.149],[s*.139,.592,.193],.015,gilt,'Gilt')
    for(const q of [-1,1]){
      const foot=[s*.191,.006,q*.185],end=[s*.141,.417,q*.139]
      rod(foot,end,.011,gilt,'Gilt',1.6)
      blob(s*.19,.022,q*.184,.018,.022,.018,pearl,'Enamel',1)
      box(s*.157,.306,q*.151,.04,.054,.04,gilt,'Gilt')
    }
  }
}
