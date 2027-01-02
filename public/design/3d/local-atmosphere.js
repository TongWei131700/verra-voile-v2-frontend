// Opt in via glTF scene extras. Reuse the viewer's Three.js instance and render loop.
import { F as WebGLRenderTarget, J as Matrix4, Ba as PointLight, O as BufferAttribute } from './chunk-WG6QNOPC.js'

function billboards(mesh,time) {
  const g=mesh.geometry,p=g.attributes.position,radii=[]
  for(let i=0;i<p.count;i+=4){
    const x=(p.getX(i)+p.getX(i+2))/2,b=p.getY(i),z=(p.getZ(i)+p.getZ(i+2))/2,r=(p.getY(i+2)-b)/2
    for(let j=0;j<4;j++){
      radii.push(r)
      p.setXYZ(i+j,x,b+r,z)
    }
  }
  p.needsUpdate=true
  g.setAttribute('radius',new BufferAttribute(new Float32Array(radii),1))
  const mat=mesh.material
  mat.depthWrite=false;mat.blending=2;mat.forceSinglePass=true
  mesh.renderOrder=5
  mat.onBeforeCompile=s=>{
    s.uniforms.seconds=time
    s.vertexShader='uniform float seconds; attribute float radius;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      float wave=sin(2.1*seconds+position.x*3.+position.z*13.);
      mvPosition.xy+=(uv-0.5)*radius*(2.+.09*wave);
      mvPosition.z+=min(radius*.4,.124);
      gl_Position=projectionMatrix*mvPosition;`)
  }
}

// Render a reflected camera into a small color target, projected onto polished stone.
function runway(scene,surface,inside){
  const plane=inside?.018:.029
  const target=new WebGLRenderTarget(448,288,{depthBuffer:true})
  const projector=new Matrix4()
  const material=surface.material
  material.onBeforeCompile=s=>{
    s.uniforms.reflection={value:target.texture}
    s.uniforms.projector={value:projector}
    s.vertexShader='uniform mat4 projector; varying vec4 reflected;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      reflected=projector*modelMatrix*vec4(transformed,1.);`)
    s.fragmentShader='uniform sampler2D reflection; varying vec4 reflected;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 st=reflected.xy/reflected.w*.5+.5;
      float grain=texture2D(map,vMapUv).r-.87;
      st.y+=grain*.025;
      vec3 glint=texture2D(reflection,st).rgb*.44;
      glint+=texture2D(reflection,st+vec2(.001,.006)).rgb*.28;
      glint+=texture2D(reflection,st-vec2(.001,.006)).rgb*.28;
      outgoingLight=mix(outgoingLight,glint,.31+.2*pow(1.-abs(dot(normal,normalize(vViewPosition))),2.));
      #include <opaque_fragment>`)
  }
  const floor=[surface]
  scene.traverse(m=>{if(['Floor','Grass'].includes(m.material?.name))floor.push(m)})
  let mirror,busy=false
  scene.onBeforeRender=(renderer,world,camera)=>{
    if(busy||renderer.getRenderTarget()||camera.position.y<=plane)return
    mirror??=camera.clone()
    mirror.copy(camera)
    mirror.position.y=2*plane-camera.position.y
    mirror.rotation.x=-camera.rotation.x
    mirror.updateMatrixWorld()
    projector.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
    for(const m of floor)m.visible=false
    busy=true
    try{
      renderer.setRenderTarget(target)
      renderer.render(world,mirror)
    }finally{
      renderer.setRenderTarget(null);busy=false
      for(const m of floor)m.visible=true
    }
  }
  return ()=>{target.dispose();scene.onBeforeRender=()=>{}}
}

function graze(material,inside){
  material.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 wall;\n'+s.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      wall=(modelMatrix*vec4(transformed,1.)).xyz;`)
    const effect=inside?`
      float light=exp(-1.3*abs(wall.y-2.9))*.31+.071;
      light+=.44*exp(-1.7*abs(wall.y-1.65)-1.8*abs(mod(wall.z+1.,3.3)-1.65));`:`
      float rise=max(.0,wall.y-1.);
      float x=abs(fract((wall.x+.4)/3.48)-.5)*3.48;
      float light=1.03*exp(-x*x/(.065+rise*.22)-.12*rise);
      light+=.33*exp(-.8*abs(wall.y-3.));`
    s.fragmentShader='varying vec3 wall;\n'+s.fragmentShader.replace('#include <opaque_fragment>',effect+`
      outgoingLight+=light*vec3(1.,.51,.15)*diffuseColor.rgb;
      #include <opaque_fragment>`)
  }
}

