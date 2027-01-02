// Lighting study for La Pascalette's terrace. Loaded only by the local spaces viewer.
// The lamps live in the scene, outside the GLB that is swapped on quality changes.
import {Ba as PointLight, S as Mesh, R as Geometry, O as Attribute, U as ShaderMaterial,
  N as Basic, pa as Standard, ma as Cylinder, da as Instances, J as Matrix, ha as Segments,
  fa as Wire, z as Vector3, y as Quaternion} from './chunk-WG6QNOPC.js'

function fixtures(scene,clock){
  const cables=[],poles=[],wax=[],glass=[],rims=[],lights=[],triangles=[]
  function lamp(x,y,z,r,power=1,flame=0){
    const k=lights.length/6
    for(const [u,v] of [[-1,-1],[-1,1],[1,1],[1,-1]])lights.push(x,y,z,u*r,v*r,power+flame*10)
    triangles.push(k,k+1,k+2,k,k+2,k+3)
  }
  // Three catenaries and two pairs of festoons suspended from the balcony railing.
  const wire=(a,b)=>cables.push(...a,...b)
  function strand(a,b,dip,count,pendants=false){
    const at=t=>a.map((v,i)=>v+(b[i]-v)*t-(i===1?4*dip*t*(1-t):0))
    for(let i=0;i<count;i++){
      const t=(i+.5)/count,p=at(t),length=pendants?.06+.194*(.5+.5*Math.cos(i*2.4)):.04
      wire(at(i/count),at((i+1)/count))
      wire(p,[p[0],p[1]-length,p[2]])
      lamp(p[0],p[1]-length,p[2],pendants?.032:.023,.85+.17*Math.sin(i*72.45))
    }
  }
  for(const s of [-1,1]){
    const edge=[s*5.31,4.9,5.63],rear=[s*5.31,4.9,11.08]
    for(const [x,y,z] of [edge,rear]){
      poles.push([x,0,z,.026,y],[x,0,z,.148,.058])
      lamp(x,y,z,.045)
    }
    strand([s*.41,5.8,2.27],edge,.633,18,true)
    strand([s*1.32,5.8,1.764],rear,1.116,32)
    strand(edge,rear,.732,15,true)
  }
  strand([-5.31,4.9,5.63],[5.31,4.9,5.63],.984,39,true)
  strand([-5.31,4.9,11.08],[5.31,4.9,11.08],1.103,47)
  const railing=t=>[1.935*Math.cos(Math.PI*t),5.696, .385+1.935*Math.sin(Math.PI*t)]
  for(let i=0;i<=40;i++)lamp(...railing(i/40),.016,.62)
  lamp(0,3.85,1.49,.161,1.54)
  for(const s of [-1,1]){
    // Hurricane glass in groups along the aisle, plus tiny lights threaded through the sprays.
    const candle=(x,z,h,r)=>{
      const y=.015
      wax.push([x,y,z,r*.698,h])
      glass.push([x,y,z,r,h+.097])
      rims.push([x,y,z,r+.006,.012],[x,y+h+.096,z,r+.002,.004])
      lamp(x,y+h+.036,z,.036,.99,1)
    }
    for(let i=0;i<6;i++){
      const z=6.291+i*1.027
      candle(s*.897,z,.336+.078*Math.sin(i*1.638),.072)
      candle(s*.842,z+.163,.137+.022*Math.cos(i),.054)
    }
    for(let i=0;i<4;i++)candle(s*(1.92+.151*i),5.872+.118*Math.sin(i*2),.22+.18*Math.sin(i*.819),.057)
    for(let j=0;j<30;j++){
      const t=j/30,h=s<0
      const x=s*(1.325+.22*Math.sin(Math.PI*t)-(h?.63:.32)*t**4)
      lamp(x+.202*Math.sin(j*1.316),.216+(h?2.71:2.113)*t,5.143+.189*Math.cos(t*4.24),.014,.747)
    }
  }
  const line=new Geometry()
  line.setAttribute('position',new Attribute(new Float32Array(cables),3))
  scene.add(new Segments(line,new Wire({color:0x5b4430,transparent:true,opacity:.73})))
  function cylinders(data,mat,open=false){
    const mesh=new Instances(new Cylinder(1,1,1,20,1,open),mat,data.length)
    data.forEach(([x,y,z,r,h],i)=>mesh.setMatrixAt(i,
      new Matrix().compose(new Vector3(x,y+h/2,z),new Quaternion(),new Vector3(r,h,r))))
    scene.add(mesh)
  }
  cylinders(poles,new Standard({color:0xb07939,metalness:.5,roughness:.43}))
  cylinders(wax,new Standard({color:0xffedc7,emissive:0xff9d49,emissiveIntensity:.52}))
  cylinders(rims,new Basic({color:0xd69f57}),true)
  cylinders(glass,new Standard({color:0xffdfba,emissive:0xffb162,transparent:true,opacity:.16,roughness:.09,depthWrite:false}),true)

  // One depth-tested billboard batch for warm cores, glass bloom and soft falloff.
  const geometry=new Geometry(),positions=[],corners=[]
  for(let j=0;j<lights.length;j+=6){
    positions.push(...lights.slice(j,j+3))
    corners.push(...lights.slice(j+3,j+6))
  }
  geometry.setAttribute('position',new Attribute(new Float32Array(positions),3))
  geometry.setAttribute('corner',new Attribute(new Float32Array(corners),3))
  geometry.setIndex(triangles)
  const flare=new Mesh(geometry,new ShaderMaterial({
    uniforms:{clock},transparent:true,blending:2,depthWrite:false,side:2,forceSinglePass:true,
    vertexShader:`
      uniform float clock;
      attribute vec3 corner;
      varying vec2 coord;
      varying float strength;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        float candle=step(9.,corner.z);
        float f=sin(position.z*14.+clock*6.)*.066+sin(position.x*12.+clock*4.3)*.051;
        coord=sign(corner.xy);
        strength=(corner.z-10.*candle)*(1.+f*candle);
        p.xy+=corner.xy*vec2(10.,10.+1.9*candle);
        p.z+=min(abs(corner.x)*.88,.096);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 coord;
      varying float strength;
      void main(){
        float d=length(coord);
        float glow=(.28*exp(-4.7*d)+.42*exp(-13.*d))*(1.-smoothstep(.56,1.,d));
        float bulb=1.-smoothstep(.064,.113,d);
        gl_FragColor=vec4(strength*(vec3(1.,.481,.123)*glow+vec3(1.82,1.34,.908)*bulb),1.);
      }`
  }))
  flare.renderOrder=8
  scene.add(flare)
}

