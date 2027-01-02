// Both spaces keep their original daylight GLBs. Only the terrace defaults to night.
import {Ba as PointLight} from './chunk-WG6QNOPC.js'
export function terracePreview(inside,search){
  if(inside)return null
  const value=new URLSearchParams(search).get('lighting')
  return value==='dusk'||value==='day'?value:'night'
}

export async function lightPascalette({scene,hall,paint,ready},inside){
  // Keep an explicit comparison time when the design page switches between local frames.
  const time=terracePreview(inside,(window.frameElement?window.parent:window).location.search)
  const lighting=time==='night'||time==='dusk'?await import('./pascalette-night.js'):null
  const [sun,fill]=scene.children.filter(x=>x.isDirectionalLight)
  const sky=scene.children.find(x=>x.isHemisphereLight)
  sky.color.set(inside?0xe2efff:0xc1dfff)
  sky.groundColor.set(inside?0xd8d5ce:0xe6d7b1)
  sky.intensity=inside?1.49:1.322
  sun.color.set(inside?0xfff4df:0xfff0d9)
  sun.position.set(...(inside?[2,6,-24]:[-18,33,23]))
  sun.intensity=inside?1.42:3.031
  sun.castShadow=true
  fill.color.set(inside?0xfff0df:0xc4e1ff)
  fill.intensity=inside?.48:.34
  fill.position.set(...(inside?[-3,6,4]:[14,5,-9]))
  const span=inside?15:24
  Object.assign(sun.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:.08,far:83})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=inside?.008:.023
  sun.shadow.bias=-.00016
  if(inside){
    for(const [x,y,z,intensity] of [[0,2.76,-10.44,16],[-4.88,.81,-10.9,11],[4.88,.81,-10.9,11],[0,3.65,4.61,6]]){
      const lamp=new PointLight(x?0xffb165:0xfff4e0,intensity,8)
      lamp.position.set(x,y,z);scene.add(lamp)
    }
  }
  // Cache shadows across frames, updating when the refined model replaces the first mesh.
  let current
  const wind={value:0}
  const illuminate=lighting?.terraceNight(scene,wind,time)
  function fit(){
    const root=hall.children[0]
    if(current===root)return
    current=root
    // Many GLB instances share one material. Compose its shader exactly once per quality level.
    const wired=new Set()
    root.traverse(m=>{
      if(!m.isMesh)return
      const mat=m.material
      m.receiveShadow=!!mat.isMeshStandardMaterial
      m.castShadow=m.receiveShadow&&!['Drape','Gravel','HallTile','Crystal','Plaster'].includes(mat.name)
      if(wired.has(mat))return
      wired.add(mat)
      if(mat.transparent)mat.depthWrite=false
      if(!inside&&!illuminate&&mat.name==='Flowers'){
        // Thin petals scatter the sun through the reverse face. Keep the editable flower tint.
        mat.onBeforeCompile=s=>{
          s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
            float wrapLight = max(0., dot(-normal, directionalLights[0].direction));
            outgoingLight += diffuseColor.rgb * vec3(1.,.87,.76) * (.145 + .31 * wrapLight);
            #include <opaque_fragment>`)
        }
      }
      if(mat.name==='Pine'||mat.name==='Drape'){
        const leaves=mat.name==='Pine'
        mat.onBeforeCompile=s=>{
          s.uniforms.breeze=wind
          s.vertexShader='uniform float breeze;\n'+s.vertexShader.replace('#include <begin_vertex>',`
            #include <begin_vertex>
            float t=breeze+position.x*2.+position.z*1.73;
            transformed.x+=${leaves?'.014':'.005'}*sin(t)*cos(t*.32)*sin(position.y*1.54);
          `)
        }
      }
      // Soft occlusion under the long linen skirts, cane baskets and individual chair feet.
      if(inside&&mat.name==='HallTile'){
        mat.onBeforeCompile=s=>{
          s.vertexShader='varying vec3 tile;\n'+s.vertexShader.replace('#include <project_vertex>',`
            #include <project_vertex>
            tile=(modelMatrix*vec4(transformed,1.)).xyz;`)
          s.fragmentShader='varying vec3 tile;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
            vec2 p=abs(tile.xz);
            float x=min(p.x,abs(p.x-3.724));
            float foot=abs(abs(mod(p.y,.868)-.434)-.219);
            float side=abs(abs(x-.939)-.216);
            float chair=exp(-170.*(foot*foot+side*side))*(1.-smoothstep(5.92,6.1,p.y));
            float table=exp(-1.43*x*x)*(1.-smoothstep(5.71,6.85,p.y));
            float pot=exp(-9.*(x*x+pow(abs(p.y-6.64),2.)));
            float wallEdge=max(smoothstep(5.,6.27,p.x),smoothstep(11.,12.,p.y));
            outgoingLight*=max(.28,1.-.43*table-.38*chair-.19*wallEdge-.47*pot);
            outgoingLight+=vec3(.16,.18,.2)*exp(-.22*p.x*p.x-.018*pow(abs(tile.z+10.),2.));
            #include <opaque_fragment>`)
        }
      }
      if(inside&&mat.name==='Masonry'){
        mat.onBeforeCompile=s=>{
          s.vertexShader='varying vec3 wall;\n'+s.vertexShader.replace('#include <project_vertex>',`
            #include <project_vertex>
            wall=(modelMatrix*vec4(transformed,1.)).xyz;`)
          s.fragmentShader='varying vec3 wall;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
            float h=max(wall.y-.29,0.);
            float d=abs(wall.x)>5.97 ? abs(mod(wall.z+2.4,4.8)-2.4) : abs(abs(wall.x)-3.74);
            float light=2.2*exp(-d*d/(.125+.24*h)-h*.49);
            outgoingLight+=light*vec3(1.,.49,.15)*diffuseColor.rgb;
            #include <opaque_fragment>`)
        }
      }
      illuminate?.(mat)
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
  fit()
  ready.then(fit)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let last=0
  function breeze(t){
    requestAnimationFrame(breeze)
    if(document.hidden||reduced.matches||document.body.classList.contains('catalogDetailOpen')||t-last<90)return
    last=t;wind.value=t*.001;paint()
  }
  requestAnimationFrame(breeze)
}
