import { exportShip } from '../nautilusgl/export-ship.mjs';
// UN blue is the digital equivalent of Pantone 2925 in the UN brand guide.
export const unescoLivery = {
  hull: 0xffffff,
  underside: 0x16628c,
  trim: 0x009edb,
  fittings: 0x009edb,
  glass: 0x0876a8,
  glassGlow: 0x093b62,
  lamp: 0xf6fcff,
  lampGlow: 0xb9e8ff,
  metalness: .12,
  roughness: .31,
};
exportShip('src/main/assets/', unescoLivery, { parked: true });
