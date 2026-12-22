import * as T from '../parent-pwa/vendor/three.module.js';
import {GLTFLoader} from '../parent-pwa/vendor/GLTFLoader.js';
const $=id=>document.getElementById(id);
const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.01,30);
const renderer=new T.WebGLRenderer({antialias:true,alpha:true,canvas:$('view')});
const pivot=new T.Group(), light=new T.DirectionalLight(0xfff6e7,2.1);
light.position.set(-3,5,4);
scene.add(pivot,light,new T.HemisphereLight(0xffffff,0xe3d9d2,1.8));
camera.position.z=10;
const catalogue={
 544449:['Kneeling Hatshepsut','Granite · 261.5 cm tall · 29.3.1','Senenmut Quarry','statue'],
 544848:['Canopic jar lid','Pottery · 11.5 cm tall · 27.3.559','Tomb of Senenmut (TT 353)','lid']
};
let id,alt=false,zoom=1;
const cache={};
function draw(){
 const w=$('view').clientWidth,h=$('view').clientHeight,aspect=w/h;
 const s=1.14*Math.max(1,1/aspect)/zoom;
 Object.assign(camera,{left:-s*aspect,right:s*aspect,top:s,bottom:-s});
 camera.updateProjectionMatrix();
 renderer.setSize(w,h,false);
 renderer.render(scene,camera);
}
function position(angle){
 zoom=1;pivot.rotation.set(0,angle,0,'YXZ');draw();
}
function photo(){
 $('photo').src=id+(alt?'-alt':'')+'.jpg';
 $('caption').textContent=alt?'Additional museum view · withheld from FLiTo':'Museum photograph · input to FLiTo';
 $('swap').textContent=alt?'Show input':'Show other photograph';
}
async function select(key){
 id=key;alt=false;photo();
 const [title,details,findspot,slug]=catalogue[key];
 $('title').textContent=title;$('info').textContent=details+' · '+findspot;
 $('met').href='https://www.metmuseum.org/art/collection/search/'+key;
 $('save').href=slug+'.glb';
 $('note').textContent=window.notes[key];
 for(const b of document.querySelectorAll('[data-key]'))b.setAttribute('aria-pressed',b.dataset.key===key);
 pivot.clear();
 if(!cache[key]){
   const buffer=Uint8Array.from(atob(window.models[key]),c=>c.charCodeAt(0)).buffer;
   const model=(await new GLTFLoader().parseAsync(buffer,'')).scene;
   const bounds=new T.Box3().setFromObject(model,true);
   model.position.sub(bounds.getCenter(new T.Vector3()));
   cache[key]={model,scale:2/Math.max(...bounds.getSize(new T.Vector3()).toArray())};
 }
 if(key!==id)return;
 pivot.add(cache[key].model);pivot.scale.setScalar(cache[key].scale);position(0);
}
for(const b of document.querySelectorAll('[data-key]'))b.onclick=()=>select(b.dataset.key);
$('swap').onclick=()=>{alt=!alt;photo()};
$('reset').onclick=()=>position(0);
$('back').onclick=()=>position(Math.PI);
$('side').onclick=()=>position(Math.PI/2);
$('zoom').onclick=()=>{zoom=zoom===1?1.75:1;draw()};
const canvas=$('view');
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId);
canvas.onpointermove=e=>{
 if(!canvas.hasPointerCapture(e.pointerId))return;
 pivot.rotation.y+=e.movementX*.012;
 pivot.rotation.x=T.MathUtils.clamp(pivot.rotation.x+e.movementY*.012,-1.55,1.55);
 draw();
};
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
new ResizeObserver(draw).observe(canvas);
select('544449');
