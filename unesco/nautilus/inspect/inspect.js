import {createRealityHud} from '/lcars/saucer-reality.js?v=444';
import {caveBuffer} from './cave-build.js?v=1';
import { districts } from './surfaces/districts.js?v=karnak-1';
import { parks } from './surfaces/parks.js?v=rw-1';
import { earthworks } from './surfaces/earthworks.js?v=oh-1';
import { grandCanyon } from './surfaces/grand-canyon.js';
import { elCapitan } from './surfaces/el-capitan.js';
import { machu } from './surfaces/machu.js';
import { ridge } from './surfaces/chankillo.js';
import { southwest } from './surfaces/southwest.js?v=2';
import { landforms } from './surfaces/landforms.js?v=origins-1';
import { createFossilViewer } from './fossils.js?v=rock-1';
import * as THREE from '/lcars/vendor/three.module.js';
import { GLTFLoader } from '/lcars/vendor/GLTFLoader.js';
import { MeshoptDecoder } from '/lcars/vendor/meshopt-decoder-1.3.0.js';
import { createEarthApproach } from './earth-approach.js?v=reality-444';
import { createNautilusEscort, escortPosition } from './nautilus-escort.js?v=reality-444';
import { createNavigationMap, flightArc } from './navigation-map.js';
import { createScienceProjector, projectorFeatures, projectorSurface } from './science-projector.js?v=visible-surfaces-1';

const $ = id => document.getElementById(id);
const canvas = $('scene');
const simulator = document.body.classList.contains('simulator');
const realityHud = simulator && $('hudToggle') ? createRealityHud($('world')) : null;
const lastPoint=new THREE.Vector3();
let lastScene, lastSample=0;
function showPose(key,point,metres,height,heading,phase,navigation) {
  if (!realityHud) return;
  const now=performance.now(), dt=(now-lastSample)/1000;
  if(key===lastScene && dt<.06)return;
  const speed=key===lastScene && dt<1 ? point.distanceTo(lastPoint)*metres/dt : 0;
  lastScene=key;
  lastPoint.copy(point);
  lastSample=now;
  realityHud.instruments({speed,height,heading,phase,navigation});
}
function drawApproach(phase,height){
  const pose=earth.draw(renderer,camera.aspect,phase,height);
  if(realityHud && pose)showPose(earth,pose.point,pose.metres,pose.height,pose.heading,
    'Approach',$('property').textContent || 'UNESCO');
}
function drawLaunch(stage,elapsed){
  const pose=stage.draw(renderer,camera.aspect,elapsed);
  if(pose) showPose(stage,pose.position,1,pose.height,pose.heading,
    elapsed<=stage.liftOff?'Parked':'Launch','Home');
}

const fossils = simulator && createFossilViewer();
const navigation = simulator ? createNavigationMap($('navigationDrawer')) : null;
let constructionDates = {};
let siteDescriptions = {};
const worldHeritageCriteria = {
  i: 'Creative achievement', ii: 'Exchange of ideas and influences', iii: 'Evidence of a cultural tradition',
  iv: 'Architecture, technology, or landscape in history', v: 'Traditional settlement or land use',
  vi: 'Association with events, ideas, or traditions', vii: 'Natural beauty or exceptional phenomena',
  viii: 'Earth history, fossils, or geology', ix: 'Ecological and biological processes', x: 'Biodiversity and habitats',
};
// These captures document individual objects or panels. Their property coordinates
// identify the landscape to visit first, not a surveyed object position.
const carvingBase = 'https://raw.githubusercontent.com/CastaliaInstitute/astrarium/2ae7937cf0e33143ed6d45976a0fc2e66db4a4cc/';
const carvingViews = {
  'ellora-c1016-floor2-dancing-shiva-photogrammetry.glb': [0.76, 2.42, 0, 2],
  'ellora-c16-creature-photogrammetry.glb': [0.98, 2.34, 0, 2],
  'ellora-c16-floor2-figures-left-of-saptamatrika-photogrammetry.glb': [0.55, 1.88, 0.04, 2.94],
  'ellora-c16-floor2-figures-right-of-saptamatrika-photogrammetry.glb': [0.93, 1.92, 0.05, 2.43],
  'ellora-c16-floor2-saptamatrika-photogrammetry.glb': [0.75, 2.12, -0.06, 1.88],
  'ellora-c21-bracket-yaksha-photogrammetry.glb': [0.82, 2.46, 0, 1.75],
  'ellora-c21-dwarapala-photogrammetry.glb': [0.87, 2.32, 0, 1.54],
  'ellora-c29-dwarapala-photogrammetry.glb': [0.81, 2.26, 0, 1.62],
  'ellora-c29-shiva-photogrammetry.glb': [0.81, 2.18, 0, 2.19],
  'ellora-c29-shrine-photogrammetry.glb': [0.9, 1.79, 0, 2.65],
  'ellora-c29-south-entrance-left-lion-photogrammetry.glb': [0.42, 2.45, 0, 2.17],
  'ellora-c29-south-entrance-right-lion-photogrammetry.glb': [1, 2.46, 0, 2.04],
  'ellora-c32-elephant-and-surround-photogrammetry.glb': [1.42, 2.22, 0, 2.45],
  'ellora-c32-elephant-photogrammetry.glb': [1.24, 2.24, 0, 1.96],
  'ellora-c32-floor2-ambika-photogrammetry.glb': [0.79, 2.33, 0, 1.83],
  'ellora-c32-floor2-ceiling-lotus-photogrammetry.glb': [0, 2.95, 0, 2.62],
  'ellora-c32-floor2-pillar-photogrammetry.glb': [0.83, 2.03, 0, 1.64],
  'ellora-c32-floor2-sarvanubhuti-photogrammetry.glb': [0.78, 2.38, 0, 1.83],
  'ellora-c33-floor2-ambika-photogrammetry.glb': [0.82, 2.55, 0, 1.86],
  'ellora-c33-floor2-sarvanubhuti-photogrammetry.glb': [0.84, 2.45, 0, 1.89],
  'cyrene-temple-of-aphrodite-portrait-photogrammetry.glb': [0, 3.04, 0, 1.19],
  'ephesus-column-photogrammetry.glb': [0.63, 1.78, 0.02, 2.3],
};
const objectViews = {
  ...carvingViews,
  'aphrodisias-theatre-aphrodite-relief-photogrammetry.glb': [0, 2.75, .03],
  'cyrene-temple-of-apollo-statue-photogrammetry.glb': [0, 2.85, .04],
  'tierradentro-statue-scan.glb': [0, 2.15, .05],
  'ephesus-nike-relief-photogrammetry.glb': [0, 2.42, .04],
  'ellora-c2016-floor2-little-dwarapala-photogrammetry.glb': [1.19, 2.45, 0],
  'borobudur-carved-spout-and-relief-photogrammetry.glb': [0, 1.86, 0],
  'elephanta-main-cave-trimurti-photogrammetry.glb': [0, 1.43, 0],
};
const inspectionFeatures = {
  '1312': 'Follow the path up the headland to the lighthouse. Compare the square footprint of the tower with the round terrace overlooking the Atlantic.',
  '664': 'Find the semicircular theatre beside the oval amphitheatre. Follow the bridge across the Guadiana and look for the surviving piers of Los Milagros.',
  '1217': 'Look beneath the lattice crossbeam for the suspended ferry. The towers and cables leave the river channel open for shipping.',
  '669': 'Compare the cathedral precincts of Bilbao and Vitoria-Gasteiz with the rural collegiate church of Ziortza and the mountain approaches to San Adrián.',
  '1519': 'After the landscape pass, look for the headdress and chest ornaments on the relief of Aphrodite.',
  '190': 'Inspect the reassembled statue from the Temple of Apollo. The scan was made at the British Museum.',
  '743': 'Look at the upright figure against the stone behind it. Its exact survey position is unknown.',
  '1018': 'Follow the folds of the drapery and the wings on the relief of Nike.',
  '243': 'Compare the guardians in Caves 21 and 29. Follow the paired lions at the entrance to Cave 29, then examine the carved elephant and ceiling lotus in Cave 32.',
  '592': 'Follow the square galleries to the rings of openwork stupas. In the separate relief scan, look for the projecting stone spout.',
  '244': 'Compare the central face of the Trimurti with the profiles on either side.',
  '27': 'At Spruce Tree House, look for rooms tucked under the sandstone roof. From the Cliff Palace overlook, follow the line of masonry along the alcove and look for circular kivas below.',
  '353': 'At Aztec Ruins, inspect the reconstructed Great Kiva, then look for its circular outline in the plaza. At Pueblo Bonito, trace the arc of rooms around the open plazas.',
  '404': 'Choose the choregic monuments scan to see the arched stone wall above the monument.',
  '492': 'Look for the adobe room blocks on either side of Red Willow Creek. Switch between North House and South House to compare their layouts.',
  '310': 'Look for the painted animals overhead in the ceiling replica.',
  '1497': 'In the E surface close-up, look beside the yellow scale marker for shallow impressions in the rock.',
  '1285': 'Choose the fossil tree specimen to inspect the preserved plant material.',
  '1186': 'Follow the ribs to the long vertebrae of Basilosaurus. Compare them with the shorter backbone of Dorudon on the second bed, then inspect the teeth on the separate Basilosaurus skull scan.',
};

const stopList = $('stops');
const modelList = $('models');
const phase = $('phase');
const cameraControls = [...$('camera-controls').querySelectorAll('button')];
const DEMO = [
  ['206', 'angra-do-heroismo-palace-and-historic-centre-geonadir.glb'],
  ['764', 'laughing-bird-caye-aerial-overview-geonadir.glb'],
];
const motion = { azimuth: .7, elevation: .42, distance: 3.2 };
const target = new THREE.Vector3();
const offset = new THREE.Vector3();
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x07111b);
const camera = new THREE.PerspectiveCamera(37, 1, .005, 40);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const ambient = new THREE.HemisphereLight(0xdcecff, 0x56605c, 2.1);
scene.add(ambient);
const sunlight = new THREE.DirectionalLight(0xffedd2, 2.4);
sunlight.position.set(4, 6, 3);
scene.add(sunlight);
const imageryCredit = $('local-imagery');
const earth = createEarthApproach(() => { needsRender = true; }, (ready, provider) => {
  imageryCredit.hidden = !ready;
  if (!ready) return;
  const source = document.createElement('a');
  const esri = provider === 'esri';
  source.href = esri ? 'https://goto.arcgisonline.com/maps/World_Imagery' : 'https://cloudless.eox.at/';
  source.textContent = esri ? 'World Imagery' : 'EOxCloudless';
  imageryCredit.replaceChildren(source, esri ?
    ' by Esri, Vantor, Earthstar Geographics, and the GIS User Community' :
    ' by EOX IT Services GmbH · Modified Copernicus Sentinel data 2016');
});
scene.add(earth.ground);
const positionNautilus = createNautilusEscort(scene);
const escortTurbine = scene.getObjectByName('Nautilus').getObjectByName('Turbine').material;
const projectorControl = $('laser-projector');
const projector = projectorControl && createScienceProjector(scene, scene.getObjectByName('Nautilus'));
let projection;
projectorControl?.addEventListener('change', () => {
  if (projectorControl.value !== 'off') {
    stopMotion();
    if (!projection.surface) {
      projection.surface = projectorSurface(projection.model, projection.feature);
      projector.setSurface(projection.surface);
    }
    if (simulator) {
      needsRender = true;
      return;
    }
    if (projectorControl.value === 'outline') {
      target.set(0, 0, 0);
      motion.distance = Math.max(motion.distance, 3.9);
      motion.elevation = asset.userData.caveCeiling ? -.56 : .57;
    } else if (projection.feature?.inspectionTime) {
      inspectionPose(projection.feature.inspectionTime, asset.userData.terrain, asset.userData.caveCeiling, motion, target);
    }
  }
  needsRender = true;
});
const headlights = $('headlights');
headlights.addEventListener('change', () => { needsRender = true; });

let renderer, asset, catalog, previews, anchors, stops, modeledStops, anchor;
let loadId = 0;
let animation = null;
let playlist = null;
let paused = null;
let transit = null;
let holdUntil = 0;
let holdPrevious = 0;
let launch = null;
let pointer = null;
let needsRender = true;
let viewingEarth = false;
let pendingObject = null;

function status(message) {
  if (phase.textContent !== message) phase.textContent = message;
}

function link(id, href) {
  const anchor = $(id);
  anchor.hidden = !href;
  if (href) anchor.href = href;
  else anchor.removeAttribute('href');
}

function dispose(root) {
  if (!root) return;
  const textures = new Set();
  const materials = new Set();
  root.traverse(node => {
    node.geometry?.dispose();
    for (const material of [node.material].flat()) {
      if (material) materials.add(material);
    }
  });
  for (const material of materials) {
    for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
    material.dispose();
  }
  for (const texture of textures) {
    texture.source.data?.close?.();
    texture.dispose();
  }
}

function altamiraChamber(min, max) {
  const geometry = new THREE.CylinderGeometry(3.2, 3.5, 1.8, 64, 18, false);
  geometry.translate(0, -.15, 0);
  const points = geometry.attributes.position;
  const colors = [];
  const rock = new THREE.Color();
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
    const grain = Math.sin(x * 7 + z * 3) * Math.cos(y * 14 - z * 5);
    const ripple = Math.sin(x * 21 + z * 17 + y * 15);
    points.setXYZ(i, x + .095 * grain, y + .052 * grain + .018 * ripple, z + .08 * grain);
    rock.setHSL(.082 + .017 * ripple, .30, .19 + .055 * grain);
    colors.push(rock.r, rock.g, rock.b);
  }
  geometry.computeVertexNormals();
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const room = new THREE.Group();
  room.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
    vertexColors: true, side: THREE.BackSide, roughness: 1,
  })));
  const rim = new THREE.BufferGeometry();
  const vertices = [], indices = [];
  const segments = 96;
  for (let i = 0; i <= segments; i++) {
    const angle = 2 * Math.PI * i / segments;
    const x = Math.cos(angle), z = Math.sin(angle);
    const width = .86 * Math.min(Math.abs(min.x), max.x);
    const length = .90 * Math.min(Math.abs(min.z), max.z);
    const edge = Math.min(width / Math.abs(x), length / Math.abs(z));
    vertices.push(x * edge, max.y + .014 * Math.sin(i * .67), z * edge,
      x * 3.28, .63 + .04 * Math.sin(i * .43), z * 3.28);
    if (i < segments) indices.push(2*i, 2*i+1, 2*i+2, 2*i+1, 2*i+3, 2*i+2);
  }
  rim.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  rim.setIndex(indices);
  rim.computeVertexNormals();
  room.add(new THREE.Mesh(rim, new THREE.MeshStandardMaterial({
    color: 0x51402d, roughness: 1, side: THREE.DoubleSide,
  })));
  return room;
}

const pointOnlyPreviews = new Set();

function availableModels(id) {
  return (catalog.get(id)?.models || []).filter(model => (previews[model.filename] || (simulator && model.regionalGround)) &&
    (!simulator || ((!model.points || model.triangles) && !pointOnlyPreviews.has(model.filename))));
}

function siteImagery(lat, lon, model, span) {
  // Match the inset to the survey footprint and keep the request within six tiles per side.
  const terrain = model?.terrain;
  const surveySpan = Math.max(...(terrain?.window?.slice(2) || [0])) * (terrain?.resolutionMeters || 0);
  const desired = model?.filename === 'avebury-landscape-terrain-1m.glb' ? 650 : !model ? (span || 820) : model.scanSurface ? 180 : Math.max(model?.surfaceWidth ? 160 : 380, Math.min(2400, surveySpan));
  const circumference = 40075017 * Math.cos(THREE.MathUtils.degToRad(lat));
  const zoom = Math.min(19, Math.floor(Math.log2(5.8 * circumference / desired)));
  const dy = 4.96 * circumference / (2 ** zoom) / (2 * 111195);
  const dx = dy / Math.cos(THREE.MathUtils.degToRad(lat));
  return { west: lon - dx, south: lat - dy, east: lon + dx, north: lat + dy, tiled: true };
}

// Flight targets inside extensive properties. Preserve the catalog reference
// point and prefer the survey origin whenever a registered model is available.
const landmarks = {
  '575': [17.4082017,103.2433729,'Wat Pho Si Nai excavation · OpenStreetMap node 685223269',190,{viewAngle:-.68,closeElevation:1.02,terrainScale:145,surveyGround:true,landscapeNote:'The Wat Pho Si Nai excavation lies in the village east of Ban Chiang National Museum. Look for the temple compound among the houses. Coordinates © OpenStreetMap contributors, ODbL.'}],
  // UNESCO component 1723-003, https://whc.unesco.org/en/list/1723/maps/
  '1723': [-29.522, 31.086, 'Sibhudu Cave', 395],
  '286': [41.90222, 12.45333, 'St Peter’s Basilica', 465],
  // OpenStreetMap feature centres, © OpenStreetMap contributors (ODbL).
  '278': [32.543706, 44.422544, 'Original Ishtar Gate site', 290], // way 1229757668
  '114': [29.935294, 52.88939, 'Apadana terrace, Persepolis', 310], // way 95531802
  '1455': [32.1917078, 48.2483228, 'Apadana ruins, Susa', 360], // node 6390306285
  '500': [-12.045936, -77.030568, 'Plaza Mayor, Lima', 350], // way 172097116
  '755': [41.14013, -8.609522, 'Luiz I Bridge, Porto', 520], // way 165660757
  '1110': [22.197457, 113.54086, 'Ruins of St. Paul, Macao', 275], // way 192183185
  '309': [-12.973124, -38.509905, 'Terreiro de Jesus, Salvador', 380], // way 1219372707
  '863': [-2.897411, -79.00447, 'Parque Calderón and the cathedrals, Cuenca', 370], // way 302980838
  '64': [17.221944, -89.622778, 'Temple I and the Great Plaza', 420], // en.wikipedia.org/wiki/Tikal_Temple_I
  '274': [-13.16333, -72.54556, 'Machu Picchu citadel', 670], // en.wikipedia.org/wiki/Machu_Picchu
  '326': [30.32208, 35.45154, 'Al-Khazneh and the Siq', 380], // en.wikipedia.org/wiki/Al-Khazneh
  '668': [13.4125, 103.86667, 'Angkor Wat', 1100], // en.wikipedia.org/wiki/Angkor_Wat
  '715': [-27.12583, -109.27694, 'Ahu Tongariki', 320], // en.wikipedia.org/wiki/Ahu_Tongariki
  '38': [35.29639, 10.70694, 'Amphitheatre of El Jem', 380],
};
// Metre-scale neighbourhoods, with the same origins as build_piazza_blocks.py.
// The approach bearing points from the centre towards the incoming camera.
const townCentres = {
  514:[59.001456,-3.229722,'Ring of Brodgar',0,'Follow the interrupted ditch around the circle. Two crossings face northwest and southeast. The gaps between the sandstone slabs include fallen stones and broken stumps. Positions follow Bevins et al. (2024), figure 3. Individual profiles, heights, colours and ditch depth are estimates.'],
  119: [16.771627,-3.010087,'Timbuktu · Djingareyber Mosque',1.57,'Find the open court beside the square minaret. Compare it with the smaller pointed tower on the east wall, which marks the prayer niche. The outline follows OpenStreetMap relation 6859531. The towers and finishes are reconstructed.'],
  1268: [16.974147,7.988348,'Agadez · Great Mosque',1.57,'Look for the small windows between the projecting timbers on the tapering minaret. They light the staircase inside. The tower rises above low earthen buildings at this historic caravan crossroads. Footprint from OpenStreetMap way 322793854. The 22 m profile follows Cressier and Bernus (1984).'],
  116: [13.905099,-4.55544,'Djenné · Great Mosque',1.57,'Follow the three towers on the east wall. The projecting palm beams support workers during the annual replastering. Look over the roof for the open court and the densely built earthen town beyond. The footprint follows OpenStreetMap relation 11916275. The terrace, towers, timbers and roof vents are interpretive.'],
  124: [-20.385414,-43.503625,'Ouro Preto · Praça Tiradentes',0,'Follow the long square along the ridge. Watch how the streets bend away from its edges to descend the steep slopes of the mining town.'],
  189: [-8.013827,-34.849104,'Olinda · Alto da Sé',1.57,'Approach the cathedral from the east. Compare the broad hilltop church precinct with the narrow house lots descending the hill.'],
  821: [-2.529471,-44.305913,'São Luís · Mercado das Tulhas',-1.57,'Look for the broad market roof spanning much of a block. Trace the regular street grid inland from the waterfront.'],
  993: [-15.934308,-50.14051,'Goiás · Igreja Matriz',0,'Follow the low rooflines around the church and palace. The streets curve with the valley on their way down to the river.'],
  566: [-19.0479,-65.25952,'Sucre · Plaza 25 de Mayo',2.36,'Look for the square of trees framed by straight streets. Compare this public space with the smaller courtyards enclosed within the blocks.'],
  747: [-34.471424,-57.850953,'Colonia del Sacramento · Plaza de Armas',.46,'Pass from Plaza Mayor to Plaza de Armas. Trace the angled lanes between the squares and the shoreline of the peninsula.'],
  959: [-33.038283,-71.628326,'Valparaíso · Plaza Sotomayor',2.55,'Follow the port axis inland across the plaza. See where the tight waterfront grid meets the winding streets climbing the hills.'],
  995: [-31.418284,-64.187135,'Córdoba · Jesuit Block',0,'Trace the courtyards within the Jesuit Block. The connected ranges brought teaching, worship and residence together in the city centre.'],
  231: [28.65588,77.238736,'Delhi · Lahori Gate',-1.57,'Follow the entry axis from Lahori Gate across the covered market to the drum house and public audience hall. The private pavilions lie along the river side of the fort.'],
  251: [27.178976,78.022541,'Agra Fort · Diwan-i-Aam',0,'Look for the red courtyard of the Jahangiri Mahal near the river wall. The white arcades of the public audience hall stand to its north.'],
  255: [27.094174,77.662879,'Fatehpur Sikri · Buland Darwaza',0,'Climb the southern stairs to the monumental gateway. The mosque stands on the west side of the open court. The smaller pale dome marks the tomb of Salim Chishti.'],
  252: [27.175025,78.042089,'Taj Mahal · riverfront terrace',0,'Follow the garden axis to the marble tomb. Four minarets frame the platform. The red sandstone mosque to the west is balanced by the matching building to the east.'],
  232: [28.593289,77.250648,'Humayun’s Tomb · garden mausoleum',0,'Look for the white double dome above the red sandstone arches. The crossing paths divide the garden into four sections and align with the entrances.'],
  668: [13.412452,103.866935,'Angkor Wat · Bakan',-1.57,'Follow the western approach past the libraries to the five towers. The central sanctuary rises above four corner towers. The enclosing galleries preserve scenes from Hindu epics.'],
  87: [25.718578,32.657928,'Karnak · Great Hypostyle Hall',-2.029,'Look along the twelve open papyrus capitals. The 122 shorter columns have closed buds. Together they supported a high central roof with windows above the lower aisles.'],
  192: [15.92668,48.6261,'Shibam · walled city',0.4,'Compare the tightly clustered mud-brick towers with the low wall around them. Tower heights are estimated at five to eight storeys.'],
  1437: [36.1912,44.0094,'Erbil · citadel',-0.23,'Trace the oval edge of the raised citadel and the irregular lanes inside the perimeter.'],
  1346: [38.08,46.293,'Tabriz · bazaar district',0.6,'Follow the long roof lines of the bazaar and look for the open trading courtyards between covered passages.'],
  689: [32.04,35.727,'As-Salt · hillside quarter',-0.47,'Trace the winding streets between the stepped rows of houses on the hillside.'],
  1042: [32.9215,35.069,'Acre · old city',0.76,'Follow the lanes towards the harbour and compare the large courts with the small roofs around them.'],
  1096: [32.079,34.775,'Tel Aviv · White City',0.36,'Compare the gaps between individual buildings with the continuous lines of trees along the streets.'],
  1361: [21.485,39.187,'Jeddah · Al-Balad',-0.61,'Look for tall houses along the market streets. The façade patterns suggest the wooden window screens of the historic quarter.'],
  973: [49.293,21.276,'Bardejov · market square',0.21,'Trace the long narrow plots behind the houses lining the open square.'],
  948: [15.8775,108.328,'Hội An · riverside quarter',2.83,'Follow the narrow houses back from the river and look for open courtyards between roof sections.'],
  1223: [5.4163,100.3377,'George Town · shophouses',-0.51,'Compare the narrow street fronts with the long roofs stretching back into each block.'],
  479: [19.8924,102.138,'Luang Prabang · peninsula',0.62,'Look for the long streets running along the peninsula between the rivers.'],
  502: [17.5724,120.388,'Vigan · historic centre',0.36,'Trace the regular street grid around the squares and the rows of houses along the streets.'],
  1541: [24.4453,118.068,'Kulangsu · harbour quarter',-0.75,'Compare the winding streets between villas with the more closely packed roofs near the harbour.'],
  1671: [-7.805,110.364,'Yogyakarta · northern square',3.1,'Look along the axis across the northern square towards the palace courtyards.'],
  1324: [36.5388,128.518,'Hahoe · village',0.47,'Look for groups of roofs enclosing yards and paths curving around the compounds.'],
  450: [7.294,80.641,'Kandy · lakeside quarter',-0.75,'Follow the edge of the lake and trace the streets leading towards the temple precinct.'],
  1605: [26.9238,75.8267,'Jaipur · bazaar streets',0.35,'Look for the broad market streets meeting at right angles and the finer lanes behind them.'],
  1551: [23.023,72.591,'Ahmadabad · old city',-0.55,'Trace the narrow residential lanes branching off the commercial streets.'],
  498: [35.827,10.638,'Sousse · medina',0.35,'Follow the winding lanes between the flat roofs and look for small courtyard openings.'],
  1769: [36.8705,10.3478,'Sidi Bou Saïd · hilltop',-0.45,'Look for the white houses separated by gardens on the steep hillside above the sea.'],
  565: [36.784,3.059,'Algiers · Kasbah',0.4,'Trace the stepped terraces down the slope and compare the narrow lanes with the wider streets below.'],
  331: [31.626,-7.989,'Marrakesh · medina',-0.65,'Follow the narrow lanes where they open onto the broad paving of Jemaa el-Fna.'],
  1058: [33.2566,-8.5016,'Mazagan · El Jadida',0.7,'Follow the straight streets to the angular perimeter where the old city meets the Atlantic.'],
  1401: [34.0314,-6.8359,'Rabat · Kasbah of the Udayas',-0.4,'Follow the rows of houses on the headland overlooking the river mouth.'],
  188: [32.4904,3.6708,'M’Zab · Ghardaïa',0.65,'Trace the curved rows of houses that wrap around the hill.'],
  95: [42.641,18.109,'Dubrovnik · Stradun',0.3,'Follow the long straight street through the blocks of red roofs to the harbour.'],
  97: [43.5084,16.4403,'Split · palace district',-0.4,'Find the tall bell tower and trace the rectangular plan of the palace through the surrounding streets.'],
  217: [42.659,27.736,'Nessebar · peninsula',0.6,'Follow the lanes through the closely packed houses between the two shores.'],
  125: [41.1125,20.795,'Ohrid · lakeside quarter',-0.5,'Trace the lanes that climb away from the lake above the waterfront houses.'],
  733: [44.8365,11.6194,'Ferrara · cathedral district',0.4,'Trace the long cathedral roof and the open squares beside the markets.'],
  401: [47.9991,19.588126,'Hollókő · village',-0.7,'Compare the narrow houses facing the village road and the long garden plots behind them.'],
  618: [48.4595,18.893,'Banská Štiavnica · centre',0.6,'Look for the triangular square formed where the streets converge on the slope.'],
  942: [37.309,26.5475,'Patmos · Chora',-0.4,'Follow the winding lanes between the white roofs on the hill.'],
  569: [40.705,19.949,'Berat · Mangalem',0.4,'Look for the rows of houses stepping up the hillside from the river.'],
  1245: [43.9355,12.447,'San Marino · ridge',-0.3,'Trace the streets that follow the ridge between the steep slopes.'],
  819: [12.1067,-68.9332,'Punda · Willemstad',0.45,'Compare the long row of buildings on the water with the narrow streets behind them.'],
  940: [5.827,-55.153,'Paramaribo city centre',-0.4,'Look for detached buildings separated by gardens within the long street blocks.'],
  1376: [13.097,-59.616,'Bridgetown centre',0.7,'Follow the bends in the streets where the commercial blocks approach the harbour.'],
  983: [32.381,-64.678,'St George · Bermuda',-0.6,'Trace the winding lanes between the small white roofs above the harbour.'],
  451: [6.027,80.217,'Galle Fort',0.26,'Look for the long narrow plots and the gardens enclosed behind the street fronts.'],
  1055: [-2.269,40.902,'Lamu waterfront',-0.32,'Follow a lane inland from the waterfront into the closely packed houses.'],
  1189: [9.309,42.1378,'Harar Jugol',0.8,'Trace the irregular lanes between the groups of houses and their enclosed yards.'],
  500: [-12.045936,-77.030568,'Plaza Mayor, Lima',0.55,'Look for the large rectangular blocks and enclosed courtyards around the plaza.'],
  309: [-12.973124,-38.509905,'Terreiro de Jesus, Salvador',0.65,'Follow the narrow streets into the open square and compare the long facades with the smaller houses.'],
  204: [23.141773,-82.355647,'Plaza del Ángel · Old Havana',-0.72,'Look down into the courtyards and trace the irregular meeting of streets at the plaza.'],
  1202: [22.145992,-80.453073,'Parque José Martí · Cienfuegos',0.21,'Compare the open central park with the regular blocks around its four sides.'],
  1270: [21.379075,-77.918385,'Parque Ignacio Agramonte · Camagüey',-0.44,'Notice how the streets branch and change direction near the central park.'],
  460: [21.805129,-79.984566,'Plaza Mayor · Trinidad',0.24,'Follow the sloping streets up to the square and look for the long narrow house lots.'],
  285: [10.42324,-75.551256,'Parque de Bolívar · Cartagena',-0.8,'Compare the open park with the courtyards of the surrounding blocks.'],
  742: [9.240813,-74.424183,'Parque de Bolívar · Mompox',1.22,'Follow the riverside edge into the blocks around the park.'],
  1308: [-23.218047,-44.713034,'Praça da Matriz · Paraty',1.07,'Follow the shoreline toward the square and the tightly spaced streets behind it.'],
  810: [43.516962,16.2512,'Trg Ivana Pavla II · Trogir',.24,'Follow the waterfront into the tight streets around the cathedral square.'],
  809: [45.228544,13.593554,'Euphrasian Basilica precinct · Poreč',-2.7,'Trace the edge of the peninsula and the linked courtyards around the basilica.'],
  493: [36.444799,28.227323,'Museum Square · Rhodes',1.35,'Look west along the Street of the Knights from Museum Square.'],
  978: [39.62443,19.923782,'Liston · Corfu',1.23,'Follow the edge of the open esplanade to the narrow streets behind the Liston.'],
  902: [46.219963,24.792584,'Piața Cetății · Sighişoara',-.16,'Follow the rising ground into the citadel and look for the opening of the central square.'],
  865: [49.8419,24.0316,'Rynok Square · Lviv',-.2,'Trace the four sides of the market square around the central town hall.']
};
const detailPlacements = new Map();

