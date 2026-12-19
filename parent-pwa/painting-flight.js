import {installFilm} from './art-flight/film.js?v=oblique16';
import {installArtScore} from './painted-score.js?v=art32';
import {createMountain,hasMountain,loadMountain} from './painted-mountains.js?v=andes11';
import { createPaintingLaunch } from './painting-launch.js?v=crest15';
import { artKey, requested, copyButton, remember } from './mission-links.js?v=1';
import { makeLandscape,studies } from './painted-terrain.js?v=colorado11';
import { createVillage } from './painted-village.js?v=crest15';
import * as THREE from './vendor/three.module.js';

const {clamp, lerp, smoothstep} = THREE.MathUtils;
const image = async url => {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
};

// Project the live camera frustum at the subject's depth back into the
// opening artwork. The ship is projected independently of the chase camera.
function artFootprint(state,camera,ship,env,now){
  if(now<state.nextChart)return
  state.nextChart=now+100
  if(!state.reference){
    state.reference=camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse)
    const aspect=state.art.naturalWidth/state.art.naturalHeight
    state.reference.premultiply(new THREE.Matrix4().makeScale(Math.min(1,camera.aspect/aspect),Math.min(1,aspect/camera.aspect),1))
  }
  const matrix=env?.opening||state.reference
  const depth=Math.max(camera.near*4,Math.abs((env?.focus||state.focus).clone().applyMatrix4(camera.matrixWorldInverse).z))
  const target=new THREE.Vector3(0,0,-depth).applyMatrix4(camera.projectionMatrix)
  const point=new THREE.Vector3(),rect=[]
  const project=p=>{
    const clip=new THREE.Vector4(p.x,p.y,p.z,1).applyMatrix4(matrix)
    const d=Math.max(.001,clip.w)
    return [clip.x/d,-clip.y/d,clip.w]
  }
  for(const [u,v] of [[-1,1],[1,1],[1,-1],[-1,-1]]){
    rect.push(project(point.set(u,v,target.z).unproject(camera)))
  }
  const loc=project(ship.position)
  const nose=project(point.set(.15,0,0).applyQuaternion(ship.quaternion).add(ship.position))
  state.frame={rect,loc,nose}
  state.repaint?.()
}

