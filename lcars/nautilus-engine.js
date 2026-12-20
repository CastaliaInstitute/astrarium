// Shared vehicle model and physical scale for every Nautilus flight scene.
// A scene supplies its world units, terrain sampler and route, never a second hull.
import {createAluminumSaucer, hullMetresPerUnit, hullLengthScale, wheelClearance} from './models/aluminum-saucer.js?v=transform1';
export {hullMetresPerUnit,hullLengthScale,wheelClearance};
export const createNautilus = createAluminumSaucer;
// The stored value is a linear hull scale, independent of camera zoom.
const key = 'nautilus.hullPercent';
let percent = 100;
try {
  const value = Number(localStorage.getItem(key));
  if (Number.isInteger(value) && value >= 1 && value <= 100) percent = value;
} catch {}
export function hullFactor() { return percent / 100; }


export function setHullPercent(n, save=true) {
  if (!Number.isFinite(n)) return;
  percent = Math.min(100, Math.max(1, Math.round(n)));
  if (save) try { localStorage.setItem(key,String(percent)); } catch {}
}
export const flight = {
  get size() { return hullFactor(); },
  get metres() { return hullMetresPerUnit * this.size; },
  get clearance() { return wheelClearance * this.metres; },
  get chase() { return Math.pow(this.size, .78); },
  applyScale(ship, unit=hullMetresPerUnit, stretch=hullLengthScale) {
    ship.scale.set(stretch,1,1).multiplyScalar(unit * this.size);
  },
  follow(camera, position) {
    if (this.size === 1) return;
    camera.position.lerp(position,1-this.chase);
    camera.updateMatrixWorld();
  },
  speed(nominal) { return nominal * this.size; },
  groundLimit(grade, clearance) { return grade + clearance * this.size; },
  passage(throttle, turn, rise, dt, cruise, strafe, climb) {
    return {speed:this.speed(cruise)*throttle,
      across:turn*dt*strafe*Math.sqrt(this.size), lift:rise*dt*climb*Math.sqrt(this.size)};
  }
};
