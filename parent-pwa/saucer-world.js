import {moveTrain,trainLabel} from './rail-network.js';
import {installRailAtlas,createTrack} from './rail-atlas.js?v=train1';
import {bindBeatEngine} from './saucer-beat.js';
import {advancePilot,createPilot,pilotPose,selectPilotForm,toggleJetpack,TRAIN} from './models/nautilus-pilot.js?v=7';
import {installTransformDial} from './transform-dial.js?v=4';
import {createShore,shorePose,conversionStart} from './models/nautilus-shore.js?v=36';
import {createTransformation,createArms,axolotlBlend,createXolotl,createSequence} from './models/nautilus-transform.js?v=38';
import {installPlanets} from './planets/tour.js?v=2';
import { transit } from './saucer-transit.js?v=1';
import {restoreSculptures} from './xibalba/sculptures.js?v=pbr3'
import {createScan,bubbles} from './xibalba/scan.js?v=journey1'
import {createSection} from './xibalba/section.js?v=pbr3'
import {weatherTemple} from './xibalba/surfaces.js?v=pbr3'
import {loadGrounds,siteApproach,arrivalSeconds} from './xibalba/grounds.js?v=gles60'
import {createCenote} from './cenote.js?v=journey1';
import {dreamWarp} from './dream-warp.js?v=dream1';
import {castilloPose,castilloSpeed,templeEnd,lakeStart,length as passageLength} from './castillo-path.js?v=journey1';
import {flight,hullFactor,createNautilus,hullLengthScale,hullMetresPerUnit as standardMetres,wheelClearance} from './nautilus-engine.js';
import {installSizeDial} from './warp-size.js';
import { installPaintingFlight } from './painting-flight.js?v=frame41local';
import {islandWeather} from './atlantis-weather.js'
import {cityWalk} from './atlantis-walk.js'
import {installHorizon} from './warp-horizon.js'
import {buildNublar} from './fae-nublar.js?v=508'
import {createSwim} from './meteor-swim.js';
import { yearLabel, earliest } from './coast-time.js';
import { loadCoasts, seaDrop } from './earth-coasts.js';
import {installAtlas} from './nautilus-atlas.js?v=links1';
import { meteorDimension } from './meteor-dimension.js';
import { islandHeight, summitDepth, offsets } from './models/landmarks/great-meteor.js';
import { maxDriveSpeed, driveSpeed } from './saucer-roads.js?v=439';
import { createRoadImagery } from './saucer-road-imagery.js?v=442';
import { createDiveNavigation } from './saucer-dive-navigation.js';
import { colossalSquid, createColossalSquid, rossSeaRoute, rossSeaSquid } from './saucer-colossal-squid.js';
import { challengerDeep, loadChallengerDeep, trenchDivePose, createTrenchMotes, trenchSurvey } from './saucer-trench.js?v=3';
import { trenchSpecies } from './saucer-trench-wildlife.js?v=2';
import { createTrenchMagnifier } from './saucer-trench-magnifier.js?v=2';
import { createBirdFlocks, drawBirdReadout } from './saucer-birds.js?v=1';
import { createFlora } from './saucer-flora.js?v=1';
import { gaiaCatalog, gaiaPoints } from './sky/gaia-starfield.js';
import { drawBodyMap, drawScienceReadout } from './voyage/body-helm.js?v=3';
import { createDiveLights } from './saucer-dive-lights.js?v=321';
import { createInspector, nearbySummit, pickSkyPoint, planetDetails, starDetails } from './saucer-inspect.js?v=390';
import { buildReef, hanaumaBay, loadHanaumaBay } from './saucer-reef.js?v=319';
import { addSaturnRings } from './saucer-saturn.js?v=316';
import { createStreamTerrain } from './saucer-stream-terrain.js?v=438';
import { createSiteWeather } from './saucer-weather.js?v=315';
import { terrainTour } from './saucer-terrain-tour.js?v=yuc1';
import { createVehicleCues } from './saucer-cues.js?v=312';
import { bindPilotVoice, parsePilotSpeech, normalizeSpeech } from './saucer-voice.js?v=pilot1';
import { landmarks } from './saucer-landmark-catalog.js?v=chan3';
import { createLandmarkScenery } from './saucer-landmarks.js?v=ritz2';
import { createFlightFeed } from './saucer-fpv.js?v=309';
import { bindMissions } from './saucer-missions.js?v=dial3';
import * as THREE from './vendor/three.module.js';
import { createReality, bindRemoteFlight, selectDestinationDimension } from './saucer-reality.js?v=train37';
import { createRealityCoaster } from './nautilus-reality-coaster.js';
import { createNautilusConductor } from './nautilus-conductor.mjs';
import { createSiteThemes } from './nautilus-site-themes.js';
import { cameraViews, bindCameraViews, setWindowCamera, syncProjection } from './saucer-projection.js?v=446';
import { watchStationCommands } from './saucer-crew.js?v=285';
import { bindSaucerPaint } from './saucer-paint.js?v=444';

import { createHotas } from './saucer-hotas.js';
import { earthDestinations, galaxies, galacticPosition, createCoursePicker, findNamedDestination, resolveCourse } from './saucer-destinations.js?v=445';
import { createTerrainHeightSampler, defaultSite, loadLandingTerrain, monumentDriveway } from './saucer-terrain.js?v=frame42';
import {
  earthRadius, atmosphereHeight, reentryHeight, auMetres, auLightYears, sunPosition, earthPosition,
  solarPlanets, orbitalPosition, solarCoordinates, spaceLayer, spaceCruiseSpeed, atmosphereEntry
} from './saucer-flight-scale.js?v=283';
import { bindThumbstick } from './saucer-thumbsticks.js?v=435';
import { findParking } from './saucer-parking.js?v=300';
import { createMapPainter } from './saucer-minimap.js?v=303';
import { createDaylight, solarPosition } from './saucer-daylight.js?v=346';

const $ = id => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const radians = Math.PI / 180;
// Keep solar camera depths away from the logarithmic buffer's near-zero precision limit.
const solarRenderUnits = 10000000;

const clamp = THREE.MathUtils.clamp;
const wrap = THREE.MathUtils.euclideanModulo;
const mix = THREE.MathUtils.lerp;
const smooth = THREE.MathUtils.smoothstep;

function globePoint(lat, lon) {
  return V(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon));
}

function coordinates(normal) {
  return [Math.asin(clamp(normal.y, -1, 1)), Math.atan2(normal.z, normal.x)];
}

function eastAt(lon) {
  return V(-Math.sin(lon), 0, Math.cos(lon));
}

function makeRelief(buffer) {
  const width = 1440, height = 720;
  if (buffer.byteLength !== width * height * 2) throw new Error('Global relief grid has the wrong size.');
  const elevations = new DataView(buffer);
  const sample = (x, z) => elevations.getInt16((clamp(z, 0, height - 1) * width + wrap(x, width)) * 2, true);
  return (lat, lon) => {
    const u = lon / radians * 4 + width / 2 - .5;
    const v = (90 - lat / radians) * 4 - .5;
    const x = Math.floor(u), z = Math.floor(v);
    return mix(mix(sample(x, z), sample(x + 1, z), u - x),
      mix(sample(x, z + 1), sample(x + 1, z + 1), u - x), v - z);
  };
}

