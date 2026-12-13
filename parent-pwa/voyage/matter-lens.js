import { chromosomeSample, referenceLink } from './chromosome-reference.js';
import { humanDNA } from './human-reference-dna.js';
import { createInvestigationFlight } from './scale-flight.js?v=2';
import * as THREE from '../vendor/three.module.js';
import { dnaAtoms, dnaBonds } from './dna-1bna.js';

const atomsSource = 'https://openstax.org/books/chemistry-atoms-first-2e/pages/3-3-development-of-quantum-theory';
const moleculeSource = 'https://openstax.org/books/chemistry-atoms-first-2e/pages/5-2-hybrid-atomic-orbitals';
const geneticSource = 'https://www.genome.gov/genetics-glossary/Base-Pair';
const helixSource = 'https://www.rcsb.org/structure/1BNA';
const chromosomeSource = 'https://www.genome.gov/genetics-glossary/Chromosome';
const particleSource = 'https://home.cern/science/physics/subatomic-particles/';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const elements = {
  H: { name: 'Hydrogen', mass: 1, protons: 1, color: 0xd8efff, radius: .34 },
  O: { name: 'Oxygen', mass: 16, protons: 8, color: 0xf76069, radius: .66 },
  N: { name: 'Nitrogen', mass: 14, protons: 7, color: 0x679cfe, radius: .47 },
  C: { name: 'Carbon', mass: 12, protons: 6, color: 0x6685aa, radius: .60 }
};
const angle = THREE.MathUtils.degToRad(104.5 / 2);
const molecules = [
  { name: 'Water', formula: 'H₂O', geometry: 'Bent · 104.5° H–O–H',
    atoms: [['O', 0, .32, 0], ['H', -Math.sin(angle) * 1.56, .32 - Math.cos(angle) * 1.56, 0],
      ['H', Math.sin(angle) * 1.56, .32 - Math.cos(angle) * 1.56, 0]], bonds: [[0, 1, 1], [0, 2, 1]] },
  { name: 'Dissolved oxygen', formula: 'O₂', geometry: 'Diatomic · double bond',
    atoms: [['O', -.92, 0, 0], ['O', .92, 0, 0]], bonds: [[0, 1, 2]] },
  { name: 'Dissolved carbon dioxide', formula: 'CO₂', geometry: 'Linear · 180° O–C–O',
    atoms: [['C', 0, 0, 0], ['O', -1.48, 0, 0], ['O', 1.48, 0, 0]], bonds: [[0, 1, 2], [0, 2, 2]] }
];

const adenine = {
  name: 'Adenine', formula: 'C₅H₅N₅', geometry: 'Planar purine ring system · isolated base',
  atoms: [
    ['C', -.89, .60, 0], ['N', -1.25, 0, 0], ['C', -.89, -.60, 0],
    ['N', -.17, -.60, 0], ['C', .19, 0, 0], ['C', -.17, .60, 0],
    ['N', .86, -.16, 0], ['C', 1.23, .42, 0], ['N', .70, .90, 0],
    ['N', -1.24, 1.23, 0], ['H', -1.76, 1.23, 0], ['H', -.98, 1.66, 0],
    ['H', -1.16, -1.08, 0], ['H', 1.03, -.67, 0], ['H', 1.77, .46, 0]
  ],
  bonds: [[0,1,2],[1,2,1],[2,3,2],[3,4,1],[4,5,2],[5,0,1],[4,6,1],[6,7,1],
    [7,8,2],[8,5,1],[0,9,1],[9,10,1],[9,11,1],[2,12,1],[6,13,1],[7,14,1]],
  source: 'https://pubchem.ncbi.nlm.nih.gov/compound/Adenine',
  atomScale: .64
};

