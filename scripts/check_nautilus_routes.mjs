import assert from 'node:assert/strict';
import {createNautilus} from '../parent-pwa/nautilus-engine.js';
import {createPilot,selectPilotForm,advancePilot,applyPilot,pilotPose,TRAIN} from '../parent-pwa/models/nautilus-pilot.js';
import {createShore} from '../parent-pwa/models/nautilus-shore.js';
import {createSequence} from '../parent-pwa/models/nautilus-transform.js';

const shore=createShore();
const {root,pose}=createSequence(createNautilus());
const parts=[null,'Xolotl','Axolotl gills and tail','Chest emblem','Quetzalcoatl','Nautilus boat','Nautilus submarine','Nautilus train'];
const state=shore.update(0);
let routes=0,maxJump=0;
for(let from=0;from<parts.length;from++)for(let to=0;to<parts.length;to++){
  if(from===to)continue;
  const pilot=createPilot(from);
  const label=from+' → '+to;
  selectPilotForm(pilot,to);
  let prev;
  for(let i=0;i<360;i++){
    if(i)advancePilot(pilot,1/60,0,0);
    applyPilot(state,pilot);
    pose(pilotPose(pilot),0,26.65,state);
    shore.place(root,state,0);
    root.updateMatrixWorld(true);
    const active=new Set();
    const heads=[];
    root.traverseVisible(n=>{
      if(n.name)active.add(n.name);
      if(n.name==='Nautilus cockpit assembly')heads.push(n);
    });
    assert.equal(heads.length,1,label);
    const pos=heads[0].getWorldPosition(root.position.clone());
    if(prev){
      const delta=pos.distanceTo(prev);
      maxJump=Math.max(maxJump,delta);
      assert.ok(delta<.45,label+' cockpit jump '+delta);
    }
    prev=pos;
    assert.ok(Math.abs(pilot.weights[from]+pilot.weights[to]-1)<1e-6,label);
    for(const [j,part] of parts.entries()){
      if(!part)continue;
      if(j!==from && j!==to)assert.ok(!active.has(part),label+' showed '+part);
      if((!i && j===from)||(i && !pilot.changing && j===to))assert.ok(active.has(part),label+' missing '+part);
    }
    if(i && !pilot.changing)break;
  }
  assert.equal(pilot.weights[to],1,label);
  routes++;
}
console.log(routes+' direct routes verified with one cockpit and no unrelated forms. Max cockpit step '+maxJump.toFixed(3));

// The locomotive must roll without stretching its rims along the hull axis.
const rail=createPilot(TRAIN);
function roll(throttle){
  for(let frame=0;frame<60;frame++)advancePilot(rail,1/60,throttle,0);
  const path=shore.update(0,rail);
  pose(pilotPose(rail),0,rail.clock,path);
  shore.place(root,path,0);
  root.updateMatrixWorld(true);
  const wheels=[];
  root.traverseVisible(n=>{if(n.name==='Train drive wheel') wheels.push(n)});
  assert.equal(wheels.length,8);
  const radii=new Set(wheels.map(wheel=>wheel.userData.radius));
  assert.equal(radii.size,2,'expected large drivers and small leading wheels');
  for(const wheel of wheels){
    const scale=wheel.getWorldScale(root.position.clone());
    assert.ok(Math.abs(scale.x-scale.y)<1e-6,'oval rim');
    const contact=wheel.localToWorld(root.position.clone().set(0,0,0));
    const hub=root.worldToLocal(contact);
    assert.ok(Math.abs(hub.y-wheel.userData.radius+.95)<1e-6,'wheel above rail');
    assert.ok(Math.abs(Math.abs(hub.z)-.81)<1e-6,'wheel outside track gauge');
  }
  return wheels.map(w=>w.rotation.z*w.userData.radius);
}
const parked=roll(0),forward=roll(1),reverse=roll(-1);
for(const [i,angle] of forward.entries()){
  assert.ok(angle<parked[i] && reverse[i]>angle,'wheel rotation must reverse with travel');
  assert.ok(Math.abs((angle-parked[i])-(forward[0]-parked[0]))<1e-6,'wheel slip');
}
pose(0,0,0,shore.update(0));
assert.equal(root.getObjectByName('Nautilus train').visible,false);
console.log('Train gauge, wheel contact, rolling direction and stow verified.');
