import * as T from '../../../vendor/three.module.js';
import { GLTFLoader } from '../../../vendor/GLTFLoader.js';

export async function createQinEstate(renderer){
const scene=new T.Scene(),camera=new T.PerspectiveCamera(62,1,.06,40000);
scene.background=new T.Color(0x91b2c5);scene.fog=new T.FogExp2(0x91b2c5,.00015);
scene.add(new T.HemisphereLight(0xffe0ad,0x564136,1.6));
const sun=new T.DirectionalLight(0xffe4ba,2.4);sun.position.set(-400,900,500);scene.add(sun);
const estateRoot=new T.Group();estateRoot.position.y=-8;scene.add(estateRoot);
let roomGroup,animated=[];
const loader=new GLTFLoader();
const base=new URL('../',import.meta.url);
const [site,gltf,image]=await Promise.all([
 fetch(new URL('site.json',base)).then(r=>{if(!r.ok)throw Error('Site metadata unavailable');return r.json()}),
 loader.loadAsync(new URL('terrain-lod.glb',base).href),
 new T.TextureLoader().loadAsync(new URL('terrain-imagery.jpg',base).href)
]);
const mound=site.markers.find(m=>m.kind==='mound');
const y=mound.elevation-site.heightRange[0], step=site.resolutionMeters;
image.colorSpace=T.SRGBColorSpace;image.anisotropy=renderer.capabilities.getMaxAnisotropy();
const land=gltf.scene;land.position.set(-mound.x,-y,-mound.z);scene.add(land);
land.traverse(o=>{
 if(!o.isMesh)return;
 const g=o.geometry,p=g.attributes.position,n=g.attributes.normal,uv=[],colors=[];
 for(let i=0;i<p.count;i++){
  uv.push((p.getX(i)/step+256.5)/513,1-(p.getZ(i)/step+256.5)/513);
  const v=.78+.22*Math.max(0,(-.4*n.getX(i)+.9*n.getY(i)+.5*n.getZ(i))/1.1);
  colors.push(v,v,v);
 }
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 const material=new T.MeshBasicMaterial({map:image,vertexColors:true,side:T.DoubleSide,toneMapped:false,fog:false});
 // The only opening is the entrance stairwell. The surrounding surface stays solid.
 material.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 terrainP;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nterrainP=position;');
  shader.fragmentShader='varying vec3 terrainP;\nfloat grainHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}' +
   'float grainNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(grainHash(i),grainHash(i+vec2(1,0)),f.x),mix(grainHash(i+vec2(0,1)),grainHash(i+vec2(1,1)),f.x),f.y);}' +
   '\n'+shader.fragmentShader.replace('#include <map_fragment>',
   'if(abs(terrainP.x - ('+mound.x.toFixed(3)+')) < 2.65 && terrainP.z > '+(mound.z+59.4).toFixed(3)+' && terrainP.z < '+(mound.z+69).toFixed(3)+') discard;\n#include <map_fragment>\n' +
   'float d=length(cameraPosition-(terrainP-vec3('+mound.x.toFixed(3)+','+y.toFixed(3)+','+mound.z.toFixed(3)+')));' +
   'float detail=(grainNoise(terrainP.xz*1.7)-.5)*.28+(grainNoise(terrainP.xz*.35)-.5)*.22;' +
   'diffuseColor.rgb*=1.+detail*(1.-smoothstep(25.,120.,d));');
 };
 o.material=material;
});
land.updateMatrixWorld(true);
const ray=new T.Raycaster();
function surfaceAt(z){
 ray.set(new T.Vector3(0,2000,z),new T.Vector3(0,-1,0));
 return ray.intersectObject(land,true)[0]?.point.y ?? 0;
}
const box=new T.BoxGeometry(1,1,1), sphere=new T.SphereGeometry(1,16,12);
const cyl=new T.CylinderGeometry(1,1,1,24), cone=new T.CylinderGeometry(.75,1,1,16);
let seed=731;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
function texture(kind){
 const c=document.createElement('canvas');c.width=c.height=512;
 const ctx=c.getContext('2d'), img=ctx.createImageData(512,512);
 const base=kind==='earth'?[127,83,52]:kind==='tile'?[76,65,51]:[126,43,29];
 for(let y=0;y<512;y++)for(let x=0;x<512;x++){
  const i=(y*512+x)*4;
  const grain=(rand()-.5)*22;
  const band=kind==='earth'?7*Math.sin(y*.26+Math.sin(x*.037)*.8)+5*Math.sin(y*.061):4*Math.sin(x*.19+Math.sin(y*.014)*2);
  for(let k=0;k<3;k++)img.data[i+k]=base[k]+grain+band;
  img.data[i+3]=255;
 }
 ctx.putImageData(img,0,0);
 if(kind==='tile'){
  ctx.strokeStyle='#28251e';ctx.lineWidth=5;ctx.strokeRect(0,0,512,512);
  ctx.strokeStyle='#9d8055';ctx.lineWidth=2;ctx.strokeRect(10,10,492,492);
  ctx.save();ctx.translate(256,256);ctx.rotate(Math.PI/4);ctx.strokeRect(-82,-82,164,164);ctx.strokeRect(-60,-60,120,120);ctx.restore();
 }
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=renderer.capabilities.getMaxAnisotropy();return t;
}
const earthTex=texture('earth'),tileTex=texture('tile'),redTex=texture('red');
function mat(color,extra={}){return new T.MeshStandardMaterial({color,roughness:.85,...extra})}
const earth=mat(0xffffff,{map:earthTex}),tile=mat(0xffffff,{map:tileTex}),
 red=mat(0xffffff,{map:redTex}),gold=mat(0xdca94e,{metalness:.66,roughness:.32}),
 dark=mat(0x35251d),jade=mat(0x24877a,{metalness:.28,roughness:.28}),
 clay=mat(0xad6841),silver=mat(0xabbfc4,{metalness:.67,roughness:.27}),
 glow=mat(0xffc773,{emissive:0xff9b38,emissiveIntensity:1.8}),
 star=new T.MeshBasicMaterial({color:0xffe5a3});
