import * as THREE from "../vendor/three.module.js";
const source = new URL("./gaia-dr3-bright.f32", import.meta.url);
const catalogCount = 4e4;
let pendingCatalog;
function gaiaCatalog() {
  pendingCatalog ?? (pendingCatalog = fetch(source).then(async (response) => {
    if (!response.ok) throw new Error("Gaia DR3 catalog unavailable.");
    const data = new DataView(await response.arrayBuffer());
    if (data.byteLength !== catalogCount * 20) throw new Error("Incomplete Gaia DR3 catalog.");
    return Array.from({ length: catalogCount }, (_, index) => {
      const offset = index * 20;
      return {
        ra: data.getFloat32(offset, true),
        dec: data.getFloat32(offset + 4, true),
        magnitude: data.getFloat32(offset + 8, true),
        color: data.getFloat32(offset + 12, true),
        parallax: data.getFloat32(offset + 16, true)
      };
    });
  }).catch((error) => {
    pendingCatalog = void 0;
    throw error;
  }));
  return pendingCatalog;
}
function equatorialDirection({ ra, dec }, vector = new THREE.Vector3()) {
  return vector.set(Math.cos(dec) * Math.cos(ra), Math.sin(dec), Math.cos(dec) * Math.sin(ra));
}
function gaiaPoints(catalog, { radius, size = 1.25, position, brightness = 1 } = {}) {
  const points = new Float32Array(catalog.length * 3);
  const colors = new Float32Array(points.length);
  const location = new THREE.Vector3();
  const { clamp } = THREE.MathUtils;
  for (const [i, star] of catalog.entries()) {
    if (position) position(star, location);
    else equatorialDirection(star, location).multiplyScalar(radius);
    location.toArray(points, i * 3);
    const hue = Number.isFinite(star.color) ? clamp((star.color + 0.3) / 3.5, 0, 1) : 0.42;
    const light = clamp(0.29 * 10 ** (-0.16 * (star.magnitude - 5)) * brightness, 0.015, 1);
    colors.set([light * (0.73 + 0.27 * hue), light * (0.94 - 0.2 * hue), light * (1 - 0.49 * hue)], i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(points, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const stars = new THREE.Points(geometry, new THREE.PointsMaterial({
    vertexColors: true,
    size,
    sizeAttenuation: false,
    transparent: true,
    depthWrite: false,
    fog: false,
    toneMapped: false
  }));
  stars.name = "Gaia DR3 starfield";
  stars.frustumCulled = false;
  return stars;
}
export {
  equatorialDirection,
  gaiaCatalog,
  gaiaPoints
};
