import * as THREE from '/lcars/vendor/three.module.js';

export const projectorFeatures = {
  'athens-thrasyllos-choregic-monuments-photogrammetry.glb': {
    label: 'Arched wall above the monument', point: [.2514, .0888, -.2258], inspectionTime: 13,
  },
  'altamira-ceiling-replica-deutsches-museum.glb': { label: 'Painted ceiling', point: [0, 0, 0] },
  'mistaken-point-e-surface-fossils.glb': {
    label: 'Frond-like impression beside the scale', point: [-.0154, -.0107, -.1147], inspectionTime: 12,
  },
  'joggins-tree-fossil-ut-mississauga.glb': { label: 'Fossil tree specimen', point: [0, 0, 0] },
};

export function projectorSurface(root, feature) {
  root.updateMatrixWorld(true);
  const vertices = [];
  const position = new THREE.Vector3();
  const featurePoint = feature && new THREE.Vector3(...feature.point);
  let nearest, nearestDistance = Infinity, floor = Infinity;
  const surfaces = [];
  root.traverse(node => {
    const points = node.geometry?.attributes.position;
    if (node.visible && (node.isMesh || node.isPoints) && points) surfaces.push(node);
  });
  const total = surfaces.reduce((count, node) => count + node.geometry.attributes.position.count, 0);
  const step = Math.max(1, Math.ceil(total / 12000));
  for (const node of surfaces) {
    const points = node.geometry.attributes.position;
    for (let i = 0; i < points.count; i += step) {
      position.fromBufferAttribute(points, i).applyMatrix4(node.matrixWorld);
      vertices.push(position.clone());
      floor = Math.min(floor, position.y);
      if (featurePoint) {
        const distance = position.distanceToSquared(featurePoint);
        if (distance < nearestDistance) {
          nearest = position.clone();
          nearestDistance = distance;
        }
      }
    }
  }
  vertices.sort((a, b) => a.x - b.x || a.z - b.z);
  const cross = (a, b, c) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
  const half = points => {
    const edge = [];
    for (const vertex of points) {
      while (edge.length >= 2 && cross(edge.at(-2), edge.at(-1), vertex) <= 0) edge.pop();
      edge.push(vertex);
    }
    return edge.slice(0, -1);
  };
  const outline = [...half(vertices), ...half(vertices.reverse())];
  for (const vertex of outline) {
    vertex.y = root.userData.caveCeiling ? vertex.y - .015 :
      root.userData.terrain || root.userData.specimen ? vertex.y + .018 : floor + .024;
  }
  return { outline, featurePoint: nearest };
}

export function createScienceProjector(scene, ship) {
  const lens = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0x36c7ff }));
  lens.position.set(1.18, 1.18, 0);
  lens.visible = false;
  ship.add(lens);

  const lineMaterial = new THREE.LineBasicMaterial({ color: 0x36c7ff, transparent: true, opacity: .95 });
  const outline = new THREE.LineLoop(new THREE.BufferGeometry(), lineMaterial);
  outline.name = 'Projected model footprint';
  const reticle = new THREE.Mesh(new THREE.RingGeometry(.025, .033, 32),
    new THREE.MeshBasicMaterial({ color: 0xbceeff, side: THREE.DoubleSide }));
  reticle.name = 'Projected science feature';
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.0025, .008, 1, 8),
    new THREE.MeshBasicMaterial({ color: 0x63caff, transparent: true, opacity: .29,
      depthWrite: false, blending: THREE.AdditiveBlending }));
  beam.name = 'Nautilus projector beam';
  const start = new THREE.Vector3(), end = new THREE.Vector3(), direction = new THREE.Vector3();
  const vertical = new THREE.Vector3(0, 1, 0);
  let surface;
  for (const object of [outline, reticle, beam]) {
    object.visible = false;
    scene.add(object);
  }

  function setSurface(next) {
    surface = next;
    outline.geometry.dispose();
    outline.geometry = new THREE.BufferGeometry().setFromPoints(surface?.outline || []);
  }

  function draw(mode, camera, now) {
    outline.visible = mode === 'outline' && surface?.outline.length > 2;
    reticle.visible = mode === 'feature' && Boolean(surface?.featurePoint);
    beam.visible = lens.visible = ship.visible && Boolean(outline.visible || reticle.visible);
    if (!beam.visible) return;
    if (outline.visible) {
      const t = now / 185 % surface.outline.length;
      const i = Math.floor(t);
      end.copy(surface.outline[i]).lerp(surface.outline[(i + 1) % surface.outline.length], t - i);
    } else {
      end.copy(surface.featurePoint);
      reticle.position.copy(end).addScaledVector(direction.subVectors(camera.position, end).normalize(), .025);
      reticle.quaternion.copy(camera.quaternion);
    }
    lens.getWorldPosition(start);
    direction.subVectors(end, start);
    beam.position.copy(start).lerp(end, .5);
    beam.scale.y = Math.max(.0001, direction.length());
    beam.quaternion.setFromUnitVectors(vertical, direction.normalize());
  }

  return { setSurface, draw };
}
