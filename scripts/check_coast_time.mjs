import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {earliest,present,seaLevelDrop,yearLabel} from '../parent-pwa/coast-time.js'
import {coastGrid,seaDrop} from '../parent-pwa/earth-coasts.js'

assert.equal(yearLabel(earliest),'9600 BCE')
assert.equal(yearLabel(0),'1 BCE')
assert.equal(yearLabel(1),'1 CE')
assert.equal(seaLevelDrop(earliest),seaDrop)
assert.equal(seaLevelDrop(present),0)
assert.equal(seaLevelDrop(1950-8200),15.46)
for(let y=earliest;y<present;y++)assert.ok(seaLevelDrop(y)>=seaLevelDrop(y+1))
const grid=coastGrid(gunzipSync(readFileSync(new URL('../parent-pwa/earth-landing/etopo-3min.bin.gz',import.meta.url))))
for(const year of [earliest,-8000,-6250,-5000,1,present,earliest]){
  const drop=seaLevelDrop(year)
  grid.setDrop(drop)
  assert.ok(Math.abs(grid.sample(54.6,2.2)-grid.sample(54.6,2.2,false)-drop)<.001)
  assert.equal(grid.sample(42,51),grid.sample(42,51,false))
}
console.log('Verified chronological rise, BCE/CE transition and variable terrain heights')
