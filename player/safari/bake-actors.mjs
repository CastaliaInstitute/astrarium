import {feedingBranch,jawOpening} from '../../parent-pwa/dinosaurs/browse-motion.js';
import {browseSite} from '../../parent-pwa/dinosaurs/brachiosaurus-grove.js';
// Bake one locomotion cycle per GLB. Positions use normalized shorts in
// model-length units, followed by packed vertex tint, UVs, indices and image.
import fs from 'node:fs';
import * as T from '../../parent-pwa/vendor/three.module.js';
import {GLTFLoader} from '../../parent-pwa/vendor/GLTFLoader.js';
import {planResidents,planFliers} from '../../parent-pwa/dinosaurs/island-continuous-flight.js';
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1,height:1});
const output='build/actors/';
fs.mkdirSync(output+'cycles',{recursive:true});
const index={};
const point=new T.Vector3(),normal=new T.Vector3(),color=new T.Color();
const airborne=new Set(planFliers().map(a=>a.model.file));
for(const avatar of planResidents()){
  const file=avatar.model.file;
  if(index[file])continue;
  const data=fs.readFileSync('build/projector/'+file);
  const jsonLength=data.readUInt32LE(12);
  const doc=JSON.parse(data.subarray(20,20+jsonLength));
  const {scene,animations}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'');
  const box=new T.Box3().setFromObject(scene,true);
  const dims=box.getSize(new T.Vector3()),length=Math.max(...dims.toArray());
  const origin=box.getCenter(new T.Vector3());
  const floating=avatar.marine||airborne.has(file);
  if(!floating)origin.y=box.min.y;
  let mesh;
  scene.traverse(node=>{if(node.isSkinnedMesh)mesh=node;});
  const attr=mesh.geometry.attributes,count=attr.position.count;
  const clip=(avatar.browsing&&animations.find(c=>c.name==="Browse"))||animations.find(c=>/^(walk|flap|swim|locomotion)$/i.test(c.name))||animations[0];
  if(!clip?.duration||count>65535)throw Error(file);
  const mixer=new T.AnimationMixer(scene);
  mixer.clipAction(clip).play();
  const frames=avatar.browsing?64:12,positions=new Int16Array(count*3*frames);
  const appearance=Buffer.alloc(count*12);
  const bounds=new T.Box3();
  const chin=new Float32Array(count);
  for(let f=0;f<frames;f++){
    mixer.setTime(clip.duration*f/frames);
    scene.updateMatrixWorld(true);
    for(let i=0;i<count;i++){
      mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld).sub(origin).divideScalar(length);
      if(avatar.browsing){
        point.x*=length*.14/dims.x;
        point.y*=length*browseSite.height/(dims.y*avatar.size);
        point.z*=length/dims.z;
        // The supplied rig has no jaw bone. Weight the underside of the muzzle
        // in bind space and displace only those vertices during the bite.
        if(!f)chin[i]=T.MathUtils.smoothstep(point.z*avatar.size,9.52,10.52)*
          (1-T.MathUtils.smoothstep(point.y*avatar.size,11.29,11.59));
        point.y-=chin[i]*jawOpening(f/frames)/avatar.size;
      }
      bounds.expandByPoint(point);
      for(let axis=0;axis<3;axis++){
        const value=Math.round(point.getComponent(axis)*16384);
        if(!Number.isFinite(value)||Math.abs(value)>32767)throw Error(file+' position');
        positions[(f*count+i)*3+axis]=value;
      }
      if(f)continue;
      normal.fromBufferAttribute(attr.normal,i).transformDirection(mesh.matrixWorld);
      color.copy(mesh.material.color);
      if(attr.color)color.multiply(new T.Color().fromBufferAttribute(attr.color,i));
      color.multiplyScalar(.65+.43*normal.y+.12*normal.x).convertLinearToSRGB();
      for(let j=0;j<3;j++)appearance[i*12+j]=Math.round(255*T.MathUtils.clamp([color.r,color.g,color.b][j],0,1));
      appearance[i*12+3]=255;
      appearance.writeFloatLE(attr.uv?.getX(i)??0,12*i+4);
      appearance.writeFloatLE(attr.uv?.getY(i)??0,12*i+8);
    }
  }
  const indices=new Uint16Array(mesh.geometry.index.array);
  const imageView=doc.images?.length?doc.bufferViews[doc.images[0].bufferView]:null;
  const start=jsonLength+28+(imageView?.byteOffset??0);
  const id=Object.keys(index).length;
  index[file]={id,branch:avatar.browsing?1000:undefined,dimensions:bounds.getSize(point).toArray(),center:bounds.getCenter(point).toArray()};
  fs.writeFileSync(output+'cycles/'+id+'.cycle',Buffer.concat([
    Buffer.from(new Uint32Array([count,indices.length,frames]).buffer),
    Buffer.from(new Float32Array([clip.duration]).buffer),Buffer.from(positions.buffer),appearance,
    Buffer.from(indices.buffer),data.subarray(start,start+(imageView?.byteLength??0))
  ]));
}
fs.writeFileSync('build/actor-index.json',JSON.stringify(index));
console.log('Baked',Object.keys(index).length,'animal cycles');

// Render leaves and the flexing branch with the same clock as the animal.
const branch=feedingBranch(),parts=[];
branch.traverse(node=>{if(node.isMesh)parts.push(node);});
const total=parts.reduce((sum,node)=>sum+node.geometry.attributes.position.count,0);
const poses=new Int16Array(total*3*64),paint=Buffer.alloc(total*12),elements=[];
for(let f=0;f<64;f++){
  branch.userData.pose(f/64);
  branch.updateMatrixWorld(true);
  let base=0;
  for(const mesh of parts){
    const {position}=mesh.geometry.attributes;
    if(!f){
      const idx=mesh.geometry.index;
      for(let i=0;i<(idx?.count??position.count);i++)elements.push(base+(idx?idx.getX(i):i));
      color.copy(mesh.material.color).convertLinearToSRGB();
    }
    for(let i=0;i<position.count;i++){
      point.fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld);
      for(let j=0;j<3;j++){
        poses[(f*total+base+i)*3+j]=Math.round(point.getComponent(j)*16384/browseSite.length);
        if(!f)paint[(base+i)*12+j]=Math.round([color.r,color.g,color.b][j]*255);
      }
      if(!f)paint[(base+i)*12+3]=255;
    }
    base+=position.count;
  }
}
fs.writeFileSync(output+'cycles/1000.cycle',Buffer.concat([
  Buffer.from(new Uint32Array([total,elements.length,64]).buffer),
  Buffer.from(new Float32Array([2]).buffer),Buffer.from(poses.buffer),paint,Buffer.from(new Uint16Array(elements).buffer)
]));
