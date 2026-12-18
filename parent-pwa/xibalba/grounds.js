import {addOsario,osarioX,osarioZ} from './osario.js?v=journey1'
import {satelliteLayers,drape} from './satellite.js?v=hy83'
import {canopy,groundShade,soil,stoneMaterial,poolSurface,outlyingTerrain} from './surfaces.js?v=pbr3'
import * as T from '../vendor/three.module.js'
import {GLTFLoader} from '../vendor/GLTFLoader.js'

// Shared with the Chichén expedition. Local metres east, up and south.
// Keep the detailed, traversable Castillo in place of the outer study mesh.
export async function loadGrounds(compact=false){
  const images=satelliteLayers()
  const url=new URL(compact?'./compact.glb':'../../puppets/chichen-itza/site.bin',import.meta.url)
  const response=await fetch(url.pathname.startsWith("/puppets/") && ["localhost","127.0.0.1"].includes(url.hostname) ? "https://astrarium.castalia.institute"+url.pathname : url)
  if(!response.ok)throw Error('Chichén Itzá grounds unavailable')
  let bytes=await response.arrayBuffer()
  if(new Uint8Array(bytes)[0]===31){
    const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
    bytes=await new Response(stream).arrayBuffer()
  }
  const {scene}=await new GLTFLoader().parseAsync(bytes,'')
  const temple=scene.getObjectByName('El_Castillo')||scene.getObjectByName('El Castillo')
  if(!temple)throw Error('Missing Chichén registration landmark')
  temple.removeFromParent()
  await images
  const shade=groundShade(scene)
  const trees=drape(canopy(),'siteP.xz','.94')
  const grass=drape(soil(shade),'siteP.xz','.97')
  const paths=drape(soil(shade,true),'siteP.xz','.96')
  // The exposed limestone varies slightly between buildings. Keep each
  // building's tone stable across its meshes.
  const walls=[0xffffff,0xf0e6d2,0xdce0d3,0xe9dac4].map(tint=>stoneMaterial('block',tint))
  const cliffs=stoneMaterial()
  const wallFor=name=>{
    let hash=0
    for(const c of name)hash=(Math.imul(hash,31)+c.charCodeAt(0))|0
    return walls[(hash>>>0)%walls.length]
  }
  const rim=drape(stoneMaterial(),'siteP.xz','.57')
  scene.traverse(m=>{
    if(!m.isMesh)return
    const name=m.name
    if(/water/i.test(name)){
      const pool=/Xtoloc/i.test(name)?poolSurface(-45,266,25,'south'):poolSurface(96,-554,30)
      // The canopy hides much of Xtoloc in the aerial photo. Keep the
      // depth and reflection model visible through the mapped opening.
      m.material=drape(pool,'siteP.xz',/Xtoloc/i.test(name)?'.12':'.31')
    }else if(/trunk/i.test(name))m.material=cliffs
    else if(/forest|canopy|understory|scrub/i.test(name))m.material=trees
    else if(/ground|clearing/i.test(name))m.material=grass
    else if(/paths/i.test(name))m.material=paths
    else m.material=/limestone/i.test(name)?rim:wallFor(name)
  })
  addOsario(scene)
  outerGrounds(scene,compact)
  scene.position.set(-.922,0,27.529)
  const group=new T.Group()
  group.add(scene)
  group.visible=false
  return group
}

