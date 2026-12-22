// Build native geometry from the simulator's own interpretive cave routes.
// Pass the website's unesco/nautilus/inspect directory as the argument.
import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
// npm install meshoptimizer@0.24.0 before rebuilding.
const {MeshoptSimplifier:S}=createRequire(import.meta.url)('meshoptimizer');
await S.ready;
import * as T from '../../parent-pwa/vendor/three.module.js';
const base=process.argv[2];
const modules={};
for(const name of ['cave-build','mammoth','carlsbad']){
 let code=fs.readFileSync(path.join(base,name+'.js'),'utf8')
  .replaceAll('/lcars/vendor/three.module.js',new URL('../../parent-pwa/vendor/three.module.js',import.meta.url).href)
  .replace(/import \{createNautilusEscort\} .+;/,'const createNautilusEscort=()=>null;')
  .replace(/'\.\/(mammoth|cave-build)\.js[^']*'/g,(_,id)=>"'"+modules[id]+"'");
 // Ring vertices 0 and 80 describe one floor/wall joint. They must use
 // identical displacement even though they carry different texture coordinates.
 if(name==='mammoth')code=code.replace('grit(lateral,s)*(floor?.4:1)', 'grit(lateral,s)*((floor||k===80)?.4:1)');
 if(name==='mammoth')code=code.replace('const science=document.getElementById',`
   scene.userData.lamps=markers.map(mark=>{
     const p=mark.p.clone().lerp(section(mark.s).p,.32);
     p.y+=1.4;
     return {p,power:40};
   });
   const science=document.getElementById`);
 if(name==='carlsbad')code=code.replace('const notes=document.getElementById','scene.userData.lamps=bulbs;const notes=document.getElementById');
 modules[name]='data:text/javascript;base64,'+Buffer.from(code).toString('base64');
}
global.document={getElementById:()=>null};
for(const name of ['mammoth','carlsbad']){
 const m=await import(modules[name]);
 const gen=(m.createMammoth||m.createCarlsbad)(null);
 let result;do{result=gen.next()}while(!result.done);
 const scene=result.value.scene;
 scene.updateMatrixWorld();
 const lamps=scene.userData.lamps;
 if(!lamps?.length)throw Error('Missing route lamps');
 const l=new T.Vector3();
 function spill(point,normal){
   let value=0;
   for(const lamp of lamps){
     const d=l.subVectors(lamp.p,point).lengthSq();
     if(d>900)continue;
     const inv=1/Math.sqrt(6+d);
     value+=(lamp.power*(name==='carlsbad'?.52:1))*(.27+.73*Math.abs(normal.dot(l))*inv)*inv*inv*(1-T.MathUtils.smoothstep(d,324,900));
   }
   return Math.min(.95,value);
 }
 let cell;
 const cells=new Map(),cache=new Map();
 let vertices=[];const point=new T.Vector3(),normal=new T.Vector3(),color=new T.Color(),instance=new T.Color();
 const world=new T.Matrix4(),mat=new T.Matrix4(),nm=new T.Matrix3();
 scene.traverseVisible(o=>{
   if(!o.isMesh)return;
   const outside=name==='mammoth' && o.parent!==scene;
   let g=o.geometry;
   // The entrance canopy uses thousands of instanced small crowns and twigs.
   // Preserve their dimensions and placements using fewer faces per instance.
   if(outside && o.isInstancedMesh && g.type==='DodecahedronGeometry')g=new T.OctahedronGeometry(.5);
   if(outside && o.isInstancedMesh && g.type==='CylinderGeometry' && o.count>1000)
      g=new T.CylinderGeometry(.29,.5,1,3,1,true).rotateX(Math.PI/2);
   const calcite=name==='carlsbad' && o.isInstancedMesh && g.type==='CylinderGeometry';
   // The approach looks down the forested ravine. Batch nearby canopy and
   // trunk instances together, keeping each tree part in one draw range.
   const woodland=outside && o.isInstancedMesh && ['OctahedronGeometry','CylinderGeometry'].includes(g.type);
   const solid=calcite || woodland || ['SphereGeometry','BoxGeometry','DodecahedronGeometry','OctahedronGeometry'].includes(g.type);
   const a=g.attributes;
   if(o.name==='Historic Route limestone'){
     const pos=a.position.array;
     let joints=0;
     for(let start=0;start<pos.length;start+=81*3){
       for(let axis=0;axis<3;axis++){
         if(pos[start+axis]!==pos[start+240+axis])throw Error('Open cave seam at '+start);
       }
       joints++;
     }
     console.log('Closed floor/wall joints:',joints);
   }
   let tri=cache.get(g);
   if(!tri){
     const count=g.index?.count||a.position.count;
     tri=g.index?Uint32Array.from(g.index.array):Uint32Array.from({length:count},(_,i)=>i);
     if(count>1200 || o.isInstancedMesh){
       if(outside && !g.index && count===2800*9*6){
         // Three compound leaves per plant along the approach.
         tri=tri.filter(j=>Math.floor(j/6)%3===0);
       }
       const welded=new Map();
       for(let i=0;i<tri.length;i++){
         const j=tri[i],sig=point.fromBufferAttribute(a.position,j).toArray().map(x=>Math.round(x*1e5)).join(',');
         if(!welded.has(sig))welded.set(sig,j);
         tri[i]=welded.get(sig);
       }
       // Preserve fluting on large domes and silhouettes on hanging calcite.
       const keep=calcite?(count>3000?1350:count>600?210:count>200?102:54):o.isInstancedMesh?Math.min(60,Math.max(24,count*.16)):count*.30;
       const [reduced]=S.simplify(tri,a.position.array,3,Math.min(tri.length,3*Math.floor(keep/3)),calcite?(count>3000?.012:.12):o.isInstancedMesh?.55:outside?.004:.00055,o.isInstancedMesh?[]:['LockBorder']);
       if(reduced.length)tri=reduced;
     }
     cache.set(g,tri);
   }
   // Simplify each prototype in its own unit space. Simplifying an entire
   // room at once can erase small needles or fuse adjacent silhouettes.
   const distant=calcite?S.simplify(tri,a.position.array,3,
     tri.length>600?360:tri.length>120?60:tri.length>60?30:18,.45,[])[0]:null;
   for(let k=0;k<o.count;k++){
     world.copy(o.matrixWorld);
     instance.set(0xffffff);
     if(o.isInstancedMesh){
       o.getMatrixAt(k,mat);world.multiply(mat);
       if(o.instanceColor)o.getColorAt(k,instance);
     }
     nm.getNormalMatrix(world);
     const reverse=solid && world.determinant()<0;
     const remap=new Map();
     for(let i=0;i<tri.length;i++){
       const j=tri[reverse && i%3 ? i+(i%3===1?1:-1) : i];
       let vi=remap.get(j);
       if(vi===undefined){
         point.fromBufferAttribute(a.position,j).applyMatrix4(world);
         if(a.normal)normal.fromBufferAttribute(a.normal,j).applyNormalMatrix(nm);else normal.set(0,1,0);
         color.copy(o.material.color).multiply(instance);
         if(a.color)color.multiply(new T.Color().fromBufferAttribute(a.color,j));
         color.convertLinearToSRGB();
         vi=vertices.length/10;
         vertices.push(...point.toArray(),...normal.toArray(),...color.toArray(),o.material.isMeshBasicMaterial?1:spill(point,normal));
         remap.set(j,vi);
       }
       if(i%3===0 && (!(calcite || woodland) || i===0)){
         // Keep the passage shell separate from scattered instances. A large
         // wall triangle should not enlarge the bounds of all nearby formations.
         const size=woodland?16:outside?12:o.isInstancedMesh?12:18;
         const cellKey=(calcite?'calcite':solid?'s':'d')+size+':'+[0,1,2].map(c=>Math.floor(vertices[vi*10+c]/size)).join(',');
         if(!cells.has(cellKey))cells.set(cellKey,[]);
         cell=cells.get(cellKey);cell.solid=solid;
       }
       cell.push(vi);
     }
     if(calcite){
       cell.coarse??=[];
       for(let i=0;i<distant.length;i++){
         const j=reverse && i%3 ? i+(i%3===1?1:-1) : i;
         cell.coarse.push(remap.get(distant[j]));
       }
     }
   }
 });
 // On a tiled GPU a draw spanning distant vertex indices can run the
 // vertex shader over the whole interval. Give every cell a compact range.
 const old=vertices;vertices=[];
 for(const list of cells.values()){
   // Preserve shared edges between neighbouring cells. Compact the far
   // vertices first so the GPU need not transform the fine-only vertices.
   const source=[...new Set(list)],local=new Map(source.map((v,i)=>[v,i]));
   const xyz=Float32Array.from(source.flatMap(j=>old.slice(j*10,j*10+3)));
   const indices=Uint32Array.from(list,j=>local.get(j));
   const [low]=list.coarse?[Uint32Array.from(list.coarse,j=>local.get(j))]:S.simplify(indices,xyz,3,Math.floor(indices.length*.065)*3,.016,['LockBorder']);
   const remap=new Map();
   function put(i){
     if(!remap.has(i)){
       remap.set(i,vertices.length/10);
       for(let j=0;j<10;j++)vertices.push(old[source[i]*10+j]);
     }
     return remap.get(i);
   }
   list.far=low.length && low.length<indices.length*.88?low.map(put):[];
   for(let i=0;i<list.length;i++)list[i]=put(indices[i]);
   list.base=vertices.length/10-remap.size;
   if(remap.size>65535)throw Error('Cell exceeds unsigned short index range');
 }
 const nv=vertices.length/10,ni=[...cells.values()].reduce((n,a)=>n+a.length+a.far.length,0);
 const out=Buffer.alloc(12+36*cells.size+nv*20+ni*2);
 let off=0;
 function int(v){out.writeUInt32LE(v,off);off+=4}
 function float(v){if(!Number.isFinite(v))throw Error('invalid vertex');out.writeFloatLE(v,off);off+=4}
 int(nv);int(ni);int(cells.size);
 let page=0;
 for(const list of cells.values()){
   int(list.length);int(list.far.length);
   for(const vi of list)if(vi-page>=65536){page=list.base;break}
   list.page=page;int(page+(list.solid?0x80000000:0));
   const box=new T.Box3();
   for(const vi of list)box.expandByPoint(point.fromArray(vertices,vi*10));
   box.getCenter(point).toArray().forEach(float);box.getSize(point).multiplyScalar(.5).toArray().forEach(float);
 }
 for(let i=0;i<vertices.length;i+=10){
   for(let j=0;j<3;j++)float(vertices[i+j]);
   for(let j=3;j<6;j++)out.writeInt8(Math.round(vertices[i+j]*127),off++);
   out[off++]=0;
   for(let j=6;j<10;j++)out[off++]=Math.round(255*T.MathUtils.clamp(vertices[i+j],0,1));
 }
 for(const list of cells.values()){
   for(const tris of [list,list.far])for(const vi of tris){
     out.writeUInt16LE(vi-list.page,off);off+=2;
   }
 }
 if(off!==out.length)throw Error('Incorrect buffer length');
 console.log(name,nv,ni/3,cells.size,out.length);
 fs.writeFileSync('src/main/assets/'+name+'.cave',out);
 if(name==='mammoth'){
   const tex=m.limestone();let next;do{next=tex.next()}while(!next.done);
   const pixels=next.value.image.data;
   // Fold the fixed mineral tint into a half-bandwidth repeating texture.
   const packed=Buffer.alloc(512*512*2);
   for(let i=0;i<pixels.length;i+=4){
     const shade=j=>Math.min(1,(.34+.91*pixels[i+j]/255)/1.25);
     packed.writeUInt16LE((Math.round(shade(0)*31)<<11)|(Math.round(shade(1)*63)<<5)|Math.round(shade(2)*31),i/2);
   }
   fs.writeFileSync('src/main/assets/limestone.rgb565',packed);
 }
}
