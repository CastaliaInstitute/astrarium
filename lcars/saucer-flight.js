import * as THREE from './vendor/three.module.js';
import { createAluminumSaucer, createSaucerCockpit, hullLengthScale } from './models/aluminum-saucer.js?v=257';

const get = id => document.getElementById(id);
const canvas = get('flight');
const throttle = get('throttle');
const phase = get('phase');
const steering = [...document.querySelectorAll('[data-steer]')];
const keys = new Set();
const touch = new Map();
const keyActions = new Map([
  ['ArrowLeft', 'left'], ['ArrowRight', 'right'], ['ArrowUp', 'up'], ['ArrowDown', 'down'],
  ['KeyW', 'thrust'], ['KeyS', 'reduce'], ['Space', 'brake']
]);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;
const radius = 24;
const surface = radius + .16;
const home = V(0, surface, 0);
const craftScale = .11;
const position = home.clone();
const velocity = V(0, 0, 0);
const heading = V(1, 0, 0);
const up = V(0, 1, 0);
const right = V(0, 0, 1);
const normal = up.clone();
const padDirection = up.clone();
const padApproach = home.clone().addScaledVector(padDirection, .60);
const orientation = new THREE.Matrix4();
const look = new THREE.Vector3();
const desired = new THREE.Vector3();
const targetVelocity = new THREE.Vector3();
let state = 'parked';
let approach = false;
let cockpit = false;
let thrust = 0;
let renderer;

try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch {
  phase.textContent = 'Flight requires WebGL.';
}

if (renderer) startSimulator();

