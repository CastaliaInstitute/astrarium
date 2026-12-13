import { Pbf, VectorTile } from './vendor/parking-vector-tile.js';
import { earthRadius } from './saucer-flight-scale.js?v=283';

const searchRadius = 250;
// North–south footprint in metres, including the port stairs and clearance.
const halfWidth = 11;
const halfLength = 18;
const metresPerDegree = Math.PI / 180 * earthRadius;
const grid = 8;

function contains(polygon, x, y) {
  let inside = false;
  for (const [[ax, ay], [bx, by]] of polygon.edges) {
    if ((ay > y) !== (by > y) && x < ax + (bx - ax) * (y - ay) / (by - ay)) inside = !inside;
  }
  return inside;
}

function touchesFootprint(polygon, x, y) {
  if (x + halfWidth < polygon.west || x - halfWidth > polygon.east ||
      y + halfLength < polygon.south || y - halfLength > polygon.north) return false;
  return polygon.edges.some(([[ax, ay], [bx, by]]) => {
    if (Math.min(ax, bx) > x + halfWidth || Math.max(ax, bx) < x - halfWidth ||
        Math.min(ay, by) > y + halfLength || Math.max(ay, by) < y - halfLength) return false;
    const dx = bx - ax, dy = by - ay;
    return Math.abs(dx * (y - ay) - dy * (x - ax)) <= Math.abs(dx) * halfLength + Math.abs(dy) * halfWidth;
  });
}

export function chooseParking(elements, latitude, longitude, isLand) {
  const eastMetresPerDegree = metresPerDegree * Math.cos(latitude * Math.PI / 180);
  if (!Array.isArray(elements) || Math.abs(latitude) > 85) return null;

  const parking = [];
  const buildings = [];
  for (const { tags = {}, geometry } of elements) {
    if (!Array.isArray(geometry) || geometry.length < 4 ||
        !geometry.every(point => Number.isFinite(point?.lat) && Number.isFinite(point?.lon))) continue;
    const first = geometry[0], last = geometry.at(-1);
    if (first.lat !== last.lat || first.lon !== last.lon) continue;
    const points = geometry.map(({ lat, lon }) => [
      (((lon - longitude + 540) % 360) - 180) * eastMetresPerDegree, (lat - latitude) * metresPerDegree
    ]);
    const xs = points.map(([x]) => x), ys = points.map(([, y]) => y);
    const polygon = {
      west: Math.min(...xs), east: Math.max(...xs), south: Math.min(...ys), north: Math.max(...ys),
      edges: points.slice(0, -1).map((point, index) => [point, points[index + 1]])
    };
    if (tags.building && tags.building !== 'no') {
      buildings.push(polygon);
      continue;
    }
    if (tags.location === 'underground' || tags.area === 'no') continue;
    if (tags.amenity === 'parking' && (!tags.parking || tags.parking === 'surface')) {
      parking.push({ ...polygon, kind: 'parking area' });
    } else if (tags.service === 'driveway' && (tags.area === 'yes' || tags['area:highway'] === 'service')) {
      parking.push({ ...polygon, kind: 'driveway' });
    }
  }

  let best = null;
  let nearest = searchRadius;
  for (const lot of parking) {
    const minX = Math.max(lot.west + halfWidth, -searchRadius);
    const maxX = Math.min(lot.east - halfWidth, searchRadius);
    const minY = Math.max(lot.south + halfLength, -searchRadius);
    const maxY = Math.min(lot.north - halfLength, searchRadius);
    if (minX > maxX || minY > maxY) continue;
    function test(x, y) {
      const distance = Math.hypot(x, y);
      if (distance >= nearest || !contains(lot, x, y) || touchesFootprint(lot, x, y)) return;
      if (buildings.some(building => contains(building, x, y) || touchesFootprint(building, x, y))) return;
      const lat = latitude + y / metresPerDegree;
      const lon = ((longitude + x / eastMetresPerDegree + 540) % 360) - 180;
      if (!isLand(lat, lon)) return;
      best = { latitude: lat, longitude: lon, distance, kind: lot.kind };
      nearest = distance;
    }
    test(0, 0);
    test((minX + maxX) / 2, (minY + maxY) / 2);
    for (let y = minY + grid / 2; y < maxY; y += grid) {
      for (let x = minX + grid / 2; x < maxX; x += grid) test(x, y);
    }
  }
  return best;
}

const zoom = 15;
const tileCount = 2 ** zoom;

function tilesNear(latitude, longitude) {
  const deltaLat = searchRadius / metresPerDegree;
  const deltaLon = deltaLat / Math.cos(latitude * Math.PI / 180);
  const tileX = lon => Math.floor((lon + 180) / 360 * tileCount);
  const tileY = lat => Math.floor((1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) * tileCount / 2);
  const tiles = [];
  for (let y = tileY(latitude + deltaLat); y <= tileY(latitude - deltaLat); y++) {
    for (let x = tileX(longitude - deltaLon); x <= tileX(longitude + deltaLon); x++) {
      tiles.push([(x + tileCount) % tileCount, y]);
    }
  }
  return tiles;
}

export function parkingTileElements(bytes, x, y) {
  const tile = new VectorTile(new Pbf(bytes));
  const elements = [];
  function add(ring, tags) {
    elements.push({ tags, geometry: ring.map(([lon, lat]) => ({ lon, lat })) });
  }

  for (const key of ['amenities', 'highways', 'buildings']) {
    const layer = tile.layers[key];
    for (let index = 0; index < (layer?.length ?? 0); index++) {
      const feature = layer.feature(index);
      if (feature.type !== 3) continue;
      let tags = feature.properties;
      if (key === 'buildings') tags = { ...tags, building: 'yes' };
      else if (key === 'highways' && tags.service === 'driveway' && tags.tunnel !== 'yes' && tags.covered !== 'yes') {
        tags = { ...tags, area: 'yes' };
      } else if (key === 'amenities' && ['parking', 'parking_space'].includes(tags.amenity) &&
                 tags.indoor !== 'yes' && tags.covered !== 'yes' && !(Number(tags.level) < 0)) {
        tags = { ...tags, amenity: 'parking' };
      } else continue;
      const geometry = feature.toGeoJSON(x, y, zoom).geometry;
      const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
      for (const [outer, ...holes] of polygons) {
        add(outer, tags);
        for (const hole of holes) add(hole, { building: 'yes' });
      }
    }
  }
  return elements;
}

export async function findParking(latitude, longitude, isLand, signal) {
  if (Math.abs(latitude) > 85) return null;
  const neighbors = tilesNear(latitude, longitude);
  if (neighbors.length > 9) return null;
  const tiles = await Promise.all(neighbors.map(async ([x, y]) => {
    const url = `https://tiles.openstreetmap.us/vector/sourdough/${zoom}/${x}/${y}.mvt`;
    const response = await fetch(url, { signal });
    if (!response.ok) throw new Error('Parking map is unavailable');
    if (response.status === 204) return [];
    return parkingTileElements(new Uint8Array(await response.arrayBuffer()), x, y);
  }));
  return chooseParking(tiles.flat(), latitude, longitude, isLand);
}
