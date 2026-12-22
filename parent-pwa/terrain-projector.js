import { gaiaCatalog, gaiaPoints } from './sky/gaia-starfield.js';
import * as THREE from './vendor/three.module.js';

const $ = id => document.getElementById(id);
const world = $('view');
const nativeSky = window.NautilusGL;
const renderer = new THREE.WebGLRenderer({ alpha: Boolean(nativeSky), antialias: !nativeSky, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
world.appendChild(renderer.domElement);

const scene = new THREE.Scene();
if (nativeSky) {
  document.documentElement.style.background = document.body.style.background = 'transparent';
  renderer.setClearColor(0, 0);
} else scene.background = new THREE.Color(0x02040a);
const camera = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, 0.02, 1e7);
scene.add(new THREE.HemisphereLight(0x9eb9df, 0x392715, 1.15));
const sun = new THREE.DirectionalLight(0xffdfb1, 2.1);
sun.position.set(-4, 5, 7);
scene.add(sun);

if (!nativeSky) gaiaCatalog().then(catalog => {
  scene.add(gaiaPoints(catalog, { radius: 7000, size: 1.2 }));
}).catch(() => {});

const skyProjection = new THREE.Matrix4();
function drawScene() {
  if (nativeSky) {
    camera.updateMatrixWorld();
    skyProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    nativeSky.camera(skyProjection.elements);
  }
  renderer.render(scene, camera);
}

const bodies = {
  Mercury: { radiusKm: 2439.7, texture: 'mercury.jpg', color: 0x9a8a78 },
  Venus: { radiusKm: 6051.8, texture: 'venus.jpg', color: 0xc58d50 },
  Earth: { radiusKm: 6371.0, texture: 'earth.jpg', color: 0x3b77b8 },
  Moon: { radiusKm: 1737.4, texture: 'moon.jpg', color: 0xaaa9a1 },
  Mars: { radiusKm: 3389.5, texture: 'mars.jpg', color: 0xc45d37 },
  Jupiter: { radiusKm: 69911, texture: 'jupiter-cassini.webp', color: 0xc69a69 },
  Io: { radiusKm: 1821.6, texture: null, color: 0xb88856 },
  Saturn: { radiusKm: 58232, texture: 'saturn.jpg', color: 0xd2b985 },
  Titan: { radiusKm: 2575.0, texture: null, color: 0xc88b53 },
  Uranus: { radiusKm: 25362, texture: 'uranus.jpg', color: 0x79b9c7 },
  Neptune: { radiusKm: 24622, texture: 'neptune.jpg', color: 0x416ed5 },
  Ceres: { radiusKm: 470.0, texture: null, color: 0xaaa89f },
  Vesta: { radiusKm: 262.7, texture: null, color: 0xa39c91 },
  Pluto: { radiusKm: 1188.3, texture: null, color: 0x9d8c7d },
  Charon: { radiusKm: 606.0, texture: null, color: 0x8c969b }
};
const TERRAIN_FLYOVER_ALTITUDE_KM = 350;
// Large immutable products live under the site's /lcars tree. The Android
// player's local server streams them into a bounded on-device cache.
const TERRAIN_REMOTE_ROOT = 'https://astrarium.castalia.institute/lcars/terrain-data/';
const lunarRoot = './lunar/';
const textureLoader = new THREE.TextureLoader();
function solarBodyMaterial(name, fallbackColor, emissive = false) {
  if (name === 'Sun') return new THREE.MeshStandardMaterial({ color: fallbackColor, emissive: fallbackColor, emissiveIntensity: 0.8 });
  const map = textureLoader.load(new URL(name === 'Moon' ? lunarRoot + 'moon.jpg' : `sky/planets/${bodies[name]?.texture ?? name.toLowerCase() + '.jpg'}`, document.baseURI).href);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map, color: 0xffffff, roughness: 1, metalness: 0, emissive: emissive ? fallbackColor : 0, emissiveIntensity: emissive ? 0.8 : 0 });
}
let bodyMesh = null;
let routeLine = null;
let terrainMesh = null;
let probeMarker = null;
let flightPath = null;
let mission = null;
let missionKey = '';
let missionReceivedAt = 0;
const J2000_TDB_TO_UNIX_UTC_MS = 946727935816;
let lastSharedSkySyncAt = 0;
let sharedSkyEpochSyncPending = false;
let sharedSkySyncFinished = false;
let radius = 1;
let scale = 1;
let lowOrbitDistance = 1;
let targetNormal = new THREE.Vector3(0, 0, 1);
let east = new THREE.Vector3(1, 0, 0);
let north = new THREE.Vector3(0, 1, 0);
let surfacePoint = new THREE.Vector3();
let terrainState = 'Terrain model not loaded';
let recordedTrajectory = null;
let terrainRequestKey = '';
let terrainRequestToken = 0;
let lastTerrainRequestAt = 0;
let recordedApproachLine = null;
let solarBodies = [];
const terrainManifestPromises = new Map();
// Constant DE421 principal-axes to mean-Earth transform from NAIF moon_080317.tf.
const moonPaToMe = new THREE.Matrix3().set(
  0.999999873, -0.000329285422, 0.000380869619,
  0.000329286000, 0.999999946, -0.000001454441,
  -0.000380869119, 0.000001579856, 0.999999927
);
let animationFrame = 0;
let flyoverLimit = 0;

function clearBody() {
  for (const object of [bodyMesh, routeLine, recordedApproachLine, terrainMesh, probeMarker, ...solarBodies]) {
    if (object) {
      scene.remove(object);
      object.traverse(child => {
        child.geometry?.dispose();
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const material of materials) { material?.normalMap?.dispose(); material?.displacementMap?.dispose(); material?.map?.dispose(); material?.dispose(); }
      });
    }
  }
  bodyMesh = routeLine = recordedApproachLine = terrainMesh = probeMarker = null;
  solarBodies = [];
  flightPath = null;
  flyoverLimit = 0;
  terrainRequestKey = '';
  terrainRequestToken++;
}

