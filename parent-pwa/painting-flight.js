import {createMountain,hasMountain,loadMountain} from './painted-mountains.js?v=terrain1';
import { createPaintingLaunch } from './painting-launch.js?v=dream1';
import { artKey, requested, copyButton, remember } from './mission-links.js?v=1';
import { makeLandscape,studies } from './painted-terrain.js?v=3';
import { createVillage } from './painted-village.js?v=launch1';
import * as THREE from './vendor/three.module.js';

const {clamp, lerp, smoothstep} = THREE.MathUtils;
const image = async url => {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
};

export function installPaintingFlight({renderer,camera,hotas,demand,actions,vehicle}) {
  const launch=createPaintingLaunch({renderer,camera,vehicle});
  const duration=32, arrival=6.45, entry=8.5;
  let elapsed=0, preview=true, waiting=false;
  function seek(time) {
    preview=false;
    elapsed=clamp(time,0,duration);
    t=clamp((elapsed-entry)/(duration-entry),0,1);
    slider.value=Math.round(elapsed/duration*1000);
  }
  const world=document.getElementById('world'), canvas=renderer.domElement;
  const bar=document.createElement('nav');
  bar.id='paintingHelm';
  bar.setAttribute('aria-label','Art flight');
  bar.innerHTML='<button>← Art</button><button>Fly in</button><input type="range" min="0" max="1000" value="0" aria-label="Flight distance"><button>Original</button><button aria-pressed="false">Model</button><output></output>';
  world.append(bar);
  // Previewing a reproduction should not allocate a second 3D world.
  const still=document.createElement('img');
  still.style.cssText='position:fixed;inset:0;width:100vw;height:calc(100vh - 58px);object-fit:contain;background:#080a11;pointer-events:none';
  still.hidden=true;
  bar.append(still);
  let pendingPreview;
  function releasePreview(action){
    const resolve=pendingPreview;
    pendingPreview=null;
    resolve?.(action);
  }
  const [back,play,reset,model]=bar.querySelectorAll('button');
  const slider=bar.querySelector('input'), label=bar.querySelector('output');
  let returnURL, key;
  const credit=document.createElement('a');
  credit.href='./landscapes/terrain/credits.html';
  credit.textContent='DEM';
  credit.title='Elevation data and terrain credits';
  credit.style.cssText='color:#bae3eb;font:11px system-ui';
  credit.target='_blank';
  credit.rel='noopener';
  credit.hidden=true;
  label.before(credit);
  const share=copyButton(()=>key);
  label.before(share);
  let current, saved, opener, drag, auto=false, power=0, t=0, x=0, y=0;
  let inspecting=false, azimuth=0, elevation=0;
  const heading=new THREE.Euler(0,0,0,'YXZ');
  function roam(enabled) {
    inspecting=enabled;
    model.textContent=enabled?'Route':'Roam';
    model.setAttribute('aria-pressed',String(enabled));
    play.textContent=enabled?'Forward':'Fly in';
    label.textContent=enabled?'Drag to look · W/S or scroll to move · A/D to strafe':current.caption;
    slider.disabled=enabled;
    if(enabled) {
      preview=false;
      if(t<.5) {
        seek(entry+(duration-entry)*.5);
        current.world.draw(camera,t,x,y,renderer);
        renderer.setScissorTest(false);
      }
      heading.setFromQuaternion(camera.quaternion,'YXZ');
    }
  }
  function move(distance,side=0) {
    const {focus,reach}=current.world;
    camera.translateZ(-distance*reach);
    camera.translateX(side*reach);
    if(current.world.constrain) {
      current.world.constrain(camera.position,.7);
      return;
    }
    camera.position.sub(focus).clampLength(0,Math.min(24,reach*4.5)).add(focus);
    camera.position.y=clamp(camera.position.y,.19,12);
  }
  function inspect(enabled) {
    if(current?.world) return roam(enabled);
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
    if(pendingPreview)return releasePreview("model");
    pause();
    if(!current?.world) {
      if(inspecting)seek(entry+t*(duration-entry));
      else launch.restore();
    }
    inspect(!inspecting);
  };
  const held=new Set();
  function pause() {
    auto=false;
    power=0;
    play.textContent=inspecting && current?.world?'Forward':'Fly in';
  }
  function home() {
    launch.restore();
    elapsed=0;preview=true;
    inspect(false);
    if(current)label.textContent=current.caption;
    held.clear();
    pause();
    x=y=t=0;
    slider.value=0;
  }
  function close() {
    if (!saved) return;
    releasePreview(null);
    still.hidden=true;
    still.removeAttribute('src');
    home();
    held.clear();
    actions.clear();
    drag=null;
    launch.close();
    current?.world?.dispose();
    current?.dispose?.();
    current=null;
    const aspect=camera.aspect;
    camera.copy(saved);
    camera.aspect=aspect;
    camera.updateProjectionMatrix();
    saved=null;
    world.classList.remove('paintingFlight');
    if (returnURL) history.replaceState(history.state,'',returnURL);
    opener?.focus({preventScroll:true});
  }
  back.onclick=close;
  reset.onclick=home;
  play.onclick=()=>{
    if(pendingPreview)return releasePreview("play");
    if (auto) return pause();
    if (t>=1 && !inspecting) home();
    preview=false;
    auto=true;
    play.textContent='Pause';
  };
  slider.oninput=()=>{ pause(); if(inspecting)t=slider.valueAsNumber/1000;else seek(slider.valueAsNumber/1000*duration); };
  world.addEventListener('painting-flight',async event=>{
    if (saved) return;
    const {work,button}=event.detail;
    opener=button;
    key=artKey(work);
    returnURL=requested===key && new URL(location.href).searchParams.get('mission')===key
      ? new URL('./saucer-world.html?camera=reality&atlas=art',location.href).href : location.href;
    remember(key);
    const session=saved=camera.clone();
    waiting=false;
    world.classList.add('paintingFlight');
    home();
    actions.clear();
    canvas.focus({preventScroll:true});
    let requestedAction;
    if(window.NautilusGL){
      still.alt=work.title;
      still.src='./landscapes/'+work.image;
      still.hidden=false;
      label.textContent=work.title;
      model.textContent='Model';
      play.disabled=model.disabled=false;
      reset.disabled=slider.disabled=true;
      play.focus({preventScroll:true});
      requestedAction=await new Promise(resolve=>{pendingPreview=resolve;});
      if(saved!==session || !requestedAction)return;
    }
    waiting=true;
    launch.preload().then(()=>{if(saved===session)waiting=false;});
    label.textContent='Loading '+work.title+'…';
    play.disabled=reset.disabled=model.disabled=slider.disabled=true;
    try {
      const path='./landscapes/'+work.image;
      const id=Number(work.image.split('/').pop().split('.')[0]);
      const village=studies[id].buildings;
      const mountain=hasMountain(id);
      credit.hidden=!mountain;
      const [art,environment]=await Promise.all([
        image(path),
        mountain ? loadMountain(id,image).catch(error=>{
          console.warn('Elevation unavailable, using relief preview',error);
          return image(path.replace('/images/','/depth/').replace('.jpg','.png'));
        }) : village ? image('./landscapes/horizons/'+id+'.webp').catch(()=>null)
          : image(path.replace('/images/','/depth/').replace('.jpg','.png'))
      ]);
      if (saved!==session) return;
      current=environment?.samples
        ? {world:createMountain(art,id,environment)}
        : village ? {world:createVillage(art,id,studies[id],environment)}
        : makeLandscape(art,environment,id);
      camera.position.set(0,0,0);
      camera.quaternion.identity();
      camera.zoom=1;
      camera.near=.025;
      camera.far=50;
      camera.clearViewOffset();
      play.disabled=reset.disabled=model.disabled=slider.disabled=false;
      label.textContent=current.caption=work.title+'  ·  W/S or scroll to fly  ·  Drag to steer';
      model.textContent=current.world?'Roam':'Model';
      still.hidden=true;
      still.removeAttribute('src');
      if(requestedAction==='play')play.click();
      if(requestedAction==='model')model.click();
    } catch(error) {
      if (saved===session) label.textContent='Painting unavailable. Return to Art to retry.';
      console.error(error);
    }
  });
  function steer(dx,dy) {
    if(current?.world && inspecting) {
      heading.y-=dx*1.8;
      heading.x=clamp(heading.x+dy*1.4,-1.45,1.45);
      camera.quaternion.setFromEuler(heading);
      return;
    }
    if (inspecting) {
      azimuth-=dx*1.8;
      elevation=clamp(elevation+dy*1.4,-.15,1.45);
      return;
    }
    if(current?.world?.constrain && !auto && (dx||dy) && (preview||t===0) && !inspecting) {
      seek(entry+.3*(duration-entry));
    }
    x=current?.world ? x+dx*(current.world.constrain?Math.PI:2) : clamp(x+dx,-1,1);
    y=clamp(y+dy,-1,1);
  }
  for (const type of ['keydown','keyup']) window.addEventListener(type,e=>{
    if (!saved || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code==='Escape') {e.stopImmediatePropagation(); close();return;}
    if (e.target===slider && e.code.startsWith('Arrow')) return;
    if (!['KeyW','KeyS','KeyA','KeyD','Space'].includes(e.code) || (e.code==='Space' && e.target.closest('button'))) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (type==='keyup') held.delete(e.code);
    else if (e.code==='Space') {if (!e.repeat) play.click();}
    else held.add(e.code);
  },true);
  window.addEventListener('blur',()=>{held.clear();power=0;});
  canvas.addEventListener('wheel',e=>{
    if(pendingPreview){e.preventDefault();releasePreview('play');return;}
    if (!current) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    pause();
    if (current.world && inspecting) return move(clamp(e.deltaY*.001,-.12,.12));
    if(inspecting){t=clamp(t+e.deltaY*.00055,0,1);return;}
    seek(elapsed+clamp(e.deltaY*.015,-2,2));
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
    if(current.world && inspecting) {
      const side=Number(held.has('KeyD'))-Number(held.has('KeyA'));
      move(dt*(forward*.55+(auto?.23:power*.42)),dt*side*.48);
      camera.fov=56;
      camera.updateProjectionMatrix();
      launch.fly(current.world.scene,t,current.world.reach,true,false,current.world.constrain);
      renderer.render(current.world.scene,camera);
      return;
    }
    if(forward || power) preview=false;
    if(inspecting) {
      t=clamp(t+dt*(forward*.22+(auto?1/24:power*.15)),0,1);
      if(t===1 && auto)pause();
      slider.value=Math.round(t*1000);
    } else if(!preview) {
      if(elapsed<arrival && waiting) {
        label.textContent='Loading the Monument driveway…';
        return;
      }
      if(elapsed<arrival && !launch.ready) {
        seek(arrival);
        label.textContent='Driveway unavailable · Starting in the painting';
      }
      seek(elapsed+dt*(forward*4.5+(auto?1:power*3.5)));
      if (t>=1 && auto) pause();
      if(elapsed<arrival) {
        label.textContent=elapsed<3.7?'Monument driveway · Nautilus':elapsed<5.3?'Liftoff':'Warp';
        launch.zoom(elapsed);
        launch.transition(elapsed);
        return;
      }
      if(label.textContent!==current.caption)label.textContent=current.caption;
    }
    camera.near=.025;
    camera.far=240;
    const {scene,original,ratio,aim,center}=current;
    if (inspecting) {
      launch.restore();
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
    if (current.world) {
      current.world.draw(camera,t,x,y,renderer);
      const {reach,constrain}=current.world;
      const scale=constrain?1-.63*smoothstep(t,.82,1):1;
      launch.fly(current.world.scene,t,reach*scale,false,true,constrain);
      renderer.render(current.world.scene,camera);
      renderer.setScissorTest(false);
      launch.transition(elapsed);
      return;
    }
    camera.quaternion.identity();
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
    launch.fly(scene,t,1.65);
    renderer.render(scene,camera);
    launch.transition(elapsed);
  }};
}
