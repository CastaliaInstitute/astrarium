import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt-decoder-1.3.0.js';
import { createAortaFlight } from './aorta-flight.js?v=1';

const $ = id => document.getElementById(id);
const stage = document.querySelector('.stage');
const canvas = $('view');
const status = $('viewStatus');
const clamp = THREE.MathUtils.clamp;
const atlas = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(37, 1, .002, 16);
const layers = new Map();
const checks = [...document.querySelectorAll('[data-layer]')];
const bounds = new THREE.Box3();
const target = new THREE.Vector3(0, .015, 0);
const orbit = new THREE.Spherical(3.05, Math.PI / 2.08, .12);
const vector = new THREE.Vector3();
const pointer = new THREE.Vector2();
const ray = new THREE.Raycaster();
const gaze = new THREE.Vector2();
const pointers = new Map();
const highlighted = [];
const obscurers = [];
const sites = {
  heart: ['Heart', 'organs', 'VH_M_heart'],
  aorta: ['Aortic arch', 'vessels', 'VH_M_aortic_arch'],
  brain: ['Brain', 'organs', 'Allen_brain'],
  lungs: ['Lungs', 'organs', 'VH_M_lungs'],
  liver: ['Liver', 'organs', 'VH_M_liver'],
  kidneys: ['Kidneys', 'organs', 'VH_M_upper_urinary_tract'],
  intestines: ['Intestines', 'organs', 'VH_M_small_intestine', 'VH_M_colon']
};

const organColors = {
  Allen_brain: 0xd1a4b1, VH_M_heart: 0xae4654, VH_M_respiratory_system: 0xc8878b,
  VH_M_liver: 0xa76845, VH_M_pancreas: 0xc79a57, VH_M_small_intestine: 0xc7967b,
  VH_M_colon: 0xb58767, VH_M_gallbladder_: 0x739d56, VH_M_urinary_system: 0xa36c59,
  VH_M_spleen: 0xa06882
};
let renderer, flight, mode = 'atlas', running = false, progress = 0, raf = 0, last = 0, startFlight;

function light(color, intensity, x, y, z) {
  const source = new THREE.DirectionalLight(color, intensity);
  source.position.set(x, y, z);
  return source;
}

const skinSurface = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.FrontSide,
  vertexShader: `
    varying vec3 normalView;
    varying vec3 positionView;
    void main() {
      vec4 point = modelViewMatrix * vec4(position, 1.);
      normalView = normalize(normalMatrix * normal);
      positionView = point.xyz;
      gl_Position = projectionMatrix * point;
    }
  `,
  fragmentShader: `
    varying vec3 normalView;
    varying vec3 positionView;
    void main() {
      float facing = max(0., dot(normalize(normalView),normalize(-positionView)));
      float edge = pow(1. - facing, 2.2);
      gl_FragColor = vec4(vec3(.27,.53,.61),.06 + .38 * edge);
      #include <colorspace_fragment>
    }
  `
});

function paint(mesh, name, root) {
  if (root === 'skin') {
    mesh.material = skinSurface;
    mesh.renderOrder = 3;
    return;
  }
  const readable = mesh.name || mesh.parent.name;
  let color = 0xe4d0a8;
  if (root === 'vessels') {
    const vein = /vein|vena|venous/i.test(readable);
    color = vein ? 0x5089c1 : 0xc74e59;
  } else if (root === 'organs') {
    color = organColors[name] ?? 0xc3a5a0;
    if (/artery|venous|vein|vena/i.test(readable)) color = /vein|vena|venous/i.test(readable) ? 0x5089c1 : 0xc74e59;
  }
  const material = new THREE.MeshStandardMaterial({ color, roughness: .59, metalness: .06 });
  if (root === 'organs' && mesh.geometry.attributes.color) {
    material.color.setHex(0xf3dfe0);
    material.vertexColors = true;
  }
  mesh.material = material;
}

