import * as THREE from '../vendor/three.module.js';

const mix = THREE.MathUtils.lerp, smooth = THREE.MathUtils.smoothstep;
const ripples = { value: 0 };
const riverCenter = x => -20 + 7.7 * Math.sin(x * .035 + .44) + 3.2 * Math.sin(x * .078 - .22);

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
      float field(vec2 p) {
        vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)))+vec4(0.,127.1,311.7,438.8))*43758.5453);
        return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', water ? `#include <color_fragment>
      vec2 p=landscapePoint.xz;
      float bands=field(p*vec2(.42,1.58)+vec2(ripples*.45,-ripples*.15));
      float shimmer=pow(.5+.5*sin(p.y*7.8+p.x*1.7+ripples*2.6+bands*4.5),9.);
      diffuseColor.rgb *= mix(vec3(.055,.116,.105),vec3(.19,.31,.238),bands)+shimmer*.095;
    ` : `#include <color_fragment>
      vec2 p=landscapePoint.xz;
      float river=-20.+7.7*sin(p.x*.035+.44)+3.2*sin(p.x*.078-.22);
      float dirt=field(p*.19)*.68+field(p*1.44)*.25;
      float gravel=field(p*17.)*.79+field(p*43.)*.21;
      vec3 silt=mix(vec3(.16,.096,.052),vec3(.40,.29,.16),dirt);
      vec3 plants=mix(vec3(.092,.110,.044),vec3(.23,.25,.10),dirt);
      float growth=smoothstep(.32,.68,field(p*.076)+dirt*.34)*smoothstep(5.5,10.,abs(p.y-river));
      diffuseColor.rgb *= mix(silt,plants,growth)*(.83+.34*gravel);
    `);
  };
  surface.customProgramCacheKey = () => water ? 'jurassic-water' : 'jurassic-alluvium';
  return surface;
}

function foliage(fern) {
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
    for (let tier = 0; tier < 19; tier++) {
      const t = tier / 19, phi = tier * 2.39996;
      const r = .44 * (1 - .77 * t), y = .24 + .72 * t;
      const x = Math.cos(phi), z = Math.sin(phi);
      for (let fan = 0; fan < 14; fan++) {
        const n = (fan + .5) / 14, h = y + (n - .55) * .04;
        const reach = r * (.12 + .88 * n), width = r * .35 * Math.sin(Math.PI * n) + .012;
        blade([x * reach, h, z * reach], [x * (reach + r * .19), h - .035, z * (reach + r * .19)],
          [x * reach - z * width, h + .024, z * reach + x * width],
          [x * reach + z * width, h + .044, z * reach - x * width],
          fan % 3 ? 0x345435 : 0x557344);
      }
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
  const height = (x, z) => {
    const toWater = Math.abs(z - riverCenter(x));
    const shoal = mix(-1.12, .22, smooth(toWater, 2.7, 7.0));
    const bank = smooth(toWater, 5.6, 13.);
    return shoal + bank * (.44 * Math.sin(x * .098) * Math.cos(z * .107) + .22 * Math.cos(z * .14)) +
      14 * smooth(Math.abs(z), 37, 145) * (.65 + .35 * Math.sin(x * .015 + z * .028));
  };
  const land = new THREE.PlaneGeometry(530, 375, 210, 160).rotateX(-Math.PI / 2);
  const p = land.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  land.computeVertexNormals();
  const ground = new THREE.Mesh(land, landscapeMaterial());
  ground.receiveShadow = true;
  group.add(ground);

  const coordinates = [], faces = [];
  for (let i = 0; i <= 150; i++) {
    const x = mix(-257, 257, i / 150), w = 5.15 + 1.15 * Math.sin(x * .052);
    coordinates.push(x, -.37, riverCenter(x) - w, x, -.37, riverCenter(x) + w);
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
  const crowns = new THREE.InstancedMesh(foliage(false), leafMaterial, 132);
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
  for (let i = 0; i < trunks.count; i++) {
    const x = (rng() - .5) * 237, z = riverCenter(x) - 10 - 101 * rng() ** 1.3;
    const y = height(x,z), size = mix(3.2, 15, rng() ** 1.68), spread = size * mix(.68, 1.18, rng()), yaw = rng()*6.28;
    place(trunks, i, x, y + size*.43, z, .58+size*.075, size*.86, .58+size*.075, yaw, 0x524538);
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
  group.add(trunks, crowns, ferns, gravel);
  return { group, height, tick(seconds) { ripples.value = seconds; } };
}
