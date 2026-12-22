import { Vector3 } from '../vendor/three.module.js';

// Shape loose skin around the joints in the bind pose. The existing skin
// weights carry the folds as the neck and legs flex during the walk.
export async function sculptSauropod(body, size, cacheKey) {
  const point=new Vector3(), bindPosition=new Vector3(), normal=new Vector3();
  const axis=new Vector3(), crossSection=new Vector3(), gradient=new Vector3();
  const joints=[
    ['neck_base','neck_lower',.071,.040,.0052],
    ['neck_lower','neck_middle',.044,.017,.0022],
    ['fore_left_lower','fore_left_foot',.043,.026,.0037],
    ['fore_right_lower','fore_right_foot',.043,.026,.0037],
    ['hind_left_lower','hind_left_foot',.046,.025,.0037],
    ['hind_right_lower','hind_right_foot',.046,.025,.0037],
  ];
  body.updateWorldMatrix(true,true);
  const meshes=[];
  body.traverse(mesh=>{if(mesh.isSkinnedMesh)meshes.push(mesh);});
  for(const [index,mesh] of meshes.entries()){
    // The atlas's sauropods use this joint hierarchy and export a skinned mesh.
    const regions=joints.map(([start,end,width,period,amplitude])=>{
      const joint=mesh.skeleton.getBoneByName(start), next=mesh.skeleton.getBoneByName(end);
      if(!joint||!next)return null;
      const origin=mesh.worldToLocal(joint.getWorldPosition(new Vector3()));
      const direction=mesh.worldToLocal(next.getWorldPosition(new Vector3())).sub(origin).normalize();
      return {origin,direction,width:width*size,period:period*size,amplitude:amplitude*size};
    }).filter(Boolean);
    if(regions.length!==joints.length)continue;
    const {position,normal: normals}=mesh.geometry.attributes;
    const key=cacheKey && JSON.stringify([cacheKey,index,size,position.count]);
    const saved=key && folds.get(key);
    if(saved){
      folds.delete(key);
      folds.set(key,saved);
      position.array.set(saved.positions);
      normals.array.set(saved.normals);
      position.needsUpdate=normals.needsUpdate=true;
      continue;
    }
    const skinField=p=>{
      let height=0;
      for(const {origin,direction,width,period,amplitude} of regions){
        axis.subVectors(p,origin);
        const along=axis.dot(direction);
        if(Math.abs(along)>width*2.4)continue;
        crossSection.copy(axis).addScaledVector(direction,-along);
        const radial=crossSection.length()/width;
        const envelope=Math.exp(-1.7*(along/width)**2-.26*radial**2);
        const phase=along/period+crossSection.z/width*.29+crossSection.y/width*.19;
        const wave=.5+.5*Math.cos(phase*2*Math.PI);
        height+=amplitude*envelope*(wave**3-.32);
      }
      return height;
    };
    const step=size*.0007;
    let start=performance.now();
    for(let i=0;i<position.count;i++){
      // Let the flight render while a newly loaded animal is still off scene.
      if(cacheKey && i%128===0 && performance.now()-start>=3){
        if(globalThis.scheduler?.yield)await globalThis.scheduler.yield();
        else await new Promise(resolve=>setTimeout(resolve,0));
        start=performance.now();
      }
      bindPosition.fromBufferAttribute(position,i);
      normal.fromBufferAttribute(normals,i);
      const height=skinField(bindPosition);
      for(let dim=0;dim<3;dim++){
        const component=bindPosition.getComponent(dim);
        const upper=skinField(point.copy(bindPosition).setComponent(dim,component+step));
        const lower=skinField(point.copy(bindPosition).setComponent(dim,component-step));
        gradient.setComponent(dim,(upper-lower)/(2*step));
      }
      point.copy(bindPosition).addScaledVector(normal,height);
      position.setXYZ(i,point.x,point.y,point.z);
      gradient.addScaledVector(normal,-gradient.dot(normal));
      normal.sub(gradient).normalize();
      normals.setXYZ(i,normal.x,normal.y,normal.z);
    }
    position.needsUpdate=true;
    normals.needsUpdate=true;
    const bytes=position.array.byteLength+normals.array.byteLength;
    if(key && bytes<=limit && !folds.has(key)){
      while(used+bytes>limit){
        const oldest=folds.keys().next().value;
        used-=folds.get(oldest).bytes;
        folds.delete(oldest);
      }
      folds.set(key,{positions:position.array.slice(),normals:normals.array.slice(),bytes});
      used+=bytes;
    }
  }
}

// Retain only baked attributes. Retired animals can release their GPU resources.
const folds=new Map(),limit=8*1024*1024;
let used=0;
