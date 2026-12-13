import * as THREE from '../vendor/three.module.js';
import { setWindowCamera } from '../saucer-projection.js?v=280';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { createHerd } from './jurassic-herd.js';
import { createJurassicLandscape } from './jurassic-landscape.js';
import { beltStudy, chicxulubStudy, createChicxulub } from './chicxulub.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const geology = 'https://www.nps.gov/grca/learn/nature/grca-geology.htm';
const fossils = 'https://www.nps.gov/dino/learn/nature/fossils.htm';
const chapterList = [
  { id: 'present', title: 'Grand Canyon today', progress: 0 },
  { id: 'incision', title: 'Colorado River incision', progress: .215 },
  { id: 'plateau', title: 'Before the modern canyon', progress: .51 },
  { id: 'jurassic', title: 'Late Jurassic floodplain', progress: .69 },
  { id: 'impact', title: 'Chicxulub impact rewind', progress: .85 },
  { id: 'belt', title: 'Follow to the outer asteroid belt', progress: .935 }
];
const width = 18000, points = 769;
const url = name => new URL('./assets/earth-time/' + name, import.meta.url);
const material = (color, rest = {}) => new THREE.MeshStandardMaterial({ color, roughness: .87, ...rest });
const hash = n => ((Math.sin(n * 16.389 + .171) * 43758.5453) % 1 + 1) % 1;

const fieldSite = V(0, 2180, 0);
const fieldApproach = .69;

function antiquity(vertex, x, z) {
  const rim = 2180 + (105 * Math.cos(x / 4900) + 73 * Math.sin(z / 2400 + x / 2950)) *
    smooth(Math.hypot(x, z), 220, 2450);
  return rim - vertex;
}

function canyonMaterial(erosion, aerial) {
  const rock = material(0xffffff, { map: aerial });
  rock.onBeforeCompile = shader => {
    shader.uniforms.rewind = erosion;
    shader.vertexShader = 'attribute float ancient; uniform float rewind; varying vec3 rockPoint;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.y += ancient * rewind; rockPoint = transformed.xyz;`);
    shader.fragmentShader = `varying vec3 rockPoint; uniform float rewind;
      float landscapeNoise(vec2 p) {
        vec2 cell = floor(p), t = fract(p); t = t * t * (3. - 2. * t);
        float h = dot(cell, vec2(127.1, 311.7));
        vec4 seeds = fract(sin(h + vec4(0., 127.1, 311.7, 438.8)) * 43758.5453);
        return mix(mix(seeds.x, seeds.y, t.x), mix(seeds.z, seeds.w, t.x), t.y);
      }
    ` +
      shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float h = rockPoint.y + 18.*sin(rockPoint.x*.00068) + 12.*cos(rockPoint.z*.0012);
        vec3 clay = vec3(.48,.205,.109);
        vec3 sand = vec3(.79,.50,.30);
        vec3 bands = mix(clay,sand, .56+.32*sin(h*.027)+.09*cos(h*.090));
        bands = mix(bands,vec3(.53,.36,.21),smoothstep(1680.,2030.,h)*.66);
        float grain = .05 * (landscapeNoise(rockPoint.xz * .18) - .5);
        float cover = .62 * landscapeNoise(rockPoint.xz * .0031) + .38 * landscapeNoise(rockPoint.xz * .017);
        vec3 plateau = mix(vec3(.37,.27,.15),vec3(.20,.25,.11), smoothstep(.22,.79,cover));
        vec3 sediment = mix(bands,plateau,smoothstep(.30,.95,rewind)) * (.76 + grain);
        vec3 observed = diffuseColor.rgb;
        diffuseColor.rgb = mix(observed, sediment, smoothstep(.0,.84,rewind)) * (1. + grain*.64);
      `).replace('#include <map_fragment>', '').replace('#include <color_fragment>', `
        #include <color_fragment>
        #include <map_fragment>
      `).replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        vec3 rockNormal = normalize(cross(dFdx(rockPoint), dFdy(rockPoint)));
        normal = normalize(mat3(viewMatrix) * rockNormal);
      `);
  };
  return rock;
}

