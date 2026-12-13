import { bacterium } from './bacteria.js?v=3';
import * as THREE from '../vendor/three.module.js';

const anatomy = 'https://www.ncbi.nlm.nih.gov/books/NBK613074/';
const a = new THREE.Vector3(), b = new THREE.Vector3(), tangent = new THREE.Vector3();
const vertical = new THREE.Vector3(), lateral = new THREE.Vector3();
const gravityUp = new THREE.Vector3(0, 1, 0);
const zAxis = new THREE.Vector3(0, 0, 1);

export function createDigestiveFeatures(scene, path, stations) {
  const samples = path.getLengths();
  const length = path.getLength();
  const atStation = i => {
    const index = i / (stations.length - 1) * path.arcLengthDivisions;
    return THREE.MathUtils.lerp(samples[Math.floor(index)], samples[Math.ceil(index)], index % 1) / length;
  };
  const narrowings = [
    [6, .011, 'Upper esophageal sphincter', 'Opens for swallowing between the pharynx and esophagus.'],
    [13, .014, 'Lower esophageal sphincter', 'Lets swallowed material enter the stomach and helps limit reflux.'],
    [22, .015, 'Pyloric sphincter', 'Controls how stomach contents pass into the duodenum.'],
    [49, .016, 'Ileocecal valve', 'The junction where the ileum empties into the large intestine.'],
    [stations.length - 5, .013, 'Internal anal sphincter', 'A ring of smooth muscle around the anal canal.'],
    [stations.length - 3, .011, 'External anal sphincter', 'Skeletal muscle that contributes to voluntary control.']
  ];
  const valves = new THREE.Group();
  scene.add(valves);
  const throatMaterial = new THREE.MeshStandardMaterial({
    color: 0xa84759, metalness: 0, roughness: .41, emissive: 0x361017, emissiveIntensity: .34
  });
  const landmarks = [];
  for (const [station, radius, title, functionText] of narrowings) {
    const at = atStation(station);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius * .88, radius * .23, 14, 60), throatMaterial);
    path.getPointAt(at, ring.position);
    path.getTangentAt(at, tangent);
    ring.quaternion.setFromUnitVectors(zAxis, tangent);
    ring.userData.anatomy = { title, category: 'Digestive anatomy', facts: [['Function', functionText]],
      links: [['Anatomy reference', anatomy]] };
    valves.add(ring);
    landmarks.push({ at, detail: ring.userData.anatomy, point: ring.position });
  }

  const range = [atStation(15), atStation(20)];
  const water = new THREE.BufferGeometry();
  const steps = 64, lanes = 8;
  const positions = new Float32Array((steps + 1) * (lanes + 1) * 3);
  const index = [];
  for (let i = 0; i < steps; i++) for (let j = 0; j < lanes; j++) {
    const v = i * (lanes + 1) + j, next = v + lanes + 1;
    index.push(v, v + 1, next, next, v + 1, next + 1);
  }
  water.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  water.setIndex(index);
  const poolMaterial = new THREE.MeshStandardMaterial({
    color: 0xbe8042, emissive: 0x422c12, emissiveIntensity: .22,
    roughness: .24, metalness: .11, transparent: true, opacity: .51, side: THREE.DoubleSide, depthWrite: false
  });
  const pool = new THREE.Mesh(water, poolMaterial);
  pool.frustumCulled = false;
  scene.add(pool);
  const flow = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7),
    new THREE.MeshStandardMaterial({ color: 0xf5d6a0, transparent: true, opacity: .38,
      roughness: .37, emissive: 0x865620, emissiveIntensity: .4 }), 120);
  flow.frustumCulled = false;
  flow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  flow.visible = false;
  scene.add(flow);
  const mote = new THREE.Object3D();
  const microbes = new THREE.Group();
  const colonies = [
    { from: 1, to: 4, type: 'oral', count: 10, reach: .012 },
    { from: 15, to: 21, type: 'stomach', count: 11, reach: .018 },
    { from: 23, to: 48, type: 'smallGut', count: 28, reach: .007 },
    { from: 49, to: stations.length - 5, type: 'biome', count: 64, reach: .013 }
  ].flatMap(({ from, to, type, count, reach }) => {
    const lo = atStation(from), hi = atStation(to);
    return Array.from({ length: count }, (_, index) => {
      const object = bacterium(type, index);
      object.scale.setScalar(.00089 + (index % 5) * .00029);
      microbes.add(object);
      return { object, lo, hi, reach, phase: (index + .5) / count, angle: index * 2.39996 };
    });
  });
  scene.add(microbes);
  let age = 0, depth = 0, mode = 'track';

  function axes(at) {
    path.getTangentAt(at, tangent);
    vertical.copy(gravityUp).addScaledVector(tangent, -tangent.y);
    if (vertical.lengthSq() < .01) vertical.set(1, 0, 0).addScaledVector(tangent, -tangent.x);
    vertical.normalize();
    lateral.crossVectors(tangent, vertical).normalize();
  }
  function advance(dt, at, steer = 0) {
    age += dt;
    for (const [i, valve] of valves.children.entries()) valve.scale.set(1 + Math.sin(age * 1.6 + i) * .09, 1, 1);
    if (!contains(at)) mode = 'track';
    if (mode === 'dive' && steer > .65) mode = 'float';
    const target = mode === 'dive' ? -.022 : mode === 'float' ? -.005 + Math.sin(age * 2.1) * .00075 : 0;
    depth = THREE.MathUtils.damp(depth, target, 4, dt);
  }
  function contains(at) { return at >= range[0] && at <= range[1]; }
  function toggle(at) {
    if (!contains(at)) return;
    mode = mode === 'dive' ? 'float' : mode === 'float' ? 'dive' : 'float';
  }
  function altitude(at, target) {
    if (depth) { axes(at); target.addScaledVector(vertical, depth); }
    return target;
  }
  function draw(at) {
    pool.visible = at > range[0] - .09 && at < range[1] + .09;
    if (pool.visible) {
      for (let i = 0; i <= steps; i++) {
        const fraction = i / steps;
        const sample = THREE.MathUtils.lerp(...range, fraction);
        axes(sample);
        path.getPointAt(sample, a);
        const width = .021 + .022 * Math.sin(fraction * Math.PI);
        for (let j = 0; j <= lanes; j++) {
          const across = j / lanes * 2 - 1;
          const wave = .0011 * Math.sin(age * 3.4 + fraction * 29 + across * 4);
          b.copy(a).addScaledVector(vertical, -.010 + wave).addScaledVector(lateral, across * width);
          water.attributes.position.setXYZ(i * (lanes + 1) + j, b.x, b.y, b.z);
        }
      }
      water.attributes.position.needsUpdate = true;
      water.computeVertexNormals();
    }
    for (let i = 0; i < flow.count; i++) {
      // Keep particles in a moving window ahead of the pilot, with fixed downstream speed.
      const span = .145;
      const t = THREE.MathUtils.clamp(at - .026 + THREE.MathUtils.euclideanModulo(i * .00917 + age * .027, span), 0, 1);
      axes(t);
      path.getPointAt(t, mote.position).addScaledVector(lateral, Math.sin(i * 1.7 + age) * .004);
      const poolDepth = contains(t) ? -.013 - (i % 3) * .002 : -.0035;
      mote.position.addScaledVector(vertical, poolDepth + Math.sin(i * 2.4 + age * 2) * .002);
      const size = .00026 + (i % 5) * .00013;
      mote.scale.set(size, size, size * (1 + i % 3));
      mote.quaternion.setFromUnitVectors(zAxis, tangent);
      mote.updateMatrix();
      flow.setMatrixAt(i, mote.matrix);
    }
    flow.visible = true;
    flow.instanceMatrix.needsUpdate = true;
    for (const colony of colonies) {
      const { object, lo, hi, reach, phase, angle } = colony;
      const fraction = THREE.MathUtils.lerp(lo, hi, (phase + age * .005 / (hi - lo)) % 1);
      object.visible = Math.abs(fraction - at) < .092;
      if (!object.visible) continue;
      axes(fraction);
      const drift = angle + age * .23, radius = reach * (.60 + .36 * Math.sin(phase * 57));
      path.getPointAt(fraction, object.position).addScaledVector(lateral, radius * Math.cos(drift))
        .addScaledVector(vertical, radius * Math.sin(drift));
      object.rotation.set(angle * .3 + age * .46, drift, phase * 8);
    }
  }
  return { advance, draw, altitude, toggle, landmarks,
    pick(ray) {
      const hit = ray.intersectObject(valves, true)[0];
      const specimens = ray.intersectObjects(microbes.children.filter(object => object.visible), true);
      const sample = specimens[0];
      if (sample && (!hit || sample.distance < hit.distance)) {
        return { detail: sample.object.parent.userData.specimen, point: sample.point };
      }
      return hit ? { detail: hit.object.userData.anatomy, point: hit.point } : null;
    },
    action(at) { return contains(at) ? ({ track: 'Float', float: 'Dive', dive: 'Surface' })[mode] : null; },
    get entry() { return (range[0] + range[1]) / 2; },
    get medium() { return mode === 'dive' ? 'Submerged' : mode === 'float' ? 'Floating' : ''; }
  };
}