const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
function loadLayer(name) {
  if (!layers.has(name)) {
    const parent = new THREE.Group();
    atlas.add(parent);
    const pending = gltf.loadAsync('./assets/' + name + '.glb').then(({ scene }) => {
      for (const item of scene.children) item.traverse(mesh => {
        if (mesh.isMesh) paint(mesh, item.name, name);
      });
      parent.add(scene);
      queueFrame();
      return parent;
    }).catch(error => {
      parent.removeFromParent();
      layers.delete(name);
      throw error;
    });
    layers.set(name, { parent, pending });
  }
  return layers.get(name).pending;
}

function queueFrame() {
  if (!raf) raf = requestAnimationFrame(draw);
}

function draw(now) {
  raf = 0;
  const dt = Math.min(.07, (now - last) / 1000);
  last = now;
  if (mode === 'flight') {
    if (running) {
      progress = Math.min(1, progress + dt * .019 * Number($('speed').value) / flight.distance);
      if (progress === 1) setPlaying(false);
    }
    const { title, meters } = flight.show(camera, progress, $('camera').value, gaze);
    if ($('leg').textContent !== title) $('leg').textContent = title;
    $('progress').value = Math.round(progress * 1000);
    $('distance').value = Math.round(meters * 1000) + ' mm';
    renderer.render(flight.scene, camera);
    if (running) queueFrame();
  } else {
    camera.up.set(0, 1, 0);
    camera.position.copy(vector.setFromSpherical(orbit)).add(target);
    camera.lookAt(target);
    renderer.render(atlas, camera);
  }
}

function showStatus(message) {
  if (status.textContent !== message) status.textContent = message;
}

function setPlaying(value) {
  running = value;
  if (running) {
    if (progress === 1) progress = 0;
    last = performance.now();
  }
  $('play').textContent = value ? 'Pause' : 'Play';
  queueFrame();
}

function setMode(next) {
  mode = next;
  const inFlight = next === 'flight';
  $('atlasMode').setAttribute('aria-pressed', String(!inFlight));
  $('flightMode').setAttribute('aria-pressed', String(inFlight));
  $('atlasPanel').hidden = inFlight;
  $('flightPanel').hidden = !inFlight;
  $('gesture').value = inFlight ? 'Drag to look · Space to play or pause' : 'Drag to orbit · Scroll or pinch to zoom';
  camera.fov = inFlight ? 71 : 37;
  camera.near = inFlight ? .00015 : .002;
  camera.far = inFlight ? .25 : 16;
  camera.updateProjectionMatrix();
  clearSelection();
  showStatus('');
  if (!inFlight) setPlaying(false);
  queueFrame();
}

function clearSelection() {
  for (const [mesh, material] of highlighted) {
    mesh.material.dispose();
    mesh.material = material;
  }
  highlighted.length = 0;
}

function select(label, objects, detail) {
  clearSelection();
  $('structureName').textContent = label;
  $('structureDetail').textContent = detail;
  for (const item of objects) item.traverse(mesh => {
    if (!mesh.isMesh || !mesh.material.emissive) return;
    const original = mesh.material;
    mesh.material = original.clone();
    mesh.material.emissive.setHex(0x88b5a0);
    mesh.material.emissiveIntensity = .24;
    highlighted.push([mesh, original]);
  });
  queueFrame();
}

function restoreContext() {
  for (const mesh of obscurers) mesh.visible = true;
  obscurers.length = 0;
}

function resetAtlas() {
  restoreContext();
  target.set(0, .015, 0);
  orbit.set(Math.max(3.05, 1.85 / camera.aspect), Math.PI / 2.08, .12);
  $('focus').value = 'body';
  select('Visible Human Male', [], 'Select an organ or vessel to identify it.');
}

