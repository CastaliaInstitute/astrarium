// Reconstruct ankles from the same instance data and joint hierarchy sent
// to the vertex shader. Compare against the actual triangulated DEM.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from '../parent-pwa/vendor/three.module.js'
import {backgroundScene,walkerBlink} from '../parent-pwa/battles/distance.js'
import {project,sites} from '../parent-pwa/battles/terrain.js'
const dem=readFileSync(new URL('../parent-pwa/battles/elevation.u16',import.meta.url))
const anchor=project(sites[2].lat,sites[2].lon)
function ground(x,z){
  const u=((anchor.x+z)/6847.2+.5)*768,v=((anchor.z-x)/8882.4+.5)*768
  const col=Math.floor(u),row=Math.floor(v),i=row*769+col
  const a=u-col,b=v-row
  const sample=k=>dem.readUInt16LE(2*k)*.1
  return a+b<=1?sample(i)*(1-a-b)+sample(i+1)*a+sample(i+769)*b:
    sample(i+770)*(a+b-1)+sample(i+1)*(1-b)+sample(i+769)*(1-a)
}
const field=new T.Group()
// Rounded samples of the five illustrative muzzle positions from fieldShots.
const volley=process.argv.includes('--volley')?[
  [3.46,-5.68,-.79],[3.634,-3.39,-1.36],[4.496,-.11,-1.2],
  [4.95,2.83,-.76],[5.55,6.27,-.68]
].map(([time,x,z])=>({time,point:new T.Vector3(x,182,z)})):[]
const scene=backgroundScene(3,field,ground,3,undefined,undefined,volley)
const crowd=field.getObjectByName('Distant figures')
const {leftPose,rightPose,bearing,posture,gesture}=crowd.geometry.attributes
assert.equal(crowd.count,1620)
const shade=field.getObjectByName('Marching foot shadows')
assert.equal(shade.count,2*crowd.count)
assert(!shade.castShadow && !shade.material.depthWrite)
let shadeError=0
scene.fade(0)
assert.equal(shade.material.uniforms.amount.value,0)
scene.fade(1)
assert.equal(shade.material.uniforms.amount.value,1)
assert(crowd.customDepthMaterial && crowd.castShadow)
// Material boundaries must survive merging into one instanced draw.
const {joint}=crowd.geometry.attributes
assert.equal(joint.itemSize,2)
const expected=new Map([[1,1],[2,1],[3,2],[4,1],[5,1],[6,4],[7,2],[8,2],[9,2],[10,4],[13,1],[14,0]])
for(let i=0;i<joint.count;i++){
  const id=Math.abs(joint.getX(i))
  if(id) assert.equal(joint.getY(i),expected.get(id))
}
assert(joint.array.some((v,i)=>i%2===0 && v===13))
const loads=[0,0,0]
for(let i=0;i<crowd.count;i++){
  const style=bearing.getZ(i)
  loads[style>.43?0:style>.29?1:2]++
}
assert(loads.every(n=>n>100))
console.log('Packs, unladen, rolled blankets',loads)
const appearances=new Uint16Array(48)
const carries=Array.from({length:6},()=>[0,0])
for(let i=0;i<crowd.count;i++){
  const variant=Math.floor(bearing.getY(i)*6)
  carries[variant][Number(posture.getW(i)<.375)]++
  appearances[Math.floor(Math.fround(6*bearing.getY(i))*8)]++
}
assert(appearances.every(n=>n>10))
console.log('Face, hat and facial hair combinations',appearances.length,Math.min(...appearances),Math.max(...appearances))
assert(carries.every(([slung,held])=>slung>60 && held>60))
console.log('Slung and hand-carried by portrait',carries)
const triangles=crowd.geometry.index
for(let i=0;i<triangles.count;i+=3){
  const surface=joint.getY(triangles.getX(i))
  assert.equal(surface,joint.getY(triangles.getX(i+1)))
  assert.equal(surface,joint.getY(triangles.getX(i+2)))
}
const state=()=>[crowd.instanceMatrix,leftPose,rightPose,bearing,posture,gesture].map(attr=>attr.array.slice())
const first=state()
// Compare the first ranks of the main groups in their 12-column windows.
// Each frontage has two breaks, and the breaks vary by group.
const patterns=new Set()
for(let base=0;base<14*108;base+=108){
  // Measure gaps along the frontage perpendicular to each march heading.
  const north=Array.from({length:36},(_,i)=>{
    const m=first[0],k=16*(base+36*Math.floor(i/12)+i%12)
    return (m[k]*m[k+12]+m[k+2]*m[k+14])/Math.hypot(m[k],m[k+2])
  })
  const gaps=north.flatMap((x,i)=>i && x-north[i-1]>1.75?[i]:[])
  assert.equal(gaps.length,2)
  patterns.add(gaps.join(','))
}
assert(patterns.size>=10)
assert.equal(new Set(Array.from({length:crowd.count},(_,i)=>Math.floor(bearing.getY(i)*6))).size,6)
const startZ=Array.from({length:crowd.count},(_,i)=>first[0][16*i+14])
// Include lateral travel over both periods, up to six metres north.
const neighbors=[]
for(let i=0;i<crowd.count;i++) for(let j=0;j<i;j++){
  const dx=first[0][i*16+12]-first[0][j*16+12]
  if(Math.abs(dx)<7) neighbors.push([i*16+14,j*16+14])
}
const ranges=Array.from({length:crowd.count},()=>[Infinity,-Infinity,Infinity,-Infinity,Infinity,-Infinity])
let closest=Infinity,midZ
const lastPosition=Float32Array.from(startZ)
const slowest=new Float32Array(crowd.count).fill(Infinity)
const previous=new Float64Array(crowd.count*2),previousX=previous.slice()
const planted=new Uint16Array(crowd.count*2)
let maxError=0,maxSlide=0
for(let frame=0;frame<=288;frame++){
  scene.animate(frame/24)
  const m=crowd.instanceMatrix.array
  for(const center of [40,85,134]){
    let present=0
    for(let i=0;i<crowd.count;i++){
      const x=m[16*i+12],z=m[16*i+14]
      if(Math.abs(x-center)<13 && z> -39 && z< -9)present++
    }
    assert(present>=36,'Missing northern field group at '+center)
  }
  for(const [i,j] of neighbors){
    const dz=m[i]-m[j]
    if(Math.abs(dz)<1) closest=Math.min(closest,Math.hypot(m[i-2]-m[j-2],dz))
  }
  if(frame===144) midZ=startZ.map((_,i)=>m[16*i+14])
  for(let i=0;i<crowd.count;i++){
    if(posture.getW(i)<.375){
      const angle=rightPose.getW(i)+gesture.getY(i)+posture.getY(i)
      assert(angle>-.34 && angle<.02,'Loaded arm lost its pitch compensation')
    }
    const range=ranges[i]
    for(let j=0;j<3;j++){
      const value=gesture.array[4*i+j]
      range[j*2]=Math.min(range[j*2],value)
      range[j*2+1]=Math.max(range[j*2+1],value)
    }
    assert.equal(gesture.getW(i),first[5][4*i+3])
    const k=i*16,scale=m[k+5]
    const speed=24*(m[k+14]-lastPosition[i])
    assert(speed>=0,'Backwards motion during a change of pace')
    if(frame>24 && frame<264)slowest[i]=Math.min(slowest[i],speed)
    lastPosition[i]=m[k+14]
    let low=Infinity
    for(let j=0;j<2;j++){
      const p=j?rightPose:leftPose
      const hip=p.getX(i),shin=hip+p.getY(i)
      // Apply the actual two horizontal columns of the rendered instance
      // matrix, including their independent scales and route rotation.
      const forward=-(.405*Math.sin(hip)+.395*Math.sin(shin))
      const x=m[k+12]+(j?.1:-.1)*m[k]+forward*m[k+8]
      const y=m[k+13]+scale*(.92-.405*Math.cos(hip)-.395*Math.cos(shin))
      const z=m[k+14]+(j?.1:-.1)*m[k+2]+forward*m[k+10]
      const lift=y-ground(x,z)-.12*scale
      low=Math.min(low,lift)
      const id=i*2+j
      const patch=shade.instanceMatrix.array,offset=id*16
      shadeError=Math.max(shadeError,Math.abs(patch[offset+12]-x),
        Math.abs(patch[offset+14]-z),Math.abs(patch[offset+13]-.005-ground(x,z)),
        Math.abs(shade.geometry.attributes.clearance.getX(id)-lift))
      if(Math.abs(lift)<.00002){
        if(Number.isFinite(previous[id]) && frame){
          maxSlide=Math.max(maxSlide,Math.hypot(previous[id]-z,previousX[id]-x))
          planted[id]++
        }
        previousX[id]=x
        previous[id]=z
      }else previous[id]=NaN
    }
    maxError=Math.max(maxError,Math.abs(low))
  }
}
for(let i=0;i<crowd.count;i++){
  const k=i*16
  const shift=crowd.instanceMatrix.array[k+12]-first[0][k+12]
  if(Math.floor(i/108)%5<2)assert(shift>1 && shift<3.5)
  else assert.equal(shift,0)
}
const minFlex=Math.min(...ranges.map(r=>Math.min(r[1]-r[0],r[3]-r[2])))
const maxExtension=Math.max(...ranges.map(r=>Math.max(r[1],r[3])))
const maxRoll=Math.max(...ranges.map(r=>Math.max(-r[4],r[5])))
console.log({minFlex,maxExtension,maxRoll})
assert(minFlex>.08 && maxExtension<=0)
assert(maxRoll<.1 && ranges.every(r=>r[4]<0 && r[5]>0))
const checks=slowest.filter(v=>v<.5).length
console.log('Walkers dropping below half a metre per second',checks)
assert(checks>400 && checks<1500)
console.log('Minimum horizontal center spacing (m)',closest)
assert(closest>.75)
console.log('Maximum foot shadow error (m)',shadeError)
assert(shadeError<.0001)
console.log('Maximum stance error and slide (m)',maxError,maxSlide,'minimum planted frames',Math.min(...planted))
assert(maxError<.00002 && maxSlide<.0002)
assert(Math.min(...planted)>100)
assert.notDeepEqual(leftPose.array,first[1])
assert.notDeepEqual(posture.array,first[4])
const variable=startZ.filter((z,i)=>Math.abs(crowd.instanceMatrix.array[16*i+14]+z-2*midZ[i])>.04)
console.log(variable.length,'walkers change pace between the two halves')
assert(variable.length>800)
// A new scene starts on the same step, including posture and haze.
const nextField=new T.Group()
const next=backgroundScene(3,nextField,ground,3,{id:'crossing',mist:74})
const later=nextField.getObjectByName('Distant figures')
assert.deepEqual(later.instanceMatrix.array,crowd.instanceMatrix.array)
for(const key of ['leftPose','rightPose','bearing','posture','gesture'])
  assert.deepEqual(later.geometry.attributes[key].array,crowd.geometry.attributes[key].array)
