import * as THREE from '/lcars/vendor/three.module.js';
import {
  createAluminumSaucer, hullLengthScale, hullMetresPerUnit, wheelClearance,
} from '/lcars/models/aluminum-saucer.js';
import { loadLandingTerrain, monumentDriveway } from '/lcars/saucer-terrain.js';
import { unescoLivery } from './unesco-livery.js';

const duration = 8;
const liftOff = 2.2;
const base = new URL('/lcars/', location.origin);

export async function createDrivewayLaunch(rasters, useHomeBackup = false) {
  const assets = Object.fromEntries(Object.entries(monumentDriveway.terrain).map(([key, value]) =>
    [key, typeof value === 'string' ? new URL(value, base).href : value]));
  if (!useHomeBackup) {
    assets.dem = new URL('./driveway/dem.tif', import.meta.url).href;
    assets.aerial = new URL('./driveway/aerial.jpg', import.meta.url).href;
  }
  const urls = [];
  if (rasters) {
    for (const [i, key] of ['dem', 'aerial', 'cover'].entries()) {
      if (!rasters[i]) continue;
      assets[key] = URL.createObjectURL(rasters[i]);
      urls.push(assets[key]);
    }
  }
  let terrain;
  try {
    terrain = await loadLandingTerrain(monumentDriveway, AbortSignal.timeout(45000), assets);
  } finally {
    urls.forEach(url => URL.revokeObjectURL(url));
  }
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
  const displayScale = .21;
  ship.scale.multiplyScalar(displayScale);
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
    ship.position.y = ground + wheelClearance * ship.scale.y + 219 * lift + 14 * departure;
    setUnderway(elapsed > liftOff);
    updateLandingGear(elapsed < 3.1);
    camera.aspect = aspect;
    camera.position.copy(ship.position).addScaledVector(side, 3 + 27 * departure)
      .addScaledVector(forward, -23 - 21 * departure);
    camera.position.y += 16;
    aim.copy(ship.position).addScaledVector(forward, 1.6 + 18 * departure);
    camera.lookAt(aim);
    camera.updateProjectionMatrix();
  }

  // Woodland batches span the whole terrain, so Three's per-mesh culling
  // alone submits thousands of trees behind the camera. Pack visible rows
  // from immutable transforms, keeping each instance's tint with it.
  const trees = [];
  terrain.group.traverse(mesh => {
    if (!mesh.isInstancedMesh) return;
    mesh.computeBoundingSphere();
    mesh.geometry.computeBoundingSphere();
    const matrix = new THREE.Matrix4();
    const bounds = Array.from({length: mesh.count}, (_, i) => {
      mesh.getMatrixAt(i, matrix);
      return mesh.geometry.boundingSphere.clone().applyMatrix4(matrix);
    });
    const buffers = [mesh.instanceMatrix, mesh.instanceColor].filter(Boolean).map(attribute => ({
      attribute, source: attribute.array.slice(),
    }));
    trees.push({mesh, bounds, buffers});
  });
  const clip = new THREE.Matrix4();
  const frustum = new THREE.Frustum();
  function cullTrees() {
    camera.updateMatrixWorld();
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(clip);
    for (const {mesh, bounds, buffers} of trees) {
      let n = 0;
      for (let i = 0; i < bounds.length; i++) {
        if (!frustum.intersectsSphere(bounds[i])) continue;
        for (const {attribute, source} of buffers) {
          const size = attribute.itemSize;
          attribute.array.set(source.subarray(i * size, (i + 1) * size), n * size);
        }
        n++;
      }
      mesh.count = n;
      for (const {attribute} of buffers) attribute.needsUpdate = true;
    }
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
      cullTrees();
      renderer.render(scene, camera);
      return {position:ship.position, heading:bearing,
        height:ship.position.y-ground-wheelClearance*ship.scale.y};
    },
    dispose: () => terrain.dispose(),
  };
}
