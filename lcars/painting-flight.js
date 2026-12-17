import * as THREE from './vendor/three.module.js';

const {clamp, lerp, smoothstep} = THREE.MathUtils;
const image = async url => {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
};

// Diffuse color into occluded margins. Keep observed samples fixed.
// The filled areas only become visible when nearer scenery moves out of the way.
function behind(depth, limit, colors) {
  const w=256, count=w*w;
  const field=new Float32Array(colors);
  const unknown=new Int32Array(count);
  let n=0;
  for (let i=0;i<count;i++) {
    if (depth[i]>limit) unknown[n++]=i;
  }
  for (let stride=128;stride>=1;stride/=2) {
    for (let pass=0;pass<5;pass++) for (let j=0;j<n;j++) {
      const i=unknown[pass%2 ? n-j-1 : j], x=i%w;
      const l=4*(x<stride?i:i-stride), r=4*(x+stride>=w?i:i+stride);
      const u=4*(i<w*stride?i:i-w*stride), d=4*(i>=count-w*stride?i:i+w*stride);
      for (let c=0;c<3;c++) field[4*i+c]=(field[l+c]+field[r+c]+field[u+c]+field[d+c])*.25;
    }
  }
  return field;
}

function buildScene(art, height) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050609);
  const ratio = art.width/art.height;
  const buffer = document.createElement('canvas');
  const ctx = buffer.getContext('2d', {willReadFrequently:true});
  buffer.width = buffer.height = 256;
  ctx.drawImage(height,0,0,256,256);
  const depth = ctx.getImageData(0,0,256,256).data.filter((_,i)=>i%4===0);
  ctx.drawImage(art,0,0,256,256);
  const colors = ctx.getImageData(0,0,256,256).data;
  const w = buffer.width = art.width, h = buffer.height = art.height;
  ctx.drawImage(art,0,0);
  const rgb = ctx.getImageData(0,0,w,h).data;
  function surface(geometry, texture) {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    const material = new THREE.MeshBasicMaterial({map:texture,toneMapped:false,side:THREE.DoubleSide});
    const mesh = new THREE.Mesh(geometry,material);
    scene.add(mesh);
    return mesh;
  }
  // The opening frame uses the original unlit sRGB texture, including the entire perimeter.
  const original = surface(new THREE.PlaneGeometry(10*ratio,10),new THREE.Texture(art));
  original.position.z = -5;
  original.material.transparent=true;
  original.material.depthTest=false;
  original.renderOrder=10;
  const layers = [];
  const cuts = [-1,64,116,173,255];
  for (let k=0;k<4;k++) {
    const lo=cuts[k], hi=cuts[k+1], field=behind(depth,hi,colors);
    const pixels = new Uint8Array(w*h*4);
    for (let y=0;y<h;y++) for (let x=0;x<w;x++) {
      const i = Math.floor(y*256/h)*256+Math.floor(x*256/w);
      const hidden = depth[i]>hi;
      if (depth[i]<=lo) continue;
      const from = 4*(y*w+x), to=((h-1-y)*w+x)*4;
      const blend = hidden ? .78*smoothstep(depth[i]-hi,18,95) : 0;
      for (let c=0;c<3;c++) pixels[to+c]=lerp(rgb[from+c],field[4*i+c],blend);
      pixels[to+3]=lo<0 ? 255 : Math.round(255*smoothstep(depth[i],lo,lo+9));
    }
    const map = new THREE.DataTexture(pixels,w,h);
    map.minFilter=THREE.LinearMipmapLinearFilter;
    map.magFilter=THREE.LinearFilter;
    map.generateMipmaps=true;
    const geometry = new THREE.PlaneGeometry(2*ratio,2,127,127);
    const pos = geometry.attributes.position, target = pos.clone();
    for (let i=0;i<pos.count;i++) {
      const j = (i%128)*2+Math.floor(i/128)*512;
      const value = clamp(depth[j],lo-4,hi+6);
      const distance = 7.6 - 5.65*value/255;
      // Both endpoints lie on the same camera ray. Morphing changes depth without shifting the image.
      target.setXYZ(i,pos.getX(i)*distance,pos.getY(i)*distance,-distance);
      pos.setXYZ(i,pos.getX(i)*5,pos.getY(i)*5,-5);
    }
    geometry.morphAttributes.position=[target];
    const mesh = surface(geometry,map);
    mesh.material.transparent=true;
    mesh.material.alphaTest=.005;
    mesh.renderOrder=k+1;
    mesh.userData.near=7.6-5.65*hi/255;
    layers.push(mesh);
  }
  return {scene,ratio,original,layers};
}