function setMission(s) {
  const key = s.trajectoryId ? `${s.body}/trajectory/${s.trajectoryId}` : `${s.body}/${s.latitude}/${s.longitude}`;
  if (key === missionKey) { mission = s; missionReceivedAt = performance.now(); return; }
  missionKey = key;
  lastSharedSkySyncAt = 0;
  sharedSkyEpochSyncPending = false;
  sharedSkySyncFinished = false;
  mission = s;
  missionReceivedAt = performance.now();
  clearBody();
  const data = bodies[s.body] || bodies.Mars;
  radius = 1000;
  scale = radius / data.radiusKm;
  lowOrbitDistance = radius + 100 * scale;
  recordedTrajectory = null;
  const lat = THREE.MathUtils.degToRad(s.latitude || 0);
  const lon = THREE.MathUtils.degToRad(s.longitude || 0);
  targetNormal.set(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon)).normalize();
  east.set(Math.cos(lon), 0, -Math.sin(lon)).normalize();
  north.crossVectors(targetNormal, east).normalize();
  surfacePoint.copy(targetNormal).multiplyScalar(radius);

  const map = data.texture ? textureLoader.load(new URL(s.body === 'Moon' ? lunarRoot + data.texture : `sky/planets/${data.texture}`, document.baseURI).href, undefined, undefined, () => {
    $('data').textContent = 'Base imagery unavailable; elevation remains source driven.';
  }) : null;
  if (map) map.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshStandardMaterial({ map, color: map ? 0xffffff : data.color, roughness: 1, metalness: 0 });
  const lunar = s.body === 'Moon';
  bodyMesh = new THREE.Mesh(new THREE.SphereGeometry(radius, lunar ? 720 : 160, lunar ? 360 : 112), material);
  if (lunar) {
    // Simulated morning light keeps the selected site visible on either hemisphere.
    sun.color.setHex(0xfffcf5);
    sun.intensity = 5;
    sun.position.copy(targetNormal).addScaledVector(east, -0.9);
    map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  } else {
    sun.color.setHex(0xffdfb1);
    sun.intensity = 2.1;
    sun.position.set(-4, 5, 7);
  }
  if (lunar) {
    // Keep the reference sphere until both survey layers have decoded.
    const globe = bodyMesh;
    const layers = ['height.png', 'slopes.webp'].map(file => textureLoader.loadAsync(lunarRoot + file));
    Promise.allSettled(layers).then(results => {
      if (bodyMesh !== globe || results.some(r => r.status === 'rejected')) {
        results.forEach(r => r.value?.dispose());
        return;
      }
      // Global LOLA displacement spans -11 to +11 km.
      material.displacementMap = results[0].value;
      material.displacementScale = 22 * scale;
      material.displacementBias = -11 * scale;
      material.normalMap = results[1].value;
      material.needsUpdate = true;
    });
  }
  bodyMesh.rotation.y = -Math.PI / 2;
  scene.add(bodyMesh);

  flightPath = new THREE.QuadraticBezierCurve3(
    targetNormal.clone().multiplyScalar(radius * 8),
    targetNormal.clone().multiplyScalar(radius * 4).add(north.clone().multiplyScalar(radius * 1.8)),
    targetNormal.clone().multiplyScalar(lowOrbitDistance)
  );
  const points = flightPath.getPoints(140);
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  routeLine = new THREE.Line(geometry, new THREE.LineDashedMaterial({ color: 0xffb548, dashSize: 18, gapSize: 12, transparent: true, opacity: 0.8 }));
  routeLine.computeLineDistances();
  scene.add(routeLine);
  probeMarker = makeProbeMarker();
  scene.add(probeMarker);
  camera.position.copy(points[0]);
  camera.up.copy(north);
  camera.lookAt(surfacePoint);
  if (s.trajectoryId) {
    loadRecordedTrajectory(s).catch(() => { terrainState = 'Recorded trajectory data unavailable'; });
  } else {
    loadTerrainTile(s).catch(() => { terrainState = 'No installed elevation tiles for this location'; });
  }
}

