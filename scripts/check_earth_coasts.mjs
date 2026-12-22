import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {coastGrid,coastStops,seaDrop} from '../parent-pwa/earth-coasts.js'
import {offsets} from '../parent-pwa/models/landmarks/great-meteor.js'

const bytes=gunzipSync(readFileSync(new URL('../parent-pwa/earth-landing/etopo-3min.bin.gz',import.meta.url)))
const {sample}=coastGrid(bytes)
assert.equal(offsets.past,seaDrop)
assert.equal(offsets.fae,seaDrop+400)
for(const [id,,lat,lon] of coastStops){
  const present=sample(lat,lon,false), past=sample(lat,lon)
  assert.ok(present<0 && past>0,id)
  assert.ok(Math.abs(past-present-seaDrop)<1e-6,id)
}
for(const lat of [-90,-60,0,40,90]){
  assert.equal(sample(lat,180),sample(lat,-180))
  assert.ok(Number.isFinite(sample(lat,0)))
}
assert.ok(sample(0,-150)<-1000)
assert.ok(sample(40,-105)>1000)
assert.equal(sample(42,51),sample(42,51,false),'Caspian basin')
assert.throws(()=>coastGrid(new Uint8Array(10)))
console.log('Checked six shelves, inland basin, open ocean, mountains, poles and date line')
