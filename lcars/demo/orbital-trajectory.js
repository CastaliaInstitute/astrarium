import { Vector3 } from '../vendor/three.module.js';

// Geocentric inertial coordinates in km and seconds. Earth GM from JPL DE440.
export const earthRadiusKm = 6371;
export const earthGM = 398600.435507;
export const orbitAltitudeKm = 400;
export const inclination = 28.5 * Math.PI / 180;
export const burnSeconds = 46;
const thrustNewtons = 2 * 85000;
const wetMassKg = 24000;
const massFlow = thrustNewtons / (345 * 9.80665);
const orbitRadius = earthRadiusKm + orbitAltitudeKm;

function acceleration(position, velocity, thrust) {
  return position.clone().multiplyScalar(-earthGM / position.length() ** 3)
    .addScaledVector(velocity, thrust / velocity.length());
}

function step(state, time, dt, thrusting) {
  const { position, velocity } = state;
  const accel = (p, v, t) => acceleration(p, v,
    thrusting ? thrustNewtons / (wetMassKg - massFlow * (t + burnSeconds)) / 1000 : 0);
  const half = dt / 2;
  const k1 = accel(position, velocity, time);
  const v2 = velocity.clone().addScaledVector(k1, half);
  const k2 = accel(position.clone().addScaledVector(velocity, half), v2, time + half);
  const v3 = velocity.clone().addScaledVector(k2, half);
  const k3 = accel(position.clone().addScaledVector(v2, half), v3, time + half);
  const v4 = velocity.clone().addScaledVector(k3, dt);
  const k4 = accel(position.clone().addScaledVector(v3, dt), v4, time + dt);
  return {
    position: position.clone().addScaledVector(velocity, dt / 6)
      .addScaledVector(v2, dt / 3).addScaledVector(v3, dt / 3).addScaledVector(v4, dt / 6),
    velocity: velocity.clone().addScaledVector(k1, dt / 6)
      .addScaledVector(k2, dt / 3).addScaledVector(k3, dt / 3).addScaledVector(k4, dt / 6)
  };
}

export function elements(state) {
  const { position, velocity } = state;
  const radius = position.length();
  const momentum = position.clone().cross(velocity);
  const eccentricity = velocity.clone().cross(momentum).divideScalar(earthGM)
    .sub(position.clone().divideScalar(radius)).length();
  const semimajor = 1 / (2 / radius - velocity.lengthSq() / earthGM);
  return {
    perigee: semimajor * (1 - eccentricity) - earthRadiusKm,
    apogee: semimajor * (1 + eccentricity) - earthRadiusKm,
    period: 2 * Math.PI * Math.sqrt(semimajor ** 3 / earthGM)
  };
}

// Solve backward from the intended cutoff state to get the preburn trajectory.
// Time zero is cutoff. Negative times contain the prograde burn and approach.
export function createInsertion() {
  const spacing = .25;
  const cutoff = {
    position: new Vector3(orbitRadius, 0, 0),
    velocity: new Vector3(0, Math.sin(inclination), -Math.cos(inclination))
      .multiplyScalar(Math.sqrt(earthGM / orbitRadius))
  };
  const approach = [cutoff];
  for (let index = 0; index < 120 / spacing; index++) {
    const time = -index * spacing;
    approach.push(step(approach[index], time, -spacing, time > -burnSeconds));
  }

  return time => {
    if (time >= 0) {
      const angle = time * Math.sqrt(earthGM / orbitRadius ** 3);
      const normal = cutoff.position.clone().cross(cutoff.velocity).normalize();
      return {
        position: cutoff.position.clone().applyAxisAngle(normal, angle),
        velocity: cutoff.velocity.clone().applyAxisAngle(normal, angle)
      };
    }
    const index = Math.floor(-time / spacing);
    if (index >= approach.length - 1) return approach.at(-1);
    const offset = time + index * spacing;
    return step(approach[index], -index * spacing, offset, time >= -burnSeconds);
  };
}