async function start() {
  let portProgress=0, portPlaying=false, portLast=0, portModel;
  let insideCastillo=null;
  let crossingRequest=null;
  function resetCrossing(){
    crossingRequest=null;
    for(const id of ['chanRoute','portPlay','portPosition','chanNext']) $(id).disabled=false;
  }
  const route = new URLSearchParams(location.search);
  // Older Xibalba links requested Fae before the first frame of the approach.
  if(route.get('landmark')==='xibalba'||route.get('mission')==='place-earth-fae-xibalba'){
    route.set('dimension','reality')
    route.delete('year')
    history.replaceState(history.state,'','?'+route+location.hash)
  }
  if([...route.keys()].every(key=>['v','camera','display'].includes(key)) &&
     (!route.has('camera')||route.get('camera')==='reality'))route.set('atlas','earth');
  const projectionMode = route.has('projection');
  const cues = !projectionMode && createVehicleCues($('marimbaCues'));
  const flightDrawer = $('flightDrawer'), navigationDrawer = $('navigationDrawer');
  const scienceDrawer = $('scienceDrawer'), warpDrawer = $('warpDrawer'), musicDrawer = $('musicDrawer');
  const displays = [flightDrawer, navigationDrawer, warpDrawer, scienceDrawer, musicDrawer];
  const compactDisplays = matchMedia('(max-width: 720px), (max-height: 530px)');
  let lastDisplay;
  function openDisplay(display) {
    if (projectionMode) return;
    if (compactDisplays.matches) {
      for (const other of displays) if (other !== display) other.open = false;
    }
    lastDisplay = display;
    display.open = true;
  }

  document.documentElement.classList.toggle('projected-flight', projectionMode);
  if (!projectionMode) {
    for (const display of displays) {
      display.addEventListener('toggle', () => {
        if (display.open) openDisplay(display);
      });
    }
    compactDisplays.addEventListener('change', event => {
      if (event.matches) {
        const open = lastDisplay?.open ? lastDisplay : displays.find(display => display.open);
        if (open) openDisplay(open);
      }
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog[open]')) return;
      const focused = document.activeElement.closest('.ship-display[open]');
      const display = focused || (lastDisplay?.open ? lastDisplay : displays.find(item => item.open));
      if (!display) return;
      display.open = false;
      display.querySelector('summary').focus();
    });
  }
  const liveLula=route.get('episode')==='lula' && route.get('camera')==='reality'
  const response = liveLula ? new Response(new ArrayBuffer(2)) : await fetch('./earth-landing/noaa-global-relief.i16');
  if (!response.ok) throw new Error('Global relief could not be loaded.');
  const modernRelief = liveLula ? ()=>0 : makeRelief(await response.arrayBuffer());
  let coastGrid, historic = false;
  const elevation = (lat,lon) => historic ? coastGrid.sample(lat/radians,lon/radians) : modernRelief(lat,lon);
  const surveyOffset = () => historic ? dimension.drop : 0;
  const canvas = $('view');
  // HY320F profile: auto UA match or ?hy320f=1. Implies the projector
  // pipeline (60 fps ladder instead of the 26–38 fps sampler).
  const hy320f = route.has('hy320f') || /HY320F/i.test(navigator.userAgent);
  const projectorGPU = hy320f || /HY320|Android.*wv.*Chrome\/83\./i.test(navigator.userAgent) || route.has('hy320');
  const compactGpu=projectorGPU || matchMedia('(pointer: coarse)').matches ||
    (navigator.maxTouchPoints>0 && /iPhone|iPad|Macintosh/.test(navigator.userAgent));
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !compactGpu, logarithmicDepthBuffer: !liveLula });
  // The overlay stays at display resolution. Limit the expensive 3D pass only.
  // Keep text at display resolution. Only resize the 3D drawing buffer.
  const widths = [480, 640, 800, 960, 1280]
  // HY320F ladder: rungs are PHYSICAL widths (the device reports DPR 2 with a
  // 960 CSS-wide viewport), so the top rung is exactly the 1920-wide panel.
  // Climb to native 1920 only after the frame time proves 60 fps headroom.
  const qualityWidths = hy320f ? [800, 1067, 1366, 1920] : widths
  let quality = 2, artMode = false, fastSamples = 0
  if (hy320f) quality = 1
  const projectorRatio = () => hy320f
    ? qualityWidths[quality] / Math.max(1, canvas.clientWidth)
    : Math.min(1, qualityWidths[quality] / Math.max(1, canvas.clientWidth))
  // HY320F boot story: precache progress from the service worker, then a
  // tap-to-enter fullscreen hand-off. The fps badge only speaks when it has
  // something true to say.
  let precacheDone = false, firstFrameAt = 0, bootDismissed = false
  const bootStart = $('bootStart'), bootStatus = $('bootStatus')
  if (hy320f) {
    document.body.classList.add('hy320f')
    $('bootOverlay').hidden = false
    navigator.serviceWorker?.addEventListener('message', event => {
      if (event.data?.type !== 'precache') return
      const { done, total } = event.data
      if (bootStatus && !bootDismissed) bootStatus.textContent =
        done >= total ? 'World ready.' : `Caching the world… ${Math.round(done / total * 100)}%`
      if (done >= total) precacheDone = true
    })
    // A service worker that already holds the cache never re-posts progress.
    setTimeout(() => { precacheDone = true }, 4000)
    // Never lock the entry door behind the first rendered frame: reveal the
    // button on a timeout even if the GPU stalls on the heavy first build.
    setTimeout(() => revealBoot(), 20000)
    bootStart.onclick = () => {
      bootDismissed = true
      $('bootOverlay').hidden = true
      // Fullscreen wants a user gesture; don't let a hung OEM driver promise
      // hold the door closed.
      try { document.documentElement.requestFullscreen?.().catch?.(() => {}) } catch {}
    }
    let idleTimer = 0
    const wake = () => {
      document.body.classList.remove('controls-idle')
      clearTimeout(idleTimer)
      idleTimer = setTimeout(() => document.body.classList.add('controls-idle'), 4500)
    }
    for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel'])
      addEventListener(type, wake, { passive: true })
    wake()
  }
  function revealBoot() {
    if (bootDismissed || !hy320f || !precacheDone || !bootStart?.hidden) return
    if (bootStatus) bootStatus.textContent = 'World ready.'
    bootStart.hidden = false
  }
  function bootBadge(fps) {
    if (performance.now() < bootUntil || fps < 52) return `Warming up… ${fps.toFixed(1)} FPS`
    if (quality === qualityWidths.length - 1 && fps >= 58) return '1080p60 ✓'
    return '1080p60 · internal ' + qualityWidths[quality] + 'w · ' + fps.toFixed(1) + ' FPS'
  }
  const bootUntil = performance.now() + 9000
  let sceneRatio=projectorGPU ? projectorRatio() : Math.min(devicePixelRatio || 1, projectionMode || compactGpu ? 1 : 1.6);
  function adaptProjector(art, fps) {
    if (!projectorGPU || document.hidden) return
    const previous = quality
    if (hy320f) {
      // 60 fps ladder: guard 52, climb at 58, three clean samples per rung.
      if (fps < 52) {
        quality = Math.max(0, quality - 1)
        fastSamples = 0
      } else if (fps > 58) {
        if (++fastSamples >= 3) {
          quality = Math.min(qualityWidths.length - 1, quality + 1)
          fastSamples = 0
        }
      } else fastSamples = 0
    } else if (art !== artMode) {
      artMode = art
      quality = art ? 1 : 2
      fastSamples = 0
    } else if (fps < 26) {
      quality = Math.max(0,quality-1)
      fastSamples = 0
    } else if (fps > 38) {
      if (++fastSamples >= 4) {
        quality = Math.min(art ? 2 : qualityWidths.length-1,quality+1)
        fastSamples = 0
      }
    } else fastSamples = 0
    if (previous !== quality) {
      sceneRatio = projectorRatio()
      renderer.setPixelRatio(sceneRatio)
    }
  }
  renderer.setPixelRatio(sceneRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = !compactGpu;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const earth = new THREE.Scene(), space = new THREE.Scene(), solarSystem = new THREE.Scene();
  solarSystem.background = new THREE.Color(0x02050d);
  const airColor = new THREE.Color(0x90b9e0);
  earth.background = airColor;
  earth.fog = new THREE.FogExp2(airColor, .000011);
  space.background = new THREE.Color(0x02050d);
  const camera = new THREE.PerspectiveCamera(54, 1, .22, 400000);
  const nautilus = createNautilus({ animateBoarding: true });
  const { cockpit: cabin, display, controls, needles, helmDisplays, yokes, scienceStation } = nautilus.cabin;
  const dashboardButtons = controls.children.filter(part => part.userData.dashboardAction);
  for (const button of dashboardButtons) {
    const plate = document.createElement('canvas');
    plate.width = 192;
    plate.height = 96;
    const text = plate.getContext('2d');
    text.font = button.name.length === 1 ? 'bold 72px system-ui' : 'bold 40px system-ui';
    text.textAlign = 'center';
    text.textBaseline = 'middle';
    text.fillStyle = '#101925';
    text.fillText(button.name, 96, 48, 176);
    const map = new THREE.CanvasTexture(plate);
    map.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Mesh(new THREE.PlaneGeometry(.077, .046),
      new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }));
    label.rotation.y = -Math.PI / 2;
    label.position.x = -.0095;
    button.add(label);
    button.userData.activeColor = button.material.color.clone();
  }
  function fitScreen(mesh, width = 512, height = 248, screen = document.createElement('canvas')) {
    screen.width = width;
    screen.height = height;
    const texture = new THREE.CanvasTexture(screen);
    texture.colorSpace = THREE.SRGBColorSpace;
    if (mesh !== display && mesh !== helmDisplays.navigation) mesh.material = mesh.material.clone();
    mesh.material.map = texture;
    mesh.material.toneMapped = false;
    mesh.material.color.set(0xffffff);
    return { screen, texture };
  }
  const bridgeReadout = fitScreen(display, 768, 112);
  const bridgeInk = bridgeReadout.screen.getContext('2d');
  const navigationDisplay = fitScreen(helmDisplays.navigation);
  const drawNavigation = createMapPainter(navigationDisplay.screen);
  const drawDiveNavigation = createDiveNavigation(navigationDisplay.screen);
  let lastStationImage=0
  let lastMirrorMap=0
  const webMap = $('miniMapCanvas');
  const drawWebMap = !projectionMode && createMapPainter(webMap);
  const drawDiveMiniMap = !projectionMode && createDiveNavigation(webMap);
  const orbitHelm = $('orbitHelmView');
  const orbitMap = $('orbitHelmMap');
  const orbitTelemetry = $('orbitHelmTelemetry');
  const openOrbitHelm = $('openOrbitHelm');
  openOrbitHelm.onclick = () => {
    const navigation = bodyMode?.navigation;
    if (!bodyActive || !navigation?.orbit || orbitHelm.open) return;
    drawBodyMap(orbitMap, navigation, bodyMode.status, bodyMode.instruments);
    orbitTelemetry.value = navigation.telemetry;
    orbitHelm.showModal();
  };
  const { panel: sciencePanel, eye: scienceEye, corners: scienceCorners } = scienceStation;
  const scienceDisplay = fitScreen(sciencePanel, 600, 248, $('scienceReadout'));
  drawScienceReadout(scienceDisplay.screen, null, 'Science station');
  scienceDisplay.texture.needsUpdate = true;
  const cabinLights = [];
  cabin.traverse(item => {
    if (item.isPointLight) cabinLights.push({ item, intensity: item.intensity, distance: item.distance });
  });
  let previewOpenedDrawer = false;
  function showScienceRecord(record, location = $('flightLayer').textContent) {
    drawScienceReadout(scienceDisplay.screen, record, location);
    scienceDisplay.texture.needsUpdate = true;
    scienceDisplay.screen.hidden = !record || !$('objectInfo').hidden;
    $('scienceEmpty').hidden = Boolean(record) || !$('objectInfo').hidden;
  }
  const sciencePoint = V(), scienceCorner = V();
  function scaleCabinLights(scale) {
    for (const { item, intensity, distance } of cabinLights) {
      item.intensity = intensity * scale * scale;
      item.distance = distance * scale;
    }
  }
  const cameraAim = V();
  const orbit = new THREE.Spherical();
  const cameraOffset = V();
  const lookRotation = new THREE.Quaternion();
  const lookAngles = new THREE.Euler(0, 0, 0, 'YXZ');
  let cameraYaw = 0, cameraPitch = 0, cameraZoom = 1;
  let cameraView = 'follow';
  let bodyActive = false, bodyMode, bodyRequest = 0, previousBodyPower, scienceView = false;
  let xibalba, qinEstate, chichenGrounds, groundsRequest
  let inspectedLandmark, islandOverview = false, meteorModel;
  const swim = createSwim(earth,cameraFloor,seaHeight,endSwim);
  const dimension = meteorDimension(switchMeteor);
  installHorizon()
  const cityWeather=$('cityWeather')
  const preset=route.get('weather')
  if(preset==='live')cityWeather.value=''
  else if(preset && [...cityWeather.options].some(option=>option.value===preset))cityWeather.value=preset
  const updateIslandWeather=islandWeather(earth,cityWeather)
  const streets=cityWalk({
    go(a){
      setIslandScale(false)
      cameraYaw=a
      cameraPitch=.04
      refreshCityBar()
    },
    leave(value){setIslandScale(value==='-2')}
  })
  function refreshCityBar(){
    const active=inspectedLandmark?.id==='atlantis'
    $('cityBar').hidden=!active
    if(!active)return
    const fae=dimension.fae
    cityWeather.hidden=$('cityPlace').hidden=$('cityWalk').hidden=$('cityCouncil').hidden=!fae
    if(!streets.active)$('cityPlace').value=islandOverview?'-2':'-1'
    $('cityWalk').hidden=!fae||streets.active
    for(const b of $('cityBar').querySelectorAll('[data-step]'))b.hidden=!streets.active
    $('cityDepth').hidden=fae
    $('cityDepth').textContent=islandOverview?'Dive to summit':'Depth chart'
    $('citySwim').hidden=dimension.mode!=='reality'
  }
  $('cityWalk').onclick=()=>streets.visit(0)
  $('cityCouncil').title='View the charter and visit a district'
  $('cityReturn').onclick=endLandmarkInspection
  $('cityDepth').onclick=()=>setIslandScale(!islandOverview)
  $('citySwim').onclick=startSwim
  async function prepareCoasts() {
    if (dimension.mode === 'reality' || coastGrid) return;
    dimension.control.setAttribute('aria-busy','true');
    try {
      coastGrid = await loadCoasts();
    } catch (error) {
      console.error(error);
      $('locationStatus').textContent = 'NOAA coastlines unavailable. Showing today.';
      dimension.select('reality');
    } finally {
      dimension.control.removeAttribute('aria-busy');
    }
  }
  const meteorShift = () => dimension.mode==='past' ? dimension.drop-seaDrop : 0;
  const meteorFloor = (lat,lon) => {
    const h=islandHeight(lat/radians,lon/radians,dimension.mode);
    return h===undefined ? undefined : h+meteorShift();
  };
  let yokeDrag, yokeYaw = 0, yokePitch = 0;
  function releaseYoke() {
    yokeDrag = undefined;
    yokeYaw = yokePitch = 0;
  }
  const reality = createReality(earth, camera, $('world'), cameraFloor, compactGpu);
  const staffCoaster = createRealityCoaster(earth, $('world'), nautilus.ship, cameraFloor);
  const conductor = createNautilusConductor($('world'));
  let stopMissionMusic=()=>{};
  const siteThemes = projectionMode ? null : createSiteThemes($('siteThemeDock'),()=>stopMissionMusic());
  siteThemes?.select({name:'Launch site',id:'launch-site',latitude:defaultSite.latitude,longitude:defaultSite.longitude},false);
  let midiEngine, midiBoost=0
  let realitySelected = false, turnRate = 0;
  let freeAnchor=null
  const lenses=[...document.querySelectorAll('#sceneDock [data-lens]')]
  function markLens(lens){
    for(const button of lenses)button.setAttribute('aria-pressed',String(button.dataset.lens===lens))
  }
  const normalViews = projectionMode ? cameraViews : { ...cameraViews, reality: 'Reality View' };
  $('realityTop').onclick = () => reality.toggleOverhead();
  $('realityGuide').onclick = () => reality.toggleGuide();
  $('realityCenter').onclick = () => {
    reality.reset();
    cameraYaw = cameraPitch = 0;
    cameraZoom = 1;
  };
  // Reality is also the legacy viewer entry point. Only stationary scenes
  // should inherit its orbit camera when starting a guided trip.
  const tripCamera = route.get('projection') || (route.get('camera') === 'cockpit' ? 'cockpit' : 'follow');
  const guidedStart = ['tour','mission','dive','course','launch'].some(key => route.has(key));
  const initialCamera = guidedStart ? tripCamera : route.get('projection') || route.get('camera') || 'reality';
  function startTripCamera() {
    if (projectionMode) return;
    chooseCamera(tripCamera);
    cameraYaw = cameraPitch = 0;
    cameraZoom = 1;
  }
  let train=null;
  const chooseCamera = bindCameraViews($('cameraView'), initialCamera, view => {
    if(view!=='reality' && train)leaveTrain();
    if(view!=='reality' && conductor.active)conductor.leave();
    if(view!=='reality' && staffCoaster.active){staffCoaster.leave();restoreCoasterForest();}
    endLandmarkInspection();
    scienceView = false;
    $('scienceView').textContent = 'Science station';
    if (view !== 'reality') reality.hide();
    realitySelected = view === 'reality';
    freeAnchor=null
    markLens(realitySelected?'free':view)
    $('hudToggle').hidden = projectionMode || !(realitySelected || view === 'cockpit');
    for (const id of ['realityTop','realityGuide','realityCenter']) $(id).hidden = !realitySelected;
    if (cameraView !== view) {
      releaseYoke();
      cameraYaw = cameraPitch = 0;
      cameraZoom = 1;
    }
    // Use exterior hull and picking rules for both external cameras.
    if (realitySelected) view = 'follow';
    cameraView = view;
    $('cockpitToggle').textContent = view === 'follow' ? 'Cockpit' : 'Exterior';
    camera.fov = view === 'follow' ? 54 : 74;
    camera.updateProjectionMatrix();
  }, normalViews);
  if (!projectionMode) {
    $('cockpitToggle').disabled = false;
    $('cockpitToggle').onclick = () => chooseCamera(cameraView === 'follow' ? 'cockpit' : 'follow');
    const pointers = new Map();
    let tap, hover, hoveredPoint;
    const separation = () => {
      if (pointers.size !== 2) return 0;
      const [a, b] = pointers.values();
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const zoomCamera = ratio => {
      if(inspectedLandmark?.id==='atlantis' && dimension.fae && !streets.active){
        const city=inspectedLandmark.viewDistance, island=inspectedLandmark.islandDistance
        const metres=clamp((islandOverview?island:city)*cameraZoom*ratio,300,125000)
        const overview=metres>8000
        if(overview!==islandOverview){
          islandOverview=overview
          showMeteor()
        }
        cameraZoom=metres/(overview?island:city)
        return
      }
      cameraZoom = clamp(cameraZoom * ratio, atlasTarget?.body ? .008 : nublarView ? .12 : .45,
        atlasTarget?.body ? 2e5 : nublarView ? 25 : 2.5);
      if (cameraView !== 'follow') {
        camera.fov = clamp(74 * cameraZoom, 35, 90);
        camera.updateProjectionMatrix();
      }
    };
    canvas.addEventListener('pointerdown', event => {
      clearTimeout(hover);
      if (event.button !== 0 || yokeDrag || pointers.size >= 2) return;
      if (!pointers.size && yokes.includes(hitDashboard(event))) {
        yokeDrag = { id: event.pointerId, x: event.clientX, y: event.clientY };
        canvas.setPointerCapture(event.pointerId);
        return;
      }
      tap = pointers.size ? null : { id: event.pointerId, x: event.clientX, y: event.clientY };
      canvas.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    });
    canvas.addEventListener('pointermove', event => {
      if (yokeDrag?.id === event.pointerId) {
        const deflection = offset => Math.sign(offset) * clamp((Math.abs(offset) - 5) / 45, 0, 1);
        yokeYaw = deflection(event.clientX - yokeDrag.x);
        yokePitch = deflection(yokeDrag.y - event.clientY);
        if (yokeYaw || yokePitch) {
          if (bodyActive) bodyMode?.pilot();
          else if (following || orbitAscent) clearCourseHold();
        }
        return;
      }
      const previous = pointers.get(event.pointerId);
      if (!previous) {
        if (!pointers.size && event.pointerType === 'mouse') {
          canvas.style.cursor = ((!bodyActive && hitBoardingStairs(event)) || hitDashboard(event)) ? 'pointer' : 'grab';
          clearTimeout(hover);
          if (bodyActive && bodyMode) {
            const { clientX, clientY } = event;
            hover = setTimeout(() => {
              if (!bodyActive || displays.some(display => display !== scienceDrawer && display.open)) return;
              const hit = hitDashboard({ clientX, clientY });
              aimAtPointer({ clientX, clientY });
              const specimen = !hit && bodyMode.pick(boardingRay);
              if (specimen) {
                if (inspector.preview(specimen.detail, specimen.point, 'body')) {
                  hoveredPoint = { x: clientX, y: clientY, approach: specimen.approach };
                }
                canvas.style.cursor = 'pointer';
              } else {
                hoveredPoint = null;
                inspector.dismissPreview();
              }
            }, 125);
          }
        }
        return;
      }
      if (tap?.id === event.pointerId) {
        if (Math.hypot(event.clientX - tap.x, event.clientY - tap.y) < 6) return;
        tap = null;
      }
      const before = separation();
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 2) {
        const after = separation();
        if (before > 0 && after > 0) zoomCamera(before / after);
      } else {
        const dragSpeed = .007 * (atlasTarget?.body ? Math.min(1,cameraZoom*2) : 1);
        cameraYaw = wrap(cameraYaw - (event.clientX - previous.x) * dragSpeed + Math.PI, 2 * Math.PI) - Math.PI;
        cameraPitch = clamp(cameraPitch - (event.clientY - previous.y) * dragSpeed,
          atlasTarget?.body ? -Math.PI : cameraView === 'follow' ? -1.25 : -.85, atlasTarget?.body ? Math.PI : cameraView === 'follow' ? 1.25 : .85);
      }
    });
    canvas.addEventListener('pointerleave', event => {
      clearTimeout(hover);
      hoveredPoint = null;
      if (!(event.relatedTarget instanceof Element && event.relatedTarget.closest('#scienceDrawer')))
        inspector.dismissPreview();
    });
    $('objectInfo').addEventListener('pointerleave', event => {
      if (event.relatedTarget !== canvas) inspector.dismissPreview();
    });
    canvas.addEventListener('pointerup', event => {
      if(swim.active||streets.active){endPointer(event);return;}
      if (tap?.id === event.pointerId &&
          Math.hypot(event.clientX - tap.x, event.clientY - tap.y) < 6) {
        if (bodyActive) {
          if (hoveredPoint && Math.hypot(event.clientX - hoveredPoint.x, event.clientY - hoveredPoint.y) < 12 &&
              inspector.pinPreview()) {
            previewOpenedDrawer = false;
            hoveredPoint.approach?.();
            endPointer(event);
            return;
          }
          const hit = hitDashboard(event);
          const control = hit?.userData.dashboardAction;
          if (hit === helmDisplays.navigation) openDisplay(navigationDrawer);
          else if (hit === helmDisplays.flight) openDisplay(flightDrawer);
          else if (control === 'blastoff') $('start').click();
          else if (control === 'raiseThrust' || control === 'lowerThrust') {
            const power = $('power');
            power.valueAsNumber = clamp(power.valueAsNumber + (control === 'raiseThrust' ? 10 : -10), 0, 100);
            if (control === 'raiseThrust') bodyMode?.pilot();
            updateThrottleReadout();
          } else if (control === 'brake') bodyMode?.brake();
          else if (control === 'return' || control === 'openHelm') openDisplay(flightDrawer);
          else inspectAt(event);
          endPointer(event);
          return;
        }
        if (hitBoardingStairs(event)) {
          chooseCamera('cockpit');
          endPointer(event);
          return;
        }
        const hit = hitDashboard(event);
        const action = dashboardActions[hit?.userData.dashboardAction];
        if (action?.enabled()) action.run();
        if (hit === helmDisplays.navigation) openDisplay(navigationDrawer);
        else if (hit === helmDisplays.flight) openDisplay(flightDrawer); else if (!hit) inspectAt(event);
      }
      endPointer(event);
    });
    function endPointer(event) {
      if (yokeDrag?.id === event.pointerId) releaseYoke();
      pointers.delete(event.pointerId);
      if (tap?.id === event.pointerId) tap = null;
    }
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('lostpointercapture', endPointer);
    canvas.addEventListener('keydown', event => {
      if (event.code !== 'Enter') return;
      event.preventDefault();
      const box = canvas.getBoundingClientRect();
      inspectAt({ clientX: box.left + box.width / 2, clientY: box.top + box.height / 2, inspectLens: true });
    });
    window.addEventListener('blur', releaseYoke);
    document.addEventListener('visibilitychange', () => { if (document.hidden) releaseYoke(); });
    canvas.addEventListener('wheel', event => {
      if (event.ctrlKey) return;
      event.preventDefault();
      zoomCamera(Math.exp(clamp(event.deltaY * .0015, -.5, .5)));
    }, { passive: false });
  }
  if (projectionMode) {
    window.addEventListener('message', event => {
      if (event.source === parent && event.origin === location.origin) chooseCamera(event.data?.camera);
    });
    parent.postMessage({ flightCameraReady: true }, location.origin);
  }
  const { ship, setUnderway: setShipUnderway, updateLandingGear, updatePropellers, setGlassTransparency, updateGimbals, headlights, setPaint, setCockpitHull, boarding } = nautilus;
  const play = $('transformPlay'), timeline = $('transformTime'), transformBar = $('transformBar');
  let rig, transforming = false, playing = false, elapsed = 0;
  const duration = Number(timeline.max);
  const deploy = $('deployArms'), reach = $('armReach'), grip = $('armGrip');
  let shipArms, extended = false, closed = false, armReach = 0, grasp = 0;
  function setGrip(value) {
    closed = value;
    grip.textContent = closed ? 'Release' : 'Grip';
    grip.setAttribute('aria-pressed', String(closed));
  }
  grip.onclick = () => setGrip(!closed);
  deploy.onclick = () => {
    if (!shipArms) {
      shipArms = createArms(nautilus.transformationParts);
      ship.add(shipArms.root);
    }
    extended = !extended;
    if (!extended) setGrip(false);
    else if (!reach.valueAsNumber) reach.value = 100;
    $('transformShip').textContent = extended ? 'Transform' : 'Transform Nautilus';
    deploy.textContent = extended ? 'Retract' : 'Extend arms';
    deploy.setAttribute('aria-pressed', String(extended));
    $('armReachLabel').hidden = grip.hidden = !extended;
  };
  const swimFill = new THREE.HemisphereLight(0xb8ecff,0x698ab5,1.6);
  let swimEnabled = true, swimming = false, swimClock = 0;
  $('swimForm').onclick = () => { swimEnabled = !swimEnabled; };
  let axMode = false, dogMode = false, motionTime = 0, dogRig, standardRig, sequenceRig;
  let autoTransform = ['1','axolotl','xolotl','train'].includes(route.get('transform'));
  function setPlayback(active) {
    playing = active;
    play.textContent = active ? 'Pause' : elapsed >= duration ? 'Replay' : 'Play';
  }
  let shore, shoreState;
  let pilot=null,stickX=0,stickY=0;
  const heldKeys=new Set();
  $('shoreDive').onclick=()=>{
    if(!pilot) return;
    if(pilot.form===TRAIN) $('openRail').click();
    else if(pilot.form===3) toggleJetpack(pilot);
    else if(pilot.canDive) pilot.diving=!pilot.diving;
  };
  const resetStick=bindThumbstick($('shoreStick'),{onMove:(x,y)=>{stickX=x;stickY=y;}});
  const clearPilotInput=()=>{resetStick();heldKeys.clear();};
  window.addEventListener('blur',clearPilotInput);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clearPilotInput();});
  function currentForm(){
    if(axMode)return 2;
    if(dogMode)return 1;
    return [0,1.2,9.5,31,conversionStart+1.4].findLastIndex(start=>elapsed>=start);
  }
  function leaveEarthGlobe(){
    if(atlasTarget?.name==='Earth'){
      atlasTarget=atlasNormal=freeAnchor=null;
      atlas.orbitMode(false);
      domain='earth';
      updateViewScene();
      activateEarth(defaultSite.latitude,defaultSite.longitude);
      reality.chase();
    }
  }
  $('blastoffDial').onclick=()=>{
    leaveEarthGlobe();
    $('start').click();
  };
  function selectForm(index){
    leaveEarthGlobe();
    const start=transforming?currentForm():0;
    if(!transforming || axMode || dogMode) toggleTransform(true);
    pilot??=createPilot(start);
    selectPilotForm(pilot,index);
    transformBar.hidden=true;
    $('leaveShore').hidden=false;
    setPlayback(false);
    play.textContent='Movie';
  }
  const formDial=installTransformDial($('formDial'),selectForm);
  window.addEventListener('keydown',event=>{
    if(!transforming || !/^Key[WASD]$/.test(event.code) || event.ctrlKey || event.metaKey || event.altKey ||
       event.target.closest('input,textarea,select,[contenteditable]'))return;
    heldKeys.add(event.code);
    event.preventDefault();
  });
  window.addEventListener('keyup',event=>heldKeys.delete(event.code));
  function leavePilot(){
    pilot=null;
    $('leaveShore').hidden=true;
    clearPilotInput();
  }
  function toggleTransform(active,mode='1') {
    leavePilot();
    shoreState = null;
    axMode = active && mode==='axolotl';
    dogMode = active && mode==='xolotl';
    motionTime = 0;
    timeline.parentElement.hidden = axMode || dogMode;
    $('axContinue').hidden = !axMode && !dogMode;
    transforming = active;
    formDial.sync(axMode?2:dogMode?1:0,true);
    transformBar.hidden = !active;
    elapsed = 0;
    setPlayback(active);
    if (active) {
      if (dogMode) rig = dogRig ??= createXolotl(nautilus);
      else if (axMode) rig = standardRig ??= createTransformation(nautilus);
      else rig = sequenceRig ??= createSequence(nautilus);
      $('flightDrawer').open = false;
    }
  }
  $('transformShip').onclick = () => toggleTransform(true);
  $('axMode').onclick = () => toggleTransform(true,'axolotl');
  $('dogMode').onclick = () => toggleTransform(true,'xolotl');
  $('axContinue').onclick = () => {
    if (axMode) {
      elapsed = 13.5;
      motionTime = elapsed;
    }
    axMode = dogMode = false;
    rig = sequenceRig ??= createSequence(nautilus);
    timeline.parentElement.hidden = false;
    $('axContinue').hidden = true;
    setPlayback(true);
  };
  $('leaveShore').onclick=()=>{
    $('flightDrawer').open=false;
    toggleTransform(false);
  };
  $('transformExit').onclick = () => toggleTransform(false);
  play.onclick = () => {
    if(pilot) motionTime=elapsed;
    leavePilot();
    if (elapsed >= duration) motionTime = elapsed = 0;
    setPlayback(!playing);
  };
  timeline.oninput = () => {
    leavePilot();
    motionTime = timeline.valueAsNumber;
    elapsed = dogMode ? Math.min(5,motionTime) : motionTime;
    setPlayback(false);
  };
  const fpv = createFlightFeed(renderer, ship, [ship, cabin]);
  const flightDisplay = $('flightDisplay');
  const flightInk = flightDisplay.getContext('2d');
  const flightImage = flightInk.createImageData(flightDisplay.width, flightDisplay.height);
  const flightPixels = new Uint8Array(flightImage.data.length);
  const displayGamma = Uint8Array.from({ length: 256 }, (_, byte) => {
    const linear = byte / 255;
    return Math.round(255 * (linear <= .0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - .055));
  });
  function drawWebFlightFeed() {
    if (projectionMode || !flightDrawer.open) return;
    const { width, height } = flightDisplay;
    renderer.readRenderTargetPixels(fpv.target, 0, 0, width, height, flightPixels);
    const row = width * 4;
    for (let y = 0; y < height; y++) {
      const source = (height - 1 - y) * row;
      const target = y * row;
      for (let x = 0; x < row; x += 4) {
        flightImage.data[target + x] = displayGamma[flightPixels[source + x]];
        flightImage.data[target + x + 1] = displayGamma[flightPixels[source + x + 1]];
        flightImage.data[target + x + 2] = displayGamma[flightPixels[source + x + 2]];
        flightImage.data[target + x + 3] = 255;
      }
    }
    flightInk.putImageData(flightImage, 0, 0);
  }
  helmDisplays.flight.material.map = fpv.target.texture;
  helmDisplays.flight.material.color.set(0xffffff);
  const fpvVelocity = V();

  // Keep the original automatic boarding behavior until a HOTAS takes over.
  let hatchOpen = null;
  function canBoard() {
    return domain === 'earth' && !bodyActive && !inspectedLandmark && !insideCastillo && !isFlying && !driving &&
      medium === 'air' && speed === 0 && vertical === 0 &&
      surfaceElevation(latitude, longitude) >= 0;
  }
  // The steps fold before the hinge reaches the hull.
  function hatchSealed() {
    return !boarding.stairs.visible && boarding.stairs.parent.rotation.x === 0;
  }
  function sealHatch() {
    if (hatchOpen !== null) hatchOpen = false;
    boarding.setDeployed(false);
    // Finish even a partially open animation before the first movement step.
    boarding.update(Infinity);
  }
  function setUnderway(moving) {
    setShipUnderway(moving);
    if (moving || !canBoard()) {
      if (hatchOpen || !hatchSealed()) sealHatch();
      else boarding.setDeployed(false);
    } else if (hatchOpen !== null) boarding.setDeployed(hatchOpen);
  }
  const stairs = boarding.stairs;
  const boardingRay = new THREE.Raycaster();
  const rayPoint = new THREE.Vector2();
  const inspector = createInspector({
    panel: $('objectInfo'), title: $('objectName'), type: $('objectType'), facts: $('objectFacts'),
    sources: $('objectSources'), close: $('objectClose'), plot: $('objectPlot'), nearby: $('objectNearby'),
    nearbyList: $('objectNearbyList'), marker: $('objectMarker'), zoom: $('objectZoom'),
    onOpen(record, preview) {
      if (!scienceDrawer.open) previewOpenedDrawer = preview;
      showScienceRecord(record);
      openDisplay(scienceDrawer);
    },
    onDismiss() {
      if (previewOpenedDrawer) scienceDrawer.open = false;
      previewOpenedDrawer = false;
      showScienceRecord();
    },
    onPlot(target) {
      configureCourse(target);
      openDisplay(navigationDrawer);
      $('courseControls').open = true;
      $('plottedCourse').scrollIntoView({ block: 'nearest' });
    }
  });

  function hitBoardingStairs(event) {
    if (domain !== 'earth' || isFlying || driving || cameraView !== 'follow' || !stairs?.visible) return false;
    aimAtPointer(event);
    return boarding.contains(boardingRay.intersectObject(ship, true).find(renderedHit)?.object);
  }

  function aimAtPointer(event, view = camera) {
    const rect = canvas.getBoundingClientRect();
    rayPoint.set((event.clientX - rect.left) / rect.width * 2 - 1,
      1 - (event.clientY - rect.top) / rect.height * 2);
    boardingRay.setFromCamera(rayPoint, view);
  }

  function hitDashboard(event) {
    if (activeTrenchCamera || cameraView === 'follow' || bodyActive && (!cabin.visible || bodyMode?.overview)) return null;
    aimAtPointer(event);
    const hit = boardingRay.intersectObject(cabin, true).find(({ object }) => object.material?.visible)?.object;
    const control = hit?.userData.dashboardAction ? hit : hit?.parent;
    if (yokes.includes(hit)) return hit;
    if (control?.userData.dashboardAction === 'openHelm') {
      return control.material === helmDisplays.navigation.material ? helmDisplays.navigation : helmDisplays.flight;
    }
    if (bodyActive && dashboardButtons.includes(control)) return control;
    return dashboardActions[control?.userData.dashboardAction]?.enabled() ? control : null;
  }

  const theme = $('rocketTheme');
  const themePlayer = $('rocketThemePlayer');
  const themeToggle = $('rocketThemeToggle');

  function stopTheme() {
    themePlayer.querySelector('iframe')?.remove();
    themePlayer.hidden = true;
    themeToggle.setAttribute('aria-expanded', 'false');
    themeToggle.textContent = 'Play Little Einsteins theme';
  }

  if (!projectionMode) {
    themeToggle.onclick = () => {
      if (!themePlayer.hidden) {
        stopTheme();
        return;
      }
      const video = document.createElement('iframe');
      video.title = 'Little Einsteins theme by Geek Music';
      video.allow = 'autoplay; encrypted-media; fullscreen';
      video.referrerPolicy = 'strict-origin-when-cross-origin';
      video.src = 'https://www.youtube-nocookie.com/embed/KeEx2rYhQfI?autoplay=1&playsinline=1';
      themePlayer.prepend(video);
      themePlayer.hidden = false;
      themeToggle.setAttribute('aria-expanded', 'true');
      themeToggle.textContent = 'Stop theme';
    };
    $('flightDrawer').addEventListener('toggle', event => {
      if (!event.currentTarget.open) stopTheme();
    });
  }

  const glassTransparency = $('glassTransparency');
  glassTransparency.oninput = () => setGlassTransparency(glassTransparency.valueAsNumber / 100);
  glassTransparency.oninput();
  bindSaucerPaint($('saucerPaint'), preset => {
    setPaint(preset);
    theme.hidden = projectionMode || preset !== 'red';
    if (theme.hidden) stopTheme();
  });
  let hullMetresPerUnit, landingClearance, minimumDiveDepth, floatingHeight, minimumFloatingDepth;
  function resizeHull(factor) {
    hullMetresPerUnit = flight.metres;
    landingClearance = flight.clearance;
    minimumDiveDepth = landingClearance + factor;
    floatingHeight = 1.1 * factor;
    minimumFloatingDepth = landingClearance - floatingHeight + .15 * factor;
    flight.applyScale(ship);
  }
  resizeHull(hullFactor());
  const sizeLimit=installSizeDial(warpDrawer.querySelector('.display-panel'),resizeHull);
  const surfaceSpeed = 14;
  ship.traverse(part => { if (part.isMesh && !part.isInstancedMesh) part.castShadow = true; });
  earth.add(ship, cabin);
  const skyLight = new THREE.HemisphereLight(0xeaf5ff, 0x647784, 1.65);
  const earthSun = new THREE.DirectionalLight(0xffeac4, 2.4);
  earthSun.shadow.mapSize.set(768, 768);
  Object.assign(earthSun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 250 });
  earthSun.shadow.normalBias = .15;
  earth.add(skyLight, earthSun, earthSun.target);
  const daylight = createDaylight({ scene: earth, sun: earthSun, ambient: skyLight, status: $('daylightStatus'),
    time: $('daylightTime'), live: $('daylightLive'), fogBaseDensity: .000011 });
  let atmosphere = {}, weatherSite, nextWeatherPosition = 0;
  const weather = createSiteWeather({
    scene: earth, status: $('worldWeatherStatus'), attribution: $('worldWeatherSource'),
    groundHeight: cameraFloor, global: true,
    changeAtmosphere(next) { atmosphere = next; daylight.refresh(); }
  });
  const liveTourWeather = route.get('weather') === 'live';
  const weatherEnabled = $('worldWeatherEnabled');
  weatherEnabled.checked = liveTourWeather;
  function clearWeather() {
    weather.setSite(null);
    weatherSite = null;
    nextWeatherPosition = 0;
  }
  weatherEnabled.addEventListener('change', () => {
    if (weatherEnabled.checked && domain === 'earth') updateWeatherPosition(performance.now());
    else clearWeather();
  });
  function updateWeatherPosition(now) {
    if (!weatherEnabled.checked || now < nextWeatherPosition) return;
    nextWeatherPosition = now + 8000;
    if (!weatherSite || weatherSite.angleTo(outward) * earthRadius >= 24000) {
      weatherSite = outward.clone();
      weather.setSite({ latitude: latitude / radians, longitude: longitude / radians });
    }
  }
  space.add(new THREE.HemisphereLight(0xeaf5ff, 0x647784, 2.3));
  const spaceSun = new THREE.DirectionalLight(0xffeac4, 2.4);
  spaceSun.position.set(120, 260, 160);
  space.add(spaceSun);
  solarSystem.add(new THREE.HemisphereLight(0xeaf5ff, 0x51586b, .78));
  const solarLight = new THREE.DirectionalLight(0xffefd1, 2.35);
  solarSystem.add(solarLight, solarLight.target);
  const solarGeometry = new THREE.SphereGeometry(1, 32, 20);
  const sun = new THREE.Mesh(solarGeometry, new THREE.MeshBasicMaterial({ color: 0xffd275 }));
  sun.scale.setScalar(695700000 / auMetres * solarRenderUnits);
  solarSystem.add(sun);
  const planetMaps = new THREE.TextureLoader();
  const planetCenters = new Map();
  const planetBodies = [sun];
  const planetMarkers = [];
  const solarSkyTargets = [], galacticSkyTargets = [], earthSkyTargets = [];
  let earthStars, earthStarCatalog, nextEarthSkyUpdate = 0;
  $('daylightTime').addEventListener('change', () => { nextEarthSkyUpdate = 0; });
  $('daylightLive').addEventListener('click', () => { nextEarthSkyUpdate = 0; });
  const sunDetails = () => ({
    title: 'Sun', category: 'Star', zoomLabel: 'Fly into the Sun', zoom: () => openBody('origins', 'core', 'sun'), facts: [['Mean radius', '695,700 km'], ['Spectral type', 'G2 V']],
    links: [['NASA Sun facts', 'https://science.nasa.gov/sun/facts/']]
  });
  sun.userData.inspection = sunDetails;
  const solarApproach = V(0, 0, 0);
  const planetOffset = V(0, 0, 0);
  for (const planet of solarPlanets) {
    const material = new THREE.MeshStandardMaterial({ color: planet.color, roughness: 1 });
    const mapPath = planet.id === 'jupiter' ? 'jupiter-cassini.webp' : planet.id + '.jpg';
    planetMaps.load('./sky/planets/' + mapPath, texture => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      material.color.setHex(0xffffff);
      material.map = texture;
      material.needsUpdate = true;
    }, undefined, () => {
      // Keep the colored globe available when its image cannot load.
    });
    const body = new THREE.Mesh(solarGeometry, material);
    const center = orbitalPosition(planet);
    planetCenters.set(planet.id, center);
    body.position.copy(center).multiplyScalar(solarRenderUnits);
    body.scale.setScalar(planet.radius / auMetres * solarRenderUnits);
    if (planet.id === 'saturn') addSaturnRings(body);
    body.userData.inspection = () => planetDetails(planet);
    planetBodies.push(body);
    solarSystem.add(body);
    const points = Array.from({ length: 129 }, (_, index) => {
      const angle = index * Math.PI / 64;
      return V(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(planet.orbit * solarRenderUnits);
    });
    solarSystem.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({ color: 0x344a6a, transparent: true, opacity: .55 })));
    const marker = new THREE.Points(new THREE.BufferGeometry().setFromPoints([body.position]),
      new THREE.PointsMaterial({ color: planet.color, size: 4, sizeAttenuation: false }));
    solarSystem.add(marker);
    planetMarkers.push({ points: marker, getDetails: body.userData.inspection, radius: 15 });
  }

  const terrainSize = 190000, terrainEdge = terrainSize / 2;
  const geometry = new THREE.PlaneGeometry(terrainSize, terrainSize, 128, 128).rotateX(-Math.PI / 2);
  const vertices = geometry.attributes.position;
  const worldGround = createTerrainHeightSampler(geometry, -terrainEdge, terrainEdge, -terrainEdge, terrainEdge);
  const colors = new THREE.BufferAttribute(new Float32Array(vertices.count * 3), 3);
  geometry.setAttribute('color', colors);
  const terrain = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  terrain.frustumCulled = false;
  terrain.receiveShadow = true;
  earth.add(terrain);
  const detailBounds = new THREE.Vector4(1, 1, -1, -1);
  const reefBounds = new THREE.Vector4(1, 1, -1, -1);
  const reefPoint = globePoint(hanaumaBay.latitude * radians, hanaumaBay.longitude * radians);
  let reef, reefLoading, reefRetryAt = 0;
  let trench, trenchLoading, trenchGuide, activeTrenchCamera, trenchExteriorCamera, trenchSelection = -1;
  const trenchControls = $('trenchWildlifeControls');
  const trenchToggle = $('trenchSurveyToggle');
  const trenchNext = $('trenchSurveyNext');
  const trenchSpeciesName = $('trenchSpeciesName');

  function selectTrenchWildlife(selection) {
    trenchSelection = selection;
    const active = selection >= 0;
    trenchToggle.textContent = active ? 'Retract magnifier' : 'Deploy magnifier';
    trenchToggle.setAttribute('aria-pressed', String(active));
    trenchNext.hidden = trenchSpeciesName.hidden = !active;
    if (active) trenchSpeciesName.textContent = trenchSpecies[selection].title;
    else activeTrenchCamera = null;
    inspector.dismiss();
  }
  trenchToggle.onclick = () => selectTrenchWildlife(trenchSelection < 0 ? 0 : -1);
  trenchNext.onclick = () => selectTrenchWildlife((trenchSelection + 1) % trenchSpecies.length);
  const birdFlocks = createBirdFlocks();
  earth.add(birdFlocks.group);
  const flora = createFlora();
  earth.add(flora.group);
  let nextBirdDial = 0;
  const squidSite = globePoint(rossSeaSquid.latitude * radians, rossSeaSquid.longitude * radians);
  let rossSquid, diveTransit, rossApproach = false;
  let diveNavigation;
  function buildDiveCourse(id, title, points, bounds, labels) {
    let length = 0;
    const legs = points.slice(1).map(([lat, lon], index) => {
      const from = globePoint(points[index][0] * radians, points[index][1] * radians);
      const to = globePoint(lat * radians, lon * radians);
      const arc = from.angleTo(to);
      const leg = { from, axis: V().crossVectors(from, to).normalize(), arc, start: length };
      length += arc;
      return leg;
    });
    const course = { id, title, length, legs, bounds, labels };
    const sample = V();
    course.samples = Array.from({ length: 121 }, (_, index) =>
      coordinates(pointOnDiveCourse(course, index / 120, sample).point).map(angle => angle / radians));
    return course;
  }

  function pointOnDiveCourse(course, progress, point) {
    const distance = progress * course.length;
    const leg = course.legs.findLast(item => distance >= item.start) ?? course.legs[0];
    point.copy(leg.from).applyAxisAngle(leg.axis, clamp(distance - leg.start, 0, leg.arc));
    return { point, axis: leg.axis };
  }

  const hawaiiPoint = [hanaumaBay.latitude, hanaumaBay.longitude];
  const marianaPoint = [challengerDeep.latitude + .0007, challengerDeep.longitude];
  const rossArrival = [rossSeaSquid.latitude + .00028, rossSeaSquid.longitude + .00070];
  const pacificCourse = buildDiveCourse('pacific', 'PACIFIC CROSSING',
    [hawaiiPoint, [21.25664, -157.67821], [20.7, -157.5], [19.8, -159], marianaPoint],
    [126, 215, 2, 31], [['Hanauma Bay', hawaiiPoint, 'right', -10], ['Challenger Deep', marianaPoint, 'left', 18]]);
  const southernCourse = buildDiveCourse('southern', 'SOUTHERN OCEAN',
    [[challengerDeep.latitude - .00012, challengerDeep.longitude], ...rossSeaRoute.slice(1, -1), rossArrival],
    [134, 200, -78, 24], [['Challenger Deep', marianaPoint, 'left', -9], ['Ross Sea', rossArrival, 'left', 14]]);

  const rossSteer = V();
  const trenchPoint = globePoint(challengerDeep.latitude * radians, challengerDeep.longitude * radians);
  const trenchMotes = createTrenchMotes();
  const trenchHaze = new THREE.Color(0x030914);
  const trenchDeckLight = new THREE.PointLight(0xacf0ff, 0, 72, 2);
  const trenchSurveyLight = new THREE.SpotLight(0xe2eee2, 0, 96, .49, .71, 1.67);
  const trenchLampAim = V();
  earth.add(trenchMotes, trenchDeckLight, trenchSurveyLight, trenchSurveyLight.target);
  const trenchMagnifier = createTrenchMagnifier(earth, ship);
  const roadPhotos=createRoadImagery(compactGpu);
  const photoEast=new THREE.Vector2();
  const streamed = createStreamTerrain(earth, detailBounds, reefBounds, { roadPhotos, compactGpu, denseGround: !projectionMode && !compactGpu, reuseElevationGrid: true });
  terrain.material.onBeforeCompile = shader => {
    shader.uniforms.detailBounds = { value: detailBounds };
    shader.uniforms.reefBounds = { value: reefBounds };
    shader.uniforms.streamedBounds = { value: streamed.coverage };
    shader.uniforms.terrainAnchor = { value: anchor };
    shader.uniforms.terrainEast = { value: east };
    shader.uniforms.terrainSouth = { value: south };
    shader.vertexShader = 'varying vec2 terrainXZ;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nterrainXZ = position.xz;');
    shader.fragmentShader = `uniform vec4 detailBounds, reefBounds, streamedBounds[9];
      uniform vec3 terrainAnchor, terrainEast, terrainSouth;
      varying vec2 terrainXZ;
    ` + shader.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (all(greaterThan(terrainXZ, detailBounds.xy)) && all(lessThan(terrainXZ, detailBounds.zw))) discard;
        if (all(greaterThan(terrainXZ, reefBounds.xy)) && all(lessThan(terrainXZ, reefBounds.zw))) discard;
        vec2 local = terrainXZ / ${earthRadius.toFixed(1)};
        vec3 terrainNormal = terrainAnchor * sqrt(max(0., 1. - dot(local, local))) +
                      terrainEast * local.x + terrainSouth * local.y;
        float latitude = asin(clamp(terrainNormal.y, -.99627, .99627));
        vec2 tileUV = vec2(fract(atan(terrainNormal.z, terrainNormal.x) / 6.2831853 + .5),
          .5 - log(tan(.78539816 + .5 * latitude)) / 6.2831853);
        for (int i = 0; i < 9; i++) {
          vec4 bounds = streamedBounds[i];
          if (all(greaterThanEqual(tileUV, bounds.xy)) && all(lessThanEqual(tileUV, bounds.zw))) discard;
        }`);
  };
  let detail, detailRequest;
  let artInProgress=false, resumeDetail=false;
  // Small triangles near the ship keep near-plane clipping stable on either side of the water.
  const seaGeometry = new THREE.PlaneGeometry(2, 2, 96, 96).rotateX(-Math.PI / 2);
  const seaVertices = seaGeometry.attributes.position;
  const spreadSea = coordinate => terrainEdge * Math.sinh(6 * coordinate) / Math.sinh(6);
  for (let i = 0; i < seaVertices.count; i++) {
    const x = spreadSea(seaVertices.getX(i)), z = spreadSea(seaVertices.getZ(i));
    seaVertices.setXYZ(i, x, -(x * x + z * z) / (2 * earthRadius), z);
  }
  seaGeometry.computeVertexNormals();
  const sea = new THREE.Mesh(seaGeometry,
    new THREE.MeshStandardMaterial({ color: 0x295c80, roughness: .4, metalness: .16, side: THREE.DoubleSide }));
  const reefWater = { value: 0 }, waterClock = { value: 0 };
  const waterHaze = new THREE.Color(0x8fbedc);
  const waterSky = { value: new THREE.Color(0x9fc6ea) };
  const wakeOrigin = { value: new THREE.Vector2() }, wakeHeading = { value: new THREE.Vector2() };
  const wakeAmount = { value: 0 };
  sea.material.onBeforeCompile = shader => {
    shader.uniforms.reefWater = reefWater;
    shader.uniforms.waterSky = waterSky;
    shader.uniforms.waterClock = waterClock;
    shader.uniforms.wakeOrigin = wakeOrigin;
    shader.uniforms.wakeHeading = wakeHeading;
    shader.uniforms.wakeAmount = wakeAmount;
    shader.vertexShader = 'varying vec2 seaXZ;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nseaXZ = (modelMatrix * vec4(position, 1.)).xz;');
    shader.fragmentShader = 'uniform float reefWater, waterClock, wakeAmount;\nuniform vec3 waterSky;\nuniform vec2 wakeOrigin, wakeHeading;\nvarying vec2 seaXZ;\n' +
      shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (!gl_FrontFacing) totalEmissiveRadiance += vec3(.005,.022,.035);
        if (gl_FrontFacing && wakeAmount > .01) {
          vec2 delta = seaXZ - wakeOrigin;
          float aft = -dot(delta, wakeHeading) - 12.;
          float crossWake = abs(dot(delta, vec2(wakeHeading.y, -wakeHeading.x)));
          float trail = max(0., aft);
          float outside = (crossWake - 3. - .28 * trail) / (.67 + .044 * trail);
          float propWash = (crossWake - 4.5) / (.94 + .065 * trail);
          float foam = exp(-outside * outside) + .42 * exp(-propWash * propWash);
          float breakup = .77 + .23 * sin(aft * 1.17 + crossWake * .73 + sin(aft * .97) - waterClock * 3.);
          float lengthFade = 1. - smoothstep(14., 14. + 46. * wakeAmount, trail);
          totalEmissiveRadiance += vec3(.18,.32,.35) * foam * breakup *
            smoothstep(0., 3., aft) * lengthFade * wakeAmount;
        }
        if (reefWater > .0) {
          vec2 q = seaXZ;
          vec2 p = q * .51 + vec2(sin(q.y*.27+q.x*.21+waterClock*.61),
            cos(q.x*.22-q.y*.17-waterClock*.49)) * 2.4;
          float a = sin(p.x + 2.1*sin(p.y*.7 + waterClock*.8) + waterClock*.83);
          float b = sin(p.y*1.27 + 1.3*sin(p.x*.67-waterClock*.38)-waterClock*.72);
          float tint = .12 + .1*sin(q.x*.35+q.y*.14+waterClock) * cos(q.y*.29-q.x*.18-waterClock*.4);
          float ripples = tint + .17*pow(1.-abs(a*b), 8.);
          totalEmissiveRadiance += ripples * vec3(.085,.25,.30) * reefWater;
        }
      `).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        const vec2 swell = vec2(.252,.158);
        const vec2 chop = vec2(-.49,.63);
        const vec2 capillary = vec2(1.44,-.94);
        float s = dot(seaXZ, swell) - waterClock * .92;
        float c = dot(seaXZ, chop) - waterClock * 1.48;
        float r = dot(seaXZ, capillary) - waterClock * 3.1 + .23 * sin(s);
        float chopWeight = 1. - smoothstep(.22, 1.45, fwidth(c));
        float rippleWeight = 1. - smoothstep(.15, 1.1, fwidth(r));
        vec2 slope = .46 * swell * cos(s) + .115 * chop * cos(c) * chopWeight
          + .026 * capillary * cos(r) * rippleWeight;
        vec3 waveNormal = normalize(vec3(-slope.x, 1., -slope.y));
        normal = normalize(mat3(viewMatrix) * (gl_FrontFacing ? waveNormal : -waveNormal));
      `).replace('#include <opaque_fragment>', `
        if (gl_FrontFacing) {
          float grazing = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 5.);
          outgoingLight = mix(outgoingLight, waterSky, .40 * grazing);
        }
        #include <opaque_fragment>
      `);
  };
  earth.add(sea);
  function seaHeight(x, z) {
    return sea.position.y - ((x - sea.position.x) ** 2 + (z - sea.position.z) ** 2) / (2 * earthRadius);
  }
  const diveFill = new THREE.HemisphereLight(0x8cddd8, 0x244851, 0);
  const updateDiveLights = createDiveLights(earth, headlights);
  earth.add(diveFill);
  const shelfColor = new THREE.Color(0xe6b365);
  const landLow = new THREE.Color(0x536c3e), landHigh = new THREE.Color(0xb8b4a2);
  const seabed = new THREE.Color(0x22474a), sand = new THREE.Color(0x909079);
  const tint = new THREE.Color();
  const outward = V(), forward = V(), east = V(), south = V(), anchor = V(), at = V(), axis = V();
  const sight = V();
  let latitude, longitude, altitude, courseDistance = 0;
  let launchSiteRevision = 0;
  let homeSite;
  let parkingRequest;
  let launchLift=0, launchClearance=false;
  let pitch = 0, bank = 0, speed = 0, vertical = 0;
  let isFlying = false, driving = false, levelHold = true, medium = 'air';
  let waterManeuver = null;
  let orbitAscent = false;
  let cueMode;
  let tourReadyAt = 0, tourDeadline = 0;
  const surveyNormal = V();
  let voiceInput = { yaw: 0, pitch: 0, expires: 0 };
  let layer = 'earth';
  let viewScene = earth;
  const localSolar = V(), entryNormal = V(), moveDirection = V();
  let spaceSpeed = 0;
  let domain = 'earth', running = false;
  let course, courseTarget, courseLength = 0, following = false, arrived = false;
  const steerTo = V(), turnAxis = V(), samplePoint = V();
  const coursePoint = new THREE.Points(new THREE.BufferGeometry().setFromPoints([V()]),
    new THREE.PointsMaterial({ color: 0xfed08a, size: 6, sizeAttenuation: false }));
  coursePoint.visible = false;
  space.add(coursePoint);
  const galactic = sunPosition.clone().add(V(0, 0, .01));
  let galacticYaw = 0, galacticPitch = 0;
  const actions = new Set();
  const keys = { ArrowLeft:'left', ArrowRight:'right', ArrowUp:'up', ArrowDown:'down' };

  function buildGalaxy() {
    const sunMarker = new THREE.Points(new THREE.BufferGeometry().setFromPoints([sunPosition]),
      new THREE.PointsMaterial({ color: 0xffd074, size: 5, sizeAttenuation: false }));
    space.add(sunMarker);
    galacticSkyTargets.push({ points: sunMarker, getDetails: sunDetails, radius: 13 });
    const neighboring = new THREE.Points(new THREE.BufferGeometry().setFromPoints(galaxies.map(galacticPosition)),
      new THREE.PointsMaterial({ color: 0xffce9b, size: 11, sizeAttenuation: false }));
    space.add(neighboring);
    galacticSkyTargets.push({ points: neighboring, radius: 17, getDetails(index) {
      const galaxy = galaxies[index];
      return { title: galaxy.name, category: 'Galaxy',
        facts: [['Distance from the Sun', galaxy.distance.toLocaleString() + ' ly']],
        target: galaxy };
    } });
    loadGaiaSky().catch(() => {});
    loadNamedStars().catch(() => {});
  }

  async function loadGaiaSky() {
    const data = await gaiaCatalog();
    const position = ({ ra, dec }, distance) => galacticPosition({
      ra: ra / radians, dec: dec / radians, distance
    });
    const describe = star => starDetails({ ra: star.ra / radians, dec: star.dec / radians,
      distanceLy: star.parallax > 0 ? 3261.5638 / star.parallax : undefined });
    const solar = gaiaPoints(data, {
      position(star, vector) { vector.copy(position(star, 1)).sub(sunPosition).multiplyScalar(500 * solarRenderUnits); }
    });
    solarSystem.add(solar);
    solarSkyTargets.push({ points: solar, radius: 6, getDetails: index => describe(data[index]) });

    const measured = data.filter(star => star.parallax > 0);
    const galacticStars = gaiaPoints(measured, {
      position(star, vector) { vector.copy(position(star, 3261.5638 / star.parallax)); }
    });
    space.add(galacticStars);
    galacticSkyTargets.push({ points: galacticStars, radius: 6, getDetails: index => describe(measured[index]) });

    earthStarCatalog = data.slice(0, 8000);
    earthStars = gaiaPoints(earthStarCatalog, { radius: 245000, size: 1.45 });
    earthStars.visible = false;
    earth.add(earthStars);
    earthSkyTargets.push({ points: earthStars, radius: 7, getDetails: index => describe(earthStarCatalog[index]) });
  }

  async function loadNamedStars() {
    const response = await fetch('./named-stars.json');
    if (!response.ok) return;
    const { stars } = await response.json();
    const entries = stars.filter(star => typeof star.name === 'string' &&
      Number.isFinite(star.ra) && Number.isFinite(star.dec) && Number.isFinite(star.distanceLy));
    const points = entries.map(star => galacticPosition({
      ra: star.ra, dec: star.dec, distance: star.distanceLy
    }));
    const directions = points.map(point => point.clone().sub(sunPosition).setLength(500 * solarRenderUnits));
    for (const [scene, positions, targets] of [
      [space, points, galacticSkyTargets], [solarSystem, directions, solarSkyTargets]
    ]) {
      const markers = new THREE.Points(new THREE.BufferGeometry().setFromPoints(positions),
        new THREE.PointsMaterial({ color: 0xdbefff, transparent: true, opacity: 0, depthWrite: false, size: 3, sizeAttenuation: false }));
      markers.name = 'Named stars';
      scene.add(markers);
      targets.unshift({ points: markers, radius: 14, getDetails: index => starDetails(entries[index]) });
    }
  }

  function updateEarthStars(now) {
    if (!earthStars) return;
    if (medium === 'water') {
      earthStars.visible = false;
      return;
    }
    if (now < nextEarthSkyUpdate) return;
    nextEarthSkyUpdate = now + 800;
    const instant = daylight.instant();
    const sunAltitude = solarPosition(instant, latitude / radians, longitude / radians).elevation;
    const haze = weatherEnabled.checked && altitude < 3200 ? atmosphere.cover ?? 0 : 0;
    const opacity = (1 - THREE.MathUtils.smoothstep(sunAltitude, -17, -7)) * (1 - haze * .95);
    earthStars.visible = opacity > .09;
    if (!earthStars.visible) return;
    earthStars.material.opacity = opacity;
    const days = instant.getTime() / 86400000 - 10957.5;
    const sidereal = wrap(280.46061837 + 360.98564736629 * days, 360);
    const positions = earthStars.geometry.attributes.position;
    for (let i = 0; i < earthStarCatalog.length; i++) {
      const star = earthStarCatalog[i];
      const normal = globePoint(star.dec, star.ra - sidereal * radians);
      positions.setXYZ(i, normal.dot(east) * 245000, normal.dot(anchor) * 245000, normal.dot(south) * 245000);
    }
    positions.needsUpdate = true;
  }

  function ensureReef() {
    if (reef) return Promise.resolve(reef);
    if (!reefLoading) {
      reefLoading = loadHanaumaBay().then(heights => {
        reef = buildReef(heights);
        reef.group.visible = false;
        earth.add(reef.group);
        return reef;
      }).finally(() => { reefLoading = null; });
    }
    return reefLoading;
  }

  function updateReef(now) {
    reefBounds.set(1, 1, -1, -1);
    const nearby = outward.distanceTo(reefPoint) * earthRadius;
    if (!reef && !reefLoading && nearby < 7000 && now >= reefRetryAt) {
      reefRetryAt = now + 20000;
      ensureReef().catch(() => {});
    }
    if (meteorModel?.visible && Number.isFinite(meteorFloor(latitude,longitude))) {
      const {x,z} = meteorModel.position;
      reefBounds.set(x-29200,z-50400,x+29200,z+50400);
      return;
    }
    if (!reef) return;
    reef.group.visible = nearby < 1500 && altitude < 24;
    if (!reef.group.visible) return;
    const x = reefPoint.dot(east) * earthRadius, z = reefPoint.dot(south) * earthRadius;
    reef.group.position.set(x, surveyOffset() - (x * x + z * z) / (2 * earthRadius), z);
    const { min, max } = reef.bounds;
    reefBounds.set(x + min.x, z + min.z, x + max.x, z + max.z);
    reef.animate(now, nearby < 650);
  }

  function surfaceElevation(lat, lon) {
    const meteorHeight = meteorFloor(lat, lon);
    if (Number.isFinite(meteorHeight)) return meteorHeight;
    const trenchHeight = trench?.elevation(lat, lon);
    if (Number.isFinite(trenchHeight)) return trenchHeight + surveyOffset();
    const reefHeight = reef?.elevation(lat, lon);
    if (Number.isFinite(reefHeight)) return reefHeight + surveyOffset();
    if (detail?.group.visible) {
      const x = wrap(lon - detail.lon + Math.PI, 2 * Math.PI) - Math.PI;
      const eastM=x*earthRadius*Math.cos(detail.lat), southM=(detail.lat-lat)*earthRadius;
      const height = detail.woodland ? monumentDriveway.support(eastM,southM,detail.ground) : detail.ground(eastM,southM);
      if (Number.isFinite(height)) return height + detail.elevation;
    }
    const tiled = streamed.sample(lat, lon);
    return Number.isFinite(tiled) ? tiled : elevation(lat, lon);
  }

  function positionDetail() {
    detailBounds.set(1, 1, -1, -1);
    if (!detail) return;
    if (historic) { detail.group.visible = false; return; }
    const x = detail.point.dot(east) * earthRadius, z = detail.point.dot(south) * earthRadius;
    const covered = !detail.woodland && Number.isFinite(streamed.sample(detail.lat, detail.lon));
    detail.group.visible = anchor.distanceTo(detail.point) * earthRadius < 16000 && !(covered && detail.landmark && !detail.aerial);
    for (const tree of detail.group.children.slice(1)) tree.visible = !covered;
    if (!detail.group.visible) return;
    detail.group.position.set(x, detail.elevation - (x * x + z * z) / (2 * earthRadius), z);
    const { min, max } = detail.bounds;
    detailBounds.set(x + min.x, z + min.z, x + max.x, z + max.z);
  }

  async function loadDetail(lat, lon) {
    if(artInProgress){resumeDetail=true;return;}
    detailRequest?.abort();
    if (historic) return;
    const point = globePoint(lat, lon);
    const strip=terrainTour.find(stop=>stop.id==='gliht');
    const onStrip=Math.abs(lat/radians-strip.latitude)<.0011 && Math.abs(lon/radians-strip.longitude)<.0012;
    const landmark = landmarks.find(entry =>
      entry.dimension !== 'fae' && point.angleTo(landmarkNormals.get(entry.id)) * earthRadius < 2300);
    if (!landmark && !onStrip && (Math.abs(lat / radians) > 80 || elevation(lat, lon) < 0)) return;
    const driveway = point.angleTo(globePoint(monumentDriveway.latitude * radians,
      monumentDriveway.longitude * radians)) * earthRadius < 650;
    if(onStrip){
      lat=strip.latitude*radians;
      lon=strip.longitude*radians;
    } else if (driveway) {
      lat = monumentDriveway.latitude * radians;
      lon = monumentDriveway.longitude * radians;
      if (detail?.lat === lat && detail?.lon === lon) return;
    } else if (landmark) {
      // The Ritz-Carlton model carries its own draped ground, so no landing
      // patch is built for it and the streamed terrain stays in charge.
      if (landmark.id === 'ritz-carlton-grand-cayman') return;
      lat = landmark.latitude * radians;
      lon = landmark.longitude * radians;
      if (detail?.lat === lat && detail?.lon === lon) return;
    }
    const request = new AbortController();
    detailRequest = request;
    try {
      const site = { latitude: Number((lat / radians).toFixed(7)), longitude: Number((lon / radians).toFixed(7)) };
      const region=onStrip?'gliht':landmark?.id==='chan-hol'?'chan-hol':null;
      const localTerrain = region ? {dem:'./terrain-data/yucatan/'+region+'.tif',color:0x648459} : driveway ? monumentDriveway.terrain : landmark && !['el-castillo','chan-hol','ritz-carlton-grand-cayman'].includes(landmark.id) ? {
        dem: './models/landmarks/' + landmark.id + '-dem.tif' + (landmark.demV || ''), color: landmark.terrainColor,
        aerial: landmark.aerial && './models/landmarks/' + landmark.aerial
      } : undefined;
      const next = await loadLandingTerrain(site, request.signal, localTerrain, compactGpu);
      if (request.signal.aborted) {
        next.dispose();
        return;
      }
      if (detail) {
        earth.remove(detail.group);
        detail.dispose();
      }
      const mesh = next.group.children[0];
      mesh.geometry.computeBoundingBox();
      mesh.receiveShadow = true;
      if(region==='gliht'){
        // Tint measured height without exaggerating the geometry.
        const pos=mesh.geometry.attributes.position;
        const colors=new THREE.BufferAttribute(new Float32Array(pos.count*3),3);
        const low=new THREE.Color(0x164f60), mid=new THREE.Color(0x609c73), high=new THREE.Color(0xf5da92);
        const color=new THREE.Color();
        for(let i=0;i<pos.count;i++){
          const h=pos.getY(i)+next.elevation;
          color.copy(low).lerp(mid,THREE.MathUtils.smoothstep(h,1.4,3.6))
            .lerp(high,THREE.MathUtils.smoothstep(h,3.6,4.9));
          colors.setXYZ(i,color.r,color.g,color.b);
        }
        mesh.geometry.setAttribute('color',colors);
        mesh.material.color.set(0xffffff);
        mesh.material.vertexColors=true;
      }
      if(region==='chan-hol'){
        // Open the local topographic surface only while the rim and tunnel are present.
        const aperture={value:0};
        next.aperture=aperture;
        mesh.material.onBeforeCompile=shader=>{
          shader.uniforms.aperture=aperture;
          shader.vertexShader='varying vec2 localXZ;\n'+shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\nlocalXZ=position.xz;');
          shader.fragmentShader='varying vec2 localXZ; uniform float aperture;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',
            '#include <clipping_planes_fragment>\nif(length(localXZ)<aperture) discard;');
        };
      }
      if(!region && (!landmark || driveway)) {
        roadPhotos.apply(mesh.material);
        if(next.apron)roadPhotos.apply(next.apron.material);
      }
      detail = { ...next, lat, lon, point: globePoint(lat, lon), bounds: mesh.geometry.boundingBox, landmark: Boolean(landmark) && !region, region, woodland: driveway };
      earth.add(detail.group);
      positionDetail();
      if (!isFlying && !driving && medium !== 'surface') altitude = Math.max(0, surfaceElevation(latitude, longitude)) + landingClearance;
    } catch {
      // Keep the global terrain where local USGS detail is unavailable.
    } finally {
      if(detailRequest===request)detailRequest=null;
    }
  }

  const landmarkLight = new THREE.HemisphereLight(0xe8f2ff, 0xc0ac92, .95);
  landmarkLight.visible = false;
  earth.add(landmarkLight);
  const landmarkNormals = new Map(landmarks.map(landmark => [
    landmark.id, globePoint(landmark.latitude * radians, landmark.longitude * radians)
  ]));
  const landmarkScenery = createLandmarkScenery({
    scene: earth,
    positionAt(landmark, point, model) {
      const normal = landmarkNormals.get(landmark.id);
      const x = normal.dot(east) * earthRadius;
      const z = normal.dot(south) * earthRadius;
      if (['port-royal','chan-hol'].includes(landmark.id) && model) {
        const local = v => V(v.dot(east),v.dot(anchor),v.dot(south));
        const right=local(eastAt(landmark.longitude*radians)), up=local(normal);
        model.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,up,V().crossVectors(right,up)));
      }
      if (landmark.id === 'atlantis') {
        // Reorient the whole seamount when flight rebases its tangent frame.
        point.set(x, (normal.dot(anchor)-1)*earthRadius+meteorShift(), z);
        if (model && meteorModel !== model) {
          meteorModel = model;
          model.setDimension(dimension.mode, false);
        }
        if (model && model.userData.anchor !== anchorKey) {
          const local = v => V(v.dot(east),v.dot(anchor),v.dot(south));
          const right = local(eastAt(landmark.longitude*radians)), up = local(normal);
          model.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,up,V().crossVectors(right,up)));
          model.userData.anchor = anchorKey;
        }
        return;
      }
      // Keep the two open cenotes clear of the global terrain underneath the site tile.
      if(landmark.id==='chan-hol' && detail?.aperture && model){
        model.userData.fitRim(detail.ground);
        point.set(x,detail.group.position.y,z);
        return;
      }
      const siteLift=landmark.id==='chan-hol'?18:landmark.id==='el-castillo'&&inspectedLandmark?.id==='el-castillo'&&chichenGrounds?26:0
      // The Ritz-Carlton model carries its own draped ground (the study GLB).
      // Its internal ground height at the origin is 4.95 m (Terrarium z15),
      // so sink the origin by that amount below the terrain the app actually
      // renders here — the model then grounds on whichever terrain is active.
      if (landmark.id === 'ritz-carlton-grand-cayman') {
        point.set(x, Math.max(cameraFloor(x, z), .5) - 4.95, z);
        return;
      }
      point.set(x, Math.max(cameraFloor(x, z), .5)+siteLift, z);
    },
    distanceTo: landmark => outward.angleTo(landmarkNormals.get(landmark.id)) * earthRadius
  });

  function startSwim(){
    if(inspectedLandmark?.id!=='atlantis' || dimension.mode!=='reality') return;
    setIslandScale(false);
    inspector.dismiss();
    cameraPitch=-.35;
    meteorModel?.setSwimming(true);
    swim.start(landmarkScenery.place(inspectedLandmark));
    $('world').classList.add('swimming');
    actions.clear();
  }
  function endSwim(){
    if(!swim.active)return;
    swim.stop();
    meteorModel?.setSwimming(false);
    $('world').classList.remove('swimming');
    cameraPitch=cameraYaw=0;
    daylight.refresh();
  }
  const enterCastillo=$('castilloEnter');
  const passageLight=new THREE.PointLight(0xffd59e,0,5);
  earth.add(passageLight);
  const passageLamps=headlights.map(lens=>{
    const light=new THREE.SpotLight(0xfff1d6,0,6,.46,.72,1.6);
    earth.add(light,light.target);
    return {lens,light};
  });
  const northStair=Math.PI-24*radians;
  const passageUp=V(0,1,0);
  let cenote,templeModel,scanVolume,motes,pendingFae
  const diveFog=new THREE.FogExp2(0x054451,.22)
  function setFae(name){
    if((warpDrawer.dataset.fae||'')===name)return
    if(name)warpDrawer.dataset.fae=name
    else delete warpDrawer.dataset.fae
    document.dispatchEvent(new Event('warp-time'))
  }
  function beginFae(name){
    if(!name||name!==warpDrawer.dataset.fae||pendingFae)return
    if(name==='Xibalba'&&!insideCastillo?.submerged)return
    pendingFae={name,start:performance.now(),pass:insideCastillo,landmark:inspectedLandmark}
    warpDrawer.open=false
  }
  warpDrawer.addEventListener('fae-travel',event=>beginFae(event.detail))
  function updateFae(now){
    const transit=pendingFae
    if(!transit)return
    if(transit.pass!==insideCastillo||transit.landmark!==inspectedLandmark||
        transit.name!==warpDrawer.dataset.fae){
      pendingFae=null
      return
    }
    if(now-transit.start<1500)return
    pendingFae=null
    setFae('')
    if(transit.name==='Xibalba'){
      const destination=transit.pass.destination||landmarks.find(l=>l.id==='xibalba')
      const size=ship.scale.clone()
      leaveCastillo()
      inspectedLandmark=destination
      cameraYaw=cameraPitch=0
      cameraZoom=1
      $('xib-bar').hidden=false
      $('landmarkView').hidden=true
      $('touchFlight').hidden=true
      xibalba.begin(size)
    }
    dimension.select('fae')
    if(transit.name==='Atlantis')setIslandScale(false)
    if(transit.name==='Isla Nublar'){
      nublarView=true
      if(!nublarTerrain){nublarTerrain=buildNublar();earth.add(nublarTerrain)}
      nublarTerrain.visible=true
      const island=landmarks.find(l=>l.id==='isla-nublar')
      atlasNormal=globePoint(island.latitude*radians,island.longitude*radians)
      activateEarth(island.latitude-.006,island.longitude,0)
      configureCourse(island)
      startTripCamera()
    }
  }
  function updateQinBar(){
    if(!qinEstate)return;
    const i=qinEstate.index;
    $('qin-step').textContent='FAE REALTY · '+(i===0?'SURFACE ENTRANCE':'ROOM '+i+' OF 5');
    $('qin-title').textContent=qinEstate.names[i];
    $('qin-line').textContent=qinEstate.lines[i];
    $('qin-back').hidden=i===0;
    $('qin-next').textContent=i===0?'Descend the stairs':i===5?'Return to entrance':'Next room';
  }
  function goQin(i){
    if(!qinEstate)return;
    qinEstate.go(i);
    cameraYaw=cameraPitch=0;cameraZoom=1;
    dimension.select(i===0?'reality':'fae');
    updateQinBar();
  }
  $('qin-back').onclick=()=>goQin(qinEstate.index-1);
  $('qin-next').onclick=()=>goQin(qinEstate.index===5?0:qinEstate.index+1);
  $('qin-exit').onclick=()=>{
    endLandmarkInspection();dimension.select('reality');chooseCamera('reality');reality.chase();
  };
  $('xib-enter').onclick=()=>{
    $('landmarkChoice').value='xibalba'
    inspectLandmark(landmarks.find(l=>l.id==='xibalba'))
  }
  const visitLake=$('cenoteEnter');
  visitLake.onclick=()=>{
    if(!insideCastillo)enterCastillo.click();
    if(insideCastillo){insideCastillo.section=0;insideCastillo.distance=lakeStart;insideCastillo.held=false;pendingFae=null}
  };
  function leaveCastillo(){
    if(!insideCastillo)return;
    if(insideCastillo.destination){
      const label=document.querySelector('#realityHud>div:nth-child(2) small')
      if(label)label.textContent='Above ground'
    }
    $('xib-flight').hidden=true
    if(cenote)cenote.visible=false;
    if(scanVolume)scanVolume.visible=false
    setFae('')
    pendingFae=null
    if(templeModel)templeModel.visible=true
    canvas.style.filter='';
    sizeLimit(100,insideCastillo.size);
    camera.fov=insideCastillo.fov;
    camera.updateProjectionMatrix();
    passageLight.intensity=0;
    for(const {light} of passageLamps)light.intensity=0;
    insideCastillo=null;
  }
  enterCastillo.onclick=()=>{
    if(inspectedLandmark?.id!=='el-castillo')return;
    if(!insideCastillo){
      sealHatch();
      insideCastillo={distance:0,size:Math.round(flight.size*100),fov:camera.fov,held:false};
      sizeLimit(3,Math.min(3,insideCastillo.size));
    }else if(insideCastillo.distance>=passageLength||insideCastillo.distance===templeEnd){
      insideCastillo.distance=0;insideCastillo.held=false;
    }else insideCastillo.held=!insideCastillo.held;
  };
  const approachPath=siteApproach(northStair,castilloPose(0))
  let drawSection
  const siteMenu=$('xib-site')
  const warpSettings=$('xib-settings')
  warpDrawer.querySelector('.display-panel').prepend($('xib-flight'),$('xib-bar'),warpSettings)
  function showWarpSettings(open){
    warpSettings.setAttribute('aria-expanded',String(open))
    warpSettings.textContent=open?'Hide Warp settings':'Show Warp settings'
  }
  warpSettings.onclick=()=>showWarpSettings(warpSettings.getAttribute('aria-expanded')!=='true')
  // Keep the route within reach after using other controls in the Warp panel.
  warpDrawer.addEventListener('toggle',()=>{
    if(!warpDrawer.open)showWarpSettings(false)
    if(warpDrawer.open && (insideCastillo?.destination || inspectedLandmark?.id==='xibalba')){
      warpDrawer.querySelector('.display-panel').scrollTop=0
    }
  })
  for(const id of ['xib-ship','xib-exit']){
    $(id).addEventListener('click',()=>{warpDrawer.open=false})
  }
  for(const [seconds,name] of approachPath.stops)siteMenu.add(new Option(name,seconds))
  siteMenu.add(new Option('Three pyramids · section','section'))
  siteMenu.add(new Option('1 · El Castillo · passage',arrivalSeconds))
  siteMenu.add(new Option('2 · Chac Mool chamber','chac'))
  siteMenu.add(new Option('2 · Red Jaguar chamber','jaguar'))
  siteMenu.add(new Option('3 · Oldest pyramid · cutaway','oldest'))
  siteMenu.add(new Option('Cenote · dive',arrivalSeconds+1))
  siteMenu.add(new Option('Underwater · Fae crossing','dive'))
  siteMenu.onchange=()=>{
    const pass=insideCastillo
    if(!pass?.destination)return
    pass.section=['section','oldest'].includes(siteMenu.value)?Infinity:0
    const offset=Number(siteMenu.value)-arrivalSeconds
    const stops={section:0,chac:templeEnd-4.2,jaguar:templeEnd-1.35,oldest:templeEnd,dive:passageLength}
    pass.submerged=false
    setFae('')
    pendingFae=null
    pass.distance=stops[siteMenu.value]??(offset>0?lakeStart+2:offset)
    pass.held=false
    $('xib-hold').textContent='Hold'
  }
  function startXibalbaFlight(destination, distance){
    dimension.select('reality')
    inspectedLandmark=landmarks.find(l=>l.id==='el-castillo')
    enterCastillo.onclick()
    const pass=insideCastillo
    pass.destination=destination
    pass.section=typeof distance==='string'?Infinity:0
    pass.distance=pass.section?(distance==='oldest'?templeEnd:0):distance
    $('xib-bar').hidden=true
    $('qin-bar').hidden=true
    $('xib-flight').hidden=false
    $('xib-hold').textContent='Hold'
    $('xib-hold').onclick=()=>{
      if(pass.section===Infinity)pass.section=10
      pass.held=!pass.held
      $('xib-hold').textContent=pass.held?'Resume':'Hold'
    }
    $('xib-advance').onclick=()=>{
      if(insideCastillo!==pass)return
      if(pass.section){
        pass.section=0
        pass.distance=pass.distance===templeEnd?lakeStart:0
        pass.held=false
        cameraYaw=cameraPitch=0
        cameraZoom=1
        $('xib-hold').textContent='Hold'
        return
      }
      if(pass.submerged){beginFae('Xibalba');return}
      if(pass.distance>=lakeStart){
        pass.distance=passageLength
        pass.held=false
        $('xib-hold').textContent='Hold'
        return
      }
      if(pass.distance<0)pass.distance=0
      else if(pass.distance<templeEnd-1.55)pass.distance=templeEnd-1.35
      else pass.distance=lakeStart
      pass.held=false
      $('xib-hold').textContent='Hold'
    }
    $('xib-ship').onclick=endLandmarkInspection
  }
  function drawCastillo(dt){
    const pass=insideCastillo;
    if(!pass)return;
    if(inspectedLandmark?.id!=='el-castillo'){leaveCastillo();return}
    if(pass.distance<0){
      // Integrate at the same cadence as the queued GLES poses on delayed UI frames.
      if(!pass.held){
        for(let left=dt;left>0 && pass.distance<0;left-=1/15)
          pass.distance=Math.min(0,pass.distance+Math.min(left,1/15)*approachPath.rate(-pass.distance))
      }
    }else if(pass.section){
      if(!pass.held)pass.section=Math.max(0,pass.section-dt)
      if(!pass.section&&pass.distance===templeEnd)pass.distance=lakeStart
    }else if(!pass.held){
      // Only the expedition uses scan imaging through solid fill. Normal
      // archaeological inspection still ends in the Red Jaguar chamber.
      const stop=pass.destination?Infinity:pass.distance>=lakeStart?passageLength:templeEnd
      pass.distance=Math.min(stop,pass.distance+castilloSpeed(pass.distance)*Math.min(.08,dt))
    }
    if(pass.section){
      setFae('')
      if(scanVolume)scanVolume.visible=false
      if(drawSection==null) drawSection=createSection()
      const afterJaguar=pass.distance===templeEnd
      const choice=afterJaguar?'oldest':'section'
      if(siteMenu.value!==choice&&document.activeElement!==siteMenu)siteMenu.value=choice
      $('xib-route').textContent=afterJaguar?'Solid fill · no known passage to the water':'Three pyramids · interpretive section'
      $('xib-hold').hidden=pass.section===Infinity
      $('xib-advance').disabled=false
      $('xib-advance').textContent=afterJaguar?'View inferred cenote':'Enter El Castillo'
      $('chichenImagery').hidden=true
      if(cenote)cenote.visible=false
      reality.instruments({phase:'Cutaway',navigation:afterJaguar?'No known passage to water':'Three pyramids',speed:0,height:0,heading:0})
      return
    }
    const {pos,eye,target,aim,yaw,pitch:incline,phase,underground,index,speed:approachSpeed,shaft=0}=pass.distance<0?approachPath.pose(-pass.distance):castilloPose(pass.distance);
    pass.scan=pass.distance>templeEnd&&pass.distance<lakeStart
    pass.submerged=!!xibalba&&underground&&pos.y< -12.45&&eye.y< -12.22
    pass.under=underground?THREE.MathUtils.smoothstep(-eye.y,11.95,12.7):0
    setFae(pass.submerged?'Xibalba':'')
    if(pass.autoEnter && pass.submerged && !pass.held){
      pass.autoEnter=false
      beginFae('Xibalba')
    }
    if(pass.destination){
      const selected=index??(approachPath.stops.length+1+(pass.submerged?5:underground?4:pass.scan?3:pass.distance>=templeEnd-1.55?2:pass.distance>=templeEnd-4.3?1:0))
      if(document.activeElement!==siteMenu&&siteMenu.selectedIndex!==selected)siteMenu.selectedIndex=selected
      $('xib-advance').disabled=!!pendingFae
      $('xib-route').textContent=pass.fromChanHol && pass.submerged?'El Castillo · inferred cenote':pass.submerged?'Underwater · hold Warp for Xibalba':phase
      const velocity=pass.held?0:pass.distance<0?
        approachSpeed:castilloSpeed(pass.distance)
      reality.instruments({phase:pass.held?'Holding':'Guided flight',navigation:pass.fromChanHol&&pass.submerged?'Beneath El Castillo':phase,
        speed:velocity,height:pass.submerged?-12-pos.y:Math.abs(pos.y),heading:wrap(yaw+northStair+Math.PI/2,2*Math.PI)})
      const label=document.querySelector('#realityHud>div:nth-child(2) small')
      if(label)label.textContent=pass.submerged?'Depth':pos.y<0?'Below plaza':'Above plaza'
      $('xib-hold').hidden=false
      $('xib-advance').textContent=pass.submerged?'Enter Xibalba':underground?'Dive':pass.distance<0?'Skip approach':pass.distance<templeEnd-1.55?'Red Jaguar':'Skip to cenote'
    }
    if(glVisible && pass.distance<-.6 && !flightDrawer.open && !navigationDrawer.open && !scienceDrawer.open){
      if($('landmarkViewName').textContent!==phase)$('landmarkViewName').textContent=phase
      const label=pass.held?'Resume':'Hold'
      if(enterCastillo.textContent!==label)enterCastillo.textContent=label
      return
    }
    const origin=landmarkScenery.place(inspectedLandmark);
    const scanStrength=THREE.MathUtils.smoothstep(pass.distance,templeEnd-.22,templeEnd+.73)*
      (1-THREE.MathUtils.smoothstep(pass.distance,lakeStart-2.6,lakeStart))
    if(scanStrength>0&&!scanVolume){
      scanVolume=createScan()
      scanVolume.rotation.y=northStair
      earth.add(scanVolume)
    }
    if(scanVolume){
      scanVolume.visible=scanStrength>0
      if(scanVolume.visible){
        scanVolume.position.copy(origin)
        scanVolume.userData.update(scanStrength)
      }
    }
    const inCave=pass.distance>=lakeStart-5
    if(inCave&&!cenote){
      cenote=createCenote();earth.add(cenote);cenote.rotation.y=northStair;
      motes=bubbles()
      cenote.add(motes)
    }
    if(cenote){
      cenote.visible=inCave
      cenote.position.copy(origin)
      motes.visible=eye.y< -11.8
      motes.rotation.y=pass.distance*.07
      // Let the camera see the diving hull as it crosses the surface.
      const pool=cenote.userData.water
      pool.opacity=.23+.77*THREE.MathUtils.smoothstep(Math.abs(eye.y+12),.05,1.7)
    }

    for(const v of [pos,eye,target,aim])v.applyAxisAngle(passageUp,northStair).add(origin);
    cabin.visible=false;ship.visible=true;ship.position.copy(pos);
    if(shaft)ship.scale.multiplyScalar(1-.48*shaft)
    const nearSculpture=1-THREE.MathUtils.smoothstep(Math.abs(pass.distance-templeEnd+2.25),2.5,3.85)
    if(nearSculpture)ship.scale.multiplyScalar(1-.37*nearSculpture)
    ship.rotation.set(0,yaw+northStair,incline,'YXZ');
    updateLandingGear(false,Infinity);
    passageLight.position.copy(pos);passageLight.intensity=shaft?.7:pass.under?2.4:.17;
    for(const {lens,light} of passageLamps){
      lens.getWorldPosition(light.position);
      light.target.position.copy(aim);
      light.intensity=shaft?.55:inCave?1.6:pass.distance>templeEnd-5?.045:.22;
    }
    camera.position.copy(eye);camera.up.copy(passageUp);camera.lookAt(target);
    if(camera.fov!==68){camera.fov=68;camera.updateProjectionMatrix()}
    $('landmarkViewName').textContent=phase;
    enterCastillo.textContent=pass.distance===passageLength||pass.distance===templeEnd?'Replay':pass.held?'Resume':'Hold';
  }
  function endLandmarkInspection() {
    leaveCastillo();
    endSwim();
    if(inspectedLandmark?.id==='chan-hol' && portModel){
      portModel.visible=false;
      resetCrossing();
      if(portModel.userData.inFae) dimension.select('reality');
      portModel.userData.inFae=false;
    }
    portPlaying=false;
    $('chanPanel').hidden=true;
    $('yucatan').hidden=true;
    if(inspectedLandmark?.id==="chan-hol") sea.visible=true;
    if(inspectedLandmark?.id==="chan-hol" && detail?.aperture) detail.aperture.value=0;
    $('exitLandmark').before($('portControls'));
    $('portControls').hidden=true;
    if (!inspectedLandmark) return;
    $('xib-bar').hidden=true
    $('qin-bar').hidden=true
    $('chichenImagery').hidden=true
    inspectedLandmark = undefined;
    streets.stop()
    refreshCityBar()
    islandOverview = false;
    meteorModel?.setDimension(dimension.mode, false);
    $('islandScale').hidden = true;
    $('swimStart').hidden = true;
    cameraYaw = cameraPitch = 0;
    cameraZoom = 1;
    $('landmarkView').hidden = true;
    $('touchFlight').hidden = projectionMode;
    landmarkLight.visible = false;
  }

  function setIslandScale(overview) {
    if(overview)streets.stop()
    islandOverview = overview;
    cameraZoom = 1;
    cameraPitch = cameraYaw = 0;
    showMeteor();
  }

  function showMeteor() {
    const fae = dimension.fae;
    const inspecting = inspectedLandmark?.id === 'atlantis';
    meteorModel?.setDimension(dimension.mode, inspecting && islandOverview);
    $('swimStart').hidden=!inspecting || dimension.mode!=='reality';
    if (!inspecting) return;
    if(!fae){
      streets.stop()
      cameraZoom=clamp(cameraZoom,.45,2.5)
    }
    refreshCityBar()
    $('atlasStatus').textContent=fae?'Insula Atlantis · Fae · 9600 BCE':'Great Meteor Seamount · '+yearLabel(dimension.year);
    $('landmarkViewName').textContent = fae ? inspectedLandmark.name :
      islandOverview ? `Great Meteor · ${Math.round(offsets.fae-offsets[dimension.mode]-meteorShift())} m contour in gold` :
      `Great Meteor · ${(summitDepth(dimension.mode)-meteorShift()).toFixed(1)} m deep · 50 m rings`;
    $('islandScale').textContent = fae ? (islandOverview ? 'Visit observatory' : 'View island') :
      (islandOverview ? 'Dive to summit' : 'Depth chart');
  }

  async function switchMeteor() {
    endSwim();
    await prepareCoasts();
    if (!anchorKey) return;
    inspector.dismiss();
    const past = dimension.mode !== 'reality' && Boolean(coastGrid);
    coastGrid?.setDrop(dimension.drop);
    if (past !== historic) {
      historic = past;
      detailRequest?.abort();
      streamed.setEnabled(!historic);
      rebase();
      if (!historic && domain==='earth') loadDetail(latitude,longitude);
    }
    atlas?.setCoasts(historic ? coastGrid : null,renderer.capabilities.maxTextureSize,dimension.fae,dimension.drop);
    if(domain!=='earth') return;
    showMeteor();
    // Keep the horizontal position and bearing. Only change vertical clearance
    // when the ship is grounded, afloat or overtaken by the new surface.
    const floor = surfaceElevation(latitude, longitude);
    if (!Number.isFinite(floor)) return;
    if (floor < -minimumFloatingDepth && (driving || (!isFlying && medium === 'air'))) {
      settleOnWater(0);
    } else if (floor >= 0 && (medium !== 'air' || altitude < floor + landingClearance)) {
      altitude = floor + landingClearance;
      medium = 'air';
      waterManeuver = null;
      vertical = 0;
      updateLandingGear(!isFlying);
    } else if (medium === 'water') {
      altitude = Math.max(altitude, floor + landingClearance);
    }
    sync();
  }

  async function finishCrossing(){
    if(crossingRequest || inspectedLandmark?.id!=='chan-hol')return;
    const token=crossingRequest={};
    portPlaying=false;
    for(const id of ['chanRoute','portPlay','portPosition','chanNext']) $(id).disabled=true;
    $('flightNote').textContent='Xibalba · approaching the inferred chamber beneath El Castillo…';
    await inspectLandmark(landmarks.find(l=>l.id==='xibalba'),passageLength,token);
    if(crossingRequest===token){
      resetCrossing();
      $('flightNote').textContent='Chamber unavailable. Retry the crossing or return to the ship.';
      $('chanNext').textContent='Retry';
    }
  }

  async function inspectLandmark(landmark,requestedProgress,crossing,enterFae=false) {
    if (transit.available) return transit.go(landmark.name,()=>inspectLandmark(landmark,requestedProgress,crossing,enterFae));
    const siteId=({'el-castillo':'483',xibalba:'483','taj-mahal':'252','eiffel-tower':'600','statue-of-liberty':'307','big-ben':'426','qin-estate':'441'})[landmark.id]
    $('scienceReadout').site=siteId?{catalogId:siteId,name:landmark.name}:null
    const chapter=route.get('landmark')==='xibalba'?route.get('stop'):null
    const initial={section:'section',oldest:'oldest',entrance:'oldest',jaguar:templeEnd-1.3,
      chac:templeEnd-4.2,holtun:128-arrivalSeconds,osario:97-arrivalSeconds,shaft:98-arrivalSeconds,cenote:lakeStart,dive:passageLength}
    const progress=requestedProgress ?? insideCastillo?.distance ?? (inspectedLandmark?.id==='el-castillo'?0:
      Object.hasOwn(initial,chapter)?initial[chapter]:-arrivalSeconds)
    route.delete('stop')
    if(!crossing && inspectedLandmark?.id==='chan-hol') endLandmarkInspection();
    leaveCastillo();
    const status = $('landmarkStatus');
    $('visitLandmark').disabled = true;
    status.textContent = 'Loading ' + landmark.name + '…';
    try {
      if(landmark.id==='qin-estate'){
        chooseCamera('reality');
        dimension.select('reality');
        qinEstate=qinEstate||await (await import('./heritage/qin/fae/estate.js')).createQinEstate(renderer);
        qinEstate.go(0,performance.now()-3000);
        domain='earth';
        await activateEarth(landmark.latitude-.003,landmark.longitude,0);
        configureCourse(landmark);
        inspectedLandmark=landmark;
        cameraYaw=cameraPitch=0;cameraZoom=1;
        $('landmarkView').hidden=true;$('touchFlight').hidden=true;
        $('qin-bar').hidden=false;warpDrawer.open=true;
        if(enterFae) goQin(1); else updateQinBar();
        status.textContent=enterFae?'Entering Mount Li Estate':'Approach the surface gate in Reality View.';
        return;
      }
      const interior=landmark.id==='xibalba'
      if(interior&&!crossing)dimension.select('reality')
      const site=interior?landmarks.find(l=>l.id==='el-castillo'):landmark
      if(site.id==='el-castillo'&&!groundsRequest){
        groundsRequest=loadGrounds(projectorGPU || Boolean(crossing)).then(group=>{
          chichenGrounds=group
          earth.add(group)
        }).catch(error=>{
          groundsRequest=null
          console.warn(error)
        })
      }
      const model = await landmarkScenery.load(site);
      if(site.id==='el-castillo'){
        templeModel=model
        weatherTemple(model)
        restoreSculptures(model)
        await groundsRequest
        if(!chichenGrounds&&interior)throw Error('Full site unavailable')
      }
      if(site.id==='el-castillo'&&chichenGrounds){
        const {createXibalba}=await import('./xibalba/night.js?v=pbr3')
        xibalba = xibalba || createXibalba(model,chichenGrounds,()=>{
          endLandmarkInspection()
          dimension.select('reality')
        },()=>startXibalbaFlight(landmarks.find(l=>l.id==='xibalba'),-arrivalSeconds))
      }
      if(crossing && crossingRequest!==crossing)return;
      chooseCamera(crossing || ['atlantis','port-royal','chan-hol'].includes(landmark.id) ? 'reality' : 'follow');
      domain = 'earth';
      const approach = (landmark.id === 'ritz-carlton-grand-cayman' ? 120
        : Math.max(250, (landmark.height ?? landmark.viewHeight) * 1.5)) / earthRadius / radians;
      const terrainReady = activateEarth(landmark.latitude - approach, landmark.longitude, 0);
      configureCourse(landmark);
      model.position.copy(landmarkScenery.place(landmark));
      model.visible = true;
      sealHatch();
      inspectedLandmark = landmark;
      if(['port-royal','chan-hol'].includes(landmark.id)) {
        portModel=model;
        const cave=landmark.id==='chan-hol';
        $('chanPanel').hidden=!cave;
        if(cave) $('chanPanel').prepend($('portControls'));
        else $('exitLandmark').before($('portControls'));
        $('chanRoute').hidden=!cave;
        $('flightLabel').textContent=cave?'Dive':'Waterfront flight';
        $('flightNote').textContent=cave?'Survey trace · estimated depths and walls · drag to look':'Illustrative 1692 reconstruction · drag to look';
        if(cave){
          $('yucatan').hidden=false;
          $('yucatanStop').value='chan-hol';
          cameraYaw=cameraPitch=0;
          cameraZoom=1;
          model.userData.selectRoute($('chanRoute').value);
        }
        dimension.select('reality');
        portProgress=0; portPlaying=true; portLast=performance.now();
        $('portControls').hidden=false;
        $('portPlay').textContent='Pause';
        $('portPosition').value=0;
      }
      if(interior){
        cameraYaw=cameraPitch=0
        cameraZoom=1
        startXibalbaFlight(landmark,progress)
        insideCastillo.autoEnter=enterFae
        if(crossing){
          insideCastillo.fromChanHol=true;
          warpDrawer.open=true;
          showWarpSettings(false);
        }
        navigationDrawer.open=false
        navigationDrawer.classList.remove('expanded')
      }
      $('xib-enter').hidden=visitLake.hidden=$('cenoteNote').hidden=landmark.id!=='el-castillo';
      enterCastillo.hidden=landmark.id!=='el-castillo';
      enterCastillo.textContent='Fly inside · 3% size';
      $('islandScale').hidden = !landmark.islandDistance;
      $('landmarkViewName').textContent = landmark.name;
      if (landmark.islandDistance) {
        setIslandScale(!dimension.fae || route.get('view')==='island');
        if(dimension.fae && route.get('view')==='street')streets.visit(0)
      }
      $('landmarkView').hidden = interior || landmark.id==='atlantis';
      $('touchFlight').hidden = true;
      landmarkLight.intensity = landmark.id === 'taj-mahal' ? .65 : .95;
      landmarkLight.visible = true;
      $('flightDrawer').open = false;
      if (route.get('swim')==='1' && landmark.id==='atlantis') {
        route.delete('swim');
        startSwim();
      }
      await terrainReady;
      if (inspectedLandmark === landmark) status.textContent = landmark.id==='chan-hol'?'Select a passage, pause or scrub to explore.':'Drag to orbit. Pinch or scroll to zoom.';
    } catch (error) {
      console.error('Landmark inspection failed',landmark.id,error);
      status.textContent = 'Could not load ' + landmark.name + '. Try again when online.';
    } finally {
      $('visitLandmark').disabled = false;
    }
  }

  function bindLandmarkControls() {
    const select = $('landmarkChoice');
    for (const landmark of landmarks) select.add(new Option(landmark.name, landmark.id));
    function refreshCredits() {
      const landmark = landmarks.find(item => item.id === select.value);
      const credits = $('landmarkCredits');
      credits.href = landmark.source;
      credits.textContent = (landmark.route ? 'Mapped route by ' : 'Model by ') + landmark.credit;
      credits.hidden = false;
      return landmark;
    }
    select.onchange = () => { refreshCredits(); };
    $('visitLandmark').disabled = $('plotLandmark').disabled = false;
    $('visitLandmark').onclick = () => {
      const landmark=refreshCredits()
      stopMissionMusic();siteThemes?.select(landmark)
      selectDestinationDimension(dimension,landmark)
      return inspectLandmark(landmark,undefined,null,landmark.dimension==='fae')
    };
    $('plotLandmark').onclick = () => {
      endLandmarkInspection();
      configureCourse(refreshCredits());
      $('landmarkStatus').textContent = 'Course plotted.';
    };
    $('portPlay').onclick=()=>{
      if(portProgress>=1) portProgress=0;
      portPlaying=!portPlaying;portLast=performance.now();
      $('portPlay').textContent=portPlaying?'Pause':'Play';
    };
    $('portPosition').oninput=event=>{
      portProgress=Number(event.target.value);portPlaying=false;$('portPlay').textContent='Play';
    };
    $('portPosition').onchange=()=>{
      if(inspectedLandmark?.id==='chan-hol' && portModel.userData.journey && portProgress===1) finishCrossing();
    };
    $('swimStart').onclick=startSwim;
    $('swimReset').onclick=()=>{swim.reset();cameraYaw=0;cameraPitch=-.35};
    $('swimExit').onclick=endSwim;
    $('islandScale').onclick = () => setIslandScale(!islandOverview);
    $('chanExit').onclick=endLandmarkInspection;
    $('chanNext').onclick=()=>{
      if(!portModel.userData.inFae){
        portProgress=portModel.userData.crossing+.001;
        portPlaying=true;
        portLast=performance.now();
        $('portPlay').textContent='Pause';
      }else finishCrossing();
    };
    $('chanRoute').onchange=()=>{
      if(inspectedLandmark?.id!=='chan-hol') return;
      portModel.userData.selectRoute($('chanRoute').value);
      portProgress=cameraYaw=cameraPitch=0;
      portPlaying=true;
      portLast=performance.now();
      $('portPlay').textContent='Pause';
    };
    $('exitLandmark').onclick = endLandmarkInspection;
    const initial = landmarks.find(landmark => landmark.id === route.get('landmark'));
    if (initial) select.value = initial.id;
    refreshCredits();
    return initial;
  }

  let flitoPanel;
  if (location.host === '127.0.0.1:18765' && new URLSearchParams(location.search).get('flito') === '1') {
    import('./flito.js').then(({mountFlito}) => {
      flitoPanel = mountFlito(earth, camera, cameraFloor, () => layer === 'earth');
    });
  }

  let anchorKey = 0;
  function rebase() {
    flitoPanel?.detach();
    anchorKey++;
    inspector.dismiss();
    nextEarthSkyUpdate = 0;
    anchor.copy(outward);
    east.copy(eastAt(longitude));
    south.crossVectors(east, anchor).negate();
    streamed.rebase(anchor, east, south);
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i), z = vertices.getZ(i);
      at.copy(anchor).addScaledVector(east, x / earthRadius).addScaledVector(south, z / earthRadius).normalize();
      const [lat, lon] = coordinates(at);
      const metres = elevation(lat, lon);
      vertices.setY(i, metres - (x * x + z * z) / (2 * earthRadius));
      if (metres < 0) tint.copy(sand).lerp(seabed, clamp(-metres / 3500, 0, 1));
      else if (historic && metres < surveyOffset()) tint.copy(shelfColor);
      else tint.copy(landLow).lerp(landHigh, clamp(metres / 3300, 0, 1));
      colors.setXYZ(i, tint.r, tint.g, tint.b);
    }
    vertices.needsUpdate = colors.needsUpdate = true;
    geometry.computeVertexNormals();
    positionDetail();
  }

  function cancelLocationRequest() {
    parkingRequest?.abort();
    launchSiteRevision++;
    trenchGuide = null;
    rossApproach = false;
    diveTransit = diveNavigation = null;
    $('locationStatus').textContent = '';
  }

  const track=createTrack(earth);
  // Rail journeys retain Earth navigation. Only the model is shared with the shore.
  let railPilot=null;
  function leaveTrain(){
    if(!train)return;
    train=null;
    railPilot=null;
    track(null);
    $('trainBar').hidden=true;
    driving=false;
    speed=0;
    $('power').value=0;
    setUnderway(false);
  }
  installRailAtlas(route=>{
    conductor.leave();
    navigationDrawer.open=false;
    siteThemes?.cancelJourney();siteThemes?.stop();stopMissionMusic();
    chooseCamera('reality');
    dimension.select('reality');
    domain='earth';
    updateViewScene();
    const [lon,lat]=route.point(route.d);
    activateEarth(lat,lon,180,route);
  });
  if(route.get('rail')==='1')$('openRail').click();
  $('railReverse').onclick=()=>{
    train.dir*=-1;
    train.dwell=0;
    speed=0;
    if(!$('power').valueAsNumber)$('power').value=55;
    updateThrottleReadout();
  };
  $('railExit').onclick=()=>{leaveTrain();updateViewScene();sync()};
  function advanceTrain(dt){
    advancePilot(railPilot,dt,0,0);
    if(railPilot.changing) dt=0;
    speed=mix(speed,$('power').valueAsNumber*.55,1-Math.exp(-dt));
    const old=train.d;
    if(moveTrain(train,speed*dt/1000,dt))speed=0;
    const travelled=1000*Math.abs(train.d-old);
    courseDistance+=travelled;
    // Reversing the route turns the entire locomotive around.
    railPilot.railDistance+=travelled/flight.metres;
    if(train.d===(train.dir>0?train.length:0)){
      speed=0;
      $('power').value=0;
      updateThrottleReadout();
    }
    const [lon,lat]=train.point(train.d);
    latitude=lat*radians;longitude=lon*radians;
    outward.copy(globePoint(latitude,longitude));
    const normal=d=>{
      const [x,y]=train.point(d);
      return globePoint(y*radians,x*radians);
    };
    forward.subVectors(normal(train.d+.015),normal(train.d-.015))
      .projectOnPlane(outward).normalize().multiplyScalar(train.dir);
    altitude=Math.max(0,surfaceElevation(latitude,longitude))+landingClearance;
    if(anchor.distanceTo(outward)*earthRadius>14000)rebase();
  }
  function railPosition(lon,lat){
    const normal=globePoint(lat*radians,lon*radians);
    const x=normal.dot(east)*earthRadius,z=normal.dot(south)*earthRadius;
    return V(x,Math.max(cameraFloor(x,z),(normal.dot(anchor)-1)*earthRadius),z);
  }

  function activateEarth(lat, lon, bearing = 180, railway=null) {
    leaveTrain();
    if(staffCoaster.active){staffCoaster.leave();restoreCoasterForest();reality.hide()}
    if (transit.available) return transit.go(lat.toFixed(2)+'°, '+lon.toFixed(2)+'°',()=>activateEarth(lat,lon,bearing,railway));
    $('scienceReadout').site=null
    endLandmarkInspection();
    nextWeatherPosition = 0;
    tourReadyAt = tourDeadline = 0;
    $('terrainTourTitle').hidden = true;
    cancelLocationRequest();
    launchLift=0;
    launchClearance=false;
    const parking = monumentDriveway.parking(lat,lon,earthRadius*radians);
    if(parking && !railway){lat=parking.latitude;lon=parking.longitude;}
    latitude = clamp(lat * radians, -Math.PI / 2, Math.PI / 2);
    longitude = wrap(lon + 180, 360) * radians - Math.PI;
    homeSite = { type: 'earth', name: 'Launch site', latitude: latitude / radians, longitude: longitude / radians };
    outward.copy(globePoint(latitude, longitude));
    forward.crossVectors(outward, eastAt(longitude)).normalize();
    forward.applyAxisAngle(outward, (bearing - 180) * radians);
    const floor = surfaceElevation(latitude, longitude);
    medium = floor < -minimumFloatingDepth ? 'surface' : 'air';
    altitude = medium === 'surface' ? floatingHeight : Math.max(floor, 0) + landingClearance;
    isFlying = driving = orbitAscent = false;
    daylight.refresh();
    following = arrived = false;
    waterManeuver = null;
    speed = vertical = pitch = bank = courseDistance = 0;
    $('latitude').value = lat;
    $('longitude').value = lon;
    $('power').value = medium === 'surface' ? 0 : 55;
    setUnderway(medium === 'surface');
    updateLandingGear(medium === 'air' && floor >= 0);
    rebase();
    sync();
    if(railway){
      train=railway;
      const boarded=pilot?.form===TRAIN && !pilot.changing;
      if(transforming) toggleTransform(false);
      railPilot=createPilot(boarded ? TRAIN : 0);
      selectPilotForm(railPilot,TRAIN);
      sequenceRig ??=createSequence(nautilus);
      medium='air';driving=true;
      $('power').value=55;
      cameraYaw=cameraPitch=0;cameraZoom=1;
      reality.chase();
      setUnderway(true);
      $('trainBar').hidden=false;
      advanceTrain(0);
      updateViewScene();sync();
    }
    return transit.track(loadDetail(latitude, longitude));
  }

  // The coaster uses the same local terrain frame, ship and Reality camera.
  // Keep the track and chase camera clear of trees in the local terrain.
  const coasterForestChanges=[];
  function clearCoasterForest(){
    restoreCoasterForest();
    if(!detail?.group)return;
    detail.group.updateWorldMatrix(true,true);
    const matrix=new THREE.Matrix4(),hidden=new THREE.Matrix4().makeScale(0,0,0);
    for(const branch of detail.group.children){
      if(!branch.userData.terrainForest)continue;
      branch.traverse(tree=>{
        if(!tree.isInstancedMesh)return;
        const original=tree.instanceMatrix.array.slice();
        const pos=new THREE.Vector3();
        let changed=false;
        for(let i=0;i<tree.count;i++){
          tree.getMatrixAt(i,matrix);
          pos.setFromMatrixPosition(matrix).applyMatrix4(tree.matrixWorld);
          if(pos.x < -75 || pos.x > 510 || Math.abs(pos.z)>32)continue;
          tree.setMatrixAt(i,hidden);changed=true;
        }
        if(changed){tree.instanceMatrix.needsUpdate=true;coasterForestChanges.push([tree,original]);}
      });
    }
  }
  function restoreCoasterForest(){
    for(const [tree,original] of coasterForestChanges){
      tree.instanceMatrix.array.set(original);tree.instanceMatrix.needsUpdate=true;
    }
    coasterForestChanges.length=0;
  }
  $('openNautilusConductor').onclick=async()=>{
    navigationDrawer.open=false
    siteThemes?.cancelJourney();siteThemes?.stop();stopMissionMusic()
    if(staffCoaster.active){staffCoaster.leave();restoreCoasterForest()}
    chooseCamera('reality');dimension.select('reality');domain='earth';updateViewScene()
    await activateEarth(defaultSite.latitude,defaultSite.longitude,90)
    cameraYaw=cameraPitch=0;cameraZoom=1
    reality.chase();setUnderway(false);conductor.enter()
  }
  $('openStaffCoaster').onclick=async()=>{
    conductor.leave()
    navigationDrawer.open=false
    siteThemes?.cancelJourney();siteThemes?.stop();stopMissionMusic();
    chooseCamera('reality')
    dimension.select('reality')
    domain='earth'
    updateViewScene()
    await activateEarth(defaultSite.latitude,defaultSite.longitude,90)
    cameraYaw=cameraPitch=0;cameraZoom=1
    reality.chase()
    setUnderway(true)
    clearCoasterForest();staffCoaster.enter()
  }
  staffCoaster.onExit=()=>{
    restoreCoasterForest();reality.hide()
    setUnderway(false)
    updateLandingGear(true)
    activateEarth(defaultSite.latitude,defaultSite.longitude,90)
  }

  function spaceTarget() {
    if (course.type !== 'earth') return courseTarget;
    return steerTo.copy(courseTarget).multiplyScalar((earthRadius + reentryHeight - 1000) * auLightYears / auMetres)
      .add(earthPosition);
  }

  function updateCourseDisplay() {
    $('gettysburgVisit').hidden = course?.id !== 'gettysburg';
    $('followCourse').hidden = !course || arrived;
    $('explorePlanet').hidden = course?.type !== 'solar';
    if (course?.type === 'solar') $('explorePlanet').textContent = 'Explore ' + course.name;
    if (!course) return;
    $('followCourse').textContent = following ? 'Cancel course hold' : 'Follow course';
    let range = '';
    if (course.type === 'earth' && domain === 'earth') {
      range = ' · ' + Math.round(outward.angleTo(courseTarget) * earthRadius / 1000).toLocaleString() + ' km';
    } else if (domain === 'space') {
      const distance = galactic.distanceTo(spaceTarget());
      range = layer === 'solar' && distance < .1 ? ' · ' + (distance / auLightYears).toFixed(3) + ' AU' :
        ' · ' + distance.toLocaleString(undefined, { maximumFractionDigits: 1 }) + ' ly';
    }
    $('plottedCourse').textContent = arrived ? 'Destination reached · ' + course.name :
      (following ? 'Following course · ' : 'Course set · ') + course.name + range;
  }

  function configureCourse(target,withSiteTheme=true) {
    if(withSiteTheme){
      stopMissionMusic();
      if(domain==='earth'&&(!target.type||target.type==='earth')&&Number.isFinite(target.latitude)&&Number.isFinite(target.longitude)){
        const departure={name:'Departure',latitude:latitude/radians,longitude:longitude/radians}
        siteThemes?.plan(departure,target,[...terrainTour,...landmarks])
      }else {
        const departure=domain==='earth'
          ? {name:'Earth',id:'earth-departure',latitude:latitude/radians,longitude:longitude/radians}
          : {name:'Deep space',id:'deep-space'}
        siteThemes?.planProgress(departure,target)
      }
    }else{
      siteThemes?.cancelJourney();
      siteThemes?.stop();
      siteThemes?.select(target,false);
    }
    $('scienceReadout').site=target.kind==='UNESCO'?target:null
    course = target;
    arrived = following = orbitAscent = false;
    waterManeuver = null;
    if (target.type === 'earth') {
      courseTarget = globePoint(target.latitude * radians, target.longitude * radians);
    } else if (target.type === 'solar') {
      courseTarget = orbitalPosition(target);
      // Stop outside the planet rather than flying through its surface.
      courseTarget.y += (target.radius + 200000) / auMetres;
      courseTarget.multiplyScalar(auLightYears).add(sunPosition);
    } else {
      courseTarget = galacticPosition(target);
    }
    coursePoint.visible = target.type !== 'earth' && target.type !== 'solar';
    if (coursePoint.visible) coursePoint.position.copy(courseTarget);
    sync();
    cues?.play('course');
  }

  function beginAscent() {
    startTripCamera();
    sealHatch();
    endLandmarkInspection();
    cancelLocationRequest();
    driving = false;
    isFlying = orbitAscent = true;
    if (medium === 'surface') medium = 'air';
    waterManeuver = null;
    $('power').value = 100;
    speed = Math.max(speed, 48);
    vertical = Math.max(vertical, 10);
    altitude = Math.max(altitude, surfaceElevation(latitude, longitude) + landingClearance + 8);
    setUnderway(true);
    sync();
  }

  function explorePlanet(planet) {
    endLandmarkInspection();
    cancelLocationRequest();
    $('terrainTourTitle').hidden = true;
    const center = planetCenters.get(planet.id);
    const sunward = center.clone().negate().normalize();
    const saturn = planet.id === 'saturn';
    sunward.y = saturn ? .87 : .28;
    if (saturn) sunward.applyAxisAngle(V(0, 1, 0), -.32);
    sunward.normalize();
    const distance = saturn ? (window.innerWidth < window.innerHeight ? 11.8 : 7.1) : 3;
    galactic.copy(center).addScaledVector(sunward, distance * planet.radius / auMetres)
      .multiplyScalar(auLightYears).add(sunPosition);
    galacticYaw = Math.atan2(-sunward.z, -sunward.x);
    galacticPitch = Math.asin(-sunward.y);
    domain = 'space';
    driving = isFlying = false;
    spaceSpeed = 0;
    finishCourse();
    updateViewScene();
  }
  $('explorePlanet').onclick = () => {
    if (course?.type === 'solar') explorePlanet(course);
  };

  $('followCourse').onclick = () => {
    if (!course || arrived) return;
    endLandmarkInspection();
    waterManeuver = null;
    following = !following;
    if (following) {
      startTripCamera();
      if (domain === 'earth') {
        if (course.type !== 'earth') beginAscent();
        else {
          driving = false;
          levelHold = true;
          $('hold').setAttribute('aria-pressed', 'true');
          $('power').value = Math.max(65, Number($('power').value));
          if (!isFlying) $('start').click();
        }
      } else {
        running = true;
        courseLength = galactic.distanceTo(spaceTarget());
        if (Number($('power').value) < 10) $('power').value = 65;
      }
    } else {
      orbitAscent = false;
      if (domain === 'space') running = false;
    }
    sync();
  };

  function finishCourse() {
    siteThemes?.arrive();
    following = false;
    orbitAscent = false;
    arrived = true;
    if (domain === 'space') running = false;
    sync();
    cues?.play('arrival');
  }

  function solarSpeedLabel() {
    const auPerSecond = spaceSpeed / auLightYears;
    return auPerSecond >= .001 ? auPerSecond.toFixed(3) + ' AU/s' :
      Math.round(auPerSecond * auMetres / 1000).toLocaleString() + ' km/s';
  }

  function earthLayer() {
    if (medium === 'water') return 'World · Underwater';
    if (medium === 'surface') return 'World · Water surface';
    if (altitude > 12000) return 'Earth · Upper atmosphere';
    const local = detail && detail.point.distanceTo(outward) * earthRadius < 1000;
    return (local ? 'Local' : 'World') + (isFlying ? ' · Air' : '');
  }

  function syncBody() {
    if (!bodyActive) return;
    $('world').classList.toggle('body-overview', !!bodyMode?.overview);
    $('world').classList.toggle('matter-closeup', !!bodyMode?.matterActive);
    $('scienceView').hidden = !bodyMode || bodyMode.overview || bodyMode.matterActive;
    const region = bodyMode?.region ?? 'Body';
    $('flightLayer').textContent = region;
    $('bodyToggle').textContent = 'Exit ' + region;
    const status = bodyMode?.status ?? 'Loading scene…';
    if ($('status').textContent !== status) $('status').textContent = status;
    $('instruments').textContent = bodyMode?.instruments ?? '';
    $('start').textContent = bodyMode?.action ?? 'Loading…';
    $('start').disabled = !bodyMode || bodyMode.pending;
    syncWarpDisplay();
    updateThrottleReadout();
    if (!projectionMode) updateTouchPilot();
  }

  async function openBody(view = 'atlas', scale, entry) {
    startTripCamera();
    const request = ++bodyRequest;
    if (!bodyActive) {
      previousBodyPower = $('power').value;
      cancelLocationRequest();
      endLandmarkInspection();
      inspector.dismiss();
      resetTouchInput?.();
      $('power').value = 70;
      bodyActive = true;
      $('world').classList.add('body-mode');
      $('bodyToggle').textContent = 'Exit Body';
      $('bodyControls').hidden = !bodyMode;
      setUnderway(true);
      updateLandingGear(false);
      updatePropellers(false, 1);
      voiceInput.expires = 0;
      for (const direction of ['up', 'down'])
        document.querySelector('[data-flight="' + direction + '"]').hidden = false;
      syncBody();
    }
    try {
      if (!bodyMode) {
        const { createBodyMode } = await import('./voyage/body-mode.js?v=38');
        if (request !== bodyRequest) return;
        bodyMode = createBodyMode(ship, cabin, {
          resetCamera: () => { cameraYaw = cameraPitch = 0; cameraZoom = 1; },
          change: syncBody, dismiss: () => inspector.dismiss(),
          measure: info => showScienceRecord(info),
          inspect: (detail, point) => inspector.open(detail, point, 'body')
        });
      }
      $('bodyControls').hidden = false;
      await bodyMode.set(view);
      if (request !== bodyRequest) return;
      if (scale) bodyMode.openScale(scale);
      if (entry === 'sun') bodyMode.beginSunApproach();
    } catch (error) {
      if (request !== bodyRequest) return;
      $('status').textContent = 'Scene could not load.';
      console.error(error);
    }
  }

  function closeBody() {
    ++bodyRequest;
    bodyActive = false;
    bodyMode?.deactivate();
    drawScienceReadout(scienceDisplay.screen, null, 'Science station');
    scienceDisplay.texture.needsUpdate = true;
    scaleCabinLights(1);
    resetTouchInput?.();
    inspector.dismiss();
    $('world').classList.remove('body-mode', 'body-overview', 'matter-closeup');
    $('bodyToggle').textContent = 'Body Atlas';
    $('bodyControls').hidden = $('scienceView').hidden = true;
    $('power').value = previousBodyPower;
    $('start').disabled = false;
    viewScene.add(ship, cabin);
    camera.near = viewScene === solarSystem ? .001 : .22;
    camera.far = viewScene === earth ? 400000 : viewScene === solarSystem ? 650 * solarRenderUnits : 120000000;
    cameraYaw = cameraPitch = 0;
    cameraZoom = 1;
    chooseCamera(realitySelected ? 'reality' : cameraView);
    $('worldWeather').hidden = domain !== 'earth';
    sync();
    if (!projectionMode) updateTouchPilot();
  }

  $('scienceView').onclick = () => {
    const show = !scienceView;
    chooseCamera('cockpit');
    scienceView = show;
    $('scienceView').textContent = show ? 'Return to helm' : 'Science station';
    if (show) scienceDrawer.open = false;
  };
  $('bodyToggle').onclick = () => bodyActive ? closeBody() : openBody();
  $('followVoyager').onclick = () => openBody('voyager', 'launch');
  $('timeTravel').onclick = () => openBody('earthTime');
  $('originsFlight').onclick = () => openBody('origins');
  $('warpPresent').onclick = closeBody;
  $('warpOrbitLaunch').onclick = () => $('orbitLaunch').click();
  $('warpTimeAction').onclick = () => bodyMode?.toggle();
  $('warpEngage').onclick = () => { if (!bodyActive && domain === 'space') $('start').click(); };

  function syncWarpDisplay() {
    const inSpace = !bodyActive && domain === 'space';
    const timeJourney = bodyActive && ['Earth timeline', 'Origins', 'Spacecraft'].includes(bodyMode?.region);
    const rewind = timeJourney && bodyMode.region === 'Earth timeline';
    const route = $('bodyRoute');
    const slot = $(timeJourney ? 'warpRouteSlot' : 'bodyRouteSlot');
    if (route.parentElement !== slot) slot.append(route);
    $('warpDrive').hidden = bodyActive;
    $('warpTimeline').hidden = !timeJourney;
    $('rewindRateLabel').hidden = !rewind;
    $('warpEngage').hidden = !inSpace;
    $('warpEngage').disabled = $('warpSpeed').disabled = !inSpace;
    $('warpOrbitLaunch').hidden = inSpace || $('orbitLaunch').hidden;
    $('warpEngage').textContent = running ? 'Stop warp' : 'Engage warp';
    $('warpStatus').textContent = inSpace ? (running ? 'Warp engaged' : 'Warp standby') :
      orbitAscent ? 'Ascending to orbit…' : medium === 'water' ? 'Surface before launching to orbit.' : 'Launch to orbit to engage warp.';
    if (timeJourney) {
      $('warpAge').textContent = [bodyMode.status, bodyMode.instruments].filter(Boolean).join(' · ');
      $('warpTimeAction').textContent = bodyMode.action;
      $('warpTimeAction').disabled = bodyMode.pending;
    }
  }

  function sync() {
    if (bodyActive) return syncBody();
    const onEarth = domain === 'earth';
    const afloat = onEarth && medium === 'surface';
    const mode = onEarth ? (driving ? 'drive' : afloat ? 'surface' : isFlying ? medium : 'parked') : running ? 'warp' : 'coast';
    if (mode !== cueMode) {
      voiceInput.expires = 0;
      if (cueMode) cues?.play(afloat ? 'parked' : mode);
      cueMode = mode;
    }
    $('earthControls').hidden = $('hold').hidden = $('worldDaylight').hidden = !onEarth;
    $('spaceControls').hidden = onEarth;
    $('drive').hidden = !onEarth || isFlying || medium !== 'air';
    $('drive').disabled = !onEarth || surfaceElevation(latitude, longitude) < 0;
    $('planDrive').disabled=$('drive').disabled||$('drive').hidden||projectionMode;
    if(!driving) reality.resetRoad();
    $('drive').textContent = driving ? 'Park' : 'Drive';
    $('roadBrake').hidden = !onEarth || (!driving && !afloat);
    const brakeLabel = afloat ? 'Cut throttle' : 'Brake';
    $('roadBrake').setAttribute('aria-label', brakeLabel);
    $('roadBrake').querySelector('.pilot-action-label').textContent = brakeLabel;
    for (const direction of ['up', 'down'])
      document.querySelector('[data-flight="' + direction + '"]').hidden = afloat;
    $('orbitLaunch').hidden = !onEarth || medium === 'water' || orbitAscent;
    $('currentLocation').disabled = $('parkNearby').disabled = !onEarth || isFlying || driving;
    $('start').textContent = diveTransit ? (diveTransit.paused ? 'Resume transit' : 'Pause transit') :
      trenchGuide ? (trenchGuide.paused ? 'Resume descent' : 'Pause descent') :
      onEarth ? (isFlying ? 'Cut throttle' : 'Blastoff') : (running ? 'Stop warp' : 'Engage warp');
    updateThrottleReadout();
    $('status').textContent = diveTransit ? (diveTransit.paused ? 'Underwater transit paused' : 'Underwater transit · ' + diveTransit.destination) : trenchGuide ? (trenchGuide.paused ? 'Descent paused · Challenger Deep' : 'Challenger Deep · Guided descent') :
      onEarth && medium === 'water' && Number.isFinite(trench?.elevation(latitude, longitude)) ? 'Challenger Deep · Submerged' :
      onEarth && medium === 'water' && rossSquid?.group.visible ? (rossApproach ? 'Ross Sea · Approaching colossal squid' : 'Ross Sea · Colossal squid habitat') : onEarth
      ? (driving ? 'Driving' : afloat ? 'Afloat' : isFlying ? (medium === 'water' ? 'Submerged' : 'Earth flight') :
        $('drive').disabled ? 'Ready at selected coordinates' : 'Landed · Ready to drive')
      : { solar: 'Solar system flight', galaxy: 'Galactic free flight', universe: 'Intergalactic flight' }[layer];
    syncWarpDisplay();
    updateCourseDisplay();
    updateWaterControls();
  }

  function updateViewScene() {
    const nextLayer = domain === 'earth' ? 'earth' : spaceLayer(galactic);
    const next = nextLayer === 'earth' ? earth : nextLayer === 'solar' ? solarSystem : space;
    if (viewScene !== next) {
      viewScene = next;
      viewScene.add(ship, cabin);
      camera.near = next === solarSystem ? .001 : .22;
      camera.far = next === earth ? 400000 : next === solarSystem ? 650 * solarRenderUnits : 120000000;
      camera.updateProjectionMatrix();
    }
    if (nextLayer !== layer) {
      layer = nextLayer;
      sync();
    }
    setUnderway(domain === 'space' || isFlying || driving || medium === 'surface');
  }

  function waterAction() {
    if (domain !== 'earth' || driving || orbitAscent) return null;
    if (waterManeuver) return waterManeuver;
    if (medium === 'water') return 'surface';
    const floor = surfaceElevation(latitude, longitude);
    if (medium === 'surface') return floor < -minimumDiveDepth ? 'dive' : null;
    return altitude <= 120 && floor < -minimumFloatingDepth ? 'alight' : null;
  }

  function updateWaterControls() {
    const action = waterAction();
    const active = waterManeuver === action && action !== null;
    for (const id of ['waterTransition', 'touchWaterTransition']) {
      const button = $(id);
      button.hidden = !action;
      button.disabled = active;
      const labels = { surface: ['Surface', 'Surfacing…'], dive: ['Dive', 'Diving…'], alight: ['Land on water', 'Landing on water…'] };
      const label = action ? labels[action][Number(active)] : '';
      if (button.textContent !== label) button.textContent = label;
    }
  }

  $('waterTransition').onclick = () => {
    const action = waterAction();
    if (!action || waterManeuver === action) return;
    endLandmarkInspection();
    cancelLocationRequest();
    waterManeuver = action;
    if (action === 'dive') medium = 'air';
    isFlying = true;
    following = false;
    levelHold = true;
    $('hold').setAttribute('aria-pressed', 'true');
    $('power').valueAsNumber = action === 'alight' ? 22 : Math.max(55, $('power').valueAsNumber);
    setUnderway(true);
    sync();
  };

  $('orbitLaunch').onclick = beginAscent;
  let roadAssist=true, roadLabel='';
  const roadButton=$('roadAssist');
  roadButton.onclick=()=>{
    roadAssist=!roadAssist;
    reality.resetRoad();
    roadButton.setAttribute('aria-pressed',String(roadAssist));
    roadButton.textContent=roadAssist?'Follow roads: on':'Follow roads: off';
  };
  $('planDrive').onclick=()=>{
    if(bodyActive||isFlying||domain!=='earth'||medium!=='air')return;
    if(driving)$('roadBrake').click();
    reality.planDrive(latitude,longitude,()=>{
      if(!driving)$('drive').click();
      if(!roadAssist)roadButton.click();
      following=false;
      $('power').value=50;
      updateThrottleReadout();
      $('flightDrawer').open=false;
      if(!realitySelected && cameraView!=='cockpit')chooseCamera('reality');
    });
  };
  $('drive').onclick = () => {
    if(train)return $('railExit').click();
    reality.resetRoad();
    endLandmarkInspection();
    cancelLocationRequest();
    driving = !driving;
    speed = vertical = pitch = bank = 0;
    following = false;
    $('power').value = 0;
    updateViewScene();
    sync();
  };
  $('roadBrake').onclick = () => {
    if (driving) speed = 0;
    $('power').value = 0;
    updateThrottleReadout();
    cues?.play('brake');
  };
  $('earthForm').onsubmit = event => {
    event.preventDefault();
    activateEarth($('latitude').valueAsNumber, $('longitude').valueAsNumber);
  };
  $('ocean').onclick = () => activateEarth(0, -150);
  function selectDiveCamera() {
    startTripCamera();
  }

  function chartDive(course, progress, phase) {
    diveNavigation = { course, progress, phase };
  }

  async function startReefDive() {
    if (transit.available) return transit.go('Hanauma Bay',()=>startReefDive());
    cancelLocationRequest();
    const revision = launchSiteRevision;
    $('locationStatus').textContent = 'Loading Hanauma Bay seafloor…';
    try {
      const dive = await ensureReef();
      if (revision !== launchSiteRevision) return;
      const lat = hanaumaBay.latitude, lon = hanaumaBay.longitude;
      const floor = dive.elevation(lat * radians, lon * radians);
      domain = 'earth';
      // Point toward the bay mouth so the initial course stays over deep water.
      activateEarth(lat, lon, 125);
      selectDiveCamera();
      chartDive(pacificCourse, 0, 'Reef departure');
      if (route.get('light') !== 'live') {
        $('daylightTime').value = route.get('light') === 'night' ? '2026-09-16T09:30' : '2026-09-16T20:30';
        $('daylightTime').dispatchEvent(new Event('change'));
      }
      altitude = Math.max(floor + landingClearance + 1.2, -10.2);
      isFlying = levelHold = true;
      medium = 'water';
      $('power').value = 0;
      $('hold').setAttribute('aria-pressed', 'true');
      $('flightDrawer').open = false;
      setUnderway(true);
      updateLandingGear(false);
      updateViewScene();
      sync();
      return true;
    } catch {
      if (revision === launchSiteRevision)
        $('locationStatus').textContent = 'Hanauma Bay seafloor unavailable.';
    }
  }
  $('hanaumaDive').onclick = startReefDive;

  async function startChallengerDive(atBottom = false) {
    if (transit.available) return transit.go('Challenger Deep',()=>startChallengerDive(atBottom));
    cancelLocationRequest();
    const revision = launchSiteRevision;
    $('locationStatus').textContent = 'Loading Challenger Deep multibeam survey…';
    try {
      if (!await prepareTrench(revision)) return;
      domain = 'earth';
      activateEarth(challengerDeep.latitude, challengerDeep.longitude, 196);
      selectDiveCamera();
      chartDive(pacificCourse, 1, atBottom ? 'Seafloor survey' : 'Trench descent');
      driving = false;
      isFlying = true;
      levelHold = true;
      $('hold').setAttribute('aria-pressed', 'true');
      $('power').value = 0;
      $('flightDrawer').open = false;
      setUnderway(true);
      updateLandingGear(false);
      trenchGuide = atBottom ? null : { elapsed: 0, paused: false };
      return finishChallengerStart(atBottom);
    } catch {
      if (revision === launchSiteRevision) $('locationStatus').textContent = 'Challenger Deep multibeam survey unavailable.';
    }
  }

  async function prepareTrench(revision) {
    if (trench) return true;
    if(trenchLoading==null) trenchLoading = loadChallengerDeep().finally(() => { trenchLoading = null; });
    const survey = await trenchLoading;
    if (revision !== launchSiteRevision) return false;
    trench = survey;
    trench.group.visible = false;
    earth.add(trench.group);
    return true;
  }

  function finishChallengerStart(atBottom) {
    applyChallengerDive(atBottom ? 1 : 0);
    if (atBottom && route.get('wildlife') === '1') selectTrenchWildlife(0);
    updateViewScene();
    sync();
    return true;
  }

  function applyChallengerDive(progress) {
    const bottom = trench.elevation(challengerDeep.latitude * radians, challengerDeep.longitude * radians);
    const pose = trenchDivePose(progress, bottom);
    latitude = pose.latitude * radians;
    longitude = pose.longitude * radians;
    outward.copy(globePoint(latitude, longitude));
    const floor = trench.elevation(latitude, longitude);
    altitude = Math.max(pose.altitude + (trenchGuide?.submerged ? -28 * (1 - smooth(progress, 0, .23)) : 0),
      floor + landingClearance + .65);
    if (diveNavigation) diveNavigation.phase = progress > .9 ? 'Seafloor survey' : 'Trench descent';
    pitch = pose.pitch;
    vertical = 0;
    speed = 0;
    bank = .06 * Math.sin(progress * 2 * Math.PI);
    isFlying = altitude < -.35;
    medium = isFlying ? 'water' : 'surface';
  }

  function updateTrench() {
    if (!trench) return;
    const nearby = outward.distanceTo(trenchPoint) * earthRadius;
    trench.group.visible = nearby < 9500 && altitude < 100;
    if (!trench.group.visible) return;
    if (detail) detail.group.visible = false;
    detailBounds.set(1, 1, -1, -1);
    const x = trenchPoint.dot(east) * earthRadius, z = trenchPoint.dot(south) * earthRadius;
    trench.group.position.set(x, surveyOffset() - (x * x + z * z) / (2 * earthRadius), z);
    const half = trench.size / 2;
    reefBounds.set(x - half, z - half, x + half, z + half);
  }
  $('challengerDive').onclick = () => startChallengerDive();

  function startRossSeaDive(arrivedFromTransit = false) {
    if (transit.available) return transit.go('Ross Sea',()=>startRossSeaDive(arrivedFromTransit));
    if (!rossSquid) {
      rossSquid = createColossalSquid();
      earth.add(rossSquid.group);
    }
    domain = 'earth';
    if (!arrivedFromTransit) {
      activateEarth(...rossArrival, 227);
      selectDiveCamera();
    }
    chartDive(southernCourse, 1, 'Squid habitat');
    altitude = -rossSeaSquid.depth;
    isFlying = true;
    levelHold = true;
    medium = 'water';
    $('hold').setAttribute('aria-pressed', 'true');
    $('power').value = 28;
    speed = 3.3;
    rossApproach = true;
    $('flightDrawer').open = false;
    setUnderway(true);
    updateLandingGear(false);
    updateRossSquid(performance.now());
    updateViewScene();
    sync();
  }
  $('rossSeaDive').onclick = () => startRossSeaDive();

  function beginRossTransit() {
    chartDive(southernCourse, 0, 'Leaving seafloor');
    diveTransit = { course: southernCourse, destination: 'Ross Sea', elapsed: 0, startAltitude: altitude, paused: false };
    sync();
  }

  async function startRossTransit() {
    if (await startChallengerDive(true)) beginRossTransit();
  }
  $('rossSeaTransit').onclick = startRossTransit;

  async function startPacificTransit(continueSouth = false) {
    if (!await startReefDive()) return;
    const revision = launchSiteRevision;
    try {
      if (!await prepareTrench(revision)) return;
    } catch {
      if (revision === launchSiteRevision) $('locationStatus').textContent = 'Challenger Deep multibeam survey unavailable.';
      return;
    }
    beginPacificTransit(continueSouth);
  }

  function beginPacificTransit(continueSouth) {
    chartDive(pacificCourse, 0, 'Leaving the reef');
    diveTransit = { course: pacificCourse, destination: 'Challenger Deep', elapsed: 0, startAltitude: altitude, paused: false, continueSouth };
    sync();
  }
  $('pacificTransit').onclick = () => startPacificTransit();

  function advanceDiveTransit(dt) {
    const transit = diveTransit;
    if (transit.paused) return;
    const pacific = transit.course === pacificCourse;
    const duration = pacific ? 56 : 63;
    const cruiseStart = pacific ? 7 : 9;
    const cruiseEnd = duration - 6;
    const time = transit.elapsed = Math.min(duration, transit.elapsed + dt);
    // Leave the bay slowly before switching to the time-compressed crossing.
    const departure = smooth(time, 0, cruiseStart);
    const cruise = clamp((time - cruiseStart) / (cruiseEnd - cruiseStart), 0, 1);
    const progress = pacific ? mix(departure * 0.0001, 1, cruise) : cruise;
    const { axis } = pointOnDiveCourse(transit.course, progress, outward);
    [latitude, longitude] = coordinates(outward);
    forward.crossVectors(axis, outward).normalize();
    const arrival = smooth(time, cruiseEnd, duration);
    const coastalDepth = pacific ? mix(transit.startAltitude, -25, departure) : mix(transit.startAltitude, -615, departure);
    const nominalAltitude = mix(pacific ? mix(coastalDepth, -615, smooth(cruise, 0, .035)) : coastalDepth,
      pacific ? -26 : -rossSeaSquid.depth, arrival);
    altitude = Math.max(nominalAltitude, surfaceElevation(latitude, longitude) + landingClearance + 1.2);
    pitch = (pacific ? -.14 : .32) * Math.sin(departure * Math.PI)
      + (pacific ? .28 : -.23) * Math.sin(arrival * Math.PI);
    vertical = bank = 0;
    speed = time < cruiseStart || time > cruiseEnd ? 6 : 20;
    chartDive(transit.course, progress, time < cruiseStart ? (pacific ? 'Leaving the reef' : 'Leaving seafloor') :
      time < cruiseEnd ? 'Time-compressed cruise' : (pacific ? 'Approaching trench' : 'Habitat descent'));
    if (time < duration) return;
    diveTransit = null;
    rebase();
    if (pacific) {
      trenchGuide = { elapsed: 0, paused: false, submerged: true, continueSouth: transit.continueSouth };
      forward.copy(south).applyAxisAngle(outward, 16 * radians);
      finishChallengerStart(false);
    } else startRossSeaDive(true);
  }

  function updateRossSquid(now) {
    if (!rossSquid) return false;
    const nearby = outward.distanceTo(squidSite) * earthRadius;
    const inHabitat = nearby < 440 && medium === 'water';
    const animal = rossSquid.group;
    animal.visible = inHabitat && Math.abs(altitude + rossSeaSquid.depth) < 108;
    if (!animal.visible) return inHabitat;
    const x = squidSite.dot(east) * earthRadius, z = squidSite.dot(south) * earthRadius;
    const time = now / 1000;
    animal.position.set(x - 13 + Math.sin(time * .31) * 6,
      -rossSeaSquid.depth + 3.5 + Math.sin(time * .75) * .8 - (x * x + z * z) / (2 * earthRadius),
      z + 13 + Math.cos(time * .31) * 3.5);
    animal.rotation.set(.08 * Math.sin(time * .66), 2.31 + .27 * Math.sin(time * .31), .11 * Math.sin(time * .52));
    rossSquid.swim(time);
    return inHabitat;
  }


  $('currentLocation').onclick = useCurrentLocation;
  $('parkNearby').onclick = () => parkNear(latitude / radians, longitude / radians);

  async function parkNear(lat, lon) {
    if (domain !== 'earth' || isFlying || driving) return;
    const roof=monumentDriveway.parking(lat,lon,earthRadius*radians);
    if(roof){
      await activateEarth(roof.latitude,roof.longitude,180);
      $('locationStatus').textContent='Parked above the barn roof';
      return;
    }
    cancelLocationRequest();
    const revision = launchSiteRevision;
    const request = new AbortController();
    parkingRequest = request;
    const timeout = setTimeout(() => request.abort(), 8000);
    const message = $('locationStatus');
    const isCurrent = () => revision === launchSiteRevision && domain === 'earth' && !isFlying && !driving;
    message.textContent = 'Checking nearby parking…';
    try {
      const site = await findParking(lat, lon, (latitude, longitude) =>
        surfaceElevation(latitude * radians, longitude * radians) >= 0, request.signal);
      if (!isCurrent()) return;
      if (site) {
        activateEarth(site.latitude, site.longitude);
        message.textContent = `Parked in a mapped ${site.kind} · ${Math.round(site.distance)} m from the requested point.`;
      } else {
        message.textContent = 'No mapped parking area large enough nearby. The current launch site is still active.';
      }
    } catch {
      if (isCurrent()) message.textContent = 'Parking data unavailable. The current launch site is still active.';
    } finally {
      clearTimeout(timeout);
      if (parkingRequest === request) parkingRequest = undefined;
    }
  }

  function useCurrentLocation() {
    const message = $('locationStatus');
    if (!navigator.geolocation) {
      message.textContent = 'Location unavailable. Enter coordinates to change the launch site.';
      return;
    }
    if (domain !== 'earth' || isFlying || driving) return;
    const revision = ++launchSiteRevision;
    message.textContent = 'Waiting for device location…';
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (revision !== launchSiteRevision || domain !== 'earth' || isFlying || driving) {
        if (revision === launchSiteRevision) message.textContent = '';
        return;
      }
      if(!monumentDriveway.parking(coords.latitude,coords.longitude,earthRadius*radians))
        activateEarth(coords.latitude,coords.longitude);
      parkNear(coords.latitude,coords.longitude);
    }, () => {
      if (revision === launchSiteRevision) {
        message.textContent = 'Location unavailable. The selected launch site is still active.';
      }
    }, { timeout: 12000, maximumAge: 30000 });
  }

  $('spaceForm').onsubmit = event => {
    event.preventDefault();
    galactic.set($('gx').valueAsNumber, $('gy').valueAsNumber, $('gz').valueAsNumber);
    updateViewScene();
  };
  $('hold').onclick = event => {
    levelHold = !levelHold;
    event.currentTarget.setAttribute('aria-pressed', String(levelHold));
  };
  createCoursePicker({
    form: $('travelCourse'), type: $('travelType'), destination: $('travelDestination'),
    query: $('travelQuery'), coordinateBox: $('travelCoordinates'), latitude: $('travelLatitude'),
    longitude: $('travelLongitude'), status: $('travelStatus'), onCourse: configureCourse
  });
  // Only an active vehicle may respond. A beat cannot start a parked ship.
  function enginePower(){
    const manual=$('power').valueAsNumber/100
    return manual+(1-manual)*(midiBoost||0)
  }
  function clearBeatPower(){
    midiEngine?.release()
    if(midiBoost){midiBoost=0;updateThrottleReadout()}
  }
  function updateThrottleReadout() {
    const value = Math.round(100*enginePower()) + '%';
    $('throttleValue').value = value;
    $('touchThrottleLabel').textContent = value + ' thrust';
  }

  let touchThrottle = 0, touchYaw = 0, touchPitch = 0;
  let touchActionTarget = 'start';
  let resetTouchInput;
  function updateTouchPilot() {
    const canLaunch=!bodyActive && domain==='earth' && !isFlying && !trenchGuide && !diveTransit;
    $('touchFlight').toggleAttribute('data-launch',canLaunch);
    $('driveLaunch').hidden=!(canLaunch && driving);
    if (bodyActive) {
      touchActionTarget = 'start';
      $('touchPilot').dataset.mode = 'body';
      $('touchAction').textContent = $('start').textContent;
      $('touchAction').disabled = $('start').disabled;
      $('touchDrive').hidden = $('touchWaterBrake').hidden = true;
      $('touchThrottlePad').hidden = $('touchSteeringPad').hidden = !bodyMode || bodyMode.overview || bodyMode.matterActive;
      $('touchWaterTransition').hidden = !bodyMode?.waterAction;
      if (bodyMode?.waterAction) $('touchWaterTransition').textContent = bodyMode.waterAction;
      $('touchTelemetry').hidden = $('touchHeight').hidden = false;
      $('touchSteeringLabel').textContent = bodyMode?.submarine ? 'Turn / dive' : bodyMode?.guided ? 'Steer / look' : 'Pitch / turn';
      $('touchSpeed').value = bodyMode?.status ?? '';
      $('touchHeight').value = bodyMode?.instruments ?? '';
      return;
    }
    $('touchAction').disabled = false;
    const afloat = domain === 'earth' && medium === 'surface';
    const piloting = isFlying || driving || afloat || domain === 'space';
    const mode = piloting ? (driving ? 'road' : domain === 'space' ? 'space' : medium) : 'parked';
    const braking = driving && speed >= .3;
    touchActionTarget = driving ? (braking ? 'roadBrake' : 'drive') : 'start';
    const action = $('touchAction');
    const label = braking ? 'Brake' : $(touchActionTarget).textContent;
    if (action.textContent !== label) action.textContent = label;
    if ($('touchPilot').dataset.mode !== mode) {
      $('touchPilot').dataset.mode = mode;
      $('touchSteeringLabel').textContent = driving || afloat ? 'Steer' : 'Pitch / turn';
      if (!piloting) resetTouchInput?.();
      $('touchThrottlePad').hidden = $('touchSteeringPad').hidden = $('touchTelemetry').hidden = !piloting;
    }
    if (!piloting) {
      const canDrive = surfaceElevation(latitude, longitude) >= 0;
      if ($('drive').disabled === canDrive) {
        $('drive').disabled = !canDrive;
        if (!inspectedLandmark)
          $('status').textContent = canDrive ? 'Landed · Ready to drive' : 'Ready at selected coordinates';
      }
    }
    $('touchDrive').hidden = piloting || $('drive').disabled;
    $('touchWaterBrake').hidden = !afloat || (speed < .1 && $('power').valueAsNumber === 0);
    const height = $('touchHeight');
    height.hidden = domain !== 'earth' || driving;
    if (!height.hidden && piloting) {
      const metres = altitude < 0 ? -altitude : Math.max(0, altitude - Math.max(0, surfaceElevation(latitude, longitude)));
      height.value = afloat ? 'Afloat' : Math.round(metres) + (altitude < 0 ? ' m depth' : ' m AGL');
    }
    if (piloting) {
      $('touchSpeed').value = domain === 'earth' ? Math.round(speed * 3.6) + ' km/h' :
        layer === 'solar' ? solarSpeedLabel() : spaceSpeed.toFixed(2) + ' ly/s';
    }
  }

  if (!projectionMode) {
    $('driveLaunch').onclick = () => {
      if (driving && !isFlying && domain==='earth' && !bodyActive) $('start').click();
    };
    $('touchDrive').onclick = () => $('drive').click();
    $('touchAction').onclick = () => $(touchActionTarget).click();
    $('touchWaterBrake').onclick = () => $('roadBrake').click();
    $('touchWaterTransition').onclick = () => $(bodyActive ? 'bodyWater' : 'waterTransition').click();
    const resetThrottle = bindThumbstick($('throttleStick'), { vertical: true,
      onMove: (_, y) => {
        touchThrottle = y;
        if (bodyActive && y > .1) bodyMode?.pilot();
      }
    });
    const resetSteering = bindThumbstick($('steeringStick'), {
      onMove: (x, y) => {
        touchYaw = x;
        touchPitch = !bodyActive && driving ? 0 : y;
        if (touchYaw || touchPitch) {
          if (bodyActive && !bodyMode?.guided) bodyMode?.pilot();
          else if (!bodyActive && (following || orbitAscent)) clearCourseHold();
        }
      }
    });
    resetTouchInput = () => { resetThrottle(); resetSteering(); };
    const drawer = $('flightDrawer');
    drawer.addEventListener('toggle', () => { if (drawer.open) resetTouchInput(); });
    window.addEventListener('blur', resetTouchInput);
    document.addEventListener('visibilitychange', () => { if (document.hidden) resetTouchInput(); });
  }

  $('power').addEventListener('input', updateThrottleReadout);
  $('start').onclick = () => {
    if (bodyActive) return bodyMode?.toggle();
    if (diveTransit) {
      diveTransit.paused = !diveTransit.paused;
      diveNavigation.phase = diveTransit.paused ? 'Transit paused' : 'Resuming transit';
      sync();
      return;
    }
    if (trenchGuide) {
      trenchGuide.paused = !trenchGuide.paused;
      diveNavigation.phase = trenchGuide.paused ? 'Descent paused' : 'Resuming descent';
      sync();
      return;
    }
    endLandmarkInspection();
    cancelLocationRequest();
    if (domain === 'space') {
      running = !running;
      if (!running) following = false;
    } else if (isFlying) {
      waterManeuver = null;
      following = orbitAscent = false;
      $('power').value = 0;
      cues?.play('brake');
    } else {
      if(transforming) toggleTransform(false);
      if(realitySelected) reality.chase();
      sealHatch();
      const fromWater = medium === 'surface';
      if(driving){
        resetTouchInput?.();
        reality.resetRoad();
        following=false;
      }
      driving = false;
      medium = 'air';
      isFlying = true;
      // Accelerate from the actual parked pose. Provide powered lift until
      // the wings carry the vehicle, without changing terrain or camera.
      launchLift=fromWater?0:3;
      launchClearance=!fromWater && realitySelected;
      if(fromWater)speed=Math.max(speed,48);
      vertical=fromWater?8:0;
      if (+$('power').value < 32) $('power').value = 55;
      setUnderway(true);
    }
    sync();
    if (!projectionMode) updateTouchPilot();
  };

  function adjustBridgeThrottle(delta) {
    if(delta<0)clearBeatPower()
    if (following || orbitAscent) clearCourseHold();
    const power = $('power');
    power.valueAsNumber = clamp(power.valueAsNumber + delta, 0, 100);
    updateThrottleReadout();
  }

  const inMotion = () => domain === 'space' ? running : isFlying || driving || medium === 'surface';
  const dashboardActions = {
    blastoff: {
      enabled: () => domain === 'space' ? !running : !isFlying,
      run: () => $('start').click()
    },
    lowerThrust: { enabled: () => $('power').valueAsNumber > 0, run: () => adjustBridgeThrottle(-10) },
    raiseThrust: { enabled: () => $('power').valueAsNumber < 100, run: () => adjustBridgeThrottle(10) },
    brake: {
      enabled: inMotion,
      run: () => {
        if (driving) $('roadBrake').click();
        else cutCrewThrust();
      }
    },
    return: {
      enabled: () => Boolean(homeSite),
      run: () => configureCourse(homeSite)
    }
  };

  function setAction(action, held) {
    if ($('world').classList.contains('paintingFlight')) {
      if (held) actions.add(action);
      else actions.delete(action);
      return;
    }
    if (held) {
      actions.add(action);
      if (bodyActive && !bodyMode?.guided) bodyMode?.pilot();
      if (!bodyActive && following) {
        following = orbitAscent = false;
        sync();
      }
    }
    else actions.delete(action);
  }
  for (const button of document.querySelectorAll('[data-flight]')) {
    button.onpointerdown = event => {
      button.setPointerCapture(event.pointerId);
      setAction(button.dataset.flight, true);
    };
    button.onlostpointercapture = () => setAction(button.dataset.flight, false);
    const keyboardSteer = (event, active) => {
      if (event.code !== 'Space' && event.code !== 'Enter') return;
      event.preventDefault();
      setAction(button.dataset.flight, active);
    };
    button.onkeydown = event => keyboardSteer(event, true);
    button.onkeyup = event => keyboardSteer(event, false);
    button.onblur = () => setAction(button.dataset.flight, false);
  }
  window.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.target.matches('input, select, textarea, [contenteditable]')) return;
    if (bodyActive && event.code === 'Space' && !event.repeat && !event.target.closest('button, a, summary')) {
      event.preventDefault();
      bodyMode?.toggle();
      return;
    }
    const action = keys[event.code];
    if (!action) return;
    event.preventDefault();
    setAction(action, true);
  });
  window.addEventListener('keyup', event => setAction(keys[event.code], false));
  window.addEventListener('blur', () => actions.clear());
  const crewAllowed = () => !bodyActive && !projectionMode && $('acceptCrew').checked;
  let crewInputs = { yaw: 0, pitch: 0, expires: 0 };
  let crewNavigation = 0;

  function clearCourseHold() {
    following = orbitAscent = false;
    sync();
  }

  function cutCrewThrust() {
    waterManeuver = null;
    $('power').value = 0;
    running = false;
    if (driving) speed = 0;
    clearCourseHold();
    cues?.play('brake');
  }

  const hotas = createHotas($('world'));
  let roadActive = false, roadReady = false;
  function releaseHotasDrive() {
    if (roadActive && driving) $('roadBrake').click();
    roadActive = roadReady = false;
  }
  window.addEventListener('blur', releaseHotasDrive);
  function pollHotas() {
    const input = hotas.poll(!bodyActive && !diveTransit && !trenchGuide && !projectionMode);
    if (!input) {
      if (roadActive) releaseHotasDrive();
      return;
    }
    const { pressed, throttle, direction, trigger, idle } = input;
    const changeDrive = pressed[4] && (driving || canBoard());
    if (changeDrive) $('drive').click();
    if (!driving || !roadActive) roadReady = false;
    roadActive = driving;
    if (driving && idle && !trigger) roadReady = true;
    if (driving && trigger) {
      if (pressed[0] || speed || $('power').valueAsNumber) $('roadBrake').click();
      roadReady = false;
    }
    if (hatchOpen === null) {
      hatchOpen = false;
      sealHatch();
    }
    if (!changeDrive && pressed[2] && canBoard() && !pressed[0] && !pressed[1]) {
      hatchOpen = !hatchOpen;
      boarding.setDeployed(hatchOpen);
    }
    if ((following || orbitAscent) && (hotas.yaw || hotas.pitch || throttle !== undefined)) clearCourseHold();
    if (!changeDrive && throttle !== undefined && (!driving || roadReady)) {
      $('power').valueAsNumber = throttle;
      updateThrottleReadout();
    }
    if (direction === 4) {
      course = courseTarget = null;
      coursePoint.visible = arrived = false;
      $('plottedCourse').textContent = '';
      clearCourseHold();
    } else if (direction !== undefined) {
      const type = $('travelType'), picker = $('travelDestination');
      if (direction === 0 && domain === 'earth') {
        type.value = 'earth';
        type.dispatchEvent(new Event('change'));
        let best = Infinity;
        for (const site of earthDestinations) {
          const angle = outward.angleTo(globePoint(site.latitude * radians, site.longitude * radians));
          if (angle < best) { best = angle; picker.value = site.id; }
        }
        picker.dispatchEvent(new Event('change'));
        $('travelCourse').requestSubmit();
      } else if (direction === 2 || direction === 6) {
        const options = Array.from(picker.options).filter(o => o.value && o.value !== 'coordinates');
        if (options.length) {
          const i = options.findIndex(o => o.value === course?.id);
          const next = i < 0 ? (direction === 2 ? 0 : options.length - 1) :
            (i + (direction === 2 ? 1 : -1) + options.length) % options.length;
          picker.value = options[next].value;
          picker.dispatchEvent(new Event('change'));
          $('travelCourse').requestSubmit();
        }
      }
    }
    if (!driving && !changeDrive) {
      if (pressed[0]) $('start').click();
      else if (pressed[1] && course) $('followCourse').click();
    }
    if (pressed[3]) chooseCamera(realitySelected ? 'cockpit' :
      cameraView === 'follow' && domain === 'earth' && medium === 'air' ? 'reality' : 'follow');
    if (realitySelected) {
      if (pressed[5]) $('realityTop').click();
      if (pressed[6]) $('realityGuide').click();
      if (pressed[7]) $('realityCenter').click();
    }
    const hatch = !canBoard() && hatchSealed() ? 'Hatch locked' :
      hatchOpen ? (stairs.scale.y === 1 ? 'Hatch open' : 'Opening hatch') :
      (hatchSealed() ? 'Hatch closed' : 'Closing hatch');
    const road = driving ? 'Drive ' + Math.round(speed * 3.6) + ' km/h · ' +
      (trigger ? 'Braking' : roadReady ? 'B1 brake' : 'Pull to idle') + ' · B5 park · ' :
      canBoard() ? 'B5 drive · ' : '';
    const label = realitySelected && domain === 'earth' && medium === 'air' ?
      (driving ? (trigger ? 'Braking' : roadReady ? 'B1 brake' : 'Pull to idle') + ' · B5 park' :
        (canBoard() ? 'B5 drive · ' : '') + 'B3 ' + hatch) +
      ' · ' + $('throttleValue').value + ' · B6 overhead · B7 path · B8 center' :
      'HOTAS · ' + road + $('throttleValue').value + ' · B3 ' + hatch + ' · ' +
      (course ? $('plottedCourse').textContent : 'HAT ← → Target · ↑ Nearest · ↓ Clear');
    if (hotas.display.textContent !== label) hotas.display.textContent = label;
  }

  $('roadBrake').addEventListener('click',clearBeatPower)
  $('power').addEventListener('input',clearBeatPower)
  const remoteStick = projectorGPU && !liveLula && bindRemoteFlight(canvas, () =>
    realitySelected && isFlying && !driving && !bodyActive && !transforming &&
    !displays.some(drawer=>drawer.open) && !document.querySelector('dialog[open]'))
  function demand(plus, minus) {
    if (actions.has(plus) || actions.has(minus)) return Number(actions.has(plus)) - Number(actions.has(minus));
    if(!transforming && isFlying && !$('shoreControls').hidden){
      const dial=plus==='right' ? stickX : stickY;
      if(dial) return dial;
    }
    if(remoteStick && isFlying && realitySelected){
      const axis=plus==='right'?remoteStick.state.x:remoteStick.state.y
      if(axis)return axis
    }
    const touch = plus === 'right' ? yokeYaw || touchYaw : yokePitch || touchPitch;
    if (touch) return touch;
    const stick = plus === 'right' ? hotas.yaw : hotas.pitch;
    if (stick) return stick;
    const voice = plus === 'right' ? voiceInput.yaw : voiceInput.pitch;
    if (voice && performance.now() < voiceInput.expires) return voice;
    if (!crewAllowed() || performance.now() > crewInputs.expires) return 0;
    return plus === 'right' ? crewInputs.yaw : crewInputs.pitch;
  }

  async function applyCrewCommand(station, command) {
    if (!command) return;
    if (station === 'helm') {
      if (![-1, 0, 1].includes(command.yaw) || ![-1, 0, 1].includes(command.pitch)) return;
      crewInputs = { yaw: command.yaw, pitch: command.pitch, expires: performance.now() + 550 };
      if ((command.yaw || command.pitch) && (following || orbitAscent)) clearCourseHold();
      if (command.yaw || command.pitch) $('crewStatus').textContent = 'Helm steering.';
    } else if (station === 'engineering') {
      if (command.cut === true) cutCrewThrust();
      else if (Number.isFinite(command.power) && command.power >= 0 && command.power <= 100) {
        $('power').value = command.power;
        updateThrottleReadout();
      } else return;
      $('crewStatus').textContent = command.cut === true ? 'Engineering cut thrust.' : 'Engineering set throttle.';
    } else if (station === 'navigation') {
      const request = ++crewNavigation;
      if (command.cancel === true) {
        clearCourseHold();
        $('crewStatus').textContent = 'Navigation cancelled course hold.';
      } else if (typeof command.course === 'string' && command.course.length <= 400) {
        try {
          const target = await resolveCourse(new URLSearchParams(command.course));
          if (!crewAllowed() || request !== crewNavigation || !target) return;
          configureCourse(target);
          if (command.engage === true) $('followCourse').click();
          $('crewStatus').textContent = 'Navigation set course for ' + target.name + '.';
        } catch {
          if (crewAllowed() && request === crewNavigation) $('crewStatus').textContent = 'Crew destination unavailable.';
        }
      }
    }
  }

  $('acceptCrew').onchange = () => {
    crewInputs.expires = 0;
    crewNavigation++;
    $('crewStatus').textContent = crewAllowed() ? 'Crew controls on.' : 'Crew controls off.';
  };
  if (!projectionMode) watchStationCommands(crewAllowed, applyCrewCommand);

  function settleOnWater(power) {
    medium = 'surface';
    isFlying = driving = following = false;
    waterManeuver = null;
    altitude = floatingHeight;
    speed = Math.min(speed, surfaceSpeed);
    pitch = bank = vertical = 0;
    $('power').valueAsNumber = power;
    sync();
  }

  function advanceEarth(dt) {
    if($('roadPlanner').open || $('railDialog').open)return;
    if(train)return advanceTrain(dt);
    if (diveTransit || trenchGuide || driving || (!isFlying && medium === 'air')) updateGimbals(dt);
    if (diveTransit) {
      const steering = demand('up', 'down') || demand('right', 'left') || $('power').valueAsNumber > 0;
      if (!steering) return advanceDiveTransit(dt);
      diveTransit = null;
      if (diveNavigation) diveNavigation.phase = 'Manual control';
      rebase();
      sync();
    }
    if (rossApproach) {
      const target = rossSquid.group.position;
      const x = target.x - ship.position.x, z = target.z - ship.position.z;
      if (demand('up', 'down') || demand('right', 'left') || medium !== 'water' || !rossSquid.group.visible) {
        rossApproach = false;
        sync();
      } else if (Math.hypot(x, z) < 17) {
        rossApproach = false;
        $('power').value = 0;
        speed = 0;
        sync();
      } else {
        rossSteer.copy(east).multiplyScalar(x).addScaledVector(south, z).normalize();
        forward.lerp(rossSteer, 1 - Math.exp(-2.3 * dt)).normalize();
      }
    }
    if (trenchGuide) {
      if (demand('up', 'down') || demand('right', 'left') || $('power').valueAsNumber > 0) {
        trenchGuide = null;
        if (diveNavigation) diveNavigation.phase = 'Manual control';
        sync();
      } else {
        if (!trenchGuide.paused) {
          trenchGuide.elapsed = Math.min(42, trenchGuide.elapsed + dt);
          applyChallengerDive(trenchGuide.elapsed / 42);
          if (trenchGuide.elapsed === 42) {
            const continueSouth = trenchGuide.continueSouth;
            trenchGuide = null;
            if (continueSouth) beginRossTransit();
            else sync();
          }
        }
        return;
      }
    }
    const floating = medium === 'surface';
    if (!isFlying && !driving && !floating) return;
    const underwater = medium === 'water';
    let pitchInput = demand('up', 'down');
    const floorHere = surfaceElevation(latitude, longitude);
    if (floating && floorHere >= 0) {
      medium = 'air';
      altitude = floorHere + landingClearance;
      speed = pitch = bank = 0;
      $('power').value = 0;
      sync();
      return;
    }
    const openWater = floorHere < -minimumDiveDepth;
    const power = enginePower();
    if (pitchInput || !power || (!openWater && waterManeuver === 'dive') ||
        (floorHere >= -minimumFloatingDepth && waterManeuver === 'alight')) waterManeuver = null;
    if (waterManeuver === 'surface') pitchInput = 1;
    else if (waterManeuver === 'dive') pitchInput = underwater ? -.55 : -.8;
    else if (waterManeuver === 'alight') pitchInput = -.38;
    let turn = demand('right', 'left');
    const road=driving && roadAssist && !following ?
      reality.steer(latitude,longitude,Math.atan2(forward.dot(eastAt(longitude)),-forward.dot(south)),speed,dt,turn) : null;
    if(road?.arrived && roadLabel==='Arrived' && $('power').valueAsNumber>0) {
      reality.resetRoad();
    } else if(road?.arrived && $('power').valueAsNumber>0) {
      $('power').value=0;
      updateThrottleReadout();
    }
    roadLabel=driving ? road?.label || 'Manual steering' : '';
    if(driving) {
      roadButton.title=roadLabel;
      roadButton.dataset.gap=road?.gap?.toFixed(2) ?? '';
    }
    if (following && course.type === 'earth') {
      const remaining = outward.angleTo(courseTarget) * earthRadius;
      if (remaining < 850) {
        finishCourse();
      } else {
        steerTo.copy(courseTarget).addScaledVector(outward, -courseTarget.dot(outward));
        if (steerTo.lengthSq() < 1e-12) steerTo.copy(forward);
        steerTo.normalize();
        turnAxis.crossVectors(forward, steerTo);
        turn = clamp(Math.atan2(turnAxis.dot(outward), forward.dot(steerTo)) * 2, -1, 1);
        let highest = Math.max(0, elevation(latitude, longitude));
        turnAxis.crossVectors(outward, steerTo).normalize();
        for (const ahead of [600, 2000, 6000, 12000]) {
          samplePoint.copy(outward).applyAxisAngle(turnAxis, Math.min(ahead, remaining) / earthRadius);
          highest = Math.max(highest, elevation(...coordinates(samplePoint)));
        }
        pitchInput = clamp((highest + 800 - altitude) / 700, -.6, 1);
      }
    }
    if (orbitAscent && !underwater) pitchInput = 1;
    const levelSurface = driving || floating;
    if (!driving) {
      const vector = updateGimbals(dt, turn, floating ? 0 : pitchInput, underwater||floating?0:power);
      turn = vector.x;
      if (pitchInput) pitchInput = vector.y;
    }
    const attitude = levelSurface ? 0 : pitchInput ? .33 * pitchInput : levelHold ? 0 : pitch;
    pitch = mix(pitch, attitude, 1 - Math.exp(-2.2 * dt));
    const maxBank = driving ? 0 : floating ? .075 : underwater ? .19 : .49;
    bank = mix(bank, turn * maxBank, 1 - Math.exp(-2.4 * dt));
    const highClimb = !underwater && !levelSurface && (orbitAscent || (pitchInput > .5 && power > .75));
    const ascentSpeed = highClimb ? Math.max(orbitAscent ? 240 : 0, clamp(altitude * .045, 0, 2800)) : 0;
    if (driving) {
      speed = driveSpeed(speed,power,road?.limit,dt);
    } else {
      const targetSpeed = power * (floating ? surfaceSpeed : underwater ? 24 : 175 + ascentSpeed) * (highClimb ? 1 : hullFactor());
      speed = mix(speed, targetSpeed, 1 - Math.exp(-(floating ? .85 : underwater ? .42 : .23) * dt));
    }
    if (driving && road?.limit === 0 && road.rate === 0) speed = 0;
    if (floating && power === 0 && speed < .05) speed = 0;
    // Blend in ordinary airplane stall as the vehicle climbs away from the water.
    const stallWeight = openWater ? smooth(altitude, 4, 28) : 1;
    if(levelSurface || underwater || !power || pitchInput<0)launchLift=0;
    const lift=smooth(launchLift,0,1);
    launchLift=Math.max(0,launchLift-dt);
    const stall = levelSurface || underwater ? 0 : Math.max(0, 38 * (highClimb ? 1 : hullFactor()) - speed) * .43 * stallWeight;
    vertical = levelSurface ? 0 : mix(vertical, Math.sin(pitch) * speed + lift*9 - stall*(1-lift) + ascentSpeed, 1 - Math.exp(-1.8 * dt));
    if (driving) turn *= Math.min(2.5, speed / 2, 40 / Math.max(1,speed));
    turnRate = road?.rate ?? turn * (floating ? .41 : underwater ? .45 : .30);
    forward.applyAxisAngle(outward, turnRate * dt);
    axis.crossVectors(outward, forward).normalize();
    const distance = speed * Math.cos(pitch) * dt;
    samplePoint.copy(outward).applyAxisAngle(axis, distance / earthRadius).normalize();
    const [nextLat, nextLon] = coordinates(samplePoint);
    const floor = surfaceElevation(nextLat, nextLon);
    if (floating && floor >= -minimumFloatingDepth) {
      speed = 0;
      return;
    }
    outward.copy(samplePoint);
    forward.applyAxisAngle(axis, distance / earthRadius).normalize();
    latitude = nextLat;
    longitude = nextLon;
    courseDistance += distance;
    altitude += vertical * dt;
    // On an uphill departure, gain clearance relative to the rising terrain.
    // Release assistance as soon as the pilot descends or clears the ridge.
    if(launchClearance){
      const gap=altitude-floorHere-landingClearance;
      if(!isFlying || medium!=='air' || !power || pitchInput<0 || vertical<0 ||
         floor<0 || gap>=35 || orbitAscent || following) launchClearance=false;
      else altitude+=Math.max(0,floor-floorHere);
    }
    if (driving) {
      if (floor < 0) {
        if (floor < -minimumFloatingDepth) settleOnWater($('power').valueAsNumber);
        else {
          driving = false;
          isFlying = true;
          setUnderway(true);
          sync();
        }
      } else {
        altitude = floor + landingClearance;
      }
    } else if (medium === 'air' && floor >= 0 && vertical > 0 && altitude < floor + landingClearance) {
      // A rising slope or newly loaded elevation tile can overtake a shallow climb.
      altitude = floor + landingClearance;
    } else if (altitude <= floor + landingClearance && vertical <= 0) {
      altitude = floor + landingClearance;
      vertical = 0;
      if (floor >= 0) {
        speed = pitch = bank = 0;
        $('power').value = 0;
        isFlying = false;
        following = orbitAscent = false;
        waterManeuver = null;
        setUnderway(false);
        if (!detail || detail.point.distanceTo(outward) * earthRadius > 900) loadDetail(latitude, longitude);
        sync();
      }
    }
    if (floor < -minimumFloatingDepth && !floating && !driving && !orbitAscent) {
      if (underwater && altitude >= floatingHeight) {
        settleOnWater($('power').valueAsNumber);
      } else if (!underwater && altitude <= floatingHeight && vertical <= 0 &&
          (waterManeuver === 'alight' || (waterManeuver !== 'dive' && pitchInput >= -.1))) {
        settleOnWater(0);
      }
    }
    const belowSea = floor < -minimumDiveDepth && altitude < -.35;
    if ((!underwater && belowSea) || (underwater && medium === 'water' && floor >= -minimumFloatingDepth)) {
      medium = belowSea ? 'water' : 'air';
      if (belowSea) {
        speed = Math.min(speed, 24);
        vertical = Math.max(vertical, -7);
      }
      sync();
    }
    if (waterManeuver === 'dive' && belowSea && altitude <= Math.max(-8, floor + landingClearance + .6)) {
      waterManeuver = null;
      pitch = vertical = 0;
    }
    if (waterManeuver === 'surface' && medium === 'air' && altitude >= 6) waterManeuver = null;
    if (anchor.distanceTo(outward) * earthRadius > 14000) rebase();
    if (altitude >= atmosphereHeight && vertical > 0) leaveEarth();
  }

  function leaveEarth() {
    galactic.copy(earthPosition).addScaledVector(outward, (earthRadius + altitude) * auLightYears / auMetres);
    const direction = moveDirection.copy(forward).addScaledVector(outward, Math.max(.1, Math.tan(pitch))).normalize();
    galacticYaw = Math.atan2(direction.z, direction.x);
    galacticPitch = Math.asin(direction.y);
    domain = 'space';
    running = true;
    orbitAscent = false;
    spaceSpeed = Math.hypot(speed, vertical) * auLightYears / auMetres;
    if (following) courseLength = galactic.distanceTo(spaceTarget());
    updateViewScene();
    sync();
  }

  function enterEarth(direction) {
    if(following&&course?.type==='earth')siteThemes?.arrive();
    const returningToEarth = following && course?.type === 'earth';
    outward.copy(entryNormal);
    [latitude, longitude] = coordinates(outward);
    forward.copy(direction).addScaledVector(outward, -direction.dot(outward));
    if (forward.lengthSq() < .0001) forward.copy(eastAt(longitude));
    forward.normalize();
    altitude = reentryHeight - 1;
    speed = clamp(spaceSpeed * auMetres / auLightYears, 55, 175);
    vertical = -Math.max(16, speed * .4);
    pitch = -.24;
    bank = 0;
    domain = 'earth';
    medium = 'air';
    isFlying = true;
    running = false;
    following = returningToEarth;
    $('latitude').value = latitude / radians;
    $('longitude').value = longitude / radians;
    rebase();
    updateViewScene();
    sync();
  }

  function cameraFloor(x, z) {
    if (detail?.group.visible && x > detailBounds.x && x < detailBounds.z &&
        z > detailBounds.y && z < detailBounds.w) {
      const origin = detail.group.position;
      return origin.y + (detail.woodland ? monumentDriveway.support(x-origin.x,z-origin.z,detail.ground)
        : detail.ground(x-origin.x,z-origin.z));
    }
    const eastward = x / earthRadius, southward = z / earthRadius;
    surveyNormal.copy(anchor).multiplyScalar(Math.sqrt(Math.max(0, 1 - eastward ** 2 - southward ** 2)))
      .addScaledVector(east, eastward).addScaledVector(south, southward);
    const [lat, lon] = coordinates(surveyNormal);
    const localSurvey = trench?.elevation(lat, lon) ?? reef?.elevation(lat, lon);
    const surveyHeight = meteorFloor(lat, lon) ?? (localSurvey + surveyOffset());
    if (Number.isFinite(surveyHeight)) return (earthRadius + surveyHeight) * surveyNormal.dot(anchor) - earthRadius;
    const value = streamed.sample(lat, lon);
    return Number.isFinite(value) ? (earthRadius + value) * surveyNormal.dot(anchor) - earthRadius : worldGround(x, z);
  }

  const earthNormalAt = V();
  function renderedHit(hit) {
    for (let object = hit.object; object; object = object.parent) {
      if (!object.visible) return false;
    }
    return true;
  }
  function pickedCoordinates(point) {
    const x = point.x / earthRadius, z = point.z / earthRadius;
    earthNormalAt.copy(anchor).multiplyScalar(Math.sqrt(Math.max(0, 1 - x * x - z * z)))
      .addScaledVector(east, x).addScaledVector(south, z);
    return coordinates(earthNormalAt);
  }

  function terrainHit(ray) {
    const local = [];
    if (reef?.group.visible) local.push(reef.group.children[0]);
    if (trench?.group.visible) local.push(trench.mesh);
    if (detail?.group.visible) {
      if (detail.apron) local.push(detail.apron);
      local.push(detail.group.children[0]);
    }
    const onLand = ray.intersectObjects([...local, terrain], false).find(hit => {
      if (hit.object === detail?.group.children[0] && detail.apron) {
        const { x, z } = detail.group.position, bounds = detail.apron.geometry.boundingBox;
        if (hit.point.x - x > bounds.min.x && hit.point.x - x < bounds.max.x &&
            hit.point.z - z > bounds.min.z && hit.point.z - z < bounds.max.z) return false;
      }
      return Math.abs(cameraFloor(hit.point.x, hit.point.z) - hit.point.y) < 5;
    });
    const tiled = streamed.pick(ray);
    const ground = tiled && (!onLand || tiled.distance < onLand.distance) ? tiled : onLand;
    if (camera.position.y >= seaHeight(camera.position.x, camera.position.z)) {
      const water = ray.intersectObject(sea, false)[0];
      if (water && (!ground || water.distance < ground.distance) &&
          cameraFloor(water.point.x, water.point.z) < water.point.y - .5) return { ...water, water: true };
    }
    return ground;
  }

  function inspectAt(event) {
    if (activeTrenchCamera) {
      const rect = canvas.getBoundingClientRect();
      const species = trenchSpecies[trenchSelection];
      if (event.inspectLens) return inspector.open(species, activeTrenchCamera.position, layer);
      if (trenchMagnifier.pointInLens(
        event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height, rayPoint)) {
        boardingRay.setFromCamera(rayPoint, activeTrenchCamera);
        const hit = trench.wildlife.pick(boardingRay);
        if (hit) return inspector.open(hit.detail, hit.point, layer);
        return inspector.open(species, activeTrenchCamera.position, layer);
      }
    }
    aimAtPointer(event, trenchExteriorCamera ?? camera);
    const ray = boardingRay;
    if (cabin.visible && ray.intersectObject(sciencePanel).length) {
      openDisplay(scienceDrawer);
      return;
    }
    if (bodyActive) {
      if (cabin.visible && ray.intersectObject(helmDisplays.navigation).length) {
        openDisplay(navigationDrawer);
        return;
      }
      const hit = bodyMode?.pick(ray);
      if (!hit) return inspector.dismiss();
      if (hit.board) return hit.board();
      hit.approach?.();
      inspector.open(hit.detail, hit.point, 'body');
      return;
    }
    const hull = cameraView === 'follow' ? ray.intersectObject(ship, true)
      .find(renderedHit) : undefined;
    if (domain === 'earth') {
      const ground = terrainHit(ray);
      const building = landmarkScenery.pick(ray);
      if (building?.landmark.id === 'atlantis' && !dimension.fae) {
        const [lat,lon] = pickedCoordinates(building.point);
        const depth = -meteorFloor(lat,lon);
        if (Number.isFinite(depth)) inspector.open({ title: 'Great Meteor Seamount', category: 'NOAA ETOPO 2022',
          facts: [['Depth', Math.round(depth).toLocaleString() + ' m'],
            ['Coordinates', (lat/radians).toFixed(4) + '° N, ' + (-lon/radians).toFixed(4) + '° W']],
          links: [['NOAA ETOPO 2022', building.landmark.source]] }, building.point, layer);
        return;
      }
      const wildlife = rossSquid?.group.visible ? ray.intersectObject(rossSquid.group, true)[0] : null;
      if (wildlife && (!ground || wildlife.distance < ground.distance) && (!hull || wildlife.distance < hull.distance)) {
        return inspector.open(colossalSquid, wildlife.point, layer);
      }
      const birdHit = birdFlocks.pick(ray);
      if (birdHit && (!ground || birdHit.distance < ground.distance) && (!hull || birdHit.distance < hull.distance)) {
        return inspector.open(birdHit.detail, birdHit.point, layer);
      }
      const plantHit = flora.pick(ray);
      if (plantHit && (!ground || plantHit.distance < ground.distance) && (!hull || plantHit.distance < hull.distance)) {
        return inspector.open(plantHit.detail, plantHit.point, layer);
      }
      const hit = building && (!ground || building.distance < ground.distance) ? building : ground;
      if (!hit) {
        if (hull) return inspector.dismiss();
        const bounds = canvas.getBoundingClientRect();
        const star = pickSkyPoint(earthSkyTargets, camera, ray.ray, rayPoint, bounds.width, bounds.height);
        if (star?.point.y > 0) return inspector.open(star.getDetails(star.index), star.point, layer);
        return inspector.dismiss();
      }
      if (hull && hull.distance < hit.distance) return inspector.dismiss();
      const [lat, lon] = pickedCoordinates(hit.point);
      const latitude = lat / radians, longitude = lon / radians;
      const location = `${Math.abs(latitude).toFixed(5)}° ${latitude < 0 ? 'S' : 'N'}, ${Math.abs(longitude).toFixed(5)}° ${longitude < 0 ? 'W' : 'E'}`;
      if (hit.landmark) {
        const landmark = hit.landmark;
        inspector.open({ title: landmark.name, category: 'Landmark',
          facts: [['Coordinates', location], landmark.route ? ['Model', 'Mapped Mutianyu ridge, roughly 2.3 km'] :
            ['Model height', landmark.height + ' m']],
          links: [[landmark.credit, landmark.source]], target: landmark,
          nearby: { latitude, longitude } }, hit.point, layer);
        return;
      }
      const floor = surfaceElevation(lat, lon);
      if (hit.object === trench?.mesh) {
        return inspector.open({ title: 'Challenger Deep seafloor', category: 'Mariana Trench',
          facts: [['Survey depth', Math.round(-floor).toLocaleString() + ' m'], ['Coordinates', location]],
          links: [['NOAA multibeam survey', trenchSurvey]] }, hit.point, layer);
      }
      const depth = floor < 0;
      const summit = nearbySummit(latitude, longitude, floor);
      const title = summit?.title ?? (hit.water ? 'Water surface' : depth ? 'Seafloor' : 'Terrain');
      const facts = [['Coordinates', location],
        [depth ? 'Seafloor depth' : 'Elevation above mean sea level', Math.abs(Math.round(floor)).toLocaleString() + ' m']];
      inspector.open({ title, category: summit ? 'Summit area' : 'Earth', facts,
        links: summit ? [['Summit reference', summit.source]] : undefined,
        nearby: { latitude, longitude },
        target: { type: 'earth', id: 'coordinates', name: summit?.title ?? location, latitude, longitude } }, hit.point, layer);
      return;
    }
    const solar = layer === 'solar';
    const body = solar ? ray.intersectObjects(planetBodies, true)[0] : null;
    if (body) {
      if (hull && hull.distance < body.distance) return inspector.dismiss();
      const details = body.object.userData.inspection ?? body.object.parent?.userData.inspection;
      if (details) return inspector.open(details(), body.point, layer);
    }
    if (hull) return inspector.dismiss();
    const bounds = canvas.getBoundingClientRect();
    const point = pickSkyPoint(solar ? [...planetMarkers, ...solarSkyTargets] : galacticSkyTargets,
      camera, ray.ray, rayPoint, bounds.width, bounds.height);
    if (point) inspector.open(point.getDetails(point.index), point.point, layer);
    else inspector.dismiss();
  }

  function constrainEarthCamera() {
    const eye = camera.position;
    const previousY = eye.y;
    eye.y = Math.max(eye.y, flight.groundLimit(cameraFloor(eye.x, eye.z),1.4));
    if (cabin.visible) cameraAim.y += eye.y - previousY;
  }

  const wheelContact = V();
  function worldWheelGround(x, z) {
    ship.localToWorld(wheelContact.set(x, -wheelClearance, z));
    const gap = cameraFloor(wheelContact.x, wheelContact.z) - wheelContact.y;
    return -wheelClearance + clamp(gap / hullMetresPerUnit, -.19, .15);
  }

  function earthView(dt) {
    const x = outward.dot(east) * earthRadius, z = outward.dot(south) * earthRadius;
    const y = altitude - (x * x + z * z) / (2 * earthRadius);
    ship.position.set(x, y, z);
    const floor = surfaceElevation(latitude, longitude);
    const overLand = floor >= 0;
    const heightAboveGear = altitude - floor - landingClearance;
    const landing = overLand && medium === 'air' && vertical < -.5 &&
      heightAboveGear < Math.max(35, -vertical * 1.1);

    sight.set(forward.dot(east), Math.sin(pitch), forward.dot(south)).normalize();
    setAttitude(sight, bank);
    const submerged = medium === 'water';
    const afloat = medium === 'surface';
    const parkedOnLand = overLand && medium === 'air' && !isFlying && !driving;
    const onWheels = !submerged && (driving || parkedOnLand);
    updateLandingGear(onWheels || landing, parkedOnLand ? Infinity : dt,
      onWheels ? worldWheelGround : undefined, driving ? speed / hullMetresPerUnit : 0);
    // Inspection paths can move the hull independently of the Earth flight state.
    const canDeploy = parkedOnLand && !inspectedLandmark && !insideCastillo &&
      speed === 0 && vertical === 0 && heightAboveGear <= .05;
    if (canDeploy) {
      boarding.setDeployed(hatchOpen ?? true);
      boarding.update(dt, worldWheelGround);
    } else sealHatch();
    cabin.getObjectByName('Interior boarding hatch cover').visible = !stairs.visible;
    updatePropellers(submerged, dt, Math.max(enginePower(), speed / 24));
    const narrow = camera.aspect < .85;
    const openWater = floor < -minimumDiveDepth;
    const diveBlend = openWater ? 1 - smooth(altitude, -14, 20) : 0;
    const groundView = afloat ? .85 : overLand && !submerged ? 1 - smooth(heightAboveGear, 0, 24) : 0;
    const chase = mix(mix(56, narrow ? 68 : 40, diveBlend), narrow ? 58 : 44, groundView);
    camera.position.copy(ship.position).addScaledVector(sight, -chase);
    const freeChase = openWater ? smooth(Math.abs(altitude), 3, 24) : 1;
    const rise = altitude < 0 ? Math.min(5, -altitude * .5) : 20 * freeChase;
    camera.position.y = y + mix(rise - sight.y * chase * freeChase, 11, groundView);
    camera.position.x += sight.z * 19 * groundView;
    camera.position.z += mix(mix(-10, -6, diveBlend), -sight.x * 19, groundView);
    if(cameraView==='follow'&&!realitySelected&&!inspectedLandmark&&medium==='air'){
      const behind=steerTo.copy(sight).setY(0).normalize()
      camera.position.copy(ship.position).addScaledVector(behind,driving? -32:-49)
      camera.position.y+=driving?21:32
    }
    flight.follow(camera,ship.position);
    sea.position.set(x, y - altitude, z);
    wakeOrigin.value.set(x, z);
    wakeHeading.value.set(sight.x, sight.z).normalize();
    wakeAmount.value = afloat ? smooth(speed, .35, surfaceSpeed * .76) * (.2 + .8 * smooth(earthSun.intensity, 0, 1.5)) : 0;
    drawCabinCamera();
    if ((realitySelected || cameraView === 'cockpit') && !projectionMode && (medium === 'air' || (swimming && afloat)) && !inspectedLandmark && !scienceView) {
      let bearing;
      if (course?.type === 'earth' && !arrived) {
        const tangent = steerTo.copy(courseTarget).addScaledVector(outward,-outward.dot(courseTarget));
        bearing = Math.atan2(tangent.dot(east),-tangent.dot(south));
      }
      const driveway = detail?.woodland && detail.group.visible &&
        Math.hypot(x-detail.group.position.x,z-detail.group.position.z)<98 ? detail : null;
      const fullSequence = transforming && !axMode && !dogMode;
      if(fullSequence) {
        shore ??= createShore();
        shoreState=shore.update(elapsed,pilot);
      } else shoreState=null;
      const pathTime=fullSequence ? shorePose(elapsed) : elapsed;
      const dogBlend = pilot ? pilot.weights[1] : fullSequence ? 1-smooth(pathTime,6,10) : Number(dogMode);
      const poseTime = fullSequence ? pathTime-6 : elapsed;
      reality.update({
        shorePilot:pilot, shoreTime:fullSequence ? elapsed : null, shoreDive:shoreState?.dive,
        rail:!!train, phase: train ? 'Train' : fullSequence ? (pilot?.changing ? 'Transforming' : $('transformStage').textContent.split(' · ')[1]) : swimming ? 'Swimming' : undefined, depth: shoreState?.dive ? 5.6*shoreState.dive : swimming ? 0 : undefined,
        xolotl:dogBlend, axolotl:pilot ? pilot.weights[2] : swimming ? 1 : fullSequence && pathTime<10 ? 1-dogBlend :
          transforming && !dogMode ? axolotlBlend(poseTime) : 0,
        axTime:swimming ? 5 : dogBlend===1 ? elapsed : poseTime,
        transformTime:swimming ? 0 : transforming ? Math.max(0,poseTime-7) : null, hullSize:flight.size, chaseScale:flight.chase, driveway, photoDrive: driving && roadPhotos.ready, roadLabel: driving ? roadLabel : '', cockpit: !realitySelected, pitch, bank, throttle: Math.round(100*enginePower()),
        latitude, longitude, sun: earthSun.intensity, bearing, origin: shoreState?.focus ?? ship.position, dt, speed: shoreState ? shoreState.speed : speed, heading: shoreState ? Math.PI/2-shoreState.heading : Math.atan2(sight.x,-sight.z),
        driving, flying: isFlying, landing, height: shoreState ? Math.max(0,shoreState.origin.y) : heightAboveGear, yaw: cameraYaw,
        tilt: cameraPitch, zoom: cameraZoom * birdFlocks.zoomFactor(), turnRate: driving || isFlying ? turnRate : 0, vertical,
        navigation: course ? $('plottedCourse').textContent.replace(/^Course set · /,'') : '',
        birding: birdFlocks.hud(), telephoto: birdFlocks.telephoto() });
    } else reality.hide();
  }

  function setAttitude(direction, roll) {
    const lateral = axis.crossVectors(direction, V(0,1,0)).normalize();
    const top = at.crossVectors(lateral, direction).normalize();
    ship.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(direction, top, lateral));
    ship.rotateX(roll);
  }

  function drawCabinCamera() {
    cabin.visible = cameraView !== 'follow';
    ship.visible = true;
    setCockpitHull(cabin.visible);
    camera.up.set(0, 1, 0);
    if (cabin.visible) {
      cabin.position.copy(ship.position);
      cabin.quaternion.copy(ship.quaternion);
      cabin.scale.copy(ship.scale);
      if (cameraView === 'cockpit' && medium === 'water' && diveNavigation) {
        const narrow = camera.aspect < .85;
        cabin.localToWorld(camera.position.set(narrow ? .08 : .39, 1.14, narrow ? 0 : -.24));
        cabin.localToWorld(cameraAim.set(.97, .90, narrow ? 0 : -.08));
        camera.up.set(0, 1, 0).applyQuaternion(cabin.quaternion);
      } else if (cameraView === 'cockpit' && camera.aspect < .85) {
        cabin.localToWorld(camera.position.set(.025, .91, 0));
        cabin.localToWorld(cameraAim.set(.97, .70, 0));
        camera.up.set(0, 1, 0).applyQuaternion(cabin.quaternion);
      } else setWindowCamera(camera, cabin, cameraView, cameraAim);
    } else if (inspectedLandmark && domain === 'earth') {
      const landmark = inspectedLandmark;
      if(['port-royal','chan-hol'].includes(landmark.id)) {
        const cave=landmark.id==='chan-hol';
        const duration=cave?portModel.userData.distance/3:32;
        const now=performance.now();
        if(portPlaying) portProgress=Math.min(1,portProgress+Math.min(.1,(now-portLast)/1000)/duration);
        portLast=now;
        const journey=cave && portModel.userData.journey;
        if(cave && !crossingRequest){
          const data=portModel.userData;
          const fae=journey && portProgress>=data.crossing;
          if(fae!==!!data.inFae){
            data.inFae=fae;
            dimension.select(fae?'fae':'reality');
          }
          $('chanNext').hidden=!journey;
          const next=fae?'Arrive beneath El Castillo':'Skip to Fae';
          if($('chanNext').textContent!==next)$('chanNext').textContent=next;
          const note=fae?'Xibalba · fictional crossing · distance compressed':
            journey?'Chan Hol north · traced map, estimated depths · Fae ahead':'Survey trace · estimated depths and walls · drag to look';
          if($('flightNote').textContent!==note)$('flightNote').textContent=note;
          if(journey && portProgress>=1 && portPlaying)queueMicrotask(finishCrossing);
        }
        if(portProgress>=1){portPlaying=false;$('portPlay').textContent='Replay';}
        $('portPosition').value=portProgress;
        const model=landmarkScenery.place(landmark);
        const group=portModel;
        if(group) {
          group.updateMatrixWorld(true);
          const path=group.userData.path;
          if(cave){
            if(detail?.aperture) detail.aperture.value=15;
            sea.visible=false;
            group.position.copy(model);
            const distance=portProgress*group.userData.distance;
            const point=d=>path.getPoint(d/path.getLength());
            const eye=point(distance);
            group.userData.height=eye.y;
            const target=point(Math.max(distance+1.4,path.curves[0].getLength()+.5));
            const forward=target.clone().sub(eye);
            group.userData.heading=Math.atan2(forward.x,-forward.z)-cameraYaw;
            camera.position.copy(group.localToWorld(eye));
            cameraAim.copy(group.localToWorld(target));
            camera.lookAt(cameraAim);
            camera.rotateY(cameraYaw);
            camera.rotateX(cameraPitch);
            return;
          }
          camera.position.copy(group.localToWorld(path.getPointAt(portProgress)));
          cameraAim.copy(group.localToWorld(path.getPointAt(Math.min(1,portProgress+.045))));
          if(portProgress>.995) cameraAim.addScaledVector(V(0,0,-1).applyQuaternion(group.quaternion),3);
          cameraAim.y+=cameraPitch*4;
          cameraAim.x+=cameraYaw*4;
          camera.lookAt(cameraAim);
          return;
        }
      }
      const diving = landmark.id === 'atlantis' && !dimension.fae && !islandOverview;
      const distance = islandOverview ? landmark.islandDistance : Math.max(landmark.viewDistance ?? 205, (landmark.height ?? landmark.viewHeight) * 1.85);
      orbit.set(distance * Math.max(1, (islandOverview ? .85 : .68) / camera.aspect) * cameraZoom,
        clamp((islandOverview ? .48 : landmark.dimension === 'fae' ? .85 : 1.23) + cameraPitch, .14, 1.48), (islandOverview ? 0 : .57) + cameraYaw);
      cameraAim.copy(landmarkScenery.place(landmark)).y += landmark.viewHeight ?? landmark.height * .43;
      if(landmark.id==='atlantis' && dimension.fae){
        // One continuously zoomable camera from the summit plaza to the full coast.
        const metres=distance*cameraZoom
        const blend=smooth(metres,1800,landmark.islandDistance)
        orbit.set(metres*Math.max(1,(.68+.17*blend)/camera.aspect),
          clamp(.85-.37*blend+cameraPitch,.14,1.48),.57*(1-blend)+cameraYaw)
        cameraAim.z+=11000*blend
      }else if (islandOverview) cameraAim.z += 11000;
      if (diving) {
        cameraAim.y = landmarkScenery.place(landmark).y - summitDepth(dimension.mode);
        orbit.radius = Math.min(summitDepth(dimension.mode)-15, 155 * cameraZoom);
      }
      camera.position.copy(cameraAim).add(cameraOffset.setFromSpherical(orbit));
    } else {
      cameraAim.copy(ship.position);
      if(domain==='earth'&&medium==='air'&&!realitySelected&&cameraView==='follow'&&!cameraYaw&&!cameraPitch)
        cameraAim.addScaledVector(steerTo.copy(sight).setY(0).normalize(),(driving?12:18)*flight.chase)
      if (domain === 'earth' && rossSquid?.group.visible && rossSquid.group.position.distanceToSquared(ship.position) < 4900) {
        const narrow = camera.aspect < .85;
        cameraAim.lerp(rossSquid.group.position, narrow ? .65 : .48);
        camera.position.copy(cameraAim).add(V(36, 8, 15).multiplyScalar(narrow ? 1.35 : 1));
      }
      if (cameraYaw || cameraPitch || cameraZoom !== 1) {
        orbit.setFromVector3(cameraOffset.subVectors(camera.position, cameraAim));
        orbit.theta += cameraYaw;
        orbit.phi = clamp(orbit.phi + cameraPitch, .15, Math.PI - .15);
        orbit.radius *= cameraZoom;
        camera.position.copy(cameraAim).add(cameraOffset.setFromSpherical(orbit));
      }
    }
    if (domain === 'earth') constrainEarthCamera();
    camera.lookAt(cameraAim);
    if (cabin.visible && (cameraPitch || cameraYaw)) {
      lookAngles.set(cameraPitch, cameraYaw, 0);
      camera.quaternion.multiply(lookRotation.setFromEuler(lookAngles));
    }
  }

  function advanceSpace(dt) {
    const vector = updateGimbals(dt, -demand('right', 'left'), demand('up', 'down'));
    galacticYaw -= vector.x * dt;
    galacticPitch = clamp(galacticPitch + vector.y * dt, -1.55, 1.55);
    const direction = moveDirection.set(Math.cos(galacticPitch) * Math.cos(galacticYaw), Math.sin(galacticPitch),
      Math.cos(galacticPitch) * Math.sin(galacticYaw));
    if (projectionMode) return;
    const power = enginePower();
    let desiredSpeed = spaceCruiseSpeed(galactic) * power;
    let remaining = Infinity;
    if (running && following) {
      direction.subVectors(spaceTarget(), galactic);
      remaining = direction.length();
      if (remaining > 0) direction.multiplyScalar(1 / remaining);
      const earthward = samplePoint.subVectors(galactic, earthPosition);
      if (course.type !== 'earth' && course.id !== 'earth' &&
        earthward.length() < .0003 * auLightYears && direction.dot(earthward) < 0) {
        direction.copy(earthward).normalize();
        remaining = Infinity;
      }
      galacticYaw = Math.atan2(direction.z, direction.x);
      galacticPitch = Math.asin(clamp(direction.y, -1, 1));
      // Warp is schematic. Use the solar scene's slower speeds near Earth and
      // ease toward the course speed as the ship leaves the Solar System.
      if (layer !== 'solar') {
        const departure = THREE.MathUtils.smoothstep(galactic.distanceTo(sunPosition), 145 * auLightYears, 1300 * auLightYears);
        const arrival = course.type === 'earth' || course.type === 'solar'
          ? THREE.MathUtils.smoothstep(remaining, 145 * auLightYears, .025) : 1;
        desiredSpeed = mix(desiredSpeed, Math.max(desiredSpeed, courseLength / 35 * power), Math.min(departure, arrival));
      }
    }
    desiredSpeed *= Number($('warpSpeed').value);
    let planetLimit = Infinity;
    if (running && layer === 'solar') {
      solarCoordinates(galactic, solarApproach);
      for (const planet of solarPlanets) {
        if (planet.id === 'earth') continue;
        planetOffset.subVectors(solarApproach, planetCenters.get(planet.id));
        const radius = (planet.radius + 80000) / auMetres;
        const clearance = planetOffset.length() - radius;
        if (!following && clearance < .035) {
          const approachSpeed = 12000 / auMetres + Math.max(0, clearance) * .22;
          const localWeight = 1 - THREE.MathUtils.smoothstep(clearance, .012, .035);
          desiredSpeed = mix(desiredSpeed, Math.min(desiredSpeed, approachSpeed * auLightYears * power), localWeight);
        }
        const projection = planetOffset.dot(direction);
        if (projection >= 0) continue;
        planetOffset.addScaledVector(direction, -projection);
        const discriminant = radius * radius - planetOffset.lengthSq();
        if (discriminant >= 0) {
          const intercept = Math.max(0, -projection - Math.sqrt(discriminant));
          planetLimit = Math.min(planetLimit, intercept * auLightYears);
        }
      }
    }
    spaceSpeed = mix(spaceSpeed, running ? desiredSpeed : 0, 1 - Math.exp(-3 * dt));
    if (!running || !spaceSpeed) return;
    const distance = Math.min(remaining, spaceSpeed * dt, planetLimit);
    if (atmosphereEntry(galactic, direction, distance, entryNormal)) {
      enterEarth(direction);
      return;
    }
    galactic.addScaledVector(direction, distance);
    if (following && remaining <= distance) finishCourse();
    else if (distance >= planetLimit) {
      running = following = false;
      spaceSpeed = 0;
      sync();
      $('status').textContent = 'Stopped above the planet';
    }
  }

  function spaceView(dt) {
    updateViewScene();
    sight.set(Math.cos(galacticPitch) * Math.cos(galacticYaw), Math.sin(galacticPitch),
      Math.cos(galacticPitch) * Math.sin(galacticYaw));
    let scale = 18;
    if (layer === 'solar') {
      solarCoordinates(galactic, localSolar);
      ship.position.copy(localSolar).multiplyScalar(solarRenderUnits);
      solarLight.target.position.copy(ship.position);
      solarLight.position.copy(localSolar).negate().normalize().multiplyScalar(10000).add(ship.position);
      let clearance = Infinity;
      for (const planet of solarPlanets) {
        const center = planetCenters.get(planet.id);
        clearance = Math.min(clearance, localSolar.distanceTo(center) - planet.radius / auMetres);
      }
      scale = clamp(clearance * .012, 2e-9, .10) * solarRenderUnits;
    } else ship.position.copy(galactic);
    flight.applyScale(ship,scale);
    updateLandingGear(false, dt);
    updatePropellers(false, dt);
    setAttitude(sight, demand('right','left') * .22);
    camera.position.copy(ship.position).addScaledVector(sight, -12.7 * scale);
    camera.position.y += 4.4 * scale;
    if (layer !== 'solar') camera.position.z -= 2.3 * scale;
    drawCabinCamera();
  }

  function startTerrainTour(stop) {
    if (transit.available) return transit.go(stop.name,()=>startTerrainTour(stop));
    stopMissionMusic();siteThemes?.select(stop);
    if(stop.yucatan){
      dimension.select('reality');
      chooseCamera('reality');
      cameraPitch=-.32;
      cameraYaw=0;
      cameraZoom=1;
    }else startTripCamera();
    domain = 'earth';
    activateEarth(stop.latitude, stop.longitude, stop.heading);
    if(stop.yucatan){
      $('yucatan').hidden=false;
      $('yucatanStop').value=stop.id;
      reality.chase();
      course=courseTarget=null;
      coursePoint.visible=arrived=following=false;
      $('plottedCourse').textContent='';
      cameraPitch=-.32;
    }
    altitude = Math.max(altitude + (stop.yucatan?10:100), stop.altitude);
    // Keep regional flights above the 38 m/s stall threshold at full scale.
    const throttle=stop.yucatan?Math.max(24,stop.throttle):stop.throttle;
    if(stop.yucatan){
      medium='air';
      setUnderway(true);
      updateLandingGear(false);
    }
    speed = 175 * throttle / 100 * (stop.yucatan?hullFactor():1);
    $('power').valueAsNumber = throttle;
    isFlying = true;
    levelHold = true;
    $('hold').setAttribute('aria-pressed', 'true');
    // Keep the vehicle centered instead of orbiting toward the scenic viewpoint.
    $('saucerPaint').value = 'red';
    $('saucerPaint').dispatchEvent(new Event('change'));
    if (liveTourWeather) $('daylightLive').click();
    else {
      $('daylightTime').value = stop.time;
      $('daylightTime').dispatchEvent(new Event('change'));
    }
    $('terrainTourTitle').textContent = stop.name;
    $('terrainTourTitle').hidden = false;
    $('terrainTourChoice').value = stop.id;
    $('flightDrawer').open = false;
    tourReadyAt = performance.now() + 1800;
    tourDeadline = performance.now() + 10000;
    sync();
  }

  function bindTerrainTour() {
    const select = $('terrainTourChoice');
    for (const stop of terrainTour) select.add(new Option(stop.name, stop.id));
    for(const stop of terrainTour.filter(s=>s.yucatan)) $('yucatanStop').add(new Option(stop.name,stop.id));
    $('yucatanGo').onclick=()=>{
      $('yucatan').open=false;
      const id=$('yucatanStop').value;
      if(id==='chan-hol') inspectLandmark(landmarks.find(l=>l.id===id));
      else startTerrainTour(terrainTour.find(s=>s.id===id));
    };
    $('terrainTourStart').disabled = false;
    $('terrainTourStart').onclick = () => startTerrainTour(terrainTour.find(stop => stop.id === select.value));
    return terrainTour.find(stop => stop.id === route.get('tour'));
  }

  let nublarTerrain=null,nublarView=false
  let atlasTarget=null, atlasNormal=null
  if(liveLula && realitySelected){
    // The director supplies local terrain. Don't also start the global simulation.
    for(const drawer of displays)drawer.open=false
    $('status').textContent='Lula’s Shadow Dance'
    $('shipTools').hidden=true
    $('realityCenter').onclick=()=>{cameraYaw=cameraPitch=0;cameraZoom=1}
    const {live}=await import('./live.js')
    const frame=await live(renderer,camera,()=>[cameraYaw,cameraPitch,cameraZoom],bindRemoteFlight)
    renderer.setAnimationLoop(frame)
    return
  }
  buildGalaxy();
  await prepareCoasts();
  historic = dimension.mode !== 'reality' && Boolean(coastGrid);
  coastGrid?.setDrop(dimension.drop);
  streamed.setEnabled(!historic);
  const fromLat = parseFloat(route.get('fromLat')), fromLon = parseFloat(route.get('fromLon'));
  const bearing = parseFloat(route.get('bearing'));
  const hasLaunchSite = Math.abs(fromLat) <= 90 && Math.abs(fromLon) <= 180;
  const drivewayStart = route.get('site') === 'monument';
  const isOceanStart = route.get('site') === 'pacific' || route.get('mode') === 'ocean';
  if (hasLaunchSite) {
    activateEarth(fromLat, fromLon, Number.isFinite(bearing) ? bearing % 360 : 180);
  } else if (drivewayStart) {
    activateEarth(monumentDriveway.latitude, monumentDriveway.longitude, 180);
  } else activateEarth(defaultSite.latitude, defaultSite.longitude);
  const transferredAltitude = parseFloat(route.get('msl'));
  if (route.get('driving') === '1') {
    driving = true;
    speed = clamp(parseFloat(route.get('speed')) || 0, 0, maxDriveSpeed);
    $('power').value = clamp(parseFloat(route.get('power')) || 0, 0, 100);
    updateViewScene();
    sync();
  } else if (Number.isFinite(transferredAltitude)) {
    altitude = Math.max(altitude + 20, Math.min(transferredAltitude, atmosphereHeight + 1000));
    if (altitude > floatingHeight) medium = 'air';
    speed = clamp(parseFloat(route.get('speed')) || 0, 0, 175);
    vertical = clamp(parseFloat(route.get('vertical')) || 0, -100, 100);
    const power = parseFloat(route.get('power'));
    $('power').value = Number.isFinite(power) ? clamp(power, 0, 100) : 55;
    isFlying = true;
    setUnderway(true);
    updateLandingGear(false);
    sync();
  }
  if (isOceanStart) {
    activateEarth(0, -150);
    if (route.get('transform') === 'axolotl') {
      autoTransform = false;
      $('power').value = 55;
      updateThrottleReadout();
    }
  }
  if (!projectionMode && route.get('launch') === 'orbit') beginAscent();
  if (route.get('mode') === 'galaxy') {
    domain = 'space';
    updateViewScene();
    sync();
  }
  if (route.has('course')) {
    try {
      const target = await resolveCourse(route);
      if (target) configureCourse(target);
      else $('plottedCourse').textContent = 'Destination unavailable.';
    } catch {
      $('plottedCourse').textContent = 'Destination data unavailable.';
    }
  }
  if (!projectionMode && route.get('dive') === hanaumaBay.id) await startReefDive();
  if (!projectionMode && route.get('dive') === challengerDeep.id) {
    if (route.get('via') === hanaumaBay.id) await startPacificTransit();
    else await startChallengerDive(route.get('arrival') === 'bottom');
  }
  if (!projectionMode && route.get('dive') === rossSeaSquid.id) {
    if (route.get('via') === challengerDeep.id) await startRossTransit();
    else if (route.get('via') === hanaumaBay.id) await startPacificTransit(true);
    else startRossSeaDive();
  }
  const launchPlanet = solarPlanets.find(planet => planet.id === route.get('planet'));
  if (!projectionMode && launchPlanet) {
    configureCourse(launchPlanet);
    explorePlanet(launchPlanet);
  }
  const publishFlight = syncProjection('world', projectionMode ? snapshot => {
    ({ domain, isFlying, latitude, longitude, altitude, pitch, bank, vertical, medium, galacticYaw, galacticPitch } = snapshot);
    driving = snapshot.driving === true;
    running = snapshot.running === true;
    if (Number.isFinite(snapshot.speed)) speed = snapshot.speed;
    if (Number.isFinite(snapshot.spaceSpeed)) spaceSpeed = snapshot.spaceSpeed;
    if (Number.isFinite(snapshot.throttle)) $('power').valueAsNumber = snapshot.throttle;
    outward.copy(globePoint(latitude, longitude));
    forward.fromArray(snapshot.forward);
    const dive = snapshot.dive;
    diveNavigation = dive ? { ...dive, course: dive.id === southernCourse.id ? southernCourse : pacificCourse } : null;
    galactic.fromArray(snapshot.galactic);
    if (domain === 'earth' && anchor.distanceTo(outward) * earthRadius > 14000) {
      rebase();
      if (altitude < 2000 && (!detail || detail.point.distanceTo(outward) * earthRadius > 12000)) {
        loadDetail(latitude, longitude);
      }
    }
  } : null);

  const startsWithVoyager = !projectionMode && route.get('mode') === 'spacecraft' && route.get('probe') === 'voyager1';
  const startsInBody = route.get('mode') === 'body' || startsWithVoyager;
  if (startsWithVoyager) openBody('voyager', route.get('scale') || 'launch');
  else if (startsInBody) openBody(route.get('view') || 'atlas', route.get('scale'), route.get('entry'));

  if (!route.has('mission') && !route.has('atlas') && !startsInBody && !projectionMode && !route.has('landmark') && !route.has('tour') && !route.has('dive') && !hasLaunchSite && !drivewayStart && !isOceanStart && domain === 'earth' && !isFlying && !driving) {
    useCurrentLocation();
  }

  function resizeView() {
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    renderer.setSize(w,h,false);
    camera.aspect=w/h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resizeView).observe(canvas);
  if (!projectionMode) {
    updateTouchPilot();
    $('touchFlight').hidden = false;
    const bar=$('pilotBar'), mic=$('pilotMic'), input=$('pilotText'), reply=$('pilotReply')
    const listen=$('pilotListen'), voiceStatus=$('pilotVoiceStatus')
    let clearReply
    function report(message){
      clearTimeout(clearReply)
      reply.textContent=message
      if(mic.getAttribute('aria-pressed')!=='true')clearReply=setTimeout(()=>reply.textContent='',6500)
    }
    const cancelVoice = bindPilotVoice({
      button: $('pilotListen'), status: $('pilotVoiceStatus'), onActivity(active){
        cues.setListening(active)
        mic.setAttribute('aria-pressed',String(active))
        mic.setAttribute('aria-label',active?'Cancel listening':'Listen for a command')
      }, onCommand: runVoiceCommand
    });
    mic.disabled=listen.disabled
    mic.title=mic.disabled?voiceStatus.textContent:'Speak one flight command'
    if(mic.disabled)input.placeholder='Type a command'
    mic.onclick=()=>listen.click()
    new MutationObserver(()=>report(voiceStatus.textContent)).observe(voiceStatus,{childList:true})
    bar.onsubmit=event=>{
      event.preventDefault()
      const phrase=input.value.trim()
      if(!phrase)return
      cancelVoice?.()
      const command=parsePilotSpeech(phrase)
      const result=runVoiceCommand(command)
      if(command){input.value='';input.blur()}
      else input.select()
      queueMicrotask(()=>report(result))
    }
    new ResizeObserver(([entry])=>{
      bar.style.setProperty('--dockHeight',entry.target.offsetHeight+'px')
    }).observe($('sceneDock'))
    bar.hidden=new URLSearchParams(location.search).has('display')
    for (const panel of [$('flightDrawer'), $('voiceControls')]) {
      panel.addEventListener('toggle', () => { if (!panel.open) cancelVoice?.(); });
    }
    window.addEventListener('blur', () => { voiceInput.expires = 0; });
    const tour = bindTerrainTour();
    if (tour) startTerrainTour(tour);
    const landmark = bindLandmarkControls();
    if (landmark) {
      siteThemes?.select(landmark)
      if(window.NautilusGL && landmark.id==='xibalba') $('world').dataset.loadingSite='true'
      inspectLandmark(landmark).finally(()=>delete $('world').dataset.loadingSite)
    }
    stopMissionMusic = bindMissions({ setCourse(target) { startTripCamera(); configureCourse(target,false); }, stopTheme, onPlay:()=>siteThemes?.stop() });
    themeToggle.addEventListener('click', stopMissionMusic);
  }
  function runVoiceCommand(command) {
    if (bodyActive) return 'Use the Body flight controls.';
    if (!command) {
      cues.play('reject');
      return 'Command not recognized.';
    }
    const { action, value, destination } = command;
    if (action === "free") { chooseCamera("reality"); return "Free view."; }
    if (action === "dismiss") {
      for (const drawer of displays) drawer.open=false;
      return "Drawers closed.";
    }
    if (action === "panel" || action === "travel") {
      const show = name => {
        for (const drawer of displays) drawer.open=false;
        navigationDrawer.open=true;
        const tab=[...navigationDrawer.querySelectorAll(".lcarsTab")].find(b=>b.textContent.toLowerCase()===name);
        tab?.click();
        if(navigationDrawer.open)tab?.focus({preventScroll:true});
      };
      if(action==="panel"){
        show(value==="navigation"?"find":value==="flight controls"?"controls":value);
        return "Opened "+value+".";
      }
      if(transit.active)return "Already in warp.";
      const name=destination.replace(/ tour$/,"");
      const tour=terrainTour.find(t=>normalizeSpeech(t.name.split("·")[0])===name||t.id===name);
      if(tour||["xibalba","chichen itza","el castillo"].includes(name)){
        show("tours");
        const button=[...navigationDrawer.querySelectorAll(".tourChoice")].find(b=>b.dataset.tour===(tour?.id||"xibalba"));
        if(!button)return "Tours are still loading.";
        button.click();
        return "Starting "+name+".";
      }
      if(atlas?.navigate(name))return "Flying to "+name+".";
      show("find");
      const field=$("atlasQuery");
      field.value=name;
      field.dispatchEvent(new Event("input",{bubbles:true}));
      return "Choose a destination from the results.";
    }
    if(action==='holtun'){
      if(insideCastillo?.destination){
        siteMenu.value='129'
        siteMenu.onchange()
      }else{
        const site=landmarks.find(l=>l.id==='xibalba')
        if(!site)return 'Holtún is unavailable.'
        inspectLandmark(site,128-arrivalSeconds)
      }
      return 'Approaching Holtún.'
    }
    const canSteer = domain === 'space' || driving || isFlying;
    const maneuver = {
      left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1]
    }[action];
    if (action === 'map' || action === 'hideMap') {
      if (action === 'map') openDisplay(navigationDrawer);
      else navigationDrawer.open = false;
      cues.play('accept');
      return action === 'map' ? 'Map opened.' : 'Map closed.';
    }
    const controls = {
      launch: ['start', domain === 'earth' && !isFlying, 'Blastoff.'],
      drive: ['drive', !driving, 'Drive mode.'],
      park: ['drive', driving, 'Parked.'],
      warp: ['start', domain === 'space' && !running, 'Warp engaged.'],
      stopWarp: ['start', domain === 'space' && running, 'Warp stopped.'],
      engageCourse: ['followCourse', !following, 'Following the course.'],
      cancelCourse: ['followCourse', following, 'Course hold cancelled.']
    };
    const control = controls[action];
    let reply;
    if (control) {
      const [id, allowed, message] = control;
      const button = $(id);
      if (allowed && !button.hidden && !button.disabled) {
        button.click();
        reply = message;
      }
    } else if (maneuver && canSteer && (!driving || !maneuver[1])) {
      const [yaw, pitch] = maneuver;
      if (following || orbitAscent) clearCourseHold();
      voiceInput = { yaw, pitch, expires: performance.now() + 850 };
      reply = { left: 'Turning left.', right: 'Turning right.', up: 'Climbing.', down: 'Descending.' }[action];
    } else if ((action === 'brake' || action === 'cut') && canSteer) {
      if (driving) $('roadBrake').click();
      else cutCrewThrust();
      voiceInput.expires = 0;
      reply = driving ? 'Brake applied.' : 'Thrust cut.';
    } else if (action === 'power' || action === 'more' || action === 'less') {
      const delta = action === 'power' ? value - $('power').valueAsNumber : action === 'more' ? 10 : -10;
      adjustBridgeThrottle(delta);
      reply = 'Throttle ' + $('throttleValue').value + '.';
    } else if (action === 'cockpit' || action === 'follow') {
      chooseCamera(action);
      reply = action === 'cockpit' ? 'Cockpit view.' : 'Exterior view.';
    } else if (action === 'plotCourse') {
      const target = findNamedDestination(destination, normalizeSpeech);
      if (target) {
        configureCourse(target);
        reply = 'Course plotted for ' + target.name + '.';
      } else reply = 'Destination not found.';
    }
    const failed = !reply || reply === 'Destination not found.';
    cues.play(failed ? 'reject' : 'accept');
    return reply ?? 'Command unavailable in this flight mode.';
  }

  function drawBridgeReadout() {
    const status = following ? 'COURSE HOLD' : domain === 'space' ? (running ? 'WARP' : 'COASTING') :
      driving ? 'DRIVING' : medium === 'surface' ? 'AFLOAT' : isFlying ? (medium === 'water' ? 'SUBMERGED' : 'FLYING') : 'PARKED';
    bridgeInk.fillStyle = '#091725';
    bridgeInk.fillRect(0, 0, 768, 112);
    bridgeInk.fillStyle = '#a7edff';
    bridgeInk.font = 'bold 36px monospace';
    bridgeInk.fillText(status, 20, 46);
    const divePhase = medium === 'water' && diveNavigation?.phase;
    bridgeInk.fillText(divePhase ? divePhase.toUpperCase() : course ? 'COURSE  ' + course.name.toUpperCase() : 'COURSE  —', 20, 92, 725);
    const fullSpeed = driving ? maxDriveSpeed : medium === 'surface' ? surfaceSpeed : medium === 'water' ? 24 : 175;
    const speedRatio = domain === 'earth' ? speed / fullSpeed : spaceSpeed / spaceCruiseSpeed(galactic);
    needles.speed.rotation.z = Math.PI * (.75 - 1.5 * clamp(speedRatio, 0, 1));
    needles.throttle.rotation.z = Math.PI * (.75 - 1.5 * enginePower());
    for (const button of dashboardButtons) {
      const enabled = dashboardActions[button.userData.dashboardAction].enabled();
      button.material.color.copy(button.userData.activeColor).multiplyScalar(enabled ? 1 : .33);
    }
    for (const yoke of yokes) {
      yoke.rotation.set(yokePitch * .35, Math.PI / 2 + yokeYaw * .35, 0);
    }
    bridgeReadout.texture.needsUpdate = true;
  }

  function constrainFlightFeed(point, clearance) {
    point.y = Math.max(point.y, cameraFloor(point.x, point.z) + clearance);
  }

  function renderFlightMonitor(now) {
    const onEarth = domain === 'earth';
    const heading = onEarth ? Math.atan2(forward.dot(eastAt(longitude)), -forward.dot(south)) : galacticYaw;
    const bearing = Math.round(wrap(heading / radians, 360)) % 360;
    const renderSpeed = layer === 'solar' ? spaceSpeed / auLightYears * solarRenderUnits : spaceSpeed;
    if (onEarth) fpvVelocity.set(sight.x * speed, vertical, sight.z * speed);
    else fpvVelocity.copy(sight).multiplyScalar(renderSpeed);
    const speedLabel = onEarth ? Math.round(speed * 3.6) + ' km/h' :
      layer === 'solar' ? solarSpeedLabel() : spaceSpeed.toFixed(2) + ' ly/s';
    fpv.render(viewScene, now, {
      velocity: fpvVelocity, scale: ship.scale.y / standardMetres, far: camera.far,
      constrain: onEarth ? constrainFlightFeed : undefined,
      speedLabel, headingLabel: String(bearing).padStart(3, '0') + '°'
    });
  }

  let last = performance.now(), nextDisplay = 0, nextFlightFeed = 0;
  let graphicsPaused=false, restoreTimer;
  const recovery=document.createElement('div');
  recovery.id='flightRecovery';
  recovery.hidden=true;
  recovery.setAttribute('role','status');
  recovery.innerHTML='<span>Restoring flight display…</span> <button type="button" hidden>Reload</button>';
  $('world').append(recovery);
  const reload=recovery.querySelector('button');
  reload.onclick=()=>location.reload();
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    graphicsPaused=true;
    resetTouchInput?.();
    actions.clear();
    recovery.hidden=false;
    clearTimeout(restoreTimer);
    restoreTimer=setTimeout(()=>{reload.hidden=false;},6000);
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    clearTimeout(restoreTimer);
    renderer.setRenderTarget(null);
    renderer.setPixelRatio(sceneRatio);
    resizeView();
    last=performance.now();
    graphicsPaused=false;
    reload.hidden=recovery.hidden=true;
  });
  let lastFae='', dreamStart=-Infinity;
  const atlas=projectionMode ? null : installAtlas({
    hasCourse:()=>Boolean(course),
    starDirection:item=>galacticPosition(item).sub(sunPosition).setLength(1e6),
    solarSystem,earth,landmarks,globe:planetBodies[solarPlanets.findIndex(p=>p.id==='earth')+1],
    planets:solarPlanets.map((p,i)=>({...p,mesh:planetBodies[i+1]})),galaxies,route,canvas,camera,
    visit: function visit(item){
      if(staffCoaster.active){staffCoaster.leave();restoreCoasterForest();reality.hide()}
      $('scienceReadout').site=null
      if (transit.available) {
        navigationDrawer.open=false;
        return transit.go(item.name,()=>visit(item));
      }
      stopMissionMusic();
      siteThemes?.select(item);
      tourReadyAt = tourDeadline = 0;
      $("terrainTourTitle").hidden = true;
      if(bodyActive)closeBody()
      cancelLocationRequest()
      displays.forEach(d=>{
        if(item.coast && d===navigationDrawer)return
        if(!d.classList.contains('expanded'))d.open=false
      })
      chooseCamera('reality')
      cameraYaw=cameraPitch=0
      cameraZoom=1
      running=following=orbitAscent=driving=isFlying=false
      speed=vertical=spaceSpeed=0
      reality.hide()
      selectDestinationDimension(dimension,item)
      nublarView=item.id==='isla-nublar'
      if(nublarTerrain)nublarTerrain.visible=nublarView
      if(nublarView){
        const url=new URL(location.href)
        url.searchParams.set('atlas','isla-nublar')
        history.replaceState(history.state,'',url)
      }else if(new URL(location.href).searchParams.get('atlas')==='isla-nublar'){
        const url=new URL(location.href)
        url.searchParams.set('atlas',item.name==='Moon'?'moon':'earth')
        history.replaceState(history.state,'',url)
      }
      atlasTarget=item.body?item:null
      atlasNormal=null
      atlas.orbitMode(item.name==='Earth'||!!item.point||Boolean(item.coast))
      if(item.coast)cameraZoom=.067
      atlas.setCoasts(historic ? coastGrid : null,renderer.capabilities.maxTextureSize,dimension.fae,dimension.drop)
      if(item.type==='earth'){
        domain='earth'
        updateViewScene()
        atlasNormal=globePoint(item.latitude*radians,item.longitude*radians)
        if(nublarView){
          if(!nublarTerrain){nublarTerrain=buildNublar();earth.add(nublarTerrain)}
          nublarTerrain.visible=true
          activateEarth(item.latitude-.006,item.longitude,0)
          configureCourse(item)
          startTripCamera()
          return
        }
        const landmark=landmarks.find(l=>l.id===item.landmark)
        if(landmark?.interior||landmark?.id==='atlantis'){
          // Interior visits start outside and cross through their entrance.
          $('landmarkChoice').value=landmark.id
          return inspectLandmark(landmark,undefined,null,item.dimension==='fae');
        }
        const approach=landmark ? Math.max(180,(landmark.height||80)*1.7) : item.model ? 23 : 80
        activateEarth((landmark?.latitude??item.latitude)-approach/111195,landmark?.longitude??item.longitude,0)
        reality.chase()
        if(item.model)cameraYaw=.97
        if(landmark)transit.track(landmarkScenery.load(landmark)).then(model=>{
          model.position.copy(landmarkScenery.place(landmark))
          model.visible=true
        }).catch(()=>{$('atlasWarning').textContent='Landmark model unavailable.'})
        configureCourse(item)
      }else{
        endLandmarkInspection()
        domain='space'
        if(item.body){
          course=null
          galactic.copy(item.body.position).add(V(0,0,item.body.scale.x*3))
            .multiplyScalar(auLightYears/solarRenderUnits).add(sunPosition)
        }else{
          configureCourse(item)
          galactic.copy(courseTarget).add(V(0,0,1))
        }
        galacticYaw=-Math.PI/2
        galacticPitch=0
        updateViewScene()
        setUnderway(false)
        sync()
      }
    }
  })
  for(const button of lenses)button.onclick=()=>{
    const lens=button.dataset.lens
    chooseCamera(lens==='free'?'reality':lens)
    if(lens==='free'&&!atlasTarget&&!nublarTerrain?.visible){
      freeAnchor={center:ship.position.clone(),distance:Math.max(.01,camera.position.distanceTo(ship.position)),layer}
    }
    if(nublarTerrain?.visible && !isFlying && !driving)nublarView=lens==='free'
  }
  function updateAtlas(){
    if(!atlas)return
    $('world').classList.toggle('atlasOrbit',Boolean(atlasTarget)&&!bodyActive&&realitySelected)
    $('atlasDock').hidden=bodyActive || swim.active
    if(atlasNormal && domain==='earth'){
      const x=atlasNormal.dot(east)*earthRadius,z=atlasNormal.dot(south)*earthRadius
      atlas.locate(x,Math.max(cameraFloor(x,z),.5),z)
    }
    if(nublarTerrain?.visible && atlasNormal && domain==='earth'){
      const x=atlasNormal.dot(east)*earthRadius,z=atlasNormal.dot(south)*earthRadius
      nublarTerrain.position.set(x,0,z)
      if(isFlying||driving||!realitySelected)nublarView=false
      if(nublarView){
        camera.position.setFromSphericalCoords(1430*cameraZoom,clamp(.92+cameraPitch,.14,1.45),cameraYaw+.25).add(nublarTerrain.position)
        camera.lookAt(nublarTerrain.position)
      }
    }
    if(freeAnchor && !atlasTarget){
      if(freeAnchor.layer!==layer)freeAnchor=null
      else{
        const {distance,center}=freeAnchor
        camera.position.setFromSphericalCoords(distance*cameraZoom,clamp(1.1+cameraPitch,.06,3.08),cameraYaw).add(center)
        if(domain==='earth')camera.position.y=Math.max(camera.position.y,cameraFloor(camera.position.x,camera.position.z)+1.8)
        camera.lookAt(center)
      }
    }
    if(!atlasTarget)return
    if(running || domain!=='space'){
      atlasTarget=null
      atlas.orbitMode(false)
      return
    }
    if(!realitySelected)return
    const {body,latitude:lat,longitude:lon,name}=atlasTarget
    if(hotas.yaw||hotas.pitch){
      cameraYaw-=hotas.yaw*.014
      cameraPitch=clamp(cameraPitch+hotas.pitch*.014,-1.5,1.5)
    }
    const theta=lon*radians+cameraYaw,phi=clamp((90-lat)*radians+cameraPitch,.001,Math.PI-.001)
    const fit=1/Math.sin(Math.atan(Math.tan(camera.fov*radians/2)*Math.min(camera.aspect,1)*.74))
    if(name==='Earth'||atlasTarget.coast){
      const latDeg=90-phi/radians, lonDeg=wrap(theta/radians+180,360)-180
      $('coastFlight').href='./saucer-world.html?camera=follow&msl=14000&fromLat='+latDeg.toFixed(5)+'&fromLon='+lonDeg.toFixed(5)+'&dimension='+dimension.mode+(dimension.mode==='past'?'&year='+dimension.year:'')
    }
    const distance=Math.min(80*solarRenderUnits,body.scale.x*(1+(fit-1)*cameraZoom))
    camera.position.setFromSphericalCoords(distance,phi,theta).add(body.position)
    camera.lookAt(body.position)
    ship.visible=cabin.visible=false
    reality.instruments({phase:'Orbit',navigation:name,heading:theta,speed:0,height:0,
      orbit:{latitude:90-phi/radians,longitude:wrap(theta/radians+180,360)-180,zoom:1/cameraZoom}})
  }

  let artLens='follow',previousLens,previousReality,artProgress=-1;
  const artRealityControls=[];
  let artCameraTouched=false;
  for(const button of lenses)button.addEventListener('click',event=>{
    if(!$('world').classList.contains('paintingFlight'))return;
    event.stopImmediatePropagation();
    artLens=button.dataset.lens==='cockpit'?'cockpit':'follow';
    markLens(artLens==='follow'?'free':'cockpit');
    if(artLens==='cockpit')reality.hide();
    else reality.chase();
    for(const id of ['realityTop','realityGuide','realityCenter'])$(id).hidden=artLens==='cockpit';
  },true);
  const paintings = installPaintingFlight({renderer,camera,hotas,demand,actions,
    vehicle:{
      cabin,updateGimbals,lens:()=>artLens,
      enterArt(work){
        // A pending home DEM decode can stall the first second of an art flight.
        artInProgress=true;
        if(detailRequest){resumeDetail=true;detailRequest.abort();}
        previousLens=lenses.find(b=>b.getAttribute('aria-pressed')==='true')?.dataset.lens||'follow';
        previousReality=realitySelected;
        chooseCamera('reality');
        artLens='follow';markLens('free');artProgress=-1;artCameraTouched=false;
        lenses.find(b=>b.dataset.lens==='free').textContent='Reality View';
        lenses.find(b=>b.dataset.lens==='follow').hidden=true;
        const modes=document.querySelector('#sceneDock .cameraModes');
        for(const id of ['hudToggle','realityTop','realityGuide','realityCenter']){
          const control=$(id),anchor=document.createComment(id);
          control.replaceWith(anchor);modes.append(control);
          const touched=()=>{artCameraTouched=true;};
          control.addEventListener('click',touched);
          artRealityControls.push([anchor,control,touched]);
        }
        $('sceneDock').hidden=false;
        $('sceneTitle').textContent=work.title;
        $('sceneDescription').textContent=work.artist+' · '+work.date;
        $('sceneState').textContent='Loading art';
      },
      enterScene(scene,focus){reality.enterLocal(scene,.008,focus);reality.chase();},
      realityFrame({dt,velocity,work}){
        const direction=V(1,0,0).applyQuaternion(ship.quaternion);
        const heading=Math.atan2(direction.x,-direction.z);
        reality.update({origin:ship.position,dt,speed:velocity*1000,heading,
          height:0,vertical:0,pitch:Math.asin(clamp(direction.y,-1,1)),bank:0,
          throttle:Math.round(velocity*100),flying:true,driving:false,landing:false,
          hullSize:1,chaseScale:1,yaw:cameraYaw,tilt:cameraPitch,zoom:cameraZoom,
          phase:'Art flight',navigation:work.title,sun:2.4});
        camera.updateMatrixWorld(true);
      },
      orbit(dx,dy){
        artCameraTouched=true;
        cameraYaw=clamp(cameraYaw+dx*2,-Math.PI,Math.PI);
        cameraPitch=clamp(cameraPitch+dy*1.2,-1.2,1.2);
      },
      zoom(delta){artCameraTouched=true;cameraZoom=clamp(cameraZoom*Math.exp(delta*.001),.85,2.5);},
      cameraControlled:()=>artCameraTouched,
      progress(t,playing){
        const state=(playing?'Art flight':'Art')+' · '+Math.round(t*100)+'%';
        if(artProgress!==state){$('sceneState').textContent=state;artProgress=state;}
      },
      exitArt(){
        artInProgress=false;
        if(resumeDetail){
          resumeDetail=false;
          if(domain==='earth')loadDetail(latitude,longitude);
        }
        reality.leaveLocal();
        for(const [anchor,control,touched] of artRealityControls){
          control.removeEventListener('click',touched);anchor.replaceWith(control);
        }
        artRealityControls.length=0;
        lenses.find(b=>b.dataset.lens==='free').textContent='Free';
        lenses.find(b=>b.dataset.lens==='follow').hidden=false;
        chooseCamera(previousReality?'reality':previousLens);
      },
      ship,boarding,updateLandingGear,setCockpitHull,setUnderway,
      restoreFlight(){
        setUnderway(domain==='space' || isFlying || driving || medium==='surface');
        updateLandingGear(domain==='earth' && !isFlying && medium==='air');
      }}
  });
  // The projector receives a rolling second of poses from the same camera
  // spline. It cannot select a route or advance beyond the supplied poses.
  const glLayer=window.NautilusGL
  const poseCount = glLayer && typeof glLayer.poseCount === "function" && glLayer.poseCount() === 91 ? 91 : 16;
  let glVisible=false,glSent=false
  const queuedRoute=new Float64Array(poseCount)
  let queuedPass=null,queuedAt=0,queuedHold=false
  function drawProjector(pass) {
    if(!glLayer)return false
    const enabled=pass && pass.distance<0 && !pass.section && !pass.scan && !projectionMode
    if(!enabled&&!glSent)return false
    // A six-second queue only needs periodic replenishment. Always submit
    // immediately on a seek, hold change, new route or surface transition.
    const now = performance.now()
    if(enabled && glVisible && poseCount===91 && queuedPass===pass &&
        queuedHold===pass.held && now-queuedAt<1200){
      const elapsed=(now-queuedAt)/1000
      const step=Math.min(89,Math.floor(elapsed*15))
      const expected=queuedRoute[step]+(queuedRoute[step+1]-queuedRoute[step])*(elapsed*15-step)
      if(Math.abs(expected+pass.distance)<.025)return true
    }
    queuedPass=enabled?pass:null
    queuedAt=now
    queuedHold=enabled && pass.held
    const batch=[]
    if(enabled){
      let remaining=-pass.distance
      for(let k=0;k<poseCount;k++){
        queuedRoute[k]=remaining
        const p=approachPath.pose(remaining)
        const horizontal=Math.max(.004,Math.cos(p.pitch))
        const dir=V(horizontal*Math.cos(p.yaw),Math.sin(p.pitch),-horizontal*Math.sin(p.yaw))
        for(const v of [p.pos,p.eye,p.target,dir]){
          v.applyAxisAngle(passageUp,northStair)
          batch.push(v.x.toFixed(4),v.y.toFixed(4),v.z.toFixed(4))
        }
        batch.push((1-.74*p.shaft).toFixed(3))
        if(!pass.held)remaining=Math.max(.001,remaining-approachPath.rate(remaining)/15)
      }
    }
    glSent=!!enabled
    const status=glLayer.submit(batch.join(','))
    if(!!status!==glVisible){
      glVisible=!!status
      document.documentElement.style.background=glVisible?'transparent':''
      canvas.style.opacity=glVisible?'0':''
      sampleStart=drawn=0
    }
    if(status) transit.frame(true);
    if(status && renderStats.textContent!==status)renderStats.textContent=status
    return glVisible||glSent
  }
  const renderStats=document.createElement('span')
  renderStats.id='renderStats'
  renderStats.title='3D render resolution and frames per second'
  renderStats.style.cssText='position:absolute;z-index:4;top:calc(env(safe-area-inset-top,0px) + 6px);right:calc(env(safe-area-inset-right,0px) + 8px);background:#061525da;color:#a8efdf;border-radius:7px;padding:4px 8px;font:600 clamp(10px,1vw,15px)/1.3 monospace;pointer-events:none;white-space:nowrap'
  $('world').append(renderStats)
  let sampleStart=0,drawn=0  // Adjust only the WebGL drawing buffer. The CSS viewport, lens, flight
  // clock, native surfaces and dashboard keep their original coordinates.
  const renderScales=[1,.85,.72]
  let pressure=0, headroom=0, scaleIndex=0
  function sampleGraphics(fps){
    if(document.hidden || glVisible || document.getElementById('artFilm')?.open){
      pressure=headroom=0
      return
    }
    pressure=fps<28?pressure+1:0
    headroom=fps>44?headroom+1:0
    if(pressure>=2){
      scaleIndex=Math.min(renderScales.length-1,scaleIndex+1)
      pressure=0
    }else if(headroom>=4){
      scaleIndex=Math.max(0,scaleIndex-1)
      headroom=0
    }
  }
  document.addEventListener('visibilitychange',()=>{sampleStart=drawn=pressure=headroom=0})
  function recordFrame(){
    transit.frame();
    const stamp=performance.now()
    if(!sampleStart){
      sampleStart=stamp
      renderStats.textContent=hy320f?'Warming up…'
        :canvas.width+'×'+canvas.height+' · — FPS'
      return
    }
    drawn++
    const elapsed=stamp-sampleStart
    if(elapsed<1000)return
    const fps=drawn*1000/elapsed
    renderStats.textContent=hy320f?bootBadge(fps)
      :canvas.width+'×'+canvas.height+' · '+fps.toFixed(1)+' FPS'
    if(hy320f && !firstFrameAt){ firstFrameAt=stamp; revealBoot() }
    if(projectorGPU)adaptProjector(paintings.active,fps)
    else sampleGraphics(fps)
    drawn=0
    sampleStart=stamp
  }
  const planetTour=installPlanets({renderer,camera,lenses,markLens,recordFrame,
    vehicle:{ship,cabin,boarding,updateLandingGear,setCockpitHull,setUnderway,updateGimbals,
      restoreFlight(){setUnderway(domain==='space'||isFlying||driving||medium==='surface')}},
    enter(){
      if(paintings.active)$('paintingHelm')?.querySelector('button')?.click()
      for(const d of displays)d.open=false
      endLandmarkInspection();reality.hide();stopTheme()
    },
    showNative(status){glSent=glVisible=!!status;canvas.style.opacity=status?"0":"";document.documentElement.style.background=status?"transparent":""},
    leave(){last=performance.now();nextDisplay=0;sync()}
  })
  if(route.get('tour')==='planets')setTimeout(()=>document.dispatchEvent(new Event('planet-tour')),0)
  if (hy320f) {
    // Compile the world's shader programs without blocking the main thread
    // (KHR_parallel_shader_compile where the driver offers it). Mali stalls
    // for minutes when the first frame compiles everything at once; this
    // keeps the boot overlay live and the first frame cheap.
    if (bootStatus && !bootDismissed) bootStatus.textContent = 'Compiling world shaders…'
    try { await renderer.compileAsync(viewScene, camera) } catch {}
    try { await renderer.compileAsync(viewScene, displayCamera) } catch {}
    if (bootStatus && !bootDismissed) bootStatus.textContent = 'World ready.'
  }
  renderer.setAnimationLoop(now => {
    // Changing the ratio clears the drawing buffer. Do it before drawing.
    const nextRatio=sceneRatio*renderScales[scaleIndex]
    if(!projectorGPU && !graphicsPaused && !glVisible && renderer.getPixelRatio()!==nextRatio){
      renderer.setPixelRatio(nextRatio)
    }
    if (transforming && planetTour.active) toggleTransform(false);
    if(planetTour.active){
      last=now
      planetTour.step(now)
      return
    }
    if(graphicsPaused)return;
    if(glLayer && !insideCastillo && $('world').dataset.loadingSite){last=now;return}
    if(glVisible && insideCastillo?.distance<0 && !insideCastillo.section && now-last<250)return;
    if(glVisible && insideCastillo?.distance<-.6 && !insideCastillo.section && !flightDrawer.open && !navigationDrawer.open && !scienceDrawer.open){
      const step=clamp((now-last)/1000,0,(poseCount-1)/15)
      last=now
      drawCastillo(step)
      drawProjector(insideCastillo)
      return
    }
    if (bodyActive) dimension.control.hidden = true;
    // Keep steering physics on elapsed time while limiting sustained mobile draw load.
    if(compactGpu && driving && !bodyActive && now-last<30)return;
    if (projectionMode && now - last < 31) return;
    const exterior = realitySelected && domain === 'earth' &&
      !projectionMode && !atlasTarget && !bodyActive && !inspectedLandmark && !scienceView &&
      !paintings.active && !staffCoaster.active && !planetTour.active;
    const inWater = exterior && (medium === 'surface' || medium === 'water');
    swimming = inWater && swimEnabled;
    $('swimForm').hidden = !inWater;
    $('swimForm').textContent = swimming ? 'Ship form' : 'Swim as Axolotl';
    if (swimming) {
      standardRig ??= createTransformation(nautilus);
      swimClock += clamp((now-last)/1000,0,.1)*(.38+1.26*Math.min(1,speed/(surfaceSpeed*hullFactor())));
    }
    const canUseArms = exterior && !train && medium === 'air';
    const canTransform = canUseArms && !driving && !isFlying;
    const earthGlobe=realitySelected && atlasTarget?.name==='Earth' && !bodyActive && !scienceView;
    $('formDial').hidden=!(canTransform || earthGlobe) || projectionMode || $('hudToggle').getAttribute('aria-pressed')==='false';
    $('shipTools').hidden = (!canUseArms && !inWater) || transforming;
    deploy.hidden = !canUseArms;
    $('armReachLabel').hidden = grip.hidden = !canUseArms || !extended;
    $('transformShip').hidden = $('axMode').hidden = $('dogMode').hidden = !canTransform;
    if (shipArms && !transforming) {
      const step = clamp((now-last)/1000,0,.1);
      const target = extended ? reach.valueAsNumber/100 : 0;
      armReach += clamp(target-armReach,-step*.72,step*.72);
      grasp += clamp(Number(closed)-grasp,-step*3,step*3);
      shipArms.pose(canUseArms ? armReach : 0,grasp);
    }
    if (transforming && !canTransform) toggleTransform(false);
    if (canTransform && autoTransform) {
      autoTransform = false;
      toggleTransform(true,route.get('transform'));
      if(route.get('transform')==='train') selectForm(TRAIN);
      else if(route.get('dial')==='1') selectForm(0);
    }
    const normalShip=!transforming || (pilot?.form===0 && !pilot.changing && !pilot.dive);
    const worldFlight=canUseArms && isFlying && !orbitAscent &&
      $('hudToggle').getAttribute('aria-pressed')!=='false';
    if(!transforming && !worldFlight && (stickX || stickY)) resetStick();
    $('shoreControls').hidden=$('formDial').hidden && !worldFlight;
    $('shoreControls').classList.toggle('parked',!transforming && !worldFlight);
    $('blastoffDial').hidden=!normalShip || worldFlight;
    if(!transforming){
      $('shoreDive').hidden=true;
      if(worldFlight) $('shoreAction').textContent='Pitch / turn';
    }
    if (transforming) {
      const forward=stickY || Number(heldKeys.has('KeyW'))-Number(heldKeys.has('KeyS')) || demand('up','down');
      const steer=stickX || Number(heldKeys.has('KeyD'))-Number(heldKeys.has('KeyA')) || demand('right','left');
      if(!pilot && (Math.abs(forward)>.08 || Math.abs(steer)>.08)) selectForm(currentForm());
      if(pilot){
        const step=clamp((now-last)/1000,0,.08);
        advancePilot(pilot,step,forward,steer);
        elapsed=formDial.time(pilot.destination);
        motionTime=26.65+pilot.stroke;
      }
      if (playing) {
        const advance = clamp((now-last)/1000,0,.25);
        motionTime += advance;
        elapsed = Math.min(dogMode ? 5 : axMode ? 4 : duration, elapsed + advance);
      }
      if (playing && elapsed >= duration) setPlayback(false);
      timeline.value = elapsed;
      const stage=pilot ? pilot.destination : currentForm();
      formDial.sync(stage);
      const changing=pilot?.changing;
      const jetpack=pilot?.form===3 && !changing;
      const locomotive=pilot?.form===TRAIN && !changing;
      $('shoreDive').hidden=!locomotive && !jetpack && !pilot?.canDive;
      $('shoreDive').textContent=locomotive ? 'Routes' : jetpack ? (pilot.flying?'Land':'Fly') : pilot?.diving?'Surface':'Dive';
      const afloat=pilot && pilot.water>.45;
      $('shoreAction').textContent=changing?'Transforming':pilot?.flying?'Fly':afloat && stage===2?'Swim':
        afloat && stage===3?'Wade':afloat && stage===0?'Cruise':['Drive','Run','Crawl','Walk','Fly',afloat?'Sail':'Launch',pilot?.dive?'Dive':afloat?'Cruise':'Launch','Train'][stage];
      $('transformStage').textContent=(stage+1)+' / '+formDial.count+' · '+(changing?'→ ':'')+formDial.name(stage);
    }
    const approachDt=clamp((now-last)/1000,0,.5)
    const dt = clamp((now - last) / 1000, 0, .08);
    last = now;
    if (artMode !== paintings.active) adaptProjector(paintings.active,30)
    if (paintings.active) {
      last=now;
      paintings.step(dt, Math.min(approachDt, .2));
      recordFrame();
      return;
    }
    if(!midiEngine && (realitySelected || isFlying || driving || running || bodyActive))
      midiEngine=bindBeatEngine(()=>
      !insideCastillo && !paintings.active && !transit.active &&
      !displays.some(d=>d.open) && !document.querySelector('dialog[open]') &&
      (bodyActive ? bodyMode?.flying : domain==='space' ? running :
        isFlying || driving || medium==='surface'))
    const boost=midiEngine?.power()||0
    if(boost!==midiBoost){
      const previous=Math.round(enginePower()*100)
      midiBoost=boost
      if(previous!==Math.round(enginePower()*100))updateThrottleReadout()
    }
    pollHotas();
    if(domain==='earth' && !staffCoaster.active)siteThemes?.travel(latitude/radians,longitude/radians);
    if(staffCoaster.active){
      const telemetry=staffCoaster.update(dt,demand('up','down'))
      ship.visible=true;cabin.visible=false;setCockpitHull(false)
      reality.update({...telemetry,origin:ship.position,dt,zoom:cameraZoom,yaw:cameraYaw,
        tilt:cameraPitch,turnRate:0,vertical:0,flying:true,driving:false,landing:false,
        sun:earthSun.intensity,hullSize:flight.size,chaseScale:flight.chase,
        navigation:'Musical Staff Coaster',phase:'Coaster',throttle:0})
      staffCoaster.faceCamera(camera)
      renderer.render(earth,camera)
      recordFrame()
      return
    }
    if (realitySelected && hotas.rocker) cameraZoom = clamp(cameraZoom * Math.exp(hotas.rocker * dt), .85, 2.5);
    if (bodyActive || domain !== 'earth' && !atlasTarget) reality.hide();
    if (bodyActive) {
      if (!bodyMode || $('bodyStomachView').open || $('parkRideView').open) return;
      if (touchThrottle) {
        const power = $('power');
        power.valueAsNumber = clamp(power.valueAsNumber + touchThrottle * 65 * dt, 0, 100);
        updateThrottleReadout();
      }
      const turn = demand('right', 'left'), climb = demand('up', 'down');
      if (bodyMode.flying) updateGimbals(dt, -turn, climb);
      else updateGimbals(dt);
      bodyMode.step(dt, enginePower(), turn, climb, now, Number($('rewindRate').value));
      const scene = bodyMode.draw(camera, cameraView, cameraYaw, cameraPitch, cameraZoom);
      sealHatch();
      cabin.getObjectByName('Interior boarding hatch cover').visible = !stairs.visible;
      updatePropellers(bodyMode.submarine, dt, bodyMode.flying ? enginePower() : 0);
      const dashboardVisible = cabin.visible && scene === cabin.parent;
      const fittedHull = bodyMode.digestive && dashboardVisible && ship.parent === scene;
      setCockpitHull(fittedHull);
      if (fittedHull) ship.visible = true;
      const navigation = bodyMode.navigation;
      const orbitVisible = Boolean(navigation?.orbit);
      if (openOrbitHelm.hidden === orbitVisible) openOrbitHelm.hidden = !orbitVisible;
      if (orbitHelm.open && !orbitVisible) orbitHelm.close();
      if (orbitHelm.open && orbitTelemetry.value !== navigation.telemetry) {
        drawBodyMap(orbitMap, navigation, bodyMode.status, bodyMode.instruments);
        orbitTelemetry.value = navigation.telemetry;
      }
      if (dashboardVisible && scienceView) {
        cabin.localToWorld(camera.position.copy(scienceEye));
        sciencePanel.getWorldPosition(sciencePoint);
        camera.lookAt(sciencePoint);
        camera.updateMatrixWorld();
        let extent = 0;
        for (const corner of scienceCorners) {
          cabin.localToWorld(scienceCorner.copy(corner)).applyMatrix4(camera.matrixWorldInverse);
          extent = Math.max(extent, Math.abs(scienceCorner.x / scienceCorner.z / camera.aspect),
            Math.abs(scienceCorner.y / scienceCorner.z));
        }
        camera.fov = clamp(2 * Math.atan(extent * 1.19) / radians, 58, 100);
        camera.updateProjectionMatrix();
      } else if (dashboardVisible && cameraView === 'cockpit' && camera.aspect < .85 && !bodyMode.spacecraft) {
        cabin.localToWorld(camera.position.set(.025, .91, 0));
        cabin.localToWorld(cameraAim.set(.97, .70, orbitVisible ? .10 : 0));
        if (orbitVisible) {
          camera.fov = clamp(camera.fov + 5, 32, 102);
          camera.updateProjectionMatrix();
        }
        camera.lookAt(cameraAim);
        lookAngles.set(cameraPitch, cameraYaw, 0);
        camera.quaternion.multiply(lookRotation.setFromEuler(lookAngles));
        camera.updateMatrixWorld();
      }
      if (dashboardVisible) scaleCabinLights(cabin.scale.y);
      if (now >= nextFlightFeed) {
        nextFlightFeed = now + 130;
        if (!projectionMode && (navigationDrawer.open || now-lastMirrorMap>500)) {
          lastMirrorMap=now;webMap.navigation=null;
          drawBodyMap(webMap, navigation, bodyMode.status, bodyMode.instruments);
          $('miniMapCaption').textContent = navigation?.telemetry || bodyMode.status;
        }
        if (dashboardVisible) {
          drawBodyMap(navigationDisplay.screen, navigation, bodyMode.status, bodyMode.instruments);
          navigationDisplay.texture.needsUpdate = true;
          bridgeInk.fillStyle = '#0a1a2b';
          bridgeInk.fillRect(0, 0, 768, 112);
          bridgeInk.fillStyle = '#b5edff';
          bridgeInk.font = 'bold 37px monospace';
          bridgeInk.fillText(bodyMode.status.toUpperCase(), 20, 46, 725);
          bridgeInk.fillText(bodyMode.instruments, 20, 93, 725);
          bridgeReadout.texture.needsUpdate = true;
        }
        if ((dashboardVisible && !scienceView) || (!projectionMode && flightDrawer.open)) {
          fpvVelocity.set(0, 0, 0);
          fpv.render(scene, now, { velocity: fpvVelocity, scale: ship.scale.y / standardMetres,
            far: camera.far, speedLabel: bodyMode.instruments, headingLabel: '' });
          drawWebFlightFeed();
        }
      }
      trenchControls.hidden = true;
      if (trenchSelection >= 0) selectTrenchWildlife(-1);
      trenchMagnifier.reset();
      trenchExteriorCamera = null;
      inspector.update(camera, 'body');
      renderer.render(scene, camera);
      recordFrame();
      if (now >= nextDisplay) {
        nextDisplay = now + 100;
        bodyMode.updateControls();
      }
      return;
    }
    if (domain === 'earth') {
      const count = streamed.tiles;
      const before = surfaceElevation(latitude, longitude);
      const tajInspection = inspectedLandmark?.id === 'taj-mahal';
      const nearTaj = tajInspection || outward.angleTo(landmarkNormals.get('taj-mahal')) * earthRadius < 1200;
      const terrainLatitude = tajInspection ? inspectedLandmark.latitude * radians : latitude;
      const terrainLongitude = tajInspection ? inspectedLandmark.longitude * radians : longitude;
      if (!diveTransit && !(projectorGPU && insideCastillo)) streamed.update(now, terrainLatitude, terrainLongitude, Math.max(0, altitude - before), canvas.clientHeight, nearTaj);
      positionDetail();
      // Keep landmark models glued to the rebased tangent frame; without this
      // they keep the anchor from when they were first placed.
      landmarkScenery.update(now);
      updateReef(now);
      updateTrench();
      const floor = Math.max(0, surfaceElevation(latitude, longitude));
      if (!isFlying && !driving && medium !== 'surface') altitude = floor + landingClearance;
      if (count !== streamed.tiles || $('terrainDataCredit').hidden === Boolean(streamed.tiles) ||
          $('terrainImageryCredit').hidden === Boolean(streamed.photos)) {
        $('terrainDataCredit').hidden = streamed.tiles === 0;
        $('terrainImageryCredit').hidden = streamed.photos === 0;
      }
    }
    if(train && (!driving || domain!=='earth'))leaveTrain();
    const awaitingTerrain = !historic && tourReadyAt && transit.active &&
      transit.terrain(streamed.tiles >= 12 && Number.isFinite(streamed.sample(latitude,longitude)));
    const tourWarmingUp = awaitingTerrain || (!historic && tourReadyAt && now < tourDeadline && (now < tourReadyAt || streamed.tiles < 12));
    if (!projectionMode && !tourWarmingUp) {
      if (touchThrottle) {
        const power = $('power');
        power.valueAsNumber = clamp(power.valueAsNumber + touchThrottle * 65 * dt, 0, 100);
        updateThrottleReadout();
      }
      let remaining = dt * Number($('time').value);
      while (remaining > 0) {
        const step = Math.min(.045, remaining);
        if (domain === 'earth') advanceEarth(step);
        else advanceSpace(step);
        remaining -= step;
      }
      if(train){
        track(train,railPosition,now,.81*flight.metres);
        const label=trainLabel(train,speed);
        if($('trainStatus').textContent!==label)$('trainStatus').textContent=label;
      }
      if (diveTransit && anchor.distanceTo(outward) * earthRadius > 110000) rebase();
      publishFlight(now, () => ({
        domain, isFlying, driving, latitude, longitude, altitude, pitch, bank, vertical, medium,
        running, speed, spaceSpeed, throttle: $('power').valueAsNumber,
        forward: forward.toArray(), galactic: galactic.toArray(), galacticYaw, galacticPitch,
        dive: diveNavigation && { id: diveNavigation.course.id, progress: diveNavigation.progress, phase: diveNavigation.phase }
      }));
    }
    updateViewScene();
    if (domain === 'earth') {
      flight.applyScale(ship);
      const near = .22 * hullFactor();
      if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
      if (medium === 'surface') altitude = floatingHeight;
      earthView(dt);
      drawCastillo(insideCastillo?.distance<0 ? approachDt : dt);
      if(streets.active && meteorModel){
        streets.update(camera,meteorModel,cameraYaw,cameraPitch,dt)
        ship.visible=cabin.visible=false
      }
      if(swim.active){
        swim.update(dt,camera,cameraYaw,cameraPitch);
        ship.visible=cabin.visible=false;
      }
      const tangentEast=eastAt(longitude);
      photoEast.set(tangentEast.dot(east),tangentEast.dot(south)).normalize();
      roadPhotos.update(now,latitude,longitude,ship.position,photoEast,sight,speed,
        altitude-Math.max(0,surfaceElevation(latitude,longitude)),
        medium==='air' && !inspectedLandmark && !diveTransit && !tourWarmingUp,driving);
      updateEarthStars(now);
      landmarkScenery.update(now);
      if(templeModel&&insideCastillo?.distance>=templeEnd+.73)templeModel.visible=false
      if(chichenGrounds){
        chichenGrounds.visible=inspectedLandmark?.id==='el-castillo'&&!insideCastillo?.section&&!(insideCastillo?.distance>=templeEnd+.73)
        $('chichenImagery').hidden=!chichenGrounds.visible
        if(chichenGrounds.visible)chichenGrounds.position.copy(landmarkScenery.place(inspectedLandmark))
      }
      updateWeatherPosition(now);
      const heightAboveTerrain = altitude - Math.max(0, surfaceElevation(latitude, longitude));
      const waterDepth = seaHeight(camera.position.x, camera.position.z) - camera.position.y;
      const cameraSubmerged = waterDepth > 0;
      const immersion = smooth(waterDepth, -.48, .65);
      const nearSurface = weatherEnabled.checked && !cameraSubmerged && medium !== 'water' && heightAboveTerrain < 3200;
      const localAir=updateIslandWeather(dt,camera.position,
        inspectedLandmark?.id==='atlantis' && dimension.fae && !cameraSubmerged,daylight,streets.active || orbit.radius<180)
      daylight.update(now, latitude / radians, longitude / radians, ship.position,
        localAir ?? (nearSurface ? atmosphere : {}), immersion);
      if(localAir){
        const density=Math.max(.000011,1/(localAir.visibility*.6))
        earth.fog.density=streets.active?density:Math.min(density,.68/Math.max(1,orbit.radius))
      }
      // The overview looks down from above most of the atmosphere.
      if (inspectedLandmark?.id === 'atlantis' && !dimension.fae && !islandOverview) {
        if(swim.active){
          earth.fog.density=.046;
          earth.background.setHex(0x042537);
          earth.fog.color.copy(earth.background);
        }else earth.fog.density = .003;
      }
      if (islandOverview) earth.fog.density = Math.min(earth.fog.density, .28 / camera.position.distanceTo(cameraAim));
      waterSky.value.copy(earth.background).lerp(waterHaze, .18);
      weather.update(dt, camera.position, ship.position, nearSurface && !localAir);
      const birdSpot = birdFlocks.update(now, dt, {
        latitude, longitude, altitude, east, south, outward, camera, surfaceElevation, layer, domain,
        sunElevation: () => solarPosition(daylight.instant(), latitude / radians, longitude / radians).elevation });
      if (birdSpot) inspector.open(birdSpot.detail, birdSpot.point, layer);
      const plantSpot = flora.update(now, dt, {
        latitude, longitude, altitude, east, south, outward, camera, surfaceElevation, layer, domain });
      if (plantSpot) inspector.open(plantSpot.detail, plantSpot.point, layer);
      // The science station doubles as the bird watch dial when nothing else
      // is under inspection.
      if (!projectionMode && cabin.visible && $('objectInfo').hidden && now >= nextBirdDial) {
        nextBirdDial = now + 420;
        const dial = birdFlocks.dial();
        if (dial.inView.length || dial.life.species > 0) {
          drawBirdReadout(scienceDisplay.screen, dial);
          scienceDisplay.texture.needsUpdate = true;
          scienceDisplay.screen.hidden = false;
          $('scienceEmpty').hidden = true;
        }
      }
      const atReef = medium === 'water' && Number.isFinite(reef?.elevation(latitude, longitude));
      const reefSurfaceVisible = atReef || (cameraSubmerged && reef?.group.visible);
      reefWater.value = reefSurfaceVisible ? Math.min(1, earthSun.intensity * 1.55) : 0;
      waterClock.value = now / 1000;
      const atTrench = medium === 'water' && trench?.group.visible;
      const nearSurvey = atTrench && altitude < -10000 &&
        altitude - trench.elevation(latitude, longitude) < 45 &&
        outward.distanceTo(trenchPoint) * earthRadius < 90;
      trenchControls.hidden = !nearSurvey || projectionMode;
      if (!nearSurvey && trenchSelection >= 0) selectTrenchWildlife(-1);
      if (trench) {
        trench.wildlife.group.visible = Boolean(nearSurvey);
        trench.wildlife.update(now / 1000, trenchSelection);
        activeTrenchCamera = trenchSelection >= 0 && nearSurvey ?
          trench.wildlife.view(trenchSelection, 1) : null;
      }
      trenchExteriorCamera = trenchMagnifier.update(dt, activeTrenchCamera, camera);
      const atRossSea = updateRossSquid(now);
      const dark = atTrench || atRossSea || diveTransit ? smooth(waterDepth, 10, 940) : 0;
      if (dark) {
        earth.background.lerp(trenchHaze, dark);
        earth.fog.color.copy(earth.background);
        earth.fog.density = mix(.012, .020, dark);
        skyLight.intensity = Math.min(skyLight.intensity, mix(.8, .22, dark));
        earthSun.intensity = Math.min(earthSun.intensity, mix(.64, 0, dark));
      }
      diveFill.intensity = atReef ? .12 + earthSun.intensity * 1.15 : atTrench ? .20 * dark : 0;
      trenchDeckLight.intensity = dark * 470;
      trenchSurveyLight.intensity = dark * (atRossSea ? 980 : 2450);
      if (dark) {
        trenchDeckLight.position.set(-8, 9, 3).applyQuaternion(ship.quaternion).add(ship.position);
        trenchSurveyLight.position.set(10, 2.8, 0).applyQuaternion(ship.quaternion).add(ship.position);
        trenchLampAim.set(25, -10, -3).applyQuaternion(ship.quaternion);
        trenchSurveyLight.target.position.copy(trenchSurveyLight.position).add(trenchLampAim);
        if (atRossSea && rossSquid.group.visible) trenchSurveyLight.target.position.copy(rossSquid.group.position);
      }
      trenchMotes.visible = Boolean((atTrench || atRossSea || diveTransit) && dark > .1);
      if (trenchMotes.visible) {
        trenchMotes.position.copy(ship.position);
        trenchMotes.position.y += Math.sin(now * .00055) * 1.5;
        trenchMotes.rotation.y = now * .000016;
      }
      if(roadPhotos.visible){
        $('terrainDataCredit').hidden=false;
        $('terrainImageryCredit').hidden=false;
      }
      $('trenchCredit').hidden = !atTrench;
      updateDiveLights(medium === 'water', ship.quaternion, dt);
      $('reefCredit').hidden = !atReef;
      $('terrainCredits').hidden = !atReef && !atTrench && !roadPhotos.visible && streamed.tiles === 0;
      $('worldWeather').hidden = false;
    } else {
      trenchControls.hidden = true;
      if (trenchSelection >= 0) selectTrenchWildlife(-1);
      trenchMagnifier.reset();
      trenchExteriorCamera = null;
      $('terrainDataCredit').hidden = $('terrainImageryCredit').hidden = true;
      $('worldWeather').hidden = $('terrainCredits').hidden = $('reefCredit').hidden = $('trenchCredit').hidden = true;
      if (weatherSite) clearWeather();
      updateDiveLights(false, ship.quaternion, dt);
      spaceView(dt);
      sealHatch();
      cabin.getObjectByName('Interior boarding hatch cover').visible = !stairs.visible;
    }
    const earthOrbit=Boolean(atlasTarget && (atlasTarget.name==='Earth' || atlasTarget.coast))
    dimension.control.hidden = projectionMode || bodyActive || (domain !== 'earth' && !earthOrbit);
    dimension.control.toggleAttribute('data-orbit',earthOrbit)
    $('coastStops').hidden=$('coastFlight').hidden=!earthOrbit
    const dateLabel=dimension.control.querySelector('button[value=past] small')
    const flightYear=!earthOrbit && dimension.mode==='past' ? yearLabel(dimension.year) : yearLabel(earliest)
    if(dateLabel.textContent!==flightYear)dateLabel.textContent=flightYear
    const webFlightVisible = !projectionMode && flightDrawer.open;
    if ((webFlightVisible || !activeTrenchCamera && ['cockpit', 'rearLeft', 'rearRight'].includes(cameraView)) && now >= nextFlightFeed) {
      nextFlightFeed = now + (webFlightVisible ? 130 : 72);
      renderFlightMonitor(now);
      drawWebFlightFeed();
    }
    updateAtlas();
    if(atlas){
    const underway=String(running||driving||isFlying||bodyActive||orbitAscent)
    if($('world').dataset.underway!==underway)$('world').dataset.underway=underway
    $('sceneDock').hidden=$('atlasDock').hidden;
    const state=train?'Train':shoreState ? (shoreState.dive>.1 ? 'Diving' : $('transformStage').textContent.split(' · ')[1]) : nublarView?'Island overview':atlasTarget?'Orbit':domain==='space'?(running?'Warp':'Coasting'):driving?'Driving':isFlying?'Flying':medium==='surface'?'Afloat':'Parked'
    const tourSite = insideCastillo && (insideCastillo.destination || inspectedLandmark);
    atlas.update(insideCastillo ? "Tour" : state,!!atlasTarget&&realitySelected&&!$('sceneDock').hidden, tourSite);
    }
    camera.updateMatrixWorld();
    const displayCamera = transit.camera(trenchExteriorCamera ?? camera);
    inspector.update(displayCamera, layer);
    const showExteriorCabin = !train && !swimming && !transforming && !(projectorGPU && insideCastillo) && !cabin.visible && ship.visible && (stairs.visible || glassTransparency.valueAsNumber > 0);
    if (showExteriorCabin) {
      cabin.position.copy(ship.position);
      cabin.quaternion.copy(ship.quaternion);
      cabin.scale.copy(ship.scale).multiplyScalar(.993);
      cabin.visible = true;
    }
    if(!insideCastillo){
      const present=domain==='earth'&&!bodyActive&&!nublarView&&!dimension.fae
      const nearIsland=present&&!inspectedLandmark&&!isFlying&&outward.angleTo(landmarkNormals.get('isla-nublar'))*earthRadius<2500
      setFae(present&&inspectedLandmark?.id==='atlantis'?'Atlantis':nearIsland?'Isla Nublar':'')
    }
    updateFae(now)
    const activeRig = train ? sequenceRig : swimming ? standardRig : rig;
    const showRig = (train || transforming || swimming) && ship.visible && !cabin.visible;
    if (showRig) {
      if (swimming && medium === 'water') activeRig.root.add(swimFill);
      if (train) activeRig.pose(pilotPose(railPilot),0,railPilot.clock,{manual:railPilot,land:0});
      else if (swimming) activeRig.pose(4,0,swimClock);
      else if(shoreState) activeRig.pose(pilot ? pilotPose(pilot) : shorePose(elapsed),armReach,motionTime,shoreState);
      else activeRig.pose(elapsed,armReach,motionTime);
      activeRig.root.position.copy(ship.position);
      activeRig.root.scale.copy(ship.scale);
      activeRig.root.quaternion.copy(ship.quaternion);
      if (swimming) {
        activeRig.root.rotateY(.075*Math.sin(Math.PI*swimClock));
        activeRig.root.rotateX(.045*Math.sin(2*Math.PI*swimClock));
      }
      if(train) activeRig.root.position.y+=.18;
      if(shoreState && !train) shore.place(activeRig.root,shoreState,elapsed);
      else ship.parent.add(activeRig.root);
      ship.visible = false;
    }
    const presented=drawProjector(insideCastillo)
    if(shoreState && showRig && !presented){
      renderer.render(shore.scene,displayCamera);
    }else if(presented){
      // The HUD, controls and station displays still update below.
    }else if(insideCastillo?.section&&drawSection){
      drawSection(renderer,camera.aspect,cameraYaw,cameraPitch,cameraZoom)
    }else if(inspectedLandmark?.id==='chan-hol'){
      const cave=portModel.userData;
      reality.instruments({phase:cave.inFae?'Fae · Xibalba':'Survey reconstruction',
        navigation:cave.inFae?'To El Castillo':'Chan Hol · '+(cave.journey?'north':$('chanRoute').value),
        speed:portPlaying?3:0,height:portModel.userData.height??0,depth:portModel.userData.height<-.3?-portModel.userData.height-.3:null,heading:portModel.userData.heading??0});
      renderer.render(viewScene,displayCamera);
    }else if(inspectedLandmark?.id==='port-royal'){
      reality.instruments({phase:'Guided flight',navigation:'Port Royal · 1692',speed:portPlaying?4:0,
        height:2,heading:0});
      renderer.render(viewScene,displayCamera);
    }else if(inspectedLandmark?.id==='qin-estate'&&qinEstate){
      reality.instruments({phase:qinEstate.index?'Fae':'Reality',navigation:'Mount Li Estate',speed:0,height:0,heading:cameraYaw});
      qinEstate.draw(renderer,now,camera.aspect,cameraYaw,cameraPitch,cameraZoom);
    }else if(inspectedLandmark?.id==='xibalba'){
      reality.instruments({phase:'Fae',navigation:'Xibalba',speed:0,height:0,heading:cameraYaw})
      xibalba.draw(renderer,now,camera.aspect,cameraYaw,cameraPitch,cameraZoom,ship)
    }
    else if(insideCastillo?.under){
      const previous=viewScene.fog
      diveFog.density=.133*insideCastillo.under
      viewScene.fog=diveFog
      renderer.render(viewScene,displayCamera)
      viewScene.fog=previous
    }else renderer.render(viewScene, displayCamera);
    if (showRig) {
      swimFill.removeFromParent();
      activeRig.root.removeFromParent();
      ship.visible = true;
    }
    if(!presented)recordFrame();
    const faeView=insideCastillo?.destination?'':nublarView?'nublar':dimension.fae && domain==='earth'?(inspectedLandmark?.id || 'fae'):'';
    if(faeView!==lastFae){
      lastFae=faeView;
      dreamStart=faeView?now:-Infinity;
    }
    if(pendingFae)dreamWarp(renderer,(now-pendingFae.start)/3000)
    else if(dreamStart!==-Infinity){
      const phase=.5+(now-dreamStart)/3000;
      dreamWarp(renderer,phase);
      if(phase>=1)dreamStart=-Infinity;
    }
    if(navigationDrawer.classList.contains('expanded') && (atlasTarget||nublarView)){
      const preview=$('stationScene')
      if(preview){
        preview.hidden=false
        webMap.hidden=true
        if(now-lastStationImage>180){
          lastStationImage=now
          const ctx=preview.getContext('2d')
          const scale=Math.min(preview.width/canvas.width,preview.height/canvas.height)
          const w=canvas.width*scale,h=canvas.height*scale
          ctx.clearRect(0,0,preview.width,preview.height)
          ctx.drawImage(canvas,(preview.width-w)/2,(preview.height-h)/2,w,h)
        }
      }
    }else if($('stationScene')){
      $('stationScene').hidden=true
      webMap.hidden=false
    }
    if (showExteriorCabin) {
      cabin.scale.copy(ship.scale);
      cabin.visible = false;
    }
    if (activeTrenchCamera) {
      $('objectMarker').hidden = true;
      trenchMagnifier.render(renderer, viewScene, activeTrenchCamera, now);
    }
    if (now < nextDisplay) return;
    nextDisplay = now + 100;
    if (!projectionMode) {
      updateTouchPilot();
      updateWaterControls();
    }
    const mirrorMap=!projectionMode && now-lastMirrorMap>500
    if(mirrorMap)lastMirrorMap=now
    if (navigationDrawer.open || cabin.visible || mirrorMap) {
      const mapState = layer === 'earth' ? {
        layer, latitude: latitude / radians, longitude: longitude / radians, altitude,
        heading: Math.atan2(forward.dot(eastAt(longitude)), -forward.dot(south)),
        earthTarget: course?.type === 'earth' ? course : null, aerialMap: detail?.map
      } : { layer, position: galactic, yaw: galacticYaw, spaceTarget: course ? spaceTarget() : null };
      const dive = layer === 'earth' && medium === 'water' && diveNavigation && { ...mapState, ...diveNavigation };
      if (!projectionMode && (navigationDrawer.open || mirrorMap)) {
        if(!dive && layer==='earth'){
          const dir=camera.getWorldDirection(new THREE.Vector3());
          const eye=camera.position,ground=surfaceElevation(latitude,longitude);
          webMap.navigation={...mapState,stamp:now,localOnly:!mapState.earthTarget,
            earthTarget:mapState.earthTarget||{latitude:mapState.latitude,longitude:mapState.longitude},
            view:[eye.x-ship.position.x,ship.position.z-eye.z,eye.y-ground,
              Math.atan2(dir.x,-dir.z),Math.asin(clamp(-dir.y,-1,1)),camera.getEffectiveFOV(),camera.aspect]};
        }else webMap.navigation=null;
        if(navigationDrawer.classList.contains('expanded')&&(atlasTarget||nublarView)){
          $('miniMapCaption').textContent=$('sceneTitle').textContent+' · '+$('sceneState').textContent
        }else{
        if (dive) drawDiveMiniMap(dive);
        $('miniMapCaption').textContent = dive ? 'Underwater route · ' + dive.phase : drawWebMap(mapState);
        }
      }
      if (cabin.visible) {
        if (dive) drawDiveNavigation(dive);
        else drawNavigation(mapState);
        navigationDisplay.texture.needsUpdate = true;
        drawBridgeReadout();
      }
    }
    updateCourseDisplay();
    $('flightLayer').textContent = domain === 'earth' ? earthLayer() :
      { solar: 'Solar system', galaxy: 'Galaxy', universe: 'Universe' }[layer];
    if (domain === 'earth') {
      const heightLabel = altitude >= 0 ? `MSL ${Math.round(altitude)} m` : `Depth ${Math.round(-altitude)} m`;
      const movementLabel = diveTransit || trenchGuide ? 'Time compressed' : `${Math.round(speed * 3.6)} km/h`;
      $('instruments').textContent = `${(latitude / radians).toFixed(4)}°, ${(longitude / radians).toFixed(4)}° · ${heightLabel} · ${movementLabel}`;
    } else if (layer === 'solar') {
      solarCoordinates(galactic, solarApproach);
      let nearest, range = .012 * auMetres;
      for (const planet of solarPlanets) {
        const altitudeAbove = solarApproach.distanceTo(planetCenters.get(planet.id)) * auMetres - planet.radius;
        if (altitudeAbove < range) {
          nearest = planet;
          range = altitudeAbove;
        }
      }
      const distance = nearest ? `${Math.max(0, Math.round(range / 1000)).toLocaleString()} km above ${nearest.name}` :
        `${solarApproach.length().toFixed(3)} AU from Sun`;
      $('instruments').textContent = `${distance} · ${solarSpeedLabel()}`;
    } else {
      $('instruments').textContent = `${Math.round(galactic.distanceTo(sunPosition)).toLocaleString()} ly from Sun · ${spaceSpeed.toLocaleString(undefined, { maximumFractionDigits: 2 })} ly/s`;
    }
  });
}

start().catch(error => {
  $('status').textContent = error.message || 'Global flight could not start.';
  $('flightDrawer').open = true;
  for (const button of document.querySelectorAll('button')) button.disabled = true;
});