function shape(parent,geo,material,x,y,z,a,b,c){
 const m=new T.Mesh(geo,material);m.position.set(x,y,z);m.scale.set(a,b,c);parent.add(m);return m;
}
function block(p,m,x,y,z,a,b,c){return shape(p,box,m,x,y,z,a,b,c)}
function ball(p,m,x,y,z,a,b,c){return shape(p,sphere,m,x,y,z,a,b,c)}
function column(p,x,z,h){
 shape(p,cyl,dark,x,.19,z,.57,.38,.57);
 shape(p,cyl,gold,x,.41,z,.49,.09,.49);
 shape(p,cone,red,x,h/2+.35,z,.39,h-.55,.39);
 shape(p,cyl,gold,x,h-.04,z,.42,.13,.42);
 block(p,red,x,h+.15,z,1,.34,1);
 block(p,gold,x,h+.34,z,1.13,.07,1.13);
}
function lantern(p,x,z){
 shape(p,cyl,gold,x,.34,z,.34,.16,.34);
 shape(p,cyl,dark,x,.77,z,.11,.78,.11);
 shape(p,cone,gold,x,1.12,z,.38,.15,.38);
 ball(p,glow,x,1.47,z,.28,.39,.28);
 shape(p,cone,gold,x,1.82,z,.35,.15,.35);
}
function keeper(p,x,z,side){
 const g=new T.Group();p.add(g);g.position.set(x,0,z);g.rotation.y=side>0?-Math.PI/2:Math.PI/2;
 block(g,dark,0,.09,0,.72,.18,.7);
 shape(g,cone,clay,0,.69,0,.35,1.06,.35);
 ball(g,clay,0,1.21,0,.36,.24,.23);
 ball(g,clay,0,1.54,0,.2,.24,.2);
 shape(g,cyl,clay,0,1.75,0,.2,.13,.2);
 ball(g,clay,0,1.85,0,.12,.13,.12);
 for(const s of [-1,1]){
  const arm=ball(g,clay,s*.32,1.12,.1,.13,.31,.14);arm.rotation.x=-.5;
  ball(g,clay,s*.12,1.02,.23,.13,.11,.12);
 }
 for(let i=0;i<3;i++)block(g,gold,0,.88+i*.13,.22,.43,.025,.025);
}
function gate(p,z){
 for(const x of [-2.15,2.15]){
  block(p,red,x,2.1,z,.48,4.2,.62);
  block(p,gold,x,.32,z,.62,.22,.74);
 }
 block(p,red,0,4.12,z,4.9,.54,.8);
 block(p,gold,0,4.43,z,5.15,.12,.85);
 block(p,red,0,4.66,z,5.5,.35,1);
 const ring=new T.TorusGeometry(.35,.045,8,40);
 const seal=shape(p,ring,gold,0,4.13,z+.43,1,1,1);
}
function batchStatic(root, excluded){
 root.updateWorldMatrix(true,true);
 const inverse=new T.Matrix4().copy(root.matrixWorld).invert();
 const batches=new Map();
 function visit(o){
  if(excluded.has(o))return;
  if(o.isMesh){
   const key=o.geometry.uuid+':'+o.material.uuid;
   if(!batches.has(key))batches.set(key,[]);
   batches.get(key).push(o);
  }
  for(const child of [...o.children])visit(child);
 }
 visit(root);
 for(const objects of batches.values()){
  if(objects.length<2)continue;
  const batch=new T.InstancedMesh(objects[0].geometry,objects[0].material,objects.length);
  objects.forEach((o,i)=>{batch.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld));o.removeFromParent()});
  batch.instanceMatrix.needsUpdate=true;root.add(batch);
 }
}

