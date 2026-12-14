import * as THREE from './vendor/three.module.js';

const format = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const screen = new THREE.Vector3();
const local = new THREE.Vector3();

export function planetDetails(planet) {
  const type = { jupiter: 'Gas giant', saturn: 'Gas giant', uranus: 'Ice giant', neptune: 'Ice giant' };
  return {
    title: planet.name, category: type[planet.id] ?? 'Rocky planet',
    facts: [['Mean radius', format.format(planet.radius / 1000) + ' km'],
      ['Mean distance from the Sun', format.format(planet.orbit) + ' AU']],
    links: [['NASA planet facts', `https://science.nasa.gov/${planet.id}/`]],
    target: planet
  };
}

export function starDetails(star) {
  const facts = [['Right ascension', format.format(star.ra) + '°'], ['Declination', format.format(star.dec) + '°']];
  if (Number.isFinite(star.distanceLy)) facts.unshift(['Distance from the Sun', format.format(star.distanceLy) + ' ly']);
  return {
    title: star.name ?? 'Catalog star',
    category: star.name ? 'Named star' : 'Sky catalog',
    facts,
    links: [[star.name ? 'SIMBAD star record' : 'SIMBAD sky cone search', star.name
      ? 'https://simbad.cds.unistra.fr/simbad/sim-id?Ident=' + encodeURIComponent(star.name)
      : 'https://simbad.cds.unistra.fr/simbad/sim-coo?Coord=' + encodeURIComponent(`${star.ra} ${star.dec}`) +
        '&CooFrame=ICRS&CooEpoch=J2000&CooEqui=2000&Radius=2&Radius.unit=arcmin']]
  };
}

const summits = [
  { title: 'Mount Everest', latitude: 27.9881, longitude: 86.9250, minimum: 7950,
    source: 'https://www.nepalmountains.com/mountain/sagarmatha-mount-everest/' },
  { title: 'Mont Blanc', latitude: 45.8328, longitude: 6.8650, minimum: 4250,
    source: 'https://www.britannica.com/place/Mont-Blanc-mountain-Europe' }
];

export function nearbySummit(latitude, longitude, height) {
  return summits.find(summit => height > summit.minimum && Math.hypot(
    latitude - summit.latitude,
    (longitude - summit.longitude) * Math.cos(latitude * Math.PI / 180)
  ) * 111195 < 650);
}

// Screen-space picking keeps stars selectable at both a few light-years and the edge of the sky sphere.
export function pickSkyPoint(groups, camera, ray, pointer, width, height) {
  let hit, bestScore = Infinity;
  for (const { points, getDetails, radius } of groups) {
    if (!points.visible) continue;
    const positions = points.geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      local.fromBufferAttribute(positions, i).applyMatrix4(points.matrixWorld);
      if (screen.subVectors(local, ray.origin).dot(ray.direction) <= 0) continue;
      screen.copy(local).project(camera);
      if (screen.z < -1 || screen.z > 1) continue;
      const dx = (screen.x - pointer.x) * width / 2, dy = (screen.y - pointer.y) * height / 2;
      const pixelDistance = dx * dx + dy * dy;
      const score = pixelDistance / (radius * radius);
      if (score > 1 || score >= bestScore) continue;
      bestScore = score;
      hit = { getDetails, index: i, point: local.clone() };
    }
  }
  return hit;
}

function appendLink(parent, name, url) {
  const link = document.createElement('a');
  link.href = url;
  link.textContent = name;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  parent.append(link);
}

async function nearbyPlaces(latitude, longitude, signal) {
  const endpoint = new URL('https://en.wikipedia.org/w/api.php');
  endpoint.search = new URLSearchParams({
    action: 'query', list: 'geosearch', gscoord: `${latitude.toFixed(5)}|${longitude.toFixed(5)}`,
    gsradius: '1800', gslimit: '4', format: 'json', origin: '*'
  });
  const response = await fetch(endpoint, { signal });
  if (!response.ok) throw new Error('Nearby places unavailable.');
  const result = await response.json();
  return result.query?.geosearch ?? [];
}

export function createInspector({ panel, title, type, facts, sources, close, plot, nearby, nearbyList, marker, onPlot, zoom, onOpen, onDismiss }) {
  let active, lookup;
  function dismiss() {
    lookup?.abort();
    active = null;
    panel.hidden = marker.hidden = true;
    onDismiss?.();
  }
  close.addEventListener('click', dismiss);
  plot.addEventListener('click', () => {
    if (!active?.target) return;
    onPlot(active.target);
    dismiss();
  });
  zoom?.addEventListener('click', () => {
    active?.zoom?.();
    dismiss();
  });
  function open(info, point, layer, preview = false) {
    lookup?.abort();
    active = { ...info, point, layer, preview };
    title.textContent = info.title;
    type.textContent = info.category;
    facts.replaceChildren();
    for (const [name, value] of info.facts ?? []) {
      const dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = name;
      dd.textContent = value;
      facts.append(dt, dd);
    }
    sources.replaceChildren();
    for (const [name, url] of info.links ?? []) appendLink(sources, name, url);
    sources.hidden = sources.childElementCount === 0;
    plot.hidden = !info.target;
    if (zoom) {
      zoom.hidden = !info.zoom;
      zoom.textContent = info.zoomLabel ?? 'Zoom into object';
    }
    nearby.hidden = true;
    nearbyList.replaceChildren();
    panel.hidden = false;
    onOpen?.(info, preview);
    if (preview || !info.nearby) return;
    const controller = new AbortController();
    lookup = controller;
    const timeout = setTimeout(() => controller.abort(), 7000);
    nearbyPlaces(info.nearby.latitude, info.nearby.longitude, controller.signal)
      .then(places => {
        if (controller.signal.aborted) return;
        for (const place of places) {
          if (!Number.isInteger(place.pageid) || !Number.isFinite(place.dist)) continue;
          const item = document.createElement('li');
          appendLink(item, place.title, 'https://en.wikipedia.org/?curid=' + place.pageid);
          item.append(' · ' + Math.round(place.dist).toLocaleString() + ' m');
          nearbyList.append(item);
        }
        nearby.hidden = nearbyList.childElementCount === 0;
        nearby.open = !nearby.hidden;
      }).catch(() => {}).finally(() => clearTimeout(timeout));
  }
  function update(camera, layer) {
    if (!active) return;
    if (layer !== active.layer) return dismiss();
    screen.copy(active.point).applyMatrix4(camera.matrixWorldInverse);
    if (screen.z >= 0) { marker.hidden = true; return; }
    screen.copy(active.point).project(camera);
    marker.hidden = Math.abs(screen.x) > 1 || Math.abs(screen.y) > 1 || Math.abs(screen.z) > 1;
    if (!marker.hidden) {
      marker.style.left = (screen.x + 1) * 50 + '%';
      marker.style.top = (1 - screen.y) * 50 + '%';
    }
  }
  function preview(info, point, layer) {
    if (active && !active.preview) return false;
    if (active?.title === info.title && active.layer === layer) active.point = point;
    else open(info, point, layer, true);
    return true;
  }
  function dismissPreview() {
    if (active?.preview) dismiss();
  }
  function pinPreview() {
    if (!active?.preview) return false;
    active.preview = false;
    return true;
  }
  return { open, dismiss, update, preview, dismissPreview, pinPreview };
}
