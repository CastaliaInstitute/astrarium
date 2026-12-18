import assert from 'node:assert/strict'
import {Vector3} from '../parent-pwa/vendor/three.module.js'
globalThis.matchMedia=()=>({matches:false})
const {siteApproach,arrivalSeconds}=await import('../parent-pwa/xibalba/grounds.js')
const route=siteApproach(0,{pos:new Vector3(),eye:new Vector3(),target:new Vector3()})
let min=Infinity,last
for(let i=125000;i<=134000;i++){
  const a=route.pose(arrivalSeconds-i/1000)
  for(const v of [a.pos,a.eye,a.target]){
    assert(Number.isFinite(v.length()))
    if(v.y<2)assert(Math.abs(v.x+2599.922)<5&&Math.abs(v.z+.471)<3&&v.y>-20,i+' '+v.toArray())
  }
  min=Math.min(min,a.pos.y)
  if(last)assert(last.distanceTo(a.eye)<.5,'Camera jump at '+i)
  last=a.eye
}
assert(min<=-17&&last.y>40)
console.log('Holtún descent and ascent passed, minimum height',min)
