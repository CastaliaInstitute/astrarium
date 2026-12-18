// Exercise the Android route integrator with a callback straddling the door.
import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
globalThis.matchMedia=()=>({matches:false})
const {castilloSpeed,castilloPose,templeEnd}=await import('../parent-pwa/castillo-path.js')
const {siteApproach}=await import('../parent-pwa/xibalba/grounds.js')
const approachPath=siteApproach(156*Math.PI/180,castilloPose(0))
const source=fs.readFileSync('player/projectorlauncher/src/main/assets/hy83/saucer-world.js','utf8')
const start=source.indexOf('  function drawCastillo(dt)')
const end=source.indexOf('    if (pass.section) {\n      setFae',start)
assert(start>0&&end>start)
const pass={destination:{},distance:-.05}
const tick=vm.runInNewContext(source.slice(start,end)+'\n} drawCastillo',{
  insideCastillo:pass,inspectedLandmark:{id:'el-castillo'},glVisible:true,
  castilloSpeed,templeEnd,approachPath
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
