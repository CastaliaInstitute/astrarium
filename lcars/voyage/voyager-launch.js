import * as THREE from '../vendor/three.module.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const up = new THREE.Vector3(0, 1, 0);
const earthRadius = 6371000;

// Times are from NASA's TC-6 flight report. The intervening camera path, altitude,
// and downrange motion are illustrative. Horizons takes over after injection.
const liftoff = .26;
const coreIgnition = 112.1;
const boosterDrop = 123.2;
const firstStageDrop = 262.2;
const shroudDrop = 272.2;
const secondStageCutoff = 469.9;
const secondStageDrop = 474.1;
const firstCentaurBurn = 484.6;
const parkingOrbit = 594;
const secondCentaurBurn = 3199.8;
const centaurCutoff = 3535.3;
const probeRelease = 3705.2;
const departureBurn = 3722.2;
const injection = 3767.3;

export const launchEvents = [
  [0, 'Launch Complex 41'],
  [liftoff, 'Liftoff'],
  [boosterDrop, 'Solid boosters separate'],
  [firstStageDrop, 'Titan second stage'],
  [shroudDrop, 'Payload shroud separates'],
  [firstCentaurBurn, 'Centaur first burn'],
  [parkingOrbit, 'Earth parking orbit'],
  [secondCentaurBurn, 'Centaur second burn'],
  [probeRelease, 'Voyager separates from Centaur'],
  [departureBurn, 'Voyager departure burn'],
  [injection, 'Earth departure injection complete']
];

export function launchEvent(seconds) {
  return launchEvents.findLast(([time]) => seconds + 1e-5 >= time)[1];
}

// Seconds since ignition, illustrative altitude in metres, and pitch away from vertical.
const ascent = [
  [0, 0, 0], [6.6, 46, 0], [24, 1600, 9], [60, 12000, 29],
  [boosterDrop, 47000, 57], [firstStageDrop, 95000, 75], [secondStageDrop, 160000, 87],
  [parkingOrbit, 167000, 89], [secondCentaurBurn, 167000, 89], [centaurCutoff, 215000, 81],
  [probeRelease, 330000, 75], [injection, 430000, 73], [3792, 480000, 72]
];

function sample(seconds, column) {
  const index = ascent.findIndex(([time]) => time > seconds);
  if (index < 0) return ascent.at(-1)[column];
  if (index < 1) return ascent[0][column];
  const a = ascent[index - 1], b = ascent[index];
  return lerp(a[column], b[column], (seconds - a[0]) / (b[0] - a[0]));
}

function material(color, metalness = 0, roughness = .7) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness });
}

function mesh(parent, shape, surface, x = 0, y = 0, z = 0) {
  const object = new THREE.Mesh(shape, surface);
  object.position.set(x, y, z);
  parent.add(object);
  return object;
}

function section(parent, surface, lowerY, upperY, lowerRadius, upperRadius = lowerRadius) {
  return mesh(parent, new THREE.CylinderGeometry(upperRadius, lowerRadius, upperY - lowerY, 32),
    surface, 0, (lowerY + upperY) / 2, 0);
}

function box(parent, surface, width, height, depth, x, y, z) {
  return mesh(parent, new THREE.BoxGeometry(width, height, depth), surface, x, y, z);
}

