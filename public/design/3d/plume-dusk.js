// Only La Plume uses this rose-hour study. Both spaces read the same selection on every visit.
import {Ba as PointLight,O as BufferAttribute} from './chunk-WG6QNOPC.js'
import {afternoon} from './plume-afternoon.js'

function eveningLight(scene,inside){
  const [sun,bounce]=scene.children.filter(l=>l.isDirectionalLight)
  const vault=scene.children.find(l=>l.isHemisphereLight)
  vault.color.set(inside?0xe9dbff:0xabbfff)
  vault.groundColor.set(inside?0xe59f84:0xf9ada3)
  vault.intensity=inside?.96:.89
  sun.color.set(0xffb482)
  sun.position.set(...(inside?[19,4,-8]:[-26,8,11]))
  sun.intensity=inside?.91:1.41
  bounce.position.set(...(inside?[-6,8,5]:[3,5,13]))
  bounce.color.set(inside?0xffcf9d:0xffdec9)
  bounce.intensity=inside?.43:.31
  const fixtures=inside?[[0,2.56,4.32,2.91,5],[0,2.54,0,2.79,5],[0,2.52,-4.32,2.71,5],[0,2.26,-7.17,2.56,4]]:
    [[-1.53,1.35,2.733,3.82,3.7],[1.53,1.35,2.733,3.82,3.7],[0,3.86,2.66,6.2,4],[0,2.9,6.62,6.5,5]]
  for(const [x,y,z,power,reach] of fixtures){
    const bulb=new PointLight(inside?0xffd193:0xffce97,power,reach)
    bulb.position.set(x,y,z)
    scene.add(bulb)
  }
}

