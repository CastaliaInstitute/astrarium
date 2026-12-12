import * as THREE from './vendor/three.module.js';

export const earthRadius = 6371000;
export const atmosphereHeight = 100000;
export const reentryHeight = 85000;
export const auMetres = 149597870700;
export const auLightYears = auMetres / 9460730472580800;
export const sunPosition = new THREE.Vector3(26000, 0, 0);
export const earthPosition = new THREE.Vector3(26000 + auLightYears, 0, 0);
const solarBoundary = 145 * auLightYears;
const galacticBoundary = 75000;

// Mean orbital distances (NASA Planet Sizes and Locations); phases are schematic.
export const solarPlanets = [
  ['mercury', 'Mercury', .387, .84, 0x958a79, 2439700],
  ['venus', 'Venus', .723, -1.08, 0xe0b96c, 6051800],
  ['earth', 'Earth', 1, 0, 0x477eab, earthRadius],
  ['mars', 'Mars', 1.524, .45, 0xb8643d, 3389500],
  ['jupiter', 'Jupiter', 5.203, -1.7, 0xd7a77a, 69911000],
  ['saturn', 'Saturn', 9.537, 2.5, 0xe2c582, 58232000],
  ['uranus', 'Uranus', 19.19, -2.5, 0x8ed5dc, 25362000],
  ['neptune', 'Neptune', 30.07, 1.85, 0x527bce, 24622000]
].map(([id, name, orbit, phase, color, radius]) => ({ type: 'solar', id, name, orbit, phase, color, radius }));

export function orbitalPosition(planet) {
  return new THREE.Vector3(planet.orbit * Math.cos(planet.phase), 0, planet.orbit * Math.sin(planet.phase));
}

export function spaceLayer(position) {
  if (position.distanceTo(sunPosition) <= solarBoundary) return 'solar';
  return position.length() <= galacticBoundary ? 'galaxy' : 'universe';
}

export function solarCoordinates(position, target = new THREE.Vector3()) {
  return target.copy(position).sub(sunPosition).multiplyScalar(1 / auLightYears);
}

export function spaceCruiseSpeed(position) {
  const earthDistance = position.distanceTo(earthPosition) / auLightYears;
  const sunDistance = position.distanceTo(sunPosition);
  if (sunDistance < solarBoundary) {
    const aboveEarth = Math.max(0, earthDistance - earthRadius / auMetres);
    return Math.min(24, 1.1e-6 + aboveEarth * .42) * auLightYears;
  }
  const interstellar = 24 * auLightYears + (sunDistance - solarBoundary) * .85;
  const outerGalaxy = 700 + Math.max(0, position.length() - galacticBoundary) * .06;
  return Math.min(interstellar, outerGalaxy);
}

export function atmosphereEntry(start, direction, travel, target) {
  // Test the whole step so warp cannot skip through Earth between frames.
  const relative = target.copy(start).sub(earthPosition);
  const radius = (earthRadius + reentryHeight) * auLightYears / auMetres;
  const along = relative.dot(direction);
  if (along >= 0) return false;
  relative.addScaledVector(direction, -along);
  const disc = radius * radius - relative.lengthSq();
  if (disc < 0) return false;
  const near = Math.sqrt(disc);
  const distance = -along - near;
  if (distance < 0 || distance > travel) return false;
  relative.addScaledVector(direction, -near).normalize();
  return true;
}
