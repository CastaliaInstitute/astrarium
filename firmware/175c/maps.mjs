// Project vertices of the actual viewer models onto a north-up site plan.
import {readFileSync,writeFileSync} from 'node:fs';
import {MeshoptDecoder} from '../../parent-pwa/vendor/meshopt-decoder-1.3.0.js';
await MeshoptDecoder.ready;
let maps=[];
for(const model of ['pisa-395','borobudur-592','machu-274','tikal-64']){
 const glb=readFileSync(new URL('../../parent-pwa/heritage/story/'+model+'.glb',import.meta.url));
 const len=glb.readUInt32LE(12),doc=JSON.parse(glb.subarray(20,20+len)),bin=glb.subarray(28+len);
 const vertices=[];
 for(const node of doc.nodes){
  if(node.mesh===undefined)continue;
  for(const p of doc.meshes[node.mesh].primitives){
   const a=doc.accessors[p.attributes.POSITION],v=doc.bufferViews[a.bufferView];
   const ext=v.extensions.EXT_meshopt_compression,buf=Buffer.alloc(v.byteLength);
   MeshoptDecoder.decodeGltfBuffer(buf,ext.count,ext.byteStride,bin.subarray(ext.byteOffset||0,(ext.byteOffset||0)+ext.byteLength),ext.mode,ext.filter);
   if(a.componentType!==5123)throw Error('unexpected vertex format');
   for(let i=0;i<a.count;i++){
    const base=(a.byteOffset||0)+i*ext.byteStride;
    vertices.push([0,2].map(j=>buf.readUInt16LE(base+j*2)*node.scale[j]+node.translation[j]));
   }
  }
 }
 const bounds=[0,1].map(j=>vertices.reduce(([lo,hi],p)=>[Math.min(lo,p[j]),Math.max(hi,p[j])],[Infinity,-Infinity]));
 const span=Math.max(...bounds.map(([lo,hi])=>hi-lo));
 console.log(model,span);
 const map=Buffer.alloc(220*220*2);
 for(let i=0;i<220*220;i++)map.writeUInt16LE(0x0864,2*i);
 for(const point of vertices){
  const [x,z]=point.map((v,j)=>Math.round(110+144*(v-(bounds[j][0]+bounds[j][1])/2)/span));
  map.writeUInt16LE(0x76ba,2*(x+220*z));
 }
 maps.push(map);
}
writeFileSync(new URL('main/maps.bin',import.meta.url),Buffer.concat(maps));
