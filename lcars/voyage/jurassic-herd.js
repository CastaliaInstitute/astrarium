import * as THREE from '../vendor/three.module.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const smooth = THREE.MathUtils.smoothstep;
const clamp = THREE.MathUtils.clamp;
const tau = Math.PI * 2;

// Joint landmarks are in the source meshes' own units, with +Z pointing forward.
const species = {
  brachiosaurus: {
    split: .17, tail: -.23, neck: [0, -.04, .47], tailRoot: [0, -.49, -.19],
    fore: [[.15, -.50, .395], [.15, -.73, .402], [.15, -.931, .438]],
    hind: [[.132, -.51, -.065], [.135, -.723, -.035], [.13, -.934, -.080]],
    period: 2.68, speed: .82, lift: .28, drop: .25, phases: [0, .50, .32, .82]
  },
  stegosaurus: {
    split: .20, tail: -.28, neck: [0, -.085, .45], tailRoot: [0, -.15, -.23],
    fore: [[.213, -.232, .308], [.215, -.412, .365], [.192, -.553, .477]],
    hind: [[.202, -.175, -.110], [.216, -.360, -.123], [.165, -.553, -.052]],
    period: 1.94, speed: .69, lift: .18, drop: .13, phases: [0, .50, .23, .73]
  }
};

