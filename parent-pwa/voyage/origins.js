import { createEarthFormation, diskSource, youngEarthSource } from './earth-formation.js?v=3';
import { createPrimordialPool, poolSource } from './primordial-pool.js?v=2';
import { createStellarApproach, solarApproachSeconds, solarAtmosphereSource, solarImageSource } from './stellar-approach.js?v=2';
import { createInvestigationFlight } from './scale-flight.js?v=2';
import * as THREE from '../vendor/three.module.js';

const stages = [
  { id: 'core', title: 'Inside a star', detail: 'A conceptual flight through hot, ionized plasma', progress: 0 },
  { id: 'hydrogen', title: 'Hydrogen fusion', detail: 'Proton–proton chain · Four protons yield a helium nucleus', progress: .13 },
  { id: 'carbon', title: 'Helium fusion', detail: 'Triple-alpha process · Three helium nuclei yield carbon-12', progress: .26 },
  { id: 'atom', title: 'Carbon atoms', detail: 'Electrons bind to nuclei as the ejected gas cools', progress: .39 },
  { id: 'molecule', title: 'Molecular clouds', detail: 'In cooler gas, carbon and oxygen can bond as carbon monoxide', progress: .52 },
  { id: 'disk', title: 'The young solar disk', detail: 'About 4.6 billion years ago · Rocky embryos and giant cores grow in the same disk', progress: .624, source: diskSource },
  { id: 'accretion', title: 'Earth takes shape', detail: 'About 4.5 billion years ago · Earth grows alongside the other planets', progress: .664, source: youngEarthSource },
  { id: 'cooling', title: 'Earth cools', detail: 'A crust forms and liquid water can persist at the surface', progress: .699, source: youngEarthSource },
  { id: 'pool', title: 'Primordial Earth', detail: 'A volcanic tide pool · One hypothesis for the origin of life', progress: .744 },
  { id: 'rna', title: 'RNA world', detail: 'Hypothesis · Folded RNA can carry information and catalyze reactions', progress: .803 },
  { id: 'protocell', title: 'A possible protocell', detail: 'Hypothesis · A lipid membrane encloses RNA', progress: .855 },
  { id: 'tissue', title: 'Cells become tissue', detail: 'Modern cells adhere and specialize in multicellular organisms', progress: .926 }
];
const nasa = 'https://science.nasa.gov/astrobiology/learning-resources/alp/where-lifes-building-blocks-come-from/';
const rnaSource = 'https://science.nasa.gov/astrobiology/learning-resources/alp/life-competes-and-evolves/';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const yAxis = V(0, 1, 0);
const sphere = new THREE.SphereGeometry(1, 28, 20);
const cylinder = new THREE.CylinderGeometry(1, 1, 1, 8);
const color = value => new THREE.Color(value);
const stems = [0x83f9ee, 0xffbd6f, 0xb9a2ff, 0xf082aa];

function mesh(geometry, tint, radius = 1) {
  const item = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    color: tint, roughness: .37, metalness: .08, emissive: tint, emissiveIntensity: .055
  }));
  item.scale.setScalar(radius);
  return item;
}

function connect(item, a, b, width) {
  item.position.copy(a).lerp(b, .5);
  item.quaternion.setFromUnitVectors(yAxis, new THREE.Vector3().subVectors(b, a).normalize());
  item.scale.set(width, a.distanceTo(b), width);
}

