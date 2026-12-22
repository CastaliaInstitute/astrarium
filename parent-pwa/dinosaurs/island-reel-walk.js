import { Quaternion, Vector3 } from '../vendor/three.module.js';
import { clamp, landscape, mix, terrainSegments, terrainSize } from './island-geography.js';

const walks = {
  quadruped: { duty: .65, stride: .047, lift: .032, legs: [
    ['hind_right','upper','lower',0], ['fore_right','upper','lower',.60],
    ['hind_left','upper','lower',.50], ['fore_left','upper','lower',.10],
  ] },
  biped: { duty: .64, stride: .072, lift: .052, legs: [
    ['right','thigh','shin',0], ['left','thigh','shin',.50],
  ] },
};

// Interpolate the actual terrain mesh triangles, including the diagonal used
// by PlaneGeometry. Using the height function alone can leave feet above
// the rendered triangles on steep terrain.
export function reelGroundHeight(x, z, sample = landscape) {
  const step = terrainSize / terrainSegments;
  const left = Math.floor((x + terrainSize / 2) / step) * step - terrainSize / 2;
  const top = Math.floor((z + terrainSize / 2) / step) * step - terrainSize / 2;
  const u = (x-left) / step, v = (z-top) / step;
  const right = left + step, bottom = top + step;
  const b = sample(left,bottom), d = sample(right,top);
  if (u+v <= 1) return sample(left,top)*(1-u-v) + b*v + d*u;
  return sample(right,bottom)*(u+v-1) + b*(1-u) + d*(1-v);
}

const worldPoint = bone => bone.getWorldPosition(new Vector3());
const worldRotation = bone => bone.getWorldQuaternion(new Quaternion());
function setWorldRotation(bone, rotation) {
  bone.quaternion.copy(worldRotation(bone.parent).invert().multiply(rotation));
  bone.updateWorldMatrix(false,true);
}

function aimBone(bone, current, wanted) {
  const change = new Quaternion().setFromUnitVectors(current.normalize(),wanted.normalize());
  setWorldRotation(bone, change.multiply(worldRotation(bone)));
}

function ankleTarget(leg, target) {
  return worldPoint(leg.foot).add(target.clone().sub(leg.foot.localToWorld(leg.sole.clone())));
}

function solveLeg(leg, target) {
  const { upper, lower, foot, upperLength, lowerLength } = leg;
  const rotation = worldRotation(foot);
  const hip = worldPoint(upper), knee = worldPoint(lower);
  const wanted = ankleTarget(leg,target);
  const direction = wanted.clone().sub(hip);
  const reach = clamp(direction.length(),Math.abs(upperLength-lowerLength)+.001,upperLength+lowerLength-.002);
  direction.normalize();
  const bend = knee.clone().sub(hip);
  bend.addScaledVector(direction,-bend.dot(direction));
  if(bend.lengthSq()<1e-9){
    bend.set(0,0,1).applyQuaternion(worldRotation(upper));
    bend.addScaledVector(direction,-bend.dot(direction));
  }
  bend.normalize();
  const along = (upperLength**2 - lowerLength**2 + reach**2) / (2*reach);
  const aimedKnee = hip.clone().addScaledVector(direction,along)
    .addScaledVector(bend,Math.sqrt(Math.max(0,upperLength**2-along**2)));
  const aimedAnkle = hip.clone().addScaledVector(direction,reach);
  aimBone(upper,knee.sub(hip),aimedKnee.clone().sub(hip));
  const newKnee = worldPoint(lower);
  aimBone(lower,worldPoint(foot).sub(newKnee),aimedAnkle.sub(newKnee));
  setWorldRotation(foot,rotation);
}

export function prepareTerrainWalk(animal, { mode, scale, x, z, yaw, offset, speed, mixer, duration, soleY }) {
  const walk = walks[mode];
  const stepSeconds = duration / speed;
  const strand = walk.stride * scale;
  const velocity = 2*strand / (walk.duty*stepSeconds);
  const forward = new Vector3(Math.sin(yaw),0,Math.cos(yaw));
  const origin = new Vector3(x,0,z);
  animal.updateMatrixWorld(true);
  const legs = walk.legs.map(([name,upperName,lowerName,phase]) => {
    const upper = animal.getObjectByName(name+'_'+upperName);
    const lower = animal.getObjectByName(name+'_'+lowerName);
    const foot = animal.getObjectByName(name+'_foot');
    const toes = animal.getObjectByName(name+'_toes');
    const hipPoint = worldPoint(upper), kneePoint = worldPoint(lower), footPoint = worldPoint(foot);
    const reference = toes ? worldPoint(toes).lerp(footPoint,.15) : footPoint.clone().addScaledVector(forward,.028*scale);
    const resting = reference.clone().sub(origin);
    resting.y = 0;
    reference.y = soleY;
    return {upper, lower, foot, phase, resting,
      upperLength: hipPoint.distanceTo(kneePoint), lowerLength: kneePoint.distanceTo(footPoint),
      sole: foot.worldToLocal(reference) };
  });

  function stepPoint(leg, cycle) {
    const steppedAt = (cycle - leg.phase) * stepSeconds - offset / speed;
    return origin.clone().add(leg.resting).addScaledVector(forward,velocity * (steppedAt-9)+strand);
  }

  function pose(time) {
    mixer.setTime(time*speed+offset);
    animal.position.copy(origin).addScaledVector(forward,velocity*(time-9));
    const contacts = legs.map(leg => {
      const count = (time*speed+offset)/duration + leg.phase;
      const cycle = Math.floor(count), phase = count-cycle;
      const target = stepPoint(leg,cycle);
      const swing = clamp((phase-walk.duty)/(1-walk.duty),0,1);
      if (swing) target.lerp(stepPoint(leg,cycle+1),swing*swing*(3-2*swing));
      target.y = reelGroundHeight(target.x,target.z) + walk.lift*scale*Math.sin(Math.PI*swing)**2;
      return {leg,target,planted:swing===0};
    });
    const stance = contacts.filter(contact => contact.planted);
    const baseY = stance.reduce((sum, {target}) => sum+target.y,0)/Math.max(stance.length,1);
    animal.position.y = mix(reelGroundHeight(animal.position.x,animal.position.z),baseY,.55) - soleY;
    // Let the body settle slightly into the gait, leaving room for knee bend
    // when adjacent feet stand at different elevations.
    animal.position.y -= .026 * scale;
    animal.updateMatrixWorld(true);
    let lowerBody = 0;
    for (const {leg,target} of stance) {
      const delta = worldPoint(leg.upper).sub(ankleTarget(leg,target));
      const reach = leg.upperLength + leg.lowerLength - .01;
      const allowedY = Math.sqrt(Math.max(0,reach**2 - delta.x**2 - delta.z**2));
      lowerBody = Math.max(lowerBody,delta.y-allowedY);
    }
    // Reach downhill without stretching the legs. Limit crouching so a bad
    // contact on a cliff cannot drag the torso through the scene.
    animal.position.y -= Math.min(lowerBody,.105*scale);
    animal.updateMatrixWorld(true);
    for (const {leg,target} of contacts) solveLeg(leg,target);
    return contacts;
  }
  return pose;
}


