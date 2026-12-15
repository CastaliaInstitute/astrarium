import * as THREE from './vendor/three.module.js';
import { DRACOLoader } from './vendor/DRACOLoader.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { TilesRenderer, GoogleCloudAuthPlugin } from './vendor/tiles-renderer.js?v=273';

function earthToLocal(latitude, longitude, height) {
  const lat = THREE.MathUtils.degToRad(latitude), lon = THREE.MathUtils.degToRad(longitude);
  const sinLat = Math.sin(lat), cosLat = Math.cos(lat);
  const sinLon = Math.sin(lon), cosLon = Math.cos(lon);
  const eccentricitySquared = 6.69437999014e-3;
  const primeVertical = 6378137 / Math.sqrt(1 - eccentricitySquared * sinLat ** 2);
  const origin = new THREE.Vector3(
    (primeVertical + height) * cosLat * cosLon,
    (primeVertical + height) * cosLat * sinLon,
    (primeVertical * (1 - eccentricitySquared) + height) * sinLat
  );
  const east = new THREE.Vector3(-sinLon, cosLon, 0);
  const up = new THREE.Vector3(cosLat * cosLon, cosLat * sinLon, sinLat);
  const south = new THREE.Vector3(sinLat * cosLon, sinLat * sinLon, -cosLat);
  return new THREE.Matrix4().set(
    east.x, east.y, east.z, -east.dot(origin),
    up.x, up.y, up.z, -up.dot(origin),
    south.x, south.y, south.z, -south.dot(origin),
    0, 0, 0, 1
  );
}

let geoidGrid;
async function heightAboveEllipsoid(site, elevation) {
  // GEOID18 undulation from NOAA (public domain), at the bundled launch coordinates.
  if (site.latitude === 40.3356 && site.longitude === -105.585) return elevation - 12.249;
  // Quarter-degree samples of https://cdn.proj.org/us_noaa_g2018u0.tif, in signed centimetres.
  const columns = 281, rows = 137;
  const x = (site.longitude + 130) * 4, y = (58 - site.latitude) * 4;
  if (x < 0 || x > columns - 1 || y < 0 || y > rows - 1) throw new Error('No GEOID18 coverage');
  geoidGrid ??= fetch('./earth-landing/noaa-geoid18-quarter-degree.i16').then(async response => {
    if (!response.ok) throw new Error('Could not load vertical datum grid');
    const buffer = await response.arrayBuffer();
    if (buffer.byteLength !== columns * rows * 2) throw new Error('Invalid vertical datum grid');
    return new DataView(buffer);
  }).catch(error => {
    geoidGrid = null;
    throw error;
  });

  const grid = await geoidGrid;
  const col = Math.min(Math.floor(x), columns - 2), row = Math.min(Math.floor(y), rows - 2);
  const sample = (c, r) => grid.getInt16((r * columns + c) * 2, true) * .01;
  const north = THREE.MathUtils.lerp(sample(col, row), sample(col + 1, row), x - col);
  const south = THREE.MathUtils.lerp(sample(col, row + 1), sample(col + 1, row + 1), x - col);
  return elevation + THREE.MathUtils.lerp(north, south, y - row);
}

export function createGoogleTerrain({ scene, renderer, camera, status, attribution, sources }) {
  let tiles, decoder, baseTerrain;
  let generation = 0;
  let deadline = 0;
  let shown = false;

  function showTiles(visible, credits = '') {
    if (baseTerrain) baseTerrain.group.visible = !visible;
    attribution.hidden = !visible;
    if (sources.textContent !== credits) sources.textContent = credits;
    if (shown !== visible) {
      shown = visible;
      if (visible) status.textContent = 'Google Maps 3D scenery · USGS ground physics';
    }
  }

  function disable(message = 'USGS aerial scenery active.') {
    generation++;
    showTiles(false);
    if (tiles) {
      scene.remove(tiles.group);
      tiles.dispose();
      decoder.dispose();
      tiles = decoder = null;
    }
    status.textContent = message;
  }

  async function setSite(site, terrain) {
    showTiles(false);
    baseTerrain = terrain;
    if (!tiles) return;

    const current = ++generation;
    tiles.group.visible = false;
    deadline = 0;
    status.textContent = 'Aligning Google Maps scenery…';
    let height;
    try {
      height = site.ellipsoidHeight ?? await heightAboveEllipsoid(site, terrain.elevation);
    } catch {
      if (current === generation) disable('Could not align Google Maps at this site. USGS scenery is active.');
      return;
    }
    if (current !== generation) return;
    tiles.group.matrix.copy(earthToLocal(site.latitude, site.longitude, height));
    if (site.localFrame) tiles.group.matrix.premultiply(site.localFrame);
    tiles.group.matrixWorldNeedsUpdate = true;
    tiles.group.visible = true;
    deadline = performance.now() + 30000;
    status.textContent = 'Loading Google Maps 3D Tiles…';
  }

  function enable(key, site, terrain) {
    disable();
    tiles = new TilesRenderer();
    tiles.registerPlugin(new GoogleCloudAuthPlugin({ apiToken: key }));
    tiles.setCamera(camera);
    tiles.group.matrixAutoUpdate = false;
    decoder = new DRACOLoader().setDecoderPath(new URL('./vendor/draco/', import.meta.url).href).setWorkerLimit(2);
    const loader = new GLTFLoader(tiles.manager).setDRACOLoader(decoder);
    tiles.manager.addHandler(/\.(?:glb|gltf)(?:[?#]|$)/i, loader);
    tiles.addEventListener('load-error', ({ tile }) => {
      if (!tile) {
        status.textContent = 'Google Maps rejected the tileset request. Check the API key, billing, and Map Tiles API settings.';
        showTiles(false);
        deadline = 0;
        tiles.group.visible = false;
      }
    });
    scene.add(tiles.group);
    return setSite(site, terrain);
  }

  function update(now) {
    if (!tiles?.group.visible) return;
    camera.updateMatrixWorld();
    tiles.group.updateMatrixWorld(true);
    tiles.setResolutionFromRenderer(camera, renderer);
    tiles.update();
    if (!tiles.group.visible) return;
    const visible = tiles.visibleTiles.size > 0;
    showTiles(visible, visible ? tiles.getAttributions()
      .filter(credit => credit.type === 'string').map(credit => credit.value).filter(Boolean).join('; ') : '');
    if (visible) deadline = 0;
    else if (deadline && now > deadline) disable('Google Maps tiles did not load. USGS scenery is active.');
  }

  return { enable, disable, setSite, update };
}
