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
    vehicle.updateGimbals(1,0,0,0);
    vehicle.restoreFlight();
    for(const [obj,visible] of original.children)obj.visible=visible;
    ship.updateMatrixWorld(true);
    original=null;
    airborne=undefined;
  }
  // The guide supplies waypoints only. Integrate thrust along the nose;
  // the camera and the engine pivots read the resulting rigid pose.
  const point=V(),heading=V(),side=V(),above=V(),basis=new THREE.Matrix4()
  const goal=V(),delta=V(),look=V(),eye=V(),steer=V()
  let velocity=0,bank=0,initialized=false
  function reset(){initialized=false;velocity=bank=0}
  function fly(scene,guide,reach,dt,throttle,turn,pitch,manual,constrain){
    const lens=vehicle.lens()
    if(lens!=='cockpit')detachCabin()
    attach(scene,true)
    updateLandingGear(false,Infinity)
    guide.getWorldDirection(look)
    const range=reach*.52
    const scale=reach*.019*Math.sqrt(flight.size)
    if(!initialized){
      heading.copy(look)
      point.copy(guide.position).addScaledVector(heading,range)
      point.y-=range*(scene.userData.levelEntry ? .16 : .32)
      initialized=true
    }
    goal.copy(guide.position).addScaledVector(look,range*1.8)
    goal.y-=range*.16
    delta.subVectors(goal,point)
    const error=delta.length()
    // Close to a waypoint, hold its tangent instead of chasing the
    // shrinking position error through a U-turn.
    delta.normalize()
    const along=Math.max(0,delta.dot(look))
    delta.lerp(look,1-THREE.MathUtils.smoothstep(error*along,0,range*.85)).normalize()
    const onCourse=delta.dot(heading)
    const steering=manual||Math.abs(turn)+Math.abs(pitch)>.01
    const rudder=steering?turn:clamp(steer.crossVectors(heading,delta).y*2,-1,1)
    const elevator=steering?pitch:clamp((delta.y-heading.y)*2,-1,1)
    const vector=vehicle.updateGimbals(dt,rudder,elevator,throttle)
    const yaw=vector.x*dt*1.45
    heading.applyAxisAngle(up,yaw)
    side.crossVectors(heading,up).normalize()
    const angle=Math.asin(clamp(heading.y,-1,1))
    const limit=steering?1.05:.54
    heading.applyAxisAngle(side,clamp(angle+vector.y*dt*1.15,-limit,limit)-angle).normalize()
    bank=lerp(bank,-vector.x*.42,1-Math.exp(-5*dt))
    const cruise=steering?reach*.85:clamp(error*along*1.25,0,reach*2.5)*clamp(.5+.5*onCourse,.1,1)
    velocity+=((throttle*cruise)-velocity)*(1-Math.exp(-dt*(throttle?2.3:6)))
    delta.copy(point)
    point.addScaledVector(heading,velocity*dt)
    if(constrain)constrain(point,scale*4+.07,delta)
    ship.position.copy(point)
    ship.scale.set(hullLengthScale,1,1).multiplyScalar(scale)
    side.crossVectors(heading,up).normalize()
    above.crossVectors(side,heading).normalize()
    ship.quaternion.setFromRotationMatrix(basis.makeBasis(heading,above,side))
    ship.rotateX(bank)
    ship.visible=lens==='follow'
    camera.near=.015;camera.far=guide.far
    camera.fov=58;camera.clearViewOffset();camera.updateProjectionMatrix()
    camera.up.copy(up)
    if(lens==='cockpit'){
      if(!cabinHome){
        cabin.updateMatrix()
        cabinHome={parent:cabin.parent,matrix:cabin.matrix.clone(),visible:cabin.visible}
      }
      if(cabin.parent!==scene)scene.add(cabin)
      cabin.visible=true
      camera.position.copy(point).addScaledVector(heading,scale*.35)
      camera.lookAt(aim.copy(camera.position).add(heading))
      local.lookAt(eyePoint.set(.34,.90,-.31),aim.set(.97,.70,-.14),up)
      cabin.quaternion.setFromRotationMatrix(local).invert().premultiply(camera.quaternion)
      cabin.scale.setScalar(Math.max(.3,reach*.18))
      cabin.position.copy(camera.position).sub(eyePoint.multiplyScalar(cabin.scale.x).applyQuaternion(cabin.quaternion))
    }else{
      const distance=range/Math.min(1,camera.aspect)
      eye.copy(point).addScaledVector(heading,-distance)
        .addScaledVector(up,distance*(scene.userData.chaseLift??.32))
        .addScaledVector(side,distance*(scene.userData.chaseSide||0))
      if(constrain)constrain(eye,.12,point)
      camera.position.copy(eye)
      camera.lookAt(aim.copy(point).addScaledVector(heading,distance*.85).addScaledVector(up,distance*.05))
    }
    camera.updateMatrixWorld(true)
    return velocity
  }
  return {fly,reset,restore,close:restore}
}
