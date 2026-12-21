import * as T from './vendor/three.module.js'

// Traced silhouettes in image coordinates, from left to right. The terrain
// is reconstructed in the painting's viewing space so its ridges stay aligned
// with the source as the camera moves. Depth is an artistic estimate.
const skylines={
  6:[.66,.64,.59,.55,.48,.39,.28,.19,.18,.28,.39],
  17:[.43,.42,.41,.42,.42,.43,.44,.42,.41,.4,.4],
  24:[0,0,0,0,0,.11,.1,0,0,0,0],
  29:[.20,.22,.23,.21,.19,.165,.21,.22,.2,.18,.2],
  30:[.18,.21,.22,.23,.19,.15,.20,.23,.25,.21,.2],
  31:[.57,.49,.45,.4,.35,.33,.38,.43,.39,.42,.44],
  32:[.18,.18,.19,.24,.25,.18,.14,.12,.17,.18,.24],
  33:[.04,.02,.05,.1,.13,.26,.20,.11,.05,.04,.02],
  7:[.20,.30,.41,.51,.55,.56,.55,.54,.52,.50,.49],
  16:[.34,.29,.21,.32,.25,.17,.13,.23,.32,.30,.18],
  25:[.02,.19,.45,.55,.40,.25,.29,.46,.43,.34,.25],
  26:[.04,.02,.06,.40,.52,.41,.27,.16,.22,.11,.04],
  27:[.03,.15,.08,.17,.28,.23,.30,.37,.27,.20,.23],
  28:[.16,.14,.16,.18,.18,.13,.16,.13,.10,.07,.10]
}
// Near banks, trees and promontories measured at tenths of image width.
// Last three numbers give framing height, approach direction and route length.
const routes={
  6:[[.74,.71,.69,.69,.72,.78,.8,.82,.81,.79,.77],.465,1,4.4],
  16:[[.37,.39,.46,.52,.58,.63,.78,.68,.55,.47,.38],.5,1,4],
  17:[[.20,.23,.69,.76,.81,.88,.84,.78,.73,.69,.61],.56,-1,3.7],
  24:[[.05,.07,.18,.41,.64,.73,.71,.65,.59,.25,.12],.48,1,3],
  25:[[.15,.31,.49,.78,.87,.82,.75,.55,.47,.46,.38],.535,1,3.8],
  26:[[.25,.3,.46,.64,.72,.82,.76,.63,.48,.38,.29],.53,-1,4],
  27:[[.14,.29,.46,.63,.7,.78,.81,.67,.49,.31,.25],.535,1,3.8],
  28:[[.44,.58,.72,.81,.88,.77,.68,.55,.47,.38,.3],.5,-1,4],
  29:[[.31,.34,.39,.43,.49,.56,.52,.45,.41,.36,.31],.285,-1,3.65],
  30:[[.18,.28,.35,.42,.54,.59,.52,.42,.26,.24,.27],.265,1,3.55],
  31:[[.56,.57,.61,.72,.83,.85,.76,.72,.67,.62,.55],.54,1,4],
  32:[[.49,.56,.57,.62,.7,.63,.61,.58,.46,.39,.34],.49,-1,2.6],
  33:[[.23,.34,.48,.61,.71,.6,.46,.31,.21,.17,.1],.52,1,3.6]
}
export const hasPaintedValley=id=>Object.hasOwn(skylines,id)

