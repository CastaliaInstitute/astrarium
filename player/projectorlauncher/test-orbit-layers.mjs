import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from './src/main/assets/hy83/three.module.js';

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const source=read('./src/main/assets/hy83/saucer-world.js');
const uploads=new Map();
let calls=0;
const bridge={
  orbitData(slot,offset,size,encoded){
    calls++;
    assert.ok(slot===6 || slot===7);
    assert.ok(size<=3145728 && size%24===0);
    const chunk=Buffer.from(encoded,'base64');
    assert.ok(chunk.length<=24576);
    const prev=uploads.get(slot)??Buffer.alloc(0);
    assert.equal(offset,prev.length);
    uploads.set(slot,Buffer.concat([prev,chunk]));
    return true;
  }
};
const layers=new Function('THREE','glLayer',
  source.slice(source.indexOf('const orbitLines='),source.indexOf('let navigationMeasured='))+
  '\nreturn orbitLayers;')(THREE,bridge);
const globe=new THREE.Group();
for(const [id,tint,slot] of [['political',0xfff5b1,6],['transportation',0xff7652,7]]){
  const data=JSON.parse(read('../../parent-pwa/atlas-data/'+id+'.json'));
  const vertices=[];
  for(const path of data){
    let last;
    for(const [lon,lat] of path){
      const point=new THREE.Vector3().setFromSphericalCoords(1.002,(90-lat)*Math.PI/180,lon*Math.PI/180);
      if(last)vertices.push(last,point);
      last=point;
    }
  }
  const geometry=new THREE.BufferGeometry().setFromPoints(vertices);
  globe.add(new THREE.Group().add(new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:tint}))));
  let mask=-1;
  for(let n=0;n<128;n++){
    mask=layers(globe);
    if(mask===(slot===6?8:24))break;
    assert.equal(mask,slot===6?0:8,'Pending geometry must keep the previous native layers');
  }
  assert.equal(mask,slot===6?8:24);
  assert.deepEqual(uploads.get(slot),Buffer.from(geometry.attributes.position.array.buffer));
}
const uploaded=calls;
globe.children[0].visible=false;
assert.equal(layers(globe),16);
globe.children[0].visible=true;
assert.equal(layers(globe),24);
assert.equal(calls,uploaded);
globe.add(new THREE.Group().add(new THREE.Sprite()));
assert.equal(layers(globe),-1);
console.log('Orbit layers passed, '+calls+' chunks, no re-upload on toggle');
