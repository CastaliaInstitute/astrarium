import { gaiaCatalog, gaiaPoints } from '../sky/gaia-starfield.js';
import * as THREE from '../vendor/three.module.js';

export const impactSiteReference = 'https://impact.uwo.ca/impact-craters/map/?crater_id=26';
export const chicxulubStudy = 'https://doi.org/10.1038/s41467-020-15269-x';
const radius = 6371;
const gravity = 398600.4418;
const solarGravity = 132712440018;
const au = 149597870.7;
const beltEdge = 2.82;
const exampleAphelion = 3.16;
export const beltStudy = 'https://doi.org/10.1016/j.icarus.2021.114621';
const spin = 7.2921159e-5;
const radians = Math.PI / 180;
const latitude = 21.3 * radians, longitude = -89.5 * radians;
const vector = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { lerp, smoothstep } = THREE.MathUtils;
const up = vector(Math.cos(latitude) * Math.cos(longitude), Math.sin(latitude), -Math.cos(latitude) * Math.sin(longitude));
const east = vector(-Math.sin(longitude), 0, -Math.cos(longitude));
const north = vector(-Math.sin(latitude) * Math.cos(longitude), Math.cos(latitude), Math.sin(latitude) * Math.sin(longitude));
const northeast = north.clone().add(east).normalize();
const inclination = 60 * radians;
const site = up.clone().multiplyScalar(radius);
const crossTrack = vector().crossVectors(up, northeast).normalize();

function acceleration(position, mu) {
  return position.clone().multiplyScalar(-mu / position.length() ** 3);
}

function integrate(position, velocity, step, mu) {
  const before = acceleration(position, mu);
  position.addScaledVector(velocity, step).addScaledVector(before, .5 * step * step);
  velocity.addScaledVector(before.add(acceleration(position, mu)), .5 * step);
}

// Integrate backward in an Earth-centered inertial frame. The impact velocity is
// relative to the surface, so add the velocity of the rotating impact site first.
export function chicxulubTrajectory(lastSecond = 850) {
  const position = site.clone();
  const velocity = up.clone().multiplyScalar(-20 * Math.sin(inclination))
    .addScaledVector(northeast, -20 * Math.cos(inclination))
    .addScaledVector(east, spin * radius * Math.cos(latitude));
  const samples = [{ position: position.clone(), velocity: velocity.clone() }];
  for (let second = 1; second <= lastSecond; second++) {
    integrate(position, velocity, -1, gravity);
    samples.push({ position: position.clone(), velocity: velocity.clone() });
  }
  return samples;
}

// Select an illustrative Earth orbital phase that reaches the outer main belt.
// The phase and observed parent body are unconstrained by the crater.
export function outerBeltTrajectory(start = chicxulubTrajectory(850).at(-1)) {
  const relativePosition = start.position.clone(), relativeVelocity = start.velocity.clone();
  const sphereOfInfluence = au * (gravity / solarGravity) ** .4;
  let rewindSeconds = 850;
  while (relativePosition.length() < sphereOfInfluence) {
    integrate(relativePosition, relativeVelocity, -60, gravity);
    rewindSeconds += 60;
  }
  const tilt = 23.44 * radians;
  const axis = vector(0, Math.cos(tilt), Math.sin(tilt));
  const speed = Math.sqrt(solarGravity / au);
  function stateAt(phase) {
    const radial = vector(1, 0, 0).applyAxisAngle(axis, phase);
    const tangent = vector().crossVectors(axis, radial);
    const position = radial.multiplyScalar(au).add(relativePosition);
    const velocity = tangent.multiplyScalar(speed).add(relativeVelocity);
    const h = vector().crossVectors(position, velocity);
    const e = vector().crossVectors(velocity, h).divideScalar(solarGravity).sub(position.clone().normalize()).length();
    const energy = .5 * velocity.lengthSq() - solarGravity / position.length();
    const aphelion = energy < 0 ? -solarGravity / (2 * energy) * (1 + e) / au : Infinity;
    return { position, velocity, aphelion };
  }
  let match;
  for (let index = 1; index <= 360 && !match; index++) {
    let a = (index - 1) * radians, b = index * radians;
    let low = stateAt(a).aphelion - exampleAphelion;
    if (Math.sign(low) === Math.sign(stateAt(b).aphelion - exampleAphelion)) continue;
    for (let i = 0; i < 36; i++) {
      const mid = (a + b) * .5, value = stateAt(mid).aphelion - exampleAphelion;
      if (Math.sign(low) === Math.sign(value)) { a = mid; low = value; } else b = mid;
    }
    const trial = stateAt((a + b) * .5);
    if (trial.position.dot(trial.velocity) < 0) match = trial;
  }
  if (!match) throw new Error('No outward example trajectory found.');
  const track = [];
  const step = -6 * 3600;
  const { position, velocity } = match;
  for (let i = 0; i < 2200; i++) {
    track.push({ position: position.clone().divideScalar(au), rewindSeconds });
    if (position.length() / au >= 3.03) break;
    integrate(position, velocity, step, solarGravity);
    rewindSeconds -= step;
  }
  return { track, axis, aphelion: match.aphelion, sphereOfInfluence };
}

