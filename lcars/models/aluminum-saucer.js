import * as THREE from '../vendor/three.module.js';

// Local axes: +X is forward, +Y is up.
export function createAluminumSaucer() {
  const ship = new THREE.Group();
  ship.name = 'Aluminum saucer';

  const aluminum = new THREE.MeshStandardMaterial({ color: 0xced5dc, metalness: .83, roughness: .31 });
  const belly = new THREE.MeshStandardMaterial({ color: 0x313c50, metalness: .63, roughness: .45 });
  const gasket = new THREE.MeshStandardMaterial({ color: 0x293c47, roughness: .72 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x128f96, metalness: .19, roughness: .22, clearcoat: .9, emissive: 0x104449, emissiveIntensity: .38
  });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xffefab, emissive: 0xffce51, emissiveIntensity: 1.25 });
  const turbine = new THREE.MeshStandardMaterial({ color: 0x327489, emissive: 0x46cfff, emissiveIntensity: .2 });
  const sphere = new THREE.SphereGeometry(1, 48, 24);

  function add(geometry, material, position, scale) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    if (scale) mesh.scale.set(...scale);
    ship.add(mesh);
    return mesh;
  }

  add(sphere, belly, [.16, -.17, 0], [2.03, .56, 1.20]);
  add(sphere, aluminum, [.18, .03, 0], [2.23, .54, 1.33]);
  const seam = add(new THREE.TorusGeometry(1, .013, 8, 96), gasket, [.18, -.09, 0], [2.17, 1.29, 1]);
  seam.rotation.x = Math.PI / 2;

  // Trim the ellipsoidal canopy glazing into a windshield and two side windows.
  // The uncovered bands of the underlying dome form the roof and mullions.
  add(sphere, aluminum, [-.04, .22, 0], [1.68, 1.28, 1.16]);
  function windowPatch(from, to, bottom, top) {
    const geometry = new THREE.SphereGeometry(1, 48, 24, from, to - from, bottom, top - bottom);
    add(geometry, glass, [-.04, .22, 0], [1.697, 1.294, 1.175]);
  }
  windowPatch(1.92, 4.36, .59, 1.41);
  windowPatch(.75, 1.81, .69, 1.39);
  windowPatch(4.47, 5.53, .69, 1.39);

  for (const side of [-1, 1]) {
    const z = side * .65;
    const bezel = add(sphere, belly, [1.97, .25, z], [.12, .214, .238]);
    const light = add(sphere, lamp, [2.045, .284, z + side * .028], [.085, .165, .18]);
    bezel.rotation.set(0, -side * .38, .50);
    light.rotation.copy(bezel.rotation);
  }

  const intakeRim = new THREE.TorusGeometry(.277, .030, 10, 40);
  const blade = new THREE.BoxGeometry(.024, .102, .025);
  for (const side of [-1, 1]) {
    const z = side * 1.26;
    const pod = new THREE.Group();
    pod.name = side === -1 ? 'Port engine' : 'Starboard engine';
    pod.position.set(-2.30, .19, z);
    ship.add(pod);

    function podPart(geometry, material, position, scale) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(...position);
      if (scale) mesh.scale.set(...scale);
      pod.add(mesh);
      return mesh;
    }

    add(sphere, aluminum, [-1.82, .09, side * .73], [.54, .21, .70]).rotation.y = side * .28;
    podPart(sphere, aluminum, [0, 0, 0], [.65, .39, .40]);
    podPart(sphere, aluminum, [-.22, .54, 0], [.17, .57, .12]).rotation.z = .40;
    podPart(sphere, belly, [.505, 0, 0], [.135, .301, .301]);
    podPart(intakeRim, aluminum, [.596, 0, 0]).rotation.y = Math.PI / 2;
    podPart(sphere, turbine, [.585, 0, 0], [.058, .247, .247]).name = 'Turbine';
    podPart(sphere, aluminum, [.639, 0, 0], [.046, .081, .081]);
    for (let index = 0; index < 12; index++) {
      const angle = index * Math.PI / 6;
      podPart(blade, aluminum, [.632, .169 * Math.cos(angle), .169 * Math.sin(angle)]).rotation.x = angle + .44;
    }
  }

  add(sphere, aluminum, [-.40, 1.44, 0], [.29, .19, .21]);
  add(sphere, aluminum, [-.52, 1.67, 0], [.07, .29, .065]).rotation.z = .34;
  add(sphere, aluminum, [-.61, 1.93, 0], [.105, .105, .105]);

  const boarding = new THREE.Group();
  boarding.name = 'Rear-left boarding stairs';
  ship.add(boarding);
  const stairX = -1.10;
  const sillY = .13;
  const sillZ = -1.10;
  const hatch = add(new THREE.BoxGeometry(.53, .70, .10), aluminum, [stairX, sillY + .35, sillZ + .12]);
  hatch.name = 'Rear-left boarding hatch';
  hatch.rotation.y = .28;
  const doorway = add(new THREE.BoxGeometry(.43, .61, .02), gasket, [stairX, sillY + .34, sillZ + .065]);
  doorway.rotation.copy(hatch.rotation);

  function stairPart(geometry, material, position) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    boarding.add(mesh);
    return mesh;
  }

  stairPart(new THREE.BoxGeometry(.57, .07, .30), aluminum, [stairX, sillY - .035, sillZ - .13]);
  const tread = new THREE.BoxGeometry(.55, .055, .18);
  const stepCount = 6;
  for (let step = 0; step < stepCount; step++) {
    stairPart(tread, aluminum, [stairX, sillY - .16 * (step + 1), sillZ - .34 - .17 * step]);
  }

  function railBetween(start, end) {
    const bottom = new THREE.Vector3(...start);
    const top = new THREE.Vector3(...end);
    const axis = top.clone().sub(bottom);
    const center = bottom.addScaledVector(axis, .5);
    const rail = stairPart(new THREE.CylinderGeometry(.018, .018, axis.length(), 10), aluminum, center.toArray());
    rail.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize());
  }

  for (const side of [-1, 1]) {
    const x = stairX + side * .26;
    const topZ = sillZ - .26;
    const bottomZ = sillZ - 1.19;
    const bottomY = sillY - .96;
    railBetween([x, sillY - .09, topZ], [x, bottomY - .03, bottomZ]);
    railBetween([x, sillY, topZ], [x, sillY + .45, topZ]);
    railBetween([x, bottomY, bottomZ], [x, bottomY + .45, bottomZ]);
    railBetween([x, sillY + .45, topZ], [x, bottomY + .45, bottomZ]);
  }

  return {
    ship,
    setUnderway(underway) {
      turbine.emissiveIntensity = underway ? 1.7 : .2;
      boarding.visible = !underway;
      doorway.visible = !underway;
    }
  };
}

