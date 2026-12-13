import * as THREE from '../vendor/three.module.js';
import { hullLengthScale } from '../models/aluminum-saucer.js?v=321';
import { createDigestiveFeatures } from './digestive-features.js';
import { setWindowCamera } from '../saucer-projection.js?v=280';

const SIDES = 48;

function lumenGeometry(path, stations, frames, rings) {
  const points = [], uv = [], faces = [];
  const point = new THREE.Vector3(), normal = new THREE.Vector3();
  const radii = stations.map((_, i) => {
    const neighbors = stations.slice(Math.max(0, i - 2), i + 3).map(item => item[3]).sort((a, b) => a - b);
    return neighbors[Math.floor(neighbors.length / 2)];
  });

  for (let i = 0; i <= rings; i++) {
    const progress = i / rings;
    const station = path.getUtoTmapping(progress) * (radii.length - 1);
    const from = Math.floor(station);
    const radius = THREE.MathUtils.lerp(radii[from], radii[Math.min(from + 1, radii.length - 1)], station - from);
    const center = path.getPointAt(progress);
    for (let j = 0; j <= SIDES; j++) {
      const angle = j / SIDES * 2 * Math.PI;
      normal.copy(frames.normals[i]).multiplyScalar(-Math.cos(angle))
        .addScaledVector(frames.binormals[i], Math.sin(angle));
      point.copy(center).addScaledVector(normal, radius);
      points.push(...point);
      uv.push(progress, j / SIDES);
      if (i && j) {
        const last = i * (SIDES + 1) + j;
        const previous = last - SIDES - 1;
        faces.push(previous - 1, last - 1, previous, last - 1, last, previous);
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const normals = geometry.attributes.normal;
  const edge = new THREE.Vector3();
  for (let ring = 0; ring <= rings; ring++) {
    const first = ring * (SIDES + 1);
    const last = first + SIDES;
    normal.fromBufferAttribute(normals, first).add(edge.fromBufferAttribute(normals, last)).normalize();
    normals.setXYZ(first, normal.x, normal.y, normal.z);
    normals.setXYZ(last, normal.x, normal.y, normal.z);
  }
  return geometry;
}

const digestiveStations = [
  [0,0,.067,.029],[0,0,.047,.029],[0,-.004,.026,.026],[0,-.008,.006,.020],
  [0,-.023,-.009,.012],[0,-.041,-.015,.010],[0,-.061,-.017,.010],
  [0,-.094,-.018,.010],[0,-.122,-.017,.011],[.002,-.160,-.015,.011],
  [.004,-.194,-.011,.011],[.009,-.226,-.009,.011],[.017,-.253,-.005,.012],
  [.026,-.272,.004,.014],[.037,-.290,.016,.019],[.046,-.313,.024,.032],
  [.052,-.338,.026,.043],[.057,-.363,.026,.050],[.048,-.386,.032,.046],
  [.029,-.398,.040,.037],[.009,-.403,.045,.027],[-.005,-.397,.046,.021]
];

const digestiveSegments = [
  { start: 0, title: 'Mouth', sample: 'oral' },
  { start: 4, title: 'Pharynx' },
  { start: 6, title: 'Esophagus' },
  { start: 14, title: 'Stomach', sample: 'stomach' },
  { title: 'Duodenum', sample: 'smallGut', points: [
    [-.024,-.408,.048,.013],[-.052,-.432,.045,.016],
    [-.058,-.467,.036,.016],[-.042,-.489,.023,.015],[-.008,-.492,.016,.015]
  ] },
  { title: 'Jejunum', sample: 'smallGut', points: [
    [.040,-.490,.017,.015],[.077,-.480,.037,.015],[.095,-.494,.071,.015],
    [.073,-.520,.089,.015],[.028,-.525,.086,.015],[-.032,-.521,.082,.015],
    [-.078,-.532,.077,.015],[-.093,-.549,.049,.015],[-.053,-.561,.024,.015],
    [.013,-.551,.021,.015],[.071,-.555,.014,.015],[.097,-.579,.018,.015]
  ] },
  { title: 'Ileum', sample: 'smallGut', points: [
    [.086,-.611,.039,.014],[.043,-.630,.058,.014],[-.004,-.608,.079,.014],
    [-.051,-.601,.085,.014],[-.090,-.622,.072,.014],[-.094,-.650,.052,.014],
    [-.063,-.662,.024,.014],[-.031,-.652,-.005,.014],[-.057,-.625,-.033,.014],
    [-.102,-.613,-.047,.015],[-.127,-.627,-.039,.016]
  ] },
  { title: 'Ascending colon', sample: 'biome', points: [
    [-.152,-.612,-.028,.029],[-.155,-.568,-.022,.032],[-.154,-.503,-.019,.032],
    [-.141,-.449,-.006,.033],[-.109,-.423,.015,.032]
  ] },
  { title: 'Transverse colon', sample: 'biome', points: [
    [-.066,-.430,.070,.031],[-.012,-.447,.084,.032],[.058,-.449,.090,.031],
    [.116,-.430,.078,.030],[.152,-.417,.031,.029]
  ] },
  { title: 'Descending colon', sample: 'biome', points: [
    [.168,-.448,-.011,.027],[.169,-.505,-.025,.027],[.162,-.567,-.034,.026],
    [.150,-.614,-.041,.025]
  ] },
  { title: 'Sigmoid colon', sample: 'biome', points: [
    [.126,-.650,-.048,.025],[.091,-.666,-.065,.024],[.057,-.652,-.086,.023],
    [.025,-.658,-.101,.023],[.006,-.684,-.105,.023]
  ] },
  { title: 'Rectum', points: [
    [0,-.724,-.105,.027],[0,-.770,-.101,.028],[0,-.808,-.083,.021]
  ] },
  { title: 'Anal canal', points: [[0,-.838,-.068,.013],[0,-.860,-.058,.010]] },
  { title: 'Anus', points: [[0,-.875,-.052,.009],[0,-.891,-.049,.009]] }
];

function showMouth(scene) {
  const toothMaterial = new THREE.MeshStandardMaterial({color:0xffead0,roughness:.36});
  const toothGeometry = new THREE.SphereGeometry(1,16,12);
  for (const jaw of [-1,1]) for (let i=0;i<10;i++) {
    const angle = (i/9-.5)*Math.PI*.84;
    const tooth = new THREE.Mesh(toothGeometry,toothMaterial);
    tooth.position.set(.023*Math.sin(angle),jaw*.017,.043+.011*Math.cos(angle));
    tooth.scale.set(.0026,.0052,.0025);
    tooth.rotation.z = -angle*.26;
    scene.add(tooth);
  }
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(1,28,16),
    new THREE.MeshStandardMaterial({color:0xb05261,roughness:.63}));
  tongue.position.set(0,-.012,.026);
  tongue.scale.set(.016,.006,.028);
  scene.add(tongue);
}

export function createAortaFlight(stations, ship, cabin, digestive = false) {
  const stages = [];
  if (digestive) {
    stations = [...digestiveStations];
    for (const { start, title, sample, points } of digestiveSegments) {
      stages.push({ station: start ?? stations.length, title, sample });
      if (points) stations.push(...points);
    }
  } else {
    stages.push({ station: 0, title: 'Ascending aorta' }, { station: 5, title: 'Aortic arch' },
      { station: 18, title: 'Descending aorta' });
  }
  const rings = digestive ? 800 : 280;
  const path = new THREE.CatmullRomCurve3(stations.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  path.arcLengthDivisions = digestive ? 3200 : 1024;
  const frames = path.computeFrenetFrames(rings, false);
  const length = path.getLength();
  const start = digestive ? .016 : .010;
  const end = length - (digestive ? .006 : .018);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(digestive ? 0x210e16 : 0x1b070d);
  scene.fog = new THREE.FogExp2(0x2d141d, 15);
  const wall = new THREE.MeshStandardMaterial({
    color: digestive ? 0xc08178 : 0xb7626e, emissive: 0x280b10, emissiveIntensity: digestive ? .38 : .19,
    roughness: .47, metalness: 0, side: THREE.BackSide
  });
  wall.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 lumenUV;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nlumenUV = uv;');
    shader.fragmentShader = 'varying vec2 lumenUV;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', `#include <color_fragment>
        float angle = lumenUV.y * 6.2831853;
        float travel = lumenUV.x *  ${digestive ? "460.0" : "110.0"};
        float folds = sin(travel + 1.8 * sin(angle * 5. + travel * .095));
        float grain = sin(travel * 6.7 + angle * 19.) * cos(travel * 4.2 - angle * 17.);
        float seam = sin(angle * 11. + 2. * sin(travel * .23 + angle)) * sin(angle * 7.);
        diffuseColor.rgb *= .73 + .19 * folds + .09 * grain + .09 * seam;
      `);
  };
  scene.add(new THREE.Mesh(lumenGeometry(path, stations, frames, rings), wall));
  if (digestive) showMouth(scene);
  const features = digestive ? createDigestiveFeatures(scene, path, stations) : null;

  scene.add(new THREE.HemisphereLight(0xfbd5c1, 0xbe6b76, digestive ? 1.15 : 1.25));
  const lamp = new THREE.PointLight(0xffd2b7, digestive ? .00034 : .00041, .096, 2);
  const fill = new THREE.PointLight(0xc3c7ff, .000014, .042, 2);
  const bounce = new THREE.PointLight(0xffa691, .00015, .11, 2);
  scene.add(lamp, fill, bounce);

  const forward = new THREE.Vector3(), up = new THREE.Vector3(), side = new THREE.Vector3();
  const target = new THREE.Vector3(), frame = new THREE.Matrix4();
  const chapters = stages.map(stage => {
    // Arc-length mapping keeps chapter stops and the scrubber on the same scale as the pilot.
    const samples = path.getLengths();
    const index = stage.station / (stations.length - 1) * path.arcLengthDivisions;
    const first = Math.floor(index);
    const meters = THREE.MathUtils.lerp(samples[first], samples[first + 1], index - first);
    return { ...stage, progress: THREE.MathUtils.clamp((meters + .004 - start) / (end - start), 0, 1) };
  });
  const pathFraction = fraction => THREE.MathUtils.lerp(start, end, fraction) / length;
  function atProgress(fraction) {
    const meters = THREE.MathUtils.lerp(start, end, fraction);
    const station = path.getUtoTmapping(meters / length) * (stations.length - 1);
    const stage = stages.findLast(stage => station >= stage.station) ?? stages[0];
    return { ...stage, meters: meters - start };
  }
  function show(camera, fraction, view, look, lateralTrim = 0, verticalTrim = 0) {
    if (ship.parent !== scene) scene.add(ship, cabin);
    const scale = digestive ? .00068 : .00042;
    ship.scale.set(scale * hullLengthScale, scale, scale);
    const meters = THREE.MathUtils.lerp(start, end, fraction);
    const at = meters / length;
    const chase = Math.max(1, .72 / camera.aspect) * (digestive ? .011 : .008);
    const cameraMeters = Math.max(0, meters - (view === 'follow' ? chase : 0));
    const eye = path.getPointAt(cameraMeters / length);
    path.getPointAt(at, ship.position);
    features?.altitude(at, ship.position);
    path.getTangentAt(at, forward);
    const frameIndex = Math.round(at * rings);
    up.copy(frames.normals[frameIndex]);
    side.crossVectors(forward, up).normalize();
    ship.position.addScaledVector(side, lateralTrim).addScaledVector(up, verticalTrim);
    ship.quaternion.setFromRotationMatrix(frame.makeBasis(forward, up, side));
    ship.visible = view === 'follow';
    cabin.visible = !ship.visible;
    cabin.position.copy(ship.position);
    cabin.quaternion.copy(ship.quaternion);
    cabin.scale.copy(ship.scale);

    camera.position.copy(eye).addScaledVector(side, lateralTrim).addScaledVector(up, verticalTrim);
    features?.altitude(at, camera.position);
    if (ship.visible) camera.position.addScaledVector(up, .0016);
    path.getPointAt(Math.min(.999, (meters + (ship.visible ? .004 : .009)) / length), target);
    features?.altitude(at, target);
    if (ship.visible) target.lerp(ship.position, .45);
    camera.up.copy(up);
    if (cabin.visible) setWindowCamera(camera, cabin, view, target);
    target.addScaledVector(side, look.x * .003).addScaledVector(up, look.y * .003);
    camera.lookAt(target);
    lamp.position.copy(path.getPointAt(Math.min(.999, (meters + .025) / length)));
    bounce.position.copy(path.getPointAt(Math.min(.999, (meters + .060) / length)));
    fill.position.copy(eye).addScaledVector(side, -.0015);

    features?.draw(at);
    return atProgress(fraction);
  }
  const mapPoints = path.getSpacedPoints(digestive ? 180 : 60).map(point => [point.x, -point.y]);
  const landmarks = features?.landmarks.map(item => ({
    ...item, progress: THREE.MathUtils.clamp((item.at * length - start - .010) / (end - start), 0, 1)
  }));
  return { scene, distance: end - start, show, chapters, atProgress, mapPoints, landmarks,
    mapPosition(fraction) { const point = path.getPointAt(pathFraction(fraction)); return [point.x, -point.y]; },
    advance(dt, fraction, climb) { features?.advance(dt, pathFraction(fraction), climb); },
    toggleWater(fraction) {
      if (!features) return fraction;
      const at = pathFraction(fraction);
      if (features.action(at)) {
        features.toggle(at);
        return fraction;
      }
      if (atProgress(fraction).title !== 'Stomach') return fraction;
      features.toggle(features.entry);
      return (features.entry * length - start) / (end - start);
    },
    waterAction(fraction) {
      return features?.action(pathFraction(fraction)) ?? (features && atProgress(fraction).title === 'Stomach' ? 'Float' : null);
    },
    pick: ray => features?.pick(ray),
    get medium() { return features?.medium ?? ''; }
  };
}
