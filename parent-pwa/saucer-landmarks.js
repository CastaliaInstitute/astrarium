import * as THREE from './vendor/three.module.js';
import { landmarks } from './saucer-landmark-catalog.js?v=xib1';

export async function loadRidgeLandmark(landmark, localTerrain) {
  const [{ buildMutianyu }, { loadLandingTerrain }, response] = await Promise.all([
    import('./models/landmarks/mutianyu.js'),
    import('./saucer-terrain.js?v=346'),
    fetch(new URL('./models/landmarks/' + landmark.route, import.meta.url))
  ]);
  if (!response.ok) throw new Error('The mapped wall could not be loaded.');
  const terrain = localTerrain ?? await loadLandingTerrain(landmark, undefined, {
    dem: './models/landmarks/' + landmark.id + '-dem.tif'
  });
  try {
    const { wall, plan } = buildMutianyu(await response.json(), terrain.ground);
    wall.userData.wallRoute = plan;
    return wall;
  } finally {
    if (!localTerrain) terrain.dispose();
  }
}

export async function loadLandmarkModel(landmark) {
  if (landmark.id === 'chan-hol') return (await import('./models/landmarks/chan-hol.js?v=road1')).buildChanHol();
  if (landmark.id === 'port-royal') return (await import('./models/landmarks/port-royal.js')).buildPortRoyal();
  if (landmark.id === 'qin-estate') return new THREE.Group();
  if (landmark.id === 'atlantis') {
    const { buildAtlantis } = await import('./models/landmarks/atlantis.js');
    return buildAtlantis();
  }
  if (landmark.id === 'isla-nublar') {
    const { landscape, terrainSize } = await import('./dinosaurs/island-geography.js');
    const geometry = new THREE.PlaneGeometry(terrainSize, terrainSize, 144, 144).rotateX(-Math.PI / 2);
    const vertices = geometry.attributes.position;
    const colors = [];
    for (let i = 0; i < vertices.count; i++) {
      const h = landscape(vertices.getX(i), vertices.getZ(i));
      vertices.setY(i, h);
      const color = new THREE.Color(h < 4 ? 0xe5c48b : h < 65 ? 0x347451 : 0x657759);
      colors.push(color.r, color.g, color.b);
    }
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true }));
  }
  const { GLTFLoader } = await import('./vendor/GLTFLoader.js');
  const loader = new GLTFLoader();
  if (landmark.meshopt) {
    const { MeshoptDecoder } = await import('./vendor/meshopt-decoder-1.3.0.js');
    loader.setMeshoptDecoder(MeshoptDecoder);
  }
  const url = new URL('./models/landmarks/' + landmark.model, import.meta.url);
  const { scene: model } = await loader.loadAsync(url.href);
  const bounds = new THREE.Box3().setFromObject(model);
  const height = bounds.max.y - bounds.min.y;
  if (!Number.isFinite(height) || height <= 0) throw new Error('Invalid landmark geometry');

  const group = new THREE.Group();
  group.name = landmark.name;
  // The Ritz-Carlton study model is georeferenced in its own metric frame:
  // origin at the property centre at sea level, east +X, north -Z. Keep the
  // original basis instead of rescaling to the landmark height.
  if (landmark.id === 'ritz-carlton-grand-cayman') {
    group.add(model);
    return group;
  }
  // The temple is registered in the Chichén site frame. Keep its original
  // basis and remove only the plaza offset, not the asymmetric stair bounds.
  if (landmark.id === 'el-castillo') {
    model.position.set(-.922,0,27.529);
    group.add(model);
    return group;
  }
  model.position.sub(bounds.getCenter(new THREE.Vector3()).setY(bounds.min.y));
  group.scale.setScalar(landmark.height / height);
  group.add(model);
  if (landmark.id === 'taj-mahal') {
    const { refineTajMarble } = await import('./models/landmarks/taj-marble.js');
    model.traverse(part => { if (part.isMesh) refineTajMarble(part.material); });
  }
  return group;
}

export function createLandmarkScenery({ scene, positionAt, distanceTo }) {
  const models = new Map();
  const readyModels = new Map();
  const placements = new Map(landmarks.map(landmark => [landmark.id, new THREE.Vector3()]));
  let nextUpdate = 0;

  async function load(landmark) {
    const existing = models.get(landmark.id);
    if (existing) return existing;
    const pending = (async () => {
      const group = landmark.route ? await loadRidgeLandmark(landmark) : await loadLandmarkModel(landmark);
      group.traverse(part => {
        if (!part.isMesh) return;
        part.castShadow = part.receiveShadow = true;
      });
      group.visible = false;
      scene.add(group);
      readyModels.set(landmark.id, group);
      return group;
    })();
    models.set(landmark.id, pending);
    try {
      return await pending;
    } catch (error) {
      models.delete(landmark.id);
      throw error;
    }
  }

  function place(landmark) {
    const placement = placements.get(landmark.id);
    positionAt(landmark, placement, readyModels.get(landmark.id));
    return placement;
  }

  const visibleRange = 6500;
  const retryAt = new Map();
  function update(now) {
    const checkNew = now >= nextUpdate;
    if (checkNew) nextUpdate = now + 500;
    for (const landmark of landmarks) {
      if (landmark.interior) continue;
      const nearby = distanceTo(landmark) < (landmark.range ?? visibleRange);
      const model = readyModels.get(landmark.id);
      if (model) {
        model.visible = nearby;
        if (nearby) model.position.copy(place(landmark));
      } else if (checkNew && nearby && !models.has(landmark.id) && now >= (retryAt.get(landmark.id) ?? 0)) {
        load(landmark).catch(() => retryAt.set(landmark.id, now + 15000));
      }
    }
  }

  function pick(ray) {
    let nearest;
    for (const landmark of landmarks) {
      const model = readyModels.get(landmark.id);
      if (!model?.visible) continue;
      const hit = ray.intersectObjects(model.setDimension ? model.children.filter(child => child.visible) : [model], true)[0];
      if (hit && (!nearest || hit.distance < nearest.distance)) nearest = { ...hit, landmark };
    }
    return nearest;
  }

  return { load, place, update, pick };
}