const globe = new THREE.SphereGeometry(1, 36, 24);
const shaft = new THREE.CylinderGeometry(1, 1, 1, 12);
const yAxis = V(0, 1);
const surfaces = new Map();
function ball(color, radius) {
  if (!surfaces.has(color)) surfaces.set(color, new THREE.MeshStandardMaterial({
    color, roughness: .36, emissive: color, emissiveIntensity: .13
  }));
  const mesh = new THREE.Mesh(globe, surfaces.get(color));
  mesh.scale.setScalar(radius);
  return mesh;
}
function stick(a, b, radius, color) {
  const mesh = ball(color, 1);
  mesh.geometry = shaft;
  mesh.position.copy(a).lerp(b, .5);
  const axis = b.clone().sub(a);
  mesh.scale.set(radius, axis.length(), radius);
  mesh.quaternion.setFromUnitVectors(yAxis, axis.normalize());
  return mesh;
}
function detail(title, category, facts, source, next) {
  const label = source === geneticSource || source === chromosomeSource ? 'NHGRI' :
    source === helixSource ? 'RCSB PDB · 1BNA' : source === adenine.source ? 'PubChem' :
    category === 'Particle physics' ? 'CERN' : 'OpenStax';
  return { title, category, facts, links: [[label, source]], next };
}
function mark(mesh, info) {
  mesh.userData.matter = info;
  return mesh;
}

function molecular(sample) {
  const group = new THREE.Group(), targets = [];
  for (const [symbol, x, y, z] of sample.atoms) {
    const element = elements[symbol];
    const info = detail(element.name, 'Atom in ' + sample.formula,
      [['Element', symbol], ['Atomic number', element.protons]], atomsSource, () => atomic(symbol));
    const mesh = mark(ball(element.color, element.radius * (sample.atomScale ?? 1)), info);
    mesh.position.set(x, y, z);
    targets.push(mesh);
    group.add(mesh);
  }
  for (const [from, to, order] of sample.bonds) {
    const start = targets[from].position, end = targets[to].position;
    for (let i = 0; i < order; i++) {
      const offset = V(0, 0, (i - (order - 1) / 2) * .17);
      group.add(mark(stick(start.clone().add(offset), end.clone().add(offset), .06, 0xd4d2b8),
        detail(order === 2 ? 'Double covalent bond' : 'Single covalent bond', 'Chemistry',
          [['Molecular geometry', sample.geometry], ['Shared electron pairs', order]], sample.source ?? moleculeSource)));
    }
  }
  return { group, targets, title: sample.name + ' · ' + sample.formula, scale: 'Molecular scale · ~10⁻¹⁰ m', radius: 2.2 };
}

function tube(group, points, radius, color, info) {
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), points.length * 8, radius, 12),
    ball(color, 1).material);
  group.add(mark(mesh, info));
  return mesh;
}

function chromosome() {
  const group = new THREE.Group(), targets = [];
  const chromatid = detail('Sister chromatid', 'Genetics', [
    ['Reference', 'Human chromosome 21 · 45,090,682 base pairs · T2T-CHM13 v2.0'],
    ['Role', 'One of two copies in this replicated chromosome'],
    ['Zoom', 'See DNA wound around nucleosomes']
  ], referenceLink, chromatin);
  const end = detail('Telomere', 'Genetics', [['Role', 'Caps an end of a chromosome']], chromosomeSource);
  const pinch = detail('Centromere', 'Genetics', [['Role', 'Region that holds sister chromatids together']], chromosomeSource);
  const coils = [];
  for (const side of [-1, 1]) {
    const centerline = [
      V(side * .69, 1.55, -.21), V(side * .51, 1.24, .10),
      V(side * .25, .72, .09), V(side * .22, .48, -.06),
      V(side * .64, -.34, .14), V(side * 1.04, -1.33, .28), V(side * 1.27, -2.23, -.26)
    ];
    targets.push(tube(group, centerline, .264, side < 0 ? 0x9d67d0 : 0xb188e1, chromatid));
    const axis = new THREE.CatmullRomCurve3(centerline);
    const fiberGroup = new THREE.Group();
    group.add(fiberGroup);
    for (let j = 0; j < 5; j++) {
      const fiber = Array.from({ length: 160 }, (_, i) => {
        const t = i / 159, point = axis.getPointAt(t);
        const phase = t * 94 + j * Math.PI * 2 / 5;
        const fold = .292 + .064 * Math.sin(t * 136 + j);
        return point.add(V(fold * Math.cos(phase), .061 * Math.sin(t * 137 + j), fold * Math.sin(phase)));
      });
      tube(fiberGroup, fiber, .024, [0xa774d5, 0xd59cea, 0x9fb6f2, 0xe8b0db, 0xd7bbfb][j], chromatid);
    }
    coils.push(fiberGroup);
    for (const i of [0, centerline.length - 1]) {
      const tip = mark(ball(0x80e2dc, .264), end);
      tip.position.copy(centerline[i]);
      targets.push(tip);
      group.add(tip);
    }
  }
  const centromere = mark(ball(0xddadf5, .32), pinch);
  centromere.position.y = .53;
  centromere.scale.set(.38, .23, .25);
  targets.push(centromere);
  group.add(centromere);
  return { group, targets, title: 'Whole chromosome 21', scale: '45,090,682 base pairs · T2T-CHM13 v2.0',
    radius: 2.35, rotate: true, coils };
}