function makeRig(source, spec, scale, seed, placement) {
  const body = new THREE.Bone();
  const neck = new THREE.Bone();
  const tail = new THREE.Bone();
  neck.position.set(...spec.neck);
  tail.position.set(...spec.tailRoot);
  const bones = [body, neck, tail];
  const legs = spec.phases.map((phase, i) => {
    const side = i % 2 ? -1 : 1;
    const [hip, knee, foot] = (i < 2 ? spec.fore : spec.hind).map(([x, y, z]) => V(x * side, y, z));
    const segments = [new THREE.Bone(), new THREE.Bone(), new THREE.Bone()];
    segments[0].position.copy(hip);
    segments[1].position.copy(knee);
    segments[2].position.copy(foot);
    bones.push(...segments);
    const upper = V().subVectors(knee, hip), lower = V().subVectors(foot, knee);
    const tangent = V().subVectors(foot, hip).normalize();
    const bend = upper.clone().addScaledVector(tangent, -upper.dot(tangent)).normalize();
    return { phase, hip, knee, foot, segments, upper, lower, bend, a: upper.length(), b: lower.length() };
  });

  const geometry = source.geometry.clone();
  const position = geometry.attributes.position;
  const indices = new Uint16Array(position.count * 4);
  const weights = new Float32Array(position.count * 4);
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
    const index = (z > spec.split ? 0 : 2) + (x >= 0 ? 0 : 1);
    const leg = legs[index], start = 3 + 3 * index;
    const blend = (1 - smooth(y, leg.hip.y - .12, leg.hip.y + .06)) *
      smooth(Math.abs(x), .038, .095) * smooth(z, spec.tail - .04, spec.tail + .10);
    const low = 1 - smooth(y, leg.knee.y - .11, leg.knee.y + .105);
    const toes = 1 - smooth(y, leg.foot.y + .023, leg.foot.y + .12);
    if (blend > .001) {
      indices.set([0, start, start + 1, start + 2], i * 4);
      weights.set([1 - blend, blend * (1 - low), blend * low * (1 - toes), blend * low * toes], i * 4);
    } else {
      const head = smooth(y, spec.neck[1] - .10, spec.neck[1] + .20) *
        smooth(z, spec.neck[2] - .16, spec.neck[2] + .10);
      const rear = (1 - smooth(z, spec.tail - .31, spec.tail)) * (1 - head);
      indices.set([0, 1, 2, 0], i * 4);
      weights.set([1 - head - rear, head, rear, 0], i * 4);
    }
  }
  geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(indices, 4));
  geometry.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weights, 4));
  const mesh = new THREE.SkinnedMesh(geometry, source.material.clone());
  mesh.add(...bones);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.frustumCulled = false;
  mesh.castShadow = mesh.receiveShadow = true;

  source.geometry.computeBoundingBox();
  const floor = source.geometry.boundingBox.min.y;
  const actor = new THREE.Group();
  actor.userData.id = placement.id;
  actor.scale.setScalar(scale);
  actor.add(mesh);
  mesh.position.y = -floor;

  const { x, z, heading, turningRadius } = placement;
  const travel = spec.speed * spec.period;
  const planted = .76;
  const pose = V(), contact = V(), nextContact = V(), footPosition = V();
  const hipPosition = V(), kneePosition = V(), direction = V(), elbow = V(), actualFoot = V();
  const upperDirection = V(), lowerDirection = V();

  function path(out, seconds) {
    const angle = heading + seconds * spec.speed / turningRadius;
    return out.set(x + turningRadius * (Math.cos(heading) - Math.cos(angle)), angle,
      z + turningRadius * (Math.sin(angle) - Math.sin(heading)));
  }

  function footAt(out, leg, seconds, groundHeight) {
    path(out, seconds);
    const angle = out.y;
    const localZ = leg.foot.z * scale + .5 * travel * planted;
    out.x += leg.foot.x * scale * Math.cos(angle) + localZ * Math.sin(angle);
    out.z += -leg.foot.x * scale * Math.sin(angle) + localZ * Math.cos(angle);
    out.y = groundHeight(out.x, out.z);
  }

  function step(seconds, groundHeight) {
    path(pose, seconds);
    const angle = pose.y;
    actor.position.set(pose.x, groundHeight(pose.x, pose.z), pose.z);
    actor.rotation.y = angle;
    const beat = tau * (seconds / spec.period + seed);
    const bodyLift = (-spec.drop + .043 * Math.cos(beat * 2)) / scale;
    body.position.y = bodyLift;
    neck.position.y = spec.neck[1] + bodyLift;
    neck.rotation.set(.034 * Math.sin(beat), .058 * Math.sin(beat * .55 + seed), .025 * Math.cos(beat));
    tail.position.y = spec.tailRoot[1] + bodyLift;
    tail.rotation.y = .105 * Math.sin(beat + .65);

    for (const leg of legs) {
      const cycle = seconds / spec.period + leg.phase + seed;
      const phase = cycle - Math.floor(cycle);
      const touchdown = seconds - phase * spec.period;
      footAt(contact, leg, touchdown, groundHeight);
      footPosition.copy(contact);
      if (phase > planted) {
        const swing = (phase - planted) / (1 - planted);
        footAt(nextContact, leg, touchdown + spec.period, groundHeight);
        footPosition.lerp(nextContact, smooth(swing, 0, 1));
        footPosition.y = groundHeight(footPosition.x, footPosition.z) + spec.lift * Math.sin(Math.PI * swing) ** 1.35;
      }
      footPosition.sub(actor.position).multiplyScalar(1 / scale);
      const fx = footPosition.x, fz = footPosition.z;
      footPosition.set(fx * Math.cos(angle) - fz * Math.sin(angle),
        footPosition.y + leg.foot.y, fx * Math.sin(angle) + fz * Math.cos(angle));
      hipPosition.copy(leg.hip);
      hipPosition.y += bodyLift;
      direction.subVectors(footPosition, hipPosition);
      const length = clamp(direction.length(), Math.abs(leg.a - leg.b) + .001, leg.a + leg.b - .001);
      direction.normalize();
      const along = (leg.a ** 2 - leg.b ** 2 + length ** 2) / (2 * length);
      elbow.copy(leg.bend).addScaledVector(direction, -leg.bend.dot(direction)).normalize();
      kneePosition.copy(hipPosition).addScaledVector(direction, along)
        .addScaledVector(elbow, Math.sqrt(Math.max(0, leg.a ** 2 - along ** 2)));
      actualFoot.copy(hipPosition).addScaledVector(direction, length);
      const [upperBone, lowerBone, footBone] = leg.segments;
      upperBone.position.copy(hipPosition);
      upperBone.quaternion.setFromUnitVectors(upperDirection.copy(leg.upper).normalize(),
        direction.subVectors(kneePosition, hipPosition).normalize());
      lowerBone.position.copy(kneePosition);
      lowerBone.quaternion.setFromUnitVectors(lowerDirection.copy(leg.lower).normalize(),
        direction.subVectors(actualFoot, kneePosition).normalize());
      footBone.position.copy(actualFoot);
    }
  }

  return { actor, step };
}

export function createHerd(source, name, height, placements) {
  source.geometry.computeBoundingBox();
  const scale = height / (source.geometry.boundingBox.max.y - source.geometry.boundingBox.min.y);
  return placements.map((place, i) => makeRig(source, species[name], scale, i * .23 + .08, { ...place, id: name }));
}
