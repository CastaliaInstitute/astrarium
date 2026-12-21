import assert from 'node:assert/strict';
import {createNautilus} from '../parent-pwa/nautilus-engine.js';
import {advancePilot,createPilot,pilotPose,selectPilotForm,toggleJetpack,BOAT,SUBMARINE} from '../parent-pwa/models/nautilus-pilot.js';
import {createShore} from '../parent-pwa/models/nautilus-shore.js';
import {createSequence} from '../parent-pwa/models/nautilus-transform.js';

const shore=createShore();
const {root,pose}=createSequence(createNautilus());
const frameRate=60;
const forms=['Nautilus','Xolotl','Axolotl','Humanoid'];

for(const [requested,name] of forms.entries()){
  const pilot=createPilot(requested);
  assert.equal(pilot.heading,0,'Forward should lead into the water');
  let state, previousOrigin, previousCockpit, previousSwim;
  let waterBlend=false;

  function tick(throttle){
    const previousForm=pilot.form, previousWeights=pilot.weights.slice();
    advancePilot(pilot,1/frameRate,throttle,0);
    state=shore.update(0,pilot);
    pose(pilotPose(pilot),0,26.65+pilot.stroke,state);
    shore.place(root,state,0);
    root.updateMatrixWorld(true);

    assert.equal(pilot.target,requested,`${name} lost the requested form`);
    assert.ok(pilot.weights.every((w,i)=>Math.abs(w-previousWeights[i])<.03),`${name} snapped between forms`);
    assert.ok(state.swim>=0 && state.swim<=1,`${name} has an invalid swim blend`);
    if(previousSwim!==undefined){
      assert.ok(Math.abs(state.swim-previousSwim)<.2,`${name} snapped across the waterline`);
    }
    previousSwim=state.swim;
    waterBlend ||= state.swim>.05 && state.swim<.95;

    assert.equal(root.position.x,pilot.x);
    assert.equal(root.position.z,pilot.z);
    if(previousOrigin){
      assert.ok(root.position.distanceTo(previousOrigin)<.25,`${name} origin jumped at x=${pilot.x}`);
    }
    previousOrigin=root.position.clone();

    const cockpits=[];
    root.traverseVisible(node=>{
      if(node.name==='Nautilus cockpit assembly') cockpits.push(node);
    });
    assert.equal(cockpits.length,1,`${name} cockpit count at x=${pilot.x}`);
    const cockpit=cockpits[0].getWorldPosition(root.position.clone());
    if(previousCockpit){
      const jump=cockpit.distanceTo(previousCockpit);
      assert.ok(jump<.45,`${name} cockpit moved ${jump} in one frame at x=${pilot.x}, form ${previousForm} → ${pilot.form}`);
    }
    previousCockpit=cockpit;
  }

  function driveUntil(throttle,condition,label){
    for(let frame=0;frame<30*frameRate && !condition();frame++) tick(throttle);
    assert.ok(condition(),`${name} failed to ${label} (x=${pilot.x}, form=${pilot.form})`);
  }

  driveUntil(1,()=>pilot.x>16,'reach open water');
  assert.ok(state.floor(pilot.x)<-1,`${name} did not clear the shallows`);
  if(requested===0){
    assert.equal(pilot.form,0,'Nautilus changed form at sea');
    assert.ok(state.y>-.3 && state.y<1,`Nautilus did not float at sea (y=${state.y})`);
  }else{
    assert.equal(pilot.form,2,`${name} did not settle into Axolotl in open water`);
    assert.ok(state.swim>.95 && Math.abs(state.y)<.2,`${name} did not swim at the surface`);
    assert.ok(waterBlend,`${name} skipped the transition into swimming`);
  }

  driveUntil(1,()=>pilot.x>=27,'reach diving depth');
  assert.ok(pilot.canDive);
  pilot.diving=true;
  driveUntil(0,()=>state.dive===1,'submerge');
  assert.ok(state.origin.y < -5 && state.origin.y > state.floor(pilot.x));
  pilot.diving=false;
  driveUntil(0,()=>state.dive===0,'surface');
  assert.ok(Math.abs(state.origin.y)<.2);
  pilot.diving=true;
  driveUntil(0,()=>state.dive===1,'dive again');
  driveUntil(-1,()=>pilot.x<=0,'reverse to dry sand');
  assert.equal(state.dive,0);
  assert.ok(!pilot.diving && !pilot.canDive);
  assert.ok(pilot.speed<0,`${name} reached sand without reversing`);
  driveUntil(0,()=>pilot.form===requested && pilot.speed===0 && pilot.gait===0 && state.swim<.01,'recover the requested form');
  assert.ok(Math.abs(state.y-.95-state.floor(pilot.x))<.03,`${name} failed to settle on the beach`);
  if(requested>=2){
    assert.ok(state.land>.95,`${name} did not regain its ground pose`);
    for(const side of ['Port','Starboard']){
      const hip=root.getObjectByName(`${side} hind leg`);
      const knee=hip.children.find(node=>node.isGroup);
      const boot=knee.children.find(node=>node.isGroup);
      const pads=[['hind',boot.children[1]]];
      if(requested===2) pads.push(['fore',root.getObjectByName(`${side} forefoot`).children[0]]);
      for(const [end,pad] of pads){
        const m=pad.matrixWorld.elements;
        const gap=m[13]-Math.hypot(m[1],m[5],m[9])-state.floor(m[12]);
        assert.ok(Math.abs(gap)<.03,`${name} did not plant its ${side} ${end}foot on return (gap=${gap})`);
      }
    }
  }
}

