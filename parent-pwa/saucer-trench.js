import * as THREE from './vendor/three.module.js';
import { createTrenchWildlife } from './saucer-trench-wildlife.js?v=2';
import { earthRadius } from './saucer-flight-scale.js?v=283';

export const challengerDeep = Object.freeze({
  type: 'earth', id: 'challenger-deep', name: 'Challenger Deep',
  latitude: 11.369, longitude: 142.587
});

const columns = 257;
const size = (columns - 1) * 75;
const radians = Math.PI / 180;
const longitudeScale = earthRadius * Math.cos(challengerDeep.latitude * radians);
const originLat = challengerDeep.latitude * radians;
const originLon = challengerDeep.longitude * radians;
export const trenchSurvey = 'https://www.ngdc.noaa.gov/ships/pressure_drop/PD19MT02_mb.html';

export async function loadChallengerDeep() {
  const response = await fetch(new URL('./earth-landing/challenger-deep.i16', import.meta.url));
  if (!response.ok) throw new Error('Challenger Deep survey unavailable.');
  const data = await response.arrayBuffer();
  if (data.byteLength !== columns * columns * 2) throw new Error('Challenger Deep survey incomplete.');
  const bytes = new DataView(data);
  const depths = Int16Array.from({ length: columns * columns }, (_, i) => bytes.getInt16(i * 2, true));

  function sample(x, z) {
    const u = (x / size + .5) * (columns - 1);
    const v = (z / size + .5) * (columns - 1);
    if (u < 0 || v < 0 || u >= columns - 1 || v >= columns - 1) return undefined;
    const col = Math.floor(u), row = Math.floor(v);
    const i = row * columns + col, dx = u - col, dz = v - row;
    const east = depths[i + 1], south = depths[i + columns];
    return dx + dz <= 1 ? depths[i] * (1 - dx - dz) + east * dx + south * dz :
      depths[i + columns + 1] * (dx + dz - 1) + east * (1 - dz) + south * (1 - dx);
  }

  const group = new THREE.Group();
  group.name = 'Challenger Deep · 75 metre multibeam survey';
  const floor = new THREE.PlaneGeometry(size, size, columns - 1, columns - 1).rotateX(-Math.PI / 2);
  const positions = floor.attributes.position;
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), z = positions.getZ(i);
    positions.setY(i, depths[i] - (x * x + z * z) / (2 * earthRadius));
  }
  floor.computeVertexNormals();
  const sediment = new THREE.MeshStandardMaterial({ color: 0x8c7b6a, roughness: .93 });
  sediment.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 sedimentPoint;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nsedimentPoint=position;');
    shader.fragmentShader = `
      varying vec3 sedimentPoint;
      float grit(vec2 p) { return fract(sin(dot(p,vec2(73.41,97.13)))*43758.5453); }
      float bedNoise(vec2 p) {
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(grit(i),grit(i+vec2(1,0)),f.x),mix(grit(i+vec2(0,1)),grit(i+1.),f.x),f.y);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec2 p=sedimentPoint.xz;
      float broad=bedNoise(p*.035);
      float grains=bedNoise(p*6.3);
      float silt=bedNoise(p*175.)+.35*bedNoise(p*420.);
      float contour=.5+.5*sin(p.x*.64+p.y*.27+bedNoise(p*.21)*5.4);
      float clasts=smoothstep(.71,.91,bedNoise(p*1.73));
      diffuseColor.rgb*=.65+.28*broad+.13*grains+.13*contour+.11*clasts+.24*(silt-.675);
      float relief=.038*contour+.045*clasts+.009*grains+.00018*silt;
    `).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);
      vec3 rx=cross(py,normal),ry=cross(normal,px);
      float determinant=dot(px,rx);
      if(abs(determinant)>.00001) normal=normalize(abs(determinant)*normal-sign(determinant)*(dFdx(relief)*rx+dFdy(relief)*ry));
    `);
  };
  const mesh = new THREE.Mesh(floor, sediment);
  group.add(mesh);
  const rock = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1), new THREE.MeshStandardMaterial({
    color: 0x595756, roughness: .98
  }), 144);
  const pebble = new THREE.Object3D();
  for (let i = 0; i < rock.count; i++) {
    const angle = i * 2.39996, radius = 3 + 108 * Math.sqrt(i / (rock.count - 1));
    const x = radius * Math.cos(angle), z = radius * Math.sin(angle);
    const spread = .14 + (i * .732 % 1) ** 4 * 1.7;
    pebble.position.set(x, sample(x, z) - (x * x + z * z) / (2 * earthRadius) + spread * .15, z);
    pebble.rotation.set(i * .53, i * .61, i * .18);
    pebble.scale.set(spread, spread * .39, spread * .68);
    pebble.updateMatrix();
    rock.setMatrixAt(i, pebble.matrix);
  }
  group.add(rock);
  const wildlife = createTrenchWildlife((x, z) => sample(x, z) - (x * x + z * z) / (2 * earthRadius));
  wildlife.group.visible = false;
  group.add(wildlife.group);
  return {
    group, mesh, size, wildlife,
    elevation(lat, lon) { return sample((lon - originLon) * longitudeScale, (originLat - lat) * earthRadius); }
  };
}

export function trenchDivePose(progress, bottom) {
  const { smoothstep, lerp } = THREE.MathUtils;
  const submerged = smoothstep(progress, .014, .17);
  const fast = smoothstep(progress, .09, .76);
  const settle = smoothstep(progress, .67, .94);
  const depth = lerp(2 - 26 * submerged - (bottom * -1 - 43) * fast, bottom + 4.2, settle);
  return { altitude: depth, pitch: -.47 * Math.sin(Math.PI * smoothstep(progress, 0, .96)),
    latitude: challengerDeep.latitude + lerp(.0007, -.00012, settle), longitude: challengerDeep.longitude };
}

export function createTrenchMotes() {
  const points = new Float32Array(340 * 3);
  for (let i = 0; i < points.length / 3; i++) {
    points.set([((i * .61803) % 1 - .5) * 94, ((i * .71423) % 1 - .5) * 51, ((i * .87367) % 1 - .5) * 94], i * 3);
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(points, 3));
  const material = new THREE.PointsMaterial({ color: 0xb5bac4, size: .16, opacity: .42, transparent: true, depthWrite: false });
  const cloud = new THREE.Points(geometry, material);
  cloud.visible = false;
  return cloud;
}
