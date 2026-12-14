import * as THREE from '../vendor/three.module.js';
import { setWindowCamera } from '../saucer-projection.js?v=280';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { createHerd } from './jurassic-herd.js';
import { canyonWater } from './canyon-water.js';
import { createJurassicLandscape, floodplainBounds, floodplainHeight, floodplainPalette } from './jurassic-landscape.js';
import { beltStudy, chicxulubStudy, createChicxulub, impactSiteReference } from './chicxulub.js?v=3';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const geology = 'https://www.nps.gov/grca/learn/nature/grca-geology.htm';
const fossils = 'https://pubs.usgs.gov/pp/0451/report.pdf#page=61';
const riggsTrail = 'https://museumsofwesternco.org/dinosaur-trail-hikes/';
// Public Riggs Hill locality near Grand Junction, Colorado (39.076° N, 108.648° W).
// USGS 3DEP and USGS Imagery Only, 9 km square in local metres. Historic terrain is illustrative.
const riggsArrival = .54, riggsRewind = .61, riggsWidth = 9000, riggsPoints = 385;
const impactApproach = .85, impactRewind = .88, beltStart = .935;
const approachProgress = progress => (progress - impactApproach) / (impactRewind - impactApproach);
const rewindProgress = progress => (progress - impactRewind) / (beltStart - impactRewind);
const chapterList = [
  { id: 'present', title: 'Grand Canyon today', progress: 0 },
  { id: 'incision', title: 'Colorado River incision', progress: .215 },
  { id: 'plateau', title: 'Before the modern canyon', progress: .51 },
  { id: 'riggs-hill', title: 'Riggs Hill fossil site', progress: riggsArrival },
  { id: 'jurassic', title: 'Riggs Hill · Late Jurassic', progress: .69 },
  { id: 'impact-approach', title: 'Flight to Chicxulub', progress: impactApproach },
  { id: 'impact', title: 'Chicxulub impact rewind', progress: impactRewind },
  { id: 'belt', title: 'Follow to the outer asteroid belt', progress: .935 }
];
const width = 18000, points = 769;
const url = name => new URL('./assets/earth-time/' + name, import.meta.url);
const material = (color, rest = {}) => new THREE.MeshStandardMaterial({ color, roughness: .87, ...rest });
const hash = n => ((Math.sin(n * 16.389 + .171) * 43758.5453) % 1 + 1) % 1;

const fieldSite = V(0, 2180, 0);
const fieldApproach = .69;
const worldUp = V(0, 1, 0);
const hullAxis = V(1, 0, 0);