// Approximate outer sites, in the expedition's survey frame. See Art & story.
const eastPool=[2400,-28], westPool=[-2599,-28]
export function outerGrounds(scene,compact){
  // Work in XY (east, north), then rotate the terrain into Three's XZ plane.
  const square=(x,y)=>[[-x,-y],[x,-y],[x,y],[-x,y]].map(p=>new T.Vector2(...p))
  const land=new T.Shape(square(8000,8000))
  land.holes.push(new T.Path(square(650,750).map(p=>p.add(new T.Vector2(0,160)))))
  const stone=new T.IcosahedronGeometry(1,compact?0:1)
  let seed=483
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  function pool([x,z],rectangular){
    const rim=rectangular?square(6,4):Array.from({length:48},(_,i)=>{
      const a=i*Math.PI/24,r=23+Math.sin(5*a)+random()*1.4
      return new T.Vector2(Math.cos(a)*r,Math.sin(a)*r*.84)
    })
    land.holes.push(new T.Path(rim.map(p=>new T.Vector2(x+p.x,-z+p.y))))
    const depth=rectangular?21:11
    const wall=new T.ExtrudeGeometry(new T.Shape(rim),{depth,bevelEnabled:false})
    // Remove both caps so the water is visible down the shaft.
    const sides=wall.groups[1]
    wall.clearGroups()
    wall.setDrawRange(sides.start,sides.count)
    const offset='vec2('+x+'.0,'+z+'.0)'
    const shaft=new T.Mesh(wall,drape(stoneMaterial(),'siteP.xy*vec2(1.,-1.)+'+offset,'.33'))
    shaft.rotation.x=-Math.PI/2
    shaft.position.set(x,-depth,z)
    scene.add(shaft)
    const poolGeometry=new T.ShapeGeometry(new T.Shape(rim))
    poolGeometry.rotateX(-Math.PI/2)
    const water=new T.Mesh(poolGeometry,drape(poolSurface(0,0,rectangular?6:23,rectangular?'shaft':'east'),'siteP.xz+'+offset,'.18'))
    water.position.set(x,.05-depth,z)
    scene.add(water)
    const scatter=new T.InstancedMesh(stone,drape(canopy(true),'siteP.xz','.38+smoothstep(1.,3.,siteP.y)*.58'),compact?400:1700)
    const obj=new T.Object3D()
    for(let i=0;i<scatter.count;i++){
      const a=random()*Math.PI*2
      const c=Math.cos(a),s=Math.sin(a)
      const radius=rectangular?Math.min(6/Math.abs(c),4/Math.abs(s)):24/Math.hypot(c,s/.84)
      const rock=i<240
      const size=rock ? .55+random()*1.4:3+random()*6
      const offset=rock?size*.6:11+random()**1.5*188
      const height=rock?size*(.4+random()):size*.84
      obj.position.set(x+c*(radius+offset),rock?0:height*.78,z+s*(radius+offset))
      obj.scale.set(size,height,size*.92)
      obj.rotation.y=a
      obj.updateMatrix()
      scatter.setMatrixAt(i,obj.matrix)
    }
    scene.add(scatter)
  }
  pool(eastPool,false)
  pool(westPool,true)
  const geometry=new T.ShapeGeometry(land)
  const {position,uv}=geometry.attributes
  for(let i=0;i<position.count;i++)uv.setXY(i,.5+position.getX(i)/16000,.5+position.getY(i)/16000)
  const ground=new T.Mesh(geometry,drape(outlyingTerrain(),'siteP.xy*vec2(1.,-1.)','1.'))
  ground.rotation.x=-Math.PI/2
  ground.position.y=-.04
  scene.add(ground)
}

