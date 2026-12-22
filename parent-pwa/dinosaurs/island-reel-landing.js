import { CatmullRomCurve3, MathUtils, Object3D, PerspectiveCamera, Vector3 } from '../vendor/three.module.js';
import { reelGroundHeight } from './island-reel-walk.js';

import { islandFootprintScale } from './island-continuous-flight.js';

// Stretch the coastal leg only. Keep final descent and door timing unchanged.
const arrival=Math.round(36*islandFootprintScale/1.28), doorsStart=arrival+6.05;
export const landingDuration=arrival+10;
export const touchdownTime=arrival+5.4;
export const landingRideHeight=1.16*2.05;
const wheelDrop=landingRideHeight/2.05;

function interpolate(out,a,b,va,vb,t,duration){
  const u=MathUtils.clamp(t/duration,0,1), u2=u*u, u3=u2*u;
  return out.copy(a).multiplyScalar(2*u3-3*u2+1)
    .addScaledVector(va,(u3-2*u2+u)*duration)
    .addScaledVector(b,3*u2-2*u3)
    .addScaledVector(vb,(u3-u2)*duration);
}

export function makeGateLanding(gate, approach, start, footprint) {
  const camera=new PerspectiveCamera(), ship=new Object3D();
  approach(start-.08,camera,ship);
  const previousShip=ship.position.clone();
  const previousCamera=camera.position.clone();
  approach(start,camera,ship);
  const initial=ship.position.clone();
  const initialRotation=ship.rotation.clone();
  const initialOffset=camera.position.clone().sub(initial);
  const initialVelocity=initial.clone().sub(previousShip).multiplyScalar(1/.08);
  const offsetVelocity=camera.position.clone().sub(previousCamera).multiplyScalar(1/.08).sub(initialVelocity);
  const initialAim=camera.getWorldDirection(new Vector3()).multiplyScalar(initialOffset.length()+12).add(initialOffset);
  const touchdownPoint=new Vector3(gate.x+19,gate.y+landingRideHeight,gate.z);
  const entry=new Vector3(gate.x+63,gate.y+23,gate.z);
  const coastPoint=(x,y,z)=>new Vector3(x*footprint/1.28,y,z*footprint/1.28);
  const coast=new CatmullRomCurve3([
    initial,initial.clone().addScaledVector(initialVelocity,2.2),
    coastPoint(65,initial.y-7,-441),
    coastPoint(201,initial.y-40,-506),
    coastPoint(358,gate.y+151,-485),
    coastPoint(466,gate.y+104,-413),
    coastPoint(476,gate.y+78,-337),
    new Vector3(417*footprint/1.28,gate.y+56,gate.z+4),
    new Vector3(gate.x+91,gate.y+34,gate.z),entry,
  ]);
  coast.arcLengthDivisions=1200;
  const span=coast.getLength();
  const entryVelocity=coast.getTangentAt(1).multiplyScalar(14.8);
  const startRate=initialVelocity.length()*arrival/span;
  const endRate=entryVelocity.length()*arrival/span;
  const still=new Vector3();
  const offset=new Vector3(), target=new Vector3(), future=new Vector3(), velocity=new Vector3();
  const chase=new Vector3(), aimOffset=new Vector3();
  const ground=(x,z)=>reelGroundHeight(x/footprint,z/footprint);
  function path(out,time){
    if(time<=arrival){
      const u=MathUtils.clamp(time/arrival,0,1);
      const progress=u*u*(3-2*u)+u*(1-u)*((1-u)*startRate-u*endRate);
      return coast.getPointAt(progress,out);
    }
    return interpolate(out,entry,touchdownPoint,entryVelocity,still,time-arrival,touchdownTime-arrival);
  }
  const pose=(time, view, craft)=>{
    const t=time-start;
    path(craft.position,t);
    path(future,t+.08);
    velocity.subVectors(future,craft.position);
    const level=MathUtils.smoothstep(t,arrival-2,touchdownTime);
    const direction=velocity.lengthSq()>.00001?Math.atan2(-velocity.z,velocity.x):Math.PI;
    const angle=initialRotation.y+Math.atan2(Math.sin(direction-initialRotation.y),Math.cos(direction-initialRotation.y))*
      MathUtils.smoothstep(t,0,2);
    const pitch=MathUtils.clamp(velocity.y*.16,-.09,.09);
    craft.rotation.set(MathUtils.lerp(initialRotation.x,pitch,MathUtils.smoothstep(t,0,2))*(1-level),
      angle,initialRotation.z*(1-MathUtils.smoothstep(t,0,4)),'YXZ');
    const facingX=Math.cos(angle), facingZ=-Math.sin(angle);
    chase.set(-facingX*27+facingZ*4.1,8.4,-facingZ*27-facingX*4.1);
    const blend=MathUtils.smoothstep(t,0,5);
    offset.copy(initialOffset).addScaledVector(offsetVelocity,t*(1-blend)).lerp(chase,blend);
    view.position.copy(craft.position).add(offset);
    view.position.y=Math.max(view.position.y,ground(view.position.x,view.position.z)+3.4);
    aimOffset.set(facingX*10,3.5,facingZ*10);
    target.copy(initialAim).lerp(aimOffset,MathUtils.smoothstep(t,0,8)).add(craft.position);
    view.lookAt(target);
    gate.pose(time,MathUtils.smoothstep(t,doorsStart,arrival+9.2));
    return MathUtils.smoothstep(t,arrival-2.6,arrival);
  };
  pose.position=(time,out)=>path(out,time-start);
  return pose;
}

export function deployLandingGear(fleet, extension) {
  fleet.updateLandingGear(false);
  if(extension>0)fleet.updateLandingGear(true,.85*extension,()=>-wheelDrop);
}
