import assert from 'node:assert/strict'
import {attention,arms} from '../parent-pwa/battles/posture.js'
import * as T from '../parent-pwa/vendor/three.module.js'
const chest=new T.Matrix4(),head=new T.Matrix4(),shift=new T.Matrix4().makeTranslation(0,-1.47,0)
let peak=0,error=0
for(let i=0;i<18;i++){
  const actor={phase:i/3,style:i%7,headWidth:.96+.005*i,shot:3,feet:[],
    reactions:[{onset:3.06,strength:.72,side:i%2?1:-1,recovery:.88+i*.02}]}
  for(const side of [-1,1])actor['hand'+side]=side
  const prior=new Map()
  function frame(t){
    const look=attention(actor,t)
    head.makeRotationFromEuler(new T.Euler(look.pitch-.1,look.yaw,-look.lean*.72))
      .setPosition(0,1.507,.011).multiply(shift)
    arms(actor,chest,t,look,(side,pose)=>{
      if(!side)return
      const fingers=new T.Vector3(0,-.143,0).applyMatrix4(pose)
      if(prior.has(side))peak=Math.max(peak,fingers.distanceTo(prior.get(side)))
      prior.set(side,fingers)
      if(t>=3 && t<=3.2){
        const ear=new T.Vector3(side*.079*actor.headWidth,1.585,-.016).applyMatrix4(head)
        const palm=new T.Vector3(-side*.021,-.066,0).applyMatrix4(pose)
        error=Math.max(error,palm.distanceTo(ear))
      }
    },head)
    return [...prior.values()].map(v=>v.toArray())
  }
  const shot=frame(3)
  prior.clear()
  for(let j=60;j<=300;j++)frame(j/60)
  prior.clear()
  assert.deepEqual(frame(3),shot)
}
console.log({peak,error})
assert(error<.004)
assert(peak<.065)