const haze=g=>g.getObjectByName('Atmosphere').instanceMatrix.array
assert.deepEqual(haze(field),haze(nextField))
const boundary=later.instanceMatrix.array.slice()
let nearest=Infinity,lateRanks
for(let frame=1;frame<=288;frame++){
  next.animate(frame/24)
  const m=later.instanceMatrix.array
  if(frame===216)lateRanks=m.slice()
  for(const [i,j] of neighbors){
    const dz=m[i]-m[j]
    if(Math.abs(dz)<1)nearest=Math.min(nearest,Math.hypot(m[i-2]-m[j-2],dz))
  }
}
let continuing=0
for(let i=14;i<lateRanks.length;i+=16)
  if(later.instanceMatrix.array[i]-lateRanks[i]>1)continuing++
console.log('Walkers advancing over a metre in the last three seconds',continuing)
assert(continuing>=1512)
console.log('Crossing minimum spacing',nearest)
assert(nearest>.75)
next.animate(0)
assert.deepEqual(later.instanceMatrix.array,boundary)
scene.animate(0)
assert.deepEqual(state(),first)

// The same figures on opposite slopes should lean into the climb while
// keeping their gaze steadier than the torso. Feet are tested above.
function slopePosture(grade){
  const group=new T.Group()
  const test=backgroundScene(3,group,(_,z)=>grade*z)
  test.animate(4.5)
  return group.getObjectByName('Distant figures').geometry.attributes.posture
}
const up=slopePosture(.09),down=slopePosture(-.09)
for(let i=0;i<crowd.count;i++){
  const lean=up.getY(i)-down.getY(i)
  const gaze=lean+up.getZ(i)-down.getZ(i)
  assert(lean>.1 && lean<.13)
  assert(Math.abs(gaze)<.04)
}
console.log('Slope response and gaze stabilization passed')

