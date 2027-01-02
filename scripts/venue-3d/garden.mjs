import {box,blob,quad,pillar,rod,rand,pick,at,tint,sin,cos,instance,light} from './geometry.mjs'
const pi=Math.PI, tau=pi*2
export function landscape(){
  const sector=(r,a,y)=>[r*Math.sin(a),y,-r*Math.cos(a)]
  const point=(a,b)=>[56*sin(a)*cos(b),56*sin(b),-56*cos(a)*cos(b)]
  for(let i=0;i<64;i++)for(let j=0;j<22;j++){
    const u=i/64,t=(i+1)/64,v=j/22,w=(j+1)/22
    const a=(u-.5)*tau,b=(t-.5)*tau,c=.5*pi-v*2,d=.5*pi-w*2
    quad(point(a,c),point(a,d),point(b,d),point(b,c),0xffffff,'Sky',[[u,v],[u,w],[t,w],[t,v]])
  }
  for(let i=0;i<650;i++){
    const p=point(rand()*tau,.15+rand()*1.26)
    blob(...p,.034,.034,.034,0xfff7e5,3)
  }
  for(let j=0;j<3;j++){
    const col=[0x907582,0x5b6276,0x394754][j],r=48-j*4
    const hill=i=>3.9+1.55*Math.sin(4*i+j*2)+.53*Math.sin(10*i)+.34*Math.sin(22*i+j)-j*.97
    for(let i=0;i<220;i++){
      const a=tau*i/220,b=tau*(i+1)/220
      quad(sector(r,a,-5),sector(r,b,-5),sector(r,b,hill(b)),sector(r,a,hill(a)),col,3)
    }
  }
}
export function bush(x,y,z,r,h=r){
  const id=Math.floor(rand()*3)
  instance('Olive'+id,x,y,z,rand()*tau,[r,h,r],()=>{
    blob(0,0,0,.91,.88,.92,0x20392b,'Leaf',1)
    const n=light?29:67
    for(let i=0;i<n;i++){
      const a=i*2.4,g=2*(i+.5)/n-1,l=Math.sqrt(1-g*g)
      const x=l*cos(a),z=l*sin(a),col=pick([0x46572e,0x425b30,0x275244,0x1e3929,0x526d36])
      if(!light||i%2)blob(x*.836,g*.84,z*.836,.268,.243,.25,tint(col,.93+g*.42),'Leaf')
      for(let j=0;j<(light?2:6);j++){
        const b=a+j*2.39
        const xx=x+.126*cos(b),yy=g+.121*sin(j*2.1),zz=z+.126*sin(b)
        quad([x*.86,g*.86,z*.86],[xx+.062*sin(b),yy+.042,zz-.062*cos(b)],[xx*1.028,yy+.101,zz*1.028],[xx-.055*sin(b),yy+.043,zz+.06*cos(b)],tint(col,.84+rand()*.94),'Leaf')
      }
    }
  })
}
export function cypress(x,z,h,y=0){
  pillar(x,y,z,h*.023,h*.92,0x614938,'Timber',.38)
  for(let i=0;i<4;i++)bush(x,y+h*(.3+i*.173),z,h*(.1-.019*i),h*(.245-i*.023))
}
export function pine(x,z,h,y=0){
  const s=h/9
  at(x,y,z,rand()*tau,()=>{
    rod([0,0,0],[.25*s,h*.83,0],.33*s,0x684938,'Timber',.44,9)
    for(let i=0;i<9;i++){
      const a=i*2.4,r=(.7+rand()*2.9)*s,xx=Math.cos(a)*r,zz=Math.sin(a)*r,yy=h-(.22+rand()*.24)*r
      rod([.12*s,h*(.4+rand()*.29),0],[xx,yy,zz],.16*s,0x664831,'Timber',.22)
      bush(xx,yy,zz,s*(1.5+rand()),s*(1+rand()*.64))
    }
  })
}
export function blocks(x,y,z,w,h,dy,color,depth=.03){
  const n=Math.round(h/dy);dy=h/n
  for(let j=0;j<n;j++){
    let left=x-w/2
    while(left<x+w/2-.001){
      const width=Math.min(dy*(1.04+rand()*2.48),x+w/2-left)
      const b=depth*rand(),col=tint(color,(.83+rand()*.3)*(.84+.16*Math.min(1,j/4,(n-j)/3)))
      if(width>.012)quad([left,y+j*dy,z+b],[left+width-.009,y+j*dy,z+b],[left+width-.009,y+j*dy+dy-.01,z+b],[left,y+j*dy+dy-.01,z+b],col)
      left+=width
    }
  }
}
