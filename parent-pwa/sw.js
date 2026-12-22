const SHELL_CACHE = 'atlas-shell-victorian-home1';
const OBSERVATION_CACHE = 'atlas-observation-v2';
const TERRAIN_CACHE = 'atlas-terrain-v2';
const LANDMARK_CACHE = 'atlas-landmarks-v1';
const SHELL = ['./saucer-flight-phrases.js','./saucer-instruments.js','./saucer-art-pulse.js','./saucer-itinerary.js','./saucer-tour-library.js','./nautilus-site-themes.js','./saucer-destination-music.js','./saucer-destination-scores.js','./saucer-wand.js','./saucer-coaster-routes.js','./saucer-beat.js',"./saucer-science.js?v=1","./saucer-collection.js?v=1","./saucer-transit.js?v=1","./guitar-synth.html","./guitar-synth.js",'./dream-warp.js?v=dream1',"./mission-links.js?v=2","./guitar.html","./guitar.js","./episode-missions.html","./missions/episode-index.json","./missions/grieg-troldhaugen.mid","./missions/mendelssohn-wedding.mid","./missions/mozart-horn-2-iii.mid","./missions/strauss-danube.mid","./missions/CREDITS.md", "./missions/bach-brandenburg-1-i.mid", "./missions/bach-brandenburg-1-ii.mid", "./missions/bach-brandenburg-2-01.mid", "./missions/bach-brandenburg-2-02.mid", "./missions/bach-brandenburg-2-03.mid", "./missions/beethoven-3-01.mid", "./missions/beethoven-3-02.mid", "./missions/beethoven-3-03.mid", "./missions/beethoven-3-04.mid", "./missions/beethoven-5-2.mid", "./missions/beethoven-7-0.mid", "./missions/bizet-635.mid", "./missions/bizet-649.mid", "./missions/dvorak-9-01.mid", "./missions/dvorak-9-02.mid", "./missions/dvorak-9-03.mid", "./missions/dvorak-9-04.mid", "./missions/grieg-247.mid", "./missions/grieg-281.mid", "./missions/pictures-01.mid", "./missions/pictures-02.mid", "./missions/pictures-03.mid", "./missions/pictures-04.mid", "./missions/pictures-05.mid", "./missions/pictures-06.mid", "./missions/pictures-07.mid", "./missions/pictures-08.mid", "./missions/pictures-09.mid", "./missions/pictures-10.mid", "./missions/pictures-11.mid", "./missions/pictures-12.mid", "./missions/pictures-13.mid", "./missions/pictures-14.mid", "./missions/pictures-15.mid", "./missions/pictures-16.mid", "./missions/tchaikovsky-35-01.mid", "./missions/tchaikovsky-35-02.mid", "./missions/tchaikovsky-35-03.mid", "./missions/vivaldi-lute-02.mid", "./missions/vivaldi-lute-03.mid", "./missions/vivaldi-spring-01.mid", "./missions/vivaldi-spring-02.mid", "./missions/vivaldi-spring-03.mid", "./missions/vivaldi-summer-01.mid", "./missions/vivaldi-summer-02.mid", "./missions/vivaldi-summer-03.mid", "./missions/vivaldi-autumn-01.mid", "./missions/vivaldi-autumn-02.mid", "./missions/vivaldi-autumn-03.mid", "./missions/vivaldi-winter-01.mid", "./missions/vivaldi-winter-02.mid", "./missions/vivaldi-winter-03.mid",
"./endangered/viewer.js","./endangered/models/amazon-dolphin.glb","./endangered/models/black-rhino.glb","./endangered/models/ferret.glb","./endangered/models/forest-elephant.glb","./endangered/models/hawksbill.glb","./endangered/models/hectors-dolphin.glb","./endangered/models/orangutan.glb","./endangered/models/red-panda.glb","./endangered/models/tiger.glb","./endangered/models/vaquita.glb","./endangered/models/whale-shark.glb","./endangered/","./endangered/index.html","./endangered/land.svg","./endangered/atlas.js","./","./index.html","./manifest.webmanifest", "./voyage/", "./voyage/index.html", "./voyage/anatomy-park/pirate-sloop.webp", "./voyage/anatomy-park/pirate-cavern.webp", "./voyage/anatomy-park/pirate-entrance.webp", "./voyage/anatomy-park/pirate-scenery.js", "./voyage/anatomy-park/pirates.js?v=7", "./voyage/anatomy-park/pirate-queue.js?v=2", "./voyage/anatomy-park/pirate-props.js", "./voyage/anatomy-park/pirate-cavern.js?v=3", "./voyage/anatomy-park/pirate-atlas.js", "./voyage/anatomy-park/pirate-vessel.js", "./voyage/body-mode.js?v=37", "./voyage/voyager-flight.js?v=4", "./voyage/voyager-launch.js?v=2", "./voyage/assets/spacecraft/voyager1.json?v=2", "./voyage/assets/spacecraft/voyager-nasa.glb", "./voyage/body-helm.js?v=3", "./voyage/origins.js?v=7", "./voyage/stellar-approach.js?v=2", "./voyage/earth-formation.js?v=3", "./voyage/primordial-pool.js?v=2", "./voyage/anatomy-park/pirates.html", "./voyage/anatomy-park/pirates.js?v=2", "./voyage/anatomy-park/pirate-ship.js", "./voyage/anatomy-park/pancreas-scenes.js", "./voyage/anatomy-park/pirate-islets.js", "./demo/galactic/flyby.html", "./demo/galactic/flyby.js?v=4", "./demo/galactic/assets/m51-hubble.jpg", "./demo/galactic/assets/m51-nircam.jpg", "./demo/galactic/assets/m51-miri.jpg", "./sky/sun-sdo-hmi.webp", "./sky/sun-sdo-aia.webp", "./voyage/earth-time.js?v=10", "./voyage/colorado-plateau.js", "./voyage/colorado-river.js", "./voyage/assets/earth-time/colorado-plateau.i16", "./voyage/assets/earth-time/colorado-plateau.webp", "./voyage/assets/earth-time/yucatan-aerial.webp", "./voyage/assets/earth-time/riggs-hill.i16", "./voyage/assets/earth-time/riggs-hill-aerial.webp", "./voyage/assets/earth-time/grand-canyon.i16?v=2", "./voyage/assets/earth-time/grand-canyon-aerial.webp", "./voyage/assets/earth-time/brachiosaurus.glb", "./voyage/assets/earth-time/stegosaurus.glb", "./voyage/canyon-water.js", "./voyage/chromosome-reference.js", "./voyage/human-reference-dna.js", "./voyage/scale-flight.js?v=2", "./voyage/jurassic-landscape.js", "./voyage/jurassic-herd.js", "./voyage/chicxulub.js?v=3", "./voyage/cell-surface.js", "./voyage/dna-1bna.js", "./saucer-daylight.js?v=346", "./models/landmarks/taj-mahal.glb", "./models/landmarks/taj-mahal-dem.tif", "./voyage/assets/rods-sem-albedo.webp", "./voyage/assets/rods-sem-normal.webp", "./voyage/assets/cocci-sem-albedo.webp", "./voyage/assets/cocci-sem-normal.webp", "./voyage/matter-lens.js?v=5", "./voyage/digestive-features.js?v=2", "./voyage/bacteria.js?v=3", "./saucer-inspect.js?v=330", "./voyage/body-atlas.js?v=341", "./voyage/pancreas-route.js", "./voyage/assets/organs.glb?v=338", "./voyage/aorta-flight.js?v=6", "./voyage/microscope.js?v=7", "./projector/", "./projector/index.html", "./projector/install.html", "./projector/manifest.webmanifest", "./projector/input.js?v=284", "./saucer-projection.js?v=446","./icon.svg","./icon-192.png","./icon-512.png","./icon-maskable-512.png","./apple-touch-icon.png","./favicon-32.png","./favicon-16.png","./terrain-projector.html","./terrain-projector.js?v=346","./nebula-volume.js?v=251","./saucer-flight.html","./saucer-flight.html?v=444","./saucer-flight.js?v=446", "./saucer-pilot.css?v=281", "./saucer-world.html","./saucer-world.js?v=conductor1","./saucer-preview.js?v=446","./models/aluminum-saucer.js?v=446","./models/saucer-boarding.js?v=4","./saucer-displays.css?v=440","./saucer-inspect.js?v=390","./voyage/body-mode.js?v=38","./saucer-world.html?v=444","./saucer-world.html?v=444","./saucer-dive-lights.js?v=321","./saucer-inspect.js?v=320","./saucer-landmarks.js?v=336","./saucer-stream-terrain.js?v=320", "./saucer-stream-terrain.js?v=438","./saucer-road-imagery.js?v=442", "./models/landmarks/taj-marble.js","./saucer-reef.js?v=317","./saucer-reef.js?v=319","./saucer-reef-fish.js?v=319","./earth-landing/usgs-maui-coral.jpg","./earth-landing/hanauma-bay.i16","./saucer-trench.js?v=3","./saucer-trench-wildlife.js?v=2", "./saucer-trench-magnifier.js?v=2","./saucer-dive-navigation.js","./saucer-colossal-squid.js","./earth-landing/challenger-deep.i16","./saucer-saturn.js?v=316","./saucer-stream-terrain.js?v=313","./saucer-stream-terrain.js?v=317","./saucer-terrain-tour.js?v=313","./saucer-thumbsticks.js?v=435","./saucer-parking.js?v=300","./vendor/parking-vector-tile.js","./saucer-minimap.js?v=303","./destination-docents.mjs","./saucer-missions.js?v=links1","./saucer-landmark-catalog.js?v=311","./saucer-landmark-catalog.js?v=333", "./saucer-landmark-catalog.js?v=364", "./saucer-landmarks.js?v=364", "./saucer-destinations.js?v=364", "./models/landmarks/eiffel-tower.glb", "./models/landmarks/eiffel-tower-dem.tif", "./models/landmarks/eiffel-tower-aerial.webp", "./models/landmarks/great-wall-mutianyu-dem.tif", "./models/landmarks/great-wall-mutianyu-aerial.webp", "./models/landmarks/great-wall-mutianyu-route.json", "./models/landmarks/mutianyu.js","./saucer-landmarks.js?v=311","./vendor/meshopt-decoder-1.3.0.js","./saucer-mission-music.js?v=410","./vendor/tonejs-midi-2.0.28.js","./saucer-classical.js?v=410","./missions/bach-air.mid","./missions/bach-brandenburg-5-3.mid","./missions/bach-prelude.mid","./missions/bach-toccata.mid","./missions/beethoven-5-1.mid","./missions/beethoven-7-2.mid","./missions/beethoven-joy.mid","./missions/beethoven-moonlight.mid","./missions/brahms-lullaby.mid","./missions/brahms-waltz.mid","./missions/debussy-moonlight.mid","./missions/fur-elise.mid","./missions/gounod-ave.mid","./missions/handel-hallelujah.mid","./missions/joplin-entertainer.mid","./missions/joplin-maple.mid","./missions/mountain-king.mid","./missions/mozart-25-1.mid","./missions/mozart-night.mid","./missions/mozart-flute-00.mid","./missions/mozart-flute-04.mid","./missions/mozart-flute-07.mid","./missions/mozart-flute-09.mid","./missions/mozart-flute-13.mid","./missions/mozart-flute-15.mid","./missions/mozart-flute-17.mid","./missions/mozart-queen.mid","./missions/mozart-turkish.mid","./missions/schubert-ave.mid","./missions/tchaikovsky-swan.mid","./missions/vivaldi-lute.mid","./missions/new-world-largo.mp3", "./saucer-crew.html", "./saucer-crew.js?v=285","./earth-landing/noaa-global-relief.i16","./saucer-helm.js?v=309","./saucer-fpv.js?v=309","./saucer-destinations.js?v=283","./saucer-destinations.js?v=311","./saucer-destinations.js?v=312","./saucer-destinations.js?v=317","./saucer-destinations.js?v=319","./saucer-cues.js?v=312","./saucer-voice.js?v=312", "./saucer-flight-scale.js?v=283","./saucer-weather.js?v=268","./saucer-weather.js?v=315","./saucer-daylight.js?v=268","./saucer-daylight.js?v=292","./saucer-terrain.js?v=261","./saucer-terrain.js?v=302","./saucer-terrain.js?v=311", "./saucer-terrain.js?v=438", "./monument-scenery.js?v=437","./earth-landing/dem.tif","./earth-landing/aerial.jpg","./earth-landing/cover.png","./sky/planets/earth.jpg",    "./models/saucer-boarding.js?v=2","./saucer-paint.js?v=444","./models/brass-nautilus-earth.webp","./models/hubble-nasa.glb","./models/jwst-nasa.glb","./vendor/GLTFLoader.js","./vendor/DRACOLoader.js","./vendor/geotiff.js","./vendor/draco/draco_decoder.js","./vendor/draco/draco_wasm_wrapper.js","./vendor/draco/draco_decoder.wasm","./vendor/utils/BufferGeometryUtils.js","./vendor/utils/SkeletonUtils.js","./observations/earth-blue-marble.webp","./observations/m16-jwst/gaia-dr3-wide-stars.json","./sky/planets/mercury.jpg","./sky/planets/venus.jpg","./sky/planets/mars.jpg","./sky/planets/jupiter.jpg", "./sky/gaia-dr3-bright.f32", "./sky/gaia-starfield.js", "./sky/planets/jupiter-cassini.webp","./sky/planets/saturn.jpg","./sky/planets/uranus.jpg","./sky/planets/neptune.jpg","./sky/planets/metadata.json","./vendor/three.module.js","./vendor/three.core.js","./stars.json","./hii-regions-dr3.bin.gz","./named-stars.json","./black-holes.json","./quasars.dat","./exoplanets.json","./sounds/click.wav","./sounds/select.wav","./sounds/confirm.wav","./observations/imported/index.json","./observations/imported/orion-roman-wfi-first-light.png","./observations/imported/orion-roman-wfi-first-light-reference.jpg"];
SHELL.push('./lunar/half-moon.jpg','./lunar/half-slopes.webp','./lunar/half-global-lola.png','./lunar/imagery.js','./lunar/orbital-imagery.js','./lunar/navigation.js?v=417','./lunar/locations.js','./lunar/global-lola.png','./lunar/sites.i16?v=416','./lunar/site-grids.js?v=416','./lunar/apollo-trails.js','./lunar/soil.png','./lunar/lander-assets.js','./lunar/landers/credits.txt',
  ...['apollo-stage.glb', 'blue-ghost.glb', 'change-3.glb', 'change-4.glb', 'change-5.glb', 'luna-16.glb', 'lunokhod-1.glb', 'lunokhod-2.glb', 'odysseus.glb', 'slim.glb', 'surveyor-3.glb', 'surveyor.glb', 'vikram.glb', 'yutu.glb']
    .map(file => './lunar/landers/' + file));
