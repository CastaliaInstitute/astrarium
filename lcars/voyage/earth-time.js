import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const geology = 'https://www.nps.gov/grca/learn/nature/grca-geology.htm';
const fossils = 'https://www.nps.gov/dino/learn/nature/fossils.htm';
const chapterList = [
  { id: 'present', title: 'Grand Canyon today', progress: 0 },
  { id: 'incision', title: 'Colorado River incision', progress: .27 },
  { id: 'plateau', title: 'Before the modern canyon', progress: .66 },
  { id: 'jurassic', title: 'Late Jurassic floodplain', progress: .87 }
];
const width = 18000, points = 257;
const url = name => new URL('./assets/earth-time/' + name, import.meta.url);
const material = (color, rest = {}) => new THREE.MeshStandardMaterial({ color, roughness: .87, ...rest });
const hash = n => ((Math.sin(n * 16.389 + .171) * 43758.5453) % 1 + 1) % 1;

function antiquity(vertex, row, column) {
  const rim = 2050 + 130 * Math.cos(column / 68) + 70 * Math.sin(row / 34 + column / 42);
  return Math.max(0, rim - vertex);
}

function canyonMaterial(erosion) {
  const rock = material(0xffffff);
  rock.onBeforeCompile = shader => {
    shader.uniforms.rewind = erosion;
    shader.vertexShader = 'attribute float ancient; uniform float rewind; varying vec3 rockPoint;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        transformed.y += ancient * rewind; rockPoint = transformed.xyz;`);
    shader.fragmentShader = `varying vec3 rockPoint; uniform float rewind;\n` +
      shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float h = rockPoint.y + 18.*sin(rockPoint.x*.00068) + 12.*cos(rockPoint.z*.0012);
        vec3 clay = vec3(.48,.205,.109);
        vec3 sand = vec3(.79,.50,.30);
        vec3 bands = mix(clay,sand, .56+.32*sin(h*.027)+.09*cos(h*.090));
        bands = mix(bands,vec3(.53,.36,.21),smoothstep(1680.,2030.,h)*.66);
        float grain = .05*sin(rockPoint.x*.48)*sin(rockPoint.z*.41)+.03*cos(rockPoint.x*.076+rockPoint.z*.052);
        vec3 plateau = mix(vec3(.46,.32,.19),vec3(.42,.44,.25),.50+.24*sin(rockPoint.x*.0017)*sin(rockPoint.z*.0012));
        diffuseColor.rgb *= mix(bands,plateau,rewind*rewind*.87) * (.76 + grain);
      `).replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        vec3 rockNormal = normalize(cross(dFdx(rockPoint), dFdy(rockPoint)));
        normal = normalize(mat3(viewMatrix) * rockNormal);
      `);
  };
  return rock;
}

