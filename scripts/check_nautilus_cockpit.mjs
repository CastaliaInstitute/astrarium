import assert from 'node:assert/strict';
import {createNautilus,hullLengthScale} from '../parent-pwa/nautilus-engine.js';
import {createSequence} from '../parent-pwa/models/nautilus-transform.js';

import {createShore,shorePose} from '../parent-pwa/models/nautilus-shore.js';

const shore=createShore();
const vehicle=createNautilus();
const {root,pose}=createSequence(vehicle);
const {shell,face}=vehicle.transformationParts;
const ventral=shell.find(part=>part.name==='Ventral hull');
const original=[...shell.filter(part=>part!==ventral),...face];
root.scale.x=hullLengthScale;
vehicle.ship.scale.x=hullLengthScale;
vehicle.ship.updateMatrixWorld(true);

function checkJetpackDown(label){
  const pods=new Set();
  // Compare with the rig's vertical so the whole body can lean in flight.
  const rigInverse=root.matrixWorld.clone().invert();
  root.traverseVisible(node=>{
    // An unlit plume is hidden. Its parent still carries the nozzle's axis.
    for(const plume of node.children){
      if(plume.name!=='Vectored exhaust') continue;
      pods.add(node);
      const axis=rigInverse.clone().multiply(node.matrixWorld).elements;
      assert.ok(axis[1]>.99*Math.hypot(axis[0],axis[1],axis[2]),'nozzle direction at '+label);
    }
  });
  assert.equal(pods.size,2,'jetpack pods at '+label);
}

// Only a rigid world transform may separate the assembled cockpit from the
// original ship. Check the part matrices as well as the overall dimensions.
function check(t) {
  const path=shore.update(t);
  pose(shorePose(t),0,t,path);
  shore.place(root,path,t);
  root.updateMatrixWorld(true);
  if(t>=35.8 && t<=46) checkJetpackDown(t);
  const visible=[];
  root.traverseVisible(node=>{
    if(node.name==='Nautilus cockpit assembly') visible.push(node);
  });
  assert.equal(visible.length,1,'cockpit count at '+t);
  const [assembly]=visible;
  const motion=assembly.matrixWorld.clone().multiply(vehicle.ship.matrixWorld.clone().invert());
  const identity=motion.clone().setPosition(0,0,0);
  assert.ok(Math.abs(identity.determinant()-1)<1e-8,'volume at '+t);
  identity.multiply(identity.clone().transpose());
  identity.elements.forEach((v,i)=>assert.ok(Math.abs(v-(i%5===0?1:0))<1e-8,'scale or shear at '+t));
  const hinge=assembly.parent.getObjectByName('Ventral hinge');
  const emblem=hinge.getObjectByName('Chest emblem');
  if(t<=33.2 || t>=48.95) assert.equal(emblem.visible,false,'exposed underside disk at '+t);
  if(t>=35.65 && t<=46.45) assert.equal(emblem.visible,true);
  const plate=hinge.getObjectByName('Ventral hull');
  assert.equal(plate.geometry,ventral.geometry);
  const hatch=hinge.getObjectByName('Curved underside boarding hatch');
  assert.equal(hatch.parent,plate.parent);
  assert.ok(hatch.position.equals(vehicle.boarding.sill));
  assert.equal(hatch.material,plate.material);
  assert.equal(plate.material.name,'Satin silver');
  assert.notEqual(plate.material,ventral.material);
  assert.ok(plate.visible && hinge.visible);
  if(t<=33.2 || t>=48.95){
    // The skin must return to the exact ship geometry after flight.
    const expected=motion.clone().multiply(ventral.matrixWorld);
    plate.matrixWorld.elements.forEach((v,i)=>assert.ok(Math.abs(v-expected.elements[i])<1e-8,'closed hull at '+t));
  }
  if(t>=35.65 && t<=46.45){
    // Measure in the torso frame so that camera motion, lean and head yaw
    // cannot disguise a projecting plate or an edge hanging past the waist.
    const torso=assembly.parent.parent.matrixWorld.clone().invert();
    const skin=torso.clone().multiply(plate.matrixWorld);
    const arms=assembly.parent.parent.parent.getObjectByName('Nautilus manipulators');
    const shoulder=torso.clone().multiply(arms.children[0].matrixWorld).elements;
    const point=root.position.clone();
    const vertices=plate.geometry.attributes.position;
    let front=-Infinity,low=Infinity,wide=0;
    for(let i=0;i<vertices.count;i++){
      point.fromBufferAttribute(vertices,i).applyMatrix4(skin);
      front=Math.max(front,point.x-shoulder[12]);
      low=Math.min(low,point.y-shoulder[13]);
      wide=Math.max(wide,Math.abs(point.z));
    }
    assert.ok(front>.8 && front<1.05 && low>-1.5,'breastplate fit at '+t);
    assert.ok(Math.abs(wide-Math.abs(shoulder[14]))<.25,'shoulder coverage at '+t);
    assert.ok(Math.abs(skin.elements[2])<1e-8 && Math.abs(skin.elements[6])<1e-8,'torso yaw at '+t);
  }
  if(t>=41 && t<=46){
    const pods=new Set(),legs=[];
    root.traverseVisible(node=>{
      if(node.name==='Vectored exhaust' && node.material.opacity>0){
        pods.add(node.parent);
        // Local -X is the plume direction. Both nozzles must point down.
        const axis=node.matrixWorld.elements;
        assert.ok(axis[1]>.9*Math.hypot(axis[0],axis[1],axis[2]),'jet direction at '+t);
      }
      if(node.name.endsWith('hind leg')) legs.push(node);
    });
    assert.equal(pods.size,2,'lit jetpack pods at '+t);
    assert.equal(legs.length,2);
    assert.ok(legs.every(leg=>leg.scale.x>.99),'premature leg fold at '+t);
    assert.equal(path.conversion,0);
  }
  assert.equal(assembly.children.length,original.length);
  original.forEach((part,i)=>{
    const copy=assembly.children[i];
    assert.ok(copy.visible);
    assert.equal(copy.geometry,part.geometry);
    const expected=motion.clone().multiply(part.matrixWorld);
    copy.matrixWorld.elements.forEach((v,j)=>assert.ok(Math.abs(v-expected.elements[j])<1e-8,part.name+' at '+t));
  });
}
for(let i=0;i<=1710;i++) check(i/30);
for(const t of [13.501,13.5,13.499,0,25,57,42,45,40,29,19,15,6,3,0]) check(t);
console.log('Cockpit rigid through all 1710 frames, endpoint and seek checks.');