SHELL.push('./lunar/hardware.js', './lunar/regolith.js?v=416', './lunar/surface.js?v=417', './lunar.html', './lunar/viewer.js?v=417', './lunar/moon.jpg', './lunar/slopes.webp',
  './lunar/height.png', './models/lunar-rover.js?v=417',
  './models/saucer-boarding.js?v=4', './saucer-paint.js?v=444');
// Keep the flight entry points and their current module URLs available offline.
SHELL.push('./saucer-world.js?v=conductor1', './saucer-reality.css?v=hud5', './saucer-roads.js?v=439',
  './saucer-terrain.js?v=346', './saucer-reality.js?v=442', './saucer-surround.js?v=442',
  './saucer-route.js?v=430', './saucer-hotas.js', './saucer-destinations.js?v=445',
  './saucer-destinations.js?v=267', './saucer-google-terrain.js?v=273', './vendor/tiles-renderer.js?v=273');
SHELL.push('./battles/atlas.js','./battles/heading.js','./battles/live.js','./battles/duff.js','./battles/depot.js','./battles/mcclean.js','./battles/culps-1863.jpg','./battles/brian-1863.jpg','./battles/brian.js','./battles/skylight.js','./battles/ambience.js','./battles/walk.js', './battles/crops.js', './battles/visibility.js', './battles/residents.js', './battles/town.js', './battles/hopkins-town.jpg', './battles/studio.js','./battles/scenes.js','./battles/scenes.webp','./battles/summit.js', './battles/survey.js', './battles/draft.js', './battles/garment.js', './battles/guidon.js', './battles/contact-light.js', './battles/chronology.js', './battles/posture.js', './battles/occlusion.bin', './battles/wool-normal.jpg', './battles/leather-normal.jpg',
  './battles/distance.js', './battles/parcels.js', './battles/landscape.js', './battles/woodland.jpg', './battles/pasture.jpg',
  './battles/leister-print.jpg', './battles/leister-lot.jpg', './battles/leister.js', './battles/leister-elevations.jpg', './battles/leister-plan.jpg',
  './battles/stride.js', './battles/horse.js', './battles/surfaces.js', './battles/horse.bin', './battles/brick.jpg', './battles/planks.jpg',
  './battles/stone.jpg', './battles/bark.jpg', './battles/slate.jpg', './battles/people.js', './battles/people.bin', './battles/', './battles/index.html', './battles/field.css', './battles/field.js',
  './battles/warren.jpg', './battles/positions-1.webp', './battles/positions-2.webp', './battles/positions-3.webp', './battles/foliage.js', './battles/terrain.js', './battles/earthworks.js', './battles/scenery.js', './battles/elevation.u16', './battles/naip.webp', './battles/insets.webp',
  './vendor/HDRLoader.js', './battles/grass.jpg', './battles/summer.hdr');