function makeCanyon(heights) {
  const group = new THREE.Group();
  const elevation = { value: 0 };
  const geography = new THREE.PlaneGeometry(width, width, points - 1, points - 1).rotateX(-Math.PI / 2);
  const position = geography.attributes.position;
  const rise = new Float32Array(position.count);
  for (let row = 0; row < points; row++) for (let col = 0; col < points; col++) {
    const i = row * points + col;
    position.setY(i, heights[i]);
    rise[i] = antiquity(heights[i], row, col);
  }
  geography.setAttribute('ancient', new THREE.BufferAttribute(rise, 1));
  geography.computeVertexNormals();
  const terrain = new THREE.Mesh(geography, canyonMaterial(elevation));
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
  let centre = 127;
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

function ancientGround() {
  const group = new THREE.Group();
  const height = (x, z) => .42 * Math.sin(x * .075) * Math.cos(z * .105) + .20 * Math.cos(z * .12) +
    18 * smooth(Math.abs(z), 47, 140) * (.65 + .35 * Math.sin(x * .014 + z * .03));
  const land = new THREE.PlaneGeometry(700, 370, 135, 90).rotateX(-Math.PI / 2);
  const p = land.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  land.computeVertexNormals();
  const soil = material(0xceab64);
  soil.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 worldSoil;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nworldSoil = position;');
    shader.fragmentShader = `varying vec3 worldSoil;\n` + shader.fragmentShader.replace('#include <color_fragment>',
      `#include <color_fragment>
       vec2 p=worldSoil.xz;
       float mineralMask=sin(p.x*.10)*cos(p.y*.13)+.32*sin(p.x*.38+p.y*.24);
       float gravel=sin(p.x*36.+sin(p.y*23.))*cos(p.y*33.+sin(p.x*19.));
       float silt=sin(p.x*.72 + sin(p.y*.31)*2.);
       diffuseColor.rgb *= mix(vec3(.61,.48,.26),vec3(.39,.48,.21),smoothstep(-.45,.75,mineralMask))
        * (.89 + .085*gravel+.065*silt);
      `);
  };
  group.add(new THREE.Mesh(land, soil));
  const water = new THREE.Mesh(new THREE.PlaneGeometry(210, 8).rotateX(-Math.PI / 2),
    new THREE.MeshPhysicalMaterial({ color: 0x5f8c7d, roughness: .27, metalness: .16, clearcoat: .74 }));
  water.position.set(10, .39, -12);
  water.rotation.y = -.18;
  group.add(water);
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(.22, .39, 1, 8),
    material(0x513c2a), 136);
  const canopy = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), material(0x3b6439), 136 * 4);
  const ferns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), material(0x55753c), 330 * 4);
  const stone = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1), material(0xa48454), 110);
  const temp = new THREE.Object3D();
  function place(mesh, index, x, y, z, sx, sy, sz, rotate = 0) {
    temp.position.set(x, y, z);
    temp.scale.set(sx, sy, sz);
    temp.rotation.set(0, rotate, 0);
    temp.updateMatrix();
    mesh.setMatrixAt(index, temp.matrix);
  }
  for (let i = 0; i < stems.count; i++) {
    const x = (hash(i * 8 + 14) - .5) * 215, z = -20 - hash(i * 8 + 15) * 102;
    const y = height(x, z), size = mix(3.2, 12, hash(i * 8 + 16));
    place(stems, i, x, y + size * .45, z, 1, size * .91, 1, i);
    for (let layer = 0; layer < 4; layer++) {
      const scale = (1 - layer * .20) * size * .32;
      place(canopy, i * 4 + layer, x + Math.sin(i + layer) * .94, y + size * (.57 + .135 * layer), z,
        scale, scale * .57, scale, layer + i);
    }
  }
  for (let i = 0; i < 330; i++) {
    const x = (hash(i * 5 + 218) - .5) * 123, z = (hash(i * 5 + 219) - .48) * 56;
    const y = height(x, z), r = .15 + hash(i + 492) * .5;
    for (let j = 0; j < 4; j++) {
      const angle = j * Math.PI / 2 + i;
      place(ferns, i * 4 + j, x + Math.sin(angle) * r, y + .24 + r * .21,
        z + Math.cos(angle) * r, .12 + r * .24, .12 + r * .30, .27 + r * .71, angle);
    }
  }
  for (let i = 0; i < stone.count; i++) {
    const x = (hash(i * 3 + 57) - .5) * 140, z = (hash(i * 3 + 58) - .5) * 70;
    const s = .16 + hash(i * 3 + 59) * .75;
    place(stone, i, x, height(x, z) + s * .08, z, s, s * .36, s * .65, i);
  }
  group.add(stems, canopy, ferns, stone);
  return { group, height };
}

async function loadCreature(id, height) {
  const { scene } = await new GLTFLoader().loadAsync(url(id + '.glb').href);
  const bounds = new THREE.Box3().setFromObject(scene);
  const dimensions = bounds.getSize(V());
  scene.position.sub(bounds.getCenter(V()).setY(bounds.min.y));
  const group = new THREE.Group();
  group.scale.setScalar(height / dimensions.y);
  group.add(scene);
  group.userData.id = id;
  return group;
}