function sitePlacement(id, model, stop) {
  // An unlocated museum object belongs to the preceding inspection. Keep
  // the flight origin there without mounting the outdoor mesh in the viewer.
  if(simulator && model?.specimen && !anchors[model.filename] && (landforms[id] || landmarks[id] || townCentres[id])){
    const {lat,lon,basis}=sitePlacement(id,undefined,stop);
    return {lat,lon,basis};
  }
  const survey = simulator && catalog.get(id)?.models.find(candidate =>
    (candidate.points || pointOnlyPreviews.has(candidate.filename)) && anchors[candidate.filename]);
  const object = !model && simulator && catalog.get(id)?.models.find(item =>
    objectViews[item.filename] && previews[item.filename]);
  const focus = simulator && !model && landmarks[id];
  const town = simulator && !model && townCentres[id];
  const placement = town && {lat:town[0],lon:town[1],basis:town[2],course:town[3],note:town[4],
    blocks:id,span:475,terrainScale:145,surveyGround:true} || simulator && !model && landforms[id] || (focus ? {lat: focus[0], lon: focus[1], basis: focus[2], span: focus[3], ...focus[4]} :
    anchors[model?.filename] || (survey && anchors[survey.filename]) || anchors[object?.filename]);
  const valid = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) &&
    Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
  const location = valid(placement?.lat, placement?.lon) ? placement :
    valid(stop?.latitude, stop?.longitude) && { lat: stop.latitude, lon: stop.longitude, basis: 'UNESCO tour reference' };
  if (!simulator || !location || location.regionalImagery || Math.abs(location.lat) > 84 ||
      Math.abs(location.lon) > 179.9 || model?.specimen) return location;
  // Reuse the same object so the arrival consumes the imagery fetched on the preceding leg.
  const key = id + '/' + (model?.filename || '');
  if (!detailPlacements.has(key)) {
    // Keep the survey origin fixed. The West Ruin lies east of its grid centre.
    if(location.blocks==='231'){
      // The western gate is 470 m from the private audience hall.
      const centre=location.lon+193/(111195*Math.cos(THREE.MathUtils.degToRad(location.lat)));
      detailPlacements.set(key,{...location,regionalImagery:siteImagery(location.lat,centre,null,740)});
    } else if (model?.filename === 'aztec-ruins-usgs-terrain-1m.glb') {
      const east = 207, north = 53;
      const lat = location.lat + north / 111195;
      const lon = location.lon + east / (111195 * Math.cos(THREE.MathUtils.degToRad(location.lat)));
      detailPlacements.set(key, { ...location, ruinFocus: { east, north },
        regionalImagery: siteImagery(lat, lon, null, 285) });
    } else {
      detailPlacements.set(key, { ...location, regionalImagery: siteImagery(location.lat, location.lon, model, location.span) });
    }
  }
  return detailPlacements.get(key);
}

function modelForStop(models, filename) {
  return filename === '' ? undefined :
    models.find(model => model.filename === filename) || models.find(model => !model.specimen);
}

const mapsKey = 'AIzaSyA-7_Xib7mckbF9wkILaZF-hLEJcMLvGV0';
const cityButton = $('city-3d');
const cityCredits = $('city-credits');
let cityRenderer;
let cityRequest = 0;
function exitCity() {
  cityRequest++;
  if (cityButton) delete cityButton.dataset.loading;
  if (cityRenderer) {
    cityRenderer.disable();
    if (asset) asset.visible = asset.userData.surveyVisible;
    earth.ground.visible = Boolean(earth.ground.material.map);
  }
  cityRenderer = null;
  if (cityButton) cityButton.textContent = 'Google Maps 3D';
  if (projectorControl && projection) projectorControl.disabled = Boolean(transit);
  needsRender = true;
}

cityButton?.addEventListener('click', async () => {
  if (cityRenderer || cityButton.dataset.loading) {
    exitCity();
    delete cityButton.dataset.loading;
    return;
  }
  if (!asset || !Number.isFinite(anchor?.cityHeight) || !navigator.onLine) return;
  const request = ++cityRequest;
  projectorControl.value = 'off';
  projectorControl.disabled = true;
  cityButton.dataset.loading = 'true';
  cityButton.textContent = 'Loading Google Maps 3D…';
  stopMotion();
  try {
    const { createGoogleTerrain } = await import('/lcars/saucer-google-terrain.js?v=city-1');
    if (request !== cityRequest) return;
    const metres = anchor.metresPerUnit || 1 / asset.scale.x;
    const frame = new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(anchor.bearing || 0));
    frame.scale(new THREE.Vector3().setScalar(1 / metres));
    // Survey centre heights already correspond to the normalized mesh origin.
    frame.setPosition(0, anchor.cityDatum ? 0 : asset.userData.cityFloor, 0);
    const terrain = new THREE.Group();
    const layer = createGoogleTerrain({scene, renderer, camera, status: document.createElement('span'),
      attribution: cityCredits, sources: $('city-sources')});
    cityRenderer = layer;
    await layer.enable(mapsKey, {latitude: anchor.lat, longitude: anchor.lon,
      ellipsoidHeight: anchor.cityHeight, localFrame: frame}, {group: terrain});
    if (request !== cityRequest) return;
    cityButton.textContent = 'Return to survey';
    setTimeout(() => {
      if (request === cityRequest && cityCredits.hidden) exitCity();
    }, 32000);
  } catch {
    if (request === cityRequest) exitCity();
  } finally {
    if (request === cityRequest) delete cityButton.dataset.loading;
  }
});

const streetInspections = {
  'foxiang-880.glb': {name:'the tower terrace', point:'39.99775,116.26766', radius:25, heading:72, pitch:32, fov:92},
  'leifeng-1334.glb': {name:'the pagoda steps', point:'30.23328,120.14538', radius:65, heading:330, pitch:22, fov:92},
  'chengqi-1113.glb': {name:'the entrance to Chengqi Lou', point:'24.66312,117.00431', radius:25, heading:10, pitch:12, fov:92},
  'qutb-233.glb': {name:'the Qutb complex lawn', point:'28.52491,77.18579', radius:35, heading:210, pitch:27, fov:92},
  'sanchi-524.glb': {name:'the eastern gateway', point:'23.47940,77.73997', radius:25, heading:265, pitch:10, fov:92},
  'qabus-1398.glb': {name:'the park below the tower', point:'37.25764,55.16913', radius:45, heading:350, pitch:22, fov:92},
  'porto-755.glb': {name: 'the Gaia riverfront', point: '41.13891,-8.61032', radius: 40, heading: 40, pitch: 15, fov: 92},
  'pnoa-tower-1312.glb': { name: 'the lighthouse path', point: '43.38549,-8.40638', radius: 50, heading: 345, pitch: 26, fov: 78 },
  'pnoa-theatre-664.glb': { name: 'the theatre seats', point: '38.91524,-6.33825', radius: 35, heading: 296, pitch: 6, fov: 88 },
  'pnoa-bridge-664.glb': { name: 'the Roman Bridge', point: '38.91420,-6.34950', radius: 50, heading: 240, pitch: -4, fov: 78 },
  'pnoa-aqueduct-664.glb': { name: 'the aqueduct park', point: '38.92415,-6.34745', radius: 60, heading: 86, pitch: 14, fov: 80 },
  'mesa-verde-spruce-tree-house-masonry-oh3d.glb': {
    name: 'Spruce Tree House', point: '37.18371,-108.48721', radius: 70, heading: 85, pitch: 3, fov: 66,
  },
  'mesa-verde-cliff-palace-usgs-terrain-1m.glb': {
    name: 'Cliff Palace overlook', point: '37.16688,-108.47351', radius: 50, heading: 158, pitch: -18, fov: 49,
  },
  'aztec-ruins-usgs-terrain-1m.glb': {
    name: 'the reconstructed Great Kiva', point: '36.83512,-107.99970', radius: 70, heading: 350, pitch: 3, fov: 66,
  },
  'chaco-canyon-usgs-terrain-1m.glb': {
    name: 'Pueblo Bonito', point: '36.06077,-107.96151', radius: 80, heading: 355, pitch: 5, fov: 66,
  },
  'baku-958.glb': {
    name: 'the west side of Maiden Tower', point: '40.36608,49.8369', radius: 30, heading: 74, pitch: 25, fov: 92,
  },
  'castillo-483.glb': {
    name: 'El Castillo at Chichén Itzá', point: '20.68341,-88.56888', radius: 40, heading: 159, pitch: 11, fov: 92,
  },
  '492': { name: 'Taos Pueblo plaza', point: '36.43855,-105.54529', heading: 6, pitch: 2, fov: 36, radius: 40 },
  '857': { name: 'Grand-Place', point: '50.8466759,4.352423', heading: 222, pitch: 18, fov: 90 },
  '1298': { name: 'Avenue de Tervueren', point: '50.8351155,4.4162229', heading: 222, pitch: 14, fov: 90 },
  'horta-house-and-studio-brussels-urbis-lidar-2021.glb': {
    name: 'Rue Américaine', point: '50.8243294,4.3555993', heading: 233, pitch: 21, fov: 90,
  },
  'hotel-tassel-brussels-urbis-lidar-2021.glb': {
    name: 'Rue Paul-Émile Janson', point: '50.8277898,4.3619816', heading: 130, pitch: 24, fov: 90,
  },
  'hotel-van-eetvelde-brussels-urbis-lidar-2021.glb': {
    name: 'Avenue Palmerston', point: '50.8472606,4.3805662', heading: 353, pitch: 17, fov: 90,
  },
  '426': { name: 'Westminster Bridge', point: '51.50104,-0.12341', heading: 237, pitch: 18, fov: 76 },
  '326': { name: 'the Treasury forecourt', point: '30.32222,35.45178', heading: 177, pitch: 26, fov: 96 },
};
function streetInspection() {
  return streetInspections[modelList.value] ?? streetInspections[stopList.value];
}
const streetButton = $('street-view');
let startStreetInspection;
let streetInspectionActive = false;
if (simulator && streetButton) {
  const panel = $('street-panel');
  const panorama = $('street-panorama');
  let resumeFlight = false;
  let autoReturn;
  const stay = $('street-stay');
  const close = $('street-close');
  function cancelReturn() {
    panorama.onload = null;
    clearTimeout(autoReturn);
    stay.hidden = true;
  }
  stay.addEventListener('click', cancelReturn);
  startStreetInspection = () => {
    if (!navigator.onLine || !panel.hidden) return;
    streetInspectionActive = true;
    // Keep the viewing interval independent of frame download time. A stalled
    // embed must still return control. "Stay here" cancels both timers.
    autoReturn = setTimeout(() => close.click(), 18000);
    panorama.onload = () => {
      panorama.onload = null;
      clearTimeout(autoReturn);
      autoReturn = setTimeout(() => close.click(), 24000);
    };
    streetButton.click();
    stay.hidden = false;
  };
  streetButton.addEventListener('click', () => {
    if (!anchor || !navigator.onLine) return;
    resumeFlight = !streetInspectionActive && Boolean(playlist);
    if (!streetInspectionActive) stopMotion();
    const point = stopList.value === '1185' ? '51.21838,4.39835' : [anchor.lat, anchor.lon].join(',');
    const params = new URLSearchParams({ key: mapsKey, location: point, radius: '150' });
    const view = streetInspection();
    if (view) {
      params.set('location', view.point);
      const belgium = ['1005', '857', '1298'].includes(stopList.value);
      params.set('radius', view.radius ?? (belgium ? 60 : 30));
      if (belgium) params.set('source', 'outdoor');
      params.set('heading', view.heading);
      params.set('pitch', view.pitch);
      params.set('fov', view.fov);
    }
    if (stopList.value === '1185') params.set('heading', '260');
    panel.hidden = false;
    panorama.src = 'https://www.google.com/maps/embed/v1/streetview?' + params;
    $('street-close').focus();
  });
  $('street-close').addEventListener('click', () => {
    cancelReturn();
    streetInspectionActive = false;
    panel.hidden = true;
    panorama.src = 'about:blank';
    if (resumeFlight && paused) $('resume').click();
    streetButton.focus();
  });
  const updateConnection = () => {
    streetButton.disabled = !navigator.onLine;
    if (cityButton) cityButton.disabled = !navigator.onLine;
    if (!navigator.onLine) {
      if (!panel.hidden) close.click();
      exitCity();
    }
  };
  window.addEventListener('online', updateConnection);
  window.addEventListener('offline', updateConnection);
  updateConnection();
}

let cavern, underground=false, guided=true, caveClock=0;
const geologyLink=new URLSearchParams(location.search).get('cave')==='geology';
let directCave=geologyLink||new URLSearchParams(location.search).get('cave')==='1';
const caveModules={
  150:()=>import('./mammoth.js?v=navigation-caves-1'),
  721:()=>import('./carlsbad.js?v=navigation-caves-1')
};
function releaseCave(cave){
  cave.scene.traverse(m=>{if(m.isInstancedMesh)m.dispose()});
  dispose(cave.scene);
}
const preparedCave=caveBuffer(caveModules,$('navigationDrawer'),releaseCave);
let caveSite;
function caveControls(){
  const carlsbad=caveSite==='721';
  const name=carlsbad?'Carlsbad Cavern':'Mammoth Cave';
  $('geology-mammoth').textContent=name+' geology tour';
  $('mammoth-links').hidden=carlsbad;
  $('carlsbad-links').hidden=!carlsbad;
  $('geology-notes').querySelector('small:not(#carlsbad-credit)').hidden=carlsbad;
  $('carlsbad-credit').hidden=!carlsbad;
  $('enter-mammoth').textContent=underground?'Restart cave flight':'Fly through '+name;
  $('leave-mammoth').hidden=!underground;
  $('pause').disabled=underground?!guided:!animation;
  flightControls();
}
function enterCave(geology=false){
  if(!cavern || transit || stopList.value!==caveSite)return;
  releaseThrust();
  if(!underground)fadeSceneFrame();
  underground=guided=true;
  if(animation)animation.caveVisited=true;
  caveClock=0;
  cavern.reset(geology);
  cavern.showMap(true);
  $('flightDrawer').open=false;
  canvas.focus({preventScroll:true});
  caveControls();
}
function leaveCave(finish){
  if(!underground)return;
  fadeSceneFrame();
  underground=false;
  cavern?.showMap(false);
  releaseThrust();
  if(animation && !finish){
    flyBy();
    animation.caveVisited=true;
  }
  needsRender=true;
  caveControls();
  if(finish && playlist){
    // Direct cave starts skip the surface pass. Depart from its normal exit.
    inspectionPose(19,asset.userData.terrain,false,motion,target);
    placeCamera(camera,motion,target);
    animation=null;
    advanceRoute();
  }
}
function holdFlight(){
  if(!underground)return stopMotion();
  guided=false;
  caveControls();
}
if($('cave-actions')){
  $('enter-mammoth').onclick=()=>enterCave();
  $('geology-mammoth').onclick=()=>enterCave(true);
  $('leave-mammoth').onclick=()=>leaveCave(false);
}
function flightControls() {
  if(underground){
    $('manual').disabled=!guided;
    $('resume').disabled=guided;
    return;
  }
  $('manual').disabled = !playlist;
  $('resume').disabled = !paused;
}

function stopMotion() {
  if(underground)leaveCave(false);
  clearUpcoming();
  earth.clearRegionalBuffer();
  window.tourMusic?.motion(false);
  if (playlist?.control === 'simulator') {
    paused = { ...playlist, transit, holdUntil, animation, launch, loadId, time: performance.now() };
  }
  transit = null;
  launch = null;
  holdUntil = 0;
  animation = null;
  playlist = null;
  flightControls();
  viewingEarth = !asset && !paused?.holdUntil && Boolean(anchor);
  needsRender = true;
  $('pause').disabled = true;
  $('demo').textContent = 'Play inspection demo';
  $('tour').textContent = 'Play modeled route';
  if (asset) status('Inspecting the model');
}

function flyBy() {
  releaseThrust();
  resetPilot();
  if (!asset) return;
  window.tourMusic?.motion(true);
  viewingEarth = false;
  animation = { previous: performance.now(), elapsed: 0 };
  $('pause').disabled = false;
}

