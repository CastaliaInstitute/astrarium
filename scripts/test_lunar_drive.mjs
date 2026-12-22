// Run with node --test scripts/test_lunar_drive.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {grids} from '../parent-pwa/lunar/site-grids.js'
import * as T from '../parent-pwa/vendor/three.module.js'
import {R, direction, separation, offset, routeGeometry, planTrip, fastFlight, arrivalAltitude} from '../parent-pwa/lunar/navigation.js'
import {createSurvey, gravity, regolith, suspension} from '../parent-pwa/lunar/regolith.js'
import {landingHardware} from '../parent-pwa/lunar/hardware.js'

test('a jump follows the lunar ballistic arc and cannot repeat in midair',()=>{
  const rover=suspension(()=>0)
  assert.equal(gravity,1.62)
  assert.ok(rover.jump())
  assert.ok(!rover.jump())
  rover.update(0,1)
  assert.ok(Math.abs(rover.state.air-(2.4-.5*gravity))<1e-6)
  rover.update(0,2)
  assert.ok(rover.state.contact)
  assert.equal(rover.state.air,0)
})

test('an unassisted traverse of a crater lip launches and lands at different frame rates',()=>{
  // A controlled test rim, independent of which measured route is active.
  const sample=x=>1.8*Math.exp(-(((x-12)/2.25)**2))
  for(const fps of [15,30,60,120]){
    const rover=suspension(sample)
    let maximum=0,landed=false
    for(let i=1;i<=fps*5;i++){
      rover.update(5.5*i/fps,1/fps)
      maximum=Math.max(maximum,rover.state.air)
      if(maximum>1 && rover.state.contact) landed=true
    }
    assert.ok(maximum>1 && maximum<2)
    assert.ok(landed)
  }

})

test('Apollo rover only appears on J missions',()=>{
  for(const id of [11,12,14,15,16,17]){
    const model=landingHardware('Apollo '+id)
    assert.match(model.userData.label,/descent stage/)
    assert.equal(model.userData.label.includes('Roving Vehicle'),id>=15)
  }
})

test('all surveyed landing grid centres match the source tiles and wheel heights',()=>{
  const samples=new Int16Array(readFileSync(new URL('../parent-pwa/lunar/sites.i16',import.meta.url)).buffer)
  const survey=createSurvey(new Uint8Array(6).fill(128),2,2,samples)
  const grid=regolith(survey)
  assert.equal(survey.patches.length,28)
  for(const [name,[lat,lon,,,expected]] of Object.entries(grids)){
    const center=new T.Vector3().setFromSphericalCoords(1,(90-lat)*Math.PI/180,lon*Math.PI/180)
    const axis=routeGeometry(null,[name,0,lat,lon]).axis
    grid.build(center,axis,name)
    assert.ok(Math.abs(grid.sample(0,0))<1e-6,name)
    assert.equal(grid.shader.datum.value,expected,name)
    // The default approach travels east. One native pixel is 62.5 or 125 m.
    const [,,base,n]=grids[name]
    const east=samples[base+n*(n+1)/2+1]
    assert.ok(Math.abs(grid.sample(32000/n,0)+expected-east)<.001,name)
    assert.ok(Math.abs(grid.sample(1,0)-(east-expected)*n/32000)<.001,name)
  }
})
const site=name=>[name,0,...grids[name].slice(0,2)]
test('geographic arc, driving distance, and landing hardware agree in metres',()=>{
  const a=direction(site('Surveyor 3')),b=direction(site('Apollo 12'))
  const leg=routeGeometry(a,site('Apollo 12'))
  assert.ok(Math.abs(leg.length-156.77)<.01)
  const trip=planTrip(leg.length)
  assert.equal(trip.duration,0)
  assert.equal(trip.sample(1).distance,5.5)
  for(const t of [0,5,10,trip.total]){
    const d=trip.sample(t).distance
    const point=leg.point(d)
    assert.ok(Math.abs(separation(a,point)-d)<1e-6)
    const x=offset(a,point,leg.axis)[0],y=offset(b,point,leg.axis)[0]
    assert.ok(Math.abs(y-x-leg.length)<1e-6)
  }
  assert.ok(Math.abs(separation(leg.point(trip.end),b)-12)<1e-6)
})
test('all 28 destinations preserve full-scale routes, including far side',()=>{
  const names=Object.keys(grids)
  for(const [i,name] of names.entries()){
    const from=direction(site(names[(i+27)%28]))
    const leg=routeGeometry(from,site(name))
    const plan=planTrip(leg.length)
    assert.ok(Math.abs(separation(leg.start,leg.end)-leg.length)<1e-7)
    assert.ok(plan.total>(leg.length-12)/1500)
    assert.ok(Math.abs(leg.point(leg.length).distanceTo(leg.end)*R)<1e-6)
    let last=0
    for(let j=0;j<=200;j++){
      const {distance}=plan.sample(plan.total*j/200)
      assert.ok(distance>=last-1e-6 && distance<=plan.end+1e-6,name)
      last=distance
    }
    assert.ok(Math.abs(last-plan.end)<1e-6)
  }
})
test('flight integrates thrust, lunar gravity and curvature to a stationary touchdown',()=>{
  for(const length of [240,3000,1419500,5045000]){
    const terrain=x=>350+.0001*x
    const plan=planTrip(length,length===240,0,terrain)
    const t=plan.duration*.27
    const {flight:f}=plan.sample(t)
    const next=plan.sample(t+.001).flight
    const r=R+f.elevation
    const radial=f.up-4.9028e12/(r*r)+f.velocity**2/r
    assert.ok(Math.abs((next.verticalSpeed-f.verticalSpeed)/.001-radial)<1e-5)
    assert.ok(Math.abs((next.velocity-f.velocity)/.001-(f.forward-f.velocity*f.verticalSpeed/r))<1e-5)
    const landing=plan.sample(plan.duration-1e-5)
    assert.ok(Math.abs(landing.flight.velocity)<1e-6)
    assert.ok(Math.abs(landing.flight.verticalSpeed)<.0001)
    assert.ok(Math.abs(landing.flight.elevation-terrain(landing.distance))<.0001)
    assert.ok(Math.abs(landing.distance-plan.flightDistance)<.0001)
    assert.ok(plan.sample(plan.duration+.01).distance-plan.flightDistance<.001)
    assert.ok(Math.abs(plan.sample(t).distance-planTrip(length,length===240,0,terrain).sample(t).distance)<1e-6)
  }
})