async function loadRecordedTrajectory(s) {
  terrainState = 'Loading recorded SPICE trajectory…';
  const response = await fetch(`/trajectory-data/${encodeURIComponent(s.trajectoryId)}/trajectory.json`, { cache: 'no-store' });
  if (!response.ok) throw new Error('Trajectory unavailable');
  const data = await response.json();
  if (data.schemaVersion === 2 && data.coordinateFrame === 'J2000_INERTIAL' && data.origin === 'Sun (NAIF 10)' && Array.isArray(data.samples) && data.samples.length > 1) {
    const auScale = 80;
    const points = data.samples.map(sample => ({ et: Number(sample.etSeconds), point: new THREE.Vector3(...sample.positionKm.map(v => v / 149597870.7 * auScale)) }));
    if (points.some(p => !Number.isFinite(p.et) || !p.point.toArray().every(Number.isFinite))) throw new Error('Invalid solar-system trajectory');
    for (let i = 1; i < points.length; i++) if (points[i].et <= points[i - 1].et) throw new Error('Trajectory epochs must increase');
    recordedTrajectory = { data, points, duration: points.at(-1).et - points[0].et, solar: true };
    bodyMesh.visible = false;
    routeLine.visible = false;
    const routePoints = [];
    for (let i = 0; i < points.length; i += 2) routePoints.push(points[i].point);
    if (routePoints.at(-1) !== points.at(-1).point) routePoints.push(points.at(-1).point);
    recordedApproachLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(routePoints), new THREE.LineBasicMaterial({ color: 0xffb548, transparent: true, opacity: 0.72 }));
    scene.add(recordedApproachLine);
    const colors = { Sun: 0xffd37b, Mercury: 0xb7afa4, Venus: 0xdcb779, Earth: 0x4c9cff, Mars: 0xe87955, Jupiter: 0xe6c293 };
    const keys = Object.keys(colors);
    for (const name of keys) {
      let positions = data.samples.map(sample => sample.planetPositionsAu?.[name]).filter(Boolean);
      if (name === 'Sun' && positions.length !== data.samples.length) {
        positions = data.samples.map(() => [0, 0, 0]);
      }
      if (positions.length !== data.samples.length) continue;
      const geo = new THREE.SphereGeometry(name === 'Sun' ? 1.5 : name === 'Jupiter' ? 0.75 : name === 'Earth' ? 0.48 : 0.28, 24, 16);
      const mesh = new THREE.Mesh(geo, solarBodyMaterial(name, colors[name]));
      mesh.userData.positions = positions.map(p => new THREE.Vector3(p[0] * auScale, p[1] * auScale, p[2] * auScale));
      scene.add(mesh); solarBodies.push(mesh);
    }
    probeMarker.position.copy(points[0].point);
    camera.position.copy(points[0].point).add(new THREE.Vector3(0, 3.5, 7));
    camera.lookAt(points[0].point);
    terrainState = `${data.missionName} · ${data.source.shortName} · ${data.samples.length} inertial SPICE samples`;
    return;
  }
  if (data.schemaVersion === 2 && data.coordinateFrame === 'J2000_INERTIAL' &&
      data.origin === 'Solar System Barycenter (NAIF 0)' && Array.isArray(data.samples) && data.samples.length > 1) {
    const auScale = 80;
    const points = data.samples.map(sample => ({ et: Number(sample.etSeconds), point: new THREE.Vector3(...sample.positionKm.map(v => v / 149597870.7 * auScale)) }));
    if (points.some(p => !Number.isFinite(p.et) || !p.point.toArray().every(Number.isFinite))) throw new Error('Invalid solar-system trajectory');
    for (let i = 1; i < points.length; i++) if (points[i].et <= points[i - 1].et) throw new Error('Trajectory epochs must increase');
    recordedTrajectory = { data, points, duration: points.at(-1).et - points[0].et, solar: true };
    bodyMesh.visible = false;
    routeLine.visible = false;
    const routePoints = [];
    for (let i = 0; i < points.length; i += 2) routePoints.push(points[i].point);
    if (routePoints.at(-1) !== points.at(-1).point) routePoints.push(points.at(-1).point);
    recordedApproachLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(routePoints), new THREE.LineBasicMaterial({ color: 0x7ed8ff, transparent: true, opacity: 0.78 }));
    scene.add(recordedApproachLine);
    const colors = { Sun: 0xffd37b, Mercury: 0xb7afa4, Venus: 0xdcb779, Earth: 0x4c9cff, Mars: 0xe87955, Jupiter: 0xe6c293 };
    for (const [name, color] of Object.entries(colors)) {
      const positions = data.samples.map(sample => sample.planetPositionsAu?.[name]);
      if (positions.some(p => !Array.isArray(p) || p.length !== 3 || !p.every(Number.isFinite))) continue;
      const geo = new THREE.SphereGeometry(name === 'Sun' ? 1.5 : name === 'Jupiter' ? 0.75 : name === 'Earth' ? 0.48 : 0.28, 24, 16);
      const mesh = new THREE.Mesh(geo, solarBodyMaterial(name, color));
      mesh.userData.positions = positions.map(p => new THREE.Vector3(p[0] * auScale, p[1] * auScale, p[2] * auScale));
      scene.add(mesh); solarBodies.push(mesh);
    }
    probeMarker.position.copy(points[0].point);
    camera.position.copy(points[0].point).add(new THREE.Vector3(0, 3.5, 7));
    camera.lookAt(points[0].point);
    terrainState = `${data.missionName} · ${data.source.shortName} · ${data.samples.length} barycentric SPICE samples`;
    return;
  }
  if (data.schemaVersion === 1 && data.body === 'Moon' && data.coordinateFrame === 'MOON_LOCAL_PROFILE' &&
      data.frameName === 'LUNAR_LOCAL_DOWNRANGE_ALTITUDE' && Array.isArray(data.samples) && data.samples.length > 1) {
    const profileScale = 6000;
    const points = data.samples.map(sample => {
      const et = Number(sample.etSeconds), downrangeKm = Number(sample.downrangeKm), altitudeKm = Number(sample.altitudeKm);
      const utcEpochMs = Number(sample.utcEpochMs);
      if (![et, downrangeKm, altitudeKm, utcEpochMs].every(Number.isFinite)) throw new Error('Invalid lunar local-profile sample');
      return { et, utcEpochMs, downrangeKm, altitudeKm, missionElapsedSeconds: Number(sample.missionElapsedSeconds),
        point: new THREE.Vector3(downrangeKm * profileScale, altitudeKm * profileScale, 0) };
    });
    for (let i = 1; i < points.length; i++) {
      if (points[i].et <= points[i - 1].et || points[i].utcEpochMs <= points[i - 1].utcEpochMs) throw new Error('Trajectory epochs must increase');
    }
    const minimumReferenceSurfaceClearanceKm = Math.min(...points.map(point => point.altitudeKm));
    let referenceSurfaceCrossing = points[0].altitudeKm <= 0
      ? { et: points[0].et, utcEpochMs: points[0].utcEpochMs } : null;
    for (let i = 1; !referenceSurfaceCrossing && i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      if (a.altitudeKm > 0 && b.altitudeKm <= 0) {
        const fraction = a.altitudeKm / (a.altitudeKm - b.altitudeKm);
        referenceSurfaceCrossing = { et: a.et + (b.et - a.et) * fraction,
          utcEpochMs: a.utcEpochMs + (b.utcEpochMs - a.utcEpochMs) * fraction };
        break;
      }
    }
    recordedTrajectory = { data, points, duration: points.at(-1).et - points[0].et, localProfile: true,
      minimumReferenceSurfaceClearanceKm, referenceSurfaceCrossing };
    bodyMesh.visible = false;
    routeLine.visible = true;
    const minRange = Math.min(...points.map(point => point.point.x));
    const maxRange = Math.max(...points.map(point => point.point.x));
    routeLine.geometry.dispose();
    routeLine.material.dispose();
    routeLine.geometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(minRange - 120, 0, 0), new THREE.Vector3(maxRange + 120, 0, 0)
    ]);
    routeLine.material = new THREE.LineDashedMaterial({ color: 0xb7bdc8, dashSize: 80, gapSize: 40, transparent: true, opacity: 0.65 });
    routeLine.computeLineDistances();
    recordedApproachLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points.map(point => point.point)),
      new THREE.LineBasicMaterial({ color: 0xffb548, transparent: true, opacity: 0.9 }));
    scene.add(recordedApproachLine);
    probeMarker.position.copy(points[0].point);
    const center = new THREE.Vector3((minRange + maxRange) / 2,
      Math.max(...points.map(point => point.point.y)) / 2, 0);
    const profileWidth = maxRange - minRange + 240;
    const profileHeight = Math.max(...points.map(point => point.point.y)) * 1.35;
    const requiredViewHeight = Math.max(profileHeight, profileWidth / Math.max(camera.aspect, 0.25)) * 1.2;
    const cameraDistance = requiredViewHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    camera.position.copy(center).add(new THREE.Vector3(0, 0, cameraDistance));
    camera.up.set(0, 1, 0);
    camera.lookAt(center);
    terrainState = `${data.missionName} · ${data.source.shortName} · ${points.length} chart-digitized samples · local profile view`;
    return;
  }
  if (data.schemaVersion !== 1 || data.body !== s.body || data.coordinateFrame !== 'IAU_BODY_FIXED' ||
      data.coordinateType !== 'PLANETOCENTRIC latitude and east longitude' ||
      !Array.isArray(data.samples) || data.samples.length < 2) throw new Error('Unsupported trajectory schema');
  const points = data.samples.map(sample => {
    const lat = Number(sample.latitudeDeg), lon = Number(sample.longitudeDeg), alt = Number(sample.altitudeKm);
    if (![lat, lon, alt, Number(sample.etSeconds)].every(Number.isFinite) || lat < -90 || lat > 90 || lon < -180 || lon > 180 || radius + alt * scale <= 0) throw new Error('Invalid trajectory sample');
    const phi = THREE.MathUtils.degToRad(lat), lam = THREE.MathUtils.degToRad(lon);
    const normal = new THREE.Vector3(Math.cos(phi) * Math.sin(lam), Math.sin(phi), Math.cos(phi) * Math.cos(lam));
    return { point: normal.clone().multiplyScalar(radius + alt * scale), normal, et: Number(sample.etSeconds), lat, lon, alt };
  });
  for (let i = 1; i < points.length; i++) if (points[i].et <= points[i - 1].et) throw new Error('Trajectory epochs must increase');
  recordedTrajectory = { data, points, duration: points.at(-1).et - points[0].et };
  const routePoints = [];
  for (let i = 0; i < points.length - 1; i++) {
    for (let part = 0; part < 4; part++) routePoints.push(interpolateTrajectoryPoint(points[i], points[i + 1], part / 4));
  }
  routePoints.push(points.at(-1).point);
  routeLine.geometry.dispose();
  routeLine.geometry = new THREE.BufferGeometry().setFromPoints(routePoints);
  routeLine.computeLineDistances();
  mission.latitude = points[0].lat;
  mission.longitude = points[0].lon;
  const firstLat = THREE.MathUtils.degToRad(points[0].lat), firstLon = THREE.MathUtils.degToRad(points[0].lon);
  targetNormal.set(Math.cos(firstLat) * Math.sin(firstLon), Math.sin(firstLat), Math.cos(firstLat) * Math.cos(firstLon)).normalize();
  east.set(Math.cos(firstLon), 0, -Math.sin(firstLon)).normalize();
  north.crossVectors(targetNormal, east).normalize();
  surfacePoint.copy(targetNormal).multiplyScalar(radius);
  // Reuse the same full approach arc, but make its endpoint the first recorded
  // ephemeris point so the camera can begin outside the body and meet the probe.
  const first = points[0];
  const firstNormal = first.point.clone().normalize();
  flightPath = new THREE.QuadraticBezierCurve3(
    firstNormal.clone().multiplyScalar(radius * 8),
    firstNormal.clone().multiplyScalar(radius * 4).add(north.clone().multiplyScalar(radius * 1.8)),
    first.point.clone()
  );
  const approachPoints = flightPath.getPoints(140);
  recordedApproachLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(approachPoints),
    new THREE.LineDashedMaterial({ color: 0xffb548, dashSize: 18, gapSize: 12, transparent: true, opacity: 0.8 })
  );
  recordedApproachLine.computeLineDistances();
  scene.add(recordedApproachLine);
  camera.position.copy(approachPoints[0]);
  camera.lookAt(surfacePoint);
  terrainState = `${data.missionName} · ${data.source.shortName} · ${data.samples.length} SPICE samples`;
}

