import * as THREE from './vendor/three.module.js';

const nws = 'https://api.weather.gov';
const openMeteo = 'https://api.open-meteo.com/v1/forecast';
const latestWindow = 2 * 60 * 60 * 1000;
const refreshInterval = 5 * 60 * 1000;
const directions = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
const cloudCover = { CLR: 0, SKC: 0, FEW: .2, SCT: .42, BKN: .75, OVC: 1, VV: 1 };

async function request(url, signal) {
  const response = await fetch(url, { signal, headers: { Accept: 'application/geo+json' } });
  if (!response.ok) throw new Error('NWS weather data unavailable');
  return response.json();
}

function parseObservation(station, properties) {
  const timestamp = Date.parse(properties.timestamp);
  const detail = [properties.textDescription, ...(properties.presentWeather || []).map(item => item.rawString)].join(' ');
  const temperature = properties.temperature?.value;
  const wind = properties.windSpeed?.value;
  if (!Number.isFinite(timestamp) || timestamp > Date.now() + 10 * 60000 ||
      ![temperature, wind, properties.visibility?.value].some(Number.isFinite) && !properties.textDescription) return null;
  const direction = properties.windDirection?.value;
  const visibility = properties.visibility?.value;
  const fog = /fog|mist|haze|\b(?:FG|BR|HZ)\b/i.test(detail);
  const snow = /snow|ice pellets|\b[+-]?(?:SH)?SN\b/i.test(detail);
  const rain = /rain|drizzle|thunderstorm|\b[+-]?(?:SH|FZ)?(?:RA|DZ)\b/i.test(detail);
  return {
    station, timestamp, temperature, wind, direction, visibility,
    description: properties.textDescription || 'Conditions reported',
    cover: Math.max(0, ...(properties.cloudLayers || []).map(layer => cloudCover[layer.amount] || 0)),
    fog, precipitation: snow ? 'snow' : rain ? 'rain' : null,
    heavy: /heavy|thunderstorm/i.test(detail)
  };
}

async function lookupGlobalWeather({ latitude, longitude }, signal) {
  const url = new URL(openMeteo);
  url.search = new URLSearchParams({
    latitude: latitude.toFixed(3), longitude: longitude.toFixed(3), timeformat: 'unixtime',
    current: 'temperature_2m,wind_speed_10m,wind_direction_10m,weather_code,cloud_cover,visibility'
  });
  const response = await fetch(url, { signal, cache: 'no-store' });
  if (!response.ok) throw new Error('Open-Meteo weather unavailable');
  const { current } = await response.json();
  const code = current?.weather_code;
  if (!Number.isFinite(current?.time) || !Number.isFinite(code)) return null;
  const fog = code === 45 || code === 48;
  const snow = [71, 73, 75, 77, 85, 86].includes(code);
  const rain = !snow && code >= 51;
  const storm = code >= 95;
  const description = storm ? 'Thunderstorms' : snow ? 'Snow' : rain ? 'Rain' :
    fog ? 'Fog' : ['Clear', 'Mostly clear', 'Partly cloudy', 'Overcast'][code] || 'Current conditions';
  return {
    timestamp: current.time * 1000, temperature: current.temperature_2m, wind: current.wind_speed_10m,
    direction: current.wind_direction_10m, visibility: current.visibility,
    cover: (current.cloud_cover ?? 0) / 100, fog, description,
    precipitation: snow ? 'snow' : rain ? 'rain' : null,
    heavy: storm || [65, 75, 82, 86].includes(code)
  };
}

function fresh(report) {
  return !!report && Date.now() - report.timestamp <= latestWindow;
}