const sky=`
  vec3 ray=normalize(terrace);
  float h=max(ray.y,0.);
  vec3 night=mix(vec3(.121,.092,.21),vec3(.012,.039,.168),smoothstep(0.,.255,h));
  night=mix(night,vec3(.0011,.003,.024),smoothstep(.22,.72,h));
  vec2 uv=vec2(atan(ray.x,-ray.z),asin(ray.y))*99.;
  vec2 cell=floor(uv);
  float seed=fract(sin(dot(cell,vec2(93.72,73.83)))*27456.3);
  float star=length(fract(uv)-vec2(.25+.5*seed,.28+.44*fract(53.*seed)));
  float stars=smoothstep(.892,1.,seed)*(1.-smoothstep(.006,.111,star))*smoothstep(.087,.32,h);
  outgoingLight=night*(.71+.6*diffuseColor.b)+stars*vec3(.83,.91,1.);
`
const panes=`
  // Retain mullions and reflections. Recessed lamps leave the upper panes slightly dimmer.
  float s=sin(terrace.x*31.+terrace.z*26.);
  float curtains=.83+.127*s+.052*sin(terrace.x*72.);
  float floorFade=terrace.y>4.5?.526:1.;
  float room=cos(1.668*terrace.x);
  float warm=(.321+.744*pow(max(0.,sin(vMapUv.y*3.14)),2.))*(.76+.237*room);
  outgoingLight=vec3(1.,.445,.123)*curtains*floorFade*warm+diffuseColor.rgb*.21;
`
const stone=`
  float y=max(0.,terrace.y-.85);
  float spacing=terrace.x < -1.96 ? 3.71 : 3.72;
  float x=abs(mod(terrace.x+(terrace.x< -1.96?0.:.48),spacing)-spacing*.5);
  float front=1.-smoothstep(.74,2.28,abs(terrace.z));
  float beam=exp(-x*x/(.097+.063*y*y)-.25*y)*front;
  float columns=exp(-3.57*pow(abs(abs(terrace.x)-1.11),2.)-.38*y)
    *smoothstep(.66,1.47,terrace.z)*(1.-smoothstep(2.41,3.07,terrace.z));
  outgoingLight+=diffuseColor.rgb*vec3(1.,.51,.181)*(beam*2.2+columns*1.92);
`
const garden=`
  vec3 p=vec3(abs(terrace.x),terrace.y,terrace.z);
  float dz=mod(p.z-6.291+.5135,1.027)-.5135;
  vec3 toFlame=vec3(p.x-.896,p.y-.332,dz);
  float along=smoothstep(5.56,6.27,p.z)*(1.-smoothstep(11.49,12.12,p.z));
  float candles=along/(.112+dot(toFlame,toFlame));
  float seat=exp(-.61*abs(p.z-8.62)-.48*p.y-.424*p.x);
  float stage=exp(-.72*abs(p.z-5.)-.62*abs(p.x-1.23)-.22*p.y);
  outgoingLight+=diffuseColor.rgb*(vec3(1.,.488,.163)*(.223*candles+.98*seat)+vec3(1.,.621,.31)*(.83*stage));
`

