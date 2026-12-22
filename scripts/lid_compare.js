import * as T from '../parent-pwa/vendor/three.module.js';
import {GLTFLoader} from '../parent-pwa/vendor/GLTFLoader.js';
const views=[],loader=new GLTFLoader();
let yaw=Math.PI/2,pitch=0;
function draw(){
 for(const {scene,pivot,camera,renderer} of views){
  pivot.rotation.set(pitch,yaw,0,'YXZ');
  renderer.render(scene,camera);
 }
}
async function start(){
 for(const canvas of document.querySelectorAll('canvas')){
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-.083,.083,.083,-.083,.01,2);
  camera.position.z=.5;
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  renderer.setSize(760,760,false);
  const pivot=new T.Group(),light=new T.DirectionalLight(0xfff6e7,2.1);
  light.position.set(-3,5,4);
  scene.add(pivot,light,new T.HemisphereLight(0xffffff,0xe3d9d2,1.8));
  const model=(await loader.parseAsync(Uint8Array.from(atob(window[canvas.id+'Data']),c=>c.charCodeAt(0)).buffer,'')).scene;
  model.position.y=-.0575;pivot.add(model);
  views.push({scene,pivot,camera,renderer});
  canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
  canvas.onpointermove=e=>{
   if(!canvas.hasPointerCapture(e.pointerId))return;
   yaw+=e.movementX*.01;pitch=T.MathUtils.clamp(pitch+e.movementY*.01,-1.5,1.5);draw();
   document.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed','false'));
  };
 }
 for(const b of document.querySelectorAll('button'))b.onclick=()=>{
  pitch=0;yaw=Number(b.value)*Math.PI/180;
  document.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));
  document.querySelector('img').src=b.value==='0'?'front.jpg':'side.jpg';
  document.querySelector('#angle').textContent=b.value==='0'?'Front photograph':'Profile photograph';draw();
 };
 draw();document.body.dataset.ready='yes';
}
start();
