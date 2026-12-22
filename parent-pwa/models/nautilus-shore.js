import {applyPilot,TRAIN} from './nautilus-pilot.js?v=7';
import {buildSanctuaries} from './xolotl-regalia.js?v=18';
import * as T from '../vendor/three.module.js';
import {hullLengthScale} from '../nautilus-engine.js';

const {smoothstep:s,lerp}=T.MathUtils;
export const beachHeight=x=>Math.max(-4,Math.min(1.1,(6-x)*.18))-6*s(x,14,24);
export const conversionStart=46;
const walkStart=35.8, walkEnd=40.6, walkSteps=4, stepLength=1.35, walkHeading=2.62;
const crawlStart=28.8, crawlEnd=30.9, crawlSteps=4, crawlLength=2.05, crawlHeading=2.78;
// Insert a longer walk and a swimming interval without stretching the strokes.
export function shorePose(t){
  if(t<6) return t;
  if(t<9.5) return 6;
  if(t<13.5) return t-3.5;
  if(t<29) return 10;
  return Math.min(26,t-19);
}

const vertexShader=`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 p;
void main(){
 p=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 #include <logdepthbuf_vertex>
}`;
const noise=`
float hash(vec2 v){vec3 a=fract(v.xyx*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float n(vec2 v){
 vec2 i=floor(v),f=fract(v); f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}`;
