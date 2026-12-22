// npm install meshoptimizer@0.24.0, then node export-survey.cjs path/to/inspect/surfaces
// Open Heritage 3D Taos and Spruce Tree House scans. Keep quantized positions for the live node transform.
const {MeshoptDecoder:D,MeshoptSimplifier:S}=require('meshoptimizer'),fs=require('fs');
(async()=>{
 await Promise.all([D.ready,S.ready]);
 for(const [name,expected] of [['hla',339325],['south',204279],['west',142883],['spruce',456689]]){
 const src=name==='spruce'?'mesa-ledge':name==='hla'?'taos-hlauuma':'taos-pueblo-'+(name==='south'?'south':'north')+'-house';
 const file=fs.readFileSync(process.argv[2]+'/'+src+'.glb'),end=20+file.readUInt32LE(12);
 const doc=JSON.parse(file.subarray(20,end));
 const [pos,col,idx]=doc.bufferViews.map(v=>{
   const a=v.extensions.EXT_meshopt_compression,b=new Uint8Array(v.byteLength);
   D.decodeGltfBuffer(b,a.count,a.byteStride,file.subarray(end+8+a.byteOffset,end+8+a.byteOffset+a.byteLength),a.mode);
   return b;
 });
 const p=Float32Array.from(new Uint16Array(pos.buffer)),n=p.length/4;
 if(n!==expected)throw Error('Unexpected scan');
 const [tri,error]=S.simplifyWithAttributes(new Uint32Array(idx.buffer),p,4,Float32Array.from(col,x=>x/255),4,[.025,.035,.02],null,174000,.025);
 const [remap,count]=S.compactMesh(tri);
 console.log({count,triangles:tri.length/3,error});
 const buf=Buffer.alloc(40+count*16);
 buf.writeUInt32LE(count);buf.writeUInt32LE(tri.length,4);buf.writeUInt32LE(1,8);buf.writeUInt32LE(tri.length,12);
 for(let i=0;i<n;i++)if(remap[i]<count){
   const off=40+16*remap[i];
   for(let j=0;j<3;j++){
     buf.writeFloatLE(p[i*4+j],off+4*j);
     buf[off+12+j]=Math.round(255*Math.pow(col[i*4+j]/255,1/2.2));
   }
 }
 fs.writeFileSync('src/main/assets/'+name+'.mesh',Buffer.concat([buf,Buffer.from((count<=65535?Uint16Array.from(tri):tri).buffer)]));
 }
})();