export function createResidentWalk(body,frame,{mixer,clip,size,pace,phase,steer,sampleGround}) {
  const mode=body.getObjectByName('fore_left_upper')?'quadruped':'biped';
  const walk=walks[mode];
  if(!clip||!/^walk$/i.test(clip.name)) return null;
  body.updateWorldMatrix(true,true);
  const neutralY=body.position.y;
  const legs=[];
  const reset=new Map();
  for(const [name,upperName,lowerName,offset] of walk.legs){
    const upper=body.getObjectByName(name+'_'+upperName);
    const lower=body.getObjectByName(name+'_'+lowerName);
    const foot=body.getObjectByName(name+'_foot');
    const toes=body.getObjectByName(name+'_toes');
    if(!upper||!lower||!foot)return null;
    const ankle=worldPoint(foot);
    const reference=toes?worldPoint(toes).lerp(ankle,.23):ankle.clone().add(new Vector3(0,0,size*.024));
    reference.y=0;
    const resting=frame.worldToLocal(reference.clone());
    const sole=foot.worldToLocal(reference);
    const upperLength=worldPoint(upper).distanceTo(worldPoint(lower));
    const lowerLength=worldPoint(lower).distanceTo(ankle);
    if(Math.min(upperLength,lowerLength)<.015)return null;
    for(const bone of [upper,lower,foot])reset.set(bone,bone.quaternion.clone());
    legs.push({upper,lower,foot,offset,resting,sole,upperLength,lowerLength,target:new Vector3(),planted:false});
  }
  const stepSeconds=clip.duration/pace;
  if(!Number.isFinite(stepSeconds)||stepSeconds<=0)return null;
  const offsetSeconds=phase/pace;
  const location=new Vector3(), end=new Vector3();
  function touchDown(leg,cycle,target) {
    const time=(cycle-leg.offset+walk.duty*.5)*stepSeconds-offsetSeconds;
    const yaw=steer(time,target);
    const {x,z}=leg.resting;
    const px=target.x+x*Math.cos(yaw)+z*Math.sin(yaw);
    const pz=target.z-x*Math.sin(yaw)+z*Math.cos(yaw);
    return target.set(px,sampleGround(px,pz)+.032,pz);
  }

  function pose(time) {
    for(const [bone,rotation] of reset)bone.quaternion.copy(rotation);
    mixer.setTime(time*pace+phase);
    body.position.y=neutralY;
    const yaw=steer(time,location);
    frame.position.copy(location);
    frame.position.y=sampleGround(location.x,location.z);
    frame.rotation.y=yaw;
    let stanceHeight=0, stanceCount=0;
    for(const leg of legs){
      const count=(time+offsetSeconds)/stepSeconds+leg.offset;
      const cycle=Math.floor(count);
      const swing=clamp((count-cycle-walk.duty)/(1-walk.duty),0,1);
      touchDown(leg,cycle,leg.target);
      leg.planted=swing===0;
      if(leg.planted){
        stanceCount++;
        stanceHeight+=leg.target.y;
      }else{
        touchDown(leg,cycle+1,end);
        leg.target.lerp(end,swing*swing*(3-2*swing));
        leg.target.y=sampleGround(leg.target.x,leg.target.z)+.032+
          walk.lift*size*.65*Math.sin(Math.PI*swing)**2;
      }
    }
    if(stanceCount)body.position.y+=clamp((stanceHeight/stanceCount-frame.position.y)*.52,-size*.053,size*.030);
    body.position.y-=.018*size;
    frame.updateMatrixWorld(true);
    let crouch=0;
    for(const leg of legs){
      if(!leg.planted)continue;
      const delta=worldPoint(leg.upper).sub(ankleTarget(leg,leg.target));
      const reach=leg.upperLength+leg.lowerLength-.012;
      const available=Math.sqrt(Math.max(0,reach**2-delta.x**2-delta.z**2));
      crouch=Math.max(crouch,delta.y-available);
    }
    if(crouch>0){
      body.position.y-=Math.min(crouch,size*.085);
      frame.updateMatrixWorld(true);
    }
    for(const leg of legs)solveLeg(leg,leg.target);
    return legs;
  }
  return pose;
}
