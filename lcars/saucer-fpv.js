import * as THREE from './vendor/three.module.js';

const clamp = THREE.MathUtils.clamp;
const up = new THREE.Vector3(0, 1, 0);

export function createFlightFeed(renderer, mount, excluded, width = 480, height = 240) {
  const target = new THREE.WebGLRenderTarget(width, height);
  const camera = new THREE.PerspectiveCamera(56, width / height, .18, 5000);
  const gatesScene = new THREE.Scene();
  const gateShape = new THREE.BoxGeometry(1, 1, 1);
  const gates = Array.from({ length: 4 }, (_, index) => {
    const frame = new THREE.Group();
    const material = new THREE.MeshBasicMaterial({
      color: index === 0 ? 0xffd487 : 0x5ce9fc, transparent: true,
      opacity: 1 - .16 * index, toneMapped: false, depthTest: false, depthWrite: false
    });
    for (const side of [-1, 1]) {
      const vertical = new THREE.Mesh(gateShape, material);
      vertical.position.x = side * .5;
      vertical.scale.set(.035, 1, .02);
      frame.add(vertical);
      const horizontal = new THREE.Mesh(gateShape, material);
      horizontal.position.y = side * .5;
      horizontal.scale.set(1, .035, .02);
      frame.add(horizontal);
    }
    gatesScene.add(frame);
    return frame;
  });
  const hudCanvas = document.createElement('canvas');
  hudCanvas.width = width;
  hudCanvas.height = height;
  const ink = hudCanvas.getContext('2d');
  const hudTexture = new THREE.CanvasTexture(hudCanvas);
  hudTexture.colorSpace = THREE.SRGBColorSpace;
  const hud = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({
    map: hudTexture, transparent: true, toneMapped: false, depthTest: false, depthWrite: false
  }));
  quad.frustumCulled = false;
  hud.add(quad);
  const hudCamera = new THREE.Camera();
  const bodyRotation = new THREE.Quaternion();
  const aim = new THREE.Vector3();
  const horizontal = new THREE.Vector3();
  const track = new THREE.Vector3();
  const point = new THREE.Vector3();
  const direction = new THREE.Vector3();

  let previousBearing, previousTime, turnRate = 0;
  function positionGates(now, velocity, scale, constrain) {
    horizontal.copy(velocity).setY(0);
    const horizontalSpeed = horizontal.length();
    if (horizontalSpeed < scale * .5) {
      horizontal.copy(aim).setY(0);
      if (horizontal.lengthSq() < .001) horizontal.set(1, 0, 0);
    }
    horizontal.normalize();
    const bearing = Math.atan2(horizontal.z, horizontal.x);
    const elapsed = (now - previousTime) / 1000;
    if (elapsed > 0 && elapsed < .5 && horizontalSpeed >= scale * .5) {
      const delta = Math.atan2(Math.sin(bearing - previousBearing), Math.cos(bearing - previousBearing));
      turnRate = THREE.MathUtils.lerp(turnRate, clamp(delta / elapsed, -.75, .75), .35);
    } else turnRate = 0;
    previousTime = now;
    previousBearing = bearing;

    const spacing = clamp(horizontalSpeed * .85, 25 * scale, 145 * scale);
    const slope = horizontalSpeed >= scale * .5 ? clamp(velocity.y / horizontalSpeed, -1.5, 1.5) :
      clamp(aim.y / Math.max(.1, Math.hypot(aim.x, aim.z)), -1.5, 1.5);
    let travelled = 0;
    point.copy(camera.position);
    for (const [index, gate] of gates.entries()) {
      // Use short midpoint steps so consecutive gates follow the same predicted turn.
      const step = spacing * (1 + .20 * index);
      const time = (travelled + step / 2) / Math.max(horizontalSpeed, 25 * scale);
      const angle = bearing + clamp(turnRate * time, -.85, .85);
      track.set(Math.cos(angle), 0, Math.sin(angle));
      point.addScaledVector(track, step);
      travelled += step;
      gate.position.set(point.x, camera.position.y + travelled * slope, point.z);
      gate.scale.set(12 * scale + spacing * .055, 6 * scale + spacing * .033, scale);
      constrain?.(gate.position, gate.scale.y * .5);
      direction.copy(gate.position).add(track);
      gate.lookAt(direction);
    }
  }

  function drawHud(speedLabel, headingLabel) {
    ink.clearRect(0, 0, width, height);
    ink.fillStyle = '#071521d9';
    ink.fillRect(0, 0, width, 30);
    ink.fillRect(0, height - 30, width, 30);
    ink.fillStyle = '#c9f8ff';
    ink.font = 'bold 19px monospace';
    ink.fillText('FPV', 12, 21);
    ink.textAlign = 'right';
    ink.fillText(headingLabel, width - 12, 21);
    ink.textAlign = 'left';
    ink.fillText(speedLabel, 12, height - 9);
    ink.textAlign = 'right';
    ink.fillText('FLIGHT PATH', width - 12, height - 9);
    ink.textAlign = 'left';
    hudTexture.needsUpdate = true;
  }

  return {
    target,
    render(scene, now, { velocity, scale = 1, far = 5000, constrain, speedLabel, headingLabel }) {
      mount.getWorldQuaternion(bodyRotation);
      aim.set(1, 0, 0).applyQuaternion(bodyRotation);
      camera.up.copy(up).applyQuaternion(bodyRotation);
      mount.localToWorld(camera.position.set(1.38, .72, 0));
      constrain?.(camera.position, .38 * scale);
      camera.near = .15 * scale;
      camera.far = far;
      camera.updateProjectionMatrix();
      direction.copy(camera.position).add(aim);
      camera.lookAt(direction);
      positionGates(now, velocity, scale, constrain);
      drawHud(speedLabel, headingLabel);

      const previousTarget = renderer.getRenderTarget();
      const autoClear = renderer.autoClear;
      const autoShadows = renderer.shadowMap.autoUpdate;
      const visibility = excluded.map(object => object.visible);
      try {
        excluded.forEach(object => { object.visible = false; });
        renderer.shadowMap.autoUpdate = false;
        renderer.setRenderTarget(target);
        renderer.autoClear = true;
        renderer.render(scene, camera);
        renderer.autoClear = false;
        renderer.render(gatesScene, camera);
        renderer.render(hud, hudCamera);
      } finally {
        excluded.forEach((object, index) => { object.visible = visibility[index]; });
        renderer.setRenderTarget(previousTarget);
        renderer.autoClear = autoClear;
        renderer.shadowMap.autoUpdate = autoShadows;
      }
    }
  };
}
