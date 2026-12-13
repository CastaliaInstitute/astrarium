import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { DRACOLoader } from '../vendor/DRACOLoader.js';
import { setWindowCamera } from '../saucer-projection.js?v=280';
import { addSaturnRings } from '../saucer-saturn.js?v=316';
import { equatorialDirection, gaiaCatalog, gaiaPoints } from '../sky/gaia-starfield.js';
import { createVoyagerLaunch, launchEvent } from './voyager-launch.js?v=2';
import { hullLengthScale, hullMetresPerUnit } from '../models/aluminum-saucer.js?v=332';

const horizons = 'https://ssd.jpl.nasa.gov/horizons/';
const nasaModel = 'https://science.nasa.gov/3d-resources/voyager-probe-b/';
const nasaMission = 'https://science.nasa.gov/mission/voyager/voyager-1/';
const asset = name => new URL('./assets/spacecraft/' + name, import.meta.url).href;
const planetImage = name => new URL('../sky/planets/' + name + '.jpg', import.meta.url).href;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const auKm = 149597870.7;
const dayMs = 86400000;
const julianUnix = 2440587.5;
const julian = date => Date.parse(date + 'T00:00:00Z') / dayMs + julianUnix;
const liftoffUtc = Date.parse('1977-09-05T12:56:01Z');
const liftoffTdb = (liftoffUtc + 48184) / dayMs + julianUnix; // TT − UTC at launch, TDB correction is omitted (milliseconds).
const dateLabel = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const distanceLabel = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const up = V(0, 1, 0);
const skyRadius = 170000;
const planetShell = 54000;
const obliquity = THREE.MathUtils.degToRad(23.4392911);

function afterIndex(rows, date) {
  let low = 0, high = rows.length - 1;
  while (low + 1 < high) {
    const mid = Math.floor((low + high) / 2);
    if (rows[mid][0] <= date) low = mid;
    else high = mid;
  }
  return high;
}

function stateAt(rows, date, position, velocity) {
  const high = afterIndex(rows, date);
  const a = rows[high - 1], b = rows[high];
  const seconds = (b[0] - a[0]) * 86400;
  const t = clamp((date - a[0]) / (b[0] - a[0]), 0, 1);
  const t2 = t * t, t3 = t * t2;
  const base = i => (2*t3 - 3*t2 + 1)*a[i] + (t3 - 2*t2 + t)*seconds*a[i+3] +
    (-2*t3 + 3*t2)*b[i] + (t3 - t2)*seconds*b[i+3];
  const rate = i => (6*t2 - 6*t)*(a[i] - b[i])/seconds +
    (3*t2 - 4*t + 1)*a[i+3] + (3*t2 - 2*t)*b[i+3];
  // Keep the scene right-handed with J2000 ecliptic north along Three.js +Y.
  position.set(base(1), base(3), -base(2));
  if (velocity) velocity.set(rate(1), rate(3), -rate(2));
}

function equatorialSky(star, point) {
  equatorialDirection(star, point);
  const [x, north, east] = point.toArray();
  return point.set(x, north * Math.cos(obliquity) - east * Math.sin(obliquity),
    -east * Math.cos(obliquity) - north * Math.sin(obliquity)).multiplyScalar(skyRadius);
}

async function probeModel() {
  const decoder = new DRACOLoader().setDecoderPath(new URL('../vendor/draco/', import.meta.url).href);
  try {
    const { scene } = await new GLTFLoader().setDRACOLoader(decoder).loadAsync(asset('voyager-nasa.glb'));
    // The NASA file includes a reference cube at the origin of the dish assembly.
    const origin = scene.getObjectByName('_root');
    if (origin?.isMesh) origin.material.visible = false;
    return scene;
  } finally {
    decoder.dispose();
  }
}

