import assert from 'node:assert/strict'
import * as T from '../parent-pwa/vendor/three.module.js'
import {matchView} from '../parent-pwa/battles/live.js'

const q=(yaw,pitch,roll)=>new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'))
const rotation=q(3.1,-.08,0)
let peak=0,count=0
for(const crop of [.52,.8,1,1.45])for(const lens of [.39,.51,.64])
for(const yaw of [3.14,3.21])for(const pitch of [-.14,-.06])for(const roll of [-.1,.08]){
  const actual=q(yaw,pitch,roll)
  const real=[new T.Vector2(-.38,.17),new T.Vector2(.49,-.11)]
  const model=real.map(({x,y})=>{
    const ray=new T.Vector3(x*lens*crop,y*lens*crop,-1)
      .applyQuaternion(actual).applyQuaternion(rotation.clone().invert())
    return new T.Vector2(ray.x,ray.y).divideScalar(-ray.z*.49)
  })
  const fit=matchView(model,real,rotation,.49,crop)
  assert(fit)
  peak=Math.max(peak,Math.abs(fit.lens-lens),q(fit.yaw,fit.pitch,fit.roll).angleTo(actual))
  assert.equal(matchView(model,real.slice().reverse(),rotation,.49,crop),null)
  assert.equal(matchView(model,[real[0],real[0]],rotation,.49,crop),null)
  count++
}
assert(peak<1e-6)
console.log({count,peak})
