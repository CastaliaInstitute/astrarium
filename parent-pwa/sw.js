const SHELL_CACHE = 'atlas-shell-v358';
const OBSERVATION_CACHE = 'atlas-observation-v1';
const TERRAIN_CACHE = 'atlas-earth-terrain-v1';
const LANDMARK_CACHE = 'atlas-landmarks-v1';
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./voyage/", "./voyage/index.html", "./voyage/body-mode.js?v=19", "./voyage/voyager-flight.js?v=2", "./voyage/assets/spacecraft/voyager1.json?v=2", "./voyage/assets/spacecraft/voyager-launch.mp4", "./voyage/assets/spacecraft/voyager-launch.jpg", "./voyage/assets/spacecraft/voyager-nasa.glb", "./voyage/body-helm.js?v=3", "./voyage/origins.js?v=3", "./voyage/stellar-approach.js", "./demo/galactic/flyby.html", "./demo/galactic/flyby.js?v=3", "./demo/galactic/assets/m51-hubble.jpg", "./demo/galactic/assets/m51-nircam.jpg", "./demo/galactic/assets/m51-miri.jpg", "./voyage/primordial-pool.js", "./voyage/earth-formation.js", "./voyage/aorta-flight.js?v=3", "./voyage/digestive-features.js?v=2", "./voyage/body-atlas.js?v=339", "./sky/sun-sdo-hmi.webp", "./voyage/earth-time.js?v=4", "./voyage/canyon-water.js", "./voyage/chicxulub.js?v=2", "./voyage/jurassic-herd.js", "./voyage/jurassic-landscape.js", "./voyage/scale-flight.js?v=2", "./voyage/human-reference-dna.js", "./voyage/chromosome-reference.js", "./voyage/cell-surface.js", "./voyage/dna-1bna.js", "./saucer-daylight.js?v=346", "./models/landmarks/taj-mahal.glb", "./models/landmarks/taj-mahal-dem.tif", "./voyage/assets/rods-sem-albedo.webp", "./voyage/assets/rods-sem-normal.webp", "./voyage/assets/cocci-sem-albedo.webp", "./voyage/assets/cocci-sem-normal.webp", "./voyage/matter-lens.js?v=5", "./voyage/digestive-features.js", "./voyage/bacteria.js?v=3", "./saucer-inspect.js?v=330", "./voyage/body-atlas.js?v=338", "./voyage/aorta-flight.js", "./voyage/microscope.js?v=7", "./projector/", "./projector/index.html", "./projector/install.html", "./projector/manifest.webmanifest", "./projector/input.js?v=284", "./saucer-projection.js?v=280", "./icon.svg", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png", "./favicon-32.png", "./favicon-16.png", "./terrain-projector.html", "./terrain-projector.js?v=345", "./nebula-volume.js?v=251", "./models/brass-nautilus-earth.webp","./saucer-flight.html","./saucer-flight.html?v=324","./saucer-flight.js?v=324", "./saucer-pilot.css?v=281", "./saucer-world.html","./saucer-world.html?v=358","./saucer-world.html?v=310","./saucer-world.html?v=265","./saucer-world.js?v=358","./saucer-dive-lights.js?v=321","./saucer-inspect.js?v=320","./saucer-landmarks.js?v=336","./saucer-stream-terrain.js?v=320", "./saucer-stream-terrain.js?v=336", "./models/landmarks/taj-marble.js","./saucer-reef.js?v=317","./saucer-reef.js?v=319","./saucer-reef-fish.js?v=319","./earth-landing/usgs-maui-coral.jpg","./earth-landing/hanauma-bay.i16","./saucer-trench.js","./saucer-dive-navigation.js","./saucer-colossal-squid.js","./earth-landing/challenger-deep.i16","./saucer-saturn.js?v=316","./saucer-stream-terrain.js?v=313","./saucer-stream-terrain.js?v=317","./saucer-terrain-tour.js?v=313", "./saucer-thumbsticks.js?v=307", "./saucer-parking.js?v=300", "./vendor/parking-vector-tile.js", "./saucer-minimap.js?v=303","./saucer-missions.js?v=311","./saucer-landmark-catalog.js?v=311","./saucer-landmark-catalog.js?v=333","./saucer-landmarks.js?v=311","./vendor/meshopt-decoder-1.3.0.js","./saucer-mission-music.js?v=305","./vendor/tonejs-midi-2.0.28.js","./missions/mountain-king.mid","./missions/fur-elise.mid","./missions/new-world-largo.mp3", "./saucer-crew.html", "./saucer-crew.js?v=285","./earth-landing/noaa-global-relief.i16","./saucer-helm.js?v=309","./saucer-fpv.js?v=309","./saucer-destinations.js?v=283","./saucer-destinations.js?v=311","./saucer-destinations.js?v=312","./saucer-destinations.js?v=317","./saucer-destinations.js?v=319","./saucer-cues.js?v=312","./saucer-voice.js?v=312", "./saucer-flight-scale.js?v=283","./saucer-weather.js?v=268","./saucer-weather.js?v=315","./saucer-daylight.js?v=268", "./saucer-daylight.js?v=292","./saucer-terrain.js?v=261", "./saucer-terrain.js?v=302","./saucer-terrain.js?v=311", "./saucer-terrain.js?v=346", "./monument-scenery.js","./earth-landing/dem.tif","./earth-landing/aerial.jpg","./earth-landing/cover.png","./sky/planets/earth.jpg","./saucer-preview.js?v=321","./models/aluminum-saucer.js?v=321", "./models/aluminum-saucer.js?v=332","./saucer-paint.js?v=294","./models/hubble-nasa.glb", "./models/jwst-nasa.glb", "./vendor/GLTFLoader.js", "./vendor/DRACOLoader.js", "./vendor/geotiff.js", "./vendor/draco/draco_decoder.js", "./vendor/draco/draco_wasm_wrapper.js", "./vendor/draco/draco_decoder.wasm", "./vendor/utils/BufferGeometryUtils.js", "./vendor/utils/SkeletonUtils.js", "./observations/m16-hst/hubble-wfc3ir-volume.bin.gz?v=4", "./observations/earth-blue-marble.webp", "./observations/m16-jwst/gaia-dr3-wide-stars.json", "./sky/planets/mercury.jpg", "./sky/planets/venus.jpg", "./sky/planets/mars.jpg", "./sky/planets/jupiter.jpg", "./sky/planets/jupiter-cassini.webp", "./sky/gaia-starfield.js", "./sky/gaia-dr3-bright.f32", "./sky/planets/saturn.jpg", "./sky/planets/uranus.jpg", "./sky/planets/neptune.jpg", "./sky/planets/metadata.json", "./vendor/three.module.js", "./vendor/three.core.js", "./stars.json", "./hii-regions-dr3.bin.gz", "./named-stars.json", "./black-holes.json", "./quasars.dat", "./exoplanets.json", "./sounds/click.wav", "./sounds/select.wav", "./sounds/confirm.wav"];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL_CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== SHELL_CACHE && k !== OBSERVATION_CACHE && k !== TERRAIN_CACHE && k !== LANDMARK_CACHE).map(k => caches.delete(k)))
  ).then(() => self.clients.claim()));
});