function makeCanyon(heights, aerial) {
  const group = new THREE.Group();
  const elevation = { value: 0 };
  const geography = new THREE.PlaneGeometry(width, width, points - 1, points - 1).rotateX(-Math.PI / 2);
  const position = geography.attributes.position;
  const rise = new Float32Array(position.count);
  for (let row = 0; row < points; row++) for (let col = 0; col < points; col++) {
    const i = row * points + col;
    position.setY(i, heights[i]);
    rise[i] = antiquity(heights[i], position.getX(i), position.getZ(i));
  }
  geography.setAttribute('ancient', new THREE.BufferAttribute(rise, 1));
  geography.computeVertexNormals();
  const terrain = new THREE.Mesh(geography, canyonMaterial(elevation, aerial));
  terrain.frustumCulled = false;
  group.add(terrain);
  const length = 124, river = new THREE.BufferGeometry();
  const positions = new Float32Array(length * 2 * 3);
  const faces = [];
  for (let i = 0; i < length - 1; i++) faces.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  river.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  river.setIndex(faces);
  const channel = new THREE.Mesh(river, new THREE.MeshBasicMaterial({ color: 0x627f72, side: THREE.DoubleSide }));
  channel.frustumCulled = false;
  group.add(channel);
  let centre = (points - 1) / 2;
  const thalweg = Array.from({ length }, (_, i) => {
    const col = Math.round(mix(4, points - 5, i / (length - 1)));
    let best = centre, score = Infinity;
    for (let row = Math.max(2, centre - 17); row < Math.min(points - 2, centre + 18); row++) {
      const value = heights[row * points + col] + Math.abs(row - centre) * 1.7;
      if (value < score) { score = value; best = row; }
    }
    centre = best;
    return { col, row: best };
  });
  const riverPoint = (col, row) => ({
    x: (col / (points - 1) - .5) * width,
    z: (row / (points - 1) - .5) * width
  });
  function rewind(value) {
    if (elevation.value === value && channel.userData.ready) return;
    elevation.value = value;
    channel.visible = value > .15 && value < .92;
    for (let i = 0; i < length; i++) {
      const { col, row } = thalweg[i], index = row * points + col;
      const point = riverPoint(col, row);
      const y = heights[index] + rise[index] * value + mix(12, 25, value);
      const halfWidth = mix(64, 115, value);
      for (const side of [-1, 1]) river.attributes.position.setXYZ(i * 2 + (side + 1) / 2,
        point.x, y, point.z + side * halfWidth);
    }
    river.attributes.position.needsUpdate = true;
    channel.userData.ready = true;
  }
  rewind(0);
  return { group, rewind, river: thalweg.map(({ col, row }) => riverPoint(col, row)) };
}

async function loadCreature(id) {
  const { scene } = await new GLTFLoader().loadAsync(url(id + '.glb').href);
  let mesh;
  scene.traverse(part => { if (!mesh && part.isMesh) mesh = part; });
  if (!mesh) throw new Error(id + ' model is missing its mesh.');
  return mesh;
}

