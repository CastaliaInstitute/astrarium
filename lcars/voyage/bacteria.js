import * as THREE from '../vendor/three.module.js';

const source = 'https://openstax.org/books/microbiology/pages/3-3-unique-characteristics-of-prokaryotic-cells';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const round = new THREE.SphereGeometry(1, 21, 15);
const rod = new THREE.CapsuleGeometry(.28, .86, 8, 20);
const shortRod = new THREE.CapsuleGeometry(.27, .54, 8, 20);
const arc = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
  V(-.28, -.67), V(-.35, -.31), V(-.12, -.04), V(.23, .21), V(.25, .59)
]), 26, .19, 13, false);
const branch = new THREE.CapsuleGeometry(.185, .5, 7, 16);
const thread = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
  V(0, .68), V(.18, .9, .13), V(.37, 1.06, -.13), V(.46, 1.27, .03), V(.62, 1.40, -.07)
]), 24, .018, 5, false);
const examples = {
  lactobacillus: ['Lactobacillus', 'Rounded rod', 'rod', 0x79e9ca],
  bacteroides: ['Bacteroides', 'Short rod', 'short', 0xffc66f],
  bifidobacterium: ['Bifidobacterium', 'Branching or Y-shaped rod', 'branch', 0xff8b94],
  ecoli: ['Escherichia coli', 'Rounded rod', 'tail', 0xf0a27a],
  campylobacter: ['Campylobacter', 'Curved or S-shaped rod', 'arc', 0xc7aeff],
  clostridium: ['Clostridium', 'Rod-shaped in this illustration', 'rod', 0xc58daa],
  enterococcus: ['Enterococcus', 'Cocci in pairs', 'pair', 0x68d2e9],
  staphylococcus: ['Staphylococcus', 'Cocci in clusters', 'cluster', 0xe7cd7a],
  streptococcus: ['Streptococcus', 'Cocci in chains', 'chain', 0x95c1f6]
};
const communities = {
  oral: ['streptococcus', 'lactobacillus', 'staphylococcus'],
  stomach: ['lactobacillus', 'streptococcus'],
  smallGut: ['lactobacillus', 'enterococcus', 'streptococcus', 'ecoli'],
  biome: ['bacteroides', 'bifidobacterium', 'lactobacillus', 'ecoli', 'enterococcus', 'clostridium'],
  bacteria: Object.keys(examples)
};
const finishes = new Map();
const surfaceTextures = new Map(), surfaceMaterials = new Map();
const loader = new THREE.TextureLoader();

