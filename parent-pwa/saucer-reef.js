import * as THREE from './vendor/three.module.js';
import { buildReefFish } from './saucer-reef-fish.js?v=319';
import { earthRadius } from './saucer-flight-scale.js?v=283';

export const hanaumaBay = Object.freeze({
  type: 'earth', id: 'hanauma-bay', name: 'Hanauma Bay', latitude: 21.2682, longitude: -157.693
});

const radians = Math.PI / 180;
const latitude = hanaumaBay.latitude * radians;
const longitude = hanaumaBay.longitude * radians;
const metresPerLongitude = earthRadius * Math.cos(latitude);
// NOAA CUDEM Hawaiʻi 1/9 arc-second tile ncei19_n21x50_w157x75_2021v1.
// 209 × 209 signed little-endian centimetre samples on a 690 × 710 m local grid.
const columns = 209, rows = 209, width = 690, length = 710;
const lerp = THREE.MathUtils.lerp;
let pending;

export function loadHanaumaBay() {
  if (!pending) {
    pending = fetch(new URL('./earth-landing/hanauma-bay.i16', import.meta.url))
      .then(reply => {
        if (!reply.ok) throw new Error('Hanauma Bay depth data unavailable.');
        return reply.arrayBuffer();
      })
      .then(data => {
        if (data.byteLength !== columns * rows * 2) throw new Error('Hanauma Bay depth data is incomplete.');
        const bytes = new DataView(data);
        return Float32Array.from({ length: columns * rows }, (_, i) => bytes.getInt16(i * 2, true) / 100);
      })
      .catch(error => { pending = null; throw error; });
  }
  return pending;
}

// Several length scales keep both the sand channels and close-up texture from repeating visibly.
const reefNoise = `
float reefHash(vec2 q) {
  return fract(sin(dot(q, vec2(127.1,311.7))) * 43758.5453);
}
float reefNoise(vec2 q) {
  vec2 i = floor(q), f = fract(q);
  f = f*f*(3.-2.*f);
  return mix(mix(reefHash(i),reefHash(i+vec2(1,0)),f.x),
             mix(reefHash(i+vec2(0,1)),reefHash(i+vec2(1,1)),f.x),f.y);
}
float reefBands(vec2 q) {
  return .58*reefNoise(q)+.28*reefNoise(q*2.17)+.14*reefNoise(q*4.37);
}
`;

function habitat(x, z) {
  return .50 + .24 * Math.sin(.038 * x + .7 * Math.sin(.052 * z)) *
    Math.cos(.033 * z - .5 * Math.sin(.022 * x)) + .14 * Math.cos(.093 * x + .081 * z);
}

function photograph() {
  const weight = { value: 0 };
  // Darla White / USGS, West Maui ground-truth imagery. Cropped and color-corrected.
  const image = new THREE.TextureLoader().load(
    new URL('./earth-landing/usgs-maui-coral.jpg', import.meta.url).href,
    () => { weight.value = 1; }, undefined, () => {}
  );
  image.wrapS = image.wrapT = THREE.MirroredRepeatWrapping;
  image.colorSpace = THREE.SRGBColorSpace;
  image.anisotropy = 8;
  return { image, weight };
}

function coralMoundGeometry() {
  const geometry = new THREE.IcosahedronGeometry(1, 4);
  const points = geometry.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), y = points.getY(i), z = points.getZ(i);
    const phi = Math.atan2(z, x);
    const lobes = Math.sin(7 * phi + 2.4 * y) * Math.sin(6 * y + 1.3 * Math.cos(phi * 3));
    const fine = Math.sin(15 * x + 5 * z) * Math.cos(15 * z - 3 * y) * Math.sin(15 * y + 4 * x);
    const radius = 1 + .154 * lobes + .054 * fine;
    points.setXYZ(i, x * radius, y * radius, z * radius);
  }
  // Preserve radial smooth normals and let the photographic bumps supply the small relief.
  return geometry;
}

