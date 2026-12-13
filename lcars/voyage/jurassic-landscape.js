import * as THREE from '../vendor/three.module.js';

const mix = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep;
const ripples = { value: 0 };
export const floodplainBounds = { x: 620, z: 480 };
const riverExpression = x => `(-20. + 92.*sin(${x}*.0019) + 43.*sin(${x}*.00068) +
  6.4*sin(${x}*.030+.44) + 2.0*sin(${x}*.075-.22))`;
const riverCenter = x => -20 + 92 * Math.sin(x * .0019) + 43 * Math.sin(x * .00068) +
  6.4 * Math.sin(x * .030 + .44) + 2.0 * Math.sin(x * .075 - .22);
const riverWidth = x => mix(6.4, 29, smooth(Math.abs(x), 140, 850)) * (1 + .10 * Math.sin(x * .015));
const relief = (x, z) => (17 + 9 * Math.sin(x * .0034 + z * .0021) + 6 * Math.cos(z * .005 - x * .0022)) *
  smooth(Math.abs(z - riverCenter(x)), 30, 460) +
  122 * (.6 + .4 * Math.sin(x * .001 + z * .0017)) * smooth(Math.abs(z), 390, 2600);
export function floodplainHeight(x, z) {
  const distance = Math.abs(z - riverCenter(x)), width = riverWidth(x);
  return mix(-2.2, .65, smooth(distance, width * .81, width * 1.30)) + relief(x, z) +
    smooth(distance, width * 1.10, width * 1.82) * (.49 * Math.sin(x * .096) * Math.cos(z * .107) + .28 * Math.cos(z * .14));
}

// Both terrain meshes use this palette, so the detailed river bank does not
// appear as a differently colored rectangle as the camera approaches it.
export const floodplainPalette = `
  float lattice(vec2 p) {
    vec3 q=fract(vec3(p.xyx)*.1031);
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float field(vec2 p) {
    vec2 cell=floor(p), t=fract(p);
    t=t*t*(3.-2.*t);
    float a=lattice(cell), b=lattice(cell+vec2(1.,0.));
    float c=lattice(cell+vec2(0.,1.)), d=lattice(cell+vec2(1.,1.));
    return mix(mix(a,b,t.x),mix(c,d,t.x),t.y);
  }
  vec3 alluvium(vec2 p) {
    float river=${riverExpression('p.x')};
    float w=mix(6.4,29.,smoothstep(140.,850.,abs(p.x)))*(1.+.10*sin(p.x*.015));
    float bank=abs(p.y-river);
    float dirt=field(p*.018)*.46+field(p*.14)*.30+field(p*1.44)*.17;
    float gravel=field(p*12.)*.70+field(p*36.)*.22;
    float cutoff=max(length(dFdx(p)),length(dFdy(p)));
    gravel=mix(gravel,.5,smoothstep(.025,.13,cutoff));
    vec3 silt=mix(vec3(.20,.105,.050),vec3(.36,.264,.153),dirt);
    vec3 plants=mix(vec3(.077,.097,.031),vec3(.194,.233,.090),dirt);
    float growth=smoothstep(.22,.68,.82*field(p*.029)+dirt*.27)*smoothstep(w,w*1.72,bank);
    return mix(silt,plants,growth)*(.92+.20*gravel);
  }
`;

function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function landscapeMaterial(water = false) {
  const surface = new THREE.MeshStandardMaterial({
    color: 0xffffff, roughness: water ? .32 : .94, metalness: water ? .10 : 0
  });
  surface.onBeforeCompile = shader => {
    shader.uniforms.ripples = ripples;
    shader.vertexShader = 'varying vec3 landscapePoint;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nlandscapePoint = position;');
    shader.fragmentShader = `varying vec3 landscapePoint; uniform float ripples;
      ${floodplainPalette}
    ` + shader.fragmentShader.replace('#include <color_fragment>', water ? `#include <color_fragment>
      vec2 p=landscapePoint.xz;
      float bands=field(p*vec2(.42,1.58)+vec2(ripples*.45,-ripples*.15));
      float shimmer=pow(.5+.5*sin(p.y*7.8+p.x*1.7+ripples*2.6+bands*4.5),9.);
      float riffle=smoothstep(.63,.84,field(vec2(p.x*.23,p.y*1.8-ripples*.35)));
      diffuseColor.rgb *= mix(vec3(.055,.116,.105),vec3(.19,.31,.238),bands)+shimmer*.095+riffle*.045;
    ` : `#include <color_fragment>
      diffuseColor.rgb *= alluvium(landscapePoint.xz);
    `);
  };
  surface.customProgramCacheKey = () => water ? 'jurassic-water' : 'jurassic-alluvium';
  return surface;
}