export async function createEarthTime(ship, cabin) {
  const [heights, aerial, longneck, plateback, impact] = await Promise.all([
    fetch(url('grand-canyon.i16?v=2')).then(response => {
      if (!response.ok) throw new Error('Grand Canyon elevation did not load.');
      return response.arrayBuffer();
    }).then(data => {
      if (data.byteLength !== points * points * 2) throw new Error('Incomplete Grand Canyon elevation.');
      return new Int16Array(data);
    }),
    new THREE.TextureLoader().loadAsync(url('grand-canyon-aerial.webp').href),
    loadCreature('brachiosaurus'), loadCreature('stegosaurus'), createChicxulub()
  ]);
  aerial.colorSpace = THREE.SRGBColorSpace;
  aerial.anisotropy = 8;
  const terrain = makeCanyon(heights, aerial);
  const scene = new THREE.Scene();
  const day = new THREE.Color(0x9dbad0), ancient = new THREE.Color(0xa9bdc7);
  scene.background = day.clone();
  scene.fog = new THREE.FogExp2(day, .000065);
  const skyLight = new THREE.HemisphereLight(0xc9e1ef, 0x8d6f43, 2.2);
  scene.add(skyLight);
  const sun = new THREE.DirectionalLight(0xffdfb0, 3.0);
  sun.position.copy(fieldSite).add(V(-28, 45, 16));
  sun.target.position.copy(fieldSite);
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 37, bottom: -37, near: 1, far: 120 });
  sun.shadow.normalBias = .07;
  sun.shadow.bias = -.0002;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target, terrain.group);
  const farGround = new THREE.Mesh(new THREE.PlaneGeometry(180000, 180000).rotateX(-Math.PI / 2),
    material(0x9f805b));
  farGround.position.y = 520;
  terrain.group.add(farGround);
  scene.add(impact.group, impact.rocks, impact.starField);
  const floodplain = createJurassicLandscape();
  floodplain.group.position.copy(fieldSite).y += 3;
  scene.add(floodplain.group);
  const walkers = [
    ...createHerd(longneck, 'brachiosaurus', 11.8, [
      { x: -9.5, z: -3.5, heading: 1.14, turningRadius: 26 },
      { x: -24, z: -8, heading: 1.32, turningRadius: -34 }
    ]),
    ...createHerd(plateback, 'stegosaurus', 3.6, [
      { x: 3.8, z: 6.6, heading: -1.18, turningRadius: 23 },
      { x: 19, z: 2, heading: -.96, turningRadius: -27 }
    ])
  ];
  const herd = walkers.map(({ actor }) => actor);
  floodplain.group.add(...herd);
  let clock = 0, time = 0;
  const forward = V(), lateral = V(), top = V(), helmAim = V();
  const attitude = new THREE.Matrix4();
  function useCockpit(camera, view, belt) {
    if (view === 'follow') return;
    const up = camera.up;
    camera.getWorldDirection(forward);
    lateral.crossVectors(forward, up).normalize();
    top.crossVectors(lateral, forward).normalize();
    cabin.position.copy(camera.position);
    cabin.quaternion.setFromRotationMatrix(attitude.makeBasis(forward, top, lateral));
    cabin.scale.setScalar(belt ? 1.20 : 1.8);
    cabin.visible = true;
    ship.visible = false;
    if (cabin.parent !== scene) scene.add(cabin);
    setWindowCamera(camera, cabin, view, helmAim);
    camera.lookAt(helmAim);
    camera.updateMatrixWorld();
  }
  const raycaster = new THREE.Raycaster();
  const atProgress = p => chapterList.findLast(chapter => p >= chapter.progress) ?? chapterList[0];
  function show(camera, progress, view, look) {
    time = progress;
    const impactAge = progress >= .85;
    const belt = progress >= .935;
    impact.group.visible = impactAge && !belt;
    impact.starField.visible = impactAge;
    impact.rocks.visible = belt;
    if (impactAge) {
      terrain.group.visible = floodplain.group.visible = false;
      scene.background.setHex(0x030711);
      scene.fog.color.copy(scene.background);
      scene.fog.density = 0;
      sun.castShadow = false;
      sun.position.copy(fieldSite).add(V(17, 21, -45));
      sun.intensity = 2.75;
      skyLight.intensity = 1.4;
      cabin.visible = false;
      if (ship.parent !== scene) scene.add(ship);
      ship.visible = true;
      if (belt) impact.showBelt(camera, ship, (progress - .935) / .065, look);
      else impact.show(camera, ship, (progress - .85) / .085, look);
      useCockpit(camera, view, belt);
      return;
    }
    camera.up.set(0, 1, 0);
    const ageBlend = smooth(progress, .42, .67);
    const descent = smooth(progress, .51, fieldApproach);
    const rewind = smooth(progress, .205, .53);
    scene.background.copy(day).lerp(ancient, ageBlend);
    scene.fog.color.copy(scene.background);
    scene.fog.density = mix(.000065, .0075, smooth(descent, .955, 1));
    floodplain.group.visible = progress > .58;
    terrain.group.visible = true;
    terrain.rewind(rewind);
    cabin.visible = false;
    if (ship.parent !== scene) scene.add(ship);
    ship.visible = true;
    sun.position.copy(fieldSite).add(V(-28, 45, 16));
    sun.castShadow = progress > .61;
    sun.intensity = mix(3, 2.45, ageBlend);
    skyLight.intensity = mix(2.2, 1.25, ageBlend);
    if (floodplain.group.visible) {
      floodplain.tick(clock);
      for (const walker of walkers) walker.step(clock, floodplain.height);
    }
    const close = time >= fieldApproach ? smooth(time, fieldApproach, .849) : 0;
    const fieldEye = V(mix(15.5, 10.6, close), mix(5.2, 4.0, close), mix(22.5, 17.2, close))
      .add(floodplain.group.position);
    const fieldAim = V(mix(-3.2, -.7, close), 5.3, -3.0).add(floodplain.group.position);
    const sweep = smooth(progress, 0, .48);
    const wideEye = V(mix(-5930, -3400, sweep), mix(2980, 2800, sweep), mix(2810, 2240, sweep));
    const wideAim = V(mix(-1300, 320, sweep), mix(1530, 2065, rewind), mix(-560, -140, sweep));
    const eye = wideEye.lerp(fieldEye, descent);
    const aim = wideAim.lerp(fieldAim, descent);
    camera.position.copy(eye).add(V(look.x * mix(1300, 9, descent), look.y * mix(700, 5, descent), 0));
    const ahead = aim.clone().sub(eye).normalize();
    const side = V().crossVectors(ahead, V(0, 1, 0)).normalize();
    const fieldShip = V(mix(-14, 19, close), 8.4 + Math.sin(clock) * .16, mix(-10, -19, close))
      .add(floodplain.group.position);
    ship.position.copy(eye).addScaledVector(ahead, 74).addScaledVector(side, mix(-19, -9, sweep));
    ship.position.y -= 6;
    ship.position.lerp(fieldShip, smooth(descent, .916, 1));
    ship.scale.set(mix(5.69, 2.65, descent), mix(4.37, 2.05, descent), mix(4.37, 2.05, descent));
    ship.rotation.set(mix(.03, 0, descent), mix(.59, -.22, descent), -.06 * Math.sin(Math.PI * close));
    camera.lookAt(aim);
    camera.up.set(0, 1, 0);
    camera.updateMatrixWorld();
  }
  function pick(ray) {
    if (time >= .935) return { point: ship.position.clone(), detail: {
      title: 'Outer main asteroid belt', category: 'Possible source region',
      facts: [['Orbit', 'A patched-conic example through Earth’s sphere of influence into solar orbit'],
        ['Distance from the Sun', impact.distance((time - .935) / .065).toFixed(2) + ' AU'],
        ['Evidence', 'Outer-belt origins inferred statistically · Nesvorný et al.']],
      links: [['Nesvorný et al. · Icarus', beltStudy], ['Collins et al. · Nature Communications', chicxulubStudy]]
    } };
    if (time >= .85) return { point: impact.asteroid.position.clone(), detail: {
      title: 'Chicxulub asteroid', category: 'Backward orbital reconstruction',
      facts: [['Impact', 'Yucatán · 66 million years ago'],
        ['Impact geometry', '60° above the horizontal from the northeast · Collins et al. (2020)'],
        ['Model', '20 km/s assumed at impact · rotating Earth · Earth-only gravity'],
        ['Seconds before impact', impact.seconds((time - .85) / .085).toFixed(1)]],
      links: [['Collins et al. · Nature Communications', chicxulubStudy]]
    } };
    const dinosaurAge = time >= fieldApproach;
    raycaster.ray.copy(ray.ray);
    if (dinosaurAge) {
      const hit = raycaster.intersectObjects(herd, true)[0];
      if (hit) {
        let actor = hit.object;
        while (actor && !actor.userData.id) actor = actor.parent;
        const title = actor?.userData.id === 'stegosaurus' ? 'Stegosaurus' : 'Brachiosaurus';
        return { point: hit.point, detail: { title, category: 'Late Jurassic dinosaur',
          facts: [['Setting', 'Illustrated Colorado Plateau floodplain · about 150 million years ago']],
          links: [['Dinosaur National Monument fossil record', fossils]] } };
      }
    }
    const chapter = atProgress(time);
    return { point: dinosaurAge ? fieldSite.clone() : V(800, 1650, -250), detail: { title: chapter.title,
      category: 'Earth through time', facts: [['Landscape', dinosaurAge ? 'Regional Late Jurassic reconstruction' :
        'Present elevation rewound to illustrate river incision']],
      links: [[dinosaurAge ? 'National Park Service · Dinosaurs' : 'National Park Service · Grand Canyon geology', dinosaurAge ? fossils : geology]] } };
  }
  return { scene, chapters: chapterList, atProgress, show, pick, advance(dt) { clock += dt; },
    navigation(progress) {
      if (progress >= .935) return impact.navigation((progress - .935) / .065, true);
      if (progress >= .85) return impact.navigation((progress - .85) / .085, false);
    },
    mapPoints: terrain.river.map(({ x, z }) => [x, z]),
    mapPosition(progress) {
      const sweep = smooth(progress, 0, .48), descent = smooth(progress, .51, fieldApproach);
      return [mix(mix(-5930, -3400, sweep), fieldSite.x, descent),
        mix(mix(2810, 2240, sweep), fieldSite.z, descent)];
    },
    age(progress) { return progress >= .935
      ? `${impact.distance((progress - .935) / .065).toFixed(2)} AU · ${impact.rewindDays((progress - .935) / .065).toFixed(1)} days back` : progress >= .85
      ? `66 million years ago · ${impact.seconds((progress - .85) / .085).toFixed(0)} s before impact` : progress >= fieldApproach ? 'About 150 million years ago · Regional reconstruction' :
      progress <= .205 ? 'Present day · USGS elevation and imagery' : progress >= .55 ? 'Continuing to the Late Jurassic · Regional reconstruction' :
      `About ${mix(0, 6, smooth(progress, .205, .53)).toFixed(1)} million years ago · Illustrative rewind`; }
  };
}
