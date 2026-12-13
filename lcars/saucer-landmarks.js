import * as THREE from './vendor/three.module.js';
import { landmarks } from './saucer-landmark-catalog.js?v=333';

export function createLandmarkScenery({ scene, positionAt, distanceTo }) {
  const models = new Map();
  const readyModels = new Map();
  const placements = new Map(landmarks.map(landmark => [landmark.id, new THREE.Vector3()]));
  let nextUpdate = 0;

  async function load(landmark) {
    const existing = models.get(landmark.id);
    if (existing) return existing;
    const pending = (async () => {
      const { GLTFLoader } = await import('./vendor/GLTFLoader.js');
      const loader = new GLTFLoader();
      if (landmark.meshopt) {
        const { MeshoptDecoder } = await import('./vendor/meshopt-decoder-1.3.0.js');
        loader.setMeshoptDecoder(MeshoptDecoder);
      }
      const url = new URL('./models/landmarks/' + landmark.model, import.meta.url);
      const { scene: model } = await loader.loadAsync(url.href);
      const bounds = new THREE.Box3().setFromObject(model);
      const size = bounds.getSize(new THREE.Vector3());
      if (!Number.isFinite(size.y) || size.y <= 0) throw new Error('Invalid landmark geometry');
      const centre = bounds.getCenter(new THREE.Vector3());
      const scale = landmark.height / size.y;

      const group = new THREE.Group();
      group.name = landmark.name;
      model.position.addScaledVector(centre.setY(bounds.min.y), -1);
      group.scale.setScalar(scale);
      group.add(model);
      const refine = landmark.id === 'taj-mahal'
        ? (await import('./models/landmarks/taj-marble.js')).refineTajMarble
        : undefined;
      model.traverse(part => {
        if (!part.isMesh) return;
        part.castShadow = part.receiveShadow = true;
        if (refine) refine(part.material);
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
    positionAt(landmark, placement);
    return placement;
  }

  const visibleRange = 6500;
  const retryAt = new Map();
  function update(now) {
    const checkNew = now >= nextUpdate;
    if (checkNew) nextUpdate = now + 500;
    for (const landmark of landmarks) {
      const nearby = distanceTo(landmark) < visibleRange;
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
      const hit = ray.intersectObject(model, true)[0];
      if (hit && (!nearest || hit.distance < nearest.distance)) nearest = { ...hit, landmark };
    }
    return nearest;
  }

  return { load, place, update, pick };
}