// TC-6 surface finish and markings are based on the NASA/KSC liftoff photos.
// All heights are positions on the visual model. They keep the texture continuous across seams.
function rocketSkin({ bottom, top, color, bands, rings, panels, lettering, metalness, roughness }) {
  const width = 512, height = 1024;
  function makeCanvas() {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }
  const albedo = makeCanvas(), relief = makeCanvas();
  const paint = albedo.getContext('2d'), bump = relief.getContext('2d');
  const yAt = y => (top - y) / (top - bottom) * height;
  paint.fillStyle = color;
  paint.fillRect(0, 0, width, height);
  bump.fillStyle = '#808080';
  bump.fillRect(0, 0, width, height);

  for (const [low, high, fill] of bands) {
    paint.fillStyle = fill;
    paint.fillRect(0, yAt(high), width, yAt(low) - yAt(high));
  }
  for (let x = 0; x < width; x += width / panels) {
    const panelWidth = width / panels;
    // Alternating metal sheets, with a fine highlight and recess at each longitudinal joint.
    paint.fillStyle = (x / panelWidth) % 2 ? '#25272b12' : '#fffaf314';
    paint.fillRect(x, 0, panelWidth, height);
    paint.fillStyle = '#353b411d';
    paint.fillRect(x, 0, 2, height);
    paint.fillStyle = '#ffffff46';
    paint.fillRect(x + 2, 0, 1, height);
    bump.fillStyle = '#656565';
    bump.fillRect(x, 0, 2, height);
    bump.fillStyle = '#ababab';
    bump.fillRect(x + 2, 0, 1, height);
  }
  for (const position of rings) {
    const y = yAt(position);
    paint.fillStyle = '#30373d68';
    paint.fillRect(0, y, width, 2);
    paint.fillStyle = '#fffaf18a';
    paint.fillRect(0, y + 2, width, 2);
    bump.fillStyle = '#494949';
    bump.fillRect(0, y, width, 2);
    bump.fillStyle = '#c4c4c4';
    bump.fillRect(0, y + 2, width, 2);
    for (let x = 5; x < width; x += 13) {
      paint.fillStyle = '#37393d72';
      paint.fillRect(x, y + 6, 2, 2);
      bump.fillStyle = '#aeaeae';
      bump.fillRect(x, y + 6, 2, 2);
    }
  }

  let seed = 73;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 3200; i++) {
    const x = random() * width, y = random() * height;
    paint.fillStyle = i % 2 ? '#22232612' : '#fffdf31e';
    paint.fillRect(x, y, .65 + random() * 1.15, 1 + random() * 6);
  }
  for (const [u, low, high, text] of lettering ?? []) {
    const rows = [...text], spacing = (yAt(low) - yAt(high)) / rows.length;
    paint.textAlign = 'center';
    paint.textBaseline = 'middle';
    paint.font = 'bold 23px Arial, sans-serif';
    paint.fillStyle = '#1f252a';
    rows.forEach((letter, index) => paint.fillText(letter, u * width, yAt(high) + (index + .5) * spacing));
  }

  const map = new THREE.CanvasTexture(albedo);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return {
    surface: new THREE.MeshStandardMaterial({
      map, bumpMap: new THREE.CanvasTexture(relief), bumpScale: .017, roughness, metalness
    }),
    bottom, top
  };
}

function skinnedSection(parent, skin, bottom, top, lowerRadius, upperRadius = lowerRadius, half) {
  const split = half !== undefined;
  const segments = 48;
  const geometry = new THREE.CylinderGeometry(upperRadius, lowerRadius, top - bottom, segments, 1,
    split, split ? (half + .5) * Math.PI : 0, split ? Math.PI : Math.PI * 2);
  // Remap only the shell wall. Cylinder end caps use radial UVs.
  const uvs = geometry.getAttribute('uv');
  for (let i = 0; i < 2 * (segments + 1); i++) {
    const x = split ? (uvs.getX(i) + half) / 2 : uvs.getX(i);
    const y = lerp(bottom, top, uvs.getY(i));
    uvs.setXY(i, x, (y - skin.bottom) / (skin.top - skin.bottom));
  }
  return mesh(parent, geometry, skin.surface, 0, (bottom + top) / 2, 0);
}

function smokeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const context = canvas.getContext('2d');
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, '#fff');
  gradient.addColorStop(.53, '#ffffffb0');
  gradient.addColorStop(1, '#ffffff00');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

