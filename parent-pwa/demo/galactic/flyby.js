import * as THREE from '../../vendor/three.module.js';
import { createAluminumSaucer, hullLengthScale } from '../../models/aluminum-saucer.js?v=321';

const duration = 12;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 1, .1, 100);
camera.position.set(0, 1.0, 11);
camera.lookAt(0, 0, 0);
const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('canvas'), antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const cut = 6.4;
const credit = document.querySelector('#credit a');
const sources = {
  hubble: ['https://esahubble.org/images/heic0506a/', 'Hubble, visible light · NASA, ESA, S. Beckwith (STScI), and the Hubble Heritage Team (STScI/AURA)'],
  webb: ['https://esawebb.org/images/potm2308b/', 'Webb, near-infrared · ESA/Webb, NASA & CSA, A. Adamo (Stockholm University) and the FEAST JWST team'],
  infrared: ['https://esawebb.org/images/potm2308d/', 'Webb, mid-infrared · ESA/Webb, NASA & CSA, A. Adamo (Stockholm University) and the FEAST JWST team']
};
const loader = new THREE.TextureLoader();
const textures = await Promise.all(['m51-hubble', 'm51-nircam', 'm51-miri'].map(async name => {
  const texture = await loader.loadAsync('./assets/' + name + '.jpg');
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}));

const photo = new THREE.ShaderMaterial({
  uniforms: { primary: { value: textures[0] }, infrared: { value: textures[2] },
    frame: { value: new THREE.Vector2(1, 1) }, centre: { value: new THREE.Vector2(.5, .5) },
    filterMix: { value: 0 } },
  depthTest: false, depthWrite: false, toneMapped: false,
  vertexShader: `
    varying vec2 screenUV;
    void main() {
      screenUV = uv;
      gl_Position = vec4(position.xy, 0., 1.);
    }
  `,
  fragmentShader: `
    uniform sampler2D primary, infrared;
    uniform vec2 frame, centre;
    uniform float filterMix;
    varying vec2 screenUV;
    void main() {
      vec2 point = centre + (screenUV - .5) * frame;
      vec3 rgb = mix(texture2D(primary, point).rgb, texture2D(infrared, point).rgb, filterMix);
      float shade = 1. - .44 * smoothstep(.33,.78,length((screenUV-.5)*vec2(1.,.76)));
      gl_FragColor = vec4(rgb * shade, 1.);
      #include <colorspace_fragment>
    }
  `
});
const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), photo);
backdrop.frustumCulled = false;
backdrop.renderOrder = -1;
scene.add(backdrop);

const { ship, setPaint, setUnderway, updateLandingGear } = createAluminumSaucer();
setPaint('red');
setUnderway(true);
updateLandingGear(false);
scene.add(ship);
function light(color, intensity, x, y, z) {
  const source = new THREE.DirectionalLight(color, intensity);
  source.position.set(x, y, z);
  scene.add(source);
  return source;
}
const key = light(0xffdcc8, 3.4, -2, 3, -1);
light(0x88afff, 1.8, 2, .8, 3);
scene.add(new THREE.HemisphereLight(0xe7e1ff, 0x3f304c, 1.0));

const smooth = THREE.MathUtils.smoothstep;
let source;
function draw(time) {
  const approach = time < cut;
  const progress = approach ? smooth(time, 0, cut) : smooth(time, cut, duration);
  const infrared = smooth(time, 8.6, 10.15);
  const texture = textures[approach ? 0 : 1];
  const imageAspect = texture.image.width / texture.image.height;
  const scale = approach ? 1.025 + .17 * progress : 1.35 + .18 * progress;
  photo.uniforms.primary.value = texture;
  photo.uniforms.frame.value.set(Math.min(1, camera.aspect / imageAspect) / scale,
    Math.min(1, imageAspect / camera.aspect) / scale);
  photo.uniforms.centre.value.set(approach ? .51 - .035 * progress : .53 - .009 * progress,
    approach ? .515 + .014 * progress : .48 - .041 * progress);
  photo.uniforms.filterMix.value = approach ? 0 : infrared;

  const hullScale = approach ? .44 + .058 * progress : .51 - .11 * progress;
  ship.scale.set(hullScale * hullLengthScale, hullScale, hullScale);
  ship.position.set(approach ? 2.85 - 1.2 * progress : 1.63 - 2.65 * progress,
    approach ? -.95 - .58 * progress : -1.43 + .08 * progress, approach ? .05 : .1 + .12 * progress);
  ship.rotation.set(-.06 + .13 * progress, 2.53 + .42 * progress, -.1 + .11 * progress);
  key.color.setHex(approach ? 0xffdcc8 : 0xfcb58f);
  const nextSource = approach ? 'hubble' : infrared > .5 ? 'infrared' : 'webb';
  if (source !== nextSource) {
    source = nextSource;
    [credit.href, credit.textContent] = sources[source];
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