function build(index){
 roomGroup=new T.Group();estateRoot.add(roomGroup);const p=roomGroup;animated=[];
 // Individual floor tiles give the near view a readable scale.
 for(let x=-4;x<=4;x++)for(let z=-8;z<=8;z++)
  block(p,tile,x,-.075,z,.995,.15,.995);
 block(p,earth,-4.7,2.6,0,.5,5.4,17.5);
 block(p,earth,4.7,2.6,0,.5,5.4,17.5);
 block(p,earth,-3.5,2.6,-8.65,2.4,5.4,.5);
 block(p,earth,3.5,2.6,-8.65,2.4,5.4,.5);
 block(p,earth,0,4.95,-8.65,4.6,.7,.5);
 for(const s of [-1,1]){
  for(let z=-7;z<=7;z+=2){
   block(p,dark,s*4.42,.36,z,.13,.55,1.95);
   block(p,gold,s*4.34,.62,z,.06,.055,1.95);
   block(p,red,s*4.4,3.95,z,.18,.17,1.96);
  }
  for(let z=-6;z<=6;z+=4){
   column(p,s*3.45,z,4.65);lantern(p,s*2.8,z+.65);
  }
 }
 gate(p,-8.28);
 if(index!==3){
  block(p,dark,0,5.25,0,9.4,.25,17.5);
  for(let z=-8;z<=8;z+=2){
   block(p,red,0,5.03,z,9,.3,.28);
   block(p,gold,0,4.86,z,8.6,.045,.12);
  }
 }
 if(index===0){
  for(const s of [-1,1])for(let z=-5;z<=5;z+=2){
   block(p,red,s*4.31,2.2,z,.12,2.35,1.45);
   block(p,gold,s*4.22,2.2,z,.04,1.75,1.08);
   block(p,jade,s*4.18,2.2,z,.04,1.55,.88);
  }
 }
 if(index===1){
  for(const s of [-1,1])for(let z=-6.4;z<=5.6;z+=1.5)keeper(p,s*1.75,z,s);
 }
 if(index===2){
  const river=mat(0x8db7bc,{metalness:.8,roughness:.2,emissive:0x154b56,emissiveIntensity:.5});
  for(const s of [-1,1]){
   let prev=null;
   for(let j=0;j<=70;j++){
    const z=7.8-j*.225,x=s*(1.45+.62*Math.sin(z*.85));
    const m=block(p,river,x,.019,z,.36,.025,.32);
    block(p,gold,x+s*.22,.028,z,.045,.025,.31);
    if(j%5===0){const spark=ball(p,star,x,.07,z,.045,.035,.045);animated.push({m:spark,s,z})}
   }
  }
 }
 if(index===3){
  const dome=new T.Group();p.add(dome);dome.position.set(0,4.15,0);animated.push({dome});
  const shell=new T.Mesh(new T.SphereGeometry(8,48,24,0,Math.PI*2,0,Math.PI/2),mat(0x173747,{side:T.BackSide,metalness:.35}));
  shell.scale.y=.5;dome.add(shell);
  for(let i=0;i<220;i++){
   const a=rand()*Math.PI*2, v=rand()*1.4, r=7.88*Math.sin(v);
   ball(dome,star,Math.cos(a)*r,3.94*Math.cos(v),Math.sin(a)*r,.035,.035,.035);
  }
  batchStatic(dome,new Set());
  const disc=shape(p,new T.TorusGeometry(1.15,.12,12,64),jade,0,.09,0,1,1,1);disc.rotation.x=Math.PI/2;
  shape(p,cyl,gold,0,.035,0,.85,.07,.85);
 }
 if(index===4){
  block(p,dark,0,.22,-3.2,4.7,.44,4);
  block(p,gold,0,.45,-3.2,4.4,.08,3.8);
  block(p,jade,0,.56,-3.2,4.1,.18,3.6);
  for(const x of [-1.8,1.8])for(const z of [-4.7,-1.7])column(p,x,z,3.2);
  block(p,red,0,3.92,-3.2,4.7,.4,4);
  block(p,gold,0,4.16,-3.2,4.9,.08,4.1);
  ball(p,jade,0,1.08,-3.4,.62,.42,.5);
  shape(p,cyl,gold,0,.77,-3.4,.69,.12,.6);
 }
 const activeLight=new T.PointLight(0xffbd72,75,19,2);activeLight.position.set(0,3.7,1);p.add(activeLight);
 const far=new T.PointLight(0xffd791,55,14,2);far.position.set(0,3,-6);p.add(far);
 batchStatic(p,new Set(animated.map(a=>a.dome||a.m)));
 p.position.z=36-index*18;
 p.visible=true;
 return {group:p,animated};
}

