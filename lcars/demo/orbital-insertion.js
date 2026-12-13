import * as THREE from '../vendor/three.module.js';
import { createAluminumSaucer, hullLengthScale, hullMetresPerUnit } from '../models/aluminum-saucer.js?v=321';
import { burnSeconds, createInsertion, earthRadiusKm } from './orbital-trajectory.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = THREE.MathUtils.smoothstep;
const renderer = new THREE.WebGLRenderer({
  canvas: document.querySelector('canvas'), antialias: true, logarithmicDepthBuffer: true
});
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
const nightSky = new THREE.Color(0x02050d), daySky = new THREE.Color(0x558fc7);
scene.background = nightSky.clone();
const camera = new THREE.PerspectiveCamera(40, 1, .0008, 120000);
const sunDirection = V(.55, .36, -.75).normalize();
const sun = new THREE.DirectionalLight(0xffefd8, 3.3);
sun.position.copy(sunDirection);
const bounce = new THREE.DirectionalLight(0x90c9ff, 1.04);
bounce.position.set(-.52, .26, .80);
scene.add(sun, bounce, new THREE.HemisphereLight(0xc5e0ff, 0x496a8e, 1.1));

let seed = 42;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
}
const stars = new THREE.BufferGeometry();
const starPositions = [], starColors = [];
for (let i = 0; i < 7200; i++) {
  const y = 2 * random() - 1, phase = 2 * Math.PI * random();
  const r = Math.sqrt(1 - y * y);
  starPositions.push(70000 * r * Math.cos(phase), 70000 * y, 70000 * r * Math.sin(phase));
  const light = .10 + .49 * random() ** 4;
  starColors.push(light * .87, light * .94, light);
}
stars.setAttribute('position', new THREE.Float32BufferAttribute(starPositions, 3));
stars.setAttribute('color', new THREE.Float32BufferAttribute(starColors, 3));
const starField = new THREE.Points(stars, new THREE.PointsMaterial({
  size: 1.05, sizeAttenuation: false, depthWrite: false, vertexColors: true, toneMapped: false,
  transparent: true
}));
scene.add(starField);

