// La Plume. The courtyard faces the valley, while in the hall we look along the terrace.
function floorLight(shader,evening) {
  const reflection=evening?'(.048+.081*arch)*smoothstep(.5,4.8,p.x)+.04*smoothstep(4.,8.88,-p.y)':
    '(.134+.393*arch)*smoothstep(.5,4.8,p.x)+.21*smoothstep(4.,8.88,-p.y)'
  shader.vertexShader='varying vec3 roomPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    roomPoint=position;
  `)
  shader.fragmentShader='varying vec3 roomPoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 p=roomPoint.xz;
    vec2 nearest=vec2(abs(p.x)-2.22,p.y-clamp(floor(p.y/4.32+.5),-1.,1.)*4.32);
    float d=length(nearest);
    float theta=atan(nearest.x,nearest.y);
    float dir=mod(theta+.392699,.785398)-.392699;
    vec2 chair=vec2(d*sin(dir),d*cos(dir)-1.232);
    vec2 feet=abs(chair)-vec2(.195,.192);
    float table=.65*exp(-1.86*d*d)+.21*exp(-9.*(d-1.23)*(d-1.23));
    float foot=.47*exp(-137.*dot(feet,feet))+.21*exp(-11.*dot(chair,chair));
    if(p.x>0. && p.y< -2.16){
      vec2 q=abs(p-vec2(2.22,-4.32));
      vec2 leg=q-vec2(.63,1.314);
      vec2 seat=vec2(q.x-.952,mod(q.y,.69)-.345);
      vec2 tips=abs(seat)-vec2(.192,.195);
      table=.46*exp(-2.1*q.x*q.x)*(1.-smoothstep(1.18,1.68,q.y));
      foot=.39*exp(-106.*dot(leg,leg))+(1.-smoothstep(1.26,1.53,q.y))*
        (.45*exp(-142.*dot(tips,tips))+.2*exp(-10.*dot(seat,seat)));
    }
    float edge=.25*exp(-3.*min(4.8-abs(p.x),8.85-abs(p.y)));
    float arch=1.-smoothstep(2.2,3.3,abs(mod(p.y+2.82,5.64)-2.82));
    float reflection=${reflection};
    outgoingLight=(outgoingLight+vec3(.86,.94,1.)*reflection)*max(.28,1.-table-foot-edge);
    #include <opaque_fragment>
  `)
}
// Approximate warm bounce under the terrace slab and the cool wash from the three window bays.
function interiorWash(shader) {
  shader.vertexShader='varying vec3 surface;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vec4 localPos=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      localPos=instanceMatrix*localPos;
    #endif
    surface=(modelMatrix*localPos).xyz;
  `)
  shader.fragmentShader='varying vec3 surface;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    float windowSide=smoothstep(-3.,5.,surface.x);
    float port=1.-smoothstep(1.4,3.4,abs(mod(surface.z+2.82,5.64)-2.82));
    float ceiling=smoothstep(3.11,3.36,surface.y);
    float edge=clamp(min(4.8-abs(surface.x),8.85-abs(surface.z)),0.,2.);
    float bounce=.094+.39*windowSide*(.56+.44*port)+.22*smoothstep(3.,9.,-surface.z);
    outgoingLight+=(bounce+.105*ceiling)*vec3(.69,.859,1.)*diffuseColor.rgb;
    outgoingLight*=1.-.21*exp(-4.2*edge-3.*abs(3.37-surface.y))-.21*exp(-3.8*surface.y);
    #include <opaque_fragment>
  `)
}
function terraceShade(shader) {
  shader.vertexShader='varying vec3 paving;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    paving=position;
  `)
  shader.fragmentShader='varying vec3 paving;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 p=paving.xz;
    float wall=.37*exp(-3.8*abs(p.y))+.16*exp(-6.*abs(8.4-p.y));
    vec2 planter=vec2(mod(abs(p.x)-.5,3.52)-1.76,p.y-.62);
    float shade=.46*exp(-8.*dot(planter,planter))*step(.9,abs(p.x))*(1.-step(10.,abs(p.x)));

    float seat=exp(-1.2*pow(abs(p.x-4.616),2.)-6.*pow(abs(p.y-.78),2.));
    seat+=exp(-1.2*pow(abs(p.x+6.184),2.)-6.*pow(abs(p.y-.77),2.));
    outgoingLight*=1.-wall-shade-.32*seat;
    #include <opaque_fragment>
  `)
}
function glassLight(shader) {
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 ray=reflect(-normalize(vViewPosition),normal);
    float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);
    float glint=smoothstep(.94,.999,abs(sin(5.*ray.x+ray.z)));
    outgoingLight+=vec3(.94,.978,1.)*(glint*.9+edge*.73);
    diffuseColor.a+=.48*edge+.24*glint;
    #include <opaque_fragment>
  `)
}
function leaves(shader,wind) {
  shader.uniforms.air=wind
  shader.vertexShader='uniform float air;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float phase=position.z*1.72+air+position.x;
    transformed.x+=.013*cos(phase)*sin(position.y*2.+air*.36);
    transformed.z+=.009*sin(phase*1.39);
  `)
}