function syncSharedSkyEpoch(etSeconds, force = false, epochMsOverride = null) {
  if (sharedSkyEpochSyncPending || (sharedSkySyncFinished && !force)) return;
  const epochMs = epochMsOverride !== null && Number.isFinite(Number(epochMsOverride))
    ? Math.round(Number(epochMsOverride))
    : Math.round(J2000_TDB_TO_UNIX_UTC_MS + etSeconds * 1000);
  sharedSkyEpochSyncPending = true;
  lastSharedSkySyncAt = performance.now();
  if (force) sharedSkySyncFinished = true;
  fetch('/api/debug/epoch', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ epochMs })
  }).catch(() => {}).finally(() => { sharedSkyEpochSyncPending = false; });
}

async function updateTrajectoryTerrain(sample) {
  if (!mission || !recordedTrajectory) return;
  if (sample.alt > TERRAIN_FLYOVER_ALTITUDE_KM) return;
  const now = performance.now();
  if (now - lastTerrainRequestAt < 120) return;
  lastTerrainRequestAt = now;
  try {
    const manifest = await getTerrainManifest(mission.body);
    const covering = (manifest.layers || []).filter(layer => {
      const b = layer.coverageLonLat;
      return b && longitudeInBounds(sample.lon, b) && sample.lat >= b[1] && sample.lat <= b[3];
    }).sort((a, b) => b.maxLevel - a.maxLevel);
    const fallbackLevel = mission.body === 'Mars' ? 7 : ['Mercury', 'Ceres', 'Vesta', 'Pluto', 'Charon'].includes(mission.body) ? 6 : mission.body === 'Titan' ? 4 : 9;
    const tileLevel = covering[0]?.maxLevel ?? fallbackLevel;
    const tile = covering[0]?.tileScheme === 'projected-square'
      ? projectedTileFor(sample.lat, sample.lon, tileLevel, covering[0])
      : tileFor(sample.lat, sample.lon, tileLevel);
    const key = `${mission.body}/${tile.x}/${tile.y}/${tileLevel}`;
    if (key === terrainRequestKey) return;
    terrainRequestKey = key;
  } catch {
    terrainState = 'Terrain product catalog unavailable at current trajectory position';
    return;
  }
  const requestToken = ++terrainRequestToken;
  loadTerrainTileAt(sample.lat, sample.lon, mission.body, requestToken).catch(() => {
    if (requestToken === terrainRequestToken) {
      clearTerrainMesh();
      terrainState = 'Terrain data unavailable at current trajectory position';
    }
  });
}

function clearTerrainMesh() {
  if (!terrainMesh) return;
  scene.remove(terrainMesh);
  terrainMesh.geometry.dispose();
  terrainMesh.material.dispose();
  terrainMesh = null;
}

function interpolateTrajectoryPoint(a, b, fraction) {
  const normal = a.normal.clone().lerp(b.normal, fraction).normalize();
  const altitude = a.alt + (b.alt - a.alt) * fraction;
  return normal.multiplyScalar(radius + altitude * scale);
}

function makeProbeMarker() {
  const probe = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.34), new THREE.MeshStandardMaterial({ color: 0xd8d5cc, metalness: 0.55, roughness: 0.4 }));
  probe.add(body);
  const panelMaterial = new THREE.MeshStandardMaterial({ color: 0x3877b5, metalness: 0.25, roughness: 0.6, emissive: 0x10294a });
  for (const side of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.018, 0.2), panelMaterial);
    panel.position.x = side * 0.34;
    probe.add(panel);
  }
  const dish = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.12, 14), new THREE.MeshStandardMaterial({ color: 0xffc86e, metalness: 0.6, roughness: 0.35 }));
  dish.position.z = -0.23;
  dish.rotation.x = Math.PI;
  probe.add(dish);
  return probe;
}

function tileFor(lat, lon, z) {
  const w = 2 ** (z + 1), h = 2 ** z;
  const x = Math.max(0, Math.min(w - 1, Math.floor((lon + 180) / 360 * w)));
  const y = Math.max(0, Math.min(h - 1, Math.floor((90 - lat) / 180 * h)));
  return { x, y, w, h };
}

function longitudeInBounds(longitude, bounds) {
  return bounds[0] <= bounds[2]
    ? longitude >= bounds[0] && longitude <= bounds[2]
    : longitude >= bounds[0] || longitude <= bounds[2];
}

