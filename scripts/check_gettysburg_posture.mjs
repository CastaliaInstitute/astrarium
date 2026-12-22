import assert from 'node:assert/strict'
import * as T from '../parent-pwa/vendor/three.module.js'
import {attention,arms} from '../parent-pwa/battles/posture.js'

const root=new T.Matrix4(),point=new T.Vector3(),end=new T.Vector3()
let poses=0,peak=0,gestures=0
let spin=0
const onset=new Set()
const rates=new Set(),glances=new Set()
for(let i=0;i<25;i++){
  const actor={phase:i*.247,style:i%7,feet:[],packed:![1,2,4].includes(i%7)}
  for(const side of [-1,1]) for(const name of ['upper','lower','hand']){
    actor[name+side]=new T.Matrix4()
  }
  let blink=false,adjusted=false,glance=false
  const lastTurn=new T.Quaternion(),marchTurn=new T.Quaternion()
  const moving={...actor,feet:[{forward:0},{forward:0}]}
  const last=[new T.Vector3(),new T.Vector3()]
  for(let j=0;j<=720;j++){
    const time=j/60
    const look=attention(actor,time)
    assert(look.blink>=0 && look.blink<=1)
    assert(Math.abs(look.eyeX)<.004 && Math.abs(look.eyeY)<.002)
    if(Math.abs(look.eyeX)>.001) glance=true
    if(look.blink>.95) blink=true
    if(!adjusted && look.adjust>.98){
      assert(actor.packed)
      gestures++
      onset.add(j)
      adjusted=true
    }
    // Sweep a full stride through each part of the strap gesture.
    if(actor.packed && actor.style!==0){
      moving.feet[0].forward=.21*Math.sin(time*6.5+i)
      arms(moving,root,time,look,(out,m)=>out.copy(m))
      const current=new T.Quaternion().setFromRotationMatrix(moving['hand-1'])
      if(j)spin=Math.max(spin,marchTurn.angleTo(current))
      marchTurn.copy(current)
    }
    arms(actor,root,time,look,(out,m)=>out.copy(m))
    const q=new T.Quaternion().setFromRotationMatrix(actor['hand-1'])
    if(j && actor.packed && actor.style!==0)spin=Math.max(spin,lastTurn.angleTo(q))
    lastTurn.copy(q)
    for(const side of [-1,1]){
      for(const [parent,child,len] of [['upper','lower',.306],['lower','hand',.295]]){
        point.set(0,-len,0).applyMatrix4(actor[parent+side])
        end.setFromMatrixPosition(actor[child+side])
        assert(point.distanceTo(end)<1e-7,'Discontinuous joint')
      }
      const prev=last[side===1?1:0]
      if(j) peak=Math.max(peak,end.distanceTo(prev))
      prev.copy(end)
      if(side<0 && look.adjust>.99){
        assert(end.z>.20 && end.y>1.25)
        const axis=m=>new T.Vector3(0,-1,0).transformDirection(m)
        assert(axis(actor['hand-1']).angleTo(axis(actor['lower-1']))<1.23)
      }
    }
    poses++
  }
  assert(blink && glance)
  const {rate,second,blinks}=actor.timing
  rates.add(Math.floor(rate*10))
  glances.add(Math.floor(second))
  assert(blinks.filter(t=>t<12).length>=2)
  const later=blinks.filter(t=>t>=12 && t<23.9)
  assert(later.length>=2 && later.some(t=>attention(actor,t+.07).blink>.95))
  const next=attention(actor,18.25)
  assert(Math.abs(attention(actor,13.001).yaw-attention(actor,12.999).yaw)<.001)
  assert.deepEqual(attention(actor,18.25),next)
  const first=attention(actor,1.27)
  attention(actor,11.56)
  assert.deepEqual(attention(actor,1.27),first)
  assert.deepEqual(attention({phase:actor.phase,style:actor.style,packed:actor.packed},1.27),first)
}
assert(rates.size>=6 && glances.size>=5)
console.log('Breathing rate bands',rates.size,'second glance time bins',glances.size)
assert(gestures>=5 && onset.size===gestures)
assert(spin<.19,'Abrupt wrist turn during strap adjustment')
console.log('Peak rotation',spin)
assert(peak<.025,'Hand moved more than 25 mm per 60 Hz frame')
console.log(poses,'sampled poses, maximum per-frame wrist travel',peak,'m')

// Sample the scanned hand against the fitted strap in chest coordinates.
const {readFile}=await import('node:fs/promises')
const {relaxedHand,readPeople,shoulderStraps,fieldCoat}=await import('../parent-pwa/battles/people.js')
const original=globalThis.fetch
globalThis.fetch=async path=>new Response(await readFile(new URL('../parent-pwa/battles/'+path,import.meta.url)))
const {shapes}=await readPeople()
globalThis.fetch=original
const hand=shapes.rightHand.attributes.position
const strap=shoulderStraps(fieldCoat()).attributes.position
const wrist=new T.Matrix4()
arms({phase:0,feet:[],'hand-1':wrist},root,0,{adjust:1,rest:0},(out,m)=>out?.copy(m))
const samples=Array.from({length:strap.count},(_,i)=>new T.Vector3().fromBufferAttribute(strap,i))
  .filter(v=>v.x<0 && v.y>1.10 && v.y<1.37 && v.z>0)