export async function createVoyagerFlight(ship, cabin) {
  const textures = new THREE.TextureLoader();
  const [data, model, catalog, earthTexture, jupiterTexture, saturnTexture] = await Promise.all([
    fetch(asset('voyager1.json?v=2')).then(response => {
      if (!response.ok) throw new Error('The Voyager ephemeris could not be loaded.');
      return response.json();
    }),
    probeModel(), gaiaCatalog().catch(() => []),
    textures.loadAsync(new URL('../observations/earth-blue-marble.webp', import.meta.url).href),
    ...['jupiter','saturn'].map(name => textures.loadAsync(planetImage(name)))
  ]);
  const { probe, earth, jupiter, saturn } = data.tracks;
  if (![probe, earth, jupiter, saturn].every(rows => rows?.length >= 2)) throw new Error('Incomplete Voyager trajectories.');

  const departure = { id: 'departure', title: 'Voyager 1 · Earth departure', progress: .18, epoch: probe[0][0] };
  const flightChapters = [
    departure,
    { id: 'jupiter', title: 'Voyager 1 · Jupiter flyby', progress: .27, epoch: julian('1979-03-05') + .30 },
    { id: 'saturn', title: 'Voyager 1 · Saturn flyby', progress: .45, epoch: julian('1980-11-12') + .80 },
    { id: 'interstellar', title: 'Voyager 1 · Interstellar crossing', progress: .74, epoch: julian('2012-08-25') },
    { id: 'latest', title: 'Voyager 1 · Interstellar escort', progress: .89, epoch: julian(data.snapshot) }
  ];
  const launchEpoch = seconds => liftoffTdb + seconds / 86400;
  const launchChapters = [
    { id: 'launch', title: 'Voyager 1 · Launch', progress: 0, epoch: liftoffTdb },
    { id: 'boosters', title: 'Solid booster separation', progress: .068, epoch: launchEpoch(123.2) },
    { id: 'parking-orbit', title: 'Earth parking orbit', progress: .106, epoch: launchEpoch(594) },
    { id: 'centaur', title: 'Centaur second burn', progress: .134, epoch: launchEpoch(3199.8) },
    { id: 'separation', title: 'Voyager spacecraft separation', progress: .157, epoch: launchEpoch(3705.2) }
  ];
  const chapters = [...launchChapters, ...flightChapters];
  const knots = [
    launchChapters[0],
    { progress: .043, epoch: launchEpoch(28) },
    ...launchChapters.slice(1),
    departure,
    { progress: .227, epoch: departure.epoch + .14 },
    flightChapters[1],
    { progress: .33, epoch: julian('1979-03-09') },
    flightChapters[2],
    { progress: .64, epoch: julian('1980-11-16') },
    ...flightChapters.slice(3), { progress: 1, epoch: probe.at(-1)[0] }
  ];
  function missionEpoch(progress) {
    const upper = knots.findIndex(knot => knot.progress > progress);
    if (upper < 0) return knots.at(-1).epoch;
    const first = knots[upper-1], next = knots[upper];
    return lerp(first.epoch, next.epoch, (progress - first.progress)/(next.progress - first.progress));
  }
  function advanceTimeline(progress, elapsed, rate) {
    if (rate === 'highlights') {
      const pace = progress < .043 ? 260 : isLaunch(progress) ? 152 : 65;
      return Math.min(1, progress + elapsed / pace);
    }
    const speed = isLaunch(progress) ? Math.min(Number(rate), 60) : Number(rate);
    const date = missionEpoch(progress) + elapsed * speed / 86400;
    const upper = knots.findIndex(knot => knot.epoch > date);
    if (upper < 0) return 1;
    const first = knots[upper-1], next = knots[upper];
    return lerp(first.progress, next.progress, (date - first.epoch)/(next.epoch - first.epoch));
  }

  const isLaunch = progress => progress < departure.progress;
  const launchTime = progress => Math.round((missionEpoch(progress) - liftoffTdb) * dayMs) / 1000;
  const stage = progress => chapters.findLast(chapter => progress >= chapter.progress) ?? chapters[0];
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x01040b);
  scene.add(gaiaPoints(catalog, { radius: skyRadius, size: 1.1, brightness: .89, position: equatorialSky }));
  scene.add(new THREE.HemisphereLight(0xeaf1ff, 0x534e49, 1.35));
  const sunlight = new THREE.DirectionalLight(0xfff2dd, 3.25);
  scene.add(sunlight);
  const voyager = new THREE.Group();
  voyager.name = 'Voyager 1 · NASA model';
  voyager.add(model);
  scene.add(voyager);
  const sun = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.MeshBasicMaterial({ color: 0xffe3a2 }));
  scene.add(sun);
  const planetShape = new THREE.SphereGeometry(1, 40, 24);
  const planets = [
    ['Earth', 6371, earth, earthTexture],
    ['Jupiter', 69911, jupiter, jupiterTexture],
    ['Saturn', 58232, saturn, saturnTexture]
  ].map(([name, radius, rows, map]) => {
    map.colorSpace = THREE.SRGBColorSpace;
    const body = new THREE.Mesh(planetShape, new THREE.MeshStandardMaterial({ map, roughness: 1 }));
    body.name = name;
    if (name === 'Saturn') {
      body.position.set(1, 0, 0);
      addSaturnRings(body);
      // IAU Saturn pole (RA 40.589°, Dec 83.537°), expressed in the scene's ecliptic frame.
      const pole = equatorialSky({ ra: 40.589*Math.PI/180, dec: 83.537*Math.PI/180 }, V()).normalize();
      body.quaternion.setFromUnitVectors(up, pole);
    }
    scene.add(body);
    return { name, radius, rows, body, direction: V(), distance: Infinity };
  });

  const launch = createVoyagerLaunch(earthTexture, model, gaiaPoints(catalog, {
    radius: skyRadius, size: 1.1, brightness: .89, position: equatorialSky
  }));
  let activeScene = scene;
  const probePosition = V(), probeVelocity = V(), sunLine = V();
  const lateral = V(), flightDirection = V(), heading = V(), top = V(), aim = V(), subject = V();
  const lookBasis = new THREE.Matrix4();
  const raycaster = new THREE.Raycaster();
  const path = probe.filter((row, index) => index % 4 === 0 || index === probe.length - 1)
    .map(row => ({ epoch: row[0], point: [row[1]/auKm, row[2]/auKm] }));
  const inner = path.filter(row => row.epoch < julian('1983-01-01'));
  let epoch = probe[0][0];
  let distanceFromEarth = 0;
  let whicheverEncounter;

  function lookShip(direction) {
    flightDirection.copy(direction).normalize();
    lateral.crossVectors(flightDirection, up).normalize();
    top.crossVectors(lateral, flightDirection).normalize();
    ship.quaternion.setFromRotationMatrix(lookBasis.makeBasis(flightDirection, top, lateral));
  }

  function show(camera, progress, view, look) {
    ship.scale.set(hullMetresPerUnit*hullLengthScale, hullMetresPerUnit, hullMetresPerUnit);
    if (isLaunch(progress)) {
      activeScene = launch.scene;
      launch.update(launchTime(progress), camera, look);
      ship.visible = false;
      cabin.visible = view !== 'follow';
      if (cabin.visible) {
        const direction = launch.direction;
        lateral.crossVectors(direction, up).normalize();
        if (lateral.lengthSq() < .01) lateral.set(0, 0, 1);
        subject.copy(launch.aim);
        ship.position.copy(subject).addScaledVector(lateral, 245).addScaledVector(direction, -50);
        ship.position.y = Math.max(ship.position.y, 14);
        lookShip(aim.copy(subject).sub(ship.position));
        if (cabin.parent !== activeScene) activeScene.add(cabin);
        cabin.position.copy(ship.position);
        cabin.quaternion.copy(ship.quaternion);
        cabin.scale.copy(ship.scale);
        setWindowCamera(camera, cabin, view, aim);
        if (view === 'cockpit') aim.lerp(subject, .85);
        aim.addScaledVector(lateral, look.x*100).addScaledVector(up, look.y*100);
        camera.lookAt(aim);
      }
      return;
    }
    activeScene = scene;
    epoch = missionEpoch(progress);
    stateAt(probe, epoch, probePosition, probeVelocity);
    sunLine.copy(probePosition).negate().normalize();
    sunlight.position.copy(sunLine).multiplyScalar(3500);
    sun.position.copy(sunLine).multiplyScalar(planetShell);
    sun.scale.setScalar(695700/probePosition.length()*planetShell);
    whicheverEncounter = null;
    for (const planet of planets) {
      const dateInRange = epoch >= planet.rows[0][0] && epoch <= planet.rows.at(-1)[0];
      planet.body.visible = dateInRange;
      if (!dateInRange) continue;
      stateAt(planet.rows, epoch, planet.direction);
      planet.direction.sub(probePosition);
      planet.distance = planet.direction.length();
      planet.direction.normalize();
      if (planet.name === 'Earth') distanceFromEarth = planet.distance;
      planet.body.position.copy(planet.direction).multiplyScalar(planetShell);
      planet.body.scale.setScalar(planetShell*planet.radius/planet.distance);
      if (planet.name !== 'Earth') whicheverEncounter = planet;
    }
    // Use Earth-pointing dish orientation for the escort view. Roll is illustrative.
    voyager.quaternion.setFromUnitVectors(up, planets[0].body.visible ? planets[0].direction : sunLine);
    heading.copy(probeVelocity).normalize();
    lateral.crossVectors(heading, up).normalize();
    // Their origins are separated by over 115 m, including during camera turns.
    ship.position.copy(heading).multiplyScalar(-105).addScaledVector(lateral, -49).addScaledVector(up, -14);
    lookShip(heading);
    ship.visible = view === 'follow';
    cabin.visible = !ship.visible;
    if (ship.parent !== scene) scene.add(ship);
    camera.up.copy(up);
    if (cabin.visible) {
      if (cabin.parent !== scene) scene.add(cabin);
      cabin.position.copy(ship.position);
      cabin.quaternion.copy(ship.quaternion);
      cabin.scale.copy(ship.scale);
      setWindowCamera(camera, cabin, view, aim);
      if (view === 'cockpit') aim.lerp(voyager.position, .72);
      aim.addScaledVector(lateral, look.x*75).addScaledVector(up, look.y*55);
    } else {
      const encounter = whicheverEncounter ?
        1 - smoothstep(whicheverEncounter.distance, 4e6, 11e6) : 0;
      const portrait = clamp((1.5 - camera.aspect) / 1.1, 0, 1);
      aim.copy(voyager.position).lerp(ship.position, .51 + portrait * .10);
      camera.position.copy(aim).addScaledVector(heading, -26 + look.x*80)
        .addScaledVector(lateral, -145 - portrait*77 - encounter*12).addScaledVector(up, 32 + look.y*51);
    }
    camera.lookAt(aim);
  }

  function pick(ray) {
    if (activeScene === launch.scene) return null;
    raycaster.ray.copy(ray.ray);
    const hit = raycaster.intersectObject(voyager, true).find(entry => entry.object.material?.visible);
    if (!hit) return null;
    return { point: hit.point, detail: { title: 'Voyager 1', category: 'NASA interstellar probe',
      facts: [
        ['Mission path', 'Jupiter · Saturn · interstellar space'],
        ['Simulated date', dateLabel.format((epoch - julianUnix)*dayMs) + ' TDB'],
        ['Ephemeris', 'JPL reconstructed and predicted states'],
        ['3D model', 'NASA / Michael D. Carbajal']
      ],
      links: [['NASA Voyager 1 mission', nasaMission], ['NASA spacecraft model', nasaModel], ['JPL Horizons', horizons]]
    } };
  }

  function missionClock(progress) {
    const date = missionEpoch(progress);
    const launchPhase = isLaunch(progress);
    const stamp = new Date(launchPhase ? liftoffUtc + Math.round(launchTime(progress)) * 1000
      : Math.round((date - julianUnix) * dayMs / 1000) * 1000);
    const elapsed = Math.round((date - liftoffTdb) * 86400);
    const days = Math.floor(elapsed / 86400);
    const hours = Math.floor(elapsed % 86400 / 3600);
    const minutes = Math.floor(elapsed % 3600 / 60);
    const seconds = elapsed % 60;
    const time = [hours, minutes, seconds].map(field => String(field).padStart(2, '0')).join(':');
    return `${dateLabel.format(stamp)} · ${stamp.toISOString().slice(11, 19)} ${launchPhase ? 'UTC' : 'TDB'} · T+${days ? days + 'd ' : ''}${time}`;
  }

  const telemetry = () => `${dateLabel.format((epoch - julianUnix)*dayMs)} · ${distanceFromEarth < auKm / 100 ?
    Math.round(distanceFromEarth).toLocaleString('en-US') + ' km' : distanceLabel.format(distanceFromEarth/auKm) + ' AU'} from Earth`;
  function navigation(progress) {
    const rows = progress <= .65 ? inner : path;
    const index = rows.findLastIndex(row => row.epoch <= epoch);
    return { orbit: true, heading: 'Voyager 1 · JPL', telemetry: telemetry(),
      rings: progress <= .65 ? [1, 5.2, 9.54] : [1, 5.2, 9.54, 19.2, 30.1],
      path: rows.map(row => row.point), index: Math.max(0, index),
      position: [probePosition.x/auKm, -probePosition.z/auKm] };
  }

  return { get scene() { return activeScene; }, chapters, atProgress: stage, show, pick, navigation,
    telemetry, missionClock, advanceTimeline, departure, isLaunch,
    launchStatus: progress => launchEvent(Math.max(0, launchTime(progress))) };
}