function fluidSky() {
  const uniforms = { clock: { value: 0 }, hot: { value: 1 }, liquid: { value: 0 }, stellar: { value: 0 } };
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms,
    vertexShader: `varying vec3 p; void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      varying vec3 p; uniform float clock, hot, liquid, stellar;
      float hash(vec3 v) { v=fract(v*.3183099+vec3(.11,.27,.43))*17.; return fract(v.x*v.y*v.z*(v.x+v.y+v.z)); }
      float noise3(vec3 v) {
        vec3 i=floor(v),f=fract(v); f=f*f*(3.-2.*f);
        vec4 a=vec4(hash(i),hash(i+vec3(1,0,0)),hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)));
        vec4 b=vec4(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)));
        vec4 c=mix(a,b,f.z); return mix(mix(c.x,c.y,f.x),mix(c.z,c.w,f.x),f.y);
      }
      vec3 solarInterior(vec3 direction) {
        vec3 scattered=vec3(0.);
        float transmission=1.;
        for (int i=0; i<7; ++i) {
          float t=1.6+float(i)*2.6;
          vec3 q=(cameraPosition+direction*t)*.43;
          q+=vec3(-.27,.40,.18)*clock;
          vec3 warp=vec3(noise3(q*.65+2.1),noise3(q*.59-1.9),noise3(q*.61+5.2));
          vec3 stretched=q*vec3(.64,1.05,.70)+warp*1.95;
          float broad=noise3(stretched);
          float curl=noise3(stretched*2.24+warp*.7);
          float folded=.67*broad+.24*curl+.09*noise3(stretched*4.6);
          float density=smoothstep(.28,.74,folded);
          float layer=1.-exp(-(.28+density*.72));
          vec3 thermal=mix(vec3(.27,.018,.013),vec3(1.48,.56,.12),smoothstep(.26,.79,folded));
          thermal+=vec3(.93,.46,.16)*smoothstep(.64,.89,folded)*.8;
          scattered+=transmission*layer*thermal;
          transmission*=1.-layer;
        }
        return scattered+transmission*vec3(.96,.38,.13);
      }
      void main(){
        if(stellar>.5) {
          gl_FragColor=vec4(solarInterior(normalize(p-cameraPosition)),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          return;
        }
        vec3 d=normalize(p), q=d*5.+vec3(clock*.105,-clock*.07,0.);
        float f=noise3(q);
        float n=.55*f+.28*noise3(q*2.2+f*1.9)+.12*noise3(q*5.3)+.05*noise3(q*11.);
        float veins=pow(clamp(1.-abs(n-.48)*4.,0.,1.),5.);
        vec3 ember=mix(vec3(.085,.008,.012),vec3(.70,.14,.017),smoothstep(.25,.78,n));
        ember+=vec3(.55,.24,.045)*veins*.64;
        vec3 dusk=mix(vec3(.005,.016,.045),vec3(.047,.15,.21),n*n*1.45);
        vec3 aqueous=mix(vec3(.009,.036,.049),vec3(.058,.25,.24),smoothstep(.18,.83,n)*.74);
        gl_FragColor=vec4(mix(mix(dusk,ember,hot),aqueous,liquid),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(120, 40, 24), material);
  sky.renderOrder = -10;
  return { sky, uniforms };
}

function rnaStructure() {
  const group = new THREE.Group();
  const stem = [];
  const winding = (i, offset) => V(.26 * Math.cos(i * .47 + offset), (i - 5.5) * .22,
    .26 * Math.sin(i * .47 + offset));
  for (let i = 0; i < 12; i++) stem.push(winding(i, 0));
  const a = stem.at(-1), b = winding(11, Math.PI);
  for (let i = 1; i <= 6; i++) {
    const t = i / 7;
    stem.push(a.clone().lerp(b, t).add(V(0, .58 * Math.sin(Math.PI * t), .14 * Math.sin(Math.PI * t))));
  }
  for (let i = 11; i >= 0; i--) stem.push(winding(i, Math.PI));
  const chain = stem.map((_, i) => {
    const point = mesh(sphere, 0x50bed1, .077);
    const sequenceColor = i < 18 ? i % stems.length : (29 - i) % stems.length ^ 1;
    const base = mesh(sphere, stems[sequenceColor], .086);
    const link = mesh(cylinder, 0x78d8e1);
    group.add(point, base, link);
    return { point, base, link };
  });
  const contacts = Array.from({ length: 12 }, () => mesh(cylinder, 0xc9eee4));
  group.add(...contacts);
  function fold(amount) {
    for (let index = 0; index < chain.length; index++) {
      const { point, base, link } = chain[index];
      const open = V((index / (chain.length - 1) - .5) * 4.8, .48 * Math.sin(index * .32),
        .23 * Math.cos(index * .29));
      point.position.copy(open).lerp(stem[index], amount);
      const radial = V(-stem[index].x, .05, -stem[index].z).multiplyScalar(.66);
      base.position.copy(point.position).addScaledVector(radial, amount).add(V(0, -.12 * (1 - amount), 0));
      link.visible = index > 0;
      if (index) connect(link, chain[index - 1].point.position, point.position, .033);
    }
    for (let i = 0; i < contacts.length; i++) {
      contacts[i].visible = amount > .77;
      if (contacts[i].visible) connect(contacts[i], chain[i].base.position, chain[29 - i].base.position, .020);
    }
  }
  fold(1);
  return { group, fold };
}

function createVesicle() {
  const group = new THREE.Group();
  const shell = new THREE.Mesh(sphere, new THREE.MeshPhysicalMaterial({
    color: 0x62bbcf, transparent: true, opacity: .13, depthWrite: false, side: THREE.DoubleSide,
    roughness: .32, metalness: .05, clearcoat: .6
  }));
  shell.scale.setScalar(2.55);
  group.add(shell);
  const count = 540;
  const material = new THREE.MeshStandardMaterial({ color: 0x74d6ce, roughness: .43,
    emissive: 0x1c4347, emissiveIntensity: .32 });
  const beads = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.060, 1), material, count * 2);
  const transform = new THREE.Object3D();
  const directions = Array.from({ length: count }, (_, i) => {
    const y = 1 - 2 * (i + .5) / count, angle = i * Math.PI * (3 - Math.sqrt(5)), r = Math.sqrt(1 - y * y);
    return V(Math.cos(angle) * r, y, Math.sin(angle) * r);
  });
  beads.frustumCulled = false;
  group.add(beads);
  function assemble(progress, time) {
    shell.material.opacity = progress * .13;
    directions.forEach((direction, i) => {
      const radius = mix(4.1 + .53 * Math.sin(i * 1.6 + time * .7), 2.57, progress);
      for (let leaf = 0; leaf < 2; leaf++) {
        transform.position.copy(direction).multiplyScalar(radius - leaf * .16);
        transform.scale.setScalar(leaf ? .72 : 1);
        transform.updateMatrix();
        beads.setMatrixAt(i * 2 + leaf, transform.matrix);
      }
    });
    beads.instanceMatrix.needsUpdate = true;
  }
  return { group, assemble };
}

function createTissue() {
  const group = new THREE.Group();
  const cells = [];
  const membrane = new THREE.MeshPhysicalMaterial({ color: 0x408e98, opacity: .48, transparent: true,
    depthWrite: false, roughness: .42, emissive: 0x183540, emissiveIntensity: .45 });
  for (let row = -2; row <= 2; row++) for (let column = -3; column <= 3; column++) {
    const cell = new THREE.Group();
    const border = new THREE.Mesh(sphere, membrane);
    border.scale.set(.57, .45, .54);
    const nucleus = mesh(sphere, (row + column) % 2 ? 0xd397a8 : 0x9c88cf, .25);
    const index = cells.length;
    nucleus.position.set(.065 * Math.sin(index), .05, -.03);
    cell.add(border, nucleus);
    const destination = V(column * .99 + (row % 2) * .47, .21 * Math.cos(row), row * .88);
    cells.push({ cell, destination, index });
    group.add(cell);
  }
  return { group, arrange(amount, clock) {
    for (const { cell, destination, index } of cells) {
      cell.position.copy(destination).multiplyScalar(mix(1.77, 1, amount));
      cell.position.y += (.45 * (1 - amount) + .05) * Math.sin(clock * 1.2 + index * .7);
      cell.rotation.y = index * .31;
    }
  } };
}

export async function createOriginsFlight(ship, cabin) {
  const scene = new THREE.Scene();
  scene.background = color(0x080b19);
  const { sky, uniforms } = fluidSky();
  const light = new THREE.PointLight(0xffbd80, 90, 36);
  light.position.set(-3, 4, 6);
  const fill = new THREE.DirectionalLight(0x9ddaff, 2.3);
  fill.position.set(4, 2, 5);
  scene.add(sky, light, fill, new THREE.HemisphereLight(0xffe5cc, 0x394769, 2.1));

  const particles = [];
  for (let i = 0; i < 2800; i++) {
    const d = (1 + i * .61803398875) % 1, e = (i * .7548776662) % 1;
    const r = mix(10, 65, ((i * .56129) % 1)), h = 2 * d - 1;
    particles.push(r * Math.cos(e * Math.PI * 2) * Math.sqrt(1 - h * h), r * h,
      r * Math.sin(e * Math.PI * 2) * Math.sqrt(1 - h * h));
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(particles, 3));
  const dust = new THREE.Points(geometry, new THREE.PointsMaterial({
    size: .142, color: 0xffb76d, opacity: .55, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending
  }));
  scene.add(dust);

  const fusion = new THREE.Group();
  const nucleons = Array.from({ length: 12 }, () => {
    const ball = mesh(sphere, 0xff7a54, .37);
    fusion.add(ball);
    return ball;
  });
  const carbon = mesh(sphere, 0x7c92ac, .49), oxygen = mesh(sphere, 0xff576b, .55);
  const bonds = Array.from({ length: 3 }, () => mesh(cylinder, 0x95b8c5));
  const molecule = new THREE.Group().add(carbon, oxygen, ...bonds);
  const rna = rnaStructure(), vesicle = createVesicle(), tissue = createTissue();
  const coldOrbital = new THREE.Group();
  const orbitalDots = [];
  for (let i = 1; i <= 1000; i++) {
    const u = (i * .61803398875) % 1, v = 2 * ((i * .754877666) % 1) - 1;
    const angle = u * 2 * Math.PI, r = 3.2 * Math.cbrt((i * .414213562) % 1);
    const x = Math.cos(angle) * r * Math.sqrt(1 - v * v), z = Math.sin(angle) * r * Math.sqrt(1 - v * v), y = v * r;
    if (Math.abs(x) > .25) orbitalDots.push(x, y * .54, z * .81);
  }
  coldOrbital.add(new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(orbitalDots, 3)),
    new THREE.PointsMaterial({ size: .066, color: 0xa8c5ff, transparent: true, opacity: .59,
      depthWrite: false, blending: THREE.AdditiveBlending })));
  scene.add(fusion, molecule, rna.group, vesicle.group, tissue.group, coldOrbital);

  let clock = 0, stageIndex = 0, elapsed = 0, arrival = 0;
  const flight = createInvestigationFlight(ship, scene);
  const pool = createPrimordialPool(scene, ship);
  const formation = await createEarthFormation(scene, ship);
  const solar = await createStellarApproach(scene, ship).catch(() => null);
  let sunArrival = null;
  const secondsFromEntry = () => sunArrival === null ? Infinity : clock - sunArrival;
  function beginSunApproach() {
    if (solar) sunArrival = clock;
  }
  function endSunApproach() {
    sunArrival = null;
    solar?.finish();
  }
  const mapPoints = stages.map((_, index) => [index, -.35 * Math.sin(index * .61)]);
  function indexAt(progress) {
    return Math.max(0, stages.findLastIndex(stage => progress >= stage.progress));
  }
  function drawFusion(index, amount) {
    for (let i = 0; i < nucleons.length; i++) {
      const ball = nucleons[i], atomic = index === 3;
      ball.visible = i < (index === 1 ? 4 : 12);
      if (!ball.visible) continue;
      const ring = Math.floor(i / 4), n = i % 4;
      const angle = (index === 1 ? n / 4 : ring / 3) * Math.PI * 2;
      const r = index === 1 ? mix(3.3, .33, amount) : mix(3.8, .41, amount);
      ball.position.set(Math.cos(angle) * r + (index !== 1 ? (n % 2 - .5) * .63 : 0),
        (i % 2 - .5) * .61, Math.sin(angle) * r + (Math.floor(n / 2) - .5) * .65);
      ball.material.color.setHex(index === 1 && amount < .58 ? 0xff8d5e : i % 2 ? 0x73a6ef : 0xff876c);
      ball.scale.setScalar(atomic ? .125 : .37);
      if (atomic) ball.position.multiplyScalar(.36);
    }
  }
  function advance(dt) { clock += dt; }
  function show(camera, progress, view, look) {
    const next = indexAt(progress);
    if (next !== stageIndex) arrival = clock;
    stageIndex = next;
    const stage = stages[stageIndex];
    const solarTime = secondsFromEntry();
    pool.hide();
    formation.hide();
    if (solarTime < solarApproachSeconds && stageIndex === 0) {
      sky.visible = dust.visible = fusion.visible = molecule.visible = false;
      rna.group.visible = vesicle.group.visible = tissue.group.visible = coldOrbital.visible = false;
      cabin.visible = false;
      flight.clear();
      solar.show(camera, solarTime / solarApproachSeconds, look);
      return;
    }
    solar?.finish(solarTime - solarApproachSeconds);
    sky.visible = dust.visible = true;
    const stop = stages[stageIndex + 1]?.progress ?? 1;
    elapsed = THREE.MathUtils.clamp((progress - stage.progress) / (stop - stage.progress), 0, 1);
    if (stage.id === 'pool' || stage.source) {
      sky.visible = dust.visible = fusion.visible = molecule.visible = false;
      rna.group.visible = vesicle.group.visible = tissue.group.visible = coldOrbital.visible = false;
      cabin.visible = false;
      flight.clear();
      if (stage.source) formation.show(camera, stage.id, elapsed, clock, look);
      else pool.show(camera, elapsed, clock, look);
      return;
    }
    const phase = stageIndex <= 4 ? stageIndex : ['rna', 'protocell', 'tissue'].indexOf(stage.id) + 5;
    uniforms.clock.value = clock;
    uniforms.stellar.value = phase === 0 ? 1 : 0;
    dust.visible = phase !== 0;
    uniforms.hot.value = phase < 3 ? 1 : .05;
    uniforms.liquid.value = phase >= 5 ? 1 : 0;
    dust.rotation.y = clock * .034;
    dust.material.color.setHex(phase < 3 ? 0xffb76d : 0x67b7d7);
    dust.material.opacity = phase < 3 ? .65 : phase >= 5 ? .07 : .21;
    cabin.visible = false;
    ship.visible = phase === 0;
    if (ship.visible) {
      flight.clear();
      if (ship.parent !== scene) scene.add(ship);
      ship.scale.set(.63, .50, .50);
      ship.position.set(-1.1, -.38 + .09 * Math.sin(clock * 2), mix(2, -5, elapsed));
      ship.rotation.set(0, Math.PI * .53, -.13 * Math.sin(elapsed * Math.PI));
      ship.position.x -= Math.sin(elapsed * Math.PI) * .55;
    }
    fusion.visible = phase >= 1 && phase <= 3;
    if (fusion.visible) {
      fusion.rotation.y = clock * .24;
      drawFusion(phase, phase === 3 ? 1 : smooth(elapsed, .12, .80));
    }
    coldOrbital.visible = phase === 3;
    coldOrbital.rotation.z = clock * .22;
    molecule.visible = phase === 4;
    if (molecule.visible) {
      carbon.position.x = -mix(2.4, .65, smooth(elapsed, .1, .65));
      oxygen.position.x = -carbon.position.x;
      for (const [index, bond] of bonds.entries()) {
        const offset = V(0, (index - 1) * .117, 0);
        connect(bond, carbon.position.clone().add(offset), oxygen.position.clone().add(offset), .033);
        bond.visible = elapsed > .42;
      }
      molecule.rotation.y = .22 + clock * .22;
    }
    rna.group.visible = phase === 5 || phase === 6;
    if (rna.group.visible) {
      rna.fold(phase === 6 ? 1 : smooth(elapsed, .12, .78));
      rna.group.rotation.y = .32 + clock * .31;
      rna.group.rotation.z = -.33;
    }
    vesicle.group.visible = phase === 6;
    if (vesicle.group.visible) {
      vesicle.assemble(smooth(elapsed, 0, .82), clock);
      vesicle.group.rotation.y = .35 + clock * .20;
    }
    tissue.group.visible = phase === 7;
    if (tissue.group.visible) tissue.arrange(smooth(elapsed, .03, .72), clock);
    const distance = phase === 0 ? 11 - elapsed * 4 : phase === 5 ? 4.9 : phase === 6 ? 8.2 : phase === 7 ? 9.3 : 7.6;
    const orbit = .13 + look.x * .67 + .14 * Math.sin(clock * .35);
    const height = (phase === 7 ? 5.5 : 1.05) + look.y * 2.8;
    camera.position.set(Math.sin(orbit) * distance, height, Math.cos(orbit) * distance);
    const aim = phase === 0 ? V(-.15, -.1, -2.1 - 2.5 * elapsed) : V();
    camera.up.set(0, 1, 0);
    camera.lookAt(aim);
    if (phase > 0) {
      const study = Math.max(elapsed, Math.min(1, (clock - arrival) / 4.1));
      const radius = phase === 6 ? 2.5 : phase === 7 ? 2.35 :
        phase < 3 ? mix(3.15, 1.02, smooth(elapsed, .12, .80)) : phase === 4 ? 1.43 : 1.25;
      flight.show(camera, aim, { specimen: stage.id, radius, progress: study, time: clock - arrival });
    }
  }
  return {
    scene, chapters: stages, mapPoints, advance, show, beginSunApproach, endSunApproach,
    get enteringSun() { return secondsFromEntry() < solarApproachSeconds; },
    get solarTelemetry() {
      if (!this.enteringSun) return;
      const distance = solar.distanceAU(secondsFromEntry() / solarApproachSeconds);
      return distance >= .01 ? distance.toLocaleString(undefined, { maximumFractionDigits: 2 }) + ' AU from the Sun' :
        Math.round(distance * 149597870.7).toLocaleString() + ' km from the center';
    },
    atProgress(progress) { return stages[indexAt(progress)]; },
    mapPosition(progress) {
      const index = indexAt(progress);
      const next = stages[index + 1]?.progress ?? 1;
      const y = THREE.MathUtils.lerp(mapPoints[index][1], mapPoints[index + 1]?.[1] ?? mapPoints[index][1],
        (progress - stages[index].progress) / (next - stages[index].progress));
      return [Math.min(stages.length - 1, index + (progress - stages[index].progress) / (next - stages[index].progress)), y];
    },
    pick(ray) {
      const formingPlanet = ray && formation.pick(ray);
      if (formingPlanet) return formingPlanet;
      if (this.enteringSun) return { point: V(), detail: { title: 'Solar photosphere', category: 'Star',
        facts: [['Photosphere', 'SDO/HMI continuum · 10 May 2024'],
          ['Atmosphere', 'SDO/AIA 304 Å and 171 Å · Projected extreme-ultraviolet observations'],
          ['Camera path', 'Illustrative descent across the visible surface']],
        links: [['NASA SDO · HMI continuum', solarImageSource], ['NASA SDO · AIA wavelength channels', solarAtmosphereSource]] } };
      const item = stages[stageIndex];
      return { point: V(), detail: { title: item.title, category: 'Origins',
        facts: [['What you are seeing', item.detail], ['Representation', 'Illustrated scale transition']],
        links: item.source ? [['NASA Astrobiology', item.source]] :
          item.id === 'pool' ? [['Damer and Deamer · Hydrothermal pools hypothesis', poolSource]] :
          [[stageIndex >= 5 ? 'NASA Astrobiology · RNA and early life' : 'NASA · The origin of the elements', stageIndex >= 5 ? rnaSource : nasa]] } };
    },
    get progressLabel() { return stages[stageIndex].detail; }
  };
}
