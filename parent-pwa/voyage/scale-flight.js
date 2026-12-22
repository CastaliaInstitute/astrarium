import * as THREE from '../vendor/three.module.js';
import { hullLengthScale } from '../models/aluminum-saucer.js?v=332';

const { lerp, smoothstep } = THREE.MathUtils;
const axis = new THREE.Vector3(0, 1, 0);

// Evaluate the same world-space flight in the live scene and in the reel.
// Capture the arrival axes once, so rotating the camera does not drag the ship along.
export function createInvestigationFlight(ship, scene) {
  const focus = new THREE.Vector3(), outward = new THREE.Vector3();
  const right = new THREE.Vector3(), up = new THREE.Vector3();
  const radial = new THREE.Vector3(), previous = new THREE.Vector3();
  const nose = new THREE.Vector3(), side = new THREE.Vector3(), top = new THREE.Vector3();
  const rotation = new THREE.Matrix4();
  const lamp = new THREE.SpotLight(0xc1eaff, 0, 0, .25, .67, 2);
  const lampAim = lamp.target;
  scene.add(lamp, lampAim);
  lamp.visible = false;
  let key, span, size, settledAt, horizontalSweep;

  function reference(camera, target, specimen) {
    key = specimen;
    settledAt = undefined;
    camera.updateMatrixWorld();
    outward.subVectors(camera.position, target).normalize();
    right.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    up.crossVectors(outward, right).normalize();
    span = Math.max(camera.near * 8, camera.position.distanceTo(target));
    size = span * .027 * Math.min(1, camera.aspect * 1.25);
    const horizontalField = Math.tan(THREE.MathUtils.degToRad(camera.fov * .5)) * camera.aspect;
    horizontalSweep = camera.aspect < .85 ? Math.min(.62, horizontalField * .78) : 1;
  }

  function position(result, target, radius, progress, surveyTime) {
    const approach = smoothstep(progress, 0, .51);
    const pass = smoothstep(progress, .44, 1);
    const restingSweep = .37 * Math.sin(surveyTime * .72) * smoothstep(surveyTime, 0, .86);
    const azimuth = (lerp(-1.07, -.73, approach) + pass * 1.74 + restingSweep) * horizontalSweep;
    const elevation = lerp(-.39, -.21, approach) + .43 * pass;
    const clearance = Math.max(span * .28, radius + size * 2.7);
    const arrivalRange = span * lerp(.39, .53, horizontalSweep);
    const range = lerp(Math.max(arrivalRange, clearance + span * .09), clearance, approach) + pass * span * .041;
    radial.copy(outward).multiplyScalar(Math.cos(azimuth) * Math.cos(elevation))
      .addScaledVector(right, Math.sin(azimuth) * Math.cos(elevation))
      .addScaledVector(up, Math.sin(elevation));
    return result.copy(target).addScaledVector(radial, range);
  }

  function show(camera, target, { specimen, radius = 0, progress, time }) {
    if (key !== specimen || span === undefined) reference(camera, target, specimen);
    const approach = smoothstep(progress, .18, .60);
    const inspection = approach * (1 - .45 * smoothstep(progress, .76, 1));
    if (progress < 1) settledAt = undefined;
    else settledAt ??= time;
    const surveyTime = settledAt === undefined ? 0 : Math.max(0, time - settledAt);
    position(ship.position, target, radius, progress, surveyTime);
    position(previous, target, radius, surveyTime >= .018 ? progress : Math.max(0, progress - .018),
      Math.max(0, surveyTime - .018));
    nose.subVectors(ship.position, previous);
    if (nose.lengthSq() < 1e-10) nose.copy(outward).negate();
    focus.subVectors(target, ship.position).normalize();
    nose.normalize().lerp(focus, .20 + .64 * inspection).normalize();
    side.crossVectors(nose, axis).normalize();
    top.crossVectors(side, nose).normalize();
    ship.quaternion.setFromRotationMatrix(rotation.makeBasis(nose, top, side));
    ship.rotateX(-.27 * Math.sin(Math.PI * approach) + .12 * smoothstep(progress, .52, .82));
    ship.scale.set(size * hullLengthScale, size, size);
    ship.visible = true;
    if (ship.parent !== scene) scene.add(ship);
    const illuminate = smoothstep(progress, .25, .51) * (1 - .62 * smoothstep(progress, .80, 1));
    lamp.visible = illuminate > .04;
    lamp.position.copy(ship.position).addScaledVector(nose, size * 2.1);
    lampAim.position.copy(target);
    lamp.intensity = span * span * .72 * illuminate;
    lamp.distance = lamp.position.distanceTo(target) + Math.max(radius, size * 4) + span * .20;
  }

  function clear() { lamp.visible = false; }
  return { show, clear, reset() { clear(); key = span = undefined; } };
}
