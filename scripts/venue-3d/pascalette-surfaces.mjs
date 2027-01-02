// Procedural surfaces for the La Londe morning, in sRGB. No photographs are embedded.
import sharp from 'sharp'
const {floor,abs,max,min,sin,cos,exp}=Math
const fract=x=>x-floor(x),mix=(a,b,f)=>a+(b-a)*f
function sample(i,j){
  let v=Math.imul(i,16777619)^Math.imul(j,32535543)
  v=Math.imul(v^(v>>>13),1597334677)
  return ((v^(v>>>16))>>>0)/4294967296
}
function noise(x,y,w,h=w){
  const i=floor(x*w),j=floor(y*h),u=x*w-i,v=y*h-j
  const a=(p,q)=>sample((p+w)%w,(q+h)%h)
  return mix(mix(a(i,j),a(i+1,j),u*u*(3-2*u)),mix(a(i,j+1),a(i+1,j+1),u*u*(3-2*u)),v*v*(3-2*v))
}
async function texture(width,height,fn){
  const data=Buffer.alloc(width*height*4)
  for(let i=0;i<width*height;i++){
    const c=fn((i%width)/width,floor(i/width)/height,sample(i,17),i)
    for(let j=0;j<4;j++)data[i*4+j]=max(0,min(255,c[j]??255))
  }
  return sharp(data,{raw:{width,height,channels:4}}).png({palette:true,colours:256}).toBuffer()
}
const grey=v=>[v,v,v]
async function masonry(){
  // Rounded rectangular cells with chipped boundaries, aged mortar and mineral deposits.
  const n=768,height=new Float32Array(n*n)
  const plane=await texture(n,n,(x,y,t,k)=>{
    const grain=noise(x,y,36)*.56+noise(x,y,85)*.34+noise(x,y,192)*.21
    const u=x*15+.283*grain,v=y*22+.21*noise(x,y,54)+.154*grain
    let closest=5,next=6,base=0
    for(let i=floor(u)-1;i<=floor(u)+1;i++)for(let j=floor(v)-1;j<=floor(v)+1;j++){
      const a=(i+15)%15,b=(j+22)%22
      const dx=abs(i+.113+.76*sample(a,b+15)-u),dy=abs(j+.304+.43*sample(a+40,b)-v)
      const d=max(dx,dy)*.62+.38*Math.hypot(dx,dy)
      if(d<closest){next=closest;closest=d;base=sample(a+29,b+32)}
      else next=min(next,d)
    }
    const edge=next-closest+.078*(grain-.5)+.042*(t-.5)
    const face=min(1,max(0,(edge-.037)*12))
    const v0=102+base*137+grain*63+36*t-44-closest*21
    height[k]=face*(.59+.15*base)+.35*grain+.038*t
    const seam=174+grain*41+35*t
    return [mix(seam,v0,face),mix(seam*.914,v0*(.796+.088*base),face),mix(seam*.814,v0*(.624+.143*base),face)]
  })
  const relief=await texture(n,n,(x,y,t,k)=>{
    const i=k%n,j=floor(k/n)
    const at=(a,b)=>height[((j+b+n)%n)*n+(i+a+n)%n]
    return [128+167*(at(-1,0)-at(1,0)),128+167*(at(0,1)-at(0,-1)),235]
  })
  return {plane,relief}
}
let cache
export async function dayMaps(){
  if(cache)return cache
  const {plane,relief}=await masonry()
  const surface=(x,y,t)=>grey(162+43*noise(x,y,12)+49*noise(x,y,76)+26*t)
  cache={
    fieldstone:plane,stoneRelief:relief,
    lime:await texture(192,192,surface),
    linen:await texture(256,256,(x,y,t)=>grey(224+13*cos(427*x)+9*cos(427*y)+21*t)),
    oak:await texture(256,256,(x,y,t)=>grey(156+28*t+22*noise(x,y,23,2)+53*noise(x+.009*sin(y*12.56),y,78,4))),
    terrazzo:await texture(512,512,(x,y,t)=>grey(151+64*t+54*noise(x,y,36)+29*noise(x,y,7)-(t<.113?74:0))),
    grille:await texture(256,384,(x,y,t)=>{
      const b=noise(x,y,13,4)*.11+noise(x,y,61,32)*.085
      const trees=y>.56+b+.138*sin(8*x)+.033*t
      const glint=Math.pow(x,6)*29+b*207
      return trees?[glint+16,glint+28,glint+19]:[33+81*y+glint,60+76*y+glint,83+74*y+glint]
    }),
    morning:await texture(1536,640,(x,y,t)=>{
      const f=min(1,max(0,(y-.28)/.51))
      const wisps=.46*noise(x+.068*y,y,16,16)+.32*noise(x,y,41,69)+.17*noise(x,y,97,154)+.126*noise(x,y,256,342)
      const mist=max(0,wisps-.543)*exp(-((y-.632)**2)*53)*319
      const sun=42*exp(-((x-.222)**2)*34-((y-.593)**2)*32)
      return [43+147*f*f+mist+sun,91+112*f+mist*.71+sun,172+61*f+mist*.39+sun*.51+t*2]
    }),
    needles:await texture(256,256,(x,y,t)=>{
      // Irregular groups of needles with branching silhouettes on the outer edge.
      const x0=x-.5,y0=y-.51,r=Math.hypot(2.05*x0,2.05*y0)
      const f=noise(x,y,13)*.48+noise(x,y,36)*.29+noise(x,y,82)*.23
      const leaf=r<.112+1.042*f+.131*t
      return [122+125*f,124+125*f,93+129*f,leaf?255:0]
    })
  }
  return cache
}
