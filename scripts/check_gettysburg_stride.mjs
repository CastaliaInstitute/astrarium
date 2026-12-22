import {sampleStride} from '../parent-pwa/battles/stride.js'
import assert from 'node:assert/strict'

// Sample several heights and grades. Reconstruct each ankle from the joint
// rotations and verify that stance keeps one foot on a fixed patch of earth.
let count=0,worst=0
for(const scale of [.92,1,1.06]) for(const grade of [-.12,0,.12]){
  const ground=(x,z)=>168+x*.04+grade*z+.025*Math.sin(z)
  const actor={scale,length:.43,duration:.496,steps:11,x:0,z:0,delay:.11,
    feet:[-1,1].map(side=>({side,x:side*.106})),
    body:{setPosition(x,y,z){Object.assign(this,{x,y,z})}}}
  let previous
  for(let i=0;i<850;i++){
    // After both soles settle, lower the hips and recover without
    // sliding either ankle. Check the entire deepest wall crouch.
    actor.coverDepth=.36
    const weight=i<650 || i>=848?0:Math.sin(Math.PI*(i-650)/198)**2
    sampleStride(actor,i*.01,ground,weight)
    if(weight){
      assert(Math.abs(actor.body.z-(actor.z+actor.steps*actor.length-.48*.36*weight))<1e-8)
      assert(actor.feet.every(f=>Math.abs(f.z-actor.z-actor.steps*actor.length)<1e-8))
    }
    let planted=false
    const contacts=[]
    for(const f of actor.feet){
      const z=actor.body.z-scale*(.405*Math.sin(f.hip)+.395*Math.sin(f.hip+f.knee))
      const y=actor.body.y+scale*(.92-.405*Math.cos(f.hip)-.395*Math.cos(f.hip+f.knee))
      const error=Math.hypot(z-f.z,y-f.y)
      worst=Math.max(error,worst)
      assert(error<1e-6)
      const gap=y-ground(f.x,z)-.12*scale
      assert(gap>-.00001)
      // Sample the heel and toe at their actual offsets from the pivot,
      // including body scale. An ankle above ground can still bury the toe.
      const pitch=f.hip+f.knee+f.ankle
      for(const along of [-.097,.197]){
        const footZ=z+along*Math.cos(pitch)-.12*Math.sin(pitch)
        const footY=y-scale*(.12*Math.cos(pitch)+along*Math.sin(pitch))
        assert(footY-ground(f.x,footZ)>-.006,'Sole below local grade')
      }
      if(Math.abs(gap)<1e-6){
        planted=true
        contacts.push([f.side,z])
      }
    }
    assert(planted)
    if(previous && contacts.length===1 && previous.length===1 && contacts[0][0]===previous[0][0]){
      assert(Math.abs(contacts[0][1]-previous[0][1])<1e-6)
    }
    previous=contacts
    count++
  }
  assert.equal(actor.body.z,actor.length*actor.steps)
}
console.log(count,'sampled poses. Maximum ankle error in metres',worst)

// Check the uneven street cadence on a sloping surface. Transform the
// planted ankle back to square coordinates before testing for drift.
const {streetClock,streetPath,crossings,streetImpressions}=await import('../parent-pwa/battles/residents.js')
const {plantedFoot}=await import('../parent-pwa/battles/stride.js')
const T=await import('../parent-pwa/vendor/three.module.js')
const grade=(x,z)=>160+.04*z-.03*x
let landings=0,slide=0
for(const [i,[x,z,yaw,duration,delay]] of crossings.entries()){
  const actor={x,z,duration,delay,crossing:true,scale:1,length:.423,steps:40,phase:i*.329,
    body:new T.Matrix4(),feet:[-1,1].map(side=>({side,x:x+side*.106}))}
  streetPath(actor,yaw,grade)
  actor.walking=true
  const marks=streetImpressions([actor],grade)
  let last,previous,step
  for(let j=0;j<=720;j++){
    const local=streetClock(actor,j/60)
    actor.phaseStep=sampleStride(actor,local,actor.ground)
    const current=Math.floor(actor.phaseStep)
    marks.seek(j/60)
    const before=Math.max(0,Math.floor(-delay/duration))
    assert.equal(marks.mesh.count,Math.max(0,current-before))
    const foot=actor.feet[current%2?0:1]
    const point=new T.Vector3(foot.x,foot.y-.12,foot.z).applyMatrix4(actor.origin)
    assert(Math.abs(point.y-grade(point.x,point.z))<1e-7)
    if(j){
      assert(local>previous)
      if(current===step)slide=Math.max(slide,point.distanceTo(last))
      else{
        assert.equal(plantedFoot(actor,previous),foot)
        const m=new T.Matrix4()
        marks.mesh.getMatrixAt(marks.mesh.count-1,m)
        const center=new T.Vector3().setFromMatrixPosition(m)
        const heading=yaw+.1*foot.side
        assert(Math.abs(center.x-point.x-.059*Math.sin(heading))<.00001)
        assert(Math.abs(center.z-point.z-.059*Math.cos(heading))<.00001)
        assert(Math.abs(center.y-grade(center.x,center.z)-.003)<.00002)
        landings++
      }
    }
    last=point
    previous=local
    step=current
  }
}
assert(slide<1e-7 && landings>400)
console.log('Town crossings',landings,'landings, maximum slide',slide)