function chromatin() {
  const group = new THREE.Group(), targets = [];
  const info = detail('DNA double helix', 'Genetics', [
    ['Structure', 'Two strands wind around one another'],
    ['Overview', 'Explore sampled sequence at any position on human chromosome 21']
  ], referenceLink, doubleHelix);
  const beads = detail('Nucleosome', 'Genetics', [['Structure', 'DNA wraps around histone proteins']], chromosomeSource);
  const points = [];
  for (let i = 0; i < 6; i++) {
    const x = (i % 2 - .5) * 1.23, y = (i - 2.5) * .64, z = Math.cos(i * .9) * .24;
    const core = mark(ball(0x9480d9, .39), beads);
    core.position.set(x, y, z);
    core.scale.set(.36, .32, .40);
    targets.push(core);
    group.add(core);
    for (let j = 0; j < 36; j++) {
      const phase = j / 35 * 3.6 * Math.PI;
      points.push(V(x + .39 * Math.cos(phase), y + (j / 35 - .5) * .24, z + .40 * Math.sin(phase)));
    }
  }
  targets.unshift(tube(group, points, .043, 0x79e6d3, info));
  return { group, targets, title: 'Chromatin', scale: 'DNA packed on histone cores · schematic',
    radius: 2.2, rotate: true };
}

function doubleHelix(reference = chromosomeSample) {
  const group = new THREE.Group(), targets = [];
  const count = reference.sequence.length, rise = .175, twist = 2 * Math.PI / 10.5, radius = .63;
  const strands = [[], []];
  const pair = detail('Adenine–thymine pair', 'Genetics', [['Base pairing', 'A pairs with T']],
    geneticSource, () => molecular(adenine));
  const other = detail('Guanine–cytosine pair', 'Genetics', [['Base pairing', 'G pairs with C']], geneticSource);
  const backbone = detail('Sugar–phosphate backbone', 'Genetics', [
    ['Structure', 'Alternating deoxyribose and phosphate'],
    ['Genomic interval', reference.chrom + ':' + reference.start + '–' + reference.end],
    ['Geometry', 'Illustrative B-DNA built from the selected human reference bases']
  ], helixSource);
  const measured = detail('Measured B-DNA comparison', 'Genetics', [
    ['Resolution', '1BNA · 1.90 Å X-ray crystal structure'], ['Length', '12 base pairs']
  ], helixSource, measuredHelix);
  const palette = [0xf4b86f, 0x92cee9, 0xd38ec7, 0x80e0c8];
  const bases = new THREE.InstancedMesh(globe, ball(0xffffff, 1).material, count * 2);
  const link = new THREE.InstancedMesh(shaft, ball(0xb4ccd9, 1).material, count * 2);
  const sugars = new THREE.InstancedMesh(globe, ball(0xffffff, 1).material, count * 2);
  const atoms = bases.userData.matterByInstance = [];
  const pose = new THREE.Object3D(), axis = V();
  for (let i = 0; i < count; i++) {
    const angle = i * twist;
    const y = (i - (count - 1) * .5) * rise;
    const base = reference.sequence[i];
    const complement = { A: 'T', T: 'A', G: 'C', C: 'G' }[base];
    const pairType = base === 'A' || base === 'T' ? pair : other;
    const baseInfo = { ...pairType, facts: [
      ['Reference base pair', base + '–' + complement],
      ['Position on forward strand', reference.chrom + ':' + (reference.start + i)], ...pairType.facts
    ] };
    for (const side of [0, 1]) {
      const theta = angle + side * Math.PI;
      const bend = V(1.12 * Math.sin(y * .43) + .26 * Math.sin(y * .92), y, .72 * Math.cos(y * .51));
      const radial = V(radius * Math.cos(theta), 0, radius * Math.sin(theta));
      const strand = bend.clone().add(radial);
      const tip = bend.addScaledVector(radial, .22);
      const instance = i * 2 + side;
      strands[side].push(strand);
      const pigment = 'ATGC'.indexOf(side ? complement : base);
      pose.position.copy(tip);
      pose.quaternion.identity();
      pose.scale.set(.074, .064, .074);
      pose.updateMatrix();
      bases.setMatrixAt(instance, pose.matrix);
      bases.setColorAt(instance, new THREE.Color(palette[pigment]));
      atoms.push(baseInfo);
      pose.position.copy(strand);
      pose.scale.setScalar(.078);
      pose.updateMatrix();
      sugars.setMatrixAt(instance, pose.matrix);
      sugars.setColorAt(instance, new THREE.Color(side ? 0x9fcbf6 : 0xf6c68e));
      axis.subVectors(strand, tip);
      pose.position.lerpVectors(strand, tip, .5);
      pose.scale.set(.022, axis.length(), .022);
      pose.quaternion.setFromUnitVectors(yAxis, axis.normalize());
      pose.updateMatrix();
      link.setMatrixAt(instance, pose.matrix);
    }
  }
  group.add(bases, sugars, link);
  for (const [index, points] of strands.entries()) {
    const spline = new THREE.CatmullRomCurve3(points);
    const strand = mark(new THREE.Mesh(new THREE.TubeGeometry(spline, 384, .038, 6, false),
      ball(index ? 0x699ed6 : 0xc59565, 1).material), backbone);
    group.add(strand);
    targets.push(strand);
  }
  for (const info of [measured, other, pair]) {
    const target = mark(new THREE.Object3D(), info);
    group.add(target);
    targets.unshift(target);
  }
  group.rotation.z = -.36;
  return { group, targets, reference, title: 'DNA double helix',
    scale: reference.id + ' · ' + count + ' base pairs · ' + (reference.assembly || 'GRCh38'),
    radius: count * rise * .43, inspectionRadius: 1.87, rotate: true,
    inspectionAt(progress, point) {
      const row = Math.round(THREE.MathUtils.lerp(.38, .63, progress) * (count - 1));
      point.copy(strands[0][row]).lerp(strands[1][row], .5);
      group.localToWorld(point);
    } };
}

