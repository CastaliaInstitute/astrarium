import { createFlightFeed } from './saucer-fpv.js?v=309';
import * as THREE from './vendor/three.module.js';
import { galacticPosition } from './saucer-destinations.js?v=267';
import { solarPosition } from './saucer-daylight.js?v=268';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const bands = [
  { start: 0, end: 28, name: 'Local 3D terrain', unit: 'm', near: 130, far: 3200 },
  { start: 28, end: 54, name: 'Earth', unit: 'km', near: 850, far: 36000 },
  { start: 54, end: 75, name: 'Solar System · schematic', unit: 'AU', near: 2, far: 76 },
  { start: 75, end: 93, name: 'Milky Way · schematic', unit: 'ly', near: 4500, far: 120000 },
  { start: 93, end: 100, name: 'Nearby galaxies · schematic', unit: 'ly', near: 320000, far: 100000000 }
];

function makeEarth() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x071522);
  const material = new THREE.MeshStandardMaterial({ color: 0x3499ad, roughness: 1 });
  const globe = new THREE.Mesh(new THREE.SphereGeometry(6371, 64, 48), material);
  const sunlight = new THREE.DirectionalLight(0xffeed7, 3.2);
  scene.add(globe, sunlight, new THREE.AmbientLight(0x8da8ce, .22));
  new THREE.TextureLoader().load('./sky/planets/earth.jpg', texture => {
    material.map = texture;
    material.color.set(0xffffff);
    texture.colorSpace = THREE.SRGBColorSpace;
    material.needsUpdate = true;
  });
  const pin = new THREE.Mesh(new THREE.SphereGeometry(115, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffc475 }));
  scene.add(pin);
  return { scene, pin, sunlight };
}

function ring(radius, color) {
  const points = Array.from({ length: 96 }, (_, index) => {
    const a = index * 2 * Math.PI / 96;
    return V(radius * Math.cos(a), 0, radius * Math.sin(a));
  });
  return new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color, transparent: true, opacity: .54 }));
}

function makeSolarSystem() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x071522);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(.28, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffca66 }));
  scene.add(sun);
  for (const [distance, size, color] of [
    [.39, .08, 0xafaaa3], [.72, .11, 0xe5aa70], [1, .13, 0x52b8ff], [1.52, .13, 0xd87b58],
    [5.2, .26, 0xdba880], [9.58, .22, 0xd5b583], [19.2, .15, 0x97dedf], [30.05, .15, 0x659dff]
  ]) {
    scene.add(ring(distance, distance === 1 ? 0x58bcff : 0x496581));
    const planet = new THREE.Mesh(new THREE.SphereGeometry(size, 12, 8), new THREE.MeshBasicMaterial({ color }));
    const angle = distance === 1 ? 0 : distance * 2.4;
    planet.position.set(distance * Math.cos(angle), 0, distance * Math.sin(angle));
    scene.add(planet);
  }
  return scene;
}