const {approachClock,shoulderMotion}=await import('../parent-pwa/battles/stride.js')
let arrivals=0
for(let n=0;n<76;n++){
  const actor={scale:1,phase:n*.079,length:.424,duration:.47+.064*Math.cos(n*.079),
    steps:13+n%6,x:0,z:-10,delay:-1.17+2.46*n/75,
    feet:[-1,1].map(side=>({side,x:side*.106})),body:{setPosition(){}}}
  function pose(t){
    const local=approachClock(actor,t)
    actor.phaseStep=sampleStride(actor,local,()=>180)
    return {local,...shoulderMotion(actor,{})}
  }
  const mid=pose(3.14159)
  let previous=pose(-2),contacts=0
  for(let k=-199;k<=1200;k++){
    const now=pose(k/100)
    assert(now.local>previous.local)
    assert(Math.abs(now.turn-previous.turn)<.014 && Math.abs(now.roll-previous.roll)<.006)
    const landing=plantedFoot(actor,previous.local)
    if(landing){
      contacts++
      assert(Math.abs(landing.y-180.12)<1e-7)
      assert(Math.abs(landing.z-actor.z-contacts*actor.length)<1e-7)
    }
    previous=now
  }
  assert.equal(contacts,actor.steps)
  assert(Math.hypot(previous.turn,previous.pitch,previous.roll)<1e-9)
  assert.deepEqual(pose(3.14159),mid)
  arrivals+=contacts
}
console.log('Ridge approach, repeatable shoulder motion and',arrivals,'planted contacts')

// A turning soldier transfers weight four times before walking east.
// Check every landing on a slope and seek backwards from the final stride.
const {Matrix4}=await import('../parent-pwa/vendor/three.module.js')
for(const handed of [-1,1]){
  const ground=(x,z)=>180+.07*x-.04*z
  const actor={scale:1,x:0,z:0,steps:24,length:.422,duration:.38,delay:1.7,phase:2,
    feet:[-1,1].map(side=>({side})),body:new Matrix4(),
    pivotStep:{start:.3,duration:1.4,width:1,stance:.12,height:ground(0,0)-.13,sway:.025,handed,yaw:-handed*3}}
  const pose=t=>{
    actor.phaseStep=sampleStride(actor,t,ground)
    return [...actor.body.elements,...actor.feet.flatMap(f=>[f.x,f.y,f.z,f.hip,f.knee,f.bank])]
  }
  pose(0)
  assert(Math.abs(actor.body.elements[13]-179.87)<1e-8)
  assert(Math.abs(Math.hypot(actor.body.elements[12],actor.body.elements[14])-.025)<1e-8)
  const partial=pose(.8)
  const strikes=[]
  for(let i=0;i<=1200;i++){
    const t=i/100
    pose(t)
    const foot=plantedFoot(actor,t-.01)
    if(!foot)continue
    assert(Math.abs(foot.y-.12-ground(foot.x,foot.z))<1e-6)
    strikes.push(foot.side)
  }
  assert.deepEqual(strikes.slice(0,4),[handed,-handed,handed,-handed])
  assert.equal(strikes.length,28)
  assert.deepEqual(pose(.8),partial)
}
console.log('Both turns, landing sequence and rewind passed')

// Reconstruct both ankle pivots with the actual nonuniform body scale.
// Verify lateral transfer, joint closure and forward/reverse seeking.
for(const [width,scale] of [[.91,1.06],[1,.96],[1.05,.92]]){
  const climb={width,scale,x:0,z:0,length:.38,duration:.48,steps:20,delay:0,
    phase:1.3,climb:.15,swayLimit:()=>.033,body:new T.Matrix4().makeScale(width,scale,1),
    feet:[-1,1].map(side=>({side,x:side*.092*1.15*width}))}
  const terrain=(x,z)=>190+.21*z+.14*x-.08*Math.cos(z)
  const at=t=>{
    const k=sampleStride(climb,t,terrain)
    const e=climb.body.elements
    assert(Math.abs(e[12])<=climb.swayLimit()+1e-8)
    if(k>1 && k<20 && Math.abs(Math.sin(k*Math.PI))>.9){
      const planted=climb.feet[Math.floor(k)%2?0:1]
      assert(e[12]*planted.side>.026)
    }
    for(const foot of climb.feet){
      const {hip,knee,side,bank}=foot
      const drop=.405*Math.cos(hip)+.395*Math.cos(hip+knee)
      const x=e[12]+width*(side*.092+Math.sin(bank)*drop)
      const y=e[13]+scale*(.92-Math.cos(bank)*drop)
      const z=e[14]-.405*Math.sin(hip)-.395*Math.sin(hip+knee)
      assert(Math.hypot(x-foot.x,y-foot.y,z-foot.z)<1e-7,'Disconnected climbing ankle')
    }
    return [e[12],e[13],e[14],climb.gradeLean,...climb.feet.flatMap(f=>[f.hip,f.knee,f.bank,f.soleBank,f.pitch])]
  }
  const poses=Array.from({length:721},(_,i)=>at(i/60))
  for(let i=720;i>=0;i--)assert.deepEqual(at(i/60),poses[i])
  assert(Math.max(...poses.map(p=>p[3]))-Math.min(...poses.map(p=>p[3]))>.04)
}
console.log('Climbing hip transfer, ankle alignment, slope response and rewind passed')
