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

const { smoothstep, lerp } = THREE.MathUtils;
let source;
function draw(time) {
  const t = THREE.MathUtils.clamp(time / duration, 0, 1);
  const cruise = t < .70 ? (t / .70) ** 1.28 : 1 + .10 * smoothstep(t, .7, 1);
  const range = 17 + 146 * (1 - Math.min(cruise, 1)) ** 1.22 - (cruise - 1) * 44 * Number(cruise > 1);
  const bank = smoothstep(t, .50, 1);
  camera.position.set(lerp(-10, 5.6, bank), lerp(3.2, -1.25, bank), range);
  camera.up.set(-.16 * bank, 1, 0);
  camera.lookAt(lerp(.7, -2.4, bank), lerp(.40, .7, bank), 0);
  sky.position.copy(camera.position).multiplyScalar(.80);
  photo.uniforms.webb.value = smoothstep(t, .61, .79);
  photo.uniforms.miri.value = smoothstep(t, .83, 1);
  const scale = lerp(.56, .41, bank);
  ship.position.set(camera.position.x + lerp(2.3, -2.35, bank),
    camera.position.y - 1.15 - .28 * bank, camera.position.z - 6.65 - 1.1 * bank);
  ship.scale.set(scale * hullLengthScale, scale, scale);
  ship.rotation.set(-.14 * bank, 1.54 + .78 * bank, -.16 + .32 * bank);
  if (source !== (t < .70 ? 0 : t < .92 ? 1 : 2)) {
    source = t < .70 ? 0 : t < .92 ? 1 : 2;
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
if (new URLSearchParams(location.search).has('render')) draw(0);
else {
  const start = performance.now();
  renderer.setAnimationLoop(now => draw(((now - start) / 1000) % duration));
}