// Unlabelled waypoints shape each turn without adding entries to Navigation.
const keys=[
  [0,'Chichén Itzá · airfield',[191,198,-774]],
  [5,null,[102,98,-624]],
  [9,'1 · Sacred Cenote · north',[95.742,82,-553.733]],
  [13,'Sacred causeway',[100,91,-460]],
  [19,null,[422,195,-414]],
  [31,null,[1790,240,-395]],
  [38,null,[2355,94,-125]],
  [42,'2 · Xkanjuyum · east (approx.)',[eastPool[0],64,eastPool[1]]],
  [46,null,[2352,98,68]],
  [54,null,[1660,234,206]],
  [66,null,[409,147,42]],
  [71,'Temple of the Warriors',[159,89,-44]],
  [75,'Group of a Thousand Columns',[136,84,45]],
  [80,null,[9,84,206]],
  [84,'3 · Xtoloc · south',[-45,72,266]],
  [90,'El Caracol · observatory',[-187,105,365]],
  [94,'Southern grounds',[-295,98,341]],
  [97,'El Osario · four stairs',[-241,32,173]],
  [98.5,null,[osarioX,15,osarioZ]],
  [99,null,[osarioX,12,osarioZ]],
  [100,'El Osario · shaft',[osarioX,10.7,osarioZ]],
  [101,null,[osarioX,4,osarioZ]],
  [102,'El Osario · cave',[osarioX,-4.4,osarioZ]],
  [103,null,[osarioX,4,osarioZ]],
  [104,null,[osarioX,14,osarioZ]],
  [104.5,null,[osarioX,25,osarioZ]],
  [106,null,[-564,170,112]],
  [118,null,[-2070,220,208]],
  [125,null,[-2568,76,34]],
  [129,'4 · Holtún · west (approx.)',[westPool[0],34,westPool[1]]],
  // Keep the spline vertical from above the canopy to just above the water.
  [129.6,null,[westPool[0],18,westPool[1]]],
  [130,'Holtún · descend through the rim',[westPool[0],6,westPool[1]]],
  [130.6,null,[westPool[0],-9,westPool[1]]],
  [131,'Holtún · water chamber',[westPool[0],-17,westPool[1]]],
  [131.4,null,[westPool[0],-9,westPool[1]]],
  [132,null,[westPool[0],6,westPool[1]]],
  [132.4,null,[westPool[0],20,westPool[1]]],
  [132.7,null,[westPool[0],38,westPool[1]]],
  [133,null,[-2564,82,-88]],
  [140,null,[-2056,195,-258]],
  [154,null,[-471,154,-203]],
  [160,'Great Ball Court',[-146,104,-196]],
  [165,'North plaza',[-76,94,-240]],
  [170,'El Castillo',[9,61,-201]],
  [174,'North entrance',[14,34,-135]]
]
const stops=keys.filter(([,label])=>label)
export const arrivalSeconds=178
export function siteApproach(angle,entry){
  const up=new T.Vector3(0,1,0)
  const points=keys.map(([, ,p])=>new T.Vector3(...p).add(new T.Vector3(-.922,0,27.529)).applyAxisAngle(up,-angle))
  const times=keys.map(s=>s[0]).concat(arrivalSeconds)
  const curve=new T.CatmullRomCurve3([...points,entry.pos])
  const at=t=>{
    t=T.MathUtils.clamp(t,0,arrivalSeconds)
    let i=0
    while(i<keys.length-1&&t>times[i+1])i++
    return curve.getPoint((i+(t-times[i])/(times[i+1]-times[i]))/keys.length)
  }
  // Slow the guided pass inside the shaft while preserving the public stop values.
  function rate(remaining){
    const t=arrivalSeconds-remaining
    if(t>=128&&t<=133.5)return .16
    if(t>=98.5&&t<=104.5)return .19
    if(t>94&&t<106)return .39
    return 1
  }
  function pose(remaining){
    const t=arrivalSeconds-remaining
    const pos=at(t),delta=at(t+.05).sub(at(t-.05))
    const speed=delta.length()/(Math.min(.05,t)+Math.min(.05,remaining))
    const holtun=T.MathUtils.smoothstep(t,128,129)*(1-T.MathUtils.smoothstep(t,132.7,133.5))
    const shaft=holtun||T.MathUtils.smoothstep(t,97,98.5)*(1-T.MathUtils.smoothstep(t,104.5,105.34))
    const direction=delta.normalize()
    // A vertical tangent has no compass heading. Back out nose down and
    // turn gradually during the ascent rather than flipping at the bottom.
    const through=T.MathUtils.smoothstep(t,102,104.5)
    const heading=holtun?T.MathUtils.lerp(-.91,-2.15,T.MathUtils.smoothstep(t,131,132.7)):T.MathUtils.lerp(-1.69,.28,through)
    let yaw=Math.atan2(-direction.z,direction.x)
    let pitch=Math.asin(T.MathUtils.clamp(direction.y,-1,1))
    if(shaft>0){
      // Blend on the shortest arc before the horizontal tangent disappears.
      const deltaYaw=Math.atan2(Math.sin(yaw-heading),Math.cos(yaw-heading))
      yaw=heading+deltaYaw*(1-T.MathUtils.smoothstep(shaft,0,.70))
      pitch=T.MathUtils.lerp(pitch,-Math.PI/2,shaft)
      direction.set(Math.cos(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.sin(yaw)*Math.cos(pitch))
    }
    const blend=T.MathUtils.smoothstep(remaining,0,4)
    const tilt=T.MathUtils.smoothstep(t,165,170)
    const forward=direction.clone().setY(0).normalize()
    forward.lerp(pos.clone().setY(0).normalize().negate(),tilt).normalize()
    // Look down through each mouth, keeping the hull below the centre of the view.
    const overhead=1-T.MathUtils.smoothstep(Math.min(...[9,42,84,129].map(time=>Math.abs(t-time))),0,3.4)
    // Follow the horizontal track and frame the route above the hull.
    // Ease toward a steeper view at the pools and tuck in before the entrance.
    const back=forward.clone().multiplyScalar(-5.6+1.9*tilt+1.8*overhead)
      .addScaledVector(up,3.9-2.3*tilt+1.5*overhead)
    const eye=pos.clone().add(entry.eye.clone().sub(entry.pos).lerp(back,blend))
    const ahead=forward.multiplyScalar(2.4*(1-tilt)*(1-overhead))
    const target=pos.clone().add(entry.target.clone().sub(entry.pos).lerp(ahead,blend))
    if(shaft>0){
      const look=pos.clone().add(new T.Vector3(0,-1,0))
      // Keep a small backward offset aligned to the same heading on both
      // sides of vertical. A fixed world offset can roll the view by 180°.
      const above=pos.clone().add(new T.Vector3(-.10*Math.cos(yaw),1.68,.10*Math.sin(yaw)))
      eye.lerp(above,shaft)
      target.lerp(look,shaft)
    }
    const index=stops.findLastIndex(stop=>stop[0]<=t)
    const phase=t>=98.5&&t<100?'El Osario · summit shaft':t>102.25&&t<104.6?'El Osario · return to daylight':t>17&&t<39?'Flying east to Xkanjuyum':t>46&&t<68?'Returning to the plaza':
      t>131.15&&t<=133?'Holtún · returning to daylight':t>104&&t<126?'Flying west to Holtún':t>133&&t<157?'Returning to the ball court':stops[index][1]
    return {pos,eye,target,aim:shaft===1?target.clone():at(t+.5),yaw,pitch,speed:speed*rate(remaining),phase,index,shaft}
  }
  return {pose,stops,rate}
}