function halo(mesh,clock){
  const g=mesh.geometry,pos=g.attributes.position,offset=[]
  for(let i=0;i<pos.count;i+=4){
    const x=(pos.getX(i)+pos.getX(i+2))*.5,y=(pos.getY(i)+pos.getY(i+2))*.5
    for(let j=i;j<i+4;j++){
      offset.push(pos.getX(j)-x,pos.getY(j)-y)
      pos.setXYZ(j,x,y,pos.getZ(j))
    }
  }
  pos.needsUpdate=true
  g.setAttribute('lift',new BufferAttribute(new Float32Array(offset),2))
  mesh.renderOrder=8
  Object.assign(mesh.material,{blending:2,depthWrite:false,forceSinglePass:true})
  mesh.material.onBeforeCompile=s=>{
    s.uniforms.moment=clock
    s.vertexShader='attribute vec2 lift; uniform float moment; varying float shimmer;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      shimmer=.94+.06*sin(moment*2.36+position.x*6.82+position.z*3.52);
      mvPosition.xy+=lift*shimmer;
      mvPosition.z+=.056;
      gl_Position=projectionMatrix*mvPosition;`)
    s.fragmentShader='varying float shimmer;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 st=vMapUv*2.-1.;
      float r=dot(st,st);
      diffuseColor.a*=shimmer*max(0.,1.-r)*(.25*exp(-4.5*r)+.57*exp(-38.*r)+.68*exp(-166.*r));
      outgoingLight=vec3(1.,.54,.19);
      #include <opaque_fragment>`)
  }
}
function horizon(s){
  // Preserve the ridgelines and cloud noise of the original, changing the light above the valley.
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    float t=vMapUv.y;
    float cloud=clamp((outgoingLight.r-.12-.77*smoothstep(.12,.72,t))*4.,0.,1.);
    vec3 dusk=mix(vec3(.032,.062,.19),vec3(.288,.215,.449),smoothstep(.01,.35,t));
    dusk=mix(dusk,vec3(1.,.397,.18),smoothstep(.29,.50,t));
    dusk+=cloud*vec3(.3,.132,.113);
    float mist=smoothstep(.33,.62,t)*(1.-smoothstep(.57,.72,t));
    vec3 hills=outgoingLight*vec3(.19,.22,.31)+vec3(.026,.034,.087)+mist*vec3(.071,.023,.054);
    float skyGate=smoothstep(.37,.57,outgoingLight.b)*(1.-smoothstep(.48,.58,t));
    outgoingLight=mix(hills,dusk,max(skyGate,1.-smoothstep(.38,.43,t)));
    #include <opaque_fragment>`)
}
function windows(s){
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 q=vMapUv;
    float pleat=.64+.24*sin(39.*q.x)+.12*sin(87.*q.x);
    float drape=1.-smoothstep(.09,.29,min(q.x,1.-q.x));
    float light=exp(-3.*abs(q.x-.45)-1.8*abs(q.y-.63));
    vec3 glow=vec3(.92,.374,.102)*(.37+.86*light+.57*drape*pleat);
    outgoingLight=glow+outgoingLight*.34;
    #include <opaque_fragment>`)
}
function accents(s,key,inside){
  s.vertexShader='varying vec3 pointInGarden;\n'+s.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vec4 gardenPos=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      gardenPos=instanceMatrix*gardenPos;
    #endif
    pointInGarden=(modelMatrix*gardenPos).xyz;`)
  s.fragmentShader='varying vec3 pointInGarden;\n'+s.fragmentShader
  const spot=inside?`
    float dist=length(vec2(p.x,mod(p.z+2.16,4.32)-2.16));
    float lamp=exp(-dist*.92)*(.422+.521*smoothstep(1.3,3.45,p.y));
    lamp+=.37*exp(-abs(p.z+7.23)-abs(p.x)*.57);
    lamp+=.16*smoothstep(1.,4.8,p.x);`:`
    float d=abs(mod(p.x+1.53,3.06)-1.53);
    float height=max(0.,p.y);
    float lamp=.69*exp(-2.15*abs(p.z)-.41*height-2.6*d*d/(.14+.27*height));
    float pos=abs(abs(p.x)-.88);
    float nearCandle=length(vec2(pos,mod(p.z-2.909,.856)-.428));
    lamp+=.94*exp(-4.3*nearCandle-1.55*abs(p.y-.26))*smoothstep(2.6,3.31,p.z)*(1.-smoothstep(7.74,8.1,p.z));
    lamp+=.52*exp(-abs(p.z-1.42)*1.38-.63*abs(p.x)-.6*abs(p.y-1.86));`
  const highlight=key==='Gilt'?`
    float reflection=pow(abs(dot(normal,normalize(vec3(.36,.83,.48)))),7.);
    outgoingLight+=vec3(.77,.405,.091)*(.077+.88*reflection);`:''
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    {
    vec3 p=pointInGarden;
    ${spot}
    outgoingLight+=vec3(1.,.556,.215)*lamp*diffuseColor.rgb;
    ${highlight}
    }
    #include <opaque_fragment>`)
}
export function plumeLighting(search){
  return new URLSearchParams(search).get('lighting')==='day'?'day':'dusk'
}
export function illuminate(view){
  const profile=view.hall.children[0]?.userData.atmosphere
  if(profile==='plume-dusk-exterior'||profile==='plume-dusk-interior'){
    wedding(view,profile==='plume-dusk-interior')
  }
}
export function wedding(view,inside){
  const host=window.frameElement?window.parent:window
  const day=plumeLighting(host.location.search)==='day'
  afternoon(view,inside,{
    evening:!day,
    prepare(){if(!day)eveningLight(view.scene,inside)},
    surface(m,time){
      const mat=m.material,k=mat.name
      // The lightweight scene can paint before the lighting module resolves.
      // Recompile its unlit sky and halos too, even if no light count changed.
      mat.needsUpdate=true
      if(k==='Aura'){
        if(day)m.visible=false
        else halo(m,time)
      }
      if(day)return
      if(k==='Downland')mat.onBeforeCompile=horizon
      if(k==='Casement')mat.onBeforeCompile=windows
      if(k==='Wax')mat.emissive.setRGB(.76,.312,.086)
      if(k==='Globe'){mat.opacity=.143;mat.emissive.setRGB(.55,.267,.08)}
      if(['Render','Silk','Chiffon','Gilt','Ribbon','Flowers','Enamel','Linen','Sash','Shale'].includes(k)){
        mat.onBeforeCompile=s=>accents(s,k,inside)
        mat.customProgramCacheKey=()=>'plume-dusk-'+inside+'-'+(k==='Gilt')
      }
      if(k==='Parquet'||k==='Pavers'){
        const base=mat.onBeforeCompile
        mat.onBeforeCompile=s=>{
          base(s)
          accents(s,k,inside)
        }
      }
    }
  })
}
