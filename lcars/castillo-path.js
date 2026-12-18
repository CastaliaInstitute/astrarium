// Interpretive excavation route in local metres. +Z follows the northern stair.
import * as T from './vendor/three.module.js';
import {flight} from './nautilus-engine.js';
const route=new T.CatmullRomCurve3([
[21,19,72],[11,7,45],[6.2,2,33],[6.12,1.16,28],[6.12,1.16,24.3],[5.8,1.16,23.03],
[4.55,1.16,22.8],[1.3,1.16,22.8],[.2,1.16,22.5],[0,1.16,21.42],[0,1.34,20.54],
[0,2.74,19.5],[0,16.63,9.6],[0,18.12,8.4],[0,18.31,7.42],[0,18.31,4.1],[0,18.34,2.85],
[.42,18.36,1.65],[.21,18.29,.39],[.30,18.12,-.47],[.56,17.95,-1.02]
].map(v=>new T.Vector3(...v)));route.arcLengthDivisions=1800;
// A continuous imaging track passes through solid material between the
// sanctuary and the inferred cavity. No tunnel is cut into the model.
const scan=new T.CatmullRomCurve3([
 [.56,17.95,-1.02],[1.49,17.68,-1.84],[2.1,16.3,-2.88],[1.45,13.9,-3.68],
 [-.72,10.2,-3.43],[-2.4,6.55,-1.6],[-2.47,3.1,1.45],[-1.48,.1,3.7],
 [.34,-3.4,4.8],[1.4,-5.8,4.4],[1.7,-7,3]
].map(v=>new T.Vector3(...v)))
const lakePath=new T.CatmullRomCurve3([
 [1.7,-7,3],[1.7,-8.5,.48],[.3,-9.5,-2.4],[-2.3,-10.5,-4.85],
 [-5.55,-11,-3.6],[-6.3,-11.45,.12],[-4.64,-13.55,3.42],
 [-1.7,-14.4,4.45],[1.6,-14.5,4.46],[3.85,-14.5,2.82],[4.6,-14.5,0]
].map(v=>new T.Vector3(...v)))
const drift=new T.CatmullRomCurve3(Array.from({length:16},(_,i)=>{
 const a=i*Math.PI/8
 return new T.Vector3(4.6*Math.cos(a),-14.5+.14*Math.sin(2*a),-4.6*Math.sin(a))
}),true)
export const templeEnd=route.getLength()
export const lakeStart=templeEnd+scan.getLength()
export const length=lakeStart+lakePath.getLength()
const circuit=drift.getLength()
export function at(distance){
 if(distance<=templeEnd)return route.getPointAt(Math.max(0,distance/templeEnd))
 if(distance<lakeStart)return scan.getPointAt((distance-templeEnd)/(lakeStart-templeEnd))
 if(distance<length)return lakePath.getPointAt((distance-lakeStart)/(length-lakeStart))
 return drift.getPointAt(((distance-length)%circuit)/circuit)
}
export function castilloPose(distance){
 const underground=distance>=lakeStart
 const sample=at,start=0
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
 // Offset the chase sightline so the two sculptures stay visible past the hull.
 const remaining=templeEnd-distance
 const focus=(center,range)=>1-T.MathUtils.smoothstep(Math.abs(remaining-center),.36,range)
 const chac=focus(3.68,1.45),jaguar=focus(.88,1.42)
 eye.x-=chac*.34+jaguar*.36
 target.lerp(new T.Vector3(-.12,17.61,1.5),chac)
 target.lerp(new T.Vector3(-.16,17.84,-1.65),jaguar)
 const aim=sample(distance+1.55);
 aim.lerp(new T.Vector3(-.26,17.86,1.54),chac)
 if(distance<=templeEnd&&distance>templeEnd-1.55)aim.lerp(new T.Vector3(-.17,17.87,-1.65),T.MathUtils.smoothstep(distance,templeEnd-1.55,templeEnd));
 let phase
 if(underground)phase=pos.y< -12?'Underwater · Xibalba':'Inferred cenote · diving'
 else if(distance>templeEnd)phase=pos.y>8?'Scan · solid pyramid fill':'Scan · limestone'
 else if(pos.z>28)phase='1 · El Castillo · west entrance'
 else if(pos.z>20.5)phase='1 · 1930s excavation tunnel'
 else if(pos.z>8.4)phase='2 · Buried north staircase'
 else if(pos.z>3.45)phase='2 · Castillo-sub · sanctuary'
 else if(pos.z>.2)phase='2 · Chac Mool chamber'
 else phase='2 · Red Jaguar chamber'
 return {pos,eye,target,aim,yaw,pitch,underground,phase}
}
export function castilloSpeed(distance){
 if(distance>=lakeStart)return distance>=length?.87:1.22
 if(distance>templeEnd)return .52+1.52*T.MathUtils.smoothstep(distance,templeEnd,templeEnd+3)
 const z=at(distance).z;
 return z>34?4.8:z>28?1.9:z>9?1.22:z>4?.72:.24;
}
