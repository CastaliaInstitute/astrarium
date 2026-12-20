import assert from 'node:assert/strict';
import {createNautilus,hullLengthScale} from '../parent-pwa/nautilus-engine.js';
import {createSequence} from '../parent-pwa/models/nautilus-transform.js';

import {createShore,shorePose} from '../parent-pwa/models/nautilus-shore.js';

const shore=createShore();
const vehicle=createNautilus();
const {root,pose}=createSequence(vehicle);
const {shell,face}=vehicle.transformationParts;
const original=[...shell,...face];
root.scale.x=hullLengthScale;
vehicle.ship.scale.x=hullLengthScale;
vehicle.ship.updateMatrixWorld(true);

// Only a rigid world transform may separate the assembled cockpit from the
// original ship. Check the part matrices as well as the overall dimensions.
function check(t) {
  const path=shore.update(t);
  pose(shorePose(t),0,t,path);
  shore.place(root,path,t);
  root.updateMatrixWorld(true);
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
