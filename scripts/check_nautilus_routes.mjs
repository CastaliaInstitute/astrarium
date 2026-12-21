import assert from 'node:assert/strict';
import {createNautilus} from '../parent-pwa/nautilus-engine.js';
import {createPilot,selectPilotForm,advancePilot,applyPilot,pilotPose} from '../parent-pwa/models/nautilus-pilot.js';
import {createShore} from '../parent-pwa/models/nautilus-shore.js';
import {createSequence} from '../parent-pwa/models/nautilus-transform.js';

const shore=createShore();
const {root,pose}=createSequence(createNautilus());
const parts=[null,'Xolotl','Axolotl gills and tail','Chest emblem','Quetzalcoatl','Nautilus boat','Nautilus submarine'];
const state=shore.update(0);
let routes=0,maxJump=0;
for(let from=0;from<7;from++)for(let to=0;to<7;to++){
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
