import {quad,rod,curve,blob,instance,pillar,add,mul,sub,mix,cross,unit,pi,tau,cos,sin,pick,rand,tint,light} from './geometry.mjs'

export function valley(inside){
  const p=(u,y)=>[53*sin(tau*u),y,-53*cos(tau*u)]
  for(let i=0;i<96;i++){
    const u=i/96,v=(i+1)/96,h=inside?48:44
    quad(p(u,h),p(u,h-83),p(v,h-83),p(v,h),0xffffff,'Downland',[[u,.004],[u,.998],[v,.998],[v,.004]])
    quad(p(u,h),p(v,h),[0,h,0],[0,h,0],0xffffff,'Downland',[[u,.004],[v,.004],[v,.004],[u,.004]])
  }
  if(inside){
    for(let i=0;i<19;i++){
      const a=i*.17-.94
      tree(21*sin(a),-8.8+1.5*cos(7*a),-21*cos(a),.68+.22*sin(4*a),i%3)
    }
  }
}

// A branch terminates in overlapping, differently inclined fans of palmate leaves.
function fan(p,r,c){
  const a=tau*rand(),h=rand()*1.8-.85
  const x=[r*cos(a),0,-r*sin(a)],y=[r*h*sin(a),r*(1-.48*h*h),r*h*cos(a)]
  const f=(u,v)=>add(p,add(mul(x,u),mul(y,v)))
  quad(f(-1,1),f(-1,-1),f(1,-1),f(1,1),c,'Sycamore',[[0,0],[0,1],[1,1],[1,0]])
}
export function tree(x,y,z,scale,type=0){
  instance('Plane'+type,x,y,z,rand()*tau,scale,()=>{
    const bark=0xa19275
    function grow(base,tip,r,depth){
      const elbow=add(mix(base,tip,.46),[rand()*.38-.19,.22,rand()*.36-.18])
      rod(base,elbow,r,bark,'Bark',.79,depth+5)
      rod(elbow,tip,r*.81,bark,'Bark',.47,depth+4)
      if(depth){
        for(let i=0;i<(depth===3?5:3);i++){
          const a=tau*(i+.5*rand())/(depth===3?5:3)
          const dir=unit(add(mul(unit(sub(tip,base)),.91),[cos(a),rand()*.65-.3,sin(a)]))
          grow(tip,add(tip,mul(dir,depth*.8+rand()*1.83)),r*.44,depth-1)
        }
      }else{
        const col=pick([0x87a341,0xa4ad48,0x91a742,0x5f802e,0x607533,0xb0b754])
        for(let j=0;j<(light?8:17);j++){
          const d=rand()*2-1,a=rand()*tau
          fan(add(tip,[1.13*sin(a),d,1.13*cos(a)]),.87+rand()*.73,tint(col,(1.09+d*.32)*Math.min(1.24,tip[1]*.105)))
        }
      }
    }
    grow([0,-.15,0],[.25,3.6,-.26],.66,3)
    for(let i=0;i<9;i++)rod([.04,1.4,0],[cos(i*2.4),.05,sin(i*2.4)],.146,bark,'Bark',1.5)
  })
}
export function herb(x,y,z,r,shape=0){
  instance('Boxwood'+shape,x,y,z,rand()*tau,r,()=>{
    for(let i=0;i<(shape?169:59);i++){
      const a=rand()*tau,k=rand(),d=(.43+rand()*.41)*(shape?1:Math.sqrt(1-k*k))
      fan([d*sin(a),shape?k*2.18:k,d*cos(a)],.29+rand()*.14,tint(pick([0x769426,0x5d811c,0xa5ad35,0x49622f,0x72873a]),.6+.66*k))
    }
  })
}