async function selectStop(id, filename, fly = true, requestId = ++loadId) {
  exitCity();
  underground=false;
  cavern?.showMap(false);
  if(cavern && caveSite!==String(id)){
    $('switch-map').onclick=null;
    releaseCave(cavern);
    cavern=null;caveSite=null;
  }
  if($('cave-actions'))$('cave-actions').hidden=true;
  if(!caveModules[id] || caveSite===String(id))preparedCave.discard();
  if(simulator && $('cave-actions') && caveModules[id])try{
    if(caveSite!==String(id)){
      const ready=await preparedCave.take(id,()=>requestId===loadId);
      if(requestId!==loadId)return;
      if(!ready)throw new Error('No cave scene');
      cavern=ready;
      caveSite=String(id);
    }
    $('cave-actions').hidden=false;
    caveControls();
  }catch(error){
    if(requestId!==loadId)return;
    console.warn('Cave unavailable',error);
  }
  releaseThrust();
  resetPilot();
  animation = null;
  if (projector) {
    projectorControl.value = 'off';
    projectorControl.options[2]?.remove();
    projectorControl.disabled = true;
    $('projector-detail').hidden = true;
    projector.setSurface(null);
    projection = null;
  }
  if (asset) {
    scene.remove(asset);
    dispose(asset);
    asset = null;
  }
  needsRender = true;
  for (const button of cameraControls) button.disabled = true;
  stopList.value = id;
  if (fossils) fossils.prepare(id);
  if (!transit) window.tourMusic?.select(id);
  const site = catalog.get(id);
  const stop = stops.find(candidate => String(candidate.id) === id);
  $('property').textContent = site?.name || stop?.name || '';
  const description = $('site-description');
  if (description) {
    const science = siteDescriptions[id];
    description.textContent = typeof science === 'string' ? science : science?.description || '';
    const evidence = science?.why === description.textContent ? '' : science?.why || '';
    $('site-why').textContent = evidence;
    $('site-why').hidden = !evidence;
    const criteria = science?.criteria || [];
    $('site-criteria').replaceChildren(...criteria.map(criterion => {
      const item = document.createElement('li');
      item.textContent = '(' + criterion + ') ' + worldHeritageCriteria[criterion];
      return item;
    }));
    $('site-criteria').hidden = !criteria.length;
    const feature = inspectionFeatures[id];
    $('site-feature').textContent = feature || '';
    $('site-feature').hidden = !feature;
    $('site-significance').hidden = !(evidence || criteria.length || feature);
    description.hidden = !description.textContent;
    $('site-description-source').hidden = !stop?.unesco;
    if (stop?.unesco) $('site-unesco').href = stop.unesco;
    for (const exhibit of document.querySelectorAll('[data-specimen-site]')) {
      exhibit.hidden = exhibit.dataset.specimenSite !== String(id);
      if (exhibit.hidden) exhibit.open = false;
    }
  }
  const streetView = $('museum-street-view');
  if (streetView) streetView.hidden = id !== '1185';
  $('atlas').href = '/unesco/atlas.html#site-' + encodeURIComponent(id);
  const options = availableModels(id);
  modelList.replaceChildren(...options.map(model => new Option(model.name, model.filename)));
  if (options.length && options.every(model => model.specimen)) {
    modelList.prepend(new Option('Site terrain', ''));
  }
  modelList.disabled = options.length === 0;
  const model = modelForStop(options, filename);
  modelList.value = model?.filename || '';
  anchor = sitePlacement(id, model, stop);
  earth.locate(anchor);
  if (streetButton) {
    streetButton.hidden = !anchor;
    streetButton.textContent = streetInspection() ? 'Street View from ' + streetInspection().name : 'Street View nearby';
  }
  if (cityButton) cityButton.hidden = true;
  if (stop) navigation?.atStop(stop, anchor, constructionDates[id]);
  viewingEarth = Boolean(anchor);
  $('view-earth').disabled = !anchor;
  $('position').hidden = !anchor;
  if (anchor) {
    const latitude = Math.abs(anchor.lat).toFixed(4) + '° ' + (anchor.lat < 0 ? 'S' : 'N');
    const longitude = Math.abs(anchor.lon).toFixed(4) + '° ' + (anchor.lon < 0 ? 'W' : 'E');
    $('position').textContent = latitude + ', ' + longitude + ' · ' + anchor.basis;
  }
  $('credit').textContent = [id==='1076' ? 'Terrain © Mapzen, USGS, NASA · Terrain Tiles (Skadi)' : (Number.isFinite(anchor?.viewAngle) || anchor?.elevationGrid === ridge.elevationGrid || anchor?.elevationGrid === machu.elevationGrid) && 'Terrain reconstruction · Copernicus GLO-30, produced using Copernicus WorldDEM-30 © DLR e.V. 2010–2014 and © Airbus Defence and Space GmbH 2014–2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.', model?.credit, anchor?.summitNode && 'Summit position and elevation © OpenStreetMap contributors, ODbL · node ' + anchor.summitNode, anchor?.regionalImagery?.credit, anchor?.blocks==='514' ? 'Ring position © OpenStreetMap contributors · ODbL, way 189531266' : anchor?.note && 'Building footprints © OpenStreetMap contributors · ODbL', ['119','1268'].includes(id) && 'Additional building outlines estimated by Microsoft Global ML Building Footprints · CDLA Permissive 2.0', !model && !anchor?.blocks && ['500','755','1110','309','863','278','114','1455'].includes(id) && 'Location © OpenStreetMap contributors · ODbL'].filter(Boolean).join(' · ');
  const placement = $('model-placement');
  if (placement) {
    placement.hidden = !model;
    placement.textContent = model?.specimen ? 'Specimen view' :
      anchor?.basis === 'Survey grid' && Number.isFinite(anchor.elevationMetres)
        ? 'Survey scale and elevation' : anchor?.basis === 'Survey grid'
          ? 'Survey scale · approximate elevation' : model?.metricScale
            ? 'Metre scale · approximate registration' : 'Approximate landscape placement';
  }
  const caveCeiling = model?.filename === 'altamira-ceiling-replica-deutsches-museum.glb';
  const fossilBedding = model?.filename === 'mistaken-point-e-surface-fossils.glb';
  const specimen = Boolean(model?.specimen);
  // Fade distant terrain into the horizon before the edge of the local map.
  // Only use the daylight horizon for the metric, outdoor reconstructions.
  const daylight = simulator && (model?.grounded || model?.douro || anchor?.surveyGround || anchor?.elevationGrid === ridge.elevationGrid || Number.isFinite(anchor?.viewAngle));
  scene.background.set(specimen ? 0x1b252d : daylight ? 0xb9d4e0 : 0x07111b);
  scene.fog = daylight ? new THREE.Fog(scene.background, 5, 10) : null;
  $('coverage').textContent = caveCeiling
    ? 'Scan of the museum replica. The surrounding chamber is illustrative.'
    : specimen || (model?.alcove && !model.scanSurface) ? model.notes : model?.coverage || anchor?.landscapeNote || (['231','251','255'].includes(anchor?.blocks) ? anchor.note+' Selected structures reconstructed from OpenStreetMap footprints. Heights, materials, architectural details and some wall sections are approximate.' : ['232','252'].includes(anchor?.blocks) ? anchor.note+' The exterior follows mapped footprints and published dimensions. Arches, dome profiles and materials are illustrative.' : anchor?.blocks==='514' ? anchor.note : anchor?.blocks==='668' ? anchor.note+' OpenStreetMap supplies gallery outlines and tower heights. Roof profiles, stonework and ornament are reconstructed.' : anchor?.blocks==='87' ? anchor.note+' Reconstructed from the University of Memphis plan and mapped hall outline. Masonry, finishes and surviving wall heights are illustrative.' : anchor?.note ? anchor.note + ' This neighbourhood study uses mapped footprints. Missing heights, roofs and windows are estimated. Individual monuments are simplified.' : '');
  ambient.intensity = model?.sculpture ? 2.7 : caveCeiling ? 1.25 : fossilBedding ? 1.35 : 2.1;
  sunlight.intensity = model?.sculpture ? 2.05 : caveCeiling ? .3 : fossilBedding ? 3.2 : 2.4;
  sunlight.position.set(model?.alcove ? -6 : 4, model?.alcove ? 2 : fossilBedding ? 1.6 : 6, 3);
  link('source', model?.source || (anchor?.note && 'https://www.openstreetmap.org/#map=18/' + anchor.lat + '/' + anchor.lon));
  link('license', model?.licenseUrl || (anchor?.note && 'https://www.openstreetmap.org/copyright'));
  link('download', model?.download);
  if (!simulator && new URLSearchParams(location.search).get('site') !== id) {
    const url = new URL(location.href);
    url.searchParams.set('site', id);
    history.replaceState(null, '', url);
  }
  if (!model) {
    if (simulator && anchor) {
      await earth.placeSurface(anchor?.terrainScale || 340, 0, null, true);
      if(requestId===loadId) $("closer").disabled = $("farther").disabled = false;
      if(requestId!==loadId)return;
      status('Inspecting the site terrain');
      return;
    }
    status(options.length ? 'Inspecting the site terrain' :
      site?.models.length ? 'An interactive model is still being prepared for this stop.' : 'This stop is awaiting a 3D model.');
    return;
  }
  modelList.value = model.filename;
  const grid = terrainOnlyLayout(model, anchor);
  if (grid) {
    clearUpcoming();
    // The landscape already contains the complete elevated surface. Keep only
    // the flight state here. Do not decode or upload the old cropped mesh.
    asset = new THREE.Object3D();
    asset.visible = false;
    asset.userData = {terrain:true, surveyVisible:false, headlightPower:.48, roof:grid.roof};
    asset.userData.flightMetres = grid.metres;
    await earth.placeSurface(grid.metres, grid.floor, grid.survey);
    if(requestId!==loadId)return;
    viewingEarth = false;
    needsRender = true;
    target.set(0,0,0);
    Object.assign(motion, {azimuth:.7, elevation:.42, distance:3.2});
    for (const button of cameraControls) button.disabled = button.id === 'pause';
    if (fly) flyBy();
    else status('Inspecting the site terrain');
    return;
  }
  if (model.objectView && !transit) pendingObject = requestId;
  status('Loading model…');
  try {
    const { scene: original } = await loadModel(previews[model.filename]);
    if (requestId !== loadId) {
      dispose(original);
      return;
    }
    // Aerial photographs already include shadows. Avoid darkening steep lidar faces twice.
    if (anchor?.occludeSurvey) original.traverse(node => {
      if (!node.isMesh || (model.bridgeSpan && node.geometry.attributes.color)) return;
      node.material.dispose();
      node.material = new THREE.MeshBasicMaterial();
    });
    if (model.filename === 'mesa-verde-spruce-tree-house-masonry-oh3d.glb' && simulator) {
      original.traverse(node => {
        if (!node.isMesh) return;
        node.material.transparent = false;
        node.material.alphaHash = true;
        node.material.depthWrite = true;
      });
    }
    if (model.filename.startsWith('ellora-c32-elephant')) {
      original.rotateOnWorldAxis(new THREE.Vector3(1, 0, 0), .26);
    }
    if (model.filename === 'ellora-c32-floor2-ceiling-lotus-photogrammetry.glb') {
      original.traverse(node => { if (node.isMesh) node.material.color.setScalar(3.2); });
    }
    if (model.objectView && id === '244') {
      original.traverse(node => {
        if (!node.isMesh) return;
        node.material.side = THREE.DoubleSide;
        node.material.color.setScalar(.46);
      });
    }
    if (model.objectView && id === '592') {
      original.rotateY(Math.PI);
      original.rotateOnWorldAxis(new THREE.Vector3(0, 0, 1), -.41);
    }
    const bounds = new THREE.Box3();
    if (simulator) {
      const points = [];
      const surfaces = [];
      original.traverse(node => {
        if (node.isPoints) points.push(node);
        if (node.isMesh) surfaces.push(node);
      });
      if (points.length && !surfaces.length) {
        pointOnlyPreviews.add(model.filename);
        dispose(original);
        return selectStop(id, undefined, fly, requestId);
      }
      // Keep hidden primitives attached so their shared resources are disposed with the model.
      for (const node of points) node.visible = false;
      if (points.length) {
        original.updateMatrixWorld(true);
        const surfaceBounds = new THREE.Box3();
        for (const node of surfaces) {
          if (!node.geometry.boundingBox) node.geometry.computeBoundingBox();
          bounds.union(surfaceBounds.copy(node.geometry.boundingBox).applyMatrix4(node.matrixWorld));
        }
      }
    }
    if (bounds.isEmpty()) bounds.setFromObject(original);
    const sphere = bounds.getBoundingSphere(new THREE.Sphere());
    if (!Number.isFinite(sphere.radius) || sphere.radius <= 0) {
      dispose(original);
      throw new Error('Model has empty bounds');
    }
    const normalized = new THREE.Group();
    if (model.grounded) normalized.add(contactShadow(original, bounds));
    normalized.add(original);
    normalized.scale.setScalar(1 / sphere.radius);
    normalized.position.copy(sphere.center).multiplyScalar(-1 / sphere.radius);
    original.traverse(node => {
      if (node.isPoints) {
        node.material.size = model.metricScale ? .009 : .006;
        node.material.sizeAttenuation = true;
        if (model.metricScale) {
          node.material.onBeforeCompile = shader => {
            shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>',
              '#include <clipping_planes_fragment>\nif (length(gl_PointCoord - vec2(.5)) > .5) discard;');
          };
        }
      }
    });
    const terrain = model.terrain;
    normalized.userData.terrain = Boolean(terrain);
    normalized.userData.plazaFace = model.plazaFace;
    normalized.userData.scanSurface = Boolean(model.scanSurface);
    normalized.userData.monument = model.monument;
    normalized.userData.douro = model.douro;
    normalized.userData.bridgeSpan = Boolean(model.bridgeSpan);
    normalized.userData.surfaceWidth = model.surfaceWidth;
    normalized.userData.inspectionAzimuth = model.inspectionAzimuth || 0;
    normalized.userData.inspectionDistance = model.alcove ? 1.85 : model.scanSurface ? 1.24 : 0;
    normalized.userData.inspectionSector = model.alcove && Number.isFinite(model.inspectionSector?.azimuth)
      && Number.isFinite(model.inspectionSector?.sweep) && model.inspectionSector.sweep > 0
      ? model.inspectionSector : null;
    const regionalGround = Boolean(simulator && model.regionalGround && anchor?.elevationGrid && anchor?.regionalImagery);
    const bareSurvey = !regionalGround && anchor?.basis === 'Survey grid' && terrain &&
      !terrain.textureRaster && !terrain.textureAsset;
    normalized.userData.bareSurvey = Boolean(bareSurvey);
    normalized.visible = !bareSurvey && !regionalGround;
    normalized.userData.surveyVisible = normalized.visible;
    normalized.userData.caveCeiling = caveCeiling;
    normalized.userData.fossilBedding = fossilBedding;
    normalized.userData.specimen = specimen;
    normalized.userData.sculpture = model.sculpture;
    normalized.userData.objectView = model.objectView;
    normalized.userData.headlightPower = model.douro ? .11 : model.monument ? .23 : model.grounded ? .75 : model.scanSurface ? .16 : bareSurvey || anchor?.cliffPalace || anchor?.rimGrid ? .48 : 4.2;
    asset = normalized;
    scene.add(asset);
    if (projector) {
      const feature = projectorFeatures[model.filename];
      projection = { model: normalized, feature };
      if (feature) projectorControl.add(new Option(feature.label, 'feature'));
      projectorControl.disabled = Boolean(transit);
      $('projector-detail').textContent = 'The footprint traces the outer extent of this scan.';
      $('projector-detail').hidden = false;
    }
    const surface = surfaceLayout(model, anchor, bounds, sphere);
    normalized.userData.flightMetres = surface.metres;
    const { min, max } = surface;
    normalized.userData.roof = max.y;
    normalized.userData.cityFloor = min.y;
    if (cityButton) cityButton.hidden = !Number.isFinite(anchor?.cityHeight);
    if (caveCeiling) {
      const room = altamiraChamber(min, max);
      room.scale.setScalar(sphere.radius);
      room.position.copy(sphere.center);
      normalized.add(room);
    } else if (!specimen) {
      await earth.placeSurface(surface.metres, surface.floor, surface.survey && {
        ...surface.survey, drape: bareSurvey, bridgeSpan: model.bridgeSpan,
        alcove: model.alcove && !model.scanSurface, root: normalized,
      });
      if(requestId!==loadId)return;
    }
    viewingEarth = false;
    needsRender = true;
    target.set(0, 0, 0);
    Object.assign(motion, caveCeiling ? { azimuth: .5, elevation: -.54, distance: 1.45 } :
      { azimuth: .7 + normalized.userData.inspectionAzimuth, elevation: .42, distance: 3.2 });
    if (normalized.userData.inspectionSector) {
      Object.assign(motion, { azimuth: normalized.userData.inspectionSector.azimuth, elevation: .30, distance: 1.65 });
    }
    if (model.objectView || fossilBedding) inspectionPose(12, false, false, motion, target);
    for (const button of cameraControls) button.disabled = button.id === 'pause';
    if (fly) flyBy();
    else status('Inspecting the model');
  } catch {
    if (requestId === loadId) {
      if (!playlist) stopMotion();
      if (simulator && anchor && !asset) {
        await earth.placeSurface(anchor?.terrainScale || 340, 0, null, true);
      if(requestId===loadId) $("closer").disabled = $("farther").disabled = false;
        if(requestId!==loadId)return;
        status('Inspecting the site terrain');
        return;
      }
      status('The model could not load. Try this stop again or open the model source.');
    }
  } finally {
    if (pendingObject === requestId) {
      pendingObject = null;
      needsRender = true;
    }
  }
}

function destination(id, filename) {
  const model = modelForStop(availableModels(id), filename);
  const stop = stops.find(item => String(item.id) === id);
  return sitePlacement(id, model, stop);
}

// Derive a soft contact shadow from the actual footprint. Keep it out of
// the bounds used for terrain projection, inspection distance and prefetch.
function contactShadow(object, bounds) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const centre = bounds.getCenter(new THREE.Vector3());
  const width = Math.max(bounds.max.x - bounds.min.x, bounds.max.z - bounds.min.z) + 10;
  const scale = 512 / width;
  const v = new THREE.Vector3();
  object.updateMatrixWorld(true);
  ctx.beginPath();
  object.traverse(node => {
    if (!node.isMesh) return;
    const { index, attributes: {position} } = node.geometry;
    const points = [];
    for (let i = 0; i < (index?.count ?? position.count); i += 3) {
      for (let j = 0; j < 3; j++) {
        const k = index ? index.getX(i+j) : i+j;
        v.fromBufferAttribute(position, k).applyMatrix4(node.matrixWorld);
        points[j] = v.y - bounds.min.y;
      }
      if (Math.min(...points) > .1) continue;
      for (let j = 0; j < 3; j++) {
        const k = index ? index.getX(i+j) : i+j;
        v.fromBufferAttribute(position, k).applyMatrix4(node.matrixWorld);
        const x = 256 + (v.x-centre.x)*scale, y = 256 + (v.z-centre.z)*scale;
        if (!j) ctx.moveTo(x,y); else ctx.lineTo(x,y);
      }
      ctx.closePath();
    }
  });
  ctx.lineWidth = scale * .65;
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'black';
  ctx.shadowBlur = scale * 2;
  ctx.stroke();
  const mat = new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(canvas),
    transparent: true, opacity: .54, depthWrite: false});
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(width,width), mat);
  shade.rotation.x = -Math.PI / 2;
  shade.position.set(centre.x, bounds.min.y + .09, centre.z);
  return shade;
}

function surfaceLayout(model, location, bounds, sphere = bounds.getBoundingSphere(new THREE.Sphere())) {
  const min = bounds.min.clone().sub(sphere.center).divideScalar(sphere.radius);
  const max = bounds.max.clone().sub(sphere.center).divideScalar(sphere.radius);
  // The lowest scan returns lie below the Spruce Tree House occupation surface.
  const floor = location?.cliffPalace || location?.rimGrid ? 0 : model.scanSurface && model.alcove ? min.y + 3.54 / sphere.radius :
    location?.court ? min.y + location.court.depth / sphere.radius : model.douro ? min.y : model.grounded ? min.y + .001 : min.y - (model.scanSurface ? .001 : .025);
  const metric = location?.basis === 'Survey grid' || model.metricScale;
  const regionalGround = Boolean(simulator && model.regionalGround && location?.elevationGrid && location?.regionalImagery);
  const metres = location?.metresPerUnit ?? (metric ? sphere.radius : 130);
  const survey = metric ? {
    min, max, terrain: Boolean(model.terrain || model.scanSurface || model.grounded) && !regionalGround,
    regionalGround, scanSurface: Boolean(model.scanSurface),
  } : null;
  return { min, max, metres, floor, survey };
}

// Use only the JSON header of a static GLB. Leave decoding and texture uploads
// until departure. Unknown layouts use the normal post-load placement path.
function previewBounds(bytes) {
  if (!bytes || bytes.byteLength < 20) return null;
  const header = new DataView(bytes);
  if (header.getUint32(0, true) !== 0x46546c67 || header.getUint32(4, true) !== 2 ||
      header.getUint32(16, true) !== 0x4e4f534a) return null;
  const size = header.getUint32(12, true);
  if (size > 1048576 || size > bytes.byteLength - 20) return null;
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, size)));
  if (doc.animations?.length || doc.skins?.length) return null;
  const bounds = new THREE.Box3();
  const queue = doc.scenes[doc.scene ?? 0].nodes.map(index => [index, new THREE.Matrix4()]);
  const seen = new Set();
  while (queue.length) {
    const [index, parent] = queue.pop();
    if (seen.has(index)) return null;
    seen.add(index);
    const node = doc.nodes[index];
    if (node.extensions?.EXT_mesh_gpu_instancing) return null;
    const matrix = new THREE.Matrix4();
    if (node.matrix) matrix.fromArray(node.matrix);
    else matrix.compose(new THREE.Vector3().fromArray(node.translation ?? [0, 0, 0]),
      new THREE.Quaternion().fromArray(node.rotation ?? [0, 0, 0, 1]),
      new THREE.Vector3().fromArray(node.scale ?? [1, 1, 1]));
    matrix.premultiply(parent);
    for (const child of node.children || []) queue.push([child, matrix]);
    if (node.mesh == null) continue;
    for (const primitive of doc.meshes[node.mesh].primitives) {
      if (primitive.mode === 0) continue;
      const pos = doc.accessors[primitive.attributes.POSITION];
      if (primitive.targets || pos.normalized || !pos.min || !pos.max) return null;
      bounds.union(new THREE.Box3(new THREE.Vector3().fromArray(pos.min),
        new THREE.Vector3().fromArray(pos.max)).applyMatrix4(matrix));
    }
  }
  const radius = bounds.getBoundingSphere(new THREE.Sphere()).radius;
  return Number.isFinite(radius) && radius > 0 ? bounds : null;
}

// Reuse one immutable survey descriptor for prediction and arrival. These
// grids have no model footprint to flatten, crop, or drape a second time.
const continuousSurvey = Object.freeze({regionalGround:true});
function terrainOnlyLayout(model, location) {
  if (!simulator || !model?.regionalGround || !location?.elevationGrid ||
      !location.regionalImagery || !(location.rimGrid || location.cliffPalace)) return null;
  return { metres:location.metresPerUnit, floor:0, survey:continuousSurvey,
    roof:location.cliffPalace ? 55.3934326 / location.metresPerUnit : 0 };
}

function bufferStop(item) {
  if(simulator && item && String(item[0])!==caveSite)preparedCave.prepare(item[0]);
  else preparedCave.discard();
  if (fossils) fossils.preload(item?.[0]);
  const to = item && destination(...item);
  const model = item && modelForStop(availableModels(item[0]), item[1]);
  let layout = terrainOnlyLayout(model, to);
  if (layout) clearUpcoming();
  else bufferModel(item);
  if (upcoming && model && !model.specimen && model.filename !== 'altamira-ceiling-replica-deutsches-museum.glb') {
    layout = upcoming.bytes.then(bytes => {
      const bounds = previewBounds(bytes);
      return bounds && surfaceLayout(model, to, bounds);
    }).catch(() => null);
  }
  earth.bufferRegional(to, Boolean(item && !model), layout);
}

// Keep one compressed GLB ahead. Parse only after departure, avoiding
// extra GPU allocations and model decoding during the inspection.
let upcoming;
function clearUpcoming() {
  upcoming?.controller.abort();
  upcoming = null;
}

function bufferModel(item) {
  clearUpcoming();
  if (!item || navigator.connection?.saveData) return;
  const [id, filename] = item;
  const model = modelForStop(availableModels(id), filename);
  const url = previews[model?.filename];
  if (!url || !url.endsWith('.glb')) return;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  const bytes = fetch(url, {signal:controller.signal, priority:'low'})
    .then(response => response.ok ? response.arrayBuffer() : null)
    .catch(() => null)
    .finally(() => clearTimeout(timeout));
  const pending = { url, controller, bytes, waitingForObject: Boolean(model?.specimen) };
  upcoming = pending;
  // Keep inspecting the current object while the next compressed scan arrives.
  // The fetch timeout also releases this gate so the ordinary loader can retry.
  bytes.then(() => { pending.waitingForObject = false; });
}