function surface(uniforms,code){
 return new T.ShaderMaterial({uniforms,side:T.DoubleSide,vertexShader,fragmentShader:`
 #include <common>
 #include <logdepthbuf_pars_fragment>
 varying vec3 p;
 uniform float t,course,crossTrack,heading,wet,shadow,burst,dive;
 ${noise}
 void main(){
 #include <logdepthbuf_fragment>
 vec3 view=normalize(cameraPosition-p);
 vec2 rel=p.xz-vec2(course,crossTrack);
 vec2 dir=vec2(cos(heading),-sin(heading));
 vec2 q=vec2(dot(rel,dir),dot(rel,vec2(-dir.y,dir.x)));
 vec3 col; float alpha=1.;
 ${code}
 if(cameraPosition.y<0.){
   float haze=1.-exp(-.0029*dot(cameraPosition-p,cameraPosition-p));
   col=mix(col,vec3(.008,.17,.245),haze);
 }
 gl_FragColor=vec4(col,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
}

export function createShore(){
 const scene=new T.Scene(), focus=new T.Vector3(), origin=new T.Vector3();
 const uniforms=Object.fromEntries(['t','course','crossTrack','heading','wet','shadow','burst','dive'].map(k=>[k,{value:0}]));
 const sky=new T.Mesh(new T.SphereGeometry(550,48,28),surface(uniforms,`
  float h=max(0.,-view.y);
  vec2 uv=-view.xz/(h+.04);
  float cloud=n(uv*.84)+.42*n(uv*2.3)+.19*n(uv*5.);
  col=mix(vec3(1.68,.61,.24),vec3(.035,.22,.39),smoothstep(0.,.54,h));
  col+=vec3(1.,.86,.71)*smoothstep(.92,1.32,cloud)*smoothstep(0.,.15,h)*.64;
  float sun=max(dot(-view,normalize(vec3(.93,.25,-.18))),0.);
  col+=vec3(1.,.68,.32)*(pow(sun,48.)*.85+smoothstep(.992,.993,sun)*8.);
 `));
 scene.add(sky);
 buildSanctuaries(scene);
 const sandGeo=new T.PlaneGeometry(250,360,250,180);
 sandGeo.rotateX(-Math.PI/2);
 const pos=sandGeo.attributes.position;
 for(let i=0;i<pos.count;i++){
   const z=pos.getZ(i);
   const curve=s(Math.abs(z),2,15)*s(Math.abs(z+8.8),3,7)*(2.3*Math.sin(.39*z)+.8*Math.sin(z));
   pos.setY(i,beachHeight(pos.getX(i)-curve));
 }
 scene.add(new T.Mesh(sandGeo,surface(uniforms,`
  float grain=n(p.xz*85.)*.21+n(p.xz*1.9)*.16+n(p.xz*.24)*.13;
  float ripples=sin(p.x*18.+n(p.xz*1.2)*5.);
  col=vec3(.85,.59,.34)*(.54+grain+.035*ripples);
  col*=.56+.44*smoothstep(.0,.38,p.y+.07*n(p.xz*1.6));
  col*=1.-shadow*.64*exp(-dot(q*vec2(.36,.68),q*vec2(.36,.68)));
  col=mix(col,vec3(.005,.085,.11),smoothstep(.0,1.,-p.y));
  if(cameraPosition.y<0.){
    vec2 uv=p.xz*.64;
    float caustic=abs(sin(uv.x*2.+sin(uv.y*2.4+t)+t*.67)+sin(uv.y*1.8+sin(uv.x+t*.59)));
    col=vec3(.095,.34,.32)*(.48+grain+.08*ripples)+vec3(.13,.35,.3)*exp(-11.*caustic);
    col*=1.-.43*exp(-dot(q,q)*.095);
  }
  col=mix(col,vec3(.98,.78,.62),smoothstep(26.,110.,distance(p,cameraPosition)));
 `)));
 const water=surface(uniforms,`
  vec2 v=p.xz;
  float d=length(q);
  float a=n(v*vec2(1.6,4.)+t*.51)+.5*n(v*vec2(4.,13.)-t*.75);
  float b=n(v*.47-t*.22);
  float shore=v.x-6.-smoothstep(2.,15.,abs(v.y))*smoothstep(3.,7.,abs(v.y+8.8))*(2.3*sin(.39*v.y)+.8*sin(v.y))+.28*sin(v.y*1.7+t*2.)+.35*(a-.6);
  float wave=sin(shore*3.5+t*2.8+b*2.);
  float fresnel=pow(1.-abs(view.y),3.);
  col=mix(vec3(.025,.45,.43),vec3(.012,.115,.22),smoothstep(0.,22.,shore));
  col*=.71+.33*a+.12*wave+.33*b;
  col=mix(col,vec3(.85,.74,.65),fresnel*.84);
  col+=vec3(1.,.86,.66)*smoothstep(1.1,1.45,a)*(.19+1.65*pow(max(0.,-view.x),6.));
  col*=1.-.49*shadow*exp(-dot(q,q)*.16);
  float wake=abs(abs(q.y)-(1.02-min(q.x,0.)*.23));
  float trail=exp(-wake*wake*3.)*smoothstep(-13.,-2.,q.x)*(1.-smoothstep(0.,2.,q.x));
  float foam=wet*(trail+.62*exp(-pow(abs(d-2.1),2.)*3.));
  foam+=burst*exp(-pow(abs(d-2.5),2.)*.75);
  foam+=1.-smoothstep(0.,.56,shore)+.46*smoothstep(.84,1.,wave)*exp(-shore*.27);
  col=mix(col,vec3(1.3,1.55,1.58),smoothstep(.57,1.33,foam*(a+.47)));
  float clear=wet*(1.-smoothstep(.64,1.35,length(q/vec2(5.5,3.2))));
  alpha=1.-.55*max(clear,smoothstep(.01,.17,dive)*(1.-smoothstep(.75,1.5,length(q/vec2(5.,3.)))))*(1.-smoothstep(.68,1.3,foam*a));
  col=mix(col,vec3(1.26,.89,.67),smoothstep(48.,230.,distance(cameraPosition,p)));
  if(cameraPosition.y<0.){
    col=mix(vec3(.02,.34,.45),vec3(.8,1.85,1.9),smoothstep(.4,1.25,a+.36*b));
    alpha=1.;
  }
 `);
 water.transparent=true;
 const ocean=new T.Mesh(new T.PlaneGeometry(720,720),water);
 ocean.rotation.x=-Math.PI/2;
 scene.add(ocean);
 const key=new T.DirectionalLight(0xffdfb0,2.85);
 key.position.set(8,13,-6);
 scene.add(key,new T.HemisphereLight(0xe6f6ff,0xb7c6cd,1.92));
 scene.fog=new T.FogExp2(0xf6bb86,.009);
 // Low headlands and beach stones give the moving camera parallax.
 const stone=new T.IcosahedronGeometry(1,1);
 const headlands=new T.Group();scene.add(headlands);
 let seed=726;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 for(let i=0;i<140;i++){
   const far=i<80;
   const x=far?rand()*145-65:rand()*12-5;
   const z=(i%2?1:-1)*(far?37+rand()*36:4+rand()*14);
   const size=far?1+rand()*7:.045+rand()**4*.65;
   if(!far && Math.abs(z+8.8)<4.2) continue;
   const rock=new T.Mesh(stone,new T.MeshStandardMaterial({color:far?0x445a63:0x796954,flatShading:true}));
   rock.position.set(x,Math.max(0,beachHeight(x))-size*.27,z);
   rock.rotation.y=rand()*6;
   rock.scale.set(size*1.7,size*.82,size);
   headlands.add(rock);
 }
 // Submerged stone terraces, fish and drifting bubbles mark the depth of the turn.
 const reef=new T.Group();
 scene.add(reef);
 const basalt=new T.MeshStandardMaterial({color:0x477571,roughness:.92});
 const block=new T.BoxGeometry();
 for(let j=0;j<40;j++){
   const x=20+rand()*26,z=j%2 ? 5+rand()*10 : -28-rand()*9;
   const tiers=2+Math.floor(rand()*5);
   for(let k=0;k<tiers;k++){
     const slab=new T.Mesh(block,basalt);
     slab.position.set(x,beachHeight(x)+.35+k*.73,z);
     slab.scale.set(3.2-k*.35,.72,2.7-k*.26);
     slab.rotation.y=.1*Math.sin(j);
     reef.add(slab);
   }
 }
 const school=[];
 const fishBody=new T.SphereGeometry(1,12,8);
 const fin=new T.ConeGeometry(.16,.25,3);
 const amber=new T.MeshStandardMaterial({color:0xffb632,emissive:0x442207});
 for(let j=0;j<22;j++){
   const fish=new T.Group();
   const body=new T.Mesh(fishBody,amber);
   body.scale.set(.27,.12,.067);
   const tail=new T.Mesh(fin,amber);
   tail.position.x=-.3;tail.rotation.z=-Math.PI/2;
   fish.add(body,tail);
   reef.add(fish);
   school.push({fish,tail,x:19+rand()*10,y:-7.9+rand()*3,z:1+rand()*3});
 }
 const bubbles=new T.InstancedMesh(fishBody,new T.MeshBasicMaterial({
   color:0xb2ffff,transparent:true,opacity:.48,depthWrite:false}),90);
 bubbles.frustumCulled=false;
 const bubblePose=new T.Object3D();
 scene.add(bubbles);
 const airFog=scene.fog, blueFog=new T.FogExp2(0x126a80,.034);
 const points=new T.BufferGeometry(), drops=new T.BufferAttribute(new Float32Array(450*3),3);
 points.setAttribute('position',drops);
 const spray=new T.Points(points,new T.PointsMaterial({color:0xe1ffff,size:.065,transparent:true,opacity:.78,depthWrite:false}));
 spray.frustumCulled=false;
 scene.add(spray);
 const seeds=Array.from({length:drops.count},()=>[rand(),rand()*6.283,rand()]);
 // Keep the preview sleepers fixed relative to the wheel travel, including reverse.
 let rails;
 function previewTrack(p,state){
   const amount=p?.weights[TRAIN] ?? 0;
   if(rails) rails.visible=amount>0;
   if(!amount)return;
   if(!rails){
     rails=new T.Group();
     scene.add(rails);
     const steel=new T.MeshStandardMaterial({color:0xa4abae,metalness:.55,roughness:.36});
     const timber=new T.MeshStandardMaterial({color:0x533425});
     const beam=new T.BoxGeometry(16,.085,.088);
     const tie=new T.BoxGeometry(.24,.085,2.25);
     for(const side of [-1,1]){
       const line=new T.Mesh(beam,steel);
       line.position.set(0,-.0425,side*.81);
       rails.add(line);
     }
     for(let i=0;i<20;i++) rails.add(new T.Mesh(tie,timber));
   }
   rails.position.copy(state.origin);
   rails.rotation.set(0,p.heading,state.pitch,'YXZ');
   rails.translateY(-.95);
   rails.scale.set(1,amount,1);
   const length=8*amount;
   for(let i=0;i<2;i++)rails.children[i].scale.x=amount;
   for(let i=0;i<20;i++){
     const tie=rails.children[i+2];
     const x=T.MathUtils.euclideanModulo(i*.8-p.railDistance,16)-8;
     tie.position.set(x,-.122,0);
     tie.scale.z=s(length-Math.abs(x),0,.65);
     tie.visible=tie.scale.z>0;
   }
 }
 function update(t,manual=null){
   if(manual) t=0;
   // A constant-speed half circle connects the outbound and inbound lanes.
   const cruise=3.45, radius=4*cruise/Math.PI;
   const turn=T.MathUtils.clamp((t-15)/4,0,1)*Math.PI;
   const outbound=Math.min(15,t);
   const outward=2.15*Math.max(0,outbound-3.5)+1.3*Math.max(0,outbound-11);
   const braking=T.MathUtils.clamp(t-27.5,0,1);
   const inbound=Math.max(0,Math.min(t,28.5)-19)-.5*braking*braking;
   const walkProgress=s(t,walkStart,walkEnd);
   const walked=walkSteps*stepLength*walkProgress;
   const walk=t>walkStart && t<walkEnd ? {steps:walkSteps,stepLength,progress:walkSteps*walkProgress} : null;
   const crawlProgress=s(t,crawlStart,crawlEnd);
   const crawled=crawlLength*crawlProgress;
   const crawlSupport=s(t,28.5,crawlStart)*(1-s(t,crawlEnd,31.55));
   const crawl=crawlSupport>0 ? {steps:crawlSteps,stepLength:crawlLength/crawlSteps,progress:crawlSteps*crawlProgress,support:crawlSupport} : null;
   const x=outward+radius*Math.sin(turn)-cruise*inbound+crawled*Math.cos(crawlHeading)+walked*Math.cos(walkHeading);
   const z=radius*(Math.cos(turn)-1)-crawled*Math.sin(crawlHeading)-walked*Math.sin(walkHeading);
   const heading=turn-(Math.PI-crawlHeading)*s(t,26,28.5)
     +(walkHeading-crawlHeading)*s(t,31.55,35.8)-walkHeading*s(t,41,44.5);
   const diveAt=time=>s(time,13,16.4)*(1-s(time,19.2,22.8));
   const dive=manual ? manual.dive : diveAt(t);
   const pitch=Math.atan2(-5.6*(diveAt(t+.02)-diveAt(t-.02))/.04,cruise)*.74;
   const swim=s(t,9.5,13.5), rise=s(t,29,36), launch=s(t,41,46);
   const flight=Math.max(0,t-41), run=T.MathUtils.clamp(flight-1.7,0,4);
   // Float on open water, then let the rising beach take the weight.
   const floor=beachHeight(x);
   const beaching=s(t,23.6,26.8);
   const base=lerp(.95+floor,-.06,swim*(1-beaching))-5.6*dive
      -.15*s(t,25.4,26.4)*(1-s(t,26.4,28.5));
   const wet=s(t,5,9)*(1-s(t,24,26.4))*(1-s(dive,.03,.35));
   const burst=s(t,24,25)*(1-s(t,25,26));
   const course=x+run*run*1.35+Math.max(0,flight-5.7)*10.8;
   const bank=launch*Math.sin(flight*.83);
   const ascent=launch*8+Math.max(0,flight-4)*.63+bank*1.2;
   const depart=s(t,52,57);
   const crossTrack=z+bank*3.1;
   origin.set(course,base+ascent,crossTrack);
   focus.set(course-9*s(t,conversionStart+1,conversionStart+4)-30*depart,Math.max(.45,base+.48)+rise*3.4+
     2.65*s(t,41,44)+ascent+2.3*s(t,conversionStart,conversionStart+3)-depart*5,z+bank*2);
   focus.y-=5.6*dive;
   const submerged=s(dive,.38,.79);
   reef.visible=dive>0;
   headlands.visible=dive<.29;
   scene.fog=dive>.29?blueFog:airFog;
   key.color.set(0xffdfb0).lerp(new T.Color(0xb5faff),submerged);
   bubbles.visible=dive>.08;
   if(reef.visible){
     const clock=manual?.clock ?? t;
     const yaw=manual?.heading ?? turn;
     for(const [j,f] of school.entries()){
       f.fish.position.set(f.x+1.46*(manual ? 4*Math.sin(clock*.35) : t-14),f.y+.3*Math.sin(j+clock*2),f.z+.4*Math.cos(j+clock));
       f.tail.rotation.y=.49*Math.sin(clock*12+j);
     }
     for(let i=0;i<90;i++){
       const age=(clock*.64+i*.618)%1;
       const aft=1.5+age*4;
       bubblePose.position.set((manual?.x??x)-aft*Math.cos(yaw)+.27*Math.sin(i*25+clock*2),
         (manual ? -.06-5.6*dive : base)+age*4.7,(manual?.z??z)+aft*Math.sin(yaw)+.42*Math.cos(i*31)+((i%2)*2-1)*1.18);
       bubblePose.scale.setScalar(bubblePose.position.y<0 ? (.022+.046*(i%7)/7)*dive : 0);
       bubblePose.updateMatrix();
       bubbles.setMatrixAt(i,bubblePose.matrix);
     }
     bubbles.instanceMatrix.needsUpdate=true;
   }
   for(const [k,v] of Object.entries({course,crossTrack,heading,t,wet,burst,dive,shadow:1-s(t,40,42)})) uniforms[k].value=v;
   for(let i=0;i<seeds.length;i++){
     const [offset,angle,force]=seeds[i], age=(offset+t*1.35)%1;
     const r=1.35+age*(1.2+force);
     const trail=(1-burst)*age*3;
     drops.setXYZ(i,x+Math.cos(angle)*r-trail*Math.cos(turn),
       age*(1-age)*(1+force*2+burst*6)-.08,z+Math.sin(angle)*r+trail*Math.sin(turn));
   }
   drops.needsUpdate=true;
   points.setDrawRange(0,Math.floor(450*Math.max(wet*.24,burst)));
   // Integrate a linear slowdown so the paddle cycle stops without reversing.
   const drift=T.MathUtils.clamp(t-24.8,0,3.7);
   const strokeDelay=drift*drift/7.4+Math.max(0,t-28.5);
   const walkTime=T.MathUtils.clamp((t-walkStart)/(walkEnd-walkStart),0,1);
   const walkSpeed=walkSteps*stepLength*6*walkTime*(1-walkTime)/(walkEnd-walkStart);
   const crawlTime=T.MathUtils.clamp((t-crawlStart)/(crawlEnd-crawlStart),0,1);
   const crawlSpeed=crawlLength*6*crawlTime*(1-crawlTime)/(crawlEnd-crawlStart);
   const state={origin,focus,swim,flight,conversion:Math.max(0,t-conversionStart),walk,crawl,course,x,y:base,heading,dive,pitch,strokeDelay,land:s(t,24.8,28.5),floor:beachHeight,
     speed:t<3.5?0:t<11?2.15:t<28.5?cruise*(1-braking):crawlSpeed+walkSpeed+run*2.7};
   if(!manual){previewTrack(null,state);return state;}
   applyPilot(state,manual);
   previewTrack(manual,state);
   uniforms.wet.value=manual.boat*manual.water*s(Math.abs(manual.speed),.2,4);
   uniforms.t.value=manual.clock;
   uniforms.course.value=manual.x;
   uniforms.crossTrack.value=manual.z;
   uniforms.heading.value=manual.heading;
   uniforms.shadow.value=1-manual.weights[4];
   return state;
 }
 function place(rig,state,t){
   const {origin,swim,flight,heading}=state;
   rig.position.copy(origin);
   rig.scale.set(hullLengthScale,1,1);
   if(state.manual) t=state.manual.clock;
   const stroke=swim*(state.manual?1:1-s(t,24,28));
   rig.rotation.set(.055*stroke*Math.sin(t*4),heading+.09*Math.sin(t*Math.PI)*stroke,0,'YXZ');
   rig.rotateY(-.12*s(flight,1,4)*Math.cos(flight*.83));
   rig.rotateZ(state.pitch-.32*(s(flight,2,4)-s(flight,5,7)));
   scene.add(rig);
 }
 return {scene,focus,update,place};
}
