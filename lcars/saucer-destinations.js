import { gettysburgCourse } from './battles/atlas.js';
import { hanaumaBay } from './saucer-reef.js?v=319';
import { landmarks } from './saucer-landmark-catalog.js?v=364';
import * as THREE from './vendor/three.module.js';
import { solarPlanets } from './saucer-flight-scale.js?v=283';

const earth = [
  ['london', 'London', 51.5074, -.1278], ['new-york', 'New York', 40.7128, -74.0060],
  ['tokyo', 'Tokyo', 35.6762, 139.6503], ['sydney', 'Sydney', -33.8688, 151.2093],
  ['cape-town', 'Cape Town', -33.9249, 18.4241], ['denver', 'Denver', 39.7392, -104.9903],
  ['pacific', 'Open Pacific', 0, -150], ['cape-canaveral', 'Cape Canaveral', 28.3922, -80.6077]
].map(([id, name, latitude, longitude]) => ({ type: 'earth', id, name, latitude, longitude })).concat(hanaumaBay, landmarks);
earth.unshift(gettysburgCourse);

// J2000 directions and rounded distances. The planet entries below use their host systems' positions.
export const galaxies = [
  ['m31', 'Andromeda Galaxy (M31)', 10.6847, 41.2688, 2500000],
  ['m33', 'Triangulum Galaxy (M33)', 23.4621, 30.6602, 2900000],
  ['lmc', 'Large Magellanic Cloud', 80.89, -69.756, 163000],
  ['m87', 'Virgo A (M87)', 187.7059, 12.3911, 53500000]
].map(([id, name, ra, dec, distance]) => ({ type: 'galaxy', id, name, ra, dec, distance }));

let catalog;
export function getExoplanets() {
  if (!catalog) {
    catalog = fetch(new URL('./exoplanets.json', import.meta.url))
      .then(response => {
        if (!response.ok) throw new Error('Exoplanet catalog unavailable.');
        return response.json();
      })
      .then(({ planets }) => {
        // Some default planetary rows omit the distance even though their host is measured.
        // TRAPPIST-1 is 12.43 pc (NASA Exoplanet Archive / Gaia astrometry).
        const hostDistances = new Map([['TRAPPIST-1', 12.43]]);
        for (const planet of planets) {
          if (Number.isFinite(planet.sy_dist) && planet.sy_dist > 0) {
            hostDistances.set(planet.hostname, planet.sy_dist);
          }
        }
        return planets.flatMap(planet => {
          const parsecs = planet.sy_dist > 0 ? planet.sy_dist : hostDistances.get(planet.hostname);
          if (!Number.isFinite(planet.ra) || !Number.isFinite(planet.dec) || !Number.isFinite(parsecs)) return [];
          return [{ type: 'exoplanet', id: planet.pl_name, name: planet.pl_name, host: planet.hostname,
            ra: planet.ra, dec: planet.dec, distance: parsecs * 3.2615638 }];
        });
      })
      .catch(error => { catalog = null; throw error; });
  }
  return catalog;
}

export async function resolveCourse(params) {
  const type = params.get('course');
  const target = params.get('destination');
  if (type === 'earth' && target === 'coordinates') {
    const lat = params.get('latitude'), lon = params.get('longitude');
    if (lat === null || lon === null || !lat.trim() || !lon.trim()) return null;
    const latitude = Number(lat), longitude = Number(lon);
    if (Number.isFinite(latitude) && Math.abs(latitude) <= 90 &&
        Number.isFinite(longitude) && Math.abs(longitude) <= 180) {
      return { type, id: target, name: `${latitude.toFixed(3)}°, ${longitude.toFixed(3)}°`, latitude, longitude };
    }
    return null;
  }
  if (type === 'earth') return earth.find(place => place.id === target);
  if (type === 'galaxy') return galaxies.find(galaxy => galaxy.id === target);
  if (type === 'solar') return solarPlanets.find(planet => planet.id === target);
  if (type === 'exoplanet') return (await getExoplanets()).find(planet => planet.id === target);
  return null;
}

