import {landingParts} from './landing-parts.mjs';
import {feedingTree} from '../../parent-pwa/dinosaurs/brachiosaurus-grove.js';

import * as T from '../../parent-pwa/vendor/three.module.js';
import { exportShip } from '../nautilusgl/export-ship.mjs';
import {addForest} from './forest.mjs';
import {saveMesh} from '../nautilusgl/mesh.mjs';

import {islandFootprintScale} from '../../parent-pwa/dinosaurs/island-continuous-flight.js';
import {lagoon,riverPath,riverLevel,landscape,terrainSize,terrainSegments,noise} from '../../parent-pwa/dinosaurs/island-geography.js';
import {buildParkStructures} from '../../parent-pwa/dinosaurs/island-reel-park.js';
const dir='build/tour/';
const fleet = exportShip(dir, 'sand-beige');
const island=new T.Group();
island.scale.set(islandFootprintScale,1,islandFootprintScale);
const ground=new T.PlaneGeometry(terrainSize,terrainSize,terrainSegments,terrainSegments).rotateX(-Math.PI/2);
const pos=ground.attributes.position,colors=[];
for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=pos.getZ(i),height=landscape(x,z);
  pos.setY(i,height);
  const color=new T.Color(height>95?0x5e534b:height<9?0xbba575:0x527642);
  color.multiplyScalar(.74+noise(x*.078,z*.078)*.57);
  colors.push(color.r,color.g,color.b);
}
ground.setAttribute('color',new T.Float32BufferAttribute(colors,3));
ground.computeVertexNormals();
ground.userData.tileWidth=20;
island.add(new T.Mesh(ground,new T.MeshBasicMaterial({vertexColors:true})));
island.add(new T.Mesh(new T.PlaneGeometry(7000,7000,56,56).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x267982})));
addForest(island);
const browse=feedingTree(islandFootprintScale);
browse.position.divide(new T.Vector3(islandFootprintScale,1,islandFootprintScale));
browse.scale.set(1/islandFootprintScale,1,1/islandFootprintScale);
island.add(browse);
buildParkStructures(island,m=>m);
saveMesh(island,dir+'island.mesh');

// Water shares terrain depth testing; the shoreline is clipped by the banks.
const water=new T.Group();
water.scale.copy(island.scale);
const surface=new T.MeshBasicMaterial({color:0x268d91});
const lake=new T.Mesh(new T.CircleGeometry(1,64).rotateX(-Math.PI/2),surface);
lake.position.set(lagoon.x,lagoon.y,lagoon.z);
lake.scale.set(lagoon.rx,1,lagoon.rz);
water.add(lake);
const ribbon=[],triangles=[];
for(let i=0;i<=125;i++){
  const p=riverPath.getPoint(i/125),t=riverPath.getTangent(i/125);
  for(const sign of [-1,1]){
    const z=p.z-sign*11.5*t.x;
    ribbon.push(p.x+sign*11.5*t.z,riverLevel(z),z);
  }
  if(i)triangles.push(2*i-2,2*i-1,2*i,2*i-1,2*i+1,2*i);
}
const stream=new T.BufferGeometry();
stream.setAttribute('position',new T.Float32BufferAttribute(ribbon,3));
stream.setIndex(triangles);
stream.computeVertexNormals();
water.add(new T.Mesh(stream,surface));
saveMesh(water,dir+'water.mesh');
landingParts(fleet,dir);