function projectedTileFor(lat, lon, z, layer) {
  const config = layer.projection;
  const radius = Number(config.radiusKm) * 1000;
  const rho = 2 * radius * Math.tan(Math.PI / 4 + THREE.MathUtils.degToRad(lat) / 2);
  const longitude = THREE.MathUtils.degToRad(lon - Number(config.centralMeridianDeg || 0));
  const xMeters = rho * Math.sin(longitude), yMeters = rho * Math.cos(longitude);
  const [left, bottom, right, top] = config.projectedBoundsMeters;
  const n = 2 ** z, span = (right - left) / n;
  const x = Math.max(0, Math.min(n - 1, Math.floor((xMeters - left) / span)));
  const y = Math.max(0, Math.min(n - 1, Math.floor((top - yMeters) / span)));
  return { x, y, w: n, h: n, span, bounds: [left + x * span, top - (y + 1) * span, left + (x + 1) * span, top - y * span] };
}

async function loadTerrainTile(s) {
  terrainRequestKey = '';
  await loadTerrainTileAt(s.latitude, s.longitude, s.body);
}

async function getTerrainManifest(body) {
  const slug = body.toLowerCase().replaceAll(' ', '-');
  if (!terrainManifestPromises.has(slug)) {
    terrainManifestPromises.set(slug, fetchTerrainResource(`${slug}/manifest.json`, { cache: 'no-cache' })
      .then(response => { if (!response.ok) throw new Error('No terrain manifest'); return response.json(); })
      .catch(error => { terrainManifestPromises.delete(slug); throw error; }));
  }
  return terrainManifestPromises.get(slug);
}

async function fetchTerrainResource(relativePath, options = {}) {
  let localError = null;
  // Resolve against the PWA's own base path. On the projector this reaches the
  // local server's cache, which streams canonical /lcars content on demand and
  // retains it for offline use. On the hosted PWA it resolves under /lcars.
  try {
    const local = await fetch(new URL(`terrain-data/${relativePath}`, document.baseURI), options);
    if (local.ok) return local;
    localError = new Error(`Local terrain route returned ${local.status}`);
  } catch (error) {
    localError = error;
  }
  try {
    const remote = await fetch(new URL(relativePath, TERRAIN_REMOTE_ROOT), options);
    if (remote.ok) return remote;
    throw new Error(`Hosted terrain returned ${remote.status}`);
  } catch (error) {
    throw new AggregateError([localError, error], `Terrain unavailable: ${relativePath}`);
  }
}

async function loadTerrainTileAt(latitude, longitude, body, requestToken = ++terrainRequestToken, maxLevelOverride = null) {
  terrainState = 'Checking installed elevation products…';
  const slug = body.toLowerCase().replaceAll(' ', '-');
  const manifest = await getTerrainManifest(body);
  const layers = (manifest.layers || []).filter(layer => {
    const b = layer.coverageLonLat;
    return b && longitudeInBounds(longitude, b) && latitude >= b[1] && latitude <= b[3];
  }).sort((a, b) => {
    const area = layer => {
      const bounds = layer.coverageLonLat;
      const longitudeSpan = bounds[0] <= bounds[2] ? bounds[2] - bounds[0] : bounds[2] + 360 - bounds[0];
      return longitudeSpan * (bounds[3] - bounds[1]);
    };
    return area(b) - area(a);
  });
  let loadedAny = false;
  for (const layer of layers) {
    const coarsestLevel = Math.max(0, Number(layer.minLevel) || 0);
    const finestLevel = Math.min(Number(layer.maxLevel), maxLevelOverride ?? Number(layer.maxLevel));
    for (let z = coarsestLevel; z <= finestLevel; z++) {
      if (requestToken !== terrainRequestToken) return;
      const tile = layer.tileScheme === 'projected-square'
        ? projectedTileFor(latitude, longitude, z, layer)
        : tileFor(latitude, longitude, z);
      const tilePath = `${slug}/${layer.urlTemplate.replace('{z}', z).replace('{x}', tile.x).replace('{y}', tile.y)}`;
      let r;
      try { r = await fetchTerrainResource(tilePath); } catch { continue; }
      if (!r.ok) continue;
      let buffer = await r.arrayBuffer();
      // Terrain tiles are published as gzip-compressed raw samples. Static
      // hosts serve .gz as application/gzip (without Content-Encoding), so
      // fetch returns the compressed bytes and they must be expanded here.
      if (tilePath.endsWith('.gz')) {
        if (typeof DecompressionStream !== 'function') throw new Error('Gzip decompression is unavailable');
        buffer = await new Response(
          new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))
        ).arrayBuffer();
      }
      const sampleBytes = layer.sampleType === 'int16' ? 2 : 4;
      if (buffer.byteLength !== 256 * 256 * sampleBytes) continue;
      let heights;
      if (layer.sampleType === 'int16') {
        const samples = new Int16Array(buffer);
        heights = new Float32Array(samples.length);
        const scale = Number(layer.sampleScale ?? 1), offset = Number(layer.sampleOffset ?? 0);
        for (let i = 0; i < samples.length; i++) heights[i] = samples[i] === layer.sampleNoData ? NaN : samples[i] * scale + offset;
      } else {
        heights = new Float32Array(buffer);
      }
      if (!heights.some(Number.isFinite)) continue;
      if (requestToken !== terrainRequestToken) return;
      const selected = { body, latitude, longitude };
      const nextMesh = layer.tileScheme === 'projected-square'
        ? makeProjectedTerrainPatch(heights, tile, z, selected, layer)
        : makeTerrainPatch(heights, tile, z, selected, layer);
      clearTerrainMesh();
      terrainMesh = nextMesh;
      loadedAny = true;
      if (layer.tileScheme === 'projected-square') {
        flyoverLimit = tile.span / 1000 * 0.8 * scale;
        mission.flyoverSign = 1;
      } else {
        const rowPosition = (90 - latitude) / 180 * tile.h - tile.y;
        const northKm = rowPosition * (Math.PI / 180) * (180 / tile.h) * bodyRadiusKm(body);
        const southKm = (1 - rowPosition) * (Math.PI / 180) * (180 / tile.h) * bodyRadiusKm(body);
        flyoverLimit = Math.max(0, Math.max(northKm, southKm) * 0.8 * scale);
        mission.flyoverSign = northKm >= southKm ? 1 : -1;
      }
      scene.add(terrainMesh);
      terrainState = `${layer.name} · ${layer.verticalDatum} · level ${z}`;
    }
  }
  if (requestToken === terrainRequestToken) {
    if (!loadedAny) {
      clearTerrainMesh();
      terrainState = 'No elevation tiles cover this trajectory position';
    }
  }
  if (!loadedAny) throw new Error('No elevation tile covers the selected coordinates');
}

