import * as THREE from '../vendor/three.module.js';
import { gaiaCatalog, gaiaPoints } from '../sky/gaia-starfield.js';
import { hullLengthScale } from '../models/aluminum-saucer.js?v=332';

export const diskSource = 'https://science.nasa.gov/astrobiology/learning-resources/alp/how-did-our-solar-system-form/';
export const youngEarthSource = 'https://science.nasa.gov/astrobiology/learning-resources/alp/earth-right-after-it-formed/';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { lerp, smoothstep, clamp } = THREE.MathUtils;
const tau = Math.PI * 2;
const shaderNoise = `
  float hash3(vec3 p) {
    p=fract(p*.3183099+vec3(.11,.27,.43))*17.;
    return fract(p.x*p.y*p.z*(p.x+p.y+p.z));
  }
  float noise3(vec3 v) {
    vec3 i=floor(v),f=fract(v); f=f*f*(3.-2.*f);
    vec4 a=vec4(hash3(i),hash3(i+vec3(1,0,0)),hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)));
    vec4 b=vec4(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),hash3(i+vec3(0,1,1)),hash3(i+1.));
    vec4 c=mix(a,b,f.z);
    return mix(mix(c.x,c.y,f.x),mix(c.z,c.w,f.x),f.y);
  }
  float fbm(vec3 p) {
    return .53*noise3(p)+.25*noise3(p*2.06)+.13*noise3(p*4.18)+.06*noise3(p*8.31)+.03*noise3(p*16.55);
  }
`;
const vertex = `
  varying vec3 localPoint, worldPoint, worldNormal;
  #include <common>
  #include <logdepthbuf_pars_vertex>
  void main() {
    localPoint=position;
    worldPoint=(modelMatrix*vec4(position,1.)).xyz;
    worldNormal=normalize(mat3(modelMatrix)*normal);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    #include <logdepthbuf_vertex>
  }
`;

function softGlow(color) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d');
  const halo = context.createRadialGradient(64, 64, 1, 64, 64, 62);
  halo.addColorStop(0, '#fff9e6ff');
  halo.addColorStop(.19, '#ffdaa8b4');
  halo.addColorStop(.42, '#ffa7514d');
  halo.addColorStop(1, '#ff652900');
  context.fillStyle = halo;
  context.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false
  }));
}

function dustDisk(clock) {
  const geometry = new THREE.RingGeometry(2, 48, 156, 84);
  geometry.rotateX(-Math.PI / 2);
  return new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { clock, strength: { value: 1 } },
    transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: vertex,
    fragmentShader: `
      varying vec3 localPoint;
      uniform float clock, strength;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      ${shaderNoise}
      void main(){
        #include <logdepthbuf_fragment>
        float radius=length(localPoint.xz), r=radius/48.;
        float angle=atan(localPoint.z,localPoint.x)-clock*.23*pow(max(4./9.,radius/9.),-1.5);
        vec3 p=vec3(cos(angle)*radius*.19,sin(angle)*radius*.19,radius*.13);
        float bands=.57+.43*cos(radius*1.52+fbm(p)*1.84);
        float structure=fbm(p);
        float taper=smoothstep(.042,.13,r)*(1.-smoothstep(.60,1.,r));
        float density=taper*(.17+structure*.50)*(.56+.44*bands);
        vec3 gas=mix(vec3(.32,.12,.105),vec3(.94,.53,.26),exp(-radius*.07));
        gas+=vec3(.22,.25,.43)*structure*smoothstep(.35,.85,r);
        gl_FragColor=vec4(gas,density*.82*strength);
        #include <colorspace_fragment>
      }
    `
  }));
}

