import sharp from 'sharp'
const {floor,sin,cos,PI}=Math
const fract=x=>x-floor(x),smooth=x=>x*x*(3-2*x)
const hash=(x,y)=>fract(sin(x*257.1+y*89.61)*43963.54)
function noise(x,y,w,h=w){
  const u=x*w,v=y*h,a=floor(u),b=floor(v),f=smooth(fract(u)),g=smooth(fract(v))
  const at=(i,j)=>hash((i+w)%w,(j+h)%h)
  return (at(a,b)*(1-f)+at(a+1,b)*f)*(1-g)+(at(a,b+1)*(1-f)+at(a+1,b+1)*f)*g
}
function png(w,h,fn){
  const data=Buffer.alloc(w*h*4)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const c=fn(i/w,j/h,hash(i,j))
    for(let k=0;k<4;k++)data[(j*w+i)*4+k]=Math.round(Math.min(255,Math.max(0,c[k]??255)))
  }
  return sharp(data,{raw:{width:w,height:h,channels:4}}).png({palette:true,colours:256}).toBuffer()
}
const limestone=(x,y)=>noise(x,y,5,9)*.31+noise(x,y,27)*.37+noise(x,y,61)*.18+noise(x,y,136)*.14
const grey=v=>[v,v,v]
let cache
export async function maps(){
  if(cache)return cache
  cache={
    lime:await png(256,256,(x,y,t)=>grey(157+104*limestone(x,y)+36*t-(t<.03?49:0))),
    relief:await png(256,256,(x,y)=>{const h=limestone(x,y);return [128+530*(h-limestone(x+.004,y)),128+530*(h-limestone(x,y+.004)),247]}),
    grass:await png(256,256,(x,y,t)=>{const a=91+85*noise(x,y,7)+77*t;return [a+25*t,a,a-23*t]}),
    oak:await png(256,256,(x,y,t)=>grey(130+63*noise(x,y,7,2)+54*noise(x+.04*noise(x,y,3),y,89,4)+13*t)),
    linen:await png(128,128,(x,y,t)=>grey(232+10*t+7*cos(x*PI*128)+6*cos(y*PI*128))),
    marble:await png(256,256,(x,y,t)=>{const b=noise(x,y,4)+noise(x,y,13)*.32+noise(x,y,33)*.15;return grey(216+b*32+10*t-32*Math.exp(-150*Math.abs(b-.66)))}),
    glass:await png(128,128,(x,y)=>{const a=162+68*noise(x,y,14,2)+25*cos(y*6.28);return [a,a*.94,a*.73]}),
    halo:await png(128,128,(x,y)=>{
      const u=2*x-1,v=2*y-1,r=u*u+v*v
      return [255,255,255,255*(.36*Math.exp(-5*r)+.71*Math.exp(-36*r)+.52*Math.exp(-190*r)+.23*Math.exp(-6*r-250*Math.abs(u*v)))]
    }),
    dusk:await png(1024,512,(x,y,t)=>{
      const bands=[[0,9,16,47],[.35,32,56,111],[.57,102,131,181],[.73,245,161,139],[.81,255,206,147],[1,135,130,156]]
      let i=1
      while(bands[i][0]<y)i++
      const a=bands[i-1],b=bands[i],f=smooth((y-a[0])/(b[0]-a[0]))
      const clouds=noise(x,y,19,12)*.44+noise(x,y,32,36)*.26+noise(x,y,60,73)*.23+noise(x,y,147,140)*.17
      const haze=Math.max(0,clouds-.57)*Math.exp(-((y-.6)**2)*25)
      const sunset=Math.exp(-((x-.57)**2)*130-((y-.66)**2)*65)
      return [1,2,3].map(j=>a[j]+(b[j]-a[j])*f+haze*[0,166,91,64][j]+sunset*[0,67,33,9][j]+t*2)
    })
  }
  return cache
}