export function createPaintedValley(art,id,ship){
  const [bank,center,side,length]=routes[id]||[null,.5,1,2]
  const ridge=skylines[id]
  const {clamp,lerp,smoothstep}=T.MathUtils
  const scene=new T.Scene()
  scene.userData.levelEntry=true
  scene.userData.chaseLift=.12
  // Remove narrow photographic frame edges before extending the relief.
  const inset=({6:18,17:15,16:4,25:9,27:13})[id]||0
  let pixels=art
  if(inset){
    pixels=document.createElement('canvas')
    pixels.width=art.naturalWidth-2*inset
    pixels.height=art.naturalHeight-2*inset
    pixels.getContext('2d').drawImage(art,inset,inset,pixels.width,pixels.height,0,0,pixels.width,pixels.height)
  }
  const ratio=(pixels.width||art.naturalWidth)/(pixels.height||art.naturalHeight)
  const map=new T.Texture(pixels)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  map.needsUpdate=true
  const lens=Math.tan(58*Math.PI/360)
  const reflect=x=>1-Math.abs(((x%2)+2)%2-1)
  function skyline(u){
    const p=reflect(u)*(ridge.length-1),i=Math.min(ridge.length-2,Math.floor(p))
    return lerp(ridge[i],ridge[i+1],p-i)
  }
  // Reconstruct the print’s asymmetric cone from the summit, snow
  // channels and the treeline, with cloud bands behind the outer flank.
  const fuji=[[0,284],[94,257],[188,224],[246,190],[302,146],[340,108],
    [375,72],[395,72],[434,125],[500,185]]
  function cone(u,v){
    const x=18+924*reflect(u),px=x*500/960
    const y=(18+626*v)/662
    let i=1
    while(i<fuji.length-1 && fuji[i][0]<px)i++
    const [ax,ay]=fuji[i-1],[bx,by]=fuji[i]
    const outline=lerp(ay,by,(px-ax)/(bx-ax))/345
    const skirt=smoothstep(y,.19,.96)
    const radial=(px-382)/(31+skirt*324)
    const channel=Math.cos(16*radial+1.3*y)*Math.sin(5*radial)*.7
    const flank=28-skirt*(14-7*clamp(radial*radial,0,1)+channel)
    const cone=lerp(46,flank,smoothstep(y,outline-.055,outline+.085))
    const treeline=.815-.095*Math.sin(5.1*u)+.10*u
    return lerp(cone,9+1.7*Math.cos(10*u),smoothstep(y,treeline-.07,treeline+.12))
  }
  const wide=[6,17,28,29,30].includes(id)
  // Foreground occluders for the narrow plates. Each section has its
  // own crest, distance and shoulder, leaving open air over the river.
  const flanks={
    17:[[0,.12,.20,.81,12],[.91,.66,.28,.27,13]],
    28:[[.12,.61,.38,.29,14],[.89,.68,.42,.32,13.5]],
    29:[[.12,.425,.23,.18,12],[.91,.46,.31,.22,14]],
    30:[[.79,.45,.23,.205,12.5],[.11,.39,.27,.20,14]]
  }[id]
  function depth(u,v){
    if(id===6)return cone(u,v)
    if(bank){
      const x=reflect(u)*10,i=Math.min(9,Math.floor(x))
      const lip=lerp(bank[i],bank[i+1],x-i)
      const valley=wide ? 34-16*smoothstep(v,skyline(u)-.08,.72) : 24-9*smoothstep(v,skyline(u),.86)
      if(wide){
        let d=lerp(42,21,smoothstep(v,skyline(u)-.075,.75))
        for(const [cx,cy,rx,ry,distance] of flanks){
          const cross=(reflect(u)-cx)/rx
          const radius=cross*cross+(Math.min(0,v-cy)/ry)**2
          const mask=1-smoothstep(radius,.18,1.54)
          d=1/lerp(1/d,1/(distance+.55*cross*cross),mask)
        }
        return lerp(d,10,smoothstep(v,lip-.01,lip+.22))
      }
      const slope=smoothstep(v,lip-.11,lip+.20)
      return lerp(valley,9.4+.85*Math.cos(13*u+4*v),slope)
    }
    const edge=Math.abs(2*reflect(u)-1)
    const canyon=[25,26,27,28].includes(id)
    const far=canyon?lerp(20,10,edge*edge):19
    const f=smoothstep(v,.34,1.12)
    const folds=Math.sin(u*31+v*13)*Math.sin(u*12-v*18)
    return lerp(far,4.8,f)+folds*.32*Math.sin(f*Math.PI)
  }
  const mesh=new T.PlaneGeometry(1,1,360,180)
  const pos=mesh.attributes.position,uv=mesh.attributes.uv
  for(let j=0;j<=180;j++)for(let i=0;i<=360;i++){
    const n=j*361+i,u=lerp(-.55,1.55,i/360)
    const v=lerp(bank?-.2:skyline(u),1.65,j/180),d=depth(u,v)
    pos.setXYZ(n,(2*u-1)*ratio*lens*d,(center-v)*2*lens*d,-d)
    uv.setXY(n,reflect(u),1-reflect(v))
  }
  mesh.computeVertexNormals()
  const land=new T.Mesh(mesh,new T.MeshBasicMaterial({map,side:T.DoubleSide,toneMapped:false}))
  scene.add(land)
  const skyMat=new T.ShaderMaterial({
    side:T.BackSide,toneMapped:false,
    uniforms:{picture:{value:map},ratio:{value:ratio},lens:{value:lens},
      ridge:{value:ridge}},
    vertexShader:`varying vec3 world;
      void main(){world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader:`uniform sampler2D picture;uniform float ratio,lens,ridge[11];
      varying vec3 world;
      void main(){
        vec3 d=normalize(world-cameraPosition);
        float z=max(.0001,-d.z);
        vec2 p=vec2(.5+.5*d.x/(z*ratio*lens),.5-.5*d.y/(z*lens));
        float u=1.-abs(mod(p.x,2.)-1.);
        float t=clamp(u*10.,0.,9.9999);
        int i=int(floor(t));
        float line=mix(ridge[i],ridge[i+1],fract(t));
        // Sample only sky above the traced silhouette.
        float v=clamp(p.y,.001,max(.002,line-.008));
        vec3 c=texture2D(picture,vec2(u,1.-v)).rgb;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  })
  const sky=new T.Mesh(new T.SphereGeometry(100,48,24),skyMat)
  scene.add(sky)
  const focus=new T.Vector3(0,0,-14),identity=new T.Quaternion()
  const halfFor=aspect=>Math.min(1,ratio/aspect)*.96
  function draw(camera,t){
    const u=smoothstep(t,0,1),arc=Math.sin(u*Math.PI)
    if(bank){
      const half=halfFor(camera.aspect)
      const boom=.858/half
      camera.position.set(side*(wide?1.86:1.15)*arc,0,.858-boom-length*u)
      camera.lookAt(camera.position.x+side*(.27-.5*u),0,camera.position.z-1)
      camera.far=160
      camera.updateProjectionMatrix()
      return
    }
    camera.position.set(.64*arc,.12*arc,-2.15*u)
    camera.lookAt(0,0,-14)
    camera.fov=58;camera.far=160;camera.updateProjectionMatrix()
  }
  function constrain(p){
    p.x=clamp(p.x,wide?-2.3:-1.45,wide?2.3:1.45)
    p.y=clamp(p.y,-.95,.95)
    p.z=clamp(p.z,bank?-7.8:-3.1,1.4)
  }
  function beforeRender(camera,t,renderer,manual){
    if(bank&&!manual){
      const u=smoothstep(t,0,1)
      const half=halfFor(camera.aspect)
      const boom=.858/half
      const yaw=id===6 ? -.042*u : flanks ? side*.046*4*u*(1-u) : side*.065*u
      camera.position.copy(ship.position)
      camera.position.z+=boom
      camera.position.x+=Math.sin(yaw)*boom
      camera.position.y+=.137
      camera.rotation.set(0,yaw,0)
      camera.fov=2*Math.atan(lens*half)*180/Math.PI
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld(true)
      return
    }
    if(!manual){
      const u=smoothstep(t,.025,.28)
      camera.position.lerp(new T.Vector3(),1-u)
      camera.quaternion.slerp(identity,1-.18*u)
      constrain(camera.position)
    }
    camera.fov=58;camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
  }
  function dispose(){
    mesh.dispose();land.material.dispose();sky.geometry.dispose();skyMat.dispose();map.dispose()
  }
  // Restore the uncropped painting coordinates for the navigation dial.
  const opening=new T.Matrix4().makePerspective(-ratio*lens,ratio*lens,
    center*2*lens,(center-1)*2*lens,1,160)
  return {scene,focus,opening,framed:!!bank,reach:1.65,draw,constrain,beforeRender,dispose,paintedValley:true,ratio}
}
