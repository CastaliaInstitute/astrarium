import * as THREE from '../../vendor/three.module.js';

const rows = [
  [1, 2, 3, 4, 5, 6, 7].map(x => [x, 6]),
  [[7, 5]],
  [7, 6, 5, 4, 3, 2, 1].map(x => [x, 4]),
  [[1, 3]],
  [1, 2, 3, 4, 5, 6, 7].map(x => [x, 2]),
  [[7, 1], [7, 0]]
];
const route = rows.flat();
const last = route.length - 1;
const step = 1.72;
const directions = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]
};

function paintSign(label) {
  const canvas = document.createElement('canvas');
  canvas.width = 384;
  canvas.height = 80;
  const ink = canvas.getContext('2d');
  ink.fillStyle = '#392016';
  ink.fillRect(0, 0, 384, 80);
  ink.strokeStyle = '#bb8b50';
  ink.lineWidth = 4;
  ink.strokeRect(8, 8, 368, 64);
  ink.fillStyle = '#ffe5ad';
  ink.font = 'bold 32px Georgia';
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  ink.fillText(label, 192, 40, 350);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function buildScene(canvas, entrance) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#08161a');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
  renderer.setSize(960, 540, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.32;
  const camera = new THREE.OrthographicCamera(-11.2, 11.2, 6.3, -6.3, .1, 100);
  camera.position.set(7.05, 17.3, 21.1);
  camera.lookAt(7.05, 0, 4.55);

  const lamp = new THREE.DirectionalLight('#ffbe76', 2.25);
  lamp.position.set(-6, 9, 9);
  const rim = new THREE.DirectionalLight('#55adac', 2.0);
  rim.position.set(12, 6, -6);
  scene.add(lamp, rim, new THREE.HemisphereLight('#8fb5b8', '#2b1010', 1.35));

  const box = new THREE.BoxGeometry();
  const stoneShape = new THREE.DodecahedronGeometry(1, 0);
  const barrelShape = new THREE.CylinderGeometry(.35, .32, .64, 12);
  const hoopShape = new THREE.CylinderGeometry(.362, .362, .047, 12);
  const ropeShape = new THREE.CylinderGeometry(.033, .033, 1, 7);
  const orb = new THREE.SphereGeometry(1, 12, 8);
  const wood = ['#754428', '#825233', '#59341f', '#996341', '#6d412d'].map(color =>
    new THREE.MeshStandardMaterial({ color, roughness: .86 }));
  const iron = new THREE.MeshStandardMaterial({ color: '#2a211b', metalness: .48, roughness: .62 });
  const hemp = new THREE.MeshStandardMaterial({ color: '#ab8250', roughness: .91 });
  const stone = new THREE.MeshStandardMaterial({ color: '#3d3935', roughness: .94, flatShading: true });
  const light = new THREE.MeshBasicMaterial({ color: '#ffd293' });
  const reflectedLight = new THREE.MeshBasicMaterial({ color: '#9d754a', transparent: true, opacity: .29 });
  const ripples = new THREE.MeshBasicMaterial({ color: '#469c9c', transparent: true, opacity: .20 });

  function add(geometry, material, x, y, z, sx = 1, sy = 1, sz = 1, parent = scene) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    parent.add(mesh);
    return mesh;
  }

  const water = new THREE.MeshStandardMaterial({ color: '#0b3034', roughness: .53, metalness: .23 });
  add(box, water, 7, -.47, 4.5, 31, .26, 24);
  const wave = new THREE.PlaneGeometry(1, 1);
  for (let i = 0; i < 160; i++) {
    const x = -3.5 + (i * .6737 % 1) * 22;
    const z = -4.6 + (i * .38197 % 1) * 19;
    const shimmer = add(wave, i % 7 === 0 ? reflectedLight : ripples,
      x, -.335, z, .14 + i % 8 * .14, .014 + i % 3 * .012, 1);
    shimmer.rotation.x = -Math.PI / 2;
  }

  for (const [index, [column, row]] of route.entries()) {
    const x = column * step, z = row * step;
    add(box, wood[2], x, -.07, z, step, .25, step);
    for (let board = 0; board < 8; board++) {
      const offset = ((board + .5) / 8 - .5) * step;
      add(box, wood[(index * 3 + board) % wood.length], x, .07, z + offset, step, .09, step / 8 - .022);
    }
    for (const [dx, dz] of Object.values(directions)) {
      const open = [route[index - 1], route[index + 1]].some(adjacent =>
        adjacent?.[0] === column + dx && adjacent?.[1] === row + dz);
      if (open || (index === 0 && dz === 1) || (index === last && dz === -1)) continue;
      const bx = x + dx * .81, bz = z + dz * .81;
      for (const offset of [-.65, .65]) {
        const px = bx + dz * offset, pz = bz + dx * offset;
        add(box, wood[2], px, .55, pz, .14, .96, .14);
        add(box, iron, px, .99, pz, .19, .075, .19);
      }
      for (const height of [.54, .82]) {
        const rail = add(ropeShape, hemp, bx, height, bz, 1, 1.32, 1);
        rail.rotation.set(dx * Math.PI / 2, 0, dz * Math.PI / 2);
      }
    }
  }

  function barrel(x, y, z) {
    add(barrelShape, wood[1], x, y, z);
    for (const offset of [-.2, .21]) add(hoopShape, iron, x, y + offset, z);
  }

  const coves = [[.65, 7.8], [3.1, 8.7], [9.2, 8.65], [12.9, 7.4], [5.4, 4.95], [10.6, 4.93], [3.95, 1.63]];
  for (const [i, [x, z]] of coves.entries()) {
    add(box, wood[2], x, -.19, z, 1.38, .22, 1.15).rotation.y = i * .32;
    barrel(x + .28, .22, z);
    if (i % 2 === 0) barrel(x - .44, .19, z + .16);
    else add(box, wood[3], x - .36, .16, z, .52, .56, .51).rotation.y = -.31;
  }

  for (const [x, z] of [[.12, 11.25], [12.7, 10.2], [13.1, 5.1], [.36, 6.0], [.2, 3.45], [12.84, 1.1]]) {
    add(box, wood[2], x, .76, z, .19, 2.31, .19);
    add(box, wood[2], x + .23, 1.72, z, .5, .12, .15);
    add(box, iron, x + .41, 1.29, z, .27, .33, .27);
    add(box, light, x + .41, 1.29, z, .215, .25, .29);
    add(box, iron, x + .41, 1.49, z, .33, .09, .33);
    const glow = new THREE.PointLight('#ff9a42', 13, 3.9, 2);
    glow.position.set(x + .42, 1.27, z + .12);
    scene.add(glow);
  }

  for (let i = 0; i < 24; i++) {
    const nearSide = i % 2 === 0;
    const x = nearSide ? -1.4 + Math.sin(i * 1.06) * .9 : 15.1 + Math.cos(i * 1.04) * .95;
    add(stoneShape, stone, x, .17, -3 + i * .69, 1.1 + i % 3 * .22, 1 + i % 5 * .31, 1.09).rotation.y = i;
  }
  for (let i = 0; i < 15; i++) {
    const x = -1.4 + 1.16 * i;
    if (x > 9 && x < 15) continue;
    add(stoneShape, stone, x, -.08, -2.5, 1.5, 1.5 + i % 4 * .37, 1.45).rotation.z = i;
  }

  const entranceX = 7 * step;
  const archZ = -.92;
  const panel = new THREE.PlaneGeometry(3.65, 2.16);
  if (entrance) {
    const texture = new THREE.Texture(entrance);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.needsUpdate = true;
    add(panel, new THREE.MeshBasicMaterial({ map: texture }), entranceX, 1.37, archZ);
  } else {
    add(panel, new THREE.MeshBasicMaterial({ color: '#173238' }), entranceX, 1.37, archZ);
  }
  for (const side of [-1, 1]) {
    add(stoneShape, stone, entranceX + side * 1.91, 1.03, archZ, .66, 1.48, .67).rotation.z = side * .17;
    add(stoneShape, stone, entranceX + side * 1.47, 2.42, archZ, .97, .54, .63).rotation.z = side * -.38;
  }
  add(stoneShape, stone, entranceX, 2.73, archZ, 1.6, .41, .62);
  for (const [label, x, z] of [['QUEUE ENTRANCE', 1.9, 11.72], ['BOARDING', entranceX, .11]]) {
    add(new THREE.PlaneGeometry(2.45, .51), new THREE.MeshBasicMaterial({ map: paintSign(label) }), x, .64, z);
    for (const side of [-1, 1]) add(box, wood[2], x + side * 1.18, .35, z - .05, .089, .77, .11);
  }

  const visitor = new THREE.Group();
  const cloak = new THREE.MeshStandardMaterial({ color: '#265d61', roughness: .84 });
  const boots = new THREE.MeshStandardMaterial({ color: '#352827', roughness: .76 });
  const face = new THREE.MeshStandardMaterial({ color: '#da9b73', roughness: .79 });
  const tunic = new THREE.CylinderGeometry(.21, .32, .58, 12);
  add(tunic, cloak, 0, .57, 0, 1, 1, 1, visitor);
  add(orb, face, 0, .99, 0, .19, .21, .19, visitor);
  add(orb, boots, 0, 1.13, 0, .26, .10, .23, visitor);
  for (const side of [-1, 1]) add(box, boots, side * .13, .18, 0, .15, .25, .23, visitor);
  add(box, light, .31, .48, -.08, .10, .15, .10, visitor);
  scene.add(visitor);
  const marker = new THREE.Mesh(new THREE.RingGeometry(.38, .43, 24),
    new THREE.MeshBasicMaterial({ color: '#ffcc79' }));
  marker.rotation.x = -Math.PI / 2;
  scene.add(marker);

  return {
    draw(index, progress) {
      const [x, z] = route[index];
      const [nextX, nextZ] = route[Math.min(last, index + 1)];
      const px = THREE.MathUtils.lerp(x, nextX, progress) * step;
      const pz = THREE.MathUtils.lerp(z, nextZ, progress) * step;
      visitor.position.set(px, .125 + .043 * Math.sin(progress * Math.PI * 2), pz);
      visitor.rotation.y = Math.atan2(nextX - x, nextZ - z);
      marker.position.set(px, .129, pz);
      renderer.render(scene, camera);
    }
  };
}

export function createPirateQueue(canvas, entrance, onArrive) {
  let scene;
  try {
    scene = buildScene(canvas, entrance);
  } catch (error) {
    // The boarding action remains available on a device without WebGL.
    if (error.message.includes('WebGL')) return null;
    throw error;
  }
  let index = 0, movement = 0, following = false, complete = false;
  scene.draw(index, 0);

  function next(direction) {
    if (complete || movement || !directions[direction]) return;
    const [dx, dz] = directions[direction];
    const [x, z] = route[index];
    if (route[index + 1][0] === x + dx && route[index + 1][1] === z + dz) movement = .001;
  }

  return {
    next,
    follow() { following = true; },
    update(dt, heldDirection) {
      if (complete) return;
      if (!movement) {
        if (following) movement = .001;
        else if (heldDirection) next(heldDirection);
      }
      if (!movement) return;
      movement += dt * (following ? 4.35 : 5.2);
      if (movement >= 1) {
        index++;
        movement = 0;
        complete = index === last;
      }
      scene.draw(index, movement);
      if (complete) onArrive();
    }
  };
}
