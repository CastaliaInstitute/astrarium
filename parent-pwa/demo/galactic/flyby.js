import * as THREE from '../../vendor/three.module.js';
import { createNautilus, hullLengthScale } from '../../models/aluminum-saucer.js?v=446';
import { equatorialDirection, gaiaCatalog, gaiaPoints } from '../../sky/gaia-starfield.js';

const approachDuration = 6;
const duration = 14;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x02040b);
const camera = new THREE.PerspectiveCamera(44, 1, .04, 470);
const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('canvas'), antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const credit = document.querySelector('#credit a');
const title = document.querySelector('#destination');
const sources = [
  ['https://esahubble.org/images/heic0506a/', 'Hubble visible light · NASA, ESA and the Hubble Heritage Team'],
  ['https://esawebb.org/images/potm2308b/', 'Webb near-infrared · ESA/Webb, NASA & CSA, A. Adamo and FEAST'],
  ['https://esawebb.org/images/potm2308d/', 'Webb mid-infrared · ESA/Webb, NASA & CSA, A. Adamo and FEAST']
];
const loader = new THREE.TextureLoader();
const [catalog, ...images] = await Promise.all([gaiaCatalog().catch(() => []),
  ...['m51-hubble', 'm51-nircam', 'm51-miri'].map(async name => {
    const texture = await loader.loadAsync('./assets/' + name + '.jpg');
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 6;
    return texture;
  })
]);

const direction = equatorialDirection({ ra: THREE.MathUtils.degToRad(202.47), dec: THREE.MathUtils.degToRad(47.20) });
const sky = gaiaPoints(catalog, { radius: 332, size: 1.28, brightness: 1.25 });
sky.quaternion.setFromUnitVectors(direction, new THREE.Vector3(0, 0, -1));
scene.add(sky);

const depthImage = document.createElement('canvas');
depthImage.width = depthImage.height = 128;
const ink = depthImage.getContext('2d');
ink.drawImage(images[0].image, 0, 0, 128, 128);
const pixels = ink.getImageData(0, 0, 128, 128).data;
const diskGeometry = new THREE.PlaneGeometry(29, 27, 105, 105);
const uv = diskGeometry.attributes.uv, vertices = diskGeometry.attributes.position;
for (let i = 0; i < vertices.count; i++) {
  const x = Math.round(uv.getX(i) * 127), y = Math.round((1 - uv.getY(i)) * 127);
  const offset = (y * 128 + x) * 4;
  const light = (pixels[offset] * 2 + pixels[Math.max(0, offset - 1024)] +
    pixels[Math.min(pixels.length - 4, offset + 1024)]) / 1020;
  vertices.setZ(i, 1.08 * light * light - .54 * Math.hypot(uv.getX(i) - .5, uv.getY(i) - .5));
}
const photo = new THREE.ShaderMaterial({
  uniforms: { visibleLight: { value: images[0] }, nearIR: { value: images[1] }, midIR: { value: images[2] },
    webb: { value: 0 }, miri: { value: 0 } },
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  vertexShader: `varying vec2 imageUV;
    void main() { imageUV=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform sampler2D visibleLight, nearIR, midIR;
    uniform float webb,miri;
    varying vec2 imageUV;
    void main() {
      vec2 p=imageUV;
      vec2 local=vec2(.5)+(p-vec2(.48,.505))*1.06;
      vec3 hubble=texture2D(visibleLight,p).rgb;
      vec3 infrared=mix(texture2D(nearIR,local).rgb,texture2D(midIR,local).rgb,miri);
      vec3 light=max(vec3(0.),mix(hubble,infrared,webb)-vec3(.009,.010,.013));
      vec2 edge=min(p,1.-p);
      float mask=smoothstep(.006,.115,min(edge.x,edge.y));
      gl_FragColor=vec4(light,mask);
      #include <colorspace_fragment>
    }`
});
const disk = new THREE.Mesh(diskGeometry, photo);
disk.rotation.set(-.14, -.24, -.11);
scene.add(disk);