async function loadModel(url) {
  if (!upcoming || upcoming.url !== url) {
    clearUpcoming();
    return loader.loadAsync(url);
  }
  const pending = upcoming;
  upcoming = null;
  const bytes = await pending.bytes;
  if (!bytes) return loader.loadAsync(url);
  return loader.parseAsync(bytes, new URL('.', new URL(url, document.baseURI)).href);
}

function beginInspection(arrival = false) {
  if (playlist?.control === 'simulator') {
    const next = playlist.items[playlist.index + 1];
    bufferStop(next);
  }
  window.tourMusic?.select(stopList.value);
  window.tourMusic?.motion(true);
  navigation?.arrive(anchor);
  if (playlist?.control === 'simulator' && streetInspection()) startStreetInspection?.();
  if (projectorControl && projection) projectorControl.disabled = false;
  if (asset) {
    flyBy();
    animation.arrival = arrival;
    if(directCave && cavern && stopList.value===caveSite){
      directCave=false;
      enterCave(geologyLink);
    }
  } else {
    holdPrevious = performance.now();
    holdUntil = holdPrevious + (simulator ? terrainDuration() : 3200);
  }
}

function terrainDuration() {
  return anchor?.blocks==='87' ? 34000 : anchor?.blocks==='1405' ? 26000 : anchor?.blocks==='1186' ? 31000 : anchor?.note ? 19000 : Number.isFinite(anchor?.viewAngle) ? 16000 : 6500;
}

// Keep the escort clear of the corner towers while maintaining its apparent
// size. Match the normal tracking distance at both transit boundaries.
function gardenSeparation(distance,progress){
  const t=THREE.MathUtils.smoothstep(progress,0,1);
  return distance*(1-.54*THREE.MathUtils.smootherstep(t,.05,.38)*(1-THREE.MathUtils.smootherstep(t,.73,1)));
}

function terrainInspection(pose, aim, progress) {
  if (Number.isFinite(anchor?.course)) {
    const t = THREE.MathUtils.smoothstep(progress, 0, 1);
    const scale = anchor.terrainScale;
    if(anchor.blocks==='1405'){
      const near=THREE.MathUtils.smootherstep(t,0,.34);
      pose.azimuth=2.6+.99*t;
      pose.elevation=1.16-.55*near+.18*t;
      pose.distance=(82-68*near+5*t)*Math.max(1,.79/camera.aspect)/scale;
      aim.set((-5+8*t)/scale,.48/scale,(-12+23*t)/scale);
      return;
    }
    if(anchor.blocks==='1186'){
      const step=THREE.MathUtils.smootherstep;
      const near=step(progress,0,.25);
      const exit=step(progress,.87,1);
      const across=step(progress,.23,.68);
      const x=-7.9+13.45*across+3.1*step(progress,.714,.91);
      const z=-1.6+1.35*Math.sin(across*4)+3*step(progress,.55,.672);
      const height=earth.inspectionGroundHeight(x/scale,z/scale);
      aim.set(x/scale,(Number.isFinite(height)?height:0)+.10/scale,z/scale);
      const wide=Math.max(1,.83/camera.aspect);
      pose.azimuth=-1.18+1.8*progress;
      pose.elevation=.83+.36*near-.29*exit;
      pose.distance=(68*(1-near)+wide*(4.6+2.1*Math.sin(across*Math.PI)-1.15*across+4.8*step(progress,.49,.6)*(1-step(progress,.615,.71)))+32*exit)/scale;
      return;
    }
    if(anchor.blocks==='514'){
      const close=THREE.MathUtils.smootherstep(t,0,.28)*(1-THREE.MathUtils.smootherstep(t,.76,1));
      const angle=-1.18-t*.89;
      const range=(145-134*close)*Math.max(1,.67/camera.aspect);
      const height=112-109*close;
      pose.azimuth=angle+.46;
      pose.distance=Math.hypot(range,height)/scale;
      pose.elevation=Math.atan2(height,range);
      const x=52*Math.sin(angle)*close/scale,z=52*Math.cos(angle)*close/scale;
      aim.set(x,(close ? earth.inspectionGroundHeight(x,z) : 0)+1.45/scale,z);
      return;
    }
    if(['119','1268'].includes(anchor.blocks)){
      const agadez=anchor.blocks==='1268';
      const near=Math.sin(t*Math.PI)**2;
      const aspect=Math.max(1,.70/camera.aspect);
      const range=(108-40*t-51*near)*aspect;
      const height=(69-53*near)*aspect;
      pose.azimuth=1.08+1.16*t;
      pose.distance=Math.hypot(range,height)/scale;
      pose.elevation=Math.atan2(height,range);
      const sweep=70*Math.min(1,camera.aspect);
      aim.set((agadez?-1:12)/scale,(agadez?12:8)/scale,(-8+sweep*(.5-t))/scale);
      return;
    }
    if(anchor.blocks==='116'){
      const close=Math.sin(Math.PI*t)**2;
      const aspect=Math.max(1,.73/camera.aspect);
      const range=(114-49*close-55*t)*aspect;
      const high=(72-51*close+5*t)*aspect;
      pose.azimuth=1.1+.94*t;
      pose.distance=Math.hypot(range,high)/scale;
      pose.elevation=Math.atan2(high,range);
      aim.set((20+9*close-24*t)/scale,9/scale,(33-69*t)/scale);
      return;
    }
    if(['231','251','255'].includes(anchor.blocks)){
      const delhi=anchor.blocks==='231',agra=anchor.blocks==='251';
      const near=Math.sin(Math.PI*t);
      const aspect=Math.max(1,.72/camera.aspect);
      pose.azimuth=delhi?-1.59:agra?-.42-.22*t:.12-.35*t;
      const height=(delhi?128-53*near:agra?109-67*near:120-53*near)*aspect;
      const range=(delhi?115:agra?95:86)*aspect;
      pose.distance=Math.hypot(height,range)/scale;
      pose.elevation=Math.atan2(height,range);
      if(delhi)aim.set((-58+520*t)/scale,12/scale,14*t/scale);
      else if(agra)aim.set((92-82*t)/scale,9/scale,(166-174*t)/scale);
      else aim.set(-36*t/scale,(31-21*t)/scale,(19-122*t)/scale);
      return;
    }
    if(anchor.blocks==='252'||anchor.blocks==='232'){
      const agra=anchor.blocks==='252';
      const close=Math.sin(Math.PI*t);
      pose.azimuth=-.13+1.78*THREE.MathUtils.smootherstep(t,.02,.98);
      pose.elevation=.42-.25*close+.76*t*t+(agra?.19*Math.sin(Math.PI*t)**4:0);
      pose.distance=(agra?265:202)*(1-.44*close-.14*t)/scale*Math.max(1,.86/camera.aspect);
      aim.set(0,(agra?34:19)/scale,(1-t)*9/scale);
      return;
    }
    if(anchor.blocks==='668'){
      const close=Math.sin(Math.PI*t);
      const sweep=THREE.MathUtils.smootherstep(t,.02,.97);
      pose.azimuth=-1.79+2.34*sweep;
      pose.elevation=.63-.36*close+.51*sweep*sweep;
      pose.distance=(260-128*close-31*t)/scale*Math.max(1,.82/camera.aspect);
      aim.set((-57+61*THREE.MathUtils.smootherstep(t,0,.54))/scale,(11+24*close)/scale,0);
      return;
    }
    if(anchor.blocks==='87'){
      const close=Math.sin(Math.PI*t)**2;
      const along=-98+132*t-19*THREE.MathUtils.smootherstep(t,.6,1);
      const aisle=THREE.MathUtils.smootherstep(t,.26,.53)*(1-THREE.MathUtils.smootherstep(t,.86,1));
      const high=THREE.MathUtils.lerp(82-78*close,.32,aisle);
      const range=16-10*THREE.MathUtils.smootherstep(t,.6,1)+89*(1-THREE.MathUtils.smootherstep(t,0,.47));
      pose.azimuth=anchor.course;
      pose.distance=Math.hypot(high,range)/scale;
      pose.elevation=Math.atan2(high,range);
      aim.set(-(along+range)*Math.sin(pose.azimuth)/scale,(9-5.6*aisle)/scale,-(along+range)*Math.cos(pose.azimuth)/scale);
      return;
    }
    const forward = (110 * t - 10) / scale;
    const range = (255 - 160 * t) / scale;
    const height = (190 - 55 * t - 93 * Math.sin(Math.PI * t) ** 2) / scale;
    pose.azimuth = anchor.course;
    pose.elevation = Math.atan2(height, range);
    pose.distance = Math.hypot(height, range);
    // Keep the exit above the rising hillside behind Plaza Sotomayor.
    const rise = anchor.blocks==='959' ? 32*THREE.MathUtils.smootherstep(t,.4,1) : 0;
    aim.set(-forward*Math.sin(pose.azimuth), (8+rise)/scale, -forward*Math.cos(pose.azimuth));
    return;
  }
  if (Number.isFinite(anchor?.viewAngle)) {
    const t = THREE.MathUtils.smoothstep(progress, 0, 1);
    const close = Math.sin(Math.PI * t) ** 2;
    if (anchor.landscapeNote) {
      // Approach, then continue around the feature at inspection range.
      const approach = THREE.MathUtils.smootherstep(t, 0, .59);
      pose.azimuth = anchor.viewAngle + 1.24 * (t - .5);
      pose.elevation = THREE.MathUtils.lerp(anchor.approachElevation ?? .85, anchor.closeElevation, approach);
      const range = THREE.MathUtils.lerp(1.09, .75, approach);
      pose.distance = anchor.span / anchor.terrainScale * range * Math.max(1, .70 / camera.aspect);
      aim.set(0,.04,0);
      return;
    }
    pose.azimuth = anchor.viewAngle + .85 * (t - .5);
    pose.elevation = THREE.MathUtils.lerp(.77, anchor.closeElevation ?? .6, close);
    pose.distance = anchor.span / (anchor.terrainScale || 340) * (1.08 - (anchor.terrainScale > 500 ? .17 : .35) * close);
    aim.set(0, .04, 0);
    return;
  }
  pose.azimuth = .6 + .16 * THREE.MathUtils.clamp(progress, 0, 1);
  const close = Math.sin(Math.PI * THREE.MathUtils.clamp(progress, 0, 1)) ** 2;
  pose.elevation = .76 + .35 * close;
  const distance = anchor?.span ? Math.max(1.05, anchor.span / 340) : 1.95;
  pose.distance = anchor?.regionalImagery ? THREE.MathUtils.lerp(3.4, distance, close) : 6.2;
  aim.set(0, 0, 0);
}

function approachPose() {
  if (asset?.userData.caveCeiling || asset?.userData.specimen) return null;
  if (asset) inspectionPose(0, asset.userData.terrain, false, trackingPose, trackingAim);
  else if (simulator && anchor) terrainInspection(trackingPose, trackingAim, 0);
  else return null;
  placeCamera(trackingCamera, trackingPose, trackingAim);
  return earth.worldPose(trackingCamera.position, trackingAim);
}

async function playStop(from, departure = null) {
  const route = playlist;
  const [id, filename] = route.items[route.index];
  const to = destination(id, filename);
  if (from && to && (from.lat !== to.lat || from.lon !== to.lon)) {
    const arc = flightArc(from, to);
    const distance = arc.angle / Math.PI;
    const destination = stops.find(stop => String(stop.id) === id).name;
    const flight = { arc, distance, departure, destination, elapsed: 0, previous: null, duration: 7 + 16 * Math.sqrt(distance) };
    transit = flight;
    navigation?.depart(from, to, destination);
    const load = selectStop(id, filename, false);
    flight.loadId = loadId;
    status('In flight to ' + destination);
    await load;
    if (flight.loadId !== loadId) return;
    flight.modelReady = true;
    flight.needsLocalTerrain = Boolean(simulator && anchor &&
      !asset?.userData.caveCeiling && !asset?.userData.specimen);
    return;
  }
  await selectStop(id, filename, false);
  if (playlist === route) beginInspection();
}

function advanceRoute(afterPlate = false) {
  if (!afterPlate && modelList.value!=='study-roaring-river.glb' && playlist?.control === 'simulator' && fossils &&
      fossils.present(modelList.value, () => advanceRoute(true))) return;
  if (playlist && playlist.index + 1 < playlist.items.length) {
    playlist.index++;
    const from = playlist.control === 'simulator' ? anchor : null;
    const departure = from && !asset?.userData.caveCeiling && !asset?.userData.specimen ? earth.worldPose(camera.position, target) : null;
    playStop(from, departure);
  } else {
    playlist = null;
    stopMotion();
  }
}

// Predict the same exit pose on every preload check, independent of the current
// close-up. Re-evaluate against newly arrived elevations without moving the camera.
function plannedExit() {
  if (asset?.userData.caveCeiling || asset?.userData.specimen) return null;
  if (asset) inspectionPose(19, asset.userData.terrain, false, trackingPose, trackingAim);
  else terrainInspection(trackingPose, trackingAim, 1);
  placeCamera(trackingCamera, trackingPose, trackingAim);
  return earth.worldPose(trackingCamera.position, trackingAim);
}

function warmNextLeg(now) {
  if (playlist?.control !== 'simulator' || !anchor) return true;
  const cached = playlist.terrainBuffer;
  if (cached?.index === playlist.index && now < cached.nextCheck) return cached.canAdvance;
  let nextIndex = playlist.index + 1;
  let to;
  // Specimen close-ups share their site's coordinates. Start loading the next
  // flight during the landscape pass and let the close-up start immediately.
  for (; nextIndex < playlist.items.length; nextIndex++) {
    to = destination(...playlist.items[nextIndex]);
    if (to && (anchor.lat !== to.lat || anchor.lon !== to.lon)) break;
  }
  if (nextIndex === playlist.items.length) return !upcoming?.waitingForObject;
  const arc = flightArc(anchor, to);
  const direct = nextIndex === playlist.index + 1;
  const departure = direct ? plannedExit() : null;
  const ready = earth.prepareTransit(renderer, { arc, distance: arc.angle / Math.PI, departure }, now, 1);
  const canAdvance = !preparedCave.waiting() && !upcoming?.waitingForObject && (!direct || (ready && earth.landscapeBuffered(to)));
  playlist.terrainBuffer = { index: playlist.index, nextCheck: now + 170, canAdvance };
  return canAdvance;
}

