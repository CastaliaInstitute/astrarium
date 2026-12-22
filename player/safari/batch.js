// Static meshes share one draw per geometry and material in each local space.
function batchStatic(root) {
  root.updateWorldMatrix(true,true);
  const inverse=root.matrixWorld.clone().invert();
  const groups=new Map();
  root.traverseVisible(node=>{
    if(!node.isMesh || node.isInstancedMesh || node.isSkinnedMesh ||
       node.material.transparent || !node.material.isMeshLambertMaterial)return;
    for(let parent=node.parent;parent!==root;parent=parent.parent){
      if(parent.name.endsWith('gate leaf')||parent.name==='Retractable landing gear')return;
    }
    const key=node.geometry.id+':'+node.material.id;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(node);
  });
  for(const group of groups.values()){
    if(group.length<3)continue;
    const {geometry,material}=group[0];
    const batch=new THREE.InstancedMesh(geometry,material,group.length);
    group.forEach((node,index)=>{
      batch.setMatrixAt(index,new THREE.Matrix4().multiplyMatrices(inverse,node.matrixWorld));
      node.removeFromParent();
    });
    batch.computeBoundingSphere();
    root.add(batch);
  }
}
batchStatic(island);
batchStatic(fleet.ship);
batchStatic(scene.getObjectByName('Saurian Safari front gate'));

// Keep the full mesh for animal picking. Render only visible terrain tiles.
const groundMesh=island.getObjectByName('Island terrain');
groundMesh.visible=false;
if(!window.NautilusGL){
const groundGeometry=groundMesh.geometry;
const tileWidth=20;
const vertex=new THREE.Vector3();
const lightDirection=sunOffset.clone().normalize();
const tint=new THREE.Color();
const attributes=groundGeometry.attributes;
for(let i=0;i<attributes.position.count;i++){
  vertex.fromBufferAttribute(attributes.normal,i);
  const light=.48+.95*Math.max(0,vertex.dot(lightDirection));
  tint.fromBufferAttribute(attributes.color,i).multiplyScalar(light);
  attributes.color.setXYZ(i,tint.r,tint.g,tint.b);
}
const landMaterial=new THREE.MeshBasicMaterial({vertexColors:true});
for(let row=0;row<terrainSegments;row+=tileWidth){
  for(let col=0;col<terrainSegments;col+=tileWidth){
    const tile=new THREE.BufferGeometry();
    tile.setAttribute('position',attributes.position);
    tile.setAttribute('color',attributes.color);
    const indices=[];
    const bounds=new THREE.Box3();
    for(let z=row;z<Math.min(row+tileWidth,terrainSegments);z++){
      const first=(z*terrainSegments+col)*6;
      const end=first+Math.min(tileWidth,terrainSegments-col)*6;
      for(let i=first;i<end;i++){
        const index=groundGeometry.index.getX(i);
        indices.push(index);
        bounds.expandByPoint(vertex.fromBufferAttribute(attributes.position,index));
      }
    }
    tile.setIndex(indices);
    tile.boundingSphere=bounds.getBoundingSphere(new THREE.Sphere());
    island.add(new THREE.Mesh(tile,landMaterial));
  }
}
}
const gateRoot=scene.getObjectByName('Saurian Safari front gate');
const distantScenery=[];
island.traverse(node=>{
  if(!node.isInstancedMesh)return;
  node.computeBoundingSphere();
  const sphere=node.boundingSphere.clone().applyMatrix4(node.matrixWorld);
  if(sphere.radius<300)distantScenery.push({node,sphere});
});
function updateProjectorVisibility(){
  gateRoot.visible=gateRoot.position.distanceToSquared(camera.position)<350*350;
  for(const {node,sphere} of distantScenery){
    node.visible=camera.position.distanceToSquared(sphere.center)<(225+sphere.radius)**2;
  }
}
