import { makeLandscape } from './painted-terrain.js?v=2';
import * as THREE from './vendor/three.module.js';

const {clamp, lerp, smoothstep} = THREE.MathUtils;
const image = async url => {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
};

export function installPaintingFlight({renderer,camera,hotas,demand,actions}) {
  const world=document.getElementById('world'), canvas=renderer.domElement;
  const bar=document.createElement('nav');
  bar.id='paintingHelm';
  bar.setAttribute('aria-label','Art flight');
  bar.innerHTML='<button>← Art</button><button>Fly in</button><input type="range" min="0" max="1000" value="0" aria-label="Flight distance"><button>Original</button><button aria-pressed="false">Model</button><output></output>';
  world.append(bar);
  const [back,play,reset,model]=bar.querySelectorAll('button');
  const slider=bar.querySelector('input'), label=bar.querySelector('output');
  let current, saved, opener, drag, auto=false, power=0, t=0, x=0, y=0;
  let inspecting=false, azimuth=0, elevation=0;
  function inspect(enabled) {
    inspecting=enabled;
    current?.model(enabled);
    model.setAttribute('aria-pressed',String(enabled));
    model.textContent=enabled?'Paint':'Model';
    if(current) label.textContent=enabled?'Estimated geometry  ·  Drag to orbit  ·  Scroll to zoom':current.caption;
    camera.quaternion.identity();
    azimuth=.34;
    elevation=.32;
  }
  model.onclick=()=>{
    pause();
    inspect(!inspecting);
  };
  const held=new Set();
  function pause() {
    auto=false;
    power=0;
    play.textContent='Fly in';
  }
  function home() {
    inspect(false);
    held.clear();
    pause();
    x=y=t=0;
    slider.value=0;
  }
  function close() {
    if (!saved) return;
    home();
    held.clear();
    actions.clear();
    drag=null;
    current?.dispose();
    current=null;
    const aspect=camera.aspect;
    camera.copy(saved);
    camera.aspect=aspect;
    camera.updateProjectionMatrix();
    saved=null;
    world.classList.remove('paintingFlight');
    opener?.focus({preventScroll:true});
  }
  back.onclick=close;
  reset.onclick=home;
  play.onclick=()=>{
    if (auto) return pause();
    if (t>=1) home();
    auto=true;
    play.textContent='Pause';
  };
  slider.oninput=()=>{ pause(); t=slider.valueAsNumber/1000; };
  world.addEventListener('painting-flight',async event=>{
    if (saved) return;
    const {work,button}=event.detail;
    opener=button;
    const session=saved=camera.clone();
    world.classList.add('paintingFlight');
    home();
    actions.clear();
    canvas.focus({preventScroll:true});
    label.textContent='Loading '+work.title+'…';
    play.disabled=reset.disabled=model.disabled=slider.disabled=true;
    try {
      const path='./landscapes/'+work.image;
      const images=await Promise.all([image(path),image(path.replace('/images/','/depth/').replace('.jpg','.png'))]);
      if (saved!==session) return;
      current=makeLandscape(...images,Number(work.image.split('/').pop().split('.')[0]));
      camera.position.set(0,0,0);
      camera.quaternion.identity();
      camera.zoom=1;
      camera.near=.025;
      camera.far=50;
      camera.clearViewOffset();
      play.disabled=reset.disabled=model.disabled=slider.disabled=false;
      label.textContent=current.caption=work.title+'  ·  W/S or scroll to fly  ·  Drag to steer';
    } catch(error) {
      if (saved===session) label.textContent='Painting unavailable. Return to Art to retry.';
      console.error(error);
    }
  });
  function steer(dx,dy) {
    if (inspecting) {
      azimuth-=dx*1.8;
      elevation=clamp(elevation+dy*1.4,-.15,1.45);
      return;
    }
    x=clamp(x+dx,-1,1);
    y=clamp(y+dy,-1,1);
  }
  for (const type of ['keydown','keyup']) window.addEventListener(type,e=>{
    if (!saved || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code==='Escape') {e.stopImmediatePropagation(); close();return;}
    if (e.target===slider && e.code.startsWith('Arrow')) return;
    if (!['KeyW','KeyS','Space'].includes(e.code) || (e.code==='Space' && e.target.closest('button'))) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (type==='keyup') held.delete(e.code);
    else if (e.code==='Space') {if (!e.repeat) play.click();}
    else held.add(e.code);
  },true);
  window.addEventListener('blur',()=>{held.clear();power=0;});
  canvas.addEventListener('wheel',e=>{
    if (!current) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    pause();
    t=clamp(t+clamp(e.deltaY*.00055,-.075,.075),0,1);
  },{capture:true,passive:false});
  for (const type of ['pointerdown','pointermove','pointerup','pointercancel','click','dblclick']) {
    canvas.addEventListener(type,e=>{
      if (!saved) return;
      e.stopImmediatePropagation();
      if (type==='pointerdown') {
        drag=e;
        canvas.setPointerCapture(e.pointerId);
      } else if (drag?.pointerId===e.pointerId) {
        if (type==='pointermove') {
          steer(2*(drag.clientX-e.clientX)/canvas.clientWidth,2*(e.clientY-drag.clientY)/canvas.clientHeight);
          drag=e;
        } else drag=null;
      }
    },true);
  }
  window.dispatchEvent(new Event('painting-ready'));
  return {get active(){return Boolean(saved)}, step(dt){
    if (!current) return;
    const input=hotas.poll(true);
    if (input?.pressed[0]) play.click();
    if (input?.throttle!==undefined) {pause();power=input.throttle/100;}
    if (!input) power=0;
    const forward=Number(held.has('KeyW'))-Number(held.has('KeyS'));
    if (forward && (auto||power)) pause();
    steer(demand('right','left')*dt*.65,demand('up','down')*dt*.65);
    t=clamp(t+dt*(forward*.22+(auto?1/24:power*.15)),0,1);
    if (t>=1 && auto) pause();
    slider.value=Math.round(t*1000);
    const {scene,original,ratio,aim,center}=current;
    if (inspecting) {
      current.expand(1);
      original.visible=false;
      camera.fov=48;
      const distance=lerp(14,1.25,t)*current.framing/Math.min(1,Math.sqrt(camera.aspect));
      camera.position.setFromSphericalCoords(distance,Math.PI/2-elevation,azimuth).add(center);
      camera.lookAt(center);
      camera.updateProjectionMatrix();
      renderer.render(scene,camera);
      return;
    }
    const lift=smoothstep(t,0,.23), travel=smoothstep(t,.045,1);
    current.expand(lift);
    original.visible=t<.12;
    original.material.opacity=1-smoothstep(t,0,.12);
    const z=travel*Math.min(3.6,-center.z*.57);
    const fit=Math.max(1,ratio/camera.aspect),fill=Math.min(1,ratio/camera.aspect);
    const half=lerp(fit,fill*.79,smoothstep(t,0,.54));
    camera.fov=2*Math.atan(half)*180/Math.PI;
    const sway=Math.sin(t*Math.PI*2)*.16*lift;
    const edgeX=Math.max(0,ratio-half*camera.aspect*(1-z/10));
    const edgeY=Math.max(0,1-half*(1-z/10));
    const dx=clamp((x*.68+sway)*edgeX+aim[0]*ratio*travel,-edgeX,edgeX);
    const dy=clamp(y*.68*edgeY+aim[1]*travel,-edgeY,edgeY);
    camera.position.set(dx*1.52,dy*1.52,-z);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8]=dx*.74/(half*camera.aspect);
    camera.projectionMatrix.elements[9]=dy*.74/half;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    renderer.render(scene,camera);
  }};
}
