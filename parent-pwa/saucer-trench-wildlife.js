import * as THREE from './vendor/three.module.js';

const paper = 'https://doi.org/10.1016/j.dsr.2014.12.012';
export const trenchSpecies = [
  {
    title: 'Hadal amphipod',
    category: 'Illustrated Challenger Deep wildlife',
    facts: [
      ['Species', 'Hirondellea gigas'],
      ['Observation', 'Collected at 10,897 m in the Challenger Deep'],
      ['Feeding', 'A scavenger that consumes organic debris on the seafloor']
    ],
    links: [['JAMSTEC field study', 'https://doi.org/10.1371/journal.pone.0042727']]
  },
  {
    title: 'Elpidiid sea cucumber',
    category: 'Illustrated Challenger Deep wildlife',
    facts: [
      ['Family', 'Elpidiidae'],
      ['Observation', 'Filmed on the sediment at 10,876–10,908 m'],
      ['Feeding', 'Oral tentacles gather food from the sediment surface']
    ],
    links: [['DEEPSEA CHALLENGER survey', paper]]
  }
];

const sphere = new THREE.SphereGeometry(1, 14, 10);
const shell = new THREE.MeshPhysicalMaterial({ color: 0xd7c3a0, roughness: .42, clearcoat: .3 });
const membrane = new THREE.MeshStandardMaterial({ color: 0xa9957e, roughness: .57 });
const soft = new THREE.MeshPhysicalMaterial({ color: 0xc0a299, roughness: .6, clearcoat: .19 });
soft.onBeforeCompile = shader => {
  shader.vertexShader = 'varying vec3 skinPoint;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\nskinPoint=position;');
  shader.fragmentShader = 'varying vec3 skinPoint;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
    #include <color_fragment>
    vec3 p = skinPoint;
    float mottling = .5 + .5 * sin(42. * p.x + 8. * sin(29. * p.z)) * cos(63. * p.y - 11. * p.x);
    float speckle = fract(sin(dot(floor(p * 183.), vec3(12.9898,78.233,40.79))) * 43758.5453);
    float gut = exp(-26. * p.x * p.x - 41. * p.z * p.z) * smoothstep(.20, .40, p.y);
    diffuseColor.rgb *= (1.08 - .17 * mottling - .15 * smoothstep(.7,.99,speckle));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.81,.52,.55), .44 * gut);
  `);
};
const oral = new THREE.MeshStandardMaterial({ color: 0xc0a297, roughness: .56 });
const shadowMaterial = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: `varying vec2 st;
    void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec2 st;
    void main(){gl_FragColor=vec4(.12,.09,.08,.43*(1.-smoothstep(.16,.50,length(st-.5))));}`
});
const shadowGeometry = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
const vector = (x, y, z) => new THREE.Vector3(x, y, z);

function oval(parent, material, position, dimensions) {
  const mesh = new THREE.Mesh(sphere, material);
  mesh.position.set(...position);
  mesh.scale.set(...dimensions);
  parent.add(mesh);
  return mesh;
}

function filament(parent, material, points, radius) {
  const curve = new THREE.CatmullRomCurve3(points.map(point => vector(...point)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 9, radius, 5), material);
  parent.add(mesh);
  return mesh;
}

function amphipod(root) {
  const legs = [];
  for (let i = 0; i < 10; i++) {
    const u = i / 9;
    const x = -.43 + .82 * u, y = .24 + .18 * Math.sin(Math.PI * u);
    const taper = .44 + .56 * Math.sin(Math.PI * (.13 + .83 * u));
    const plate = oval(root, i % 4 === 2 ? membrane : shell, [x, y, 0],
      [.094, .198 * taper, .13 * taper]);
    plate.rotation.z = .39 - .78 * u;
    if (i >= 7) continue;
    for (const side of [-1, 1]) {
      const joint = new THREE.Group();
      joint.position.set(x, y - .10, side * .071);
      root.add(joint);
      filament(joint, membrane, [[0,0,0],[-.04,-.095,side*.092],[.046,-.175,side*.14],[.106,-.20,side*.17]], .013);
      legs.push({ joint, side, phase: i * .76 });
    }
  }
  for (const side of [-1, 1]) {
    filament(root, shell, [[-.43,.25,side*.073],[-.55,.31,side*.13],[-.68,.35,side*.17],[-.84,.29,side*.22]], .008);
    filament(root, membrane, [[-.43,.24,side*.057],[-.54,.19,side*.10],[-.69,.17,side*.14]], .008);
    filament(root, shell, [[.37,.24,side*.05],[.46,.17,side*.076],[.55,.15,side*.106]], .012);
  }
  return time => {
    for (const { joint, side, phase } of legs) {
      joint.rotation.z = .32 * Math.sin(time * 11 + phase + side * .85);
    }
  };
}

const cucumberGeometry = new THREE.LatheGeometry(
  [[0,-.52],[.06,-.50],[.13,-.42],[.16,-.27],[.181,-.06],[.19,.16],[.17,.31],[.13,.42],[.06,.48],[0,.49]]
    .map(([radius, height]) => new THREE.Vector2(radius, height)), 30
).rotateZ(Math.PI / 2).translate(0, .18, 0);
const skinVertices = cucumberGeometry.attributes.position;
for (let i = 0; i < skinVertices.count; i++) {
  const x = skinVertices.getX(i), y = skinVertices.getY(i), z = skinVertices.getZ(i);
  const wrinkle = 1 + .045 * Math.sin(39 * x + 2 * Math.sin(25 * z));
  skinVertices.setXYZ(i, x, .18 + (y - .18) * wrinkle + .04 * Math.sin(5 * x + .3), z * wrinkle);
}
cucumberGeometry.computeVertexNormals();

function seaCucumber(root) {
  root.add(new THREE.Mesh(cucumberGeometry, soft));
  oval(root, oral, [-.044,.252,0], [.36,.09,.094]);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x = .28 - i * .145;
      filament(root, oral, [[x,.13,side*.10],[x+.022,.068,side*.16],[x-.009,.022,side*.19]], .016);
    }
  }
  const mouth = new THREE.Group();
  mouth.position.set(-.43,.15,0);
  root.add(mouth);
  for (let i = 0; i < 5; i++) {
    const spread = (i - 2) * .087;
    filament(mouth, oral, [[0,0,0],[-.11,.023,spread*.43],[-.18,-.01,spread],[-.236,-.055,spread*1.25]], .016);
    oval(mouth, soft, [-.236,-.055,spread*1.25], [.036,.023,.026]);
  }
  return time => { mouth.rotation.z = .12 * Math.sin(time * 2.7); };
}

export function createTrenchWildlife(floorHeight) {
  const group = new THREE.Group();
  group.name = 'Challenger Deep wildlife';
  const patches = [[-5, 30], [-4.64, 30.35]];
  const animals = [];
  const rootToSpecies = new Map();
  const centers = patches.map(([x,z]) => vector(x,floorHeight(x,z) + .06,z));
  for (const [species, [x,z]] of patches.entries()) {
    for (let i = 0; i < (species === 0 ? 6 : 4); i++) {
      const root = new THREE.Group();
      const shadow = new THREE.Mesh(shadowGeometry, shadowMaterial);
      const size = species === 0 ? .043 + i % 3 * .008 : .095 + i % 3 * .016;
      root.scale.setScalar(size);
      shadow.scale.set(size * .47, 1, size * .22);
      group.add(root, shadow);
      rootToSpecies.set(root, species);
      const angle = i * 2.39996, scatter = i === 0 ? 0 : .12 + i * .065;
      const origin = [x + Math.sin(angle) * scatter, z + Math.cos(angle) * scatter];
      const animate = (species === 0 ? amphipod : seaCucumber)(root);
      animals.push({ root, shadow, origin, species, phase: i * 1.8, animate });
    }
  }

  const detritus = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color: 0xa18e7a, roughness: 1 }), 230);
  const grain = new THREE.Object3D();
  for (let i = 0; i < detritus.count; i++) {
    const x = patches[0][0] + (i * .75697 % 1 - .5) * 2.8;
    const z = patches[0][1] + (i * .61803 % 1 - .5) * 2.8;
    const radius = .001 + .019 * (i * .4913 % 1) ** 3;
    grain.position.set(x, floorHeight(x,z) + radius * .12, z);
    grain.rotation.y = i;
    grain.scale.set(radius, radius * .41, radius * .73);
    grain.updateMatrix();
    detritus.setMatrixAt(i,grain.matrix);
  }
  group.add(detritus);

  const camera = new THREE.PerspectiveCamera(40, 1, .012, 65);
  const lamp = new THREE.SpotLight(0xffead4, 0, 2.6, .78, .65, 1.6);
  const fill = new THREE.PointLight(0x92dce4, 0, 1.3, 2);
  group.add(lamp, lamp.target, fill);
  const aim = new THREE.Vector3();

  function update(time, selection) {
    if (!group.visible) return;
    for (const {root, shadow, origin, species, phase, animate} of animals) {
      const t = time * (species ? .23 : 1.75) + phase;
      const stride = species ? .016 : .075;
      const x = origin[0] + Math.sin(t) * stride, z = origin[1] + Math.sin(t * .64) * stride;
      const ground = floorHeight(x,z);
      root.position.set(x, ground + (species ? 0 : .012 * (.5 + .5 * Math.sin(t * 2))), z);
      root.rotation.y = (species ? -.54 : phase + .65 * Math.sin(t * .6));
      root.rotation.z = species ? 0 : .12 * Math.sin(t * 2.4);
      shadow.position.set(x, ground + .0025, z);
      animate(time + phase);
    }
    const active = selection >= 0;
    lamp.intensity = active ? .26 : 0;
    fill.intensity = active ? .035 : 0;
  }

  function view(selection, aspect, orbit = 0) {
    const target = centers[selection];
    const narrow = aspect < .85 ? 1.22 : 1;
    const distance = (selection === 0 ? .26 : .33) * narrow;
    aim.copy(target);
    aim.y -= selection === 0 ? .015 : .025;
    group.localToWorld(aim);
    camera.position.copy(aim).add(vector(.105 + orbit * .075, distance * .65, distance));
    camera.lookAt(aim);
    if (camera.aspect !== aspect) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    group.worldToLocal(lamp.position.copy(camera.position).add(vector(-.17,.2,.055)));
    group.worldToLocal(lamp.target.position.copy(aim));
    group.worldToLocal(fill.position.copy(aim).add(vector(.14,.24,-.22)));
    return camera;
  }

  return {
    group, update, view,
    pick(ray) {
      const hit = ray.intersectObjects([...rootToSpecies.keys()], true)[0];
      if (!hit) return;
      let root = hit.object;
      while (!rootToSpecies.has(root)) root = root.parent;
      return { ...hit, detail: trenchSpecies[rootToSpecies.get(root)] };
    }
  };
}
