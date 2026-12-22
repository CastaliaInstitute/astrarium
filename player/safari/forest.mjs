import {browseSite} from '../../parent-pwa/dinosaurs/brachiosaurus-grove.js';
import * as T from '../../parent-pwa/vendor/three.module.js';
import {ellipse,hash,lagoon,landscape,nearParkRoad,noise,riverDistance,frontGateSite} from '../../parent-pwa/dinosaurs/island-geography.js';
import {islandFootprintScale as scale,createFlight,flightDuration} from '../../parent-pwa/dinosaurs/island-continuous-flight.js';

// Bake groves in local terrain coordinates so the native depth buffer handles
// ridgelines. Reserve the chase camera and hull corridor, roads and gate apron.
export function addForest(island){
  const flight=createFlight(new T.Scene()),camera=new T.PerspectiveCamera(),ship=new T.Group();
  const corridor=[];
  for(let t=0;t<=flightDuration;t+=.25){
    flight.follow(t,camera,ship);
    for(const {position:p} of [ship,camera])corridor.push([p.x/scale,p.z/scale]);
  }
  const tiles=new Map();
  for(let i=0;i<11000;i++){
    const x=hash(i,19)*900-450,z=hash(i,83)*990-470,y=landscape(x,z);
    if(ellipse(x,z,browseSite.x/scale,browseSite.z/scale,17,15)<1)continue;
    if(y<7||y>113||ellipse(x,z,lagoon.x,lagoon.z,112,80)<1||
      ellipse(x,z,frontGateSite.x+10,frontGateSite.z,40,14)<1||
      riverDistance(x,z)<13||nearParkRoad(x,z,5))continue;
    if(noise(x*.024,z*.024)<.35&&hash(i,52)<.87)continue;
    if(corridor.some(([u,v])=>(x-u)**2+(z-v)**2<100))continue;
    const key=Math.floor(x/80)+','+Math.floor(z/80);
    if(!tiles.has(key))tiles.set(key,[]);
    tiles.get(key).push({x,y,z,h:5+hash(i,41)*11,seed:i});
  }
  const trunk=new T.CylinderGeometry(.16,.32,1,4,1,true);
  const crown=new T.IcosahedronGeometry(1,0);
  const spire=new T.ConeGeometry(1,2,6);
  // Arching, folded fronds, each formed by four triangles.
  const fronds=[];
  for(let k=0;k<9;k++){
    const a=k*2.4,r=.78+.22*Math.cos(k*4);
    const v=(u,y,w)=>[r*u*Math.cos(a)-w*Math.sin(a),y,r*u*Math.sin(a)+w*Math.cos(a)];
    const root=v(0,0,0),ridge=v(.5,.35,0),tip=v(1,k%2?-.35:.05,0);
    for(const side of [-1,1]){
      const edge=v(.52,.15,.17*side);
      const points=[root,edge,ridge,ridge,edge,tip];
      fronds.push(...(side<0?points.reverse():points).flat());
    }
  }
  const palm=new T.BufferGeometry();
  palm.setAttribute('position',new T.Float32BufferAttribute(fronds,3));
  palm.computeVertexNormals();
  const wood=new T.MeshBasicMaterial({color:0x664930});
  const leaf=new T.MeshBasicMaterial({color:0xffffff});
  const pose=new T.Object3D(),tint=new T.Color();
  let count=0;
  for(const trees of tiles.values()){
    const stems=new T.InstancedMesh(trunk,wood,trees.length);
    const groups=[crown,spire,palm].map(g=>new T.InstancedMesh(g,leaf,trees.length*2));
    for(const mesh of groups)mesh.count=0;
    trees.forEach(({x,y,z,h,seed},i)=>{
      const chance=hash(seed,96);
      const kind=y>62||chance<.18?1:chance>(y<26?.48:.83)?2:0;
      const mesh=groups[kind];
      if(kind===1)h*=1.35;
      pose.position.set(x,y+h*.37-1,z);
      pose.scale.set(h*.065,h*.84+2,h*.065);
      pose.rotation.y=hash(seed,6)*6.28;
      pose.updateMatrix();
      stems.setMatrixAt(i,pose.matrix);
      const broad=hash(seed,12)>.5;
      for(let j=0;j<(kind===2?1:2);j++){
        if(kind===1){
          pose.position.set(x,y+h*(.61+j*.29),z);
          pose.scale.setScalar(h*(.17-j*.05));pose.scale.y=.38*h;
        }else if(kind===2){
          pose.position.set(x,y+.78*h,z);
          pose.scale.set(.34*h,.5*h,.34*h);
        }else{
          pose.position.set(x+j*h*.12,y+h*(.74+j*.15),z+j*h*.05);
          pose.scale.set(h*(broad?.35:.21),h*(broad?.16:.31),h*.22);
        }
        pose.updateMatrix();
        mesh.setMatrixAt(mesh.count,pose.matrix);
        const hue=(kind===1?.31:.195)+hash(seed,9)*.075;
        mesh.setColorAt(mesh.count++,tint.setHSL(hue,.55,.08+hash(seed,15)*.12+j*.045));
      }
    });
    const parts=[stems,...groups.filter(g=>g.count)];
    parts.at(-1).userData.endRange=true;
    island.add(...parts);
    count+=trees.length;
  }
  console.log('Native forest:',count,'trees in',tiles.size,'groves');
}
