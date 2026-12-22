import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {decode,routeFor} from '../parent-pwa/rail-atlas.js';

const data=readFileSync(new URL('../parent-pwa/rail-atlas.bin',import.meta.url));
const lines=decode(new Float32Array(data.buffer,data.byteOffset,data.length/4));
assert(lines.length>20000);
assert.throws(()=>decode(new Float32Array([2,0,0])));
for(const line of lines){
  const route=routeFor(line);
  assert(Number.isFinite(route.length)&&route.length>0);
  assert.deepEqual(route.point(-1),Array.from(line.slice(0,2)));
  assert.deepEqual(route.point(route.length+1),Array.from(line.slice(-2)));
}
const turn=routeFor([0,0,1,0,1,1]);
assert(Math.abs(turn.length-222.39)<.01);
assert.deepEqual(turn.point(turn.length/4),[.5,0]);
assert.deepEqual(turn.point(turn.length*.75).map(x=>Number(x.toFixed(5))),[1,.5]);
console.log('Checked',lines.length,'rail segments');

const {buildNetwork,moveTrain}=await import('../parent-pwa/rail-network.js');
const stations=JSON.parse(readFileSync(new URL('../parent-pwa/rail-stations.json',import.meta.url)));
assert(stations.length>40000);
const network=buildNetwork(lines,stations,routeFor);
for(const [name,,id,d] of stations){
  assert(name && d>=0 && d<=network.edges[id].length+.00001);
}
for(const [country,from,via,to] of [
  ['GB',"Queen's Park Railway Station",'Pollokshields West Railway Station','Crossmyloof Railway Station'],
  ['AU','Yeerongpilly','Yeronga','Fairfield'],
  ['ZA','Jacobs','Clairwood','Rossburgh'],
  ['BR','Costa Barros','Barros Filho','Honório Gurgel'],
  ['IN','Juhjarpur','Jujharpur','Itarsi Marshaling Yard'],
  ['CA','Port Moody','Commercial - Broadway Station','Renfrew']
]){
  const find=name=>network.stops.find(s=>s.country===country && s.name===name);
  const journey=network.plan(find(from),find(to));
  assert(journey.legs>=2 && journey.junctions.length && journey.branches.length);
  assert.deepEqual(journey.calls.map(s=>s.name),[from,via,to]);
  moveTrain(journey,journey.length,1);
  assert.equal(journey.d,journey.calls[1].d);
  moveTrain(journey,0,5);
  moveTrain(journey,journey.length,1);
  assert.equal(journey.d,journey.length);
}
console.log('Checked',stations.length,'station records and connected journeys on six continents.');
