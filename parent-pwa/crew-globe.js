import * as THREE from './vendor/three.module.js';

const gpu=new THREE.WebGLRenderer({alpha:true,antialias:true});
gpu.setSize(932,932,false);
const world=new THREE.Scene(),camera=new THREE.OrthographicCamera(-233,233,233,-233,.1,2000);
camera.position.z=700;
world.add(new THREE.AmbientLight(0xbad8ff,1.45));
const sun=new THREE.DirectionalLight(0xfff4db,2.2);
sun.position.set(-3,4,5);world.add(sun);
const shapes=new Map(),loader=new THREE.TextureLoader();
const sphere=new THREE.SphereGeometry(1,160,96);
let dirty=true,previous='',published=0,host,canvas,ctx,room,locations=[];
const send=document.createElement('canvas');send.width=send.height=224;
fetch('/heritage/catalog.json').then(r=>r.json()).then(rows=>{
 fetch('/heritage/national-parks.json').then(r=>r.json()).catch(()=>[]).then(parks=>{
  locations=(rows.map(r=>r.location||({'1567':[50.851944,2.891111],'868':[45.047,3.883]})[r.id])
   .concat(parks.map(r=>r.location).filter(Boolean)))
   .map(([a,b])=>[Math.sin(a*Math.PI/180),Math.cos(a*Math.PI/180),b*Math.PI/180]);dirty=true;
 });
});
function planet(name,x,y,r,s){
 let mesh=shapes.get(name);
 if(!mesh){
  const material=new THREE.MeshLambertMaterial({color:name==='Earth'?0x2075a7:0xb7b0aa});
  mesh=new THREE.Mesh(sphere,material);world.add(mesh);shapes.set(name,mesh);
  const url=name==='Earth'?'/observations/earth-blue-marble.webp':name==='Moon'?'/lunar/moon.jpg':'/sky/planets/'+name.toLowerCase()+'.jpg';
  loader.load(url,t=>{t.colorSpace=THREE.SRGBColorSpace;material.color.set(0xffffff);material.map=t;material.needsUpdate=true;dirty=true});
 }
 mesh.visible=true;mesh.position.set(x,-y,0);mesh.scale.setScalar(r);
 mesh.rotation.set(name==='Earth'?s.lat:.15,-Math.PI/2-s.lon,0);
}
function circle(x,y,r,color,line=0){
 ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
 if(line){ctx.lineWidth=line;ctx.strokeStyle=color;ctx.stroke()}else{ctx.fillStyle=color;ctx.fill()}
}
function label(t,x,y){
 ctx.fillStyle='#e8f8ff';ctx.font='600 12px system-ui';ctx.textAlign='center';ctx.fillText(t,x,y);
}
function paint(s){
 ctx.setTransform(2,0,0,2,466,466);ctx.clearRect(-233,-233,466,466);
 for(const m of shapes.values())m.visible=false;
 camera.zoom=s.level?1:2**Math.max(0,s.zoom);camera.updateProjectionMatrix();
 const R=161*camera.zoom;
 if(!s.level){
  planet('Earth',0,0,161,s);
  circle(0,0,R+2,'#62cfff60',4);
 }else if(s.level<3){
  const other=s.level===1?'Moon':'Mars';
  planet('Earth',-66,0,79,s);planet(other,111,-12,s.level===1?24:43,s);
  circle(-66,0,178,'#82c9ea55',.8);label('Earth',-66,103);label(other,111,62);
 }else{
  const names=['Mercury','Venus','Earth','Mars','Jupiter','Saturn','Uranus','Neptune'];
  const radii=[4,7,8,6,16,14,10,9];
  const turns=[.32,2.6,4.5,5.45,3.45,1.12,2.3,5.8];
  names.forEach((name,i)=>{
   const d=33+i*19.4,a=turns[i]+s.lon*.25,x=d*Math.cos(a),y=d*Math.sin(a);
   circle(0,0,d,'#84bad15c',.75);planet(name,x,y,radii[i],s);
   if(i===5){ctx.beginPath();ctx.ellipse(x,y,23,6,-.3,0,Math.PI*2);ctx.strokeStyle='#ffe6be';ctx.lineWidth=2;ctx.stroke()}
  });
  const glow=ctx.createRadialGradient(0,0,6,0,0,36);glow.addColorStop(0,'#fff8bf');glow.addColorStop(.5,'#fb982187');glow.addColorStop(1,'#ffb00000');
  circle(0,0,36,glow);circle(0,0,13,'#ffe098');
 }
 gpu.render(world,camera);ctx.drawImage(gpu.domElement,-233,-233,466,466);
 if(!s.level){
  const cos=Math.cos(s.lat),sin=Math.sin(s.lat);
  for(const [a,b,l] of locations){
   const z=b*Math.cos(l-s.lon);
   if(a*sin+z*cos<.03)continue;
   const x=R*b*Math.sin(l-s.lon),y=R*(z*sin-a*cos);
   if(Math.abs(x)>232||Math.abs(y)>232)continue;
   circle(x,y,Math.min(3,1.05+Math.max(0,s.zoom)*.37),'#ffda80d9');
  }
  circle(0,0,9,'#071923',3.2);circle(0,0,9,'#a7fff0',1.6);circle(0,0,2,'#fff7c7');
 }
}
function bind(){
 const points=new Map();let spacing=0,start,deltaX=0,deltaY=0,deltaZ=0,inflight=false;
 const point=e=>{const b=canvas.getBoundingClientRect();return [(e.clientX-b.left)*466/b.width-233,(e.clientY-b.top)*466/b.height-233]};
 async function move(op,x,y){
  await fetch('/api/crew-scope',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room,op,x:Math.round(x),y:Math.round(y)}),signal:AbortSignal.timeout(1500)}).catch(()=>{});
 }
 async function flush(){
  if(inflight)return;
  inflight=true;
  while(Math.abs(deltaX)+Math.abs(deltaY)+Math.abs(deltaZ)>=1){
   const x=deltaX,y=deltaY,z=deltaZ;deltaX=deltaY=deltaZ=0;
   if(z)await move('Z',Math.max(-300,Math.min(300,z)),0);
   else await move('G',x,y);
  }
  inflight=false;
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,point(e));start=points.size===1?point(e):null};
 canvas.onpointermove=e=>{
  const old=points.get(e.pointerId);if(!old)return;
  const p=point(e);points.set(e.pointerId,p);
  if(points.size===2){
   const [a,b]=points.values(),d=Math.hypot(a[0]-b[0],a[1]-b[1]);
   if(spacing>5&&d>5)deltaZ+=145*Math.log2(d/spacing);
   spacing=d;
  }else{deltaX+=p[0]-old[0];deltaY+=p[1]-old[1]}
  flush();
 };
 canvas.onpointerup=e=>{
  const [x,y]=point(e);if(start&&Math.hypot(x-start[0],y-start[1])<5)move('K',x,y);
  points.delete(e.pointerId);start=null;spacing=0;
 };
 canvas.onpointercancel=e=>{points.delete(e.pointerId);spacing=0;start=null};
 canvas.onwheel=e=>{e.preventDefault();deltaZ-=Math.sign(e.deltaY)*Math.min(100,Math.abs(e.deltaY)*.85);flush()};
}
export async function render(main,s,code,scene){
 if(host!==main||!canvas?.isConnected){
  room=code;host=main;canvas=document.createElement('canvas');canvas.width=canvas.height=932;
  canvas.setAttribute('aria-label','Drag to turn Earth. Pinch or scroll to change scale.');
  main.replaceChildren(canvas);ctx=canvas.getContext('2d');bind();dirty=true;
 }
 const key=[s.lat,s.lon,s.zoom].join(':');
 if(dirty||key!==previous){
  paint(s);dirty=false;previous=key;published=0;
 }
 if(!document.hidden&&performance.now()-published>900||!document.hidden&&!published){
  published=performance.now();send.getContext('2d').drawImage(canvas,0,0,224,224);
  const body=await new Promise(resolve=>send.toBlob(resolve,'image/jpeg',.79));
  if(body)fetch('/api/crew-fpv',{method:'POST',headers:{'X-Room':room,'X-Scene':scene},body,signal:AbortSignal.timeout(1100)}).catch(()=>{});
 }
}
