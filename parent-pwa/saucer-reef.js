import * as THREE from './vendor/three.module.js';
import { earthRadius } from './saucer-flight-scale.js?v=283';

export const hanaumaBay = Object.freeze({
  type: 'earth', id: 'hanauma-bay', name: 'Hanauma Bay', latitude: 21.2682, longitude: -157.693
});

const radians = Math.PI / 180;
const latitude = hanaumaBay.latitude * radians;
const longitude = hanaumaBay.longitude * radians;
const metresPerLongitude = earthRadius * Math.cos(latitude);
// NOAA CUDEM Hawaiʻi 1/9 arc-second tile ncei19_n21x50_w157x75_2021v1.
// 209 × 209 signed little-endian centimetre samples on a 690 × 710 m local grid.
const columns = 209, rows = 209, width = 690, length = 710;
const lerp = THREE.MathUtils.lerp;
let pending;

export function loadHanaumaBay() {
  if (!pending) {
    pending = fetch(new URL('./earth-landing/hanauma-bay.i16', import.meta.url))
      .then(reply => {
        if (!reply.ok) throw new Error('Hanauma Bay depth data unavailable.');
        return reply.arrayBuffer();
      })
      .then(data => {
        if (data.byteLength !== columns * rows * 2) throw new Error('Hanauma Bay depth data is incomplete.');
        const bytes = new DataView(data);
        return Float32Array.from({ length: columns * rows }, (_, i) => bytes.getInt16(i * 2, true) / 100);
      })
      .catch(error => { pending = null; throw error; });
  }
  return pending;
}

