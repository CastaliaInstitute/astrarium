import assert from 'node:assert/strict';
import {buildNetwork,moveTrain,trainLabel} from '../parent-pwa/rail-network.js';
import {routeFor} from '../parent-pwa/rail-atlas.js';

// Two ways around a loop, a reversed edge, an unrelated crossing and a spur.
const network=buildNetwork([
  [0,0,1,0],[2,0,1,0],[1,0,1,1,2,1,2,0],[2,0,3,0],
  [1.5,-1,1.5,1],[1,0,1,-1]
],[
  ['Origin','XX',0,10],['Junction','XX',5,0],['Central','XX',1,55],
  ['Terminal','XX',3,25],['Crossing','XX',4,10],['Branch','XX',5,45]
],routeFor);
const [a,b,c,d,e,f]=network.stops;
const journey=network.plan(a,d);
assert.equal(journey.legs,3);
assert.equal(journey.junctions.length,2);
assert.deepEqual(journey.calls.map(s=>s.name),['Origin','Junction','Central','Terminal']);
assert.deepEqual(journey.point(0),a.xy);
assert.deepEqual(journey.point(journey.length),d.xy);
assert.equal(network.plan(a,e),null);
assert.equal(network.plan(a,a),null);
assert.equal(network.plan(a,f).legs,2);
assert.equal(network.plan(a,b).legs,1);
assert.equal(network.plan(c,{edge:c.edge,d:10}).legs,1);
assert.equal(network.explore(a).legs,3);
assert(Math.abs(network.plan(d,a).length-journey.length)<1e-8);
for(const [dir,order] of [[1,['Junction','Central','Terminal']],[-1,['Central','Junction','Origin']]]){
  journey.dir=dir;
  for(const name of order){
    assert.equal(moveTrain(journey,999,1),true);
    assert(trainLabel(journey,0).includes(name));
    const here=journey.d;
    if(journey.dwell){
      assert.equal(journey.dwell,5);
      moveTrain(journey,1,5);
      assert.equal(journey.d,here);
      assert.equal(journey.dwell,0);
    }
  }
  assert.match(trainLabel(journey,0),/Arrived/);
}
console.log('Passed branch selection, shortest path, crossing isolation, station dwell and return journey.');
