import {artPulse} from './saucer-art-pulse.js';
import {visitMode} from './saucer-tour-library.js';
import {createRide} from './saucer-ride.js';
import {bindBeatEngine} from './saucer-beat.js';
import {installPlanets} from './planets/tour.js?v=1';
import {installWand} from './saucer-wand.js';
import { transit } from './saucer-transit.js?v=1';
import { restoreSculptures } from "./xibalba/sculptures.js?v=pbr3";
import { createScan, bubbles } from "./xibalba/scan.js?v=journey1";
import { createSection } from "./xibalba/section.js?v=pbr3";
import { weatherTemple } from "./xibalba/surfaces.js?v=pbr3";
import { loadGrounds, siteApproach, arrivalSeconds } from "./xibalba/grounds.js?v=gles60";
import { createCenote } from "./cenote.js?v=journey1";
import { dreamWarp } from "./dream-warp.js?v=dream1";
import { castilloPose, castilloSpeed, templeEnd, lakeStart, length as passageLength } from "./castillo-path.js?v=journey1";
import { flight, hullFactor, createNautilus, hullLengthScale, hullMetresPerUnit as standardMetres, wheelClearance } from "./nautilus-engine.js";
import { installSizeDial } from "./warp-size.js";
import { installPaintingFlight } from "./painting-flight.js?v=chart12";
import { islandWeather } from "./atlantis-weather.js";
import { cityWalk } from "./atlantis-walk.js";
import { installHorizon } from "./warp-horizon.js";
import { buildNublar } from "./fae-nublar.js?v=508";
import { createSwim } from "./meteor-swim.js";
import { yearLabel, earliest } from "./coast-time.js";
import { loadCoasts, seaDrop } from "./earth-coasts.js";
import { installAtlas } from "./nautilus-atlas.js?v=links1";
import { meteorDimension } from "./meteor-dimension.js";
import { islandHeight, summitDepth, offsets } from "./models/landmarks/great-meteor.js";
import { maxDriveSpeed, driveSpeed } from "./saucer-roads.js?v=439";
import { createRoadImagery } from "./saucer-road-imagery.js?v=442";
import { createDiveNavigation } from "./saucer-dive-navigation.js";
import { colossalSquid, createColossalSquid, rossSeaRoute, rossSeaSquid } from "./saucer-colossal-squid.js";
import { challengerDeep, loadChallengerDeep, trenchDivePose, createTrenchMotes, trenchSurvey } from "./saucer-trench.js?v=3";
import { trenchSpecies } from "./saucer-trench-wildlife.js?v=2";
import { createTrenchMagnifier } from "./saucer-trench-magnifier.js?v=2";
import { gaiaCatalog, gaiaPoints } from "./sky/gaia-starfield.js";
import { drawBodyMap, drawScienceReadout } from "./voyage/body-helm.js?v=3";
import { createDiveLights } from "./saucer-dive-lights.js?v=321";
import { createInspector, nearbySummit, pickSkyPoint, planetDetails, starDetails } from "./saucer-inspect.js?v=390";
import { buildReef, hanaumaBay, loadHanaumaBay } from "./saucer-reef.js?v=319";
import { addSaturnRings } from "./saucer-saturn.js?v=316";
import { createStreamTerrain } from "./saucer-stream-terrain.js?v=438";
import { createSiteWeather } from "./saucer-weather.js?v=315";
import { terrainTour } from "./saucer-terrain-tour.js?v=313";
import { createVehicleCues } from "./saucer-cues.js?v=312";
import { bindPilotVoice, parsePilotSpeech, normalizeSpeech } from "./saucer-voice.js?v=pilot1";
import { landmarks } from "./saucer-landmark-catalog.js?v=cenotegate1";
import { createLandmarkScenery } from "./saucer-landmarks.js?v=xib1";
import { createFlightFeed } from "./saucer-fpv.js?v=309";
import { bindMissions } from "./saucer-missions.js?v=links1";
import * as THREE from "./vendor/three.module.js";
import { createReality, bindRemoteFlight, selectDestinationDimension } from "./saucer-reality.js?v=bridge7";
import { cameraViews, bindCameraViews, setWindowCamera, syncProjection } from "./saucer-projection.js?v=446";
import { watchStationCommands } from "./saucer-crew.js?v=285";
import { bindSaucerPaint } from "./saucer-paint.js?v=444";
import { createHotas } from "./saucer-hotas.js";
import { earthDestinations, galaxies, galacticPosition, createCoursePicker, findNamedDestination, resolveCourse } from "./saucer-destinations.js?v=445";
import { createTerrainHeightSampler, defaultSite, loadLandingTerrain, monumentDriveway } from "./saucer-terrain.js?v=roof10";
import {
  earthRadius,
  atmosphereHeight,
  reentryHeight,
  auMetres,
  auLightYears,
  sunPosition,
  earthPosition,
  solarPlanets,
  orbitalPosition,
  solarCoordinates,
  spaceLayer,
  spaceCruiseSpeed,
  atmosphereEntry
} from "./saucer-flight-scale.js?v=283";
import { bindThumbstick } from "./saucer-thumbsticks.js?v=435";
import { findParking } from "./saucer-parking.js?v=300";
import { createMapPainter } from "./saucer-minimap.js?v=303";
import { createDaylight, solarPosition } from "./saucer-daylight.js?v=346";
const $ = (id) => document.getElementById(id);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const radians = Math.PI / 180;
const solarRenderUnits = 1e7;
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
  if (buffer.byteLength !== width * height * 2) throw new Error("Global relief grid has the wrong size.");
  const elevations = new DataView(buffer);
  const sample = (x, z) => elevations.getInt16((clamp(z, 0, height - 1) * width + wrap(x, width)) * 2, true);
  return (lat, lon) => {
    const u = lon / radians * 4 + width / 2 - 0.5;
    const v = (90 - lat / radians) * 4 - 0.5;
    const x = Math.floor(u), z = Math.floor(v);
    return mix(
      mix(sample(x, z), sample(x + 1, z), u - x),
      mix(sample(x, z + 1), sample(x + 1, z + 1), u - x),
      v - z
    );
  };
}
async function start() {
  let insideCastillo = null;
  const route = new URLSearchParams(location.search);
  if (route.get("landmark") === "xibalba" || route.get("mission") === "place-earth-fae-xibalba") {
    route.set("dimension", "reality");
    route.delete("year");
    history.replaceState(history.state, "", "?" + route + location.hash);
  }
  if ([...route.keys()].every((key) => ["v", "camera", "display"].includes(key)) && (!route.has("camera") || route.get("camera") === "reality")) route.set("atlas", "earth");
  const projectionMode = route.has("projection");
  const cues = !projectionMode && createVehicleCues($("marimbaCues"));
  const flightDrawer = $("flightDrawer"), navigationDrawer = $("navigationDrawer");
  const scienceDrawer = $("scienceDrawer"), warpDrawer = $("warpDrawer");
  const displays = [flightDrawer, navigationDrawer, warpDrawer, scienceDrawer];
  const compactDisplays = matchMedia("(max-width: 720px), (max-height: 530px)");
  let lastDisplay;
  function openDisplay(display2) {
    if (projectionMode) return;
    if (compactDisplays.matches) {
      for (const other of displays) if (other !== display2 && other.open) other.open = false;
    }
    lastDisplay = display2;
    if (!display2.open) display2.open = true;
  }
  document.documentElement.classList.toggle("projected-flight", projectionMode);
  if (!projectionMode) {
    for (const display2 of displays) {
      display2.addEventListener("toggle", () => {
        if (display2.open) openDisplay(display2);
      });
    }
    compactDisplays.addEventListener("change", (event) => {
      if (event.matches) {
        const open = (lastDisplay == null ? void 0 : lastDisplay.open) ? lastDisplay : displays.find((display2) => display2.open);
        if (open) openDisplay(open);
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape" || event.defaultPrevented || document.querySelector("dialog[open]")) return;
      const focused = document.activeElement.closest(".ship-display[open]");
      const display2 = focused || ((lastDisplay == null ? void 0 : lastDisplay.open) ? lastDisplay : displays.find((item) => item.open));
      if (!display2) return;
      display2.open = false;
      display2.querySelector("summary").focus();
    });
  }
  const response = await fetch("./earth-landing/noaa-global-relief.i16");
  if (!response.ok) throw new Error("Global relief could not be loaded.");
  const modernRelief = makeRelief(await response.arrayBuffer());
  let coastGrid, historic = false;
  const elevation = (lat, lon) => historic ? coastGrid.sample(lat / radians, lon / radians) : modernRelief(lat, lon);
  const surveyOffset = () => historic ? dimension.drop : 0;
  const canvas = $("view");
  const projectorGPU = /HY320|Android.*wv.*Chrome\/83\./i.test(navigator.userAgent) || route.has("hy320");
  const compactGpu = projectorGPU || matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0 && /iPhone|iPad|Macintosh/.test(navigator.userAgent);
  // Keep the WebGL canvas synchronized with the projector WebView compositor.
  const context = window.NautilusGL ? canvas.getContext("webgl2", {
    alpha:true, antialias:!compactGpu, desynchronized:false, powerPreference:"high-performance"
  }) : null;
  const renderer = new THREE.WebGLRenderer({ canvas, context, antialias: !compactGpu, logarithmicDepthBuffer: true });
  // Keep text at display resolution. Only resize the 3D drawing buffer.
  const widths = [480, 640, 800, 960, 1280]
  let quality = 2, artMode = false, fastSamples = 0
  const projectorRatio = () => Math.min(1,widths[quality]/Math.max(1,canvas.clientWidth))
  let sceneRatio = projectorGPU ? projectorRatio() : Math.min(devicePixelRatio || 1, projectionMode || compactGpu ? 1 : 1.6);
  function adaptProjector(art, fps) {
    if (!projectorGPU || document.hidden) return
    const previous = quality
    if (art !== artMode) {
      artMode = art
      quality = art ? 1 : 2
      fastSamples = 0
    } else if (fps < 26) {
      quality = Math.max(0,quality-1)
      fastSamples = 0
    } else if (fps > 38) {
      if (++fastSamples >= 4) {
        quality = Math.min(art ? 2 : widths.length-1,quality+1)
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
  solarSystem.background = new THREE.Color(132365);
  const airColor = new THREE.Color(9484768);
  earth.background = airColor;
  earth.fog = new THREE.FogExp2(airColor, 11e-6);
  space.background = new THREE.Color(132365);
  const camera = new THREE.PerspectiveCamera(54, 1, 0.22, 4e5);
  const nautilus = createNautilus({ animateBoarding: true });
  const { cockpit: cabin, display, controls, needles, helmDisplays, yokes, scienceStation } = nautilus.cabin;
  const dashboardButtons = controls.children.filter((part) => part.userData.dashboardAction);
  for (const button of dashboardButtons) {
    const plate = document.createElement("canvas");
    plate.width = 192;
    plate.height = 96;
    const text = plate.getContext("2d");
    text.font = button.name.length === 1 ? "bold 72px system-ui" : "bold 40px system-ui";
    text.textAlign = "center";
    text.textBaseline = "middle";
    text.fillStyle = "#101925";
    text.fillText(button.name, 96, 48, 176);
    const map = new THREE.CanvasTexture(plate);
    map.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.077, 0.046),
      new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })
    );
    label.rotation.y = -Math.PI / 2;
    label.position.x = -95e-4;
    button.add(label);
    button.userData.activeColor = button.material.color.clone();
  }
  function fitScreen(mesh, width = 512, height = 248, screen = document.createElement("canvas")) {
    screen.width = width;
    screen.height = height;
    const texture = new THREE.CanvasTexture(screen);
    texture.colorSpace = THREE.SRGBColorSpace;
    if (mesh !== display && mesh !== helmDisplays.navigation) mesh.material = mesh.material.clone();
    mesh.material.map = texture;
    mesh.material.toneMapped = false;
    mesh.material.color.set(16777215);
    return { screen, texture };
  }
  const bridgeReadout = fitScreen(display, 768, 112);
  const bridgeInk = bridgeReadout.screen.getContext("2d");
  const navigationDisplay = fitScreen(helmDisplays.navigation);
  const drawNavigation = createMapPainter(navigationDisplay.screen);
  const drawDiveNavigation = createDiveNavigation(navigationDisplay.screen);
  let lastStationImage = 0;
  let lastMirrorMap = 0;
  const webMap = $("miniMapCanvas");
  const drawWebMap = !projectionMode && createMapPainter(webMap);
  const drawDiveMiniMap = !projectionMode && createDiveNavigation(webMap);
  const orbitHelm = $("orbitHelmView");
  const orbitMap = $("orbitHelmMap");
  const orbitTelemetry = $("orbitHelmTelemetry");
  const openOrbitHelm = $("openOrbitHelm");
  openOrbitHelm.onclick = () => {
    const navigation = bodyMode == null ? void 0 : bodyMode.navigation;
    if (!bodyActive || !(navigation == null ? void 0 : navigation.orbit) || orbitHelm.open) return;
    drawBodyMap(orbitMap, navigation, bodyMode.status, bodyMode.instruments);
    orbitTelemetry.value = navigation.telemetry;
    orbitHelm.showModal();
  };
  const { panel: sciencePanel, eye: scienceEye, corners: scienceCorners } = scienceStation;
  const scienceDisplay = fitScreen(sciencePanel, 600, 248, $("scienceReadout"));
  drawScienceReadout(scienceDisplay.screen, null, "Science station");
  scienceDisplay.texture.needsUpdate = true;
  const cabinLights = [];
  cabin.traverse((item) => {
    if (item.isPointLight) cabinLights.push({ item, intensity: item.intensity, distance: item.distance });
  });
  let previewOpenedDrawer = false;
  function showScienceRecord(record, location2 = $("flightLayer").textContent) {
    drawScienceReadout(scienceDisplay.screen, record, location2);
    scienceDisplay.texture.needsUpdate = true;
    scienceDisplay.screen.hidden = !record || !$("objectInfo").hidden;
    $("scienceEmpty").hidden = Boolean(record) || !$("objectInfo").hidden;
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
  const lookAngles = new THREE.Euler(0, 0, 0, "YXZ");
  let cameraYaw = 0, cameraPitch = 0, cameraZoom = 1;
  let cameraView = "follow";
  let bodyActive = false, bodyMode, bodyRequest = 0, previousBodyPower, scienceView = false;
  let xibalba, qinEstate, chichenGrounds, groundsRequest;
  let inspectedLandmark, islandOverview = false, meteorModel;
  const swim = createSwim(earth, cameraFloor, seaHeight, endSwim);
  const dimension = meteorDimension(switchMeteor);
  installHorizon();
  const cityWeather = $("cityWeather");
  const preset = route.get("weather");
  if (preset === "live") cityWeather.value = "";
  else if (preset && [...cityWeather.options].some((option) => option.value === preset)) cityWeather.value = preset;
  const updateIslandWeather = islandWeather(earth, cityWeather);
  const streets = cityWalk({
    go(a) {
      setIslandScale(false);
      cameraYaw = a;
      cameraPitch = 0.04;
      refreshCityBar();
    },
    leave(value) {
      setIslandScale(value === "-2");
    }
  });
  function refreshCityBar() {
    const active = (inspectedLandmark == null ? void 0 : inspectedLandmark.id) === "atlantis";
    $("cityBar").hidden = !active;
    if (!active) return;
    const fae = dimension.fae;
    cityWeather.hidden = $("cityPlace").hidden = $("cityWalk").hidden = $("cityCouncil").hidden = !fae;
    if (!streets.active) $("cityPlace").value = islandOverview ? "-2" : "-1";
    $("cityWalk").hidden = !fae || streets.active;
    for (const b of $("cityBar").querySelectorAll("[data-step]")) b.hidden = !streets.active;
    $("cityDepth").hidden = fae;
    $("cityDepth").textContent = islandOverview ? "Dive to summit" : "Depth chart";
    $("citySwim").hidden = dimension.mode !== "reality";
  }
  $("cityWalk").onclick = () => streets.visit(0);
  $("cityCouncil").title = "View the charter and visit a district";
  $("cityReturn").onclick = endLandmarkInspection;
  $("cityDepth").onclick = () => setIslandScale(!islandOverview);
  $("citySwim").onclick = startSwim;
  async function prepareCoasts() {
    if (dimension.mode === "reality" || coastGrid) return;
    dimension.control.setAttribute("aria-busy", "true");
    try {
      coastGrid = await loadCoasts();
    } catch (error) {
      console.error(error);
      $("locationStatus").textContent = "NOAA coastlines unavailable. Showing today.";
      dimension.select("reality");
    } finally {
      dimension.control.removeAttribute("aria-busy");
    }
  }
  const meteorShift = () => dimension.mode === "past" ? dimension.drop - seaDrop : 0;
  const meteorFloor = (lat, lon) => {
    const h = islandHeight(lat / radians, lon / radians, dimension.mode);
    return h === void 0 ? void 0 : h + meteorShift();
  };
  let yokeDrag, yokeYaw = 0, yokePitch = 0;
  function releaseYoke() {
    yokeDrag = void 0;
    yokeYaw = yokePitch = 0;
  }
  const reality = createReality(earth, camera, $("world"), cameraFloor, compactGpu);
  let midiEngine, midiBoost=0
  let realitySelected = false, turnRate = 0;
  let freeAnchor = null;
  const lenses = [...document.querySelectorAll("#sceneDock [data-lens]")];
  function markLens(lens) {
    for (const button of lenses) button.setAttribute("aria-pressed", String(button.dataset.lens === lens));
  }
  const normalViews = projectionMode ? cameraViews : { ...cameraViews, reality: "Reality View" };
  $("realityTop").onclick = () => reality.toggleOverhead();
  $("realityGuide").onclick = () => reality.toggleGuide();
  $("realityCenter").onclick = () => {
    reality.reset();
    cameraYaw = cameraPitch = 0;
    cameraZoom = 1;
  };
  const tripCamera = route.get("projection") || (route.get("camera") === "cockpit" ? "cockpit" : "follow");
  const guidedStart = ["tour", "mission", "dive", "course", "launch"].some((key) => route.has(key));
  const initialCamera = guidedStart ? tripCamera : route.get("projection") || route.get("camera") || "reality";
  function startTripCamera() {
    if (projectionMode) return;
    chooseCamera(tripCamera);
    cameraYaw = cameraPitch = 0;
    cameraZoom = 1;
  }
  const chooseCamera = bindCameraViews($("cameraView"), initialCamera, (view) => {
    endLandmarkInspection();
    scienceView = false;
    $("scienceView").textContent = "Science station";
    if (view !== "reality") reality.hide();
    realitySelected = view === "reality";
    freeAnchor = null;
    markLens(realitySelected ? "free" : view);
    $("hudToggle").hidden = projectionMode || !(realitySelected || view === "cockpit");
    for (const id of ["realityTop", "realityGuide", "realityCenter"]) $(id).hidden = !realitySelected;
    if (cameraView !== view) {
      releaseYoke();
      cameraYaw = cameraPitch = 0;
      cameraZoom = 1;
    }
    if (realitySelected) view = "follow";
    cameraView = view;
    $("cockpitToggle").textContent = view === "follow" ? "Cockpit" : "Exterior";
    camera.fov = view === "follow" ? 54 : 74;
    camera.updateProjectionMatrix();
  }, normalViews);
  if (!projectionMode) {
    let endPointer = function(event) {
      if ((yokeDrag == null ? void 0 : yokeDrag.id) === event.pointerId) releaseYoke();
      pointers.delete(event.pointerId);
      if ((tap == null ? void 0 : tap.id) === event.pointerId) tap = null;
    };
    $("cockpitToggle").disabled = false;
    $("cockpitToggle").onclick = () => chooseCamera(cameraView === "follow" ? "cockpit" : "follow");
    const pointers = /* @__PURE__ */ new Map();
    let tap, hover, hoveredPoint;
    const separation = () => {
      if (pointers.size !== 2) return 0;
      const [a, b] = pointers.values();
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const zoomCamera = (ratio) => {
      if ((inspectedLandmark == null ? void 0 : inspectedLandmark.id) === "atlantis" && dimension.fae && !streets.active) {
        const city = inspectedLandmark.viewDistance, island = inspectedLandmark.islandDistance;
        const metres = clamp((islandOverview ? island : city) * cameraZoom * ratio, 300, 125e3);
        const overview = metres > 8e3;
        if (overview !== islandOverview) {
          islandOverview = overview;
          showMeteor();
        }
        cameraZoom = metres / (overview ? island : city);
        return;
      }
      cameraZoom = clamp(
        cameraZoom * ratio,
        (atlasTarget == null ? void 0 : atlasTarget.body) ? 8e-3 : nublarView ? 0.12 : 0.45,
        (atlasTarget == null ? void 0 : atlasTarget.body) ? 2e5 : nublarView ? 25 : 2.5
      );
      if (cameraView !== "follow") {
        camera.fov = clamp(74 * cameraZoom, 35, 90);
        camera.updateProjectionMatrix();
      }
    };
    canvas.addEventListener("pointerdown", (event) => {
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
    canvas.addEventListener("pointermove", (event) => {
      if ((yokeDrag == null ? void 0 : yokeDrag.id) === event.pointerId) {
        const deflection = (offset) => Math.sign(offset) * clamp((Math.abs(offset) - 5) / 45, 0, 1);
        yokeYaw = deflection(event.clientX - yokeDrag.x);
        yokePitch = deflection(yokeDrag.y - event.clientY);
        if (yokeYaw || yokePitch) {
          if (bodyActive) bodyMode == null ? void 0 : bodyMode.pilot();
          else if (following || orbitAscent) clearCourseHold();
        }
        return;
      }
      const previous = pointers.get(event.pointerId);
      if (!previous) {
        if (!pointers.size && event.pointerType === "mouse") {
          canvas.style.cursor = !bodyActive && hitBoardingStairs(event) || hitDashboard(event) ? "pointer" : "grab";
          clearTimeout(hover);
          if (bodyActive && bodyMode) {
            const { clientX, clientY } = event;
            hover = setTimeout(() => {
              if (!bodyActive || displays.some((display2) => display2 !== scienceDrawer && display2.open)) return;
              const hit = hitDashboard({ clientX, clientY });
              aimAtPointer({ clientX, clientY });
              const specimen = !hit && bodyMode.pick(boardingRay);
              if (specimen) {
                if (inspector.preview(specimen.detail, specimen.point, "body")) {
                  hoveredPoint = { x: clientX, y: clientY, approach: specimen.approach };
                }
                canvas.style.cursor = "pointer";
              } else {
                hoveredPoint = null;
                inspector.dismissPreview();
              }
            }, 125);
          }
        }
        return;
      }
      if ((tap == null ? void 0 : tap.id) === event.pointerId) {
        if (Math.hypot(event.clientX - tap.x, event.clientY - tap.y) < 6) return;
        tap = null;
      }
      const before = separation();
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pointers.size === 2) {
        const after = separation();
        if (before > 0 && after > 0) zoomCamera(before / after);
      } else {
        const dragSpeed = 7e-3 * ((atlasTarget == null ? void 0 : atlasTarget.body) ? Math.min(1, cameraZoom * 2) : 1);
        cameraYaw = wrap(cameraYaw - (event.clientX - previous.x) * dragSpeed + Math.PI, 2 * Math.PI) - Math.PI;
        cameraPitch = clamp(
          cameraPitch - (event.clientY - previous.y) * dragSpeed,
          (atlasTarget == null ? void 0 : atlasTarget.body) ? -Math.PI : cameraView === "follow" ? -1.25 : -0.85,
          (atlasTarget == null ? void 0 : atlasTarget.body) ? Math.PI : cameraView === "follow" ? 1.25 : 0.85
        );
      }
    });
    canvas.addEventListener("pointerleave", (event) => {
      clearTimeout(hover);
      hoveredPoint = null;
      if (!(event.relatedTarget instanceof Element && event.relatedTarget.closest("#scienceDrawer")))
        inspector.dismissPreview();
    });
    $("objectInfo").addEventListener("pointerleave", (event) => {
      if (event.relatedTarget !== canvas) inspector.dismissPreview();
    });
    canvas.addEventListener("pointerup", (event) => {
      var _a;
      if (swim.active || streets.active) {
        endPointer(event);
        return;
      }
      if ((tap == null ? void 0 : tap.id) === event.pointerId && Math.hypot(event.clientX - tap.x, event.clientY - tap.y) < 6) {
        if (bodyActive) {
          if (hoveredPoint && Math.hypot(event.clientX - hoveredPoint.x, event.clientY - hoveredPoint.y) < 12 && inspector.pinPreview()) {
            previewOpenedDrawer = false;
            (_a = hoveredPoint.approach) == null ? void 0 : _a.call(hoveredPoint);
            endPointer(event);
            return;
          }
          const hit2 = hitDashboard(event);
          const control = hit2 == null ? void 0 : hit2.userData.dashboardAction;
          if (hit2 === helmDisplays.navigation) openDisplay(navigationDrawer);
          else if (hit2 === helmDisplays.flight) openDisplay(flightDrawer);
          else if (control === "blastoff") $("start").click();
          else if (control === "raiseThrust" || control === "lowerThrust") {
            const power = $("power");
            power.valueAsNumber = clamp(power.valueAsNumber + (control === "raiseThrust" ? 10 : -10), 0, 100);
            if (control === "raiseThrust") bodyMode == null ? void 0 : bodyMode.pilot();
            updateThrottleReadout();
          } else if (control === "brake") bodyMode == null ? void 0 : bodyMode.brake();
          else if (control === "return" || control === "openHelm") openDisplay(flightDrawer);
          else inspectAt(event);
          endPointer(event);
          return;
        }
        if (hitBoardingStairs(event)) {
          chooseCamera("cockpit");
          endPointer(event);
          return;
        }
        const hit = hitDashboard(event);
        const action = dashboardActions[hit == null ? void 0 : hit.userData.dashboardAction];
        if (action == null ? void 0 : action.enabled()) action.run();
        if (hit === helmDisplays.navigation) openDisplay(navigationDrawer);
        else if (hit === helmDisplays.flight) openDisplay(flightDrawer);
        else if (!hit) inspectAt(event);
      }
      endPointer(event);
    });
    canvas.addEventListener("pointercancel", endPointer);
    canvas.addEventListener("lostpointercapture", endPointer);
    canvas.addEventListener("keydown", (event) => {
      if (event.code !== "Enter") return;
      event.preventDefault();
      const box = canvas.getBoundingClientRect();
      inspectAt({ clientX: box.left + box.width / 2, clientY: box.top + box.height / 2, inspectLens: true });
    });
    window.addEventListener("blur", releaseYoke);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) releaseYoke();
    });
    canvas.addEventListener("wheel", (event) => {
      if (event.ctrlKey) return;
      event.preventDefault();
      zoomCamera(Math.exp(clamp(event.deltaY * 15e-4, -0.5, 0.5)));
    }, { passive: false });
  }
  if (projectionMode) {
    window.addEventListener("message", (event) => {
      var _a;
      if (event.source === parent && event.origin === location.origin) chooseCamera((_a = event.data) == null ? void 0 : _a.camera);
    });
    parent.postMessage({ flightCameraReady: true }, location.origin);
  }
  const { ship, setUnderway: setShipUnderway, updateLandingGear, updatePropellers, setGlassTransparency, updateGimbals, headlights, setPaint, setCockpitHull, boarding } = nautilus;
  const fpv = createFlightFeed(renderer, ship, [ship, cabin]);
  const flightDisplay = $("flightDisplay");
  const flightInk = flightDisplay.getContext("2d");
  const flightImage = flightInk.createImageData(flightDisplay.width, flightDisplay.height);
  const flightPixels = new Uint8Array(flightImage.data.length);
  const displayGamma = Uint8Array.from({ length: 256 }, (_, byte) => {
    const linear = byte / 255;
    return Math.round(255 * (linear <= 31308e-7 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055));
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
  helmDisplays.flight.material.color.set(16777215);
  const fpvVelocity = V();
  let hatchOpen = null;
  function canBoard() {
    return domain === "earth" && !bodyActive && !inspectedLandmark && !insideCastillo && !isFlying && !driving && medium === "air" && speed === 0 && vertical === 0 && surfaceElevation(latitude, longitude) >= 0;
  }
  function hatchSealed() {
    return !boarding.stairs.visible && boarding.stairs.parent.rotation.x === 0;
  }
  function sealHatch() {
    if (hatchOpen !== null) hatchOpen = false;
    boarding.setDeployed(false);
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
    panel: $("objectInfo"),
    title: $("objectName"),
    type: $("objectType"),
    facts: $("objectFacts"),
    sources: $("objectSources"),
    close: $("objectClose"),
    plot: $("objectPlot"),
    nearby: $("objectNearby"),
    nearbyList: $("objectNearbyList"),
    marker: $("objectMarker"),
    zoom: $("objectZoom"),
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
      $("courseControls").open = true;
      $("plottedCourse").scrollIntoView({ block: "nearest" });
    }
  });
  function hitBoardingStairs(event) {
    var _a;
    if (domain !== "earth" || isFlying || driving || cameraView !== "follow" || !(stairs == null ? void 0 : stairs.visible)) return false;
    aimAtPointer(event);
    return boarding.contains((_a = boardingRay.intersectObject(ship, true).find(renderedHit)) == null ? void 0 : _a.object);
  }
  function aimAtPointer(event, view = camera) {
    const rect = canvas.getBoundingClientRect();
    rayPoint.set(
      (event.clientX - rect.left) / rect.width * 2 - 1,
      1 - (event.clientY - rect.top) / rect.height * 2
    );
    boardingRay.setFromCamera(rayPoint, view);
  }
  function hitDashboard(event) {
    var _a, _b;
    if (activeTrenchCamera || cameraView === "follow" || bodyActive && (!cabin.visible || (bodyMode == null ? void 0 : bodyMode.overview))) return null;
    aimAtPointer(event);
    const hit = (_a = boardingRay.intersectObject(cabin, true).find(({ object }) => {
      var _a2;
      return (_a2 = object.material) == null ? void 0 : _a2.visible;
    })) == null ? void 0 : _a.object;
    const control = (hit == null ? void 0 : hit.userData.dashboardAction) ? hit : hit == null ? void 0 : hit.parent;
    if (yokes.includes(hit)) return hit;
    if ((control == null ? void 0 : control.userData.dashboardAction) === "openHelm") {
      return control.material === helmDisplays.navigation.material ? helmDisplays.navigation : helmDisplays.flight;
    }
    if (bodyActive && dashboardButtons.includes(control)) return control;
    return ((_b = dashboardActions[control == null ? void 0 : control.userData.dashboardAction]) == null ? void 0 : _b.enabled()) ? control : null;
  }
  const theme = $("rocketTheme");
  const themePlayer = $("rocketThemePlayer");
  const themeToggle = $("rocketThemeToggle");
  function stopTheme() {
    var _a;
    (_a = themePlayer.querySelector("iframe")) == null ? void 0 : _a.remove();
    themePlayer.hidden = true;
    themeToggle.setAttribute("aria-expanded", "false");
    themeToggle.textContent = "Play Little Einsteins theme";
  }
  if (!projectionMode) {
    themeToggle.onclick = () => {
      if (!themePlayer.hidden) {
        stopTheme();
        return;
      }
      const video = document.createElement("iframe");
      video.title = "Little Einsteins theme by Geek Music";
      video.allow = "autoplay; encrypted-media; fullscreen";
      video.referrerPolicy = "strict-origin-when-cross-origin";
      video.src = "https://www.youtube-nocookie.com/embed/KeEx2rYhQfI?autoplay=1&playsinline=1";
      themePlayer.prepend(video);
      themePlayer.hidden = false;
      themeToggle.setAttribute("aria-expanded", "true");
      themeToggle.textContent = "Stop theme";
    };
    $("flightDrawer").addEventListener("toggle", (event) => {
      if (!event.currentTarget.open) stopTheme();
    });
  }
  const glassTransparency = $("glassTransparency");
  glassTransparency.oninput = () => setGlassTransparency(glassTransparency.valueAsNumber / 100);
  glassTransparency.oninput();
  bindSaucerPaint($("saucerPaint"), (preset2) => {
    setPaint(preset2);
    theme.hidden = projectionMode || preset2 !== "red";
    if (theme.hidden) stopTheme();
  });
  let hullMetresPerUnit, landingClearance, minimumDiveDepth, floatingHeight, minimumFloatingDepth;
  function resizeHull(factor) {
    hullMetresPerUnit = flight.metres;
    landingClearance = flight.clearance;
    minimumDiveDepth = landingClearance + factor;
    floatingHeight = 1.1 * factor;
    minimumFloatingDepth = landingClearance - floatingHeight + 0.15 * factor;
    flight.applyScale(ship);
  }
  resizeHull(hullFactor());
  const sizeLimit = installSizeDial(warpDrawer.querySelector(".display-panel"), resizeHull);
  const surfaceSpeed = 14;
  ship.traverse((part) => {
    if (part.isMesh && !part.isInstancedMesh) part.castShadow = true;
  });
  earth.add(ship, cabin);
  const skyLight = new THREE.HemisphereLight(15398399, 6584196, 1.65);
  const earthSun = new THREE.DirectionalLight(16771780, 2.4);
  earthSun.shadow.mapSize.set(768, 768);
  Object.assign(earthSun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 1, far: 250 });
  earthSun.shadow.normalBias = 0.15;
  earth.add(skyLight, earthSun, earthSun.target);
  const daylight = createDaylight({
    scene: earth,
    sun: earthSun,
    ambient: skyLight,
    status: $("daylightStatus"),
    time: $("daylightTime"),
    live: $("daylightLive"),
    fogBaseDensity: 11e-6
  });
  let atmosphere = {}, weatherSite, nextWeatherPosition = 0;
  const weather = createSiteWeather({
    scene: earth,
    status: $("worldWeatherStatus"),
    attribution: $("worldWeatherSource"),
    groundHeight: cameraFloor,
    global: true,
    changeAtmosphere(next) {
      atmosphere = next;
      daylight.refresh();
    }
  });
  const liveTourWeather = route.get("weather") === "live";
  const weatherEnabled = $("worldWeatherEnabled");
  weatherEnabled.checked = liveTourWeather;
  function clearWeather() {
    weather.setSite(null);
    weatherSite = null;
    nextWeatherPosition = 0;
  }
  weatherEnabled.addEventListener("change", () => {
    if (weatherEnabled.checked && domain === "earth") updateWeatherPosition(performance.now());
    else clearWeather();
  });
  function updateWeatherPosition(now) {
    if (!weatherEnabled.checked || now < nextWeatherPosition) return;
    nextWeatherPosition = now + 8e3;
    if (!weatherSite || weatherSite.angleTo(outward) * earthRadius >= 24e3) {
      weatherSite = outward.clone();
      weather.setSite({ latitude: latitude / radians, longitude: longitude / radians });
    }
  }
  space.add(new THREE.HemisphereLight(15398399, 6584196, 2.3));
  const spaceSun = new THREE.DirectionalLight(16771780, 2.4);
  spaceSun.position.set(120, 260, 160);
  space.add(spaceSun);
  solarSystem.add(new THREE.HemisphereLight(15398399, 5331051, 0.78));
  const solarLight = new THREE.DirectionalLight(16773073, 2.35);
  solarSystem.add(solarLight, solarLight.target);
  const solarGeometry = new THREE.SphereGeometry(1, 32, 20);
  const sun = new THREE.Mesh(solarGeometry, new THREE.MeshBasicMaterial({ color: 16765557 }));
  sun.scale.setScalar(6957e5 / auMetres * solarRenderUnits);
  solarSystem.add(sun);
  const planetMaps = new THREE.TextureLoader();
  const pendingMaps = new Map();
  function loadPlanetMap(id) {
    const entry = pendingMaps.get(id);
    if (!entry) return;
    pendingMaps.delete(id);
    const { material, mapPath } = entry;
    const loading = planetMaps.loadAsync("./sky/planets/" + mapPath).then(texture => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      material.color.setHex(16777215);
      material.map = texture;
      material.needsUpdate = true;
    }).catch(() => {
      // Keep the existing planet color and retry on explicit selection.
      entry.failed = true;
      pendingMaps.set(id, entry);
    });
    transit.track(loading);
  }
  function prepareNearbyPlanets() {
    // Keep distant subpixel markers, and start decoding before the planet
    // fills even a pixel. Atlas Earth uses a separate Blue Marble material.
    for (const [id, entry] of pendingMaps) {
      const { body, material } = entry;
      if (entry.failed || body.material !== material) continue;
      if (camera.position.distanceToSquared(body.position) < (body.scale.x * 4096) ** 2)
        loadPlanetMap(id);
    }
  }
  const planetCenters = /* @__PURE__ */ new Map();
  const planetBodies = [sun];
  const planetMarkers = [];
  const solarSkyTargets = [], galacticSkyTargets = [], earthSkyTargets = [];
  let earthStars, earthStarCatalog, nextEarthSkyUpdate = 0;
  $("daylightTime").addEventListener("change", () => {
    nextEarthSkyUpdate = 0;
  });
  $("daylightLive").addEventListener("click", () => {
    nextEarthSkyUpdate = 0;
  });
  const sunDetails = () => ({
    title: "Sun",
    category: "Star",
    zoomLabel: "Fly into the Sun",
    zoom: () => openBody("origins", "core", "sun"),
    facts: [["Mean radius", "695,700 km"], ["Spectral type", "G2 V"]],
    links: [["NASA Sun facts", "https://science.nasa.gov/sun/facts/"]]
  });
  sun.userData.inspection = sunDetails;
  const solarApproach = V(0, 0, 0);
  const planetOffset = V(0, 0, 0);
  for (const planet of solarPlanets) {
    const material = new THREE.MeshStandardMaterial({ color: planet.color, roughness: 1 });
    const mapPath = planet.id === "jupiter" ? "jupiter-cassini.webp" : planet.id + ".jpg";
    const body = new THREE.Mesh(solarGeometry, material);
    pendingMaps.set(planet.id, {body, material, mapPath});
    if (!window.NautilusGL) loadPlanetMap(planet.id);
    const center = orbitalPosition(planet);
    planetCenters.set(planet.id, center);
    body.position.copy(center).multiplyScalar(solarRenderUnits);
    body.scale.setScalar(planet.radius / auMetres * solarRenderUnits);
    if (planet.id === "saturn") addSaturnRings(body);
    body.userData.inspection = () => planetDetails(planet);
    planetBodies.push(body);
    solarSystem.add(body);
    const points = Array.from({ length: 129 }, (_, index) => {
      const angle = index * Math.PI / 64;
      return V(Math.cos(angle), 0, Math.sin(angle)).multiplyScalar(planet.orbit * solarRenderUnits);
    });
    solarSystem.add(new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({ color: 3426922, transparent: true, opacity: 0.55 })
    ));
    const marker = new THREE.Points(
      new THREE.BufferGeometry().setFromPoints([body.position]),
      new THREE.PointsMaterial({ color: planet.color, size: 4, sizeAttenuation: false })
    );
    solarSystem.add(marker);
    planetMarkers.push({ points: marker, getDetails: body.userData.inspection, radius: 15 });
  }
  const terrainSize = 19e4, terrainEdge = terrainSize / 2;
  const geometry = new THREE.PlaneGeometry(terrainSize, terrainSize, 128, 128).rotateX(-Math.PI / 2);
  const vertices = geometry.attributes.position;
  const worldGround = createTerrainHeightSampler(geometry, -terrainEdge, terrainEdge, -terrainEdge, terrainEdge);
  const colors = new THREE.BufferAttribute(new Float32Array(vertices.count * 3), 3);
  geometry.setAttribute("color", colors);
  const terrain = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  terrain.frustumCulled = false;
  terrain.receiveShadow = true;
  earth.add(terrain);
  const detailBounds = new THREE.Vector4(1, 1, -1, -1);
  const reefBounds = new THREE.Vector4(1, 1, -1, -1);
  const reefPoint = globePoint(hanaumaBay.latitude * radians, hanaumaBay.longitude * radians);
  let reef, reefLoading, reefRetryAt = 0;
  let trench, trenchLoading, trenchGuide, activeTrenchCamera, trenchExteriorCamera, trenchSelection = -1;
  const trenchControls = $("trenchWildlifeControls");
  const trenchToggle = $("trenchSurveyToggle");
  const trenchNext = $("trenchSurveyNext");
  const trenchSpeciesName = $("trenchSpeciesName");
  function selectTrenchWildlife(selection) {
    trenchSelection = selection;
    const active = selection >= 0;
    trenchToggle.textContent = active ? "Retract magnifier" : "Deploy magnifier";
    trenchToggle.setAttribute("aria-pressed", String(active));
    trenchNext.hidden = trenchSpeciesName.hidden = !active;
    if (active) trenchSpeciesName.textContent = trenchSpecies[selection].title;
    else activeTrenchCamera = null;
    inspector.dismiss();
  }
  trenchToggle.onclick = () => selectTrenchWildlife(trenchSelection < 0 ? 0 : -1);
  trenchNext.onclick = () => selectTrenchWildlife((trenchSelection + 1) % trenchSpecies.length);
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
    const course2 = { id, title, length, legs, bounds, labels };
    const sample = V();
    course2.samples = Array.from({ length: 121 }, (_, index) => coordinates(pointOnDiveCourse(course2, index / 120, sample).point).map((angle) => angle / radians));
    return course2;
  }
  function pointOnDiveCourse(course2, progress, point) {
    const distance = progress * course2.length;
    const leg = course2.legs.findLast((item) => distance >= item.start) ?? course2.legs[0];
    point.copy(leg.from).applyAxisAngle(leg.axis, clamp(distance - leg.start, 0, leg.arc));
    return { point, axis: leg.axis };
  }
  const hawaiiPoint = [hanaumaBay.latitude, hanaumaBay.longitude];
  const marianaPoint = [challengerDeep.latitude + 7e-4, challengerDeep.longitude];
  const rossArrival = [rossSeaSquid.latitude + 28e-5, rossSeaSquid.longitude + 7e-4];
  const pacificCourse = buildDiveCourse(
    "pacific",
    "PACIFIC CROSSING",
    [hawaiiPoint, [21.25664, -157.67821], [20.7, -157.5], [19.8, -159], marianaPoint],
    [126, 215, 2, 31],
    [["Hanauma Bay", hawaiiPoint, "right", -10], ["Challenger Deep", marianaPoint, "left", 18]]
  );
  const southernCourse = buildDiveCourse(
    "southern",
    "SOUTHERN OCEAN",
    [[challengerDeep.latitude - 12e-5, challengerDeep.longitude], ...rossSeaRoute.slice(1, -1), rossArrival],
    [134, 200, -78, 24],
    [["Challenger Deep", marianaPoint, "left", -9], ["Ross Sea", rossArrival, "left", 14]]
  );
  const rossSteer = V();
  const trenchPoint = globePoint(challengerDeep.latitude * radians, challengerDeep.longitude * radians);
  const trenchMotes = createTrenchMotes();
  const trenchHaze = new THREE.Color(198932);
  const trenchDeckLight = new THREE.PointLight(11333887, 0, 72, 2);
  const trenchSurveyLight = new THREE.SpotLight(14872290, 0, 96, 0.49, 0.71, 1.67);
  const trenchLampAim = V();
  earth.add(trenchMotes, trenchDeckLight, trenchSurveyLight, trenchSurveyLight.target);
  const trenchMagnifier = createTrenchMagnifier(earth, ship);
  const roadPhotos = createRoadImagery(compactGpu);
  const photoEast = new THREE.Vector2();
  const streamed = createStreamTerrain(earth, detailBounds, reefBounds, { roadPhotos, compactGpu, denseGround: !projectionMode && !compactGpu, reuseElevationGrid: true });
  terrain.material.onBeforeCompile = (shader) => {
    shader.uniforms.detailBounds = { value: detailBounds };
    shader.uniforms.reefBounds = { value: reefBounds };
    shader.uniforms.streamedBounds = { value: streamed.coverage };
    shader.uniforms.terrainAnchor = { value: anchor };
    shader.uniforms.terrainEast = { value: east };
    shader.uniforms.terrainSouth = { value: south };
    shader.vertexShader = "varying vec2 terrainXZ;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nterrainXZ = position.xz;"
    );
    shader.fragmentShader = `uniform vec4 detailBounds, reefBounds, streamedBounds[9];
      uniform vec3 terrainAnchor, terrainEast, terrainSouth;
      varying vec2 terrainXZ;
    ` + shader.fragmentShader.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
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
  const seaGeometry = new THREE.PlaneGeometry(2, 2, 96, 96).rotateX(-Math.PI / 2);
  const seaVertices = seaGeometry.attributes.position;
  const spreadSea = (coordinate) => terrainEdge * Math.sinh(6 * coordinate) / Math.sinh(6);
  for (let i = 0; i < seaVertices.count; i++) {
    const x = spreadSea(seaVertices.getX(i)), z = spreadSea(seaVertices.getZ(i));
    seaVertices.setXYZ(i, x, -(x * x + z * z) / (2 * earthRadius), z);
  }
  seaGeometry.computeVertexNormals();
  const sea = new THREE.Mesh(
    seaGeometry,
    new THREE.MeshStandardMaterial({ color: 2710656, roughness: 0.4, metalness: 0.16, side: THREE.DoubleSide })
  );
  const reefWater = { value: 0 }, waterClock = { value: 0 };
  const waterHaze = new THREE.Color(9420508);
  const waterSky = { value: new THREE.Color(10471146) };
  const wakeOrigin = { value: new THREE.Vector2() }, wakeHeading = { value: new THREE.Vector2() };
  const wakeAmount = { value: 0 };
  sea.material.onBeforeCompile = (shader) => {
    shader.uniforms.reefWater = reefWater;
    shader.uniforms.waterSky = waterSky;
    shader.uniforms.waterClock = waterClock;
    shader.uniforms.wakeOrigin = wakeOrigin;
    shader.uniforms.wakeHeading = wakeHeading;
    shader.uniforms.wakeAmount = wakeAmount;
    shader.vertexShader = "varying vec2 seaXZ;\n" + shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nseaXZ = (modelMatrix * vec4(position, 1.)).xz;"
    );
    shader.fragmentShader = "uniform float reefWater, waterClock, wakeAmount;\nuniform vec3 waterSky;\nuniform vec2 wakeOrigin, wakeHeading;\nvarying vec2 seaXZ;\n" + shader.fragmentShader.replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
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
      `).replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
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
      `).replace("#include <opaque_fragment>", `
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
  const diveFill = new THREE.HemisphereLight(9231832, 2377809, 0);
  const updateDiveLights = createDiveLights(earth, headlights);
  earth.add(diveFill);
  const shelfColor = new THREE.Color(15119205);
  const landLow = new THREE.Color(5467198), landHigh = new THREE.Color(12104866);
  const seabed = new THREE.Color(2246474), sand = new THREE.Color(9474169);
  const tint = new THREE.Color();
  const outward = V(), forward = V(), east = V(), south = V(), anchor = V(), at = V(), axis = V();
  const sight = V();
  let latitude, longitude, altitude, courseDistance = 0;
  let launchSiteRevision = 0;
  let homeSite;
  let parkingRequest;
  let launchLift=0;
  let pitch = 0, bank = 0, speed = 0, vertical = 0;
  let isFlying = false, driving = false, levelHold = true, medium = "air";
  let waterManeuver = null;
  let orbitAscent = false;
  let cueMode;
  let tourReadyAt = 0, tourDeadline = 0;
  let flyover = null;
  let atlasTarget = null, atlasNormal = null;
  let nublarTerrain = null, nublarView = false;
  const nativeTerrain = typeof window.NautilusGL?.terrain === "function";
  const surveyNormal = V();
  let voiceInput = { yaw: 0, pitch: 0, expires: 0 };
  let layer = "earth";
  let viewScene = earth;
  const localSolar = V(), entryNormal = V(), moveDirection = V();
  let spaceSpeed = 0;
  let domain = "earth", running = false;
  let course, courseTarget, courseLength = 0, following = false, arrived = false;
  const steerTo = V(), turnAxis = V(), samplePoint = V();
  const coursePoint = new THREE.Points(
    new THREE.BufferGeometry().setFromPoints([V()]),
    new THREE.PointsMaterial({ color: 16699530, size: 6, sizeAttenuation: false })
  );
  coursePoint.visible = false;
  space.add(coursePoint);
  const galactic = sunPosition.clone().add(V(0, 0, 0.01));
  let galacticYaw = 0, galacticPitch = 0;
  const actions = /* @__PURE__ */ new Set();
  const keys = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
  function buildGalaxy() {
    const sunMarker = new THREE.Points(
      new THREE.BufferGeometry().setFromPoints([sunPosition]),
      new THREE.PointsMaterial({ color: 16765044, size: 5, sizeAttenuation: false })
    );
    space.add(sunMarker);
    galacticSkyTargets.push({ points: sunMarker, getDetails: sunDetails, radius: 13 });
    const neighboring = new THREE.Points(
      new THREE.BufferGeometry().setFromPoints(galaxies.map(galacticPosition)),
      new THREE.PointsMaterial({ color: 16764571, size: 11, sizeAttenuation: false })
    );
    space.add(neighboring);
    galacticSkyTargets.push({ points: neighboring, radius: 17, getDetails(index) {
      const galaxy = galaxies[index];
      return {
        title: galaxy.name,
        category: "Galaxy",
        facts: [["Distance from the Sun", galaxy.distance.toLocaleString() + " ly"]],
        target: galaxy
      };
    } });
    loadGaiaSky().catch(() => {
    });
    loadNamedStars().catch(() => {
    });
  }
  async function loadGaiaSky() {
    const data = await gaiaCatalog();
    const position = ({ ra, dec }, distance) => galacticPosition({
      ra: ra / radians,
      dec: dec / radians,
      distance
    });
    const describe = (star) => starDetails({
      ra: star.ra / radians,
      dec: star.dec / radians,
      distanceLy: star.parallax > 0 ? 3261.5638 / star.parallax : void 0
    });
    const solar = gaiaPoints(data, {
      position(star, vector) {
        vector.copy(position(star, 1)).sub(sunPosition).multiplyScalar(500 * solarRenderUnits);
      }
    });
    solarSystem.add(solar);
    solarSkyTargets.push({ points: solar, radius: 6, getDetails: (index) => describe(data[index]) });
    const measured = data.filter((star) => star.parallax > 0);
    const galacticStars = gaiaPoints(measured, {
      position(star, vector) {
        vector.copy(position(star, 3261.5638 / star.parallax));
      }
    });
    space.add(galacticStars);
    galacticSkyTargets.push({ points: galacticStars, radius: 6, getDetails: (index) => describe(measured[index]) });
    earthStarCatalog = data.slice(0, 8e3);
    earthStars = gaiaPoints(earthStarCatalog, { radius: 245e3, size: 1.45 });
    earthStars.visible = false;
    earth.add(earthStars);
    earthSkyTargets.push({ points: earthStars, radius: 7, getDetails: (index) => describe(earthStarCatalog[index]) });
  }
  async function loadNamedStars() {
    const response2 = await fetch("./named-stars.json");
    if (!response2.ok) return;
    const { stars } = await response2.json();
    const entries = stars.filter((star) => typeof star.name === "string" && Number.isFinite(star.ra) && Number.isFinite(star.dec) && Number.isFinite(star.distanceLy));
    const points = entries.map((star) => galacticPosition({
      ra: star.ra,
      dec: star.dec,
      distance: star.distanceLy
    }));
    const directions = points.map((point) => point.clone().sub(sunPosition).setLength(500 * solarRenderUnits));
    for (const [scene, positions, targets] of [
      [space, points, galacticSkyTargets],
      [solarSystem, directions, solarSkyTargets]
    ]) {
      const markers = new THREE.Points(
        new THREE.BufferGeometry().setFromPoints(positions),
        new THREE.PointsMaterial({ color: 14413823, transparent: true, opacity: 0, depthWrite: false, size: 3, sizeAttenuation: false })
      );
      markers.name = "Named stars";
      scene.add(markers);
      targets.unshift({ points: markers, radius: 14, getDetails: (index) => starDetails(entries[index]) });
    }
  }
  function updateEarthStars(now) {
    if (!earthStars) return;
    if (medium === "water") {
      earthStars.visible = false;
      return;
    }
    if (now < nextEarthSkyUpdate) return;
    nextEarthSkyUpdate = now + 800;
    const instant = daylight.instant();
    const sunAltitude = solarPosition(instant, latitude / radians, longitude / radians).elevation;
    const haze = weatherEnabled.checked && altitude < 3200 ? atmosphere.cover ?? 0 : 0;
    const opacity = (1 - THREE.MathUtils.smoothstep(sunAltitude, -17, -7)) * (1 - haze * 0.95);
    earthStars.visible = opacity > 0.09;
    if (!earthStars.visible) return;
    earthStars.material.opacity = opacity;
    const days = instant.getTime() / 864e5 - 10957.5;
    const sidereal = wrap(280.46061837 + 360.98564736629 * days, 360);
    const positions = earthStars.geometry.attributes.position;
    for (let i = 0; i < earthStarCatalog.length; i++) {
      const star = earthStarCatalog[i];
      const normal = globePoint(star.dec, star.ra - sidereal * radians);
      positions.setXYZ(i, normal.dot(east) * 245e3, normal.dot(anchor) * 245e3, normal.dot(south) * 245e3);
    }
    positions.needsUpdate = true;
  }
  function ensureReef() {
    if (reef) return Promise.resolve(reef);
    if (!reefLoading) {
      reefLoading = loadHanaumaBay().then((heights) => {
        reef = buildReef(heights);
        reef.group.visible = false;
        earth.add(reef.group);
        return reef;
      }).finally(() => {
        reefLoading = null;
      });
    }
    return reefLoading;
  }
  function updateReef(now) {
    reefBounds.set(1, 1, -1, -1);
    const nearby = outward.distanceTo(reefPoint) * earthRadius;
    if (!reef && !reefLoading && nearby < 7e3 && now >= reefRetryAt) {
      reefRetryAt = now + 2e4;
      ensureReef().catch(() => {
      });
    }
    if ((meteorModel == null ? void 0 : meteorModel.visible) && Number.isFinite(meteorFloor(latitude, longitude))) {
      const { x: x2, z: z2 } = meteorModel.position;
      reefBounds.set(x2 - 29200, z2 - 50400, x2 + 29200, z2 + 50400);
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
    const trenchHeight = trench == null ? void 0 : trench.elevation(lat, lon);
    if (Number.isFinite(trenchHeight)) return trenchHeight + surveyOffset();
    const reefHeight = reef == null ? void 0 : reef.elevation(lat, lon);
    if (Number.isFinite(reefHeight)) return reefHeight + surveyOffset();
    if (detail == null ? void 0 : detail.group.visible) {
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
    if (historic) {
      detail.group.visible = false;
      return;
    }
    const x = detail.point.dot(east) * earthRadius, z = detail.point.dot(south) * earthRadius;
    const covered = !detail.woodland && Number.isFinite(streamed.sample(detail.lat, detail.lon));
    detail.group.visible = anchor.distanceTo(detail.point) * earthRadius < 16e3 && !(covered && detail.landmark && !detail.aerial);
    for (const tree of detail.group.children.slice(1)) tree.visible = !covered;
    if (!detail.group.visible) return;
    detail.group.position.set(x, detail.elevation - (x * x + z * z) / (2 * earthRadius), z);
    const { min, max } = detail.bounds;
    detailBounds.set(x + min.x, z + min.z, x + max.x, z + max.z);
  }
  async function loadDetail(lat, lon) {
    detailRequest == null ? void 0 : detailRequest.abort();
    if (historic) return;
    const point = globePoint(lat, lon);
    const landmark = landmarks.find((entry) => entry.dimension !== "fae" && point.angleTo(landmarkNormals.get(entry.id)) * earthRadius < 2300);
    if (!landmark && (Math.abs(lat / radians) > 80 || elevation(lat, lon) < 0)) return;
    const driveway = point.angleTo(globePoint(
      monumentDriveway.latitude * radians,
      monumentDriveway.longitude * radians
    )) * earthRadius < 650;
    if (driveway) {
      lat = monumentDriveway.latitude * radians;
      lon = monumentDriveway.longitude * radians;
      if ((detail == null ? void 0 : detail.lat) === lat && (detail == null ? void 0 : detail.lon) === lon) return;
    } else if (landmark) {
      lat = landmark.latitude * radians;
      lon = landmark.longitude * radians;
      if ((detail == null ? void 0 : detail.lat) === lat && (detail == null ? void 0 : detail.lon) === lon) return;
    }
    const request = new AbortController();
    detailRequest = request;
    try {
      const site = { latitude: Number((lat / radians).toFixed(7)), longitude: Number((lon / radians).toFixed(7)) };
      const localTerrain = driveway ? monumentDriveway.terrain : landmark && landmark.id !== "el-castillo" ? {
        dem: "./models/landmarks/" + landmark.id + "-dem.tif",
        color: landmark.terrainColor,
        aerial: landmark.aerial && "./models/landmarks/" + landmark.aerial
      } : void 0;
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
      if (!landmark || driveway) {
        roadPhotos.apply(mesh.material);
        if (next.apron) roadPhotos.apply(next.apron.material);
      }
      detail = { ...next, lat, lon, point: globePoint(lat, lon), bounds: mesh.geometry.boundingBox, landmark: Boolean(landmark), woodland: driveway };
      earth.add(detail.group);
      positionDetail();
      if (!isFlying && !driving && medium !== "surface") altitude = Math.max(0, surfaceElevation(latitude, longitude)) + landingClearance;
    } catch {
    }
  }
  const landmarkLight = new THREE.HemisphereLight(15266559, 12627090, 0.95);
  landmarkLight.visible = false;
  earth.add(landmarkLight);
  const landmarkNormals = new Map(landmarks.map((landmark) => [
    landmark.id,
    globePoint(landmark.latitude * radians, landmark.longitude * radians)
  ]));
  const landmarkScenery = createLandmarkScenery({
    scene: earth,
    positionAt(landmark, point, model) {
      const normal = landmarkNormals.get(landmark.id);
      const x = normal.dot(east) * earthRadius;
      const z = normal.dot(south) * earthRadius;
      if (landmark.id === "atlantis") {
        point.set(x, (normal.dot(anchor) - 1) * earthRadius + meteorShift(), z);
        if (model && meteorModel !== model) {
          meteorModel = model;
          model.setDimension(dimension.mode, false);
        }
        if (model && model.userData.anchor !== anchorKey) {
          const local = (v) => V(v.dot(east), v.dot(anchor), v.dot(south));
          const right = local(eastAt(landmark.longitude * radians)), up = local(normal);
          model.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, V().crossVectors(right, up)));
          model.userData.anchor = anchorKey;
        }
        return;
      }
      const siteLift = landmark.id === "el-castillo" && (inspectedLandmark == null ? void 0 : inspectedLandmark.id) === "el-castillo" && chichenGrounds ? 26 : 0;
      point.set(x, Math.max(cameraFloor(x, z), 0.5) + siteLift, z);
    },
    distanceTo: (landmark) => outward.angleTo(landmarkNormals.get(landmark.id)) * earthRadius
  });
  function startSwim() {
    if ((inspectedLandmark == null ? void 0 : inspectedLandmark.id) !== "atlantis" || dimension.mode !== "reality") return;
    setIslandScale(false);
    inspector.dismiss();
    cameraPitch = -0.35;
    meteorModel == null ? void 0 : meteorModel.setSwimming(true);
    swim.start(landmarkScenery.place(inspectedLandmark));
    $("world").classList.add("swimming");
    actions.clear();
  }
  function endSwim() {
    if (!swim.active) return;
    swim.stop();
    meteorModel == null ? void 0 : meteorModel.setSwimming(false);
    $("world").classList.remove("swimming");
    cameraPitch = cameraYaw = 0;
    daylight.refresh();
  }
  const enterCastillo = $("castilloEnter");
  const passageLight = new THREE.PointLight(16766366, 0, 5);
  earth.add(passageLight);
  const passageLamps = headlights.map((lens) => {
    const light = new THREE.SpotLight(16773590, 0, 6, 0.46, 0.72, 1.6);
    earth.add(light, light.target);
    return { lens, light };
  });
  const northStair = Math.PI - 24 * radians;
  const passageUp = V(0, 1, 0);
  let cenote, templeModel, scanVolume, motes, pendingFae;
  const diveFog = new THREE.FogExp2(345169, 0.22);
  function setFae(name) {
    if ((warpDrawer.dataset.fae || "") === name) return;
    if (name) warpDrawer.dataset.fae = name;
    else delete warpDrawer.dataset.fae;
    document.dispatchEvent(new Event("warp-time"));
  }
  function beginFae(name) {
    if (!name || name !== warpDrawer.dataset.fae || pendingFae) return;
    if (name === "Xibalba" && !(insideCastillo == null ? void 0 : insideCastillo.submerged)) return;
    if(name==="Xibalba" && insideCastillo.loadRealm){
      const pass=insideCastillo;
      if(pass.preparing)return;
      pass.preparing=true;
      $("xib-advance").disabled=true;
      $("xib-advance").textContent="Preparing Xibalba…";
      pass.loadRealm().then(()=>{
        if(insideCastillo!==pass || !pass.submerged)return;
        pass.loadRealm=null;
        beginFae(name);
      }).catch(error=>console.warn("Realm unavailable",error)).finally(()=>{pass.preparing=false});
      return;
    }
    pendingFae = { name, start: performance.now(), pass: insideCastillo, landmark: inspectedLandmark };
    warpDrawer.open = false;
  }
  warpDrawer.addEventListener("fae-travel", (event) => beginFae(event.detail));
  function updateFae(now) {
    const transit = pendingFae;
    if (!transit) return;
    if (transit.pass !== insideCastillo || transit.landmark !== inspectedLandmark || transit.name !== warpDrawer.dataset.fae) {
      pendingFae = null;
      return;
    }
    if (now - transit.start < 1500) return;
    pendingFae = null;
    setFae("");
    if (transit.name === "Xibalba") {
      const destination = transit.pass.destination || landmarks.find((l) => l.id === "xibalba");
      const size = ship.scale.clone();
      leaveCastillo();
      inspectedLandmark = destination;
      cameraYaw = cameraPitch = 0;
      cameraZoom = 1;
      $("xib-bar").hidden = false;
      $("landmarkView").hidden = true;
      $("touchFlight").hidden = true;
      xibalba.begin(size);
    }
    dimension.select("fae");
    if (transit.name === "Atlantis") setIslandScale(false);
    if (transit.name === "Isla Nublar" && nativeTerrain) {
      const island=landmarks.find(l=>l.id==="isla-nublar");
      startTerrainTour({...island,dimension:"fae",heading:270,altitude:185,throttle:26});
      return;
    }
    if (transit.name === "Isla Nublar") {
      nublarView = true;
      if (!nublarTerrain) {
        nublarTerrain = buildNublar();
        earth.add(nublarTerrain);
      }
      nublarTerrain.visible = true;
      const island = landmarks.find((l) => l.id === "isla-nublar");
      atlasNormal = globePoint(island.latitude * radians, island.longitude * radians);
      activateEarth(island.latitude - 6e-3, island.longitude, 0);
      configureCourse(island);
      startTripCamera();
    }
  }
  function updateQinBar() {
    if (!qinEstate) return;
    const i = qinEstate.index;
    $("qin-step").textContent = "FAE REALTY \xB7 " + (i === 0 ? "SURFACE ENTRANCE" : "ROOM " + i + " OF 5");
    $("qin-title").textContent = qinEstate.names[i];
    $("qin-line").textContent = qinEstate.lines[i];
    $("qin-back").hidden = i === 0;
    $("qin-next").textContent = i === 0 ? "Descend the stairs" : i === 5 ? "Return to entrance" : "Next room";
  }
  function goQin(i) {
    if (!qinEstate) return;
    qinEstate.go(i);
    cameraYaw = cameraPitch = 0;
    cameraZoom = 1;
    dimension.select(i === 0 ? "reality" : "fae");
    updateQinBar();
  }
  $("qin-back").onclick = () => goQin(qinEstate.index - 1);
  $("qin-next").onclick = () => goQin(qinEstate.index === 5 ? 0 : qinEstate.index + 1);
  $("qin-exit").onclick = () => {
    endLandmarkInspection();
    dimension.select("reality");
    chooseCamera("reality");
    reality.chase();
  };
  $("xib-enter").onclick = () => {
    $("landmarkChoice").value = "xibalba";
    inspectLandmark(landmarks.find((l) => l.id === "xibalba"));
  };
  const visitLake = $("cenoteEnter");
  visitLake.onclick = () => {
    if (!insideCastillo) enterCastillo.click();
    if (insideCastillo) {
      insideCastillo.section = 0;
      insideCastillo.distance = lakeStart;
      insideCastillo.held = false;
      pendingFae = null;
    }
  };
  function leaveCastillo() {
    if (!insideCastillo) return;
    if (insideCastillo.destination) {
      const label = document.querySelector("#realityHud>div:nth-child(2) small");
      if (label) label.textContent = "Above ground";
    }
    $("xib-flight").hidden = true;
    if (cenote) cenote.visible = false;
    if (scanVolume) scanVolume.visible = false;
    setFae("");
    pendingFae = null;
    if (templeModel) templeModel.visible = true;
    canvas.style.filter = "";
    sizeLimit(100, insideCastillo.size);
    camera.fov = insideCastillo.fov;
    camera.updateProjectionMatrix();
    passageLight.intensity = 0;
    for (const { light } of passageLamps) light.intensity = 0;
    insideCastillo = null;
    // A command can exit without a pointer event. Release the HUD and
    // native pose queue before the next Earth animation frame.
    if(window.NautilusGL){
      stopNativeHud();
      drawProjector(null);
    }
  }
  enterCastillo.onclick = () => {
    if ((inspectedLandmark == null ? void 0 : inspectedLandmark.id) !== "el-castillo") return;
    if (!insideCastillo) {
      sealHatch();
      insideCastillo = { distance: 0, size: Math.round(flight.size * 100), fov: camera.fov, held: false };
      sizeLimit(3, Math.min(3, insideCastillo.size));
    } else if (insideCastillo.distance >= passageLength || insideCastillo.distance === templeEnd) {
      insideCastillo.distance = 0;
      insideCastillo.held = false;
    } else insideCastillo.held = !insideCastillo.held;
  };
  const approachPath = siteApproach(northStair, castilloPose(0));
  let drawSection;
  const siteMenu = $("xib-site");
  const warpSettings = $("xib-settings");
  warpDrawer.querySelector(".display-panel").prepend($("xib-flight"), $("xib-bar"), warpSettings);
  function showWarpSettings(open) {
    warpSettings.setAttribute("aria-expanded", String(open));
    warpSettings.textContent = open ? "Hide Warp settings" : "Show Warp settings";
  }
  warpSettings.onclick = () => showWarpSettings(warpSettings.getAttribute("aria-expanded") !== "true");
  warpDrawer.addEventListener("toggle", () => {
    if (!warpDrawer.open) showWarpSettings(false);
    if (warpDrawer.open && ((insideCastillo == null ? void 0 : insideCastillo.destination) || (inspectedLandmark == null ? void 0 : inspectedLandmark.id) === "xibalba")) {
      warpDrawer.querySelector(".display-panel").scrollTop = 0;
    }
  });
  for (const id of ["xib-ship", "xib-exit"]) {
    $(id).addEventListener("click", () => {
      warpDrawer.open = false;
    });
  }
  for (const [seconds, name] of approachPath.stops) siteMenu.add(new Option(name, seconds));
  siteMenu.add(new Option("Three pyramids \xB7 section", "section"));
  siteMenu.add(new Option("1 \xB7 El Castillo \xB7 passage", arrivalSeconds));
  siteMenu.add(new Option("2 \xB7 Chac Mool chamber", "chac"));
  siteMenu.add(new Option("2 \xB7 Red Jaguar chamber", "jaguar"));
  siteMenu.add(new Option("3 \xB7 Oldest pyramid \xB7 cutaway", "oldest"));
  siteMenu.add(new Option("Cenote \xB7 dive", arrivalSeconds + 1));
  siteMenu.add(new Option("Underwater \xB7 Fae crossing", "dive"));
  siteMenu.onchange = () => {
    const pass = insideCastillo;
    if (!(pass == null ? void 0 : pass.destination)) return;
    pass.section = ["section", "oldest"].includes(siteMenu.value) ? Infinity : 0;
    const offset = Number(siteMenu.value) - arrivalSeconds;
    const stops = { section: 0, chac: templeEnd - 4.2, jaguar: templeEnd - 1.35, oldest: templeEnd, dive: passageLength };
    pass.submerged = false;
    setFae("");
    pendingFae = null;
    if(nativeFlight)last=performance.now();
    pass.distance = stops[siteMenu.value] ?? (offset > 0 ? lakeStart + 2 : offset);
    pass.held = false;
    $("xib-hold").textContent = "Hold";
  };
  function startXibalbaFlight(destination, distance) {
    dimension.select("reality");
    inspectedLandmark = landmarks.find((l) => l.id === "el-castillo");
    enterCastillo.onclick();
    const pass = insideCastillo;
    pass.destination = destination;
    pass.section = typeof distance === "string" ? Infinity : 0;
    pass.distance = pass.section ? distance === "oldest" ? templeEnd : 0 : distance;
    $("xib-bar").hidden = true;
    $("qin-bar").hidden = true;
    $("xib-flight").hidden = false;
    $("xib-hold").textContent = "Hold";
    $("xib-hold").onclick = () => {
      if (pass.section === Infinity) pass.section = 10;
      pass.held = !pass.held;
      $("xib-hold").textContent = pass.held ? "Resume" : "Hold";
    };
    $("xib-advance").onclick = () => {
      if (insideCastillo !== pass) return;
      if (pass.section) {
        pass.section = 0;
        pass.distance = pass.distance === templeEnd ? lakeStart : 0;
        pass.held = false;
        cameraYaw = cameraPitch = 0;
        cameraZoom = 1;
        $("xib-hold").textContent = "Hold";
        return;
      }
      if (pass.submerged) {
        beginFae("Xibalba");
        return;
      }
      if (pass.distance >= lakeStart) {
        pass.distance = passageLength;
        pass.held = false;
        $("xib-hold").textContent = "Hold";
        return;
      }
      if (pass.distance < 0) pass.distance = 0;
      else if (pass.distance < templeEnd - 1.55) pass.distance = templeEnd - 1.35;
      else pass.distance = lakeStart;
      pass.held = false;
      $("xib-hold").textContent = "Hold";
    };
    $("xib-ship").onclick = endLandmarkInspection;
  }
  // A chapter can fall between packed samples. Reconstruct the same
  // 60 Hz approach grid once, using only the route speed (no geometry).
  let approachGrid;
  function alignApproach(distance){
    if(!approachGrid){
      approachGrid=[-arrivalSeconds];
      for(let d=-arrivalSeconds;d<0;){
        d=Math.min(0,d+approachPath.rate(-d)/60);
        approachGrid.push(d);
      }
    }
    let lo=0,hi=approachGrid.length-1;
    while(hi-lo>1){
      const mid=(lo+hi)>>>1;
      if(approachGrid[mid]<=distance)lo=mid;
      else hi=mid;
    }
    const base=approachGrid[lo];
    return {base,fraction:(distance-base)/approachPath.rate(-base)};
  }
  function drawCastillo(dt) {
    const pass = insideCastillo;
    if (!pass) return;
    if ((inspectedLandmark == null ? void 0 : inspectedLandmark.id) !== "el-castillo") {
      leaveCastillo();
      return;
    }
    if(glVisible && !pass.section && pass.distance<templeEnd){
      // Match the packed 60 Hz route. Evaluate a partial step for the HUD
      // without using it as the origin of the next integration step.
      if(!pass.held){
        let d=pass.distance, left=dt;
        if(pass.clock && pass.clock.shown===d){
          d=pass.clock.base;
          left+=pass.clock.fraction;
        }else if(d<0 && d>-arrivalSeconds){
          const aligned=alignApproach(d);
          d=aligned.base;
          left+=aligned.fraction;
        }
        while(left>=1/60 && d<templeEnd){
          if(d<0){
            const rate=approachPath.rate(-d);
            const step=Math.min(1/60,-d/rate);
            d=step<1/60 ? 0 : d+rate/60;
            left-=step;
          }else{
            d=Math.min(templeEnd,d+castilloSpeed(d)/60);
            left-=1/60;
          }
        }
        // A seek can land less than one tick before the change of units.
        if(d<0 && -d<=left*approachPath.rate(-d)){
          left+=d/approachPath.rate(-d);
          d=0;
        }
        pass.distance=d<0 ? d+left*approachPath.rate(-d)
                          : Math.min(templeEnd,d+left*castilloSpeed(d));
        pass.clock={base:d,fraction:left,shown:pass.distance};
      }
    }else{
      pass.clock=null;
      if(pass.distance<0){
        for(let left=dt;!pass.held && left>0 && pass.distance<0;left-=1/15)
          pass.distance=Math.min(0,pass.distance+approachPath.rate(-pass.distance)*Math.min(left,1/15));
      }else if(pass.section){
        if(!pass.held)pass.section=Math.max(0,pass.section-dt);
        if(!pass.section && pass.distance===templeEnd)pass.distance=lakeStart;
      }else if(!pass.held){
        const stop=pass.destination ? Infinity : pass.distance>=lakeStart ? passageLength : templeEnd;
        pass.distance=Math.min(stop,pass.distance+castilloSpeed(pass.distance)*Math.min(.08,dt));
      }
    }
    if (pass.section) {
      setFae("");
      if (scanVolume) scanVolume.visible = false;
      if (drawSection == null) drawSection = createSection();
      const afterJaguar = pass.distance === templeEnd;
      const choice = afterJaguar ? "oldest" : "section";
      if (siteMenu.value !== choice && document.activeElement !== siteMenu) siteMenu.value = choice;
      $("xib-route").textContent = afterJaguar ? "Solid fill \xB7 no known passage to the water" : "Three pyramids \xB7 interpretive section";
      $("xib-hold").hidden = pass.section === Infinity;
      $("xib-advance").disabled = false;
      $("xib-advance").textContent = afterJaguar ? "View inferred cenote" : "Enter El Castillo";
      $("chichenImagery").hidden = true;
      if (cenote) cenote.visible = false;
      reality.instruments({ phase: "Cutaway", navigation: afterJaguar ? "No known passage to water" : "Three pyramids", speed: 0, height: 0, heading: 0 });
      return;
    }
    const { pos, eye, target, aim, yaw, pitch: incline, phase, underground, index, speed: approachSpeed, shaft = 0 } = pass.distance < 0 ? approachPath.pose(-pass.distance) : castilloPose(pass.distance);
    pass.scan = pass.distance > templeEnd && pass.distance < lakeStart;
    pass.submerged = (!!xibalba || !!pass.loadRealm) && underground && pos.y < -12.45 && eye.y < -12.22;
    pass.under = underground ? THREE.MathUtils.smoothstep(-eye.y, 11.95, 12.7) : 0;
    if(glVisible && nativeFlight && pass.destination && pass.distance<templeEnd-.22){
      nativeState={
        heading: Math.round(wrap(yaw+northStair+Math.PI/2,2*Math.PI)*180/Math.PI)%360,
        height: Math.round(Math.abs(pos.y))+" m",
        speed: String(Math.round((pass.held?0:pass.distance<0?approachSpeed:castilloSpeed(pass.distance))*3.6)),
        mode: pass.held?"Holding":"Guided flight",
        route: phase, level: pos.y<0?"Below plaza":"Above plaza"
      };
      return;
    }
    setFae(pass.submerged ? "Xibalba" : "");
    if(pass.autoEnter && pass.submerged && !pass.held){
      pass.autoEnter=false
      beginFae('Xibalba')
    }
    if (pass.destination) {
      const selected = index ?? approachPath.stops.length + 1 + (pass.submerged ? 5 : underground ? 4 : pass.scan ? 3 : pass.distance >= templeEnd - 1.55 ? 2 : pass.distance >= templeEnd - 4.3 ? 1 : 0);
      if (document.activeElement !== siteMenu && siteMenu.selectedIndex !== selected) siteMenu.selectedIndex = selected;
      $("xib-advance").disabled = !!pendingFae || !!pass.preparing;
      $("xib-route").textContent = pass.submerged ? "Underwater \xB7 hold Warp for Xibalba" : phase;
      const velocity = pass.held ? 0 : pass.distance < 0 ? approachSpeed : castilloSpeed(pass.distance);
      reality.instruments({
        phase: pass.held ? "Holding" : "Guided flight",
        navigation: phase,
        speed: velocity,
        height: pass.submerged ? -12 - pos.y : Math.abs(pos.y),
        heading: wrap(yaw + northStair + Math.PI / 2, 2 * Math.PI)
      });
      const label = document.querySelector("#realityHud>div:nth-child(2) small");
      if (label) label.textContent = pass.submerged ? "Depth" : pos.y < 0 ? "Below plaza" : "Above plaza";
      $("xib-hold").hidden = false;
      $("xib-advance").textContent = pass.preparing ? "Preparing Xibalba…" : pass.submerged ? "Enter Xibalba" : underground ? "Dive" : pass.distance < 0 ? "Skip approach" : pass.distance < templeEnd - 1.55 ? "Red Jaguar" : "Skip to cenote";
    }
    if(glVisible && pass.distance<templeEnd-.22 && (pass.loadRealm || (!flightDrawer.open && !navigationDrawer.open && !scienceDrawer.open))){
      if($('landmarkViewName').textContent!==phase)$('landmarkViewName').textContent=phase
      const label=pass.held?'Resume':'Hold'
      if(enterCastillo.textContent!==label)enterCastillo.textContent=label
      return
    }
    if(pass.distance>=templeEnd-.22 && typeof window.NautilusGL?.subsurface==="function")return;
    const origin = landmarkScenery.place(inspectedLandmark);
    const scanStrength = THREE.MathUtils.smoothstep(pass.distance, templeEnd - 0.22, templeEnd + 0.73) * (1 - THREE.MathUtils.smoothstep(pass.distance, lakeStart - 2.6, lakeStart));
    if (scanStrength > 0 && !scanVolume) {
      scanVolume = createScan();
      scanVolume.rotation.y = northStair;
      earth.add(scanVolume);
    }
    if (scanVolume) {
      scanVolume.visible = scanStrength > 0;
      if (scanVolume.visible) {
        scanVolume.position.copy(origin);
        scanVolume.userData.update(scanStrength);
      }
    }
    const inCave = pass.distance >= lakeStart - 5;
    if (inCave && !cenote) {
      cenote = createCenote();
      earth.add(cenote);
      cenote.rotation.y = northStair;
      motes = bubbles();
      cenote.add(motes);
    }
    if (cenote) {
      cenote.visible = inCave;
      cenote.position.copy(origin);
      motes.visible = eye.y < -11.8;
      motes.rotation.y = pass.distance * 0.07;
      const pool = cenote.userData.water;
      pool.opacity = 0.23 + 0.77 * THREE.MathUtils.smoothstep(Math.abs(eye.y + 12), 0.05, 1.7);
    }
    for (const v of [pos, eye, target, aim]) v.applyAxisAngle(passageUp, northStair).add(origin);
    cabin.visible = false;
    ship.visible = true;
    ship.position.copy(pos);
    if (shaft) ship.scale.multiplyScalar(1 - 0.48 * shaft);
    const nearSculpture = 1 - THREE.MathUtils.smoothstep(Math.abs(pass.distance - templeEnd + 2.25), 2.5, 3.85);
    if (nearSculpture) ship.scale.multiplyScalar(1 - 0.37 * nearSculpture);
    ship.rotation.set(0, yaw + northStair, incline, "YXZ");
    updateLandingGear(false, Infinity);
    passageLight.position.copy(pos);
    passageLight.intensity = shaft ? 0.7 : pass.under ? 2.4 : 0.17;
    for (const { lens, light } of passageLamps) {
      lens.getWorldPosition(light.position);
      light.target.position.copy(aim);
      light.intensity = shaft ? 0.55 : inCave ? 1.6 : pass.distance > templeEnd - 5 ? 0.045 : 0.22;
    }
    camera.position.copy(eye);
    camera.up.copy(passageUp);
    camera.lookAt(target);
    if (camera.fov !== 68) {
      camera.fov = 68;
      camera.updateProjectionMatrix();
    }
    $("landmarkViewName").textContent = phase;
    enterCastillo.textContent = pass.distance === passageLength || pass.distance === templeEnd ? "Replay" : pass.held ? "Resume" : "Hold";
  }
  function endLandmarkInspection() {
    leaveCastillo();
    endSwim();
    if (!inspectedLandmark) return;
    $("xib-bar").hidden = true;
    $("qin-bar").hidden = true;
    $("chichenImagery").hidden = true;
    inspectedLandmark = void 0;
    streets.stop();
    refreshCityBar();
    islandOverview = false;
    meteorModel == null ? void 0 : meteorModel.setDimension(dimension.mode, false);
    $("islandScale").hidden = true;
    $("swimStart").hidden = true;
    cameraYaw = cameraPitch = 0;
    cameraZoom = 1;
    $("landmarkView").hidden = true;
    $("touchFlight").hidden = projectionMode;
    landmarkLight.visible = false;
  }
  function setIslandScale(overview) {
    if (overview) streets.stop();
    islandOverview = overview;
    cameraZoom = 1;
    cameraPitch = cameraYaw = 0;
    showMeteor();
  }
  function showMeteor() {
    const fae = dimension.fae;
    const inspecting = (inspectedLandmark == null ? void 0 : inspectedLandmark.id) === "atlantis";
    meteorModel == null ? void 0 : meteorModel.setDimension(dimension.mode, inspecting && islandOverview);
    $("swimStart").hidden = !inspecting || dimension.mode !== "reality";
    if (!inspecting) return;
    if (!fae) {
      streets.stop();
      cameraZoom = clamp(cameraZoom, 0.45, 2.5);
    }
    refreshCityBar();
    $("atlasStatus").textContent = fae ? "Insula Atlantis \xB7 Fae \xB7 9600 BCE" : "Great Meteor Seamount \xB7 " + yearLabel(dimension.year);
    $("landmarkViewName").textContent = fae ? inspectedLandmark.name : islandOverview ? `Great Meteor \xB7 ${Math.round(offsets.fae - offsets[dimension.mode] - meteorShift())} m contour in gold` : `Great Meteor \xB7 ${(summitDepth(dimension.mode) - meteorShift()).toFixed(1)} m deep \xB7 50 m rings`;
    $("islandScale").textContent = fae ? islandOverview ? "Visit observatory" : "View island" : islandOverview ? "Dive to summit" : "Depth chart";
  }
  async function switchMeteor() {
    endSwim();
    await prepareCoasts();
    if (!anchorKey) return;
    inspector.dismiss();
    const past = dimension.mode !== "reality" && Boolean(coastGrid);
    coastGrid == null ? void 0 : coastGrid.setDrop(dimension.drop);
    if (past !== historic) {
      historic = past;
      detailRequest == null ? void 0 : detailRequest.abort();
      streamed.setEnabled(!historic);
      rebase();
      if (!historic && domain === "earth") loadDetail(latitude, longitude);
    }
    atlas == null ? void 0 : atlas.setCoasts(historic ? coastGrid : null, renderer.capabilities.maxTextureSize, dimension.fae, dimension.drop);
    if (domain !== "earth") return;
    showMeteor();
    const floor = surfaceElevation(latitude, longitude);
    if (!Number.isFinite(floor)) return;
    if (floor < -minimumFloatingDepth && (driving || !isFlying && medium === "air")) {
      settleOnWater(0);
    } else if (floor >= 0 && (medium !== "air" || altitude < floor + landingClearance)) {
      altitude = floor + landingClearance;
      medium = "air";
      waterManeuver = null;
      vertical = 0;
      updateLandingGear(!isFlying);
    } else if (medium === "water") {
      altitude = Math.max(altitude, floor + landingClearance);
    }
    sync();
  }
  let inspectionId=0;
  async function inspectLandmark(landmark, requestedProgress, enterFae=false) {
    if (transit.available) return transit.go(landmark.name,()=>inspectLandmark(landmark,requestedProgress,enterFae));
    const siteId=({'el-castillo':'483',xibalba:'483','taj-mahal':'252','eiffel-tower':'600','statue-of-liberty':'307','big-ben':'426','qin-estate':'441'})[landmark.id]
    $('scienceReadout').site=siteId?{catalogId:siteId,name:landmark.name}:null
    const request=++inspectionId;
    let earlyPass=null;
    const chapter = route.get("landmark") === "xibalba" ? route.get("stop") : null;
    const initial = {
      section: "section",
      oldest: "oldest",
      entrance: "oldest",
      jaguar: templeEnd - 1.3,
      chac: templeEnd - 4.2,
      holtun: 128 - arrivalSeconds,
      osario: 97 - arrivalSeconds,
      shaft: 98 - arrivalSeconds,
      cenote: lakeStart,
      dive: passageLength
    };
    const progress = requestedProgress ?? (insideCastillo == null ? void 0 : insideCastillo.distance) ?? ((inspectedLandmark == null ? void 0 : inspectedLandmark.id) === "el-castillo" ? 0 : Object.hasOwn(initial, chapter) ? initial[chapter] : -arrivalSeconds);
    route.delete("stop");
    leaveCastillo();
    const status = $("landmarkStatus");
    $("visitLandmark").disabled = true;
    status.textContent = "Loading " + landmark.name + "\u2026";
    try {
      if (landmark.id === "qin-estate") {
        chooseCamera("reality");
        dimension.select("reality");
        qinEstate = qinEstate || await (await import("./heritage/qin/fae/estate.js")).createQinEstate(renderer);
        qinEstate.go(0, performance.now() - 3e3);
        domain = "earth";
        await activateEarth(landmark.latitude - 3e-3, landmark.longitude, 0);
        configureCourse(landmark);
        inspectedLandmark = landmark;
        cameraYaw = cameraPitch = 0;
        cameraZoom = 1;
        $("landmarkView").hidden = true;
        $("touchFlight").hidden = true;
        $("qin-bar").hidden = false;
        warpDrawer.open = true;
        if(enterFae) goQin(1); else updateQinBar();
        status.textContent = enterFae ? "Entering Mount Li Estate" : "Approach the surface gate in Reality View.";
        return;
      }
      const interior = landmark.id === "xibalba";
      if (interior) dimension.select("reality");
      const site = interior ? landmarks.find((l) => l.id === "el-castillo") : landmark;
      // The GLES tour owns all geometry through the underwater circuit.
      // Only the optional interactive FAE realm needs the web assets.
      const earlyFlight=interior && progress<0 && window.NautilusGL &&
        typeof window.NautilusGL.seek==="function" && $("world").dataset.loadingSite;
      const nativeDive=earlyFlight && typeof window.NautilusGL.subsurface==="function";
      async function prepareSite(){
        // Leave the WebView free for input during native startup. An early
        // exit avoids both GLB decodes. A chapter jump ends the wait early.
        if(earlyFlight && !nativeDive && progress < -30){
          for(let i=0;i<30;i++){
            await new Promise(resolve=>setTimeout(resolve,500));
            if(request!==inspectionId || insideCastillo!==earlyPass)return null;
            if((i>=9 && !glVisible) || earlyPass.distance>=-30)break;
          }
        }
        if (site.id === "el-castillo" && !groundsRequest) {
          groundsRequest = loadGrounds(projectorGPU).then((group) => {
            chichenGrounds = group;
            earth.add(group);
          }).catch((error) => {
            groundsRequest = null;
            console.warn(error);
          });
        }
        const model = await landmarkScenery.load(site);
        if(request!==inspectionId || (earlyPass && insideCastillo!==earlyPass))return null;
        if (site.id === "el-castillo") {
          templeModel = model;
          weatherTemple(model);
          restoreSculptures(model);
          await groundsRequest;
          if(request!==inspectionId || (earlyPass && insideCastillo!==earlyPass))return null;
          if (!chichenGrounds && interior) throw Error("Full site unavailable");
        }
        if (site.id === "el-castillo" && chichenGrounds) {
          const { createXibalba } = await import("./xibalba/night.js?v=pbr3");
          if(request!==inspectionId || (earlyPass && insideCastillo!==earlyPass))return null;
          xibalba = xibalba || createXibalba(model, chichenGrounds, () => {
            endLandmarkInspection();
            dimension.select("reality");
          }, () => startXibalbaFlight(landmarks.find((l) => l.id === "xibalba"), -arrivalSeconds));
        }
        return model;
      }
      const pendingModel=nativeDive?null:prepareSite();
      // Yield until the viewer loop and bridge variables are initialized.
      const model=earlyFlight ? await Promise.resolve(null) : await pendingModel;
      if(request!==inspectionId)return;
      chooseCamera(landmark.id === "atlantis" ? "reality" : "follow");
      domain = "earth";
      const approach = Math.max(250, (landmark.height ?? landmark.viewHeight) * 1.5) / earthRadius / radians;
      const terrainReady = activateEarth(landmark.latitude - approach, landmark.longitude, 0);
      configureCourse(landmark);
      function placeModel(scene){
        scene.position.copy(landmarkScenery.place(landmark));
        scene.visible=true;
      }
      if(model)placeModel(model);
      sealHatch();
      inspectedLandmark = landmark;
      if (interior) {
        cameraYaw = cameraPitch = 0;
        cameraZoom = 1;
        startXibalbaFlight(landmark, progress);
        insideCastillo.autoEnter=enterFae;
        if(earlyFlight){
          // Earth must be able to resume immediately if the pilot exits
          // before the background model and terrain promises settle.
          earlyPass=insideCastillo;
          delete $("world").dataset.loadingSite;
          $("visitLandmark").disabled=false;
        }
        navigationDrawer.open = false;
        navigationDrawer.classList.remove("expanded");
      }
      $("xib-enter").hidden = visitLake.hidden = $("cenoteNote").hidden = landmark.id !== "el-castillo";
      enterCastillo.hidden = landmark.id !== "el-castillo";
      enterCastillo.textContent = "Fly inside \xB7 3% size";
      $("islandScale").hidden = !landmark.islandDistance;
      $("landmarkViewName").textContent = landmark.name;
      if (landmark.islandDistance) {
        setIslandScale(!dimension.fae || route.get("view") === "island");
        if (dimension.fae && route.get("view") === "street") streets.visit(0);
      }
      $("landmarkView").hidden = interior || landmark.id === "atlantis";
      $("touchFlight").hidden = true;
      landmarkLight.intensity = landmark.id === "taj-mahal" ? 0.65 : 0.95;
      landmarkLight.visible = true;
      $("flightDrawer").open = false;
      if (route.get("swim") === "1" && landmark.id === "atlantis") {
        route.delete("swim");
        startSwim();
      }
      if(nativeDive){
        earlyPass.loadRealm=async()=>{
          const scene=await prepareSite();
          if(scene && request===inspectionId && insideCastillo===earlyPass)placeModel(scene);
        };
        status.textContent="Guided flight";
        return;
      }
      if(earlyFlight){
        const [scene]=await Promise.all([pendingModel,terrainReady]);
        if(request!==inspectionId || insideCastillo!==earlyPass)return;
        placeModel(scene);
        status.textContent="Drag to orbit. Pinch or scroll to zoom.";
        return;
      }
      await terrainReady;
      if (inspectedLandmark === landmark) status.textContent = "Drag to orbit. Pinch or scroll to zoom.";
    } catch (error) {
      if(request!==inspectionId || (earlyPass && insideCastillo!==earlyPass))return;
      console.error("Landmark inspection failed", landmark.id, error);
      status.textContent = "Could not load " + landmark.name + ". Try again when online.";
    } finally {
      if(request===inspectionId)$("visitLandmark").disabled = false;
    }
  }
  function bindLandmarkControls() {
    const select = $("landmarkChoice");
    for (const landmark of landmarks) select.add(new Option(landmark.name, landmark.id));
    function refreshCredits() {
      const landmark = landmarks.find((item) => item.id === select.value);
      const credits = $("landmarkCredits");
      credits.href = landmark.source;
      credits.textContent = (landmark.route ? "Mapped route by " : "Model by ") + landmark.credit;
      credits.hidden = false;
      return landmark;
    }
    select.onchange = () => {
      refreshCredits();
    };
    $("visitLandmark").disabled = $("plotLandmark").disabled = false;
    $("visitLandmark").onclick = async () => {
      const landmark = refreshCredits();
      selectDestinationDimension(dimension,landmark);
      if (landmark.id !== "xibalba" || !window.NautilusGL) return inspectLandmark(landmark,undefined,landmark.dimension==="fae");
      // Use the same native approach as a direct Xibalba launch.
      nublarView = false;
      if (nublarTerrain) nublarTerrain.visible = false;
      $("world").dataset.loadingSite = "true";
      try { await inspectLandmark(landmark,undefined,true); }
      finally { delete $("world").dataset.loadingSite; }
    };
    $("plotLandmark").onclick = () => {
      endLandmarkInspection();
      configureCourse(refreshCredits());
      $("landmarkStatus").textContent = "Course plotted.";
    };
    $("swimStart").onclick = startSwim;
    $("swimReset").onclick = () => {
      swim.reset();
      cameraYaw = 0;
      cameraPitch = -0.35;
    };
    $("swimExit").onclick = endSwim;
    $("islandScale").onclick = () => setIslandScale(!islandOverview);
    $("exitLandmark").onclick = endLandmarkInspection;
    const initial = landmarks.find((landmark) => landmark.id === route.get("landmark"));
    if (initial) select.value = initial.id;
    refreshCredits();
    return initial;
  }
  let anchorKey = 0;
  function rebase() {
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
    parkingRequest == null ? void 0 : parkingRequest.abort();
    launchSiteRevision++;
    trenchGuide = null;
    rossApproach = false;
    diveTransit = diveNavigation = null;
    $("locationStatus").textContent = "";
  }
  function activateEarth(lat, lon, bearing2 = 180, region = null) {
    if (!region?.heritage && transit.available) return transit.go(lat.toFixed(2)+'°, '+lon.toFixed(2)+'°',()=>activateEarth(lat,lon,bearing2,region));
    $('scienceReadout').site=null
    endLandmarkInspection();
    if(flyover?.heritage && !region?.heritage){endRide();tripControls.style.display="none";}
    if(leg?.ordinary)endRide();
    flyover=region;
    if(region?.heritage)$('scienceReadout').site=region;
    nextWeatherPosition = 0;
    tourReadyAt = tourDeadline = 0;
    $("terrainTourTitle").hidden = true;
    cancelLocationRequest();
    launchLift=0;
    const parking = monumentDriveway.parking(lat,lon,earthRadius*radians);
    if(parking){lat=parking.latitude;lon=parking.longitude;}
    latitude = clamp(lat * radians, -Math.PI / 2, Math.PI / 2);
    longitude = wrap(lon + 180, 360) * radians - Math.PI;
    homeSite = { type: "earth", name: "Launch site", latitude: latitude / radians, longitude: longitude / radians };
    outward.copy(globePoint(latitude, longitude));
    forward.crossVectors(outward, eastAt(longitude)).normalize();
    forward.applyAxisAngle(outward, (bearing2 - 180) * radians);
    const floor = surfaceElevation(latitude, longitude);
    medium = floor < -minimumFloatingDepth ? "surface" : "air";
    altitude = medium === "surface" ? floatingHeight : Math.max(floor, 0) + landingClearance;
    isFlying = driving = orbitAscent = false;
    daylight.refresh();
    following = arrived = false;
    waterManeuver = null;
    speed = vertical = pitch = bank = courseDistance = 0;
    $("latitude").value = lat;
    $("longitude").value = lon;
    $("power").value = medium === "surface" ? 0 : 55;
    setUnderway(medium === "surface");
    updateLandingGear(medium === "air" && floor >= 0);
    if(flyover){
      detailRequest?.abort();
      anchor.copy(outward);
      east.copy(eastAt(longitude));
      south.crossVectors(east,anchor).negate();
      medium="air";
      return;
    }
    rebase();
    sync();
    if($("world").dataset.loadingSite && typeof window.NautilusGL?.subsurface==="function")return;
    return transit.track(loadDetail(latitude, longitude));
  }
  function spaceTarget() {
    if (course.type !== "earth") return courseTarget;
    return steerTo.copy(courseTarget).multiplyScalar((earthRadius + reentryHeight - 1e3) * auLightYears / auMetres).add(earthPosition);
  }
  function updateCourseDisplay() {
    $("gettysburgVisit").hidden = (course == null ? void 0 : course.id) !== "gettysburg";
    $("followCourse").hidden = !course || arrived;
    $("explorePlanet").hidden = (course == null ? void 0 : course.type) !== "solar";
    if ((course == null ? void 0 : course.type) === "solar") $("explorePlanet").textContent = "Explore " + course.name;
    if (!course) return;
    $("followCourse").textContent = following ? "Cancel course hold" : "Follow course";
    let range = "";
    if (course.type === "earth" && domain === "earth") {
      range = " \xB7 " + Math.round(outward.angleTo(courseTarget) * earthRadius / 1e3).toLocaleString() + " km";
    } else if (domain === "space") {
      const distance = galactic.distanceTo(spaceTarget());
      range = layer === "solar" && distance < 0.1 ? " \xB7 " + (distance / auLightYears).toFixed(3) + " AU" : " \xB7 " + distance.toLocaleString(void 0, { maximumFractionDigits: 1 }) + " ly";
    }
    $("plottedCourse").textContent = arrived ? "Destination reached \xB7 " + course.name : (following ? "Following course \xB7 " : "Course set \xB7 ") + course.name + range;
  }
  function configureCourse(target) {
    $('scienceReadout').site=target.kind==='UNESCO'?target:null
    course = target;
    arrived = following = orbitAscent = false;
    waterManeuver = null;
    if (target.type === "earth") {
      courseTarget = globePoint(target.latitude * radians, target.longitude * radians);
    } else if (target.type === "solar") {
      loadPlanetMap(target.id);
      courseTarget = orbitalPosition(target);
      courseTarget.y += (target.radius + 2e5) / auMetres;
      courseTarget.multiplyScalar(auLightYears).add(sunPosition);
    } else {
      courseTarget = galacticPosition(target);
    }
    coursePoint.visible = target.type !== "earth" && target.type !== "solar";
    if (coursePoint.visible) coursePoint.position.copy(courseTarget);
    sync();
    cues == null ? void 0 : cues.play("course");
  }
  function beginAscent() {
    startTripCamera();
    sealHatch();
    endLandmarkInspection();
    cancelLocationRequest();
    driving = false;
    isFlying = orbitAscent = true;
    if (medium === "surface") medium = "air";
    waterManeuver = null;
    $("power").value = 100;
    speed = Math.max(speed, 48);
    vertical = Math.max(vertical, 10);
    altitude = Math.max(altitude, surfaceElevation(latitude, longitude) + landingClearance + 8);
    setUnderway(true);
    sync();
  }
  function explorePlanet(planet) {
    endLandmarkInspection();
    cancelLocationRequest();
    $("terrainTourTitle").hidden = true;
    const center = planetCenters.get(planet.id);
    const sunward = center.clone().negate().normalize();
    const saturn = planet.id === "saturn";
    sunward.y = saturn ? 0.87 : 0.28;
    if (saturn) sunward.applyAxisAngle(V(0, 1, 0), -0.32);
    sunward.normalize();
    const distance = saturn ? window.innerWidth < window.innerHeight ? 11.8 : 7.1 : 3;
    galactic.copy(center).addScaledVector(sunward, distance * planet.radius / auMetres).multiplyScalar(auLightYears).add(sunPosition);
    galacticYaw = Math.atan2(-sunward.z, -sunward.x);
    galacticPitch = Math.asin(-sunward.y);
    domain = "space";
    driving = isFlying = false;
    spaceSpeed = 0;
    finishCourse();
    updateViewScene();
  }
  $("explorePlanet").onclick = () => {
    if ((course == null ? void 0 : course.type) === "solar") explorePlanet(course);
  };
  $("followCourse").onclick = () => {
    if (!course || arrived) return;
    endLandmarkInspection();
    waterManeuver = null;
    following = !following;
    if (following) {
      startTripCamera();
      if (domain === "earth") {
        if (course.type !== "earth") beginAscent();
        else {
          driving = false;
          levelHold = true;
          $("hold").setAttribute("aria-pressed", "true");
          $("power").value = Math.max(65, Number($("power").value));
          if (!isFlying) $("start").click();
        }
      } else {
        running = true;
        courseLength = galactic.distanceTo(spaceTarget());
        if (Number($("power").value) < 10) $("power").value = 65;
      }
    } else {
      orbitAscent = false;
      if (domain === "space") running = false;
    }
    sync();
  };
  function finishCourse() {
    following = false;
    orbitAscent = false;
    arrived = true;
    if (domain === "space") running = false;
    sync();
    cues == null ? void 0 : cues.play("arrival");
  }
  function solarSpeedLabel() {
    const auPerSecond = spaceSpeed / auLightYears;
    return auPerSecond >= 1e-3 ? auPerSecond.toFixed(3) + " AU/s" : Math.round(auPerSecond * auMetres / 1e3).toLocaleString() + " km/s";
  }
  function earthLayer() {
    if (medium === "water") return "World \xB7 Underwater";
    if (medium === "surface") return "World \xB7 Water surface";
    if (altitude > 12e3) return "Earth \xB7 Upper atmosphere";
    const local = detail && detail.point.distanceTo(outward) * earthRadius < 1e3;
    return (local ? "Local" : "World") + (isFlying ? " \xB7 Air" : "");
  }
  function syncBody() {
    if (!bodyActive) return;
    $("world").classList.toggle("body-overview", !!(bodyMode == null ? void 0 : bodyMode.overview));
    $("world").classList.toggle("matter-closeup", !!(bodyMode == null ? void 0 : bodyMode.matterActive));
    $("scienceView").hidden = !bodyMode || bodyMode.overview || bodyMode.matterActive;
    const region = (bodyMode == null ? void 0 : bodyMode.region) ?? "Body";
    $("flightLayer").textContent = region;
    $("bodyToggle").textContent = "Exit " + region;
    const status = (bodyMode == null ? void 0 : bodyMode.status) ?? "Loading scene\u2026";
    if ($("status").textContent !== status) $("status").textContent = status;
    $("instruments").textContent = (bodyMode == null ? void 0 : bodyMode.instruments) ?? "";
    $("start").textContent = (bodyMode == null ? void 0 : bodyMode.action) ?? "Loading\u2026";
    $("start").disabled = !bodyMode || bodyMode.pending;
    syncWarpDisplay();
    updateThrottleReadout();
    if (!projectionMode) updateTouchPilot();
  }
  async function openBody(view = "atlas", scale, entry) {
    startTripCamera();
    const request = ++bodyRequest;
    if (!bodyActive) {
      previousBodyPower = $("power").value;
      cancelLocationRequest();
      endLandmarkInspection();
      inspector.dismiss();
      resetTouchInput == null ? void 0 : resetTouchInput();
      $("power").value = 70;
      bodyActive = true;
      $("world").classList.add("body-mode");
      $("bodyToggle").textContent = "Exit Body";
      $("bodyControls").hidden = !bodyMode;
      setUnderway(true);
      updateLandingGear(false);
      updatePropellers(false, 1);
      voiceInput.expires = 0;
      for (const direction of ["up", "down"])
        document.querySelector('[data-flight="' + direction + '"]').hidden = false;
      syncBody();
    }
    try {
      if (!bodyMode) {
        const { createBodyMode } = await import("./voyage/body-mode.js?v=38");
        if (request !== bodyRequest) return;
        bodyMode = createBodyMode(ship, cabin, {
          resetCamera: () => {
            cameraYaw = cameraPitch = 0;
            cameraZoom = 1;
          },
          change: syncBody,
          dismiss: () => inspector.dismiss(),
          measure: (info) => showScienceRecord(info),
          inspect: (detail2, point) => inspector.open(detail2, point, "body")
        });
      }
      $("bodyControls").hidden = false;
      await bodyMode.set(view);
      if (request !== bodyRequest) return;
      if (scale) bodyMode.openScale(scale);
      if (entry === "sun") bodyMode.beginSunApproach();
    } catch (error) {
      if (request !== bodyRequest) return;
      $("status").textContent = "Scene could not load.";
      console.error(error);
    }
  }
  function closeBody() {
    ++bodyRequest;
    bodyActive = false;
    bodyMode == null ? void 0 : bodyMode.deactivate();
    drawScienceReadout(scienceDisplay.screen, null, "Science station");
    scienceDisplay.texture.needsUpdate = true;
    scaleCabinLights(1);
    resetTouchInput == null ? void 0 : resetTouchInput();
    inspector.dismiss();
    $("world").classList.remove("body-mode", "body-overview", "matter-closeup");
    $("bodyToggle").textContent = "Body Atlas";
    $("bodyControls").hidden = $("scienceView").hidden = true;
    $("power").value = previousBodyPower;
    $("start").disabled = false;
    viewScene.add(ship, cabin);
    camera.near = viewScene === solarSystem ? 1e-3 : 0.22;
    camera.far = viewScene === earth ? 4e5 : viewScene === solarSystem ? 650 * solarRenderUnits : 12e7;
    cameraYaw = cameraPitch = 0;
    cameraZoom = 1;
    chooseCamera(realitySelected ? "reality" : cameraView);
    $("worldWeather").hidden = domain !== "earth";
    sync();
    if (!projectionMode) updateTouchPilot();
  }
  $("scienceView").onclick = () => {
    const show = !scienceView;
    chooseCamera("cockpit");
    scienceView = show;
    $("scienceView").textContent = show ? "Return to helm" : "Science station";
    if (show) scienceDrawer.open = false;
  };
  $("bodyToggle").onclick = () => bodyActive ? closeBody() : openBody();
  $("followVoyager").onclick = () => openBody("voyager", "launch");
  $("timeTravel").onclick = () => openBody("earthTime");
  $("originsFlight").onclick = () => openBody("origins");
  $("warpPresent").onclick = closeBody;
  $("warpOrbitLaunch").onclick = () => $("orbitLaunch").click();
  $("warpTimeAction").onclick = () => bodyMode == null ? void 0 : bodyMode.toggle();
  $("warpEngage").onclick = () => {
    if (!bodyActive && domain === "space") $("start").click();
  };
  function syncWarpDisplay() {
    const inSpace = !bodyActive && domain === "space";
    const timeJourney = bodyActive && ["Earth timeline", "Origins", "Spacecraft"].includes(bodyMode == null ? void 0 : bodyMode.region);
    const rewind = timeJourney && bodyMode.region === "Earth timeline";
    const route2 = $("bodyRoute");
    const slot = $(timeJourney ? "warpRouteSlot" : "bodyRouteSlot");
    if (route2.parentElement !== slot) slot.append(route2);
    $("warpDrive").hidden = bodyActive;
    $("warpTimeline").hidden = !timeJourney;
    $("rewindRateLabel").hidden = !rewind;
    $("warpEngage").hidden = !inSpace;
    $("warpEngage").disabled = $("warpSpeed").disabled = !inSpace;
    $("warpOrbitLaunch").hidden = inSpace || $("orbitLaunch").hidden;
    $("warpEngage").textContent = running ? "Stop warp" : "Engage warp";
    $("warpStatus").textContent = inSpace ? running ? "Warp engaged" : "Warp standby" : orbitAscent ? "Ascending to orbit\u2026" : medium === "water" ? "Surface before launching to orbit." : "Launch to orbit to engage warp.";
    if (timeJourney) {
      $("warpAge").textContent = [bodyMode.status, bodyMode.instruments].filter(Boolean).join(" \xB7 ");
      $("warpTimeAction").textContent = bodyMode.action;
      $("warpTimeAction").disabled = bodyMode.pending;
    }
  }
  function sync() {
    if (bodyActive) return syncBody();
    const onEarth = domain === "earth";
    const afloat = onEarth && medium === "surface";
    const mode = onEarth ? driving ? "drive" : afloat ? "surface" : isFlying ? medium : "parked" : running ? "warp" : "coast";
    if (mode !== cueMode) {
      voiceInput.expires = 0;
      if (cueMode) cues == null ? void 0 : cues.play(afloat ? "parked" : mode);
      cueMode = mode;
    }
    $("earthControls").hidden = $("hold").hidden = $("worldDaylight").hidden = !onEarth;
    $("spaceControls").hidden = onEarth;
    $("drive").hidden = !onEarth || isFlying || medium !== "air";
    $("drive").disabled = !onEarth || surfaceElevation(latitude, longitude) < 0;
    $("planDrive").disabled = $("drive").disabled || $("drive").hidden || projectionMode;
    if (!driving) reality.resetRoad();
    $("drive").textContent = driving ? "Park" : "Drive";
    $("roadBrake").hidden = !onEarth || !driving && !afloat;
    const brakeLabel = afloat ? "Cut throttle" : "Brake";
    $("roadBrake").setAttribute("aria-label", brakeLabel);
    $("roadBrake").querySelector(".pilot-action-label").textContent = brakeLabel;
    for (const direction of ["up", "down"])
      document.querySelector('[data-flight="' + direction + '"]').hidden = afloat;
    $("orbitLaunch").hidden = !onEarth || medium === "water" || orbitAscent;
    $("currentLocation").disabled = $("parkNearby").disabled = !onEarth || isFlying || driving;
    $("start").textContent = diveTransit ? diveTransit.paused ? "Resume transit" : "Pause transit" : trenchGuide ? trenchGuide.paused ? "Resume descent" : "Pause descent" : onEarth ? isFlying ? "Cut throttle" : "Blastoff" : running ? "Stop warp" : "Engage warp";
    updateThrottleReadout();
    $("status").textContent = diveTransit ? diveTransit.paused ? "Underwater transit paused" : "Underwater transit \xB7 " + diveTransit.destination : trenchGuide ? trenchGuide.paused ? "Descent paused \xB7 Challenger Deep" : "Challenger Deep \xB7 Guided descent" : onEarth && medium === "water" && Number.isFinite(trench == null ? void 0 : trench.elevation(latitude, longitude)) ? "Challenger Deep \xB7 Submerged" : onEarth && medium === "water" && (rossSquid == null ? void 0 : rossSquid.group.visible) ? rossApproach ? "Ross Sea \xB7 Approaching colossal squid" : "Ross Sea \xB7 Colossal squid habitat" : onEarth ? driving ? "Driving" : afloat ? "Afloat" : isFlying ? medium === "water" ? "Submerged" : "Earth flight" : $("drive").disabled ? "Ready at selected coordinates" : "Landed \xB7 Ready to drive" : { solar: "Solar system flight", galaxy: "Galactic free flight", universe: "Intergalactic flight" }[layer];
    syncWarpDisplay();
    updateCourseDisplay();
    updateWaterControls();
  }
  function updateViewScene() {
    const nextLayer = domain === "earth" ? "earth" : spaceLayer(galactic);
    const next = nextLayer === "earth" ? earth : nextLayer === "solar" ? solarSystem : space;
    if (viewScene !== next) {
      viewScene = next;
      viewScene.add(ship, cabin);
      camera.near = next === solarSystem ? 1e-3 : 0.22;
      camera.far = next === earth ? 4e5 : next === solarSystem ? 650 * solarRenderUnits : 12e7;
      camera.updateProjectionMatrix();
    }
    if (nextLayer !== layer) {
      layer = nextLayer;
      sync();
    }
    setUnderway(domain === "space" || isFlying || driving || medium === "surface");
  }
  function waterAction() {
    if (domain !== "earth" || driving || orbitAscent) return null;
    if (waterManeuver) return waterManeuver;
    if (medium === "water") return "surface";
    const floor = surfaceElevation(latitude, longitude);
    if (medium === "surface") return floor < -minimumDiveDepth ? "dive" : null;
    return altitude <= 120 && floor < -minimumFloatingDepth ? "alight" : null;
  }
  function updateWaterControls() {
    const action = waterAction();
    const active = waterManeuver === action && action !== null;
    for (const id of ["waterTransition", "touchWaterTransition"]) {
      const button = $(id);
      button.hidden = !action;
      button.disabled = active;
      const labels = { surface: ["Surface", "Surfacing\u2026"], dive: ["Dive", "Diving\u2026"], alight: ["Land on water", "Landing on water\u2026"] };
      const label = action ? labels[action][Number(active)] : "";
      if (button.textContent !== label) button.textContent = label;
    }
  }
  $("waterTransition").onclick = () => {
    const action = waterAction();
    if (!action || waterManeuver === action) return;
    endLandmarkInspection();
    cancelLocationRequest();
    waterManeuver = action;
    if (action === "dive") medium = "air";
    isFlying = true;
    following = false;
    levelHold = true;
    $("hold").setAttribute("aria-pressed", "true");
    $("power").valueAsNumber = action === "alight" ? 22 : Math.max(55, $("power").valueAsNumber);
    setUnderway(true);
    sync();
  };
  $("orbitLaunch").onclick = beginAscent;
  let roadAssist = true, roadLabel = "";
  const roadButton = $("roadAssist");
  roadButton.onclick = () => {
    roadAssist = !roadAssist;
    reality.resetRoad();
    roadButton.setAttribute("aria-pressed", String(roadAssist));
    roadButton.textContent = roadAssist ? "Follow roads: on" : "Follow roads: off";
  };
  $("planDrive").onclick = () => {
    if (bodyActive || isFlying || domain !== "earth" || medium !== "air") return;
    if (driving) $("roadBrake").click();
    reality.planDrive(latitude, longitude, () => {
      if (!driving) $("drive").click();
      if (!roadAssist) roadButton.click();
      following = false;
      $("power").value = 50;
      updateThrottleReadout();
      $("flightDrawer").open = false;
      if (!realitySelected && cameraView !== "cockpit") chooseCamera("reality");
    });
  };
  $("drive").onclick = () => {
    reality.resetRoad();
    endLandmarkInspection();
    cancelLocationRequest();
    driving = !driving;
    speed = vertical = pitch = bank = 0;
    following = false;
    $("power").value = 0;
    updateViewScene();
    sync();
  };
  $("roadBrake").onclick = () => {
    if (driving) speed = 0;
    $("power").value = 0;
    updateThrottleReadout();
    cues == null ? void 0 : cues.play("brake");
  };
  $("earthForm").onsubmit = (event) => {
    event.preventDefault();
    activateEarth($("latitude").valueAsNumber, $("longitude").valueAsNumber);
  };
  $("ocean").onclick = () => activateEarth(0, -150);
  function selectDiveCamera() {
    startTripCamera();
  }
  function chartDive(course2, progress, phase) {
    diveNavigation = { course: course2, progress, phase };
  }
  async function startReefDive() {
    if (transit.available) return transit.go('Hanauma Bay',()=>startReefDive());
    cancelLocationRequest();
    const revision = launchSiteRevision;
    $("locationStatus").textContent = "Loading Hanauma Bay seafloor\u2026";
    try {
      const dive = await ensureReef();
      if (revision !== launchSiteRevision) return;
      const lat = hanaumaBay.latitude, lon = hanaumaBay.longitude;
      const floor = dive.elevation(lat * radians, lon * radians);
      domain = "earth";
      activateEarth(lat, lon, 125);
      selectDiveCamera();
      chartDive(pacificCourse, 0, "Reef departure");
      if (route.get("light") !== "live") {
        $("daylightTime").value = route.get("light") === "night" ? "2026-09-16T09:30" : "2026-09-16T20:30";
        $("daylightTime").dispatchEvent(new Event("change"));
      }
      altitude = Math.max(floor + landingClearance + 1.2, -10.2);
      isFlying = levelHold = true;
      medium = "water";
      $("power").value = 0;
      $("hold").setAttribute("aria-pressed", "true");
      $("flightDrawer").open = false;
      setUnderway(true);
      updateLandingGear(false);
      updateViewScene();
      sync();
      return true;
    } catch {
      if (revision === launchSiteRevision)
        $("locationStatus").textContent = "Hanauma Bay seafloor unavailable.";
    }
  }
  $("hanaumaDive").onclick = startReefDive;
  async function startChallengerDive(atBottom = false) {
    if (transit.available) return transit.go('Challenger Deep',()=>startChallengerDive(atBottom));
    cancelLocationRequest();
    const revision = launchSiteRevision;
    $("locationStatus").textContent = "Loading Challenger Deep multibeam survey\u2026";
    try {
      if (!await prepareTrench(revision)) return;
      domain = "earth";
      activateEarth(challengerDeep.latitude, challengerDeep.longitude, 196);
      selectDiveCamera();
      chartDive(pacificCourse, 1, atBottom ? "Seafloor survey" : "Trench descent");
      driving = false;
      isFlying = true;
      levelHold = true;
      $("hold").setAttribute("aria-pressed", "true");
      $("power").value = 0;
      $("flightDrawer").open = false;
      setUnderway(true);
      updateLandingGear(false);
      trenchGuide = atBottom ? null : { elapsed: 0, paused: false };
      return finishChallengerStart(atBottom);
    } catch {
      if (revision === launchSiteRevision) $("locationStatus").textContent = "Challenger Deep multibeam survey unavailable.";
    }
  }
  async function prepareTrench(revision) {
    if (trench) return true;
    if (trenchLoading == null) trenchLoading = loadChallengerDeep().finally(() => {
      trenchLoading = null;
    });
    const survey = await trenchLoading;
    if (revision !== launchSiteRevision) return false;
    trench = survey;
    trench.group.visible = false;
    earth.add(trench.group);
    return true;
  }
  function finishChallengerStart(atBottom) {
    applyChallengerDive(atBottom ? 1 : 0);
    if (atBottom && route.get("wildlife") === "1") selectTrenchWildlife(0);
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
    altitude = Math.max(
      pose.altitude + ((trenchGuide == null ? void 0 : trenchGuide.submerged) ? -28 * (1 - smooth(progress, 0, 0.23)) : 0),
      floor + landingClearance + 0.65
    );
    if (diveNavigation) diveNavigation.phase = progress > 0.9 ? "Seafloor survey" : "Trench descent";
    pitch = pose.pitch;
    vertical = 0;
    speed = 0;
    bank = 0.06 * Math.sin(progress * 2 * Math.PI);
    isFlying = altitude < -0.35;
    medium = isFlying ? "water" : "surface";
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
  $("challengerDive").onclick = () => startChallengerDive();
  function startRossSeaDive(arrivedFromTransit = false) {
    if (transit.available) return transit.go('Ross Sea',()=>startRossSeaDive(arrivedFromTransit));
    if (!rossSquid) {
      rossSquid = createColossalSquid();
      earth.add(rossSquid.group);
    }
    domain = "earth";
    if (!arrivedFromTransit) {
      activateEarth(...rossArrival, 227);
      selectDiveCamera();
    }
    chartDive(southernCourse, 1, "Squid habitat");
    altitude = -rossSeaSquid.depth;
    isFlying = true;
    levelHold = true;
    medium = "water";
    $("hold").setAttribute("aria-pressed", "true");
    $("power").value = 28;
    speed = 3.3;
    rossApproach = true;
    $("flightDrawer").open = false;
    setUnderway(true);
    updateLandingGear(false);
    updateRossSquid(performance.now());
    updateViewScene();
    sync();
  }
  $("rossSeaDive").onclick = () => startRossSeaDive();
  function beginRossTransit() {
    chartDive(southernCourse, 0, "Leaving seafloor");
    diveTransit = { course: southernCourse, destination: "Ross Sea", elapsed: 0, startAltitude: altitude, paused: false };
    sync();
  }
  async function startRossTransit() {
    if (await startChallengerDive(true)) beginRossTransit();
  }
  $("rossSeaTransit").onclick = startRossTransit;
  async function startPacificTransit(continueSouth = false) {
    if (!await startReefDive()) return;
    const revision = launchSiteRevision;
    try {
      if (!await prepareTrench(revision)) return;
    } catch {
      if (revision === launchSiteRevision) $("locationStatus").textContent = "Challenger Deep multibeam survey unavailable.";
      return;
    }
    beginPacificTransit(continueSouth);
  }
  function beginPacificTransit(continueSouth) {
    chartDive(pacificCourse, 0, "Leaving the reef");
    diveTransit = { course: pacificCourse, destination: "Challenger Deep", elapsed: 0, startAltitude: altitude, paused: false, continueSouth };
    sync();
  }
  $("pacificTransit").onclick = () => startPacificTransit();
  function advanceDiveTransit(dt) {
    const transit = diveTransit;
    if (transit.paused) return;
    const pacific = transit.course === pacificCourse;
    const duration = pacific ? 56 : 63;
    const cruiseStart = pacific ? 7 : 9;
    const cruiseEnd = duration - 6;
    const time = transit.elapsed = Math.min(duration, transit.elapsed + dt);
    const departure = smooth(time, 0, cruiseStart);
    const cruise = clamp((time - cruiseStart) / (cruiseEnd - cruiseStart), 0, 1);
    const progress = pacific ? mix(departure * 1e-4, 1, cruise) : cruise;
    const { axis: axis2 } = pointOnDiveCourse(transit.course, progress, outward);
    [latitude, longitude] = coordinates(outward);
    forward.crossVectors(axis2, outward).normalize();
    const arrival = smooth(time, cruiseEnd, duration);
    const coastalDepth = pacific ? mix(transit.startAltitude, -25, departure) : mix(transit.startAltitude, -615, departure);
    const nominalAltitude = mix(
      pacific ? mix(coastalDepth, -615, smooth(cruise, 0, 0.035)) : coastalDepth,
      pacific ? -26 : -rossSeaSquid.depth,
      arrival
    );
    altitude = Math.max(nominalAltitude, surfaceElevation(latitude, longitude) + landingClearance + 1.2);
    pitch = (pacific ? -0.14 : 0.32) * Math.sin(departure * Math.PI) + (pacific ? 0.28 : -0.23) * Math.sin(arrival * Math.PI);
    vertical = bank = 0;
    speed = time < cruiseStart || time > cruiseEnd ? 6 : 20;
    chartDive(transit.course, progress, time < cruiseStart ? pacific ? "Leaving the reef" : "Leaving seafloor" : time < cruiseEnd ? "Time-compressed cruise" : pacific ? "Approaching trench" : "Habitat descent");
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
    const inHabitat = nearby < 440 && medium === "water";
    const animal = rossSquid.group;
    animal.visible = inHabitat && Math.abs(altitude + rossSeaSquid.depth) < 108;
    if (!animal.visible) return inHabitat;
    const x = squidSite.dot(east) * earthRadius, z = squidSite.dot(south) * earthRadius;
    const time = now / 1e3;
    animal.position.set(
      x - 13 + Math.sin(time * 0.31) * 6,
      -rossSeaSquid.depth + 3.5 + Math.sin(time * 0.75) * 0.8 - (x * x + z * z) / (2 * earthRadius),
      z + 13 + Math.cos(time * 0.31) * 3.5
    );
    animal.rotation.set(0.08 * Math.sin(time * 0.66), 2.31 + 0.27 * Math.sin(time * 0.31), 0.11 * Math.sin(time * 0.52));
    rossSquid.swim(time);
    return inHabitat;
  }
  $("currentLocation").onclick = useCurrentLocation;
  $("parkNearby").onclick = () => parkNear(latitude / radians, longitude / radians);
  async function parkNear(lat, lon) {
    if (domain !== "earth" || isFlying || driving) return;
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
    const timeout = setTimeout(() => request.abort(), 8e3);
    const message = $("locationStatus");
    const isCurrent = () => revision === launchSiteRevision && domain === "earth" && !isFlying && !driving;
    message.textContent = "Checking nearby parking\u2026";
    try {
      const site = await findParking(lat, lon, (latitude2, longitude2) => surfaceElevation(latitude2 * radians, longitude2 * radians) >= 0, request.signal);
      if (!isCurrent()) return;
      if (site) {
        activateEarth(site.latitude, site.longitude);
        message.textContent = `Parked in a mapped ${site.kind} \xB7 ${Math.round(site.distance)} m from the requested point.`;
      } else {
        message.textContent = "No mapped parking area large enough nearby. The current launch site is still active.";
      }
    } catch {
      if (isCurrent()) message.textContent = "Parking data unavailable. The current launch site is still active.";
    } finally {
      clearTimeout(timeout);
      if (parkingRequest === request) parkingRequest = void 0;
    }
  }
  function useCurrentLocation() {
    const message = $("locationStatus");
    if (!navigator.geolocation) {
      message.textContent = "Location unavailable. Enter coordinates to change the launch site.";
      return;
    }
    if (domain !== "earth" || isFlying || driving) return;
    const revision = ++launchSiteRevision;
    message.textContent = "Waiting for device location\u2026";
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (revision !== launchSiteRevision || domain !== "earth" || isFlying || driving) {
        if (revision === launchSiteRevision) message.textContent = "";
        return;
      }
      if(!monumentDriveway.parking(coords.latitude,coords.longitude,earthRadius*radians))
        activateEarth(coords.latitude,coords.longitude);
      parkNear(coords.latitude,coords.longitude);
    }, () => {
      if (revision === launchSiteRevision) {
        message.textContent = "Location unavailable. The selected launch site is still active.";
      }
    }, { timeout: 12e3, maximumAge: 3e4 });
  }
  $("spaceForm").onsubmit = (event) => {
    event.preventDefault();
    galactic.set($("gx").valueAsNumber, $("gy").valueAsNumber, $("gz").valueAsNumber);
    updateViewScene();
  };
  $("hold").onclick = (event) => {
    levelHold = !levelHold;
    event.currentTarget.setAttribute("aria-pressed", String(levelHold));
  };
  createCoursePicker({
    form: $("travelCourse"),
    type: $("travelType"),
    destination: $("travelDestination"),
    query: $("travelQuery"),
    coordinateBox: $("travelCoordinates"),
    latitude: $("travelLatitude"),
    longitude: $("travelLongitude"),
    status: $("travelStatus"),
    onCourse: configureCourse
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
    const value = Math.round(100*enginePower()) + "%";
    $("throttleValue").value = value;
    $("touchThrottleLabel").textContent = value + " thrust";
  }
  let touchThrottle = 0, touchYaw = 0, touchPitch = 0;
  let touchActionTarget = "start";
  let resetTouchInput;
  function updateTouchPilot() {
    const canLaunch = !bodyActive && domain === "earth" && !isFlying && !trenchGuide && !diveTransit;
    $("touchFlight").toggleAttribute("data-launch", canLaunch);
    $("driveLaunch").hidden = !(canLaunch && driving);
    if (bodyActive) {
      touchActionTarget = "start";
      $("touchPilot").dataset.mode = "body";
      $("touchAction").textContent = $("start").textContent;
      $("touchAction").disabled = $("start").disabled;
      $("touchDrive").hidden = $("touchWaterBrake").hidden = true;
      $("touchThrottlePad").hidden = $("touchSteeringPad").hidden = !bodyMode || bodyMode.overview || bodyMode.matterActive;
      $("touchWaterTransition").hidden = !(bodyMode == null ? void 0 : bodyMode.waterAction);
      if (bodyMode == null ? void 0 : bodyMode.waterAction) $("touchWaterTransition").textContent = bodyMode.waterAction;
      $("touchTelemetry").hidden = $("touchHeight").hidden = false;
      $("touchSteeringLabel").textContent = (bodyMode == null ? void 0 : bodyMode.submarine) ? "Turn / dive" : (bodyMode == null ? void 0 : bodyMode.guided) ? "Steer / look" : "Pitch / turn";
      $("touchSpeed").value = (bodyMode == null ? void 0 : bodyMode.status) ?? "";
      $("touchHeight").value = (bodyMode == null ? void 0 : bodyMode.instruments) ?? "";
      return;
    }
    $("touchAction").disabled = false;
    const afloat = domain === "earth" && medium === "surface";
    const piloting = isFlying || driving || afloat || domain === "space";
    const mode = piloting ? driving ? "road" : domain === "space" ? "space" : medium : "parked";
    const braking = driving && speed >= 0.3;
    touchActionTarget = driving ? braking ? "roadBrake" : "drive" : "start";
    const action = $("touchAction");
    const label = braking ? "Brake" : $(touchActionTarget).textContent;
    if (action.textContent !== label) action.textContent = label;
    if ($("touchPilot").dataset.mode !== mode) {
      $("touchPilot").dataset.mode = mode;
      $("touchSteeringLabel").textContent = driving || afloat ? "Steer" : "Pitch / turn";
      if (!piloting) resetTouchInput == null ? void 0 : resetTouchInput();
      $("touchThrottlePad").hidden = $("touchSteeringPad").hidden = $("touchTelemetry").hidden = !piloting;
    }
    if (!piloting) {
      const canDrive = surfaceElevation(latitude, longitude) >= 0;
      if ($("drive").disabled === canDrive) {
        $("drive").disabled = !canDrive;
        if (!inspectedLandmark)
          $("status").textContent = canDrive ? "Landed \xB7 Ready to drive" : "Ready at selected coordinates";
      }
    }
    $("touchDrive").hidden = piloting || $("drive").disabled;
    $("touchWaterBrake").hidden = !afloat || speed < 0.1 && $("power").valueAsNumber === 0;
    const height = $("touchHeight");
    height.hidden = domain !== "earth" || driving;
    if (!height.hidden && piloting) {
      const metres = altitude < 0 ? -altitude : Math.max(0, altitude - Math.max(0, surfaceElevation(latitude, longitude)));
      height.value = afloat ? "Afloat" : Math.round(metres) + (altitude < 0 ? " m depth" : " m AGL");
    }
    if (piloting) {
      $("touchSpeed").value = domain === "earth" ? Math.round(speed * 3.6) + " km/h" : layer === "solar" ? solarSpeedLabel() : spaceSpeed.toFixed(2) + " ly/s";
    }
  }
  if (!projectionMode) {
    $("driveLaunch").onclick = () => {
      if (driving && !isFlying && domain === "earth" && !bodyActive) $("start").click();
    };
    $("touchDrive").onclick = () => $("drive").click();
    $("touchAction").onclick = () => $(touchActionTarget).click();
    $("touchWaterBrake").onclick = () => $("roadBrake").click();
    $("touchWaterTransition").onclick = () => $(bodyActive ? "bodyWater" : "waterTransition").click();
    const resetThrottle = bindThumbstick($("throttleStick"), {
      vertical: true,
      onMove: (_, y) => {
        touchThrottle = y;
        if (bodyActive && y > 0.1) bodyMode == null ? void 0 : bodyMode.pilot();
      }
    });
    const resetSteering = bindThumbstick($("steeringStick"), {
      onMove: (x, y) => {
        touchYaw = x;
        touchPitch = !bodyActive && driving ? 0 : y;
        if (touchYaw || touchPitch) {
          if (bodyActive && !(bodyMode == null ? void 0 : bodyMode.guided)) bodyMode == null ? void 0 : bodyMode.pilot();
          else if (!bodyActive && (following || orbitAscent)) clearCourseHold();
        }
      }
    });
    resetTouchInput = () => {
      resetThrottle();
      resetSteering();
    };
    const drawer = $("flightDrawer");
    drawer.addEventListener("toggle", () => {
      if (drawer.open) resetTouchInput();
    });
    window.addEventListener("blur", resetTouchInput);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) resetTouchInput();
    });
  }
  $("power").addEventListener("input", updateThrottleReadout);
  $("start").onclick = () => {
    if (bodyActive) return bodyMode == null ? void 0 : bodyMode.toggle();
    if (diveTransit) {
      diveTransit.paused = !diveTransit.paused;
      diveNavigation.phase = diveTransit.paused ? "Transit paused" : "Resuming transit";
      sync();
      return;
    }
    if (trenchGuide) {
      trenchGuide.paused = !trenchGuide.paused;
      diveNavigation.phase = trenchGuide.paused ? "Descent paused" : "Resuming descent";
      sync();
      return;
    }
    endLandmarkInspection();
    cancelLocationRequest();
    if (domain === "space") {
      running = !running;
      if (!running) following = false;
    } else if (isFlying) {
      waterManeuver = null;
      following = orbitAscent = false;
      $("power").value = 0;
      cues == null ? void 0 : cues.play("brake");
    } else {
      sealHatch();
      const fromWater = medium === "surface";
      if (driving) {
        resetTouchInput == null ? void 0 : resetTouchInput();
        reality.resetRoad();
        following = false;
      }
      driving = false;
      medium = "air";
      isFlying = true;
      // Accelerate from the actual parked pose. Provide powered lift until
      // the wings carry the vehicle, without changing terrain or camera.
      launchLift=fromWater?0:3;
      if(fromWater)speed=Math.max(speed,48);
      vertical=fromWater?8:0;
      if (+$("power").value < 32) $("power").value = 55;
      setUnderway(true);
    }
    sync();
    if (!projectionMode) updateTouchPilot();
  };
  function adjustBridgeThrottle(delta) {
    if(delta<0)clearBeatPower()
    if (following || orbitAscent) clearCourseHold();
    const power = $("power");
    power.valueAsNumber = clamp(power.valueAsNumber + delta, 0, 100);
    updateThrottleReadout();
  }
  const inMotion = () => domain === "space" ? running : isFlying || driving || medium === "surface";
  const dashboardActions = {
    blastoff: {
      enabled: () => domain === "space" ? !running : !isFlying,
      run: () => $("start").click()
    },
    lowerThrust: { enabled: () => $("power").valueAsNumber > 0, run: () => adjustBridgeThrottle(-10) },
    raiseThrust: { enabled: () => $("power").valueAsNumber < 100, run: () => adjustBridgeThrottle(10) },
    brake: {
      enabled: inMotion,
      run: () => {
        if (driving) $("roadBrake").click();
        else cutCrewThrust();
      }
    },
    return: {
      enabled: () => Boolean(homeSite),
      run: () => configureCourse(homeSite)
    }
  };
  function setAction(action, held) {
    if ($("world").classList.contains("paintingFlight")) {
      if (held) actions.add(action);
      else actions.delete(action);
      return;
    }
    if (held) {
      actions.add(action);
      if (bodyActive && !(bodyMode == null ? void 0 : bodyMode.guided)) bodyMode == null ? void 0 : bodyMode.pilot();
      if (!bodyActive && following) {
        following = orbitAscent = false;
        sync();
      }
    } else actions.delete(action);
  }
  for (const button of document.querySelectorAll("[data-flight]")) {
    button.onpointerdown = (event) => {
      button.setPointerCapture(event.pointerId);
      setAction(button.dataset.flight, true);
    };
    button.onlostpointercapture = () => setAction(button.dataset.flight, false);
    const keyboardSteer = (event, active) => {
      if (event.code !== "Space" && event.code !== "Enter") return;
      event.preventDefault();
      setAction(button.dataset.flight, active);
    };
    button.onkeydown = (event) => keyboardSteer(event, true);
    button.onkeyup = (event) => keyboardSteer(event, false);
    button.onblur = () => setAction(button.dataset.flight, false);
  }
  window.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.target.matches("input, select, textarea, [contenteditable]")) return;
    if (bodyActive && event.code === "Space" && !event.repeat && !event.target.closest("button, a, summary")) {
      event.preventDefault();
      bodyMode == null ? void 0 : bodyMode.toggle();
      return;
    }
    const action = keys[event.code];
    if (!action) return;
    event.preventDefault();
    setAction(action, true);
  });
  window.addEventListener("keyup", (event) => setAction(keys[event.code], false));
  window.addEventListener("blur", () => actions.clear());
  const crewAllowed = () => !bodyActive && !projectionMode && $("acceptCrew").checked;
  let crewInputs = { yaw: 0, pitch: 0, expires: 0 };
  let crewNavigation = 0;
  function clearCourseHold() {
    following = orbitAscent = false;
    sync();
  }
  function cutCrewThrust() {
    waterManeuver = null;
    $("power").value = 0;
    running = false;
    if (driving) speed = 0;
    clearCourseHold();
    cues == null ? void 0 : cues.play("brake");
  }
  const hotas = createHotas($("world"));
  let roadActive = false, roadReady = false;
  function releaseHotasDrive() {
    if (roadActive && driving) $("roadBrake").click();
    roadActive = roadReady = false;
  }
  window.addEventListener("blur", releaseHotasDrive);
  function pollHotas() {
    const input = hotas.poll(!bodyActive && !diveTransit && !trenchGuide && !projectionMode);
    if (!input) {
      if (roadActive) releaseHotasDrive();
      return;
    }
    const { pressed, throttle, direction, trigger, idle } = input;
    const changeDrive = pressed[4] && (driving || canBoard());
    if (changeDrive) $("drive").click();
    if (!driving || !roadActive) roadReady = false;
    roadActive = driving;
    if (driving && idle && !trigger) roadReady = true;
    if (driving && trigger) {
      if (pressed[0] || speed || $("power").valueAsNumber) $("roadBrake").click();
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
    if ((following || orbitAscent) && (hotas.yaw || hotas.pitch || throttle !== void 0)) clearCourseHold();
    if (!changeDrive && throttle !== void 0 && (!driving || roadReady)) {
      $("power").valueAsNumber = throttle;
      updateThrottleReadout();
    }
    if (direction === 4) {
      course = courseTarget = null;
      coursePoint.visible = arrived = false;
      $("plottedCourse").textContent = "";
      clearCourseHold();
    } else if (direction !== void 0) {
      const type = $("travelType"), picker = $("travelDestination");
      if (direction === 0 && domain === "earth") {
        type.value = "earth";
        type.dispatchEvent(new Event("change"));
        let best = Infinity;
        for (const site of earthDestinations) {
          const angle = outward.angleTo(globePoint(site.latitude * radians, site.longitude * radians));
          if (angle < best) {
            best = angle;
            picker.value = site.id;
          }
        }
        picker.dispatchEvent(new Event("change"));
        $("travelCourse").requestSubmit();
      } else if (direction === 2 || direction === 6) {
        const options = Array.from(picker.options).filter((o) => o.value && o.value !== "coordinates");
        if (options.length) {
          const i = options.findIndex((o) => o.value === (course == null ? void 0 : course.id));
          const next = i < 0 ? direction === 2 ? 0 : options.length - 1 : (i + (direction === 2 ? 1 : -1) + options.length) % options.length;
          picker.value = options[next].value;
          picker.dispatchEvent(new Event("change"));
          $("travelCourse").requestSubmit();
        }
      }
    }
    if (!driving && !changeDrive) {
      if (pressed[0]) $("start").click();
      else if (pressed[1] && course) $("followCourse").click();
    }
    if (pressed[3]) chooseCamera(realitySelected ? "cockpit" : cameraView === "follow" && domain === "earth" && medium === "air" ? "reality" : "follow");
    if (realitySelected) {
      if (pressed[5]) $("realityTop").click();
      if (pressed[6]) $("realityGuide").click();
      if (pressed[7]) $("realityCenter").click();
    }
    const hatch = !canBoard() && hatchSealed() ? "Hatch locked" : hatchOpen ? stairs.scale.y === 1 ? "Hatch open" : "Opening hatch" : hatchSealed() ? "Hatch closed" : "Closing hatch";
    const road = driving ? "Drive " + Math.round(speed * 3.6) + " km/h \xB7 " + (trigger ? "Braking" : roadReady ? "B1 brake" : "Pull to idle") + " \xB7 B5 park \xB7 " : canBoard() ? "B5 drive \xB7 " : "";
    const label = realitySelected && domain === "earth" && medium === "air" ? (driving ? (trigger ? "Braking" : roadReady ? "B1 brake" : "Pull to idle") + " \xB7 B5 park" : (canBoard() ? "B5 drive \xB7 " : "") + "B3 " + hatch) + " \xB7 " + $("throttleValue").value + " \xB7 B6 overhead \xB7 B7 path \xB7 B8 center" : "HOTAS \xB7 " + road + $("throttleValue").value + " \xB7 B3 " + hatch + " \xB7 " + (course ? $("plottedCourse").textContent : "HAT \u2190 \u2192 Target \xB7 \u2191 Nearest \xB7 \u2193 Clear");
    if (hotas.display.textContent !== label) hotas.display.textContent = label;
  }
  $('roadBrake').addEventListener('click',clearBeatPower)
  $('power').addEventListener('input',clearBeatPower)
  const remoteStick = projectorGPU && bindRemoteFlight(canvas, () =>
    realitySelected && isFlying && !driving && !bodyActive &&
    !displays.some(drawer=>drawer.open) && !document.querySelector('dialog[open]'))
  function demand(plus, minus) {
    if (actions.has(plus) || actions.has(minus)) return Number(actions.has(plus)) - Number(actions.has(minus));
    if(remoteStick && isFlying && realitySelected){
      const axis=plus==='right'?remoteStick.state.x:remoteStick.state.y
      if(axis)return axis
    }
    const touch = plus === "right" ? yokeYaw || touchYaw : yokePitch || touchPitch;
    if (touch) return touch;
    const stick = plus === "right" ? hotas.yaw : hotas.pitch;
    if (stick) return stick;
    const voice = plus === "right" ? voiceInput.yaw : voiceInput.pitch;
    if (voice && performance.now() < voiceInput.expires) return voice;
    if (!crewAllowed() || performance.now() > crewInputs.expires) return 0;
    return plus === "right" ? crewInputs.yaw : crewInputs.pitch;
  }
  async function applyCrewCommand(station, command) {
    if (!command) return;
    if (station === "helm") {
      if (![-1, 0, 1].includes(command.yaw) || ![-1, 0, 1].includes(command.pitch)) return;
      crewInputs = { yaw: command.yaw, pitch: command.pitch, expires: performance.now() + 550 };
      if ((command.yaw || command.pitch) && (following || orbitAscent)) clearCourseHold();
      if (command.yaw || command.pitch) $("crewStatus").textContent = "Helm steering.";
    } else if (station === "engineering") {
      if (command.cut === true) cutCrewThrust();
      else if (Number.isFinite(command.power) && command.power >= 0 && command.power <= 100) {
        $("power").value = command.power;
        updateThrottleReadout();
      } else return;
      $("crewStatus").textContent = command.cut === true ? "Engineering cut thrust." : "Engineering set throttle.";
    } else if (station === "navigation") {
      const request = ++crewNavigation;
      if (command.cancel === true) {
        clearCourseHold();
        $("crewStatus").textContent = "Navigation cancelled course hold.";
      } else if (typeof command.course === "string" && command.course.length <= 400) {
        try {
          const target = await resolveCourse(new URLSearchParams(command.course));
          if (!crewAllowed() || request !== crewNavigation || !target) return;
          configureCourse(target);
          if (command.engage === true) $("followCourse").click();
          $("crewStatus").textContent = "Navigation set course for " + target.name + ".";
        } catch {
          if (crewAllowed() && request === crewNavigation) $("crewStatus").textContent = "Crew destination unavailable.";
        }
      }
    }
  }
  $("acceptCrew").onchange = () => {
    crewInputs.expires = 0;
    crewNavigation++;
    $("crewStatus").textContent = crewAllowed() ? "Crew controls on." : "Crew controls off.";
  };
  if (!projectionMode) watchStationCommands(crewAllowed, applyCrewCommand);
  function settleOnWater(power) {
    medium = "surface";
    isFlying = driving = following = false;
    waterManeuver = null;
    altitude = floatingHeight;
    speed = Math.min(speed, surfaceSpeed);
    pitch = bank = vertical = 0;
    $("power").valueAsNumber = power;
    sync();
  }
  function advanceEarth(dt) {
    var _a;
    if ($("roadPlanner").open) return;
    if (diveTransit || trenchGuide || driving || !isFlying && medium === "air") updateGimbals(dt);
    if (diveTransit) {
      const steering = demand("up", "down") || demand("right", "left") || $("power").valueAsNumber > 0;
      if (!steering) return advanceDiveTransit(dt);
      diveTransit = null;
      if (diveNavigation) diveNavigation.phase = "Manual control";
      rebase();
      sync();
    }
    if (rossApproach) {
      const target = rossSquid.group.position;
      const x = target.x - ship.position.x, z = target.z - ship.position.z;
      if (demand("up", "down") || demand("right", "left") || medium !== "water" || !rossSquid.group.visible) {
        rossApproach = false;
        sync();
      } else if (Math.hypot(x, z) < 17) {
        rossApproach = false;
        $("power").value = 0;
        speed = 0;
        sync();
      } else {
        rossSteer.copy(east).multiplyScalar(x).addScaledVector(south, z).normalize();
        forward.lerp(rossSteer, 1 - Math.exp(-2.3 * dt)).normalize();
      }
    }
    if (trenchGuide) {
      if (demand("up", "down") || demand("right", "left") || $("power").valueAsNumber > 0) {
        trenchGuide = null;
        if (diveNavigation) diveNavigation.phase = "Manual control";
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
    const floating = medium === "surface";
    if (!isFlying && !driving && !floating) return;
    const underwater = medium === "water";
    let pitchInput = demand("up", "down");
    const floorHere = flyover?.heritage?0:surfaceElevation(latitude, longitude);
    if (floating && floorHere >= 0) {
      medium = "air";
      altitude = floorHere + landingClearance;
      speed = pitch = bank = 0;
      $("power").value = 0;
      sync();
      return;
    }
    const openWater = floorHere < -minimumDiveDepth;
    const power = enginePower();
    if (pitchInput || !power || !openWater && waterManeuver === "dive" || floorHere >= -minimumFloatingDepth && waterManeuver === "alight") waterManeuver = null;
    if (waterManeuver === "surface") pitchInput = 1;
    else if (waterManeuver === "dive") pitchInput = underwater ? -0.55 : -0.8;
    else if (waterManeuver === "alight") pitchInput = -0.38;
    let turn = demand("right", "left");
    if(flyover && !turn && !following){
      const {x,z,heading}=nativePosition();
      const distance=Math.hypot(x,z),radius=flyover.radius;
      if(distance>radius*.80){
        // Capture a clockwise orbit inside the relief patch, without a jump
        // back to the starting point. Manual steering takes priority.
        const target=Math.atan2(x,-z)+Math.PI/2+Math.atan2(distance-radius,radius*.32);
        const error=wrap(target-heading+Math.PI,Math.PI*2)-Math.PI;
        turn=clamp((error*1.25+speed/radius)/.30,-1,1);
      }
    }
    const road = driving && roadAssist && !following ? reality.steer(latitude, longitude, Math.atan2(forward.dot(eastAt(longitude)), -forward.dot(south)), speed, dt, turn) : null;
    if ((road == null ? void 0 : road.arrived) && roadLabel === "Arrived" && $("power").valueAsNumber > 0) {
      reality.resetRoad();
    } else if ((road == null ? void 0 : road.arrived) && $("power").valueAsNumber > 0) {
      $("power").value = 0;
      updateThrottleReadout();
    }
    roadLabel = driving ? (road == null ? void 0 : road.label) || "Manual steering" : "";
    if (driving) {
      roadButton.title = roadLabel;
      roadButton.dataset.gap = ((_a = road == null ? void 0 : road.gap) == null ? void 0 : _a.toFixed(2)) ?? "";
    }
    if (following && course.type === "earth") {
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
        for (const ahead of [600, 2e3, 6e3, 12e3]) {
          samplePoint.copy(outward).applyAxisAngle(turnAxis, Math.min(ahead, remaining) / earthRadius);
          highest = Math.max(highest, elevation(...coordinates(samplePoint)));
        }
        pitchInput = clamp((highest + 800 - altitude) / 700, -0.6, 1);
      }
    }
    if (orbitAscent && !underwater) pitchInput = 1;
    const levelSurface = driving || floating;
    if (!driving) {
      const vector = updateGimbals(dt, turn, floating ? 0 : pitchInput, underwater||floating?0:power);
      turn = vector.x;
      if (pitchInput) pitchInput = vector.y;
    }
    const attitude = levelSurface ? 0 : pitchInput ? 0.33 * pitchInput : levelHold ? 0 : pitch;
    pitch = mix(pitch, attitude, 1 - Math.exp(-2.2 * dt));
    const maxBank = driving ? 0 : floating ? 0.075 : underwater ? 0.19 : 0.49;
    bank = mix(bank, turn * maxBank, 1 - Math.exp(-2.4 * dt));
    const highClimb = !underwater && !levelSurface && (orbitAscent || pitchInput > 0.5 && power > 0.75);
    const ascentSpeed = highClimb ? Math.max(orbitAscent ? 240 : 0, clamp(altitude * 0.045, 0, 2800)) : 0;
    if (driving) {
      speed = driveSpeed(speed, power, road == null ? void 0 : road.limit, dt);
    } else {
      const targetSpeed = flyover?.heritage?power*2*flyover.speed:power * (floating ? surfaceSpeed : underwater ? 24 : 175 + ascentSpeed) * (highClimb ? 1 : hullFactor());
      speed = mix(speed, targetSpeed, 1 - Math.exp(-(floating ? 0.85 : underwater ? 0.42 : 0.23) * dt));
    }
    if (driving && (road == null ? void 0 : road.limit) === 0 && road.rate === 0) speed = 0;
    if (floating && power === 0 && speed < 0.05) speed = 0;
    const stallWeight = openWater ? smooth(altitude, 4, 28) : 1;
    if(levelSurface || underwater || !power || pitchInput<0)launchLift=0;
    const lift=smooth(launchLift,0,1);
    launchLift=Math.max(0,launchLift-dt);
    const stall = levelSurface || underwater || flyover?.heritage ? 0 : Math.max(0, 38 * (highClimb ? 1 : hullFactor()) - speed) * 0.43 * stallWeight;
    vertical = levelSurface ? 0 : mix(vertical, Math.sin(pitch) * speed + lift*9 - stall*(1-lift) + ascentSpeed, 1 - Math.exp(-1.8 * dt));
    if (driving) turn *= Math.min(2.5, speed / 2, 40 / Math.max(1, speed));
    turnRate = (road == null ? void 0 : road.rate) ?? turn * (floating ? 0.41 : underwater ? 0.45 : 0.3);
    forward.applyAxisAngle(outward, turnRate * dt);
    axis.crossVectors(outward, forward).normalize();
    const distance = speed * Math.cos(pitch) * dt;
    samplePoint.copy(outward).applyAxisAngle(axis, distance / earthRadius).normalize();
    const [nextLat, nextLon] = coordinates(samplePoint);
    const floor = flyover?.heritage?0:surfaceElevation(nextLat, nextLon);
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
    if(flyover?.heritage && !orbitAscent){
      // The native relief, including below-sea-level terrain, owns clearance.
      altitude=clamp(altitude,flyover.altitude-flyover.radius*.55,flyover.altitude+flyover.span*.35);
      return;
    }
    if (driving) {
      if (floor < 0) {
        if (floor < -minimumFloatingDepth) settleOnWater($("power").valueAsNumber);
        else {
          driving = false;
          isFlying = true;
          setUnderway(true);
          sync();
        }
      } else {
        altitude = floor + landingClearance;
      }
    } else if (medium === "air" && floor >= 0 && vertical > 0 && altitude < floor + landingClearance) {
      altitude = floor + landingClearance;
    } else if (altitude <= floor + landingClearance && vertical <= 0) {
      altitude = floor + landingClearance;
      vertical = 0;
      if (floor >= 0) {
        speed = pitch = bank = 0;
        $("power").value = 0;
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
        settleOnWater($("power").valueAsNumber);
      } else if (!underwater && altitude <= floatingHeight && vertical <= 0 && (waterManeuver === "alight" || waterManeuver !== "dive" && pitchInput >= -0.1)) {
        settleOnWater(0);
      }
    }
    const belowSea = floor < -minimumDiveDepth && altitude < -0.35;
    if (!underwater && belowSea || underwater && medium === "water" && floor >= -minimumFloatingDepth) {
      medium = belowSea ? "water" : "air";
      if (belowSea) {
        speed = Math.min(speed, 24);
        vertical = Math.max(vertical, -7);
      }
      sync();
    }
    if (waterManeuver === "dive" && belowSea && altitude <= Math.max(-8, floor + landingClearance + 0.6)) {
      waterManeuver = null;
      pitch = vertical = 0;
    }
    if (waterManeuver === "surface" && medium === "air" && altitude >= 6) waterManeuver = null;
    if (!flyover && anchor.distanceTo(outward) * earthRadius > 14e3) rebase();
    if (altitude >= atmosphereHeight && vertical > 0) leaveEarth();
  }
  function leaveEarth() {
    galactic.copy(earthPosition).addScaledVector(outward, (earthRadius + altitude) * auLightYears / auMetres);
    const direction = moveDirection.copy(forward).addScaledVector(outward, Math.max(0.1, Math.tan(pitch))).normalize();
    galacticYaw = Math.atan2(direction.z, direction.x);
    galacticPitch = Math.asin(direction.y);
    domain = "space";
    running = true;
    orbitAscent = false;
    spaceSpeed = Math.hypot(speed, vertical) * auLightYears / auMetres;
    if (following) courseLength = galactic.distanceTo(spaceTarget());
    updateViewScene();
    sync();
  }
  function enterEarth(direction) {
    const returningToEarth = following && (course == null ? void 0 : course.type) === "earth";
    outward.copy(entryNormal);
    [latitude, longitude] = coordinates(outward);
    forward.copy(direction).addScaledVector(outward, -direction.dot(outward));
    if (forward.lengthSq() < 1e-4) forward.copy(eastAt(longitude));
    forward.normalize();
    altitude = reentryHeight - 1;
    speed = clamp(spaceSpeed * auMetres / auLightYears, 55, 175);
    vertical = -Math.max(16, speed * 0.4);
    pitch = -0.24;
    bank = 0;
    domain = "earth";
    medium = "air";
    isFlying = true;
    running = false;
    following = returningToEarth;
    $("latitude").value = latitude / radians;
    $("longitude").value = longitude / radians;
    rebase();
    updateViewScene();
    sync();
  }
  function cameraFloor(x, z) {
    if ((detail == null ? void 0 : detail.group.visible) && x > detailBounds.x && x < detailBounds.z && z > detailBounds.y && z < detailBounds.w) {
      const origin = detail.group.position;
      return origin.y + (detail.woodland ? monumentDriveway.support(x-origin.x,z-origin.z,detail.ground)
        : detail.ground(x-origin.x,z-origin.z));
    }
    const eastward = x / earthRadius, southward = z / earthRadius;
    surveyNormal.copy(anchor).multiplyScalar(Math.sqrt(Math.max(0, 1 - eastward ** 2 - southward ** 2))).addScaledVector(east, eastward).addScaledVector(south, southward);
    const [lat, lon] = coordinates(surveyNormal);
    const localSurvey = (trench == null ? void 0 : trench.elevation(lat, lon)) ?? (reef == null ? void 0 : reef.elevation(lat, lon));
    const surveyHeight = meteorFloor(lat, lon) ?? localSurvey + surveyOffset();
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
    earthNormalAt.copy(anchor).multiplyScalar(Math.sqrt(Math.max(0, 1 - x * x - z * z))).addScaledVector(east, x).addScaledVector(south, z);
    return coordinates(earthNormalAt);
  }
  function terrainHit(ray) {
    const local = [];
    if (reef == null ? void 0 : reef.group.visible) local.push(reef.group.children[0]);
    if (trench == null ? void 0 : trench.group.visible) local.push(trench.mesh);
    if (detail == null ? void 0 : detail.group.visible) {
      if (detail.apron) local.push(detail.apron);
      local.push(detail.group.children[0]);
    }
    const onLand = ray.intersectObjects([...local, terrain], false).find((hit) => {
      if (hit.object === (detail == null ? void 0 : detail.group.children[0]) && detail.apron) {
        const { x, z } = detail.group.position, bounds = detail.apron.geometry.boundingBox;
        if (hit.point.x - x > bounds.min.x && hit.point.x - x < bounds.max.x && hit.point.z - z > bounds.min.z && hit.point.z - z < bounds.max.z) return false;
      }
      return Math.abs(cameraFloor(hit.point.x, hit.point.z) - hit.point.y) < 5;
    });
    const tiled = streamed.pick(ray);
    const ground = tiled && (!onLand || tiled.distance < onLand.distance) ? tiled : onLand;
    if (camera.position.y >= seaHeight(camera.position.x, camera.position.z)) {
      const water = ray.intersectObject(sea, false)[0];
      if (water && (!ground || water.distance < ground.distance) && cameraFloor(water.point.x, water.point.z) < water.point.y - 0.5) return { ...water, water: true };
    }
    return ground;
  }
  function inspectAt(event) {
    var _a, _b;
    if (activeTrenchCamera) {
      const rect = canvas.getBoundingClientRect();
      const species = trenchSpecies[trenchSelection];
      if (event.inspectLens) return inspector.open(species, activeTrenchCamera.position, layer);
      if (trenchMagnifier.pointInLens(
        event.clientX - rect.left,
        event.clientY - rect.top,
        rect.width,
        rect.height,
        rayPoint
      )) {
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
      const hit = bodyMode == null ? void 0 : bodyMode.pick(ray);
      if (!hit) return inspector.dismiss();
      if (hit.board) return hit.board();
      (_a = hit.approach) == null ? void 0 : _a.call(hit);
      inspector.open(hit.detail, hit.point, "body");
      return;
    }
    const hull = cameraView === "follow" ? ray.intersectObject(ship, true).find(renderedHit) : void 0;
    if (domain === "earth") {
      const ground = terrainHit(ray);
      const building = landmarkScenery.pick(ray);
      if ((building == null ? void 0 : building.landmark.id) === "atlantis" && !dimension.fae) {
        const [lat2, lon2] = pickedCoordinates(building.point);
        const depth2 = -meteorFloor(lat2, lon2);
        if (Number.isFinite(depth2)) inspector.open({
          title: "Great Meteor Seamount",
          category: "NOAA ETOPO 2022",
          facts: [
            ["Depth", Math.round(depth2).toLocaleString() + " m"],
            ["Coordinates", (lat2 / radians).toFixed(4) + "\xB0 N, " + (-lon2 / radians).toFixed(4) + "\xB0 W"]
          ],
          links: [["NOAA ETOPO 2022", building.landmark.source]]
        }, building.point, layer);
        return;
      }
      const wildlife = (rossSquid == null ? void 0 : rossSquid.group.visible) ? ray.intersectObject(rossSquid.group, true)[0] : null;
      if (wildlife && (!ground || wildlife.distance < ground.distance) && (!hull || wildlife.distance < hull.distance)) {
        return inspector.open(colossalSquid, wildlife.point, layer);
      }
      const hit = building && (!ground || building.distance < ground.distance) ? building : ground;
      if (!hit) {
        if (hull) return inspector.dismiss();
        const bounds2 = canvas.getBoundingClientRect();
        const star = pickSkyPoint(earthSkyTargets, camera, ray.ray, rayPoint, bounds2.width, bounds2.height);
        if ((star == null ? void 0 : star.point.y) > 0) return inspector.open(star.getDetails(star.index), star.point, layer);
        return inspector.dismiss();
      }
      if (hull && hull.distance < hit.distance) return inspector.dismiss();
      const [lat, lon] = pickedCoordinates(hit.point);
      const latitude2 = lat / radians, longitude2 = lon / radians;
      const location2 = `${Math.abs(latitude2).toFixed(5)}\xB0 ${latitude2 < 0 ? "S" : "N"}, ${Math.abs(longitude2).toFixed(5)}\xB0 ${longitude2 < 0 ? "W" : "E"}`;
      if (hit.landmark) {
        const landmark = hit.landmark;
        inspector.open({
          title: landmark.name,
          category: "Landmark",
          facts: [["Coordinates", location2], landmark.route ? ["Model", "Mapped Mutianyu ridge, roughly 2.3 km"] : ["Model height", landmark.height + " m"]],
          links: [[landmark.credit, landmark.source]],
          target: landmark,
          nearby: { latitude: latitude2, longitude: longitude2 }
        }, hit.point, layer);
        return;
      }
      const floor = surfaceElevation(lat, lon);
      if (hit.object === (trench == null ? void 0 : trench.mesh)) {
        return inspector.open({
          title: "Challenger Deep seafloor",
          category: "Mariana Trench",
          facts: [["Survey depth", Math.round(-floor).toLocaleString() + " m"], ["Coordinates", location2]],
          links: [["NOAA multibeam survey", trenchSurvey]]
        }, hit.point, layer);
      }
      const depth = floor < 0;
      const summit = nearbySummit(latitude2, longitude2, floor);
      const title = (summit == null ? void 0 : summit.title) ?? (hit.water ? "Water surface" : depth ? "Seafloor" : "Terrain");
      const facts = [
        ["Coordinates", location2],
        [depth ? "Seafloor depth" : "Elevation above mean sea level", Math.abs(Math.round(floor)).toLocaleString() + " m"]
      ];
      inspector.open({
        title,
        category: summit ? "Summit area" : "Earth",
        facts,
        links: summit ? [["Summit reference", summit.source]] : void 0,
        nearby: { latitude: latitude2, longitude: longitude2 },
        target: { type: "earth", id: "coordinates", name: (summit == null ? void 0 : summit.title) ?? location2, latitude: latitude2, longitude: longitude2 }
      }, hit.point, layer);
      return;
    }
    const solar = layer === "solar";
    const body = solar ? ray.intersectObjects(planetBodies, true)[0] : null;
    if (body) {
      if (hull && hull.distance < body.distance) return inspector.dismiss();
      const details = body.object.userData.inspection ?? ((_b = body.object.parent) == null ? void 0 : _b.userData.inspection);
      if (details) return inspector.open(details(), body.point, layer);
    }
    if (hull) return inspector.dismiss();
    const bounds = canvas.getBoundingClientRect();
    const point = pickSkyPoint(
      solar ? [...planetMarkers, ...solarSkyTargets] : galacticSkyTargets,
      camera,
      ray.ray,
      rayPoint,
      bounds.width,
      bounds.height
    );
    if (point) inspector.open(point.getDetails(point.index), point.point, layer);
    else inspector.dismiss();
  }
  function constrainEarthCamera() {
    const eye = camera.position;
    const previousY = eye.y;
    eye.y = Math.max(eye.y, flight.groundLimit(cameraFloor(eye.x, eye.z), 1.4));
    if (cabin.visible) cameraAim.y += eye.y - previousY;
  }
  const wheelContact = V();
  function worldWheelGround(x, z) {
    ship.localToWorld(wheelContact.set(x, -wheelClearance, z));
    const gap = cameraFloor(wheelContact.x, wheelContact.z) - wheelContact.y;
    return -wheelClearance + clamp(gap / hullMetresPerUnit, -0.19, 0.15);
  }
  function earthView(dt) {
    const x = outward.dot(east) * earthRadius, z = outward.dot(south) * earthRadius;
    const y = altitude - (x * x + z * z) / (2 * earthRadius);
    ship.position.set(x, y, z);
    const floor = surfaceElevation(latitude, longitude);
    const overLand = floor >= 0;
    const heightAboveGear = altitude - floor - landingClearance;
    const landing = overLand && medium === "air" && vertical < -0.5 && heightAboveGear < Math.max(35, -vertical * 1.1);
    sight.set(forward.dot(east), Math.sin(pitch), forward.dot(south)).normalize();
    setAttitude(sight, bank);
    const submerged = medium === "water";
    const afloat = medium === "surface";
    const parkedOnLand = overLand && medium === "air" && !isFlying && !driving;
    const onWheels = !submerged && (driving || parkedOnLand);
    updateLandingGear(
      onWheels || landing,
      parkedOnLand ? Infinity : dt,
      onWheels ? worldWheelGround : void 0,
      driving ? speed / hullMetresPerUnit : 0
    );
    const canDeploy = parkedOnLand && !inspectedLandmark && !insideCastillo && speed === 0 && vertical === 0 && heightAboveGear <= 0.05;
    if (canDeploy) {
      boarding.setDeployed(hatchOpen ?? true);
      boarding.update(dt, worldWheelGround);
    } else sealHatch();
    cabin.getObjectByName("Interior boarding hatch cover").visible = !stairs.visible;
    updatePropellers(submerged, dt, Math.max(enginePower(), speed / 24));
    const narrow = camera.aspect < 0.85;
    const openWater = floor < -minimumDiveDepth;
    const diveBlend = openWater ? 1 - smooth(altitude, -14, 20) : 0;
    const groundView = afloat ? 0.85 : overLand && !submerged ? 1 - smooth(heightAboveGear, 0, 24) : 0;
    const chase = mix(mix(56, narrow ? 68 : 40, diveBlend), narrow ? 58 : 44, groundView);
    camera.position.copy(ship.position).addScaledVector(sight, -chase);
    const freeChase = openWater ? smooth(Math.abs(altitude), 3, 24) : 1;
    const rise = altitude < 0 ? Math.min(5, -altitude * 0.5) : 20 * freeChase;
    camera.position.y = y + mix(rise - sight.y * chase * freeChase, 11, groundView);
    camera.position.x += sight.z * 19 * groundView;
    camera.position.z += mix(mix(-10, -6, diveBlend), -sight.x * 19, groundView);
    if (cameraView === "follow" && !realitySelected && !inspectedLandmark && medium === "air") {
      const behind = steerTo.copy(sight).setY(0).normalize();
      camera.position.copy(ship.position).addScaledVector(behind, driving ? -32 : -49);
      camera.position.y += driving ? 21 : 32;
    }
    flight.follow(camera, ship.position);
    sea.position.set(x, y - altitude, z);
    wakeOrigin.value.set(x, z);
    wakeHeading.value.set(sight.x, sight.z).normalize();
    wakeAmount.value = afloat ? smooth(speed, 0.35, surfaceSpeed * 0.76) * (0.2 + 0.8 * smooth(earthSun.intensity, 0, 1.5)) : 0;
    drawCabinCamera();
    if ((realitySelected || cameraView === "cockpit") && !projectionMode && medium === "air" && !inspectedLandmark && !scienceView) {
      let bearing2;
      if ((course == null ? void 0 : course.type) === "earth" && !arrived) {
        const tangent = steerTo.copy(courseTarget).addScaledVector(outward, -outward.dot(courseTarget));
        bearing2 = Math.atan2(tangent.dot(east), -tangent.dot(south));
      }
      const driveway = (detail == null ? void 0 : detail.woodland) && detail.group.visible && Math.hypot(x - detail.group.position.x, z - detail.group.position.z) < 98 ? detail : null;
      reality.update({
        hullSize: flight.size,
        chaseScale: flight.chase,
        driveway,
        photoDrive: driving && roadPhotos.ready,
        roadLabel: driving ? roadLabel : "",
        cockpit: !realitySelected,
        pitch,
        bank,
        throttle: Math.round(100*enginePower()),
        latitude,
        longitude,
        sun: earthSun.intensity,
        bearing: bearing2,
        origin: ship.position,
        dt,
        speed,
        heading: Math.atan2(sight.x, -sight.z),
        driving,
        flying: isFlying,
        landing,
        height: heightAboveGear,
        yaw: cameraYaw,
        tilt: cameraPitch,
        zoom: cameraZoom,
        turnRate: driving || isFlying ? turnRate : 0,
        vertical,
        navigation: course ? $("plottedCourse").textContent.replace(/^Course set · /, "") : ""
      });
    } else reality.hide();
  }
  function setAttitude(direction, roll) {
    const lateral = axis.crossVectors(direction, V(0, 1, 0)).normalize();
    const top = at.crossVectors(lateral, direction).normalize();
    ship.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(direction, top, lateral));
    ship.rotateX(roll);
  }
  function drawCabinCamera() {
    cabin.visible = cameraView !== "follow";
    ship.visible = true;
    setCockpitHull(cabin.visible);
    camera.up.set(0, 1, 0);
    if (cabin.visible) {
      cabin.position.copy(ship.position);
      cabin.quaternion.copy(ship.quaternion);
      cabin.scale.copy(ship.scale);
      if (cameraView === "cockpit" && medium === "water" && diveNavigation) {
        const narrow = camera.aspect < 0.85;
        cabin.localToWorld(camera.position.set(narrow ? 0.08 : 0.39, 1.14, narrow ? 0 : -0.24));
        cabin.localToWorld(cameraAim.set(0.97, 0.9, narrow ? 0 : -0.08));
        camera.up.set(0, 1, 0).applyQuaternion(cabin.quaternion);
      } else if (cameraView === "cockpit" && camera.aspect < 0.85) {
        cabin.localToWorld(camera.position.set(0.025, 0.91, 0));
        cabin.localToWorld(cameraAim.set(0.97, 0.7, 0));
        camera.up.set(0, 1, 0).applyQuaternion(cabin.quaternion);
      } else setWindowCamera(camera, cabin, cameraView, cameraAim);
    } else if (inspectedLandmark && domain === "earth") {
      const landmark = inspectedLandmark;
      const diving = landmark.id === "atlantis" && !dimension.fae && !islandOverview;
      const distance = islandOverview ? landmark.islandDistance : Math.max(landmark.viewDistance ?? 205, (landmark.height ?? landmark.viewHeight) * 1.85);
      orbit.set(
        distance * Math.max(1, (islandOverview ? 0.85 : 0.68) / camera.aspect) * cameraZoom,
        clamp((islandOverview ? 0.48 : landmark.dimension === "fae" ? 0.85 : 1.23) + cameraPitch, 0.14, 1.48),
        (islandOverview ? 0 : 0.57) + cameraYaw
      );
      cameraAim.copy(landmarkScenery.place(landmark)).y += landmark.viewHeight ?? landmark.height * 0.43;
      if (landmark.id === "atlantis" && dimension.fae) {
        const metres = distance * cameraZoom;
        const blend = smooth(metres, 1800, landmark.islandDistance);
        orbit.set(
          metres * Math.max(1, (0.68 + 0.17 * blend) / camera.aspect),
          clamp(0.85 - 0.37 * blend + cameraPitch, 0.14, 1.48),
          0.57 * (1 - blend) + cameraYaw
        );
        cameraAim.z += 11e3 * blend;
      } else if (islandOverview) cameraAim.z += 11e3;
      if (diving) {
        cameraAim.y = landmarkScenery.place(landmark).y - summitDepth(dimension.mode);
        orbit.radius = Math.min(summitDepth(dimension.mode) - 15, 155 * cameraZoom);
      }
      camera.position.copy(cameraAim).add(cameraOffset.setFromSpherical(orbit));
    } else {
      cameraAim.copy(ship.position);
      if (domain === "earth" && medium === "air" && !realitySelected && cameraView === "follow" && !cameraYaw && !cameraPitch)
        cameraAim.addScaledVector(steerTo.copy(sight).setY(0).normalize(), (driving ? 12 : 18) * flight.chase);
      if (domain === "earth" && (rossSquid == null ? void 0 : rossSquid.group.visible) && rossSquid.group.position.distanceToSquared(ship.position) < 4900) {
        const narrow = camera.aspect < 0.85;
        cameraAim.lerp(rossSquid.group.position, narrow ? 0.65 : 0.48);
        camera.position.copy(cameraAim).add(V(36, 8, 15).multiplyScalar(narrow ? 1.35 : 1));
      }
      if (cameraYaw || cameraPitch || cameraZoom !== 1) {
        orbit.setFromVector3(cameraOffset.subVectors(camera.position, cameraAim));
        orbit.theta += cameraYaw;
        orbit.phi = clamp(orbit.phi + cameraPitch, 0.15, Math.PI - 0.15);
        orbit.radius *= cameraZoom;
        camera.position.copy(cameraAim).add(cameraOffset.setFromSpherical(orbit));
      }
    }
    if (domain === "earth") constrainEarthCamera();
    camera.lookAt(cameraAim);
    if (cabin.visible && (cameraPitch || cameraYaw)) {
      lookAngles.set(cameraPitch, cameraYaw, 0);
      camera.quaternion.multiply(lookRotation.setFromEuler(lookAngles));
    }
  }
  function advanceSpace(dt) {
    const vector = updateGimbals(dt, -demand("right", "left"), demand("up", "down"));
    galacticYaw -= vector.x * dt;
    galacticPitch = clamp(galacticPitch + vector.y * dt, -1.55, 1.55);
    const direction = moveDirection.set(
      Math.cos(galacticPitch) * Math.cos(galacticYaw),
      Math.sin(galacticPitch),
      Math.cos(galacticPitch) * Math.sin(galacticYaw)
    );
    if (projectionMode) return;
    const power = enginePower();
    let desiredSpeed = spaceCruiseSpeed(galactic) * power;
    let remaining = Infinity;
    if (running && following) {
      direction.subVectors(spaceTarget(), galactic);
      remaining = direction.length();
      if (remaining > 0) direction.multiplyScalar(1 / remaining);
      const earthward = samplePoint.subVectors(galactic, earthPosition);
      if (course.type !== "earth" && course.id !== "earth" && earthward.length() < 3e-4 * auLightYears && direction.dot(earthward) < 0) {
        direction.copy(earthward).normalize();
        remaining = Infinity;
      }
      galacticYaw = Math.atan2(direction.z, direction.x);
      galacticPitch = Math.asin(clamp(direction.y, -1, 1));
      if (layer !== "solar") {
        const departure = THREE.MathUtils.smoothstep(galactic.distanceTo(sunPosition), 145 * auLightYears, 1300 * auLightYears);
        const arrival = course.type === "earth" || course.type === "solar" ? THREE.MathUtils.smoothstep(remaining, 145 * auLightYears, 0.025) : 1;
        desiredSpeed = mix(desiredSpeed, Math.max(desiredSpeed, courseLength / 35 * power), Math.min(departure, arrival));
      }
    }
    desiredSpeed *= Number($("warpSpeed").value);
    let planetLimit = Infinity;
    if (running && layer === "solar") {
      solarCoordinates(galactic, solarApproach);
      for (const planet of solarPlanets) {
        if (planet.id === "earth") continue;
        planetOffset.subVectors(solarApproach, planetCenters.get(planet.id));
        const radius = (planet.radius + 8e4) / auMetres;
        const clearance = planetOffset.length() - radius;
        if (!following && clearance < 0.035) {
          const approachSpeed = 12e3 / auMetres + Math.max(0, clearance) * 0.22;
          const localWeight = 1 - THREE.MathUtils.smoothstep(clearance, 0.012, 0.035);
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
      $("status").textContent = "Stopped above the planet";
    }
  }
  function spaceView(dt) {
    updateViewScene();
    sight.set(
      Math.cos(galacticPitch) * Math.cos(galacticYaw),
      Math.sin(galacticPitch),
      Math.cos(galacticPitch) * Math.sin(galacticYaw)
    );
    let scale = 18;
    if (layer === "solar") {
      solarCoordinates(galactic, localSolar);
      ship.position.copy(localSolar).multiplyScalar(solarRenderUnits);
      solarLight.target.position.copy(ship.position);
      solarLight.position.copy(localSolar).negate().normalize().multiplyScalar(1e4).add(ship.position);
      let clearance = Infinity;
      for (const planet of solarPlanets) {
        const center = planetCenters.get(planet.id);
        clearance = Math.min(clearance, localSolar.distanceTo(center) - planet.radius / auMetres);
      }
      scale = clamp(clearance * 0.012, 2e-9, 0.1) * solarRenderUnits;
    } else ship.position.copy(galactic);
    flight.applyScale(ship, scale);
    updateLandingGear(false, dt);
    updatePropellers(false, dt);
    setAttitude(sight, demand("right", "left") * 0.22);
    camera.position.copy(ship.position).addScaledVector(sight, -12.7 * scale);
    camera.position.y += 4.4 * scale;
    if (layer !== "solar") camera.position.z -= 2.3 * scale;
    drawCabinCamera();
  }
  // UNESCO stays on the existing camera, HUD and Android RealitySurface.
  const propertyCount=window.NautilusGL?.heritageCount?.()||0;
  let heritageIndex=0,heritageStart=0,heritagePause=false,heritageElapsed=0;
  const tripControls=document.createElement("div");
  tripControls.id="heritageControls";
  tripControls.style.cssText="position:absolute;display:none;bottom:19%;left:50%;transform:translateX(-50%);z-index:5;background:#061725ce;border-radius:18px;padding:2px;gap:2px";
  const heritageButton=(label,title,act)=>{
    const button=document.createElement("button");
    button.textContent=label;button.title=title;button.setAttribute("aria-label",title);
    button.style.cssText="background:transparent;color:#c6ebff;padding:5px 11px;border:0;font-size:14px;border-radius:14px";
    if(["‹","›","×"].includes(label))button.className="symbol";
    button.onclick=act;tripControls.append(button);return button;
  };
  // Reserve room for Resume and Continue so the next target stays under
  // the air mouse. Keep all three symbol buttons as tall as they are wide.
  const tourStyle=document.createElement("style");
  tourStyle.textContent=`
    #world #heritageControls{width:min(450px,96vw);box-sizing:border-box}
    #world #heritageControls button{min-width:0;padding:0!important;flex:1 1 58px;white-space:nowrap;height:40px;font-size:min(14px,3vw)!important}
    #world #heritageControls button:nth-child(3),#world #heritageControls button:nth-child(4){flex-basis:80px}
    #world #heritageControls button.symbol{flex:0 1 42px;font:600 min(25px,5vw)/1 sans-serif!important}
    #world #heritageControls button:disabled{opacity:.42}
    #world #heritageControls button:focus{outline:2px solid #ffbd76;outline-offset:-2px}
  `;
  document.head.append(tourStyle);
  let loopScore=true,openingScore=false,artPlaying=false;
  const ride=createRide($("world"));
  const wand=installWand($("world"),()=>!document.hidden && !displays.some(d=>d.open) &&
    (paintings.active?artPlaying:ride.theme?.mode==='play' &&
      !!(leg?.ordinary || (loopScore && flyover?.heritage && !heritagePause && (leg||openingScore)))));
  function startMusic(stop){
    const phrase=ride.start(stop);
    wand.setScore(ride.theme);
    return phrase;
  }
  const pairWand=document.createElement("button");
  pairWand.type="button";
  pairWand.textContent="Connect conducting wand";
  pairWand.onclick=()=>{location.href="nautilus://kano"};
  $("connectBoards").before(pairWand);
  function endRide(){
    openingScore=false;
    ride.stop();
    wand.reset();
    leg=null;
  }
  function toggleScore(){
    loopScore=!loopScore;
    musicButton.textContent=loopScore?"♫ On":"♫ Off";
    if(!loopScore)ride.stop();
  }
  let leg=null, lastHeight=0, autoWarp=true, prepared=-1;
  function readStop(i){
    const item=JSON.parse(window.NautilusGL.heritageStop(i));
    const radius=item.orbitRadius||item.span*.15;
    return {...item,heritage:true,id:"unesco-"+item.id,heading:270,radius,speed:radius*.225,
      altitude:item.orbitAltitude??item.altitude,throttle:50,time:"2026-06-21T12:00"};
  }
  function routeTo(stop){
    const a=globePoint(latitude,longitude);
    const b=globePoint((stop.latitude-stop.radius/111195)*radians,stop.longitude*radians);
    const axis=V().crossVectors(a,b);
    const angle=Math.atan2(axis.length(),a.dot(b));
    if(axis.lengthSq()<1e-20)axis.copy(eastAt(longitude));
    axis.normalize();
    const distance=earthRadius*angle;
    const point=p=>coordinates(a.clone().applyAxisAngle(axis,p*angle));
    const climb=Math.min(1500000,distance*.25);
    const initial=lastHeight||altitude;
    const height=p=>initial+(stop.altitude-initial)*p+climb*Math.sin(Math.PI*p);
    // Estimate the flight time at 180 m/s including ascent and descent.
    let length=0;
    for(let k=1;k<=64;k++){
      const y=height(k/64), prior=height((k-1)/64);
      length+=Math.hypot(y-prior,distance/64*(1+(y+prior)/(2*earthRadius)));
    }
    const seconds=Math.max(1,length/180);

    return {point,initial,distance,seconds,stop,u:0};
  }
  function prepareRoute(stop){
    const route=routeTo(stop),[lat,lon]=route.point(.5);
    glLayer.corridor(flyover.id,stop.id,lat/radians,lon/radians,Math.max(3000,route.distance*2,stop.span*2,flyover.span*2));
  }
  // Skip sites reserved for an adult-led visit in both automatic travel
  // and the next/previous controls. Keep the original catalog indices.
  const tourModes=new Map();
  function neighbor(index,direction){
    let i=index+direction;
    while(i>=0 && i<propertyCount){
      if(!tourModes.has(i))tourModes.set(i,visitMode(readStop(i)));
      if(tourModes.get(i)!=='guided')break;
      i+=direction;
    }
    return i;
  }
  function propertyAt(i){
    if(!propertyCount||i<0||i>=propertyCount||transit.active)return;
    // Resume at the current pose, even in the middle of a connecting leg.
    // Do not replace the next site's prefetch or restart the orbit clock.
    if(flyover?.heritage && i===heritageIndex){
      navigationDrawer.open=false;
      heritagePause=false;
      pauseButton.textContent="Pause";
      heritageStart=performance.now();
      orbitStamp=nextDisplay=0;
      return;
    }
    if(leg)return;
    const stop=readStop(i);
    glLayer.approach(stop.id);
    if(flyover?.heritage){
      navigationDrawer.open=false;
      if(i!==prepared)prepareRoute(stop);
      openingScore=false;
      leg={...routeTo(stop),i,phrase:startMusic(stop)};
      glLayer.beginLeg(flyover.id,stop.id,latitude,longitude,leg.initial,
        (stop.latitude-stop.radius/111195)*radians,stop.altitude,nativePosition().heading,bank,cameraYaw,leg.phrase);
      nextDisplay=0;
      $('scienceReadout').site=stop;
      heritageStart=performance.now();
      heritagePause=false;
      pauseButton.textContent="Pause";
      return;
    }
    enterStop(i,stop,false);
  }
  function enterStop(i,stop,landing){
    endRide();
    openingScore=!landing;
    if(openingScore)startMusic(stop);
    prepared=-1;lastHeight=0;orbitStamp=0;
    circling=false;circleButton.textContent="Circle";
    heritageIndex=i;
    heritageStart=heritageElapsed=0;heritagePause=false;
    pauseButton.textContent="Pause";
    navigationDrawer.open=false;
    if(!route.has("unescoIndex") && visitMode(stop)!=="guided")localStorage.setItem("atlas.heritage.position",String(i));
    if(landing){
      // Continue in the existing chase camera. The completed leg already
      // established the vehicle configuration and the destination patch.
      flyover={...stop,island:false,radius:stop.radius};
      latitude=(stop.latitude-flyover.radius/111195)*radians;
      longitude=stop.longitude*radians;
      homeSite={type:"earth",name:stop.name,latitude:latitude/radians,longitude:stop.longitude};
      anchor.copy(globePoint(latitude,longitude));outward.copy(anchor);
      east.copy(eastAt(longitude));south.crossVectors(east,anchor).negate();
      forward.copy(east).negate();
      altitude=stop.altitude;speed=stop.speed;bank=pitch=vertical=0;
      $("terrainTourTitle").textContent=stop.name;
      nextDisplay=0;
    }else startTerrainTour(stop);
    $('scienceReadout').site=stop;
  }
  function flyLeg(now,held){
    const r=leg,pace=ride.theme.mode==='play'?(1+midiBoost)*wand.tempo():1;
    const rate=(r.ordinary||autoWarp?r.seconds/ride.duration:1)*pace;
    const scale=held?0:rate/r.seconds;
    const lens=realitySelected?2:cameraView==="cockpit"?1:0;
    if(now<nextDisplay && now<r.nextBeat && r.scale===scale && r.zoom===cameraZoom && r.lens===lens &&
       (1-r.u)>.2*scale)return true;
    r.scale=scale;r.zoom=cameraZoom;r.lens=lens;
    const state=glLayer.legState(scale,cameraZoom,lens);
    if(!state){
      if(r.ordinary){finishConnection(r.stop);return true}
      // The native scene may have been released while Android was suspended.
      // Resume the same geographic path from the last instrument position.
      const route=routeTo(r.stop);
      leg={...route,i:r.i,phrase:startMusic(r.stop)};
      glLayer.beginLeg(flyover.id,r.stop.id,latitude,longitude,altitude,
        (r.stop.latitude-r.stop.radius/111195)*radians,r.stop.altitude,nativePosition().heading,bank,cameraYaw,leg.phrase);
      return true;
    }
    const fields=state.split("|");
    const [u,p,lat,lon,height,heading]=fields.slice(0,6).map(Number);
    r.u=u;
    if(u<1){
      const next=ride.update(u,held,r.ordinary||loopScore,scale*ride.duration,true,wand.expression());
      r.nextBeat=scale?now+1000*(next-u)/scale:Infinity;
    }
    if(u>=1 && r.ordinary){finishConnection(r.stop);return true}
    if(u>=1){enterStop(r.i,r.stop,true);return false}
    latitude=lat;longitude=lon;altitude=height;
    outward.copy(globePoint(latitude,longitude));
    forward.crossVectors(outward,eastAt(longitude)).normalize().applyAxisAngle(outward,heading-Math.PI);
    if(fields[6]&&renderStats.textContent!==fields[6])renderStats.textContent=fields[6];
    if(now>=nextDisplay || held){
      nextDisplay=now+125;
      webMap.navigation={latitude:latitude/radians,longitude:longitude/radians,heading,
        earthTarget:r.stop,chart:"path"+flyover.id+r.stop.id,stamp:now};
      const km=(1-p)*r.distance/1000;
      flightReadout("Approach held",km.toFixed(1)+" km to "+r.stop.name+" · Close to resume");
      atlas?.update(r.ordinary?"En route": "En route · "+(r.i+1)+" / "+propertyCount,false,{...r.stop,info:km.toFixed(km<10?2:0)+" km remaining · ×"+rate.toFixed(1)});
      reality.instruments({phase:held?"Holding":"Flight",navigation:r.stop.name,speed:held?0:6*u*(1-u)*r.distance*pace/r.seconds,height:altitude,heading});
      $("latitude").value=(latitude/radians).toFixed(5);
      $("longitude").value=(longitude/radians).toFixed(5);
    }
    return true;
  }
  const rateButton=heritageButton("Warp","Toggle automatic warp and real time",()=>{
    autoWarp=!autoWarp;rateButton.textContent=autoWarp?"Warp":"1×";
  });
  const prevButton=heritageButton("‹","Previous property",()=>propertyAt(neighbor(heritageIndex,-1)));
  const pauseButton=heritageButton("Pause","Pause or resume",()=>{
    orbitStamp=0;
    heritagePause=!heritagePause;
    pauseButton.textContent=heritagePause?"Resume":"Pause";
    heritageStart=performance.now();
  });
  let circling=false;
  const circleButton=heritageButton("Circle","Keep flying around this site or continue the tour",()=>{
    circling=!circling;
    circleButton.textContent=circling?"Continue":"Circle";
    if(circling){heritagePause=false;pauseButton.textContent="Pause"}
  });
  const nextButton=heritageButton("›","Next property",()=>propertyAt(neighbor(heritageIndex,1)));
  const musicButton=heritageButton("♫ On","Toggle destination music",toggleScore);
  heritageButton("×","End tour",()=>{if(!transit.active)$("dockEarth").click()});
  if(propertyCount){
    $("world").append(tripControls);
    // Only stage the packaged terrain. Imagery, audio and route changes
    // wait for activation, and a running survey owns its own prefetch.
    navigationDrawer.addEventListener("focusin",event=>{
      const match=/^unesco-([0-9]+)$/.exec(event.target.dataset.tour||"");
      if(!match || flyover || !navigationDrawer.open || transit.active)return;
      const i=Number(match[1]);
      if(i<propertyCount)glLayer.prepareSurvey?.(i);
    });
    document.addEventListener("heritage-directory",()=>{
      if(leg || transit.active)return;
      const sites=JSON.parse(glLayer.heritageDirectory());
      if(sites.length!==propertyCount)return;
      const dialog=document.createElement("dialog");
      dialog.style.cssText="width:min(70vw,42rem);background:#061725;color:#c6ebff;border:1px solid #72adc9;border-radius:18px;padding:1.5rem";
      dialog.innerHTML=`<h2>Choose a UNESCO destination</h2>
        <label>Country or territory<select></select></label>
        <label>Destination<select></select></label>
        <button type="button"></button> <button type="button">Cancel</button>`;
      const [country,site]=dialog.querySelectorAll("select");
      const [go,cancel]=dialog.querySelectorAll("button");
      for(const select of [country,site])select.style.cssText="display:block;width:100%;margin:.4rem 0 1rem;padding:.5rem";
      const groups=new Map();
      sites.forEach((item,index)=>{
        const key=item.country||"Other";
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(index);
      });
      for(const key of [...groups.keys()].sort((a,b)=>a.localeCompare(b)))country.add(new Option(key,key));
      site.onchange=()=>{
        go.textContent=visitMode(sites[site.value])==="guided"?"Start adult-led visit":"Fly here";
      };
      country.onchange=()=>{
        const indices=groups.get(country.value);
        indices.sort((a,b)=>sites[a].name.localeCompare(sites[b].name));
        site.replaceChildren(...indices.map(i=>new Option(sites[i].name,i)));
        site.onchange();
      };
      country.onchange();
      cancel.onclick=()=>dialog.close();
      go.onclick=()=>{dialog.close();propertyAt(Number(site.value))};
      dialog.onclose=()=>dialog.remove();
      dialog.addEventListener("keydown",event=>event.stopPropagation());
      document.body.append(dialog);
      dialog.showModal();
    });
    document.addEventListener("heritage-tour",e=>{
      const requested=Math.max(0,Math.min(propertyCount-1,Number(e.detail)||0));
      const playable=neighbor(requested-1,1);
      propertyAt(playable<propertyCount?playable:neighbor(requested,-1));
    });
  }
  function advanceHeritage(now){
    const blocked=transit.active||displays.some(d=>d.open)||document.hidden;
    const visible=blocked?"none":"flex";
    if(tripControls.style.display!==visible)tripControls.style.display=visible;
    // Chrome 83 invalidates button styles even on repeated disabled writes.
    const following=neighbor(heritageIndex,1);
    const prevDisabled=!!leg||neighbor(heritageIndex,-1)<0,nextDisabled=!!leg||following>=propertyCount;
    if(circleButton.disabled!==!!leg)circleButton.disabled=!!leg;
    if(prevButton.disabled!==prevDisabled)prevButton.disabled=prevDisabled;
    if(nextButton.disabled!==nextDisabled)nextButton.disabled=nextDisabled;
    const elapsed=!blocked&&!heritagePause&&heritageStart?clamp(now-heritageStart,0,200):0;
    if(leg){heritageStart=now;return flyLeg(now,blocked||heritagePause)}
    const before=heritageElapsed;
    const tempo=openingScore?wand.tempo():1;
    heritageElapsed+=elapsed*tempo;
    const dwell=openingScore?ride.duration*1000:12000;
    if(openingScore){
      if(heritageElapsed<dwell)ride.update(heritageElapsed/dwell,blocked||heritagePause,loopScore,tempo,false,wand.expression());
      else {ride.stop();openingScore=false;}
    }
    if(before<7000 && heritageElapsed>=7000 && !circling && prepared===following){
      glLayer.stageNext(flyover.id,readStop(prepared).id);
    }
    if(heritageElapsed>900&&prepared<0&&following<propertyCount){
      prepared=following;prepareRoute(readStop(prepared));
    }
    heritageStart=now;
    if(!blocked&&!heritagePause&&!circling&&heritageElapsed>=dwell){
      if(following<propertyCount){
        propertyAt(neighbor(heritageIndex,1));
        if(leg)return flyLeg(now,false);
      }
      else {heritagePause=true;pauseButton.textContent="Finished";if(!route.has("unescoIndex"))localStorage.removeItem("atlas.heritage.position");}
    }
  }
  function finishConnection(stop){
    endRide();
    transit.go(stop.name,()=>startTerrainTour(stop));
  }
  function startTerrainTour(stop) {
    if(leg?.ordinary)endRide();
    if(transit.available && flyover && !flyover.heritage && !stop.heritage &&
       !flyover.island && flyover.id!==stop.id && terrainTour.includes(stop) && glLayer?.connectTerrain){
      const phrase=startMusic(stop);
      if(glLayer.connectTerrain(flyover.id,stop.id,flyover.latitude*radians,flyover.longitude*radians,
          latitude,longitude,lastHeight||altitude,stop.latitude*radians,stop.longitude*radians,
          stop.altitude,nativePosition().heading,bank,cameraYaw,stop.heading*radians,phrase)){
        leg={...routeTo({...stop,radius:0}),ordinary:true,phrase};
        navigationDrawer.open=flightDrawer.open=false;
        nextDisplay=0;
        return;
      }
    }
    // Native UNESCO already waits for terrain before its first draw. A
    // second web readiness hold would publish zero speed until the next UI tick.
    if (!(nativeTerrain && stop.heritage) && transit.available) return transit.go(stop.name,()=>startTerrainTour(stop));
    startTripCamera();
    domain = "earth";
    atlasTarget=atlasNormal=null;
    nublarView=false;
    if(nublarTerrain)nublarTerrain.visible=false;
    const island=stop.id==="isla-nublar";
    const region=nativeTerrain?{...stop,island,radius:stop.heritage?stop.radius:island?335:stop.id==="stratosphere"?42000:8500}:null;
    activateEarth(stop.latitude-(stop.heritage?region.radius/111195:island?335/111195:0), stop.longitude, stop.heading,region);
    altitude = flyover ? stop.altitude : Math.max(altitude + 100, stop.altitude);
    speed = stop.heritage?stop.speed:175 * stop.throttle / 100;
    $("power").valueAsNumber = stop.throttle;
    isFlying = true;
    levelHold = true;
    $("hold").setAttribute("aria-pressed", "true");
    if($("saucerPaint").value!=="red"){
      $("saucerPaint").value = "red";
      $("saucerPaint").dispatchEvent(new Event("change"));
    }
    if (stop.heritage) { /* The native survey uses its own terrain lighting. */ }
    else if (liveTourWeather) $("daylightLive").click();
    else {
      $("daylightTime").value = stop.time;
      $("daylightTime").dispatchEvent(new Event("change"));
    }
    $("terrainTourTitle").textContent = stop.name;
    $("terrainTourTitle").hidden = false;
    $("terrainTourChoice").value = stop.id;
    $("flightDrawer").open = false;
    if(flyover){
      setUnderway(true);
      $("world").classList.remove("atlasOrbit");
      $("world").dataset.underway="true";
      $("terrainTourTitle").hidden=true;
      $("sceneDock").hidden=false;
      $("atlasDock").hidden=false;
      sync();
      return;
    }
    tourReadyAt = performance.now() + 1800;
    tourDeadline = performance.now() + 1e4;
    sync();
  }
  function bindTerrainTour() {
    const select = $("terrainTourChoice");
    for (const stop of terrainTour) select.add(new Option(stop.name, stop.id));
    $("terrainTourStart").disabled = false;
    $("terrainTourStart").onclick = () => startTerrainTour(terrainTour.find((stop) => stop.id === select.value));
    return terrainTour.find((stop) => stop.id === route.get("tour"));
  }
  buildGalaxy();
  await prepareCoasts();
  historic = dimension.mode !== "reality" && Boolean(coastGrid);
  coastGrid == null ? void 0 : coastGrid.setDrop(dimension.drop);
  streamed.setEnabled(!historic);
  const fromLat = parseFloat(route.get("fromLat")), fromLon = parseFloat(route.get("fromLon"));
  const bearing = parseFloat(route.get("bearing"));
  const hasLaunchSite = Math.abs(fromLat) <= 90 && Math.abs(fromLon) <= 180;
  const drivewayStart = route.get("site") === "monument";
  const isOceanStart = route.get("site") === "pacific" || route.get("mode") === "ocean";
  if (hasLaunchSite) {
    activateEarth(fromLat, fromLon, Number.isFinite(bearing) ? bearing % 360 : 180);
  } else if (drivewayStart) {
    activateEarth(monumentDriveway.latitude, monumentDriveway.longitude, 180);
  } else activateEarth(defaultSite.latitude, defaultSite.longitude);
  const transferredAltitude = parseFloat(route.get("msl"));
  if (route.get("driving") === "1") {
    driving = true;
    speed = clamp(parseFloat(route.get("speed")) || 0, 0, maxDriveSpeed);
    $("power").value = clamp(parseFloat(route.get("power")) || 0, 0, 100);
    updateViewScene();
    sync();
  } else if (Number.isFinite(transferredAltitude)) {
    altitude = Math.max(altitude + 20, Math.min(transferredAltitude, atmosphereHeight + 1e3));
    if (altitude > floatingHeight) medium = "air";
    speed = clamp(parseFloat(route.get("speed")) || 0, 0, 175);
    vertical = clamp(parseFloat(route.get("vertical")) || 0, -100, 100);
    const power = parseFloat(route.get("power"));
    $("power").value = Number.isFinite(power) ? clamp(power, 0, 100) : 55;
    isFlying = true;
    setUnderway(true);
    updateLandingGear(false);
    sync();
  }
  if (isOceanStart) activateEarth(0, -150);
  if (!projectionMode && route.get("launch") === "orbit") beginAscent();
  if (route.get("mode") === "galaxy") {
    domain = "space";
    updateViewScene();
    sync();
  }
  if (route.has("course")) {
    try {
      const target = await resolveCourse(route);
      if (target) configureCourse(target);
      else $("plottedCourse").textContent = "Destination unavailable.";
    } catch {
      $("plottedCourse").textContent = "Destination data unavailable.";
    }
  }
  if (!projectionMode && route.get("dive") === hanaumaBay.id) await startReefDive();
  if (!projectionMode && route.get("dive") === challengerDeep.id) {
    if (route.get("via") === hanaumaBay.id) await startPacificTransit();
    else await startChallengerDive(route.get("arrival") === "bottom");
  }
  if (!projectionMode && route.get("dive") === rossSeaSquid.id) {
    if (route.get("via") === challengerDeep.id) await startRossTransit();
    else if (route.get("via") === hanaumaBay.id) await startPacificTransit(true);
    else startRossSeaDive();
  }
  const launchPlanet = solarPlanets.find((planet) => planet.id === route.get("planet"));
  if (!projectionMode && launchPlanet) {
    configureCourse(launchPlanet);
    explorePlanet(launchPlanet);
  }
  const publishFlight = syncProjection("world", projectionMode ? (snapshot) => {
    ({ domain, isFlying, latitude, longitude, altitude, pitch, bank, vertical, medium, galacticYaw, galacticPitch } = snapshot);
    driving = snapshot.driving === true;
    running = snapshot.running === true;
    if (Number.isFinite(snapshot.speed)) speed = snapshot.speed;
    if (Number.isFinite(snapshot.spaceSpeed)) spaceSpeed = snapshot.spaceSpeed;
    if (Number.isFinite(snapshot.throttle)) $("power").valueAsNumber = snapshot.throttle;
    outward.copy(globePoint(latitude, longitude));
    forward.fromArray(snapshot.forward);
    const dive = snapshot.dive;
    diveNavigation = dive ? { ...dive, course: dive.id === southernCourse.id ? southernCourse : pacificCourse } : null;
    galactic.fromArray(snapshot.galactic);
    if (domain === "earth" && anchor.distanceTo(outward) * earthRadius > 14e3) {
      rebase();
      if (altitude < 2e3 && (!detail || detail.point.distanceTo(outward) * earthRadius > 12e3)) {
        loadDetail(latitude, longitude);
      }
    }
  } : null);
  const startsWithVoyager = !projectionMode && route.get("mode") === "spacecraft" && route.get("probe") === "voyager1";
  const startsInBody = route.get("mode") === "body" || startsWithVoyager;
  if (startsWithVoyager) openBody("voyager", route.get("scale") || "launch");
  else if (startsInBody) openBody(route.get("view") || "atlas", route.get("scale"), route.get("entry"));
  if (!route.has("mission") && !route.has("atlas") && !startsInBody && !projectionMode && !route.has("landmark") && !route.has("tour") && !route.has("dive") && !hasLaunchSite && !drivewayStart && !isOceanStart && domain === "earth" && !isFlying && !driving) {
    useCurrentLocation();
  }
  // During a native survey the full-resolution SurfaceView owns the
  // picture. Release only the concealed WebGL color/depth allocation.
  // Keep CSS dimensions, projection, input coordinates and the GL context.
  let surveyBufferReleased=false;
  function restoreWebBuffer(){
    if(!surveyBufferReleased)return;
    surveyBufferReleased=false;
    resizeView();
  }
  function resizeView() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    if(!surveyBufferReleased)renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resizeView).observe(canvas);
  if (!projectionMode) {
    let report = function(message) {
      clearTimeout(clearReply);
      reply.textContent = message;
      if (mic.getAttribute("aria-pressed") !== "true") clearReply = setTimeout(() => reply.textContent = "", 6500);
    };
    updateTouchPilot();
    $("touchFlight").hidden = false;
    const bar = $("pilotBar"), mic = $("pilotMic"), input = $("pilotText"), reply = $("pilotReply");
    const listen = $("pilotListen"), voiceStatus = $("pilotVoiceStatus");
    let clearReply;
    const cancelVoice = window.NautilusGL ? null : bindPilotVoice({
      button: $("pilotListen"),
      status: $("pilotVoiceStatus"),
      onActivity(active) {
        cues.setListening(active);
        mic.setAttribute("aria-pressed", String(active));
        mic.setAttribute("aria-label", active ? "Cancel listening" : "Listen for a command");
      },
      onCommand: runVoiceCommand
    });
    mic.disabled = listen.disabled;
    mic.title = mic.disabled ? voiceStatus.textContent : "Speak one flight command";
    if (mic.disabled) input.placeholder = "Type a command";
    if (window.NautilusGL) {
      mic.disabled = listen.disabled = false;
      mic.title = listen.title = "Speak a command · Hold OK";
      voiceStatus.textContent = "Hold OK and say “Open navigation” or “Show tours”.";
      mic.onclick = listen.onclick = () => { location.href="nautilus://voice"; };
    } else mic.onclick = () => listen.click();
    new MutationObserver(() => report(voiceStatus.textContent)).observe(voiceStatus, { childList: true });
    bar.onsubmit = (event) => {
      event.preventDefault();
      const phrase = input.value.trim();
      if (!phrase) return;
      cancelVoice == null ? void 0 : cancelVoice();
      const command = parsePilotSpeech(phrase);
      const result = runVoiceCommand(command);
      if (command) {
        input.value = "";
        input.blur();
      } else input.select();
      queueMicrotask(() => report(result));
    };
    new ResizeObserver(([entry]) => {
      bar.style.setProperty("--dockHeight", entry.target.offsetHeight + "px");
    }).observe($("sceneDock"));
    bar.hidden = new URLSearchParams(location.search).has("display");
    for (const panel of [$("flightDrawer"), $("voiceControls")]) {
      panel.addEventListener("toggle", () => {
        if (!panel.open) cancelVoice == null ? void 0 : cancelVoice();
      });
    }
    window.addEventListener("blur", () => {
      voiceInput.expires = 0;
    });
    const tour = bindTerrainTour();
    if (tour) startTerrainTour(tour);
    const landmark = bindLandmarkControls();
    if (landmark) {
      if (window.NautilusGL && landmark.id === "xibalba") $("world").dataset.loadingSite = "true";
      inspectLandmark(landmark).finally(() => delete $("world").dataset.loadingSite);
    }
    const stopMissionMusic = bindMissions({ setCourse(target) {
      startTripCamera();
      configureCourse(target);
    }, stopTheme });
    themeToggle.addEventListener("click", stopMissionMusic);
  }
  function runVoiceCommand(command) {
    if (bodyActive) return "Use the Body flight controls.";
    if (!command) {
      cues.play("reject");
      return "Command not recognized.";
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
    if (action === "holtun") {
      if (insideCastillo == null ? void 0 : insideCastillo.destination) {
        siteMenu.value = "129";
        siteMenu.onchange();
      } else {
        const site = landmarks.find((l) => l.id === "xibalba");
        if (!site) return "Holt\xFAn is unavailable.";
        inspectLandmark(site, 128 - arrivalSeconds);
      }
      return "Approaching Holt\xFAn.";
    }
    const canSteer = domain === "space" || driving || isFlying;
    const maneuver = {
      left: [-1, 0],
      right: [1, 0],
      up: [0, 1],
      down: [0, -1]
    }[action];
    if (action === "map" || action === "hideMap") {
      if (action === "map") openDisplay(navigationDrawer);
      else navigationDrawer.open = false;
      cues.play("accept");
      return action === "map" ? "Map opened." : "Map closed.";
    }
    const controls2 = {
      launch: ["start", domain === "earth" && !isFlying, "Blastoff."],
      drive: ["drive", !driving, "Drive mode."],
      park: ["drive", driving, "Parked."],
      warp: ["start", domain === "space" && !running, "Warp engaged."],
      stopWarp: ["start", domain === "space" && running, "Warp stopped."],
      engageCourse: ["followCourse", !following, "Following the course."],
      cancelCourse: ["followCourse", following, "Course hold cancelled."]
    };
    const control = controls2[action];
    let reply;
    if (control) {
      const [id, allowed, message] = control;
      const button = $(id);
      if (allowed && !button.hidden && !button.disabled) {
        button.click();
        reply = message;
      }
    } else if (maneuver && canSteer && (!driving || !maneuver[1])) {
      const [yaw, pitch2] = maneuver;
      if (following || orbitAscent) clearCourseHold();
      voiceInput = { yaw, pitch: pitch2, expires: performance.now() + 850 };
      reply = { left: "Turning left.", right: "Turning right.", up: "Climbing.", down: "Descending." }[action];
    } else if ((action === "brake" || action === "cut") && canSteer) {
      if (driving) $("roadBrake").click();
      else cutCrewThrust();
      voiceInput.expires = 0;
      reply = driving ? "Brake applied." : "Thrust cut.";
    } else if (action === "power" || action === "more" || action === "less") {
      const delta = action === "power" ? value - $("power").valueAsNumber : action === "more" ? 10 : -10;
      adjustBridgeThrottle(delta);
      reply = "Throttle " + $("throttleValue").value + ".";
    } else if (action === "cockpit" || action === "follow") {
      chooseCamera(action);
      reply = action === "cockpit" ? "Cockpit view." : "Exterior view.";
    } else if (action === "plotCourse") {
      const target = findNamedDestination(destination, normalizeSpeech);
      if (target) {
        configureCourse(target);
        reply = "Course plotted for " + target.name + ".";
      } else reply = "Destination not found.";
    }
    const failed = !reply || reply === "Destination not found.";
    cues.play(failed ? "reject" : "accept");
    return reply ?? "Command unavailable in this flight mode.";
  }
  function drawBridgeReadout() {
    const status = following ? "COURSE HOLD" : domain === "space" ? running ? "WARP" : "COASTING" : driving ? "DRIVING" : medium === "surface" ? "AFLOAT" : isFlying ? medium === "water" ? "SUBMERGED" : "FLYING" : "PARKED";
    bridgeInk.fillStyle = "#091725";
    bridgeInk.fillRect(0, 0, 768, 112);
    bridgeInk.fillStyle = "#a7edff";
    bridgeInk.font = "bold 36px monospace";
    bridgeInk.fillText(status, 20, 46);
    const divePhase = medium === "water" && (diveNavigation == null ? void 0 : diveNavigation.phase);
    bridgeInk.fillText(divePhase ? divePhase.toUpperCase() : course ? "COURSE  " + course.name.toUpperCase() : "COURSE  \u2014", 20, 92, 725);
    const fullSpeed = driving ? maxDriveSpeed : medium === "surface" ? surfaceSpeed : medium === "water" ? 24 : 175;
    const speedRatio = domain === "earth" ? speed / fullSpeed : spaceSpeed / spaceCruiseSpeed(galactic);
    needles.speed.rotation.z = Math.PI * (0.75 - 1.5 * clamp(speedRatio, 0, 1));
    needles.throttle.rotation.z = Math.PI * (0.75 - 1.5 * enginePower());
    for (const button of dashboardButtons) {
      const enabled = dashboardActions[button.userData.dashboardAction].enabled();
      button.material.color.copy(button.userData.activeColor).multiplyScalar(enabled ? 1 : 0.33);
    }
    for (const yoke of yokes) {
      yoke.rotation.set(yokePitch * 0.35, Math.PI / 2 + yokeYaw * 0.35, 0);
    }
    bridgeReadout.texture.needsUpdate = true;
  }
  function constrainFlightFeed(point, clearance) {
    point.y = Math.max(point.y, cameraFloor(point.x, point.z) + clearance);
  }
  function renderFlightMonitor(now) {
    const onEarth = domain === "earth";
    const heading = onEarth ? Math.atan2(forward.dot(eastAt(longitude)), -forward.dot(south)) : galacticYaw;
    const bearing2 = Math.round(wrap(heading / radians, 360)) % 360;
    const renderSpeed = layer === "solar" ? spaceSpeed / auLightYears * solarRenderUnits : spaceSpeed;
    if (onEarth) fpvVelocity.set(sight.x * speed, vertical, sight.z * speed);
    else fpvVelocity.copy(sight).multiplyScalar(renderSpeed);
    const speedLabel = onEarth ? Math.round(speed * 3.6) + " km/h" : layer === "solar" ? solarSpeedLabel() : spaceSpeed.toFixed(2) + " ly/s";
    fpv.render(viewScene, now, {
      velocity: fpvVelocity,
      scale: ship.scale.y / standardMetres,
      far: camera.far,
      constrain: onEarth ? constrainFlightFeed : void 0,
      speedLabel,
      headingLabel: String(bearing2).padStart(3, "0") + "\xB0"
    });
  }
  let last = performance.now(), nextDisplay = 0, nextFlightFeed = 0;
  let graphicsPaused = false, restoreTimer;
  const recovery = document.createElement("div");
  recovery.id = "flightRecovery";
  recovery.hidden = true;
  recovery.setAttribute("role", "status");
  recovery.innerHTML = '<span>Restoring flight display\u2026</span> <button type="button" hidden>Reload</button>';
  $("world").append(recovery);
  const reload = recovery.querySelector("button");
  reload.onclick = () => location.reload();
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    graphicsPaused = true;
    resetTouchInput == null ? void 0 : resetTouchInput();
    actions.clear();
    recovery.hidden = false;
    clearTimeout(restoreTimer);
    restoreTimer = setTimeout(() => {
      reload.hidden = false;
    }, 6e3);
  });
  canvas.addEventListener("webglcontextrestored", () => {
    clearTimeout(restoreTimer);
    renderer.setRenderTarget(null);
    surveyBufferReleased=false;
    renderer.setPixelRatio(sceneRatio);
    resizeView();
    last = performance.now();
    graphicsPaused = false;
    reload.hidden = recovery.hidden = true;
  });
  let lastFae = "", dreamStart = -Infinity;
  const atlas = projectionMode ? null : installAtlas({
    hasCourse: () => Boolean(course),
    starDirection: (item) => galacticPosition(item).sub(sunPosition).setLength(1e6),
    solarSystem,
    earth,
    landmarks,
    globe: planetBodies[solarPlanets.findIndex((p) => p.id === "earth") + 1],
    planets: solarPlanets.map((p, i) => ({ ...p, mesh: planetBodies[i + 1] })),
    galaxies,
    route,
    canvas,
    camera,
    visit: function visit(item){
      $('scienceReadout').site=null
      if (transit.available) {
        navigationDrawer.open=false;
        return transit.go(item.name,()=>visit(item));
      }
      if(flyover?.heritage){endRide();tripControls.style.display="none";}
      if(leg?.ordinary)endRide();
      flyover=null;
      tourReadyAt = tourDeadline = 0;
      $("terrainTourTitle").hidden = true;
      if (bodyActive) closeBody();
      cancelLocationRequest();
      displays.forEach((d) => {
        if (item.coast && d === navigationDrawer) return;
        if (!d.classList.contains("expanded")) d.open = false;
      });
      chooseCamera("reality");
      cameraYaw = cameraPitch = 0;
      cameraZoom = 1;
      running = following = orbitAscent = driving = isFlying = false;
      speed = vertical = spaceSpeed = 0;
      reality.hide();
      selectDestinationDimension(dimension,item)
      nublarView = item.id === "isla-nublar";
      if (nublarTerrain) nublarTerrain.visible = nublarView;
      if (nublarView) {
        const url = new URL(location.href);
        url.searchParams.set("atlas", "isla-nublar");
        history.replaceState(history.state, "", url);
      } else if (new URL(location.href).searchParams.get("atlas") === "isla-nublar") {
        const url = new URL(location.href);
        url.searchParams.set("atlas", item.name === "Moon" ? "moon" : "earth");
        history.replaceState(history.state, "", url);
      }
      if (item.kind === "Planet") loadPlanetMap(item.id);
      atlasTarget = item.body ? item : null;
      atlasNormal = null;
      atlas.orbitMode(item.name === "Earth" || !!item.point || Boolean(item.coast));
      if (item.coast) cameraZoom = 0.067;
      atlas.setCoasts(historic ? coastGrid : null, renderer.capabilities.maxTextureSize, dimension.fae, dimension.drop);
      if (item.type === "earth") {
        domain = "earth";
        updateViewScene();
        atlasNormal = globePoint(item.latitude * radians, item.longitude * radians);
        if (nublarView && nativeTerrain) {
          startTerrainTour({...item,heading:270,altitude:185,throttle:26});
          return;
        }
        if (nublarView) {
          if (!nublarTerrain) {
            nublarTerrain = buildNublar();
            earth.add(nublarTerrain);
          }
          nublarTerrain.visible = true;
          activateEarth(item.latitude - 6e-3, item.longitude, 0);
          configureCourse(item);
          startTripCamera();
          return;
        }
        const landmark = landmarks.find((l) => l.id === item.landmark);
        if ((landmark == null ? void 0 : landmark.interior) || (landmark == null ? void 0 : landmark.id) === "atlantis") {
          // Interior visits start outside and cross through their entrance.
          $("landmarkChoice").value = landmark.id;
          return inspectLandmark(landmark,undefined,item.dimension==="fae");
        }
        const approach = landmark ? Math.max(180, (landmark.height || 80) * 1.7) : item.model ? 23 : 80;
        activateEarth(((landmark == null ? void 0 : landmark.latitude) ?? item.latitude) - approach / 111195, (landmark == null ? void 0 : landmark.longitude) ?? item.longitude, 0);
        reality.chase();
        if (item.model) cameraYaw = 0.97;
        if (landmark) transit.track(landmarkScenery.load(landmark)).then((model) => {
          model.position.copy(landmarkScenery.place(landmark));
          model.visible = true;
        }).catch(() => {
          $("atlasWarning").textContent = "Landmark model unavailable.";
        });
        configureCourse(item);
      } else {
        endLandmarkInspection();
        domain = "space";
        if (item.body) {
          course = null;
          galactic.copy(item.body.position).add(V(0, 0, item.body.scale.x * 3)).multiplyScalar(auLightYears / solarRenderUnits).add(sunPosition);
        } else {
          configureCourse(item);
          galactic.copy(courseTarget).add(V(0, 0, 1));
        }
        galacticYaw = -Math.PI / 2;
        galacticPitch = 0;
        updateViewScene();
        setUnderway(false);
        sync();
      }
    }
  });
  for (const button of lenses) button.onclick = () => {
    const lens = button.dataset.lens;
    chooseCamera(lens === "free" ? "reality" : lens);
    if (lens === "free" && !atlasTarget && !(nublarTerrain == null ? void 0 : nublarTerrain.visible)) {
      freeAnchor = { center: ship.position.clone(), distance: Math.max(0.01, camera.position.distanceTo(ship.position)), layer };
    }
    if ((nublarTerrain == null ? void 0 : nublarTerrain.visible) && !isFlying && !driving) nublarView = lens === "free";
  };
  function updateAtlas() {
    if (!atlas) return;
    $("world").classList.toggle("atlasOrbit", Boolean(atlasTarget) && !bodyActive && realitySelected);
    $("atlasDock").hidden = bodyActive || swim.active;
    if (atlasNormal && domain === "earth") {
      const x = atlasNormal.dot(east) * earthRadius, z = atlasNormal.dot(south) * earthRadius;
      atlas.locate(x, Math.max(cameraFloor(x, z), 0.5), z);
    }
    if ((nublarTerrain == null ? void 0 : nublarTerrain.visible) && atlasNormal && domain === "earth") {
      const x = atlasNormal.dot(east) * earthRadius, z = atlasNormal.dot(south) * earthRadius;
      nublarTerrain.position.set(x, 0, z);
      if (isFlying || driving || !realitySelected) nublarView = false;
      if (nublarView) {
        camera.position.setFromSphericalCoords(1430 * cameraZoom, clamp(0.92 + cameraPitch, 0.14, 1.45), cameraYaw + 0.25).add(nublarTerrain.position);
        camera.lookAt(nublarTerrain.position);
      }
    }
    if (freeAnchor && !atlasTarget) {
      if (freeAnchor.layer !== layer) freeAnchor = null;
      else {
        const { distance: distance2, center } = freeAnchor;
        camera.position.setFromSphericalCoords(distance2 * cameraZoom, clamp(1.1 + cameraPitch, 0.06, 3.08), cameraYaw).add(center);
        if (domain === "earth") camera.position.y = Math.max(camera.position.y, cameraFloor(camera.position.x, camera.position.z) + 1.8);
        camera.lookAt(center);
      }
    }
    if (!atlasTarget) return;
    if (running || domain !== "space") {
      atlasTarget = null;
      atlas.orbitMode(false);
      return;
    }
    if (!realitySelected) return;
    const { body, latitude: lat, longitude: lon, name } = atlasTarget;
    if (hotas.yaw || hotas.pitch) {
      cameraYaw -= hotas.yaw * 0.014;
      cameraPitch = clamp(cameraPitch + hotas.pitch * 0.014, -1.5, 1.5);
    }
    const theta = lon * radians + cameraYaw, phi = clamp((90 - lat) * radians + cameraPitch, 1e-3, Math.PI - 1e-3);
    const fit = 1 / Math.sin(Math.atan(Math.tan(camera.fov * radians / 2) * Math.min(camera.aspect, 1) * 0.74));
    if (name === "Earth" || atlasTarget.coast) {
      const latDeg = 90 - phi / radians, lonDeg = wrap(theta / radians + 180, 360) - 180;
      $("coastFlight").href = "./saucer-world.html?camera=follow&msl=14000&fromLat=" + latDeg.toFixed(5) + "&fromLon=" + lonDeg.toFixed(5) + "&dimension=" + dimension.mode + (dimension.mode === "past" ? "&year=" + dimension.year : "");
    }
    const distance = Math.min(80 * solarRenderUnits, body.scale.x * (1 + (fit - 1) * cameraZoom));
    camera.position.setFromSphericalCoords(distance, phi, theta).add(body.position);
    camera.lookAt(body.position);
    ship.visible = cabin.visible = false;
    reality.instruments({
      phase: "Orbit",
      navigation: name,
      heading: theta,
      speed: 0,
      height: 0,
      orbit: { latitude: 90 - phi / radians, longitude: wrap(theta / radians + 180, 360) - 180, zoom: 1 / cameraZoom }
    });
  }
  let artLens='follow',previousLens,artProgress=-1;
  for(const button of lenses)button.addEventListener('click',event=>{
    if(!$('world').classList.contains('paintingFlight'))return;
    event.stopImmediatePropagation();
    artLens=button.dataset.lens;
    markLens(artLens);
  },true);
  const paintings = installPaintingFlight({
    renderer,
    camera,
    hotas,
    demand,
    actions,
    vehicle: {
      cabin,updateGimbals,lens:()=>artLens,
      conductTempo:()=>wand.tempo(),
      conductLevel:()=>wand.expression(),
      enterArt(work){
        ride.stop();artPlaying=false;
        wand.setScore(artPulse[parseInt(work.image.split('/').pop(),10)]||{});
        previousLens=lenses.find(b=>b.getAttribute('aria-pressed')==='true')?.dataset.lens||'follow';
        artLens='follow';markLens(artLens);artProgress=-1;
        $('sceneDock').hidden=false;
        $('sceneTitle').textContent=work.title;
        $('sceneDescription').textContent=work.artist+' · '+work.date;
        $('sceneState').textContent='Loading art';
        reality.hide();
        if(glVisible||glSent){glLayer.submit('');glSent=false;syncProjector('');}
        heldDrawer=false;
      },
      progress(t,playing){
        artPlaying=playing;
        const state=(playing?'Art flight':'Art')+' · '+Math.round(t*100)+'%';
        if(artProgress!==state){$('sceneState').textContent=state;artProgress=state;}
      },
      exitArt(){artPlaying=false;wand.reset();markLens(previousLens);},
      ship,
      boarding,
      updateLandingGear,
      setCockpitHull,
      setUnderway,
      restoreFlight() {
        setUnderway(domain === "space" || isFlying || driving || medium === "surface");
        updateLandingGear(domain === "earth" && !isFlying && medium === "air");
      }
    }
  });
  const glLayer = window.NautilusGL;
  const supportedPoses=glLayer && typeof glLayer.poseCount==="function" ? glLayer.poseCount() : 16;
  const poseCount=[91,151].includes(supportedPoses) ? supportedPoses : 16;
  let glVisible = false, glSent = false;
  let nativeFlight=false;
  const queuedRoute=new Float64Array(poseCount)
  let queuedPass=null,queuedAt=0,queuedHold=false
  let orbitUpload=0, orbitOffset=0, orbitActive=false, orbitLast=-Infinity, orbitMask=-1;
  const orbitVP=new THREE.Matrix4(),orbitMatrix=new THREE.Matrix4(),orbitPose=new Float32Array(49);
  const orbitVPPrevious=new THREE.Matrix4();
  const orbitLines=[{},{}];
  function orbitLayers(body,payload,other){
    let mask=0;
    for(const group of body.children){
      if(!group.visible || group===payload || group===other)continue;
      if(!group.isGroup || group.children.length!==1 || !group.matrix.equals(identityOrbit))return -1;
      const line=group.children[0];
      if(!line.visible)continue;
      if(!line.isLineSegments || !line.matrix.equals(identityOrbit) || line.geometry.index)return -1;
      const color=line.material.color.getHex();
      const layer=color===0xfff5b1?0:color===0xff7652?1:-1;
      if(layer<0 || (mask&(8<<layer)))return -1;
      const data=line.geometry.attributes.position.array;
      const state=orbitLines[layer];
      if(state.data!==data){state.data=data;state.offset=0;}
      if(state.offset<data.byteLength){
        const length=Math.min(24576,data.byteLength-state.offset);
        const bytes=new Uint8Array(data.buffer,data.byteOffset+state.offset,length);
        if(!glLayer.orbitData(6+layer,state.offset,data.byteLength,btoa(String.fromCharCode(...bytes))))return -1;
        state.offset+=length;
        // Keep the globe and completed layers on GLES during the chunked upload.
        if(state.offset<data.byteLength)continue;
      }
      mask|=8<<layer;
    }
    return mask;
  }
  const identityOrbit=new THREE.Matrix4();
  let navigationMeasured=false;
  function prepareNavigation(){
    if(navigationDrawer.open || !orbitActive || !glVisible || document.hidden ||
       document.querySelector('dialog[open],.ship-display[open],#pilotBar.expanded'))return;
    const panel=$("atlasPanel");
    if(!panel.hidden || !$("atlasOptions").hidden || $("atlasQuery").value)return;
    // Measure the find controls while the native globe is drawing. Keep
    // the details closed at both event-loop boundaries, including on error.
    try{
      panel.hidden=false;
      navigationDrawer.open=true;
      navigationDrawer.querySelector(".display-panel").getBoundingClientRect();
    }finally{
      navigationDrawer.open=false;
      panel.hidden=true;
    }
  }
  function paintStation(preview,source){
    const ctx=preview.getContext("2d");
    const scale=Math.min(preview.width/source.width,preview.height/source.height);
    const w=source.width*scale,h=source.height*scale;
    ctx.clearRect(0,0,preview.width,preview.height);
    ctx.drawImage(source,(preview.width-w)/2,(preview.height-h)/2,w,h);
  }
  let stationRequest=0;
  function drawEarthOrbit(now){
    if(!glLayer?.earthOrbit || orbitUpload<0 || atlasTarget?.name!=="Earth" || !realitySelected ||
       viewScene!==solarSystem || dimension.fae || transit.active || bodyActive || projectionMode ||
       cameraZoom<.1 || cameraZoom>2)return false;
    const body=atlasTarget.body;
    const plain=!$("atlasSatellite").checked;
    if(!body.material.isMeshBasicMaterial || (plain ? body.material.map || body.material.color.getHex()!==0x23415b : !body.material.map))return false;
    const stars=solarSystem.getObjectByName("Gaia DR3 starfield");
    const payload=body.getObjectByName("Satellite payloads"),other=body.getObjectByName("Other orbital objects");
    if(!stars || !payload?.userData.orbitClock || !other)return false;
    const layers=orbitLayers(body,payload,other);
    if(layers<0)return false;
    if(orbitUpload<6){
      const attrs=[stars,payload,other][orbitUpload>>1].geometry.attributes;
      const data=(orbitUpload%2?(orbitUpload===1?attrs.color:attrs.elements):attrs.position).array;
      const n=Math.min(24576,data.byteLength-orbitOffset);
      const bytes=new Uint8Array(data.buffer,data.byteOffset+orbitOffset,n);
      const encoded=btoa(String.fromCharCode(...bytes));
      if(!glLayer.orbitData(orbitUpload,orbitOffset,data.byteLength,encoded)){orbitUpload=-1;return false}
      orbitOffset+=n;
      if(orbitOffset===data.byteLength){orbitUpload++;orbitOffset=0}
      return false;
    }
    const mask=(payload.visible?1:0)|(other.visible?2:0)|(plain?4:0)|layers;
    orbitVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(orbitActive && glVisible && orbitVPPrevious.equals(orbitVP) && orbitMask===mask &&
       now-orbitLast<250)return true;
    orbitVPPrevious.copy(orbitVP);orbitMask=mask;orbitLast=now;
    body.updateMatrixWorld(true);stars.updateMatrixWorld(true);
    for(const [mesh,index] of [[body,0],[payload,16],[stars,32]]){
      orbitMatrix.multiplyMatrices(orbitVP,mesh.matrixWorld);
      if(index!==32)orbitMatrix.multiplyScalar(1/body.scale.x);
      orbitMatrix.toArray(orbitPose,index);
    }
    orbitPose[48]=renderer.getPixelRatio();
    const status=glLayer.earthOrbit(orbitPose.join(","),payload.userData.orbitClock.value,mask);
    if(status==="fallback"){orbitUpload=-1;return false}
    orbitActive=glSent=true;
    if(status && !navigationMeasured){
      navigationMeasured=true;
      if(window.requestIdleCallback)window.requestIdleCallback(prepareNavigation,{timeout:1200});
      else setTimeout(prepareNavigation,500);
    }
    if(!status && !glVisible)return true;
    return syncProjector(status);
  }
  function drawProjector(pass) {
    if (!glLayer) return false;
    if(pass && !pass.section && pass.distance>=templeEnd-.22 && typeof glLayer.subsurface==="function"){
      const now=performance.now();
      if(queuedPass===pass && queuedHold===pass.held && glVisible && now-queuedAt<220 &&
         Math.abs(queuedRoute[0]-pass.distance)<.55)return true;
      queuedPass=pass;queuedHold=pass.held;queuedAt=now;queuedRoute[0]=pass.distance;
      const data=[];
      let d=pass.distance;
      for(let i=0;i<16;i++){
        const pose=castilloPose(d),h=Math.cos(pose.pitch);
        for(const v of [pose.pos,pose.eye,pose.target])data.push(v.x,v.y,v.z);
        data.push(h*Math.cos(pose.yaw),Math.sin(pose.pitch),-h*Math.sin(pose.yaw),d-lakeStart);
        if(!pass.held)d+=castilloSpeed(d)/15;
      }
      glSent=true;
      return syncProjector(glLayer.subsurface(data.map(v=>v.toFixed(5)).join(",")));
    }
    const enabled = pass && pass.distance < 0 && !pass.section && !pass.scan && !projectionMode;
    if(pass && pass.distance>=0 && pass.distance<templeEnd-.22 &&
        !pass.section && !pass.scan && !projectionMode && typeof glLayer.seek==="function"){
      const status=glLayer.seek(-pass.distance,!!pass.held)
      if(status!=null){glSent=true;return syncProjector(status)}
    }
    if (!enabled && !glSent) return false;
    if(enabled && typeof glLayer.seek==="function"){
      const status=glLayer.seek(-pass.distance,!!pass.held)
      if(status!=null){
        glSent=true
        return syncProjector(status)
      }
    }
    // A multi-second queue only needs periodic replenishment. Always submit
    // immediately on a seek, hold change, new route or surface transition.
    const now = performance.now()
    if(enabled && glVisible && poseCount>=91 && queuedPass===pass &&
        queuedHold===pass.held && now-queuedAt<1200){
      const elapsed=(now-queuedAt)/1000
      const step=Math.min(poseCount-2,Math.floor(elapsed*15))
      const expected=queuedRoute[step]+(queuedRoute[step+1]-queuedRoute[step])*(elapsed*15-step)
      if(Math.abs(expected+pass.distance)<.025)return true
    }
    queuedPass=enabled?pass:null
    queuedAt=now
    queuedHold=enabled && pass.held
    const batch = [];
    if (enabled) {
      let remaining = -pass.distance;
      for (let k = 0; k < poseCount; k++) {
        queuedRoute[k]=remaining
        const p = approachPath.pose(remaining);
        const horizontal = Math.max(4e-3, Math.cos(p.pitch));
        const dir = V(horizontal * Math.cos(p.yaw), Math.sin(p.pitch), -horizontal * Math.sin(p.yaw));
        for (const v of [p.pos, p.eye, p.target, dir]) {
          v.applyAxisAngle(passageUp, northStair);
          batch.push(v.x.toFixed(4), v.y.toFixed(4), v.z.toFixed(4));
        }
        batch.push((1 - 0.74 * p.shaft).toFixed(3));
        if (!pass.held) remaining = Math.max(1e-3, remaining - approachPath.rate(remaining) / 15);
      }
    }
    glSent = !!enabled;
    return syncProjector(glLayer.submit(batch.join(",")))
  }
  let webFramePending=false;
  function revealWebFrame(){
    if(!webFramePending || glVisible)return;
    webFramePending=false;
    document.documentElement.style.background="";
    canvas.style.opacity="";
  }
  function syncProjector(status){
    if(!status)restoreWebBuffer();
    if (!!status !== glVisible) {
      glVisible = !!status;
      // Stopping the queue leaves the last GLES buffer in place. Reveal
      // the WebView in the same frame as its first replacement draw.
      webFramePending=!glVisible;
      if(glVisible){
        document.documentElement.style.background="transparent";
        canvas.style.opacity="0";
      }
      sampleStart = drawn = 0;
    }
    if(status) transit.frame(true);
    if (status && !nativeFlight && renderStats.textContent !== status) renderStats.textContent = status;
    return glVisible || glSent;
  }
  const renderStats = document.createElement("span");
  renderStats.id = "renderStats";
  renderStats.title = "3D render resolution and frames per second";
  renderStats.style.cssText = "position:absolute;z-index:4;top:calc(env(safe-area-inset-top,0px) + 6px);right:calc(env(safe-area-inset-right,0px) + 8px);background:#061525da;color:#a8efdf;border-radius:7px;padding:4px 8px;font:600 clamp(10px,1vw,15px)/1.3 monospace;pointer-events:none;white-space:nowrap";
  $("world").append(renderStats);
  let sampleStart = 0, drawn = 0;
  document.addEventListener("visibilitychange", () => {
    sampleStart = drawn = 0;
  });
  function recordFrame() {
    transit.frame();
    revealWebFrame();
    const stamp = performance.now();
    if (!sampleStart) {
      sampleStart = stamp;
      renderStats.textContent = canvas.width + "\xD7" + canvas.height + " \xB7 \u2014 FPS";
      return;
    }
    drawn++;
    const elapsed = stamp - sampleStart;
    if (elapsed < 1e3) return;
    renderStats.textContent = canvas.width + "\xD7" + canvas.height + " \xB7 " + (drawn * 1e3 / elapsed).toFixed(1) + " FPS";
    adaptProjector(paintings.active,drawn*1000/elapsed)
    drawn = 0;
    sampleStart = stamp;
  }
  // The web viewer remains the source of route state and input. The
  // projector samples that state on its independent frame clock.
  const hasNativeHud=glLayer && typeof glLayer.hud==="function";
  let controlUntil=0,flightTimer=0,nativeState=null,hudLayout=null;
  function webControls(){
    controlUntil=performance.now()+3000;
    if(nativeFlight)stopNativeHud();
  }
  function stopNativeHud(){
    if(!nativeFlight)return;
    nativeFlight=false;
    nativeState=hudLayout=null;
    clearTimeout(flightTimer);
    glLayer.hud("");
    renderer.setAnimationLoop(runFrame);
  }
  if(hasNativeHud){
    for(const event of ["pointerdown","keydown","wheel","focusin","resize"])
      window.addEventListener(event,webControls,true);
    // Reveal the interactive HUD before the first click in native flight.
    window.addEventListener("pointermove", event => {
      if (event.pointerType === "mouse" || event.pointerType === "pen") webControls();
    }, true);
    navigationDrawer.addEventListener("pointerover", event => {
      if (event.buttons || event.pointerType !== "mouse" || !navigationDrawer.open) return;
      // Find autofocuses its search field. Let the remote target a hovered result.
      const pointingAtResult = document.activeElement?.id === "atlasQuery" && event.target.closest("#atlasHits button");
      if (!pointingAtResult && document.activeElement?.matches("input,textarea,select,[contenteditable]")) return;
      const item = event.target.closest("button:enabled,a[href],summary");
      if (item && item !== document.activeElement) item.focus({preventScroll:true});
    });
    document.addEventListener("visibilitychange",webControls);
  }
  function submitHud(){
    if(transit.active || !hasNativeHud || performance.now()<controlUntil || !glVisible || !insideCastillo ||
        !insideCastillo.destination || insideCastillo.distance>=templeEnd-.22 || insideCastillo.section ||
        document.hidden || innerWidth<720 || innerWidth/innerHeight<1.5 ||
        document.querySelector('dialog[open],.ship-display[open],#pilotBar.expanded,.astrolabeMirror[data-source="usb"]'))return false;
    if(nativeState && hudLayout)return glLayer.hud(JSON.stringify({...hudLayout,...nativeState}));
    const rect=el=>{
      if(!el)return null;
      const r=el.getBoundingClientRect();
      if(!r.width||!r.height)return null;
      return [r.x*960/innerWidth,r.y*540/innerHeight,r.width*960/innerWidth,r.height*540/innerHeight].map(Math.round);
    };
    const dock=rect($("sceneDock")),stats=rect(renderStats);
    if(!dock||!stats)return false;
    const panel=$("realityHud");
    const value=selector=>panel.querySelector(selector)?.textContent||"";
    const data={dock,stats,hud:rect(panel),speed:value("b"),height:value("div:nth-child(2) strong"),
      heading:parseInt(value("div:nth-child(3) strong"),10)||0,level:value("div:nth-child(2) small"),
      mode:value("div:nth-child(4) small"),route:value("div:nth-child(4) strong"),
      title:$("sceneTitle").textContent,state:$("sceneState").textContent,desc:$("sceneDescription").textContent,
      lens:document.querySelector('#sceneDock [data-lens][aria-pressed=true]')?.textContent.trim()||"",buttons:[]};
    for(const [i,name] of ["flight","navigation","warp","science"].entries()){
      const bounds=rect(document.querySelector('#world>.astrolabeMirror[data-station="'+name+'"] canvas'));
      if(!bounds)return false;
      data["d"+i]=bounds;
    }
    for(const el of document.querySelectorAll("#sceneDock .cameraModes button,#sceneDock nav button")){
      const bounds=rect(el);
      if(bounds)data.buttons.push([...bounds,el.id==="pilotToggle"?"›_":el.textContent.trim()]);
    }
    hudLayout=data;
    return glLayer.hud(JSON.stringify(data));
  }
  function flightTick(){
    if(!nativeFlight)return;
    try{
      const now=performance.now();
      if(!insideCastillo || insideCastillo.distance>=templeEnd-.22 || insideCastillo.section ||
          displays.some(el=>el.open)||graphicsPaused){stopNativeHud();return;}
      const dt=clamp((now-last)/1000,0,(poseCount-1)/15);
      last=now;
      drawCastillo(dt);
      if(!drawProjector(insideCastillo)||!submitHud()){stopNativeHud();return;}
      flightTimer=setTimeout(flightTick,400);
    }catch(error){stopNativeHud();console.error(error);}
  }
  function nativePosition(){
    return {x:(longitude-flyover.longitude*radians)*earthRadius*Math.cos(flyover.latitude*radians),
      z:(flyover.latitude*radians-latitude)*earthRadius,
      heading:Math.atan2(forward.dot(eastAt(longitude)),-forward.dot(south))};
  }
  function surveyHeld(){
    // Keep steering live over a site. Other panels and a guided transfer
    // hold the camera while a drawer has the remote.
    return displays.some(d=>d.open && (d!==flightDrawer || leg));
  }
  let pendingReadout;
  function flightReadout(title,readings){
    pendingReadout={site:flyover,path:leg,title,readings};
    if(!flightDrawer.open)return;
    if($("flightLayer").textContent!=="Earth")$("flightLayer").textContent="Earth";
    if($("status").textContent!==title)$("status").textContent=title;
    if($("instruments").textContent!==readings)$("instruments").textContent=readings;
  }
  let heldDrawer=false,coveredSurvey=null;
  if(glLayer){
    // Release the GPU before the first drawer paint, even when the next
    // flight tick is throttled. Closing resumes through the usual pose update.
    const panels=new MutationObserver(()=>{
      if(!flyover?.heritage || transit.active || document.hidden)return;
      // Fill the helm in the opening style pass instead of rebuilding the
      // layout on the next instrument tick. Never reuse a previous stop.
      if(flightDrawer.open && pendingReadout?.site===flyover && pendingReadout.path===leg)
        flightReadout(pendingReadout.title,pendingReadout.readings);
      tripControls.style.display=displays.some(d=>d.open)?"none":"flex";
      if(heldDrawer || !surveyHeld())return;
      heldDrawer=true;
      orbitStamp=0;
      nextDisplay=0;
      if(leg)leg.scale=null;
      glLayer.holdSurvey();
    });
    for(const drawer of displays)panels.observe(drawer,{attributeFilter:["open"]});
    const style=document.createElement("style");
    // This WebView still lays out descendants of collapsed details.
    // Hide only the panel, keeping each dial and its opener interactive.
    style.textContent=`
      #world.projectorScreen>.ship-display:not([open])>.display-panel{display:none!important}
      #world.projectorScreen>.ship-display[open]>.display-panel{animation:none!important}
    `;
    document.head.append(style);
  }
  let orbitStamp=0,parkedSurvey=null,lastCurve=null;
  document.addEventListener("visibilitychange",()=>{
    orbitStamp=0;parkedSurvey=null;
    if(flyover?.heritage)heritageStart=last=performance.now();
  });
  function nativeFlyover(now,dt){
    // After the first native buffer is ready, the launch animation owns
    // the display. Leave that buffer intact until the overlay has cleared.
    if(coveredSurvey===flyover && transit.active){heritageStart=now;return}
    coveredSurvey=null;
    if(leg?.ordinary){
      flyLeg(now,document.hidden||surveyHeld());
      return;
    }
    // Keep the native surface displaying the held pose while the remote
    // interacts with LCARS. Avoid resubmitting identical poses and HUD text.
    const hold=flyover.heritage && !transit.active && surveyHeld();
    if(hold && heldDrawer){heritageStart=now;return}
    const wasSurveyHeld=heldDrawer;
    if(heldDrawer){heritageStart=now;dt=0}
    if(hold)nextDisplay=0;
    heldDrawer=hold;
    if(flyover.heritage&&advanceHeritage(now)){orbitStamp=0;lastCurve=null;return}
    const paused=transit.active || (flyover.heritage && (heritagePause||hold));
    // Integrate the same elapsed interval as the native camera only during
    // an unsteered survey orbit. Never catch up through a drawer or pause.
    const guided=flyover.heritage && !paused && !heldDrawer && !document.hidden &&
      typeof glLayer.terrainCurve==="function" && !following && !orbitAscent &&
      !demand("right","left") && !demand("up","down") && !touchThrottle &&
      Number($("time").value)===1 && Math.abs(speed-flyover.speed)<.01;
    const stamp=performance.now();
    if(guided && orbitStamp)dt=clamp((stamp-orbitStamp)/1000,0,2);
    orbitStamp=guided?stamp:0;
    if(!paused){
      if(touchThrottle){
        $("power").valueAsNumber=clamp($("power").valueAsNumber+touchThrottle*65*dt,0,100);
        updateThrottleReadout();
      }
      let remaining=dt*Number($("time").value);
      while(remaining>0){
        const step=Math.min(.045,remaining);
        advanceEarth(step);
        remaining-=step;
      }
    }
    const lens=realitySelected?2:cameraView==="cockpit"?1:0;
    // Flyover.draw integrates the signed turn on each GL frame. Keep JS
    // simulation live, but cross the synchronous bridge only at instrument
    // updates or on a change to the curve, controls, site or camera.
    if(guided && !wasSurveyHeld && glVisible && lastCurve?.site===flyover &&
       now<nextDisplay && stamp-lastCurve.at<125 && lastCurve.lens===lens &&
       lastCurve.yaw===cameraYaw && lastCurve.pitch===cameraPitch &&
       lastCurve.zoom===cameraZoom && Math.abs(lastCurve.rate-turnRate)<.002 &&
       Math.abs(lastCurve.speed-speed)<.01 && Math.abs(lastCurve.bank-bank)<.005 &&
       Math.abs(lastCurve.y-altitude)<.03)return;
    lastCurve=null;
    const {x,z,heading}=nativePosition();
    // A paused survey needs the instrument poll, but not a synchronous
    // Android pose submission on every WebView tick. Camera changes and
    // leaving a drawer still reach the native renderer immediately.
    const parked=paused && flyover.heritage && !transit.active && !hold;
    const unchanged=parked && !wasSurveyHeld && parkedSurvey?.site===flyover &&
       lens===parkedSurvey.lens && cameraYaw===parkedSurvey.yaw &&
       cameraPitch===parkedSurvey.pitch && cameraZoom===parkedSurvey.zoom;
    // At tour completion the terrain and survey capture have settled. Keep
    // the last native buffer until camera input or a new trip resumes it.
    // Earlier pauses still poll for arriving terrain and structures.
    if(unchanged && heritageIndex===propertyCount-1 && heritageElapsed>=12000 &&
       stamp-parkedSurvey.since>=500){
      if(!parkedSurvey.held){
        glLayer.holdSurvey();
        parkedSurvey.held=true;
        renderStats.textContent=renderStats.textContent.split(" · ")[0]+" · Held";
      }
      if(webMap.navigation)webMap.navigation.stamp=now;
      return;
    }
    if(unchanged && now<nextDisplay)return;
    const since=unchanged?parkedSurvey.since:stamp;
    parkedSurvey=null;
    const state=guided
      ? glLayer.terrainCurve(flyover.id,x,altitude,z,heading,speed,bank,cameraYaw,cameraPitch,cameraZoom,lens,turnRate)
      : glLayer.terrain(flyover.id,x,altitude,z,heading,paused?0:speed,bank,cameraYaw,cameraPitch,cameraZoom,lens);
    glSent=true;
    if(state){
      if(guided)lastCurve={at:stamp,site:flyover,lens,yaw:cameraYaw,pitch:cameraPitch,
        zoom:cameraZoom,rate:turnRate,speed,bank,y:altitude};
      if(parked)parkedSurvey={since,site:flyover,lens,yaw:cameraYaw,pitch:cameraPitch,zoom:cameraZoom};
      const [stats,height,clearance]=state.split("|");lastHeight=+height;
      syncProjector(stats);
      if(flyover.heritage && glVisible && !surveyBufferReleased && !transit.active &&
         heritageElapsed>1500 && canvas.style.opacity==="0"){
        surveyBufferReleased=true;
        renderer.setSize(1,1,false);
        renderer.clear();
      }
      if(flyover.heritage && transit.active){
        coveredSurvey=flyover;
        glLayer.holdSurvey();
        return;
      }
      if(now>=nextDisplay){
        nextDisplay=now+125;
        updateTouchPilot();
        flightReadout(paused?"Holding":"Earth flight",Math.round(+clearance)+" m above ground · "+Math.round(paused?0:speed*3.6)+" km/h");
        webMap.navigation={latitude:latitude/radians,longitude:longitude/radians,heading,
          earthTarget:flyover,chart:flyover.heritage?flyover.id:null,stamp:now};
        if(flyover.heritage){
          const detail=heritageElapsed%10000<5200?flyover.component||flyover.country:
             "DEM "+flyover.grade+" · "+flyover.spacing.toFixed(1)+" m · "+flyover.need;
          atlas?.update("UNESCO "+(heritageIndex+1)+" / "+propertyCount,false,{...flyover,info:detail});
        }else atlas?.update("Flying",false,{...flyover,info:Math.round(+height)+" m MSL · "+Math.round(speed*3.6)+" km/h"});
        reality.instruments({phase:paused?"Holding":"Flight",navigation:flyover.heritage?flyover.country:flyover.name,speed:paused?0:speed,height:+clearance,heading});
        $("latitude").value=(latitude/radians).toFixed(5);
        $("longitude").value=(longitude/radians).toFixed(5);
      }
    }
  }
  const planetTour=installPlanets({renderer,camera,lenses,markLens,recordFrame,
    vehicle:{ship,cabin,boarding,updateLandingGear,setCockpitHull,setUnderway,updateGimbals,
      restoreFlight(){setUnderway(domain==='space'||isFlying||driving||medium==='surface')}},
    enter(){
      if(paintings.active)$('paintingHelm')?.querySelector('button')?.click()
      for(const d of displays)d.open=false
      endLandmarkInspection();reality.hide();stopTheme()
      ride.stop()
      if(flyover?.heritage){endRide();tripControls.style.display="none"}
      if(leg?.ordinary)endRide();
      flyover=null;heldDrawer=false;orbitActive=false;restoreWebBuffer()
      if(glVisible||glSent){glLayer.submit('');glSent=false;syncProjector('')}
    },
    showNative(status){
      glSent=!!status;syncProjector(status)
      if(glVisible && !surveyBufferReleased && canvas.style.opacity==="0"){
        surveyBufferReleased=true
        renderer.setSize(1,1,false)
        renderer.clear()
      }
    },
    leave(){last=performance.now();nextDisplay=0;sync()}
  })
  if(route.get('tour')==='planets')setTimeout(()=>document.dispatchEvent(new Event('planet-tour')),0)
  if(propertyCount && route.has("unescoIndex")){
    const index=Number(route.get("unescoIndex"));
    if(Number.isInteger(index) && index>=0 && index<propertyCount)
      setTimeout(()=>document.dispatchEvent(new CustomEvent("heritage-tour",{detail:index})),0);
  }
  function runFrame(now) {
    if(planetTour.active){
      last=now
      planetTour.step(now)
      return
    }
    if(nativeFlight)return;
    if (graphicsPaused) return;
    const terrainPass=flyover && domain==="earth" && !insideCastillo && !bodyActive && !inspectedLandmark;
    if(surveyBufferReleased && (!terrainPass || paintings.active || transit.active))restoreWebBuffer();
    if(!paintings.active && heldDrawer && flyover?.heritage && !transit.active && surveyHeld()){
      if(webMap.navigation)webMap.navigation.stamp=now;
      last=heritageStart=now;
      return;
    }
    // Leave the UI compositor time for remote input on low-memory projectors.
    if(glLayer && !insideCastillo && !paintings.active && !isFlying && !driving &&
       (navigationDrawer.open || scienceDrawer.open) && now-last<180)return;
    if (glLayer && !insideCastillo && $("world").dataset.loadingSite) {
      last = now;
      return;
    }
    if (insideCastillo && !insideCastillo.section && insideCastillo.distance>=templeEnd-.22 &&
        typeof glLayer?.subsurface==="function" && !pendingFae) {
      if(now-last<32)return;
      drawCastillo(Math.min(.08,(now-last)/1000));
      last=now;
      drawProjector(insideCastillo);
      return;
    }
    if (glVisible && (insideCastillo == null ? void 0 : insideCastillo.distance) < 0 && !insideCastillo.section && now - last < 250) return;
    if (glVisible && (insideCastillo == null ? void 0 : insideCastillo.distance) < templeEnd-.22 && !insideCastillo.section && !flightDrawer.open && !navigationDrawer.open && !scienceDrawer.open) {
      const step = clamp((now - last) / 1e3, 0, (poseCount-1)/15);
      last = now;
      drawCastillo(step);
      drawProjector(insideCastillo);
      if(submitHud()){
        nativeFlight=true;
        flightTimer=setTimeout(()=>{
          if(!nativeFlight)return;
          renderer.setAnimationLoop(null);
          flightTimer=setTimeout(flightTick,350);
        },0);
      }
      return;
    }
    if (bodyActive) dimension.control.hidden = true;
    if (compactGpu && driving && !bodyActive && now - last < 30) return;
    if (projectionMode && now - last < 31) return;
    const approachDt = clamp((now - last) / 1e3, 0, 0.5);
    const dt = clamp((now - last) / 1e3, 0, 0.08);
    last = now;
    if (artMode !== paintings.active) adaptProjector(paintings.active,30)
    if (paintings.active) {
      last = now;
      paintings.step(dt, Math.min(approachDt, .2));
      recordFrame();
      return;
    }
    if(!midiEngine && (realitySelected || isFlying || driving || running || bodyActive))
      midiEngine=bindBeatEngine(()=>
      !insideCastillo && !paintings.active && !transit.active && !(leg && !leg.ordinary && heritagePause) && !(flyover?.heritage && (leg?ride.theme?.mode!=='play':visitMode(flyover)!=='play')) &&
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
    if(terrainPass){
      const wasHeld=heldDrawer;
      nativeFlyover(now,dt);
      if(!wasHeld && heldDrawer)glLayer.holdSurvey();
      return;
    }
    if (realitySelected && hotas.rocker) cameraZoom = clamp(cameraZoom * Math.exp(hotas.rocker * dt), 0.85, 2.5);
    if (bodyActive || domain !== "earth" && !atlasTarget) reality.hide();
    if (bodyActive) {
      if (!bodyMode || $("bodyStomachView").open || $("parkRideView").open) return;
      if (touchThrottle) {
        const power = $("power");
        power.valueAsNumber = clamp(power.valueAsNumber + touchThrottle * 65 * dt, 0, 100);
        updateThrottleReadout();
      }
      const turn = demand("right", "left"), climb = demand("up", "down");
      if (bodyMode.flying) updateGimbals(dt, -turn, climb);
      else updateGimbals(dt);
      bodyMode.step(dt, enginePower(), turn, climb, now, Number($("rewindRate").value));
      const scene = bodyMode.draw(camera, cameraView, cameraYaw, cameraPitch, cameraZoom);
      sealHatch();
      cabin.getObjectByName("Interior boarding hatch cover").visible = !stairs.visible;
      updatePropellers(bodyMode.submarine, dt, bodyMode.flying ? enginePower() : 0);
      const dashboardVisible = cabin.visible && scene === cabin.parent;
      const fittedHull = bodyMode.digestive && dashboardVisible && ship.parent === scene;
      setCockpitHull(fittedHull);
      if (fittedHull) ship.visible = true;
      const navigation = bodyMode.navigation;
      const orbitVisible = Boolean(navigation == null ? void 0 : navigation.orbit);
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
          extent = Math.max(
            extent,
            Math.abs(scienceCorner.x / scienceCorner.z / camera.aspect),
            Math.abs(scienceCorner.y / scienceCorner.z)
          );
        }
        camera.fov = clamp(2 * Math.atan(extent * 1.19) / radians, 58, 100);
        camera.updateProjectionMatrix();
      } else if (dashboardVisible && cameraView === "cockpit" && camera.aspect < 0.85 && !bodyMode.spacecraft) {
        cabin.localToWorld(camera.position.set(0.025, 0.91, 0));
        cabin.localToWorld(cameraAim.set(0.97, 0.7, orbitVisible ? 0.1 : 0));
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
          $("miniMapCaption").textContent = (navigation == null ? void 0 : navigation.telemetry) || bodyMode.status;
        }
        if (dashboardVisible) {
          drawBodyMap(navigationDisplay.screen, navigation, bodyMode.status, bodyMode.instruments);
          navigationDisplay.texture.needsUpdate = true;
          bridgeInk.fillStyle = "#0a1a2b";
          bridgeInk.fillRect(0, 0, 768, 112);
          bridgeInk.fillStyle = "#b5edff";
          bridgeInk.font = "bold 37px monospace";
          bridgeInk.fillText(bodyMode.status.toUpperCase(), 20, 46, 725);
          bridgeInk.fillText(bodyMode.instruments, 20, 93, 725);
          bridgeReadout.texture.needsUpdate = true;
        }
        if (dashboardVisible && !scienceView || !projectionMode && flightDrawer.open) {
          fpvVelocity.set(0, 0, 0);
          fpv.render(scene, now, {
            velocity: fpvVelocity,
            scale: ship.scale.y / standardMetres,
            far: camera.far,
            speedLabel: bodyMode.instruments,
            headingLabel: ""
          });
          drawWebFlightFeed();
        }
      }
      trenchControls.hidden = true;
      if (trenchSelection >= 0) selectTrenchWildlife(-1);
      trenchMagnifier.reset();
      trenchExteriorCamera = null;
      inspector.update(camera, "body");
      renderer.render(scene, camera);
      recordFrame();
      if (now >= nextDisplay) {
        nextDisplay = now + 100;
        bodyMode.updateControls();
      }
      return;
    }
    if (domain === "earth") {
      const count = streamed.tiles;
      const before = surfaceElevation(latitude, longitude);
      const tajInspection = (inspectedLandmark == null ? void 0 : inspectedLandmark.id) === "taj-mahal";
      const nearTaj = tajInspection || outward.angleTo(landmarkNormals.get("taj-mahal")) * earthRadius < 1200;
      const terrainLatitude = tajInspection ? inspectedLandmark.latitude * radians : latitude;
      const terrainLongitude = tajInspection ? inspectedLandmark.longitude * radians : longitude;
      if (!diveTransit && !(projectorGPU && insideCastillo)) streamed.update(now, terrainLatitude, terrainLongitude, Math.max(0, altitude - before), canvas.clientHeight, nearTaj);
      positionDetail();
      updateReef(now);
      updateTrench();
      const floor = Math.max(0, surfaceElevation(latitude, longitude));
      if (!isFlying && !driving && medium !== "surface") altitude = floor + landingClearance;
      if (count !== streamed.tiles || $("terrainDataCredit").hidden === Boolean(streamed.tiles) || $("terrainImageryCredit").hidden === Boolean(streamed.photos)) {
        $("terrainDataCredit").hidden = streamed.tiles === 0;
        $("terrainImageryCredit").hidden = streamed.photos === 0;
      }
    }
    const awaitingTerrain = !historic && tourReadyAt && transit.active &&
      transit.terrain(streamed.tiles >= 12 && Number.isFinite(streamed.sample(latitude,longitude)));
    const tourWarmingUp = awaitingTerrain || (!historic && tourReadyAt && now < tourDeadline && (now < tourReadyAt || streamed.tiles < 12));
    if (!projectionMode && !tourWarmingUp) {
      if (touchThrottle) {
        const power = $("power");
        power.valueAsNumber = clamp(power.valueAsNumber + touchThrottle * 65 * dt, 0, 100);
        updateThrottleReadout();
      }
      let remaining = dt * Number($("time").value);
      while (remaining > 0) {
        const step = Math.min(0.045, remaining);
        if (domain === "earth") advanceEarth(step);
        else advanceSpace(step);
        remaining -= step;
      }
      if (diveTransit && anchor.distanceTo(outward) * earthRadius > 11e4) rebase();
      publishFlight(now, () => ({
        domain,
        isFlying,
        driving,
        latitude,
        longitude,
        altitude,
        pitch,
        bank,
        vertical,
        medium,
        running,
        speed,
        spaceSpeed,
        throttle: $('power').valueAsNumber,
        forward: forward.toArray(),
        galactic: galactic.toArray(),
        galacticYaw,
        galacticPitch,
        dive: diveNavigation && { id: diveNavigation.course.id, progress: diveNavigation.progress, phase: diveNavigation.phase }
      }));
    }
    updateViewScene();
    if (domain === "earth") {
      flight.applyScale(ship);
      const near = 0.22 * hullFactor();
      if (camera.near !== near) {
        camera.near = near;
        camera.updateProjectionMatrix();
      }
      if (medium === "surface") altitude = floatingHeight;
      earthView(dt);
      drawCastillo((insideCastillo == null ? void 0 : insideCastillo.distance) < 0 ? approachDt : dt);
      if (streets.active && meteorModel) {
        streets.update(camera, meteorModel, cameraYaw, cameraPitch, dt);
        ship.visible = cabin.visible = false;
      }
      if (swim.active) {
        swim.update(dt, camera, cameraYaw, cameraPitch);
        ship.visible = cabin.visible = false;
      }
      const tangentEast = eastAt(longitude);
      photoEast.set(tangentEast.dot(east), tangentEast.dot(south)).normalize();
      roadPhotos.update(
        now,
        latitude,
        longitude,
        ship.position,
        photoEast,
        sight,
        speed,
        altitude - Math.max(0, surfaceElevation(latitude, longitude)),
        medium === "air" && !inspectedLandmark && !diveTransit && !tourWarmingUp,
        driving
      );
      updateEarthStars(now);
      // During the packed approach prepareSite owns the temple request.
      if(!(window.NautilusGL && insideCastillo && insideCastillo.distance<0 && !groundsRequest))landmarkScenery.update(now);
      if (templeModel && (insideCastillo == null ? void 0 : insideCastillo.distance) >= templeEnd + 0.73) templeModel.visible = false;
      if (chichenGrounds) {
        chichenGrounds.visible = (inspectedLandmark == null ? void 0 : inspectedLandmark.id) === "el-castillo" && !(insideCastillo == null ? void 0 : insideCastillo.section) && !((insideCastillo == null ? void 0 : insideCastillo.distance) >= templeEnd + 0.73);
        $("chichenImagery").hidden = !chichenGrounds.visible;
        if (chichenGrounds.visible) chichenGrounds.position.copy(landmarkScenery.place(inspectedLandmark));
      }
      updateWeatherPosition(now);
      const heightAboveTerrain = altitude - Math.max(0, surfaceElevation(latitude, longitude));
      const waterDepth = seaHeight(camera.position.x, camera.position.z) - camera.position.y;
      const cameraSubmerged = waterDepth > 0;
      const immersion = smooth(waterDepth, -0.48, 0.65);
      const nearSurface = weatherEnabled.checked && !cameraSubmerged && medium !== "water" && heightAboveTerrain < 3200;
      const localAir = updateIslandWeather(
        dt,
        camera.position,
        (inspectedLandmark == null ? void 0 : inspectedLandmark.id) === "atlantis" && dimension.fae && !cameraSubmerged,
        daylight,
        streets.active || orbit.radius < 180
      );
      daylight.update(
        now,
        latitude / radians,
        longitude / radians,
        ship.position,
        localAir ?? (nearSurface ? atmosphere : {}),
        immersion
      );
      if (localAir) {
        const density = Math.max(11e-6, 1 / (localAir.visibility * 0.6));
        earth.fog.density = streets.active ? density : Math.min(density, 0.68 / Math.max(1, orbit.radius));
      }
      if ((inspectedLandmark == null ? void 0 : inspectedLandmark.id) === "atlantis" && !dimension.fae && !islandOverview) {
        if (swim.active) {
          earth.fog.density = 0.046;
          earth.background.setHex(271671);
          earth.fog.color.copy(earth.background);
        } else earth.fog.density = 3e-3;
      }
      if (islandOverview) earth.fog.density = Math.min(earth.fog.density, 0.28 / camera.position.distanceTo(cameraAim));
      waterSky.value.copy(earth.background).lerp(waterHaze, 0.18);
      weather.update(dt, camera.position, ship.position, nearSurface && !localAir);
      const atReef = medium === "water" && Number.isFinite(reef == null ? void 0 : reef.elevation(latitude, longitude));
      const reefSurfaceVisible = atReef || cameraSubmerged && (reef == null ? void 0 : reef.group.visible);
      reefWater.value = reefSurfaceVisible ? Math.min(1, earthSun.intensity * 1.55) : 0;
      waterClock.value = now / 1e3;
      const atTrench = medium === "water" && (trench == null ? void 0 : trench.group.visible);
      const nearSurvey = atTrench && altitude < -1e4 && altitude - trench.elevation(latitude, longitude) < 45 && outward.distanceTo(trenchPoint) * earthRadius < 90;
      trenchControls.hidden = !nearSurvey || projectionMode;
      if (!nearSurvey && trenchSelection >= 0) selectTrenchWildlife(-1);
      if (trench) {
        trench.wildlife.group.visible = Boolean(nearSurvey);
        trench.wildlife.update(now / 1e3, trenchSelection);
        activeTrenchCamera = trenchSelection >= 0 && nearSurvey ? trench.wildlife.view(trenchSelection, 1) : null;
      }
      trenchExteriorCamera = trenchMagnifier.update(dt, activeTrenchCamera, camera);
      const atRossSea = updateRossSquid(now);
      const dark = atTrench || atRossSea || diveTransit ? smooth(waterDepth, 10, 940) : 0;
      if (dark) {
        earth.background.lerp(trenchHaze, dark);
        earth.fog.color.copy(earth.background);
        earth.fog.density = mix(0.012, 0.02, dark);
        skyLight.intensity = Math.min(skyLight.intensity, mix(0.8, 0.22, dark));
        earthSun.intensity = Math.min(earthSun.intensity, mix(0.64, 0, dark));
      }
      diveFill.intensity = atReef ? 0.12 + earthSun.intensity * 1.15 : atTrench ? 0.2 * dark : 0;
      trenchDeckLight.intensity = dark * 470;
      trenchSurveyLight.intensity = dark * (atRossSea ? 980 : 2450);
      if (dark) {
        trenchDeckLight.position.set(-8, 9, 3).applyQuaternion(ship.quaternion).add(ship.position);
        trenchSurveyLight.position.set(10, 2.8, 0).applyQuaternion(ship.quaternion).add(ship.position);
        trenchLampAim.set(25, -10, -3).applyQuaternion(ship.quaternion);
        trenchSurveyLight.target.position.copy(trenchSurveyLight.position).add(trenchLampAim);
        if (atRossSea && rossSquid.group.visible) trenchSurveyLight.target.position.copy(rossSquid.group.position);
      }
      trenchMotes.visible = Boolean((atTrench || atRossSea || diveTransit) && dark > 0.1);
      if (trenchMotes.visible) {
        trenchMotes.position.copy(ship.position);
        trenchMotes.position.y += Math.sin(now * 55e-5) * 1.5;
        trenchMotes.rotation.y = now * 16e-6;
      }
      if (roadPhotos.visible) {
        $("terrainDataCredit").hidden = false;
        $("terrainImageryCredit").hidden = false;
      }
      $("trenchCredit").hidden = !atTrench;
      updateDiveLights(medium === "water", ship.quaternion, dt);
      $("reefCredit").hidden = !atReef;
      $("terrainCredits").hidden = !atReef && !atTrench && !roadPhotos.visible && streamed.tiles === 0;
      $("worldWeather").hidden = false;
    } else {
      trenchControls.hidden = true;
      if (trenchSelection >= 0) selectTrenchWildlife(-1);
      trenchMagnifier.reset();
      trenchExteriorCamera = null;
      $("terrainDataCredit").hidden = $("terrainImageryCredit").hidden = true;
      $("worldWeather").hidden = $("terrainCredits").hidden = $("reefCredit").hidden = $("trenchCredit").hidden = true;
      if (weatherSite) clearWeather();
      updateDiveLights(false, ship.quaternion, dt);
      spaceView(dt);
      sealHatch();
      cabin.getObjectByName("Interior boarding hatch cover").visible = !stairs.visible;
    }
    const earthOrbit = Boolean(atlasTarget && (atlasTarget.name === "Earth" || atlasTarget.coast));
    dimension.control.hidden = projectionMode || bodyActive || domain !== "earth" && !earthOrbit;
    dimension.control.toggleAttribute("data-orbit", earthOrbit);
    $("coastStops").hidden = $("coastFlight").hidden = !earthOrbit;
    const dateLabel = dimension.control.querySelector("button[value=past] small");
    const flightYear = !earthOrbit && dimension.mode === "past" ? yearLabel(dimension.year) : yearLabel(earliest);
    if (dateLabel.textContent !== flightYear) dateLabel.textContent = flightYear;
    const webFlightVisible = !projectionMode && flightDrawer.open;
    if ((webFlightVisible || !activeTrenchCamera && ["cockpit", "rearLeft", "rearRight"].includes(cameraView)) && now >= nextFlightFeed) {
      nextFlightFeed = now + (webFlightVisible ? 130 : 72);
      renderFlightMonitor(now);
      drawWebFlightFeed();
    }
    updateAtlas();
    if (viewScene === solarSystem && pendingMaps.size) prepareNearbyPlanets();
    if (atlas) {
      const underway = String(running || driving || isFlying || bodyActive || orbitAscent);
      if ($("world").dataset.underway !== underway) $("world").dataset.underway = underway;
      $("sceneDock").hidden = $("atlasDock").hidden;
      const state = nublarView ? "Island overview" : atlasTarget ? "Orbit" : domain === "space" ? running ? "Warp" : "Coasting" : driving ? "Driving" : isFlying ? "Flying" : medium === "surface" ? "Afloat" : "Parked";
      const tourSite = insideCastillo && (insideCastillo.destination || inspectedLandmark);
      atlas.update(insideCastillo ? "Tour" : state, !!atlasTarget && realitySelected && !$("sceneDock").hidden, tourSite);
    }
    camera.updateMatrixWorld();
    const displayCamera = transit.camera(trenchExteriorCamera ?? camera);
    inspector.update(displayCamera, layer);
    const showExteriorCabin = !(projectorGPU && insideCastillo) && !cabin.visible && ship.visible && (stairs.visible || glassTransparency.valueAsNumber > 0);
    if (showExteriorCabin) {
      cabin.position.copy(ship.position);
      cabin.quaternion.copy(ship.quaternion);
      cabin.scale.copy(ship.scale).multiplyScalar(0.993);
      cabin.visible = true;
    }
    if (!insideCastillo) {
      const present = domain === "earth" && !bodyActive && !nublarView && !dimension.fae;
      const nearIsland = present && !inspectedLandmark && !isFlying && outward.angleTo(landmarkNormals.get("isla-nublar")) * earthRadius < 2500;
      setFae(present && (inspectedLandmark == null ? void 0 : inspectedLandmark.id) === "atlantis" ? "Atlantis" : nearIsland ? "Isla Nublar" : "");
    }
    updateFae(now);
    const orbitDraw=!insideCastillo && drawEarthOrbit(now);
    if(!orbitDraw && orbitActive){
      orbitActive=glSent=false;
      syncProjector(glLayer.submit(""));
    }
    const presented = orbitDraw ? glVisible : drawProjector(insideCastillo);
    if (presented) {
    } else if ((insideCastillo == null ? void 0 : insideCastillo.section) && drawSection) {
      drawSection(renderer, camera.aspect, cameraYaw, cameraPitch, cameraZoom);
    } else if ((inspectedLandmark == null ? void 0 : inspectedLandmark.id) === "qin-estate" && qinEstate) {
      reality.instruments({ phase: qinEstate.index ? "Fae" : "Reality", navigation: "Mount Li Estate", speed: 0, height: 0, heading: cameraYaw });
      qinEstate.draw(renderer, now, camera.aspect, cameraYaw, cameraPitch, cameraZoom);
    } else if ((inspectedLandmark == null ? void 0 : inspectedLandmark.id) === "xibalba") {
      reality.instruments({ phase: "Fae", navigation: "Xibalba", speed: 0, height: 0, heading: cameraYaw });
      xibalba.draw(renderer, now, camera.aspect, cameraYaw, cameraPitch, cameraZoom, ship);
    } else if (insideCastillo == null ? void 0 : insideCastillo.under) {
      const previous = viewScene.fog;
      diveFog.density = 0.133 * insideCastillo.under;
      viewScene.fog = diveFog;
      renderer.render(viewScene, displayCamera);
      viewScene.fog = previous;
    } else renderer.render(viewScene, displayCamera);
    if (!presented) recordFrame();
    const faeView = (insideCastillo == null ? void 0 : insideCastillo.destination) ? "" : nublarView ? "nublar" : dimension.fae && domain === "earth" ? (inspectedLandmark == null ? void 0 : inspectedLandmark.id) || "fae" : "";
    if (faeView !== lastFae) {
      lastFae = faeView;
      dreamStart = faeView ? now : -Infinity;
    }
    if (pendingFae) dreamWarp(renderer, (now - pendingFae.start) / 3e3);
    else if (dreamStart !== -Infinity) {
      const phase = 0.5 + (now - dreamStart) / 3e3;
      dreamWarp(renderer, phase);
      if (phase >= 1) dreamStart = -Infinity;
    }
    if (navigationDrawer.classList.contains("expanded") && (atlasTarget || nublarView)) {
      const preview = $("stationScene");
      if (preview) {
        preview.hidden = false;
        webMap.hidden = true;
        if (now - lastStationImage > 180) {
          lastStationImage = now;
          const request=++stationRequest;
          if(orbitDraw && glVisible){
            const jpeg=glLayer.orbitPreview?.();
            if(jpeg){
              const image=new Image();
              image.onload=()=>{
                if(request===stationRequest && orbitActive && glVisible && !preview.hidden)paintStation(preview,image);
              };
              image.src="data:image/jpeg;base64,"+jpeg;
            }
          }else paintStation(preview,canvas);
        }
      }
    } else if ($("stationScene")) {
      $("stationScene").hidden = true;
      webMap.hidden = false;
    }
    if (showExteriorCabin) {
      cabin.scale.copy(ship.scale);
      cabin.visible = false;
    }
    if (activeTrenchCamera) {
      $("objectMarker").hidden = true;
      trenchMagnifier.render(renderer, viewScene, activeTrenchCamera, now);
    }
    if (now < nextDisplay) return;
    nextDisplay = now + 100;
    if (!projectionMode) {
      updateTouchPilot();
      updateWaterControls();
    }
    const mirrorMap = !projectionMode && now - lastMirrorMap > 500;
    if (mirrorMap) lastMirrorMap = now;
    if (navigationDrawer.open || cabin.visible || mirrorMap) {
      const mapState = layer === "earth" ? {
        layer,
        latitude: latitude / radians,
        longitude: longitude / radians,
        altitude,
        heading: Math.atan2(forward.dot(eastAt(longitude)), -forward.dot(south)),
        earthTarget: (course == null ? void 0 : course.type) === "earth" ? course : null,
        aerialMap: detail == null ? void 0 : detail.map
      } : { layer, position: galactic, yaw: galacticYaw, spaceTarget: course ? spaceTarget() : null };
      const dive = layer === "earth" && medium === "water" && diveNavigation && { ...mapState, ...diveNavigation };
      if (!projectionMode && (navigationDrawer.open || mirrorMap)) {
        if(!dive && layer==='earth'){
          const dir=camera.getWorldDirection(new THREE.Vector3());
          const eye=camera.position,ground=surfaceElevation(latitude,longitude);
          webMap.navigation={...mapState,stamp:now,localOnly:!mapState.earthTarget,
            earthTarget:mapState.earthTarget||{latitude:mapState.latitude,longitude:mapState.longitude},
            view:[eye.x-ship.position.x,ship.position.z-eye.z,eye.y-ground,
              Math.atan2(dir.x,-dir.z),Math.asin(clamp(-dir.y,-1,1)),camera.getEffectiveFOV(),camera.aspect]};
        }else webMap.navigation=null;
        if (navigationDrawer.classList.contains("expanded") && (atlasTarget || nublarView)) {
          $("miniMapCaption").textContent = $("sceneTitle").textContent + " \xB7 " + $("sceneState").textContent;
        } else {
          if (dive) drawDiveMiniMap(dive);
          $("miniMapCaption").textContent = dive ? "Underwater route \xB7 " + dive.phase : drawWebMap(mapState);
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
    $("flightLayer").textContent = domain === "earth" ? earthLayer() : { solar: "Solar system", galaxy: "Galaxy", universe: "Universe" }[layer];
    if (domain === "earth") {
      const heightLabel = altitude >= 0 ? `MSL ${Math.round(altitude)} m` : `Depth ${Math.round(-altitude)} m`;
      const movementLabel = diveTransit || trenchGuide ? "Time compressed" : `${Math.round(speed * 3.6)} km/h`;
      $("instruments").textContent = `${(latitude / radians).toFixed(4)}\xB0, ${(longitude / radians).toFixed(4)}\xB0 \xB7 ${heightLabel} \xB7 ${movementLabel}`;
    } else if (layer === "solar") {
      solarCoordinates(galactic, solarApproach);
      let nearest, range = 0.012 * auMetres;
      for (const planet of solarPlanets) {
        const altitudeAbove = solarApproach.distanceTo(planetCenters.get(planet.id)) * auMetres - planet.radius;
        if (altitudeAbove < range) {
          nearest = planet;
          range = altitudeAbove;
        }
      }
      const distance = nearest ? `${Math.max(0, Math.round(range / 1e3)).toLocaleString()} km above ${nearest.name}` : `${solarApproach.length().toFixed(3)} AU from Sun`;
      $("instruments").textContent = `${distance} \xB7 ${solarSpeedLabel()}`;
    } else {
      $("instruments").textContent = `${Math.round(galactic.distanceTo(sunPosition)).toLocaleString()} ly from Sun \xB7 ${spaceSpeed.toLocaleString(void 0, { maximumFractionDigits: 2 })} ly/s`;
    }
  }
  renderer.setAnimationLoop(runFrame);
}
start().catch((error) => {
  $("status").textContent = error.message || "Global flight could not start.";
  $("flightDrawer").open = true;
  for (const button of document.querySelectorAll("button")) button.disabled = true;
});
