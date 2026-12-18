import * as T from '../parent-pwa/vendor/three.module.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
globalThis.matchMedia=()=>({matches:false})
const {siteApproach,arrivalSeconds}=await import('../parent-pwa/xibalba/grounds.js')
const {castilloPose}=await import('../parent-pwa/castillo-path.js')
const angle=Math.PI*156/180,up=new T.Vector3(0,1,0)
const path=siteApproach(angle,castilloPose(0))
const center=new T.Vector3(-226.765,0,175.04)
let prev,maxTurn=0
function sample(t){
 const p=path.pose(arrivalSeconds-t),h=Math.max(.004,Math.cos(p.pitch))
 const dir=new T.Vector3(h*Math.cos(p.yaw),Math.sin(p.pitch),-h*Math.sin(p.yaw)).normalize()
 const array=[p.pos,p.eye,p.target,dir].map(v=>v.applyAxisAngle(up,angle))
 const right=dir.clone().cross(up).normalize()
 assert(right.clone().cross(dir).y>0)
 const horizontal=p.target.clone().sub(p.eye).cross(up).normalize()
 if(prev)maxTurn=Math.max(maxTurn,prev.angleTo(horizontal))
 prev=horizontal
 if(t>99 && t<104 && p.pos.y<9.2 && p.pos.y>-1.7){
   assert(Math.hypot(p.pos.x-center.x,p.pos.z-center.z)<.17)
 }
 return [...array.flatMap(v=>v.toArray()),1-.74*p.shaft]
}
for(let t=96;t<106;t+=.002)sample(t)
console.log('Max camera roll/heading step over 2ms',maxTurn*180/Math.PI)
assert(maxTurn<.04)
const rows=[]
for(const t of [3,8,71,97,98.5,99.9,100.2,101,101.45,101.8,102,103,104,104.9,129,131])rows.push(sample(t))
for(let t=96;t<105;t+=path.rate(arrivalSeconds-t)/30)rows.push(sample(t))
for(let t=0;t<14;t+=1/30)rows.push(sample(t))
for(let t=128;t<133;t+=path.rate(arrivalSeconds-t)/30)rows.push(sample(t))
if(process.argv[2])fs.writeFileSync(process.argv[2],rows.map(v=>v.join(',')).join('\n'))
