// Exercise the Android route integrator with a callback straddling the door.
import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
globalThis.matchMedia=()=>({matches:false})
const {castilloSpeed,castilloPose,templeEnd}=await import('../parent-pwa/castillo-path.js')
const {siteApproach}=await import('../parent-pwa/xibalba/grounds.js')
const approachPath=siteApproach(156*Math.PI/180,castilloPose(0))
const source=fs.readFileSync('player/projectorlauncher/src/main/assets/hy83/saucer-world.js','utf8')
const start=source.indexOf('  let approachGrid;')
const end=source.indexOf('    if (pass.section) {\n      setFae',start)
assert(start>0&&end>start)
const pass={destination:{},distance:-.05}
const tick=vm.runInNewContext(source.slice(start,end)+'\n} drawCastillo',{
  insideCastillo:pass,inspectedLandmark:{id:'el-castillo'},glVisible:true,
  castilloSpeed,templeEnd,approachPath,arrivalSeconds:178
})
for(const dt of [.05,.08,.4,.73,1.3]){
  pass.distance=-.05
  tick(dt)
  const expected=(dt-.05)*castilloSpeed(0)
  assert(Math.abs(pass.distance-expected)<1e-7,`dt=${dt}, expected ${expected}m, got ${pass.distance}m`)
}
pass.distance=-.05
pass.held=true
tick(.4)
assert.equal(pass.distance,-.05)
pass.held=false
pass.distance=templeEnd-.01
tick(.4)
assert.equal(pass.distance,templeEnd)
console.log('Door crossing, hold and sanctuary stop passed')
if(process.argv[2]){
  const data=fs.readFileSync(process.argv[2])
  const n=data.readUInt32LE(8)
  const time=i=>data.readFloatLE(12+i*60)
  const distance=i=>-data.readFloatLE(16+i*60)
  const origins=new Set([-178,-81,-80,-50,-49,0,templeEnd-4.2,templeEnd-1.35])
  for(const [seconds] of approachPath.stops)origins.add(seconds-178)
  let worst=0, runs=0
  for(const origin of origins)for(const cadence of [[.4],[.408,.437,.52,.398,1.21],[.077,.033,.25,.8]]){
    let elapsed=0,k=0,i=0,peak=0
    pass.distance=origin
    pass.clock=null
    while(i<n-2 && distance(i+1)<origin)i++
    elapsed=time(i)+(origin-distance(i))*(time(i+1)-time(i))/(distance(i+1)-distance(i))
    while(pass.distance<templeEnd-.22 && elapsed<time(n-1)){
      const dt=cadence[k++%cadence.length]
      elapsed+=dt
      tick(dt)
      while(i<n-2 && distance(i+1)<pass.distance)i++
      const fraction=(pass.distance-distance(i))/(distance(i+1)-distance(i))
      const at=time(i)+fraction*(time(i+1)-time(i))
      peak=Math.max(peak,Math.abs(Math.min(elapsed,time(n-1))-at))
    }
    assert(pass.distance>=templeEnd-.22)

    assert(peak<.003,`Clock drift ${peak}s from ${origin}`)
    worst=Math.max(worst,peak)
    runs++
  }
  console.log(runs,'flights from',origins.size,'starting positions, peak drift in seconds',worst)
}