function moltenPlanet(clock) {
  const uniforms = { clock, cool: { value: 0 }, heat: { value: 0 } };
  return new THREE.Mesh(new THREE.SphereGeometry(1, 116, 78), new THREE.ShaderMaterial({
    uniforms, vertexShader: vertex,
    fragmentShader: `
      varying vec3 localPoint, worldPoint, worldNormal;
      uniform float clock,cool,heat;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      ${shaderNoise}
      void main() {
        #include <logdepthbuf_fragment>
        vec3 p=normalize(localPoint);
        vec3 n=normalize(worldNormal);
        vec3 view=normalize(cameraPosition-worldPoint);
        vec3 sun=normalize(vec3(-.78,.47,-.40));
        float light=.22+.78*smoothstep(-.20,.68,dot(n,sun));
        float relief=fbm(p*4.9+vec3(1.,3.,5.));
        float stone=fbm(p*20.+relief*4.);
        float seams=1.-smoothstep(.017,.098,abs(noise3(p*12.+stone*.31)-.50));
        float lava=max(seams*.55,smoothstep(.39,.69,relief));
        vec3 basalt=mix(vec3(.030,.024,.024),vec3(.23,.162,.102),stone);
        vec3 magma=basalt*light+lava*lava*vec3(1.44,.36,.055)*(1.-cool)*(1.+heat*.8);
        float coast=.46+stone*.055;
        float depth=max(0.,coast-relief);
        vec3 ocean=mix(vec3(.018,.087,.122),vec3(.10,.31,.33),exp(-depth*17.));
        vec3 terrain=mix(ocean,basalt*vec3(1.20,1.12,.91),smoothstep(coast-.012,coast+.044,relief));
        float vapor=fbm(p*7.4+vec3(clock*.022,relief*.8,0.));
        float cloud=smoothstep(.49,.68,vapor)*cool;
        terrain=mix(terrain,vec3(.44,.50,.51),cloud*.66);
        float air=pow(1.-max(0.,dot(n,view)),3.4);
        vec3 rgb=mix(magma,terrain*light,cool)+air*mix(vec3(.30,.09,.033),vec3(.10,.27,.36),cool);
        gl_FragColor=vec4(rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }));
}

export async function createEarthFormation(scene, ship) {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  const clock = { value: 0 };
  const gaia = gaiaPoints(await gaiaCatalog().catch(() => []), { radius: 122, size: 1.27, brightness: 1.0 });
  const disk = dustDisk(clock);
  const embryo = moltenPlanet(clock);
  const star = new THREE.Mesh(new THREE.SphereGeometry(2.08, 48, 32), new THREE.MeshBasicMaterial({ color: 0xffd0a1 }));
  const glow = softGlow(0xffd1ae);
  glow.scale.setScalar(23);
  const impact = softGlow(0xffcb8c);
  group.add(gaia, disk, star, glow, embryo, impact);
  const dustGeometry = new THREE.BufferGeometry();
  const dustCount = 3600;
  const xyz = new Float32Array(dustCount * 3), rgb = new Float32Array(xyz.length);
  const position = new THREE.BufferAttribute(xyz, 3).setUsage(THREE.DynamicDrawUsage);
  const orbit = Array.from({ length: dustCount }, (_, i) => ({
    radius: lerp(4.1, 46, ((i * .41421356) % 1) ** .66), angle: (i * .6180339 % 1) * tau,
    y: (i * .75487766 % 1 - .5) * 1.3
  }));
  for (let i = 0; i < dustCount; i++) {
    const tint = orbit[i].radius / 48;
    rgb.set([.85 - tint*.29, .49 + tint*.09, .24 + tint*.43], i * 3);
  }
  dustGeometry.setAttribute('position', position).setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  const grains = new THREE.Points(dustGeometry, new THREE.PointsMaterial({
    color: 0xffffff, vertexColors: true, size: .13, transparent: true, opacity: .80, depthWrite: false
  }));
  grains.frustumCulled = false;
  group.add(grains);
  const debrisGeometry = new THREE.DodecahedronGeometry(1, 0);
  const debris = new THREE.InstancedMesh(debrisGeometry, new THREE.MeshStandardMaterial({
    color: 0xa47a68, roughness: .92, emissive: 0x552718, emissiveIntensity: .25
  }), 60);
  debris.frustumCulled = false;
  group.add(debris);
  const stone = new THREE.Object3D();
  const aim = V(), nose = V(), ahead = V(), localUp = V(0,1,0), side = V(), orientation = new THREE.Matrix4();
  const tracing = [V(1, 3.5, 15), V(13, 3.2, 10), V(18.3, 1.75, 4), V(18.8, 1.12, 1.25)];
  const shipPath = new THREE.CatmullRomCurve3(tracing);
  const at = V(15, 0, 0);

  function show(camera, stage, u, time, look) {
    group.visible = true;
    const diskStage = stage === 'disk';
    const accreting = stage === 'accretion';
    const cool = stage === 'cooling' ? smoothstep(u, .08, .95) : 0;
    const growth = diskStage ? lerp(.64, .94, u) : accreting ? lerp(.94, 2.82, smoothstep(u, .05, .96)) : 2.82;
    const diskFade = diskStage ? 1 : accreting ? lerp(1,.22,u) : lerp(.22,0.,u);
    clock.value = time;
    disk.material.uniforms.strength.value = diskFade;
    grains.material.opacity = .79 * diskFade;
    grains.visible = diskFade > .02;
    for (let i = 0; i < dustCount && grains.visible; i++) {
      const grain = orbit[i], r = grain.radius;
      const heading = grain.angle + time * .86 * (r / 9.) ** -1.5;
      position.setXYZ(i, r * Math.cos(heading), grain.y * (r / 25), r * Math.sin(heading));
    }
    position.needsUpdate = grains.visible;
    embryo.position.copy(at);
    embryo.scale.setScalar(growth);
    embryo.rotation.set(.15, time * .29 + cool * .38, -.21);
    embryo.material.uniforms.cool.value = cool;
    embryo.material.uniforms.heat.value = accreting ? Math.sin(u * Math.PI * 8) ** 8 * .8 : 0.;
    const flash = accreting ? smoothstep(Math.sin(u * Math.PI * 7), .35, .95) * (1-u*.40) : 0;
    impact.position.copy(at).add(ahead.set(-growth*.49, growth*.38, growth*.76));
    impact.scale.setScalar(.64 + flash * 2.2);
    impact.material.opacity = flash;
    for (let i = 0; i < debris.count; i++) {
      const start = ((i * .6180339) % 1), offset = (start + (accreting ? u * 1.4 : time * .08)) % 1;
      const orbitAngle = i * 2.39996 + offset * 2.8;
      const distance = growth + (1 - offset) * (diskStage ? 8.1 : 6.0);
      stone.position.copy(at).add(ahead.set(Math.cos(orbitAngle) * distance, Math.sin(orbitAngle * 1.6) * distance * .31,
        Math.sin(orbitAngle) * distance));
      stone.rotation.set(orbitAngle, time * .56, i);
      stone.scale.setScalar((.06 + i % 9 * .021) * (1 - cool) * smoothstep(offset, .03,.12) * (1-smoothstep(offset,.91,1)));
      stone.updateMatrix();
      debris.setMatrixAt(i, stone.matrix);
    }
    debris.instanceMatrix.needsUpdate = true;

    if (diskStage) {
      const flight = smoothstep(u, 0, 1);
      shipPath.getPointAt(flight, ship.position);
      shipPath.getTangentAt(flight, nose);
      camera.position.set(lerp(22, 23, flight), lerp(25, 7.8, flight), lerp(37, 14.3, flight));
      aim.set(lerp(2.3, 14.1, flight), .28, lerp(.1, 2.5, flight));
    } else {
      const angle = accreting ? lerp(.93, .17, u) : lerp(.17, -.32, u);
      const distance = accreting ? lerp(15.5, 12.7, u) : lerp(12.7, 3.56, smoothstep(u, .53, 1));
      camera.position.copy(at).add(ahead.set(Math.sin(angle) * distance, lerp(4.4, .53, cool), Math.cos(angle) * distance));
      aim.copy(at).add(ahead.set(0, lerp(.22, .47, cool), 0));
      ship.position.copy(at).add(ahead.set(Math.sin(angle + .40) * distance * .54,
        1.0 + .82 * Math.sin(u*Math.PI) - .21 * cool, Math.cos(angle + .40) * distance * .54 + growth*.42));
      nose.copy(aim).sub(ship.position).normalize();
    }
    aim.x += look.x * 4.3;
    aim.y += look.y * 3.1;
    camera.up.copy(localUp);
    camera.lookAt(aim);
    if (stage === 'cooling' && u > .58) {
      camera.getWorldDirection(ahead);
      side.crossVectors(ahead, localUp).normalize();
      const scan = V().copy(camera.position)
        .addScaledVector(ahead, lerp(3.4, .88, smoothstep(u, .58, 1)))
        .addScaledVector(side, lerp(.82, .23, cool))
        .addScaledVector(localUp, lerp(-.32, -.19, cool));
      ship.position.lerp(scan, smoothstep(u, .58, .94));
      nose.copy(aim).sub(ship.position).normalize();
    }
    gaia.position.copy(camera.position);
    side.crossVectors(nose, localUp).normalize();
    ship.quaternion.setFromRotationMatrix(orientation.makeBasis(nose, ahead.crossVectors(side,nose), side));
    ship.rotateX(.20 * Math.sin(u*Math.PI*2));
    const scale = diskStage ? lerp(.99, .40, u) : lerp(.59, .114, cool);
    ship.scale.set(scale * hullLengthScale, scale, scale);
    if (ship.parent !== scene) scene.add(ship);
    ship.visible = true;
  }
  return { show, hide() { group.visible = false; } };
}
