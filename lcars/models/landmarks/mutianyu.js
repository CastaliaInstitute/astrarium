import * as THREE from '../../vendor/three.module.js';

const up = new THREE.Vector3(0, 1, 0);
const stone = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .94, vertexColors: true, side: THREE.DoubleSide });
const cap = new THREE.MeshStandardMaterial({ color: 0x919083, roughness: .91 });
const towerStone = new THREE.MeshStandardMaterial({ color: 0x898479, roughness: .93 });
const arrowSlit = new THREE.MeshStandardMaterial({ color: 0x302f2b, roughness: 1 });
const dark = new THREE.Color(0x6e6a5e), light = new THREE.Color(0xa9a396);
const topColor = new THREE.Color(0x898072);
const run = 2.7;

function bankPoint(center, lateral, height) {
  return center.clone().addScaledVector(lateral, height);
}

function box(part, surface, width, height, depth, x, y, z) {
  const shape = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), surface);
  shape.position.set(x, y, z);
  part.add(shape);
}

export function buildMutianyu({ path, towers }, groundAt) {
  const wall = new THREE.Group();
  wall.name = 'Great Wall of China · Mutianyu';
  const plan = new THREE.CatmullRomCurve3(path.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  plan.arcLengthDivisions = Math.max(1000, path.length * 8);
  plan.updateArcLengths();
  const length = plan.getLength();
  const steps = Math.ceil(length / run);
  const centerline = [];
  for (let i = 0; i <= steps; i++) {
    const point = plan.getPointAt(i / steps);
    point.y = groundAt(point.x, point.z);
    if (!Number.isFinite(point.y)) throw new Error('Mutianyu route falls outside the local elevation grid.');
    centerline.push(point);
  }

  const position = [], colors = [];
  function quad(a, b, c, d, shade) {
    for (const point of [a, b, c, a, c, d]) {
      position.push(point.x, point.y, point.z);
      colors.push(shade.r, shade.g, shade.b);
    }
  }
  const dummy = new THREE.Object3D();
  const teeth = new THREE.InstancedMesh(new THREE.BoxGeometry(1.04, .91, .61), cap, steps * 2);
  const tint = new THREE.Color();
  let previous;
  for (let i = 0; i <= steps; i++) {
    const point = centerline[i];
    const tangent = centerline[Math.min(i + 1, steps)].clone().sub(centerline[Math.max(i - 1, 0)]);
    tangent.y = 0;
    tangent.normalize();
    const side = tangent.clone().cross(up);
    const west = bankPoint(point, side, -2.55), east = bankPoint(point, side, 2.55);
    west.y += 5.4;
    east.y += 5.4;
    if (previous) {
      tint.copy(dark).lerp(light, .55 + .30 * Math.sin(i * 17.27));
      const baseWest = west.clone().addScaledVector(up, -7.3);
      const baseEast = east.clone().addScaledVector(up, -7.3);
      const lastWest = previous.west.clone().addScaledVector(up, -7.3);
      const lastEast = previous.east.clone().addScaledVector(up, -7.3);
      quad(west, previous.west, lastWest, baseWest, tint);
      quad(previous.east, east, baseEast, lastEast, tint);
      quad(previous.west, west, east, previous.east, topColor);
      for (const [index, edge] of [west, east].entries()) {
        const prior = index ? previous.east : previous.west;
        const upper = edge.clone().addScaledVector(up, .32);
        const lastUpper = prior.clone().addScaledVector(up, .32);
        quad(prior, edge, upper, lastUpper, tint);
        dummy.position.copy(prior).lerp(edge, .53);
        dummy.position.y += .59;
        dummy.rotation.y = Math.atan2(-tangent.z, tangent.x);
        dummy.updateMatrix();
        teeth.setMatrixAt((i - 1) * 2 + index, dummy.matrix);
      }
    }
    previous = { west, east };
  }
  const shell = new THREE.BufferGeometry();
  shell.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shell.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  shell.computeVertexNormals();
  wall.add(new THREE.Mesh(shell, stone), teeth);

  for (const [x, z, size, title] of towers) {
    const tower = new THREE.Group();
    tower.name = title || 'Mutianyu watchtower';
    tower.position.set(x, groundAt(x, z) - .8, z);
    const front = size * .48;
    box(tower, towerStone, size, 9.4, size * .96, 0, 4.7, 0);
    box(tower, cap, size * 1.06, .65, size, 0, 9.35, 0);
    box(tower, towerStone, size * .88, .68, size * .85, 0, 9.87, 0);
    for (const f of [-1, 1]) for (const i of [-1, 0, 1]) {
      box(tower, cap, size * .14, .83, .6, i * size * .29, 10.56, f * front);
      box(tower, cap, .6, .83, size * .14, f * size * .5, 10.56, i * size * .29);
      if (i) {
        box(tower, arrowSlit, .64, 1.65, .05, i * size * .22, 6.2, f * (front + .035));
        box(tower, arrowSlit, .05, 1.65, .64, f * (size * .5 + .035), 6.2, i * size * .22);
      }
    }
    wall.add(tower);
  }
  return { wall, plan, length };
}
