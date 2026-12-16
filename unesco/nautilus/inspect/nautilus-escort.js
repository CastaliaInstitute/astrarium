import * as THREE from '/lcars/vendor/three.module.js';
import { unescoLivery } from './unesco-livery.js';
import { createAluminumSaucer } from '/lcars/models/aluminum-saucer.js';

function framingDistance(distance) {
  const scaled = distance * .57;
  const transition = THREE.MathUtils.clamp(1.26 - scaled, 0, .24);
  return scaled < 1.02 ? scaled : 1.14 - transition * transition / .48;
}

export function escortPosition(camera, distance, position) {
  const framing = framingDistance(distance);
  position.set(-.29 * framing * Math.min(1, camera.aspect * .75), -.12 * framing, -framing);
  return camera.localToWorld(position);
}

export function createNautilusEscort(scene, { globe = false } = {}) {
  const { ship, headlights, setUnderway, setPaint, updateLandingGear } = createAluminumSaucer();
  ship.name = 'Nautilus';
  setPaint(unescoLivery);
  setUnderway(true);
  updateLandingGear(false);
  scene.add(ship);
  const hull = new THREE.Box3().setFromObject(ship).getBoundingSphere(new THREE.Sphere());
  const hullRadius = hull.radius + hull.center.length();

  const axis = new THREE.Vector3(0, -1, 0);
  const up = new THREE.Vector3();
  const heading = new THREE.Vector3();
  const course = new THREE.Vector3();
  const side = new THREE.Vector3();
  const orientation = new THREE.Matrix4();
  const direction = new THREE.Vector3();
  const position = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const angle = .18;
  const cone = new THREE.CylinderGeometry(.006, Math.tan(angle), 1, 24, 1, true)
    .translate(0, -.5, 0);
  const haze = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {hazeStrength:{value:1}},
    vertexShader: `
      varying float reach;
      varying vec3 surfaceNormal, eye;
      void main() {
        vec4 point = modelViewMatrix * vec4(position, 1.);
        reach = -position.y;
        surfaceNormal = normalMatrix * normal;
        eye = -point.xyz;
        gl_Position = projectionMatrix * point;
      }
    `,
    fragmentShader: `
      uniform float hazeStrength;
      varying float reach;
      varying vec3 surfaceNormal, eye;
      void main() {
        float facing = abs(dot(normalize(surfaceNormal), normalize(eye)));
        float fade = smoothstep(0., .10, reach) * (1. - smoothstep(.3, 1., reach));
        gl_FragColor = vec4(.75, .89, 1., .23 * hazeStrength * (0.25 + 0.75 * facing) * fade);
      }
    `,
  });
  const fixtures = headlights.map((lens) => {
    const light = new THREE.SpotLight(0xc9edff, 5, 0, angle, .82, 2);
    const beam = new THREE.Mesh(cone, haze);
    beam.name = lens.name + ' inspection beam';
    scene.add(light, light.target, beam);
    return { lens, light, beam };
  });

  function positionNautilus(camera, target, distance, show, lampsOn, power = 7, minimumRadius, forward, placement, hazeStrength = 1) {
    haze.uniforms.hazeStrength.value = hazeStrength;
    ship.visible = show;
    if (show) {
      const framing = framingDistance(distance);
      ship.position.copy(escortPosition(camera, distance, position));
      ship.scale.setScalar(.050 * framing * Math.min(1, camera.aspect));
      if (placement) {
        ship.position.lerp(placement.ship, placement.weight);
        ship.scale.lerp(placement.scale, placement.weight);
      }
      if (minimumRadius) {
        const safeRadius = minimumRadius(ship.position) + hullRadius * ship.scale.x;
        if (ship.position.length() < safeRadius) ship.position.setLength(safeRadius);
      }
      if (globe && forward && forward.lengthSq() > 1e-18) direction.copy(forward).normalize();
      else direction.subVectors(target, ship.position).normalize();
      if (placement) direction.lerp(placement.forward, placement.weight).normalize();
      // Keep the hull level relative to the ground even when the camera looks down.
      if (globe) up.copy(ship.position).normalize();
      else up.set(0, 1, 0);
      const pitch = THREE.MathUtils.clamp(direction.dot(up), -1, 1) * .1;
      direction.projectOnPlane(up);
      if (direction.lengthSq() < 1e-6) direction.copy(heading).projectOnPlane(up);
      if (direction.lengthSq() < 1e-6) {
        direction.setFromMatrixColumn(camera.matrixWorld, 0).cross(up).negate();
      }
      // Hold a steady chase view through steep descents and near-vertical approaches.
      if (globe) {
        course.setFromMatrixColumn(camera.matrixWorld, 0).cross(up).negate().normalize();
        const turn = Math.atan2(side.crossVectors(course, direction).dot(up), course.dot(direction));
        const chaseTurn = THREE.MathUtils.clamp(turn, -.12, .12);
        direction.copy(course).applyAxisAngle(up, THREE.MathUtils.lerp(chaseTurn, turn, placement?.weight ?? 0));
      }
      heading.copy(direction).normalize();
      direction.copy(heading).addScaledVector(up, pitch).normalize();
      side.crossVectors(direction, up).normalize();
      up.crossVectors(side, direction).normalize();
      orientation.makeBasis(direction, up, side);
      ship.quaternion.setFromRotationMatrix(orientation);
    }

    for (const { lens, light, beam } of fixtures) {
      light.visible = beam.visible = show && lampsOn;
      lens.material.emissiveIntensity = lampsOn ? 2.2 : 0;
      if (!light.visible) continue;
      lens.getWorldPosition(light.position);
      // Steer each lamp from its own lens, never through the hull.
      aim.subVectors(target, light.position);
      const range = Math.max(aim.length(), ship.scale.x);
      const axial = aim.dot(direction);
      aim.addScaledVector(direction, -axial);
      const lateral = aim.length();
      const maxTilt = 1.15;
      aim.multiplyScalar(Math.min(1, range * Math.sin(maxTilt) / Math.max(lateral, 1e-9)));
      aim.addScaledVector(direction, Math.sqrt(Math.max(0, range*range - aim.lengthSq())));
      aim.add(light.position);
      light.target.position.copy(aim);
      const reach = aim.distanceTo(light.position);
      light.intensity = power * reach * reach;
      beam.position.copy(light.position);
      beam.quaternion.setFromUnitVectors(axis, aim.sub(light.position).normalize());
      beam.scale.set(reach, reach, reach);
    }
  }
  positionNautilus.pose = {ship,direction};
  positionNautilus.fixtures = fixtures;
  return positionNautilus;
}