export function afternoon({scene,hall,ready,paint},inside,study){
  const sun=scene.children.find(l=>l.isDirectionalLight)
  const fill=scene.children.find(l=>l.isDirectionalLight&&l!==sun)
  const sky=scene.children.find(l=>l.isHemisphereLight)
  sky.color.set(inside?0xe6f1ff:0xd3e5ff)
  sky.groundColor.set(inside?0xf8ebdd:0xffdfc5)
  sky.intensity=inside?2.033:1.317
  sun.color.set(inside?0xffebcb:0xffe6be)
  sun.position.set(...(inside?[24,13,8]:[-14,26,22]))
  sun.intensity=inside?2.49:3.27
  fill.position.set(...(inside?[11,3,-7]:[6,9,-14]))
  fill.color.set(inside?0xe6f3ff:0xc8deff)
  fill.intensity=inside?1.04:.57
  study?.prepare()
  const r=inside?11.2:21
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-r,right:r,bottom:-r,top:r,near:.12,far:73})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias=-.00011
  sun.shadow.normalBias=inside?.006:.017
  const wind={value:0},reduce=matchMedia('(prefers-reduced-motion: reduce)')
  let model
  function attach(){
    if(model===hall.children[0])return
    model=hall.children[0]
    const full=model.userData.detail==='standard'
    const size=full?3072:1536
    if(sun.shadow.map&&sun.shadow.mapSize.x!==size){
      sun.shadow.map.dispose()
      sun.shadow.map=null
    }
    sun.shadow.mapSize.set(size,size)
    model.traverse(m=>{
      if(!m.isMesh)return
      const mat=m.material,key=mat.name
      m.receiveShadow=!!mat.isMeshStandardMaterial
      m.castShadow=m.receiveShadow&&!mat.transparent&&!['Field','Parquet','Pavers'].includes(key)
      if(mat.transparent)mat.depthWrite=false
      if(key==='Sycamore'||key==='Fronds')mat.onBeforeCompile=s=>leaves(s,wind)
      if(key==='Pennant'||key==='Sycamore')mat.shadowSide=2
      if(key==='Pennant')mat.onBeforeCompile=s=>{
        s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',
          'outgoingLight+=diffuseColor.rgb*.29;\n#include <opaque_fragment>')
      }
      if(inside&&key==='Render')mat.onBeforeCompile=interiorWash
      if(key==='Pavers')mat.onBeforeCompile=terraceShade
      if(key==='Coupe')mat.onBeforeCompile=glassLight
      if(key==='Parquet')mat.onBeforeCompile=s=>floorLight(s,study?.evening)
      study?.surface(m,wind)
    })
    // The sun and buildings are static. Bake one shadow pass per loaded mesh level.
    const onRender=scene.onBeforeRender
    scene.onBeforeRender=(renderer,...args)=>{
      renderer.shadowMap.enabled=true
      renderer.shadowMap.autoUpdate=false
      renderer.shadowMap.needsUpdate=true
      scene.onBeforeRender=onRender
      onRender.call(scene,renderer,...args)
    }
    paint()
  }
  attach()
  ready.then(attach)
  let then=0
  function tick(now){
    requestAnimationFrame(tick)
    if(document.hidden||reduce.matches||document.body.classList.contains('catalogDetailOpen')||now-then<100)return
    then=now
    wind.value=now*.0015
    paint()
  }
  requestAnimationFrame(tick)
}
