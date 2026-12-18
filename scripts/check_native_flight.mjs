// Exercise the Android viewer's input and clock handoff without a GPU.
import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const source=fs.readFileSync('player/projectorlauncher/src/main/assets/hy83/saucer-world.js','utf8')
const begin=source.indexOf('  const hasNativeHud=')
const end=source.indexOf('    if (bodyActive) dimension.control.hidden',begin)
assert.ok(begin>0 && end>begin)
const handlers={},data=[],timers=new Map()
let counter=0,clock=1000,webLoop,blocked=false
const el={textContent:'Follow',getBoundingClientRect:()=>({x:100,y:50,width:420,height:80}),querySelector:()=>null}
const drawer={open:false}
const ctx={
  window:{addEventListener:(key,fn)=>handlers[key]=fn},
  document:{addEventListener:(key,fn)=>handlers[key]=fn,querySelector:sel=>sel.startsWith('dialog')?(blocked?el:null):el,
    querySelectorAll:()=>[el],hidden:false},
  performance:{now:()=>clock},innerWidth:960,innerHeight:540,
  templeEnd:93,nativeFlight:false,glVisible:true,insideCastillo:{distance:-90,destination:{}},graphicsPaused:false,
  flightDrawer:drawer,navigationDrawer:drawer,scienceDrawer:drawer,displays:[drawer],
  renderer:{setAnimationLoop:fn=>webLoop=fn},renderStats:el,$:()=>el,
  glLayer:{hud:json=>{data.push(json);return !!json}},
  drawProjector:()=>true,drawCastillo:()=>{},poseCount:91,last:0,clamp:Math.min,
  setTimeout:(fn,ms)=>{timers.set(++counter,{fn,ms});return counter},
  clearTimeout:id=>timers.delete(id),console
}
vm.runInNewContext(source.slice(begin,end)+'\n}\nthis.frame=runFrame',ctx)
function tick(){
  const [id,{fn,ms}]=timers.entries().next().value
  timers.delete(id);clock+=ms;fn()
}
function native(){
  clock+=4000
  ctx.frame(clock)
  assert.ok(ctx.nativeFlight)
  tick()
  assert.equal(webLoop,null)
  tick()
  assert.ok(JSON.parse(data.at(-1)).d3)
}
native()
handlers.pointerdown()
assert.equal(webLoop,ctx.frame)
assert.equal(timers.size,0)
assert.equal(data.at(-1),'')
native()
drawer.open=true
tick()
assert.equal(webLoop,ctx.frame)
drawer.open=false
native()
blocked=true
tick()
assert.equal(webLoop,ctx.frame)
blocked=false
native()
for(const distance of [0,48,89]){
  ctx.insideCastillo.distance=distance
  tick()
  assert.ok(ctx.nativeFlight)
}
ctx.insideCastillo.distance=93
tick()
assert.equal(webLoop,ctx.frame)
assert.equal(timers.size,0)
console.log('Native timer, touch, drawer, overlay and route exit passed')

// Voice and programmatic exits have no preceding pointerdown.
ctx.insideCastillo={distance:-70,destination:{},size:3,fov:68}
native()
const released=[]
Object.assign(ctx,{
  cenote:null,scanVolume:null,templeModel:null,setFae:()=>{},sizeLimit:()=>{},
  canvas:{style:{}},camera:{updateProjectionMatrix:()=>{}},
  passageLight:{},passageLamps:[],drawProjector:pass=>released.push(pass)
})
ctx.window.NautilusGL=ctx.glLayer
const leave=source.slice(source.indexOf('  function leaveCastillo()'),source.indexOf('  enterCastillo.onclick ='))
vm.runInNewContext(leave+'\nleaveCastillo();leaveCastillo()',ctx)
assert.deepEqual(released,[null])
assert.equal(timers.size,0)
assert.equal(ctx.nativeFlight,false)
assert.equal(webLoop,ctx.frame)
console.log('Command exit releases native flight synchronously and only once')
