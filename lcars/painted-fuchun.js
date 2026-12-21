import * as T from './vendor/three.module.js'

// Relief reconstruction of the first section of Huang Gongwang's scroll.
// Depth is inferred from overlapping ink contours, not geographic elevation.
export function createFuchun(art,ship){
  const scene=new T.Scene()
  scene.userData.levelEntry=true
  const {smoothstep,lerp}=T.MathUtils
  const aspect=art.naturalWidth/art.naturalHeight
  const lens=Math.tan(29*Math.PI/180)
  const ink=new T.Texture(art)
  ink.colorSpace=T.SRGBColorSpace
  ink.anisotropy=4
  ink.needsUpdate=true
  // Coordinates are fractions of the original scroll measured from top left.
  const ridges=[
    [[0,.32],[.13,.24],[.20,.27],[.28,.20],[.32,.18],[.4,.25],[.46,.21],[.57,.23],[.68,.13],[.86,.24],[1,.34]],
    [[0,.8],[.28,.65],[.38,.48],[.5,.29],[.61,.18],[.69,.012],[.79,0],[.86,.09],[.94,.33],[1,.42]],
    [[0,.83],[.29,.69],[.39,.54],[.48,.40],[.55,.37],[.61,.41],[.73,.65],[.82,.69],[1,.78]],
    [[0,.56],[.12,.58],[.22,.62],[.34,.79],[.48,.93],[.59,.78],[.69,.72],[.76,.74],[.94,.9],[1,.91]]
  ]
  function height(line,u){
    let i=1
    while(i<line.length-1 && line[i][0]<u)i++
    const [x,y]=line[i-1],[xx,yy]=line[i]
    return lerp(y,yy,(u-x)/(xx-x))
  }
  const nx=360,ny=192
  const geo=new T.PlaneGeometry(1,1,nx,ny)
  const pos=geo.attributes.position
  for(let i=0;i<=nx;i++){
    const u=i/nx
    const [distant,peak,spur,bank]=ridges.map(line=>height(line,u))
    for(let j=0;j<=ny;j++){
      const v=j/ny
      // Keep the mist and river far behind the nearer wooded slopes.
      let d=lerp(105,81,smoothstep(v,distant-.045,distant+.08))
      d=lerp(d,51+6*Math.cos(15*u+3*v),smoothstep(v,peak-.045,peak+.12))
      d=lerp(d,34+2*Math.sin(24*u-3*v),smoothstep(v,spur-.04,spur+.13))
      d=lerp(d,19+2*Math.cos(25*u),smoothstep(v,bank-.05,bank+.12))
      pos.setXYZ(j*(nx+1)+i,(2*u-1)*aspect*lens*d,(1-2*v)*lens*d,-d)
    }
  }
  const material=new T.MeshBasicMaterial({map:ink,side:T.DoubleSide,toneMapped:false})
  scene.add(new T.Mesh(geo,material))
  const focus=new T.Vector3(0,0,-44)
  const opening=new T.Matrix4().makePerspective(-aspect*lens,aspect*lens,lens,-lens,1,160)
  function draw(guide,t){
    const u=smoothstep(t,0,1)
    guide.position.set(-5.2*Math.sin(u*2.6),.55*u,-12*u)
    guide.lookAt(guide.position.x-6+9*u,guide.position.y+1,guide.position.z-28)
    guide.far=180
    guide.updateProjectionMatrix()
  }
  function beforeRender(camera,t,renderer,manual){
    if(manual)return
    const u=smoothstep(t,0,1)
    // Keep the horizon level and follow the ship through the river bend.
    const yaw=-.094*u
    camera.position.set(0,.33,2.08).applyAxisAngle(camera.up,yaw).add(ship.position)
    camera.quaternion.identity()
    camera.rotateY(yaw)
    camera.rotateX(.031*u)
    camera.fov=2*Math.atan(lens*Math.min(1,aspect/camera.aspect)*(.976-.07*u))*180/Math.PI
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
  }
  function dispose(){geo.dispose();material.dispose();ink.dispose()}
  return {scene,focus,opening,reach:4,draw,beforeRender,dispose,nativePrint:true}
}
