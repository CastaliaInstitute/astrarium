import * as THREE from '../parent-pwa/vendor/three.module.js';

const $ = id => document.getElementById(id);
const works = atlas.features;
const index = Number(location.hash.slice(1));
const work = (works[index] || works[0]).properties;
works.forEach(({properties: p}, i) => $('painting').add(new Option(p.title, i)));
$('painting').value = works[index] ? index : 0;
$('painting').onchange = () => location.hash = $('painting').value;
window.onhashchange = () => location.reload();
$('credit').textContent = work.artist + ' · ' + work.date;
$('back').href = './#' + $('painting').value;
document.title = work.title + ' · Painted Places';

function image(url) {
  const img = new Image();
  img.src = url;
  return img.decode().then(() => img);
}

async function start() {
  const [art, depth] = await Promise.all([
    image(work.image), image(work.image.replace('images/', 'depth/').replace('.jpg', '.png'))
  ]);
  const renderer = new THREE.WebGLRenderer({antialias:true});
  const canvas = renderer.domElement;
  document.body.append(canvas);
  renderer.setClearColor(0x101a18);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, .02, 10);
  const ratio = art.width / art.height;
  const n = 160;
  const buffer = document.createElement('canvas');
  buffer.width = buffer.height = n;
  const ctx = buffer.getContext('2d');
  ctx.drawImage(depth, 0, 0, n, n);
  const pixels = ctx.getImageData(0, 0, n, n).data;
  const geometry = new THREE.PlaneGeometry(2 * ratio, 2, n-1, n-1);
  const pos = geometry.attributes.position;
  // Keep each vertex on its original camera ray so the opening view matches the painting.
  for (let i = 0; i < pos.count; i++) {
    const distance = 3 - 2 * pixels[i*4] / 255;
    pos.setXYZ(i, pos.getX(i)*distance, pos.getY(i)*distance, -distance);
  }
  const map = new THREE.Texture(art);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  scene.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({map, side:THREE.DoubleSide})));
  $('message').hidden = true;

  let x=0, y=0, travel=0, running=false, elapsed=0, drag=null;
  const clamp = THREE.MathUtils.clamp;
  function draw() {
    const aspect = camera.aspect;
    const fit = Math.max(1, ratio/aspect);
    const fill = Math.min(1, ratio/aspect);
    const half = THREE.MathUtils.lerp(fit, fill * .42, travel ** .65);
    camera.fov = 2 * Math.atan(half) * 180/Math.PI;
    camera.updateProjectionMatrix();
    // Combine lateral camera movement with lens shift. Limit travel to stay in front of the closest surface.
    const z = travel * .83;
    const dx = x * Math.max(0, ratio - half * aspect * (1-z/3));
    const dy = y * Math.max(0, 1 - half * (1-z/3));
    camera.position.set(dx*z, dy*z, -z);
    camera.projectionMatrix.elements[8] = dx*(1-z)/(half*aspect);
    camera.projectionMatrix.elements[9] = dy*(1-z)/half;
    renderer.render(scene, camera);
    $('travel').value = travel*1000;
  }
  window.onresize = () => {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth/innerHeight;
    draw();
  };
  window.onresize();

  function pause() {
    running=false;
    $('play').textContent='Start flight';
  }
  function move(delta, horizontal=0, vertical=0) {
    pause();
    travel=clamp(travel+delta,0,1);
    x=clamp(x+horizontal,-1,1);
    y=clamp(y+vertical,-1,1);
    draw();
  }
  $('reset').onclick = () => { x=y=travel=0; move(0); };
  $('travel').oninput = e => move(e.target.value/1000-travel);
  canvas.onwheel = e => { e.preventDefault(); move(clamp(e.deltaY*.001,-.09,.09)); };
  canvas.onpointerdown = e => {
    canvas.setPointerCapture(e.pointerId);
    drag=e;
    pause();
  };
  canvas.onlostpointercapture = () => drag=null;
  canvas.onpointermove = e => {
    if (!drag || e.pointerId!==drag.pointerId) return;
    move(Math.max(0,.35-travel),2*(drag.clientX-e.clientX)/innerWidth,2*(e.clientY-drag.clientY)/innerHeight);
    drag=e;
  };
  const keys={w:[.04],s:[-.04],arrowleft:[0,-.08],arrowright:[0,.08],arrowup:[0,0,.08],arrowdown:[0,0,-.08]};
  window.onkeydown = e => {
    const args=keys[e.key.toLowerCase()];
    if (!args || e.target.matches('select,input') || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    move(...args);
  };
  let frame;
  $('play').onclick = () => {
    if (running) return pause();
    cancelAnimationFrame(frame);
    running=true;
    $('play').textContent='Pause';
    elapsed=travel>=.999 ? 0 : Math.acos(1-2*travel)/Math.PI;
    const begin=performance.now()-elapsed*24000;
    const fromX=x, fromY=y, start=elapsed;
    function fly(now) {
      if (!running) return;
      elapsed=clamp((now-begin)/24000,0,1);
      const t=(elapsed-start)/(1-start);
      travel=(1-Math.cos(Math.PI*elapsed))/2;
      x=fromX*(1-t)+.42*Math.sin(t*2*Math.PI);
      y=fromY*(1-t)+.16*Math.sin(t*Math.PI);
      draw();
      if (elapsed<1) frame=requestAnimationFrame(fly);
      else pause();
    }
    frame=requestAnimationFrame(fly);
  };
}
start().catch(error => {
  console.error(error);
  $('message').textContent='Could not open the scene. Check WebGL 2 support and the local image files.';
});

if (window.parent !== window && location.search === '?reality') {
  $('back').textContent = '← Art';
  function leave() {
    window.parent.postMessage('close-art-flight', location.origin);
  }
  $('back').onclick = event => { event.preventDefault(); leave(); };
  window.addEventListener('keydown', event => {
    if (event.key === 'Escape') leave();
  });
}
