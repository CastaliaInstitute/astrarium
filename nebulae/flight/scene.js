import * as THREE from '../vendor/three.module.js';

const get = id => document.getElementById(id);
const canvas = get('scene');
const status = get('status');
const targetSelect = get('target');
const telescopeSelect = get('telescope');
const asset = new URL('../observations/volumes/', import.meta.url);
const renderer = new THREE.WebGLRenderer({canvas, antialias: false});
renderer.autoClear = false;
const camera = new THREE.PerspectiveCamera(48, 1, 0.002, 45000);
camera.position.set(0, 0, 1.5);
const clipCamera = new THREE.Camera();
const backdrop = new THREE.Scene();
const starScene = new THREE.Scene();
const rotation = new THREE.Euler(0, 0, 0, 'YXZ');
const forward = new THREE.Vector3();
let textures = [];
let target;
let manifest;
let stars;
let loadId = 0;
let flightStart = null;
let routeOrigin = null;
let fieldWidthLy = 1;
let previous = performance.now();
const held = new Set();
let pointer = null;

const gas = new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3,
  depthWrite: false,
  depthTest: false,
  uniforms: {
    first: {value: null},
    second: {value: null},
    blend: {value: 0},
    inverseProjection: {value: camera.projectionMatrixInverse},
    cameraTransform: {value: camera.matrixWorld},
    cameraOrigin: {value: camera.position},
    depthSize: {value: 0.8},
  },
  vertexShader: `
    out vec2 screen;
    void main() {
      screen = position.xy;
      gl_Position = vec4(screen, 0.0, 1.0);
    }
  `,
  fragmentShader: `
    precision highp sampler3D;
    uniform sampler3D first;
    uniform sampler3D second;
    uniform float blend;
    uniform mat4 inverseProjection;
    uniform mat4 cameraTransform;
    uniform vec3 cameraOrigin;
    uniform float depthSize;
    in vec2 screen;
    out vec4 pixel;
    void main() {
      vec3 sky = vec3(0.008, 0.012, 0.027);
      vec4 view = inverseProjection * vec4(screen, 1.0, 1.0);
      vec3 ray = normalize((cameraTransform * vec4(view.xyz / view.w, 0.0)).xyz);
      vec3 halfSize = vec3(0.5, 0.5, 0.5 * depthSize);
      vec3 safeRay = mix(ray, vec3(0.000001), lessThan(abs(ray), vec3(0.000001)));
      vec3 a = (-halfSize - cameraOrigin) / safeRay;
      vec3 b = (halfSize - cameraOrigin) / safeRay;
      vec3 lo = min(a, b);
      vec3 hi = max(a, b);
      float entry = max(0.0, max(lo.x, max(lo.y, lo.z)));
      float exitAt = min(hi.x, min(hi.y, hi.z));
      if (exitAt <= entry) {
        pixel = vec4(sky, 1.0);
        return;
      }
      float stepSize = (exitAt - entry) / 88.0;
      vec3 emission = vec3(0.0);
      float transmission = 1.0;
      for (int i = 0; i < 88; i++) {
        vec3 point = cameraOrigin + ray * (entry + (float(i) + 0.5) * stepSize);
        vec3 uv = point / (2.0 * halfSize) + 0.5;
        uv.y = 1.0 - uv.y;
        vec4 c = texture(first, uv);
        vec4 d = texture(second, uv);
        vec3 light = mix(c.rgb * c.a, d.rgb * d.a, blend);
        float density = mix(c.a, d.a, blend);
        float ds = stepSize * 80.0 / depthSize;
        emission += transmission * light * ds * 0.68;
        transmission *= exp(-density * ds * 0.49);
      }
      pixel = vec4(sky * transmission + 1.0 - exp(-emission), 1.0);
    }
  `,
});
backdrop.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), gas));

