import * as THREE from './vendor/three.module.js';
import {flight,hullLengthScale} from './nautilus-engine.js';
const {lerp,smoothstep,clamp}=THREE.MathUtils;
const V=(...p)=>new THREE.Vector3(...p);
const up=V(0,1,0);
const ease=(from,to,t)=>smoothstep(t,from,to);

// Borrow the live hull (including its selected paint), never clone the vehicle.
export function createPaintingLaunch({renderer,camera,vehicle}) {
  const {ship,boarding,updateLandingGear,setCockpitHull,setUnderway}=vehicle;
  const lights=new THREE.Group();
  const key=new THREE.DirectionalLight(0xffefd5,3.4);
  key.position.set(-8,14,6);
  const rim=new THREE.DirectionalLight(0xa3dfff,2.3);
  rim.position.set(4,5,-9);
  lights.add(key,rim,new THREE.HemisphereLight(0xfffaff,0x908178,2.1));
  let original,airborne;
  const cabin=vehicle.cabin,eyePoint=V(),aim=V(),local=new THREE.Matrix4();
  let cabinHome;
  function detachCabin(){
    if(!cabinHome)return;
    cabin.removeFromParent();
    cabinHome.parent?.add(cabin);
    cabinHome.matrix.decompose(cabin.position,cabin.quaternion,cabin.scale);
    cabin.visible=cabinHome.visible;
    cabinHome=null;
  }
  function attach(scene,flying){
    if(!original) {
      original={parent:ship.parent,position:ship.position.clone(),rotation:ship.quaternion.clone(),
        scale:ship.scale.clone(),visible:ship.visible,children:[]};
      ship.traverse(o=>original.children.push([o,o.visible]));
      setCockpitHull(false);
    }
    if(ship.parent!==scene)scene.add(ship,lights);
    ship.visible=true;
    if(airborne!==flying) {
      airborne=flying;
      setUnderway(flying);
      boarding.setDeployed(false);
      boarding.update(Infinity);
      if(!flying)updateLandingGear(true,Infinity);
    }
  }
  function restore(){
    detachCabin();
    if(!original)return;
    lights.removeFromParent();
    ship.removeFromParent();
    original.parent?.add(ship);
    ship.visible=original.visible;
    ship.position.copy(original.position);
    ship.quaternion.copy(original.rotation);
    ship.scale.copy(original.scale);
    vehicle.restoreFlight();
    for(const [obj,visible] of original.children)obj.visible=visible;
    ship.updateMatrixWorld(true);
    original=null;
    airborne=undefined;
  }
  const point=V(),heading=V(),side=V(),above=V(),basis=new THREE.Matrix4();
  function fly(scene,t,reach,manual=false,overflight=false,constrain) {
    const lens=vehicle.lens();
    if(lens==='free'){restore();return;}
    if(lens!=='cockpit')detachCabin();
    attach(scene,true);
    updateLandingGear(false,Infinity);
    camera.updateMatrixWorld(true);
    if(lens==='cockpit'){
      ship.visible=false;
      if(!cabinHome){
        cabin.updateMatrix();
        cabinHome={parent:cabin.parent,matrix:cabin.matrix.clone(),visible:cabin.visible};
      }
      if(cabin.parent!==scene)scene.add(cabin);
      cabin.visible=true;
      // Align the existing cockpit eye and window axis with the art camera.
      eyePoint.set(.34,.90,-.31);
      local.lookAt(eyePoint,aim.set(.97,.70,-.14),up);
      cabin.quaternion.setFromRotationMatrix(local).invert().premultiply(camera.quaternion);
      cabin.scale.setScalar(Math.max(.3,reach*.18));
      cabin.position.copy(camera.position).sub(eyePoint.multiplyScalar(cabin.scale.x).applyQuaternion(cabin.quaternion));
      return;
    }
    const enter=1;
    const drift=manual?0:Math.sin(t*2*Math.PI);
    const leave=0;
    const half=1/camera.projectionMatrix.elements[5];
    const narrow=Math.min(1,camera.aspect);
    const range=reach*(manual ? .24 : lerp(.12,.41,enter)+.11*drift+(overflight ? .78 : .34)*leave);
    // Follow a banked course ahead of the moving camera in world space.
    // Start below the frame, then recede toward the far side of the landmark.
    const u=manual?0:-.25*drift+.18*leave;
    const v=manual?-.44:lerp(-1.55,-.36,enter)+.11*Math.sin(t*11)+.71*leave;
    point.set((u+camera.projectionMatrix.elements[8])*camera.aspect*half*range,
      (v+camera.projectionMatrix.elements[9])*half*range,-range);
    ship.position.copy(point.applyMatrix4(camera.matrixWorld));
    const scale=reach*half*narrow*(manual ? .025 : .037)*Math.sqrt(flight.size);
    if(constrain) constrain(ship.position,scale*3.8+.09);
    ship.scale.set(hullLengthScale,1,1).multiplyScalar(scale);
    const turn=overflight ? ease(.42,.63,t)*(1-ease(.76,.93,t)) : 0;
    heading.set(manual?0:lerp(-.48*Math.sin(t*7+.4),1.9,turn),.24*(1-enter)+.05+.21*leave,-1)
      .normalize().applyQuaternion(camera.quaternion);
    side.crossVectors(heading,up).normalize();
    above.crossVectors(side,heading).normalize();
    ship.quaternion.setFromRotationMatrix(basis.makeBasis(heading,above,side));
    ship.rotateX(-drift*.24);
  }
  return {fly,restore,close:restore};
}
