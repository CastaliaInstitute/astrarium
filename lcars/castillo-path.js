// Interpretive excavation route in local metres. +Z follows the northern stair.
import * as T from './vendor/three.module.js';
import {flight} from './nautilus-engine.js';
const route=new T.CatmullRomCurve3([
[21,19,72],[11,7,45],[6.2,2,33],[6.12,1.16,28],[6.12,1.16,24.3],[5.8,1.16,23.03],
[4.55,1.16,22.8],[1.3,1.16,22.8],[.2,1.16,22.5],[0,1.16,21.42],[0,1.34,20.54],
[0,2.74,19.5],[0,16.63,9.6],[0,18.12,8.4],[0,18.31,7.42],[0,18.31,4.1],[0,18.34,2.85],
[.42,18.36,1.65],[.21,18.29,.39],[.30,18.12,-.47],[.56,17.95,-1.02]
].map(v=>new T.Vector3(...v)));route.arcLengthDivisions=1800;
// The passage beyond the Red Jaguar is fictional. Keep the measured room
// and the inferred cenote in their original coordinate frames.
const points=[
 [.56,17.95,-1.02],[1.04,18.03,-1.32],[1.76,18.14,-1.58],
 [2.26,18.2,-2.15],[2.3,18.2,-3.55],[2.3,18.1,-5.8],
 [2.95,17.3,-7.8],[5.55,15.4,-9.1],[9,13.2,-8.8],
 [13.4,11.9,-5.4],[15.4,11.3,1.8],[12.8,11.7,9.7],
 [6.7,12.1,15],[1.65,12.4,15.7],[0,12.25,12.9],
 [0,11.65,7.8],[0,11.27,3.2],[0,11.22,.4],[0,11.22,-2.1],
 [0,11.04,-4.45],[-.55,10.1,-6.7],[-2.85,7.5,-7.5],
 [-4.6,4.2,-4.95],[-4.4,1.6,-1.6],[-3,-.9,1.75],
 [-1.25,-3.1,3.5], [.1,-5.4,3.7],[.55,-7.1,2.45]
]
const descent=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)))
descent.arcLengthDivisions=2700
// Each waypoint is an exact spline knot. Locate it by arc length to keep
// the openings, camera phases and Warp menu aligned as the route changes.
const knot=i=>templeEnd+descent.getLengths(2700)[i*100]
const lakePath=new T.CatmullRomCurve3([
 [.55,-7.1,2.45],[.35,-8.65,.75],[-1,-10.25,-1],[-3,-10.85,-5],
 [-1,-10.9,-8],[4,-10.7,-6],[7,-10.25,0],[4,-9.8,6],[0,-9.6,7]
].map(v=>new T.Vector3(...v)));
export const templeEnd=route.getLength(), lakeStart=templeEnd+descent.getLength();
export const doorway=knot(3), galleryStart=knot(8), pyramidView=knot(11)
export const shrine=knot(16), cenoteDoor=knot(18)
export const length=lakeStart+lakePath.getLength();
export function at(distance){
 const d=T.MathUtils.clamp(distance,0,length)
 if(d<=templeEnd)return route.getPointAt(d/templeEnd)
 if(d<lakeStart)return descent.getPointAt((d-templeEnd)/(lakeStart-templeEnd))
 return lakePath.getPointAt((d-lakeStart)/(length-lakeStart))
}
export function castilloPose(distance){
 const underground=distance>=lakeStart;
 const sample=at
 const pos=sample(distance),dir=sample(distance+.21).sub(sample(distance-.21)).normalize();
 // +X is the nose. Pitch around the local lateral axis after heading.
 const yaw=Math.atan2(-dir.z,dir.x);
 const pitch=Math.atan2(dir.y,Math.hypot(dir.x,dir.z));
 const up=new T.Vector3(0,1,0).addScaledVector(dir,-dir.y).normalize();
 // Tighten the chase as the staircase levels out under the low lintel.
 const crest=distance>templeEnd?0:T.MathUtils.smoothstep(pos.z,5.7,8)*(1-T.MathUtils.smoothstep(pos.z,8.5,10.5));
 const tight=T.MathUtils.smoothstep(distance,templeEnd-1.8,templeEnd+.3)*
   (1-T.MathUtils.smoothstep(distance,lakeStart-1.5,lakeStart+1.5))
 const orbit=T.MathUtils.smoothstep(distance,galleryStart+1,galleryStart+8)*
   (1-T.MathUtils.smoothstep(distance,shrine-9,shrine-3))
 const back=(1.8-.55*crest-.39*tight+.92*orbit)*(Math.min(flight.size,.03)/.03)**.72;
 // Follow the passage around corners, keeping the eye above the hull plane.
 const eye=sample(distance-back);
 if(distance<back)eye.addScaledVector(dir,distance-back);
 const rise=eye.clone().sub(pos).dot(up);
 eye.addScaledVector(up,Math.max(.14*back,(.31-.12*crest)*back-rise));
 const target=pos.clone().addScaledVector(dir,.55*back);
 const aim=sample(distance+1.55);
 if(distance<=templeEnd&&distance>templeEnd-1.55)aim.lerp(new T.Vector3(-.17,17.87,-1.65),T.MathUtils.smoothstep(distance,templeEnd-1.55,templeEnd));
 if(distance>templeEnd&&distance<doorway+.7){
   const look=T.MathUtils.smoothstep(distance,templeEnd,templeEnd+.7)*(1-T.MathUtils.smoothstep(distance,doorway,doorway+.7))
   target.lerp(new T.Vector3(2.30,18.32,-3.4),look*.72)
 }
 if(orbit>0){
   const center=new T.Vector3(0,7.2,0)
   const offset=pos.clone().sub(center).normalize().multiplyScalar(5.8)
   eye.lerp(pos.clone().add(offset).add(new T.Vector3(0,1.0,0)),orbit)
   target.lerp(center,orbit)
 }
 let phase
 if(underground)phase='Cenote below El Castillo'
 else if(distance>cenoteDoor+.7)phase='Cenote descent · imagined passage'
 else if(distance>=shrine)phase='3 · Innermost shrine · cenote entrance'
 else if(distance>=galleryStart)phase='3 · Oldest pyramid · cutaway'
 else if(distance>templeEnd)phase='Passage to the oldest pyramid'
 else if(pos.z>28)phase='1 · El Castillo · west entrance'
 else if(pos.z>20.5)phase='1 · Excavation tunnel'
 else if(pos.z>8.4)phase='2 · Buried north staircase'
 else if(pos.z>3.45)phase='2 · Castillo-sub · sanctuary'
 else if(pos.z>.2)phase='2 · Chacmool chamber'
 else phase='2 · Red Jaguar chamber'
 return {pos,eye,target,aim,yaw,pitch,underground,phase}
}
export function castilloSpeed(distance){
 if(distance>=lakeStart)return 1.3
 if(distance>cenoteDoor+1)return 1.45
 if(distance>=shrine-2)return .75
 if(distance>=galleryStart)return 2.65
 if(distance>doorway+1)return 1.4
 if(distance>=templeEnd)return .49
 const z=at(distance).z;
 return z>34?4.8:z>28?1.9:z>9?1.22:z>4?.72:.24;
}