function launchPad() {
  const pad = new THREE.Group();
  const concrete = material(0x95968f), steel = material(0x555d62, .4), rust = material(0x8e502c);
  const grass = material(0x5a6242), shore = material(0xc6b88a), ocean = material(0x245b72, .22, .45);
  const plane = (width, depth, surface, x, y, z) => {
    const object = mesh(pad, new THREE.PlaneGeometry(width, depth), surface, x, y, z);
    object.rotation.x = -Math.PI / 2;
    object.receiveShadow = true;
  };
  plane(12500, 16000, grass, -4500, -.3, 0);
  plane(95, 16000, shore, 1760, -.3, 0);
  plane(18000, 22000, ocean, 10800, -.9, 0);
  box(pad, concrete, 74, .35, 61, 0, -.15, 0).receiveShadow = true;
  for (const x of [-24, -12, 12, 24])
    box(pad, steel, .06, .005, 60, x, .03, 0);
  for (const z of [-20, -10, 10, 20])
    box(pad, steel, 73, .005, .06, 0, .03, z);
  box(pad, concrete, 8, .12, 960, -24, -.05, -475);
  box(pad, steel, 18, 2.2, 15, 0, 1.1, 0);
  box(pad, concrete, 11, 1, 12, -17, .5, 0);
  const supports = [-2.3, 2.3];
  for (const x of supports) for (const z of supports)
    box(pad, steel, .37, 45, .37, -17 + x, 22.5, z);
  const beamShape = new THREE.CylinderGeometry(.13, .13, 1, 6);
  function brace(ax, ay, az, bx, by, bz) {
    const a = new THREE.Vector3(ax, ay, az), b = new THREE.Vector3(bx, by, bz);
    const midpoint = a.clone().lerp(b, .5);
    const member = mesh(pad, beamShape, steel, ...midpoint);
    member.scale.y = a.distanceTo(b);
    member.quaternion.setFromUnitVectors(up, b.sub(a).normalize());
  }
  for (let y = 4; y < 43; y += 5) {
    box(pad, steel, 5.1, .18, 5.1, -17, y, 0);
    brace(-19.3, y, 2.3, -14.7, y + 5, 2.3);
    brace(-14.7, y, 2.3, -14.7, y + 5, -2.3);
  }
  for (const y of [13, 24, 38]) box(pad, rust, 10, .6, .7, -11, y, 0);
  const vegetation = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), material(0x43543a), 420);
  const pattern = new THREE.Object3D();
  for (let i = 0; i < vegetation.count; i++) {
    const x = Math.sin(i * 53.26) * 1450, z = Math.cos(i * 18.48) * 1480;
    pattern.position.set(Math.abs(x) < 52 && Math.abs(z) < 48 ? x + 86 : x, .7, z);
    pattern.scale.set(4 + i % 7, 1.2 + i % 4 * .5, 3 + i % 6);
    pattern.updateMatrix();
    vegetation.setMatrixAt(i, pattern.matrix);
  }
  pad.add(vegetation);
  return pad;
}