function measuredHelix() {
  const group = new THREE.Group(), targets = [];
  const palette = { C: 0x8295b6, N: 0x70abff, O: 0xff777f, P: 0xf4bc70 };
  const pair = detail('Adenine–thymine pair', 'Genetics', [
    ['Base pairing', 'A pairs with T'], ['Zoom', 'Inspect the isolated adenine base']
  ], geneticSource, () => molecular(adenine));
  const cytosine = detail('Guanine–cytosine pair', 'Genetics', [['Base pairing', 'G pairs with C']], geneticSource);
  const backbone = detail('Sugar–phosphate backbone', 'Genetics', [
    ['Structure', 'Alternating deoxyribose and phosphate'], ['Coordinates', '1BNA · 1.90 Å X-ray structure']
  ], helixSource);
  const points = dnaAtoms.map(([x, y, z]) => V(x, y, z));
  const pose = new THREE.Object3D();
  const heavyAtoms = new THREE.InstancedMesh(globe, ball(0xffffff, 1).material, dnaAtoms.length);
  const atomInfo = heavyAtoms.userData.matterByInstance = [];
  for (const [i, atom] of dnaAtoms.entries()) {
    const element = atom[3], base = atom[4], name = atom[6];
    const info = element === 'P' || name.includes("'") ? backbone :
      base === 'A' || base === 'T' ? pair : cytosine;
    atomInfo.push(info);
    pose.position.copy(points[i]);
    pose.scale.setScalar(element === 'P' ? .088 : .064);
    pose.updateMatrix();
    heavyAtoms.setMatrixAt(i, pose.matrix);
    heavyAtoms.setColorAt(i, new THREE.Color(palette[element] ?? 0xd0dae6));
    if (!targets.some(target => target.userData.matter === info)) {
      const target = mark(new THREE.Object3D(), info);
      target.position.copy(points[i]);
      group.add(target);
      targets.push(target);
    }
  }
  const connectors = new THREE.InstancedMesh(shaft, ball(0x93c0bf, 1).material, dnaBonds.length);
  const axis = V();
  dnaBonds.forEach(([a, b], i) => {
    axis.subVectors(points[b], points[a]);
    pose.position.lerpVectors(points[a], points[b], .5);
    pose.scale.set(.022, axis.length(), .022);
    pose.quaternion.setFromUnitVectors(yAxis, axis.normalize());
    pose.updateMatrix();
    connectors.setMatrixAt(i, pose.matrix);
  });
  group.add(heavyAtoms, connectors);
  return { group, targets, title: 'Measured DNA segment', scale: '12 base pairs · 1BNA crystal structure', radius: 2.3, rotate: true };
}

