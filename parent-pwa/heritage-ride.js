import * as THREE from './vendor/three.module.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { MeshoptDecoder } from './vendor/meshopt-decoder-1.3.0.js';
import { createStreamTerrain } from './saucer-stream-terrain.js';
import { machu } from './heritage/story/machu.js';

// Origins in the site builders, before centering the camera. Local axes are
// metres east and south. Tikal's plaza has a separate survey bearing.
const sites = {
  395: ['pisa-395',43.723285,10.395727],
  592: ['borobudur-592',-7.60794,110.203818],
  274: ['machu-274',-13.1635,-72.5445],
  64: ['tikal-64',17.222132,-89.623610,8.5]
};
// Level foundation extents and approximate ground heights in metres,
// checked against z14 Terrarium. Borobudur's summit includes the temple.
const foundations=[
  [395,155,115,10],[592,68,68,260],[64,86,36,304]
].map(([id,width,depth,base])=>({north:sites[id][1],east:sites[id][2],width,depth,base}));
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const models = new Map();
const {degToRad,radToDeg,smoothstep,lerp} = THREE.MathUtils;
const grid=machu.elevationGrid;
const dem=new Float32Array(Uint8Array.from(atob(grid.url.split(',')[1]),c=>c.charCodeAt(0)).buffer);
let renderer,world,camera,current,goal,frame,site,stream,landscape;

