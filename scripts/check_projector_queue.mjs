import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import * as T from '../parent-pwa/vendor/three.module.js'
globalThis.matchMedia=()=>({matches:false})
const {siteApproach,arrivalSeconds}=await import('../parent-pwa/xibalba/grounds.js')
const {castilloPose}=await import('../parent-pwa/castillo-path.js')
const northStair=156*Math.PI/180
const path=siteApproach(northStair,castilloPose(0))
for(const filename of ['parent-pwa/saucer-world.js','player/projectorlauncher/src/main/assets/hy83/saucer-world.js']){
 const src=fs.readFileSync(filename,'utf8')
 const body=src.slice(src.indexOf('  const glLayer'),src.indexOf('  const renderStats'))
 for(const count of filename.includes("hy83") ? [16,91,151] : [16,91]){
  let now=0
  const submissions=[]
  const layer={submit(csv){
   if(csv){
     assert.equal(csv.split(',').length,count*13)
     assert.ok(csv.length<=32768)
   }
   submissions.push(csv)
   return csv?'30 FPS':''
  }}
  if(count>=91)layer.poseCount=()=>count
  const draw=vm.runInNewContext(body+'\ndrawProjector',{
   templeEnd:93,window:{NautilusGL:layer},V:(...a)=>new T.Vector3(...a),projectionMode:false,
   passageUp:new T.Vector3(0,1,0),northStair,approachPath:path,
   performance:{now:()=>now},document:{documentElement:{style:{}}},canvas:{style:{}},
   renderStats:{},drawn:0,sampleStart:0
  })
  const pass={distance:-arrivalSeconds,held:false}
  for(let i=0;i<40;i++){
   draw(pass)
   now+=250
   pass.distance+=.25
  }
  assert.equal(submissions.length,count>=91?8:40)
  const before=submissions.length
  pass.held=true
  draw(pass)
  const held=submissions.at(-1).split(',')
  assert.deepEqual(held.slice(0,13),held.slice(-13))
  pass.held=false
  draw(pass)
  pass.distance=101-arrivalSeconds
  draw(pass)
  assert.equal(submissions.length,before+3)
  draw(null)
  assert.equal(submissions.at(-1),'')
  draw(pass)
  assert.ok(submissions.at(-1))
  console.log(filename,count,'poses passed')
 }
}
// Exercise the new table path without deriving camera points in WebView.
// A null response must fall back to the previous 151-pose path.
{
  const file=fs.readFileSync('player/projectorlauncher/src/main/assets/hy83/saucer-world.js','utf8')
  const calls=[]
  let enabled=true
  const layer={
    poseCount:()=>151,
    seek:(remaining,held)=>{calls.push([remaining,held]);return enabled?'30 FPS':null},
    submit:csv=>{calls.push(csv?csv.split(',').length:0);return csv?'30 FPS':''}
  }
  const draw=vm.runInNewContext(file.slice(file.indexOf('  const glLayer'),file.indexOf('  const renderStats'))+'\ndrawProjector',{
    templeEnd:93,window:{NautilusGL:layer},V:(...a)=>new T.Vector3(...a),projectionMode:false,
    passageUp:new T.Vector3(0,1,0),northStair,approachPath:path,performance:{now:()=>1},
    document:{documentElement:{style:{}}},canvas:{style:{}},renderStats:{},drawn:0,sampleStart:0
  })
  for(const held of [false,true,false])draw({distance:-70,held})
  draw({distance:-45,held:false})
  draw({distance:48,held:true})
  draw({distance:91,held:false})
  draw({distance:93,held:false})
  draw(null)
  enabled=false
  draw({distance:-25,held:false})
  assert.deepEqual(calls,[[70,false],[70,true],[70,false],[45,false],[-48,true],[-91,false],0,[25,false],151*13])
  console.log('Native route clock, hold, seek, exit and fallback passed')
}

// The previous WebGL buffer can be stale or cleared while native flight runs.
{
  const file=fs.readFileSync('player/projectorlauncher/src/main/assets/hy83/saucer-world.js','utf8')
  const bridge=file.slice(file.indexOf('  const glLayer'),file.indexOf('  const renderStats'))
  const record=file.slice(file.indexOf('  function recordFrame()'),file.indexOf('  // The web viewer remains'))
  const canvas={style:{}},root={style:{}},calls=[]
  const ctx={canvas,document:{documentElement:root},performance:{now:()=>100},
    window:{NautilusGL:{seek:()=>'30 FPS',submit:csv=>{calls.push(csv);return ''}}},
    renderStats:{},sampleStart:0,drawn:0,projectionMode:false}
  const {draw,frame}=vm.runInNewContext(bridge+record+'\n;({draw:drawProjector,frame:recordFrame})',ctx)
  const flight={distance:-50,held:false}
  draw(flight)
  assert.equal(draw(null),false)
  assert.deepEqual(calls,[''])
  assert.equal(canvas.style.opacity,'0')
  assert.equal(root.style.background,'transparent')
  draw(flight)
  frame()
  assert.equal(canvas.style.opacity,'0')
  draw(null)
  frame()
  assert.equal(canvas.style.opacity,'')
  assert.equal(root.style.background,'')
  console.log('Deferred canvas reveal and rapid flight re-entry passed')
}