export function installPaintingFlight({renderer,camera,hotas,demand,actions}) {
  const world=document.getElementById('world'), canvas=renderer.domElement;
  const bar=document.createElement('nav');
  bar.id='paintingHelm';
  bar.setAttribute('aria-label','Art flight');
  bar.innerHTML='<button>← Art</button><button>Fly in</button><input type="range" min="0" max="1000" value="0" aria-label="Flight distance"><button>Original</button><output></output>';
  world.append(bar);
  const [back,play,reset]=bar.querySelectorAll('button');
  const slider=bar.querySelector('input'), label=bar.querySelector('output');
  let current, saved, opener, drag, auto=false, power=0, t=0, x=0, y=0;
  const held=new Set();
  function pause() {
    auto=false;
    power=0;
    play.textContent='Fly in';
  }
  function home() {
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
    for (const mesh of current?.scene.children || []) {
      mesh.geometry.dispose();
      mesh.material.map.dispose();
      mesh.material.dispose();
    }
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
    play.disabled=reset.disabled=slider.disabled=true;
    try {
      const path='./landscapes/'+work.image;
      const images=await Promise.all([image(path),image(path.replace('/images/','/depth/').replace('.jpg','.png'))]);
      if (saved!==session) return;
      current=buildScene(...images);
      camera.position.set(0,0,0);
      camera.quaternion.identity();
      camera.zoom=1;
      camera.near=.025;
      camera.far=50;
      camera.clearViewOffset();
      play.disabled=reset.disabled=slider.disabled=false;
      label.textContent=work.title+'  ·  W/S or scroll to fly  ·  Drag to steer';
    } catch(error) {
      if (saved===session) label.textContent='Painting unavailable. Return to Art to retry.';
      console.error(error);
    }
  });
  function steer(dx,dy) {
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
    const {scene,original,layers,ratio}=current;
    const lift=smoothstep(t,0,.22), travel=smoothstep(t,.045,1);
    original.visible=t<.12;
    original.material.opacity=1-smoothstep(t,0,.12);
    const z=travel*2.95;
    for (const layer of layers) {
      const near=layer.userData.near;
      layer.morphTargetInfluences[0]=lift;
      layer.material.opacity=1-smoothstep(z,near-.32,near+.36);
      layer.visible=t>0 && layer.material.opacity>0;
    }
    const fit=Math.max(1,ratio/camera.aspect),fill=Math.min(1,ratio/camera.aspect);
    const half=lerp(fit,fill*.86,smoothstep(t,0,.46));
    camera.fov=2*Math.atan(half)*180/Math.PI;
    const sway=Math.sin(t*Math.PI*2)*.15*lift;
    const dx=(x*.75+sway)*Math.max(0,ratio-half*camera.aspect*(1-z/7.6));
    const dy=(y*.75+.1*Math.sin(t*Math.PI))*Math.max(0,1-half*(1-z/7.6));
    camera.position.set(dx*1.4,dy*1.4,-z);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8]=dx*.68/(half*camera.aspect);
    camera.projectionMatrix.elements[9]=dy*.68/half;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    renderer.render(scene,camera);
  }};
}
