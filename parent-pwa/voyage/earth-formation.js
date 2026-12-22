import * as THREE from '../vendor/three.module.js';
import { gaiaCatalog, gaiaPoints } from '../sky/gaia-starfield.js';
import { hullLengthScale } from '../models/aluminum-saucer.js?v=446';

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
        float structure=fbm(p);
        float lanes=cos(radius*1.46+structure*3.35);
        float bands=.66+.34*lanes;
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

function moltenPlanet(clock, tint = 0xffffff) {
  const uniforms = {
    clock, cool: { value: 0 }, heat: { value: 0 }, tint: { value: new THREE.Color(tint) },
    solar: { value: V(-.78,.47,-.40).normalize() }
  };
  return new THREE.Mesh(new THREE.SphereGeometry(1, 116, 78), new THREE.ShaderMaterial({
    uniforms, vertexShader: vertex,
    fragmentShader: `
      varying vec3 localPoint, worldPoint, worldNormal;
      uniform float clock,cool,heat;
      uniform vec3 tint,solar;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      ${shaderNoise}
      void main() {
        #include <logdepthbuf_fragment>
        vec3 p=normalize(localPoint);
        vec3 n=normalize(worldNormal);
        vec3 view=normalize(cameraPosition-worldPoint);
        float light=.22+.78*smoothstep(-.20,.68,dot(n,solar));
        float relief=fbm(p*4.9+vec3(1.,3.,5.));
        float stone=fbm(p*20.+relief*4.);
        float seams=1.-smoothstep(.017,.098,abs(noise3(p*12.+stone*.31)-.50));
        float lava=max(seams*.55,smoothstep(.39,.69,relief));
        vec3 basalt=mix(vec3(.030,.024,.024),vec3(.23,.162,.102),stone)*tint;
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

const planets = [
  { name: 'Mercury', kind: 'Rocky embryo', orbit: 7, phase: .48, radius: .76, tint: 0xdab59a, offset: .04 },
  { name: 'Venus', kind: 'Rocky embryo', orbit: 11, phase: -.31, radius: 1.37, tint: 0xe8b77e, offset: .10 },
  { name: 'Mars', kind: 'Rocky embryo', orbit: 20, phase: -.58, radius: 1.00, tint: 0xe08b69, offset: .18 },
  { name: 'Jupiter', kind: 'Forming gas giant', orbit: 28, phase: -.84, radius: 4.15, tint: 0xe1ac83, offset: -.10 },
  { name: 'Saturn', kind: 'Forming gas giant', orbit: 35, phase: -1.85, radius: 3.28, tint: 0xe7c994, offset: -.04 },
  { name: 'Uranus', kind: 'Forming ice giant', orbit: 41, phase: -2.57, radius: 2.34, tint: 0x8ec9c6, offset: .15 },
  { name: 'Neptune', kind: 'Forming ice giant', orbit: 47, phase: -.23, radius: 2.24, tint: 0x8faee0, offset: .20 }
];

function growingEnvelope(clock, tint) {
  return new THREE.Mesh(new THREE.SphereGeometry(1, 64, 42), new THREE.ShaderMaterial({
    uniforms: { clock, tint: { value: new THREE.Color(tint) }, solar: { value: V() }, cloud: { value: 0 } },
    vertexShader: vertex,
    fragmentShader: `
      varying vec3 localPoint, worldPoint, worldNormal;
      uniform vec3 tint, solar;
      uniform float clock, cloud;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      ${shaderNoise}
      void main() {
        #include <logdepthbuf_fragment>
        vec3 p=normalize(localPoint), n=normalize(worldNormal);
        float stream=fbm(p*5.+vec3(0.,clock*.06,0.));
        float latitude=p.y+stream*.18;
        float lanes=.5+.5*sin(latitude*29.+3.8*fbm(p*8.4));
        float turbulence=fbm(p*vec3(7.,21.,7.)+stream*1.7);
        float cloudDetail=mix(stream,.56*lanes+.44*turbulence,cloud*.8);
        vec3 gas=mix(tint*.28,tint*1.12,smoothstep(.11,.89,cloudDetail));
        float daylight=.28+.72*smoothstep(-.25,.68,dot(n,solar));
        vec3 view=normalize(cameraPosition-worldPoint);
        float limb=pow(1.-max(0.,dot(view,n)),2.9);
        gl_FragColor=vec4(gas*daylight+limb*tint*(.12+.16*cloud),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  }));
}

function dustSprite() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const context = canvas.getContext('2d');
  const falloff = context.createRadialGradient(16,16,1,16,16,16);
  falloff.addColorStop(0, '#fff');
  falloff.addColorStop(.35, '#fffd');
  falloff.addColorStop(1, '#fff0');
  context.fillStyle = falloff;
  context.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(canvas);
}

function formingWorlds(clock, sprite) {
  const group = new THREE.Group(), count = 96;
  const positions = new THREE.Float32BufferAttribute(planets.length * count * 3, 3);
  positions.setUsage(THREE.DynamicDrawUsage);
  const colors = new THREE.Float32BufferAttribute(planets.length * count * 3, 3);
  const geometry = new THREE.BufferGeometry().setAttribute('position', positions).setAttribute('color', colors);
  const streams = new THREE.Points(geometry, new THREE.PointsMaterial({
    size: .27, map: sprite, vertexColors: true, opacity: .82, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending
  }));
  streams.frustumCulled = false;
  group.add(streams);
  const worlds = planets.map((planet, index) => {
    const giant = planet.orbit >= 28;
    const world = giant ? growingEnvelope(clock, planet.tint) : moltenPlanet(clock, planet.tint);
    world.userData.protoplanet = planet.name;
    group.add(world);
    const color = new THREE.Color(planet.tint);
    for (let i = 0; i < count; i++) {
      const brightness = lerp(.48, 1.25, (i * .754877666) % 1);
      colors.setXYZ(index * count + i, color.r * brightness, color.g * brightness, color.b * brightness);
    }
    return { planet, giant, world };
  });
  const raycaster = new THREE.Raycaster();
  function update(epoch, activity, time) {
    streams.visible = activity > .01;
    streams.material.opacity = .85 * activity;
    for (let index = 0; index < worlds.length; index++) {
      const { planet, giant, world } = worlds[index];
      const angle = planet.phase + .14 * epoch * (15 / planet.orbit) ** 1.5;
      const growth = smoothstep(epoch - planet.offset, -.17, .72);
      const size = planet.radius * lerp(giant ? .40 : .46, 1, growth);
      world.position.set(planet.orbit * Math.cos(angle), .06, planet.orbit * Math.sin(angle));
      world.scale.set(size, giant ? size * .93 : size, size);
      world.rotation.y = time * lerp(.18, .31, index / worlds.length);
      world.material.uniforms.solar.value.copy(world.position).negate().normalize();
      if (giant) world.material.uniforms.cloud.value = growth;
      else world.material.uniforms.heat.value = .44 * activity * Math.sin(epoch * 21 + index * 2) ** 6;
      if (!streams.visible) continue;
      for (let i = 0; i < count; i++) {
        const lane = i % 2, fraction = ((i * .61803398875) % 1 + epoch * (giant ? 2 : 1.1)) % 1;
        const distance = size + (1 - fraction) * (giant ? 4.3 : 1.55);
        const twist = angle + lane * Math.PI + fraction * 3.9 + .48 * Math.sin(i * 5.17);
        positions.setXYZ(index * count + i,
          world.position.x + Math.cos(twist) * distance,
          world.position.y + Math.sin(i * 2.57) * distance * .19,
          world.position.z + Math.sin(twist) * distance);
      }
    }
    positions.needsUpdate = streams.visible;
  }
  function pick(ray) {
    if (!group.parent.visible) return null;
    raycaster.ray.copy(ray.ray);
    const hit = raycaster.intersectObjects(worlds.map(({ world }) => world), false)[0];
    if (!hit) return null;
    const { planet, giant } = worlds.find(({ world }) => world === hit.object);
    return { point: hit.point, detail: {
      title: `Young ${planet.name}`, category: planet.kind,
      facts: [['Region', giant ? 'Cooler outer solar nebula' : 'Hotter inner solar nebula'],
        ['Growth', giant ? 'A growing core gathers material from the surrounding disk' :
          'Rocky planetesimals collide and build a planetary embryo'],
        ['Representation', 'Compressed times and distances · Illustrative growth']],
      links: [['NASA · Solar system formation', diskSource]]
    } };
  }
  return { group, update, pick };
}

export async function createEarthFormation(scene, ship) {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  const clock = { value: 0 };
  const gaia = gaiaPoints(await gaiaCatalog().catch(() => []), { radius: 122, size: 1.27, brightness: 1.0 });
  const disk = dustDisk(clock);
  const embryo = moltenPlanet(clock);
  embryo.userData.protoplanet = 'Earth';
  const particles = dustSprite();
  const neighbors = formingWorlds(clock, particles);
  const star = new THREE.Mesh(new THREE.SphereGeometry(2.08, 48, 32), new THREE.MeshBasicMaterial({ color: 0xffd0a1 }));
  const glow = softGlow(0xffd1ae);
  glow.scale.setScalar(23);
  const impact = softGlow(0xffcb8c);
  group.add(gaia, disk, star, glow, embryo, impact, neighbors.group);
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
    color: 0xffffff, map: particles, vertexColors: true, size: .17, transparent: true, opacity: .80, depthWrite: false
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
  const orbitEye = V(), orbitAim = V(), orbitShip = V(), orbitNose = V();

  function show(camera, stage, u, time, look) {
    group.visible = true;
    const diskStage = stage === 'disk';
    const accreting = stage === 'accretion';
    const cool = stage === 'cooling' ? smoothstep(u, .08, .95) : 0;
    const growth = diskStage ? lerp(.64, .94, smoothstep(u, 0, 1)) : accreting ? lerp(.94, 2.82, smoothstep(u, .05, .96)) : 2.82;
    const phase = smoothstep(u, 0, 1);
    const diskFade = diskStage ? 1 : accreting ? lerp(1, .22, phase) : lerp(.22, 0, phase);
    const infall = diskStage ? 0 : accreting ? phase : 1;
    const debrisSpan = lerp(8.1, 6, infall);
    clock.value = time;
    const epoch = diskStage ? .32 * u : accreting ? .32 + .44 * u : .76 + .24 * u;
    neighbors.update(epoch, diskFade, time);
    disk.material.uniforms.strength.value = diskFade;
    grains.material.opacity = .79 * diskFade;
    grains.visible = diskFade > 0;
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
      const start = ((i * .6180339) % 1), offset = (start + time * .08 + infall * 1.4) % 1;
      const orbitAngle = i * 2.39996 + offset * 2.8;
      const distance = growth + (1 - offset) * debrisSpan;
      stone.position.copy(at).add(ahead.set(Math.cos(orbitAngle) * distance, Math.sin(orbitAngle * 1.6) * distance * .31,
        Math.sin(orbitAngle) * distance));
      stone.rotation.set(orbitAngle, time * .56, i);
      stone.scale.setScalar((.06 + i % 9 * .021) * (1 - cool) * smoothstep(offset, .03,.12) * (1-smoothstep(offset,.91,1)));
      stone.updateMatrix();
      debris.setMatrixAt(i, stone.matrix);
    }
    debris.instanceMatrix.needsUpdate = true;

    const startAngle = Math.atan2(10.5, 18);
    const startDistance = Math.hypot(10.5, 18);
    const angle = diskStage ? startAngle : accreting ? lerp(startAngle, .17, phase) : lerp(.17, -.32, phase);
    const distance = diskStage ? startDistance : accreting ? lerp(startDistance, 12.7, phase)
      : lerp(12.7, 3.56, smoothstep(u, .53, 1));
    const lift = diskStage ? 0 : .82 * Math.sin(phase * Math.PI);
    orbitEye.copy(at).add(ahead.set(Math.sin(angle) * distance, diskStage ? 11.4 : accreting ? lerp(11.4, 4.4, phase) : lerp(4.4, .53, cool), Math.cos(angle) * distance));
    orbitAim.copy(at).add(ahead.set(0, lerp(.22, .47, cool), 0));
    orbitShip.copy(at).add(ahead.set(Math.sin(angle + .40) * distance * .54,
      1 + lift - .21 * cool, Math.cos(angle + .40) * distance * .54 + growth * .42));
    orbitNose.copy(orbitAim).sub(orbitShip).normalize();

    if (diskStage) {
      const join = smoothstep(u, .48, 1);
      shipPath.getPointAt(phase, ship.position).lerp(orbitShip, join);
      shipPath.getTangentAt(phase, nose).lerp(orbitNose, join).normalize();
      camera.position.set(lerp(25, 25.5, phase), lerp(44, 11.4, phase), lerp(55, 18, phase)).lerp(orbitEye, join);
      aim.set(lerp(2.3, 15, phase), .28, lerp(-8, 0, phase)).lerp(orbitAim, join);
    } else {
      camera.position.copy(orbitEye);
      aim.copy(orbitAim);
      ship.position.copy(orbitShip);
      nose.copy(orbitNose);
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
    ship.rotateX(.20 * Math.sin(phase * tau));
    const scale = diskStage ? lerp(.99, .59, phase) : lerp(.59, .114, cool);
    ship.scale.set(scale * hullLengthScale, scale, scale);
    if (ship.parent !== scene) scene.add(ship);
    ship.visible = true;
  }
  return { show, pick: neighbors.pick, hide() { group.visible = false; } };
}