SHELL.push('./models/nautilus-layout.js','./nautilus-conductor.mjs',
  './nautilus-conductor.html','./kano-conductor.mjs','./nautilus-marimba.js');
const MAX_LARGE_CACHE_BYTES = 256 * 1024 * 1024;

async function putBounded(cacheName, request, response) {
  const cache = await caches.open(cacheName);
  const old = await cache.match(request);
  if (old) await cache.delete(request);
  await cache.put(request, response);
  const entries = await cache.keys();
  const sizes = await Promise.all(entries.map(async key => {
    const item = await cache.match(key);
    const length = Number(item?.headers.get('content-length'));
    return { key, bytes: Number.isFinite(length) && length > 0 ? length : (await item?.clone().blob())?.size || 0 };
  }));
  let total = sizes.reduce((sum, item) => sum + item.bytes, 0);
  for (const item of sizes) {
    if (total <= MAX_LARGE_CACHE_BYTES) break;
    await cache.delete(item.key);
    total -= item.bytes;
  }
}

SHELL.push('./pwa-refresh.js?v=510','./lcars-navigation.css?v=art42','./lcars-navigation.js?v=links1',
  './atlas-motion.js?v=510','./orbit-cloud.js?v=508','./atlas-longitudes.js',
  './nautilus-console.css?v=510','./nautilus-atlas.js?v=links1','./saucer-world.js?v=conductor1',
  './fae-nublar.js?v=508','./dinosaurs/island-geography.js','./atlas-data/orbits.json');