function inspectionPose(local, terrain, cave, pose, aim) {
  const unit = THREE.MathUtils.smoothstep;
  const approach = THREE.MathUtils.smootherstep(local, 0, 4.2);
  const pass = unit(local, 2.4, cave ? 15.5 : 17.5);
  const inspect = unit(local, 5.7, 9.5);
  const depart = unit(local, 15, 19);
  pose.azimuth = -.9 + .76 * approach + 1.24 * pass + 1.12 * depart;
  pose.azimuth += asset?.userData.inspectionAzimuth || 0;
  pose.elevation = .59 - .31 * approach + (terrain ? .24 : .10) * inspect + .15 * depart;
  // Keep the camera outside the normalized model bounds while passing close enough for detail.
  const closeDistance = asset?.userData.inspectionDistance || (terrain ? 1.88 : 1.52);
  pose.distance = 5.4 - 2.5 * approach - (2.9 - closeDistance) * inspect + 2.35 * depart;
  aim.set(-.28 + .64 * pass, .08 - .13 * inspect, .22 - .43 * pass);
  const objectView = asset?.userData.objectView;
  if (objectView) {
    const [front, distance, height, width] = objectView;
    const close = approach * (1 - depart);
    // Keep the carved face visible, even on one-sided relief scans.
    pose.azimuth = front + (asset.userData.sculpture ? 1.45 : .64) * (pass - .5);
    pose.elevation = .1 - .08 * pass;
    // A wide relief needs space across the screen. Tall figures can fill a portrait view.
    pose.distance = width ? Math.max(distance, width / camera.aspect) + 1.5 * (1 - close)
      : (distance + 1.5 * (1 - close)) * Math.max(1, .83 / camera.aspect);
    aim.set(0, height * close, 0);
    return;
  }
  const sector = asset?.userData.inspectionSector;
  if (anchor?.ruinFocus && asset) {
    const { east, north } = anchor.ruinFocus;
    const close = THREE.MathUtils.smootherstep(local, 1, 9.5) * (1 - THREE.MathUtils.smootherstep(local, 14, 19));
    const focus = new THREE.Vector3(east, 0, -north)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(anchor.bearing || 0));
    aim.lerp(focus.multiplyScalar(asset.scale.x), close);
    pose.elevation = THREE.MathUtils.lerp(pose.elevation, 1.28, close);
    pose.distance = THREE.MathUtils.lerp(pose.distance, Math.max(245, 180 / camera.aspect) * asset.scale.x, close);
  } else if (anchor?.precinct) {
    const close = approach * (1-depart);
    if(anchor.precinct==='14967'){
      pose.azimuth=-2.51+.91*pass;
      pose.elevation=.94-.72*close+.39*Math.sin(pass*Math.PI)**2*close;
      pose.distance=THREE.MathUtils.lerp(.67,.228,close)*Math.max(1,1.04/camera.aspect);
      aim.set(.014,.026,-.028);
      return;
    }
    if(anchor.precinct==='14965'||anchor.precinct==='14966'){
      const la=anchor.precinct==='14965';
      pose.azimuth=la ? -1.78+1.36*pass : -.94+1.08*pass;
      pose.elevation=1.05-(la?.57:.69)*close+.27*Math.sin(Math.PI*pass)*close;
      pose.distance=THREE.MathUtils.lerp(.8,la?.177:.232,close)*Math.max(1,.86/camera.aspect);
      aim.set(...(la?[.006,.009,0]:[.025+.13*pass,.009,-.012]));
      return;
    }
    if(anchor.precinct==='14963'||anchor.precinct==='14964'){
      const house=anchor.precinct==='14963';
      pose.azimuth=house ? 1.36-.96*pass : 1.93-.82*pass;
      pose.elevation=.94-(house?.68:.46)*close;
      pose.distance=THREE.MathUtils.lerp(.75,house?.095:.327,close)*Math.max(1,.92/camera.aspect);
      aim.set(...(house?[.025,-.007,.256]:[-.038,.013,.034]));
      return;
    }
    if(anchor.chicago){
      const robie=anchor.precinct==='14961';
      pose.azimuth=robie ? -.92+.66*pass : 2.52+.94*(pass-.5);
      pose.elevation=.94-(.64-(robie ? .12*pass*pass : 0))*close;
      pose.distance=THREE.MathUtils.lerp(.68,robie?.16:.175,close)*Math.max(1,.91/camera.aspect);
      aim.set(robie?-.006:0,robie?.011:.017,robie?.004:.008);
      return;
    }
    if(anchor.precinct==='1496'){
      pose.azimuth=-.16+.15*pass;
      pose.elevation=.91-.76*close;
      pose.distance=THREE.MathUtils.lerp(.53,.131,close)*Math.max(1,.87/camera.aspect);
      aim.set(.027,-.017,.029);
      return;
    }
    if(anchor.precinct==='442' || anchor.precinct==='4421'){
      const lawn=anchor.precinct==='4421';
      pose.azimuth=(lawn?-.40:-1.17)+1.12*(pass-.5);
      pose.elevation=.76-.49*close;
      pose.distance=THREE.MathUtils.lerp(lawn?.89:.62,lawn?.182:.143,close)*Math.max(1,.87/camera.aspect);
      aim.set(lawn?.004:.181,lawn?.024:.015,lawn?-.32:-.475);
      return;
    }
    if(anchor.precinct==='353' || anchor.precinct==='3531'){
      const bonito=anchor.precinct==='3531';
      pose.azimuth=(bonito?-.64:-.15)+1.13*pass;
      pose.elevation=1.19-(bonito ? .46 : .66)*close;
      pose.distance=THREE.MathUtils.lerp(.72,bonito ? .315 : .219,close)*Math.max(1,.8/camera.aspect);
      aim.set((bonito?-35+58*pass:17*close)/400,.005,(bonito?10-21*pass:-13+23*close)/400);
      return;
    }
    if(anchor.missionView){
      const [x,z,bearing,range]=anchor.missionView;
      pose.azimuth=bearing+1.18*(pass-.5);
      pose.elevation=.86-.65*close;
      pose.distance=THREE.MathUtils.lerp(.82,range,close)*Math.max(1,.88/camera.aspect);
      aim.set(x/400,.018,z/400);
      return;
    }
    if(anchor.precinct==='1466'){
      pose.azimuth=-1.47+1.32*pass;
      pose.elevation=.86-.55*close;
      pose.distance=THREE.MathUtils.lerp(.87,.19,close)*Math.max(1,.92/camera.aspect);
      aim.set(.037,.023,-.195);
      return;
    }
    const hall = anchor.precinct==='78';
    pose.azimuth = (hall ? -.65 : -.54) + 1.24*pass;
    pose.elevation = .78 - .46*close;
    pose.distance = THREE.MathUtils.lerp(.76,hall ? .293 : .31,close)*Math.max(1,.76/camera.aspect);
    aim.set(hall ? 0 : -.168, hall ? .055 : .03, hall ? .012 : .038);
  } else if (anchor?.park) {
    const close = approach * (1 - depart);
    const portrait = Math.max(1,.67/camera.aspect);
    pose.azimuth = -.75 + 1.44*pass;
    pose.elevation = .91 - .28*close;
    if(anchor.park==="134" || anchor.park==="1341"){
      const fern=anchor.park==='134';
      pose.azimuth=(fern?-1.85:2.75)+.97*pass;
      pose.elevation=1.01-(fern?.17:.46)*close;
      pose.distance=THREE.MathUtils.lerp(1.55,fern?.61:.48,close)*portrait;
      if(fern)aim.set(-.67+.43*pass,-.067,-.05+.18*pass);
      else aim.set(-.15+.24*pass,.193,.08-.16*pass);
    }else if (anchor.park === '354') {
      pose.distance = THREE.MathUtils.lerp(.94,.28,close)*portrait;
      aim.set(0,0,0);
    } else if (anchor.park === '28') {
      pose.distance = THREE.MathUtils.lerp(1.27,.32,close)*portrait;
      aim.set(.065*(pass-.5),.041*close,0);
    } else if (anchor.park === '150') {
      pose.distance = THREE.MathUtils.lerp(1.41,.52,close)*portrait;
      aim.set(.59,-.12,.12*(pass-.5));
    } else {
      pose.distance = THREE.MathUtils.lerp(1.74,.75,close)*portrait;
      aim.set(.52*(pass-.5),.05,0);
    }
  } else if (anchor?.earthwork) {
    const close = approach * (1 - depart);
    const portrait = Math.max(1,.69/camera.aspect);
    if (anchor.bankView) {
      const [x,z,dx,dz,heading,range,height] = anchor.bankView;
      pose.azimuth=heading+1.04*(pass-.5);
      pose.elevation=1.18-(1.18-height)*close;
      pose.distance=THREE.MathUtils.lerp(1.97,range,close)*portrait;
      aim.set((x+dx*(pass-.5))/400,.006,(z+dz*(pass-.5))/400);
    } else if (anchor.earthwork === '198') {
      pose.azimuth = -.91 + 1.46*pass;
      pose.elevation = .83 - .40*close;
      pose.distance = THREE.MathUtils.lerp(1.61,.71,close)*portrait;
      aim.set(-.05,.06,.42+.17*pass);
    } else if (anchor.earthwork === '1435') {
      pose.azimuth = .32 + .86*pass;
      pose.elevation = 1.03 - .46*pass;
      pose.distance = THREE.MathUtils.lerp(1.94,1.42-.75*pass,close)*portrait;
      aim.set(.56-1.0*pass,.012,.10+.34*pass);
    } else {
      pose.azimuth = -.97 + 1.21*pass;
      pose.elevation = .88 - .26*close;
      pose.distance = THREE.MathUtils.lerp(2.03,1.08,close)*portrait;
      aim.set(.24+.31*pass,.01,-.36-.48*pass);
    }
  } else if (anchor?.grandCanyon) {
    // Follow the rim from the canyon side, looking back across its terraces.
    const close = approach * (1 - depart);
    pose.azimuth = 1.16 + .98 * pass;
    pose.elevation = .66 - .19 * close;
    pose.distance = THREE.MathUtils.lerp(2.04, 1.05, close) * Math.max(1, .57 / camera.aspect);
    aim.set(.34, -.28, .32 - .73 * pass);
  } else if (anchor?.elCapitan) {
    // Stay on the valley side of the Nose and look up along the wall.
    const close = approach * (1 - depart);
    pose.azimuth = -.73 + 1.32 * pass;
    pose.elevation = .27 - .05 * close;
    pose.distance = THREE.MathUtils.lerp(2.14, 1.42, close) * Math.max(1, .59 / camera.aspect);
    aim.set(.30 * (pass - .5), .025 + .055 * pass, .025);
  } else if (anchor?.cliffPalace) {
    // Approach from the canyon, then follow the west-facing cliff.
    const close = approach * (1 - depart);
    pose.azimuth = -1.52 + .38 * pass;
    pose.elevation = .73 - .53 * close;
    pose.distance = THREE.MathUtils.lerp(1.06, .208, close) * Math.max(1, .60 / camera.aspect);
    aim.set(.10 + .07*pass, .118, -.166 + .24 * pass);
  } else if (asset?.userData.surfaceWidth) {
    // Roof imagery is most legible from above. Keep enough of the surrounding
    // street grid in frame to orient the visitor at very small building surveys.
    const width = asset.userData.surfaceWidth;
    const close = approach * (1 - depart);
    // Keep the full Avebury ditch in frame around the village.
    const proximity = anchor?.overviewDistance ?? (width < 100 ? 2.45 : width < 300 ? 1.62 : 1.16);
    pose.azimuth = .48 + .68 * pass;
    pose.elevation = 1.04 + .33 * close;
    pose.distance = THREE.MathUtils.lerp(4.7, proximity * Math.max(1, .72 / camera.aspect), close);
    aim.multiplyScalar(1 - close);
  } else if (asset?.userData.monument === 'tiwanaku') {
    const close = approach * (1 - depart);
    const track = unit(local, 3, 15);
    pose.azimuth = .82 + 1.2 * pass;
    pose.elevation = .98 - .33 * close;
    pose.distance = THREE.MathUtils.lerp(3.16, .69 - .16 * track, close) * Math.max(1, .8 / camera.aspect);
    aim.set((.29 + .39 * track) * close, -.012, .01);
  } else if (asset?.userData.monument === 'caral') {
    const close = approach * (1 - depart);
    pose.azimuth = -.83 + 1.68 * pass;
    pose.elevation = .93 - .43 * close;
    pose.distance = THREE.MathUtils.lerp(3.25, 1.17, close) * Math.max(1, .86 / camera.aspect);
    aim.set(.07, -.052, close * (.42 - .54 * pass));
  } else if (asset?.userData.monument === 'paharpur') {
    const close = approach * (1 - depart);
    pose.azimuth = Math.PI + .22 - 1.45 * pass;
    pose.elevation = 1.08 - .64 * close;
    pose.distance = THREE.MathUtils.lerp(3.32, .53, close) * Math.max(1, .81 / camera.aspect);
    aim.set(0, -.01, .065 * close);
  } else if (asset?.userData.monument === 'nalanda') {
    const close = approach * (1 - depart);
    const track = unit(local, 1, 18);
    pose.azimuth = -.66 - .59 * track;
    pose.elevation = 1.05 - .44 * close;
    pose.distance = THREE.MathUtils.lerp(3.45, .47, close) * Math.max(1, .82 / camera.aspect);
    aim.set((.04 + .17 * track) * close, 0, (.68 - 1.24 * track) * close);
  } else if (asset?.userData.monument === 'machu') {
    const close = approach * (1 - depart);
    const track = unit(local, 1, 18);
    pose.azimuth = .63 + .97 * track;
    pose.elevation = .94 - .22 * close;
    pose.distance = THREE.MathUtils.lerp(2.52, .56, close) * Math.max(1, .78 / camera.aspect);
    aim.set(-.18 * track, .32 - .14 * track, (.34 - .76 * track) * close);
  } else if (asset?.userData.monument === 'chankillo') {
    const close = approach * (1 - depart);
    const track = unit(local, 2, 17);
    pose.azimuth = -1.57 + .54 * (track - .5);
    pose.elevation = .59 - .4 * close;
    pose.distance = THREE.MathUtils.lerp(2.6, .62, close) * Math.max(1, .76 / camera.aspect);
    aim.set(.055, -.09 + .218 * track, 1.46 * (track - .5) * close);
  } else if (asset?.userData.monument === 'cuenca') {
    const close = approach * (1 - depart);
    pose.azimuth = 1.46 - 1.81 * pass;
    pose.elevation = .91 - .43 * close;
    pose.distance = THREE.MathUtils.lerp(3.65, 1.65 - .48 * pass, close) * Math.max(1, .83 / camera.aspect);
    aim.set(.45 - .76 * pass, .11, 0);
  } else if (asset?.userData.monument === 'florence') {
    const close = approach * (1 - depart);
    const track = unit(local, 3, 15);
    pose.azimuth = -1.09 + 1.92 * track;
    pose.elevation = .96 - close * (.54 + .11 * track);
    pose.distance = THREE.MathUtils.lerp(3.4, 1.81 - .83 * track, close)
      * Math.max(1, (.95 - .18 * track) / camera.aspect);
    aim.set((-.38 + .85 * track) * close, (.002 + .19 * track) * close, .04);
  } else if (asset?.userData.monument === 'pisa') {
    const close = approach * (1 - depart);
    const track = unit(local, 3, 14);
    const tower = unit(local, 7, 14);
    pose.azimuth = -1.12 + 2.6 * track;
    pose.elevation = .92 - close * (.41 + .28 * tower);
    pose.distance = THREE.MathUtils.lerp(3.3, 1.31 - .55 * tower, close)
      * Math.max(1, (.91 - .45 * tower) / camera.aspect);
    aim.set((-.56 + 1.32 * track) * close, .01, (.32 + .17 * track) * close);
  } else if (asset?.userData.monument === 'arena') {
    const close = approach * (1 - depart);
    const over = unit(local, 5, 15);
    const scale = Math.max(1, .79 / camera.aspect);
    pose.azimuth = -.84 + 1.66 * pass;
    pose.elevation = THREE.MathUtils.lerp(.83, .23 + .94 * over, close);
    pose.distance = THREE.MathUtils.lerp(3.25, 1.34 - .46 * over, close) * scale;
    aim.set(.24 * (pass - .5), -.09 * over, .41 * close * (1 - over));
  } else if (asset?.userData.monument === 'prambanan') {
    // Follow the passage north. Keep the eye between the two rows even in portrait.
    const close = unit(local, 1, 7) * (1 - unit(local, 12, 18));
    const track = unit(local, 0, 19);
    const focus = unit(local, 3, 9) * (1 - unit(local, 11, 17));
    const scale = asset.scale.x;
    aim.set((4 - 21 * focus) * scale, .015 + .115 * focus, (12 - 24 * track) * scale);
    const dx = (14 + 15 * (1 - close)) * scale - aim.x;
    const dz = (1 - 2 * track) * (1.52 + 1.13 * (1 - close)) - aim.z;
    const dy = (.85 + .82 * (1 - close) - .60 * focus) * Math.max(1, .72 / camera.aspect);
    pose.azimuth = Math.atan2(dx, dz);
    pose.elevation = Math.atan2(dy, Math.hypot(dx, dz));
    pose.distance = Math.hypot(dx, dy, dz);
  } else if (asset?.userData.monument === 'borobudur') {
    const close = approach * (1 - depart);
    const detail = unit(local, 4, 11) * (1 - unit(local, 14, 18));
    pose.azimuth = 1.97 - 1.58 * pass;
    pose.elevation = .95 - .32 * close - .25 * detail;
    pose.distance = THREE.MathUtils.lerp(3.2, 1.68 - 1.28 * detail, close)
      * Math.max(1, .76 / camera.aspect);
    aim.set(.085 * detail, .093 * detail, .082 * detail);
  } else if (asset?.userData.monument === 'kohker') {
    const close = approach * (1 - depart);
    const climb = unit(local, 5, 14);
    pose.azimuth = .77 + 1.56 * pass;
    pose.elevation = .84 + close * (.23 + .54 * climb - .84);
    pose.distance = THREE.MathUtils.lerp(3.35, 1.77 - .75 * climb, close) * Math.max(1, .79 / camera.aspect);
    aim.set(.35 * (1 - climb) * close - .05, (.39 * climb - .10) * close, 0);
  } else if (asset?.userData.monument === 'tikal') {
    const close = approach * (1 - depart);
    const across = unit(local, 5, 14);
    pose.azimuth = (.5 - across) * -1.85;
    // Pull back far enough to hold both temples across the 70 m plaza.
    const plaza = Math.sin(Math.PI * across) ** 2;
    pose.elevation = .74 - .44 * close + .27 * plaza;
    pose.distance = THREE.MathUtils.lerp(3.25, 1.15 + 1.14 * plaza, close)
      * Math.max(1, (.82 + .62 * plaza) / camera.aspect);
    aim.set(.66 * close * (1 - 2 * across), -.025 - .04 * across - .20 * plaza, 0);
  } else if (['persepolis','susa'].includes(asset?.userData.monument)) {
    const close = inspect * (1 - depart);
    pose.azimuth = Math.PI + .78 - 1.63 * pass;
    pose.distance = THREE.MathUtils.lerp(3.75, 1.28, close) * Math.max(1, .73 / camera.aspect);
    pose.elevation = 1.03 - .69 * close;
    aim.set(.24 * (pass - .5), .015, -.36 * close);
  } else if (asset?.userData.monument === 'ishtar') {
    const close = inspect * (1 - depart);
    pose.azimuth = Math.PI + .72 - 1.49 * pass;
    pose.distance = THREE.MathUtils.lerp(3.65, 1.94, close) * Math.max(1, .71 / camera.aspect);
    pose.elevation = .69 - .56 * close;
    aim.set(0, -.04 * close, -.46 * close);
  } else if (asset?.userData.monument === 'olympia') {
    const close = inspect * (1 - depart);
    pose.azimuth = 1.68 - 1.48 * pass;
    pose.distance = THREE.MathUtils.lerp(4.1, 1.76, close) * Math.max(1, .86 / camera.aspect);
    pose.elevation = .58 - .39 * close;
    aim.set(.53 * close * (1 - pass), .02, 0);
  } else if (asset?.userData.monument === 'chengqi') {
    // Rise over the earthen wall to reveal the interior galleries.
    const close = approach * (1 - depart);
    pose.azimuth = -.32 + 1.45 * pass;
    pose.distance = THREE.MathUtils.lerp(3.85, 2.12, close) * Math.max(1, .78 / camera.aspect);
    pose.elevation = .39 + .86 * pass;
    aim.set(0,0,.31*(1-pass)*close);
  } else if (asset?.userData.monument) {
    const wide = ['leifeng','foxiang'].includes(asset.userData.monument);
    const stupa = asset.userData.monument === 'sanchi';
    const close = inspect * (1-depart);
    pose.azimuth = -.48 + 1.95 * pass;
    pose.distance = THREE.MathUtils.lerp(4.4, stupa ? 2.17 : wide ? 1.93 : 1.68, close)
      * Math.max(1, (stupa ? .78 : wide ? .72 : .48) / camera.aspect);
    pose.elevation = stupa ? .55 - .22 * close : .35 - .11 * close;
    aim.set(0, stupa ? 0 : (.93 * pass - .33) * close * (wide ? .66 : 1), 0);
  } else if (asset?.userData.douro) {
    const close = approach * (1 - depart);
    const scale = asset.scale.x;
    pose.azimuth = -1.04 - pass * 1.06;
    pose.elevation = .68 - .36 * close;
    pose.distance = THREE.MathUtils.lerp(3.2, Math.max(237, (190 + 110 * Math.sin(Math.PI * pass)) / camera.aspect) * scale, close);
    aim.set(0, 0, (59 - 60 * pass) * scale);
  } else if (asset?.userData.bridgeSpan) {
    // The surveyed tower pairs run diagonally across this grid.
    const close = approach * (1 - depart);
    const scale = asset.scale.x;
    pose.azimuth = .6 + .85 * (pass - .5);
    pose.elevation = .78 - .25 * close;
    pose.distance = THREE.MathUtils.lerp(3.1, Math.max(238, 265 / camera.aspect) * scale, close);
    aim.set(-29 * scale, 0, -5 * scale);
  } else if (cityRenderer && anchor?.cityFocusMetres && asset) {
    // Match the east/up/south survey frame and ease into an oblique architectural pass.
    const close = inspect * (1 - depart);
    const scale = anchor.metresPerUnit ? 1 / anchor.metresPerUnit : asset.scale.x;
    const focus = new THREE.Vector3().fromArray(anchor.cityFocusMetres)
      .applyAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(anchor.bearing || 0));
    aim.lerp(focus.multiplyScalar(scale), close);
    pose.elevation = THREE.MathUtils.lerp(pose.elevation, .64, close);
    pose.distance = THREE.MathUtils.lerp(pose.distance, 260 * scale, close);
  } else if (asset?.userData.bareSurvey && anchor?.regionalImagery) {
    const close = inspect * (1 - depart);
    pose.elevation = THREE.MathUtils.lerp(pose.elevation, 1.34, close);
    pose.distance = THREE.MathUtils.lerp(pose.distance, .88, close);
    aim.multiplyScalar(1 - close);
  }
  if (asset?.userData.scanSurface && !sector) {
    // Keep more of the adobe terraces visible through the pass.
    const close = approach * (1 - depart);
    pose.elevation = THREE.MathUtils.lerp(pose.elevation, .57, close);
    pose.distance = THREE.MathUtils.lerp(pose.distance, 1.95 * Math.max(1, .72 / camera.aspect), close);
    aim.multiplyScalar(1 - close);
  }
  if (asset?.userData.plazaFace) {
    const close = approach * (1 - depart);
    // Establish the terraces first, then travel parallel to the plaza facade.
    const detail = unit(local, 4.2, 8.5) * (1 - unit(local, 13, 15));
    pose.azimuth = .22 - .68 * pass + .54 * (pass - .5) * detail;
    pose.elevation = .46 - .24 * close - .135 * detail;
    const range = THREE.MathUtils.lerp(1.44, .86, detail);
    pose.distance = THREE.MathUtils.lerp(3.5, range * Math.max(1, .68 / camera.aspect), close);
    aim.set((.48 + .36 * detail) * (pass - .5), -.03, .10);
  }
  if (sector) {
    // Follow the open face and keep the masonry above the cockpit.
    pose.azimuth = sector.azimuth + sector.sweep * (pass - .5);
    const close = approach * (1 - depart);
    pose.elevation = .42 - .35 * close;
    pose.distance = THREE.MathUtils.lerp(3.4, .59 * Math.max(1, .55 / camera.aspect), close);
    aim.set(0, -.106 * close + .046 * (1 - close), .48 * (pass - .5));
  }
  if (asset?.userData.fossilBedding) {
    const close = inspect * (1 - depart);
    pose.azimuth = THREE.MathUtils.lerp(pose.azimuth, .08 + .18 * pass, close);
    pose.elevation = THREE.MathUtils.lerp(pose.elevation, 1.36, close);
    pose.distance = THREE.MathUtils.lerp(pose.distance, .96, close);
    aim.multiplyScalar(1 - close);
  }
  if (cave) {
    pose.azimuth = -.65 + 1.35 * pass;
    pose.elevation = -.50 - .19 * inspect;
    pose.distance = 1.78 - .54 * approach;
    aim.set(.18 * pass, .095, .13 - .31 * pass);
  }
}

const trackingCamera = new THREE.PerspectiveCamera();
const trackingPose = {};
const trackingAim = new THREE.Vector3();
const previousShip = new THREE.Vector3();
const nextShip = new THREE.Vector3();

function inspectionTrack(time, terrain, cave, position) {
  inspectionPose(time, terrain, cave, trackingPose, trackingAim);
  placeCamera(trackingCamera, trackingPose, trackingAim);
  trackingCamera.aspect = camera.aspect;
  return escortPosition(trackingCamera, trackingPose.distance, position);
}

function outdoorView() {
  return simulator && anchor && !asset?.userData.caveCeiling && !asset?.userData.specimen;
}

function placeCamera(view, { distance, elevation, azimuth }, aim) {
  const outside = outdoorView();
  if (outside) {
    elevation = Math.max(anchor?.blocks==='87' ? .015 : asset?.userData.inspectionSector ? .06 : .22, elevation);
    aim.y = Math.max(aim.y, earth.inspectionGroundHeight(aim.x, aim.z));
  }
  const radius = distance * Math.cos(elevation);
  offset.set(radius * Math.sin(azimuth), distance * Math.sin(elevation), radius * Math.cos(azimuth));
  view.position.copy(aim).add(offset);
  if (outside) {
    const { x, z } = view.position;
    // Keep the eye and the near portion of the viewing ray above ridgelines.
    for (let i = 0; i <= 8; i++) {
      const t = i / 12;
      const ground = earth.inspectionGroundHeight(THREE.MathUtils.lerp(x, aim.x, t),
        THREE.MathUtils.lerp(z, aim.z, t));
      view.position.y = Math.max(view.position.y, (ground + (anchor.blocks==='87' ? .008 : anchor.blocks==='1186' ? .009 : anchor.blocks==='514' ? .012 : anchor.cliffPalace ? .018 : anchor.precinct==="14963" ? .013 : anchor.chicago ? .021 : anchor.precinct==="1496" ? .015 : .055) - aim.y * t) / (1 - t));
    }
    if (asset && !anchor?.cliffPalace && !anchor?.rimGrid && !(asset.userData.inspectionSector && x < -.56)) {
      const near = 1 - THREE.MathUtils.smoothstep(Math.hypot(x, z), 1, 1.35);
      const clearance = Math.max(0, asset.userData.roof + .06 - view.position.y);
      view.position.y += near * clearance;
    }
  }
  view.lookAt(aim);
  view.updateMatrixWorld();
}

function fadeSceneFrame() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const frame = document.createElement('canvas');
  frame.width = canvas.width;
  frame.height = canvas.height;
  frame.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none';
  frame.setAttribute('aria-hidden', 'true');
  frame.getContext('2d').drawImage(canvas, 0, 0);
  canvas.after(frame);
  frame.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 650, easing: 'ease-out' })
    .finished.then(() => frame.remove(), () => frame.remove());
}

let firstFrame = simulator;
function tourFrameReady() {
  if (!firstFrame) return;
  firstFrame = false;
  document.dispatchEvent(new Event('nautilus-ready'));
}

// Keep UI at native resolution. Adjust only the 3D drawing buffer, with
// separate thresholds for overload and recovery to avoid oscillation.
let quality = 1, lastTick = 0, samples = 0, sampleMs = 0;
function pixelRatio() {
  return Math.min(devicePixelRatio, 1.25, Math.sqrt(1500000 /
    Math.max(1, canvas.clientWidth * canvas.clientHeight))) * quality;
}
function adaptResolution(now) {
  const dt = now - lastTick;
  lastTick = now;
  if (dt <= 0 || dt > 1500 || document.hidden) return;
  sampleMs += dt;
  samples++;
  if (sampleMs < 950 || samples < 4) return;
  const mean = sampleMs / samples;
  samples = sampleMs = 0;
  const next = mean > 38 ? Math.max(.55, quality - .15) :
    mean < 21 ? Math.min(1, quality + .05) : quality;
  if (next !== quality) {
    quality = next;
    renderer.setPixelRatio(pixelRatio());
    needsRender = true;
  }
}