const models=[];
for(let i=0;i<5;i++)models.push(build(i));
const entrance=new T.Group();scene.add(entrance);
const top=surfaceAt(69), bottom=-8, steps=48;
for(let i=0;i<steps;i++){
 const z=69-(i+.5)*25/steps, h=top+(bottom-top)*(i+1)/steps;
 block(entrance,dark,0,h-.12,z,4.9,.24,25/steps+.015);
 for(const side of [-1,1]){
  const rim=Math.max(surfaceAt(z)+.25,h+.3);
  block(entrance,earth,side*2.57,(h+rim)/2,z,.4,rim-h,25/steps+.02);
  block(entrance,gold,side*2.29,h+.015,z,.09,.04,25/steps);
 }
}
// Beyond the open entrance landing, the stair passes under solid ground.
block(entrance,earth,0,top-.9,51.7,5.55,.4,15.5);
const threshold=new T.Group();entrance.add(threshold);
threshold.position.set(0,top,67);
gate(threshold,0);
for(const side of [-1,1]){
 block(threshold,earth,side*4.35,1.52,-.4,2.15,3.4,2.1);
 block(threshold,dark,side*4.35,.18,-.4,2.4,.36,2.35);
 block(threshold,gold,side*4.35,3.22,-.4,2.35,.12,2.2);
}
block(threshold,red,0,4.93,0,7.5,.22,1.45);
block(threshold,gold,0,5.07,0,7.7,.07,1.55);
for(const side of [-1,1]){
 column(threshold,side*3.1,0,4.65);
 lantern(threshold,side*3.3,1.2);
}
batchStatic(threshold,new Set());
let index=-1,fromZ=95,fromY=top+6,targetZ=95,targetY=top+6,start=0;
const names=['Surface entrance','The Vermilion Gate','Court of the Clay Keepers','The Silver Rivers','The Celestial Vault','The Jade Residence'];
const lines=[
 'Approach the fictional entrance and descend the stair beneath the mound.',
 'Vermilion columns frame the first hall.',
 'Clay keepers stand along the central aisle.',
 'Silver channels follow an imagined landscape.',
 'A turning canopy carries the stars.',
 'The jade pavilion stands at the end of the estate. The actual chamber remains unexcavated.'
];
function go(i,now=performance.now()){
 i=Math.max(0,Math.min(5,i));
 fromZ=camera.position.z||95;fromY=camera.position.y||top+6;
 index=i;targetZ=i===0?95:36-(i-1)*18+5.8;
 targetY=i===0?top+6:-8+1.72;start=now;
}
function draw(renderer,now,aspect,yaw,pitch,zoom){
 const t=T.MathUtils.clamp((now-start)/2200,0,1), u=t*t*(3-2*t);
 let z=T.MathUtils.lerp(fromZ,targetZ,u), h=T.MathUtils.lerp(fromY,targetY,u);
 // Descend along the stair during the first entrance, keeping the camera above the treads.
 if(index===1&&fromZ>44&&t<1){
  const q=T.MathUtils.smoothstep(t,0,1);
  z=T.MathUtils.lerp(fromZ,targetZ,q);
  h=z>69?top+2+(z-69)*.15:T.MathUtils.lerp(top+2,-8+1.72,T.MathUtils.clamp((69-z)/25,0,1));
 }
 if(index===0&&fromZ<44&&t<1){
  z=T.MathUtils.lerp(fromZ,targetZ,u);
  h=z<44?-8+1.72:T.MathUtils.lerp(-8+1.72,top+6,T.MathUtils.clamp((z-44)/51,0,1));
 }
 camera.position.set(0,h,z);camera.rotation.order='YXZ';
 camera.rotation.set(pitch-(index===0?.12:0),yaw,0);
 camera.aspect=aspect;camera.fov=T.MathUtils.clamp(62*zoom,35,90);camera.updateProjectionMatrix();
 for(const model of models)for(const a of model.animated){
  if(a.dome)a.dome.rotation.y=now*.00007;
  else a.m.position.y=.07+.025*Math.sin(now*.003+a.z);
 }
 renderer.render(scene,camera);
}
go(0,performance.now()-3000);
return {go,draw,names,lines,get index(){return index}};
}
