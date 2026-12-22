import * as THREE from '../../vendor/three.module.js';
import { createAluminumSaucer, hullLengthScale } from '../../models/aluminum-saucer.js?v=321';
import { equatorialDirection, gaiaCatalog, gaiaPoints } from '../../sky/gaia-starfield.js';

const duration = 6;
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

const { ship, setPaint, setUnderway, updateLandingGear } = createAluminumSaucer();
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
let source;
let filter = 'auto';
function draw(time) {
  const t = THREE.MathUtils.clamp(time / duration, 0, 1);
  const cruise = t < .70 ? (t / .70) ** 1.28 : 1 + .10 * smoothstep(t, .7, 1);
  const range = 17 + 146 * (1 - Math.min(cruise, 1)) ** 1.22 - (cruise - 1) * 44 * Number(cruise > 1);
  const bank = smoothstep(t, .50, 1);
  camera.position.set(lerp(-10, 5.6, bank), lerp(3.2, -1.25, bank), range);
  camera.up.set(-.16 * bank, 1, 0);
  aim.set(lerp(.7, -2.4, bank), lerp(.40, .7, bank), 0);
  sky.position.copy(camera.position).multiplyScalar(.80);
  photo.uniforms.webb.value = filter === 'auto' ? smoothstep(t, .61, .79) : Number(filter !== '0');
  photo.uniforms.miri.value = filter === 'auto' ? smoothstep(t, .83, 1) : Number(filter === '2');
  const scale = lerp(.56, .41, bank);
  ship.position.set(camera.position.x + lerp(2.3, -2.35, bank),
    camera.position.y - 1.15 - .28 * bank, camera.position.z - 6.65 - 1.1 * bank);
  ship.scale.set(scale * hullLengthScale, scale, scale);
  ship.rotation.set(-.14 * bank, 1.54 + .78 * bank, -.16 + .32 * bank);
  if (inspection.yaw || inspection.pitch || inspection.zoom !== 1) {
    orbit.setFromVector3(offset.copy(camera.position).sub(aim));
    orbit.theta += inspection.yaw;
    orbit.phi = clamp(orbit.phi + inspection.pitch, .32, 2.81);
    orbit.radius = clamp(orbit.radius / inspection.zoom, 9.5, 260);
    camera.position.copy(aim).add(offset.setFromSpherical(orbit));
  }
  camera.lookAt(aim);
  const activeFilter = filter !== 'auto' ? Number(filter) : t < .70 ? 0 : t < .92 ? 1 : 2;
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