// The return leg must cross the waterline before the humanoid starts rising.
const outbound=shore.update(15), turn=shore.update(17), inbound=shore.update(19);
assert.ok(turn.x>outbound.x && turn.x>inbound.x);
assert.ok(Math.abs(inbound.heading-Math.PI)<1e-8);
const approach=shore.update(23); assert.ok(approach.floor(approach.x)<0);
const landing=shore.update(28.5);
assert.ok(landing.floor(landing.x)>0 && landing.speed===0);
assert.equal(shorePose(28.5),10);
assert.ok(shorePose(31)===12 && shorePose(32)>12);
for(const t of [31,33,36,39]){
  const stance=shore.update(t);
  assert.ok(Math.abs(stance.y-.95-stance.floor(stance.x))<1e-8);
}
assert.ok(shore.update(57).origin.y>landing.y+10);
const takeoff=shore.update(41).origin.clone();
const airborne=shore.update(46).origin;
assert.ok(airborne.y>takeoff.y+6 && airborne.x>takeoff.x+12);
console.log('Twin-jet humanoid flight verified before conversion.');

// Check the actual submerged canopy and the mesh under each boot, rather
// than relying only on the vehicle origin or the phase label.
for(const t of [16.5,17,18,19]){
  check(t);
  const state=shore.update(t);
  assert.ok(state.origin.y+2<0 && state.origin.y-2>state.floor(state.x));
  assert.equal(state.dive,1);
}
assert.equal(shore.update(23).dive,0);
// Sample the soles in world space so a sliding stance foot fails even if
// the rig has a convincing local leg swing.
const feet=['Port hind leg','Starboard hind leg'].map(name=>({name,steps:0,raised:false}));
const start=shore.update(35.8).origin.clone();
assert.ok(shore.update(40.6).origin.distanceTo(start)>5,'walk must cover ground');
// The axolotl advances on diagonal pairs, keeping the supporting pads still.
const pads=['Port forefoot','Starboard forefoot','Starboard hind leg','Port hind leg'];
const anchors=new Map(),lifts=new Set();
const beachStart=shore.update(28.8).origin.clone();
for(let frame=2880;frame<=3090;frame++){
  const t=frame/100;
  check(t);
  const {crawl,floor}=shore.update(t);
  assert.equal(crawl.support,1);
  for(const [i,name] of pads.entries()){
    let foot=root.getObjectByName(name);
    if(i>=2) for(let j=0;j<2;j++) foot=foot.children.find(n=>n.isGroup);
    const m=foot.children[i<2?0:1].matrixWorld.elements;
    const gap=m[13]-Math.hypot(m[1],m[5],m[9])-floor(m[12]);
    assert.ok(gap>-.001,name+' below beach at '+t);
    if(Math.floor(crawl.progress)%2===i%2){
      anchors.delete(name);
      if(gap>.2) lifts.add(name);
    }else{
      assert.ok(Math.abs(gap)<.001,name+' not grounded at '+t);
      const [x,z]=anchors.get(name)??[m[12],m[14]];
      assert.ok(Math.hypot(m[12]-x,m[14]-z)<.001,name+' slipped at '+t);
      anchors.set(name,[x,z]);
    }
  }
}
assert.equal(lifts.size,4);
assert.ok(shore.update(30.9).origin.distanceTo(beachStart)>2);
console.log('Axolotl diagonal steps and all four contact pads verified.');
for(let frame=3090;frame<=4100;frame++){
  const t=frame/100;
  check(t);
  const state=shore.update(t);
  let contacts=0;
  for(const foot of feet){
    const hip=root.getObjectByName(foot.name);
    const knee=hip.children.find(node=>node.isGroup);
    const boot=knee.children.find(node=>node.isGroup);
    const sole=boot.children[1].matrixWorld.elements;
    const gap=sole[13]-Math.hypot(sole[1],sole[5],sole[9])-state.floor(sole[12]);
    assert.ok(gap>-.015,foot.name+' below sand at '+t+': '+gap);
    const swinging=state.walk && feet.indexOf(foot)===Math.floor(state.walk.progress)%2;
    if(!swinging) assert.ok(Math.abs(gap)<(t<35.8 ? .015 : .0001),foot.name+' lost contact at '+t+': '+gap);
    if(gap>.12) foot.raised=true;
    if(gap<.015){
      contacts++;
      if(foot.raised) foot.steps++;
      foot.raised=false;
      if(t<35.8 || swinging){ foot.anchor=null; continue; }
      if(foot.anchor){
        const slip=Math.hypot(sole[12]-foot.anchor[0],sole[14]-foot.anchor[1]);
        assert.ok(slip<.001,foot.name+' slid at '+t+': '+slip);
      } else foot.anchor=[sole[12],sole[14]];
    } else foot.anchor=null;
  }
  assert.ok(contacts>=1,'lost ground contact at '+t);
  if(t===41) assert.equal(contacts,2);
}
for(const foot of feet) assert.ok(foot.steps>=2,foot.name+' steps: '+foot.steps);
console.log('Dive, surfacing and humanoid footfalls verified.',feet.map(f=>f.steps));

