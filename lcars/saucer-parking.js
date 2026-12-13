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

export async function findParking(latitude, longitude, isLand, signal) {
  if (Math.abs(latitude) > 85) return null;
  const area = `(around:350,${latitude.toFixed(3)},${longitude.toFixed(3)})`;
  const query = `[out:json][timeout:5];(way["amenity"="parking"]${area};` +
    `way["service"="driveway"]["area"="yes"]${area};way["service"="driveway"]["area:highway"="service"]${area};` +
    `way["building"]${area};);out geom;`;
  const url = new URL('https://overpass-api.de/api/interpreter');
  url.searchParams.set('data', query);
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('Parking map is unavailable');
  const data = await response.json();
  if (data.remark || !Array.isArray(data.elements)) throw new Error('Parking map is unavailable');
  return chooseParking(data.elements, latitude, longitude, isLand);
}