export function findNamedDestination(normalizedName, normalize) {
  for (const destination of [...earth, ...solarPlanets, ...galaxies]) {
    const label = destination.name.split(' (')[0];
    if ([destination.name, label, destination.id, ...(destination.aliases || [])].some(name => normalize(name) === normalizedName)) return destination;
  }
  return null;
}

export function courseParams(target) {
  const result = new URLSearchParams({ course: target.type, destination: target.id });
  if (target.type === 'earth' && target.id === 'coordinates') {
    result.set('latitude', target.latitude);
    result.set('longitude', target.longitude);
  }
  return result;
}

export function galacticPosition(target) {
  const ra = THREE.MathUtils.degToRad(target.ra), dec = THREE.MathUtils.degToRad(target.dec);
  const x = Math.cos(dec) * Math.cos(ra), y = Math.cos(dec) * Math.sin(ra), z = Math.sin(dec);
  // ICRS to Galactic J2000. The flight frame places the Sun at +X from the galactic center.
  const towardCenter = -.05487556*x - .87343709*y - .48383502*z;
  const azimuth = .49410943*x - .44482963*y + .74698224*z;
  const north = -.86766615*x - .19807637*y + .45598378*z;
  return new THREE.Vector3(26000 - target.distance * towardCenter, target.distance * north, target.distance * azimuth);
}

export function createCoursePicker({ form, type, destination, query, coordinateBox, latitude, longitude, status, onCourse }) {
  const featured = ['Proxima Cen b', 'TRAPPIST-1 e', 'Kepler-186 f', 'TOI-700 d', 'K2-18 b'];
  let planets = [];
  let request = 0;

  function render() {
    const selection = destination.value;
    const kind = type.value;
    query.hidden = kind !== 'exoplanet';
    query.disabled = query.hidden;
    destination.disabled = false;
    destination.replaceChildren();
    const text = query.value.trim().toLowerCase();
    const options = kind === 'earth' ? earth : kind === 'solar' ? solarPlanets : kind === 'galaxy' ? galaxies :
      text ? planets.filter(p => `${p.name} ${p.host}`.toLowerCase().includes(text)).slice(0, 30) :
        featured.map(name => planets.find(p => p.name === name)).filter(Boolean);
    for (const item of options) destination.add(new Option(item.name, item.id));
    if (kind === 'earth') destination.add(new Option('Enter coordinates', 'coordinates'));
    if (!destination.options.length) {
      destination.add(new Option(kind === 'exoplanet' && !planets.length ? 'Loading catalog…' : 'No matching destinations', ''));
    }
    if ([...destination.options].some(option => option.value === selection)) destination.value = selection;
    showCoordinates();
  }

  function showCoordinates() {
    coordinateBox.hidden = type.value !== 'earth' || destination.value !== 'coordinates';
    latitude.disabled = longitude.disabled = coordinateBox.hidden;
  }

  type.addEventListener('change', async () => {
    const token = ++request;
    status.textContent = '';
    render();
    if (type.value !== 'exoplanet' || planets.length) return;
    try {
      planets = await getExoplanets();
      if (token === request) render();
    } catch {
      if (token === request) status.textContent = 'Exoplanet catalog unavailable.';
    }
  });
  query.addEventListener('input', render);
  destination.addEventListener('change', showCoordinates);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const params = new URLSearchParams({ course: type.value, destination: destination.value,
      latitude: latitude.value, longitude: longitude.value });
    const token = request;
    try {
      const target = await resolveCourse(params);
      if (token !== request) return;
      if (target) onCourse(target);
      else status.textContent = 'Choose a destination.';
    } catch {
      status.textContent = 'Destination data unavailable.';
    }
  });
  render();
}

export { earth as earthDestinations };
