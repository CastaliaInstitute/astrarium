import assert from 'node:assert/strict';
import {loadLandmarkModel} from '../parent-pwa/saucer-landmarks.js';
import {landmarks} from '../parent-pwa/saucer-landmark-catalog.js';
import {Vector3} from '../parent-pwa/vendor/three.module.js';

const site=await loadLandmarkModel(landmarks.find(l=>l.id==='chan-hol'));
for(const key of ['south','north','west']){
  site.userData.selectRoute(key);
  const {path,distance}=site.userData;
  const tube=site.children.find(c=>c.geometry?.type==='TubeGeometry');
  const {position,normal}=tube.geometry.attributes;
  assert(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite));
  assert(path.getPoint(0).y>0 && distance>400);
  const {tubularSegments,radialSegments}=tube.geometry.parameters;
  const entryLength=path.curves[0].getLength();
  assert(path.getPoint(entryLength/path.getLength()).length()<.01);
  const v=new Vector3();
  for(let i=1;i<tubularSegments-4;i++){
    const eye=path.getPoint((entryLength+i*path.curves[1].getLength()/tubularSegments)/path.getLength());
    for(let j=0;j<radialSegments;j++){
      v.fromBufferAttribute(position,i*(radialSegments+1)+j);
      assert(v.distanceTo(eye)>.9, key+' ring '+i);
    }
  }
  console.log(key,Math.round(distance),'m');
}

// The expedition follows the north trace until its last waypoint.
// Catmull-Rom tangents change only in the final span when extending a curve.
site.userData.selectRoute('north');
const north=site.userData.path;
site.userData.selectRoute('xibalba');
const {crossing,path,distance}=site.userData;
assert(crossing>.6 && crossing<.8);
for(let d=0;d<north.getLength()-40;d+=5){
  assert(path.getPoint(d/path.getLength()).distanceTo(north.getPoint(d/north.getLength()))<.02);
}
const end=path.getPoint(crossing*distance/path.getLength());
assert(Math.abs(end.x-(398-841)*150*.3048/48.5)<.01);
assert(path.getPoint(1).x<end.x-200);
for(const name of ['Fluted calcite','Collapse slabs','Xibalba fireflies']){
  const mesh=site.getObjectByName(name);
  assert(mesh.count>50 && mesh.instanceMatrix.array.every(Number.isFinite));
}
const tube=site.children.find(c=>c.geometry?.type==='TubeGeometry');
const positions=tube.geometry.attributes.position;
const {tubularSegments,radialSegments}=tube.geometry.parameters;
let widest=0;
const vertex=new Vector3();
for(let i=10;i<tubularSegments-4;i++){
  const c=path.curves[1].getPointAt(i/tubularSegments);
  for(let j=0;j<radialSegments;j++){
    const r=vertex.fromBufferAttribute(positions,i*(radialSegments+1)+j).distanceTo(c);
    assert(r>.85);
    widest=Math.max(widest,r);
  }
}
assert(widest>7);
site.userData.selectRoute('south');
assert(!site.userData.journey && !site.getObjectByName('Xibalba fireflies'));
console.log('North trace, Fae boundary, formations and route reset passed');
