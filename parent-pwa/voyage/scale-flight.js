import * as THREE from '../vendor/three.module.js';
import { hullLengthScale } from '../models/aluminum-saucer.js?v=332';

// Keep the explorer in the same depth-tested scene at each illustrative scale.
export function frameScaleFlight(ship, scene, camera, focusDistance, time = 0) {
  camera.updateMatrixWorld();
  const depth = Math.max(camera.near * 6, focusDistance * .64);
  const halfHeight = Math.tan(THREE.MathUtils.degToRad(camera.fov * .5)) * depth;
  const halfWidth = halfHeight * camera.aspect;
  const offset = new THREE.Vector3(-halfWidth * .53, halfHeight * (-.46 + .025 * Math.sin(time * 1.9)), -depth);
  ship.position.copy(camera.localToWorld(offset));
  ship.quaternion.copy(camera.quaternion);
  ship.rotateY(.48 + .075 * Math.sin(time * .68));
  ship.rotateX(-.16);
  const scale = Math.min(halfHeight, halfWidth) * .104;
  ship.scale.set(hullLengthScale * scale, scale, scale);
  ship.visible = true;
  if (ship.parent !== scene) scene.add(ship);
}
