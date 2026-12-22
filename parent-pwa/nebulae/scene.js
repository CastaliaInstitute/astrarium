import * as THREE from '../vendor/three.module.js';

const get = id => document.getElementById(id);
const canvas = get('scene');
const cockpitFeed = new URLSearchParams(location.search).get('embed') === 'starship';
const status = get('status');
const targetSelect = get('target');
const telescopeSelect = get('telescope');
const asset = new URL('../observations/volumes/', import.meta.url);
const renderer = new THREE.WebGLRenderer({canvas, antialias: false});
renderer.autoClear = false;
const camera = new THREE.PerspectiveCamera(48, 1, 0.002, 45000);
renderer.setClearColor(0x070b13);
const clipCamera = new THREE.Camera();
const backdrop = new THREE.Scene();
const volumes = new Map();
const starScene = new THREE.Scene();
const rotation = new THREE.Euler(0, 0, 0, 'YXZ');
let target;
let manifest;
let worldBasis;
let route = [];
let motion = null;
const velocity = new THREE.Vector3();
let wheelImpulse = 0;
let previous = performance.now();
const held = new Set();
let pointer = null;

const gas = new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3,
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
  depthTest: false,
  uniforms: {
    first: {value: null},
    second: {value: null},
    blend: {value: 0},
    inverseProjection: {value: camera.projectionMatrixInverse},
    cameraTransform: {value: new THREE.Matrix4()},
    cameraOrigin: {value: new THREE.Vector3()},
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
        pixel = vec4(0.0);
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
        vec3 edge = smoothstep(vec3(0.0), vec3(0.025), min(uv, 1.0 - uv));
        float feather = edge.x * edge.y * edge.z;
        light *= feather;
        density *= feather;
        float ds = stepSize * 80.0 / depthSize;
        emission += transmission * light * ds * 0.68;
        transmission *= exp(-density * ds * 0.49);
      }
      pixel = vec4(1.0 - exp(-emission), 1.0);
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

function worldPosition(icrs) {
  const {east, north, radial} = worldBasis;
  return new THREE.Vector3(east.dot(icrs), north.dot(icrs), -radial.dot(icrs));
}