async function launchVideo(request) {
  const cached = await (await caches.open(SHELL_CACHE)).match(request);
  if (!cached) return fetch(request);
  const bytes = await cached.arrayBuffer();
  const length = bytes.byteLength;
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range'));
  if (!range) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${length}` } });
  const start = range[1] ? Number(range[1]) : Math.max(0, length - Number(range[2]));
  const end = range[1] && range[2] ? Math.min(Number(range[2]), length - 1) : length - 1;
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${length}` } });
  return new Response(bytes.slice(start, end + 1), { status: 206, headers: {
    'Content-Type': 'video/mp4', 'Content-Range': `bytes ${start}-${end}/${length}`,
    'Content-Length': end - start + 1, 'Accept-Ranges': 'bytes'
  } });
}

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (url.origin === 'https://api.weather.gov' || url.origin === 'https://tile.googleapis.com') return;
  if (url.origin === 'https://server.arcgisonline.com' || url.origin === 'https://api.open-meteo.com') return;
  const terrarium = url.origin === 'https://elevation-tiles-prod.s3.amazonaws.com' && url.pathname.startsWith('/terrarium/');
  if (terrarium || url.pathname.startsWith('/api/v1/earth-terrain/')) {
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
  if (url.origin === self.location.origin && url.pathname.endsWith('/spacecraft/voyager-launch.mp4') &&
      e.request.headers.has('range')) {
    e.respondWith(launchVideo(e.request));
    return;
  }
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).catch(async () => {
      const cache = await caches.open(SHELL_CACHE);
      return (await cache.match(e.request, { ignoreSearch: true })) ||
        (await cache.match('./index.html')) || cache.match('./');
    }));
    return;
  }
  const isObservationAsset = url.pathname.includes('/observations/') ||
    (url.origin === self.location.origin && (url.pathname.includes('/voyage/assets/') ||
      url.pathname.includes('/earth-landing/monument/')));
  const isLandmark = url.origin === self.location.origin && url.pathname.includes('/models/landmarks/') &&
    /\.(glb|tif)$/.test(url.pathname);
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(response => {
        if ((isObservationAsset || isLandmark) && response.ok) {
          const copy = response.clone();
          e.waitUntil(caches.open(OBSERVATION_CACHE).then(cache => cache.put(e.request, copy)));
        }
        return response;
      });
    })
  );
});