console.log('Manual shoreline round trips verified for Nautilus, Xolotl, Axolotl and Humanoid.');

// The watercraft use the folded ship chassis. Check the visible rig as well
// as its controls, including surfacing before extending the humanoid.
const live=createPilot();
let state;
function runUntil(done,throttle=0){
  for(let i=0;i<900;i++){
    advancePilot(live,1/60,throttle,0);
    state=shore.update(0,live);
    pose(pilotPose(live),0,26.65+live.stroke,state);
    shore.place(root,state,0);
    root.updateMatrixWorld(true);
    assert.ok(live.boat+live.submarine<=1.000001);
    assert.ok(Number.isFinite(state.origin.y));
    if(done())return;
  }
  assert.fail('Timed out in '+JSON.stringify(live));
}
function choose(index){
  selectPilotForm(live,index);
  runUntil(()=>!live.changing);
  assert.equal(live.destination,index);
}
choose(BOAT);
assert.ok(root.getObjectByName('Nautilus boat').visible);
runUntil(()=>live.x>=28,1);
assert.ok(!live.canDive && state.y>0);
choose(SUBMARINE);
assert.ok(root.getObjectByName('Nautilus submarine').visible);
runUntil(()=>live.dive===1);
live.diving=false;
runUntil(()=>live.dive===0);
assert.ok(!live.diving);
live.diving=true;
runUntil(()=>live.dive===1);
choose(3);
assert.equal(live.dive,0);
assert.equal(live.form,3);
const waterline=state.origin.y;
function armReach(){
  return ['Port','Starboard'].map((side,index)=>{
    const wrist=root.getObjectByName(`${side} forefoot`);
    const shoulder=wrist.parent.parent;
    const delta=root.worldToLocal(wrist.getWorldPosition(root.position.clone()))
      .sub(root.worldToLocal(shoulder.getWorldPosition(root.position.clone())));
    return {outboard:delta.z*(index===0?-1:1),down:-delta.y};
  });
}
const restingReach=armReach();
toggleJetpack(live);
runUntil(()=>live.jet>=.34);
const launchingReach=armReach();
for(const [i,arm] of launchingReach.entries()){
  assert.ok(arm.outboard>restingReach[i].outboard+.4,'arms did not rise as thrust built');
}
runUntil(()=>live.jet===1);
assert.ok(state.origin.y>waterline+7);
const start=live.x;
runUntil(()=>live.x>start+4,1);
assert.equal(live.form,3);
assert.equal(state.conversion,0);
for(const [i,arm] of armReach().entries()){
  assert.ok(arm.outboard>launchingReach[i].outboard+.4 && Math.abs(arm.down)<.24*arm.outboard,
    'arms did not stay outstretched while flying');
}
const pods=new Set();
root.traverseVisible(n=>{if(n.name==='Vectored exhaust') pods.add(n.parent)});
assert.equal(pods.size,2);
toggleJetpack(live);
runUntil(()=>live.jet===0);
assert.equal(live.form,3);
assert.ok(Math.abs(state.origin.y-waterline)<.02);
for(const [i,arm] of armReach().entries()){
  assert.ok(arm.outboard<launchingReach[i].outboard-.4 && arm.down>restingReach[i].down-.1,
    'arms did not lower on landing');
}
choose(2);
choose(3);
assert.equal(live.form,3);
console.log('Boat, submarine, offshore humanoid, jetpack takeoff and landing verified.');