export function installPaintingFlight({renderer,camera,hotas,demand,actions,vehicle}) {
  const launch=createPaintingLaunch({renderer,camera,vehicle});
  const duration=24, entry=0;
  let elapsed=0, preview=true;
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
  bar.innerHTML='<button>← Art</button><button>Fly in</button><input type="range" min="0" max="1000" value="0" aria-label="Engine thrust"><button>Original</button><button aria-pressed="false">Model</button><output></output>';
  const controls=document.getElementById('flightDrawer');
  controls.querySelector('.display-panel').prepend(bar);
  controls.addEventListener('toggle',()=>{
    if(controls.open && saved){
      controls.querySelector('.display-panel').scrollTop=0;
      if(window.NautilusGL)(play.disabled?back:play).focus({preventScroll:true});
    }
  });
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
  const score=installArtScore(bar);
  const film=installFilm(bar,pause,()=>{if(saved&&!auto)play.click()},()=>auto);
  let openFilm=new URLSearchParams(location.search).has("artFilm");
  let current, saved, opener, drag, auto=false, power=0, t=0, x=0, y=0;
  let inspecting=false, azimuth=0, elevation=0;
  const guide=new THREE.PerspectiveCamera(58,1,.015,240);
  let throttle=.65,manual=false;
  function roam(enabled) {
    manual=enabled;
    model.textContent=enabled?'Route':'Roam';
    model.setAttribute('aria-pressed',String(enabled));
    label.textContent=enabled?'W/S thrust · A/D turn · Drag to steer':current.caption;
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
    leaveOriginal();preview=false;

    if(current?.world){roam(!manual);return}
    pause();
    if(!current?.world) {
      if(inspecting)seek(entry+t*(duration-entry));
      else launch.restore();
    }
    inspect(!inspecting);
  };
  const held=new Set();
  function pause() {
    score.pause();
    auto=false;
    power=0;
    play.textContent=inspecting && current?.world?'Forward':'Fly in';
  }
  function leaveOriginal(){
    if(!world.artFlight?.art.isConnected)return;
    originalFit.disconnect();
    world.artFlight.art.remove();
    canvas.style.visibility='';
  }
  function home() {
    leaveOriginal();
    launch.restore();
    if(world.artFlight)world.artFlight.reference=null;
    launch.reset();manual=false;elapsed=0;preview=true;
    score.reset();
    inspect(false);
    if(current){label.textContent=current.caption;if(current.world){current.world.registered=false;current.world.reset?.();}}
    held.clear();
    pause();
    x=y=t=0;
    slider.value=throttle*1000;
  }
  function close() {
    if (!saved) return;
    home();
    held.clear();
    actions.clear();
    drag=null;
    launch.close();
    score.close();
    current?.world?.dispose();
    current?.dispose?.();
    current=null;
    const aspect=camera.aspect;
    camera.copy(saved);
    camera.aspect=aspect;
    camera.updateProjectionMatrix();
    saved=null;
    controls.open=false;
    world.classList.remove('paintingFlight');
    delete world.artFlight;
    if (returnURL) history.replaceState(history.state,'',returnURL);
    vehicle.exitArt();
    if(opener){document.getElementById('navigationDrawer').open=true;opener.focus({preventScroll:true});}
  }
  back.onclick=close;
  const originalFit=new ResizeObserver(()=>{
    const art=world.artFlight?.art;
    if(!art?.isConnected)return;
    const bounds=world.getBoundingClientRect();
    const dock=world.querySelector('#sceneDock').getBoundingClientRect();
    const dial=world.querySelector('.astrolabeMirror[data-station=flight]')?.getBoundingClientRect();
    const safeHeight=dock.height?dock.top-bounds.top-8:bounds.height;
    const side=dial?.width?dial.right-bounds.left+8:0;
    const top=dial?.height?dial.bottom-bounds.top+8:0;
    // Choose the larger unobstructed rectangle, beside or below the dials.
    const ratio=art.naturalWidth/art.naturalHeight;
    const below=Math.min(bounds.width,(safeHeight-top)*ratio);
    const beside=Math.min(bounds.width-2*side,safeHeight*ratio);
    art.style.padding=below>beside
      ? top+'px 0 '+(bounds.height-safeHeight)+'px'
      : '0 '+side+'px '+(bounds.height-safeHeight)+'px';
  });
  reset.onclick=()=>{
    home();
    controls.open=false;
    const image=world.artFlight.art;
    image.style.cssText='display:block!important;box-sizing:border-box;position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#080b10;pointer-events:none';
    canvas.after(image);
    originalFit.observe(world);
    originalFit.observe(world.querySelector('#sceneDock'));
    canvas.style.visibility='hidden';
  };
  play.onclick=()=>{
    leaveOriginal();

    if (auto) return pause();
    if (t>=1 && !inspecting) home();
    preview=false;
    auto=true;
    score.play();
    play.textContent='Pause';
  };
  slider.oninput=()=>{throttle=slider.valueAsNumber/1000;if(!auto&&throttle)play.click()};
  world.addEventListener('painting-flight',async event=>{
    if (saved) close();
    const {work,button}=event.detail;
    opener=button;
    key=artKey(work);
    returnURL=requested===key && new URL(location.href).searchParams.get('mission')===key
      ? new URL('./saucer-world.html?camera=reality&atlas=art',location.href).href : location.href;
    remember(key);
    const session=saved=camera.clone();
    world.classList.add('paintingFlight');
    for(const drawer of world.querySelectorAll('.ship-display[open]'))drawer.open=false;
    vehicle.enterArt(work);
    home();
    actions.clear();
    canvas.focus({preventScroll:true});
    label.textContent='Loading '+work.title+'…';
    play.disabled=reset.disabled=model.disabled=slider.disabled=true;
    try {
      const path='./landscapes/'+work.image;
      const id=Number(work.image.split('/').pop().split('.')[0]);
      score.select(id);
      const village=studies[id].buildings;
      const mountain=hasMountain(id);
      credit.hidden=!mountain && id!==9;
      const [art,environment]=await Promise.all([
        image(path),
        id===15 ? import('./kanagawa.js?v=crest15') : id===9 ? import("./niagara.js?v=helm10").then(async m=>({module:m,dem:await m.loadNiagara()})) :
        mountain ? loadMountain(id,image).catch(error=>{
          if(id===7)throw error;
          console.warn('Elevation unavailable, using relief preview',error);
          return image(path.replace('/images/','/depth/').replace('.jpg','.png'));
        }) : village ? image('./landscapes/horizons/'+id+'.webp').catch(()=>null)
          : image(path.replace('/images/','/depth/').replace('.jpg','.png'))
      ]);
      if (saved!==session) return;
      world.artFlight={art,work,progress:0};
      current=id===15 ? {world:environment.kanagawa(art)} : id===9 ? {world:environment.module.createNiagara(art,environment.dem)} : environment?.samples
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
      play.click();
      if(openFilm){openFilm=false;film.open();}
      document.getElementById('world').dispatchEvent(new Event('paint-monitors'));
    } catch(error) {
      if(saved===session){label.textContent='Painting unavailable. Return to Art to retry.';controls.open=true;}
      console.error(error);
    }
  });
  function steer(dx,dy){
    x=clamp(x+dx*4,-1,1);y=clamp(y+dy*4,-1,1);
  }
  for (const type of ['keydown','keyup']) window.addEventListener(type,e=>{
    if (!saved || e.ctrlKey || e.metaKey || e.altKey) return;
    if(e.target.closest?.('.ship-display,dialog')||document.querySelector('.ship-display[open],dialog[open]'))return;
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

    if (!current || film.active) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    throttle=clamp(throttle+e.deltaY*.001,0,1);
    slider.value=throttle*1000;
    if(!auto&&throttle)play.click();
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
    if (!current || film.active) return;
    world.artFlight.progress=t;
    vehicle.progress(t,auto);
    const input=hotas.poll(true);
    if (input?.pressed[0]) play.click();
    const forward=Number(held.has('KeyW'))-Number(held.has('KeyS'));
    if(input?.throttle!==undefined)throttle=clamp(input.throttle/100,0,1);
    if(forward){
      throttle=clamp(throttle+forward*dt*.6,0,1);
      if(!auto&&forward>0)play.click();
    }
    slider.value=Math.round(throttle*1000);
    if(preview)return;
    const turn=clamp(Number(held.has('KeyA'))-Number(held.has('KeyD'))-demand('right','left')+x,-1,1);
    const climb=clamp(demand('up','down')+y,-1,1);
    x*=Math.exp(-4*dt);y*=Math.exp(-4*dt);
    const drive=auto?throttle:0;
    if(!manual && drive){
      elapsed=Math.min(duration,elapsed+dt*drive/.65);
      t=elapsed/duration;
      if(t>=1)pause();
    }
    guide.aspect=camera.aspect;
    score.step(t);
    const env=current.world;
    if(env){
      env.draw(guide,t,0,0,renderer);
      renderer.setScissorTest(false);
    }else{
      current.original.visible=false;
      current.expand(1);
      const travel=smoothstep(t,0,1);
      guide.position.set(0,0,4.2-5.3*travel);
      guide.lookAt(current.center);
    }
    const scene=env?.scene||current.scene;
    launch.fly(scene,guide,env?.reach||1.65,dt,drive,turn,climb,manual,env?.constrain);
    env?.beforeRender?.(camera,t,renderer,manual||vehicle.lens()!=='follow');
    if(env?.origin&&!env.fixedPrint&&env.opening&&!env.registered){
      env.origin.copy(camera.position);
      env.opening.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      const aspect=world.artFlight.art.naturalWidth/world.artFlight.art.naturalHeight;
      env.opening.premultiply(new THREE.Matrix4().makeScale(Math.min(1,camera.aspect/aspect),Math.min(1,aspect/camera.aspect),1));
      env.registered=true;
    }
    world.artFlight.focus=current.center;
    artFootprint(world.artFlight,camera,vehicle.ship,env,performance.now());
    renderer.render(scene,camera);
    renderer.setScissorTest(false);
  }};
}