// The free pilot must traverse the rig, including on reversal, without
// borrowing a destination position from the prerecorded shoreline route.
import {createPilot,advancePilot,pilotPose} from '../parent-pwa/models/nautilus-pilot.js';
const pilot=createPilot();
function tickPilot(throttle=0,steer=0){
  const before=pilot.weights.slice();
  advancePilot(pilot,1/60,throttle,steer);
  assert.ok(pilot.weights.every((w,i)=>Math.abs(w-before[i])<.018),'form snapped');
  const path=shore.update(0,pilot);
  pose(pilotPose(pilot),0,26.65,path);
  shore.place(root,path,0);
  root.updateMatrixWorld(true);
  if(pilot.weights[3]===1) checkJetpackDown('manual humanoid');
  let cabins=0;
  root.traverseVisible(node=>{
    if(node.name==='Nautilus cockpit assembly') cabins++;
    if(node.name==='Chest emblem') assert.ok(pilot.weights[3]>0);
    assert.ok(node.matrixWorld.elements.every(Number.isFinite));
  });
  assert.equal(cabins,1);
  assert.equal(root.position.x,pilot.x);
  assert.equal(root.position.z,pilot.z);
}
for(const target of [4,0,1,2,3]){
  const {x,z,heading}=pilot;
  pilot.target=target;
  for(let i=0;pilot.form!==target && i<600;i++)tickPilot();
  assert.equal(pilot.form,target);
  assert.deepEqual([pilot.x,pilot.z,pilot.heading],[x,z,heading]);
  for(let i=0;i<60;i++)tickPilot(1);
  assert.ok(Math.hypot(pilot.x-x,pilot.z-z)>1);
  for(let i=0;i<60;i++)tickPilot(-1);
  assert.ok(pilot.speed<0);
  for(let i=0;i<24;i++)tickPilot(0,.35);
  assert.ok(pilot.heading<heading);
  for(let i=0;i<70;i++)tickPilot();
  assert.equal(pilot.speed,0);
  assert.equal(pilot.gait,0);
}
console.log('In-place changes, drive, reverse, steering and idle verified.');

// A new selection reverses the motion in place, without completing the old route.
const reversal=createPilot();
for(const target of [3,0]){
  reversal.target=target;
  for(let i=0;i<300;i++){
    const previous=reversal.weights.slice();
    advancePilot(reversal,1/60,0,0);
    assert.ok(reversal.weights.every((w,i)=>Math.abs(w-previous[i])<.018));
    assert.ok(reversal.weights[0]+reversal.weights[3]>.99999);
    if(target===3 && reversal.weights[3]>.55) break;
    if(!reversal.changing) break;
  }
}
assert.equal(reversal.weights[0],1);
console.log('Direct dial reversal verified.');