let fossilFrame;
// Keep a DOM caption above both the WebGL canvas and the native projector surface.
function createSiteCaption() {
  const caption = document.createElement('div');
  caption.id = 'tour-site-caption';
  caption.hidden = true;
  caption.setAttribute('dir', 'auto');
  const style = document.createElement('style');
  style.textContent = `
    #tour-site-caption {
      position: fixed; z-index: 3; pointer-events: none; left: 50%;
      bottom: calc(18px + env(safe-area-inset-bottom, 0px));
      transform: translateX(-50%); width: max-content;
      max-width: min(780px, calc(100vw - 190px)); box-sizing: border-box;
      padding: 8px 16px; border-radius: 8px; background: rgba(7,52,83,.88);
      color: white; text-align: center; font: 600 clamp(15px,1.45vw,26px)/1.24 system-ui;
      overflow-wrap: anywhere; text-wrap: balance; box-shadow: 0 2px 8px #001b3138;
    }
    @media(max-width:600px) {
      #tour-site-caption {max-width:calc(100vw - 28px); bottom:calc(84px + env(safe-area-inset-bottom,0px)); font-size:14px; padding:6px 10px}
    }
    @media(max-height:450px) {
      #tour-site-caption {max-width:calc(100vw - 178px); bottom:8px; font-size:13px; padding:4px 8px}
    }
  `;
  document.head.append(style);
  document.body.append(caption);
  const property = document.getElementById('property');
  let name = '';
  const read = () => { name = property.textContent.trim(); };
  read();
  new MutationObserver(read).observe(property, {childList:true, subtree:true, characterData:true});
  let last = '';
  return (home, flight) => {
    const next = home ? '' : flight?.destination ? 'To ' + flight.destination : name;
    if (next === last) return;
    caption.textContent = last = next;
    caption.hidden = !next;
  };
}
const updateSiteCaption = simulator ? createSiteCaption() : null;
function render(now) {
  updateSiteCaption?.(launch, transit || paused?.transit);
  if (streetInspectionActive || fossils?.active) {
    if (holdUntil && fossilFrame) holdUntil += now - fossilFrame;
    holdPrevious = now;
    fossilFrame = now;
    if (animation) animation.previous = now;
    if (transit) transit.previous = now;
    if (playlist && !transit) warmNextLeg(now);
    return;
  }
  fossilFrame = null;
  if(underground){
    const dt=caveClock && !document.hidden ? Math.min(.1,(now-caveClock)/1000) : 0;
    caveClock=now;
    if(playlist)warmNextLeg(now);
    adaptResolution(now);
    const complete=cavern.draw(renderer,camera.aspect,dt,guided,flightKeys,stick,headlights.checked);
    tourFrameReady();
    if(complete && guided)leaveCave(true);
    return;
  }
  if (simulator && (transit?.elapsed > 0 || animation || launch?.previous != null)) adaptResolution(now);
  if (launch) {
    if (launch.waiting && !needsRender && now < launch.nextCheck) return;
    const corridorReady = launch.elapsed >= launch.scene.liftOff ||
      earth.prepareTransit(renderer, launch.flight, now, 1);
    if (launch.elapsed < launch.scene.liftOff && !corridorReady) {
      launch.previous = null;
      launch.nextCheck = now + 100;
      if (launch.waiting && !needsRender) return;
      launch.waiting = true;
      needsRender = false;
      drawLaunch(launch.scene,launch.elapsed);
      tourFrameReady();
      return;
    }
    launch.waiting = false;
    if (launch.previous !== null) launch.elapsed += Math.min(.12, (now - launch.previous) / 1000);
    launch.previous = now;
    drawLaunch(launch.scene,Math.min(launch.elapsed, launch.scene.duration));
    tourFrameReady();
    if (launch.elapsed >= launch.scene.duration) {
      const { from } = launch.scene;
      const { departure } = launch.flight;
      fadeSceneFrame();
      launch.scene.dispose();
      launch = null;
      playStop(from, departure);
    }
    return;
  }
  if (!playlist && paused?.launch && paused.loadId === loadId) {
    drawLaunch(paused.launch.scene,paused.launch.elapsed);
    tourFrameReady();
    return;
  }
  if (transit) {
    const arrivalReady = transit.modelReady && (!transit.needsLocalTerrain || earth.localTerrainReady());
    // The model can finish before the ground. Resolve the local camera only
    // after terrain is ready, before the last 22 percent of the approach.
    if (arrivalReady && transit.arrival === undefined) transit.arrival = approachPose();
    if (transit.previous !== null) {
      const elapsed = Math.min(.3, (now - transit.previous) / 1000);
      const phase = transit.elapsed / transit.duration;
      const limit = arrivalReady ? 1 : .78;
      const next = earth.advanceTransit(renderer, transit, phase, limit, elapsed, now);
      const holding = !arrivalReady && phase >= .77 ? 'Preparing textured terrain at ' + transit.destination :
        next === phase && limit > phase ? 'Holding for textured terrain' : '';
      if (holding !== transit.holding) {
        transit.holding = holding;
        status(holding || 'In flight to ' + transit.destination);
      }
      transit.elapsed = next * transit.duration;
    }
    transit.previous = now;
    const progress = transit.elapsed / transit.duration;
    // Keep presenting the last inspection frame while the departure corridor loads.
    if (progress === 0) return;
    if(realityHud) transit.onPose ??= (point,m,h,heading)=>
      showPose(transit,point,m,h,heading,'Flight',transit.destination);
    navigation?.update(earth.drawTransit(renderer, camera.aspect, transit, progress));
    tourFrameReady();
    if (arrivalReady && progress >= 1) {
      if (transit.arrival) fadeSceneFrame();
      transit = null;
      beginInspection(true);
    }
    return;
  }
  // Preserve the last landscape frame while the same-site object is decoding.
  if (pendingObject === loadId) return;
  // Direct links have no preceding flight frame. Wait for the textured
  // elevation grid before exposing the camera or advancing the approach.
  if (firstFrame && anchor && !asset?.userData.specimen && !asset?.userData.caveCeiling &&
      (!earth.ground.userData.localTerrainExpected || !earth.localTerrainReady())) {
    if (animation) animation.previous = now;
    if (holdUntil) {
      holdUntil += Math.max(0, now - holdPrevious);
      holdPrevious = now;
    }
    return;
  }
  if (holdUntil) {
    // A direct site link has no preceding transit to wait for the local surface.
    // Start its inspection clock only once terrain and the imagery attempt settle.
    if (simulator && !earth.localTerrainReady()) {
      holdUntil += Math.max(0, now - holdPrevious);
      holdPrevious = now;
    }
    const nextLegReady = warmNextLeg(now);
    // Preserve forward progress on terrain-only passes. Resetting a short
    // countdown here used to send the camera back over the same arc repeatedly.
    const dt = Math.max(0, now - holdPrevious);
    holdPrevious = now;
    if (!nextLegReady) {
      const remaining = Math.max(0, holdUntil - now + dt);
      holdUntil = now + remaining * Math.exp(-Math.min(dt, 120) / Math.max(3200, remaining));
    } else if (now >= holdUntil) {
      holdUntil = 0;
      advanceRoute();
      return;
    }
  }
  if (paused?.transit && paused.loadId === loadId && !playlist) {
    // Keep the last presented flight frame while the engines are idle.
    return;
  }
  const powered = Boolean(animation || holdUntil || flightKeys.size || stick.turn || stick.thrust);
  const enginePower = powered ? 1.7 : .2;
  if (escortTurbine.emissiveIntensity !== enginePower) {
    escortTurbine.emissiveIntensity = enginePower;
    needsRender = true;
  }
  applyThrust(now);
  const projectorMode = projectorControl?.value ?? 'off';
  if (!cityRenderer && !animation && !needsRender && !holdUntil && projectorMode === 'off') return;
  let forward = manualHeading;
  if (animation) {
    const dt = Math.min(Math.max(now - animation.previous, 0) / 1000, .12);
    animation.previous = now;
    const ready = warmNextLeg(now);
    // Spend extra time following the inspection arc instead of freezing at its end.
    const waiting = animation.elapsed < 15 && !ready;
    const rate = waiting ? Math.min(1, (15 - animation.elapsed) / 7) : 1;
    animation.rate = THREE.MathUtils.lerp(animation.rate ?? 1, rate, 1 - Math.exp(-dt / .6));
    animation.elapsed += dt * (waiting ? Math.min(rate, animation.rate) : animation.rate);
    const elapsed = animation.elapsed;
    if(anchor?.precinct==='1496'){
      const falls=earth.ground.getObjectByName('Bear Run');
      if(falls)falls.material.uniforms.seconds.value=elapsed;
    }
    if(anchor?.park==='28'){
      const spray=earth.ground.getObjectByName('Old Faithful spray');
      if(spray)spray.material.uniforms.seconds.value=elapsed;
    }
    const earthDuration = anchor && !simulator ? 2.8 : 0;
    if (elapsed < earthDuration) {
      status(simulator ? 'Descending toward the site' : 'Approaching the site from Earth orbit');
      drawApproach(elapsed / earthDuration, simulator || animation.arrival ? .003 : 2.15);
      tourFrameReady();
      return;
    }
    const local = Math.min(19, elapsed - earthDuration);
    const terrain = asset?.userData.terrain;
    const cave = asset?.userData.caveCeiling;
    inspectionPose(local, terrain, cave, motion, target);
    const headingTime = Math.min(cave ? 15.5 : 19, local);
    inspectionTrack(Math.max(0, headingTime - .035), terrain, cave, previousShip);
    inspectionTrack(Math.min(cave ? 15.5 : 19, headingTime + .035), terrain, cave, nextShip);
    forward = nextShip.sub(previousShip);
    status(local < 3.2 ? 'Approaching the model' : local < 6 ? 'Flying past the model' :
      local < 15 ? 'Inspecting details' : 'Leaving the site');
    if (animation.exitRendered) {
      if(cavern && stopList.value===caveSite && !asset.userData.specimen && !animation.caveVisited){
        animation.caveVisited=true;
        enterCave();
        return;
      }
      animation = null;
      advanceRoute();
      return;
    }
    animation.exitRendered = local >= 19;
  }
  if (!manualHeading && anchor && (viewingEarth || (asset?.userData.bareSurvey && !asset.visible && !cityRenderer))) {
    if (simulator && holdUntil && earth.ground.visible && earth.ground.material.map) {
      terrainInspection(motion, target, 1 - (holdUntil - now) / terrainDuration());
    } else {
      drawApproach(holdUntil ? .55 : 0, simulator ? .00045 : 2.15);
      tourFrameReady();
      needsRender = false;
      return;
    }
  }
  const pilot = manualHeading && !animation && !holdUntil ? pilotView() : null;
  if (!pilot) placeCamera(camera, motion, target);
  const projecting = projectorMode !== 'off' && asset?.visible;
  let passage = pilot;
  if(anchor?.blocks==='87' && holdUntil){
    // Move onto the nave centreline before reaching the projecting capitals.
    const t=THREE.MathUtils.smoothstep(1-(holdUntil-now)/terrainDuration(),0,1);
    const weight=THREE.MathUtils.smootherstep(t,.16,.36)*(1-THREE.MathUtils.smootherstep(t,.69,.96));
    const framing=(6-3*THREE.MathUtils.smootherstep(t,.32,.54))/anchor.terrainScale;
    const ship=camera.localToWorld(new THREE.Vector3(0,-.14*framing,-framing));
    passage={weight,ship,forward:new THREE.Vector3(-Math.sin(anchor.course),0,-Math.cos(anchor.course)),
      scale:new THREE.Vector3().setScalar(.05*framing*Math.min(1,camera.aspect))};
  }
  const separation=holdUntil && ['119','1268','116','231','232','251','252','255','124','189','821','993','566','747','959','995'].includes(anchor?.blocks)
    ? gardenSeparation(motion.distance,1-(holdUntil-now)/terrainDuration()) : motion.distance;
  positionNautilus(camera, target, separation, Boolean(asset || holdUntil || paused?.holdUntil) && (!asset?.userData.specimen || projecting),
    Boolean(asset || (simulator && (pilot || holdUntil) && earth.ground.visible)) && !asset?.userData.specimen && headlights.checked,
    anchor?.blocks ? .16 : asset?.userData.headlightPower, undefined, forward, passage, !asset || anchor?.earthwork || anchor?.park || anchor?.precinct ? .27 : 1);
  if(realityHud && (asset || anchor)){
    const {ship,direction}=positionNautilus.pose;
    const p=ship.visible?ship.position:camera.position, m=flightMetres();
    const dir=ship.visible?direction:camera.getWorldDirection(new THREE.Vector3());
    showPose(asset || anchor,p,m,(p.y-pilotFloor(p.x,p.z))*m,Math.atan2(dir.x,-dir.z),
      pilot?'Pilot':'Tour',$('property').textContent || 'UNESCO');
  }
  earth.lightTerrain(positionNautilus.fixtures);
  projector?.draw(projecting ? projectorMode : 'off', camera, now);
  if (cityRenderer) {
    cityRenderer.update(now);
    const showSurvey = cityCredits.hidden;
    earth.ground.visible = showSurvey && Boolean(earth.ground.material.map);
    asset.visible = showSurvey && asset.userData.surveyVisible;
  }
  if (scene.fog) {
    scene.fog.near = motion.distance + 1.2;
    scene.fog.far = motion.distance + 6.1;
  }
  renderer.render(scene, camera);
  if (asset || anchor) tourFrameReady();
  if (!simulator) earth.drawLocator(renderer, canvas);
  needsRender = false;
}

async function prepareDriveway(route, validRoute, shortRoute, prepared) {
  try {
    const scene = prepared ? await prepared :
      await (await import('./driveway-launch.js?v=reality-444')).createDrivewayLaunch(null, route.useHomeBackup);
    if (scene.error) throw scene.error;
    if (playlist !== route) {
      scene.dispose();
      return;
    }
    const to = destination(...route.items[route.index]) || scene.from;
    if (validRoute) navigation.setRoute([scene.from, ...stops.map(stop => destination(String(stop.id)) || scene.from)], shortRoute.distanceKm);
    const arc = flightArc(scene.from, to);
    const departure = earth.drivewayPose(scene.from, scene.handoff);
    bufferStop(route.items[route.index]);
    launch = { scene, flight: { arc, distance: arc.angle / Math.PI, departure }, elapsed: 0, previous: null };
    flightControls();
  } catch (error) {
    if (playlist !== route) return;
    console.warn('Retrying the saved Home launch.', error);
    route.useHomeBackup = !route.useHomeBackup;
    const delay = route.retryDelay || 0;
    route.retryDelay = Math.min(15000, Math.max(1500, delay * 2));
    setTimeout(() => {
      if (playlist === route) prepareDriveway(route, validRoute, shortRoute);
    }, delay);
  }
}

const flightKeys = new Set();
const stick = { turn: 0, thrust: 0 };
let lastInputFrame = 0;
let manualHeading;
const pilotEye = new THREE.Vector3();
const normalNear = camera.near;
function resetPilot() {
  manualHeading = null;
  camera.near = normalNear;
  camera.updateProjectionMatrix();
}

function flightMetres() {
  return asset?.userData.flightMetres || anchor?.metresPerUnit || anchor?.terrainScale || 340;
}

function pilotFloor(x,z) {
  const height = earth.inspectionGroundHeight(x,z);
  return Number.isFinite(height) ? height : asset?.userData.cityFloor ?? 0;
}

// Follow the eye instead of orbiting the site. Shorten the chase distance
// near the ground so the ship and its headlights fit inside a passage.
function pilotView() {
  const metres = flightMetres();
  const height = (pilotEye.y - pilotFloor(pilotEye.x,pilotEye.z)) * metres;
  const range = Math.min(1, Math.max(1.6, height * .65) / metres);
  const ship = pilotEye.clone().addScaledVector(manualHeading, range);
  ship.y = Math.max(ship.y - range * .14, pilotFloor(ship.x,ship.z) + .32 / metres);
  target.copy(pilotEye).addScaledVector(manualHeading, range * 2);
  motion.distance = range * 2;
  motion.elevation = 0;
  camera.position.copy(pilotEye);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  return {weight:1, ship, forward:manualHeading, scale:new THREE.Vector3().setScalar(.05 * range * Math.min(1,camera.aspect))};
}
function releaseThrust() {
  flightKeys.clear();
  stick.turn = stick.thrust = 0;
  lastInputFrame = 0;
}

function canPilot() {
  if (underground) return true;
  return simulator && (asset || holdUntil || paused?.holdUntil) && !launch && !transit &&
    !(paused?.transit && paused.loadId === loadId) && !asset?.userData.specimen && !asset?.userData.caveCeiling;
}

function applyThrust(now) {
  if (!canPilot() || (!flightKeys.size && !stick.turn && !stick.thrust)) {
    lastInputFrame = 0;
    return;
  }
  const dt = lastInputFrame ? Math.min(.06, (now - lastInputFrame) / 1000) : 0;
  lastInputFrame = now;
  const turn = stick.turn + Number(flightKeys.has('right')) - Number(flightKeys.has('left'));
  const thrust = stick.thrust + Number(flightKeys.has('forward'));
  const lift = Number(flightKeys.has('up')) - Number(flightKeys.has('down'));
  const metres = flightMetres();
  if (!manualHeading) {
    pilotEye.copy(camera.position);
    manualHeading = new THREE.Vector3();
    camera.near = Math.min(normalNear, .05 / metres);
    camera.updateProjectionMatrix();
  }
  motion.azimuth -= THREE.MathUtils.clamp(turn, -1, 1) * dt;
  manualHeading.set(-Math.sin(motion.azimuth), 0, -Math.cos(motion.azimuth));
  const altitude = (pilotEye.y - pilotFloor(pilotEye.x,pilotEye.z)) * metres;
  const step = THREE.MathUtils.clamp(altitude * .85, 2.5, Math.max(12,metres)) * dt / metres;
  pilotEye.addScaledVector(manualHeading, step * Math.min(1, thrust));
  pilotEye.x = THREE.MathUtils.clamp(pilotEye.x,-3,3);
  pilotEye.z = THREE.MathUtils.clamp(pilotEye.z,-3,3);
  pilotEye.y = Math.max(pilotEye.y + lift * step, pilotFloor(pilotEye.x,pilotEye.z) + .75 / metres);
  needsRender = true;
}

if (simulator) {
  const bindings = { ArrowUp: 'forward', w: 'forward', ArrowLeft: 'left', a: 'left',
    ArrowRight: 'right', d: 'right', q: 'down', e: 'up', '+': 'up', '=': 'up', '-': 'down' };
  canvas.addEventListener('keydown', event => {
    const command = bindings[event.key];
    if (!command || !canPilot()) return;
    event.preventDefault();
    if (!event.repeat) {
      holdFlight();
      flightKeys.add(command);
    }
  });
  window.addEventListener('keyup', event => flightKeys.delete(bindings[event.key]));
  window.addEventListener('blur', releaseThrust);
  document.addEventListener('visibilitychange', releaseThrust);
  for (const button of document.querySelectorAll('[data-flight]')) {
    button.style.touchAction = 'none';
    button.addEventListener('pointerdown', event => {
      if (!canPilot()) return;
      holdFlight();
      button.setPointerCapture(event.pointerId);
      flightKeys.add(button.dataset.flight);
    });
    button.addEventListener('lostpointercapture', () => flightKeys.delete(button.dataset.flight));
    button.addEventListener('click', event => {
      if (event.detail || !canPilot()) return;
      holdFlight();
      flightKeys.add(button.dataset.flight);
      setTimeout(() => flightKeys.delete(button.dataset.flight), 250);
    });
  }
}

function zoom(scale) {
  if (!asset) return;
  holdFlight();
  motion.distance = THREE.MathUtils.clamp(motion.distance * scale, .28, 10);
  needsRender = true;
}

function orbit(dx, dy) {
  holdFlight();
  motion.azimuth -= dx * .009;
  motion.elevation = THREE.MathUtils.clamp(motion.elevation + dy * .009,
    asset?.userData.caveCeiling ? -.75 : outdoorView() ? .22 : -1.45, asset?.userData.caveCeiling ? -.12 : 1.45);
  needsRender = true;
}

canvas.addEventListener('pointerdown', event => {
  if (pointer || event.button !== 0 || (simulator ? !canPilot() : !asset)) return;
  holdFlight();
  canvas.setPointerCapture(event.pointerId);
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
});
canvas.addEventListener('pointermove', event => {
  if (!pointer || pointer.id !== event.pointerId) return;
  const dx = event.clientX - pointer.x;
  const dy = event.clientY - pointer.y;
  if (simulator) {
    stick.turn = THREE.MathUtils.clamp(dx / 85, -1, 1);
    stick.thrust = THREE.MathUtils.clamp(-dy / 85, 0, 1);
    return;
  }
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  if (event.shiftKey) {
    const scale = motion.distance * .002;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1);
    target.addScaledVector(right, -dx * scale).addScaledVector(up, dy * scale);
    if (outdoorView()) target.clampScalar(-1, 1);
    needsRender = true;
  } else orbit(dx, dy);
});
canvas.addEventListener('lostpointercapture', () => { pointer = null; releaseThrust(); });
canvas.addEventListener('wheel', event => {
  if (simulator || !asset) return;
  event.preventDefault();
  zoom(Math.exp(THREE.MathUtils.clamp(event.deltaY, -200, 200) * .002));
}, { passive: false });
canvas.addEventListener('keydown', event => {
  if (simulator || !asset) return;
  const actions = { ArrowLeft: () => orbit(-16, 0), ArrowRight: () => orbit(16, 0),
    ArrowUp: () => orbit(0, -16), ArrowDown: () => orbit(0, 16), '+': () => zoom(.8),
    '=': () => zoom(.8), '-': () => zoom(1.25) };
  if (Object.hasOwn(actions, event.key)) {
    event.preventDefault();
    actions[event.key]();
  }
});
stopList.addEventListener('change', () => { stopMotion(); selectStop(stopList.value); });
modelList.addEventListener('change', () => { stopMotion(); selectStop(stopList.value, modelList.value, false); });
$('flyby').addEventListener('click', () => { stopMotion(); flyBy(); });
$('view-earth').addEventListener('click', () => {
  if (!anchor) return;
  stopMotion();
  viewingEarth = true;
  status('Site location on Earth');
});
$('pause').addEventListener('click', holdFlight);
if (!simulator) $('closer').addEventListener('click', () => zoom(.8));
if (!simulator) $('farther').addEventListener('click', () => zoom(1.25));
$('next').addEventListener('click', () => {
  stopMotion();
  const current = stops.findIndex(stop => String(stop.id) === stopList.value);
  const next = modeledStops.find(stop => stop.position > current) || modeledStops[0];
  selectStop(String(next.id));
});
function playList(control, items, stopLabel) {
  const wasPlaying = playlist?.control === control;
  stopMotion();
  if (wasPlaying) return;
  playlist = { control, items, index: 0 };
  $(control).textContent = stopLabel;
  flightControls();
  playStop();
}
$('demo').addEventListener('click', () => playList('demo', DEMO, 'Stop inspection demo'));
$('tour').addEventListener('click', () => playList('tour', modeledStops.map(stop => [stop.id]), 'Stop modeled route'));

$('manual').addEventListener('click', holdFlight);
$('resume').addEventListener('click', () => {
  if(underground){
    releaseThrust();
    guided=true;
    caveClock=0;
    $('navigationDrawer').open=false;
    caveControls();
    return;
  }
  if (!paused) return;
  window.tourMusic?.motion(true);
  releaseThrust();
  resetPilot();
  exitCity();
  const saved = paused;
  paused = null;
  playlist = { control: saved.control, items: saved.items, index: saved.index };
  flightControls();
  if (saved.loadId === loadId && saved.launch) {
    launch = { ...saved.launch, previous: null };
  } else if (saved.loadId === loadId && saved.transit) {
    transit = saved.transit;
    transit.previous = null;
  } else if (saved.loadId === loadId && saved.holdUntil) {
    holdPrevious = performance.now();
    holdUntil = saved.holdUntil + holdPrevious - saved.time;
  } else if (saved.loadId === loadId && saved.animation && asset) {
    const elapsed = saved.animation.elapsed;
    animation = { ...saved.animation, previous: performance.now(),
      elapsed };
    viewingEarth = false;
  } else {
    playStop(anchor);
  }
  ($('navigationDrawer') || document.querySelector('.navigation')).open = false;
});