export function createVoyagerLaunch(earthMap, probeModel, stars) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  scene.fog = new THREE.FogExp2(0x98bfdb, .0003);
  scene.add(new THREE.HemisphereLight(0xe7f4ff, 0x77776e, 1.65));
  const sun = new THREE.DirectionalLight(0xffe9cd, 2.65);
  sun.position.set(170, 115, 65);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -65, right: 65, top: 65, bottom: -65, near: 105, far: 305 });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = .08;
  stars.scale.setScalar(75);
  scene.add(sun, stars);
  const pad = launchPad();
  scene.add(pad);
  pad.traverse(object => {
    if (object.isMesh && !object.receiveShadow && !object.isInstancedMesh) object.castShadow = true;
  });

  const globe = mesh(scene, new THREE.SphereGeometry(earthRadius, 80, 48),
    new THREE.MeshStandardMaterial({ map: earthMap, roughness: 1, fog: false }));
  globe.rotateZ(.51);
  globe.rotateY(1.1);
  const rocket = new THREE.Group();
  scene.add(rocket);
  const dark = material(0x262b2e, .38);
  const coreSkin = rocketSkin({
    bottom: 0, top: 34, color: '#9c9e9b', metalness: .28, roughness: .52, panels: 8,
    bands: [[.2, 3.15, '#dedad0'], [4, 11.7, '#c4c6bf'], [11.7, 19.4, '#dddbcf'],
      [19.4, 22.5, '#a0a296'], [22.6, 24.1, '#c2c4bd'], [24.1, 29.7, '#b4a48b'],
      [29.7, 33, '#ced0c7'], [33, 34, '#a08d6d']],
    rings: [1, 4, 8.2, 11.7, 15, 19.4, 22.5, 24.1, 29.7, 31.7, 33],
    lettering: [[.89, 8.5, 18.8, 'UNITED STATES'], [.39, 8.5, 18.8, 'UNITED STATES']]
  });
  const centaurSkin = rocketSkin({
    bottom: 34, top: 41, color: '#d3d0ba', metalness: .34, roughness: .56, panels: 10,
    bands: [[34, 35.4, '#a6a597'], [39.7, 40.8, '#dcd9c4']], rings: [34.7, 35.4, 38, 40.6]
  });
  const shroudSkin = rocketSkin({
    bottom: 33, top: 48.4, color: '#e1e2de', metalness: .27, roughness: .46, panels: 10,
    bands: [[33, 34.0, '#ad9068'], [34.0, 35.2, '#a7afae'], [43.1, 48.4, '#efeee6']],
    rings: [34.7, 35.2, 36.5, 38.4, 40.5, 42.9, 47.8]
  });
  const boosterSkin = rocketSkin({
    bottom: .6, top: 32.8, color: '#e4e0d3', metalness: .07, roughness: .72, panels: 8,
    bands: [[.6, 2.5, '#686a64'], [3, 4.6, '#30353a'], [24.5, 26.7, '#2b3033'],
      [26.7, 27.8, '#cac7b6'], [27.8, 32.8, '#e8e7dc']],
    rings: [2.5, 4.6, 9.1, 13.8, 18.2, 22.5, 24.5, 26.7, 27.8, 31.7]
  });

  const firstStage = new THREE.Group(), secondStage = new THREE.Group(), centaur = new THREE.Group();
  rocket.add(firstStage, secondStage, centaur);
  skinnedSection(firstStage, coreSkin, 0, 22.5, 1.51);
  for (const x of [-.65, .65]) mesh(firstStage, new THREE.CylinderGeometry(.54, .77, 1.6, 24), dark, x, .04, 0);
  skinnedSection(secondStage, coreSkin, 22.5, 31.7, 1.51);
  skinnedSection(centaur, coreSkin, 31.7, 34, 1.51, 1.78);
  skinnedSection(centaur, centaurSkin, 34, 41, 1.55);
  section(centaur, dark, 31, 32.9, .75, .48);

  const shroud = new THREE.Group();
  for (const index of [0, 1]) {
    const half = new THREE.Group();
    for (const [bottom, top, low, high] of [
      [33, 35.2, 1.57, 2.13], [35.2, 43, 2.13, 2.13],
      [43, 46.4, 2.13, 1.19], [46.4, 48.4, 1.19, .02]
    ]) skinnedSection(half, shroudSkin, bottom, top, low, high, index);
    shroud.add(half);
  }
  rocket.add(shroud);

  function plume(parent, x, y, length, radius) {
    const fire = new THREE.Group();
    fire.position.set(x, y, 0);
    parent.add(fire);
    const hot = new THREE.MeshBasicMaterial({ color: 0xffffc4, fog: false });
    const flame = new THREE.MeshBasicMaterial({ color: 0xff9a39, transparent: true, opacity: .8, depthWrite: false, fog: false });
    section(fire, hot, -length * .56, 0, .08, radius * .62);
    section(fire, flame, -length, 0, .03, radius);
    return fire;
  }

  const boosters = [-1, 1].map(side => {
    const booster = new THREE.Group();
    rocket.add(booster);
    skinnedSection(booster, boosterSkin, .6, 27.8, 1.52);
    skinnedSection(booster, boosterSkin, 27.8, 32.8, 1.52, .3);
    section(booster, dark, -.25, 1.05, 1.21, .91);
    return { side, booster, flame: plume(booster, 0, -.3, 29, 1.6) };
  });
  const core = plume(firstStage, 0, -.4, 22, 1.25);
  const upper = plume(secondStage, 0, 22.4, 20, 1);
  const centaurFlame = plume(centaur, 0, 31.2, 14, 1.1);
  const probe = new THREE.Group();
  probe.add(probeModel.clone(true));
  const probeFlame = plume(probe, 0, -1.1, 8, .65);
  rocket.add(probe);

  rocket.traverse(object => {
    if (object.isMesh && !object.material.transparent) object.castShadow = true;
  });
  const smoke = new THREE.Group();
  const puff = smokeTexture();
  for (let i = 0; i < 44; i++) {
    const cloud = new THREE.SpriteMaterial({ map: puff, color: i % 4 ? 0xe0d7ca : 0xaeb1ac,
      transparent: true, depthWrite: false });
    smoke.add(new THREE.Sprite(cloud));
  }
  scene.add(smoke);

  const direction = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const daylight = new THREE.Color(0x85b7de), space = new THREE.Color(0x01040b);

  function update(seconds, camera, look) {
    const height = seconds > liftoff ? sample(seconds, 1) : 0;
    const pitch = THREE.MathUtils.degToRad(sample(seconds, 2));
    direction.set(Math.sin(pitch), Math.cos(pitch), 0);
    const darkness = smoothstep(height, 15500, 110000);
    scene.background.copy(daylight).lerp(space, darkness);
    stars.visible = darkness > .66;
    scene.fog.color.copy(scene.background);
    scene.fog.density = .00028 * (1 - darkness);
    const downrange = height * Math.min(1.3, seconds / 88);
    pad.visible = height < 10500;
    sun.castShadow = height < 280;
    pad.position.set(-downrange, -height - 2.25, 0);
    globe.visible = height > 9400;
    const orbitAngle = Math.max(0, seconds - 340) * .00108;
    globe.position.set(-Math.sin(orbitAngle) * (earthRadius + height), -Math.cos(orbitAngle) * (earthRadius + height), 0);
    globe.rotation.y = 1.1 + orbitAngle * .09;
    rocket.quaternion.setFromUnitVectors(up, direction);
    firstStage.visible = seconds < firstStageDrop + 15;
    firstStage.position.y = -(Math.max(0, seconds - firstStageDrop) ** 2) * 2;
    secondStage.visible = seconds < secondStageDrop + 15;
    secondStage.position.y = -(Math.max(0, seconds - secondStageDrop) ** 2) * 2;
    centaur.visible = seconds < probeRelease + 21;
    centaur.position.y = -Math.max(0, seconds - probeRelease) * 2;
    const shroudTime = Math.max(0, seconds - shroudDrop);
    shroud.visible = shroudTime < 14;
    for (const [index, half] of shroud.children.entries()) {
      const sign = index ? 1 : -1;
      half.position.set(0, -(shroudTime ** 2), sign * shroudTime * 2.7);
      half.rotation.x = sign * shroudTime * .25;
    }
    const boosterTime = Math.max(0, seconds - boosterDrop);
    for (const { side, booster, flame } of boosters) {
      booster.visible = boosterTime < 15;
      booster.position.set(side * (3.17 + boosterTime * 2.1), -(boosterTime ** 2) * 1.4, 0);
      booster.rotation.z = side * boosterTime * -.085;
      flame.visible = seconds > 0 && seconds < boosterDrop - 4;
      flame.scale.y = 1 + .15 * Math.sin(seconds * 32 + side);
    }
    core.visible = seconds >= coreIgnition && seconds < firstStageDrop;
    upper.visible = seconds >= firstStageDrop && seconds < secondStageCutoff;
    centaurFlame.visible = seconds >= firstCentaurBurn && seconds < parkingOrbit ||
      seconds >= secondCentaurBurn && seconds < centaurCutoff;
    probe.visible = seconds >= shroudDrop;
    probe.position.y = 41.6 + clamp((seconds - probeRelease) * 2.5, 0, 36);
    probeFlame.visible = seconds >= departureBurn && seconds < injection;
    smoke.visible = seconds > 0 && seconds < 30;
    if (smoke.visible) {
      for (const [i, cloud] of smoke.children.entries()) {
        const age = seconds - i * .16;
        cloud.visible = age >= 0;
        if (age < 0) continue;
        const a = i * 2.4;
        const range = age * (3 + i % 7 * .72);
        cloud.position.set(Math.cos(a) * range - downrange, -height + Math.min(24, age * .7),
          Math.sin(a) * range + Math.max(0, age - 1) * 1.5);
        cloud.scale.setScalar(4 + age * (2.1 + i % 4 * .32));
        cloud.material.opacity = clamp((1 - age / 30) * .65, 0, .65);
      }
    }
    const subject = seconds >= probeRelease ? probe.position.y : seconds >= secondStageDrop ? 37 : 24;
    aim.copy(direction).multiplyScalar(subject);
    const released = smoothstep(seconds, probeRelease, probeRelease + 14);
    const radius = lerp(105, 17, released);
    camera.position.copy(aim).add(new THREE.Vector3(-radius * .52 + look.x * radius * .45,
      radius * (.12 + look.y * .28), radius * .9));
    camera.far = 17000000;
    camera.near = .12;
    camera.up.copy(up);
    camera.lookAt(aim);
  }

  return { scene, update, direction, aim };
}
