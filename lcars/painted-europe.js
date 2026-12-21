import {paintedSolids} from './painted-solids.js?v=1'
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

// Each route supplies the opening center, turn, penetration and lateral
// clearance of the hull. Coordinates below are in the painter's frame.
const approaches={
  34:[.52,-1,3.3,.13],35:[.49,-1,2.75,0],36:[.65,1,3.6,-.21],
  37:[.625,-1,2.9,0],38:[.55,-1,3.7,0],39:[.43,1,2.8,.42],
  40:[.56,1,3.35,-.12]
}
export function createEuropeanRelief(art,id,ship){
  const [center,turn,travel,bias]=approaches[id]
  const ridge=profiles[id],ratio=art.naturalWidth/art.naturalHeight
  const {clamp,lerp,smoothstep}=T.MathUtils
  const scene=new T.Scene()
  scene.userData.levelEntry=true
  scene.userData.chaseLift=.13
  const ink=new T.Texture(art)
  ink.colorSpace=T.SRGBColorSpace;ink.needsUpdate=true
  const k=Math.tan(58*Math.PI/360)
  function skyline(u){
    const s=clamp(u,0,.999999)*(ridge.length-1),i=Math.floor(s)
    return lerp(ridge[i],ridge[i+1],s-i)
  }
  // Rounded transverse sections for trunks, crowns, the harvesting
  // party and the headland. The back of the valley recedes independently.
  function depth(u,v){
    const ell=(x,y,w,h)=>1-smoothstep(((u-x)/w)**2+((v-y)/h)**2,.18,1)
    const trunk=(foot,top,w,y)=>1-smoothstep(Math.abs(u-lerp(top,foot,clamp(v/y,0,1))),w*.18,w)
    const ground=smoothstep(v,skyline(u),1.08)
    let d=lerp(38,11,ground)+.55*Math.sin(u*16+v*8)*Math.sin(ground*Math.PI)
    function near(distance,weight){d=lerp(d,distance,weight)}
    switch(id){
      case 34:{
        // The long arcade sits behind both pine stands.
        const foot=17+.017*(u*600-300)
        near(foot+.82,smoothstep(v,.36,.477)*(1-smoothstep(v,.56,.70)))
        near(13,ell(.05,.49,.26,.58))
        near(16,Math.max(ell(.51,.19,.25,.26),trunk(.46,.53,.067,.86)*(1-smoothstep(v,.81,.93))))
        break
      }
      case 35:
        near(21,ell(.30,.65,.27,.19))
        near(16,Math.max(ell(.87,.49,.15,.29),ell(.93,.35,.083,.36)))
        near(10,smoothstep(v,.76,1))
        break
      case 36:
        near(18,smoothstep(u,.41,.64)*smoothstep(v,.38,.61))
        near(10.5,Math.max(ell(.63,.16,.31,.32),trunk(.615,.69,.14,.88)))
        near(13.6,ell(.79,.84,.19,.16))
        break
      case 37:
        near(15,ell(.94,.21,.39,.42))
        near(17,trunk(.34,.31,.16,.87))
        near(15,trunk(.94,.89,.145,.89))
        break
      case 38:
        for(const x of [.02,.19,.57,.71,.90]){
          const z=20-10*Math.abs(2*x-1)
          near(z,Math.max(ell(x,.36,.16,.21),trunk(x,x-.02,.047,.83)*(1-smoothstep(v,.76,.92))))
        }
        break
      case 39:
        near(16,Math.max(ell(.50,.33,.21,.17),ell(.54,.55,.19,.30)))
        near(11,ell(.23,.67,.22,.16))
        break
      case 40:
        near(20,smoothstep(u,.39,.56)*smoothstep(v,skyline(u)-.03,skyline(u)+.06))
        near(14,smoothstep(v,.54,.81)*(1-smoothstep(u,.39,.66)))
        break
    }
    return d
  }
  const geometry=new T.PlaneGeometry(1,1,384,216)
  const pos=geometry.attributes.position,uv=geometry.attributes.uv
  for(let i=0;i<pos.count;i++){
    const u=uv.getX(i),v=1-uv.getY(i),d=depth(u,v)
    pos.setXYZ(i,(2*u-1)*ratio*k*d,2*(center-v)*k*d,-d)
  }
  ink.anisotropy=4
  geometry.computeVertexNormals()
  const surface=new T.Mesh(geometry,new T.MeshBasicMaterial({map:ink,
    side:T.DoubleSide,toneMapped:false}))
  scene.add(surface)
  const arcade=paintedSolids(scene,ink,(x,y,d)=>new T.Vector3(
    (x/300-1)*ratio*k*d,2*(center-y/300)*k*d,-d),600,300)
  if(id===34){
    const front=x=>17+.017*(x-300)
    for(let i=0;i<12;i++){
      const x=297+9.85*i,y=147+i*.31
      const outline=[[x,y],[x+9.85,y+.31],[x+9.85,y+10]]
      for(let j=0;j<=12;j++){
        const a=Math.PI*j/12
        outline.push([x+4.92+3.75*Math.cos(a),y+10-5.7*Math.sin(a)])
      }
      outline.push([x,y+10])
      arcade.solid(outline,front,.42,(x,y)=>[x+1.8,y-2.8])
    }
  }
  const focus=new T.Vector3(0,0,-20)
  const opening=new T.Matrix4().makePerspective(-ratio*k,ratio*k,2*center*k,2*(center-1)*k,1,160)
  const aperture=aspect=>.94*Math.min(ratio/aspect,2*center,2*(1-center))
  function draw(camera,t){
    const u=smoothstep(t,0,1)
    const boom=.858/aperture(camera.aspect)
    camera.position.set(turn*(id===36?2.15:1.1)*Math.sin(u*2.55),0,.858-boom-travel*u)
    camera.lookAt(camera.position.x+turn*(.28-.52*u),0,camera.position.z-1)
    camera.far=160;camera.updateProjectionMatrix()
  }
  function beforeRender(camera,t,renderer,manual){
    if(manual)return
    const u=smoothstep(t,0,1),half=aperture(camera.aspect)
    const yaw=turn*.065*u
    camera.position.set(-bias*.858*camera.aspect*k,.137,.858/half)
      .applyAxisAngle(camera.up,yaw).add(ship.position)
    camera.rotation.set(0,yaw,0)
    camera.fov=2*Math.atan(k*half)*180/Math.PI
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
  }
  function constrain(p){p.z=Math.max(-7.7,p.z)}
  function dispose(){arcade.dispose();geometry.dispose();surface.material.dispose();ink.dispose()}
  return {scene,focus,reach:1.65,draw,beforeRender,constrain,dispose,opening,framed:true,paintedValley:true}
}
