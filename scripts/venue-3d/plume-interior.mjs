import {start,at,box,quad,pillar,instance,pi,sin,cos,light} from './geometry.mjs'
import {palette,surfaces} from './plume-surfaces.mjs'
import {valley,areca} from './plume-garden.mjs'
import {banquet} from './plume-banquet.mjs'
export const atmosphere='plume-dusk-interior'
export const surfaceMaps=()=>surfaces(true)
const wall=0xfff3df, frame=0xd3d1bb, ceiling=3.37, oak=0xc1986a

function arch(){
  const width=2.344
  const point=(a,z,r=1)=>[r*width*sin(a),.436+2.64*r*cos(a),z]
  const n=light?26:52
  for(let j=0;j<n;j++){
    const a=pi*(j/n-.5),b=pi*((j+1)/n-.5)
    const top=t=>[width*sin(t),ceiling,0]
    quad(point(a,0),point(b,0),top(b),top(a),wall,'Render')
    quad(point(a,0),point(a,-.35),point(b,-.35),point(b,0),0xf9ebda,'Render')
    quad(point(a,-.154),point(b,-.154),point(b,-.154,.975),point(a,-.154,.975),frame,'Sash')
    quad(point(a,-.181),point(b,-.181),[width*sin(b),.41,-.181],[width*sin(a),.41,-.181],0xc1e4eb,'Sheer')
  }
  quad([-width,0,-.181],[width,0,-.181],[width,.41,-.181],[-width,.41,-.181],0xdbe9ec,'Sheer')
  for(const s of [-1,1]){
    box(s*2.582,ceiling/2,-.177,.476,ceiling,.354,wall,'Render')
    box(s*width,.225,-.162,.081,.45,.073,frame,'Sash')
    box(s*2.568,.059,.012,.482,.118,.025,0xd6bf9b,'Reed')
    // Deeper double pivot doors between the two fixed lights.
    box(1.389*s,1.247,-.121,.103,2.494,.096,frame,'Sash')
    box(1.897*s,.776,-.149,.884,.037,.039,frame,'Sash')
    box(.686*s,1.472,-.138,.04,2.91,.038,frame,'Sash')
    box(.676*s,.776,-.133,1.344,.038,.047,frame,'Sash')
    box(.671*s,1.018,-.08,1.23,.022,.035,0x685d4e,'Iron')
    for(const x of [.096,1.25])box(s*x,1.02,-.093,.072,.117,.113,0x595245,'Iron')
    box(1.105*s,2.443,-.07,.402,.058,.066,0xa5a493,'Silver')
    for(const y of [.207,1.91])pillar(1.361*s,y,-.063,.016,.091,0x87847d,'Silver')
  }
  box(0,2.541,-.15,2.808,.099,.103,frame,'Sash')
  box(0,1.532,-.123,.087,3.045,.114,frame,'Sash')
  box(0,.058,-.13,4.663,.116,.105,frame,'Sash')
  box(0,.015,-.04,4.777,.03,.426,0xa7a492,'Silver')
}
function shell(){
  quad([-4.8,0,-8.85],[-4.8,0,8.85],[4.8,0,8.85],[4.8,0,-8.85],0xf6dbba,'Parquet',[[0,0],[0,5],[6,5],[6,0]])
  box(0,ceiling+.076,0,9.62,.152,17.76,0xfffcfa,'Render')
  box(0,1.69,8.951,9.62,3.39,.202,wall,'Render')
  for(const z of [-5.64,0,5.64])instance('Bay',4.8,0,z,-pi/2,1,arch)
  instance('Bay',1.641,0,-8.85,0,1,arch)
  for(const s of [-1,1])box(4.925,1.69,8.655*s,.25,3.38,.39,wall,'Render')
  box(4.629,1.69,-9,.342,3.38,.301,wall,'Render')
  box(-2.989,1.69,-9,3.621,3.38,.301,wall,'Render')
  box(-4.939,1.68,0,.28,3.38,17.76,wall,'Render')
  box(-3.89,3.21,0,.207,.333,17.69,0xfffbf2,'Render')
  for(const z of [-5.49,.248,6.369]){
    box(-4.335,1.564,z,.937,3.128,.166,wall,'Render')
    box(-4.334,.065,z,.977,.129,.205,0xd3b897,'Reed')
  }
  box(-4.784,.065,0,.033,.129,17.704,0xd3b897,'Reed')
  for(const [x,z,a] of [[-2.926,-8.82,0],[.245,8.823,pi],[-4.785,3.349,pi/2]])at(x,0,z,a,()=>{
    box(0,1.173,0,1.319,2.35,.067,0xc6b598,'Sash')
    box(0,1.141,.046,1.174,2.282,.049,0x977555,'Reed')
    for(const y of [.532,1.662])box(0,y,.074,.95,.849,.026,0xa88462,'Reed')
    box(.471,1.097,.13,.176,.038,.048,0xe7bc68,'Silver')
  })
  // Shallow recessed downlights, with a white trim ring.
  for(const x of [-3.11,-.878,1.354,3.585])for(let j=-3;j<=3;j++){
    const z=2.46*j
    pillar(x,3.352,z,.073,.018,0xe1dccc,'Sash')
    pillar(x,3.351,z,.055,.018,0x9e9889,'Iron')
    pillar(x,3.349,z,.047,.014,0xfff4d4,'Light')
  }
  for(const [x,z,s] of [[3.82,-7.735,1.01],[-2.023,-7.915,1.04],[-3.381,1.948,.852],[-3.79,-5.991,.686],[-3.247,7.634,.898]])areca(x,z,s)
  // Beyond the arched glazing the paving drops away to the wooded hillside.
  box(7.163,-.14,-.322,4.812,.19,22.52,0xe3d7c5,'Render')
  box(.068,-.14,-10.143,9.39,.19,2.681,0xe6d7c9,'Render')
  box(4.185,-5.93,-6,50,.26,47,0x9f985a,'Render')
  for(const z of [-2.858,2.84]){
    pillar(4.369,0,z,.182,.035,0xa9916e,'Silver')
    pillar(4.369,.034,z,.015,1.537,0xa8895b,'Silver')
    pillar(4.369,1.553,z,.253,.253,0xffebc5,'Linen',.417,24)
  }
  for(const j of [-1,1]){
    box(j*3.164,.414,8.392,2.21,.831,.678,0xb68e6f,'Reed')
    box(j*3.164,.861,8.392,2.29,.071,.707,0xf3e9d9,'Render')
    for(let i=-2;i<=2;i++)box(j*3.164+i*.418,.41,8.039,.397,.767,.038,0xd7b48b,'Reed')
  }
}
export function assemble(){
  start(true,palette)
  valley(true)
  shell()
  banquet()
}
export const camera={
  views:[
    ['婚宴厅',-.061,1.46,8.414,.014,.009,64],
    ['桌花',.997,1.376,4.921,1.081,-.214,38],
    ['拱窗',.024,1.558,-.841,.865,-.047,61],
    ['新人主桌',-.126,1.458,-3.499,.034,-.025,52],
    ['全厅',.034,1.985,-6.58,-3.145,-.129,60]
  ],
  portrait:[.083,-.065,-15,.063],bounds:[-3.55,4.43,-8.364,8.665],
  tour:[[.19,1.514,6.28,.404,-.102,55],[.66,1.331,4.94,1.136,-.219,48],
    [.33,1.358,2.46,.938,-.05,58],[-.27,1.46,.739,.193,-.093,57],
    [-.175,1.413,-3.47,.045,-.055,50],[.152,1.645,-2.01,.591,-.082,61],
    [.126,1.982,2.331,.776,-.188,59]]
}
