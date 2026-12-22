import fs from 'node:fs';
const {MeshoptDecoder:m}=await import(process.argv[2]);
await m.ready;
for(const file of process.argv.slice(3)){
 const b=fs.readFileSync(file),n=b.readUInt32LE(12),d=JSON.parse(b.subarray(20,20+n));
 const buffers=d.bufferViews.slice(0,2).map(view=>{
 const v=view.extensions.EXT_meshopt_compression,a=Buffer.alloc(v.count*v.byteStride);
 m.decodeGltfBuffer(a,v.count,v.byteStride,b.subarray(n+28+v.byteOffset,n+28+v.byteOffset+v.byteLength),v.mode,v.filter);
 return a});
 console.log(d.nodes,d.accessors[1]);
 fs.writeFileSync(file+'.raw',Buffer.concat(buffers));
 fs.writeFileSync(file+'.json',JSON.stringify(d.nodes[0]));
}
