const SHELL_CACHE = 'atlas-shell-v394';
const OBSERVATION_CACHE = 'atlas-observation-v1';
const TERRAIN_CACHE = 'atlas-earth-terrain-v1';
const LANDMARK_CACHE = 'atlas-landmarks-v1';
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./voyage/", "./voyage/index.html", "./voyage/anatomy-park/pirates.html", "./voyage/anatomy-park/pirates.js?v=7", "./voyage/anatomy-park/pirate-queue.js?v=2", "./voyage/anatomy-park/pirate-props.js", "./voyage/anatomy-park/pirate-cavern.js?v=3", "./voyage/anatomy-park/pirate-atlas.js", "./voyage/anatomy-park/pirate-vessel.js", "./voyage/anatomy-park/pirate-scenery.js", "./voyage/anatomy-park/pirate-entrance.webp", "./voyage/anatomy-park/pirate-cavern.webp", "./voyage/anatomy-park/pirate-sloop.webp", "./voyage/anatomy-park/pirate-ship.js", "./voyage/anatomy-park/pancreas-scenes.js", "./voyage/anatomy-park/pirate-islets.js", "./voyage/body-mode.js?v=37", "./voyage/voyager-flight.js?v=4", "./voyage/voyager-launch.js?v=2", "./voyage/assets/spacecraft/voyager1.json?v=2", "./voyage/assets/spacecraft/voyager-nasa.glb", "./voyage/body-helm.js?v=3", "./voyage/origins.js?v=7", "./voyage/stellar-approach.js?v=2", "./demo/galactic/flyby.html", "./demo/galactic/flyby.js?v=3", "./demo/galactic/assets/m51-hubble.jpg", "./demo/galactic/assets/m51-nircam.jpg", "./demo/galactic/assets/m51-miri.jpg", "./voyage/primordial-pool.js?v=2", "./voyage/earth-formation.js?v=3", "./voyage/aorta-flight.js?v=6", "./voyage/digestive-features.js?v=2", "./voyage/body-atlas.js?v=341", "./voyage/pancreas-route.js", "./voyage/assets/organs.glb?v=338", "./sky/sun-sdo-hmi.webp", "./sky/sun-sdo-aia.webp", "./voyage/earth-time.js?v=10", "./voyage/colorado-plateau.js", "./voyage/colorado-river.js", "./voyage/assets/earth-time/colorado-plateau.i16", "./voyage/assets/earth-time/colorado-plateau.webp", "./voyage/assets/earth-time/yucatan-aerial.webp", "./voyage/assets/earth-time/riggs-hill.i16", "./voyage/assets/earth-time/riggs-hill-aerial.webp", "./voyage/assets/earth-time/grand-canyon.i16?v=2", "./voyage/assets/earth-time/grand-canyon-aerial.webp", "./voyage/assets/earth-time/brachiosaurus.glb", "./voyage/assets/earth-time/stegosaurus.glb", "./voyage/canyon-water.js", "./voyage/chicxulub.js?v=3", "./voyage/jurassic-herd.js", "./voyage/jurassic-landscape.js", "./voyage/scale-flight.js?v=2", "./voyage/human-reference-dna.js", "./voyage/chromosome-reference.js", "./voyage/cell-surface.js", "./voyage/dna-1bna.js", "./saucer-daylight.js?v=346", "./models/landmarks/taj-mahal.glb", "./models/landmarks/taj-mahal-dem.tif", "./voyage/assets/rods-sem-albedo.webp", "./voyage/assets/rods-sem-normal.webp", "./voyage/assets/cocci-sem-albedo.webp", "./voyage/assets/cocci-sem-normal.webp", "./voyage/matter-lens.js?v=5", "./voyage/digestive-features.js", "./voyage/bacteria.js?v=3", "./saucer-inspect.js?v=330", "./voyage/body-atlas.js?v=338", "./voyage/aorta-flight.js", "./voyage/microscope.js?v=7", "./projector/", "./projector/index.html", "./projector/install.html", "./projector/manifest.webmanifest", "./projector/input.js?v=284", "./saucer-projection.js?v=280", "./icon.svg", "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png", "./apple-touch-icon.png", "./favicon-32.png", "./favicon-16.png", "./terrain-projector.html", "./terrain-projector.js?v=345", "./nebula-volume.js?v=251", "./models/brass-nautilus-earth.webp","./saucer-flight.html","./saucer-flight.html?v=324","./saucer-flight.js?v=326", "./saucer-pilot.css?v=281", "./saucer-world.html","./saucer-world.js?v=391","./saucer-flight.js?v=328","./saucer-preview.js?v=325","./models/aluminum-saucer.js?v=337","./models/saucer-boarding.js?v=4","./saucer-world.js?v=390","./saucer-displays.css?v=3","./saucer-inspect.js?v=390","./voyage/body-mode.js?v=38","./saucer-world.html?v=364","./saucer-world.html?v=310","./saucer-world.html?v=265","./saucer-world.js?v=386","./saucer-dive-lights.js?v=321","./saucer-inspect.js?v=320","./saucer-landmarks.js?v=336","./saucer-stream-terrain.js?v=320", "./saucer-stream-terrain.js?v=336", "./models/landmarks/taj-marble.js","./saucer-reef.js?v=317","./saucer-reef.js?v=319","./saucer-reef-fish.js?v=319","./earth-landing/usgs-maui-coral.jpg","./earth-landing/hanauma-bay.i16","./saucer-trench.js?v=3","./saucer-trench-wildlife.js?v=2", "./saucer-trench-magnifier.js?v=2","./saucer-dive-navigation.js","./saucer-colossal-squid.js","./earth-landing/challenger-deep.i16","./saucer-saturn.js?v=316","./saucer-stream-terrain.js?v=313","./saucer-stream-terrain.js?v=317","./saucer-terrain-tour.js?v=313", "./saucer-thumbsticks.js?v=307", "./saucer-parking.js?v=300", "./vendor/parking-vector-tile.js", "./saucer-minimap.js?v=303","./saucer-missions.js?v=311","./saucer-landmark-catalog.js?v=311","./saucer-landmark-catalog.js?v=333", "./saucer-landmark-catalog.js?v=364", "./saucer-landmarks.js?v=364", "./saucer-destinations.js?v=364", "./models/landmarks/eiffel-tower.glb", "./models/landmarks/eiffel-tower-dem.tif", "./models/landmarks/eiffel-tower-aerial.webp", "./models/landmarks/great-wall-mutianyu-dem.tif", "./models/landmarks/great-wall-mutianyu-aerial.webp", "./models/landmarks/great-wall-mutianyu-route.json", "./models/landmarks/mutianyu.js","./saucer-landmarks.js?v=311","./vendor/meshopt-decoder-1.3.0.js","./saucer-mission-music.js?v=305","./vendor/tonejs-midi-2.0.28.js","./missions/mountain-king.mid","./missions/fur-elise.mid","./missions/new-world-largo.mp3", "./saucer-crew.html", "./saucer-crew.js?v=285","./earth-landing/noaa-global-relief.i16","./saucer-helm.js?v=309","./saucer-fpv.js?v=309","./saucer-destinations.js?v=283","./saucer-destinations.js?v=311","./saucer-destinations.js?v=312","./saucer-destinations.js?v=317","./saucer-destinations.js?v=319","./saucer-cues.js?v=312","./saucer-voice.js?v=312", "./saucer-flight-scale.js?v=283","./saucer-weather.js?v=268","./saucer-weather.js?v=315","./saucer-daylight.js?v=268", "./saucer-daylight.js?v=292","./saucer-terrain.js?v=261", "./saucer-terrain.js?v=302","./saucer-terrain.js?v=311", "./saucer-terrain.js?v=346", "./monument-scenery.js","./earth-landing/dem.tif","./earth-landing/aerial.jpg","./earth-landing/cover.png","./sky/planets/earth.jpg","./saucer-preview.js?v=323","./models/aluminum-saucer.js?v=321", "./models/aluminum-saucer.js?v=332", "./models/aluminum-saucer.js?v=333", "./models/aluminum-saucer.js?v=335", "./models/saucer-boarding.js?v=2","./saucer-paint.js?v=294","./models/hubble-nasa.glb", "./models/jwst-nasa.glb", "./vendor/GLTFLoader.js", "./vendor/DRACOLoader.js", "./vendor/geotiff.js", "./vendor/draco/draco_decoder.js", "./vendor/draco/draco_wasm_wrapper.js", "./vendor/draco/draco_decoder.wasm", "./vendor/utils/BufferGeometryUtils.js", "./vendor/utils/SkeletonUtils.js", "./observations/m16-hst/hubble-wfc3ir-volume.bin.gz?v=4", "./observations/earth-blue-marble.webp", "./observations/m16-jwst/gaia-dr3-wide-stars.json", "./sky/planets/mercury.jpg", "./sky/planets/venus.jpg", "./sky/planets/mars.jpg", "./sky/planets/jupiter.jpg", "./sky/planets/jupiter-cassini.webp", "./sky/gaia-starfield.js", "./sky/gaia-dr3-bright.f32", "./sky/planets/saturn.jpg", "./sky/planets/uranus.jpg", "./sky/planets/neptune.jpg", "./sky/planets/metadata.json", "./vendor/three.module.js", "./vendor/three.core.js", "./stars.json", "./hii-regions-dr3.bin.gz", "./named-stars.json", "./black-holes.json", "./quasars.dat", "./exoplanets.json", "./sounds/click.wav", "./sounds/select.wav", "./sounds/confirm.wav", './battles/leister-elevations.jpg', './battles/mcclean.js', './battles/hopkins-town.jpg', './battles/surfaces.js', './battles/ambience.js', './battles/depot.js', './battles/brian-1863.jpg', './battles/earthworks.js', './battles/woodland.jpg', './battles/index.html', './battles/distance.js', './battles/scenery.js', './battles/field.css', './battles/offline.js', './battles/terrain.js', './battles/summer.hdr', './battles/residents.js', './battles/insets.webp', './battles/horse.bin', './battles/field.js', './battles/crops.js', './battles/survey.js', './battles/duff.js', './battles/skylight.js', './battles/positions-1.webp', './battles/contact-light.js', './battles/occlusion.bin', './battles/wool-normal.jpg', './battles/leister.js', './battles/studio.js', './battles/horse.js', './battles/parcels.js', './battles/bark.jpg', './battles/slate.jpg', './battles/town.js', './battles/grass.jpg', './battles/stone.jpg', './battles/naip.webp', './battles/positions-3.webp', './battles/stride.js', './battles/atlas.js', './battles/brian.js', './battles/posture.js', './battles/positions-2.webp', './battles/leister-lot.jpg', './battles/draft.js', './battles/people.bin', './battles/guidon.js', './battles/landscape.js', './battles/pasture.jpg', './battles/elevation.u16', './battles/leather-normal.jpg', './battles/walk.js', './battles/people.js', './battles/planks.jpg', './battles/heading.js', './battles/chronology.js', './battles/warren.jpg', './battles/leister-print.jpg', './battles/scenes.webp', './battles/visibility.js', './battles/garment.js', './battles/live.js', './battles/culps-1863.jpg', './battles/scenes.js', './battles/leister-plan.jpg', './battles/summit.js', './battles/foliage.js', './battles/brick.jpg', './vendor/HDRLoader.js'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL_CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== SHELL_CACHE && k !== OBSERVATION_CACHE && k !== TERRAIN_CACHE && k !== LANDMARK_CACHE).map(k => caches.delete(k)))
  ).then(() => self.clients.claim()));
});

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