// Creased, tapering leaves with a raised centre vein.
export function blade(base,tip,width,c,k='Fronds'){
  const w=mul(unit(cross(sub(tip,base),[0,1,.08])),width)
  const mid=add(mix(base,tip,.47),[0,width*.67,0])
  for(const s of [-1,1]){
    const edge=add(mid,mul(w,s)),v=add(mid,[0,width*.31,0])
    quad(base,edge,tip,v,tint(c,1+.16*s),k)
  }
}
export function pot(x,z,s=1){
  instance('Lemon',x,0,z,rand()*tau,s,()=>{
    const terracotta=0xc47148
    pillar(0,.008,0,.18,.365,terracotta,'Render',1.44,24)
    pillar(0,.342,0,.275,.084,0xe8915c,'Render',1.02,24)
    pillar(0,.422,0,.242,.008,0x50331d,'Render',1,24)
    for(let i=0;i<13;i++){
      const a=i*2.4,p=[cos(a)*.26,.71+rand()*.44,sin(a)*.26]
      rod([0,.4,0],p,.013,0x6a5934,'Reed',.36,4)
      for(let j=0;j<(light?11:23);j++){
        const b=j*2.4,start=mix([0,.55,0],p,.24+.77*rand())
        blade(start,add(start,[.19*cos(b),.23*rand()-.04,.19*sin(b)]),.046,pick([0x4f722b,0x8da92b,0x5a8e32,0x92ae2a]))
      }
    }
  })
}
export function areca(x,z,s=1){
  instance('Areca',x,0,z,rand()*tau,s,()=>{
    pillar(0,.01,0,.19,.445,0xb48147,'Reed',1.34,28)
    pillar(0,.456,0,.241,.005,0x614d26,'Reed',1,24)
    for(let i=0;i<19;i++){
      const a=i*2.4,d=.4+.64*rand(),h=2.6-1.18*d+.25*rand()
      const stalk=t=>[d*t*t*cos(a),.41+h*t+.579*sin(pi*t),d*t*t*sin(a)]
      curve(stalk,7,.009,0x847d31,'Fronds',4)
      for(let j=0;j<(light?11:24);j++){
        const t=.336+.652*j/(light?11:24)
        for(const side of [-1,1]){
          const b=a+side*.86,l=.327*sin((t-.14)*3.54)
          const p=stalk(t)
          blade(p,add(p,[l*cos(b),.12-t*.23+rand()*.09,l*sin(b)]),.014+rand()*.011,pick([0x63832b,0x30551c,0x829637,0x467224]))
        }
      }
    }
  })
}

// Loose cosmos & scabious. Each petal curls away from the disc on both edges.
function daisy(p,r,a,slope,c,main){
  const normal=[sin(a)*sin(slope),cos(slope),cos(a)*sin(slope)]
  const u=[cos(a),0,-sin(a)],v=cross(normal,u)
  const pt=(th,len,lift)=>add(p,mul(add(mul(normal,lift),add(mul(u,cos(th)*len),mul(v,sin(th)*len))),r))
  const n=main?14:8
  for(let j=0;j<n;j++){
    const t=tau*j/n,b=rand()*.3+.11,q=rand()*.22+.86
    const col=tint(c,.76+.25*rand()),mat=main?'Flowers':'Alba'
    for(const side of [-1,1]){
      const h=t+side*3.7/n,l=t+side*2.16/n
      quad(p,pt(h,.62,b*.63+.15),pt(l,q*.97,b+.08),pt(t,.62,b*.54),col,mat)
      quad(pt(t,.62,b*.54),pt(l,q*.97,b+.08),pt(t,q,b),pt(t,q,b),tint(col,1.04),mat)
    }
  }
  blob(...add(p,mul(normal,.09*r)),r*.245,r*.19,r*.24,0xbd7023,'Bud',1)
  if(!light)for(let j=0;j<10;j++)blob(...pt(j*2.4,.18,.205),r*.067,r*.076,r*.075,0xffdc69,'Bud')
}
export function posy(x,y,z,s,variant){
  instance('GardenFlowers'+variant,x,y,z,rand()*tau,s,()=>{
    const n=variant===2?12:23
    for(let i=0;i<n;i++){
      const a=i*2.4,d=(variant===2?.066:.076)*Math.sqrt(i),h=.32+.242*rand()-.16*d
      const end=[d*sin(a),h,d*cos(a)],base=[-.19*end[0],0,-.19*end[2]]
      const stem=t=>mix(base,end,t*t*.64+.36*t).map((v,j)=>j===1?h*t:v)
      curve(stem,4,.0028,0x718337,'Fronds',4)
      for(let j=0;j<3;j++){
        const p=stem(.37+j*.14),b=a+j*2.4
        blade(p,add(p,[.11*cos(b),.054,.106*sin(b)]),.023,pick([0x6f8846,0x799647,0x45623c]))
      }
      if(i%4===3){
        for(let j=0;j<16;j++){
          const p=add(end,[.04*cos(j*2.4),.067*rand(),.04*sin(j*2.4)])
          rod(end,p,.0015,0x86944b,'Fronds',1,3)
          blob(...p,.011,.013,.011,0xffedd4,'Alba',1)
        }
      }else daisy(end,(i%3?.056:.073)*(.85+.32*rand()),a,.47+1.16*rand(),i%3===0?0xfff9db:pick([0xffe2ce,0xd18587,0xf6b7b3,0xfff8e7,0xe49c66]),i%3===0)
    }
  })
}
