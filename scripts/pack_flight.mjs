// Sample Reality View itself, including the slow vertical passages.
// The extra remaining-distance column is a seek index for the shared controls.
import * as T from '../parent-pwa/vendor/three.module.js'
import fs from 'node:fs'
import assert from 'node:assert/strict'
globalThis.matchMedia=()=>({matches:false})
const {siteApproach,arrivalSeconds}=await import('../parent-pwa/xibalba/grounds.js')
const {castilloPose,castilloSpeed,templeEnd}=await import('../parent-pwa/castillo-path.js')
const angle=Math.PI-24*Math.PI/180,up=new T.Vector3(0,1,0)
const path=siteApproach(angle,castilloPose(0))
const hz=60
function sample(remaining){
  const p=remaining>0?path.pose(remaining):castilloPose(-remaining),h=Math.max(.004,Math.cos(p.pitch))
  const dir=new T.Vector3(h*Math.cos(p.yaw),Math.sin(p.pitch),-h*Math.sin(p.yaw))
  // The two curves meet at the same eye and target but have different
  // one-sided hull tangents. Ease onto the entrance tangent before arrival.
  if(remaining>0 && remaining<.5){
    const {yaw,pitch}=castilloPose(0),c=Math.cos(pitch)
    dir.lerp(new T.Vector3(c*Math.cos(yaw),Math.sin(pitch),-c*Math.sin(yaw)),1-T.MathUtils.smoothstep(remaining,0,.5)).normalize()
  }
  return [remaining,...[p.pos,p.eye,p.target,dir].flatMap(v=>v.applyAxisAngle(up,angle).toArray()),remaining>0?1-.74*p.shaft:1-.37*(1-T.MathUtils.smoothstep(Math.abs(remaining+templeEnd-2.25),2.5,3.85))]
}
const rows=[]
let peak=0
function segment(start,a,end,b,depth=0){
  const mid=sample((a[0]+b[0])/2)
  const error=Math.max(...mid.slice(1,14).map((x,k)=>Math.abs(x-(a[k+1]+b[k+1])/2)))
  if(error>.008){
    assert(depth<12)
    segment(start,a,(start+end)/2,mid,depth+1)
    segment((start+end)/2,mid,end,b,depth+1)
    return
  }
  peak=Math.max(peak,error)
  rows.push([start,...a])
}
let elapsed=0
for(let remaining=arrivalSeconds;remaining>0;){
  const current=sample(remaining)
  const rate=path.rate(remaining)
  assert(rate>0 && Number.isFinite(rate))
  remaining=Math.max(0,remaining-rate/hz)
  segment(elapsed,current,elapsed+1/hz,sample(remaining))
  elapsed+=1/hz
}
// After arrival, the signed seek key is minus the distance inside El Castillo.
for(let d=0;d<templeEnd;){
  const speed=castilloSpeed(d),next=Math.min(templeEnd,d+speed/hz)
  const end=elapsed+(next-d)/speed
  segment(elapsed,sample(-d),end,sample(-next))
  elapsed=end
  d=next
}
rows.push([elapsed,...sample(-templeEnd)])
const binary=Buffer.alloc(12+rows.length*60)
binary.write('RV01')
binary.writeUInt32LE(hz,4)
binary.writeUInt32LE(rows.length,8)
for(let i=0;i<rows.length;i++){
  const row=rows[i]
  assert.equal(row.length,15)
  row.forEach((x,k)=>{assert(Number.isFinite(x));binary.writeFloatLE(x,12+60*i+4*k)})
  if(i>0){
    assert(Math.fround(rows[i-1][0])<Math.fround(row[0]))
    assert(Math.fround(rows[i-1][1])>Math.fround(row[1]))
  }
}
console.log(rows.length,'poses, max interpolated position component error in metres',peak)
assert(peak<.05)
if(process.argv[2])fs.writeFileSync(process.argv[2],binary)
if(process.argv[3]){
  const reference=[]
  for(let i=0;i<=arrivalSeconds*100;i++)reference.push(sample(arrivalSeconds-i/100).join(','))
  for(let d=.01;d<templeEnd;d+=.01)reference.push(sample(-d).join(','))
  reference.push(sample(-templeEnd).join(','))
  fs.writeFileSync(process.argv[3],reference.join('\n'))
}