// Scatter an illustrative layer of stars above and below the image, weighted
// by its brightness so the close pass follows the photographed spiral arms.
const stars = [], starColors = [];
let seed = 51;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
}
const starColor = new THREE.Color();
for (let i = 0; i < 26000; i++) {
  const x = random(), y = random();
  const edge = Math.min(x, y, 1 - x, 1 - y);
  if (edge < .045) continue;
  const pixel = (Math.floor(y * 128) * 128 + Math.floor(x * 128)) * 4;
  const light = Math.max(pixels[pixel], pixels[pixel + 1], pixels[pixel + 2]) / 255;
  if (random() > light ** 1.7 * .6) continue;
  const height = (random() - random()) * 6;
  stars.push((x - .5) * 29, (.5 - y) * 27, height);
  starColor.setRGB(.38 + .62 * pixels[pixel] / 255, .48 + .52 * pixels[pixel + 1] / 255,
    .58 + .42 * pixels[pixel + 2] / 255);
  starColors.push(starColor.r, starColor.g, starColor.b);
}
const armGeometry = new THREE.BufferGeometry();
armGeometry.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
armGeometry.setAttribute('color', new THREE.Float32BufferAttribute(starColors, 3));
const armMaterial = new THREE.PointsMaterial({
  vertexColors: true, size: .043, transparent: true, opacity: 0, depthWrite: false,
  blending: THREE.AdditiveBlending
});
disk.add(new THREE.Points(armGeometry, armMaterial));

const { ship, setPaint, setUnderway, updateLandingGear } = createNautilus();
setPaint('red');
setUnderway(true);
updateLandingGear(false);
scene.add(ship);
const key = new THREE.DirectionalLight(0xffdcc8, 3.4);
key.position.set(-2, 3, -1);
const fill = new THREE.DirectionalLight(0x88afff, 1.8);
fill.position.set(2, .8, 3);
scene.add(key, fill, new THREE.HemisphereLight(0xe7e1ff, 0x3f304c, 1.0));