SHELL.push('./saucer-reality.js?v=art43','./painting-flight.js?v=reality43','./painted-valleys.js?v=2',
  './painted-score.js?v=reality43','./regional-art-cues.js','./art-flight/film.js?v=reality43');

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL_CACHE).then(c => c.addAll([...new Set(SHELL)])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== SHELL_CACHE && k !== 'gettysburg-visit-v1' && k !== OBSERVATION_CACHE && k !== TERRAIN_CACHE && k !== LANDMARK_CACHE).map(k => caches.delete(k)))
  ).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if(url.searchParams.has('checkBuild')||e.request.cache==='no-store')return;
  if (url.origin === 'https://api.weather.gov' || url.origin === 'https://tile.googleapis.com') return;
  if (url.origin === 'https://server.arcgisonline.com' || url.origin === 'https://api.open-meteo.com') return;
  const terrarium = url.origin === 'https://elevation-tiles-prod.s3.amazonaws.com' && url.pathname.startsWith('/terrarium/');
  if (terrarium || url.pathname.startsWith('/api/v1/earth-terrain/') || url.pathname.includes('/terrain-data/')) {
    e.respondWith(caches.open(TERRAIN_CACHE).then(async cache => {
      const cached = await cache.match(e.request);
      if (cached) return cached;
      const response = await fetch(e.request);
      if (response.ok) e.waitUntil(putBounded(TERRAIN_CACHE, e.request, response.clone()));
      return response;
    }));
    return;
  }
  if (url.pathname.startsWith('/api/')) return;
  // Cache the optional SoundFont only after the first MIDI request.
  if (url.origin === self.location.origin && url.pathname.includes('/vendor/gm-1/')) {
    e.respondWith(caches.open(SHELL_CACHE).then(async cache => {
      const hit = await cache.match(e.request);
      if (hit) return hit;
      const response = await fetch(e.request);
      if (response.ok) await cache.put(e.request, response.clone()).catch(() => {});
      return response;
    }));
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
          e.waitUntil(putBounded(isLandmark ? LANDMARK_CACHE : OBSERVATION_CACHE, e.request, copy));
        }
        return response;
      });
    })
  );
});