const planet = new THREE.Group();
const map = await new THREE.TextureLoader().loadAsync('../observations/earth-blue-marble.webp');
map.colorSpace = THREE.SRGBColorSpace;
map.anisotropy = renderer.capabilities.getMaxAnisotropy();
const surfaceMaterial = new THREE.MeshStandardMaterial({
  map, roughness: .93, emissiveMap: map, emissive: 0x7098bf, emissiveIntensity: .23
});
surfaceMaterial.onBeforeCompile = shader => {
  shader.vertexShader = 'varying vec3 globePoint;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\nglobePoint = normalize(position);');
  shader.fragmentShader = `
    varying vec3 globePoint;
    float cloudHash(vec3 p) {
      p = fract(p * .3183099 + vec3(.13,.27,.41)) * 17.;
      return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
    }
    float cloudNoise(vec3 p) {
      vec3 i = floor(p), f = fract(p);
      f = f*f*(3.-2.*f);
      vec4 a = vec4(cloudHash(i),cloudHash(i+vec3(1,0,0)),
        cloudHash(i+vec3(0,1,0)),cloudHash(i+vec3(1,1,0)));
      vec4 b = vec4(cloudHash(i+vec3(0,0,1)),cloudHash(i+vec3(1,0,1)),
        cloudHash(i+vec3(0,1,1)),cloudHash(i+vec3(1,1,1)));
      vec4 c = mix(a,b,f.z);
      return mix(mix(c.x,c.y,f.x),mix(c.z,c.w,f.x),f.y);
    }
  ` + shader.fragmentShader.replace('#include <map_fragment>', `
    #include <map_fragment>
    vec3 p = normalize(globePoint);
    vec3 q = p * vec3(63.,97.,63.);
    q += 6. * vec3(cloudNoise(p*14.),cloudNoise(p*17.+1.7),cloudNoise(p*15.-4.));
    float cloud = .54*cloudNoise(q) + .27*cloudNoise(q*2.12) +
      .13*cloudNoise(q*4.33) + .06*cloudNoise(q*8.7);
    float cover = cloudNoise(p*16.+vec3(4.,8.,2.));
    float opacity = smoothstep(.49,.72,cloud + (cover-.5)*.26) * .91;
    diffuseColor.rgb = max(diffuseColor.rgb,vec3(.004,.018,.043));
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.72,.77,.82),opacity);
  `);
};
const earth = new THREE.Mesh(new THREE.SphereGeometry(earthRadiusKm, 160, 96), surfaceMaterial);
planet.add(earth);
const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(earthRadiusKm + 78, 160, 96),
  new THREE.ShaderMaterial({
    uniforms: { sunDirection: { value: sunDirection }, earthCenter: { value: planet.position } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 worldPoint;
      varying vec3 radial;
      void main() {
        worldPoint = (modelMatrix * vec4(position, 1.)).xyz;
        radial = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * vec4(worldPoint, 1.);
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: `
      #include <logdepthbuf_pars_fragment>
      uniform vec3 sunDirection, earthCenter;
      varying vec3 radial;
      varying vec3 worldPoint;
      void main() {
        #include <logdepthbuf_fragment>
        vec3 n = normalize(radial);
        vec3 ray = normalize(worldPoint - cameraPosition);
        float tangentHeight = length(cross(cameraPosition - earthCenter,ray)) - 6371.;
        float rim = tangentHeight > 0. ? exp(-tangentHeight / 12.) : .045 + .955 * exp(tangentHeight / 27.);
        float daylight = smoothstep(-.16,.36,dot(n,sunDirection));
        vec3 blue = mix(vec3(.045,.20,.85),vec3(.30,.70,1.),exp(-abs(tangentHeight) / 36.));
        gl_FragColor = vec4(blue,rim * (.12 + .76 * daylight));
        #include <colorspace_fragment>
      }
    `
  }));
planet.add(atmosphere);
scene.add(planet);

const { ship, setPaint, setUnderway, updateLandingGear } = createAluminumSaucer();
setPaint('red');
setUnderway(true);
updateLandingGear(false);
ship.scale.set(hullLengthScale, 1, 1).multiplyScalar(hullMetresPerUnit / 1000);
scene.add(ship);

const exhaustClock = { value: 0 }, exhaustPower = { value: 0 };
const plumeMaterial = new THREE.ShaderMaterial({
  uniforms: { clock: exhaustClock, power: exhaustPower },
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  vertexShader: `
      #include <common>
    #include <logdepthbuf_pars_vertex>
    varying vec2 plumeUV;
    void main() {
      plumeUV = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      #include <logdepthbuf_vertex>
    }
  `,
  fragmentShader: `
    #include <logdepthbuf_pars_fragment>
    uniform float clock, power;
    varying vec2 plumeUV;
    void main() {
      #include <logdepthbuf_fragment>
      float travel = plumeUV.x;
      float radius = abs(plumeUV.y - .5) * 2.;
      float pulse = .92 + .08 * sin(clock * 31. - travel * 71.);
      float width = .21 + .55 * travel + .04 * sin(clock * 24. - travel * 58.);
      float falloff = exp(-3.4 * travel) * (1. - smoothstep(.61, 1., travel));
      float halo = exp(-3.8 * pow(radius / width, 2.)) * falloff;
      float core = exp(-7. * pow(radius / (.18 + travel * .29), 2.)) * exp(-8. * travel);
      float cells = pow(.5 + .5 * sin(104. * travel), 6.) * exp(-13. * travel);
      vec3 colour = mix(vec3(.22,.55,1.),vec3(1.,.83,.55),clamp((core + cells) * 1.4,0.,1.));
      gl_FragColor = vec4(colour,(.73 * core + .8 * halo + .38 * cells * halo) * pulse * power);
      #include <colorspace_fragment>
    }
  `
});
const nozzleMetal = new THREE.MeshStandardMaterial({ color: 0x525b67, metalness: .67, roughness: .32 });
const chamber = new THREE.MeshStandardMaterial({ color: 0x181821, emissive: 0xff9243 });
const plumeSheets = [];
for (const side of ['Port', 'Starboard']) {
  const pod = ship.getObjectByName(side + ' engine');
  const bell = new THREE.Mesh(new THREE.CylinderGeometry(.211, .13, .27, 36, 1, true), nozzleMetal);
  bell.position.x = -.644;
  bell.rotation.z = Math.PI / 2;
  const lip = new THREE.Mesh(new THREE.TorusGeometry(.208, .017, 10, 36), nozzleMetal);
  lip.position.x = -.781;
  lip.rotation.y = Math.PI / 2;
  const recess = new THREE.Mesh(new THREE.CircleGeometry(.15, 32), chamber);
  recess.position.x = -.675;
  recess.rotation.y = -Math.PI / 2;
  pod.add(bell, lip, recess);
  for (const angle of [0, Math.PI / 3, 2 * Math.PI / 3]) {
    const panel = new THREE.PlaneGeometry(3.55, 1.62);
    panel.rotateY(Math.PI);
    panel.rotateX(angle);
    panel.translate(-.78 - 3.55 / 2, 0, 0);
    const plume = new THREE.Mesh(panel, plumeMaterial);
    plumeSheets.push(plume);
    pod.add(plume);
  }
}

const trajectory = createInsertion();
const velocity = V(0, 0, 0), up = V(0, 0, 0), starboard = V(0, 0, 0);
const attitude = new THREE.Matrix4();
const target = V(0, 0, 0);
const duration = 13;
const ignitionAt = 1.35, cutoffAt = 9.35, reverseAngleAt = 6.35;
const earthRotationRate = 2 * Math.PI / 86164;
const launchDuration = 6.4;
const entry = trajectory(-cutoffAt * burnSeconds / (cutoffAt - ignitionAt));
const entryUp = entry.position.clone().normalize();
const entryHeading = entry.velocity.clone().normalize();
const orbitalAxis = entryUp.clone().cross(entryHeading).normalize();
const stagingRadius = entry.position.length();
const launchPoint = V(0, 0, 0), launchOffset = V(0, 0, 0), launchRadial = V(0, 0, 0);
const opts = new URLSearchParams(location.search);
const withLaunch = opts.has('launch');

function positionCamera(time) {
  const first = time < reverseAngleAt;
  const move = first ? smooth(time, 0, reverseAngleAt) : smooth(time, reverseAngleAt, duration);
  const offset = first
    ? V(-.052 + move * .012, .029 - move * .011, .039 + move * .010)
    : V(-.045 - move * .014, .026 + move * .013, -.038 - move * .009);
  camera.position.copy(offset.applyQuaternion(ship.quaternion));
  camera.up.copy(up);
  target.set(-.007, -.003, 0).applyQuaternion(ship.quaternion);
  camera.lookAt(target);
}

function draw(time) {
  const seconds = (time - cutoffAt) * burnSeconds / (cutoffAt - ignitionAt);
  const { position, velocity: orbitalVelocity } = trajectory(seconds);
  velocity.copy(orbitalVelocity).normalize();
  up.copy(position).normalize();
  starboard.crossVectors(velocity, up).normalize();
  up.crossVectors(starboard, velocity).normalize();
  ship.quaternion.setFromRotationMatrix(attitude.makeBasis(velocity, up, starboard));
  // Use a ship-centred origin for rendering while preserving the inertial trajectory.
  planet.position.copy(position).negate();
  earth.rotation.y = 1.95 + earthRotationRate * seconds;
  scene.background.copy(nightSky);
  starField.material.opacity = 1;
  atmosphere.visible = true;
  bounce.intensity = 1.04;
  const firing = time >= ignitionAt && time < cutoffAt;
  const light = firing ? .65 + .35 * smooth(time, ignitionAt, ignitionAt + .23) : 0;
  exhaustClock.value = time;
  exhaustPower.value = light;
  chamber.emissiveIntensity = .03 + light * 2.6;
  for (const plume of plumeSheets) plume.visible = firing;
  positionCamera(time);
  renderer.render(scene, camera);
}

function drawLaunch(time) {
  const u = THREE.MathUtils.clamp(time / launchDuration, 0, 1);
  const altitude = THREE.MathUtils.lerp(.055, stagingRadius - earthRadiusKm, u ** 3.55);
  const curve = -1.14 * (1 - u) ** 1.4;
  up.copy(entryUp).applyAxisAngle(orbitalAxis, curve);
  launchRadial.copy(up);
  launchPoint.copy(up).multiplyScalar(earthRadiusKm + altitude);
  velocity.copy(entryHeading).applyAxisAngle(orbitalAxis, curve)
    .lerp(up, (1 - smooth(u, .14, .94)) * .95).normalize();
  starboard.crossVectors(velocity, up).normalize();
  up.crossVectors(starboard, velocity).normalize();
  ship.quaternion.setFromRotationMatrix(attitude.makeBasis(velocity, up, starboard));
  planet.position.copy(launchPoint).negate();
  earth.rotation.y = 1.95 - earthRotationRate * 54;

  const altitudeBlend = smooth(altitude, 0, 88);
  scene.background.copy(daySky).lerp(nightSky, altitudeBlend);
  starField.material.opacity = smooth(altitude, 25, 128);
  bounce.intensity = 1.04 + (1 - altitudeBlend) * .62;
  atmosphere.visible = altitude > 79;
  const light = .75 + .25 * smooth(time, 0, .5);
  exhaustClock.value = time;
  exhaustPower.value = light;
  chamber.emissiveIntensity = .03 + light * 2.6;
  for (const plume of plumeSheets) plume.visible = true;

  const late = smooth(u, .43, 1);
  launchOffset.set(THREE.MathUtils.lerp(-.013 + .018 * (1 - smooth(u, 0, .24)), -.052, late), .029,
    THREE.MathUtils.lerp(.071, .039, late));
  camera.position.copy(launchOffset.applyQuaternion(ship.quaternion));
  camera.up.copy(launchRadial).lerp(up, late).normalize();
  target.set(-.006, -.005, 0).applyQuaternion(ship.quaternion);
  camera.lookAt(target);
  renderer.render(scene, camera);
  return altitude;
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();
window.renderInsertionFrame = draw;
window.renderLaunchFrame = drawLaunch;
if (opts.has('render')) {
  if (withLaunch) drawLaunch(0);
  else draw(0);
} else {
  const start = performance.now();
  const prelude = withLaunch ? launchDuration : 0;
  renderer.setAnimationLoop(now => {
    const time = ((now - start) / 1000) % (duration + prelude);
    if (time < prelude) drawLaunch(time);
    else draw(time - prelude);
  });
}
