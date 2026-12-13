import * as THREE from './vendor/three.module.js';

export const rossSeaSquid = Object.freeze({
  id: 'ross-sea-squid', name: 'Ross Sea', latitude: -70, longitude: 178, depth: 1500
});

export const rossSeaRoute = Object.freeze([
  [11.369, 142.587], [8, 159], [-13, 169], [-33, 186], [-52, 186],
  [rossSeaSquid.latitude, rossSeaSquid.longitude]
]);

export const colossalSquid = {
  title: 'Colossal squid',
  category: 'Illustrated Southern Ocean wildlife',
  facts: [
    ['Species', 'Mesonychoteuthis hamiltoni'],
    ['Habitat', 'Cold Southern Ocean around Antarctica'],
    ['Anatomy', 'Eight arms and two feeding tentacles with hooked clubs'],
    ['Ross Sea encounter', 'Te Papa reports a specimen that attacked a hooked fish at 1,500 m in the Ross Sea.']
  ],
  links: [['Te Papa · Ross Sea specimen', 'https://www.tepapa.govt.nz/digital-museum/explore-digital-museum/colossal-squid/colossal-squid-te-papa']]
};

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const circle = 2 * Math.PI;
const skin = new THREE.MeshPhysicalMaterial({
  color: 0x873b54, roughness: .34, metalness: .06, clearcoat: .43, clearcoatRoughness: .27
});
const finSkin = skin.clone();
finSkin.color.setHex(0x84576a);
finSkin.side = THREE.DoubleSide;

skin.onBeforeCompile = shader => {
  shader.vertexShader = 'varying vec3 squidPoint;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\nsquidPoint=position;');
  shader.fragmentShader = 'varying vec3 squidPoint;\n' + shader.fragmentShader.replace('#include <color_fragment>', `
    #include <color_fragment>
    float freckles=sin(87.*squidPoint.x+sin(39.*squidPoint.y)*4.)*
      cos(91.*squidPoint.z+sin(27.*squidPoint.x)*3.)*
      sin(72.*squidPoint.y+sin(41.*squidPoint.z)*6.);
    float pigment=sin(8.5*squidPoint.x+2.*sin(6.*squidPoint.z))*sin(7.*squidPoint.y);
    diffuseColor.rgb*=.91+.15*pigment+.19*smoothstep(.18,.85,freckles);
  `);
};

function ellipsoid(group, material, position, scale) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), material);
  mesh.position.copy(position);
  mesh.scale.copy(scale);
  group.add(mesh);
  return mesh;
}

function mantleGeometry() {
  const profile = [
    [.89,-.14],[1.25,.15],[1.47,.55],[1.53,1.3],[1.42,2.04],[1.21,2.9],[.88,3.78],[.46,4.64],[.08,5.18],[0,5.27]
  ].map(([radius,x])=>new THREE.Vector2(radius,x));
  const curve = new THREE.SplineCurve(profile);
  const geometry = new THREE.LatheGeometry(curve.getPoints(60), 70);
  geometry.rotateZ(-Math.PI / 2);
  return geometry;
}