function canyonMaterial(erosion, alluvial, aerial) {
  const rock = material(0xffffff, { map: aerial });
  rock.onBeforeCompile = shader => {
    shader.uniforms.rewind = erosion;
    shader.uniforms.alluvial = alluvial;
    shader.vertexShader = `attribute float ancient; attribute vec2 riseSlope;
      uniform float rewind; varying vec3 rockPoint; varying float restoredHeight, slopeUp;\n` +
      shader.vertexShader.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
        vec2 slope = normal.xz / max(normal.y,.001) - riseSlope * rewind;
        objectNormal = normalize(vec3(slope.x,1.,slope.y));
        slopeUp = objectNormal.y;
      `).replace('#include <begin_vertex>', `#include <begin_vertex>
        restoredHeight = ancient * rewind;
        transformed.y += restoredHeight;
        rockPoint = transformed.xyz;
      `);
    shader.fragmentShader = `varying vec3 rockPoint;
      varying float restoredHeight, slopeUp;
      uniform float rewind, alluvial;
      ${floodplainPalette}

      // Smooth out frequencies smaller than one pixel as the camera approaches the rim.
      float weathering(vec2 position) {
        float footprint = max(length(dFdx(position)), length(dFdy(position)));
        return mix(field(position), .5, smoothstep(.5, 1.6, footprint));
      }

      vec3 exposedRock(float height, vec2 p) {
        float relief = weathering(p * .0017);
        float h = height + (relief - .5) * 31. + (weathering(p * .018) - .5) * 5.;
        float aa = max(8., fwidth(h) * 1.4);
        // Illustrative lithology palette. Heights guide the appearance of beds, rather
        // than assigning named formations to this reconstructed surface.
        vec3 beds = mix(vec3(.104,.063,.054), vec3(.215,.126,.095), smoothstep(970.-aa,970.+aa,h));
        beds = mix(beds, vec3(.322,.126,.072), smoothstep(1130.-aa,1130.+aa,h));
        beds = mix(beds, vec3(.345,.239,.158), smoothstep(1330.-aa,1330.+aa,h));
        beds = mix(beds, vec3(.286,.094,.052), smoothstep(1530.-aa,1530.+aa,h));
        beds = mix(beds, vec3(.421,.316,.219), smoothstep(1810.-aa,1810.+aa,h));
        beds = mix(beds, vec3(.385,.330,.252), smoothstep(1985.-aa,1985.+aa,h));
        vec2 seam = vec2(h * .064, relief * 2.6 + p.x * .0007);
        float laminations = weathering(seam);
        float fractures = weathering(vec2((p.x+p.y*.73)*.091, h*.010));
        float blocks = weathering(vec2(p.x*.045-p.y*.031, h*.047));
        return beds * (.55 + .45*laminations + .26*fractures + .20*blocks + .26*relief);
      }

      vec3 preCanyonSurface(vec2 p, float rockiness) {
        float broad = weathering(p*.0016 + 5.);
        float gravel = weathering(p*.032) * .62 + weathering(p*.14) * .38;
        float fans = weathering(vec2(p.x*.008 + 3.2*broad, p.y*.0036));
        vec3 soil = mix(vec3(.168,.100,.059), vec3(.333,.234,.151), smoothstep(.17,.82,.68*broad+.32*fans));
        vec3 scrub = vec3(.145,.166,.078) * (.80+.48*gravel);
        float patches = smoothstep(.38,.73, broad*.58+fans*.39) * (1.-rockiness);
        return mix(soil, scrub, patches * .78) * (.82 + .33*gravel);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      if (alluvial > .5 && abs(rockPoint.x) < ${floodplainBounds.x.toFixed(1)} && abs(rockPoint.z) < ${floodplainBounds.z.toFixed(1)}) discard;
      if (rewind > 0.) {
        vec2 p = rockPoint.xz;
        float rockiness = 1. - smoothstep(.49,.91,slopeUp);
        float remade = smoothstep(18.,320.,abs(restoredHeight));
        float exposure = smoothstep(.015,.31,rewind) * (.16 + .84*remade);
        vec3 strata = exposedRock(rockPoint.y,p);
        vec3 slope = mix(preCanyonSurface(p,rockiness), strata, .43+.57*rockiness);

        // Retain photographic texture on the rims. Suppress the baked shadows and
        // present-day detail only where the simulated terrain has substantially changed.
        const vec3 luminance = vec3(.2126,.7152,.0722);
        float aerialDetail = dot(diffuseColor.rgb,luminance);
        float aerialAverage = dot(texture2D(map,vMapUv,3.0).rgb,luminance);
        slope *= 1. + clamp((aerialDetail-aerialAverage)*.90,-.16,.20)*(1.-smoothstep(.53,.88,rewind));
        vec3 reconstructed = mix(diffuseColor.rgb, slope, exposure);
        float terrace = smoothstep(.56,.94,rewind) * (1. - rockiness * .72);
        reconstructed = mix(reconstructed, preCanyonSurface(p,rockiness), terrace);
        diffuseColor.rgb = mix(reconstructed, alluvium(p), smoothstep(.84,1.,rewind));
      }
    `);
  };
  return rock;
}

function makeLandscape(heights, aerial, points, width, datum = 0) {
  const group = new THREE.Group();
  const elevation = { value: 0 }, alluvial = { value: 0 };
  const geography = new THREE.PlaneGeometry(width, width, points - 1, points - 1).rotateX(-Math.PI / 2);
  const position = geography.attributes.position;
  const rise = new Float32Array(position.count);
  for (let row = 0; row < points; row++) for (let col = 0; col < points; col++) {
    const i = row * points + col;
    const y = heights[i] + datum;
    position.setY(i, y);
    rise[i] = fieldSite.y + floodplainHeight(position.getX(i), position.getZ(i)) - y;
  }
  const slopes = new Float32Array(position.count * 2);
  const step = width / (points - 1);
  for (let row = 0; row < points; row++) for (let col = 0; col < points; col++) {
    const left = Math.max(0, col - 1), right = Math.min(points - 1, col + 1);
    const north = Math.max(0, row - 1), south = Math.min(points - 1, row + 1);
    const i = (row * points + col) * 2;
    slopes[i] = (rise[row * points + right] - rise[row * points + left]) / ((right - left) * step);
    slopes[i + 1] = (rise[south * points + col] - rise[north * points + col]) / ((south - north) * step);
  }
  geography.setAttribute('ancient', new THREE.BufferAttribute(rise, 1));
  geography.setAttribute('riseSlope', new THREE.BufferAttribute(slopes, 2));
  geography.computeVertexNormals();
  const terrain = new THREE.Mesh(geography, canyonMaterial(elevation, alluvial, aerial));
  terrain.frustumCulled = false;
  group.add(terrain);
  return { group, rise, rewind(value, showFloodplain) {
    elevation.value = value;
    alluvial.value = showFloodplain ? 1 : 0;
  } };
}

async function loadElevation(name, points) {
  const response = await fetch(url(name));
  if (!response.ok) throw new Error('Elevation data unavailable for ' + name);
  const data = await response.arrayBuffer();
  if (data.byteLength !== points * points * 2) throw new Error('Incomplete elevation data for ' + name);
  return new Int16Array(data);
}

async function loadCreature(id) {
  const { scene } = await new GLTFLoader().loadAsync(url(id + '.glb').href);
  let mesh;
  scene.traverse(part => { if (!mesh && part.isMesh) mesh = part; });
  if (!mesh) throw new Error(id + ' model is missing its mesh.');
  return mesh;
}

export async function createEarthTime(ship, cabin) {
  const textures = new THREE.TextureLoader();
  const [heights, aerial, riggsHeights, riggsAerial, longneck, plateback, impact] = await Promise.all([
    loadElevation('grand-canyon.i16?v=2', points),
    textures.loadAsync(url('grand-canyon-aerial.webp').href),
    loadElevation('riggs-hill.i16', riggsPoints),
    textures.loadAsync(url('riggs-hill-aerial.webp').href),
    loadCreature('brachiosaurus'), loadCreature('stegosaurus'), createChicxulub()
  ]);
  for (const texture of [aerial, riggsAerial]) {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 8;
  }
  const terrain = makeLandscape(heights, aerial, points, width);
  const water = canyonWater(heights, terrain.rise, points, width);
  terrain.group.add(water.group);
  // Put the measured modern terrain at the same local origin as its Jurassic reconstruction.
  const riggs = makeLandscape(riggsHeights, riggsAerial, riggsPoints, riggsWidth, fieldSite.y - 2);
  const scene = new THREE.Scene();
  const encounterSky = new THREE.Color(0x6f9ab8);
  const day = new THREE.Color(0x9dbad0), ancient = new THREE.Color(0xa9bdc7);
  scene.background = day.clone();
  scene.fog = new THREE.FogExp2(day, .000065);
  const skyLight = new THREE.HemisphereLight(0xc9e1ef, 0x8d6f43, 2.2);
  scene.add(skyLight);
  const sun = new THREE.DirectionalLight(0xffdfb0, 3.0);
  sun.position.copy(fieldSite).add(V(-28, 45, 16));
  sun.target.position.copy(fieldSite);
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -40, right: 40, top: 37, bottom: -37, near: 1, far: 120 });
  sun.shadow.normalBias = .07;
  sun.shadow.bias = -.0002;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target, terrain.group, riggs.group);
  const farGround = new THREE.Mesh(new THREE.PlaneGeometry(180000, 180000).rotateX(-Math.PI / 2),
    material(0x9f805b));
  farGround.position.y = 520;
  terrain.group.add(farGround);
  riggs.group.add(farGround.clone());
  scene.add(impact.group, impact.rocks, impact.starField);
  const floodplain = createJurassicLandscape();
  floodplain.group.position.copy(fieldSite);
  scene.add(floodplain.group);
  const walkers = [
    ...createHerd(longneck, 'brachiosaurus', 11.8, [
      { x: -9.5, z: -3.5, heading: 1.14, turningRadius: 26 },
      { x: -24, z: -8, heading: 1.32, turningRadius: -34 }
    ]),
    ...createHerd(plateback, 'stegosaurus', 3.6, [
      { x: 3.8, z: 6.6, heading: -1.18, turningRadius: 23 },
      { x: 19, z: 2, heading: -.96, turningRadius: -27 }
    ])
  ];
  const herd = walkers.map(({ actor }) => actor);
  floodplain.group.add(...herd);
  let clock = 0, time = 0;
  const forward = V(), lateral = V(), top = V(), helmAim = V();
  const attitude = new THREE.Matrix4();
  const velocity = V(), flightRight = V(), flightUp = V(), previousVelocity = V(), nextVelocity = V();
  const canyonAttitude = new THREE.Matrix4();
  function useCockpit(camera, view, belt) {
    if (view === 'follow') return;
    const up = camera.up;
    camera.getWorldDirection(forward);
    lateral.crossVectors(forward, up).normalize();
    top.crossVectors(lateral, forward).normalize();
    cabin.position.copy(camera.position);
    cabin.quaternion.setFromRotationMatrix(attitude.makeBasis(forward, top, lateral));
    cabin.scale.setScalar(belt ? 1.20 : 1.8);
    cabin.visible = true;
    ship.visible = false;
    if (cabin.parent !== scene) scene.add(cabin);
    setWindowCamera(camera, cabin, view, helmAim);
    camera.lookAt(helmAim);
    camera.updateMatrixWorld();
  }
  const raycaster = new THREE.Raycaster();
  const atProgress = p => chapterList.findLast(chapter => p >= chapter.progress) ?? chapterList[0];
  function rawCanyonCamera(progress, rewind) {
    // Fractions decrease upstream. Keep advancing along the river as its bed rises.
    const advance = THREE.MathUtils.clamp(progress / .53, 0, 1);
    const along = mix(.885, .64, advance);
    const reveal = smooth(progress, 0, .145);
    const climb = smooth(progress, .34, .53);
    const eye = water.atFraction(along, rewind);
    eye.z += mix(365, 110, reveal) + 120 * climb;
    eye.y = Math.max(eye.y + mix(1160, 595, reveal) + 130 * climb,
      water.heightAt(eye.x, eye.z, rewind) + 240);
    const aim = water.atFraction(along - .102, rewind);
    aim.y += 145 + climb * 240;
    return { eye, aim };
  }

  // Average the surveyed camera path before interpolating it. River vertices and
  // elevation-grid edges otherwise give the ship a series of abrupt course changes.
  const departure = .505, approach = .585;
  const cameraPathEnd = .53;
  const cameraPathSamples = 121;
  const rawCameraPath = Array.from({ length: cameraPathSamples }, (_, index) => {
    const progress = cameraPathEnd * index / (cameraPathSamples - 1);
    return rawCanyonCamera(progress, smooth(progress, .205, .53));
  });
  const routeWeights = [1, 2, 4, 7, 11, 15, 18, 19, 18, 15, 11, 7, 4, 2, 1];
  function smoothedRoute(key) {
    const samples = rawCameraPath.map((_, index) => {
      const point = V();
      let total = 0;
      for (const [offset, weight] of routeWeights.entries()) {
        const neighbor = rawCameraPath[index + offset - Math.floor(routeWeights.length / 2)];
        if (!neighbor) continue;
        point.addScaledVector(neighbor[key], weight);
        total += weight;
      }
      return point.divideScalar(total);
    });
    return new THREE.CatmullRomCurve3(samples, false, 'catmullrom');
  }
  const canyonEyes = smoothedRoute('eye'), canyonAims = smoothedRoute('aim');
  function canyonCamera(progress) {
    const t = Math.min(1, progress / cameraPathEnd);
    return { eye: canyonEyes.getPoint(t), aim: canyonAims.getPoint(t) };
  }

  function riggsCamera(progress) {
    const descent = smooth(progress, riggsArrival, fieldApproach);
    const close = smooth(progress, fieldApproach, .849);
    const fieldEye = V(mix(15.5, 10.6, close), mix(5.2, 4.0, close), mix(22.5, 17.2, close))
      .add(fieldSite);
    const fieldAim = V(mix(-3.2, -.7, close), 5.3, -3.0).add(fieldSite);
    return {
      eye: V(-925, fieldSite.y + 570, 870).lerp(fieldEye, descent),
      aim: fieldSite.clone().lerp(fieldAim, descent)
    };
  }

  // Join the two surveyed local scenes through a climb above the plateau. Match
  // the incoming and outgoing tangents so neither the camera nor the ship snaps.
  const transferDuration = approach - departure;
  const tangentStep = .0001;
  const transfer = ['eye', 'aim'].map(key => {
    const start = canyonCamera(departure)[key];
    const end = riggsCamera(approach)[key];
    const incoming = canyonCamera(departure + tangentStep)[key]
      .sub(canyonCamera(departure - tangentStep)[key]).multiplyScalar(transferDuration / (2 * tangentStep));
    const outgoing = riggsCamera(approach + tangentStep)[key]
      .sub(riggsCamera(approach - tangentStep)[key]).multiplyScalar(transferDuration / (2 * tangentStep));
    return new THREE.CubicBezierCurve3(start, start.clone().addScaledVector(incoming, 1 / 3),
      end.clone().addScaledVector(outgoing, -1 / 3), end);
  });

  function flightCamera(progress) {
    if (progress <= departure) return canyonCamera(progress);
    if (progress >= approach) return riggsCamera(progress);
    const t = (progress - departure) / transferDuration;
    const eye = transfer[0].getPoint(t);
    eye.y += 740 * Math.sin(Math.PI * t) ** 2;
    return { eye, aim: transfer[1].getPoint(t) };
  }

  function canyonFlight(progress) {
    const descent = smooth(progress, riggsArrival, fieldApproach);
    const close = smooth(progress, fieldApproach, .849);
    const sweep = smooth(progress, 0, .48);
    const { eye, aim } = flightCamera(progress);
    const ahead = aim.clone().sub(eye).normalize();
    const side = V().crossVectors(ahead, worldUp).normalize();
    const fieldShip = V(mix(-14, 19, close), 8.4 + Math.sin(clock) * .16, mix(-10, -19, close))
      .add(fieldSite);
    const shipPosition = eye.clone().addScaledVector(ahead, 74).addScaledVector(side, mix(-19, -9, sweep));
    shipPosition.y -= 6;
    shipPosition.lerp(fieldShip, smooth(descent, .916, 1));
    return { eye, aim, shipPosition };
  }

  function faceCanyonCourse(progress, position) {
    // Sample the flight path on both sides of the ship. Scrubbing, reversing time, and
    // moving the camera leave the ship pointing along its forward route.
    const before = canyonFlight(Math.max(0, progress - .0015)).shipPosition;
    const after = canyonFlight(Math.min(.85, progress + .0015)).shipPosition;
    velocity.subVectors(after, before).normalize();
    previousVelocity.subVectors(position, before).normalize();
    nextVelocity.subVectors(after, position).normalize();
    flightRight.crossVectors(velocity, worldUp).normalize();
    flightUp.crossVectors(flightRight, velocity).normalize();
    ship.quaternion.setFromRotationMatrix(canyonAttitude.makeBasis(velocity, flightUp, flightRight));
    const turn = previousVelocity.cross(nextVelocity).dot(worldUp);
    ship.rotateOnAxis(hullAxis, THREE.MathUtils.clamp(turn * 1.2, -.24, .24));
  }

  function show(camera, progress, view, look) {
    time = progress;
    const impactAge = progress >= impactApproach;
    const approaching = impactAge && progress < impactRewind;
    const belt = progress >= .935;
    impact.group.visible = impactAge && !belt;
    impact.starField.visible = impactAge;
    impact.rocks.visible = belt;
    if (impactAge) {
      terrain.group.visible = riggs.group.visible = floodplain.group.visible = false;
      scene.background.setHex(0x030711);
      const daylight = belt ? 0 : approaching ? smooth(approachProgress(progress), .22, .87)
        : 1 - smooth(rewindProgress(progress), .02, .35);
      scene.background.lerp(encounterSky, daylight);
      impact.starField.material.opacity = 1 - daylight;
      scene.fog.color.copy(scene.background);
      scene.fog.density = 0;
      sun.castShadow = false;
      sun.position.copy(fieldSite).add(V(17, 21, -45).lerp(V(-12, 22, 45), daylight));
      sun.intensity = 2.75;
      skyLight.intensity = 1.4;
      cabin.visible = false;
      if (ship.parent !== scene) scene.add(ship);
      ship.visible = true;
      if (belt) impact.showBelt(camera, ship, (progress - .935) / .065, look);
      else if (approaching) impact.showApproach(camera, ship, approachProgress(progress), look);
      else impact.show(camera, ship, rewindProgress(progress), look);
      useCockpit(camera, view, belt);
      return;
    }
    camera.up.set(0, 1, 0);
    const ageBlend = smooth(progress, .42, .67);
    const descent = smooth(progress, riggsArrival, fieldApproach);
    const rewind = smooth(progress, .205, .53);
    scene.background.copy(day).lerp(ancient, ageBlend);
    scene.fog.color.copy(scene.background);
    // The two local elevation tiles meet behind haze while the foreground ship
    // remains in motion. The overlap at full density hides both tile edges.
    const haze = smooth(progress, departure, .535) * (1 - smooth(progress, .545, approach));
    scene.fog.density = mix(mix(.000065, .0075, smooth(descent, .955, 1)), .012, haze);
    const atRiggs = progress >= riggsArrival;
    floodplain.group.visible = progress >= .655;
    terrain.group.visible = !atRiggs;
    riggs.group.visible = atRiggs;
    if (atRiggs) riggs.rewind(smooth(progress, riggsRewind, .655), floodplain.group.visible);
    else {
      terrain.rewind(rewind, false);
      water.update(rewind, clock);
    }
    cabin.visible = false;
    if (ship.parent !== scene) scene.add(ship);
    ship.visible = true;
    sun.position.copy(fieldSite).add(V(-28, 45, 16));
    sun.castShadow = progress > .61;
    sun.intensity = mix(3, 2.45, ageBlend);
    skyLight.intensity = mix(2.2, 1.25, ageBlend);
    if (floodplain.group.visible) {
      floodplain.tick(clock);
      for (const walker of walkers) walker.step(clock, floodplain.height);
    }
    const { eye, aim, shipPosition } = canyonFlight(progress);
    camera.position.copy(eye).add(V(look.x * mix(1300, 9, descent), look.y * mix(700, 5, descent), 0));
    ship.position.copy(shipPosition);
    ship.scale.set(mix(5.69, 2.65, descent), mix(4.37, 2.05, descent), mix(4.37, 2.05, descent));
    faceCanyonCourse(progress, shipPosition);
    camera.lookAt(aim);
    camera.up.set(0, 1, 0);
    camera.updateMatrixWorld();
  }
  function pick(ray) {
    if (time >= .935) return { point: ship.position.clone(), detail: {
      title: 'Outer main asteroid belt', category: 'Possible source region',
      facts: [['Orbit', 'A patched-conic example through Earth’s sphere of influence into solar orbit'],
        ['Distance from the Sun', impact.distance((time - .935) / .065).toFixed(2) + ' AU'],
        ['Evidence', 'Outer-belt origins inferred statistically · Nesvorný et al.']],
      links: [['Nesvorný et al. · Icarus', beltStudy], ['Collins et al. · Nature Communications', chicxulubStudy]]
    } };
    if (time >= impactApproach && time < impactRewind) return { point: impact.groundZero.clone(), detail: {
      title: 'Chicxulub impact site', category: 'Yucatán · 66 million years ago',
      facts: [['Approach', 'Illustrative Nautilus flight toward the crater center'],
        ['Geography', 'Present-day Esri World Imagery for orientation'],
        ['Time before impact', impact.approachSeconds(approachProgress(time)).toFixed(1) + ' seconds']],
      links: [['Impact Earth · Crater location', impactSiteReference], ['Collins et al. · Impact trajectory', chicxulubStudy]]
    } };
    if (time >= impactRewind) return { point: impact.asteroid.position.clone(), detail: {
      title: 'Chicxulub asteroid', category: 'Backward orbital reconstruction',
      facts: [['Impact', 'Yucatán · 66 million years ago'],
        ['Impact geometry', '60° above the horizontal from the northeast · Collins et al. (2020)'],
        ['Model', '20 km/s assumed at impact · rotating Earth · Earth-only gravity'],
        ['Seconds before impact', impact.seconds(rewindProgress(time)).toFixed(1)]],
      links: [['Collins et al. · Nature Communications', chicxulubStudy]]
    } };
    const dinosaurAge = time >= fieldApproach;
    raycaster.ray.copy(ray.ray);
    if (dinosaurAge) {
      const hit = raycaster.intersectObjects(herd, true)[0];
      if (hit) {
        let actor = hit.object;
        while (actor && !actor.userData.id) actor = actor.parent;
        const title = actor?.userData.id === 'stegosaurus' ? 'Stegosaurus' : 'Brachiosaurus';
        return { point: hit.point, detail: { title, category: 'Late Jurassic dinosaur',
          facts: [['Fossil locality', 'Riggs Hill · Grand Junction, Colorado'],
            ['Setting', 'Illustrated Late Jurassic floodplain · about 150 million years ago']],
          links: [['USGS · Riggs Hill fossil record', fossils]] } };
      }
    }
    const chapter = atProgress(time);
    if (time >= riggsArrival) return { point: fieldSite.clone(), detail: {
      title: 'Riggs Hill', category: 'Fossil locality · Grand Junction, Colorado',
      facts: [['Fossils', 'Brachiosaurus type specimen and documented Stegosaurus remains'],
        ['Landscape', time < riggsRewind ? 'USGS elevation and aerial imagery' : 'Late Jurassic reconstruction']],
      links: [['Museums of Western Colorado · Riggs Hill Trail', riggsTrail], ['USGS · Fossil localities', fossils]]
    } };
    return { point: V(800, 1650, -250), detail: { title: chapter.title,
      category: 'Earth through time', facts: [['Landscape', 'Present elevation rewound to illustrate river incision']],
      links: [['National Park Service · Grand Canyon geology', geology]] } };
  }
  return { scene, chapters: chapterList, atProgress, show, pick, advance(dt) { clock += dt; },
    advanceTimeline(progress, elapsed) {
      let delta = elapsed / 16;
      if (progress < impactApproach && progress + delta >= impactApproach) return impactApproach;
      if (progress >= impactApproach && progress < impactRewind) {
        delta = elapsed * (impactRewind - impactApproach) / 4.8;
      }
      return Math.min(1, progress + delta);
    },
    navigation(progress) {
      if (progress >= .935) return impact.navigation((progress - .935) / .065, true);
      if (progress >= impactRewind) return impact.navigation(rewindProgress(progress), false);
      if (progress >= impactApproach) return impact.approachNavigation(approachProgress(progress));
      if (progress >= riggsArrival) {
        const { x, z } = canyonFlight(progress).shipPosition;
        return { path: [[-925, 870], [0, 0]], position: [x, z] };
      }
    },
    mapPoints: water.river.map(({ x, z }) => [x, z]),
    mapPosition(progress) {
      const { eye } = canyonCamera(progress);
      return [eye.x, eye.z];
    },
    age(progress) {
      if (progress >= impactApproach && progress < impactRewind) {
        return `Chicxulub · ${impact.approachSeconds(approachProgress(progress)).toFixed(1)} s before impact`;
      }
      return progress >= .935
      ? `${impact.distance((progress - .935) / .065).toFixed(2)} AU · ${impact.rewindDays((progress - .935) / .065).toFixed(1)} days back` : progress >= impactRewind
      ? `66 million years ago · ${impact.seconds(rewindProgress(progress)).toFixed(0)} s before impact` : progress >= riggsRewind ? 'Riggs Hill · Late Jurassic reconstruction' :
      progress >= riggsArrival ? 'Grand Junction, Colorado · USGS terrain' :
      progress <= .205 ? 'Present day · USGS elevation and imagery' :
      `About ${mix(0, 6, smooth(progress, .205, .53)).toFixed(1)} million years ago · Illustrative rewind`; }
  };
}