test('Moon Trek image windows cover the matching geographic sites',async()=>{
  const {imagery}=await import('../parent-pwa/lunar/imagery.js')
  const coords=Object.values(grids)
  assert.equal(Object.keys(imagery).filter(id=>id.startsWith('k')).length,coords.length)
  for(const [id,[x,y,scale,n]] of Object.entries(imagery)){
    const [lat,lon]=coords[Number(id.slice(1))]
    assert.ok(Math.abs((lon+180)*scale/180-x-n/2)<=.50001,id)
    assert.ok(Math.abs((90-lat)*scale/180-y-n/2)<=.50001,id)
    const image=readFileSync(new URL('../parent-pwa/lunar/imagery/'+id+'.webp',import.meta.url))
    assert.equal(image.toString('ascii',8,12),'WEBP')
  }
})

test('fast flight retains the physical trajectory and hands off at real time',()=>{
  const local=planTrip(157)
  assert.equal(fastFlight(local),local)
  for(const length of [240,699000,1419500,5400000]){
    const plan=planTrip(length,length===240)
    const fast=fastFlight(plan)
    assert.ok(fast.duration<16)
    assert.equal(fast.sample(0).flight.rate,1)
    const mid=fast.sample((fast.duration-4)/2)
    assert.ok(mid.flight.rate>1)
    assert.ok(Math.abs(mid.distance-plan.sample((plan.duration-4)/2).distance)<1e-5)
    assert.ok(fast.sample(fast.duration-.001).flight.rate<1.01)
    for(const t of [0,1,5,10,12.5]){
      assert.deepEqual(fast.sample(fast.duration+t),plan.sample(plan.duration+t))
    }
  }
})

test('the opening descent fits the lunar disk and returns to the same landing point',()=>{
  for(const aspect of [.4,390/760,1,16/9,2.2]){
    const h=arrivalAltitude(aspect)
    const halfAngle=Math.asin(R/(R+h))
    assert.ok(Math.tan(halfAngle+.14)<Math.tan(Math.PI*48/360))
    assert.ok(Math.tan(halfAngle)/Math.cos(.14)<aspect*Math.tan(Math.PI*48/360))
    const trip=fastFlight(planTrip(240,true,h))
    assert.equal(trip.sample(0).flight.height,h)
    assert.ok(trip.sample((trip.duration-4)*.25).flight.height>.95*h)
    assert.ok(trip.sample(trip.duration-.01).flight.height<.1)
    assert.equal(trip.sample(trip.total).distance,228)
  }
})

test('landing view settles before the tires deploy and holds through touchdown',()=>{
  for(const trip of [fastFlight(planTrip(240,true,arrivalAltitude(.5))),fastFlight(planTrip(699000))]){
    assert.equal(trip.sample(trip.duration-6).flight.landingView,0)
    for(const [left,extension] of [[4,0],[2.5,.5],[1,1],[.1,1]]){
      const {flight}=trip.sample(trip.duration-left)
      assert.equal(flight.landingView,1)
      assert.equal(flight.rate,1)
      assert.ok(Math.abs(flight.extension-extension)<1e-8)
    }
  }
})
