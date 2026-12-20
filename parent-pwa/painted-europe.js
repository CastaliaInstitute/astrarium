import * as T from './vendor/three.module.js'

// Skyline traces use normalized image coordinates, measured from the top.
// Each scene is an artistic relief reconstruction of the published work.
const profiles={
  34:[.12,.20,.22,.29,.34,.33,.36,.34,.38],
  35:[.56,.51,.51,.48,.49,.53,.22,.035,.20],
  36:[.40,.36,.32,.31,.30,.16,.015,.04,.15],
  37:[.06,.13,.34,.43,.46,.35,.20,.10,.015],
  38:[.34,.38,.40,.43,.43,.42,.40,.39,.36],
  39:[.04,.08,.10,.08,.11,.06,.04,.06,.03],
  40:[.27,.30,.32,.29,.23,.12,.10,.18,.24]
}

export function createEuropeanRelief(art,id){
  const ridge=profiles[id],ratio=art.naturalWidth/art.naturalHeight
  const {clamp,lerp,smoothstep}=T.MathUtils
  const scene=new T.Scene(),objects=[]
  scene.userData.levelEntry=true
  scene.userData.chaseLift=.13
  const ink=new T.Texture(art)
  ink.colorSpace=T.SRGBColorSpace;ink.needsUpdate=true
  const k=Math.tan(58*Math.PI/360)
  function skyline(u){
    const s=clamp(u,0,.999999)*(ridge.length-1),i=Math.floor(s)
    return lerp(ridge[i],ridge[i+1],s-i)
  }
  function point(u,v,d){
    return new T.Vector3((2*u-1)*ratio*k*d,(1-2*v)*k*d,-d)
  }
  function distance(u,v){
    const f=clamp((v-skyline(u))/(1-skyline(u)),0,1)
    const rolling=Math.sin(u*19+v*8)*Math.sin(u*9-v*12)
    return lerp(13,3.7,smoothstep(f,0,.94))+rolling*.48*Math.sin(f*Math.PI)
  }
  const geometry=new T.PlaneGeometry(1,1,300,150)
  const pos=geometry.attributes.position,uv=geometry.attributes.uv
  for(let j=0;j<=150;j++)for(let i=0;i<=300;i++){
    const n=j*301+i,u=lerp(-1.5,2.5,i/300)
    const v=lerp(skyline(u),2.6,j/150),d=distance(u,v)
    const p=point(u,v,d)
    pos.setXYZ(n,p.x,p.y,p.z)
    // Reflect the peripheral pigments to avoid stretched edge pixels.
    const reflect=x=>1-Math.abs(((x%2)+2)%2-1)
    const texU=reflect(u),texV=reflect(v)
    uv.setXY(n,texU,1-texV)
  }
  geometry.computeVertexNormals()
  const surface=new T.Mesh(geometry,new T.MeshBasicMaterial({map:ink,
    side:T.DoubleSide,toneMapped:false}))
  scene.add(surface);objects.push(surface)
  const skyMaterial=new T.ShaderMaterial({
    side:T.BackSide,toneMapped:false,uniforms:{ink:{value:ink},ratio:{value:ratio},lens:{value:k}},
    vertexShader:`varying vec3 direction;
      void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D ink;uniform float ratio,lens;varying vec3 direction;
      void main(){
        vec3 d=normalize(direction);
        vec2 uv=vec2(.5+.5*d.x/(max(.0001,-d.z)*ratio*lens),
                     .5+.5*d.y/(max(.0001,-d.z)*lens));
        float edge=1.-smoothstep(.0,.45,max(max(-uv.x,uv.x-1.),max(-uv.y,uv.y-1.)));
        vec3 top=textureLod(ink,clamp(uv,vec2(.01,.78),vec2(.99,.99)),3.).rgb;
        vec3 exact=texture2D(ink,clamp(uv,vec2(.001),vec2(.999))).rgb;
        vec3 col=mix(top,exact,edge*step(.0,-d.z));
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`
  })
  const sky=new T.Mesh(new T.SphereGeometry(110,48,28),skyMaterial)
  scene.add(sky);objects.push(sky)
  // Cypress trunks and tapered crowns provide a separate foreground volume.
  if(id===35){
    const bark=new T.MeshBasicMaterial({color:0x493a24})
    const leaf=new T.MeshBasicMaterial({color:0x304b35})
    const trunk=new T.Mesh(new T.CylinderGeometry(.055,.09,1,8),bark)
    const crown=new T.Mesh(new T.IcosahedronGeometry(1,2),leaf)
    const base=point(.80,.77,5.4)
    trunk.position.copy(base).add(new T.Vector3(0,.35,0))
    trunk.scale.y=.7
    crown.position.copy(base).add(new T.Vector3(0,1.15,0))
    crown.scale.set(.31,1.08,.32)
    scene.add(trunk,crown);objects.push(trunk,crown)
  }
  const focus=new T.Vector3(0,0,-8)
  function draw(camera,t){
    const u=smoothstep(t,0,1)
    camera.position.set(.42*Math.sin(u*Math.PI),.13*Math.sin(u*Math.PI),-.85*u)
    camera.lookAt(0,0,-8)
    camera.fov=58;camera.far=160;camera.updateProjectionMatrix()
  }
  const zero=new T.Vector3(),identity=new T.Quaternion()
  function beforeRender(camera,t,renderer,manual){
    if(manual)return
    const u=smoothstep(t,.045,.72)
    camera.position.lerp(zero,1-u)
    camera.quaternion.slerp(identity,1-u)
    camera.fov=2*Math.atan(k*Math.min(1,ratio/camera.aspect)*(.99-.08*u))*180/Math.PI;camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
  }
  function constrain(p){
    p.x=clamp(p.x,-2.2,2.2);p.y=clamp(p.y,-1,1);p.z=clamp(p.z,-2,5)
  }
  function dispose(){
    for(const obj of objects){obj.geometry.dispose();obj.material.dispose()}
    ink.dispose()
  }
  return {scene,focus,reach:1.65,draw,beforeRender,constrain,dispose}
}