function atomic(symbol) {
  const element = elements[symbol];
  const group = new THREE.Group();
  const center = mark(ball(0xffcc83, .20), detail(element.name + '-' + element.mass + ' nucleus', 'Particle physics',
    [['Protons', element.protons], ['Neutrons', element.mass - element.protons], ['Size in this view', 'Enlarged for selection']], particleSource,
    () => nucleus(symbol)));
  const electron = mark(ball(0x83d6ff, .17), detail('Electron cloud', 'Particle physics',
    [['Meaning', 'A probability distribution for electron position'], ['Neutral atom', element.protons + ' electron' + (symbol === 'H' ? '' : 's')],
      ['Cloud', symbol === 'H' ? 'Hydrogen ground-state 1s distribution' : 'Schematic total density']],
    particleSource, electronView));
  electron.position.set(2.15, .8, 0);
  group.add(center, electron);

  const points = [];
  let seed = 337;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return (seed + 1) / 4294967297;
  }
  for (let i = 0; i < 4800; i++) {
    const cos = random() * 2 - 1, azimuth = random() * 2 * Math.PI;
    // The 1s radial density is proportional to r² exp(-2r/a₀).
    const r = -Math.log(random() * random() * random()) * (symbol === 'H' ? .39 : i % 3 === 0 ? .15 : .47);
    const ring = r * Math.sqrt(1 - cos * cos);
    points.push(ring * Math.cos(azimuth), r * cos, ring * Math.sin(azimuth));
  }
  const density = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  group.add(new THREE.Points(density, new THREE.PointsMaterial({
    color: 0x78c8f3, opacity: .38, transparent: true, size: .026, depthWrite: false, blending: THREE.AdditiveBlending
  })));
  return { group, targets: [center, electron], title: element.name + ' atom', scale: 'Atomic scale · ~10⁻¹⁰ m', radius: 2.9 };
}
function nucleus(symbol) {
  const element = elements[symbol], group = new THREE.Group(), targets = [];
  const count = element.mass;
  for (let i = 0; i < count; i++) {
    const proton = i % 2 === 0, name = proton ? 'Proton' : 'Neutron';
    const mesh = mark(ball(proton ? 0xff8975 : 0x76adf9, count === 1 ? .83 : .57),
      detail(name, 'Particle physics', [['Charge', proton ? '+1 e' : '0'], ['Valence quarks', proton ? 'up, up, down' : 'up, down, down']],
        particleSource, () => nucleon(proton)));
    if (count > 1) {
      const z = 1 - 2 * (i + .5) / count;
      const ring = Math.sqrt(1 - z * z);
      const distance = i < 2 ? .58 : 1.24;
      mesh.position.set(Math.cos(i * 2.4) * ring, Math.sin(i * 2.4) * ring, z).multiplyScalar(distance);
    }
    group.add(mesh);
    targets.push(mesh);
  }
  // Repeated nucleons remain selectable in 3D. Keep one of each in the keyboard menu.
  return { group, targets, title: element.name + '-' + element.mass + ' nucleus', scale: 'Nuclear scale · femtometres',
    radius: count === 1 ? 1.1 : 2.25 };
}
function nucleon(proton) {
  const group = new THREE.Group(), targets = [];
  const colors = [0xffa76c, 0x79d5e8, 0xc79afa];
  for (let i = 0; i < 3; i++) {
    const up = i < (proton ? 2 : 1);
    const mesh = mark(ball(colors[i], .36), detail(up ? 'Up quark' : 'Down quark', 'Particle physics',
      [['Electric charge', up ? '+⅔ e' : '−⅓ e'], ['Kind', 'Elementary particle'],
        ['Inside a nucleon', 'Quarks are confined by the strong interaction']], particleSource));
    const angle = i * Math.PI * 2 / 3 + Math.PI / 2;
    mesh.position.set(Math.cos(angle), Math.sin(angle), (i - 1) * .28);
    targets.push(mesh);
    group.add(mesh);
  }
  const field = group.userData.field = new THREE.Group();
  const fieldMaterial = new THREE.MeshBasicMaterial({ color: 0x8d9ef9, transparent: true, opacity: .32, depthWrite: false });
  for (let i = 0; i < 3; i++) {
    const a = targets[i].position, b = targets[(i + 1) % 3].position;
    const points = Array.from({ length: 42 }, (_, j) => {
      const t = j / 41, envelope = Math.sin(Math.PI * t);
      return a.clone().lerp(b, t).add(V(0, Math.sin(t * 36) * envelope * .17, Math.cos(t * 36) * envelope * .19));
    });
    field.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 56, .016, 6, false), fieldMaterial));
  }
  group.add(field);
  return { group, targets, title: proton ? 'Inside a proton' : 'Inside a neutron', scale: 'Valence-quark schematic', radius: 1.85 };
}
function electronView() {
  const group = new THREE.Group();
  const mesh = mark(ball(0x83d6ff, .35), detail('Electron', 'Particle physics',
    [['Electric charge', '−1 e'], ['Kind', 'Elementary lepton'], ['Symbol', 'Display marker for an elementary particle']], particleSource));
  group.add(mesh);
  return { group, targets: [mesh], title: 'Electron', scale: 'No resolved internal structure', radius: 1.16 };
}