function focusSite(id) {
  if (id === 'body') {
    resetAtlas();
    return;
  }
  restoreContext();
  const [label, layer, ...names] = sites[id];
  const parent = layers.get(layer)?.parent;
  if (!parent) return;
  const objects = names.map(name => parent.getObjectByName(name)).filter(Boolean);
  if (!objects.length) return;
  parent.visible = true;
  checks.find(check => check.dataset.layer === layer).checked = true;
  bounds.makeEmpty();
  for (const item of objects) bounds.expandByObject(item);
  bounds.getCenter(target);
  bounds.getSize(vector);
  const visible = new Set();
  for (const item of objects) item.traverse(mesh => visible.add(mesh));
  layers.get('organs')?.parent.traverse(mesh => {
    if (mesh.isMesh && !visible.has(mesh)) {
      mesh.visible = false;
      obscurers.push(mesh);
    }
  });
  const viewSize = Math.max(vector.y, vector.x / camera.aspect, vector.z);
  orbit.set(Math.max(.11, viewSize * 2.42), Math.PI / 2.14, .22);
  select(label, objects, 'Focused view. Reset to show surrounding organs.');
}

function namedStructure(object) {
  for (let item = object; item; item = item.parent) {
    if (/^(VH_M_|Allen_)/.test(item.name)) return item;
  }
  return object;
}

function nameOf(item) {
  const text = (item.name || 'Structure').replace(/^(VH_M_|Allen_)/, '')
    .replace(/_([ab]|\d+)$/, '').replace(/_L$/, '_left').replace(/_R$/, '_right')
    .replaceAll('_', ' ').trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function pick(event) {
  const size = canvas.getBoundingClientRect();
  pointer.set(2 * (event.clientX - size.left) / size.width - 1,
    1 - 2 * (event.clientY - size.top) / size.height);
  ray.setFromCamera(pointer, camera);
  const candidates = ['vessels', 'organs', 'skeleton'].map(key => layers.get(key)?.parent)
    .filter(parent => parent?.visible);
  const hit = ray.intersectObjects(candidates, true).find(result => result.object.visible);
  if (hit) {
    const structure = namedStructure(hit.object);
    select(nameOf(structure), [structure], 'Selected reference structure');
  }
}

function rotate(dx, dy) {
  if (mode === 'flight') {
    gaze.x = clamp(gaze.x - dx * .012, -1.1, 1.1);
    gaze.y = clamp(gaze.y + dy * .012, -1.1, 1.1);
  } else {
    orbit.theta -= dx * .008;
    orbit.phi = clamp(orbit.phi - dy * .008, .07, Math.PI - .07);
  }
  queueFrame();
}

function zoom(factor) {
  orbit.radius = clamp(orbit.radius * factor, .075, 12);
  queueFrame();
}

function resize() {
  const { width, height } = stage.getBoundingClientRect();
  renderer.setSize(width - 2, height - 2, false);
  camera.aspect = width / height;
  if (mode === 'atlas' && width < 330 && $('focus').value === 'body')
    orbit.radius = Math.max(orbit.radius, 1.85 / camera.aspect);
  camera.updateProjectionMatrix();
  queueFrame();
}

async function start() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  atlas.add(light(0xf9efe7, 2.25, -.6, 1.7, 2.7), light(0x7cc8eb, 1.35, 1.0, .35, -.7),
    new THREE.HemisphereLight(0xd1e6e9, 0x415666, 1.4));
  new ResizeObserver(resize).observe(stage);
  resize();
  resetAtlas();

  const stationRequest = fetch('./assets/aorta.json').then(response => {
    if (!response.ok) throw new Error('Aorta route unavailable');
    return response.json();
  }).then(stations => {
    startFlight = () => { flight ??= createAortaFlight(stations); setMode('flight'); };
    $('flightMode').disabled = false;
  }).catch(() => { $('flightMode').title = 'The aorta route is unavailable.'; });

  const results = await Promise.allSettled(checks.filter(check => check.checked).map(check => loadLayer(check.dataset.layer)));
  const failed = results.some(result => result.status === 'rejected');
  for (const check of checks) {
    check.checked = Boolean(layers.get(check.dataset.layer)?.parent.visible);
    check.disabled = false;
  }
  for (const option of $('focus').options) {
    option.disabled = Boolean(sites[option.value]) && !layers.has(sites[option.value][1]);
  }
  $('focus').disabled = false;
  $('reset').disabled = false;
  showStatus(failed ? 'Some anatomy layers could not load. Use the layer controls to retry.' : '');
  await stationRequest;
  if (new URLSearchParams(location.search).get('view') === 'aorta' && startFlight) startFlight();
}