let contact=0,thumb=Infinity
for(let i=0;i<hand.count;i++){
  const v=new T.Vector3().fromBufferAttribute(hand,i).multiplyScalar(.9).applyMatrix4(wrist)
  if(hand.getZ(i)>.067)thumb=Math.min(thumb,v.z)
  if(hand.getY(i)<-.125 && samples.some(s=>s.distanceTo(v)<.008))contact++
}
console.log('Fingertip samples within 8 mm of strap',contact,'thumb depth',thumb)
assert(contact>0 && thumb>.15)

// Measure clearance along the chest normal at full reach. Use the
// original scan for digit labels so bending cannot reassign a fingertip.
relaxedHand(shapes.rightHand,-1)
const touch=shapes.rightHand.morphAttributes.position[1]
const material=new T.MeshBasicMaterial({side:T.DoubleSide})
const leather=new T.Mesh(shoulderStraps(fieldCoat()),material)
const jacket=new T.Mesh(fieldCoat(),material)
const ray=new T.Raycaster()
ray.ray.direction.set(0,0,-1)
for(const drop of [.024,.01,.07]){
  const gaps=[Infinity,Infinity,Infinity,Infinity]
  jacket.scale.set(.474,.713+drop,.326)
  jacket.position.y=1.117-drop/2
  jacket.updateMatrixWorld()
  for(let i=0;i<hand.count;i++){
    if(hand.getY(i)>-.122)continue
    const v=new T.Vector3().fromBufferAttribute(touch,i).multiplyScalar(.9).applyMatrix4(wrist)
    const z=hand.getZ(i)
    const digit=z>.013?0:z>-.014?1:z>-.036?2:3
    ray.ray.origin.set(v.x,v.y,.5)
    const hit=ray.intersectObjects([leather,jacket])[0]
    if(!hit)continue
    assert(v.z-hit.point.z>-.001,'Finger penetrated the strap or coat')
    if(hit.object===leather)gaps[digit]=Math.min(gaps[digit],v.z-hit.point.z)
  }
  console.log('Hem extension',drop,'finger clearances in mm',gaps.map(d=>d*1000))
  assert(gaps.every(d=>d<.002))
}

// Check the exchange on both sides, including transitions into strap poses.
for(const side of [-1,1])for(let i=0;i<24;i++){
  const actor={phase:i*.247,style:i%7,feet:[],packed:true,
    exchange:{turn:.81*side,tilt:0,start:.45,reply:false}}
  for(const s of [-1,1])for(const name of ['upper','lower','hand'])actor[name+s]=new T.Matrix4()
  let previous,lastRotation
  for(let j=0;j<=300;j++){
    const t=j/60,look=attention(actor,t)
    arms(actor,root,t,look,(out,m)=>out.copy(m))
    const hand=actor['hand'+side],lower=actor['lower'+side]
    const rotation=new T.Quaternion().setFromRotationMatrix(hand)
    const pos=new T.Vector3().setFromMatrixPosition(hand)
    if(j){
      assert(lastRotation.angleTo(rotation)<.21)
      assert(previous.distanceTo(pos)<.025)
    }
    if(j===108){
      assert(look.open>.99 && pos.z>.32 && pos.y>1.18)
      assert(new T.Vector3(0,-1,0).transformDirection(hand).z>.8)
    }
    assert(new T.Vector3(0,-.295,0).applyMatrix4(lower).distanceTo(pos)<1e-7)
    previous=pos
    lastRotation=rotation
  }
}
console.log('Both signaling hands checked across 48 exchanges')

// Isolate the arm arc from breathing and hand gestures. A forward boot
// should coincide with a trailing wrist on the same side, then a quiet halt.
for(const route of [{march:true,climb:.05},{approach:true}]){
  for(let i=0;i<24;i++){
    const actor={...route,phase:i*.26,packed:!!(i%2),steps:6,feet:[{},{}]}
    for(const side of [-1,1])for(const part of ['upper','lower','hand'])actor[part+side]=new T.Matrix4()
    const sample=step=>{
      actor.phaseStep=step
      for(const side of [-1,1])actor.feet[(side+1)/2].forward=side*.22*Math.cos(Math.PI*step)
      arms(actor,root,0,{adjust:0,rest:0},(out,m)=>out.copy(m))
      for(const side of [-1,1]){
        const palm=new T.Vector3(-side,0,0).transformDirection(actor['hand'+side])
        const thumb=new T.Vector3(0,0,1).transformDirection(actor['hand'+side])
        assert(-side*palm.x>.85,'Free palm turned away from thigh')
        assert(thumb.z>.55,'Thumb turned back toward cuff')
      }
      return [-1,1].map(side=>new T.Vector3().setFromMatrixPosition(actor['hand'+side]))
    }
    const start=sample(0),front=sample(2),back=sample(3)
    assert(front[0].z-back[0].z>.26 && back[1].z-front[1].z>.26)
    let last=start
    for(let tick=1;tick<=280;tick++){
      const current=sample(tick/40)
      current.forEach((p,j)=>assert(p.distanceTo(last[j])<.027))
      last=current
    }
    assert.deepEqual(last,start)
    assert.deepEqual(sample(2),front)
  }
}
console.log('48 arm cycles checked for counter-swing, smooth motion, halt and rewind')