const { smoothstep, lerp, clamp } = THREE.MathUtils;
const aim = new THREE.Vector3();
const orbit = new THREE.Spherical();
const offset = new THREE.Vector3();
const inspection = { yaw: 0, pitch: 0, zoom: 1 };
const vector = (x, y, z) => new THREE.Vector3(x, y, z);
const passage = new THREE.CatmullRomCurve3([
  vector(5.6, -1.25, 12.6), vector(4.2, -2.4, 6.8), vector(1.4, -1.9, 3.5),
  vector(-3.6, .2, 4.4), vector(-9.5, 2.9, 7.4), vector(-18, 6.5, 14)
]);
const thruAim = new THREE.CatmullRomCurve3([
  vector(-2.4, .7, 0), vector(-2.8, .25, .6), vector(-5.4, 1.1, 1.0),
  vector(-8.0, 2.4, 1.3), vector(-8.1, 2.9, .8), vector(-4.1, 1.3, 0)
]);
const shipOffset = new THREE.Vector3();
const flightForward = new THREE.Vector3();
const flightRight = new THREE.Vector3();
const worldUp = vector(0, 1, 0);
let source;
let filter = 'auto';
function draw(time) {
  const t = clamp(time / approachDuration, 0, 1);
  const run = smoothstep(time, approachDuration, duration);
  const cruise = t < .70 ? (t / .70) ** 1.28 : 1 + .10 * smoothstep(t, .7, 1);
  const range = 17 + 146 * (1 - Math.min(cruise, 1)) ** 1.22 - (cruise - 1) * 44 * Number(cruise > 1);
  const bank = smoothstep(t, .50, 1);
  camera.position.set(lerp(-10, 5.6, bank), lerp(3.2, -1.25, bank), range);
  camera.up.set(-.16 * bank, 1, 0);
  aim.set(lerp(.7, -2.4, bank), lerp(.40, .7, bank), 0);
  const focus = smoothstep(time, approachDuration, approachDuration + 2.5);
  if (time > approachDuration) {
    passage.getPoint(run, camera.position);
    thruAim.getPoint(run, aim);
  }
  sky.position.copy(camera.position).multiplyScalar(.80);
  armMaterial.opacity = .85 * smoothstep(time, 4.7, 8.5);
  photo.uniforms.webb.value = filter === 'auto' ? smoothstep(t, .61, .79) : Number(filter !== '0');
  photo.uniforms.miri.value = filter === 'auto' ? smoothstep(time, 5, 10) : Number(filter === '2');
  const scale = lerp(.56, .41, bank);
  ship.position.set(camera.position.x + lerp(2.3, -2.35, bank),
    camera.position.y - 1.15 - .28 * bank, camera.position.z - 6.65 - 1.1 * bank);
  flightForward.subVectors(aim, camera.position).normalize();
  flightRight.crossVectors(flightForward, worldUp).normalize();
  shipOffset.copy(camera.position).addScaledVector(flightForward, 2.4)
    .addScaledVector(flightRight, -.82).addScaledVector(worldUp, -.46);
  ship.position.lerp(shipOffset, focus);
  const shipScale = lerp(scale, .15, focus);
  ship.scale.set(shipScale * hullLengthScale, shipScale, shipScale);
  ship.rotation.set(-.14 * bank, 1.54 + .78 * bank, -.16 + .32 * bank);
  if (inspection.yaw || inspection.pitch || inspection.zoom !== 1) {
    orbit.setFromVector3(offset.copy(camera.position).sub(aim));
    orbit.theta += inspection.yaw;
    orbit.phi = clamp(orbit.phi + inspection.pitch, .32, 2.81);
    orbit.radius = clamp(orbit.radius / inspection.zoom, 1.5, 260);
    camera.position.copy(aim).add(offset.setFromSpherical(orbit));
  }
  camera.lookAt(aim);
  const activeFilter = filter !== 'auto' ? Number(filter) : t < .70 ? 0 : time < 7.5 ? 1 : 2;
  if (source !== activeFilter) {
    source = activeFilter;
    [credit.href, credit.textContent] = sources[source];
    title.textContent = source === 0 ? 'Approaching the Whirlpool Galaxy' : 'Whirlpool Galaxy · M51';
  }
  renderer.render(scene, camera);
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
window.renderFlybyFrame = draw;
const capture = new URLSearchParams(location.search).has('render');
draw(0);
if (!capture) {
  const panel = document.querySelector('#flight-panel');
  const canvas = renderer.domElement;
  const toggle = document.querySelector('#flight-toggle');
  const progress = document.querySelector('#flight-progress');
  const filterSelect = document.querySelector('#flight-filter');
  const reset = () => Object.assign(inspection, { yaw: 0, pitch: 0, zoom: 1 });
  progress.max = duration;
  let running = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let time = 0, previous = null, drag;

  function playback(active) {
    running = active;
    toggle.textContent = running ? 'Pause' : 'Play';
  }
  function update() {
    progress.valueAsNumber = time;
    draw(time);
  }
  function replay() {
    reset();
    filter = filterSelect.value = 'auto';
    time = 0;
    previous = null;
    playback(true);
    update();
  }
  toggle.addEventListener('click', () => {
    if (!running && time >= duration) return replay();
    previous = null;
    playback(!running);
  });
  document.querySelector('#flight-replay').addEventListener('click', replay);
  document.querySelector('#flight-camera-reset').addEventListener('click', () => { reset(); update(); });
  progress.addEventListener('input', () => {
    playback(false);
    time = progress.valueAsNumber;
    update();
  });
  filterSelect.addEventListener('change', () => {
    filter = filterSelect.value;
    update();
  });
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Whirlpool flight. Drag or use arrow keys to orbit. Scroll or use plus and minus to zoom.');
  function orbitBy(yaw, pitch) {
    playback(false);
    inspection.yaw = clamp(inspection.yaw + yaw, -.74, .74);
    inspection.pitch = clamp(inspection.pitch + pitch, -.65, .65);
    update();
  }
  function zoomBy(amount) {
    playback(false);
    inspection.zoom = clamp(inspection.zoom * amount, .66, 1.65);
    update();
  }
  canvas.addEventListener('pointerdown', event => {
    if (drag || event.button !== 0) return;
    canvas.focus();
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  });
  canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    orbitBy((drag.x - event.clientX) * .005, (drag.y - event.clientY) * .005);
    drag.x = event.clientX;
    drag.y = event.clientY;
  });
  canvas.addEventListener('lostpointercapture', () => { drag = null; });
  canvas.addEventListener('wheel', event => {
    event.preventDefault();
    zoomBy(Math.exp(clamp(-event.deltaY * .002, -.22, .22)));
  }, { passive: false });
  const steering = { ArrowLeft: [-.08, 0], ArrowRight: [.08, 0], ArrowUp: [0, -.08], ArrowDown: [0, .08] };
  canvas.addEventListener('keydown', event => {
    if (Object.hasOwn(steering, event.key)) orbitBy(...steering[event.key]);
    else if (event.key === '+' || event.key === '=') zoomBy(1.13);
    else if (event.key === '-') zoomBy(1 / 1.13);
    else return;
    event.preventDefault();
  });
  window.addEventListener('resize', update);
  panel.hidden = false;
  playback(running);
  renderer.setAnimationLoop(now => {
    if (running && previous !== null) {
      time = Math.min(duration, time + Math.max(0, now - previous) / 1000);
      update();
      if (time >= duration) playback(false);
    }
    previous = now;
  });
}
