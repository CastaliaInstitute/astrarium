import assert from 'node:assert/strict'
import {castilloPose,castilloSpeed,templeEnd,lakeStart,length} from '../parent-pwa/castillo-path.js'
import {Vector3} from '../parent-pwa/vendor/three.module.js'
globalThis.matchMedia??=()=>({matches:false})
const {siteApproach,arrivalSeconds}=await import('../parent-pwa/xibalba/grounds.js')
const angle=156*Math.PI/180
const route=siteApproach(angle,castilloPose(0))
const up=new Vector3(0,1,0)
const entrance=route.pose(0)
for(const k of ['pos','eye','target'])assert(entrance[k].distanceTo(castilloPose(0)[k])<1e-6,k)
let d=-arrivalSeconds,prev,shaft=false,under=false,frames=0,phases=new Set()
while(d<length+65){
  const p=d<0?route.pose(-d):castilloPose(d)
  for(const v of [p.pos,p.eye,p.target,p.aim])assert(Number.isFinite(v.length()),'Finite camera and hull coordinates')
  assert(Number.isFinite(p.pitch+p.yaw))
  assert(p.eye.distanceTo(p.target)>.15)
  if(prev)assert(prev.pos.distanceTo(p.pos)<4,'Teleport at '+d)
  if(p.shaft>.99&&p.pos.y<9.2){
    const v=p.pos.clone().applyAxisAngle(up,angle)
    assert(Math.hypot(v.x+226.765,v.z-175.04)<.12,'Osario shaft alignment')
    if(p.pos.y< -4)shaft=true
  }
  if(d>templeEnd&&d<lakeStart)assert(p.phase.includes('Scan'))
  if(p.eye.y< -12.22&&p.pos.y< -12.45)under=true
  if(d>length)assert(p.eye.y< -12&&p.pos.y< -12)
  phases.add(p.phase)
  prev=p
  d=d<0?Math.min(0,d+route.rate(-d)/60):d+castilloSpeed(d)/60
  assert(++frames<40000)
}
assert(under&&shaft)
for(const name of ['Sacred Cenote','Xkanjuyum','Xtoloc','Holtún','Chac Mool','Red Jaguar','Underwater']){
  assert([...phases].some(p=>p.includes(name)),name)
}
console.log('Continuous route verified across',frames,'frames including two underwater circuits.')
