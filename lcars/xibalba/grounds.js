import * as T from '../vendor/three.module.js'
import {GLTFLoader} from '../vendor/GLTFLoader.js'

// Shared with the Chichén expedition. Local metres east, up and south.
// Keep the detailed, traversable Castillo in place of the outer study mesh.
export async function loadGrounds(){
  const url=new URL('../../puppets/chichen-itza/site.bin',import.meta.url)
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
  scene.traverse(m=>{
    if(!m.isMesh)return
    m.material=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:1})
    if(/water/i.test(m.name))m.material.roughness=.24
  })
  scene.position.set(-.922,0,27.529)
  const group=new T.Group()
  group.add(scene)
  group.visible=false
  return group
}

// Keyframes use the survey frame. Times are seconds before the entrance flight.
// The final approach aligns with castilloPose(0) in the north-stair frame.
const stops=[
  [0,'Chichén Itzá · airfield',[191,198,-774]],
  [6,'Sacred Cenote',[106,95,-617]],
  [11,'Sacred causeway',[78,82,-460]],
  [19,'Temple of the Warriors',[132,97,-148]],
  [23,'Group of a Thousand Columns',[159,86,-32]],
  [30,'Xtoloc Cenote',[0,107,201]],
  [36,'El Caracol · observatory',[-155,106,356]],
  [40,'Southern grounds',[-295,98,341]],
  [46,'El Osario',[-255,105,183]],
  [54,'Great Ball Court',[-173,104,-112]],
  [59,'North plaza',[-106,94,-247]],
  [64,'El Castillo',[9,61,-201]],
  [68,'North entrance',[14,34,-135]]
]
export const arrivalSeconds=72
export function siteApproach(angle,entry){
  const up=new T.Vector3(0,1,0)
  const points=stops.map(([, ,p])=>new T.Vector3(...p).add(new T.Vector3(-.922,0,27.529)).applyAxisAngle(up,-angle))
  const times=stops.map(s=>s[0]).concat(arrivalSeconds)
  const curve=new T.CatmullRomCurve3([...points,entry.pos])
  const at=t=>{
    t=T.MathUtils.clamp(t,0,arrivalSeconds)
    let i=0
    while(i<stops.length-1&&t>times[i+1])i++
    return curve.getPoint((i+(t-times[i])/(times[i+1]-times[i]))/stops.length)
  }
  function pose(remaining){
    const t=arrivalSeconds-remaining
    const pos=at(t),delta=at(t+.05).sub(at(t-.05))
    const speed=delta.length()/(Math.min(.05,t)+Math.min(.05,remaining))
    const direction=delta.normalize()
    const yaw=Math.atan2(-direction.z,direction.x)
    const pitch=Math.asin(direction.y)
    const blend=T.MathUtils.smoothstep(remaining,0,4)
    const tilt=T.MathUtils.smoothstep(t,59,64)
    const forward=direction.clone().setY(0).normalize()
    forward.lerp(pos.clone().setY(0).normalize().negate(),tilt).normalize()
    const back=forward.multiplyScalar(-2.7-tilt).addScaledVector(up,2.95-1.35*tilt)
    const eye=pos.clone().add(entry.eye.clone().sub(entry.pos).lerp(back,blend))
    const target=pos.clone().add(entry.target.clone().sub(entry.pos).lerp(new T.Vector3(0,-.78+.22*tilt,0),blend))
    const index=stops.findLastIndex(stop=>stop[0]<=t)
    return {pos,eye,target,aim:at(t+.5),yaw,pitch,speed,phase:stops[index][1],index}
  }
  return {pose,stops}
}
