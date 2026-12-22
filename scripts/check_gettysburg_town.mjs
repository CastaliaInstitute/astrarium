import assert from 'node:assert/strict'
import {streetPlan,buildTown,town,roadside} from '../parent-pwa/battles/town.js'
import {surveyPixel} from '../parent-pwa/battles/survey.js'
import {project} from '../parent-pwa/battles/terrain.js'

const {x,z}=project(town.lat,town.lon)
const [u,v]=surveyPixel(x,z)
assert(Math.hypot(u-2299,v-1617)<1e-6)
const houses=streetPlan().map(o=>{
  const horizontal=o.side==='north'||o.side==='south'
  return {...o,w:horizontal?o.w:o.d,d:horizontal?o.d:o.w}
})
assert.equal(houses.filter(h=>h.landmark).length,1)
for(const [i,a] of houses.entries()){
  if(a.landmark) assert(a.x>0 && a.z>0 && a.stories===3)
  assert(a.w>3 && a.d>3)
  assert(Math.abs(a.x)-a.w/2>=28 || Math.abs(a.z)-a.d/2>=30)
  for(let j=0;j<i;j++){
    const b=houses[j]
    assert(Math.abs(a.x-b.x)>=(a.w+b.w)/2 || Math.abs(a.z-b.z)>=(a.d+b.d)/2,'Overlap between '+i+' and '+j)
  }
}
let parts=0,shopPanes=0,clapboards=0
buildTown((shape,color,x,y,z,w,h,d,...rotation)=>{
  assert([color,x,y,z,w,h,d,...rotation].every(Number.isFinite))
  assert(w>0 && h>0 && d>0)
  if(shape==='clapboard')clapboards++
  if(shape==='shopGlass' && h===1.88)shopPanes++
  parts++
},(x,z)=>160-.02*x+.01*z)
assert(shopPanes>10 && clapboards>100)
console.log(shopPanes,'shop panes and',clapboards,'clapboards')
console.log(houses.length,'non-overlapping footprints,',parts,'building parts')

const {gableGeometry}=await import('../parent-pwa/battles/surfaces.js')
const g=gableGeometry(),p=g.attributes.position
const area=[0,0]
for(let i=0;i<g.index.count;i+=3){
  const [a,b,c]=g.index.array.slice(i,i+3)
  if(p.getX(a)!==p.getX(b) || p.getX(b)!==p.getX(c))continue
  const cross=(p.getY(b)-p.getY(a))*(p.getZ(c)-p.getZ(a))-
    (p.getY(c)-p.getY(a))*(p.getZ(b)-p.getZ(a))
  assert(cross*p.getX(a)>=0)
  area[p.getX(a)+.5]+=Math.abs(cross)/2
}
assert.deepEqual(area,[.5,.5])
for(let i=0;i<p.count;i++){
  assert(Math.abs(p.getZ(i))<=.5)
  assert(p.getY(i)===-.5 || (p.getY(i)===.5 && p.getZ(i)===0))
}

// Keep the street center open, including the routes across the square.
// Check the two east-west frontages for obstructed entrances.
const doors=streetPlan().filter(h=>Math.abs(h.z)<18 && ['north','south'].includes(h.side)).map(h=>{
  const n=Math.max(2,Math.round(h.w/2.86))
  return [h.landmark?h.x+h.w/12:h.x+(h.side==='north'?-1:1)*h.w*((h.style%n+.5)/n-.5),Math.sign(h.z)]
})
let stones=0
roadside((shape,color,x,y,z,w,h,d)=>{
  assert(Math.abs(x)-w/2>5.5 && Math.abs(z)-d/2>5.5)
  if(shape==='block' && h>.2) stones++
  if(shape==='planks' && Math.abs(z)<8)
    for(const [entry,sign] of doors) if(sign===Math.sign(z))
      assert(Math.abs(entry-x)-w/2>.8,'Obstructed doorway at '+entry)
},(x,z)=>160+.03*x-.02*z)
assert(stones>600)

// Count the glazed openings separately from the two doors.
const openings={north:[0,0,0],west:[0,0,0]}
buildTown((kind,color,x,y,z)=>{
  if(kind!=='pane')return
  const storey=Math.floor(y/3.14)
  if(Math.abs(z-9.59)<.01 && x>30.7 && x<50.7)openings.north[storey]++
  if(Math.abs(x-30.574)<.01 && z>9.7 && z<25.7)openings.west[storey]++
},()=>0)
assert.deepEqual(openings,{north:[5,6,6],west:[4,5,5]})
console.log('Wills House windows',openings)

// South return of the southeast block on the Hopkins inset.
const neighbor=houses.find(h=>h.party)
const landmark=houses.find(h=>h.landmark)
assert(Math.abs(neighbor.x-neighbor.w/2-(landmark.x-landmark.w/2))<1e-6)
assert(Math.abs(neighbor.z-neighbor.d/2-(landmark.z+landmark.d/2))<.02)
assert(Math.abs((neighbor.z+neighbor.d/2)/.42+326-403)<1e-6)
const {buildings}=await import('../parent-pwa/battles/walk.js')
const {blocked}=buildings(Array.from({length:5},(_,i)=>({x:i*1000,z:0})))
assert(blocked(4000+neighbor.x,neighbor.z))
assert(!blocked(4000+29,neighbor.z))
console.log('Southeast frontage, map extent and sidewalk clearance passed')

const {depot,depotObstacles,platformLift,railYard}=await import('../parent-pwa/battles/depot.js')
const station=houses.find(h=>h.station)
assert(station && blocked(4000+station.x,station.z))
for(const sign of [-1,1]){
  const px=1248+(station.x+sign*station.w/2)/.42
  const py=799+(station.z+sign*station.d/2)/.42
  assert(px>=1269 && px<=1378 && py>=505 && py<=558)
}
for(const {x,z} of depotObstacles())assert(blocked(4000+x,z))
for(let u=5;u<=33;u+=.25){
  assert(!blocked(4000+depot.x+u,depot.z))
  assert.equal(platformLift(depot.x+u,depot.z),.22)
  assert(railYard(depot.x+u,depot.z))
}
assert.equal(platformLift(depot.x+35,depot.z),0)
assert.equal(platformLift(depot.x+17,depot.z-3),0)
console.log('Depot lot, platform clearance and obstacles passed')

// Stripe seams meet at every depth and remain anchored across the roof.
const {awningPanel}=await import('../parent-pwa/battles/town.js')
const canopy=awningPanel()
const {position:cloth,normal:clothNormals}=canopy.attributes
assert(clothNormals.array.every(Number.isFinite))
for(let i=0;i<cloth.count;i+=13){
  assert.equal(cloth.getX(i+12)-cloth.getX(i),1)
  assert(Math.abs(cloth.getY(i+12)-cloth.getY(i))<1e-6)
  assert(Math.abs(cloth.getZ(i+12)-cloth.getZ(i))<1e-6)
}
assert(cloth.getY(4*13+6)<.19)
assert(cloth.getY(cloth.count-7)<cloth.getY(cloth.count-1)-.07)
console.log('Canvas sag, seams and hem passed')