function foliage(fern, coarse = false) {
  const positions = [], colors = [];
  const shade = new THREE.Color();
  function blade(a, b, c, d, tint) {
    shade.setHex(tint);
    for (const point of [a, b, c, b, d, c]) {
      positions.push(...point);
      colors.push(shade.r, shade.g, shade.b);
    }
  }
  if (fern) {
    for (let frond = 0; frond < 7; frond++) {
      const phi = frond * 2.39996;
      const x = Math.cos(phi), z = Math.sin(phi);
      for (let leaf = 1; leaf < 13; leaf++) {
        const t = leaf / 13;
        const reach = t * (.84 + .18 * Math.sin(frond * 6.2));
        const y = .88 * Math.sin(t * 1.94) * (.72 + .23 * Math.cos(frond));
        const span = .18 * Math.sin(Math.PI * t) + .016;
        for (const sign of [-1, 1]) {
          const bend = span * sign;
          blade([x * reach, y, z * reach], [x * (reach + .075), y + .016, z * (reach + .075)],
            [x * (reach + .041) - z * bend, y + .04, z * (reach + .041) + x * bend],
            [x * (reach + .062) - z * bend * .72, y + .033, z * (reach + .062) + x * bend * .72],
            frond % 3 ? 0x395e2c : 0x628148);
        }
      }
    }
  } else {
    const tiers = coarse ? 8 : 19;
    const branches = coarse ? 5 : 14;
    for (let tier = 0; tier < tiers; tier++) {
      const t = tier / tiers, phi = tier * 2.39996;
      const r = .44 * (1 - .77 * t), y = .24 + .72 * t;
      const x = Math.cos(phi), z = Math.sin(phi);
      for (let fan = 0; fan < branches; fan++) {
        const n = (fan + .5) / branches, h = y + (n - .55) * .04;
        const reach = r * (.12 + .88 * n), width = r * .35 * Math.sin(Math.PI * n) + .012;
        blade([x * reach, h, z * reach], [x * (reach + r * .19), h - .035, z * (reach + r * .19)],
          [x * reach - z * width, h + .024, z * reach + x * width],
          [x * reach + z * width, h + .044, z * reach - x * width],
          fan % 3 ? 0x345435 : 0x557344);
      }
    }
  }
  if (coarse && !fern) {
    const sides = 5;
    for (let i = 0; i < sides; i++) {
      const a = i * Math.PI * 2 / sides, b = (i + 1) * Math.PI * 2 / sides;
      blade([Math.cos(a)*.031,0,Math.sin(a)*.031], [Math.cos(b)*.031,0,Math.sin(b)*.031],
        [Math.cos(a)*.013,.84,Math.sin(a)*.013], [Math.cos(b)*.013,.84,Math.sin(b)*.013], 0x57432d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function createJurassicLandscape() {
  const group = new THREE.Group();
  const height = floodplainHeight;
  const land = new THREE.PlaneGeometry(2, 2, 256, 224).rotateX(-Math.PI / 2);
  const p = land.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const warp = (value, span) => span * (.30 * value + .70 * value ** 3);
    const x = warp(p.getX(i), floodplainBounds.x), z = warp(p.getZ(i), floodplainBounds.z);
    p.setXYZ(i, x, height(x, z), z);
  }
  land.computeVertexNormals();
  const ground = new THREE.Mesh(land, landscapeMaterial());
  ground.receiveShadow = true;
  group.add(ground);

  const coordinates = [], faces = [];
  for (let i = 0; i <= 248; i++) {
    const x = mix(-floodplainBounds.x, floodplainBounds.x, i / 248);
    const w = riverWidth(x) * 1.12;
    coordinates.push(x, -.64, riverCenter(x) - w, x, -.64, riverCenter(x) + w);
    if (i) faces.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  }
  const channel = new THREE.BufferGeometry();
  channel.setAttribute('position', new THREE.Float32BufferAttribute(coordinates, 3));
  channel.setIndex(faces);
  channel.computeVertexNormals();
  const water = new THREE.Mesh(channel, landscapeMaterial(true));
  water.receiveShadow = true;
  group.add(water);

  const rng = random(429);
  const trunkMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  const leafMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .81 });
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.12, .26, 1, 7), trunkMaterial, 132);
  const crowns = new THREE.InstancedMesh(foliage(false), leafMaterial, 216);
  const background = new THREE.InstancedMesh(foliage(false, true), leafMaterial, 2790);
  const ferns = new THREE.InstancedMesh(foliage(true), leafMaterial, 860);
  const gravel = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1), trunkMaterial, 380);
  const pose = new THREE.Object3D(), tint = new THREE.Color();
  function place(object, i, x, y, z, sx, sy, sz, yaw, color) {
    pose.position.set(x, y, z);
    pose.scale.set(sx, sy, sz);
    pose.rotation.set(0, yaw, 0);
    pose.updateMatrix();
    object.setMatrixAt(i, pose.matrix);
    if (color !== undefined) object.setColorAt(i, tint.setHex(color));
  }
  for (let i = 0; i < background.count; i++) {
    const near = i < 670;
    const x = (rng() - .5) * (near ? 1240 : 9700);
    const lane = i % 5 === 0 ? 1 : -1;
    const distance = (near ? 35 : 85) + (near ? 530 : 2500) * rng() ** 2.1;
    const z = riverCenter(x) + distance * lane;
    const y = height(x, z), scale = mix(3, 17, rng() ** 1.8);
    const corridor = x > -900 && x < 80 && Math.abs(z + x * .66 - 21) < 41;
    const central = corridor || (Math.abs(x) < 100 && z > -100 && z < 38);
    place(background, i, x, y, z, central ? 0 : scale, central ? 0 : scale, central ? 0 : scale,
      rng() * 6.28, rng() > .48 ? 0x4c6031 : 0x344727);
  }
  for (let i = 0; i < crowns.count; i++) {
    const x = (rng() - .5) * (i < trunks.count ? 237 : 485), z = riverCenter(x) - 10 - 140 * rng() ** 1.3;
    const y = height(x,z), size = mix(3.2, 15, rng() ** 1.68), spread = size * mix(.68, 1.18, rng()), yaw = rng()*6.28;
    if (i < trunks.count) place(trunks, i, x, y + size*.43, z, .58+size*.075, size*.86, .58+size*.075, yaw, 0x524538);
    place(crowns, i, x, y, z, spread, size, spread, yaw, rng() > .55 ? 0xfff2ba : 0xc5dfae);
  }
  for (let i = 0; i < ferns.count; i++) {
    // Ferns grow in loose colonies, leaving silt bars and open ground visible.
    const cx = (i % 17 - 8) * 6.3;
    const cz = (Math.floor(i / 17) % 9 - 3) * 5.3;
    const x = cx + (rng() - .5) * 6.4, z = cz + (rng() - .5) * 6.8;
    const scale = mix(.18, .89, rng() ** 2.1) * smooth(Math.abs(z - riverCenter(x)), 5.1, 7.7);
    place(ferns, i, x, height(x, z) - .035, z, scale, scale, scale, rng() * 6.28,
      rng() > .5 ? 0xffe9be : 0xc0deb9);
  }
  for (let i = 0; i < gravel.count; i++) {
    const x = (rng() - .5) * 124, z = (rng() - .5) * 64, scale = mix(.065, .67, rng() ** 3);
    place(gravel, i, x, height(x,z) + scale*.065, z, scale, scale * .31, scale * .7, rng() * 6.28,
      rng() > .65 ? 0x8b7f5d : 0x61584a);
  }
  trunks.castShadow = crowns.castShadow = true;
  ferns.receiveShadow = gravel.receiveShadow = true;
  group.add(background, trunks, crowns, ferns, gravel);
  return { group, height, tick(seconds) { ripples.value = seconds; } };
}