const eveningSky=`
  vec3 ray=normalize(terrace);
  float h=max(ray.y,0.);
  float west=pow(max(0.,dot(ray,normalize(vec3(-.47,.14,-.91)))),4.);
  vec3 horizon=mix(vec3(.47,.294,.476),vec3(1.,.394,.176),west);
  vec3 haze=mix(vec3(.154,.208,.465),vec3(.603,.278,.342),west);
  vec3 base=mix(horizon,haze,smoothstep(.0,.272,h));
  base=mix(base,vec3(.048,.113,.344),smoothstep(.134,.544,h));
  base=mix(base,vec3(.011,.035,.117),smoothstep(.47,.917,h));
  float cloud=smoothstep(.64,.97,diffuseColor.b)*(.215+.785*west);
  outgoingLight=base+cloud*vec3(.419,.171,.117)+.032*diffuseColor.rgb;
`

export function terraceNight(scene,clock,time){
  const dusk=time==='dusk'
  const hemi=scene.children.find(n=>n.isHemisphereLight)
  const [moon,rim]=scene.children.filter(n=>n.isDirectionalLight)
  hemi.color.set(0x829de7)
  hemi.groundColor.set(0x614965)
  hemi.intensity=.478
  moon.position.set(-19,26,6)
  moon.color.set(0x92b6ff)
  moon.intensity=.891
  rim.color.set(0xc6baff)
  rim.intensity=.45
  if(dusk){
    hemi.color.set(0xc4d4ff)
    hemi.groundColor.set(0xbb92a3)
    hemi.intensity=.969
    moon.position.set(-26,12,13)
    moon.color.set(0xffb980)
    moon.intensity=1.09
    rim.color.set(0xb2c9ff)
    rim.intensity=.73
  }
  for(const [x,y,z,power,reach] of [[0,3.8,1.6,8.4,5.16],[0,2.92,5.94,9,4.7],[-2.36,.34,5.93,3.8,3.2],[2.36,.34,5.93,3.8,3.2]]){
    const source=new PointLight(0xffc388,power*(dusk?.71:1),reach)
    source.position.set(x,y,z)
    scene.add(source)
  }
  fixtures(scene,clock)
  const illumination={Riviera:dusk?eveningSky:sky,ReflectedPane:panes,Masonry:stone,Stone:stone,Plaster:stone,
    Backdrop:dusk?'outgoingLight *= vec3(.382,.359,.591);':'outgoingLight *= vec3(.039,.071,.155);'}
  return mat=>{
    const effect=illumination[mat.name]||(mat.name==='Ash'?garden+`
      if(terrace.z < -3.6 && terrace.z > -3.86 && abs(terrace.x)<1.15 && terrace.y<4.16){
        float drape=.318+.062*cos(terrace.x*19.)+.034*cos(terrace.x*43.);
        outgoingLight=vec3(1.,.379,.105)*drape*exp(-.512*abs(terrace.y-2.43));
      }`:garden)
    const code=dusk&&!['Backdrop','Riviera'].includes(mat.name)?
      'vec3 naturalLight=outgoingLight;\n'+effect+'\n outgoingLight=mix(naturalLight,outgoingLight,.64);':effect
    const prior=mat.onBeforeCompile
    mat.customProgramCacheKey=()=> 'terrace-night-'+mat.name+'-'+time
    mat.onBeforeCompile=(s,renderer)=>{
      prior.call(mat,s,renderer)
      s.vertexShader='varying vec3 terrace;\n'+s.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec4 localPoint=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          localPoint=instanceMatrix*localPoint;
        #endif
        terrace=(modelMatrix*localPoint).xyz;`)
      s.fragmentShader='varying vec3 terrace;\n'+s.fragmentShader.replace('#include <opaque_fragment>',code+'\n#include <opaque_fragment>')
    }
  }
}