function makeFin(sign) {
  const geometry = new THREE.PlaneGeometry(1, 1, 26, 11);
  const parameters = geometry.attributes.uv;
  const positions = geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
  const object = new THREE.Mesh(geometry, finSkin);
  function swim(clock) {
    for (let i = 0; i < positions.count; i++) {
      const along = parameters.getX(i), across = parameters.getY(i);
      const width = 1.78 * Math.sin(Math.PI * along ** .84) ** .77;
      const base = THREE.MathUtils.lerp(.97, .06, along);
      positions.setXYZ(i, 2.14 + 3.05 * along + .37 * across * Math.sin(Math.PI * along),
        -.24 + across * across * (.13 + .44 * Math.sin(clock * 2.8 - along * 5.4)) * width,
        sign * (base + across * width));
    }
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  swim(0);
  object.frustumCulled = false;
  return { object, swim };
}

function makeLimb(angle, reach, feeding) {
  const bands = 26, sides = 9;
  const geometry = new THREE.BufferGeometry();
  const vertices = new THREE.BufferAttribute(new Float32Array((bands + 1) * sides * 3), 3);
  const faces = [];
  for (let band = 0; band < bands; band++) {
    for (let j = 0; j < sides; j++) {
      const a = band * sides + j, b = band * sides + (j + 1) % sides;
      faces.push(a, a + sides, b, b, a + sides, b + sides);
    }
  }
  geometry.setIndex(faces);
  geometry.setAttribute('position', vertices.setUsage(THREE.DynamicDrawUsage));
  const object = new THREE.Mesh(geometry, skin);
  object.frustumCulled = false;
  const centers = Array.from({ length: bands + 1 }, () => V());
  const tangent = V(), normal = V(), binormal = V();
  const y = V(0, 1, 0);
  function swim(clock) {
    for (const [i, center] of centers.entries()) {
      const t = i / bands, phase = angle + .25 * Math.sin(t * 6 + clock * 1.55);
      const flare = .55 + (feeding ? 1.4 : 1.13) * Math.sin(t * Math.PI * .89);
      center.set(-1.01 - reach * t,
        flare * Math.sin(phase) + t * .39 * Math.sin(clock * 1.7 - t * 5.3 + angle),
        flare * Math.cos(phase) + t * .33 * Math.cos(clock * 2.0 - t * 6.8));
    }
    for (const [i, center] of centers.entries()) {
      const t = i / bands;
      tangent.copy(centers[Math.min(i + 1, bands)]).sub(centers[Math.max(i - 1, 0)]).normalize();
      normal.crossVectors(tangent, y).normalize();
      binormal.crossVectors(normal, tangent).normalize();
      const club = feeding ? .13 * Math.exp(-((t - .89) ** 2) / .006) : 0;
      const radius = Math.max(.008, (feeding ? .151 : .308) * (1 - t) ** .66 + club);
      for (let j = 0; j < sides; j++) {
        const jAngle = j / sides * circle;
        const c = Math.cos(jAngle) * radius, s = Math.sin(jAngle) * radius;
        vertices.setXYZ(i * sides + j, center.x + c * normal.x + s * binormal.x,
          center.y + c * normal.y + s * binormal.y, center.z + c * normal.z + s * binormal.z);
      }
    }
    vertices.needsUpdate = true;
    geometry.computeVertexNormals();
  }
  swim(0);
  return { object, swim };
}

export function createColossalSquid() {
  const group = new THREE.Group();
  group.name = 'Colossal squid · Ross Sea';
  group.scale.setScalar(.57);
  const body = new THREE.Group();
  body.add(new THREE.Mesh(mantleGeometry(), skin));
  const head = ellipsoid(group, skin, V(-.59, 0, 0), V(1.03, .97, .97));
  head.rotation.z = -.06;
  const iris = new THREE.MeshPhysicalMaterial({ color: 0xaf8056, roughness: .2, clearcoat: .65 });
  const pupil = new THREE.MeshPhysicalMaterial({ color: 0x090e19, roughness: .13, clearcoat: 1 });
  for (const side of [-1, 1]) {
    ellipsoid(group, iris, V(-.82, .12, .79 * side), V(.45, .43, .26));
    ellipsoid(group, pupil, V(-.94, .12, .98 * side), V(.274, .282, .104));
  }
  const movers = [-1, 1].map(makeFin);
  for (const { object } of movers) body.add(object);
  group.add(body);
  const limbs = Array.from({ length: 8 }, (_, i)=>makeLimb(i * circle / 8, 3.15 + .61 * Math.sin(i * 2.2), false));
  limbs.push(makeLimb(.49, 6.2, true), makeLimb(2.52, 5.7, true));
  for (const { object } of limbs) group.add(object);
  function swim(clock) {
    body.scale.set(1 + .025 * Math.sin(clock * 2.5), 1 - .035 * Math.sin(clock * 2.5), 1 - .035 * Math.sin(clock * 2.5));
    for (const part of movers) part.swim(clock);
    for (const limb of limbs) limb.swim(clock);
  }
  return { group, swim };
}