export function createSiteWeather({ scene, status, attribution, groundHeight, changeAtmosphere, global = false }) {
  const positions = new Float32Array(420 * 3);
  const streaks = new Float32Array(positions.length * 2);
  const snowGeometry = new THREE.BufferGeometry();
  const rainGeometry = new THREE.BufferGeometry();
  snowGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  rainGeometry.setAttribute('position', new THREE.BufferAttribute(streaks, 3).setUsage(THREE.DynamicDrawUsage));
  const snow = new THREE.Points(snowGeometry,
    new THREE.PointsMaterial({ color: 0xffffff, size: .085, transparent: true, opacity: .84, depthWrite: false }));
  const rain = new THREE.LineSegments(rainGeometry,
    new THREE.LineBasicMaterial({ color: 0xcbe0fa, transparent: true, opacity: .56, depthWrite: false }));
  for (const effect of [snow, rain]) {
    effect.visible = false;
    effect.frustumCulled = false;
    scene.add(effect);
  }

  const wrap = THREE.MathUtils.euclideanModulo;
  const wind = new THREE.Vector3();
  let site, lookup, interval, report, stations, preferred;
  let previousType;
  let offline = false;

  function presentation() {
    let message = site ? 'Weather unavailable' : 'Weather off';
    const current = fresh(report);
    if (report) {
      const time = new Date(report.timestamp).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
      message = (!current || offline ? 'Last report · ' : '') + report.description;
      if (Number.isFinite(report.temperature)) message += ` · ${Math.round(report.temperature)} °C`;
      if (Number.isFinite(report.wind)) {
        const direction = Number.isFinite(report.direction) && report.wind > 0
          ? directions[Math.round(wrap(report.direction, 360) / 22.5) % 16] + ' ' : '';
        message += ` · Wind ${direction}${Math.round(report.wind)} km/h`;
      }
      attribution.textContent = global ? `Open-Meteo · model at ${time}` :
        `NWS ${report.station} · observed ${time}`;
      attribution.href = global ? 'https://open-meteo.com/' :
        nws + '/stations/' + report.station + '/observations/latest';
      attribution.hidden = false;
    } else {
      attribution.hidden = true;
    }
    status.textContent = message;

    const active = current ? report : null;
    changeAtmosphere({
      cover: active?.cover || 0,
      visibility: active?.visibility,
      fog: !!active?.fog
    });

    wind.set(0, 0, 0);
    if (Number.isFinite(active?.wind) && Number.isFinite(active?.direction)) {
      const angle = THREE.MathUtils.degToRad(active.direction);
      wind.set(-Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(active.wind / 3.6);
    }
    const count = active?.heavy ? 420 : 220;
    snowGeometry.setDrawRange(0, count);
    rainGeometry.setDrawRange(0, count * 2);
    snow.visible = active?.precipitation === 'snow';
    rain.visible = active?.precipitation === 'rain';
  }

  async function lookupWeather(target, signal) {
    if (!stations) {
      const key = `${target.latitude.toFixed(4)},${target.longitude.toFixed(4)}`;
      const point = await request(nws + '/points/' + key, signal);
      const stationList = new URL(point.properties.observationStations);
      if (stationList.origin !== nws) throw new Error('Unexpected weather station endpoint');
      const list = await request(stationList, signal);
      if (signal.aborted) return null;
      stations = list.features.map(feature => feature.properties.stationIdentifier)
        .filter(id => typeof id === 'string' && /^[A-Z0-9]{3,8}$/.test(id)).slice(0, 8);
    }
    const read = async station => {
      try {
        const data = await request(nws + '/stations/' + station + '/observations/latest', signal);
        return parseObservation(station, data.properties);
      } catch {
        return null;
      }
    };
    let newest;
    if (preferred) {
      newest = await read(preferred);
      if (fresh(newest)) return newest;
    }
    const remaining = stations.filter(id => id !== preferred);
    for (let start = 0; start < remaining.length && !signal.aborted; start += 4) {
      const candidates = await Promise.all(remaining.slice(start, start + 4).map(read));
      const current = candidates.find(fresh);
      if (current) return current;
      for (const candidate of candidates) {
        if (candidate && (!newest || candidate.timestamp > newest.timestamp)) newest = candidate;
      }
    }
    return newest;
  }

  async function refresh() {
    if (!site || lookup) return;
    const controller = new AbortController();
    lookup = controller;
    const timer = setTimeout(() => controller.abort(), 18000);
    try {
      const next = await (global ? lookupGlobalWeather(site, controller.signal) : lookupWeather(site, controller.signal));
      if (lookup !== controller) return;
      offline = !next;
      if (next && (!report || next.timestamp >= report.timestamp || fresh(next))) {
        preferred = next.station;
        report = next;
      }
      presentation();
    } catch {
      if (lookup !== controller) return;
      offline = true;
      presentation();
    } finally {
      clearTimeout(timer);
      if (lookup === controller) lookup = null;
    }
  }

  function setSite(next) {
    lookup?.abort();
    lookup = null;
    site = next;
    stations = null;
    preferred = null;
    report = null;
    offline = false;
    clearInterval(interval);
    presentation();
    if (!site) return;
    status.textContent = 'Checking local weather…';
    refresh();
    interval = setInterval(() => { if (!document.hidden) refresh(); }, refreshInterval);
  }

  window.addEventListener('online', refresh);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && site) {
      presentation();
      const now = Date.now();
      if (!report || now - report.timestamp >= refreshInterval) refresh();
    }
  });

  function update(dt, camera, vehicle, enabled = true) {
    const active = enabled && fresh(report) ? report : null;
    snow.visible = active?.precipitation === 'snow';
    rain.visible = active?.precipitation === 'rain';
    const type = active?.precipitation;
    const reset = type !== previousType;
    previousType = type;
    if (!type) return;
    const fallsAsRain = type === 'rain';
    const count = snowGeometry.drawRange.count;
    const fall = fallsAsRain ? 16 : 2;
    const span = 88;
    for (let index = 0; index < count; index++) {
      const i = index * 3;
      let x = positions[i] + wind.x * dt, y = positions[i + 1] - fall * dt, z = positions[i + 2] + wind.z * dt;
      if (reset || Math.abs(x - camera.x) > span / 2 || Math.abs(z - camera.z) > span / 2 ||
          y < Math.max(camera.y - 16, groundHeight(x, z))) {
        x = camera.x + (Math.random() - .5) * span;
        z = camera.z + (Math.random() - .5) * span;
        y = camera.y + (reset ? Math.random() * 42 - 10 : 28 + Math.random() * 8);
      }
      // Keep precipitation effects outside the cabin and hull.
      if (Math.abs(y - vehicle.y) < 8 && Math.hypot(x - vehicle.x, z - vehicle.z) < 17) y = vehicle.y + 8.3;
      positions.set([x, y, z], i);
      if (fallsAsRain) streaks.set([x, y, z, x - .024 * wind.x, y + .38, z - .024 * wind.z], i * 2);
    }
    if (fallsAsRain) rainGeometry.attributes.position.needsUpdate = true;
    else snowGeometry.attributes.position.needsUpdate = true;
  }
  return { setSite, update };
}
