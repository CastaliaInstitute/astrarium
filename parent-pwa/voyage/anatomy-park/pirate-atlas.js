import * as THREE from '../../vendor/three.module.js';
import { GLTFLoader } from '../../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../../vendor/meshopt-decoder-1.3.0.js';
import { createPancreasTrace, pancreasCoursePosition, pancreasProgress, pancreasRoute } from '../pancreas-route.js';
import { createPirateVessel } from './pirate-vessel.js';

const source=new URL('../assets/organs.glb?v=338',import.meta.url);
let atlas;

function cloneOrgan(reference, name, material, scene, order) {
  const root=reference.getObjectByName(name);
  if (!root) throw new Error('Pancreas landmarks unavailable.');
  root.traverse(object=>{
    if (!object.isMesh) return;
    const mesh=new THREE.Mesh(object.geometry,material);
    mesh.matrix.copy(object.matrixWorld);
    mesh.matrixAutoUpdate=false;
    mesh.renderOrder=order;
    scene.add(mesh);
  });
}

export function loadPirateAtlas() {
  atlas ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(source.href).then(({scene:organs})=>{
    organs.updateMatrixWorld(true);
    const scene=new THREE.Scene();
    scene.background=new THREE.Color(0x0d2029);
    const key=new THREE.DirectionalLight(0xffe3be,2.45);
    key.position.set(.09,.48,.12);
    const rim=new THREE.DirectionalLight(0xa8e7ff,1.35);
    rim.position.set(-.14,.32,-.15);
    scene.add(key,rim,new THREE.HemisphereLight(0xc5dafa,0x5a3432,2.15));
    cloneOrgan(organs,'VH_F_pancreas',new THREE.MeshStandardMaterial({
      color:0xc19a60,roughness:.58,transparent:true,opacity:.58,depthWrite:false
    }),scene,2);
    cloneOrgan(organs,'VH_F_duodenum',new THREE.MeshStandardMaterial({
      color:0xc47c7d,roughness:.70,transparent:true,opacity:.82,depthWrite:false
    }),scene,1);
    scene.add(createPancreasTrace());
    const {ship,billow}=createPirateVessel();
    ship.scale.setScalar(.00044);
    ship.traverse(part=>{
      if(!part.isMesh)return;
      part.renderOrder=40;
      part.material=part.material.clone();
      part.material.depthTest=false;
      part.material.depthWrite=false;
    });
    scene.add(ship);
    const marker=new THREE.Mesh(new THREE.RingGeometry(.0035,.0043,24),
      new THREE.MeshBasicMaterial({color:0x73f3ee,depthTest:false,depthWrite:false}));
    marker.renderOrder=41;
    scene.add(marker);
    const hull=new THREE.Vector3(0,0,-1);
    const tangent=new THREE.Vector3();
    const target=new THREE.Vector3(.023,.269,-.061);
    const camera=new THREE.PerspectiveCamera(35,16/9,.005,2);
    return { draw(renderer, distance, lane, time, orbit=0) {
      const u=pancreasProgress(distance);
      pancreasCoursePosition(distance,lane,ship.position);
      ship.position.y+=.0015;
      pancreasRoute.getTangentAt(u,tangent);
      ship.quaternion.setFromUnitVectors(hull,tangent);
      billow(time);
      camera.position.set(target.x+.075*Math.sin(orbit),target.y+.10,target.z+.202);
      camera.lookAt(target);
      marker.position.copy(ship.position);
      marker.quaternion.copy(camera.quaternion);
      renderer.render(scene,camera);
    }};
  }).catch(error=>{atlas=null;throw error;});
  return atlas;
}
