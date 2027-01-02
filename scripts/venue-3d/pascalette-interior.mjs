// The venue's reception photograph shows two banks of white swags, a glazed
// round-headed door, and long tables. The covered vault and reverse wall are inferred.
import {start,at,box,rod,curve,quad,pillar,blob,instance,pi,tau,sin,cos,abs,rand,tint,light} from './geometry.mjs'
import {flowers,posy} from './pascalette-flora.mjs'
export {dayMaps as surfaceMaps} from './pascalette-surfaces.mjs'
const gold=0xb59870,cream=0xfffbf1
import {rubble} from './pascalette-palace.mjs'
export const atmosphere='pascalette-day-interior'
const half=6.25,len=12,iron=0x453331,ashlar=0xb48e72,oak=0x795339
function opening(r,h,glass){
  const ring=(t,d,z)=>[(r+d)*cos(pi*t),h+(r+d)*sin(pi*t),z]
  const front=.118
  if(glass){
    // Soft daylight behind the arched panes, with layers of distant headland and cypress.
    const grad=(y,t,c,d)=>quad([-r,y,front],[r,y,front],[r,t,front],[-r,t,front],[c,c,d,d],3)
    grad(0,1.15,0x709863,0xaac492)
    grad(1.15,1.48,0xcee6c6,0xe5f2ff)
    grad(1.48,h,0xd7ecfb,0xc4e4f5)
    // A shallow garden relief behind each pane, clipped to the arch.
    const hedgeHeight=x=>.71+.853*Math.pow(abs(x)/1.59,1.79)+.099*cos(x*6)+.084*sin(x*13)
    for(let j=0;j<70;j++){
      const a=r*(2*j/70-1),b=a+r/35
      quad([a,0,.129],[b,0,.129],[b,hedgeHeight(b),.129],[a,hedgeHeight(a),.129],0x657e48,3)
    }
    for(let j=0;j<350;j++){
      const x=rand()*2.94-1.47
      const y=hedgeHeight(x)-rand()*.792+.051
      const size=.094+rand()*.126
      const c=tint(0x688339,.584+rand()*.707)
      quad([x-size,y-size,.138],[x+size,y-size,.138],[x+size,y+size,.138],[x-size,y+size,.138],c,'Pine',[[0,1],[1,1],[1,0],[0,0]])
    }
    box(0,.211,.142,r*2,.433,.009,0xa4a18d,3)
    box(0,.469,.142,r*2,.057,.009,0xead9b9,3)
  }else box(0,h/2,.083,2*r,h,.071,oak,'Timber')
  for(let i=0;i<31;i++){
    const a=i/31,b=(i+1)/31,c=tint(0xba704c,.69+.59*rand())
    const p=[0,h,front]
    const sky=t=>tint(0xc9e1ff,1.02-.129*sin(pi*t))
    quad(p,ring(a,0,front),ring(b,0,front),p,glass?[0xc4e4f5,sky(a),sky(b),0xc4e4f5]:oak,glass?3:'Timber')
    quad(ring(a,.015,.17),ring(b-.001,.015,.17),ring(b-.001,.336,.17),ring(a,.336,.17),c)
    quad(ring(a,.336,.17),ring(b,.336,.17),ring(b,.336,.018),ring(a,.336,.018),c)
    quad(ring(a,.015,.17),ring(b,.015,.17),ring(b,.015,.063),ring(a,.015,.063),c)
  }
  for(const s of [-1,1]){
    for(let j=0;j<13;j++)box(s*(r+.173),h*(j+.5)/13,.088,.316,h/13-.008,.168,tint(0xb9644b,.67+rand()*.58))
    box(s*r,h/2,.16,.079,h,.091,iron,'Brass')
    pillar(s*.081,1.04,.247,.022,.442,gold,'Brass')
  }
  curve(t=>ring(t,0,.171),36,.049,iron)
  const count=glass?3:10
  for(let i=-count+1;i<count;i++){
    const x=r*i/count,top=h+Math.sqrt(r*r-x*x)
    box(x,top/2,.171,glass?.043:.019,top,.057,iron,'Timber')
  }
  for(const q of [.17,.68,1])box(0,h*q,.184,2*r,.053,.073,iron,'Timber')
  if(glass){
    box(0,h+.603,.181,r*1.837,.035,.036,iron,'Brass')
  }
}
function vault(){
  // Large pale ceramic tiles and narrow grout joints.
  quad([-half,.018,-len],[-half,.018,len],[half,.018,len],[half,.018,-len],0xe7e2da,'HallTile')
  for(let j=-10;j<=10;j++)box(0,.019,j*1.12,2*half,.001,.006,0xa19487,'HallTile')
  for(let j=-5;j<=5;j++)box(j*1.12,.019,0,.006,.001,len*2,0xa19487,'HallTile')
  const roof=(a,z)=>[half*cos(a),4.3+5.28*sin(a),z]
  for(let j=0;j<44;j++){
    const a=pi*j/44,b=pi*(j+1)/44
    quad(roof(a,-len),roof(b,-len),roof(b,len),roof(a,len),tint(0xaf9786,.92+.12*rand()),'Plaster')
  }
  for(const z of [-10,-5,0,5,10])curve(t=>roof(pi*t,z),48,.21,ashlar,'Plaster',10)
  for(const side of [-1,1]){
    at(0,0,side*len,side>0?pi:0,()=>{
      box(0,4.82,-.146,12.54,9.67,.292,0x765f51,'Plaster')
      rubble(12.49,6.47,3.51,0xe3d6c4)
      opening(1.629,1.994,side<0)
      for(const s of [-1,1]){
        box(s*4.37,.443,.429,2.164,.879,.711,oak,'Ash')
        box(s*4.37,.897,.429,2.189,.071,.731,0xb28251,'Ash')
        for(let i=0;i<16;i++)box(s*(3.356+i*.137),.443,.787,.017,.795,.042,0x573624,'Ash')
        posy(s*4.76,.938,.483,.967)
      }
    })
    at(side*half,0,0,-side*pi/2,()=>{
      box(0,2.16,-.15,24.02,4.34,.3,0x836759,'Plaster')
      rubble(24,4.32,3.51,0xe8e0d6)
      if(side===1)for(const x of [-6.86,2.412])at(x,0,0,0,()=>opening(1.256,1.89,false))
      for(let j=-2;j<=2;j++){
        const x=4.8*j
        box(x,2.104,.098,.138,4.25,.131,0x684036,'Timber')
        pillar(x,.023,.295,.129,.179,iron,'Brass')
        pillar(x,.203,.295,.103,.022,0xfff4d7,2)
        if(side<0){
          box(x,.494,.467,1.893,.046,.411,oak,'Ash')
          for(const s of [-1,1])box(x+s*.74,.244,.457,.086,.487,.352,oak,'Ash')
        }
      }
      box(0,.12,.056,24,.21,.114,oak,'Timber')
    })
  }
}