function bodyRadiusKm(body) { return (bodies[body] || bodies.Mars).radiusKm; }

function makeTerrainPatch(heights, tile, z, s, layer) {
  const width = tile.w, height = tile.h;
  const west = -180 + 360 * tile.x / width;
  const eastLon = -180 + 360 * (tile.x + 1) / width;
  const northLat = 90 - 180 * tile.y / height;
  const southLat = 90 - 180 * (tile.y + 1) / height;
  return makeTerrainMesh(heights, s, layer, (px, py) => {
    const lat = THREE.MathUtils.degToRad(northLat + (southLat - northLat) * py / 255);
    const lon = THREE.MathUtils.degToRad(west + (eastLon - west) * px / 255);
    return new THREE.Vector3(Math.cos(lat) * Math.sin(lon), Math.sin(lat), Math.cos(lat) * Math.cos(lon));
  });
}

function makeProjectedTerrainPatch(heights, tile, z, s, layer) {
  const [left, bottom, right, top] = tile.bounds;
  const projectionRadius = Number(layer.projection.radiusKm) * 1000;
  return makeTerrainMesh(heights, s, layer, (px, py) => {
    const x = left + (right - left) * px / 255;
    const y = top - (top - bottom) * py / 255;
    const longitude = Math.atan2(x, y);
    const latitude = -Math.PI / 2 + 2 * Math.atan2(Math.hypot(x, y), 2 * projectionRadius);
    return new THREE.Vector3(Math.cos(latitude) * Math.sin(longitude), Math.sin(latitude), Math.cos(latitude) * Math.cos(longitude));
  });
}