// Keep the surveyed site on its original datum. Outside the site, blend
// smoothly into the same Terrarium terrain used for the rest of the flight.
function localHeight(lat,lon,raw){
  const x=radToDeg(lon),y=radToDeg(lat);
  const col=(x-grid.west)/grid.lonStep,row=(y-grid.south)/grid.latStep;
  const edge=Math.min(col,row,grid.width-1-col,grid.height-1-row);
  if(edge>0){
    const offset=Math.floor(row)*grid.width+Math.floor(col);
    const sample=i=>lerp(dem[i],dem[i+1],col%1);
    return lerp(raw,lerp(sample(offset),sample(offset+grid.width),row%1),smoothstep(edge,0,grid.blendCells));
  }
  // The other GLBs have level foundations. Keep terrain variation outside
  // each footprint while providing a single datum below the buildings.
  for(const {north,east,width,depth,base} of foundations){
    if(Math.abs(y-north)>.003||Math.abs(x-east)>.005)continue;
    const dx=(x-east)*111195*Math.cos(lat),dz=(north-y)*111195;
    const distance=Math.max(Math.abs(dx)-width,Math.abs(dz)-depth);
    return lerp(base,raw,smoothstep(distance,0,90));
  }
  return raw;
}
function setup(){
  renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  world=new THREE.Scene();
  world.background=new THREE.Color(0xb9d4e0);
  camera=new THREE.PerspectiveCamera(43,1,.005,130);
  const sun=new THREE.DirectionalLight(0xffeed1,2.3);
  sun.position.set(3,5,2);
  landscape=new THREE.Group();
  world.add(landscape,sun,new THREE.HemisphereLight(0xfff8ec,0x879475,1.8));
  const none=new THREE.Vector4(1,1,-1,-1);
  stream=createStreamTerrain(landscape,none,none,{
    rootZoom:13, requireImagery:true, unlitImagery:true, denseGround:true, localHeight
  });
  window.addEventListener('resize',()=>{if(site)draw()});
}
function mount(id,asset,figure,location){
  const [,latitude,longitude,bearing=0]=sites[id]||[null,...location];
  const lat=degToRad(latitude),lon=degToRad(longitude);
  const normal=new THREE.Vector3(Math.cos(lat)*Math.cos(lon),Math.sin(lat),Math.cos(lat)*Math.sin(lon));
  const east=new THREE.Vector3(-Math.sin(lon),0,Math.cos(lon));
  stream.rebase(normal,east,new THREE.Vector3().crossVectors(normal,east));
  const model=new THREE.Group();
  if(!asset){
    landscape.scale.setScalar(1/600);
    landscape.position.set(0,0,0);
    world.add(model);
    world.fog=new THREE.Fog(0xb9d4e0,2.5,12);
    site={id,lat,lon,figure,model,span:600,aim:0,terrainOnly:true};
    const canvas=renderer.domElement;
    canvas.dataset.terrain="loading";canvas.dataset.tiles="0";canvas.hidden=true;
    figure.prepend(canvas);
    return;
  }
  asset.rotation.y=-degToRad(bearing);
  model.add(asset);
  const bounds=new THREE.Box3().setFromObject(model);
  const size=bounds.getSize(new THREE.Vector3()),center=bounds.getCenter(new THREE.Vector3());
  const span=Math.max(size.x,size.z);
  model.scale.setScalar(1/span);
  model.position.set(-center.x,-bounds.min.y,-center.z).multiplyScalar(1/span);
  landscape.scale.copy(model.scale);
  landscape.position.copy(model.position);
  if(id!==274)landscape.position.y-=localHeight(lat,lon,0)/span;
  world.add(model);
  world.fog=new THREE.Fog(0xb9d4e0,850/span,6100/span);
  site={id,lat,lon,figure,model,span,aim:(size.y/span)*(id===274 ? .68:.44)};
  const canvas=renderer.domElement;
  canvas.dataset.terrain='loading';
  canvas.dataset.tiles='0';
  canvas.hidden=true;
  figure.prepend(canvas);
}
function draw(){
  const {figure,aim,lat,lon}=site;
  const w=figure.clientWidth,h=figure.clientHeight;
  if(!w||!h||!figure.isConnected)return;
  const canvas=renderer.domElement;
  if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))
    renderer.setSize(w,h,false);
  camera.aspect=w/h;
  const {angle,height}=current;
  const radius=(1.06+.17*height)*Math.max(1,1.1/camera.aspect);
  let altitude=height;
  if(site.terrainOnly){
    const base=stream.sample(lat,lon);
    if(!Number.isFinite(base))return;
    landscape.position.y=-base/site.span;
    // Clear nearby ridges along the sightline for steep sites.
    for(let i=1;i<=12;i++){
      const d=radius*site.span*i/12/6371000;
      const ground=stream.sample(lat-d*Math.cos(angle),lon+d*Math.sin(angle)/Math.cos(lat));
      if(Number.isFinite(ground))altitude=Math.max(altitude,(ground-base+8)/site.span*12/i);
    }
    figure.dataset.altitude=Math.round(altitude*site.span);
  }
  camera.position.set(radius*Math.sin(angle),altitude,radius*Math.cos(angle));
  camera.fov=(site.id===274?34:43)*(figure.dataset.detail ? .85:1);
  camera.updateProjectionMatrix();
  camera.lookAt(0,aim,0);
  if(!Number.isFinite(stream.sample(lat,lon)))return;
  renderer.render(world,camera);
  // Sample before WebGL discards its drawing buffer.
  if(site.figure.dataset.helm==='on'){
    const n=Math.min(canvas.width,canvas.height);
    preview.getContext('2d').drawImage(canvas,(canvas.width-n)/2,(canvas.height-n)/2,n,n,0,0,224,224);
    previewReady=true;
  }
  canvas.hidden=false;
  canvas.dataset.terrain=stream.detailReady?'detailed':'streaming';
  canvas.dataset.tiles=stream.photos;
}
function animate(){
  frame=null;
  if(!site||!current)return;
  let moving=false;
  for(const key of ['angle','height']){
    const delta=goal[key]-current[key];
    if(Math.abs(delta)>.001){current[key]+=delta*.24;moving=true}
    else current[key]=goal[key];
  }
  draw();
  if(moving)frame=requestAnimationFrame(animate);
}
const preview=document.createElement("canvas");
preview.width=preview.height=224;
let previewReady=false;
export function cockpit(){
  if(!previewReady)return;
  return new Promise(resolve=>preview.toBlob(resolve,"image/jpeg",.72));
}
export function clear(){
  previewReady=false;
  cancelAnimationFrame(frame);frame=null;current=null;
  if(site)world.remove(site.model);
  site=null;renderer?.domElement.remove();
}
export async function ride(figure,id,pose,location){
  if(!renderer)setup();
  if(sites[id]&&!models.has(id))models.set(id,loader.loadAsync('/heritage/story/'+sites[id][0]+'.glb')
    .then(({scene})=>scene).catch(error=>{models.delete(id);throw error}));
  const asset=await models.get(id);
  if(!figure.isConnected)return;
  if(site?.id!==id||site.figure!==figure){clear();mount(id,asset,figure,location)}
  // Clear the rising ridge on the south side, including older room servers.
  const floor=site.terrainOnly?.32:id===274 ? .73+.43*Math.max(0,Math.cos(pose.angle+.26)) : id===64 ? .18 : .075;
  const height=pose.mode==='drive'?floor:Math.max(floor,pose.height);
  if(!site.terrainOnly)figure.dataset.altitude=Math.round(height*site.span);
  goal={angle:pose.angle,height};
  if(!current)current={...goal};
  // The room keeps polling even with the stick released. Refine stationary
  // views as imagery arrives without requiring a new steering command.
  if(figure.dataset.helm==="on"&&!previewReady)site.revision=-1;
  stream.update(performance.now(),site.lat,site.lon,height*site.span,figure.clientHeight,true);
  if(!frame&&(site.revision!==stream.revision||current.height!==height||current.angle!==pose.angle)){
    site.revision=stream.revision;
    animate();
  }
  return renderer.domElement.hidden?'loading':'ready';
}
