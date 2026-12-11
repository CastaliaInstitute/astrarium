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
const camera = new THREE.PerspectiveCamera(48, 1, 0.002, 160000);
renderer.setClearColor(0x070b13);
const clipCamera = new THREE.Camera();
const backdrop = new THREE.Scene();
const volumes = new Map();
const gaiaScene = new THREE.Scene();
const romanScene = new THREE.Scene();
const warpScene = new THREE.Scene();
const warpExposure = new THREE.Vector3();
const speedSelect = get('speed');
const fovSelect = get('fov');
const starsToggle = get('stars');
const keyForDirection = ['a', 'd', 'q', 'e', 's', 'w'];
let settings = {};
try { settings = JSON.parse(localStorage.getItem('astrarium-flight-settings')) ?? {}; } catch {}
for (const select of [speedSelect, fovSelect]) {
  if ([...select.options].some(option => option.value === settings[select.id])) select.value = settings[select.id];
}
starsToggle.checked = settings.stars !== false;
camera.fov = Number(fovSelect.value);
camera.updateProjectionMatrix();
function saveSettings() {
  try {
    localStorage.setItem('astrarium-flight-settings', JSON.stringify({
      speed: speedSelect.value, fov: fovSelect.value, stars: starsToggle.checked,
    }));
  } catch {}
}
speedSelect.onchange = starsToggle.onchange = saveSettings;
fovSelect.onchange = () => {
  camera.fov = Number(fovSelect.value);
  camera.updateProjectionMatrix();
  saveSettings();
};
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
    steps: {value: 88},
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
    uniform int steps;
    in vec2 screen;
    out vec4 pixel;
    void main() {
      vec4 view = inverseProjection * vec4(screen, 0.0, 1.0);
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
      float stepSize = (exitAt - entry) / float(steps);
      vec3 emission = vec3(0.0);
      float transmission = 1.0;
      for (int i = 0; i < 88; i++) {
        if (i >= steps) break;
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

async function loadTexture(layer, grid) {
  const response = await fetch(new URL(layer.file, asset));
  if (!response.ok) throw new Error(`Could not load ${layer.name} (${response.status})`);
  const buffer = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const [nx, ny, nz] = grid;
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

async function loadPackedStars(file, scene) {
  if (!file) return 0;
  const response = await fetch(new URL(file, asset));
  if (!response.ok) throw new Error(`Could not load ${file} (${response.status})`);
  const buffer = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  if (buffer.byteLength % 16) throw new Error(`Invalid star file ${file}`);
  const data = new Float32Array(buffer);
  const positions = new Float32Array(data.length * .75);
  const colors = new Float32Array(positions.length);
  const xyz = new THREE.Vector3();
  for (let i = 0, j = 0; i < data.length; i += 4, j += 3) {
    xyz.fromArray(data, i);
    positions[j] = worldBasis.east.dot(xyz);
    positions[j+1] = worldBasis.north.dot(xyz);
    positions[j+2] = -worldBasis.radial.dot(xyz);
    const rgb = data[i+3];
    colors[j] = (rgb >> 16) / 255;
    colors[j+1] = ((rgb >> 8) & 255) / 255;
    colors[j+2] = (rgb & 255) / 255;
  }
  const points = starPoints(positions, colors);
  points.userData.destinationCatalog = file !== manifest.allSkyStars;
  scene.add(points);
  if (file === manifest.allSkyStars) addWarpTrails(positions, colors);
  return data.length / 4;
}

function addWarpTrails(positions, colors) {
  const anchors = [], tints = [];
  for (let i = 0; i < positions.length; i += 39) {
    anchors.push(positions[i], positions[i + 1], positions[i + 2]);
    tints.push(colors[i], colors[i + 1], colors[i + 2]);
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0], 3));
  geometry.setAttribute('anchor', new THREE.InstancedBufferAttribute(new Float32Array(anchors), 3));
  geometry.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(tints), 3));
  geometry.instanceCount = anchors.length / 3;
  const material = new THREE.ShaderMaterial({
    uniforms: {exposure: {value: warpExposure}},
    transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 anchor, tint;
      uniform vec3 exposure;
      varying vec3 light;
      varying float alpha;
      void main() {
        vec4 head = projectionMatrix * modelViewMatrix * vec4(anchor, 1.0);
        vec4 tail = projectionMatrix * modelViewMatrix * vec4(anchor + exposure, 1.0);
        vec2 offset = tail.xy / max(tail.w, 0.001) - head.xy / max(head.w, 0.001);
        float size = length(offset);
        gl_Position = head;
        gl_Position.xy += position.x * offset * min(1.0, 0.08 / max(size, 0.001)) * head.w;
        light = tint;
        alpha = head.w > 0.0 && tail.w > 0.0 ? (1.0 - position.x) * smoothstep(0.004, 0.035, size) : 0.0;
      }
    `,
    fragmentShader: `
      varying vec3 light;
      varying float alpha;
      void main() { gl_FragColor = vec4(light, 0.65 * alpha); }
    `,
  });
  const trails = new THREE.LineSegments(geometry, material);
  trails.frustumCulled = false;
  warpScene.add(trails);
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
  return starPoints(positions, colors);
}

function starPoints(positions, colors) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  // At the working resolution multiple catalog stars can land on the
  // same pixel. Use the brightest contribution to avoid saturating the field.
  const material = new THREE.ShaderMaterial({
    uniforms: {catalogOpacity: {value: 1}},
    vertexColors: true,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: THREE.CustomBlending,
    blendEquation: THREE.MaxEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    vertexShader: `
      varying vec3 tint;
      void main() {
        tint = color;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = 2.1;
      }
    `,
    fragmentShader: `
      varying vec3 tint;
      uniform float catalogOpacity;
      void main() {
        float r = length(gl_PointCoord - 0.5);
        float falloff = exp(-12.0 * r * r) * (1.0 - smoothstep(0.34, 0.5, r));
        gl_FragColor = vec4(tint * falloff * 0.72 * catalogOpacity, 1.0);
      }
    `,
  });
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
  const options = selection.layers.map((layer, index) => new Option(layer.name, index));
  if (options.length > 1) options.push(new Option('Blend telescopes', 'mix'));
  telescopeSelect.replaceChildren(...(options.length ? options : [new Option('Stellar catalog')]));
  telescopeSelect.disabled = options.length < 2;
  if (options.length) telescopeSelect.value = mode;
  status.textContent = `${stars.toLocaleString()} destination stars · Gaia all-sky context loaded`;
  get('geometry').textContent = selection.geometry;
  get('refs').replaceChildren(...selection.layers.filter(layer => layer.image).map(layer => {
    const link = document.createElement('a');
    link.href = new URL(layer.image, asset);
    link.textContent = `Compare the ${layer.name} image`;
    link.style.marginRight = '1.2rem';
    return link;
  }));
}

async function loadVolume(selection) {
  const [textures, rows, gaia, roman] = await Promise.all([
    Promise.all(selection.layers.map(layer => loadTexture(layer, selection.grid ?? manifest.grid))),
    selection.stars ? readJSON(new URL(selection.stars, asset)) : [],
    loadPackedStars(selection.packedGaia, gaiaScene),
    loadPackedStars(selection.packedRoman, romanScene),
  ]);
  const {east, north, radial} = basis(selection);
  const width = 2 * selection.distanceLy * Math.tan(THREE.MathUtils.degToRad(selection.fieldArcsec / 7200));
  const center = worldPosition(radial.clone().multiplyScalar(selection.distanceLy));
  const localToWorld = new THREE.Matrix4().makeBasis(worldPosition(east), worldPosition(north), worldPosition(radial.negate()));
  localToWorld.setPosition(center);
  const worldToLocal = localToWorld.clone().invert();
  if (rows.length) {
    const points = makeStars(rows);
    points.userData.destinationCatalog = true;
    gaiaScene.add(points);
  }
  return {selection, textures, stars: rows.length + gaia + roman, width, center, localToWorld, worldToLocal,
    mode: '0', blend: 0, blendTo: 0};
}

function moveTo(position, look) {
  const duration = Math.min(11000, Math.max(1400, Math.log1p(camera.position.distanceTo(position)) * 1150));
  play([leg(position, look, duration)]);
}

get('controls').addEventListener('submit', event => event.preventDefault());
get('coordinates').addEventListener('submit', event => {
  event.preventDefault();
  if (!target) return;
  const xyz = ['x', 'y', 'z'].map(axis => get(axis).valueAsNumber);
  if (!xyz.every(Number.isFinite)) return;
  const destination = worldPosition(new THREE.Vector3(...xyz));
  moveTo(destination, destination.clone().add(camera.getWorldDirection(new THREE.Vector3())));
});
get('origin').onclick = () => { if (target) moveTo(new THREE.Vector3(), target.center); };
for (const button of get('direction-pad').querySelectorAll('button')) {
  button.addEventListener('pointerdown', event => {
    if (!target) return;
    event.preventDefault();
    stop();
    button.setPointerCapture(event.pointerId);
    held.add(button.dataset.key);
  });
  button.addEventListener('lostpointercapture', () => held.delete(button.dataset.key));
}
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
  if (target) wheelImpulse += Math.sign(event.deltaY) * flightSpeed() * 0.18;
}, {passive: false});
canvas.addEventListener('keydown', event => {
  if (!keyForDirection.includes(event.key.toLowerCase())) return;
  event.preventDefault();
  stop();
  held.add(event.key.toLowerCase());
});
window.addEventListener('keyup', event => held.delete(event.key.toLowerCase()));
canvas.addEventListener('blur', () => held.clear());
window.addEventListener('blur', () => held.clear());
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
const icrs = new THREE.Vector3();
const coordinates = new Intl.NumberFormat(undefined, {maximumFractionDigits: 2});
let lastReadout = -Infinity;
function flightSpeed() {
  if (speedSelect.value !== 'auto') return Number(speedSelect.value);
  const nearest = Math.min(...Array.from(volumes.values(), volume =>
    Math.max(volume.width, camera.position.distanceTo(volume.center))));
  return Math.max(.08, Math.min(2000, nearest * .45));
}
const easing = t => t ** 3 * (10 + t * (-15 + 6*t));

// Argo Navis artwork and ICRS anchors from Stellarium's Western sky culture.
const constellationScene = new THREE.Scene();
const artPath = new URL('argonavis.png', import.meta.url);
let carinaArt;
let carinaArtPixels;
const artRay = new THREE.Raycaster();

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
  const texture = new THREE.TextureLoader().load(artPath.href, ({image}) => {
    const raster = document.createElement('canvas');
    raster.width = image.width;
    raster.height = image.height;
    const context = raster.getContext('2d');
    context.drawImage(image, 0, 0);
    carinaArtPixels = context.getImageData(0, 0, image.width, image.height);
  });
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({map: texture, color: 0xb1cff9, transparent: true,
    opacity: 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false});
  carinaArt = new THREE.Mesh(geometry, material);
  constellationScene.add(carinaArt);
}

function pickConstellationArt(x, y) {
  if (!carinaArtPixels || !carinaArt?.visible) return false;
  artRay.setFromCamera(new THREE.Vector2(x, y), camera);
  const hit = artRay.intersectObject(carinaArt)[0];
  if (!hit) return false;
  const {width, height, data} = carinaArtPixels;
  const col = Math.min(width - 1, Math.floor(hit.uv.x * width));
  const row = Math.min(height - 1, Math.floor((1 - hit.uv.y) * height));
  return data[4 * (row * width + col) + 3] > 50;
}

function pickCatalogStar(x, y, pixelX, pixelY) {
  const view = camera.matrixWorldInverse.elements;
  const projection = camera.projectionMatrix.elements;
  let closest = 1, selected;
  for (const scene of starsToggle.checked ? [gaiaScene, romanScene] : [romanScene]) {
    for (const points of scene.children) {
      if (!points.visible) continue;
      const positions = points.geometry.attributes.position.array;
      for (let i = 0; i < positions.length; i += 3) {
        const a = positions[i], b = positions[i + 1], c = positions[i + 2];
        const depth = -(view[2] * a + view[6] * b + view[10] * c + view[14]);
        if (depth < camera.near || depth > camera.far) continue;
        const horizontal = ((view[0] * a + view[4] * b + view[8] * c + view[12]) * projection[0] / depth - x) / pixelX;
        if (Math.abs(horizontal) >= closest) continue;
        const vertical = ((view[1] * a + view[5] * b + view[9] * c + view[13]) * projection[5] / depth - y) / pixelY;
        const separation = Math.hypot(horizontal, vertical);
        if (separation >= closest) continue;
        closest = separation;
        selected = {position: [a, b, c], catalog: scene === romanScene ? 'Roman' : 'Gaia'};
      }
    }
  }
  return selected;
}

function observingPass(volume, range) {
  const scale = range / volume.width;
  if (scale > 1.15) {
    const blend = 1 - THREE.MathUtils.smoothstep(scale, 1.45, 3.15);
    return {first: 0, second: 1, blend, name: blend > 0.5 ? "Webb" : "Roman"};
  }
  const blend = 1 - THREE.MathUtils.smoothstep(scale, 0.42, 1.15);
  return {first: 1, second: 2, blend, name: blend > 0.5 ? "Hubble" : "Webb"};
}

function renderScene(now, showArt = true) {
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
    .clampLength(0, 1).multiplyScalar(flightSpeed());
  movement.z -= wheelImpulse * 7;
  wheelImpulse *= Math.exp(-dt * 7);
  velocity.lerp(movement, 1 - Math.exp(-dt * 8));
  camera.translateX(velocity.x * dt);
  camera.translateY(velocity.y * dt);
  camera.translateZ(velocity.z * dt);
  camera.updateMatrixWorld();
  if (now - lastReadout > 120) {
    icrs.copy(worldBasis.east).multiplyScalar(camera.position.x)
      .addScaledVector(worldBasis.north, camera.position.y)
      .addScaledVector(worldBasis.radial, -camera.position.z);
    const xyz = icrs.toArray().map(value => coordinates.format(Math.abs(value) < .005 ? 0 : value));
    get('position').textContent = `ICRS X ${xyz[0]} · Y ${xyz[1]} · Z ${xyz[2]} ly · Manual speed ${coordinates.format(flightSpeed())} ly/s`;
    lastReadout = now;
  }
  renderer.clear();
  for (const volume of volumes.values()) {
    if (!volume.textures.length) continue;
    volume.blend += (volume.blendTo - volume.blend) * (1 - Math.exp(-dt * 5));
    const pass = volume.flightPass ? observingPass(volume, volume.closestRange) :
      {first: 0, second: 1, blend: volume.blend};
    gas.uniforms.first.value = volume.textures[pass.first];
    gas.uniforms.second.value = volume.textures[pass.second] ?? volume.textures[pass.first];
    gas.uniforms.blend.value = pass.blend;
    gas.uniforms.depthSize.value = volume.selection.depthWidthRatio;
    gas.uniforms.steps.value = volume.steps ?? 88;
    origin.copy(camera.position).applyMatrix4(volume.worldToLocal).divideScalar(volume.width);
    gas.uniforms.cameraOrigin.value.copy(origin);
    cameraRotation.multiplyMatrices(volume.worldToLocal, camera.matrixWorld);
    gas.uniforms.cameraTransform.value.copy(cameraRotation);
    renderer.render(backdrop, clipCamera);
  }
  if (carinaArt) {
    const remaining = camera.position.distanceTo(target.center) / target.selection.distanceLy;
    carinaArt.position.copy(camera.position);
    carinaArt.material.opacity = showArt ? 0.85 * THREE.MathUtils.smoothstep(remaining, 0.48, 0.85) : 0;
    carinaArt.visible = carinaArt.material.opacity > 0;
    if (carinaArt.visible) renderer.render(constellationScene, camera);
  }
  if (cockpitFeed) {
    const range = camera.position.distanceTo(target.center) / target.width;
    const opacity = 1 - THREE.MathUtils.smoothstep(range, 6, 18);
    for (const points of [...gaiaScene.children, ...romanScene.children]) {
      if (!points.userData.destinationCatalog) continue;
      points.visible = opacity > 0;
      points.material.uniforms.catalogOpacity.value = opacity;
    }
  }
  if (starsToggle.checked) renderer.render(gaiaScene, camera);
  if (starsToggle.checked && warpExposure.lengthSq() > 0) renderer.render(warpScene, camera);
  renderer.render(romanScene, camera);
}
if (!cockpitFeed) renderer.setAnimationLoop(renderScene);

try {
  manifest = await readJSON(new URL('manifest.json?v=carina-feathered', asset));
  worldBasis = basis(manifest.targets.orion);
  const mission = new URLSearchParams(location.search);
  const destination = mission.get('target');
  const initial = Object.hasOwn(manifest.targets, destination) ? destination : 'orion';
  const selection = manifest.targets[initial];
  const flightPass = cockpitFeed && selection.flightLayers?.length === 3;
  const layers = flightPass ? selection.flightLayers : selection.layers.slice(0, 1);
  const [first, context] = await Promise.all([
    loadVolume(cockpitFeed ? {...selection, layers} : selection),
    flightPass && selection.flightContext ? loadVolume(selection.flightContext) : null,
  ]);
  if (context) {
    context.steps = selection.flightContext.grid[2];
    volumes.set(`${initial}-context`, context);
  }
  first.flightPass = flightPass;
  first.closestRange = Infinity;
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
    starsToggle.checked = true;
    const allSkyStarCount = await loadPackedStars(manifest.allSkyStars, gaiaScene);
    const entry = flightPass ? point(target, 0, 0, 5.4) : front(target);
    const direction = entry.clone().normalize();
    // Start with a straight spline segment so the join preserves heading.
    const local = new THREE.CatmullRomCurve3([
      entry.clone().addScaledVector(direction, -target.width * 0.35),
      entry,
      entry.clone().addScaledVector(direction, target.width * 0.35),
      ...localFlight().map(step => step.position),
    ]);
    const join = entry;
    const joinTravel = local.getLengths()[40];
    const localLength = local.getLength();
    const interiorArc = local.getLengths()[160] / localLength;
    const approachDistance = target.width * 0.75;
    const joinDistance = join.length();
    const cruiseDuration = 16;
    // Ease out of the solar system, compress interstellar transit, then
    // approach the volume with a speed that matches the spline.
    const compression = 30;
    const midpoint = Math.exp(23);
    const odds = Math.expm1(compression);
    const end = odds / (odds + midpoint);
    const flipDuration = 3.8;
    const flipStart = cruiseDuration * 23 / compression;
    const flipEnd = flipStart + flipDuration;
    const arrivalTime = cruiseDuration + flipDuration;
    const cruiseProgress = fraction => {
      const progress = Math.expm1(compression * fraction);
      return progress / (progress + midpoint);
    };
    const coastRate = compression * Math.exp(23) * midpoint /
      ((Math.expm1(23) + midpoint) ** 2 * cruiseDuration);
    const distanceScale = joinDistance / (end + coastRate * flipDuration);
    const compressedScale = distanceScale * midpoint * compression *
      Math.exp(compression) / ((odds + midpoint) ** 2 * cruiseDuration);
    const remaining = localLength - joinTravel;
    const localDuration = (flightPass ? remaining : 2 * remaining) / compressedScale;
    const approachFlipDuration = flightPass ? 3.8 : 0;
    const endPosition = local.getPointAt(1);
    const endDirection = local.getTangentAt(1);
    const ecliptic = ([x, y, z]) => worldPosition(new THREE.Vector3(x,
      0.917482 * y - 0.397777 * z, 0.397777 * y + 0.917482 * z));
    const shipPosition = new THREE.Vector3();
    const shipVelocity = new THREE.Vector3();
    const command = new THREE.Vector3();
    const samplePosition = new THREE.Vector3();
    const before = new THREE.Vector3();
    const after = new THREE.Vector3();
    const desiredVelocity = new THREE.Vector3();
    const lateralThrust = new THREE.Vector3();
    const departureOffset = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const turnDistance = 0.00001;
    const flipAxis = new THREE.Vector3(0, 1, 0).cross(direction);
    if (flipAxis.lengthSq() < 1e-6) flipAxis.set(1, 0, 0).cross(direction);
    flipAxis.normalize();
    const attitude = new THREE.Vector3();
    let elapsed = 0;
    let flightTime = 0;
    function routeTime(seconds) {
      const ramp = THREE.MathUtils.clamp(seconds / 3, 0, 1);
      return seconds < 3 ? 3 * (ramp ** 3 - 0.5 * ramp ** 4) : seconds - 1.5;
    }
    function waypoint(seconds, position) {
      const travelTime = routeTime(seconds);
      if (travelTime < arrivalTime) {
        const coast = THREE.MathUtils.clamp(travelTime - flipStart, 0, flipDuration);
        const fraction = (travelTime - coast) / cruiseDuration;
        const distance = distanceScale * (cruiseProgress(fraction) + coastRate * coast);
        const span = distance / turnDistance;
        const weight = Math.exp(-span);
        position.copy(direction).multiplyScalar(distance).addScaledVector(departureOffset, distance * weight);
        return tangent.copy(direction).addScaledVector(departureOffset, (1 - span) * weight).normalize();
      }
      const time = travelTime - arrivalTime;
      const t = Math.min(1, time / localDuration);
      const distance = flightPass ? t : 2 * t - t * t;
      const arc = (joinTravel + remaining * distance) / localLength;
      if (flightPass && time > localDuration) {
        position.copy(endPosition).addScaledVector(endDirection, (time - localDuration) * compressedScale);
        return endDirection;
      }
      local.getPointAt(arc, position);
      return local.getTangentAt(arc);
    }
    function commandedHeading(heading, seconds) {
      const travelTime = routeTime(seconds);
      const turningForward = flightPass && travelTime >= arrivalTime;
      const t = turningForward ? 1 - THREE.MathUtils.clamp((travelTime - arrivalTime) / approachFlipDuration, 0, 1) :
        THREE.MathUtils.clamp((travelTime - flipStart) / flipDuration, 0, 1);
      if (t === 1) return attitude.copy(heading).negate();
      const turn = t ** 3 * (10 + t * (-15 + 6 * t));
      return attitude.copy(heading).applyAxisAngle(flipAxis, Math.PI * turn);
    }
    const isFlipping = time => (time > flipStart && time < flipEnd) ||
      (flightPass && time >= arrivalTime && time < arrivalTime + approachFlipDuration);
    const smoothThrust = acceleration => 1 - Math.exp(-Math.sqrt(acceleration) * 1.15);
    function guidanceHeading(travelDirection, seconds) {
      if (shipVelocity.lengthSq() <= 1e-16) return commandedHeading(travelDirection, seconds);
      // Follow the flight vector on the straight leg. Anticipate the turns
      // on the local spline so the engines can actually bend the trajectory.
      const splineGuidance = flightPass ?
        THREE.MathUtils.smoothstep(routeTime(seconds), arrivalTime + approachFlipDuration,
          arrivalTime + approachFlipDuration + 1.5) : 0;
      const directionOfTravel = shipVelocity.clone().normalize().lerp(travelDirection, splineGuidance).normalize();
      return commandedHeading(directionOfTravel, seconds);
    }

    function integrateThrust(seconds, nose) {
      const sample = 0.008;
      while (flightTime < seconds) {
        const dt = Math.min(seconds - flightTime, 1 / 120);
        const midpoint = flightTime + dt / 2;
        waypoint(midpoint, samplePosition);
        waypoint(Math.max(0, midpoint - sample), before);
        waypoint(midpoint + sample, after);
        desiredVelocity.subVectors(after, before).multiplyScalar(1 / (2 * sample));
        command.copy(before).add(after).addScaledVector(samplePosition, -2).multiplyScalar(1 / sample ** 2)
          .addScaledVector(desiredVelocity.sub(shipVelocity), 12)
          .addScaledVector(samplePosition.sub(shipPosition).addScaledVector(shipVelocity, -dt / 2), 36);
        const axialThrust = command.dot(nose);
        lateralThrust.copy(command).addScaledVector(nose, -axialThrust).clampLength(0, 140);
        const travelTime = routeTime(midpoint);
        const coasting = isFlipping(travelTime);
        command.copy(nose).multiplyScalar(coasting ? 0 : THREE.MathUtils.clamp(axialThrust, 0, 3200))
          .add(lateralThrust);
        shipPosition.addScaledVector(shipVelocity, dt).addScaledVector(command, dt * dt / 2);
        shipVelocity.addScaledVector(command, dt);
        flightTime += dt;
      }
    }
    camera.position.set(0, 0, 0);
    window.astrariumOrion = {
      canvas,
      allSkyStarCount,
      reset() {
        stop();
        shipPosition.set(0, 0, 0);
        shipVelocity.set(0, 0, 0);
        command.set(0, 0, 0);
        departureOffset.set(0, 0, 0);
        target.closestRange = Infinity;
        camera.position.set(0, 0, 0);
        previous = elapsed = flightTime = 0;
      },
      setDeparture(forward) {
        departureOffset.copy(ecliptic(forward)).normalize().sub(direction);
      },
      travel(seconds, reduced, forward) {
        elapsed = seconds * 1000;
        const travelDirection = reduced ? local.getTangentAt(interiorArc) : waypoint(seconds, samplePosition).clone();
        const nose = forward ? ecliptic(forward).normalize() : guidanceHeading(travelDirection, seconds);
        if (reduced) {
          local.getPointAt(interiorArc, camera.position);
        } else {
          integrateThrust(seconds, nose);
          camera.position.copy(shipPosition);
        }
        const heading = reduced ? travelDirection : guidanceHeading(travelDirection, seconds);
        const thrust = reduced ? 0 : command.length();
        const axial = command.dot(nose);
        const travelTime = routeTime(seconds);
        const flipping = isFlipping(travelTime);
        const distanceToTarget = camera.position.distanceTo(target.center);
        target.closestRange = Math.min(target.closestRange, distanceToTarget);
        const observation = flightPass ? observingPass(target, target.closestRange).name : null;
        const passed = flightPass && travelTime > arrivalTime + localDuration;
        const accelerationAlongVelocity = shipVelocity.lengthSq() ? axial * nose.dot(shipVelocity) / shipVelocity.length() : 0;
        return {direction: heading.toArray(), velocity: shipVelocity.toArray(),
          position: camera.position.toArray(), traveled: camera.position.length(),
          flame: smoothThrust(Math.max(0, axial)), braking: smoothThrust(Math.max(0, -accelerationAlongVelocity)),
          flipping, observation, passed,
          flightPhase: travelTime < flipStart ? "warp" :
            travelTime < arrivalTime + approachFlipDuration ? "brake" : "arrival",
          force: thrust ? command.clone().divideScalar(thrust).toArray() : [0, 0, 0],
          thrust, speed: shipVelocity.length(), targetDistance: target.selection.distanceLy, approachDistance,
          distanceToTarget};
      },
      frame(forward, up, width, height, focal, showArt, warp = 0) {
        const aspect = width / height;
        const fov = THREE.MathUtils.radToDeg(2 * Math.atan(height / (2 * focal)));
        if (camera.aspect !== aspect || camera.fov !== fov) {
          renderer.setSize(960, Math.round(960 / aspect), false);
          camera.aspect = aspect;
          camera.fov = fov;
          camera.updateProjectionMatrix();
        }
        camera.up.copy(ecliptic(up));
        camera.lookAt(ecliptic(forward).add(camera.position));
        // A longer visual exposure makes the motion of nearby catalog stars visible.
        const speed = shipVelocity.length();
        warpExposure.copy(shipVelocity).normalize().multiplyScalar(warp * (1.8 + Math.min(15, speed * 0.6)));
        renderScene(elapsed, showArt);
      },
      pick(x, y, pixelX, pixelY) {
        const star = pickCatalogStar(x, y, pixelX, pixelY);
        if (star) {
          return {direction: this.toEcliptic(star.position), catalog: star.catalog,
            distance: camera.position.distanceTo(new THREE.Vector3(...star.position))};
        }
        if (pickConstellationArt(x, y)) return {constellation: 'Argo Navis'};
      },
      toEcliptic([x, y, z]) {
        const icrs = worldBasis.east.clone().multiplyScalar(x).addScaledVector(worldBasis.north, y)
          .addScaledVector(worldBasis.radial, -z);
        return [icrs.x, 0.917482 * icrs.y + 0.397777 * icrs.z, -0.397777 * icrs.y + 0.917482 * icrs.z];
      },
    };
  } else {
    const neighbors = Object.entries(manifest.targets).filter(([key]) => key !== initial);
    void Promise.allSettled([
      loadPackedStars(manifest.allSkyStars, gaiaScene),
      ...neighbors.map(async ([key, selection]) => {
        const volume = await loadVolume(selection);
        volumes.set(key, volume);
        targetSelect.add(new Option(volume.selection.name, key));
      }),
    ]);
  }
} catch (error) {
  status.textContent = error.message;
  if (cockpitFeed) window.astrariumOrion = {error: error.message};
}
