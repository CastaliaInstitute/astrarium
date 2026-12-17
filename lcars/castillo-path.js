// Interpretive excavation route in local metres. +Z follows the northern stair.
import * as T from './vendor/three.module.js';
import {flight} from './nautilus-engine.js';
const route=new T.CatmullRomCurve3([
[21,19,72],[11,7,45],[6.2,2,33],[6.12,1.16,28],[6.12,1.16,24.3],[5.8,1.16,23.03],
[4.55,1.16,22.8],[1.3,1.16,22.8],[.2,1.16,22.5],[0,1.16,21.42],[0,1.34,20.54],
[0,2.74,19.5],[0,16.63,9.6],[0,18.12,8.4],[0,18.31,7.42],[0,18.31,4.1],[0,18.34,2.85],
[.42,18.36,1.65],[.21,18.29,.39],[.30,18.12,-.47],[.56,17.95,-1.02]
].map(v=>new T.Vector3(...v)));route.arcLengthDivisions=1800;
// Two separate camera tracks. No flight spline crosses the masonry.
const lakePath=new T.CatmullRomCurve3([
 [.55,-7.1,2.45],[.35,-8.65,.75],[-1,-10.25,-1],[-3,-10.85,-5],
 [-1,-10.9,-8],[4,-10.7,-6],[7,-10.25,0],[4,-9.8,6],[0,-9.6,7]
].map(v=>new T.Vector3(...v)));
export const templeEnd=route.getLength()
// Keep the two ranges disjoint. The caller explicitly switches views.
export const lakeStart=templeEnd+1
export const length=lakeStart+lakePath.getLength()
export function at(distance){
 if(distance<lakeStart)return route.getPointAt(T.MathUtils.clamp(distance/templeEnd,0,1))
 return lakePath.getPointAt(T.MathUtils.clamp((distance-lakeStart)/(length-lakeStart),0,1))
}
export function castilloPose(distance){
 const underground=distance>=lakeStart
 const start=underground?lakeStart:0,end=underground?length:templeEnd
 const sample=d=>at(T.MathUtils.clamp(d,start,end))
 const pos=sample(distance),dir=sample(distance+.21).sub(sample(distance-.21)).normalize()
 // +X is the nose. Pitch around the local lateral axis after heading.
 const yaw=Math.atan2(-dir.z,dir.x);
 const pitch=Math.atan2(dir.y,Math.hypot(dir.x,dir.z));
 const up=new T.Vector3(0,1,0).addScaledVector(dir,-dir.y).normalize();
 // Tighten the chase as the staircase levels out under the low lintel.
 const crest=distance>templeEnd?0:T.MathUtils.smoothstep(pos.z,5.7,8)*(1-T.MathUtils.smoothstep(pos.z,8.5,10.5));
 const back=(1.8-.55*crest)*(Math.min(flight.size,.03)/.03)**.72;
 // Follow the passage around corners, keeping the eye above the hull plane.
 const eye=sample(distance-back);
 if(distance-start<back)eye.addScaledVector(dir,distance-start-back);
 const rise=eye.clone().sub(pos).dot(up);
 eye.addScaledVector(up,Math.max(.14*back,(.31-.12*crest)*back-rise));
 const target=pos.clone().addScaledVector(dir,.55*back);
 const aim=sample(distance+1.55);
 if(distance<=templeEnd&&distance>templeEnd-1.55)aim.lerp(new T.Vector3(-.17,17.87,-1.65),T.MathUtils.smoothstep(distance,templeEnd-1.55,templeEnd));
 let phase
 if(underground)phase='Inferred cenote · separate view'
 else if(pos.z>28)phase='1 · El Castillo · west entrance'
 else if(pos.z>20.5)phase='1 · 1930s excavation tunnel'
 else if(pos.z>8.4)phase='2 · Buried north staircase'
 else if(pos.z>3.45)phase='2 · Castillo-sub · sanctuary'
 else if(pos.z>.2)phase='2 · Chac Mool chamber'
 else phase='2 · Red Jaguar chamber'
 return {pos,eye,target,aim,yaw,pitch,underground,phase}
}
export function castilloSpeed(distance){
 if(distance>=lakeStart)return 1.3
 const z=at(distance).z;
 return z>34?4.8:z>28?1.9:z>9?1.22:z>4?.72:.24;
}