function makeTerrainMesh(heights, s, layer, normalAt) {
  const positions = new Float32Array(256 * 256 * 3);
  const colors = new Float32Array(256 * 256 * 3);
  const color = new THREE.Color();
  const terrainTint = ({ Mars: [0.60, 0.48, 0.30], Moon: [0.58, 0.59, 0.62], Mercury: [0.58, 0.55, 0.49], Ceres: [0.50, 0.49, 0.47], Vesta: [0.55, 0.51, 0.46] })[s.body] || [0.64, 0.53, 0.39];
  for (let py = 0; py < 256; py++) for (let px = 0; px < 256; px++) {
    const i = py * 256 + px;
    const h = heights[i];
    const referenceOffsetKm = (Number(layer.referenceRadiusKm) || bodyRadiusKm(s.body)) - bodyRadiusKm(s.body);
    const heightRadius = radius + (referenceOffsetKm + (Number.isFinite(h) ? h / 1000 : 0)) * scale;
    const normal = normalAt(px, py);
    if (s.body === 'Moon' && layer.coordinateFrame === 'MOON_PA_DE421') normal.applyMatrix3(moonPaToMe).normalize();
    positions[i * 3] = normal.x * heightRadius;
    positions[i * 3 + 1] = normal.y * heightRadius;
    positions[i * 3 + 2] = normal.z * heightRadius;
    const shade = Number.isFinite(h) ? THREE.MathUtils.clamp(0.42 + h / 12000, 0.12, 0.95) : 0.03;
    color.setRGB(terrainTint[0] * shade, terrainTint[1] * shade, terrainTint[2] * shade);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  const indices = [];
  for (let y = 0; y < 255; y++) for (let x = 0; x < 255; x++) {
    const a = y * 256 + x, b = a + 1, c = a + 256, d = c + 1;
    if (Number.isFinite(heights[a]) && Number.isFinite(heights[b]) &&
        Number.isFinite(heights[c]) && Number.isFinite(heights[d])) indices.push(a, c, b, b, c, d);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
  return new THREE.Mesh(geometry, material);
}

function animate() {
  animationFrame = 0;
  if (!mission?.running) {
    drawScene();
    return;
  }
  const elapsed = mission.elapsedMs + (mission.paused ? 0 : performance.now() - missionReceivedAt);
  const lunarPass = mission.body === 'Moon';
  const hasTerrain = terrainMesh || (lunarPass && bodyMesh?.material.displacementMap);
  // Clear the highest global lunar elevations even away from regional tiles.
  const passKm = lunarPass ? 22 : 8;
  const passLimit = terrainMesh ? flyoverLimit : 60 * scale;
  const approachSeconds = 32;
  const descentSeconds = 16;
  const t = Math.max(0, elapsed / 1000);
  if (recordedTrajectory) {
    const samples = recordedTrajectory.points;
    if (recordedTrajectory.solar) {
      const replaySeconds = 240;
      const replayT = Math.max(0, t);
      const routeFraction = THREE.MathUtils.clamp(replayT / replaySeconds, 0, 1);
      const timeDirection = Number(mission.timeDirection) < 0 ? -1 : 1;
      const progress = recordedTrajectory.duration * (timeDirection < 0 ? 1 - routeFraction : routeFraction);
      const routeEt = samples[0].et + progress;
      let index = 0;
      while (index < samples.length - 2 && samples[index + 1].et < routeEt) index++;
      const a = samples[index], b = samples[index + 1];
      const fraction = THREE.MathUtils.clamp((routeEt - a.et) / (b.et - a.et), 0, 1);
      const utcEpochMs = a.utcEpochMs + (b.utcEpochMs - a.utcEpochMs) * fraction;
      const now = performance.now();
      if (replayT >= replaySeconds) {
        if (!sharedSkySyncFinished) syncSharedSkyEpoch(routeEt, true, utcEpochMs);
      } else if (!mission.paused && now - lastSharedSkySyncAt >= 300) {
        syncSharedSkyEpoch(routeEt, false, utcEpochMs);
      }
      probeMarker.position.copy(a.point).lerp(b.point, fraction);
      const tangent = b.point.clone().sub(a.point).normalize();
      if (timeDirection < 0) tangent.negate();
      probeMarker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
      for (const mesh of solarBodies) {
        const positions = mesh.userData.positions;
        mesh.position.copy(positions[index]).lerp(positions[index + 1], fraction);
      }
      camera.position.copy(probeMarker.position).addScaledVector(tangent, -5).add(new THREE.Vector3(0, 2.5, 0));
      camera.up.set(0, 1, 0);
      camera.lookAt(probeMarker.position.clone().addScaledVector(tangent, 2));
      const routeEpochMs = J2000_TDB_TO_UNIX_UTC_MS + routeEt * 1000;
      const missionDate = Number.isFinite(routeEpochMs) ? new Date(routeEpochMs).toISOString().replace('T', ' ').replace('.000Z', ' UTC') : 'unknown epoch';
      $('phase').textContent = replayT >= replaySeconds
        ? `RECORDED ${recordedTrajectory.data.missionName.toUpperCase()} · END OF TRACK`
        : `RECORDED ${recordedTrajectory.data.missionName.toUpperCase()} · ${timeDirection < 0 ? 'REVERSE' : 'CRUISE'}`;
      $('coords').textContent = `${missionDate} · ${timeDirection < 0 ? 'backward' : 'forward'} · heliocentric J2000`;
      $('data').textContent = `${terrainState} · ${recordedTrajectory.data.source.citation}`;
      drawScene();
      animationFrame = requestAnimationFrame(animate);
      return;
    }
    if (recordedTrajectory.localProfile) {
      const replaySeconds = 240;
      const replayT = Math.max(0, t);
      const routeFraction = THREE.MathUtils.clamp(replayT / replaySeconds, 0, 1);
      const timeDirection = Number(mission.timeDirection) < 0 ? -1 : 1;
      const progress = recordedTrajectory.duration * (timeDirection < 0 ? 1 - routeFraction : routeFraction);
      const routeEt = samples[0].et + progress;
      let index = 0;
      while (index < samples.length - 2 && samples[index + 1].et < routeEt) index++;
      const a = samples[index], b = samples[index + 1];
      const fraction = THREE.MathUtils.clamp((routeEt - a.et) / (b.et - a.et), 0, 1);
      const utcEpochMs = a.utcEpochMs + (b.utcEpochMs - a.utcEpochMs) * fraction;
      const now = performance.now();
      if (replayT >= replaySeconds) {
        if (!sharedSkySyncFinished) syncSharedSkyEpoch(routeEt, true, utcEpochMs);
      } else if (!mission.paused && now - lastSharedSkySyncAt >= 300) {
        syncSharedSkyEpoch(routeEt, false, utcEpochMs);
      }
      probeMarker.position.copy(a.point).lerp(b.point, fraction);
      const tangent = b.point.clone().sub(a.point).normalize();
      if (timeDirection < 0) tangent.negate();
      probeMarker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
      const downrangeKm = a.downrangeKm + (b.downrangeKm - a.downrangeKm) * fraction;
      const altitudeKm = a.altitudeKm + (b.altitudeKm - a.altitudeKm) * fraction;
      const getSeconds = a.missionElapsedSeconds + (b.missionElapsedSeconds - a.missionElapsedSeconds) * fraction;
      const missionDate = new Date(utcEpochMs).toISOString().replace('T', ' ').replace('.000Z', ' UTC');
      $('phase').textContent = replayT >= replaySeconds
        ? `RECORDED APOLLO 11 LM P-66 · END OF TRACK`
        : `RECORDED APOLLO 11 LM P-66 · ${timeDirection < 0 ? 'REVERSE' : 'FINAL DESCENT'}`;
      $('coords').textContent = `${missionDate} · GET ${(getSeconds / 3600).toFixed(4)} h · downrange ${(downrangeKm * 1000).toFixed(0)} m · altitude ${(altitudeKm * 1000).toFixed(0)} m`;
      const surfaceScreen = recordedTrajectory.referenceSurfaceCrossing
        ? `reference-plane crossing at ${new Date(recordedTrajectory.referenceSurfaceCrossing.utcEpochMs).toISOString()}`
        : `no sampled reference-plane crossing; minimum centerline clearance ${(recordedTrajectory.minimumReferenceSurfaceClearanceKm * 1000).toFixed(2)} m`;
      $('data').textContent = `${terrainState} · centerline reference-surface screen: ${surfaceScreen} · terrain relief, vehicle radius, lateral position, and reconstruction uncertainty are unmodeled · ${recordedTrajectory.data.source.citation}`;
      drawScene();
      animationFrame = requestAnimationFrame(animate);
      return;
    }
    const approachSeconds = 32;
    const replaySeconds = 240;
    if (t < approachSeconds) {
      const p = t / approachSeconds;
      const smooth = p * p * (3 - 2 * p);
      probeMarker.position.copy(flightPath.getPoint(smooth));
      const tangent = flightPath.getTangent(smooth).normalize();
      probeMarker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
      camera.position.copy(probeMarker.position).addScaledVector(tangent, -radius * 0.06);
      camera.up.copy(north);
      camera.lookAt(surfacePoint);
      $('phase').textContent = `RECORDED ${recordedTrajectory.data.missionName.toUpperCase()} · APPROACH`;
      $('coords').textContent = 'Interplanetary approach';
      $('data').textContent = `${terrainState} · ${recordedTrajectory.data.source.citation}`;
      drawScene();
      animationFrame = requestAnimationFrame(animate);
      return;
    }
    const replayT = Math.max(0, t - approachSeconds);
    const timeDirection = Number(mission.timeDirection) < 0 ? -1 : 1;
    const progress = recordedTrajectory.duration * (timeDirection < 0
      ? 1 - Math.min(1, replayT / replaySeconds)
      : Math.min(1, replayT / replaySeconds));
    let index = 0;
    while (index < samples.length - 2 && samples[index + 1].et < samples[0].et + progress) index++;
    const a = samples[index], b = samples[index + 1];
    const fraction = THREE.MathUtils.clamp((samples[0].et + progress - a.et) / (b.et - a.et), 0, 1);
    probeMarker.position.copy(interpolateTrajectoryPoint(a, b, fraction));
    const tangent = b.point.clone().sub(a.point).normalize();
    if (timeDirection < 0) tangent.negate();
    probeMarker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
    const radial = probeMarker.position.clone().normalize();
    camera.position.copy(probeMarker.position).addScaledVector(tangent, -Math.max(radius * 0.003, 12));
    camera.up.copy(radial);
    camera.lookAt(probeMarker.position.clone().addScaledVector(tangent, Math.max(radius * 0.01, 30)));
    const normal = probeMarker.position.clone().normalize();
    const sample = { lat: THREE.MathUtils.radToDeg(Math.asin(THREE.MathUtils.clamp(normal.y, -1, 1))),
      lon: THREE.MathUtils.radToDeg(Math.atan2(normal.x, normal.z)),
      alt: a.alt + (b.alt - a.alt) * fraction };
    updateTrajectoryTerrain(sample);
    const surfaceApproach = sample.alt <= TERRAIN_FLYOVER_ALTITUDE_KM && terrainMesh;
    if (surfaceApproach) {
      const terrainPoint = new THREE.Vector3(
        Math.cos(THREE.MathUtils.degToRad(sample.lat)) * Math.sin(THREE.MathUtils.degToRad(sample.lon)),
        Math.sin(THREE.MathUtils.degToRad(sample.lat)),
        Math.cos(THREE.MathUtils.degToRad(sample.lat)) * Math.cos(THREE.MathUtils.degToRad(sample.lon))
      ).multiplyScalar(radius + sample.alt * scale);
      const tangent = b.point.clone().sub(a.point).normalize();
      camera.position.copy(terrainPoint).addScaledVector(tangent, -Math.max(radius * 0.0007, 3));
      camera.up.copy(terrainPoint).normalize();
      camera.lookAt(terrainPoint.clone().addScaledVector(tangent, Math.max(radius * 0.0012, 6)));
    }
    const trajectoryLabel = recordedTrajectory.data.missionName.toUpperCase();
    $('phase').textContent = replayT > replaySeconds
      ? `RECORDED ${trajectoryLabel} · COMPLETE`
      : sample.alt <= 30 && terrainMesh
        ? `RECORDED ${trajectoryLabel} · CLOSE TERRAIN PASS`
        : sample.alt <= TERRAIN_FLYOVER_ALTITUDE_KM && terrainMesh
          ? `RECORDED ${trajectoryLabel} · ORBITAL TERRAIN PASS`
          : `RECORDED ${trajectoryLabel} TRAJECTORY`;
    const routeEt = samples[0].et + progress;
    const now = performance.now();
    if (replayT >= replaySeconds) {
      if (!sharedSkySyncFinished) syncSharedSkyEpoch(routeEt, true);
    } else if (!mission.paused && now - lastSharedSkySyncAt >= 300) {
      syncSharedSkyEpoch(routeEt);
    }
    $('coords').textContent = `${new Date(J2000_TDB_TO_UNIX_UTC_MS + routeEt * 1000).toISOString().replace('T', ' ').replace('.000Z', ' UTC')} · ${sample.lat.toFixed(3)}° · ${sample.lon.toFixed(3)}° · ${sample.alt.toFixed(1)} km · ${timeDirection < 0 ? 'backward' : 'forward'}`;
    $('data').textContent = `${terrainState} · ${recordedTrajectory.data.source.citation}`;
    drawScene();
    animationFrame = requestAnimationFrame(animate);
    return;
  }
  let distance;
  if (t < approachSeconds) {
    const p = t / approachSeconds;
    const progress = p * p * (3 - 2 * p);
    probeMarker.position.copy(flightPath.getPoint(progress));
    const tangent = flightPath.getTangent(progress).normalize();
    probeMarker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
    camera.position.copy(probeMarker.position).addScaledVector(tangent, -radius * 0.06).addScaledVector(targetNormal, radius * 0.015);
    camera.up.copy(north);
    camera.lookAt(surfacePoint);
    distance = probeMarker.position.length();
    $('phase').textContent = `INTERPLANETARY APPROACH · ${(distance / radius).toFixed(2)} body radii`;
    $('coords').textContent = `${mission.latitude.toFixed(4)}° · ${mission.longitude.toFixed(4)}°`;
    $('data').textContent = `Planned direct approach · schematic probe marker · ${terrainState}`;
    drawScene();
    animationFrame = requestAnimationFrame(animate);
    return;
  } else if (t < approachSeconds + descentSeconds && hasTerrain) {
    const p = (t - approachSeconds) / descentSeconds;
    distance = radius + (100 - (100 - passKm) * p) * scale;
    probeMarker.position.copy(targetNormal).multiplyScalar(distance);
    probeMarker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), targetNormal.clone().negate());
    $('phase').textContent = lunarPass
      ? `LUNAR DESCENT · ${(100 - (100 - passKm) * p).toFixed(1)} km above mean radius`
      : `ATMOSPHERIC DESCENT · ${(100 - 92 * p).toFixed(1)} km AGL`;
  } else if (hasTerrain) {
    const drift = Math.min(passLimit, (t - approachSeconds - descentSeconds) * 0.35 * scale) * (mission.flyoverSign || 1);
    distance = radius + passKm * scale;
    probeMarker.position.copy(targetNormal).multiplyScalar(distance).add(north.clone().multiplyScalar(drift));
    probeMarker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), north.clone().multiplyScalar(mission.flyoverSign || 1));
    $('phase').textContent = lunarPass
      ? `LUNAR TERRAIN PASS · ${passKm} km above mean radius`
      : `LOW ALTITUDE TERRAIN PASS · ${(8).toFixed(1)} km AGL`;
    const chaseOffset = lunarPass ? 7 * scale : radius * 0.0008;
    camera.position.copy(targetNormal).multiplyScalar(distance + chaseOffset)
      .add(north.clone().multiplyScalar(drift - (mission.flyoverSign || 1) * chaseOffset));
    camera.up.copy(north);
    const lookAhead = lunarPass && !terrainMesh ? 100 * scale : Math.min(10 * scale, passLimit * 0.5);
    camera.lookAt(surfacePoint.clone().add(north.clone().multiplyScalar(drift + (mission.flyoverSign || 1) * lookAhead)));
    $('data').textContent = lunarPass && !terrainMesh ? 'NASA LRO · global LOLA elevation / LROC imagery' : terrainState;
    $('coords').textContent = `${mission.latitude.toFixed(4)}° · ${mission.longitude.toFixed(4)}°`;
    drawScene();
    animationFrame = requestAnimationFrame(animate);
    return;
  } else {
    distance = lowOrbitDistance;
    probeMarker.position.copy(targetNormal).multiplyScalar(distance);
    probeMarker.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), targetNormal.clone().negate());
    $('phase').textContent = 'LOW ORBIT · ELEVATION MODEL REQUIRED FOR SURFACE PASS';
  }
  camera.position.copy(targetNormal).multiplyScalar(distance + radius * 0.0008);
  camera.up.copy(north);
  camera.lookAt(surfacePoint);
  $('coords').textContent = `${mission.latitude.toFixed(4)}° · ${mission.longitude.toFixed(4)}°`;
  $('data').textContent = terrainState;
  drawScene();
  animationFrame = requestAnimationFrame(animate);
}

async function poll() {
  try {
    const r = await fetch('/api/terrain', { cache: 'no-store' });
    if (r.ok) {
      const s = await r.json();
      if (s.running) {
        setMission(s);
        $('title').textContent = `${s.body} · ${s.destination || 'Probe approach'}`;
        if (!animationFrame) animationFrame = requestAnimationFrame(animate);
      } else {
        mission = null;
        missionKey = '';
        if (animationFrame) cancelAnimationFrame(animationFrame);
        animationFrame = 0;
        $('title').textContent = 'Awaiting mission';
        $('phase').textContent = '—';
        $('coords').textContent = '—';
        $('data').textContent = 'Three.js projector renderer ready';
        clearBody();
        camera.position.set(0, 0, 2400);
        camera.lookAt(0, 0, 0);
        drawScene();
      }
    }
  } catch (_) { $('data').textContent = 'Projector mission link unavailable'; }
  setTimeout(poll, 1000);
}

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
camera.position.set(0, 0, 2400);
camera.lookAt(0, 0, 0);
drawScene();
poll();
