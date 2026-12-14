import * as THREE from '/lcars/vendor/three.module.js';
import {
  createAluminumSaucer, hullLengthScale, hullMetresPerUnit, wheelClearance,
} from '/lcars/models/aluminum-saucer.js';
import { loadLandingTerrain, monumentDriveway } from '/lcars/saucer-terrain.js';
import { unescoLivery } from './unesco-livery.js';

const duration = 8;
const liftOff = 2.2;
const base = new URL('/lcars/', location.origin);

export async function createDrivewayLaunch() {
  const assets = Object.fromEntries(Object.entries(monumentDriveway.terrain).map(([key, value]) =>
    [key, typeof value === 'string' ? new URL(value, base).href : value]));
  assets.dem = new URL('./driveway/dem.tif', import.meta.url).href;
  assets.aerial = new URL('./driveway/aerial.jpg', import.meta.url).href;
  const terrain = await loadLandingTerrain(monumentDriveway, AbortSignal.timeout(45000), assets);
  const bearing = THREE.MathUtils.degToRad(monumentDriveway.bearing);
  const forward = new THREE.Vector3(Math.sin(bearing), 0, -Math.cos(bearing));
  const ground = terrain.ground(0, 0);
  if (!terrain.aerial || ![0, 15, 30, 45, 58].every(metres =>
    Number.isFinite(terrain.ground(forward.x * metres, forward.z * metres)))) {
    terrain.dispose();
    throw new Error('Driveway imagery or elevation is missing from the takeoff path.');
  }
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9bd0ef);
  scene.fog = new THREE.FogExp2(0xb6d7eb, .00075);
  scene.add(terrain.group, new THREE.HemisphereLight(0xe2f3ff, 0x6c6856, 2.5));
  const sun = new THREE.DirectionalLight(0xffe6bb, 2.6);
  sun.position.set(-24, 46, 26);
  scene.add(sun);
  const { ship, setPaint, setUnderway, updateLandingGear } = createAluminumSaucer();
  setPaint(unescoLivery);
  ship.scale.set(hullMetresPerUnit * hullLengthScale, hullMetresPerUnit, hullMetresPerUnit);
  const side = new THREE.Vector3(-forward.z, 0, forward.x);
  ship.rotation.y = Math.atan2(-forward.z, forward.x);
  scene.add(ship);
  const camera = new THREE.PerspectiveCamera(47, 1, .1, 2600);
  const aim = new THREE.Vector3();
  const from = { lat: monumentDriveway.latitude, lon: monumentDriveway.longitude };

  function positionCamera(aspect, elapsed) {
    const lift = THREE.MathUtils.smoothstep(elapsed, liftOff, duration);
    const departure = THREE.MathUtils.smoothstep(elapsed, 4, duration);
    ship.position.copy(forward).multiplyScalar(58 * departure);
    ship.position.y = ground + wheelClearance * hullMetresPerUnit + 219 * lift + 14 * departure;
    setUnderway(elapsed > liftOff);
    updateLandingGear(elapsed < 3.1);
    camera.aspect = aspect;
    camera.position.copy(ship.position).addScaledVector(side, 15 + 15 * departure)
      .addScaledVector(forward, -15 - 29 * departure);
    camera.position.y += 21 - 5 * lift;
    aim.copy(ship.position).addScaledVector(forward, 1.6 + 18 * departure);
    camera.lookAt(aim);
    camera.updateProjectionMatrix();
  }

  positionCamera(1, duration);
  const handoff = {
    eye: camera.position.clone(), aim: aim.clone(), ship: ship.position.clone(),
    forward: forward.clone(), elevation: terrain.elevation, fov: camera.fov, scale: ship.scale.y,
  };
  return {
    duration, from, liftOff, handoff,
    draw(renderer, aspect, elapsed) {
      positionCamera(aspect, elapsed);
      renderer.render(scene, camera);
    },
    dispose: () => terrain.dispose(),
  };
}
