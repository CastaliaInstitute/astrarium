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
for(let i=0;i<=1380;i++) check(i/30);
for(const t of [13.501,13.5,13.499,0,25,46,31,34,29,6,3,0]) check(t);
console.log('Cockpit rigid through all 1380 frames, endpoint and seek checks.');