export async function illuminate({scene,hall,paint,ready}){
  const profile=hall.children[0]?.userData.atmosphere
  if(profile==='plume-dusk-exterior'||profile==='plume-dusk-interior'){
    const {wedding}=await import('./plume-dusk.js')
    wedding({scene,hall,paint,ready},profile.endsWith('interior'))
    return
  }
  if(profile==='plume-afternoon-exterior'||profile==='plume-afternoon-interior'){
    const {afternoon}=await import('./plume-afternoon.js')
    afternoon({scene,hall,paint,ready},profile.endsWith('interior'))
    return
  }
  if(profile==='pascalette-day-exterior'||profile==='pascalette-day-interior'){
    const {lightPascalette}=await import('./pascalette-day.js')
    return lightPascalette({scene,hall,paint,ready},profile.endsWith('interior'))
  }
  if(!['salon','courtyard'].includes(profile))return
  const inside=profile==='salon',reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const [sun,rim]=scene.children.filter(x=>x.isDirectionalLight)
  const ambient=scene.children.find(x=>x.isHemisphereLight)
  ambient.color.set(inside?0xd6e2ff:0xa3c1ff)
  ambient.groundColor.set(inside?0xd2afb0:0x9e90ad)
  ambient.intensity=inside?1.14:1.21
  sun.color.set(0xffddaa);sun.intensity=inside?1.25:1.71
  sun.position.set(...(inside?[-4,3,1]:[-13,16,12]))
  sun.castShadow=true
  const span=inside?6.5:22
  Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.05,far:60})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=inside?.009:.032;sun.shadow.bias=-.00018
  rim.color.set(inside?0xffdbba:0xaccdff);rim.intensity=.62
  rim.position.set(4,4,-6)
  const sources=inside?[[0,2.11,1.21,2.4],[0,1.96,-2.89,2.6],[2.6,1.4,-1.41,1.36]]:
    [[0,2.37,7.96,14],[-2,1.2,14,2],[2,1.2,14,2]]
  for(const [x,y,z,power] of sources){
    const lamp=new PointLight(0xffc483,power,inside?5:8)
    lamp.position.set(x,y,z);scene.add(lamp)
  }
  const time={value:0}
  let active,particles,release
  function fit(){
    if(active===hall.children[0])return
    release?.();active=hall.children[0]
    const full=active.userData.detail==='standard'
    active.traverse(m=>{
      if(!m.isMesh)return
      const mat=m.material,key=mat.name
      m.receiveShadow=!!mat.isMeshStandardMaterial
      m.castShadow=m.receiveShadow&&!['Runner','Floor','Grass','Crystal','Veil'].includes(key)
      if(key==='Stone')graze(mat,inside)
      if(key==='Flare')billboards(m,time)
      if(key==='Pollen')particles=m
      if(key==='Runner'&&full)release=runway(scene,m,inside)
      if(mat.transparent)mat.depthWrite=false
      mat.needsUpdate=true
    })
    const before=scene.onBeforeRender
    scene.onBeforeRender=(renderer,...args)=>{
      renderer.shadowMap.enabled=true
      renderer.shadowMap.autoUpdate=false
      renderer.shadowMap.needsUpdate=true
      scene.onBeforeRender=before
      before(renderer,...args)
    }
    paint()
  }
  fit();ready.then(fit)
  // A low idle cadence keeps small highlights alive without animating hidden views.
  let last=0
  function tick(now){
    requestAnimationFrame(tick)
    if(document.hidden||reduced.matches||document.body.classList.contains('catalogDetailOpen')||now-last<96)return
    last=now;time.value=now*.001
    if(particles){
      particles.position.y=.078*Math.sin(now*.00085)
      particles.position.x=.11*Math.sin(now*.00043)
    }
    paint()
  }
  requestAnimationFrame(tick)
}
