import * as T from '../vendor/three.module.js'

// Reproject the opening painting onto the visible 3D surfaces. The depth
// buffer supplies parallax and occlusion while the source stays registered
// to the opening lens. Only areas outside the painting use the scene render.
export function createArtProjector(renderer,art,id){
  const source=new T.Texture(art)
  source.colorSpace=T.SRGBColorSpace
  source.needsUpdate=true
  const target=new T.WebGLRenderTarget(1,1,{
    depthBuffer:true,stencilBuffer:false,
    minFilter:T.LinearFilter,magFilter:T.LinearFilter
  })
  target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
  const uniforms={
    picture:{value:source},sceneColor:{value:target.texture},
    depthMap:{value:target.depthTexture},opening:{value:new T.Matrix4()},
    inverseLens:{value:new T.Matrix4()},cameraWorld:{value:new T.Matrix4()},
    shipCenter:{value:new T.Vector3()},shipRadius:{value:0},
    farPlane:{value:100},logDepth:{value:1},atOpening:{value:1},guided:{value:1},
    fit:{value:new T.Vector2(1,1)},
    mountainBand:{value:({1:.63,6:.78,7:.52,8:.65,16:.65,17:.62,18:.63,
      24:.35,25:.68,26:.72,27:.72,28:.72,29:.60,30:.60,
      31:.66,32:.70,33:.55,34:.48,40:.42})[id]||0}
  }
  const material=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:`varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 st;
      uniform sampler2D picture,sceneColor,depthMap;
      uniform mat4 opening,inverseLens,cameraWorld;
      uniform vec3 shipCenter;
      uniform vec2 fit;
      uniform float shipRadius,farPlane,logDepth,atOpening,guided,mountainBand;
      void main(){
        vec3 base=texture2D(sceneColor,st).rgb;
        float depth=texture2D(depthMap,st).r;
        vec2 ndc=st*2.-1.;
        vec4 ray=inverseLens*vec4(ndc,1.,1.);
        vec3 viewRay=ray.xyz/ray.w;
        float distanceZ=logDepth>.5
          ? exp2(depth*log2(farPlane+1.))-1.
          : -(inverseLens*vec4(ndc,depth*2.-1.,1.)).z
             /(inverseLens*vec4(ndc,depth*2.-1.,1.)).w;
        vec3 view=viewRay*(distanceZ/max(.00001,-viewRay.z));
        vec3 point=(cameraWorld*vec4(view,1.)).xyz;
        vec4 clip=opening*vec4(point,1.);
        vec2 projected=.5+.5*clip.xy/max(.00001,clip.w);
        vec2 direct=.5+.5*ndc/fit;
        vec2 uv=mix(projected,direct,atOpening);
        float margin=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
        float coverage=mix(smoothstep(-.014,.006,margin)*step(.00001,clip.w),
          step(0.,margin),atOpening);
        // The vehicle is rendered in the scene and keeps its own materials.
        float hull=shipRadius>0. ? 1.-smoothstep(shipRadius*.85,shipRadius,
          distance(point,shipCenter)) : 0.;
        if(depth>=.999999)hull=0.;
        vec3 paint=texture2D(picture,clamp(uv,vec2(0.),vec2(1.))).rgb;
        vec3 outside=mix(base,vec3(.0024,.0033,.0052),atOpening);
        // Extend the edge pigments during guided travel so the border of
        // the projection cannot reveal an unrelated procedural city or hill.
        vec3 edgePaint=textureLod(picture,clamp(uv,vec2(.025),vec2(.975)),3.).rgb;
        float extension=guided*(1.-atOpening)*step(.00001,clip.w)
          *smoothstep(-.045,-.015,margin);
        outside=mix(outside,edgePaint,extension);
        vec3 col=mix(outside,paint,coverage);
        if(mountainBand>0.){
          // Distant ridges follow the opening sightline. Translation affects
          // nearby terrain, while the skyline remains visible behind it.
          vec3 direction=normalize((cameraWorld*vec4(viewRay,0.)).xyz);
          vec4 horizonClip=opening*vec4(direction,0.);
          vec2 horizonUV=.5+.5*horizonClip.xy/max(.00001,horizonClip.w);
          float rim=min(min(horizonUV.x,horizonUV.y),min(1.-horizonUV.x,1.-horizonUV.y));
          float band=smoothstep(1.-mountainBand-.045,1.-mountainBand+.045,horizonUV.y);
          float distant=mix(smoothstep(1.5,4.,distanceZ),1.,guided);
          float visible=band*smoothstep(-.012,.008,rim)*step(.00001,horizonClip.w)
            *distant*(1.-atOpening);
          vec3 ridge=texture2D(picture,clamp(horizonUV,vec2(0.),vec2(1.))).rgb;
          col=mix(col,ridge,visible);
        }
        col=mix(col,base,hull);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  })
  const screen=new T.Scene(),lens=new T.Camera()
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
  quad.frustumCulled=false
  screen.add(quad)
  const size=new T.Vector2(),scale=new T.Matrix4()
  let registered=false
  const anchor=new T.PerspectiveCamera(),oldView=new T.Matrix4(),turn=new T.Quaternion()
  const shipPosition=new T.Vector3(),shipRotation=new T.Quaternion()
  let movedShip=false
  function reset(){registered=false}
  // Guided flight stays near the composition's original viewpoint. Free
  // flight retains the full range of the underlying 3D scene.
  function prepare(camera,ship,t,manual){
    activeShip=ship
    const openingFrame=!manual&&t<=.025
    if(!registered||openingFrame){
      anchor.copy(camera)
      anchor.updateMatrixWorld(true)
    }
    if(!manual&&!openingFrame&&registered){
      oldView.copy(camera.matrixWorldInverse)
      shipPosition.copy(ship.position);shipRotation.copy(ship.quaternion)
      camera.position.lerp(anchor.position,.72)
      camera.quaternion.slerp(anchor.quaternion,.72)
      camera.fov=T.MathUtils.lerp(camera.fov,anchor.fov,.72)
      camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
      if(ship.visible){
        ship.position.applyMatrix4(oldView).applyMatrix4(camera.matrixWorld)
        turn.copy(camera.quaternion)
        const oldRotation=new T.Quaternion().setFromRotationMatrix(oldView)
        turn.multiply(oldRotation)
        ship.quaternion.premultiply(turn)
        movedShip=true
      }
    }
  }
  function finish(){
    if(movedShip){
      activeShip.position.copy(shipPosition);activeShip.quaternion.copy(shipRotation)
      movedShip=false
    }
  }
  let activeShip
  function render(scene,camera,ship,t,manual=false){
    renderer.getDrawingBufferSize(size)
    if(target.width!==size.x||target.height!==size.y)target.setSize(size.x,size.y)
    const ratio=art.naturalWidth/art.naturalHeight
    const fx=Math.max(1,ratio/camera.aspect),fy=Math.max(1,camera.aspect/ratio)
    uniforms.fit.value.set(fx,fy)
    const openingFrame=!manual&&t<=.025
    if(!registered||openingFrame){
      uniforms.opening.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      uniforms.opening.value.premultiply(scale.makeScale(1/fx,1/fy,1))
      registered=true
    }
    uniforms.inverseLens.value.copy(camera.projectionMatrixInverse)
    uniforms.cameraWorld.value.copy(camera.matrixWorld)
    uniforms.shipCenter.value.copy(ship.position)
    uniforms.shipRadius.value=ship.visible?Math.max(ship.scale.x,ship.scale.y,ship.scale.z)*3:0
    uniforms.farPlane.value=camera.far
    uniforms.logDepth.value=Number(renderer.capabilities.logarithmicDepthBuffer)
    uniforms.atOpening.value=Number(openingFrame)
    uniforms.guided.value=Number(!manual)
    const previous=renderer.getRenderTarget()
    renderer.setScissorTest(false)
    renderer.setRenderTarget(target)
    renderer.clear()
    renderer.render(scene,camera)
    renderer.setRenderTarget(previous)
    renderer.render(screen,lens)
  }
  function dispose(){
    target.dispose();source.dispose();material.dispose();quad.geometry.dispose()
  }
  return {prepare,finish,render,reset,dispose}
}
