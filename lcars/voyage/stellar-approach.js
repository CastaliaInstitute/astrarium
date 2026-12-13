import * as THREE from '../vendor/three.module.js';
import { hullLengthScale } from '../models/aluminum-saucer.js?v=332';
import { gaiaCatalog, gaiaPoints } from '../sky/gaia-starfield.js';

export const solarImageSource = 'https://sdo.gsfc.nasa.gov/assets/img/browse/2024/05/10/20240510_120000_4096_HMIIC.jpg';
export const solarApproachSeconds = 4.57;
const radiusAU = 695700 / 149597870.7;
const { lerp, smoothstep } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function distanceAt(progress) {
  if (progress < .46) return Math.exp(lerp(Math.log(2e7), Math.log(14), progress / .46));
  if (progress < .80) return Math.exp(lerp(Math.log(14), Math.log(2.45), (progress - .46) / .34));
  return lerp(2.45, .94, smoothstep(progress, .80, 1));
}

function solarGlow() {
  const paper = document.createElement('canvas');
  paper.width = paper.height = 96;
  const ink = paper.getContext('2d');
  const gradient = ink.createRadialGradient(48, 48, 0, 48, 48, 48);
  gradient.addColorStop(0, '#fff6d9');
  gradient.addColorStop(.18, '#ffe4aeec');
  gradient.addColorStop(.37, '#f7a74f50');
  gradient.addColorStop(1, '#ef713000');
  ink.fillStyle = gradient;
  ink.fillRect(0, 0, 96, 96);
  const texture = new THREE.CanvasTexture(paper);
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false
  }));
}

export async function createStellarApproach(scene, ship) {
  const [image, catalog] = await Promise.all([
    new THREE.TextureLoader().loadAsync(new URL('../sky/sun-sdo-hmi.webp', import.meta.url).href),
    gaiaCatalog().catch(() => [])
  ]);
  image.colorSpace = THREE.SRGBColorSpace;
  image.anisotropy = 6;
  const approach = new THREE.Group();
  const stars = gaiaPoints(catalog, { radius: 4.8e8, size: 1.2, brightness: .95 });
  const surface = new THREE.SphereGeometry(1, 112, 72);
  const sun = new THREE.Mesh(surface, new THREE.ShaderMaterial({
    uniforms: { disk: { value: image } },
    vertexShader: `
      varying vec3 p;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        p=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      uniform sampler2D disk; varying vec3 p;
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        vec3 n=normalize(p);
        vec3 light=texture2D(disk,.5+.452*n.xy).rgb;
        gl_FragColor=vec4(light*(1.45-.38*max(0.,-n.z)),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  const glow = solarGlow();
  const corona = new THREE.Mesh(new THREE.SphereGeometry(1.033, 96, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec3 n,e;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){ vec4 p=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;e=-p.xyz;
      gl_Position=projectionMatrix*p;
      #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      varying vec3 n,e;
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        float edge=pow(1.-max(0.,dot(normalize(n),normalize(e))),4.5);
        gl_FragColor=vec4(1.,.24,.035,edge*.38);
      }`
  }));
  const fadeLevel = { value: 0 };
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { level: fadeLevel }, depthTest: false, depthWrite: false, transparent: true, toneMapped: false,
    vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'uniform float level;void main(){gl_FragColor=vec4(.98,.36,.07,level);}'
  }));
  flash.renderOrder = 1000;
  flash.frustumCulled = false;
  const backlight = new THREE.DirectionalLight(0xffb479, 2.4);
  backlight.position.set(-4, 2, 8);
  const cameraAim = V(), travel = V(), side = V(), normal = V(), attitude = new THREE.Matrix4();
  const globalUp = V(0, 1, 0);
  approach.add(stars, sun, corona, glow, backlight);
  approach.visible = flash.visible = false;
  scene.add(approach, flash);

  function show(camera, progress, look) {
    approach.visible = true;
    const distance = distanceAt(progress);
    const nearSurface = smoothstep(progress, .56, .93);
    const cameraX = lerp(-.13, .42, nearSurface) + look.x * .15;
    camera.position.copy(travel.set(cameraX, -.10 - .11 * nearSurface + look.y * .08, 1).normalize())
      .multiplyScalar(distance);
    cameraAim.set(.54 * nearSurface, -.26 * nearSurface, .38 * nearSurface);
    camera.near = Math.max(.00012, distance * .00002);
    camera.far = 6e8;
    camera.fov = lerp(49, 63, nearSurface);
    camera.up.copy(globalUp);
    camera.lookAt(cameraAim);
    sun.visible = distance < 930;
    corona.visible = distance < 90 && distance > 1.05;
    glow.visible = distance > 14;
    glow.scale.setScalar(Math.max(distance * .029, 2.9));
    glow.material.opacity = 1 - smoothstep(progress, .37, .51);
    stars.material.opacity = 1 - smoothstep(progress, .79, .96);
    ship.visible = progress < .96;
    const depth = lerp(.30, .16, nearSurface) * distance;
    travel.subVectors(cameraAim, camera.position).normalize();
    side.crossVectors(travel, globalUp).normalize();
    normal.crossVectors(side, travel).normalize();
    ship.position.copy(camera.position).addScaledVector(travel, depth)
      .addScaledVector(side, -depth * lerp(.37, .17, nearSurface) * Math.min(1, camera.aspect))
      .addScaledVector(normal, -depth * .19);
    ship.quaternion.setFromRotationMatrix(attitude.makeBasis(travel, normal, side));
    ship.rotateX(-.18 * Math.sin(Math.PI * progress));
    const size = depth * .062 * Math.min(1, camera.aspect * 1.15);
    ship.scale.set(size * hullLengthScale, size, size);
    if (ship.parent !== scene) scene.add(ship);
    fadeLevel.value = smoothstep(progress, .91, .996);
    flash.visible = fadeLevel.value > 0;
  }
  function finish(seconds = Infinity) {
    approach.visible = false;
    fadeLevel.value = 1 - smoothstep(seconds, 0, .43);
    flash.visible = fadeLevel.value > 0;
  }
  return { show, finish, distanceAU(progress) { return distanceAt(progress) * radiusAU; } };
}