export async function createEarthTime(ship, cabin) {
  const [terrain, longneck, plateback] = await Promise.all([
    fetch(url('grand-canyon.i16')).then(response => {
      if (!response.ok) throw new Error('Grand Canyon elevation did not load.');
      return response.arrayBuffer();
    }).then(data => {
      if (data.byteLength !== points * points * 2) throw new Error('Incomplete Grand Canyon elevation.');
      return makeCanyon(new Int16Array(data));
    }),
    loadCreature('brachiosaurus', 11.8), loadCreature('stegosaurus', 3.6)
  ]);
  const scene = new THREE.Scene();
  const day = new THREE.Color(0x9dbad0), ancient = new THREE.Color(0xc4b990);
  scene.background = day.clone();
  scene.fog = new THREE.FogExp2(day, .000065);
  scene.add(new THREE.HemisphereLight(0xc9e1ef, 0x8d6f43, 2.2));
  const sun = new THREE.DirectionalLight(0xffdfb0, 3.0);
  sun.position.set(-3, 4, 2);
  scene.add(sun, terrain.group);
  const farGround = new THREE.Mesh(new THREE.PlaneGeometry(180000, 180000).rotateX(-Math.PI / 2),
    material(0x9f805b));
  farGround.position.y = 520;
  terrain.group.add(farGround);
  const floodplain = ancientGround();
  scene.add(floodplain.group);
  const herd = [longneck, longneck.clone(true), plateback, plateback.clone(true)];
  for (const [i, actor] of herd.entries()) {
    const x = [-8, -28, 6, 21][i], z = [-5, -19, 4, -6][i];
    actor.position.set(x, floodplain.height(x, z), z);
    actor.rotation.y = [1.3, .98, -1.13, -1.6][i];
    floodplain.group.add(actor);
  }
  let clock = 0, time = 0;
  const raycaster = new THREE.Raycaster();
  const atProgress = p => chapterList.findLast(chapter => p >= chapter.progress) ?? chapterList[0];
  function show(camera, progress, view, look) {
    time = progress;
    const dinosaurAge = progress >= .87;
    scene.background.copy(dinosaurAge ? ancient : day);
    scene.fog.color.copy(scene.background);
    scene.fog.density = dinosaurAge ? .0075 : .000065;
    floodplain.group.visible = dinosaurAge;
    terrain.group.visible = !dinosaurAge;
    cabin.visible = false;
    if (ship.parent !== scene) scene.add(ship);
    ship.visible = true;
    if (dinosaurAge) {
      const t = (progress - .87) / .13;
      ship.scale.set(2.65, 2.05, 2.05);
      ship.position.set(mix(27, 16, t), 6.2 + Math.sin(clock) * .12, 15.5);
      ship.rotation.set(0, Math.PI, .05 * Math.sin(clock * .9));
      for (const [i, actor] of herd.entries()) {
        actor.rotation.z = .017 * Math.sin(clock * .56 + i);
        actor.scale.y = actor.scale.x * (1 + .012 * Math.sin(clock * 1.45 + i * 1.1));
      }
      camera.position.set(mix(20, 10, t) + look.x * 9, mix(9, 12, t) + look.y * 5, mix(27, 23, t));
      camera.lookAt(V(mix(-3.5, -1, t), 5.2, -1));
    } else {
      const value = smooth(progress, 0, .68);
      terrain.rewind(value);
      ship.scale.set(5.69, 4.37, 4.37);
      ship.rotation.set(.03, .58, 0);
      camera.position.set(mix(-8300, -6400, value) + look.x * 3600,
        mix(4450, 4380, value) + look.y * 1320, mix(5180, 3450, value));
      const aim = V(mix(900, 1700, value), mix(1390, 2040, value), -530);
      const ahead = aim.clone().sub(camera.position).normalize();
      const side = V().crossVectors(ahead, V(0, 1, 0)).normalize();
      ship.position.copy(camera.position).addScaledVector(ahead, 61).addScaledVector(side, mix(-11, 11, value));
      ship.position.y -= 4.5;
      camera.lookAt(aim);
    }
    camera.up.set(0, 1, 0);
    camera.updateMatrixWorld();
  }
  function pick(ray) {
    const dinosaurAge = time >= .87;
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
    return { point: dinosaurAge ? V() : V(800, 1650, -250), detail: { title: chapter.title,
      category: 'Earth through time', facts: [['Landscape', dinosaurAge ? 'Regional Late Jurassic reconstruction' :
        'Present elevation rewound to illustrate river incision']],
      links: [[dinosaurAge ? 'National Park Service · Dinosaurs' : 'National Park Service · Grand Canyon geology', dinosaurAge ? fossils : geology]] } };
  }
  return { scene, chapters: chapterList, atProgress, show, pick, advance(dt) { clock += dt; },
    mapPoints: terrain.river.map(({ x, z }) => [x, z]),
    mapPosition(progress) { return [mix(-4500, 3800, progress), mix(1300, -1700, progress)]; },
    age(progress) { return progress >= .87 ? 'About 150 million years ago · Regional reconstruction' :
      progress < .012 ? 'Present day · Surveyed elevation' : `About ${mix(0, 6, smooth(progress, 0, .68)).toFixed(1)} million years ago · Illustrative rewind`; }
  };
}