async function readJSON(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url.pathname} (${response.status})`);
  return response.json();
}

async function loadTexture(layer) {
  const response = await fetch(new URL(layer.file, asset));
  if (!response.ok) throw new Error(`Could not load ${layer.name} (${response.status})`);
  const buffer = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const [nx, ny, nz] = manifest.grid;
  if (buffer.byteLength !== nx * ny * nz * 4) throw new Error(`Invalid voxel count for ${layer.name}`);
  const texture = new THREE.Data3DTexture(new Uint8Array(buffer), nx, ny, nz);
  texture.format = THREE.RGBAFormat;
  texture.type = THREE.UnsignedByteType;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

function basis(selection) {
  const [a, d] = selection.center.map(THREE.MathUtils.degToRad);
  const east = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0);
  const north = new THREE.Vector3(-Math.sin(d)*Math.cos(a), -Math.sin(d)*Math.sin(a), Math.cos(d));
  const radial = new THREE.Vector3(Math.cos(d)*Math.cos(a), Math.cos(d)*Math.sin(a), Math.sin(d));
  return {east, north, radial};
}

function toLocal(world) {
  const {east, north, radial} = basis(target);
  return new THREE.Vector3(east.dot(world), north.dot(world), target.distanceLy - radial.dot(world)).divideScalar(fieldWidthLy);
}

function toWorld(local) {
  const {east, north, radial} = basis(target);
  return radial.multiplyScalar(target.distanceLy - local.z * fieldWidthLy)
    .addScaledVector(east, local.x * fieldWidthLy)
    .addScaledVector(north, local.y * fieldWidthLy);
}

function makeStars(rows) {
  const positions = [], colors = [];
  for (const row of rows) {
    const xyz = new THREE.Vector3(...row.positionLy);
    positions.push(...toLocal(xyz).toArray());
    const warm = Math.max(0, Math.min(1, (row.bpRp ?? 0.6)/2));
    const flux = Math.max(0.26, Math.min(0.95, 1.4 - (row.gMag ?? 18)*0.045));
    colors.push(flux, flux*(1-warm*0.16), flux*(1-warm*0.42));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({vertexColors: true, size: 1.6, sizeAttenuation: false, depthTest: false});
  return new THREE.Points(geometry, material);
}

function viewpoint(x, y, z, look) {
  flightStart = null;
  camera.position.set(x, y, z);
  camera.lookAt(...look);
  rotation.setFromQuaternion(camera.quaternion);
}

function selectLayer() {
  const mode = telescopeSelect.value;
  gas.uniforms.first.value = textures[mode === '1' ? 1 : 0];
  gas.uniforms.second.value = textures[1];
  gas.uniforms.blend.value = mode === 'mix' ? 0.5 : 0;
}

async function selectTarget() {
  const priorPosition = target ? toWorld(camera.position) : null;
  const id = ++loadId;
  const selection = manifest.targets[targetSelect.value];
  status.textContent = `Loading ${selection.name}…`;
  get('fly').disabled = telescopeSelect.disabled = true;
  flightStart = null;
  try {
    const [newTextures, rows] = await Promise.all([
      Promise.all(selection.layers.map(loadTexture)),
      readJSON(new URL(selection.stars, asset)),
    ]);
    if (id !== loadId) {
      newTextures.forEach(texture => texture.dispose());
      return;
    }
    textures.forEach(texture => texture.dispose());
    textures = newTextures;
    target = selection;
    fieldWidthLy = 2 * target.distanceLy * Math.tan(THREE.MathUtils.degToRad(target.fieldArcsec / 7200));
    camera.fov = 48;
    camera.updateProjectionMatrix();
    if (stars) {
      starScene.remove(stars);
      stars.geometry.dispose();
      stars.material.dispose();
    }
    stars = makeStars(rows);
    starScene.add(stars);
    telescopeSelect.replaceChildren(...selection.layers.map((layer, index) => new Option(layer.name, index)), new Option('Blend telescopes', 'mix'));
    selectLayer();
    gas.uniforms.depthSize.value = selection.depthWidthRatio;
    if (priorPosition) {
      routeOrigin = toLocal(priorPosition);
      flightStart = performance.now();
    } else {
      viewpoint(0, 0, 1.45, [0, 0, 0]);
    }
    status.textContent = `${rows.length.toLocaleString()} stars with Gaia distance estimates · ${selection.layers.map(layer => layer.name).join(' and ')}`;
    get('geometry').textContent = `${selection.geometry} Line-of-sight thickness is modeled.`;
    get('refs').replaceChildren(...selection.layers.map(layer => {
      const link = document.createElement('a');
      link.href = new URL(layer.image, asset);
      link.textContent = `Compare the ${layer.name} image`;
      link.style.marginRight = '1.2rem';
      return link;
    }));
    get('fly').disabled = telescopeSelect.disabled = false;
  } catch (error) {
    if (id === loadId) status.textContent = error.message;
  }
}

get('controls').addEventListener('submit', event => event.preventDefault());
get('earth').onclick = () => viewpoint(0, 0, 1.45, [0, 0, 0]);
get('side').onclick = () => viewpoint(1.3, 0.12, 0.08, [0, 0, 0]);
function startFlight(fromEarth) {
  routeOrigin = fromEarth ? toLocal(new THREE.Vector3()) : null;
  flightStart = performance.now();
}
get('fly').onclick = () => startFlight(false);
get('journey').onclick = () => { if (target) startFlight(true); };
telescopeSelect.onchange = selectLayer;
targetSelect.onchange = selectTarget;
canvas.addEventListener('pointerdown', event => {
  canvas.focus();
  canvas.setPointerCapture(event.pointerId);
  pointer = [event.clientX, event.clientY];
  flightStart = null;
});
canvas.addEventListener('pointermove', event => {
  if (!pointer || !canvas.hasPointerCapture(event.pointerId)) return;
  rotation.y -= (event.clientX - pointer[0]) * 0.004;
  rotation.x = Math.max(-1.54, Math.min(1.54, rotation.x - (event.clientY - pointer[1]) * 0.004));
  pointer = [event.clientX, event.clientY];
  camera.quaternion.setFromEuler(rotation);
});
canvas.addEventListener('lostpointercapture', () => { pointer = null; });
canvas.addEventListener('wheel', event => {
  event.preventDefault();
  flightStart = null;
  camera.getWorldDirection(forward);
  camera.position.addScaledVector(forward, Math.sign(event.deltaY) * 0.045);
}, {passive: false});
canvas.addEventListener('keydown', event => {
  if (!'wasdqe'.includes(event.key.toLowerCase()) || event.key.length !== 1) return;
  event.preventDefault();
  flightStart = null;
  held.add(event.key.toLowerCase());
});
window.addEventListener('keyup', event => held.delete(event.key.toLowerCase()));
canvas.addEventListener('blur', () => held.clear());
new ResizeObserver(() => {
  const {width, height} = canvas.getBoundingClientRect();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}).observe(canvas);

renderer.setAnimationLoop(now => {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  if (!textures.length) return;
  if (flightStart !== null) {
    const elapsed = now - flightStart;
    if (routeOrigin && elapsed < 10500) {
      const approach = elapsed / 10500;
      const weight = (0.001 ** approach - 0.001) / 0.999;
      camera.position.set(0, 0, 1.45).lerp(routeOrigin, weight);
      camera.lookAt(0, 0, 0);
      rotation.setFromQuaternion(camera.quaternion);
    } else {
      const t = Math.min(1, (elapsed - (routeOrigin ? 10500 : 0)) / 15500);
      const z = 1.45 - 2.65 * t;
      const x = 0.24 * Math.sin(t * Math.PI * 2);
      camera.position.set(x, 0.12 * Math.sin(t * Math.PI), z);
      camera.lookAt(x + 0.13 * Math.sin(t * Math.PI), 0, z - 0.6);
      rotation.setFromQuaternion(camera.quaternion);
      if (t === 1) flightStart = null;
    }
  }
  camera.translateX((Number(held.has('d')) - Number(held.has('a'))) * dt * 0.55);
  camera.translateY((Number(held.has('e')) - Number(held.has('q'))) * dt * 0.55);
  camera.translateZ((Number(held.has('s')) - Number(held.has('w'))) * dt * 0.55);
  camera.updateMatrixWorld();
  const fromEarth = Math.hypot(camera.position.x * fieldWidthLy, camera.position.y * fieldWidthLy,
                              target.distanceLy - camera.position.z * fieldWidthLy);
  const fromCenter = camera.position.length() * fieldWidthLy;
  get('position').textContent = `From Earth: ${fromEarth.toLocaleString(undefined, {maximumFractionDigits: 1})} ly · From nebula center: ${fromCenter.toLocaleString(undefined, {maximumFractionDigits: 2})} ly`;
  renderer.clear();
  renderer.render(backdrop, clipCamera);
  if (get('stars').checked) renderer.render(starScene, camera);
});

try {
  manifest = await readJSON(new URL('manifest.json', asset));
  for (const [key, value] of Object.entries(manifest.targets)) targetSelect.add(new Option(value.name, key));
  const destination = new URLSearchParams(location.search).get('target');
  if (Object.hasOwn(manifest.targets, destination)) targetSelect.value = destination;
  await selectTarget();
} catch (error) {
  status.textContent = error.message;
}