// Sample the pressure field at a planted foot. The crowd's +z direction
// is east, and the local +x direction is north.
const {grassPressure}=await import('../parent-pwa/battles/crops.js')
const tracks=grassPressure()
const data=tracks.map.image.data
function imprint(t){
  scene.animate(t)
  tracks.update(-44,0,scene.landings)
  return data.slice()
}
const initial=imprint(0)
assert(initial.some(v=>v===255))
assert.notDeepEqual(initial,imprint(6))
assert.deepEqual(initial,imprint(0))
tracks.update(-44,0,backgroundScene(3,new T.Group(),ground,2).landings)
assert(!data.some(Boolean))
function single(stamp){stamp(-44,0,1)}
tracks.update(-44,0,single)
assert.equal(data[128*256+128],255)
const before=data.slice()
tracks.update(-44+3/32,0,single)
assert.deepEqual(data.slice(0,-1),before.slice(1))
console.log('Foot impressions, rewind, date isolation and camera registration passed')

// Compare sound events against the height and phase of the planted ankle.
// An independent per-walker count catches double hits and skipped landings.
const counts=new Map()
for(let frame=1;frame<=288;frame++){
  scene.animate(frame/24)
  scene.footsteps((frame-1)/24,(foot,actor)=>{
    const key=actor
    const k=Math.floor(actor.phaseStep)
    assert.equal(foot.side,k%2?-1:1)
    assert(Math.abs(foot.z-actor.z-k*actor.length)<1e-6)
    const point=new T.Vector3(foot.x,foot.y,foot.z)
    if(actor.origin)point.applyMatrix4(actor.origin)
    assert(Math.abs(point.y-actor.scale*.12-ground(point.x,point.z))<1e-6)
    const prior=counts.get(key)
    if(prior)assert.equal(k,prior+1)
    counts.set(key,k)
  })
}
assert.equal(counts.size,crowd.count)
for(const [actor,last] of counts)assert.equal(last,Math.floor(actor.phaseStep))
console.log('All',counts.size,'walker clocks agree with planted foot events')
if(volley.length){
  const responses=[...counts.keys()].filter(a=>a.report)
  const onsets=new Set()
  for(const actor of responses){
    const {at,strength}=actor.report
    assert(at>volley[0].time && at<6.1 && strength>=.14 && strength<=1)
    assert.equal(walkerBlink(actor,at+.07),1)
    onsets.add(Math.floor(at*24))
  }
  console.log(responses.length,'listeners over',onsets.size,'distinct frames')
  assert(responses.length>60 && responses.length<counts.size/3 && onsets.size>15)
}
for(const actor of counts.keys()){
  const first=walkerBlink(actor,1.43)
  const resting={...actor,report:null}
  let closures=0,previous=0,spontaneous=0,prior=0
  for(let i=0;i<=720;i++){
    const b=walkerBlink(actor,i/60)
    const natural=walkerBlink(resting,i/60)
    if(natural===1 && prior<1)spontaneous++
    prior=natural
    if(!actor.report || Math.abs(i/60-actor.report.at)>.8)assert.equal(b,natural)
    assert(b>=0 && b<=1)
    if(b===1 && previous<1)closures++
    previous=b
  }
  assert(spontaneous>=2 && spontaneous<=5)
  assert(closures>=spontaneous && closures<=spontaneous+Number(!!actor.report))
  assert.equal(walkerBlink(actor,1.43),first)
}
console.log('Blink timing and seek checks passed for all walkers')