function irregularRock() {
  const geometry = new THREE.IcosahedronGeometry(5.5, 5);
  const points = geometry.attributes.position, colors = [];
  const p = vector(), dark = new THREE.Color(0x302921), light = new THREE.Color(0x8d7964);
  for (let i = 0; i < points.count; i++) {
    p.fromBufferAttribute(points, i);
    const broad = Math.sin(p.x * .94 + p.z * .68) * Math.cos(p.y * .93 - p.z * .28);
    const grit = Math.sin(p.x * 3.1 + p.y * 2.0) * Math.cos(p.z * 3.4);
    const tone = dark.clone().lerp(light, .5 + .25 * broad + .14 * grit);
    p.multiplyScalar(1 + .15 * broad + .045 * grit);
    points.setXYZ(i, p.x * 1.23, p.y * .86, p.z);
    colors.push(tone.r, tone.g, tone.b);
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: .92, emissive: 0xb94d16
  }));
}

function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ink = canvas.getContext('2d');
  const gradient = ink.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, '#ffedca');
  gradient.addColorStop(.20, '#ffd69be0');
  gradient.addColorStop(.51, '#fc8e3c77');
  gradient.addColorStop(1, '#dc401700');
  ink.fillStyle = gradient;
  ink.fillRect(0, 0, 128, 128);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export async function createChicxulub() {
  const group = new THREE.Group();
  const atlas = new THREE.TextureLoader().load(new URL('../observations/earth-blue-marble.webp', import.meta.url).href);
  atlas.colorSpace = THREE.SRGBColorSpace;
  atlas.anisotropy = 8;
  const earth = new THREE.Mesh(new THREE.SphereGeometry(radius, 160, 96),
    new THREE.MeshStandardMaterial({ map: atlas, roughness: .93, emissiveMap: atlas, emissive: 0x6e7e95, emissiveIntensity: .38 }));
  const regionalImagery = await new THREE.TextureLoader().loadAsync(
    new URL('./assets/earth-time/yucatan-aerial.webp', import.meta.url).href).catch(() => null);
  if (regionalImagery) {
    regionalImagery.colorSpace = THREE.SRGBColorSpace;
    regionalImagery.anisotropy = 8;
  }
  // EPSG:4326 bounds of the exported World Imagery tile, west/south/east/north.
  const regionalEarth = new THREE.Mesh(
    new THREE.SphereGeometry(radius + .03, 96, 80, 84 * radians, 12 * radians, 64 * radians, 10 * radians),
    new THREE.MeshStandardMaterial({ map: regionalImagery, emissiveMap: regionalImagery, emissive: 0x7e98a8,
      emissiveIntensity: .78, roughness: 1, transparent: true, depthWrite: false }));
  regionalEarth.visible = false;
  earth.add(regionalEarth);
  const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(radius + 97, 112, 64), new THREE.ShaderMaterial({
    side: THREE.FrontSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      varying vec3 radial, eye;
      void main() {
        vec4 p = modelMatrix * vec4(position, 1.);
        radial=normalize(position); eye=cameraPosition-p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }
    `,
    fragmentShader: `
      varying vec3 radial, eye;
      void main() {
        float horizon=pow(1.-clamp(dot(normalize(radial),normalize(eye)),0.,1.),4.);
        gl_FragColor=vec4(.19,.47,.89,.70*horizon);
      }
    `
  }));
  const asteroid = irregularRock(), glow = glowTexture();
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glow, color: 0xffffff, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  const wake = Array.from({ length: 25 }, (_, i) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glow, color: i < 6 ? 0xffd5a2 : 0xff995a, depthWrite: false, blending: THREE.AdditiveBlending
    }));
    sprite.scale.setScalar(11 + i * 1.7);
    return sprite;
  });
  const limit = 850;
  const samples = chicxulubTrajectory(limit);
  group.add(earth, atmosphere, asteroid, flare, ...wake);
  const catalog = await gaiaCatalog().catch(() => []);
  const starFieldRadius = 34000;
  const starField = gaiaPoints(catalog, { radius: starFieldRadius, size: 1.2, brightness: .93 });
  const outbound = vector(), tracking = vector(), eye = vector(), aim = vector(), peak = vector(), nose = vector();
  const basis = new THREE.Matrix4();

  function seconds(progress) {
    return .4 + (limit - 1.4) * progress ** 3.9;
  }

  function placeAsteroid(second, progress) {
    const index = Math.floor(second), fraction = second - index;
    const a = samples[index], b = samples[index + 1];
    asteroid.position.copy(a.position).lerp(b.position, fraction);
    outbound.copy(a.velocity).lerp(b.velocity, fraction).normalize().negate();
    const heat = 1 - smoothstep(asteroid.position.length() - radius, 20, 120);
    earth.rotation.y = -spin * second;
    asteroid.rotation.set(.26 + progress * .35, .12 + progress * 1.4, -.3);
    asteroid.material.emissiveIntensity = heat * .69;
    flare.visible = heat > .001;
    flare.position.copy(asteroid.position).addScaledVector(outbound, -4.8);
    flare.scale.setScalar(26 + heat * 11);
    flare.material.opacity = heat;
    for (const [i, sprite] of wake.entries()) {
      sprite.visible = heat > .001;
      sprite.position.copy(asteroid.position).addScaledVector(outbound, i * 3.3 + 1)
        .addScaledVector(crossTrack, Math.sin(i * 1.85 + second * .22) * i * .22);
      sprite.material.opacity = heat * .62 * (1 - i / wake.length) ** 2;
    }
  }

  const approachChart = [[-440, -170], [-240, -96], [-111, -39], [-46, -11], [0, 0]];
  const approachPath = new THREE.CatmullRomCurve3([
    vector(-440, 185, -170), vector(-240, 104, -96),
    vector(-111, 54, -39), vector(-46, 22, -11), vector(-21, 11, -4)
  ]);
  const local = vector(), along = vector(), toward = vector(), groundZero = vector();
  const spinAxis = vector(0, 1, 0);
  const siteRing = new THREE.Mesh(new THREE.RingGeometry(5.4, 5.85, 64),
    new THREE.MeshBasicMaterial({ color: 0xffd69b, transparent: true, opacity: .8, side: THREE.DoubleSide, depthWrite: false }));
  siteRing.renderOrder = 1;
  group.add(siteRing);

  function approachSeconds(progress) {
    return .4 + 31.6 * (1 - progress) ** 1.9;
  }

  function showApproach(camera, ship, progress, look) {
    const second = approachSeconds(progress);
    placeAsteroid(second, 0);
    atmosphere.visible = false;
    regionalEarth.visible = Boolean(regionalImagery);
    regionalEarth.material.opacity = 1;
    flare.material.depthTest = false;
    for (const sprite of wake) sprite.material.depthTest = false;
    const spinAngle = -spin * second;
    groundZero.copy(site).applyAxisAngle(spinAxis, spinAngle);
    local.copy(approachPath.getPointAt(progress));
    along.copy(approachPath.getTangentAt(progress));
    ship.position.copy(site).addScaledVector(east, local.x).addScaledVector(up, local.y)
      .addScaledVector(north, local.z).applyAxisAngle(spinAxis, spinAngle);
    nose.copy(east).multiplyScalar(along.x).addScaledVector(up, along.y)
      .addScaledVector(north, along.z).applyAxisAngle(spinAxis, spinAngle).normalize();
    tracking.crossVectors(nose, up).normalize();
    peak.crossVectors(tracking, nose).normalize();
    ship.quaternion.setFromRotationMatrix(basis.makeBasis(nose, peak, tracking));
    const scale = lerp(2.1, .66, progress);
    ship.scale.set(1.3 * scale, scale, scale);

    camera.up.copy(up);
    camera.position.copy(ship.position).addScaledVector(nose, -17 * scale)
      .addScaledVector(peak, scale * (15 + 8 * look.y))
      .addScaledVector(tracking, scale * (-14 + 12 * look.x));
    toward.copy(groundZero).lerp(asteroid.position, .25);
    toward.sub(ship.position).normalize();
    aim.copy(ship.position).addScaledVector(toward, 15 * scale)
      .addScaledVector(up, scale * lerp(.5, 4.5, progress));
    camera.lookAt(aim);
    camera.updateMatrixWorld();

    siteRing.visible = true;
    siteRing.position.copy(groundZero).multiplyScalar((radius + .65) / radius);
    siteRing.quaternion.setFromUnitVectors(vector(0, 0, 1), groundZero.clone().normalize());
  }

  function show(camera, ship, progress, look) {
    const second = seconds(progress);
    placeAsteroid(second, progress);
    atmosphere.visible = true;
    const regional = 1 - smoothstep(progress, .02, .35);
    regionalEarth.visible = Boolean(regionalImagery) && regional > 0;
    regionalEarth.material.opacity = regional;
    flare.material.depthTest = progress > .35;
    for (const sprite of wake) sprite.material.depthTest = progress > .35;
    siteRing.visible = false;
    const far = smoothstep(progress, .61, 1);
    const cameraRange = lerp(1, 5.0, far);
    eye.copy(asteroid.position).addScaledVector(outbound, cameraRange * lerp(12, 42, far))
      .addScaledVector(crossTrack, cameraRange * (34 + look.x * 22))
      .addScaledVector(up, cameraRange * (20 + look.y * 18));
    aim.copy(asteroid.position).addScaledVector(outbound, -3.5 * cameraRange)
      .addScaledVector(crossTrack, 4 * cameraRange);
    camera.up.copy(up);
    camera.position.copy(eye);
    // The far side of the star sphere is beyond its radius from this Earth-centered camera.
    camera.far = Math.max(camera.far, starFieldRadius + eye.length() + 1000);
    camera.lookAt(aim);
    ship.position.copy(eye).lerp(aim, .59).addScaledVector(crossTrack, 5.6 * cameraRange)
      .addScaledVector(up, -5.9 * cameraRange);
    nose.copy(outbound);
    tracking.crossVectors(nose, up).normalize();
    peak.crossVectors(tracking, nose).normalize();
    ship.quaternion.setFromRotationMatrix(basis.makeBasis(nose, peak, tracking));
    ship.scale.set(1.66 * cameraRange, 1.28 * cameraRange, 1.28 * cameraRange);
    camera.updateMatrixWorld();
  }
  const rocks = new THREE.Group();
  const { track, axis } = outerBeltTrajectory(samples.at(-1));
  const tangent = vector().crossVectors(axis, vector(1, 0, 0));
  const route = track.map(({ position }) => [position.x, position.dot(tangent)]);
  const encounterRoute = samples.filter((_, i) => i % 10 === 0).map(({ position }) => [
    position.dot(northeast) / radius, position.dot(up) / radius
  ]);
  const closeRock = irregularRock();
  closeRock.material.emissiveIntensity = .035;
  rocks.add(closeRock);
  const nearby = new THREE.InstancedMesh(closeRock.geometry, closeRock.material, 58);
  const model = new THREE.Object3D();
  for (let i = 0; i < nearby.count; i++) {
    const angle = i * 2.39996323, distance = 26 + i * 1.9;
    model.position.set(Math.cos(angle) * distance, Math.sin(i * 3.38) * 47, Math.sin(angle) * distance);
    model.rotation.set(i, i * .41, i * .72);
    model.scale.setScalar(.15 + (.5 + .5 * Math.cos(i * 4.81)) ** 3 * .62);
    model.updateMatrix();
    nearby.setMatrixAt(i, model.matrix);
  }
  rocks.add(nearby);
  function beltSample(progress) {
    return Math.min(track.length - 1, Math.floor(progress / .78 * (track.length - 1)));
  }
  function showBelt(camera, ship, progress, look) {
    const pass = smoothstep(progress, .12, 1);
    nearby.visible = progress > .56;
    camera.up.set(0, 1, 0);
    camera.position.set(21 + look.x * 15, 7 + look.y * 9, 39 - pass * 8);
    camera.lookAt(vector(1, -.2, 0));
    closeRock.rotation.set(.22 + pass * .16, .7 + pass * 1.4, -.22);
    ship.position.set(-9 + pass * 18, -1.9 + pass * 1.6, 6 - pass * 18);
    ship.rotation.set(0, 1.04 + .61 * pass, .06);
    ship.scale.set(2.4, 1.85, 1.85);
    camera.updateMatrixWorld();
  }
  function navigation(progress, heliocentric) {
    if (heliocentric) {
      const index = beltSample(progress), item = track[index];
      return {
        orbit: true, path: route, index, rings: [1, 1.524, 2.82, 3.24],
        heading: 'HELIOCENTRIC REWIND',
        telemetry: item.position.length().toFixed(2) + ' AU · ' + (item.rewindSeconds / 86400).toFixed(1) + ' days back'
      };
    }
    const second = seconds(progress), index = Math.floor(second / 10);
    return {
      orbit: true, path: encounterRoute, index, rings: [1],
      heading: 'EARTH ENCOUNTER REWIND',
      telemetry: second.toFixed(0) + ' seconds before impact'
    };
  }
  return { group, rocks, starField, show, showApproach, showBelt, navigation, seconds, approachSeconds, asteroid, groundZero,
    approachNavigation(progress) {
      const { x, z } = approachPath.getPointAt(progress);
      return { path: approachChart, position: [x, z], heading: 'APPROACH TO CHICXULUB',
        telemetry: approachSeconds(progress).toFixed(1) + ' seconds before impact' };
    },
    distance(progress) { return track[beltSample(progress)].position.length(); },
    rewindDays(progress) { return track[beltSample(progress)].rewindSeconds / 86400; }
  };
}