export function createMatterLens(scene, specimenRoot, ship, cabin, anchorScale = 1) {
  const sites = new THREE.Group(), lens = new THREE.Group();
  specimenRoot.add(sites);
  scene.add(lens);
  const anchors = molecules.map((sample, i) => {
    const mesh = mark(ball(0x8eeeff, .13), detail(sample.name + ' · ' + sample.formula, 'Molecular sampling point',
      [['Sample', 'Illustrated molecule in the cytoplasm'], ['Geometry', sample.geometry]], moleculeSource, () => molecular(sample)));
    mesh.position.set([-1.2, .6, 2.2][i], [1.2, 2.2, .25][i], [4.3, 3.5, 3.1][i]);
    mesh.position.multiplyScalar(anchorScale);
    mesh.scale.multiplyScalar(anchorScale);
    sites.add(mesh);
    return mesh;
  });
  const history = [], genes = [];
  const orbit = new THREE.Spherical(), eye = V(), center = V(), anchor = V();
  const origin = V(), sampleEye = V(), sampleUp = V(), sampleAim = V(), transitionFrom = V();
  const survey = createInvestigationFlight(ship, scene);
  const approach = createInvestigationFlight(ship, scene);
  let transition = null, age = 0, enteredAt = 0, pilotAim = false, zoom = 0;
  let selectedTarget;
  const selectedPoint = V(), encounter = V();
  const current = () => history.at(-1);

  function begin(node) {
    if (!node?.userData.matter.next || transition) return;
    transition = { node, elapsed: 0, direction: 1 };
    if (node.userData.nuclearEnvelope) {
      const original = node.material;
      const envelope = original.clone();
      envelope.onBeforeCompile = original.onBeforeCompile;
      envelope.transparent = true;
      envelope.depthWrite = false;
      envelope.side = THREE.DoubleSide;
      const preview = node.userData.matter.next();
      transition.nuclearEntry = { original, envelope, preview, direction: V(), distance: 0 };
      node.material = envelope;
      for (const part of node.children) part.visible = false;
      node.getWorldPosition(lens.position);
      lens.add(preview.group);
    }
  }

  function restoreEnvelope() {
    const entry = transition?.nuclearEntry;
    if (!entry) return;
    transition.node.material = entry.original;
    for (const part of transition.node.children) part.visible = true;
    entry.envelope.dispose();
  }
  function back() {
    if (!transition && current()) transition = { elapsed: 0, direction: -1 };
  }
  function targetList() {
    return (current()?.targets ?? [...anchors, ...genes]).filter((item, i, list) =>
      list.findIndex(other => other.userData.matter.title === item.userData.matter.title) === i);
  }
  function pick(ray) {
    if (transition) return null;
    const selected = current();
    const nodes = selected ? [selected.group] : [sites, ...genes];
    const specimen = hit => hit.object.userData.matterByInstance?.[hit.instanceId] ?? hit.object.userData.matter;
    const hit = ray.intersectObjects(nodes, true).find(specimen);
    if (!hit) return null;
    const metadata = specimen(hit);
    const { next, ...info } = metadata;
    if (next) info.zoom = () => begin(hit.object.userData.matter ? hit.object :
      selected?.targets.find(target => target.userData.matter.title === metadata.title));
    return { detail: info, point: hit.point, approach: selected ? () => {
      selectedTarget = selected;
      selected.group.worldToLocal(selectedPoint.copy(hit.point));
      enteredAt = age;
      survey.reset();
    } : undefined };
  }
  function advance(dt) {
    age += dt;
    if (transition) transition.elapsed += dt;
  }
  function applyStage(stage) {
    lens.clear();
    selectedTarget = undefined;
    enteredAt = age;
    survey.reset();
    approach.reset();
    if (stage) lens.add(stage.group);
    const active = !!stage;
    specimenRoot.visible = !active;
    ship.visible = cabin.visible = false;
    scene.fog.density = active ? .024 : scene.userData.matterFog;
    scene.background.setHex(active ? 0x0b1726 : scene.userData.matterBackground);
  }
  scene.userData.matterFog = scene.fog.density;
  scene.userData.matterBackground = scene.background.getHex();

  function draw(camera, yaw, pitch, magnification) {
    let stage = current();
    if (!stage && !transition) {
      approach.clear();
      survey.clear();
      return false;
    }
    if (!pilotAim) {
      pilotAim = true;
      sampleEye.copy(camera.position);
      sampleUp.copy(camera.up);
      camera.getWorldDirection(sampleAim).add(sampleEye);
      if (transition?.nuclearEntry) {
        const entry = transition.nuclearEntry;
        transition.node.getWorldPosition(anchor);
        entry.direction.subVectors(sampleEye, anchor).normalize();
        entry.distance = Math.min(2.8, sampleEye.distanceTo(anchor));
      }
    }
    let progress = 1;
    const entry = transition?.nuclearEntry;
    if (transition) {
      progress = Math.min(1, transition.elapsed / (entry ? 1.2 : .8));
      const { direction, node } = transition;
      if (!transition.switched && progress >= .5) {
        transition.switched = true;
        if (direction > 0) {
          node.getWorldPosition(anchor);
          if (!stage) origin.copy(anchor);
          const next = entry ? entry.preview : node.userData.matter.next();
          if (entry) restoreEnvelope();
          history.push(next);
        } else {
          history.pop();
          if (!current()) anchor.copy(origin);
        }
        stage = current();
        applyStage(stage);
      }
      if (progress >= 1) transition = null;
    }
    stage = current();
    ship.visible = cabin.visible = false;
    if (!stage) {
      survey.clear();
      if (transition && !transition.switched) transition.node.getWorldPosition(anchor);
      const phase = transition?.direction === 1 ? Math.min(progress * 2, 1) : Math.min((1 - progress) * 2, 1);
      const blend = THREE.MathUtils.smoothstep(phase, 0, 1);
      camera.position.copy(sampleEye);
      if (entry) {
        entry.envelope.opacity = 1 - blend * .91;
        camera.position.lerp(eye.copy(anchor).addScaledVector(entry.direction, entry.distance), blend);
      } else camera.position.lerp(anchor, blend * .89);
      camera.up.copy(sampleUp);
      camera.lookAt(transitionFrom.copy(sampleAim).lerp(anchor, blend));
      if (transition) approach.show(camera, anchor, {
        specimen: transition, progress: blend * .53, time: age
      });
      if (!transition) pilotAim = false;
      return !!transition;
    }
    approach.clear();
    lens.position.copy(origin);
    if (stage.rotate) stage.group.rotation.y = age * .42;
    stage.coils?.forEach((coil, index) => {
      coil.scale.x = 1 + .025 * Math.sin(age * 1.8 + index);
      coil.rotation.z = .019 * Math.sin(age * 1.4 + index * Math.PI);
    });
    stage.group.userData.field?.rotation.set(.09 * Math.sin(age), .08 * Math.cos(age), 0);
    center.copy(origin);
    if (transition && progress < .5 && transition.node) {
      transition.node.getWorldPosition(anchor);
      center.lerp(anchor, THREE.MathUtils.smoothstep(progress * 2, 0, 1) * .93);
    }
    const scale = !transition ? 1 : progress < .5 ?
      THREE.MathUtils.lerp(1, transition.direction > 0 ? .28 : 1.8, progress * 2) :
      THREE.MathUtils.lerp(transition.direction > 0 ? 1.76 : .44, 1, (progress - .5) * 2);
    const distance = stage.radius * 2.9 * Math.max(1, .83 / camera.aspect);
    orbit.set(distance * scale * magnification, THREE.MathUtils.clamp(Math.PI / 2 + pitch, .2, Math.PI - .2), yaw + .24 + zoom);
    camera.position.copy(eye.setFromSpherical(orbit)).add(center);
    camera.up.set(0, 1, 0);
    if (entry) {
      const blend = THREE.MathUtils.smoothstep(progress, .5, 1);
      camera.position.lerp(eye.copy(center).addScaledVector(entry.direction, entry.distance), 1 - blend);
      camera.up.lerp(sampleUp, 1 - blend).normalize();
    }
    camera.lookAt(center);
    const studyTime = age - enteredAt;
    const progressThroughStudy = Math.min(1, studyTime / 2.35);
    encounter.copy(center);
    stage.inspectionAt?.(THREE.MathUtils.smoothstep(progressThroughStudy, .26, .94), encounter);
    if (selectedTarget === stage) {
      encounter.copy(selectedPoint);
      stage.group.localToWorld(encounter);
      encounter.lerp(center, .44);
    }
    survey.show(camera, encounter, {
      specimen: stage, radius: stage.inspectionRadius ?? stage.radius * .66,
      progress: progressThroughStudy, time: studyTime
    });
    return true;
  }
  function selectDNA(id) {
    const reference = typeof id === 'string'
      ? [chromosomeSample, ...humanDNA].find(item => item.id === id)
      : id;
    if (!reference || !current()?.reference || transition || reference === current().reference) return;
    const previous = history.at(-1);
    history[history.length - 1] = doubleHelix(reference);
    applyStage(current());
    previous.group.traverse(object => {
      // The helix owns its instanced buffers and its generated tubes. Basic atom
      // and bond geometries are shared with the other science stages.
      if (object.isInstancedMesh) object.dispose();
      else if (object.geometry?.type === 'TubeGeometry') object.geometry.dispose();
    });
  }

  function reset() {
    if (transition?.nuclearEntry && !transition.switched) restoreEnvelope();
    history.length = 0;
    transition = null;
    pilotAim = false;
    zoom = 0;
    applyStage(null);
  }
  function openPath(path) {
    reset();
    for (const [index, title] of path.entries()) {
      const node = targetList().find(item => item.userData.matter.title === title);
      if (!node?.userData.matter.next) {
        reset();
        return false;
      }
      if (index === 0) {
        node.getWorldPosition(origin);
        lens.position.copy(origin);
      }
      const stage = node.userData.matter.next();
      history.push(stage);
      applyStage(stage);
    }
    return true;
  }

  function addGeneticFocus(object, title, nuclearEnvelope = false) {
    object.userData.nuclearEnvelope = nuclearEnvelope;
    const next = nuclearEnvelope ? chromosome : doubleHelix;
    mark(object, detail(title, 'Genetics', [['Close-up', nuclearEnvelope ? 'Explore an entire replicated chromosome' : 'Explore the DNA double helix']], geneticSource, next));
    genes.push(object);
  }
  return { advance, draw, pick, begin, back, reset, targetList, addGeneticFocus, openPath,
    turn(dt, yaw) { zoom += yaw * dt; },
    get dnaReference() { return current()?.reference; },
    selectDNA,
    get active() { return !!current() || !!transition; },
    get changing() { return !!transition; },
    get breadcrumbs() { return ['Cell', ...history.map(stage => stage.title)]; },
    get readout() { return current()?.scale ?? 'Cytoplasm'; }
  };
}
