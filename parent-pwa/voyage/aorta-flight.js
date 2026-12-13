import * as THREE from '../vendor/three.module.js';
import { createAluminumSaucer, hullLengthScale } from '../models/aluminum-saucer.js?v=321';

const RINGS = 280;
const SIDES = 48;

function lumenGeometry(path, stations, frames) {
  const points = [], uv = [], faces = [];
  const point = new THREE.Vector3(), normal = new THREE.Vector3();
  const radii = stations.map((_, i) => {
    const neighbors = stations.slice(Math.max(0, i - 2), i + 3).map(item => item[3]).sort((a, b) => a - b);
    return neighbors[Math.floor(neighbors.length / 2)];
  });

  for (let i = 0; i <= RINGS; i++) {
    const progress = i / RINGS;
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
  for (let ring = 0; ring <= RINGS; ring++) {
    const first = ring * (SIDES + 1);
    const last = first + SIDES;
    normal.fromBufferAttribute(normals, first).add(edge.fromBufferAttribute(normals, last)).normalize();
    normals.setXYZ(first, normal.x, normal.y, normal.z);
    normals.setXYZ(last, normal.x, normal.y, normal.z);
  }
  return geometry;
}

export function createAortaFlight(stations) {
  const path = new THREE.CatmullRomCurve3(stations.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  path.arcLengthDivisions = 1024;
  const frames = path.computeFrenetFrames(RINGS, false);
  const length = path.getLength();
  const start = .010;
  const end = length - .018;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1b070d);
  scene.fog = new THREE.FogExp2(0x2d141d, 15);
  const wall = new THREE.MeshStandardMaterial({
    color: 0xb7626e, emissive: 0x280b10, emissiveIntensity: .19,
    roughness: .47, metalness: 0, side: THREE.BackSide
  });
  wall.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 lumenUV;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nlumenUV = uv;');
    shader.fragmentShader = 'varying vec2 lumenUV;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', `#include <color_fragment>
        float angle = lumenUV.y * 6.2831853;
        float travel = lumenUV.x * 110.0;
        float folds = sin(travel + 1.8 * sin(angle * 5. + travel * .095));
        float grain = sin(travel * 6.7 + angle * 19.) * cos(travel * 4.2 - angle * 17.);
        float seam = sin(angle * 11. + 2. * sin(travel * .23 + angle)) * sin(angle * 7.);
        diffuseColor.rgb *= .73 + .19 * folds + .09 * grain + .09 * seam;
      `);
  };
  scene.add(new THREE.Mesh(lumenGeometry(path, stations, frames), wall));

  const { ship, setPaint, setUnderway, updateLandingGear } = createAluminumSaucer();
  setPaint('red');
  setUnderway(true);
  updateLandingGear(false);
  ship.scale.setScalar(.00054);
  ship.scale.x *= hullLengthScale;
  scene.add(ship, new THREE.AmbientLight(0xc89cba, .85));
  const lamp = new THREE.PointLight(0xffd2b7, .0018, .096, 2);
  const fill = new THREE.PointLight(0xc3c7ff, .00013, .042, 2);
  const bounce = new THREE.PointLight(0xffa691, .001, .11, 2);
  scene.add(lamp, fill, bounce);

  const forward = new THREE.Vector3(), up = new THREE.Vector3(), side = new THREE.Vector3();
  const target = new THREE.Vector3(), frame = new THREE.Matrix4();
  const stages = [
    { station: 5, title: 'Ascending aorta' },
    { station: 18, title: 'Aortic arch' },
    { station: stations.length, title: 'Descending aorta' }
  ];
  function show(camera, fraction, view, look) {
    const meters = THREE.MathUtils.lerp(start, end, fraction);
    const at = meters / length;
    const cameraMeters = meters - (view === 'chase' ? .008 : 0);
    const eye = path.getPointAt(cameraMeters / length);
    path.getPointAt(at, ship.position);
    path.getTangentAt(at, forward);
    const frameIndex = Math.round(at * RINGS);
    up.copy(frames.normals[frameIndex]);
    side.crossVectors(forward, up).normalize();
    ship.quaternion.setFromRotationMatrix(frame.makeBasis(forward, up, side));
    ship.visible = view === 'chase';

    camera.position.copy(eye);
    if (ship.visible) camera.position.addScaledVector(up, .0011);
    path.getPointAt(Math.min(.999, (meters + (ship.visible ? .004 : .009)) / length), target);
    if (ship.visible) target.lerp(ship.position, .45);
    target.addScaledVector(side, look.x * .003).addScaledVector(up, look.y * .003);
    camera.up.copy(up);
    camera.lookAt(target);
    lamp.position.copy(path.getPointAt(Math.min(.999, (meters + .025) / length)));
    bounce.position.copy(path.getPointAt(Math.min(.999, (meters + .060) / length)));
    fill.position.copy(eye).addScaledVector(side, -.0015);

    const station = path.getUtoTmapping(at) * (stations.length - 1);
    return { meters: meters - start, title: stages.find(stage => station < stage.station).title };
  }
  return { scene, distance: end - start, show };
}
