// Nautilus cabin coordinates in local ship units.
export const rearStationX = -.39;
export function rearStationView(side) {
  return [[rearStationX, .90, side * .31], [rearStationX, .655, side * .94]];
}