// Longitudinal pleats are graded toward the seam. Each suspended panel
// follows a transverse catenary with a scallop along the length of the room.
function silk(){
  for(const s of [-1,1]){
    for(let i=0;i<8;i++)instance('Silk'+s,0,0,-12+i*3,0,1,()=>{
      const panel=(u,v)=>{
        const wave=sin(pi*u),seam=sin(pi*v)
        const fold=cos(tau*10*v+1.6*wave)
        return [s*(.055+6.14*u),6.28-1.97*u-1.486*wave-.158*seam*wave+.049*fold,v*3]
      }
      const n=light?18:32,m=light?30:61
      for(let j=0;j<n;j++)for(let k=0;k<m;k++){
        const u=j/n,v=k/m,p=(j+1)/n,q=(k+1)/m
        const color=tint(0xffffff,.959+.041*cos(tau*v*10+1.6*sin(pi*u)))
        quad(panel(u,v),panel(p,v),panel(p,q),panel(u,q),color,'Drape')
      }
    })
  }
  box(0,6.229,0,.152,.166,23.99,0xfffaf4,'Satin')
}

function lampshade(z){
  // Broad woven sunburst pendant with individually bent reeds and free ends.
  instance('Raffia',0,3.944,z,0,1,()=>{
    pillar(0,.212,0,.022,2.238,0xc6aa7f,'Rattan')
    for(let i=0;i<14;i++)pillar(0,.244+.115*i,0,.047,.121,0xa47645,'Rattan',1.16)
    for(let j=0;j<13;j++){
      const r=.157+.051*j,y=.321-.226*(j/13)**.54
      curve(t=>[r*cos(t*tau),y,r*sin(t*tau)],48,.012,0xbd935b,'Rattan',4)
    }
    for(let j=0;j<186;j++){
      const a=j*2.399,c=tint(0xe4ba78,.65+rand()*.58)
      const end=.846+rand()*.373,e=rand()*.149
      const p=t=>[t*cos(a),.336-.25*Math.sqrt(t)-e*t*t,t*sin(a)]
      curve(t=>p(.084+t*.719),5,.01,c,'Rattan',4)
      rod(p(.803),p(end),.012,c,'Rattan',.16,4)
    }
    blob(0,.147,0,.099,.146,.099,0xfff6d9,2,2)
  })
}
function chair(x,z,a){
  // Pale oak cross back with a round seat, matching the long tables.
  instance('CrossBack',x,.021,z,a,1,()=>{
    const c=0xd5aa73
    for(const s of [-1,1]){
      for(const k of [-1,1]){
        rod([s*.216,0,k*.221],[s*.161,.46,k*.158],.017,c,'Ash',1.453)
      }
      curve(t=>[s*(.167+.052*t),.412+t*.471,.148+.103*t-.03*sin(t*pi)],12,.021,c,'Ash')
      curve(t=>[s*(.161-.332*t),.511+.316*t,.212+.032*sin(t*pi)+.018*s],10,.017,c,'Ash')
      curve(t=>[s*.187,.198+.093*sin(pi*t),.187*(1-2*t)],12,.017,c,'Ash')
    }
    curve(t=>[(t-.5)*.551,.838+.045*sin(pi*t),.209+.064*sin(pi*t)],16,.034,c,'Ash')
    curve(t=>[(t-.5)*.551,.891+.045*sin(pi*t),.209+.064*sin(pi*t)],16,.024,c,'Ash')
    pillar(0,.412,0,.246,.037,c,'Ash',1,24)
    pillar(0,.449,0,.221,.023,0xe5c593,'Rattan',1,24)
    for(let i=-6;i<=6;i++){
      const p=i*.031,r=Math.sqrt(.047-p*p)
      rod([p,.473,-r],[p,.473,r],.004,0xb28352,'Rattan',1,4)
    }
  })
}
function place(){
  for(const [y,r,c,k] of [[0,.164,gold,'Brass'],[.009,.157,cream,'Satin'],[.024,.118,gold,'Brass'],[.028,.113,0xfffdfa,'Porcelain']]){
    pillar(0,y,0,r,.009,c,k,1.025,light?16:32)
  }
  for(const s of [-1,1]){
    const x=s*.197
    rod([x,.007,.115],[x,.007,-.051],.008,gold,'Brass',.74)
    box(x,.009,-.086,.018,.006,.061,gold,'Brass')
    if(s<0)for(let j=-1;j<=1;j++)box(x+j*.007,.01,-.128,.003,.004,.034,gold,'Brass')
  }
  at(0,.042,.003,-.182,()=>{
    for(let j=0;j<5;j++)box(j*.019-.038,.008,.005,.026,.014,.211,tint(0xe7ddc7,.76+j*.056),'Satin',.31)
    box(0,.018,-.031,.117,.013,.023,gold,'Brass')
    rod([0,.029,.009],[.043,.032,-.084],.003,0x568060,'Leaf')
    for(let i=0;i<4;i++)blob(.019+.007*i,.032,-.039-i*.019,.009,.007,.014,0x759578,'Leaf',1)
  })
  // Short fluted water tumbler and folded place card.
  const x=.209,z=-.163
  pillar(x,.003,z,.032,.104,0xffebd4,'Crystal',1.26,14)
  curve(t=>[x+.041*cos(t*tau),.106,z+.041*sin(t*tau)],16,.002,gold)
  for(let j=0;j<8;j++){
    const a=j*tau/8
    rod([x+.032*cos(a),.008,z+.032*sin(a)],[x+.041*cos(a),.104,z+.041*sin(a)],.00145,0xfff1da,'Crystal',1,4)
  }
  for(const s of [-1,1])quad([-.056,0,-.227+s*.019],[.056,0,-.227+s*.019],[.056,.069,-.227],[-.056,.069,-.227],cream,'Satin')
}
function banquet(x){
  const length=12.42,w=1.336
  box(x,.769,0,w,.062,length,0xfffdfa,'Satin')
  for(const s of [-1,1]){
    box(x+s*.099,.803,0,.029,.006,length,gold,'Brass')
    for(const edge of [true,false]){
      const n=edge?240:36
      const side=(u,t)=>{
        const fold=.023*cos(u*pi*(edge?84:12))*t
        const v=.799-.739*t+.016*sin(u*37)*t
        return edge?[x+s*(w/2+fold+.067*t),v,(u-.5)*(length+.15*t)]:[x+(u-.5)*(w+.18*t),v,s*(length/2+fold+.052*t)]
      }
      for(let i=0;i<n;i++)for(let j=0;j<4;j++){
        const u=i/n,t=j/4,p=(i+1)/n,q=(j+1)/4
        quad(side(u,t),side(p,t),side(p,q),side(u,q),[0xfffefa,0xfffefa,0xfff9f0,0xfff9f0],'Satin')
      }
    }
    for(let i=0;i<14;i++){
      const z=(i-6.5)*.868
      chair(x+s*.939,z,s*pi/2)
      instance('Porcelain',x+s*.401,.801,z,s*pi/2,1,place)
    }
    const z=s*6.64

    pillar(x,.022,z,.216,.336,0xbb9660,'Rattan',1.168,26)
    for(let k=0;k<13;k++){
      const r=.217+k*.003
      curve(t=>[x+r*cos(t*tau),.046+k*.024,z+r*sin(t*tau)],22,.007,0xddba82,'Rattan',4)
    }
    flowers(x,.269,z,1.017)
    for(let i=0;i<3;i++)flowers(x+.165*(i-1),.253,z+s*.094,.692)
  }
  for(let i=0;i<12;i++){
    const z=(i-5.5)*.978
    posy(x,.801,z,.566+rand()*.371)
    for(const s of [-1,1]){
      const x1=x+s*.101,p=z+s*.258
      pillar(x1,.801,p,.043,.091,0xe1d6c1,'Crystal',1.083)
      pillar(x1,.803,p,.037,.052,cream,'Porcelain')
    }
  }
}
export function assemble(){
  start(true)
  vault()
  silk()
  for(const z of [-6.426,2.87])lampshade(z)
  for(const x of [-3.724,0,3.724])banquet(x)
}
export const camera={
  views:[['白幔长厅',0,1.593,11.267,0,.062,60],['蓝白花艺',1.662,1.37,6.44,-.499,-.117,53],['编织吊灯',1.811,2.833,7.331,-.281,.237,63],['砖拱石墙',-1.661,1.496,-5.233,.352,.115,64],['宴会全景',.08,2.62,-10.863,pi,-.135,67]],
  portrait:[.053,-.041,-13,.06],bounds:[-5.67,5.67,-11.43,11.47],
  tour:[[.06,1.524,9.33,.001,.109,62],[1.51,1.629,8.161,-.132,.078,65],[2.008,1.6,3.077,-.173,.087,61],[1.896,1.732,8.901,-.11,.062,60]]
}
