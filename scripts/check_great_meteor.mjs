import assert from 'node:assert/strict'
import { earthDestinations, resolveCourse, courseParams } from '../parent-pwa/saucer-destinations.js'
import { loadLandmarkModel } from '../parent-pwa/saucer-landmarks.js'
import { islandHeight, offsets, cityLevel } from '../parent-pwa/models/landmarks/great-meteor.js'
import { elevation, columns, rows } from '../parent-pwa/models/landmarks/great-meteor-grid.js'
import { insulaChart } from '../parent-pwa/fae-chart.js'

const site = earthDestinations.find(d=>d.id==='atlantis')
assert.deepEqual([site.latitude,site.longitude,site.dimension],[30,-28.5,'fae'])
assert.equal(await resolveCourse(courseParams(site)),site)
assert.equal(elevation.length,columns*rows)
assert.equal(islandHeight(30,-28.5),158.5)
assert.equal(islandHeight(32,-35),undefined)
const model=await loadLandmarkModel(site)
const [land,city,today,past]=model.children
assert.equal(city.position.y,cityLevel)
for(const [mode,mesh,expected,atCenter] of [
  ['reality',today,0,-296.5],['past',past,0,-241.5],['fae',land,8549,158.5]
]){
  assert.equal(islandHeight(30,-28.5,mode),atCenter)
  for (const overview of [true,false]){
    model.setDimension(mode,overview)
    assert.equal(mesh.visible,true)
    assert.equal(city.visible,mode==='fae')
    assert.equal([land,today,past].filter(m=>m.visible).length,1)
  }
  const positions=mesh.geometry.attributes.position
  assert.deepEqual(positions.array,insulaChart(mode).geometry.attributes.position.array)
  let dry=0
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i)
    const h=Math.hypot(x,6371000+y,z)-6371000
    assert.ok(Math.abs(h-elevation[i]-offsets[mode])<.001)
    if(elevation[i]+offsets[mode]>=0) dry++
    if(i<columns || i>=columns*(rows-1) || i%columns===0 || i%columns===columns-1) assert.ok(h<0)
  }
  assert.equal(dry,expected)
  console.log(mode,positions.count,'NOAA samples checked,',dry,'at or above water')
}