function makeGalaxy() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x070f20);
  const coordinates = [], colors = [];
  let seed = 418;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const color = new THREE.Color();
  for (let i = 0; i < 10000; i++) {
    const r = random() ** 1.5 * 50000;
    const a = (i % 4) * Math.PI / 2 + Math.log((3200 + r) / 29200) * 1.9 + (random() - .5) * .69;
    const core = r < 6500;
    coordinates.push(r * Math.cos(a), (random() - .5) * (core ? 4100 : 950), r * Math.sin(a));
    color.setHex(core ? 0xffce93 : random() > .35 ? 0x9cbcf8 : 0xe6b4c4);
    color.multiplyScalar(.32 + random() * .63);
    colors.push(color.r, color.g, color.b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(coordinates, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  scene.add(new THREE.Points(geometry, new THREE.PointsMaterial({
    size: 1.5, sizeAttenuation: false, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false
  })));
  const solar = new THREE.Mesh(new THREE.SphereGeometry(1200, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0x54e9e2 }));
  solar.position.set(26000, 0, 0);
  scene.add(solar, ring(26000, 0x38577b));
  return scene;
}

export function createHelm({ renderer, scene, vehicle, ship, cabin, position, velocity, heading, groundHeight,
  canvas, panel, getTime, flightScreen, navScreen, zoom, scaleLabel, onOpen }) {
  const size = [480, 300];
  const fpv = createFlightFeed(renderer, vehicle, [ship, cabin], ...size);
  const flightFeed = fpv.target;
  const navFeed = new THREE.WebGLRenderTarget(...size);
  const mapCamera = new THREE.PerspectiveCamera(44, size[0] / size[1], .1, 300000);
  const focus = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const earth = makeEarth();
  const solar = makeSolarSystem();
  const galaxy = makeGalaxy();
  const courseLine = new THREE.Line(new THREE.BufferGeometry(),
    new THREE.LineBasicMaterial({ color: 0xffc47b }));
  const coursePin = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xffc47b }));
  const courseOrigin = V(26000,0,0);
  let course;
  const flat = new THREE.Camera();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ toneMapped: false }));
  const overlayScene = new THREE.Scene();
  quad.frustumCulled = false;
  overlayScene.add(quad);
  const trailPositions = new Float32Array(240 * 3);
  const trailGeometry = new THREE.BufferGeometry();
  trailGeometry.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3).setUsage(THREE.DynamicDrawUsage));
  trailGeometry.setDrawRange(0, 0);
  const trail = new THREE.Line(trailGeometry, new THREE.LineBasicMaterial({ color: 0x49ffe5, fog: false }));
  const projection = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0,0,0), V(0,0,0)]),
    new THREE.LineDashedMaterial({ color: 0xffcf87, dashSize: 2.5, gapSize: 1.5, fog: false }));
  const marker = new THREE.Mesh(new THREE.SphereGeometry(2.5, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0x5cfcf0, fog: false }));
  const launchMarker = new THREE.Mesh(new THREE.RingGeometry(5, 6, 32),
    new THREE.MeshBasicMaterial({ color: 0xffce87, side: THREE.DoubleSide, fog: false }));
  launchMarker.rotation.x = -Math.PI / 2;
  const mapMarks = new THREE.Group();
  mapMarks.visible = false;
  trail.frustumCulled = projection.frustumCulled = false;
  mapMarks.add(trail, projection, marker, launchMarker);
  scene.add(mapMarks);

  let points = 0;
  let nextFrame = 0, nextFlightFrame = 0;
  let pan = 0;
  let gesture;
  let bandIndex = 0;
  let cameraRange = 130;

  function setZoom(value) {
    zoom.value = THREE.MathUtils.clamp(value, 0, 100);
    const level = Number(zoom.value);
    bandIndex = bands.findLastIndex(band => level >= band.start);
    const band = bands[bandIndex];
    const fraction = (level - band.start) / (band.end - band.start);
    cameraRange = band.near * (band.far / band.near) ** fraction;
    scaleLabel.textContent = `${band.name} · ${Math.round(cameraRange).toLocaleString()} ${band.unit}`;
  }

  function step(direction) {
    const stops = [0, 14, 28, 41, 54, 65, 75, 88, 93, 100];
    const level = Number(zoom.value);
    setZoom(direction > 0 ? stops.find(stop => stop > level) ?? 100 : stops.findLast(stop => stop < level) ?? 0);
  }

  zoom.addEventListener('input', () => setZoom(Number(zoom.value)));
  navScreen.addEventListener('wheel', event => {
    event.preventDefault();
    setZoom(Number(zoom.value) + Math.sign(event.deltaY) * 4);
  }, { passive: false });
  navScreen.addEventListener('pointerdown', event => {
    if (gesture) return;
    navScreen.setPointerCapture(event.pointerId);
    gesture = { id: event.pointerId, x: event.clientX };
  });
  navScreen.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId) return;
    pan += (gesture.x - event.clientX) * .012;
    gesture.x = event.clientX;
  });
  navScreen.addEventListener('lostpointercapture', event => {
    if (gesture?.id === event.pointerId) gesture = null;
  });
  setZoom(0);

  function setSite(site) {
    const lat = THREE.MathUtils.degToRad(site.latitude);
    const lon = THREE.MathUtils.degToRad(site.longitude);
    earth.pin.position.set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon)).multiplyScalar(6460);
    launchMarker.position.y = groundHeight(0, 0) + .35;
    points = 0;
    trailGeometry.setDrawRange(0, 0);
    pan = 0;
    if (course) setCourse(course);
    else setZoom(0);
  }

  function setCourse(target) {
    course = target;
    courseLine.removeFromParent();
    coursePin.removeFromParent();
    if (!course) return;
    if (target.type === 'earth') {
      const lat = THREE.MathUtils.degToRad(target.latitude);
      const lon = THREE.MathUtils.degToRad(target.longitude);
      const start = earth.pin.position.clone().normalize();
      const end = V(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon));
      const rotation = new THREE.Quaternion().setFromUnitVectors(start, end);
      courseLine.geometry.dispose();
      courseLine.geometry = new THREE.BufferGeometry().setFromPoints(Array.from({length: 97}, (_, i) =>
        start.clone().applyQuaternion(new THREE.Quaternion().slerp(rotation, i / 96)).multiplyScalar(6470)));
      coursePin.position.copy(end).multiplyScalar(6500);
      earth.scene.add(courseLine, coursePin);
      setZoom(49);
    } else {
      coursePin.position.copy(galacticPosition(target));
      courseLine.geometry.dispose();
      courseLine.geometry = new THREE.BufferGeometry().setFromPoints([courseOrigin, coursePin.position]);
      galaxy.add(courseLine, coursePin);
      setZoom(target.type === 'galaxy' ? 94 : 75);
    }
  }

  function record() {
    const i = (points - 1) * 3;
    if (points) {
      const gap = Math.hypot(position.x - trailPositions[i], position.y - trailPositions[i + 1],
        position.z - trailPositions[i + 2]);
      if (gap < 2) return;
      if (gap > 100) points = 0;
    }
    if (points === 240) {
      trailPositions.copyWithin(0, 3);
      points--;
    }
    position.toArray(trailPositions, points++ * 3);
    trailGeometry.attributes.position.needsUpdate = true;
    trailGeometry.setDrawRange(0, points);
  }

  function prepareNavigation() {
    let world = scene;
    if (bandIndex === 0) {
      focus.copy(position);
      focus.y = groundHeight(position.x, position.z);
      mapCamera.position.copy(focus).add(V(Math.sin(pan) * cameraRange * .61, cameraRange, Math.cos(pan) * cameraRange * .61));
    } else if (bandIndex === 1) {
      world = earth.scene;
      const sun = solarPosition(getTime(), 0, 0).direction;
      earth.sunlight.position.set(sun.y, -sun.z, -sun.x);
      focus.copy(earth.pin.position).multiplyScalar(Math.max(0, 1 - cameraRange / 19000));
      aim.copy(earth.pin.position).normalize().applyAxisAngle(V(0,1,0), pan);
      mapCamera.position.copy(aim).multiplyScalar(6371 + cameraRange);
    } else {
      world = bandIndex === 2 ? solar : galaxy;
      focus.set(bandIndex === 2 ? .8 : 0, 0, 0);
      let distance = cameraRange;
      if (bandIndex === 4 && course?.type === 'galaxy') {
        focus.copy(courseOrigin).lerp(coursePin.position, .5);
        distance = Math.max(distance, courseOrigin.distanceTo(coursePin.position) * 1.2);
      } else if (bandIndex === 3 && course?.type === 'exoplanet' && cameraRange < 35000) {
        focus.copy(courseOrigin).lerp(coursePin.position, .5);
      }
      mapCamera.position.copy(focus).add(V(Math.sin(pan) * distance * .4, distance, Math.cos(pan) * distance * .4));
    }
    const viewDistance = mapCamera.position.distanceTo(focus);
    coursePin.scale.setScalar(Math.max(bandIndex === 1 ? 140 : 12, viewDistance * .013));
    if (bandIndex === 3 && course?.type === 'exoplanet') coursePin.scale.setScalar(Math.max(12, viewDistance * .008));
    mapCamera.near = Math.max(.1, viewDistance / 3000);
    mapCamera.far = Math.max(300000, viewDistance * 5);
    mapCamera.updateProjectionMatrix();
    mapCamera.lookAt(focus);
    return world;
  }

  function renderFeeds(now, inside) {
    record();
    if (panel.hidden && !inside) return;
    if (now >= nextFlightFrame) {
      nextFlightFrame = now + 72;
      const bearing = Math.round(THREE.MathUtils.euclideanModulo(
        THREE.MathUtils.radToDeg(Math.atan2(heading.x, -heading.z)), 360)) % 360;
      fpv.render(scene, now, {
        velocity, far: 12000,
        constrain: (point, clearance) => { point.y = Math.max(point.y, groundHeight(point.x, point.z) + clearance); },
        speedLabel: Math.round(velocity.length() * 3.6) + ' km/h',
        headingLabel: String(bearing).padStart(3, '0') + '°'
      });
    }
    if (now < nextFrame) return;
    nextFrame = now + (panel.hidden ? 180 : 100);
    const exteriorVisible = ship.visible, interiorVisible = cabin.visible;
    const updateShadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    ship.visible = true;
    cabin.visible = false;
    marker.position.copy(position).y += 2;
    const path = projection.geometry.attributes.position;
    path.setXYZ(0, position.x, position.y, position.z);
    aim.copy(position).addScaledVector(velocity, 4);
    path.setXYZ(1, aim.x, aim.y, aim.z);
    path.needsUpdate = true;
    projection.computeLineDistances();
    mapMarks.visible = true;
    mapCamera.up.set(0, 1, 0);
    const mapScene = prepareNavigation();
    renderer.setRenderTarget(navFeed);
    renderer.render(mapScene, mapCamera);
    renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = updateShadows;
    mapMarks.visible = false;
    ship.visible = exteriorVisible;
    cabin.visible = interiorVisible;
  }

  function drawOverlay() {
    if (panel.hidden) return;
    const bounds = canvas.getBoundingClientRect();
    renderer.setScissorTest(true);
    for (const [screen, texture] of [[flightScreen, flightFeed.texture], [navScreen, navFeed.texture]]) {
      const rect = screen.getBoundingClientRect();
      const area = [rect.left - bounds.left, bounds.bottom - rect.bottom, rect.width, rect.height];
      renderer.setViewport(...area);
      renderer.setScissor(...area);
      quad.material.map = texture;
      renderer.render(overlayScene, flat);
    }
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, canvas.clientWidth, canvas.clientHeight);
  }

  function open(opened) {
    panel.hidden = !opened;
    nextFrame = nextFlightFrame = 0;
    onOpen(opened);
  }

  return { flightFeed, navFeed, setSite, setCourse, setZoom, step, renderFeeds, drawOverlay, open };
}
