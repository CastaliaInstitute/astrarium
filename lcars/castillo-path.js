// Interpretive excavation route in local metres. +Z follows the northern stair.
import * as T from './vendor/three.module.js';
import {flight} from './nautilus-engine.js';
const route=new T.CatmullRomCurve3([
[21,19,72],[11,7,45],[6.2,2,33],[6.12,1.16,28],[6.12,1.16,24.3],[5.8,1.16,23.03],
[4.55,1.16,22.8],[1.3,1.16,22.8],[.2,1.16,22.5],[0,1.16,21.42],[0,1.34,20.54],
[0,2.74,19.5],[0,16.63,9.6],[0,18.12,8.4],[0,18.31,7.42],[0,18.31,4.1],[0,18.34,2.85],
[.42,18.36,1.65],[.21,18.29,.39],[.30,18.12,-.47],[.56,17.95,-1.02]
].map(v=>new T.Vector3(...v)));route.arcLengthDivisions=1800;
const length=route.getLength(),at=d=>route.getPointAt(T.MathUtils.clamp(d/length,0,1));

export {length,at};
export function castilloPose(distance){
 const pos=at(distance),dir=at(distance+.21).sub(at(distance-.21)).normalize();
 // +X is the nose. Pitch around the local lateral axis after heading.
 const yaw=Math.atan2(-dir.z,dir.x);
 const pitch=Math.atan2(dir.y,Math.hypot(dir.x,dir.z));
 const up=new T.Vector3(0,1,0).addScaledVector(dir,-dir.y).normalize();
 // Tighten the chase as the staircase levels out under the low lintel.
 const crest=T.MathUtils.smoothstep(pos.z,5.7,8)*(1-T.MathUtils.smoothstep(pos.z,8.5,10.5));
 const back=(1.8-.55*crest)*(Math.min(flight.size,.03)/.03)**.72;
 // Follow the passage around corners, keeping the eye above the hull plane.
 const eye=at(distance-back);
 if(distance<back)eye.addScaledVector(dir,distance-back);
 const rise=eye.clone().sub(pos).dot(up);
 eye.addScaledVector(up,Math.max(.14*back,(.31-.12*crest)*back-rise));
 const target=pos.clone().addScaledVector(dir,.55*back);
 const aim=at(distance+1.55);
 if(distance>length-1.55)aim.lerp(new T.Vector3(-.17,17.87,-1.65),T.MathUtils.smoothstep(distance,length-1.55,length));

 return {pos,eye,target,aim,yaw,pitch,phase:pos.z>28?'North staircase · west entrance':pos.z>20.5?'Excavation tunnel':pos.z>8.4?'Buried north staircase':pos.z>3.45?'Castillo-sub · sanctuary':pos.z>.2?'Chacmool chamber':'Red Jaguar chamber'};
}
export function castilloSpeed(distance){
 const z=at(distance).z;
 return z>34?4.8:z>28?1.9:z>9?1.22:z>4?.72:.24;
}
