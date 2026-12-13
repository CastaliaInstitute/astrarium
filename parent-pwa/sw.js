const SHELL_CACHE = 'atlas-shell-v306';
const OBSERVATION_CACHE = 'atlas-observation-v1';
const TERRAIN_CACHE = 'atlas-earth-terrain-v1';
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./projector/", "./projector/index.html", "./projector/install.html", "./projector/manifest.webmanifest", "./projector/input.js?v=284", "./saucer-projection.js?v=280", "./icon.svg", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png", "./favicon-32.png", "./favicon-16.png", "./terrain-projector.html", "./terrain-projector.js", "./nebula-volume.js?v=251", "./models/brass-nautilus-earth.webp","./saucer-flight.html","./saucer-flight.html?v=302","./saucer-flight.js?v=302", "./saucer-pilot.css?v=281", "./saucer-world.html","./saucer-world.html?v=306","./saucer-world.html?v=265","./saucer-world.js?v=306", "./saucer-thumbsticks.js?v=301", "./saucer-parking.js?v=300", "./vendor/parking-vector-tile.js", "./saucer-minimap.js?v=303","./saucer-missions.js?v=306","./saucer-mission-music.js?v=305","./vendor/tonejs-midi-2.0.28.js","./missions/mountain-king.mid","./missions/fur-elise.mid","./missions/new-world-largo.mp3", "./saucer-crew.html", "./saucer-crew.js?v=285","./earth-landing/noaa-global-relief.i16","./saucer-helm.js?v=268","./saucer-destinations.js?v=283", "./saucer-flight-scale.js?v=283","./saucer-weather.js?v=268","./saucer-daylight.js?v=268", "./saucer-daylight.js?v=292","./saucer-terrain.js?v=261", "./saucer-terrain.js?v=302","./earth-landing/dem.tif","./earth-landing/aerial.jpg","./earth-landing/cover.png","./sky/planets/earth.jpg","./saucer-preview.js?v=296","./models/aluminum-saucer.js?v=296","./models/aluminum-saucer.js?v=304","./saucer-paint.js?v=294","./models/hubble-nasa.glb", "./models/jwst-nasa.glb", "./vendor/GLTFLoader.js", "./vendor/DRACOLoader.js", "./vendor/geotiff.js", "./vendor/draco/draco_decoder.js", "./vendor/draco/draco_wasm_wrapper.js", "./vendor/draco/draco_decoder.wasm", "./vendor/utils/BufferGeometryUtils.js", "./vendor/utils/SkeletonUtils.js", "./observations/m16-hst/hubble-wfc3ir-volume.bin.gz?v=4", "./observations/earth-blue-marble.webp", "./observations/m16-jwst/gaia-dr3-wide-stars.json", "./sky/planets/mercury.jpg", "./sky/planets/venus.jpg", "./sky/planets/mars.jpg", "./sky/planets/jupiter.jpg", "./sky/planets/saturn.jpg", "./sky/planets/uranus.jpg", "./sky/planets/neptune.jpg", "./sky/planets/metadata.json", "./vendor/three.module.js", "./vendor/three.core.js", "./stars.json", "./hii-regions-dr3.bin.gz", "./named-stars.json", "./black-holes.json", "./quasars.dat", "./exoplanets.json", "./sounds/click.wav", "./sounds/select.wav", "./sounds/confirm.wav"];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL_CACHE).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== SHELL_CACHE && k !== OBSERVATION_CACHE && k !== TERRAIN_CACHE).map(k => caches.delete(k)))
  ));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin === 'https://api.weather.gov' || url.origin === 'https://tile.googleapis.com') return;
  if (url.pathname.startsWith('/api/v1/earth-terrain/')) {
    e.respondWith(caches.open(TERRAIN_CACHE).then(async cache => {
      const cached = await cache.match(e.request);
      if (cached) return cached;
      const response = await fetch(e.request);
      if (response.ok) e.waitUntil(cache.put(e.request, response.clone()));
      return response;
    }));
    return;
  }
  if (url.pathname.startsWith('/api/')) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).catch(async () => {
      const cache = await caches.open(SHELL_CACHE);
      return (await cache.match(e.request, { ignoreSearch: true })) ||
        (await cache.match('./index.html')) || cache.match('./');
    }));
    return;
  }
  const isObservationAsset = url.pathname.includes('/observations/');
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(response => {
        if (isObservationAsset && response.ok) {
          const copy = response.clone();
          e.waitUntil(caches.open(OBSERVATION_CACHE).then(cache => cache.put(e.request, copy)));
        }
        return response;
      });
    })
  );
});