export function buildReef(heights) {
  let seed = 41;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // Match the PlaneGeometry triangle diagonal, so physics and rendering use the same surface.
  function sample(x, z) {
    const u = (x / width + .5) * (columns - 1);
    const v = (z / length + .5) * (rows - 1);
    if (u < 0 || v < 0 || u >= columns - 1 || v >= rows - 1) return undefined;
    const col = Math.floor(u), row = Math.floor(v);
    const i = row * columns + col, dx = u - col, dz = v - row;
    const b = heights[i + 1], c = heights[i + columns];
    if (dx + dz <= 1) return heights[i] * (1 - dx - dz) + b * dx + c * dz;
    return heights[i + columns + 1] * (dx + dz - 1) + b * (1 - dz) + c * (1 - dx);
  }

  const group = new THREE.Group();
  group.name = 'Hanauma Bay bathymetry';
  const seabed = new THREE.PlaneGeometry(width, length, columns - 1, rows - 1).rotateX(-Math.PI / 2);
  const points = seabed.attributes.position;
  const colors = new Float32Array(points.count * 3);
  const sand = new THREE.Color('#9ba584'), reefRock = new THREE.Color('#416b60');
  const shore = new THREE.Color('#b9a681'), coast = new THREE.Color('#5a6743');
  const color = new THREE.Color();
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), z = points.getZ(i), h = heights[i];
    points.setY(i, h - (x * x + z * z) / (2 * earthRadius));
    if (h < 0) color.copy(sand).lerp(reefRock, .42 + .24 * Math.sin(.059 * x) * Math.sin(.078 * z) + .21 * random());
    else color.copy(shore).lerp(coast, THREE.MathUtils.smoothstep(h, 1, 25));
    color.toArray(colors, i * 3);
  }
  seabed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  seabed.computeVertexNormals();
  const clock = { value: 0 };
  const sandMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  sandMaterial.onBeforeCompile = shader => {
    shader.uniforms.reefClock = clock;
    shader.vertexShader = 'varying vec3 reefPoint;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nreefPoint = position;');
    shader.fragmentShader = 'varying vec3 reefPoint;\nuniform float reefClock;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec2 p = reefPoint.xz * .62;
        float u = sin(p.x + 1.8 * sin(.64 * p.y + reefClock) + .72 * reefClock);
        float v = sin(1.12 * p.y + 1.7 * sin(.53 * p.x - .7 * reefClock) - .9 * reefClock);
        float focus = pow(1. - abs(u * v), 10.);
        float shallow = (1. - smoothstep(3., 28., -reefPoint.y)) * smoothstep(0., .6, -reefPoint.y);
        diffuseColor.rgb *= mix(1., .76 + .52 * focus, shallow);
      `);
  };
  group.add(new THREE.Mesh(seabed, sandMaterial));

  const palette = ['#cf9a71', '#a57491', '#a68e5d', '#758a73', '#a76455', '#747ca4'].map(hex => new THREE.Color(hex));
  const coral = new THREE.MeshStandardMaterial({ roughness: .85 });
  const mounds = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), coral, 2200);
  const branches = new THREE.InstancedMesh(new THREE.CylinderGeometry(.57, 1, 1, 7), coral, 3800);
  group.add(mounds, branches);
  const pose = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), vector = new THREE.Vector3();
  const root = new THREE.Vector3(), bend = new THREE.Vector3(), tip = new THREE.Vector3();
  let moundCount = 0, branchCount = 0;
  function branch(a, b, radius, tint) {
    if (branchCount >= branches.instanceMatrix.count) return;
    vector.subVectors(b, a);
    pose.position.copy(a).lerp(b, .5);
    pose.scale.set(radius, vector.length(), radius);
    pose.quaternion.setFromUnitVectors(up, vector.normalize());
    pose.updateMatrix();
    branches.setMatrixAt(branchCount, pose.matrix);
    branches.setColorAt(branchCount++, tint);
  }
  for (let i = 0; i < 960; i++) {
    const x = lerp(-120, 120, random()), z = lerp(-135, 145, random());
    const floor = sample(x, z);
    if (floor > -2 || floor < -28 || Math.sin(x * .094) + Math.cos(z * .085) + random() < -.35) continue;
    const tint = palette[i % palette.length];
    const size = .24 + 1.56 * random() ** 1.6;
    if (i % 3 === 0) {
      root.set(x, floor, z);
      for (let j = 0; j < 5; j++) {
        const angle = j * 1.257 + random() * .58;
        const vx = Math.cos(angle) * size, vz = Math.sin(angle) * size;
        bend.set(x + vx * .46, floor + size * .64, z + vz * .46);
        tip.set(x + vx * .79, floor + size * 1.18, z + vz * .79);
        branch(root, bend, size * .105, tint);
        branch(bend, tip, size * .071, tint);
      }
    } else {
      for (let j = 0; j < 4 && moundCount < mounds.instanceMatrix.count; j++) {
        const angle = j * 1.571 + random() * .8, radius = size * lerp(.36, .83, random());
        pose.position.set(x + Math.cos(angle) * .46 * size, floor + .2 * radius,
          z + Math.sin(angle) * .46 * size);
        pose.scale.set(radius, radius * .62, radius * .84);
        pose.rotation.set(.17, angle, -.14);
        pose.updateMatrix();
        mounds.setMatrixAt(moundCount, pose.matrix);
        mounds.setColorAt(moundCount++, tint);
      }
    }
  }
  mounds.count = moundCount;
  branches.count = branchCount;

  const fish = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 6),
    new THREE.MeshStandardMaterial({ color: 0xffd498, roughness: .48, metalness: .1 }), 85);
  fish.frustumCulled = false;
  group.add(fish);
  const shoal = Array.from({ length: fish.count }, (_, i) => ({
    x: lerp(-24, 24, random()), z: lerp(-12, 12, random()), y: lerp(-1.5, 1.5, random()), phase: i * .57
  }));
  const bounds = new THREE.Box3(
    new THREE.Vector3(-width / 2, 0, -length / 2),
    new THREE.Vector3(width / 2, 0, length / 2));
  return {
    group, bounds,
    elevation(lat, lon) {
      return sample((lon - longitude) * metresPerLongitude, (latitude - lat) * earthRadius);
    },
    animate(now, submerged) {
      fish.visible = submerged;
      if (!submerged) return;
      clock.value = now / 1000;
      shoal.forEach((part, i) => {
        const a = clock.value * .17, x = part.x + Math.sin(a) * 17, z = -22 + part.z + Math.cos(a) * 19;
        const bottom = sample(x, z);
        pose.position.set(x, Math.min(-1.2, bottom + 3.7 + part.y + .29 * Math.sin(a * 8 + part.phase)), z);
        pose.rotation.set(0, Math.atan2(19 * Math.sin(a), 17 * Math.cos(a)), 0);
        pose.scale.set(.43, .14, .071);
        pose.updateMatrix();
        fish.setMatrixAt(i, pose.matrix);
      });
      fish.instanceMatrix.needsUpdate = true;
    }
  };
}
