import * as T from '../../parent-pwa/vendor/three.module.js';
import fs from 'node:fs';

// Each range stores a triangle count and an axis-aligned box for native culling.
// Positions stay full precision. Colors use normalized bytes.
function writeMesh(file,vertices,indices,ranges){
  const count=vertices.length/6;

  const header=Buffer.alloc(12+ranges.length*28);
  header.writeUInt32LE(count,0);
  header.writeUInt32LE(indices.length,4);
  header.writeUInt32LE(ranges.length,8);
  let first=0;
  ranges.forEach((end,i)=>{
    const offset=12+i*28;
    header.writeUInt32LE(end-first,offset);
    const box=new T.Box3(),point=new T.Vector3();
    for(let n=first;n<end;n++)box.expandByPoint(point.fromArray(vertices,indices[n]*6));
    const bounds=[...box.getCenter(point).toArray(),...box.getSize(point).multiplyScalar(.5).toArray()];
    bounds.forEach((v,j)=>header.writeFloatLE(v,offset+4+j*4));
    first=end;
  });
  const packed=Buffer.alloc(count*16);
  for(let i=0;i<count;i++){
    for(let j=0;j<3;j++){
      packed.writeFloatLE(vertices[6*i+j],16*i+4*j);
      packed[16*i+12+j]=Math.round(255*T.MathUtils.clamp(vertices[6*i+3+j],0,1));
    }
    packed[16*i+15]=255;
  }
  // Weld only byte-identical GPU vertices, preserving seams and baked shading.
  const unique=new Map(),remap=new Uint32Array(count);
  for(let i=0;i<count;i++){
    const offset=i*16;
    const key=packed.toString('latin1',offset,offset+16);
    if(!unique.has(key)){
      packed.copy(packed,unique.size*16,offset,offset+16);
      unique.set(key,unique.size);
    }
    remap[i]=unique.get(key);
  }
  header.writeUInt32LE(unique.size,0);
  for(let i=0;i<indices.length;i++)indices[i]=remap[indices[i]];
  const elements=unique.size<=65535?new Uint16Array(indices):new Uint32Array(indices);
  fs.writeFileSync(file,Buffer.concat([header,packed.subarray(0,unique.size*16),Buffer.from(elements.buffer)]));
}

export function saveMesh(root,file){
  const vertices=[],indices=[],ranges=[];
  const point=new T.Vector3(),normal=new T.Vector3(),color=new T.Color();
  const sun=new T.Vector3(-.55,.78,.32).normalize();
  const instanceColor=new T.Color();
  const instance=new T.Matrix4(),world=new T.Matrix4(),normals=new T.Matrix3();
  root.updateMatrixWorld(true);
  root.traverseVisible(mesh=>{
    if(!mesh.isMesh||mesh.userData.interiorOnly)return;
    const {geometry,material}=mesh;
    const attrs=geometry.attributes;
    const paint=Array.isArray(material)?material[0]:material;
    for(let k=0;k<(mesh.isInstancedMesh?mesh.count:1);k++){
      world.copy(mesh.matrixWorld);
      if(mesh.isInstancedMesh){
        mesh.getMatrixAt(k,instance);
        if(mesh.instanceColor)mesh.getColorAt(k,instanceColor);
        world.multiply(instance);
      }
      normals.getNormalMatrix(world);
      const offset=vertices.length/6;
      for(let i=0;i<attrs.position.count;i++){
        point.fromBufferAttribute(attrs.position,i).applyMatrix4(world);
        normal.fromBufferAttribute(attrs.normal,i).applyNormalMatrix(normals);
        color.copy(paint.color);
        if(mesh.instanceColor)color.multiply(instanceColor);
        if(attrs.color)color.multiply(new T.Color().fromBufferAttribute(attrs.color,i));
        color.multiplyScalar(.52+.72*Math.max(0,normal.dot(sun))).convertLinearToSRGB();
        vertices.push(point.x,point.y,point.z,color.r,color.g,color.b);
      }
      if(geometry.userData.tileWidth){
        const {widthSegments,heightSegments}=geometry.parameters;
        const step=geometry.userData.tileWidth;
        for(let z=0;z<heightSegments;z+=step){
          for(let x=0;x<widthSegments;x+=step){
            for(let row=z;row<Math.min(z+step,heightSegments);row++){
              const first=(row*widthSegments+x)*6;
              const end=first+Math.min(step,widthSegments-x)*6;
              for(let i=first;i<end;i++)indices.push(offset+geometry.index.getX(i));
            }
            ranges.push(indices.length);
          }
        }
        continue;
      }
      const count=geometry.index?.count??attrs.position.count;
      for(let i=0;i<count;i++)indices.push(offset+(geometry.index?geometry.index.getX(i):i));
    }
    if(mesh.userData.endRange)ranges.push(indices.length);
  });
  if(ranges.at(-1)!==indices.length)ranges.push(indices.length);
  writeMesh(file,vertices,indices,ranges);
}