// Interior scene units are feet. +X points toward the windshield.
export function createSaucerInterior() {
  const cabin = new THREE.Group();
  cabin.name = 'Saucer cabin';
  const length = 35;
  const width = 20;
  const wallHeight = 8;
  const floor = new THREE.MeshStandardMaterial({ color: 0x475363, roughness: .77 });
  const aluminum = new THREE.MeshStandardMaterial({ color: 0xa9b6c1, metalness: .62, roughness: .38 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x35465b, roughness: .55 });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x227984, emissive: 0x1d6671, emissiveIntensity: .58, metalness: .39, roughness: .25
  });

  function box(name, material, size, position) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.name = name;
    mesh.position.set(...position);
    cabin.add(mesh);
  }

  box('35 × 20 ft clear floor', floor, [length, .35, width], [0, -.175, 0]);

  // The inner wall faces align with the floor edges. Keep the cabin
  // open above the wall tops for the cutaway view.
  for (const side of [-1, 1]) {
    const z = side * (width / 2 + .15);
    if (side === -1) {
      // The rear-left opening connects to the exterior boarding stairs.
      box('Rear sidewall', aluminum, [4, wallHeight, .3], [-15.5, wallHeight / 2, z]);
      box('Sidewall', aluminum, [26.5, wallHeight, .3], [4.25, wallHeight / 2, z]);
      box('Boarding hatch header', aluminum, [4.5, 1.3, .3], [-11.25, 7.35, z]);
      box('Boarding threshold', trim, [4.5, .10, .48], [-11.25, .05, z]);
    } else {
      box('Sidewall', aluminum, [length, wallHeight, .3], [0, wallHeight / 2, z]);
    }
    for (const x of side === -1 ? [0, 10.5] : [-10.5, 0, 10.5]) {
      box('Side window', glass, [8.8, 3.8, .05], [x, 5.4, side * (width / 2 - .025)]);
    }
  }
  box('Windshield frame', aluminum, [.3, wallHeight, width + .6], [length / 2 + .15, wallHeight / 2, 0]);
  box('Windshield', glass, [.05, 4.1, 17.5], [length / 2 - .025, 5.5, 0]);
  box('Cockpit console', trim, [2.4, 2.9, 13], [15.7, 1.45, 0]);
  box('Aft bulkhead', aluminum, [.3, wallHeight, width + .6], [-length / 2 - .15, wallHeight / 2, 0]);

  return cabin;
}
