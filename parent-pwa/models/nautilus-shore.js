import {buildSanctuaries} from './xolotl-regalia.js?v=18';
import * as T from '../vendor/three.module.js';
import {hullLengthScale} from '../nautilus-engine.js';

const {smoothstep:s,lerp}=T.MathUtils;
export const beachHeight=x=>Math.max(-4,Math.min(1.1,(6-x)*.18));
// Insert a longer walk and a swimming interval without stretching the strokes.
export function shorePose(t){
  if(t<6) return t;
  if(t<9.5) return 6;
  if(t<13.5) return t-3.5;
  if(t<18) return 10;
  return Math.min(26,t-8);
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
 uniform float t,course,wet,shadow,burst;
 ${noise}
 void main(){
 #include <logdepthbuf_fragment>
 vec3 view=normalize(cameraPosition-p);
 vec2 q=p.xz-vec2(course,0);
 vec3 col; float alpha=1.;
 ${code}
 gl_FragColor=vec4(col,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
 }`});
}

export function createShore(){
 const scene=new T.Scene(), focus=new T.Vector3(), origin=new T.Vector3();
 const uniforms=Object.fromEntries(['t','course','wet','shadow','burst'].map(k=>[k,{value:0}]));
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
   const curve=s(Math.abs(z),2,15)*(2.3*Math.sin(.39*z)+.8*Math.sin(z));
   pos.setY(i,beachHeight(pos.getX(i)-curve));
 }
 scene.add(new T.Mesh(sandGeo,surface(uniforms,`
  float grain=n(p.xz*85.)*.21+n(p.xz*1.9)*.16+n(p.xz*.24)*.13;
  float ripples=sin(p.x*18.+n(p.xz*1.2)*5.);
  col=vec3(.85,.59,.34)*(.54+grain+.035*ripples);
  col*=.56+.44*smoothstep(.0,.38,p.y+.07*n(p.xz*1.6));
  col*=1.-shadow*.64*exp(-dot(q*vec2(.36,.68),q*vec2(.36,.68)));
  col=mix(col,vec3(.005,.085,.11),smoothstep(.0,1.,-p.y));
  col=mix(col,vec3(.98,.78,.62),smoothstep(26.,110.,distance(p,cameraPosition)));
 `)));
 const water=surface(uniforms,`
  vec2 v=p.xz;
  float d=length(q);
  float a=n(v*vec2(1.6,4.)+t*.51)+.5*n(v*vec2(4.,13.)-t*.75);
  float b=n(v*.47-t*.22);
  float shore=v.x-6.-smoothstep(2.,15.,abs(v.y))*(2.3*sin(.39*v.y)+.8*sin(v.y))+.28*sin(v.y*1.7+t*2.)+.35*(a-.6);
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
  alpha=1.-.52*clear*(1.-smoothstep(.68,1.3,foam*a));
  col=mix(col,vec3(1.26,.89,.67),smoothstep(48.,230.,distance(cameraPosition,p)));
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
 let seed=726;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 for(let i=0;i<140;i++){
   const far=i<80;
   const x=far?rand()*145-65:rand()*12-5;
   const z=(i%2?1:-1)*(far?37+rand()*36:4+rand()*14);
   const size=far?1+rand()*7:.045+rand()**4*.65;
   const rock=new T.Mesh(stone,new T.MeshStandardMaterial({color:far?0x445a63:0x796954,flatShading:true}));
   rock.position.set(x,Math.max(0,beachHeight(x))-size*.27,z);
   rock.rotation.y=rand()*6;
   rock.scale.set(size*1.7,size*.82,size);
   scene.add(rock);
 }
 const points=new T.BufferGeometry(), drops=new T.BufferAttribute(new Float32Array(450*3),3);
 points.setAttribute('position',drops);
 const spray=new T.Points(points,new T.PointsMaterial({color:0xe1ffff,size:.065,transparent:true,opacity:.78,depthWrite:false}));
 spray.frustumCulled=false;
 scene.add(spray);
 const seeds=Array.from({length:drops.count},()=>[rand(),rand()*6.283,rand()]);
 function update(t){
   const swim=s(t,9.5,13.5), rise=s(t,18,24), launch=s(t,30,35);
   const walk=Math.max(0,t-3.5);
   const x=2.15*walk+1.3*Math.max(0,t-11)-3.45*Math.max(0,t-18);
   const flight=Math.max(0,t-30);
   const base=lerp(.95+beachHeight(x),-.06,swim);
   const y=base-.66*s(t,17,18.4)+.66*s(t,18.4,20.5)-1.18*rise;
   const wet=s(t,5,9)*(1-s(t,20,24));
   const burst=s(t,18.8,21.7)*(1-s(t,23,25))+s(t,29,30)*(1-s(t,30,32));
   const run=Math.min(flight,4);
   const course=x+run*run*1.35+Math.max(0,flight-4)*10.8;
   const bank=launch*Math.sin(flight*.83);
   const ascent=launch*8+Math.max(0,flight-4)*.63+bank*1.2;
   const depart=s(t,41,46);
   origin.set(course,y+ascent,bank*3.1);
   focus.set(course-9*s(t,32,35)-30*depart,Math.max(.45,y+.48)+rise*2.25+
     3.25*s(t,29,32)+ascent+launch*1.7-depart*5,bank*2);
   for(const [k,v] of Object.entries({course,t,wet,burst,shadow:1-s(t,29,31)})) uniforms[k].value=v;
   for(let i=0;i<seeds.length;i++){
     const [offset,angle,force]=seeds[i], age=(offset+t*1.35)%1;
     const r=1.35+age*(1.2+force);
     drops.setXYZ(i,x+Math.cos(angle)*r-(1-burst)*age*3,
       age*(1-age)*(1+force*2+burst*13)-.08,Math.sin(angle)*r);
   }
   drops.needsUpdate=true;
   points.setDrawRange(0,Math.floor(450*Math.max(wet*.24,burst)));
   return {origin,focus,swim,flight,course,x,y,floor:beachHeight,speed:t<3.5?0:t<11?2.15:t<18?3.45:run*2.7};
 }
 function place(rig,state,t){
   const {origin,swim,flight}=state;
   rig.position.copy(origin);
   rig.scale.set(hullLengthScale,1,1);
   rig.rotation.set(.055*swim*Math.sin(t*4)* (1-s(t,18,19)),.09*Math.sin(t*Math.PI)*swim*(1-s(t,18,20)),0);
   rig.rotateY(-.12*s(flight,1,4)*Math.cos(flight*.83));
   rig.rotateZ(-.19*Math.sin(Math.PI*s(flight,0,4)));
   scene.add(rig);
 }
 return {scene,focus,update,place};
}
