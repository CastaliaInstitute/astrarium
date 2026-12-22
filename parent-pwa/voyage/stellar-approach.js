import * as THREE from '../vendor/three.module.js';
import { hullLengthScale } from '../models/aluminum-saucer.js?v=332';
import { gaiaCatalog, gaiaPoints } from '../sky/gaia-starfield.js';

export const solarImageSource = 'https://sdo.gsfc.nasa.gov/assets/img/browse/2024/05/10/20240510_120000_4096_HMIIC.jpg';
export const solarAtmosphereSource = 'https://sdo.gsfc.nasa.gov/data/channels.php';
export const solarApproachSeconds = 4.85;
const radiusAU = 695700 / 149597870.7;
const { lerp, smoothstep } = THREE.MathUtils;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function distanceAt(progress) {
  if (progress < .31) return Math.exp(lerp(Math.log(2e7), Math.log(10), progress / .31));
  if (progress < .72) return Math.exp(lerp(Math.log(10), Math.log(2.1), (progress - .31) / .41));
  if (progress < .90) return lerp(2.1, 1.12, smoothstep(progress, .72, .91));
  return lerp(1.13, .94, smoothstep(progress, .90, 1));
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
  const loader = new THREE.TextureLoader();
  const [image, extremeUV, catalog] = await Promise.all([
    loader.loadAsync(new URL('../sky/sun-sdo-hmi.webp', import.meta.url).href),
    loader.loadAsync(new URL('../sky/sun-sdo-aia.webp', import.meta.url).href).catch(() => null),
    gaiaCatalog().catch(() => [])
  ]);
  image.colorSpace = THREE.SRGBColorSpace;
  image.anisotropy = 6;
  const approach = new THREE.Group();
  const stars = gaiaPoints(catalog, { radius: 4.8e8, size: 1.2, brightness: .95 });
  const surface = new THREE.SphereGeometry(1, 112, 72);
  const sun = new THREE.Mesh(surface, new THREE.ShaderMaterial({
    uniforms: {
      disk: { value: image }, bands: { value: extremeUV ?? image }, revealed: { value: 0 },
      detail: { value: 0 }, time: { value: 0 }
    },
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
      uniform sampler2D disk,bands; uniform float detail,time,revealed; varying vec3 p;
      vec3 seed(vec3 p) {
        p = fract(p * vec3(.1031, .1137, .1379));
        p += dot(p, p.yzx + 19.19);
        return fract((p.xxy + p.yzz) * p.zyx);
      }
      float cellVeins(vec3 p) {
        vec3 cell = floor(p), f = fract(p);
        float closest = 3., second = 3.;
        for (int z = -1; z <= 1; ++z) {
          for (int y = -1; y <= 1; ++y) {
            for (int x = -1; x <= 1; ++x) {
              vec3 offset = vec3(float(x),float(y),float(z));
              vec3 q = offset + seed(cell + offset) - f;
              float d = dot(q,q);
              second = min(second,max(d,closest));
              closest = min(closest,d);
            }
          }
        }
        return second-closest;
      }
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        vec3 n=normalize(p);
        vec3 light=texture2D(disk,.5+.452*n.xy).rgb;
        if(detail > .002) {
          vec3 granules = n * 685. + vec3(time*.14,-time*.09,time*.07);
          float footprint = length(fwidth(granules));
          float contrast = detail * (1.-smoothstep(.35,1.35,footprint));
          float rim = smoothstep(.025,.20,cellVeins(granules));
          float mottling = seed(floor(n*49.)).y;
          light *= 1. + contrast * ((rim-.79)*.32+(mottling-.5)*.08);
        }
        if(revealed > .002) {
          vec2 euv=texture2D(bands,.5+.411*n.xy).rg;
          float chromosphere=pow(euv.x,1.6);
          float loops=pow(euv.y,1.55);
          vec3 filtered=light*.60+vec3(.93,.24,.045)*chromosphere
            +vec3(1.,.84,.50)*loops*.60;
          light=mix(light,filtered,revealed);
        }
        gl_FragColor=vec4(light*(1.48-.38*max(0.,-n.z)),1.);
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
        gl_FragColor=vec4(1.,.34,.095,edge*(1.-edge)*.30);
      }`
  }));
  // Project the observed off-limb emission at long range. The projection fades
  // before the grazing pass, where it would flatten the atmosphere at an angle.
  const observedAtmosphere = new THREE.Mesh(new THREE.PlaneGeometry(1 / .411, 1 / .411), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { bands: { value: extremeUV }, exposure: { value: 0 } },
    vertexShader: `
      varying vec2 coord;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main() {
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      varying vec2 coord; uniform sampler2D bands; uniform float exposure;
      #include <logdepthbuf_pars_fragment>
      void main() {
        #include <logdepthbuf_fragment>
        vec2 emission=texture2D(bands,coord).rg;
        float radius=length(coord-.5);
        vec3 light=vec3(1.,.39,.14)*pow(emission.x,1.3)*1.24
          + vec3(1.,.81,.54)*pow(emission.y,1.20)*.65;
        float edge=smoothstep(.404,.424,radius);
        float field=1.-smoothstep(.438,.498,max(abs(coord.x-.5),abs(coord.y-.5)));
        gl_FragColor=vec4(light,exposure*edge*field);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  const fadeLevel = { value: 0 };
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { level: fadeLevel }, depthTest: false, depthWrite: false, transparent: true, toneMapped: false,
    vertexShader: `
      varying vec2 coord;
      void main(){coord=position.xy;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      varying vec2 coord; uniform float level;
      void main(){
        float bloom=exp(-2.2*dot(coord-vec2(.16,-.12),coord-vec2(.16,-.12)));
        vec3 light=mix(vec3(.88,.40,.15),vec3(1.,.68,.30),bloom*.82);
        gl_FragColor=vec4(light,level);
      }`
  }));
  flash.renderOrder = 1000;
  flash.frustumCulled = false;
  const backlight = new THREE.DirectionalLight(0xffb479, 2.4);
  backlight.position.set(-4, 2, 8);
  const cameraAim = V(), travel = V(), side = V(), normal = V(), attitude = new THREE.Matrix4();
  const globalUp = V(0, 1, 0);
  approach.add(stars, sun, corona, observedAtmosphere, glow, backlight);
  approach.visible = flash.visible = false;
  scene.add(approach, flash);

  function show(camera, progress, look) {
    approach.visible = true;
    const distance = distanceAt(progress);
    const nearSurface = smoothstep(progress, .49, .93);
    const cameraX = lerp(-.13, .54, nearSurface) + look.x * .15;
    camera.position.copy(travel.set(cameraX, -.10 - .11 * nearSurface + look.y * .08, 1).normalize())
      .multiplyScalar(distance);
    cameraAim.set(.57 * nearSurface, -.27 * nearSurface, .27 * nearSurface);
    camera.near = Math.max(.00012, distance * .00002);
    camera.far = 6e8;
    camera.fov = lerp(49, 63, nearSurface);
    camera.up.copy(globalUp);
    camera.lookAt(cameraAim);
    sun.visible = distance < 930;
    sun.material.uniforms.detail.value = 1 - smoothstep(distance, 1.08, 2.15);
    sun.material.uniforms.time.value = progress * solarApproachSeconds;
    sun.material.uniforms.revealed.value = extremeUV ? .68 * smoothstep(distance, 2.2, 3.3) *
      (1 - smoothstep(distance, 30, 65)) : 0;
    observedAtmosphere.visible = Boolean(extremeUV) && distance < 95 && distance > 2.2;
    observedAtmosphere.material.uniforms.exposure.value = smoothstep(distance, 2.2, 4) *
      (1 - smoothstep(distance, 65, 95));
    if (observedAtmosphere.visible) {
      observedAtmosphere.scale.setScalar(distance / Math.sqrt(distance * distance - 1));
      observedAtmosphere.quaternion.copy(camera.quaternion);
    }
    corona.visible = distance < 90 && distance > 1.05;
    glow.visible = distance > 14;
    glow.scale.setScalar(Math.max(distance * .029, 2.9));
    glow.material.opacity = 1 - smoothstep(progress, .37, .51);
    stars.material.opacity = 1 - smoothstep(progress, .79, .96);
    ship.visible = distance > 1.007;
    // Keep the chase subject on the visible side until the photosphere hides it.
    const depth = Math.max(.004, Math.min(lerp(.30, .16, nearSurface) * distance, (distance - 1) * .67));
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
    fadeLevel.value = 1 - smoothstep(distance, 1.003, 1.082);
    flash.visible = fadeLevel.value > 0;
  }
  function finish(seconds = Infinity) {
    approach.visible = false;
    fadeLevel.value = 1 - smoothstep(seconds, 0, .43);
    flash.visible = fadeLevel.value > 0;
  }
  return { show, finish, distanceAU(progress) { return distanceAt(progress) * radiusAU; } };
}