async function start() {
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: !simulator, powerPreference: simulator ? 'high-performance' : 'default' });
  } catch {
    status('This browser could not start the 3D viewer.');
    return;
  }
  const resize = () => {
    renderer.setPixelRatio(simulator ? pixelRatio() : Math.min(devicePixelRatio, 1.5));
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
    needsRender = true;
  };
  new ResizeObserver(resize).observe(canvas);
  resize();
  renderer.setAnimationLoop(render);
  status('Loading tour stops…');
  const prepared = simulator && window.departureScene;
  delete window.departureScene;
  // A slow catalog should not keep the already textured launch scene hidden.
  if (prepared) prepared.then(scene => {
    if (scene.error || catalog || !firstFrame) return;
    drawLaunch(scene,0);
    needsRender = false;
    tourFrameReady();
  });
  const loadJson = async url => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(response.status);
    return response.json();
  };
  const [properties, library, placements, built, shortRoute, descriptions, surfaces] = await Promise.all([
    loadJson('../../catalog.json'), loadJson('models.json'), loadJson('anchors.json').catch(() => ({})),
    simulator ? loadJson('construction-dates.json').catch(() => ({})) : {},
    simulator ? loadJson('shortest-route.json').catch(() => null) : null,
    simulator ? loadJson('site-descriptions.json').catch(() => ({})) : {},
    simulator ? loadJson('survey-surfaces.json').catch(() => ({})) : {},
  ]);
  catalog = new Map(properties.map(site => [String(site.id), site]));
  previews = library;
  if (simulator) {
    const roaring='study-roaring-river.glb';
    previews[roaring]='specimens/'+roaring;
    placements[roaring]={lat:37.1865,lon:-86.1012,basis:'Mammoth Cave · study area only'};
    catalog.get('150')?.models.push({
      filename:roaring,name:'Roaring River · limestone erosion station',specimen:true,objectView:[0,2.78,0,2.12],
      notes:'Examine the pitted limestone beside the scale card and monitoring pins. This is a separate Roaring River research station, outside the River Styx flight. The enlarged surface uses 21,663 estimated 3D positions and the matching camera image. Gaps are interpolated and the pins are photographic details.',
      credit:'Rachel Bosch, Aaron Bird and Dylan J Ward (2026) · PANGAEA.915420 · frame 14 · cropped, meshed and reprojected',
      license:'CC BY 4.0',licenseUrl:'https://creativecommons.org/licenses/by/4.0/',
      source:'https://doi.org/10.1594/PANGAEA.915420',download:previews[roaring]
    });
    const paquime='study-paquime.glb';
    previews[paquime]='specimens/'+paquime;
    placements[paquime]={lat:30.3671065,lon:-107.9492531,basis:'Casas Grandes culture · comparative museum study'};
    catalog.get('560')?.models.push({
      filename:paquime,name:'Paquimé · Jar with Four Faces',specimen:true,sculpture:true,objectView:[0,3.07,0,1.82],
      notes:'Find the four raised noses around the neck. This 22.1 cm Casas Grandes vessel dates to about 1250–1450 CE. Its findspot is unconfirmed. The profile follows one photograph. Facial relief, repeated decoration and the interior are approximations.',
      credit:'The Metropolitan Museum of Art · 1979.206.1171 · CC0 photograph · reconstructed form',
      license:'CC0',licenseUrl:'https://creativecommons.org/publicdomain/zero/1.0/',
      source:'https://www.metmuseum.org/art/collection/search/313363',download:previews[paquime]
    });
    const jar='study-banchiang.glb';
    previews[jar]='specimens/'+jar;
    placements[jar]={lat:landmarks[575][0],lon:landmarks[575][1],basis:'Ban Chiang culture · comparative museum study'};
    catalog.get('575')?.models.push({
      filename:jar,name:'Ban Chiang · Red-painted jar',specimen:true,sculpture:true,objectView:[0,3.01,0,1.74],
      notes:'Look for white dots beside the red bands and diamonds at the neck. This 27.6 cm jar represents Ban Chiang culture, 300 BCE–200 CE. Its exact findspot is unconfirmed. The profile is reconstructed from one photograph. The mirrored rear and interior are illustrative.',
      credit:'The Metropolitan Museum of Art · 1987.424.9 · CC0 photograph · reconstructed form',
      license:'CC0',licenseUrl:'https://creativecommons.org/publicdomain/zero/1.0/',
      source:'https://www.metmuseum.org/art/collection/search/37408',download:previews[jar]
    });
    // Keep these normalized studies separate from the georeferenced landscape.
    for (const [id,key,name,file,author,view,notes] of [
      ['286','pieta','Michelangelo’s Pietà','Piet%C3%A0_(Michelangelo)','Scan the World',[0,2.54,0,2.28],
        'St Peter’s Basilica. Look at the folds that spread across Mary’s lap and support the figure of Christ. Michelangelo carved the group from a single block of marble.'],
      ['286','torso','Belvedere Torso','Belvedere_Torso','Scan the World',[.63,3.15,0,1.85],
        'Vatican Museums. Follow the twist from the seated legs through the ribs. The marble fragment bears the signature of Apollonios of Athens.'],
      ['970','venus','Venus of Willendorf','Venus_of_Willendorf','Unknown author · Scan the World collection',[0,3.08,0,1.5],
        'Found in 1908 at Willendorf II in the Wachau. The original is about 11 cm tall. Zoom in on the rows carved around the head of this limestone figure.'],
    ]) {
      const filename = 'study-' + key + '.glb';
      const location = id === '286' ? landmarks[id] :
        [48.323397,15.404266,'Willendorf findspot · OpenStreetMap node 1286265422'];
      placements[filename] = {lat:location[0],lon:location[1],basis:location[2]};
      previews[filename] = 'specimens/' + filename;
      catalog.get(id)?.models.push({
        filename, name, specimen:true, objectView:view, sculpture:true,
        notes: notes + ' Enlarged inspection view. Stone colour and shading are illustrative.',
        credit: author + ' · Wikimedia Commons · reoriented, shaded and compressed · CC BY-SA 4.0' +
          (id === '970' ? ' · location © OpenStreetMap contributors · ODbL' : ''),
        license:'CC BY-SA 4.0', licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',
        source:'https://commons.wikimedia.org/wiki/File:Scan_the_World_-_' + file + '.stl',
        download:previews[filename],
      });
    }
    const porto = 'porto-755.glb';
    previews[porto] = 'surfaces/' + porto;
    placements[porto] = {lat: 41.14013, lon: -8.60949, bearing: -13.5, douro: true,
      basis: 'Deck alignment from OpenStreetMap ways 165660757 and 165660759'};
    catalog.get('755')?.models.push({
      filename: porto, name: 'Luiz I Bridge · architectural reconstruction',
      metricScale: true, douro: true,
      coverage: 'Follow the 172 m iron arch across the Douro. The lower deck hangs from the arch and the upper deck carries the metro. This reconstruction uses published deck lengths and heights. Lattice details, foundations and riverbank profiles are approximate.',
      credit: 'Castalia Institute · alignment © OpenStreetMap contributors · ODbL',
      source: 'https://www.ulmaconstruction.com/en/projects/restoration-maintenance-works/bridge-luis-oporto-portugal',
      licenseUrl: 'https://www.openstreetmap.org/copyright',
    });
    for (const [id,slug,name,lat,lon,way,source,coverage] of [
      ['567','tiwanaku','Tiwanaku · Kalasasaya and the sunken temple',-16.554772,-68.673215,'155719387 and 74154904','https://whc.unesco.org/en/list/567/',
        'Follow the eastern steps at Kalasasaya, then look across to the lower court surrounded by 48 sandstone pillars. Mapped walls are aligned approximately to the aerial image. Pillar shapes, colours, elevations and the central stones are illustrative.'],
      ['1269','caral','Caral · Great Pyramid and circular plaza',-10.890552,-77.521663,'184350535 and 551337981','https://www.gob.pe/10734-ciudad-sagrada-de-caral',
        'Follow the stairs from the sunken circular plaza up the main pyramid. The central rise is about 29 m. This study uses the mapped footprint aligned approximately to the aerial image. Terraces, stair counts, summit rooms and finishes are illustrative.'],
      ['322','paharpur','Paharpur · Somapura Mahavihara',25.03122615,88.97689616,'397276965 and 1421924783','https://whc.unesco.org/en/list/322/',
        'Trace the cross-shaped shrine through three terraces, then look out to the enclosing ring of 177 cells. The shrine footprint and smaller ruins follow mapped outlines. The upper tiers, cell divisions, wall heights and brick colours are illustrative.'],
      ['1502','nalanda','Nalanda · monastery courtyards',25.137159,85.44298665,'76585088–76585106','https://www.isro.gov.in/media_isro/pdf/Publications/book/Atlasfinal28pril_2023spread.pdf#page=19',
        'Follow the repeated courtyards along the east side of the excavated complex. Monks lived in rooms around these courts. Fourteen mapped structures are represented here. The cell divisions, platforms and heights are simplified estimates.'],
      ['274','machu','Machu Picchu · citadel and terraces',machu.lat,machu.lon,null,'surfaces/machu-plan.json',
        'Trace the long retaining walls around the narrower clusters of rooms. This partial reconstruction follows 93 mapped ruin outlines and 189 walls. Wall heights, stone courses and colours are illustrative. The 30 m elevation grid smooths the terraces. See Model source for the mapped plan.'],
      ['1624','chankillo','Chankillo · Thirteen Towers',ridge.lat,ridge.lon,157857600,'https://whc.unesco.org/document/177744#page=232',
        'From the west, follow the gaps between towers along the ridge. They let observers track where the Sun rose throughout the year. The reconstruction uses estimated dimensions within published ranges. Stair details, masonry and positions are approximate. The 30 m terrain grid smooths the crest.'],
      ['91','arena','Rome · Colosseum',41.8902213,12.4923257,135619555,'https://colosseo-roma.it/en/explore/coliseum/architecture/',
        'Historical reconstruction. Count three tiers of arcades below the solid attic. Each tier repeats 80 bays. The continuous outer wall, seating and arena floor show an interpretation of the ancient building. The underground chambers and later damage are omitted.'],
      ['38','arena','El Jem · Amphitheatre of Thysdrus',35.2964186,10.7069437,218657180,'https://www.patrimoinedetunisie.com.tn/en/monuments/the-amphitheatre-of-thysdrus-el-jem/overview/',
        'Historical reconstruction. Follow the 64 bays around the three-storey facade and look down into the 64 by 39 metre arena. The model restores missing sections. Seats, columns and vault profiles are approximate.'],
      ['829','arena','Pompeii · Amphitheatre',40.7512731,14.4951876,28916746,'https://pompeiisites.org/wp-content/uploads/PompeiiMAP.pdf#page=2',
        'Historical reconstruction. Look for the paired stairways on the low exterior, then follow the seats below ground to the arena. The footprint and arena dimensions follow the park map. The six-metre recess, stairs, arches and seating are approximate.'],
      ['863','cuenca','Parque Calderón · New Cathedral of Cuenca',-2.8973853,-79.0054055,1081353723,'https://rest-dspace.ucuenca.edu.ec/server/api/core/bitstreams/43c86b5f-50ee-4321-b890-aa846dde48c7/content#page=70',
        'Look across Parque Calderón to the three large domes of the New Cathedral. The central dome rises to about 53 metres. The footprint and dome positions follow mapping and aerial imagery. The exterior, drum windows and vaulted side roofs are approximate.'],
      ['174','florence','Florence · Santa Maria del Fiore',43.773117,11.256171,'43768260, 166821303 and 251650632','https://duomo.firenze.it/en/40/dome',
        'Start at the octagonal baptistery, then compare Giotto’s square bell tower with Brunelleschi’s dome. Eight white ribs divide the tiled outer shell into sails that rise toward the marble lantern. The inner shell is hidden. This exterior reconstruction uses mapped outlines and published dimensions. Roof profiles, marble patterns and windows are approximate.'],
      ['395','pisa','Pisa · Piazza del Duomo',43.7235831,10.3953435,'22945162, 22945163 and 35667218–20','https://whc.unesco.org/en/list/395/',
        'Follow the freestanding bell tower’s six open galleries and compare its southward lean with the vertical walls of the cathedral. Look west to the circular baptistery and north to the rectangular Camposanto. This mapped reconstruction uses an approximate four-degree inclination. Roofs, column profiles, marble colours and heights are illustrative.'],
      ['642','prambanan','Prambanan · inner sanctuary',-7.75201246,110.491342,'555238515, 488891936–938, 488891940, 488891942 and 1264861037–38','https://prambanan.slemankab.go.id/candi-prambanan/',
        'Follow the central passage between two rows of temples. The 47 m Shiva shrine rises between Brahma and Vishnu, opposite three smaller shrines dedicated to their mounts. The two Apit shrines mark the ends of the passage. The eight towers use mapped centres and published dimensions. Roof profiles, stairways and masonry are approximate. Sculptures, reliefs and outlying shrines are omitted.'],
      ['592','borobudur','Borobudur · galleries and upper stupas',-7.607953,110.203825,'122741626, 888702915–919 and 570627807–809','https://whc.unesco.org/en/list/592/',
        'Follow the square galleries up to three circular terraces. Look for the change from diamond to square openings among the 72 smaller stupas. The 35.4 m reconstruction uses mapped outlines. Masonry, railings, stairways and stupa profiles are approximate. Individual reliefs and statues are omitted. The carved spout is a separate scan.'],
      ['1667','kohker','Koh Ker · Prasat Prang',13.783159,104.537352,'995200574 and 378425773','https://whc.unesco.org/document/190173#page=34',
        'Follow the broken eastern stair up the seven tiers. The long approach links the pyramid to Prasat Thom. The 64 m square base and 35 m rise follow the management plan. Terrace setbacks, stair damage, summit fragments and sandstone textures are approximate.'],
      ['64','tikal','Tikal · Temples I and II',17.222132,-89.623610,'157387707 and 157387708','https://www.mesoweb.com/Simposio/pdf/11/Gomez.1998.pdf#page=7',
        'Look across the Great Plaza from Temple I’s nine main terraces to the three broader terraces of Temple II. The facing stairways lead to roof combs with different profiles. This reconstruction uses published base measurements and total heights. Terrace setbacks, steps, masonry and summit details are approximate.'],
      ['114','persepolis','Apadana at Persepolis',29.935216,52.88963,95531802,'https://www.iranicaonline.org/articles/persepolis/',
        'Open-roof reconstruction. Follow the north and east stairs to a 60 m square audience hall. Thirty-six columns stood inside, with twelve more in each of three porticoes. Walls and towers are cut low for visibility. Capitals, finishes and stairs are simplified. See Science for the original stair relief.'],
      ['1455','susa','Apadana at Susa',32.19275,48.24934,378357186,'https://www.iranicaonline.org/articles/susa-iii-the-achaemenid-period/',
        'Open-roof reconstruction of the audience hall north of the palace courts. The 58 m central square sits within a 109 m plan. Look for three porticoes and corner chambers. The southern plan is uncertain. Walls are cut low and capitals, beams and colours are interpretive.'],
      ['278','ishtar','Ishtar Gate of Babylon',32.543643,44.422480,1229757668,'https://history.babyloniantwins.com/records-site/records/ishtar_gatehouses',
        'Historical exterior aligned to the Processional Way. Look through the smaller gate towards the taller inner gate across the open court. The tower widths and projections follow excavation records. Heights, colours and animal motifs are interpretive. The lion in Science comes from the wider ceremonial setting.'],
      ['517','olympia','Temple of Zeus at Olympia',37.637928,21.63031,146770889,'https://www.fhw.gr/olympics/ancient/en/topo_templeofzeus.html',
        'Historical exterior on the temple ruins. Count six Doric columns across each end and thirteen along each flank. The 10.53 m columns taper towards their capitals. Roof pitch, colours and cell walls are interpretive. The pediment sculptures are omitted.'],
      ['880','foxiang','Tower of Buddhist Incense',39.9978268,116.2679821,43977851,'https://www.unesco-hist.org/uploads/files/20160125/Fo%20Xiangge-Summer%20Palace.pdf',
        'Look for four sets of eaves on the three-storey octagonal pavilion. Its 20 m granite platform raises it above the slopes of Longevity Hill. The mapped stair runs guide the approach. Step heights, brackets and colours are approximate.'],
      ['1334','leifeng','Leifeng Pagoda',30.2338842,120.145013,229726934,'https://www.scirp.org/pdf/oalib2024%2011null_1111937.pdf',
        'This five-storey octagonal tower is the modern replacement above the historic remains. Its silhouette rises above West Lake on Sunset Hill. The 71.679 m overall height includes the base and spire. Roof profiles and gallery details are approximate.'],
      ['1113','chengqi','Chengqi Lou',24.6634997,117.0042755,878891273,'https://whc.unesco.org/uploads/nominations/1113.pdf#page=50',
        'Follow the four concentric rings inward from the 73 m outer wall to the ancestral hall. Four storeys of rooms open towards shared galleries. The inner rings descend in height. Room spacing, roof pitches, openings and the central hall are approximate.'],
      ['233','qutb','Qutb Minar',28.5244171,77.1854503,369140381,'https://whc.unesco.org/en/list/233/',
        'Follow the alternating rounded and angular flutes up the lower shaft. The five storeys rise 72.5 m. The shaft narrows from 14.32 m to 2.75 m in diameter. Balcony levels, brackets and stone colours are estimates. The bands mark the positions of decorative zones without reproducing inscriptions.'],
      ['1398','qabus','Gonbad-e Qābus',37.2580933,55.1690128,328041889,'https://whc.unesco.org/en/list/1398/',
        'Look for the ten projecting ribs beneath the cone. The model follows UNESCO’s 53 m overall height and taper from 17 to 15.5 m in diameter. Rib depth, brickwork and roof proportions are estimated. The darker bands indicate inscription zones.'],
      ['524','sanchi','Great Stupa at Sanchi',23.4793568,77.7396034,120391929,'https://whc.unesco.org/en/list/524/',
        'Four gateways lead to the circular path around the Great Stupa. Look above the dome for the square railing and three parasols. The body is 36.6 m across and 16.46 m high. Railings, steps and gateways are approximate. The model omits the narrative carvings visible in Street View.'],
    ]) {
      const filename = slug + '-' + id + '.glb';
      previews[filename] = 'surfaces/' + filename;
      placements[filename] = {lat,lon,basis:'Mapped footprint · OpenStreetMap way ' + way};
      if (['florence','pisa','cuenca'].includes(slug)) placements[filename].blocks = id;
      if (slug === 'arena') {
        placements[filename].bearing = {91:18.8, 38:-9.5, 829:60.9}[id];
        if (id === '829') Object.assign(placements[filename], {
          surveyGround:true, court:{x:0,z:0,ellipse:true,halfX:50,halfZ:34,depth:6}
        });
      }
      if (slug === 'tiwanaku') Object.assign(placements[filename], {
        surveyGround:true, court:{x:76.22,z:1,halfX:15,halfZ:17,depth:2.4}
      });
      if (slug === 'caral') Object.assign(placements[filename], {
        bearing:26.3,surveyGround:true,court:{x:7.5,z:35.745,radius:14,depth:2.4}
      });
      if (slug === 'machu') placements[filename] = machu;
      if (slug === 'chankillo') placements[filename] = ridge;
      // Inspect the carving here without flying to the property reference point.
      if (slug === 'borobudur') placements['borobudur-carved-spout-and-relief-photogrammetry.glb'] =
        {lat, lon, basis: 'Borobudur temple · carving inspection'};
      if (slug === 'kohker') placements[filename].bearing = -14.5;
      if (slug === 'tikal') placements[filename].bearing = 8.5;
      if (slug === 'persepolis') placements[filename].bearing = -18.5;
      if (slug === 'susa') Object.assign(placements[filename], {bearing:19, basis:'Approximate alignment to visible column bases north of the palace courts'});
      if (slug === 'ishtar') placements[filename].bearing = -14;
      if (slug === 'olympia') placements[filename].bearing = -7.3;
      // The southern stairs move the bounds centre 2.44 m from the tower.
      if (slug === 'foxiang') Object.assign(placements[filename], {
        lat: lat - 2.42/111195, lon: lon + .30/85200, bearing: -7
      });
      catalog.get(id)?.models.push({filename,name:name + ' · architectural reconstruction',
        source,coverage: placements[filename].blocks ? coverage + ' Nearby buildings use OpenStreetMap footprints. Missing heights, roof forms and windows are estimated.' : coverage,
        metricScale:true,grounded:!['chankillo','machu'].includes(slug),monument:slug,
        credit:'Castalia Institute · mapping © OpenStreetMap contributors · ODbL',
        licenseUrl:'https://www.openstreetmap.org/copyright'});
    }
    const maiden = 'baku-958.glb';
    previews[maiden] = 'surfaces/' + maiden;
    // The bounds centre lies 3.35 metres east of the cylindrical drum.
    placements[maiden] = {lat: 40.366148, lon: 49.837254, basis: 'OpenStreetMap footprint · way 299418016'};
    catalog.get('958')?.models.push({
      filename: maiden, name: 'Maiden Tower · architectural reconstruction',
      metricScale: true, grounded: true,
      coverage: 'Look for the projecting stone courses above the smooth lower drum and the long spur facing the Caspian Sea. This exterior uses the national UNESCO commission’s 28 m height and 16.5 m diameter. The Presidential Library gives 29.5 m. Openings, roof and masonry are illustrative.',
      credit: 'Castalia Institute · footprint © OpenStreetMap contributors · ODbL',
      source: 'https://unesco.az/en/articles/material_cultural_heritage/iceri-seher-qiz-qalasi-ve-sirvansahlar-saray-kompleksi',
      licenseUrl: 'https://www.openstreetmap.org/copyright',
    });
    // The catalogued aerial crop has a single long stairway under forest cover.
    // Use the four-stairway reconstruction in the open plaza for this flight.
    delete previews['chichen-itza-temple-aerial.glb'];
    const castillo = 'castillo-483.glb';
    previews[castillo] = 'surfaces/' + castillo;
    placements[castillo] = { lat: 20.682989, lon: -88.568641, basis: 'OpenStreetMap footprint centre' };
    catalog.get('483')?.models.push({
      filename: castillo, name: 'El Castillo · architectural reconstruction',
      metricScale: true, grounded: true,
      coverage: 'Approximate reconstruction with nine terraces, four stairways and a summit temple. The limestone texture is illustrative.',
      credit: 'Castalia Institute · footprint © OpenStreetMap contributors',
      source: '/puppets/chichen-itza/?view=map', licenseUrl: 'https://www.openstreetmap.org/copyright',
    });
    // The drone reconstruction depicts Parliament but was registered over the Abbey.
    // Keep it in the atlas only. The flight uses the actual OSGB survey window.
    delete previews['westminster-abbey.glb'];
    const filename = 'westminster-precinct-surface-1m.glb';
    previews[filename] = 'surfaces/westminster.glb';
    placements[filename] = {
      lat: 51.49987907, lon: -.12417507, bearing: 1.4724, basis: 'Survey grid',
      elevationMetres: 61.765, cityHeight: 107.72, cityDatum: 'Survey centre with EGM96 correction',
      occludeSurvey: true, cityFocusMetres: [-26, -22, -100],
    };
    const precinct = catalog.get('426')?.models.find(model => model.filename === filename);
    if (precinct) {
      precinct.name = 'Palace of Westminster and Westminster Bridge';
      precinct.terrain.window = [0, 100, 600, 700];
    }
  }
  if (simulator) {
    for (const site of properties) {
      for (const model of site.models) {
        const view = objectViews[model.filename];
        if (!view) continue;
        model.specimen = true;
        model.objectView = view;
        if (carvingViews[model.filename]) {
          previews[model.filename] = carvingBase + model.filename;
          model.credit += ' · Mesh compression, original color image, auxiliary maps omitted · ' + model.license;
        }
        if (model.filename === 'elephanta-main-cave-trimurti-photogrammetry.glb') {
          previews[model.filename] = 'surfaces/elephanta.glb';
          model.credit += ' · Filtered lighting normals and colours, compressed preview · CC BY 4.0';
        }
      }
    }
  }
  if (simulator) {
    // D6N012 has a local origin and no CRS. The Tholos and adjacent foundations
    // give a similarity fit to World Imagery. Scale and yaw are baked into the mesh.
    const filename = 'delphi-athena-pronaia-tholos-cloud.glb';
    const tholos = catalog.get('393')?.models.find(item => item.filename === filename);
    if (tholos) {
      previews[filename] = 'surfaces/tholos.glb';
      placements[filename] = {lat: 38.4801721, lon: 22.5078874, basis: 'Approximate aerial alignment'};
      delete tholos.points;
      tholos.metricScale = true;
      tholos.scanSurface = true;
      tholos.coverage = 'Tholos of Athena Pronaia. Partial photogrammetry reconstructed from the Open Heritage 3D survey. Scale and position estimated from aerial imagery.';
      tholos.credit += ' · Cropped, aligned and triangulated with filtered survey colours · CC BY-NC';
    }
  }
  // Use measured surface reconstructions in flight. Keep the original scan in the atlas.
  if (simulator) {
    for (const [id, names] of [
      ['492', ['taos-pueblo-north-house', 'taos-pueblo-south-house']],
      ['27', ['mesa-verde-spruce-tree-house-masonry']],
    ]) {
      for (const name of names) {
        const model = catalog.get(id)?.models.find(item => item.filename === name + '-oh3d.glb');
        if (!model) continue;
        previews[model.filename] = id === '27' ? 'surfaces/mesa-ledge.glb' : 'surfaces/' + name + '.glb';
        delete model.points;
        model.scanSurface = true;
        model.credit += ' · Triangulated scan with filtered survey colours · CC BY-NC-SA 4.0';
        model.coverage = 'Partial reconstruction from a terrestrial laser scan. Survey colours are filtered and gaps interpolated. Placement is approximate.';
        if (model.alcove) model.coverage += " The ledge uses low survey returns on a 20 cm grid. Gaps, the sandstone edge tint, upper rock infill and the rear recess are illustrative.";
        if (model.alcove) {
          model.inspectionSector = {azimuth: -1.57, sweep: .34};
          // Open Heritage 3D 5vwp-yh91 boundingBox.min[2] + the crop offset.
          // Its occupation surface is 3.54 m above the cropped floor.
          const site = placements[model.filename];
          Object.assign(site, {surveyGround:true, elevationGrid:southwest.spruce,
            ledgeMetres:2077.255 + 11.497 + 3.54});
          model.credit += ' · Surrounding terrain from USGS 3DEP, 1 m';
        }
      }
    }
  }
  if (simulator) {
    const pueblo = catalog.get('492');
    const north = pueblo?.models.find(m => m.filename === 'taos-pueblo-north-house-oh3d.glb');
    if (north) {
      // Retain the original crop at its own anchor. Its walls match the west
      // side of the plaza, outside the mapped Hlauuma footprint.
      const west = 'taos-west-plaza.glb';
      previews[west] = previews[north.filename];
      placements[west] = placements[north.filename];
      pueblo.models.push({...north, filename: west, name: 'Taos Pueblo · western plaza buildings'});
      previews[north.filename] = 'surfaces/taos-hlauuma.glb';
      placements[north.filename] = {lat: 36.439540, lon: -105.545063, bearing: .37,
        basis: 'Approximate alignment to plaza buildings'};
      north.plazaFace = true;
      for (const item of pueblo.models.filter(m => m.scanSurface && placements[m.filename])) {
        Object.assign(placements[item.filename], {surveyGround:true, elevationGrid:southwest.taos});
        item.credit += ' · Surrounding terrain from USGS 3DEP, 1 m';
      }
      north.coverage = 'The stepped adobe terraces of Hlauuma face south across the plaza. This partial surface uses the Open Heritage 3D laser survey at approximately 7.7 cm nominal spacing. Survey colours are filtered. Roofs and rear walls have gaps and the map alignment is approximate.';
    }
  }
  // The original quarry/shore export requests frequently outlasted the approach.
  // Reuse the same regional grid extents with the bounded tile loader.
  for (const name of ['walcott-quarry-textured-terrain.glb', 'monmouth-beach-pavement-terrain.glb']) {
    const detail = placements[name]?.regionalImagery;
    if (detail?.url?.includes('/World_Imagery/MapServer/export')) detail.tiled = true;
  }
  if (simulator) {
    for (const id of ['669', '1217']) {
      for (const model of catalog.get(id)?.models || []) {
        const file = model.filename;
        if (!file.endsWith('-geoeuskadi-1m.glb') && file !== 'vizcaya-bridge-banks-1m.glb') continue;
        previews[file] = 'surfaces/' + file;
        placements[file].occludeSurvey = true;
        model.tourDetail = true;
        model.bridgeSpan = id === '1217';
        if (model.bridgeSpan) {
          model.name = 'Vizcaya Bridge and riverbanks';
          model.coverage = 'One-metre survey of the riverbanks with an approximate reconstruction of the span, lattice towers, cables and ferry. The ferry position is illustrative.';
        }
      }
    }
  }
  // Keep the archive point records intact. Only substitute verified, indexed
  // surface previews in the simulator, with the filtered mesh's height datum.
  for (const [filename, grid] of Object.entries(surfaces)) {
    // The Spanish flight crops use their own georeferenced orthophotos.
    if (grid.ortho && simulator) {
      const property = catalog.get(grid.site);
      if (!property) continue;
      const credit = '© Instituto Geográfico Nacional de España · PNOA';
      property.models.push({
        filename, name: grid.landmark, credit, license: 'CC BY 4.0',
        licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
        source: 'https://pnoa.ign.es/web/portal/pnoa-lidar/productos-a-descarga',
        coverage: 'Airborne lidar and national aerial photography',
      });
      placements[filename] = {
        basis: 'Survey grid', lat: grid.lat, lon: grid.lon, bearing: grid.bearing,
        overviewDistance: grid.distance,
        regionalImagery: { ...grid.ortho, preloadApproach: true, url: new URL(grid.ortho.url, document.baseURI).href },
      };
    }
    const model = catalog.get(grid.site)?.models.find(item => item.filename === filename);
    const placement = placements[filename];
    if (!model || !placement || !grid.triangles || !Number.isFinite(grid.elevation)) continue;
    previews[filename] = 'surfaces/' + filename;
    model.triangles = grid.triangles;
    model.surfaceWidth = Math.max(grid.width, grid.height) * grid.step;
    model.terrain = { resolutionMeters: grid.step, window: [0, 0, grid.width, grid.height] };
    model.tourDetail = true;
    if (!grid.ortho) model.credit += ' · Filtered airborne lidar surface · ' + model.license;
    model.coverage = 'Partial surface survey at ' + grid.step + ' m grid spacing. Aerial imagery covers the terrain and rooftops. Vertical faces and overhangs are approximate.';
    placement.occludeSurvey = true;
    placement.elevationMetres = grid.elevation;
    // A replacement crop can be centred away from the original atlas grid.
    if (grid.ortho) {
      model.credit += ' · ' + model.license;
      model.coverage = 'Surface built from 5 m ground and surface elevations and 2.5 m building heights. The aerial photograph shows finer detail. Arches and vertical faces are approximate.';
    } else if (grid.landmark && Number.isFinite(grid.lat) && Number.isFinite(grid.lon)) {
      Object.assign(placement, { lat: grid.lat, lon: grid.lon, overviewDistance: grid.site === '353' ? 1.36 : 1.9 });
      if (simulator && filename === 'mesa-verde-cliff-palace-usgs-terrain-1m.glb') {
        // Render one continuous DEM. Its projected centre, rather than the
        // midpoint of the crop extrema, supplies the local vertical origin.
        model.regionalGround = true;
        Object.assign(placement, {elevationGrid:southwest.cliff, surveyGround:true,
          // Radius of the original 279 m square survey in metres. Preserve
          // the camera scale independently of the optional atlas download.
          metresPerUnit:Math.hypot(65535,26023,65535)*.00425726734/2,
          bearing:0, cliffPalace:true,blocks:'27'});
        delete placement.elevationMetres;
      }
      model.name = grid.landmark;
      model.credit += ' · ' + grid.sources.join(', ');
      model.coverage = grid.site === '353'
        ? 'One-metre USGS terrain with aerial photography of Pueblo Bonito. The photograph shows the rooms and plazas. Street View shows the standing walls.'
        : 'One-metre USGS terrain of the canyon rim with illustrative sandstone textures on steep faces. Cliff Palace is reconstructed from the Fuller ground plan (Fewkes, 1911, plate 8). The alcove, terraces, registration and surviving wall heights are approximate.';
    } else if (grid.site === '373' && Number.isFinite(grid.lat) && Number.isFinite(grid.lon)) {
      Object.assign(placement, { lat: grid.lat, lon: grid.lon });
      if (filename.startsWith('avebury-')) placement.overviewDistance = 2.18;
      model.credit += ' · ' + grid.sources.join(', ');
      model.coverage = filename.startsWith('stonehenge-')
        ? 'One-metre lidar surface of the stone circle. The aerial view shows the tops of the stones. Gaps under lintels are unresolved.'
        : 'One-metre bare-earth survey of the Avebury bank and ditch with aerial imagery. Buildings and individual stones appear in the photograph.';
    }
  }
  if (simulator) {
    for (const [id,file,grid,key,coverage] of [
      ['308','yosemite-el-capitan-1m.glb',elCapitan,'elCapitan',
        'El Capitan and the valley floor. Steep granite faces use illustrative rock texture where overhead imagery stretches.'],
      ['75','grand-canyon-south-rim-1m.glb',grandCanyon,'grandCanyon',
        'Follow the South Rim from the canyon side. Trace the resistant ledges above the gentler slopes. Rock colours and banding on steep faces are illustrative.'],
    ]) {
      const model = catalog.get(id)?.models.find(item => item.filename === file);
      if (!model || !placements[file]) continue;
      model.regionalGround = true;
      model.coverage = coverage + ' USGS 3DEP one-metre lidar resampled at two metres in the central area.';
      Object.assign(placements[file], {rimGrid:true, [key]:true, bearing:0, elevationGrid:grid, metresPerUnit:1000});
      delete placements[file].elevationMetres;
    }
  }
  if (simulator) {
    for (const [id,filename,focus,description] of [
      ['198','cahokia-monks-mound-usgs-terrain-1m.glb',[0,185],
        'Look for the stepped terraces of Monks Mound, then follow the southern ramp toward the plaza.'],
      ['1435','poverty-point-earthworks-usgs-terrain-1m.glb',[-65,100],
        'Follow the curved parallel ridges across the field, then look west toward the much taller Mound A.'],
      ['1689','fort-ancient-usgs-terrain-1m.glb',[0,10],
        'Follow the narrow earthen banks around the plateau and look for the ravines that bound the enclosure.'],
    ]) {
      const model = catalog.get(id)?.models.find(item => item.filename === filename);
      if (!model || !placements[filename]) continue;
      model.regionalGround = true;
      model.coverage = description + ' One-metre USGS 3DEP terrain. Low-angle shading highlights slopes at true vertical scale.';
      Object.assign(placements[filename], {rimGrid:true, earthwork:id, bearing:0, elevationGrid:earthworks[id], metresPerUnit:400,
        regionalImagery:siteImagery(placements[filename].lat-focus[1]/111195,
          placements[filename].lon+focus[0]/(111195*Math.cos(THREE.MathUtils.degToRad(placements[filename].lat))), null, 720)});
      delete placements[filename].elevationMetres;
    }
  }
  if (simulator) {
    for (const [id,filename,east,span,description] of [
      ['28','yellowstone-old-faithful-1m.glb',0,230,
        'Look for the pale mineral deposits around Old Faithful. The simulated eruption is compressed in time and rises about 40 metres.'],
      ['151','olympic-hoh-rain-forest-1m.glb',0,720,
        'Follow the edge of the Hoh rain forest where the river shifts between gravel bars. Compare tall crowns along the bank with the open river channel.'],
      ['354','glacier-wild-goose-island-usgs-terrain-1m.glb',0,140,
        'Wild Goose Island in Saint Mary Lake. The USGS grid treats this islet as water. Its shoreline and spot elevation come from OpenStreetMap, with an approximate slope to the lake.'],
      ['150','mammoth-cave-historic-entrance-usgs-terrain-1m.glb',237,330,
        'Follow the Historic Entrance into Houchins’ Narrows, the Rotunda and Broadway. The wooded stairway and underground flight are reconstructions based on the USGS route map and published chamber dimensions.'],
    ]) {
      const model = catalog.get(id)?.models.find(item => item.filename === filename);
      if (!model || !placements[filename]) continue;
      const grid = parks[id];
      model.regionalGround = true;
      model.coverage = description + ' One-metre USGS terrain with canopy peaks estimated from airborne lidar. Tree forms and colours are illustrative.';
      if(id==='150'||id==='28')model.credit+=' · Building exclusion masks © OpenStreetMap contributors, ODbL';
      if(id==='151')model.credit+=' · River boundary © OpenStreetMap contributors, ODbL';
      if (id==='354') model.credit += ' · Shoreline © OpenStreetMap contributors, ODbL, way 82796236';
      Object.assign(placements[filename], {rimGrid:true, park:id, canopy:true, blocks:id, bearing:0, elevationGrid:grid, metresPerUnit:400,
        lat:grid.lat, lon:grid.lon, regionalImagery:siteImagery(grid.lat,
          grid.lon+east/(111195*Math.cos(THREE.MathUtils.degToRad(grid.lat))),null,span)});
      delete placements[filename].elevationMetres;
    }
  }
  if (simulator) {
    for (const [id,file,note] of [
      ['78','independence-hall-precinct-usgs-terrain-1m.glb',
        'Compare the lower wings with the central hall. The south tower rises to a white clock stage and steeple. Overall tower height follows the National Park Service measurement of 51.39 m.'],
      ['1466','mission-san-jose-usgs-terrain-1m.glb',
        'Follow the low residential quarters around the plaza to the bell tower of Mission San José. The church dome marks the crossing. The church is reconstructed from its mapped footprint and National Park Service dimensions.'],
      ['1468','bethlehem-moravian-settlement-usgs-terrain-1m.glb',
        'Look for the round cupola above the long gabled roof of Central Moravian Church. Follow the slope towards the buildings along the creek.'],
    ]) {
      const model=catalog.get(id)?.models.find(m=>m.filename===file);
      if (!model || !placements[file]) continue;
      const grid=districts[id];
      model.regionalGround=true;
      model.coverage=note+' Mapped footprints on one-metre USGS terrain. Roof details, façades and unmeasured heights are illustrative.';
      Object.assign(placements[file], {rimGrid:true, surveyGround:true, precinct:id, blocks:id, note, bearing:0,
        elevationGrid:grid, metresPerUnit:400, regionalImagery:siteImagery(grid.lat,grid.lon,null,475)});
      delete placements[file].elevationMetres;
    }
  }
  if(simulator){
    const missions=catalog.get('1466')?.models;
    // Keep San José as the entry stop. Each additional church has a dedicated survey.
    for(const [key,slug,missionView,note] of [
      ['14661','concepcion',[103,-54,-1.28,.139],'Look between the two bell towers towards the dome over the crossing.'],
      ['14665','valero',[163,12,-1.54,.13],'Follow the Long Barrack across the plaza to the curved parapet of the Alamo church.'],
      ['14664','san-juan',[75,-89,-1.35,.113],'Look for the bell wall along the narrow white church of San Juan.'],
      ['14662','espada',[-100,-32,1.47,.125],'Follow the long wing to the bell wall at the end of the Espada chapel.']
    ]){
      const file='mission-'+slug+'-usgs-terrain-1m.glb';
      const model=missions?.find(m=>m.filename===file), grid=districts[key];
      if(!model || !placements[file] || !grid)continue;
      model.regionalGround=model.tourDetail=true;
      model.coverage=note+' OpenStreetMap footprints on one-metre USGS terrain. Heights, materials and architectural details are illustrative.';
      Object.assign(placements[file], {lat:grid.lat,lon:grid.lon,rimGrid:true,surveyGround:true,precinct:key,blocks:key,note,missionView,bearing:0,
        elevationGrid:grid,metresPerUnit:400,regionalImagery:siteImagery(grid.lat,grid.lon,null,475)});
      delete placements[file].elevationMetres;
      missions.push(...missions.splice(missions.indexOf(model),1));
    }
  }
  if(simulator){
    // Centre, travel vector (metres east/south), heading, range and pitch.
    // Follow the surveyed banks even where the modern land cover obscures them.
    const ohio=catalog.get('1689')?.models;
    for(const [key,slug,bankView,note] of [
      ['16897','seip-earthworks',[-22,-44,105,-22,-.52,.54,.48],
        'Find the prominent elongated mound and follow its long axis within the broader enclosure.'],
      ['16894','hopewell-mound-group',[55,22,260,-40,.25,1.02,.69],
        'Follow the terrace below the wooded bluff. Much of the enclosure is faint in the present ground surface.'],
      ['16895','mound-city',[-30,266,48,-74,-.39,.73,.72],
        'Trace the enclosing bank, then compare the sizes and spacing of the mounds inside it.'],
      ['16893','hopeton-earthworks',[213,-143,180,-64,.48,1.4,.92],
        'Look across the fields for the faint circular bank and adjoining straight earthworks.'],
      ['16892','high-bank-works',[-69,8,95,178,-.56,1.37,.89],
        'Look for the faint circle and angled banks on the terrace. Field boundaries also cross the survey.'],
      ['16891','great-circle-earthworks',[-70,12,130,-33,.86,1.35,.86],
        'Follow the circular bank and inner ditch towards the opening on the northeast side.'],
      ['16896','octagon-earthworks',[-42,34,334,-232,.44,1.26,.98],
        'Follow the parallel banks from the circular enclosure to the eight-sided enclosure.']
    ]){
      const file=slug+'-usgs-terrain-1m.glb';
      const model=ohio?.find(m=>m.filename===file), grid=earthworks[key];
      if(!model || !placements[file] || !grid)continue;
      model.regionalGround=model.tourDetail=true;
      model.coverage=note+' One-metre USGS 3DEP terrain. Low-angle shading highlights measured relief at true vertical scale.';
      Object.assign(placements[file],{rimGrid:true,earthwork:key,bankView,note,bearing:0,
        elevationGrid:grid,metresPerUnit:400,lat:grid.lat,lon:grid.lon,
        regionalImagery:siteImagery(grid.lat-bankView[1]/111195,
          grid.lon+bankView[0]/(111195*Math.cos(THREE.MathUtils.degToRad(grid.lat))),null,bankView[5]<.8?330:590)});
      delete placements[file].elevationMetres;
      ohio.push(...ohio.splice(ohio.indexOf(model),1));
    }
  }
  if(simulator){
    for(const [key,file,note] of [
      ['353','aztec-ruins-usgs-terrain-1m.glb','Look for the reconstructed Great Kiva inside the plaza of Aztec West. The perimeter follows mapped outlines. Interior rooms are visible in the aerial photograph.'],
      ['3531','chaco-canyon-usgs-terrain-1m.glb','Trace Pueblo Bonito’s arc of rooms around the plazas and compare the circular kivas with the rectangular rooms.']
    ]){
      const model=catalog.get('353')?.models.find(m=>m.filename===file),grid=districts[key];
      if(!model || !placements[file] || !grid)continue;
      model.regionalGround=true;
      model.tourDetail=key==='3531';
      model.coverage=note+' One-metre USGS terrain with mapped masonry. Wall heights, widths and finishes are illustrative.'+(key==='3531'?' Steep faces use illustrative sandstone.':'');
      Object.assign(placements[file],{rimGrid:true,surveyGround:true,precinct:key,blocks:key,note,bearing:0,
        elevationGrid:grid,metresPerUnit:400,lat:grid.lat,lon:grid.lon,
        regionalImagery:siteImagery(grid.lat,grid.lon,null,340)});
      delete placements[file].elevationMetres;
    }
  }
  if(simulator){
    for(const [key,file,east,south,note] of [
      ['442','monticello-usgs-terrain-1m.glb',74,-191,'Approach from the west lawn. Look for the low dome above the portico and the chimneys grouped around it.'],
      ['4421','university-of-virginia-usgs-terrain-1m.glb',2,-128,'Follow the Lawn to the Rotunda. Compare its circular plan and tall columned entrance with the lower dome and portico at Monticello.']
    ]){
      const model=catalog.get('442')?.models.find(m=>m.filename===file),grid=districts[key];
      if(!model || !placements[file] || !grid)continue;
      model.regionalGround=true;
      model.tourDetail=key==='4421';
      model.name=key==='442'?'Monticello':'University of Virginia · Rotunda and Lawn';
      model.coverage=note+' One-metre USGS terrain and mapped building and column footprints. Heights, materials and architectural details are approximate.';
      Object.assign(placements[file],{rimGrid:true,surveyGround:true,precinct:key,blocks:key,note,bearing:0,
        elevationGrid:grid,metresPerUnit:400,lat:grid.lat,lon:grid.lon,
        regionalImagery:siteImagery(grid.lat-south*grid.latStep,grid.lon+east*grid.lonStep,null,310)});
      delete placements[file].elevationMetres;
    }
  }
  if(simulator){
    for(const [id,slug,title,note] of [
      ['134','fern-canyon','Fern Canyon','Look for the narrow gap in the canopy where Home Creek cuts through the forest.'],
      ['1341','tall-trees-grove','Tall Trees Grove','Compare the tallest crowns on the floodplain with the lower canopy along Redwood Creek.']
    ]){
      const file='redwood-'+slug+'-usgs-terrain-1m.glb',grid=parks[id];
      const model=catalog.get('134')?.models.find(m=>m.filename===file);
      if(!model || !grid || !placements[file])continue;
      model.regionalGround=true;
      model.tourDetail=id==='1341';
      model.name=title;
      model.coverage=note+' Heights and crown positions estimated from USGS airborne lidar on one-metre terrain. Individual trunks, branch shapes and colours are illustrative.';
      model.credit+=' · USGS 3DEP CA NorthernCA 5 B22';
      Object.assign(placements[file],{park:id,blocks:id,canopy:true,note,rimGrid:true,bearing:0,
        elevationGrid:grid,metresPerUnit:400,lat:grid.lat,lon:grid.lon,
        regionalImagery:siteImagery(grid.lat,grid.lon-(id==='134'?175:0)*grid.lonStep,null,520)});
      delete placements[file].elevationMetres;
    }
  }
  if(simulator){
    const file='fallingwater-usgs-terrain-1m.glb',grid=districts['1496'];
    const model=catalog.get('1496')?.models.find(m=>m.filename===file);
    if(model && grid && placements[file]){
      const note='Follow Bear Run upstream to the stacked terraces of Fallingwater. Look beneath the projecting concrete slabs for the stone supports set back from the edges.';
      model.regionalGround=true;
      model.name='Fallingwater · Bear Run';
      model.coverage=note+' Mapped footprint and USGS lidar on one-metre terrain. Floor levels, façade details, trees and water are approximate. The downstream view is cleared for inspection.';
      model.credit+=' · OpenStreetMap contributors, ODbL · USGS Western Pennsylvania 2019';
      Object.assign(placements[file],{precinct:'1496',blocks:'1496',rimGrid:true,surveyGround:true,note,bearing:0,
        elevationGrid:grid,metresPerUnit:400,lat:grid.lat,lon:grid.lon,
        regionalImagery:siteImagery(grid.lat,grid.lon,null,260)});
      delete placements[file].elevationMetres;
    }
  }
  if(simulator){
    const museum='guggenheim-usgs-terrain-1m.glb';
    if(districts['14967']){
      placements[museum]={basis:'Survey grid'};
      catalog.get('1496')?.models.push({filename:museum,credit:'USGS 3DEP · Reconstructed exterior',
        source:'https://www.guggenheim.org/articles/checklist/your-guide-to-the-guggenheims-secret-language',
        licenseUrl:'https://www.openstreetmap.org/copyright'});
    }
    for(const [key,slug,title,note] of [
      ['14967','guggenheim','Solomon R. Guggenheim Museum','Follow the widening spiral up six levels to the skylight, about 29 metres above the rotunda floor. Compare the curved galleries with the rectangular tower behind them.'],
      ['14961','robie-house','Frederick C. Robie House','Look for the long roof projecting beyond the walls and the horizontal bands of windows and masonry.'],
      ['14962','unity-temple','Unity Temple','Compare the high sanctuary with the lower Unity House behind it. Look for windows set high beneath the concrete roof.'],
      ['14963','herbert-jacobs-house','Herbert and Katherine Jacobs House','Follow the two low wings around the garden. The street side is sheltered while the garden side opens through bands of glass.'],
      ['14964','taliesin','Taliesin','Trace the connected roofs around the courtyard and see how the wings follow the hillside. The roof surface uses airborne lidar with interpolated gaps.'],
      ['14965','hollyhock-house','Hollyhock House','Look down into the open courtyard, then follow the repeating abstract flower pattern along the concrete facade.'],
      ['14966','taliesin-west','Taliesin West','Follow the low roofs across the desert slope. Wright used local stone set into concrete, redwood beams and canvas to bring light into the rooms.']
    ]){
      const file=slug+'-usgs-terrain-1m.glb',grid=districts[key];
      const model=catalog.get('1496')?.models.find(m=>m.filename===file);
      if(!model || !placements[file] || !grid)continue;
      model.regionalGround=model.tourDetail=true;
      model.name=title;
      model.coverage=note+' Mapped footprints on one-metre USGS terrain. Roof heights estimated from airborne lidar. Architectural details and finishes are illustrative.';
      model.credit+=' · OpenStreetMap contributors, ODbL · USGS '+({14965:'Los Angeles',14966:'Maricopa and Pinal',14967:'New York City'}[key] || (+key>=14963?'Wisconsin':'Cook County'))+' lidar';
      Object.assign(placements[file],{precinct:key,blocks:key,chicago:true,rimGrid:true,surveyGround:true,note,bearing:0,
        elevationGrid:grid,metresPerUnit:400,lat:grid.lat,lon:grid.lon,
        regionalImagery:siteImagery(grid.lat,grid.lon,null,275)});
      delete placements[file].elevationMetres;
    }
  }
  anchors = placements;
  constructionDates = built;
  siteDescriptions = descriptions;
  stops = window.nautilusHeritage.sites;
  const byId = new Map(stops.map(stop => [String(stop.id), stop]));
  const validRoute = shortRoute?.siteOrder?.length === stops.length &&
    new Set(shortRoute.siteOrder).size === stops.length && shortRoute.siteOrder.every(id => byId.has(id));
  if (validRoute) stops = shortRoute.siteOrder.map(id => byId.get(id));
  modeledStops = [];
  stops.forEach((stop, position) => {
    const id = String(stop.id);
    const available = availableModels(id).length;
    if (available) modeledStops.push({ id, position });
    stopList.add(new Option((position + 1) + ' · ' + stop.name + (available ? '' : ' · model unavailable'), id));
  });
  stopList.disabled = false;
  $('availability').textContent = modeledStops.length.toLocaleString() + ' of ' +
    stops.length.toLocaleString() + ' tour stops have interactive models.';
  $('next').disabled = !modeledStops.length;
  $('tour').disabled = !modeledStops.length;
  $('demo').disabled = !DEMO.every(([id, name]) => availableModels(id).some(model => model.filename === name));
  const requested = new URLSearchParams(location.search).get('site');
  const found = [...stopList.options].some(option => option.value === requested) &&
    (!simulator || Boolean(destination(requested)));
  const initial = found ? requested : DEMO[0][0];
  if (simulator) {
    const items = stops.flatMap(stop => {
      const id = String(stop.id);
      const models = availableModels(id);
      const primary = modelForStop(models);
      const details = models.filter(model => model !== primary && (model.specimen || model.tourDetail));
      return [[id], ...details.map(model => [id, model.filename])];
    });
    // Resolve deep links only against stops already in this property's flight plan.
    const detail = new URLSearchParams(location.search).get('model');
    let index = found ? items.findIndex(([id]) => id === requested) : 0;
    if (found && detail) {
      const specific = items.findIndex(([id, filename]) => id === requested && filename &&
        (filename === detail || surfaces[filename]?.landmark?.toLowerCase().replaceAll(' ', '-') === detail));
      if (specific >= 0) index = specific;
    }
    playlist = { control: 'simulator', items, index };
    if (!found) {
      await prepareDriveway(playlist, validRoute, shortRoute, prepared);
      return;
    }
    if (validRoute) {
      import('/lcars/saucer-terrain.js').then(({ monumentDriveway }) => {
        navigation.setRoute([{ lat: monumentDriveway.latitude, lon: monumentDriveway.longitude },
          ...stops.map(stop => destination(String(stop.id)))], shortRoute.distanceKm);
      }).catch(() => {});
    }
    flightControls();
    await playStop();
    return;
  }
  await selectStop(initial, found ? undefined : DEMO[0][1]);
}
start().catch(() => {
  const message = 'The tour catalog could not load. Reload the page to try again.';
  status(message);
  if (simulator) {
    $('tour-startup').hidden = false;
    $('startup-message').textContent = message;
    $('restart-tour').hidden = false;
  }
});