function makeStars(rows) {
  const positions = [], colors = [];
  for (const row of rows) {
    const xyz = new THREE.Vector3(...row.positionLy);
    positions.push(...worldPosition(xyz).toArray());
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

function point(volume, x, y, z) {
  return new THREE.Vector3(x, y, z).multiplyScalar(volume.width)
    .applyMatrix4(volume.localToWorld);
}

function leg(position, look, duration) {
  return {position, look, duration};
}

function play(legs) {
  route = legs;
  motion = null;
  velocity.set(0, 0, 0);
  wheelImpulse = 0;
}

function stop() {
  route = [];
  motion = null;
}

function front(volume) {
  return point(volume, 0, 0, 1.45);
}

function localFlight() {
  const {width, center} = target;
  return [
    leg(point(target, 0.16, 0.06, 0.48), center, 2200),
    leg(point(target, 0.025, 0.03, -0.12), point(target, 0.12, 0.02, -0.85), 4500),
    leg(point(target, -0.15, 0, -1.06), point(target, -0.15, 0, -1.7), 4200),
  ].map(step => ({...step, duration: step.duration * Math.max(0.8, Math.min(1.4, width / 2))}));
}

function describeTarget(volume) {
  target = volume;
  const {selection, stars, mode} = volume;
  telescopeSelect.replaceChildren(...selection.layers.map((layer, index) => new Option(layer.name, index)), new Option('Blend telescopes', 'mix'));
  telescopeSelect.value = mode;
  status.textContent = `${stars.toLocaleString()} stars with Gaia distance estimates · ${selection.layers.map(layer => layer.name).join(' and ')}`;
  get('geometry').textContent = `${selection.geometry} Line-of-sight thickness is modeled.`;
  get('refs').replaceChildren(...selection.layers.map(layer => {
    const link = document.createElement('a');
    link.href = new URL(layer.image, asset);
    link.textContent = `Compare the ${layer.name} image`;
    link.style.marginRight = '1.2rem';
    return link;
  }));
}

async function loadVolume(selection) {
  const [textures, rows] = await Promise.all([
    Promise.all(selection.layers.map(loadTexture)),
    readJSON(new URL(selection.stars, asset)),
  ]);
  const {east, north, radial} = basis(selection);
  const width = 2 * selection.distanceLy * Math.tan(THREE.MathUtils.degToRad(selection.fieldArcsec / 7200));
  const center = worldPosition(radial.clone().multiplyScalar(selection.distanceLy));
  const localToWorld = new THREE.Matrix4().makeBasis(worldPosition(east), worldPosition(north), worldPosition(radial.negate()));
  localToWorld.setPosition(center);
  const worldToLocal = localToWorld.clone().invert();
  starScene.add(makeStars(rows));
  return {selection, textures, stars: rows.length, width, center, localToWorld, worldToLocal,
    mode: '0', blend: 0, blendTo: 0};
}

function moveTo(position, look) {
  const duration = Math.min(11000, Math.max(1400, Math.log1p(camera.position.distanceTo(position)) * 1150));
  play([leg(position, look, duration)]);
}

get('controls').addEventListener('submit', event => event.preventDefault());
get('earth').onclick = () => { if (target) moveTo(front(target), target.center); };
get('side').onclick = () => { if (target) moveTo(point(target, 1.3, 0.12, 0.08), target.center); };
get('fly').onclick = () => {
  if (target) {
    const approach = camera.position.distanceTo(front(target)) > 0.45 ? [leg(front(target), target.center, 2800)] : [];
    play([...approach, ...localFlight()]);
  }
};
get('journey').onclick = () => {
  if (target) play([leg(new THREE.Vector3(), target.center, 4500), leg(front(target), target.center, 10500), ...localFlight()]);
};
telescopeSelect.onchange = () => {
  target.mode = telescopeSelect.value;
  target.blendTo = target.mode === 'mix' ? 0.5 : Number(target.mode);
};
targetSelect.onchange = () => {
  describeTarget(volumes.get(targetSelect.value));
  moveTo(front(target), target.center);
};
canvas.addEventListener('pointerdown', event => {
  canvas.focus();
  canvas.setPointerCapture(event.pointerId);
  pointer = [event.clientX, event.clientY];
  stop();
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
  stop();
  if (target) wheelImpulse += Math.sign(event.deltaY) * target.width * 0.13;
}, {passive: false});
canvas.addEventListener('keydown', event => {
  if (!'wasdqe'.includes(event.key.toLowerCase()) || event.key.length !== 1) return;
  event.preventDefault();
  stop();
  held.add(event.key.toLowerCase());
});
window.addEventListener('keyup', event => held.delete(event.key.toLowerCase()));
canvas.addEventListener('blur', () => held.clear());
function resizeScene(width, height, ratio) {
  renderer.setPixelRatio(ratio);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}
if (cockpitFeed) resizeScene(960, 540, 1);
else new ResizeObserver(() => {
  const {width, height} = canvas.getBoundingClientRect();
  resizeScene(width, height, Math.min(window.devicePixelRatio || 1, 1.25));
}).observe(canvas);

const pose = new THREE.PerspectiveCamera();
const cameraRotation = new THREE.Matrix4();
const movement = new THREE.Vector3();
const origin = new THREE.Vector3();
const easing = t => t ** 3 * (10 + t * (-15 + 6*t));

// Argo Navis artwork and ICRS anchors from Stellarium's Western sky culture.
const constellationScene = new THREE.Scene();
const artPath = new URL('argonavis.png', import.meta.url);
let carinaArt;

function addCarinaArt() {
  const anchors = [
    [138.3, -69.717, 202, 455], [153.684, -42.122, 62, 216], [121.886, -24.304, 298, 22],
  ];
  const directions = anchors.map(([ra, dec]) => {
    const a = THREE.MathUtils.degToRad(ra), d = THREE.MathUtils.degToRad(dec);
    return worldPosition(new THREE.Vector3(Math.cos(a) * Math.cos(d), Math.sin(a) * Math.cos(d), Math.sin(d)));
  });
  const normal = directions.reduce((sum, direction) => sum.add(direction), new THREE.Vector3()).normalize();
  const [origin, second, third] = directions.map(direction => direction.multiplyScalar(120 / normal.dot(direction)));
  const u = second.sub(origin), v = third.sub(origin);
  const [, , x0, y0] = anchors[0], [, , x1, y1] = anchors[1], [, , x2, y2] = anchors[2];
  const determinant = (x1 - x0) * (y2 - y0) - (y1 - y0) * (x2 - x0);
  const geometry = new THREE.PlaneGeometry(1, 1);
  const positions = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
  for (let i = 0; i < positions.count; i++) {
    const x = 512 * uv.getX(i) - x0, y = 512 * (1 - uv.getY(i)) - y0;
    const point = origin.clone()
      .addScaledVector(u, (x * (y2 - y0) - y * (x2 - x0)) / determinant)
      .addScaledVector(v, (y * (x1 - x0) - x * (y1 - y0)) / determinant);
    positions.setXYZ(i, point.x, point.y, point.z);
  }
  const texture = new THREE.TextureLoader().load(artPath.href);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({map: texture, color: 0xb1cff9, transparent: true,
    opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false});
  carinaArt = new THREE.Mesh(geometry, material);
  constellationScene.add(carinaArt);
}

function renderScene(now) {
  const dt = Math.max(0, Math.min(0.05, (now - previous) / 1000));
  previous = now;
  if (!target) return;
  if (!motion && route.length) {
    const next = route.shift();
    pose.position.copy(next.position);
    pose.lookAt(next.look);
    const span = camera.position.distanceTo(next.position);
    motion = {...next, start: now, from: camera.position.clone(),
      compression: span > target.width * 25 ? Math.log1p(span / target.width) : 0,
      fromRotation: camera.quaternion.clone(), toRotation: pose.quaternion.clone()};
  }
  if (motion) {
    const t = Math.min(1, (now - motion.start) / motion.duration);
    const progress = easing(t);
    // A logarithmic approach spends time near the destination instead of
    // covering the last few light-years in a single display frame.
    const travel = motion.compression
      ? Math.expm1(-motion.compression * progress) / Math.expm1(-motion.compression)
      : progress;
    camera.position.lerpVectors(motion.from, motion.position, travel);
    camera.quaternion.slerpQuaternions(motion.fromRotation, motion.toRotation, progress);
    rotation.setFromQuaternion(camera.quaternion);
    if (t === 1) motion = null;
  }
  movement.set(Number(held.has('d')) - Number(held.has('a')),
    Number(held.has('e')) - Number(held.has('q')),
    Number(held.has('s')) - Number(held.has('w')))
    .multiplyScalar(target.width * 0.65);
  movement.z -= wheelImpulse * 7;
  wheelImpulse *= Math.exp(-dt * 7);
  velocity.lerp(movement, 1 - Math.exp(-dt * 8));
  camera.translateX(velocity.x * dt);
  camera.translateY(velocity.y * dt);
  camera.translateZ(velocity.z * dt);
  camera.updateMatrixWorld();
  const fromEarth = camera.position.length();
  const fromCenter = camera.position.distanceTo(target.center);
  get('position').textContent = `From Earth: ${fromEarth.toLocaleString(undefined, {maximumFractionDigits: 1})} ly · From nebula center: ${fromCenter.toLocaleString(undefined, {maximumFractionDigits: 2})} ly`;
  renderer.clear();
  for (const volume of volumes.values()) {
    volume.blend += (volume.blendTo - volume.blend) * (1 - Math.exp(-dt * 5));
    gas.uniforms.first.value = volume.textures[0];
    gas.uniforms.second.value = volume.textures[1];
    gas.uniforms.blend.value = volume.blend;
    gas.uniforms.depthSize.value = volume.selection.depthWidthRatio;
    origin.copy(camera.position).applyMatrix4(volume.worldToLocal).divideScalar(volume.width);
    gas.uniforms.cameraOrigin.value.copy(origin);
    cameraRotation.multiplyMatrices(volume.worldToLocal, camera.matrixWorld);
    gas.uniforms.cameraTransform.value.copy(cameraRotation);
    renderer.render(backdrop, clipCamera);
  }
  if (carinaArt) {
    const remaining = camera.position.distanceTo(target.center) / target.selection.distanceLy;
    carinaArt.position.copy(camera.position);
    carinaArt.material.opacity = 0.85 * THREE.MathUtils.smoothstep(remaining, 0.48, 0.85);
    if (carinaArt.material.opacity > 0) renderer.render(constellationScene, camera);
  }
  if (get('stars').checked) renderer.render(starScene, camera);
}
if (!cockpitFeed) renderer.setAnimationLoop(renderScene);

try {
  manifest = await readJSON(new URL('manifest.json', asset));
  worldBasis = basis(manifest.targets.orion);
  const mission = new URLSearchParams(location.search);
  const destination = mission.get('target');
  const initial = Object.hasOwn(manifest.targets, destination) ? destination : 'orion';
  const selection = manifest.targets[initial];
  const first = await loadVolume(cockpitFeed ? {...selection, layers: selection.layers.slice(0, 1)} : selection);
  volumes.set(initial, first);
  targetSelect.add(new Option(first.selection.name, initial));
  targetSelect.value = initial;
  describeTarget(first);
  const journeyFromEarth = mission.get('journey') === 'earth';
  if (journeyFromEarth) camera.position.set(0, 0, 0);
  else camera.position.copy(front(target));
  camera.lookAt(target.center);
  rotation.setFromQuaternion(camera.quaternion);
  if (journeyFromEarth && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    play([leg(front(target), target.center, 10500), ...localFlight()]);
  }
  if (cockpitFeed) {
    if (initial === "carina") addCarinaArt();
    get('stars').checked = true;
    if (typeof loadPackedStars === 'function') {
      await loadPackedStars(manifest.allSkyStars, gaiaScene).catch(() => {});
    }
    let started = false;
    window.astrariumOrion = {
      canvas,
      reset() {
        stop();
        started = false;
      },
      frame(elapsed, reduced) {
        if (!started) {
          if (reduced) camera.position.copy(front(target));
          else camera.position.set(0, 0, 0);
          camera.lookAt(target.center);
          rotation.setFromQuaternion(camera.quaternion);
          previous = elapsed;
          if (!reduced) play([leg(front(target), target.center, 10500), ...localFlight()]);
          started = true;
        }
        renderScene(elapsed);
        return {
          targetDistance: target.selection.distanceLy,
          distanceToTarget: camera.position.distanceTo(target.center),
        };
      },
    };
  } else {
  void Promise.allSettled(Object.entries(manifest.targets)
    .filter(([key]) => key !== initial)
    .map(async ([key, selection]) => {
      const volume = await loadVolume(selection);
      volumes.set(key, volume);
      targetSelect.add(new Option(volume.selection.name, key));
    }));
  }
} catch (error) {
  status.textContent = error.message;
  if (cockpitFeed) window.astrariumOrion = {error: error.message};
}