function microscopyTexture(family, kind) {
  const texture = loader.load(new URL('./assets/' + family + '-sem-' + kind + '.webp', import.meta.url).href);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(family === 'rods' ? 2 : 1.5, 1.5);
  texture.anisotropy = 4;
  if (kind === 'albedo') texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function microscopyMaterial(color, family) {
  const id = color + ':' + family;
  if (!surfaceMaterials.has(id)) {
    if (!surfaceTextures.has(family)) surfaceTextures.set(family, {
      map: microscopyTexture(family, 'albedo'), normalMap: microscopyTexture(family, 'normal')
    });
    const hue = new THREE.Color(color);
    const hsl = hue.getHSL({});
    hue.setHSL(hsl.h, hsl.s * .48, hsl.l * .70);
    surfaceMaterials.set(id, new THREE.MeshStandardMaterial({
      color: hue, ...surfaceTextures.get(family), normalScale: new THREE.Vector2(.83, .83),
      roughness: .68, emissive: hue, emissiveIntensity: .08
    }));
  }
  return surfaceMaterials.get(id);
}
function material(color) {
  if (!finishes.has(color)) finishes.set(color, new THREE.MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: .14, roughness: .46
  }));
  return finishes.get(color);
}
function piece(group, shape, color, x = 0, y = 0, z = 0, scale = 1) {
  const object = new THREE.Mesh(shape, material(color));
  object.position.set(x, y, z);
  object.scale.setScalar(scale);
  group.add(object);
  return object;
}
export function bacterium(type, index) {
  const profiles = communities[type];
  const key = profiles[index % profiles.length];
  const [title, morphology, shape, color] = examples[key];
  const group = new THREE.Group();
  if (shape === 'branch') {
    piece(group, branch, color, 0, -.34);
    for (const side of [-1, 1]) piece(group, branch, color, side * .17, .21).rotation.z = -side * .55;
  } else if (shape === 'arc') {
    piece(group, arc, color);
  } else if (shape === 'pair' || shape === 'cluster' || shape === 'chain') {
    const centers = shape === 'pair' ? [[0, -.24], [0, .24]] : shape === 'cluster' ?
      [[-.24, -.13], [.23, -.13], [0, .27], [0, -.02, .42], [.17, .18, -.33]] :
      [[-.32, -.58], [-.13, -.18], [.15, .19], [.36, .59]];
    for (const [x, y, z] of centers) piece(group, round, color, x, y, z ?? 0, .255);
  } else {
    piece(group, shape === 'short' ? shortRod : rod, color);
    if (shape === 'tail') piece(group, thread, color);
  }
  group.traverse(object => {
    if (object.isMesh && object.geometry !== thread)
      object.material = microscopyMaterial(color, object.geometry === round ? 'cocci' : 'rods');
  });
  group.userData.specimen = {
    title, category: 'Illustrated bacterium', facts: [['Cell shape', morphology],
      ['Identification', 'Illustrated form. Shape alone cannot identify bacteria.']],
    links: [['Bacterial anatomy and morphology · OpenStax', source],
      ['Surface image sources and licenses', new URL('./assets/SOURCE.md', import.meta.url).href]], bacterium: key
  };
  return group;
}

function label(object, title, text) {
  object.userData.specimen = { title, category: 'Bacterial anatomy', facts: [['Function', text]],
    links: [['Bacterial cell anatomy · OpenStax', source]] };
  return object;
}

export function createBacterialInterior(environment, profile) {
  const objects = new THREE.Group();
  environment.add(objects);
  const spherical = ['enterococcus', 'staphylococcus', 'streptococcus'].includes(profile);
  const wall = new THREE.Mesh(spherical ? round : new THREE.CapsuleGeometry(.45, .86, 18, 48),
    new THREE.MeshStandardMaterial({ color: 0x408778, side: THREE.BackSide,
      roughness: .63, emissive: 0x1b4b47, emissiveIntensity: .34 }));
  if (spherical) wall.scale.setScalar(.52);
  else wall.rotation.x = Math.PI / 2;
  objects.add(label(wall, 'Plasma membrane', 'Forms the inner boundary of the cell and controls what crosses it.'));
  const points = Array.from({ length: 120 }, (_, i) => {
    const t = i / 120 * Math.PI * 2, long = spherical ? .20 : .34;
    return V(.14 * Math.cos(t * 7) * Math.sin(t * 3) + .025 * Math.cos(t * 11),
      .09 * Math.sin(t * 5) + .038 * Math.cos(t * 9), long * Math.cos(t) + .042 * Math.sin(t * 13) - .15);
  });
  const dna = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 210, .012, 8, true),
    material(0xf5bd80));
  objects.add(label(dna, 'Nucleoid', 'The region where the bacterial chromosome is concentrated.'));
  const ribosomes = Array.from({ length: 40 }, (_, i) => {
    const item = label(piece(objects, round, 0xb5b4ff, 0, 0, 0, .022 + (i % 4) * .004), '70S ribosome',
      'Reads messenger RNA to build proteins.');
    return item;
  });
  const animate = time => {
    for (const [i, item] of ribosomes.entries()) {
      const angle = i * 2.39996 + time * (.17 + (i % 5) * .06);
      const radius = .15 + i % 7 * .033;
      const range = spherical ? .35 : .58;
      item.position.set(radius * Math.cos(angle), radius * Math.sin(angle), range * Math.cos(i * 1.35 + time * .22));
    }
  };
  return { objects, animate, dna, title: examples[profile]?.[0] ?? 'a bacterium', spherical };
}
