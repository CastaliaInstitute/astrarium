import * as THREE from '../vendor/three.module.js';
import { hullLengthScale } from '../models/aluminum-saucer.js?v=321';
import { createDigestiveFeatures } from './digestive-features.js?v=2';
import { setWindowCamera } from '../saucer-projection.js?v=280';

const SIDES = 48;
const ENTRY = .108;
const EXIT = .89;
const EPS = .00001;

function lumenGeometry(path, stations, frames, rings, digestive) {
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
      let wallRadius = radius;
      if (digestive) {
        const folds = station < 14 ? .016 * Math.sin(angle * 6 + progress * 25) :
          station < 22 ? .076 * Math.sin(angle * 8 + 2.1 * Math.sin(progress * 37 + angle * 3)) :
          station < 49 ? .048 * Math.sin(progress * 1310 + .84 * Math.sin(angle * 3 + progress * 21)) :
          .065 * Math.sin(progress * 340 + .49 * Math.sin(angle * 3));
        wallRadius *= 1 + folds;
      }
      point.copy(center).addScaledVector(normal, wallRadius);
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
    [.109,-.430,.074,.030],[.133,-.422,.028,.029]
  ] },
  { title: 'Descending colon', sample: 'biome', points: [
    [.119,-.448,-.011,.027],[.121,-.505,-.022,.027],[.128,-.567,-.032,.026],
    [.137,-.614,-.041,.025]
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

function registerAtlas(reference, entry, exit) {
  const model = reference.clone(true);
  const box = new THREE.Box3();
  const mouth = model.getObjectByName('VH_F_tooth_row') ?? model.getObjectByName('VH_F_mouth');
  const rectum = model.getObjectByName('VH_F_rectum');
  if (!mouth || !rectum) throw new Error('The reference atlas is missing its mouth or rectum.');
  box.setFromObject(mouth);
  const oralAnchor = box.getCenter(new THREE.Vector3());
  oralAnchor.z = box.max.z + .014;
  box.setFromObject(rectum);
  const distalAnchor = box.getCenter(new THREE.Vector3());
  distalAnchor.y = box.min.y - .013;
  const anatomyAxis = distalAnchor.sub(oralAnchor);
  const routeAxis = exit.clone().sub(entry);
  const scale = routeAxis.length() / anatomyAxis.length();
  model.scale.setScalar(scale);
  model.quaternion.setFromUnitVectors(anatomyAxis.normalize(), routeAxis.normalize());
  model.position.copy(entry).sub(oralAnchor.applyQuaternion(model.quaternion).multiplyScalar(scale));
  model.updateMatrixWorld(true);
  return { model, center: box.setFromObject(model).getCenter(new THREE.Vector3()) };
}

export function createAortaFlight(stations, ship, cabin, reference) {
  const digestive = Boolean(reference);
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
  const entry = path.getPointAt(0), exit = path.getPointAt(1);
  const start = digestive ? .016 : .010;
  const end = length - (digestive ? EPS : .018);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(digestive ? 0x210e16 : 0x1b070d);
  scene.fog = new THREE.FogExp2(0x2d141d, 15);
  const wall = new THREE.MeshStandardMaterial({
    color: digestive ? 0xc08178 : 0xb7626e, emissive: 0x280b10, emissiveIntensity: digestive ? .38 : .19,
    roughness: digestive ? .40 : .47, metalness: 0, side: THREE.BackSide
  });
  const mark = i => path.getLengths()[Math.round(i / (stations.length - 1) * path.arcLengthDivisions)] / length;
  wall.onBeforeCompile = shader => {
    shader.uniforms.tissue = { value: digestive ? new THREE.Vector3(mark(14), mark(22), mark(49)) : new THREE.Vector3(1, 1, 1) };
    shader.vertexShader = 'varying vec2 lumenUV;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nlumenUV = uv;');
    if (!digestive) {
      shader.fragmentShader = 'varying vec2 lumenUV;\n' + shader.fragmentShader.replace(
        '#include <color_fragment>', `#include <color_fragment>
          float angle = lumenUV.y * 6.2831853;
          float travel = lumenUV.x * 110.;
          float folds = sin(travel + 1.8 * sin(angle * 5. + travel * .095));
          float grain = sin(travel * 6.7 + angle * 19.) * cos(travel * 4.2 - angle * 17.);
          float seam = sin(angle * 11. + 2. * sin(travel * .23 + angle)) * sin(angle * 7.);
          diffuseColor.rgb *= .73 + .19 * folds + .09 * grain + .09 * seam;
        `);
      return;
    }
    shader.fragmentShader = `
      varying vec2 lumenUV;
      uniform vec3 tissue;
      float mucosaHash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float mucosaNoise(vec2 p) {
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mucosaHash(i),mucosaHash(i+vec2(1,0)),f.x),
          mix(mucosaHash(i+vec2(0,1)),mucosaHash(i+1.),f.x),f.y);
      }
      vec3 tissueBump(vec3 position, vec3 normal, float height) {
        vec3 dx=dFdx(position),dy=dFdy(position);
        vec3 r1=cross(dy,normal),r2=cross(normal,dx);
        float det=dot(dx,r1);
        vec3 slope=sign(det)*(dFdx(height)*r1+dFdy(height)*r2);
        return normalize(max(abs(det),1e-9)*normal-slope);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float angle = lumenUV.y * 6.2831853;
      vec2 local = vec2(lumenUV.x * 370., lumenUV.y * 41.);
      float stomach = step(tissue.x, lumenUV.x) - step(tissue.y, lumenUV.x);
      float smallIntestine = step(tissue.y, lumenUV.x) - step(tissue.z, lumenUV.x);
      float colon = step(tissue.z, lumenUV.x);
      float variation = mucosaNoise(local * .38);
      float grain = mucosaNoise(local * 7.7);
      float pores = smoothstep(.43,.78,mucosaNoise(local*11.4 + variation));
      float rugae = .5 + .5 * sin(angle * 8. + 2.1 * sin(lumenUV.x * 37. + angle * 3.));
      float villi = smoothstep(.24,.73,mucosaNoise(local*4.8+variation*1.6));
      float haustra = .5 + .5 * sin(lumenUV.x * 340. + .49 * sin(angle * 3.));
      float capillaries = 1.-smoothstep(.021,.077,abs(mucosaNoise(local * 1.7 + variation*.3)-.50));
      float raised = .40*stomach*rugae + .39*smallIntestine*villi + .30*colon*haustra + .20*grain;
      vec3 tint = mix(vec3(1.02,.75,.68),vec3(1.03,.58,.54),stomach);
      tint = mix(tint,vec3(1.07,.94,.77),smallIntestine);
      tint = mix(tint,vec3(.97,.72,.65),colon);
      float microRelief = .72 + .26*variation + .13*raised - .13*pores;
      diffuseColor.rgb *= tint * microRelief;
      diffuseColor.rgb = mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.1,.64,.71),capillaries*.23);
    `).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal=tissueBump(vViewPosition,normal,raised*.00055 + pores*.000065);
    `);
  };
  const interior = new THREE.Group();
  interior.add(new THREE.Mesh(lumenGeometry(path, stations, frames, rings, digestive), wall));
  scene.add(interior);
  if (digestive) showMouth(interior);
  const features = digestive ? createDigestiveFeatures(interior, path, stations) : null;
  const outsideFog = new THREE.Fog(0x10232e, 6, 12);
  const insideFog = scene.fog;
  const atlas = new THREE.Group();
  if (digestive) {
    const { model, center } = registerAtlas(reference, entry, exit);
    atlas.add(model);
    atlas.name = 'Registered HuBMAP digestive atlas';
    const trace = new THREE.Mesh(new THREE.TubeGeometry(path, 544, .0047, 7),
      new THREE.MeshBasicMaterial({ color: 0xb0fff4, transparent: true, opacity: .62, depthTest: false }));
    trace.renderOrder = 8;
    atlas.add(trace);
    atlas.userData.trace = trace;
    atlas.userData.center = center;
    atlas.visible = false;
    const rim = new THREE.DirectionalLight(0xaad9ee, 1.25);
    rim.position.set(.6, 1.4, -2.8);
    atlas.add(rim);
    scene.add(atlas);
  }

  scene.add(new THREE.HemisphereLight(0xfbd5c1, 0xbe6b76, digestive ? 1.43 : 1.25));
  const lamp = new THREE.PointLight(0xffd2b7, digestive ? .00072 : .00041, .096, 2);
  const fill = new THREE.PointLight(0xc3daff, digestive ? .000075 : .000014, .042, 2);
  const bounce = new THREE.PointLight(0xffa691, digestive ? .00022 : .00015, .11, 2);
  scene.add(lamp, fill, bounce);

  const forward = new THREE.Vector3(), up = new THREE.Vector3(), side = new THREE.Vector3();
  const target = new THREE.Vector3(), frame = new THREE.Matrix4();
  const entryShip = path.getPointAt(start / length);
  const entryEye = path.getPointAt(Math.max(0, start - .011) / length);
  const entryTarget = path.getPointAt((start + .004) / length).lerp(entryShip,.45);
  const entryDirection = path.getTangentAt(start / length);
  const entryFrame = Math.round(start / length * rings);
  // The tube's default frame can put the mouth on its side. Use the atlas's
  // vertical axis for boarding, then ease into the transported frame deeper in.
  const entryRoll = digestive ? Math.atan2(frames.binormals[entryFrame].y, frames.normals[entryFrame].y) : 0;
  const entryUp = frames.normals[entryFrame].clone().applyAxisAngle(frames.tangents[entryFrame], entryRoll);
  const approach = new THREE.Vector3(), turnBack = new THREE.Vector3();
  const straightEntry = .24;
  const lineup = entryShip.clone().addScaledVector(entryDirection, -straightEntry);
  const approachStart = entryShip.clone().add(new THREE.Vector3(-.32, -.48, .94));
  const mouthApproach = new THREE.CubicBezierCurve3(
    approachStart,
    approachStart.clone().add(new THREE.Vector3(.16, .32, -.23)),
    lineup.clone().addScaledVector(entryDirection, -.24),
    lineup
  );
  const approachLength = mouthApproach.getLength();
  const chaseEye = new THREE.Vector3();
  const route = fraction => digestive ? THREE.MathUtils.clamp((fraction - ENTRY) / (EXIT - ENTRY), 0, 1) : fraction;
  const positionFor = meters => {
    const ratio = THREE.MathUtils.clamp((meters - start) / (end - start), 0, 1);
    return digestive ? THREE.MathUtils.lerp(ENTRY, EXIT, ratio) : ratio;
  };
  const chapters = stages.map(stage => {
    // Arc-length mapping keeps chapter stops and the scrubber on the same scale as the pilot.
    const samples = path.getLengths();
    const index = stage.station / (stations.length - 1) * path.arcLengthDivisions;
    const first = Math.floor(index);
    const meters = THREE.MathUtils.lerp(samples[first], samples[first + 1], index - first);
    return { ...stage, progress: stage.station ? positionFor(meters + .004) : 0 };
  });
  if (digestive) {
    chapters[0].progress = ENTRY * .67;
    chapters.unshift({ title: 'Human anatomy atlas', progress: 0 });
    chapters.push({ title: 'Look back at the anatomy atlas', progress: .965 });
  }
  const pathFraction = fraction => THREE.MathUtils.lerp(start, end, route(fraction)) / length;
  function atProgress(fraction) {
    const meters = pathFraction(fraction) * length;
    const station = path.getUtoTmapping(meters / length) * (stations.length - 1);
    const stage = stages.findLast(stage => station >= stage.station) ?? stages[0];
    if (digestive && fraction < ENTRY * .67) return { title: 'Human anatomy atlas', meters: 0 };
    if (digestive && fraction >= .965) return { title: 'Look back at the anatomy atlas', meters: end - start };
    return { ...stage, meters: meters - start };
  }
  function show(camera, fraction, view, look, lateralTrim = 0, verticalTrim = 0) {
    if (ship.parent !== scene) scene.add(ship, cabin);
    const scale = digestive ? .00116 : .00042;
    if (digestive) {
      // The transparent atlas and the lumen share the same axes and route.
      const nearMouth = fraction < ENTRY;
      const pastAnus = fraction > EXIT;
      atlas.visible = nearMouth || pastAnus;
      interior.visible = !pastAnus;
      scene.background.setHex(atlas.visible ? 0x10232e : 0x210e16);
      scene.fog = atlas.visible ? outsideFog : insideFog;
      if (atlas.visible) {
        const u = THREE.MathUtils.smoothstep(fraction, nearMouth ? 0 : EXIT, nearMouth ? ENTRY : 1);
        const opening = nearMouth ? entry : exit;
        atlas.userData.trace.visible = nearMouth ? u < .80 : u > .10;
        atlas.userData.trace.material.opacity = nearMouth ? .44 * (1 - THREE.MathUtils.smoothstep(u,.30,.80))
          : .62 * THREE.MathUtils.smoothstep(u,.10,.55);
        cabin.visible = false;
        ship.visible = true;
        ship.scale.set(scale * hullLengthScale, scale, scale);
        if (nearMouth) {
          const wide = 1-u;
          const distance = u * (approachLength + straightEntry);
          if (distance < approachLength) {
            const leg = distance / approachLength;
            mouthApproach.getPointAt(leg, ship.position);
            mouthApproach.getTangentAt(leg, forward);
          } else {
            ship.position.copy(lineup).addScaledVector(entryDirection, distance - approachLength);
            forward.copy(entryDirection);
          }
          ship.scale.multiplyScalar(1 + wide * 47);
          up.set(0,1,0).lerp(entryUp, THREE.MathUtils.smoothstep(u,.50,.83)).normalize();
          side.crossVectors(forward,up).normalize();
          up.crossVectors(side,forward).normalize();
          ship.quaternion.setFromRotationMatrix(frame.makeBasis(forward,up,side));
          chaseEye.copy(ship.position).addScaledVector(forward, -.011 - .82 * wide)
            .addScaledVector(up, .0016 + .075 * wide);
          chaseEye.lerp(approach.copy(entryEye).addScaledVector(entryUp, .0016),
            THREE.MathUtils.smoothstep(u,.96,1));
          camera.position.copy(entryEye).addScaledVector(entryUp,.0016)
            .add(turnBack.set(.22 * wide,-.35 * wide,1.90 * wide))
            .lerp(chaseEye, THREE.MathUtils.smoothstep(u,.17,.77));
          target.copy(atlas.userData.center).lerp(entryTarget, THREE.MathUtils.smoothstep(u,.08,.64));
        } else {
          const spread = THREE.MathUtils.smoothstep(u, 0, .90);
          ship.position.copy(opening).add(approach.set(-.25 * spread, -.31 * spread, -.20 * spread));
          ship.scale.multiplyScalar(1 + spread * 21);
          ship.rotation.set(0, 2.1 - spread * 2.35, .14 * Math.sin(u * Math.PI));
          camera.position.copy(opening).add(turnBack.set(.58 * spread, -.008 + .49 * spread, -.012 - Math.max(1.82, 1.13 / camera.aspect) * spread));
          target.copy(opening).lerp(atlas.userData.center, spread);
        }
        target.x += look.x * .18;
        target.y += look.y * .18;
        camera.up.set(0, 1, 0);
        if (nearMouth) camera.up.copy(up);
        camera.lookAt(target);
        return atProgress(fraction);
      }
    }
    ship.scale.set(scale * hullLengthScale, scale, scale);
    const meters = pathFraction(fraction) * length;
    const at = meters / length;
    const chase = Math.max(1, .72 / camera.aspect) * (digestive ? .011 : .008);
    const cameraMeters = Math.max(0, meters - (view === 'follow' ? chase : 0));
    const eye = path.getPointAt(cameraMeters / length);
    path.getPointAt(at, ship.position);
    features?.altitude(at, ship.position);
    path.getTangentAt(at, forward);
    const frameIndex = Math.round(at * rings);
    up.copy(frames.normals[frameIndex]).applyAxisAngle(frames.tangents[frameIndex],
      entryRoll * (1 - THREE.MathUtils.smoothstep(meters, .09, .24)));
    side.crossVectors(forward, up).normalize();
    up.crossVectors(side,forward).normalize();
    if (digestive && view === 'follow') {
      const drift = .0009 * Math.sin(at * 173) * THREE.MathUtils.smoothstep(meters, .045, .105);
      ship.position.addScaledVector(side, drift).addScaledVector(up, drift * .46);
    }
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
    if (digestive && ship.visible) {
      fill.position.copy(ship.position).addScaledVector(up, .004).addScaledVector(forward, -.004);
    }

    features?.draw(at);
    return atProgress(fraction);
  }
  const mapPoints = path.getSpacedPoints(digestive ? 180 : 60).map(point => [point.x, -point.y]);
  const landmarks = features?.landmarks.map(item => ({
    ...item, progress: positionFor(item.at * length - .010)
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
      return positionFor(features.entry * length);
    },
    waterAction(fraction) {
      return features?.action(pathFraction(fraction)) ?? (features && atProgress(fraction).title === 'Stomach' ? 'Float' : null);
    },
    pick: ray => features?.pick(ray),
    get medium() { return features?.medium ?? ''; }
  };
}