function startSimulator() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x050812);
  const camera = new THREE.PerspectiveCamera(56, 1, .006, 1800);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  scene.add(new THREE.HemisphereLight(0xd9edff, 0x7488ad, 2.2));
  const sun = new THREE.DirectionalLight(0xffecd3, 3.1);
  sun.position.set(15, 32, 8);
  scene.add(sun);

  const earthMaterial = new THREE.MeshStandardMaterial({ color: 0x547ba2, roughness: 1 });
  const earth = new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 96), earthMaterial);
  scene.add(earth);
  new THREE.TextureLoader().load('./sky/planets/earth.jpg', texture => {
    texture.colorSpace = THREE.SRGBColorSpace;
    earthMaterial.color.set(0xffffff);
    earthMaterial.map = texture;
    earthMaterial.needsUpdate = true;
  });
  earth.rotation.z = .9;

  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(.70, .70, .10, 56),
    new THREE.MeshStandardMaterial({ color: 0x4a5e76, roughness: .72 })
  );
  pad.position.y = surface - .16;
  scene.add(pad);
  const rim = new THREE.Mesh(
    new THREE.RingGeometry(.58, .63, 64), new THREE.MeshBasicMaterial({ color: 0x7cd1e6 })
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = pad.position.y + .052;
  scene.add(rim);

  const stars = new Float32Array(2400 * 3);
  for (let index = 0; index < stars.length; index += 3) {
    const y = Math.random() * 2 - 1;
    const angle = Math.random() * Math.PI * 2;
    const width = Math.sqrt(1 - y * y);
    stars.set([Math.cos(angle) * width * 750, y * 750, Math.sin(angle) * width * 750], index);
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.BufferAttribute(stars, 3));
  scene.add(new THREE.Points(starGeometry, new THREE.PointsMaterial({ color: 0xc5dcff, size: 1.4 })));

  const vehicle = new THREE.Group();
  vehicle.scale.set(craftScale * hullLengthScale, craftScale, craftScale);
  scene.add(vehicle);
  const { ship, setUnderway } = createAluminumSaucer();
  vehicle.add(ship);
  const stairs = ship.getObjectByName('Rear-left boarding stairs');
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const pilotEye = V(.34, .90, -.31);
  const pilotYaw = .23;
  const pilotPitch = -.22;
  let cabinYaw = pilotYaw;
  let cabinPitch = pilotPitch;
  const orbitTarget = V(-.035 / craftScale, .37, 0);
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let orbitYaw = -.14;
  let orbitPitch = .45;
  let boarding;
  let flightOrbit = false;
  const grounded = () => state === 'parked' || state === 'touchdown';
  const canOrbit = () => !cockpit && (grounded() || flightOrbit);

  function orbit(yaw, pitch) {
    orbitYaw += yaw;
    orbitPitch = clamp(orbitPitch + pitch, .12, 1.32);
  }

  function hitStairs(event) {
    const bounds = canvas.getBoundingClientRect();
    pointer.set((event.clientX - bounds.left) / bounds.width * 2 - 1,
      1 - (event.clientY - bounds.top) / bounds.height * 2);
    ray.setFromCamera(pointer, camera);
    return ray.intersectObject(ship, true)[0]?.object.parent === stairs;
  }

  const { cockpit: cabin, display } = createSaucerCockpit();
  cabin.visible = false;
  vehicle.add(cabin);

  const instruments = document.createElement('canvas');
  instruments.width = 912;
  instruments.height = 144;
  const ink = instruments.getContext('2d');
  const displayTexture = new THREE.CanvasTexture(instruments);
  displayTexture.colorSpace = THREE.SRGBColorSpace;
  display.material.map = displayTexture;
  display.material.color.set(0xffffff);
  display.material.toneMapped = false;

  function drawDashboard(altitude, speed) {
    ink.fillStyle = '#09141f';
    ink.fillRect(0, 0, 912, 144);
    for (const [index, label, value] of [
      [0, 'ALTITUDE', altitude], [1, 'SPEED', speed], [2, 'THROTTLE', throttle.value + '%']
    ]) {
      const x = 21 + index * 304;
      ink.fillStyle = '#c0a078';
      ink.font = 'bold 28px monospace';
      ink.fillText(label, x, 42);
      ink.fillStyle = '#ffce85';
      ink.font = 'bold 43px monospace';
      ink.fillText(value, x, 104, 275);
    }
    displayTexture.needsUpdate = true;
  }

  function syncOrbitControl() {
    get('orbit').hidden = grounded() || cockpit;
    get('orbit').setAttribute('aria-pressed', String(flightOrbit));
  }

  get('orbit').onclick = () => {
    flightOrbit = !flightOrbit;
    syncOrbitControl();
  };

  function flightState(next) {
    state = next;
    if (grounded()) flightOrbit = false;
    syncOrbitControl();
    setUnderway(state === 'manual' || state === 'return');
    phase.textContent = cockpit && grounded() ? 'In the cockpit' : {
      parked: 'On the launch pad', manual: 'Manual flight', return: 'Returning to launch pad',
      touchdown: 'Landed away from the pad'
    }[state];
    get('takeoff').disabled = !grounded() || !!boarding;
    get('board').disabled = !grounded() || cockpit || !!boarding;
    if (cockpit) get('cockpit').textContent = grounded() ? 'Exterior view' : 'Chase view';
    get('return').disabled = state !== 'manual';
    throttle.disabled = state !== 'manual';
    for (const button of steering) button.disabled = state !== 'manual';
    if (state !== 'manual') touch.clear();
  }

  function setThrottle(value) {
    thrust = clamp(value, 0, 100);
    throttle.value = Math.round(thrust);
    get('power').value = throttle.value + '%';
  }

  function centerCockpitView() {
    cabinYaw = pilotYaw;
    cabinPitch = pilotPitch;
  }

  get('centerCockpit').onclick = centerCockpitView;
  get('takeoff').onclick = () => {
    normal.copy(position).normalize();
    heading.addScaledVector(normal, -heading.dot(normal)).normalize();
    heading.addScaledVector(normal, .47).normalize();
    velocity.copy(normal).multiplyScalar(.85);
    position.addScaledVector(normal, .02);
    setThrottle(68);
    flightState('manual');
  };
  get('return').onclick = () => {
    approach = false;
    setThrottle(0);
    flightState('return');
  };
  get('reset').onclick = () => {
    if (boarding) {
      boarding = null;
      setCockpit(false);
    }
    position.copy(home);
    heading.set(1, 0, 0);
    velocity.set(0, 0, 0);
    setThrottle(0);
    flightState('parked');
  };
  function setCockpit(inside) {
    cockpit = inside;
    camera.fov = inside ? 74 : 56;
    camera.updateProjectionMatrix();
    const button = get('cockpit');
    button.setAttribute('aria-pressed', String(inside));
    button.textContent = inside ? (grounded() ? 'Exterior view' : 'Chase view') : 'Cockpit view';
    button.disabled = false;
    ship.visible = !inside;
    cabin.visible = inside;
    get('centerCockpit').hidden = !inside;
    if (inside) centerCockpitView();
    syncOrbitControl();
    get('board').disabled = !grounded() || inside;
    if (grounded()) phase.textContent = inside ? 'In the cockpit' :
      (state === 'parked' ? 'On the launch pad' : 'Landed away from the pad');
  }

  function board() {
    if (!grounded() || cockpit || boarding) return;
    if (reduceMotion.matches) {
      setCockpit(true);
      return;
    }
    const start = vehicle.worldToLocal(camera.position.clone());
    boarding = {
      elapsed: 0,
      path: new THREE.CatmullRomCurve3([
        start, V(-1.10, -.25, -2.62), V(-1.10, .66, -1.36),
        V(-1.10, .68, -.72), V(-.72, .76, -.30), pilotEye.clone()
      ]),
      targets: new THREE.CatmullRomCurve3([
        orbitTarget.clone(), V(-1.10, .13, -1.4), V(-1.10, .61, -.30),
        V(.1, .75, 0), V(.65, .80, -.31), pilotEye.clone().add(V(1, pilotPitch, pilotYaw))
      ])
    };
    phase.textContent = 'Boarding saucer…';
    get('takeoff').disabled = true;
    get('board').disabled = true;
    get('cockpit').disabled = true;
    canvas.style.cursor = '';
  }

  get('board').onclick = board;
  get('cockpit').onclick = () => setCockpit(!cockpit);
  throttle.oninput = () => setThrottle(Number(throttle.value));
  get('reset').disabled = false;
  get('cockpit').disabled = false;
  setThrottle(0);
  flightState('parked');

  function steer(yaw, pitch) {
    normal.copy(position).normalize();
    heading.applyAxisAngle(normal, yaw);
    right.crossVectors(heading, normal).normalize();
    const angle = Math.asin(clamp(heading.dot(normal), -1, 1));
    heading.applyAxisAngle(right, clamp(angle + pitch, -1.22, 1.22) - angle).normalize();
  }

  function held(action) {
    return keys.has(action) || [...touch.values()].includes(action);
  }

  window.addEventListener('keydown', event => {
    const action = keyActions.get(event.code);
    if (!action || event.target.matches('input, select, textarea') ||
        (event.code === 'Space' && event.target.closest('button'))) return;
    event.preventDefault();
    keys.add(action);
  });
  window.addEventListener('keyup', event => keys.delete(keyActions.get(event.code)));
  window.addEventListener('blur', () => { keys.clear(); touch.clear(); });
  for (const button of steering) {
    button.addEventListener('pointerdown', event => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      touch.set(event.pointerId, button.dataset.steer);
    });
    button.addEventListener('lostpointercapture', event => touch.delete(event.pointerId));
    button.addEventListener('click', event => {
      if (event.detail !== 0 || state !== 'manual') return;
      const action = button.dataset.steer;
      if (action === 'brake') velocity.multiplyScalar(.72);
      else steer(.12 * (Number(action === 'left') - Number(action === 'right')),
        .12 * (Number(action === 'up') - Number(action === 'down')));
    });
  }
  let drag;
  canvas.addEventListener('pointerdown', event => {
    if (boarding || drag || event.button !== 0 || (state !== 'manual' && !cockpit && !canOrbit())) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  });
  canvas.addEventListener('pointermove', event => {
    if (!drag) {
      canvas.style.cursor = !boarding && canOrbit() ? (grounded() && hitStairs(event) ? 'pointer' : 'grab') : (cockpit ? 'grab' : '');
      return;
    }
    if (drag.id !== event.pointerId || boarding) return;
    const dx = drag.x - event.clientX;
    const dy = drag.y - event.clientY;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    drag.moved = true;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (cockpit) lookAround(dx * .007, dy * .007);
    else if (canOrbit()) orbit(dx * .009, dy * .009);
    else if (state === 'manual') steer(dx * .005, dy * .005);
  });
  canvas.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return;
    const tap = !drag.moved && Math.hypot(drag.x - event.clientX, drag.y - event.clientY) < 6;
    drag = null;
    if (tap && grounded() && !cockpit && hitStairs(event)) board();
  });
  canvas.addEventListener('lostpointercapture', event => {
    if (drag?.id === event.pointerId) drag = null;
  });

  function lookAround(yaw, pitch) {
    cabinYaw += yaw;
    cabinPitch = clamp(cabinPitch + pitch, -1.12, 1.12);
  }

  function updateFlight(dt) {
    normal.copy(position).normalize();
    if (state === 'manual') {
      steer(dt * 1.15 * (Number(held('left')) - Number(held('right'))),
        dt * 1.15 * (Number(held('up')) - Number(held('down'))));
      const thrustChange = Number(held('thrust')) - Number(held('reduce'));
      if (thrustChange) setThrottle(thrust + thrustChange * dt * 90);
      const distance = position.length();
      velocity.addScaledVector(heading, dt * 1.14 * thrust / 100);
      velocity.addScaledVector(normal, -dt * .29 * (radius / distance) ** 2);
      if (held('brake')) velocity.multiplyScalar(Math.exp(-3 * dt));
      velocity.clampLength(0, 4.5);
      position.addScaledVector(velocity, dt);
      if (position.length() <= surface) {
        position.setLength(surface);
        velocity.set(0, 0, 0);
        heading.addScaledVector(normal, -heading.dot(normal)).normalize();
        setThrottle(0);
        flightState(position.distanceTo(home) < .3 ? 'parked' : 'touchdown');
      }
    } else if (state === 'return') {
      // Follow a raised spherical path first, then descend onto the pad.
      if (!approach && position.distanceTo(padApproach) < .22) approach = true;
      if (approach) {
        desired.copy(home);
      } else {
        const safeRadius = Math.max(surface + .60, position.length() - .34);
        desired.copy(normal).lerp(padDirection, .20).setLength(safeRadius);
        if (normal.dot(padDirection) < -.96) desired.set(1, 0, 0).addScaledVector(normal, 4).setLength(safeRadius);
        if (normal.dot(padDirection) > .999) desired.copy(padApproach);
      }
      targetVelocity.subVectors(desired, position).multiplyScalar(1.8).clampLength(0, approach ? 1 : 3.5);
      velocity.lerp(targetVelocity, 1 - Math.exp(-4 * dt));
      position.addScaledVector(velocity, dt);
      if (position.length() < surface) position.setLength(surface);
      look.copy(velocity).addScaledVector(normal, -velocity.dot(normal));
      if (look.lengthSq() > .025) heading.lerp(look.normalize(), 1 - Math.exp(-3 * dt)).normalize();
      if (approach && position.distanceTo(home) < .04) get('reset').click();
    }
  }

  function drawVehicle(dt) {
    normal.copy(position).normalize();
    right.crossVectors(heading, normal).normalize();
    up.crossVectors(right, heading).normalize();
    vehicle.position.copy(position);
    vehicle.quaternion.setFromRotationMatrix(orientation.makeBasis(heading, up, right));

    camera.up.copy(up);
    if (boarding) {
      boarding.elapsed += dt;
      const progress = Math.min(boarding.elapsed / 2.5, 1);
      camera.fov = THREE.MathUtils.lerp(56, 74, THREE.MathUtils.smoothstep(progress, .55, 1));
      camera.updateProjectionMatrix();
      boarding.path.getPoint(progress, camera.position);
      boarding.targets.getPoint(progress, look);
      ship.visible = progress < .50;
      cabin.visible = !ship.visible;
      vehicle.localToWorld(camera.position);
      vehicle.localToWorld(look);
      if (progress === 1) {
        boarding = null;
        setCockpit(true);
        flightState(state);
      }
    } else if (cockpit) {
      camera.position.copy(pilotEye);
      vehicle.localToWorld(camera.position);
      if (grounded()) lookAround(dt * (Number(held('left')) - Number(held('right'))),
        dt * (Number(held('up')) - Number(held('down'))));
      const horizontal = Math.cos(cabinPitch);
      look.copy(pilotEye).add(V(horizontal * Math.cos(cabinYaw), Math.sin(cabinPitch),
        horizontal * Math.sin(cabinYaw)));
      vehicle.localToWorld(look);
    } else if (canOrbit()) {
      if (grounded()) orbit(dt * (Number(held('left')) - Number(held('right'))),
        dt * (Number(held('up')) - Number(held('down'))));
      const distance = 1.13 * Math.max(1, .86 / camera.aspect);
      const horizontal = distance * Math.cos(orbitPitch);
      look.copy(orbitTarget);
      vehicle.localToWorld(look);
      camera.position.copy(look).addScaledVector(heading, -horizontal * Math.cos(orbitYaw))
        .addScaledVector(right, horizontal * Math.sin(orbitYaw))
        .addScaledVector(up, distance * Math.sin(orbitPitch));
    } else {
      const distance = Math.max(1, .86 / camera.aspect);
      camera.position.copy(position).addScaledVector(heading, -1.01 * distance)
        .addScaledVector(up, .41 * distance).addScaledVector(right, -.075);
      look.copy(position).addScaledVector(heading, -.035);
    }
    camera.lookAt(look);
  }

  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  new ResizeObserver(resize).observe(canvas);
  resize();
  let previous = performance.now();
  let nextReadout = 0;
  renderer.setAnimationLoop(now => {
    const dt = clamp((now - previous) / 1000, 0, .04);
    previous = now;
    updateFlight(dt);
    drawVehicle(dt);
    renderer.render(scene, camera);
    if (now >= nextReadout) {
      const altitude = Math.max(0, (position.length() - surface) * 5).toFixed(2) + ' km';
      const speed = (velocity.length() * 5).toFixed(2) + ' km/s';
      get('altitude').textContent = altitude;
      get('speed').textContent = speed;
      if (cabin.visible) drawDashboard(altitude, speed);
      get('range').textContent = (position.distanceTo(home) * 5).toFixed(2) + ' km';
      nextReadout = now + 100;
    }
  });
}