for (const check of checks) {
  check.onchange = async () => {
    const layer = check.dataset.layer;
    check.disabled = true;
    try {
      const parent = await loadLayer(layer);
      parent.visible = check.checked;
      for (const option of $('focus').options) {
        if (sites[option.value]?.[1] === layer) option.disabled = false;
      }
      showStatus('');
      queueFrame();
    } catch {
      showStatus('This layer could not load. Select it to retry.');
      check.checked = false;
    } finally {
      check.disabled = false;
    }
  };
}

$('focus').onchange = event => focusSite(event.target.value);
$('atlasMode').onclick = () => { if (mode !== 'atlas') setMode('atlas'); };
$('flightMode').onclick = () => { if (mode !== 'flight') startFlight?.(); };
$('reset').onclick = () => {
  if (mode === 'atlas') resetAtlas();
  else { gaze.set(0, 0); queueFrame(); }
};
$('play').onclick = () => setPlaying(!running);
$('restart').onclick = () => { progress = 0; gaze.set(0, 0); queueFrame(); };
$('progress').oninput = event => {
  setPlaying(false);
  progress = event.target.valueAsNumber / 1000;
};
$('camera').onchange = queueFrame;

if (document.fullscreenEnabled) {
  $('fullscreen').hidden = false;
  $('fullscreen').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await stage.requestFullscreen();
    } catch {
      showStatus('Full screen is unavailable.');
    }
  };
  document.addEventListener('fullscreenchange', () => {
    $('fullscreen').textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
  });
}

canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, originX: event.clientX, originY: event.clientY, moved: false });
  if (pointers.size > 1) for (const contact of pointers.values()) contact.moved = true;
});
canvas.addEventListener('pointermove', event => {
  const contact = pointers.get(event.pointerId);
  if (!contact) return;
  const dx = event.clientX - contact.x, dy = event.clientY - contact.y;
  const other = [...pointers.values()].find(value => value !== contact);
  if (other && mode === 'atlas') {
    const before = Math.hypot(contact.x - other.x, contact.y - other.y);
    const after = Math.hypot(event.clientX - other.x, event.clientY - other.y);
    if (before > 2 && after > 2) zoom(before / after);
  } else if (!other) {
    if (Math.hypot(event.clientX - contact.originX, event.clientY - contact.originY) >= 5) contact.moved = true;
    if (contact.moved) rotate(dx, dy);
  }
  contact.x = event.clientX;
  contact.y = event.clientY;
});
canvas.addEventListener('pointerup', event => {
  if (mode === 'atlas' && pointers.get(event.pointerId)?.moved === false) pick(event);
  pointers.delete(event.pointerId);
});
canvas.addEventListener('lostpointercapture', event => pointers.delete(event.pointerId));
canvas.addEventListener('wheel', event => {
  if (mode !== 'atlas') return;
  event.preventDefault();
  zoom(Math.exp(clamp(event.deltaY, -150, 150) * .0015));
}, { passive: false });
canvas.addEventListener('keydown', event => {
  const step = { ArrowLeft: [-18, 0], ArrowRight: [18, 0], ArrowUp: [0, -18], ArrowDown: [0, 18] }[event.key];
  if (step) {
    event.preventDefault();
    rotate(...step);
  } else if (event.code === 'Space' && mode === 'flight') {
    event.preventDefault();
    setPlaying(!running);
  }
});

start().catch(() => { showStatus('The 3D view could not start. Reload to try again.'); });