export function buildReef(heights) {
  let seed = 41;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // Match the PlaneGeometry triangle diagonal, so physics and rendering use the same surface.
  function sample(x, z) {
    const u = (x / width + .5) * (columns - 1);
    const v = (z / length + .5) * (rows - 1);
    if (u < 0 || v < 0 || u >= columns - 1 || v >= rows - 1) return undefined;
    const col = Math.floor(u), row = Math.floor(v);
    const i = row * columns + col, dx = u - col, dz = v - row;
    const b = heights[i + 1], c = heights[i + columns];
    if (dx + dz <= 1) return heights[i] * (1 - dx - dz) + b * dx + c * dz;
    return heights[i + columns + 1] * (dx + dz - 1) + b * (1 - dz) + c * (1 - dx);
  }

  const group = new THREE.Group();
  group.name = 'Hanauma Bay bathymetry';
  const seabed = new THREE.PlaneGeometry(width, length, columns - 1, rows - 1).rotateX(-Math.PI / 2);
  const points = seabed.attributes.position;
  const colors = new Float32Array(points.count * 3);
  const sand = new THREE.Color('#c6b798'), reefRock = new THREE.Color('#67715a');
  const shore = new THREE.Color('#b9a681'), coast = new THREE.Color('#5a6743');
  const color = new THREE.Color();
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), z = points.getZ(i), h = heights[i];
    points.setY(i, h - (x * x + z * z) / (2 * earthRadius));
    if (h < 0) color.copy(sand).lerp(reefRock, habitat(x, z) * .56);
    else color.copy(shore).lerp(coast, THREE.MathUtils.smoothstep(h, 1, 25));
    color.toArray(colors, i * 3);
  }
  seabed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  seabed.computeVertexNormals();
  const clock = { value: 0 };
  const photo = photograph();
  const sandMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .91 });
  sandMaterial.onBeforeCompile = shader => {
    shader.uniforms.reefClock = clock;
    shader.uniforms.reefPhoto = { value: photo.image };
    shader.uniforms.reefPhotoWeight = photo.weight;
    shader.vertexShader = 'varying vec3 reefPoint;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nreefPoint = position;');
    shader.fragmentShader = `varying vec3 reefPoint;
      uniform float reefClock, reefPhotoWeight; uniform sampler2D reefPhoto;
      ${reefNoise}
    ` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q = reefPoint.xz;
        float water = smoothstep(0., .65, -reefPoint.y);
        float patches = .49 + .23*sin(.038*q.x+.7*sin(.052*q.y))*cos(.033*q.y-.5*sin(.022*q.x))
          + .14*cos(.093*q.x+.081*q.y) + .28*(reefBands(q*.15)-.5);
        float onRock = smoothstep(.30,.67,patches) * water;
        vec2 warp = vec2(reefNoise(q*.25),reefNoise(q*.25+64.));
        vec3 sourceA = texture2D(reefPhoto, q*.289 + .19*warp).rgb;
        vec3 sourceB = texture2D(reefPhoto, mat2(.64,.77,-.77,.64)*q*.17 + .21*warp).rgb;
        vec3 rock = mix(sourceA,sourceB,smoothstep(.20,.80,reefNoise(q*.32)));
        float bed = sin(q.x*14.5+q.y*4.+5.*reefBands(q*1.56))*.5+.5;
        float grains = reefNoise(q*27.);
        float sandDetail = .78 + .18*bed + .18*grains;
        vec3 bedColor = diffuseColor.rgb * sandDetail;
        vec3 rockColor = mix(bedColor*.72, rock * vec3(1.03,.94,.81), reefPhotoWeight*.89);
        diffuseColor.rgb = mix(bedColor, rockColor, onRock);
        vec2 p = q * .82 + 1.7*warp;
        float u = sin(p.x + 1.8*sin(.64*p.y+reefClock*.8) + .72*reefClock);
        float v = sin(1.12*p.y + 1.7*sin(.53*p.x-.7*reefClock) - .82*reefClock);
        float focus = pow(1.-abs(u*v), 9.);
        float shallow = (1.-smoothstep(3.,29.,-reefPoint.y))*water;
        diffuseColor.rgb *= .93 + shallow*focus*(.18+.25*reefBands(q*.27));
        float microRelief = mix(bed*.036+grains*.017, dot(rock,vec3(.3,.59,.11))*.16, onRock);
      `).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 pX = dFdx(-vViewPosition);
        vec3 pY = dFdy(-vViewPosition);
        vec3 r1 = cross(pY,normal), r2 = cross(normal,pX);
        float jacobian = dot(pX,r1);
        if(abs(jacobian)>.000001) {
          vec3 gradient = sign(jacobian)*(dFdx(microRelief)*r1+dFdy(microRelief)*r2);
          normal = normalize(abs(jacobian)*normal-gradient);
        }
      `);
  };
  group.add(new THREE.Mesh(seabed, sandMaterial));

  const palette = ['#c9aa78', '#ac846c', '#d4c1a2', '#9f9d73', '#b58b7c', '#a1987c'].map(hex => new THREE.Color(hex));
  const coral = new THREE.MeshStandardMaterial({ roughness: .82 });
  coral.onBeforeCompile = shader => {
    shader.uniforms.coralPhoto = { value: photo.image };
    shader.uniforms.coralPhotoWeight = photo.weight;
    shader.vertexShader = 'varying vec3 coralLocal;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\ncoralLocal = position;');
    shader.fragmentShader = 'uniform sampler2D coralPhoto; uniform float coralPhotoWeight; varying vec3 coralLocal;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec3 p = coralLocal;
        vec3 w = pow(abs(normalize(p+vec3(.0001))),vec3(3.));
        w /= max(.001,w.x+w.y+w.z);
        vec3 grain = texture2D(coralPhoto,p.yz*.86).rgb*w.x
                   + texture2D(coralPhoto,p.xz*.86).rgb*w.y
                   + texture2D(coralPhoto,p.xy*.86).rgb*w.z;
        float pockmarks = sin(p.x*103.+sin(p.y*45.))*sin(p.z*112.)*sin(p.y*98.+p.z*24.);
        diffuseColor.rgb *= mix(vec3(1.),mix(vec3(.74),grain*2.55,.70),coralPhotoWeight)
          * (.99+.15*pockmarks);
      `);
  };
  const mounds = new THREE.InstancedMesh(coralMoundGeometry(), coral, 2400);
  const branches = new THREE.InstancedMesh(new THREE.CylinderGeometry(.66, .91, 1, 8, 3), coral, 4100);
  group.add(mounds, branches);
  const pose = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), vector = new THREE.Vector3();
  const root = new THREE.Vector3(), bend = new THREE.Vector3(), tip = new THREE.Vector3();
  let moundCount = 0, branchCount = 0;
  function branch(a, b, radius, tint) {
    if (branchCount >= branches.instanceMatrix.count) return;
    vector.subVectors(b, a);
    pose.position.copy(a).lerp(b, .5);
    pose.scale.set(radius, vector.length(), radius);
    pose.quaternion.setFromUnitVectors(up, vector.normalize());
    pose.updateMatrix();
    branches.setMatrixAt(branchCount, pose.matrix);
    branches.setColorAt(branchCount++, tint);
  }
  const reefHeads = [[-18, 20, 9], [6, 26, 6], [21, -21, 11], [-34, -30, 12],
    [37, -44, 8], [-12, -66, 13]];
  for (let i = 0; i < 1270; i++) {
    const cluster = i < 960 ? null : reefHeads[i % reefHeads.length];
    const radius = cluster ? Math.sqrt(random()) * cluster[2] : 0;
    const angle = random() * 2 * Math.PI;
    const x = cluster ? cluster[0] + Math.cos(angle) * radius : lerp(-120, 120, random());
    const z = cluster ? cluster[1] + Math.sin(angle) * radius : lerp(-135, 145, random());
    const floor = sample(x, z);
    if (floor > -2 || floor < -28 || (!cluster && habitat(x, z) + random() * .35 < .55)) continue;
    const tint = palette[i % palette.length].clone().multiplyScalar(.72 + .33 * random());
    const size = cluster ? .30 + 1.86 * random() ** 1.17 : .22 + 1.46 * random() ** 1.8;
    if (i % 3 === 0) {
      root.set(x, floor, z);
      for (let j = 0; j < 5; j++) {
        const angle = j * 1.257 + random() * .58;
        const vx = Math.cos(angle) * size, vz = Math.sin(angle) * size;
        const stemHeight = size * lerp(.48, .98, random());
        bend.set(x + vx * .39, floor + stemHeight * .65, z + vz * .46);
        tip.set(x + vx * .68, floor + stemHeight, z + vz * .72);
        branch(root, bend, size * .14, tint);
        branch(bend, tip, size * .105, tint);
        const fork = tip.clone().add(new THREE.Vector3(-.32 * vx, .21 * size, -.24 * vz));
        branch(bend, fork, size * .084, tint);
      }
    } else {
      for (let j = 0; j < 4 && moundCount < mounds.instanceMatrix.count; j++) {
        const angle = j * 1.571 + random() * .8, radius = size * lerp(.36, .83, random());
        pose.position.set(x + Math.cos(angle) * .46 * size, floor + .2 * radius,
          z + Math.sin(angle) * .46 * size);
        pose.scale.set(radius, radius * (.44 + .28 * random()), radius * .91);
        pose.rotation.set(.17, angle, -.14);
        pose.updateMatrix();
        mounds.setMatrixAt(moundCount, pose.matrix);
        mounds.setColorAt(moundCount++, tint);
      }
    }
  }
  mounds.count = moundCount;
  branches.count = branchCount;

  const animateFish = buildReefFish(group, sample, random);
  const marineSnow = new Float32Array(480 * 3);
  for (let i = 0; i < marineSnow.length; i += 3) {
    marineSnow[i] = lerp(-63, 63, random());
    marineSnow[i + 1] = lerp(-14, -.8, random());
    marineSnow[i + 2] = lerp(-73, 51, random());
  }
  const grains = new THREE.BufferGeometry();
  grains.setAttribute('position', new THREE.BufferAttribute(marineSnow, 3));
  const particleMaterial = new THREE.PointsMaterial({
    color: '#b7ccc0', size: .056, transparent: true, opacity: .29, depthWrite: false
  });
  particleMaterial.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <alphatest_fragment>', `
      float grain = length(gl_PointCoord - vec2(.5));
      diffuseColor.a *= 1. - smoothstep(.13, .49, grain);
      #include <alphatest_fragment>
    `);
  };
  const particles = new THREE.Points(grains, particleMaterial);
  group.add(particles);
  const bounds = new THREE.Box3(
    new THREE.Vector3(-width / 2, 0, -length / 2),
    new THREE.Vector3(width / 2, 0, length / 2));
  return {
    group, bounds,
    elevation(lat, lon) {
      return sample((lon - longitude) * metresPerLongitude, (latitude - lat) * earthRadius);
    },
    animate(now, submerged) {
      animateFish(now, submerged);
      particles.visible = submerged;
      if (submerged) {
        clock.value = now / 1000;
        particles.position.set(Math.sin(clock.value*.17)*3, Math.sin(clock.value*.24)*.27, Math.cos(clock.value*.16)*2);
      }
    }
  };
}
