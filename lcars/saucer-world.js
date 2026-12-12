import * as THREE from './vendor/three.module.js';
import { bindCameraViews, setWindowCamera, syncProjection } from './saucer-projection.js?v=280';
import { bindSaucerPaint } from './saucer-paint.js?v=274';
import { createAluminumSaucer, createSaucerCockpit, hullLengthScale, hullMetresPerUnit, wheelClearance } from './models/aluminum-saucer.js?v=274';
import { galacticPosition, resolveCourse } from './saucer-destinations.js?v=267';
import { createDaylight } from './saucer-daylight.js?v=268';

const $ = id => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const radians = Math.PI / 180;
const earthRadius = 6371000;
const clamp = THREE.MathUtils.clamp;
const wrap = THREE.MathUtils.euclideanModulo;
const mix = THREE.MathUtils.lerp;

function globePoint(lat, lon) {
  return V(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
}

function coordinates(normal) {
  return [Math.asin(clamp(normal.y, -1, 1)), Math.atan2(normal.z, normal.x)];
}

function eastAt(lon) {
  return V(-Math.sin(lon), 0, Math.cos(lon));
}

function makeRelief(buffer) {
  const width = 1440, height = 720;
  if (buffer.byteLength !== width * height * 2) throw new Error('Global relief grid has the wrong size.');
  const elevations = new DataView(buffer);
  const sample = (x, z) => elevations.getInt16((clamp(z, 0, height - 1) * width + wrap(x, width)) * 2, true);
  return (lat, lon) => {
    const u = lon / radians * 4 + width / 2 - .5;
    const v = (90 - lat / radians) * 4 - .5;
    const x = Math.floor(u), z = Math.floor(v);
    return mix(mix(sample(x, z), sample(x + 1, z), u - x),
      mix(sample(x, z + 1), sample(x + 1, z + 1), u - x), v - z);
  };
}

async function start() {
  const route = new URLSearchParams(location.search);
  const projectionMode = route.has('projection');
  document.documentElement.classList.toggle('projected-flight', projectionMode);
  const response = await fetch('./earth-landing/noaa-global-relief.i16');
  if (!response.ok) throw new Error('Global relief could not be loaded.');
  const elevation = makeRelief(await response.arrayBuffer());
  const canvas = $('view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, projectionMode ? 1 : 1.6));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const earth = new THREE.Scene(), space = new THREE.Scene();
  const airColor = new THREE.Color(0x90b9e0);
  earth.background = airColor;
  earth.fog = new THREE.FogExp2(airColor, .000011);
  space.background = new THREE.Color(0x02050d);
  const camera = new THREE.PerspectiveCamera(54, 1, .22, 400000);
  const { cockpit: cabin } = createSaucerCockpit();
  const cameraAim = V();
  let cameraView = 'follow';
  const chooseCamera = bindCameraViews($('cameraView'), route.get('projection') || 'follow', view => {
    cameraView = view;
    camera.fov = view === 'follow' ? 54 : 74;
    camera.updateProjectionMatrix();
  });
  if (projectionMode) {
    window.addEventListener('message', event => {
      if (event.source === parent && event.origin === location.origin) chooseCamera(event.data?.camera);
    });
    parent.postMessage({ flightCameraReady: true }, location.origin);
  }
  const { ship, setUnderway, updateLandingGear, setPaint } = createAluminumSaucer();
  bindSaucerPaint($('saucerPaint'), setPaint);
  ship.scale.set(hullLengthScale * hullMetresPerUnit, hullMetresPerUnit, hullMetresPerUnit);
  const landingClearance = wheelClearance * hullMetresPerUnit;
  ship.traverse(part => { if (part.isMesh && !part.isInstancedMesh) part.castShadow = true; });
  earth.add(ship, cabin);
  const skyLight = new THREE.HemisphereLight(0xeaf5ff, 0x647784, 1.65);
  const earthSun = new THREE.DirectionalLight(0xffeac4, 2.4);
  earthSun.shadow.mapSize.set(768, 768);
  Object.assign(earthSun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 250 });
  earthSun.shadow.normalBias = .15;
  earth.add(skyLight, earthSun, earthSun.target);
  const daylight = createDaylight({ scene: earth, sun: earthSun, ambient: skyLight, status: $('daylightStatus'),
    time: $('daylightTime'), live: $('daylightLive'), fogBaseDensity: .000011 });
  space.add(new THREE.HemisphereLight(0xeaf5ff, 0x647784, 2.3));
  const spaceSun = new THREE.DirectionalLight(0xffeac4, 2.4);
  spaceSun.position.set(120, 260, 160);
  space.add(spaceSun);

  const terrainSize = 190000;
  const geometry = new THREE.PlaneGeometry(terrainSize, terrainSize, 128, 128).rotateX(-Math.PI / 2);
  const vertices = geometry.attributes.position;
  const colors = new THREE.BufferAttribute(new Float32Array(vertices.count * 3), 3);
  geometry.setAttribute('color', colors);
  const terrain = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  terrain.frustumCulled = false;
  terrain.receiveShadow = true;
  earth.add(terrain);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(terrainSize, terrainSize).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x295c80, roughness: .4, metalness: .16, side: THREE.DoubleSide }));
  earth.add(sea);
  const landLow = new THREE.Color(0x536c3e), landHigh = new THREE.Color(0xb8b4a2);
  const seabed = new THREE.Color(0x22474a), sand = new THREE.Color(0x909079);
  const tint = new THREE.Color();
  const outward = V(), forward = V(), east = V(), south = V(), anchor = V(), at = V(), axis = V();
  const sight = V();
  let latitude, longitude, altitude, courseDistance = 0;
  let pitch = 0, bank = 0, speed = 0, vertical = 0;
  let isFlying = false, levelHold = true, medium = 'air';
  let domain = 'earth', running = false, oceanMode = false;
  let earthReturn;
  let course, courseTarget, courseLength = 0, following = false, arrived = false;
  const steerTo = V(), turnAxis = V(), samplePoint = V();
  const coursePoint = new THREE.Points(new THREE.BufferGeometry().setFromPoints([V()]),
    new THREE.PointsMaterial({ color: 0xfed08a, size: 6, sizeAttenuation: false }));
  coursePoint.visible = false;
  space.add(coursePoint);
  const galactic = V(26000, 0, 0);
  let galacticYaw = 0, galacticPitch = 0;
  const actions = new Set();
  const keys = { ArrowLeft:'left', ArrowRight:'right', ArrowUp:'up', ArrowDown:'down' };

  function buildGalaxy() {
    const points = [];
    let seed = 1842;
    const random = () => { seed = (Math.imul(seed,1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < 18000; i++) {
      const r = 50000 * random() ** 1.65;
      const a = (i % 4) * Math.PI / 2 + Math.log((3200 + r) / 29200) * 1.95 + (random() - .5) * .78;
      points.push(r * Math.cos(a), (random() - .5) * (r < 7000 ? 3800 : 1150), r * Math.sin(a));
    }
    const stars = new THREE.BufferGeometry();
    stars.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    space.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: 0xb4c9ff, size: 1.7, sizeAttenuation: false })));
    const solar = new THREE.Points(new THREE.BufferGeometry().setFromPoints([V(26000, 0, 0)]),
      new THREE.PointsMaterial({ color: 0xffd074, size: 5, sizeAttenuation: false }));
    space.add(solar);
  }

  function rebase() {
    anchor.copy(outward);
    east.copy(eastAt(longitude));
    south.crossVectors(east, anchor).negate();
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i), z = vertices.getZ(i);
      at.copy(anchor).addScaledVector(east, x / earthRadius).addScaledVector(south, z / earthRadius).normalize();
      const [lat, lon] = coordinates(at);
      const metres = elevation(lat, lon);
      vertices.setY(i, metres - (x * x + z * z) / (2 * earthRadius));
      if (metres < 0) tint.copy(sand).lerp(seabed, clamp(-metres / 3500, 0, 1));
      else tint.copy(landLow).lerp(landHigh, clamp(metres / 3300, 0, 1));
      colors.setXYZ(i, tint.r, tint.g, tint.b);
    }
    vertices.needsUpdate = colors.needsUpdate = true;
    geometry.computeVertexNormals();
  }

  function activateEarth(lat, lon, bearing = 180) {
    latitude = clamp(lat * radians, -Math.PI / 2, Math.PI / 2);
    longitude = wrap(lon + 180, 360) * radians - Math.PI;
    outward.copy(globePoint(latitude, longitude));
    forward.crossVectors(outward, eastAt(longitude)).normalize();
    forward.applyAxisAngle(outward, (bearing - 180) * radians);
    altitude = Math.max(elevation(latitude, longitude), 0) + landingClearance;
    isFlying = false;
    daylight.refresh();
    following = arrived = false;
    medium = 'air';
    speed = vertical = pitch = bank = courseDistance = 0;
    $('latitude').value = lat;
    $('longitude').value = lon;
    $('power').value = 55;
    setUnderway(false);
    updateLandingGear(true);
    rebase();
    sync();
  }

  function updateCourseDisplay() {
    if (!course) return;
    const onCourseDomain = (course.type === 'earth') === (domain === 'earth');
    $('followCourse').hidden = !onCourseDomain || arrived;
    $('followCourse').textContent = following ? 'Cancel course hold' : 'Follow course';
    const range = !onCourseDomain ? '' : course.type === 'earth' ?
      ` · ${Math.round(outward.angleTo(courseTarget) * earthRadius / 1000).toLocaleString()} km` :
      ` · ${Math.round(galactic.distanceTo(courseTarget)).toLocaleString()} ly`;
    $('plottedCourse').textContent = arrived ? 'Destination reached · ' + course.name :
      (following ? 'Following course · ' : 'Course set · ') + course.name + range;
  }

  function configureCourse(target) {
    course = target;
    arrived = following = false;
    if (target.type === 'earth') {
      courseTarget = globePoint(target.latitude * radians, target.longitude * radians);
    } else {
      domain = 'space';
      switchShip();
      courseTarget = galacticPosition(target);
      coursePoint.position.copy(courseTarget);
      coursePoint.visible = true;
    }
    updateCourseDisplay();
    sync();
  }

  $('followCourse').onclick = () => {
    if (!course || arrived) return;
    following = !following;
    if (following) {
      if (domain === 'earth') {
        levelHold = true;
        $('hold').setAttribute('aria-pressed', 'true');
        $('power').value = Math.max(65, Number($('power').value));
        if (!isFlying) $('start').click();
      } else {
        running = true;
        courseLength = galactic.distanceTo(courseTarget);
      }
    } else if (domain === 'space') running = false;
    sync();
  };

  function finishCourse() {
    following = false;
    arrived = true;
    if (domain === 'space') running = false;
    sync();
  }

  function sync() {
    const onEarth = domain === 'earth';
    $('flightMode').value = onEarth ? (oceanMode || medium === 'water' ? 'ocean' : 'earth') : 'galaxy';
    $('earthControls').hidden = $('timeLabel').hidden = $('hold').hidden = !onEarth;
    $('spaceControls').hidden = onEarth;
    $('worldDaylight').hidden = !onEarth;
    $('start').textContent = onEarth ? (isFlying ? 'Cut throttle' : 'Blastoff') : (running ? 'Stop warp' : 'Engage warp');
    updateThrottleReadout();
    $('status').textContent = onEarth ? (isFlying ? (medium === 'water' ? 'Submerged' : 'Earth flight') : 'Ready at selected coordinates') : 'Galactic free flight';
    updateCourseDisplay();
  }

  function bearingDegrees() {
    const localEast = eastAt(longitude);
    const localNorth = V().crossVectors(localEast, outward);
    return wrap(Math.atan2(forward.dot(localEast), forward.dot(localNorth)) / radians, 360);
  }

  function openOcean() {
    if (!oceanMode && medium !== 'water') {
      earthReturn = [latitude / radians, longitude / radians, bearingDegrees()];
    }
    oceanMode = true;
    domain = 'earth';
    switchShip();
    activateEarth(0, -150);
  }

  $('flightMode').onchange = event => {
    const mode = event.currentTarget.value;
    if (mode === 'local') {
      if (isFlying || elevation(latitude, longitude) < 0) {
        sync();
        $('status').textContent = 'Land on solid ground before opening local flight and roads.';
        return;
      }
      const params = new URLSearchParams({
        v: 281, fromLat: (latitude / radians).toFixed(6), fromLon: (longitude / radians).toFixed(6),
        bearing: bearingDegrees().toFixed(2)
      });
      location.href = './saucer-flight.html?' + params;
      return;
    }
    if (mode === 'ocean') {
      if (oceanMode || medium === 'water') {
        domain = 'earth';
        following = false;
        switchShip();
        sync();
      } else openOcean();
      return;
    }
    domain = mode === 'galaxy' ? 'space' : 'earth';
    following = false;
    switchShip();
    if (mode === 'earth' && (oceanMode || medium === 'water')) {
      const site = oceanMode && earthReturn
        ? earthReturn : [latitude / radians, longitude / radians, bearingDegrees()];
      oceanMode = false;
      activateEarth(...site);
    } else sync();
  };
  function switchShip() {
    (domain === 'earth' ? earth : space).add(ship, cabin);
    const scale = domain === 'earth' ? hullMetresPerUnit : 18;
    ship.scale.set(scale * hullLengthScale, scale, scale);
    setUnderway(domain === 'space' || isFlying);
  }

  $('earthForm').onsubmit = event => {
    event.preventDefault();
    oceanMode = false;
    activateEarth($('latitude').valueAsNumber, $('longitude').valueAsNumber);
  };
  $('ocean').onclick = openOcean;
  $('spaceForm').onsubmit = event => {
    event.preventDefault();
    galactic.set($('gx').valueAsNumber, $('gy').valueAsNumber, $('gz').valueAsNumber);
  };
  $('solar').onclick = () => {
    galactic.set(26000, 0, 0);
    $('gx').value = 26000;
    $('gy').value = $('gz').value = 0;
  };
  $('hold').onclick = event => {
    levelHold = !levelHold;
    event.currentTarget.setAttribute('aria-pressed', String(levelHold));
  };
  function updateThrottleReadout() {
    $('throttleValue').value = $('power').value + '%';
  }

  $('power').addEventListener('input', updateThrottleReadout);
  $('start').onclick = () => {
    if (domain === 'space') {
      running = !running;
      if (!running) following = false;
    } else if (isFlying) {
      following = false;
      $('power').value = 0;
    } else {
      isFlying = true;
      speed = 48;
      vertical = 5;
      altitude += 1;
      if (+$('power').value < 32) $('power').value = 55;
      setUnderway(true);
    }
    sync();
  };

  function setAction(action, held) {
    if (held) {
      actions.add(action);
      if (following) {
        following = false;
        sync();
      }
    }
    else actions.delete(action);
  }
  for (const button of document.querySelectorAll('[data-flight]')) {
    button.onpointerdown = event => {
      button.setPointerCapture(event.pointerId);
      setAction(button.dataset.flight, true);
    };
    button.onlostpointercapture = () => setAction(button.dataset.flight, false);
  }
  window.addEventListener('keydown', event => {
    const action = keys[event.code];
    if (!action || event.target.matches('input, select')) return;
    event.preventDefault();
    setAction(action, true);
  });
  window.addEventListener('keyup', event => setAction(keys[event.code], false));
  window.addEventListener('blur', () => actions.clear());
  const demand = (plus, minus) => Number(actions.has(plus)) - Number(actions.has(minus));

  function advanceEarth(dt) {
    if (!isFlying) return;
    const underwater = medium === 'water';
    let pitchInput = demand('up', 'down');
    let turn = demand('right', 'left');
    if (following) {
      const remaining = outward.angleTo(courseTarget) * earthRadius;
      if (remaining < 850) {
        finishCourse();
      } else {
        steerTo.copy(courseTarget).addScaledVector(outward, -courseTarget.dot(outward));
        if (steerTo.lengthSq() < 1e-12) steerTo.copy(forward);
        steerTo.normalize();
        turnAxis.crossVectors(forward, steerTo);
        turn = clamp(Math.atan2(turnAxis.dot(outward), forward.dot(steerTo)) * 2, -1, 1);
        let highest = Math.max(0, elevation(latitude, longitude));
        turnAxis.crossVectors(outward, steerTo).normalize();
        for (const ahead of [600, 2000, 6000, 12000]) {
          samplePoint.copy(outward).applyAxisAngle(turnAxis, Math.min(ahead, remaining) / earthRadius);
          highest = Math.max(highest, elevation(...coordinates(samplePoint)));
        }
        pitchInput = clamp((highest + 800 - altitude) / 700, -.6, 1);
      }
    }
    const power = Number($('power').value) / 100;
    const attitude = pitchInput ? .33 * pitchInput : levelHold ? 0 : pitch;
    pitch = mix(pitch, attitude, 1 - Math.exp(-2.2 * dt));
    bank = mix(bank, turn * (underwater ? .19 : .49), 1 - Math.exp(-2.4 * dt));
    speed = mix(speed, power * (underwater ? 24 : 175), 1 - Math.exp(-(underwater ? .42 : .23) * dt));
    const stall = underwater ? 0 : Math.max(0, 38 - speed) * .43;
    vertical = mix(vertical, Math.sin(pitch) * speed - stall, 1 - Math.exp(-1.8 * dt));
    forward.applyAxisAngle(outward, turn * (underwater ? .45 : .30) * dt);
    axis.crossVectors(outward, forward).normalize();
    const distance = speed * Math.cos(pitch) * dt;
    outward.applyAxisAngle(axis, distance / earthRadius).normalize();
    forward.applyAxisAngle(axis, distance / earthRadius).normalize();
    [latitude, longitude] = coordinates(outward);
    courseDistance += distance;
    altitude += vertical * dt;
    const floor = elevation(latitude, longitude);
    if (altitude < floor + landingClearance) {
      altitude = floor + landingClearance;
      vertical = 0;
      if (floor >= -3) {
        speed = 0;
        isFlying = false;
        following = false;
        setUnderway(false);
        sync();
      }
    }
    const belowSea = floor < -4 && altitude < 0;
    const wasBelowSea = medium === 'water';
    if (belowSea !== wasBelowSea) {
      medium = belowSea ? 'water' : 'air';
      if (belowSea) speed = Math.min(speed, 24);
      sync();
    }
    if (anchor.distanceTo(outward) * earthRadius > 14000) rebase();
  }

  function earthView(dt) {
    const x = outward.dot(east) * earthRadius, z = outward.dot(south) * earthRadius;
    const y = altitude - (x * x + z * z) / (2 * earthRadius);
    ship.position.set(x, y, z);
    const floor = elevation(latitude, longitude);
    const landing = floor >= -3 && medium === 'air' && vertical < -.5 &&
      altitude - floor - landingClearance < 35;
    updateLandingGear(!isFlying || landing, dt);
    sight.set(forward.dot(east), Math.sin(pitch), forward.dot(south)).normalize();
    setAttitude(sight, bank);
    camera.position.copy(ship.position).addScaledVector(sight, -56).add(V(0, 20, -10));
    sea.position.y = y - altitude;
    const submerged = medium === 'water';
    if (submerged) camera.position.y = Math.min(camera.position.y, sea.position.y - 2);
    drawCabinCamera();
  }

  function setAttitude(direction, roll) {
    const lateral = axis.crossVectors(direction, V(0,1,0)).normalize();
    const top = at.crossVectors(lateral, direction).normalize();
    ship.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(direction, top, lateral));
    ship.rotateX(roll);
  }

  function drawCabinCamera() {
    cabin.visible = cameraView !== 'follow';
    ship.visible = !cabin.visible;
    camera.up.set(0, 1, 0);
    if (cabin.visible) {
      cabin.position.copy(ship.position);
      cabin.quaternion.copy(ship.quaternion);
      cabin.scale.copy(ship.scale);
      setWindowCamera(camera, cabin, cameraView, cameraAim);
    } else cameraAim.copy(ship.position);
    camera.lookAt(cameraAim);
  }

  function advanceSpace(dt) {
    galacticYaw += demand('right', 'left') * dt;
    galacticPitch = clamp(galacticPitch + demand('up', 'down') * dt, -1.45, 1.45);
    sight.set(Math.cos(galacticPitch) * Math.cos(galacticYaw), Math.sin(galacticPitch),
      Math.cos(galacticPitch) * Math.sin(galacticYaw));
    if (!projectionMode && running && following) {
      steerTo.subVectors(courseTarget, galactic);
      const remaining = steerTo.length();
      const warp = Math.max(.1, courseLength / 32) * (Number($('power').value) / 55);
      if (remaining <= Math.max(.03, warp * dt)) {
        galactic.copy(courseTarget);
        finishCourse();
      } else {
        sight.copy(steerTo).normalize();
        galacticYaw = Math.atan2(sight.z, sight.x);
        galacticPitch = Math.asin(sight.y);
        galactic.addScaledVector(sight, warp * dt);
      }
    } else if (!projectionMode && running) {
      galactic.addScaledVector(sight, Number($('power').value) * 3 * dt);
    }
    ship.position.copy(galactic);
    updateLandingGear(false, dt);
    setAttitude(sight, demand('right','left') * .22);
    camera.position.copy(galactic).addScaledVector(sight, -228).add(V(0, 80, -42));
    drawCabinCamera();
  }

  buildGalaxy();
  const fromLat = route.get('fromLat'), fromLon = route.get('fromLon');
  const bearing = parseFloat(route.get('bearing'));
  if (fromLat !== null && fromLon !== null && Number.isFinite(Number(fromLat)) &&
    Number.isFinite(Number(fromLon))) {
    activateEarth(Number(fromLat), Number(fromLon), Number.isFinite(bearing) ? bearing % 360 : 180);
  } else activateEarth(40.3356, -105.585);
  const transferredAltitude = parseFloat(route.get('msl'));
  if (Number.isFinite(transferredAltitude)) {
    // The coarse global terrain can sit higher than the detailed local terrain.
    altitude = Math.max(altitude + 20, Math.min(transferredAltitude, 100000));
    speed = clamp(parseFloat(route.get('speed')) || 0, 0, 175);
    const power = parseFloat(route.get('power'));
    $('power').value = Number.isFinite(power) ? clamp(power, 0, 100) : 55;
    isFlying = true;
    setUnderway(true);
    updateLandingGear(false);
    sync();
  }
  if (route.get('site') === 'pacific' || route.get('mode') === 'ocean') openOcean();
  if (route.get('mode') === 'galaxy') {
    domain = 'space';
    switchShip();
    sync();
  }
  if (route.has('course')) {
    try {
      const target = await resolveCourse(route);
      if (target) configureCourse(target);
      else $('plottedCourse').textContent = 'Destination unavailable.';
    } catch {
      $('plottedCourse').textContent = 'Destination data unavailable.';
    }
  }
  const publishFlight = syncProjection('world', projectionMode ? snapshot => {
    if (domain !== snapshot.domain) {
      domain = snapshot.domain;
      switchShip();
    }
    if (isFlying !== snapshot.isFlying) {
      isFlying = snapshot.isFlying;
      setUnderway(domain === 'space' || isFlying);
    }
    ({ latitude, longitude, altitude, pitch, bank, vertical, medium, galacticYaw, galacticPitch } = snapshot);
    outward.copy(globePoint(latitude, longitude));
    forward.fromArray(snapshot.forward);
    galactic.fromArray(snapshot.galactic);
    if (anchor.distanceTo(outward) * earthRadius > 14000) rebase();
  } : null);

  new ResizeObserver(() => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
  }).observe(canvas);
  let last = performance.now(), nextDisplay = 0;
  renderer.setAnimationLoop(now => {
    if (projectionMode && now - last < 31) return;
    const dt = clamp((now - last) / 1000, 0, .08);
    last = now;
    if (!projectionMode) publishFlight(now, () => ({
      domain, isFlying, latitude, longitude, altitude, pitch, bank, vertical, medium,
      forward: forward.toArray(), galactic: galactic.toArray(), galacticYaw, galacticPitch
    }));
    if (domain === 'earth') {
      let remaining = projectionMode ? 0 : dt * Number($('time').value);
      while (remaining > 0) {
        const step = Math.min(.045, remaining);
        advanceEarth(step);
        remaining -= step;
      }
      earthView(dt);
      daylight.update(now, latitude / radians, longitude / radians, ship.position, undefined, medium === 'water');
      renderer.render(earth, camera);
    } else {
      advanceSpace(dt);
      renderer.render(space, camera);
    }
    if (now < nextDisplay) return;
    nextDisplay = now + 100;
    updateCourseDisplay();
    if (domain === 'earth') {
      const heightLabel = altitude >= 0 ? `MSL ${Math.round(altitude)} m` : `Depth ${Math.round(-altitude)} m`;
      $('instruments').textContent = `${(latitude / radians).toFixed(4)}°, ${(longitude / radians).toFixed(4)}° · ${heightLabel} · ${Math.round(speed * 3.6)} km/h · ${(courseDistance / 1000).toFixed(1)} km flown`;
    } else {
      $('instruments').textContent = `X ${galactic.x.toFixed(0)} · Y ${galactic.y.toFixed(0)} · Z ${galactic.z.toFixed(0)} ly · ${running ? (following ? (Math.max(.1, courseLength / 32) * (Number($('power').value) / 55)).toFixed(1) : Number($('power').value) * 3) : 0} ly/s`;
    }
  });
}

start().catch(error => {
  $('status').textContent = error.message || 'Global flight could not start.';
  for (const button of document.querySelectorAll('button')) button.disabled = true;
});
