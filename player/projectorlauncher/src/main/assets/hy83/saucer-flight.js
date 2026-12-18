import { createVehicleCues } from "./saucer-cues.js?v=312";
import { bindPilotVoice, normalizeSpeech } from "./saucer-voice.js?v=312";
import * as THREE from "./vendor/three.module.js";
import { bindCameraViews, setWindowCamera, syncProjection } from "./saucer-projection.js?v=280";
import { bindSaucerPaint } from "./saucer-paint.js?v=294";
import { createAluminumSaucer, createSaucerCockpit, hullLengthScale, hullMetresPerUnit, wheelClearance } from "./models/aluminum-saucer.js?v=337";
import { defaultSite, loadLandingTerrain, planetRadius } from "./saucer-terrain.js?v=261";
import { createSiteWeather } from "./saucer-weather.js?v=315";
import { createDaylight } from "./saucer-daylight.js?v=268";
import { createHelm } from "./saucer-helm.js?v=309";
import { createCoursePicker, courseParams, findNamedDestination } from "./saucer-destinations.js?v=312";
const get = (id) => document.getElementById(id);
const canvas = get("flight");
const throttle = get("throttle");
const phase = get("phase");
const steering = [...document.querySelectorAll("[data-steer]")];
const keys = /* @__PURE__ */ new Set();
const touch = /* @__PURE__ */ new Map();
const keyActions = /* @__PURE__ */ new Map([
  ["ArrowLeft", "left"],
  ["ArrowRight", "right"],
  ["ArrowUp", "up"],
  ["ArrowDown", "down"],
  ["KeyW", "thrust"],
  ["KeyS", "reduce"],
  ["Space", "brake"]
]);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = THREE.MathUtils.clamp;
const home = V(0, 0, 0);
const craftScale = hullMetresPerUnit;
const landingClearance = wheelClearance * craftScale;
const horizontalLimit = 910;
const position = home.clone();
const velocity = V(0, 0, 0);
const launchHeading = V(0, 0, 1);
const heading = launchHeading.clone();
const up = V(0, 1, 0);
const right = V(0, 0, 1);
const normal = up.clone();
const landingNormal = up.clone();
const orientation = new THREE.Matrix4();
const look = new THREE.Vector3();
const desired = new THREE.Vector3();
const targetVelocity = new THREE.Vector3();
let state = "parked";
let approach = false;
let cockpit = false;
let thrust = 0;
let renderer;
const fullscreen = get("fullscreen");
const simulator = get("simulator");
if (document.fullscreenEnabled && simulator.requestFullscreen) {
  fullscreen.hidden = false;
  fullscreen.onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await simulator.requestFullscreen();
    } catch {
    }
  };
  document.addEventListener("fullscreenchange", () => {
    fullscreen.textContent = document.fullscreenElement ? "Exit full screen" : "Full screen";
  });
}
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true });
} catch {
  phase.textContent = "Flight requires WebGL.";
}
if (renderer) startSimulator();
function startSimulator() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(10336719);
  scene.fog = new THREE.FogExp2(10336719, 16e-4);
  const camera = new THREE.PerspectiveCamera(56, 1, 0.15, 5e3);
  const projectionRoute = new URLSearchParams(location.search);
  const projectionMode = projectionRoute.has("projection");
  const cues = !projectionMode && createVehicleCues(get("marimbaCues"));
  let cueMode;
  let spokenManeuver, voiceExpires = 0;
  document.documentElement.classList.toggle("projected-flight", projectionMode);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, projectionMode ? 1 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const ambient = new THREE.HemisphereLight(14741247, 9274990, 2);
  scene.add(ambient);
  const sun = new THREE.DirectionalLight(16772307, 2.6);
  sun.position.set(55, 85, -38);
  sun.castShadow = true;
  const shadowSize = projectionMode ? 512 : 1024;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 210 });
  sun.shadow.normalBias = 0.11;
  scene.add(sun, sun.target);
  const daylight = createDaylight({
    scene,
    sun,
    ambient,
    status: get("daylightStatus"),
    time: get("daylightTime"),
    live: get("daylightLive")
  });
  let atmosphere = {};
  const weather = createSiteWeather({
    scene,
    status: get("weatherStatus"),
    attribution: get("weatherSource"),
    groundHeight,
    changeAtmosphere(next) {
      atmosphere = next;
      daylight.refresh();
    }
  });
  let terrain;
  let activeSite;
  const weatherEnabled = get("localWeatherEnabled");
  weatherEnabled.checked = projectionRoute.get("weather") === "live";
  get("landingWeather").hidden = !weatherEnabled.checked;
  weatherEnabled.addEventListener("change", () => {
    get("landingWeather").hidden = !weatherEnabled.checked;
    weather.setSite(weatherEnabled.checked ? activeSite : null);
  });
  let siteLoad;
  let googleTerrain;
  let googleRequest = 0;
  get("googleTerrainForm").onsubmit = async (event) => {
    event.preventDefault();
    if (!terrain) return;
    const input = get("googleTilesKey");
    const key = input.value.trim();
    if (!key) return;
    input.value = "";
    const request = ++googleRequest;
    const status = get("googleTerrainStatus");
    status.textContent = "Starting Google Maps 3D\u2026";
    try {
      const { createGoogleTerrain } = await import("./saucer-google-terrain.js?v=273");
      if (request !== googleRequest) return;
      googleTerrain ?? (googleTerrain = createGoogleTerrain({
        scene,
        renderer,
        camera,
        status,
        attribution: get("googleAttribution"),
        sources: get("googleSources")
      }));
      await googleTerrain.enable(key, activeSite, terrain);
    } catch {
      if (request !== googleRequest) return;
      googleTerrain == null ? void 0 : googleTerrain.disable();
      status.textContent = "Google Maps 3D could not start. USGS scenery is active.";
    }
  };
  get("useUsgsTerrain").onclick = () => {
    googleRequest++;
    googleTerrain == null ? void 0 : googleTerrain.disable();
    get("googleTerrainStatus").textContent = "USGS aerial scenery active.";
  };
  function groundHeight(x, z) {
    const height = terrain == null ? void 0 : terrain.ground(x, z);
    return Number.isFinite(height) ? height : -(x * x + z * z) / (2 * planetRadius);
  }
  function supportHeight(x, z) {
    return Math.max(
      groundHeight(x, z),
      groundHeight(x + 9, z),
      groundHeight(x - 9, z),
      groundHeight(x, z + 4),
      groundHeight(x, z - 4)
    ) + landingClearance;
  }
  async function loadSite(site) {
    siteLoad == null ? void 0 : siteLoad.abort();
    const request = new AbortController();
    siteLoad = request;
    get("siteStatus").textContent = "Loading terrain and aerial imagery\u2026";
    try {
      const next = await loadLandingTerrain(site, request.signal);
      if (request.signal.aborted || !projectionMode && !grounded()) {
        next.dispose();
        if (!request.signal.aborted) get("siteStatus").textContent = "Land before changing the launch site.";
        return;
      }
      if (terrain) {
        scene.remove(terrain.group);
        terrain.dispose();
      }
      terrain = next;
      activeSite = site;
      googleTerrain == null ? void 0 : googleTerrain.setSite(site, next);
      get("enableGoogleTerrain").disabled = false;
      scene.add(next.group);
      next.group.children[0].receiveShadow = true;
      get("siteLat").value = site.latitude.toFixed(5);
      get("siteLon").value = site.longitude.toFixed(5);
      get("earthLink").href = "https://earth.google.com/web/search/" + encodeURIComponent(site.latitude.toFixed(5) + "," + site.longitude.toFixed(5));
      get("earthLink").hidden = false;
      get("siteStatus").textContent = `Launch elevation ${next.elevation.toFixed(0)} m \xB7 USGS 3DEP` + (next.aerial ? " \xB7 USGS aerial imagery" : " \xB7 Aerial imagery unavailable") + (next.trees ? " \xB7 Trees estimated from Annual NLCD forest cover" : "");
      if (weatherEnabled.checked) weather.setSite(site);
      helm.setSite(site);
      home.y = supportHeight(0, 0);
      get("reset").disabled = false;
      get("reset").click();
    } catch (error) {
      if (request.signal.aborted) return;
      get("siteStatus").textContent = terrain ? "Terrain unavailable for those coordinates. The previous site is still active." : "Terrain could not be loaded. Retry these coordinates or choose another US location.";
      if (!terrain) phase.textContent = "Waiting for Earth terrain";
    }
  }
  get("siteForm").addEventListener("submit", (event) => {
    event.preventDefault();
    if (!grounded()) return;
    loadSite({ latitude: get("siteLat").valueAsNumber, longitude: get("siteLon").valueAsNumber });
  });
  get("localSite").addEventListener("click", () => {
    if (!grounded()) return;
    if (!navigator.geolocation) {
      get("siteStatus").textContent = "Location is unavailable. Enter latitude and longitude instead.";
      return;
    }
    get("siteStatus").textContent = "Waiting for location permission\u2026";
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (grounded()) loadSite({ latitude: coords.latitude, longitude: coords.longitude });
    }, () => {
      get("siteStatus").textContent = "Location is unavailable. Enter latitude and longitude instead.";
    }, { timeout: 12e3, maximumAge: 6e4 });
  });
  const vehicle = new THREE.Group();
  vehicle.scale.set(craftScale * hullLengthScale, craftScale, craftScale);
  scene.add(vehicle);
  const { ship, setUnderway, updateLandingGear, setPaint, boarding: boardingGear } = createAluminumSaucer({ animateBoarding: true });
  bindSaucerPaint(get("saucerPaint"), setPaint);
  vehicle.add(ship);
  ship.traverse((part) => {
    if (part.isMesh && !part.isInstancedMesh) part.castShadow = true;
  });
  const wheelContact = new THREE.Vector3();
  function wheelGround(x, z) {
    vehicle.localToWorld(wheelContact.set(x, -wheelClearance, z));
    const ground = groundHeight(wheelContact.x, wheelContact.z);
    return -wheelClearance + (ground - wheelContact.y) / (up.y * craftScale);
  }
  function drawLandingGear(dt) {
    if (!terrain) return;
    const landing = state === "return" ? approach : velocity.y < -0.5 && position.y - supportHeight(position.x, position.z) < 22;
    const onWheels = grounded() || driving();
    updateLandingGear(
      onWheels || landing,
      grounded() ? Infinity : dt,
      onWheels ? wheelGround : void 0,
      driving() ? velocity.length() / craftScale : 0
    );
    boardingGear.update(dt, grounded() ? wheelGround : void 0);
    cabin.getObjectByName("Interior boarding hatch cover").visible = !stairs.visible;
  }
  const stairs = boardingGear.stairs;
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const pilotEye = V(0.34, 0.9, -0.31);
  const pilotYaw = 0.23;
  const pilotPitch = -0.28;
  let lastPitchInput = 0;
  let cabinYaw = pilotYaw;
  let cabinPitch = pilotPitch;
  const orbitTarget = V(-0.035 / craftScale, 0.37, 0);
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let orbitYaw = -0.3;
  let orbitPitch = 0.3;
  let boarding;
  let flightOrbit = false;
  const grounded = () => state === "parked" || state === "touchdown";
  const driving = () => state === "drive";
  const manualControl = () => state === "manual" || driving();
  const canOrbit = () => !cockpit && (grounded() || flightOrbit);
  function orbit(yaw, pitch) {
    orbitYaw += yaw;
    orbitPitch = clamp(orbitPitch + pitch, 0.12, 1.32);
  }
  function aimAtPointer(event) {
    const bounds = canvas.getBoundingClientRect();
    pointer.set(
      (event.clientX - bounds.left) / bounds.width * 2 - 1,
      1 - (event.clientY - bounds.top) / bounds.height * 2
    );
    ray.setFromCamera(pointer, camera);
  }
  function hitStairs(event) {
    aimAtPointer(event);
    if (!stairs.visible) return false;
    const hit = ray.intersectObject(ship, true).find(({ object }) => {
      for (let parent2 = object; parent2; parent2 = parent2.parent) if (!parent2.visible) return false;
      return true;
    });
    return boardingGear.contains(hit == null ? void 0 : hit.object);
  }
  const { cockpit: cabin, display, controls, needles, helmDisplays } = createSaucerCockpit({ boardingAccess: true });
  cabin.visible = false;
  vehicle.add(cabin);
  const helmButton = get("helmToggle");
  const helmPanel = get("helmPanel");
  const helm = createHelm({
    renderer,
    scene,
    vehicle,
    ship,
    cabin,
    position,
    velocity,
    heading,
    groundHeight,
    canvas,
    panel: helmPanel,
    getTime: daylight.instant,
    flightScreen: get("helmFlightScreen"),
    navScreen: get("helmNavScreen"),
    zoom: get("helmZoom"),
    scaleLabel: get("navScale"),
    onOpen(open) {
      helmButton.setAttribute("aria-expanded", String(open));
    }
  });
  helmDisplays.flight.material.map = helm.flightFeed.texture;
  helmDisplays.navigation.material.map = helm.navFeed.texture;
  for (const display2 of Object.values(helmDisplays)) display2.material.color.set(16777215);
  helmButton.onclick = () => helm.open(helmPanel.hidden);
  get("helmClose").onclick = () => {
    helm.open(false);
    helmButton.focus();
  };
  get("navZoomIn").onclick = () => helm.step(-1);
  get("navZoomOut").onclick = () => helm.step(1);
  get("navLocal").onclick = () => helm.setZoom(0);
  function plotLocalCourse(target) {
    helm.setCourse(target);
    const params = courseParams(target);
    params.set("v", "312");
    if (activeSite) {
      params.set("fromLat", activeSite.latitude);
      params.set("fromLon", activeSite.longitude);
    }
    const link = get("courseEngage");
    link.href = "./saucer-world.html?" + params;
    link.hidden = false;
    get("courseStatus").textContent = "Course plotted \xB7 " + target.name;
    cues == null ? void 0 : cues.play("course");
  }
  createCoursePicker({
    form: get("navCourse"),
    type: get("courseType"),
    destination: get("courseDestination"),
    query: get("courseQuery"),
    coordinateBox: get("courseCoordinates"),
    latitude: get("courseLatitude"),
    longitude: get("courseLongitude"),
    status: get("courseStatus"),
    onCourse: plotLocalCourse
  });
  const flightActions = {
    openHelm: { enabled: () => cockpit, run: () => helm.open(true) },
    blastoff: { enabled: () => !get("takeoff").disabled, run: () => get("takeoff").click() },
    lowerThrust: { enabled: () => manualControl() && thrust > 0, run: () => setThrottle(thrust - 10) },
    raiseThrust: { enabled: () => manualControl() && thrust < 100, run: () => setThrottle(thrust + 10) },
    brake: { enabled: manualControl, run: brake },
    return: { enabled: () => !get("return").disabled, run: () => get("return").click() }
  };
  const dashboardButtons = controls.children.filter((part) => part.userData.dashboardAction);
  for (const button of dashboardButtons) {
    const plate = document.createElement("canvas");
    plate.width = 192;
    plate.height = 96;
    const text = plate.getContext("2d");
    text.font = button.name.length === 1 ? "bold 72px system-ui" : "bold 40px system-ui";
    text.textAlign = "center";
    text.textBaseline = "middle";
    text.fillStyle = "#eff6fa";
    text.fillText(button.name, 96, 48, 176);
    const map = new THREE.CanvasTexture(plate);
    map.colorSpace = THREE.SRGBColorSpace;
    const label = new THREE.Mesh(
      new THREE.PlaneGeometry(0.077, 0.046),
      new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
    );
    label.rotation.y = -Math.PI / 2;
    label.position.x = -95e-4;
    button.add(label);
    button.userData.activeColor = button.material.color.clone();
  }
  function hitDashboard(event) {
    var _a, _b;
    aimAtPointer(event);
    const first = (_a = ray.intersectObject(cabin, true).find((hit) => hit.object.material.visible)) == null ? void 0 : _a.object;
    return flightActions[(first == null ? void 0 : first.userData.dashboardAction) || ((_b = first == null ? void 0 : first.parent) == null ? void 0 : _b.userData.dashboardAction)];
  }
  const instruments = document.createElement("canvas");
  instruments.width = 1040;
  instruments.height = 144;
  const ink = instruments.getContext("2d");
  const displayTexture = new THREE.CanvasTexture(instruments);
  displayTexture.colorSpace = THREE.SRGBColorSpace;
  display.material.map = displayTexture;
  display.material.color.set(16777215);
  display.material.toneMapped = false;
  function drawDashboard(altitude, speed) {
    ink.fillStyle = "#09141f";
    ink.fillRect(0, 0, instruments.width, instruments.height);
    const bearing = Math.round(THREE.MathUtils.euclideanModulo(
      THREE.MathUtils.radToDeg(Math.atan2(heading.x, -heading.z)),
      360
    )) % 360;
    for (const [index, label, value] of [
      [0, "ALT AGL", altitude],
      [1, "SPEED", speed],
      [2, "HEADING", String(bearing).padStart(3, "0") + "\xB0"],
      [3, "THROTTLE", throttle.value + "%"]
    ]) {
      const x = 18 + index * 260;
      ink.fillStyle = "#a4bdca";
      ink.font = "bold 27px monospace";
      ink.fillText(label, x, 43);
      ink.fillStyle = "#b3efff";
      ink.font = "bold 40px monospace";
      ink.fillText(value, x, 102, 225);
    }
    needles.speed.rotation.z = Math.PI * (0.75 - 1.5 * clamp(velocity.length() / 90, 0, 1));
    needles.throttle.rotation.z = Math.PI * (0.75 - 1.5 * thrust / 100);
    for (const button of dashboardButtons) {
      const enabled = flightActions[button.userData.dashboardAction].enabled();
      button.material.color.copy(button.userData.activeColor).multiplyScalar(enabled ? 1 : 0.33);
    }
    displayTexture.needsUpdate = true;
  }
  function syncOrbitControl() {
    get("orbit").hidden = grounded() || cockpit;
    get("orbit").setAttribute("aria-pressed", String(flightOrbit));
  }
  get("orbit").onclick = () => {
    flightOrbit = !flightOrbit;
    syncOrbitControl();
  };
  function flightState(next) {
    state = next;
    const mode = grounded() ? "parked" : driving() ? "drive" : state === "return" ? "course" : "air";
    if (mode !== cueMode) {
      voiceExpires = 0;
      if (cueMode) cues == null ? void 0 : cues.play(mode);
      cueMode = mode;
    }
    if (grounded()) flightOrbit = false;
    syncOrbitControl();
    setUnderway(!grounded());
    phase.textContent = cockpit && grounded() ? "In the cockpit" : {
      parked: "Landed at launch site",
      drive: "Driving",
      manual: "Manual flight",
      return: "Returning to launch site",
      touchdown: "Landed away from the launch site"
    }[state];
    get("takeoff").disabled = !terrain || !grounded() || !!boarding;
    get("board").disabled = !terrain || !grounded() || cockpit || !!boarding;
    if (cockpit) get("cockpit").textContent = grounded() ? "Exterior view" : "Chase view";
    get("return").disabled = state !== "manual";
    get("drive").textContent = driving() ? "Park" : "Drive";
    get("drive").disabled = !terrain || !grounded() && !driving() || !!boarding;
    get("drive").setAttribute("aria-pressed", String(driving()));
    get("steeringHelp").textContent = driving() ? "Follow the roads in the aerial imagery. Use the arrows to steer and adjust throttle, or Space to brake." : "";
    for (const button of steering) {
      const action = button.dataset.steer;
      const label = (driving() ? { left: "Turn left", right: "Turn right", up: "Increase throttle", down: "Decrease throttle", brake: "Brake" } : { left: "Yaw left", right: "Yaw right", up: "Pitch up", down: "Pitch down", brake: "Brake" })[action];
      button.setAttribute("aria-label", label);
      const caption = button.querySelector(".pilot-action-label");
      if (caption) caption.textContent = label;
      button.disabled = !manualControl();
    }
    get("siteLoad").disabled = !grounded() || !!boarding;
    get("localSite").disabled = !grounded() || !!boarding;
    throttle.disabled = !manualControl();
    touch.clear();
  }
  function setThrottle(value) {
    thrust = clamp(value, 0, 100);
    throttle.value = Math.round(thrust);
    get("power").value = throttle.value + "%";
  }
  function centerCockpitView() {
    cabinYaw = pilotYaw;
    cabinPitch = pilotPitch;
  }
  get("centerCockpit").onclick = centerCockpitView;
  get("takeoff").onclick = () => {
    normal.copy(landingNormal);
    heading.addScaledVector(normal, -heading.dot(normal)).normalize();
    heading.addScaledVector(normal, 0.47).normalize();
    velocity.copy(heading).setY(0).normalize().multiplyScalar(18);
    velocity.y = 7;
    lastPitchInput = performance.now();
    position.addScaledVector(normal, 0.15);
    setThrottle(68);
    flightState("manual");
  };
  get("drive").onclick = () => {
    velocity.set(0, 0, 0);
    heading.setY(0).normalize();
    setThrottle(0);
    flightState(driving() ? Math.hypot(position.x, position.z) < 2 ? "parked" : "touchdown" : "drive");
    if (driving()) canvas.focus({ preventScroll: true });
  };
  get("return").onclick = () => {
    approach = false;
    setThrottle(0);
    flightState("return");
  };
  get("reset").onclick = () => {
    if (boarding) {
      boarding = null;
      setCockpit(false);
    }
    position.copy(home);
    heading.copy(launchHeading);
    velocity.set(0, 0, 0);
    setThrottle(0);
    flightState("parked");
  };
  function cockpitFieldOfView() {
    const horizontal = THREE.MathUtils.degToRad(29);
    return Math.max(74, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(horizontal) / camera.aspect)));
  }
  let cameraView = "auto";
  function setCockpit(inside) {
    cockpit = inside;
    if (inside && (cameraView === "auto" || cameraView === "follow")) cameraView = "cockpit";
    get("cameraView").value = inside ? cameraView === "auto" ? "cockpit" : cameraView : cameraView === "follow" ? "follow" : "auto";
    camera.fov = inside ? cockpitFieldOfView() : 56;
    camera.updateProjectionMatrix();
    const button = get("cockpit");
    button.setAttribute("aria-pressed", String(inside));
    button.textContent = inside ? grounded() ? "Exterior view" : "Chase view" : "Cockpit view";
    button.disabled = false;
    ship.visible = !inside;
    cabin.visible = inside;
    get("centerCockpit").hidden = !inside;
    helmButton.hidden = !inside;
    if (!inside) helm.open(false);
    if (inside) centerCockpitView();
    syncOrbitControl();
    get("board").disabled = !terrain || !grounded() || inside;
    if (grounded()) phase.textContent = inside ? "In the cockpit" : state === "parked" ? "Landed at launch site" : "Landed away from the launch site";
  }
  function board() {
    if (!terrain || !grounded() || cockpit || boarding) return;
    if (reduceMotion.matches) {
      setCockpit(true);
      return;
    }
    const start = vehicle.worldToLocal(camera.position.clone());
    const { sill, toe } = boardingGear;
    boarding = {
      elapsed: 0,
      path: new THREE.CatmullRomCurve3([
        start,
        V(toe.x, toe.y + 0.42, toe.z - 0.34),
        V(sill.x, sill.y + 0.33, sill.z - 0.24),
        V(sill.x, sill.y + 0.42, sill.z),
        V(-0.36, 0.77, -0.38),
        pilotEye.clone()
      ]),
      targets: new THREE.CatmullRomCurve3([
        orbitTarget.clone(),
        V(sill.x, sill.y + 0.1, sill.z),
        V(sill.x, 0.3, sill.z + 0.1),
        V(0.1, 0.75, 0),
        V(0.65, 0.8, -0.31),
        pilotEye.clone().add(V(1, pilotPitch, pilotYaw))
      ])
    };
    phase.textContent = "Boarding saucer\u2026";
    get("takeoff").disabled = true;
    get("board").disabled = true;
    get("cockpit").disabled = true;
    get("siteLoad").disabled = true;
    get("localSite").disabled = true;
    canvas.style.cursor = "";
  }
  get("board").onclick = board;
  get("cockpit").onclick = () => {
    cameraView = cockpit ? "auto" : "cockpit";
    setCockpit(!cockpit);
  };
  const chooseCamera = bindCameraViews(get("cameraView"), projectionRoute.get("projection"), (view) => {
    cameraView = view;
    setCockpit(view !== "follow");
  });
  get("cameraView").addEventListener("change", (event) => {
    if (event.currentTarget.value === "auto") {
      cameraView = "auto";
      setCockpit(false);
    }
  });
  if (projectionMode) {
    window.addEventListener("message", (event) => {
      var _a;
      if (event.source === parent && event.origin === location.origin) chooseCamera((_a = event.data) == null ? void 0 : _a.camera);
    });
    parent.postMessage({ flightCameraReady: true }, location.origin);
  }
  throttle.oninput = () => setThrottle(Number(throttle.value));
  get("cockpit").disabled = false;
  setThrottle(0);
  const route = new URLSearchParams(location.search);
  const requestedSite = {
    latitude: parseFloat(route.get("fromLat")),
    longitude: parseFloat(route.get("fromLon"))
  };
  const initialSite = Math.abs(requestedSite.latitude) <= 80 && Math.abs(requestedSite.longitude) <= 180 ? requestedSite : defaultSite;
  get("flightMode").value = "local";
  get("flightMode").onchange = (event) => transferToWorld(event.currentTarget.value);
  function transferToWorld(mode) {
    if (mode === "local") return;
    const site = activeSite ?? initialSite;
    const latitude = site.latitude - THREE.MathUtils.radToDeg(position.z / planetRadius);
    const longitude = site.longitude + THREE.MathUtils.radToDeg(position.x / (planetRadius * Math.cos(THREE.MathUtils.degToRad(site.latitude))));
    const params = new URLSearchParams({
      v: 285,
      mode,
      fromLat: latitude.toFixed(6),
      fromLon: longitude.toFixed(6),
      bearing: THREE.MathUtils.radToDeg(Math.atan2(heading.x, -heading.z)).toFixed(2)
    });
    if (terrain && !grounded()) {
      if (driving()) params.set("driving", "1");
      else {
        params.set("msl", (terrain.elevation + position.y).toFixed(1));
        params.set("vertical", velocity.y.toFixed(1));
      }
      params.set("speed", Math.hypot(velocity.x, velocity.z).toFixed(1));
      params.set("power", thrust.toFixed(0));
    }
    location.replace("./saucer-world.html?" + params);
  }
  loadSite(initialSite).then(() => {
    const bearing = parseFloat(route.get("bearing"));
    if (Number.isFinite(bearing) && activeSite === initialSite && grounded()) {
      const angle = THREE.MathUtils.degToRad(bearing % 360);
      heading.set(Math.sin(angle), 0, -Math.cos(angle));
    }
  });
  let remoteFlight, loadingProjectionSite;
  const publishFlight = syncProjection("local", projectionMode ? (snapshot) => {
    remoteFlight = snapshot;
    const site = snapshot.site;
    if (site.latitude === (activeSite == null ? void 0 : activeSite.latitude) && site.longitude === (activeSite == null ? void 0 : activeSite.longitude)) return;
    const key = site.latitude + "," + site.longitude;
    if (loadingProjectionSite === key) return;
    loadingProjectionSite = key;
    loadSite(site);
  } : null);
  function applyProjectedFlight() {
    if (!remoteFlight || !activeSite || remoteFlight.site.latitude !== activeSite.latitude || remoteFlight.site.longitude !== activeSite.longitude) return;
    position.fromArray(remoteFlight.position);
    velocity.fromArray(remoteFlight.velocity);
    heading.fromArray(remoteFlight.heading);
    if (state !== remoteFlight.state) flightState(remoteFlight.state);
    if (thrust !== remoteFlight.thrust) setThrottle(remoteFlight.thrust);
  }
  function steer(yaw, pitch) {
    normal.copy(landingNormal);
    heading.applyAxisAngle(normal, yaw);
    right.crossVectors(heading, normal).normalize();
    const angle = Math.asin(clamp(heading.dot(normal), -1, 1));
    if (pitch) lastPitchInput = performance.now();
    heading.applyAxisAngle(right, clamp(angle + pitch, -0.59, 0.59) - angle).normalize();
  }
  function brake() {
    if (driving()) setThrottle(0);
    velocity.multiplyScalar(0.72);
    cues == null ? void 0 : cues.play("brake");
  }
  function held(action) {
    return keys.has(action) || [...touch.values()].includes(action) || spokenManeuver === action && performance.now() < voiceExpires;
  }
  window.addEventListener("keydown", (event) => {
    const action = keyActions.get(event.code);
    if (!action || event.target.matches("input, select, textarea") || event.code === "Space" && event.target.closest("button")) return;
    event.preventDefault();
    keys.add(action);
  });
  window.addEventListener("keyup", (event) => keys.delete(keyActions.get(event.code)));
  window.addEventListener("blur", () => {
    keys.clear();
    touch.clear();
  });
  for (const button of steering) {
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      touch.set(event.pointerId, button.dataset.steer);
      if (button.dataset.steer === "brake" && manualControl()) brake();
    });
    button.addEventListener("lostpointercapture", (event) => touch.delete(event.pointerId));
    button.addEventListener("click", (event) => {
      if (event.detail !== 0 || !manualControl()) return;
      const action = button.dataset.steer;
      if (action === "brake") brake();
      else if (driving()) {
        if (action === "up" || action === "down") setThrottle(thrust + (action === "up" ? 10 : -10));
        else heading.applyAxisAngle(landingNormal, action === "left" ? 0.12 : -0.12);
      } else steer(
        0.12 * (Number(action === "left") - Number(action === "right")),
        0.12 * (Number(action === "up") - Number(action === "down"))
      );
    });
  }
  let drag;
  canvas.addEventListener("pointerdown", (event) => {
    if (boarding || drag || event.button !== 0 || state !== "manual" && !cockpit && !canOrbit()) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  });
  canvas.addEventListener("pointermove", (event) => {
    var _a;
    if (!drag) {
      const canClick = !boarding && (cockpit ? (_a = hitDashboard(event)) == null ? void 0 : _a.enabled() : grounded() && hitStairs(event));
      canvas.style.cursor = canClick ? "pointer" : !boarding && (cockpit || canOrbit()) ? "grab" : "";
      return;
    }
    if (drag.id !== event.pointerId || boarding) return;
    const dx = drag.x - event.clientX;
    const dy = drag.y - event.clientY;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    drag.moved = true;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (cockpit) lookAround(dx * 7e-3, dy * 7e-3);
    else if (canOrbit()) orbit(dx * 9e-3, dy * 9e-3);
    else if (state === "manual") steer(dx * 5e-3, dy * 5e-3);
  });
  canvas.addEventListener("pointerup", (event) => {
    if ((drag == null ? void 0 : drag.id) !== event.pointerId) return;
    const tap = !drag.moved && Math.hypot(drag.x - event.clientX, drag.y - event.clientY) < 6;
    drag = null;
    if (!tap) return;
    if (cockpit) {
      const action = hitDashboard(event);
      if (action == null ? void 0 : action.enabled()) action.run();
    } else if (grounded() && hitStairs(event)) {
      board();
    }
  });
  canvas.addEventListener("lostpointercapture", (event) => {
    if ((drag == null ? void 0 : drag.id) === event.pointerId) drag = null;
  });
  function lookAround(yaw, pitch) {
    cabinYaw += yaw;
    cabinPitch = clamp(cabinPitch + pitch, -1.12, 1.12);
  }
  function updateFlight(dt) {
    normal.copy(landingNormal);
    if (driving()) {
      const braking = held("brake");
      const throttleInput = Number(held("up") || held("thrust")) - Number(held("down") || held("reduce"));
      if (braking) setThrottle(0);
      else if (throttleInput) setThrottle(thrust + throttleInput * dt * 65);
      const speed = THREE.MathUtils.lerp(
        velocity.length(),
        16 * thrust / 100,
        1 - Math.exp(-(braking ? 7 : 1.7) * dt)
      );
      const turn = Number(held("left")) - Number(held("right"));
      heading.applyAxisAngle(landingNormal, turn * dt * Math.min(speed / 2, 1) * 0.82);
      velocity.copy(heading).multiplyScalar(speed);
      position.addScaledVector(velocity, dt);
      const range = Math.hypot(position.x, position.z);
      if (range > horizontalLimit) {
        transferToWorld("earth");
        return;
      }
      position.y = supportHeight(position.x, position.z);
    } else if (state === "manual") {
      steer(
        dt * 1.15 * (Number(held("left")) - Number(held("right"))),
        dt * 1.15 * (Number(held("up")) - Number(held("down")))
      );
      const thrustChange = Number(held("thrust")) - Number(held("reduce"));
      if (thrustChange) setThrottle(thrust + thrustChange * dt * 90);
      if (performance.now() - lastPitchInput > 650) {
        heading.y *= Math.exp(-1.9 * dt);
        heading.normalize();
      }
      const speed = Math.hypot(velocity.x, velocity.z);
      const liftLoss = Math.max(0, 13 - speed) * 0.48;
      const climb = heading.y * Math.max(13, speed) - liftLoss;
      velocity.y = THREE.MathUtils.lerp(velocity.y, climb, 1 - Math.exp(-2.3 * dt));
      velocity.x += dt * (heading.x * 36 * thrust / 100 - 0.2 * velocity.x);
      velocity.z += dt * (heading.z * 36 * thrust / 100 - 0.2 * velocity.z);
      if (held("brake")) velocity.multiplyScalar(Math.exp(-3 * dt));
      velocity.clampLength(0, 90);
      position.addScaledVector(velocity, dt);
      const range = Math.hypot(position.x, position.z);
      if (range > horizontalLimit || position.y - home.y > 3e3) {
        transferToWorld("earth");
        return;
      }
      const surface = supportHeight(position.x, position.z);
      if (position.y <= surface) {
        position.y = surface;
        velocity.set(0, 0, 0);
        heading.y = 0;
        heading.normalize();
        setThrottle(0);
        flightState(Math.hypot(position.x, position.z) < 2 ? "parked" : "touchdown");
      }
    } else if (state === "return") {
      const remaining = Math.hypot(position.x, position.z);
      if (!approach && remaining < 2 && Math.hypot(velocity.x, velocity.z) < 3) approach = true;
      if (approach) {
        desired.copy(home);
      } else {
        let highest = Math.max(groundHeight(0, 0), groundHeight(position.x, position.z));
        for (let fraction = 0.1; fraction < 1; fraction += 0.1) {
          highest = Math.max(highest, groundHeight(position.x * fraction, position.z * fraction));
        }
        const safe = highest + landingClearance + 30;
        desired.set(position.y < safe - 3 ? position.x : 0, safe, position.y < safe - 3 ? position.z : 0);
      }
      targetVelocity.subVectors(desired, position).multiplyScalar(1.8).clampLength(0, approach ? 8 : 48);
      velocity.lerp(targetVelocity, 1 - Math.exp(-4 * dt));
      position.addScaledVector(velocity, dt);
      position.y = Math.max(position.y, supportHeight(position.x, position.z));
      look.set(velocity.x, 0, velocity.z);
      if (look.lengthSq() > 9) heading.lerp(look.normalize(), 1 - Math.exp(-3 * dt)).normalize();
      if (approach && position.distanceTo(home) < 0.35) get("reset").click();
    }
  }
  function drawVehicle(dt) {
    vehicle.visible = !!terrain;
    normal.copy(landingNormal);
    right.crossVectors(heading, normal).normalize();
    up.crossVectors(right, heading).normalize();
    vehicle.position.copy(position);
    vehicle.quaternion.setFromRotationMatrix(orientation.makeBasis(heading, up, right));
    camera.up.copy(up);
    if (boarding) {
      boarding.elapsed += dt;
      const progress = Math.min(boarding.elapsed / 2.5, 1);
      camera.fov = THREE.MathUtils.lerp(56, cockpitFieldOfView(), THREE.MathUtils.smoothstep(progress, 0.55, 1));
      camera.updateProjectionMatrix();
      boarding.path.getPoint(progress, camera.position);
      boarding.targets.getPoint(progress, look);
      ship.visible = progress < 0.6;
      cabin.visible = !ship.visible;
      vehicle.localToWorld(camera.position);
      vehicle.localToWorld(look);
      if (progress === 1) {
        boarding = null;
        cameraView = "cockpit";
        setCockpit(true);
        flightState(state);
      }
    } else if (cockpit && ["front", "port", "starboard"].includes(cameraView)) {
      setWindowCamera(camera, vehicle, cameraView, look);
    } else if (cockpit) {
      camera.position.copy(pilotEye);
      vehicle.localToWorld(camera.position);
      if (grounded()) lookAround(
        dt * (Number(held("left")) - Number(held("right"))),
        dt * (Number(held("up")) - Number(held("down")))
      );
      const horizontal = Math.cos(cabinPitch);
      look.copy(pilotEye).add(V(
        horizontal * Math.cos(cabinYaw),
        Math.sin(cabinPitch),
        horizontal * Math.sin(cabinYaw)
      ));
      vehicle.localToWorld(look);
    } else if (cameraView !== "follow" && canOrbit()) {
      if (grounded()) orbit(
        dt * (Number(held("left")) - Number(held("right"))),
        dt * (Number(held("up")) - Number(held("down")))
      );
      const distance = 41 * Math.max(1, 0.86 / camera.aspect);
      const horizontal = distance * Math.cos(orbitPitch);
      look.copy(orbitTarget);
      vehicle.localToWorld(look);
      camera.position.copy(look).addScaledVector(heading, -horizontal * Math.cos(orbitYaw)).addScaledVector(right, horizontal * Math.sin(orbitYaw)).addScaledVector(up, distance * Math.sin(orbitPitch));
    } else {
      const distance = Math.max(1, 0.86 / camera.aspect);
      camera.position.copy(position).addScaledVector(heading, -37 * distance).addScaledVector(up, 15 * distance).addScaledVector(right, -3);
      look.copy(position).addScaledVector(heading, -1.3);
    }
    if (terrain) {
      const clearance = cockpit || boarding ? camera.near * 2 : 1.4;
      const lift = groundHeight(camera.position.x, camera.position.z) + clearance - camera.position.y;
      if (lift > 0) {
        camera.position.y += lift;
        if (cockpit || boarding) look.y += lift;
      }
    }
    camera.lookAt(look);
    drawLandingGear(dt);
  }
  function resize() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    if (cockpit) camera.fov = cockpitFieldOfView();
    camera.updateProjectionMatrix();
  }
  function runLocalVoiceCommand(command) {
    if (!command) {
      cues.play("reject");
      return "Command not recognized.";
    }
    const { action, value, destination } = command;
    const controls2 = {
      launch: ["takeoff", true, "Blastoff."],
      drive: ["drive", !driving(), "Drive mode."],
      park: ["drive", driving(), "Parked."]
    };
    let reply;
    if (controls2[action]) {
      const [id, allowed, message] = controls2[action];
      if (allowed && !get(id).disabled) {
        get(id).click();
        reply = message;
      }
    } else if (["left", "right", "up", "down"].includes(action) && manualControl() && (!driving() || action === "left" || action === "right")) {
      spokenManeuver = action;
      voiceExpires = performance.now() + 650;
      reply = { left: "Turning left.", right: "Turning right.", up: "Climbing.", down: "Descending." }[action];
    } else if ((action === "brake" || action === "cut") && manualControl()) {
      setThrottle(0);
      brake();
      voiceExpires = 0;
      reply = driving() ? "Brake applied." : "Thrust cut.";
    } else if (["power", "more", "less"].includes(action) && manualControl()) {
      setThrottle(action === "power" ? value : thrust + (action === "more" ? 10 : -10));
      reply = "Throttle " + get("power").value + ".";
    } else if ((action === "cockpit" || action === "follow") && !get("cockpit").disabled) {
      chooseCamera(action);
      reply = action === "cockpit" ? "Cockpit view." : "Exterior view.";
    } else if (action === "map" || action === "hideMap") {
      helm.open(action === "map");
      reply = action === "map" ? "Helm map opened." : "Helm map closed.";
    } else if (action === "plotCourse") {
      const target = findNamedDestination(destination, normalizeSpeech);
      if (target) {
        plotLocalCourse(target);
        helm.open(true);
        reply = "Course plotted for " + target.name + ".";
      } else reply = "Destination not found.";
    } else if (action === "cancelCourse") {
      helm.setCourse(null);
      get("courseEngage").hidden = true;
      get("courseStatus").textContent = "Course cleared.";
      reply = "Course cleared.";
    }
    cues.play(!reply || reply === "Destination not found." ? "reject" : "accept");
    return reply ?? "Command unavailable in Local Flight & Roads.";
  }
  if (!projectionMode) {
    const cancelVoice = bindPilotVoice({
      button: get("pilotListen"),
      status: get("pilotVoiceStatus"),
      onActivity: cues.setListening,
      onCommand: runLocalVoiceCommand
    });
    const voiceControls = get("voiceControls");
    voiceControls.addEventListener("toggle", () => {
      if (!voiceControls.open) cancelVoice == null ? void 0 : cancelVoice();
    });
    window.addEventListener("blur", () => {
      voiceExpires = 0;
    });
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  let previous = performance.now();
  let nextReadout = 0;
  renderer.setAnimationLoop((now) => {
    if (projectionMode && now - previous < 31) return;
    const dt = clamp((now - previous) / 1e3, 0, 0.04);
    previous = now;
    if (projectionMode) applyProjectedFlight();
    else {
      updateFlight(dt);
      if (activeSite) publishFlight(now, () => ({
        site: activeSite,
        position: position.toArray(),
        velocity: velocity.toArray(),
        heading: heading.toArray(),
        state,
        thrust
      }));
    }
    drawVehicle(dt);
    if (activeSite) daylight.update(now, activeSite.latitude, activeSite.longitude, position, atmosphere);
    weather.update(dt, camera.position, position);
    googleTerrain == null ? void 0 : googleTerrain.update(now);
    helm.renderFeeds(now, cockpit && cameraView === "cockpit");
    const cabinThroughHatch = !cabin.visible && ship.visible && stairs.visible;
    if (cabinThroughHatch) {
      cabin.scale.setScalar(0.993);
      cabin.visible = true;
    }
    renderer.render(scene, camera);
    if (cabinThroughHatch) {
      cabin.scale.setScalar(1);
      cabin.visible = false;
    }
    helm.drawOverlay();
    if (now >= nextReadout) {
      const altitude = Math.max(0, position.y - supportHeight(position.x, position.z)).toFixed(1) + " m";
      const speed = velocity.length().toFixed(1) + " m/s";
      get("altitude").textContent = altitude;
      get("speed").textContent = speed;
      if (cabin.visible) drawDashboard(altitude, speed);
      get("range").textContent = Math.hypot(position.x, position.z).toFixed(0) + " m";
      nextReadout = now + 100;
    }
  });
}
