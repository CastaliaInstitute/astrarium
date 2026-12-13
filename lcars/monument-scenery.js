import * as THREE from './vendor/three.module.js';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';

const { lerp } = THREE.MathUtils;

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export const drivewayDetail = { x: 52, z: 42 };

export function drivewaySurface(surface, close = false) {
  surface.customProgramCacheKey = () => 'driveway-ground-' + (close ? 'detail' : 'surrounding');
  surface.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 groundMetres;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ngroundMetres = position.xz;');
    shader.fragmentShader = `varying vec2 groundMetres;
      float gravelCorner(vec2 p) {
        vec3 q=fract(vec3(p.xyx)*.1031);
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noiseAt(vec2 p) {
        vec2 cell=floor(p), t=fract(p);
        t=t*t*(3.-2.*t);
        float a=gravelCorner(cell), b=gravelCorner(cell+vec2(1.,0.));
        float c=gravelCorner(cell+vec2(0.,1.)), d=gravelCorner(cell+vec2(1.,1.));
        return mix(mix(a,b,t.x),mix(c,d,t.x),t.y);
      }
      float packedGravel(vec2 p) {
        float gravel=noiseAt(p*29.);
        float dust=noiseAt(p*3.7);
        return mix(gravel,dust,.27);
      }
      float apron(vec2 p) {
        vec2 q=vec2((p.x+.35*p.y+1.5)/14.,(p.y-1.6)/9.8);
        float clearing=1.-smoothstep(.64,1.18,length(q)+noiseAt(p*.44)*.16);
        float turnaround=1.-smoothstep(.70,1.22,length((p-vec2(-7.,6.))*vec2(.155,.11)));
        return max(clearing,turnaround);
      }
    ` + shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      ${close ? '' : `if (abs(groundMetres.x) < ${drivewayDetail.x.toFixed(1)} &&
        abs(groundMetres.y) < ${drivewayDetail.z.toFixed(1)}) discard;`}
      float wear=apron(groundMetres);
      float groundFootprint=max(length(dFdx(groundMetres)),length(dFdy(groundMetres)));
      float chip=mix(packedGravel(groundMetres),.5,smoothstep(.017,.15,groundFootprint));
      float gravelPatch=noiseAt(groundMetres*.39);
      vec3 aggregate=mix(vec3(.235,.177,.126),vec3(.398,.322,.238),gravelPatch);
      aggregate*=.65+.66*chip;
      diffuseColor.rgb=mix(diffuseColor.rgb,aggregate,wear*.90);
    `).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 slope=dFdx(vViewPosition);
      vec3 crossSlope=dFdy(vViewPosition);
      vec3 u=cross(normal,crossSlope), v=cross(slope,normal);
      float denominator=dot(slope,u);
      float grain=(chip-.5)*wear*.005;
      normal=normalize(abs(denominator)*normal-sign(denominator)*(dFdx(grain)*u+dFdy(grain)*v));
    `);
  };
  return surface;
}

function branchCluster(seed, coarse) {
  const random = seeded(seed), parts = [];
  const count = coarse ? 13 : 87;
  const crown = new THREE.IcosahedronGeometry(1, 0);
  const transform = new THREE.Object3D();
  for (let j = 0; j < count; j++) {
    const tier = j / count;
    const azimuth = j * 2.39996 + random() * .37;
    const reach = (1 - tier) ** .84 * lerp(.07, .29, random());
    const length = (.059 + .13 * (1 - tier) ** .9) * lerp(.75, 1.2, random());
    transform.position.set(Math.cos(azimuth) * reach, lerp(.26, .98, tier) + .08 * (random() - .5),
      Math.sin(azimuth) * reach);
    transform.rotation.set(Math.sin(azimuth) * .24, -azimuth, -.11);
    transform.scale.set(length, lerp(.037, .077, random()) * (1 - tier * .48), length * .65);
    transform.updateMatrix();
    const branch = crown.clone().applyMatrix4(transform.matrix);
    const colors = new Float32Array(branch.attributes.position.count * 3);
    const color = new THREE.Color().setHSL(lerp(.18, .28, random()), lerp(.22, .46, random()),
      lerp(.22, .39, random()));
    for (let k = 0; k < colors.length; k += 3) color.toArray(colors, k);
    branch.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(branch);
  }
  const canopy = mergeGeometries(parts);
  crown.dispose();
  parts.forEach(part => part.dispose());
  return canopy;
}

export function addDrivewayWoodland(group, trees) {
  const subsets = new Map();
  for (const [i, tree] of trees.entries()) {
    const near = Math.hypot(tree[0], tree[2]) < 88;
    const variant = i % 3 + (near ? 0 : 3);
    if (!subsets.has(variant)) subsets.set(variant, []);
    subsets.get(variant).push(tree);
  }
  const random = seeded(717);
  const transform = new THREE.Object3D(), tint = new THREE.Color();
  for (const [variant, locations] of subsets) {
    const coarse = variant >= 3;
    const needles = new THREE.InstancedMesh(branchCluster(100 + variant, coarse),
      new THREE.MeshStandardMaterial({ color: 0x919d81, vertexColors: true, roughness: .95 }), locations.length);
    const bark = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(.044, .14, 1, coarse ? 5 : 8),
      new THREE.MeshStandardMaterial({ color: 0x645241, roughness: .95 }), locations.length);
    needles.castShadow = bark.castShadow = !coarse;
    needles.receiveShadow = !coarse;
    for (const [index, [x, y, z, height]] of locations.entries()) {
      const width = height * lerp(.64, 1.1, random());
      const yaw = random() * Math.PI * 2;
      transform.position.set(x, y, z);
      transform.rotation.set((random() - .5) * .14, yaw, (random() - .5) * .13);
      transform.scale.set(width, height, width * lerp(.76, 1.12, random()));
      transform.updateMatrix();
      needles.setMatrixAt(index, transform.matrix);
      needles.setColorAt(index, tint.setHSL(.19 + .08 * random(), .19 + .11 * random(), .34 + .15 * random()));
      transform.position.y = y + height * .33;
      transform.scale.set(.6 + .3 * random(), height * .66, 1);
      transform.updateMatrix();
      bark.setMatrixAt(index, transform.matrix);
    }
    group.add(needles, bark);
  }
}

export function addDrivewayStructure(group, ground) {
  const structure = new THREE.Group();
  const x = -18.4, z = 6.9, base = ground(x, z);
  if (!Number.isFinite(base)) return;
  const walls = new THREE.MeshStandardMaterial({ color: 0x827b67, roughness: .81 });
  const trim = new THREE.MeshStandardMaterial({ color: 0xbbb6a5, roughness: .78 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x423e36, roughness: .96 });
  const windows = new THREE.MeshStandardMaterial({ color: 0x253b42, roughness: .29, metalness: .18 });
  function box(width, height, depth, mat, x, y, z) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    structure.add(mesh);
    return mesh;
  }
  const width = 17.8, depth = 10.8, eave = 3.25, pitch = .29, span = depth * .5 + .4;
  box(width, eave, depth, walls, 0, eave * .5, 0);
  box(width + .12, .28, depth + .12, trim, 0, .13, 0);
  const points = new Float32Array([
    -width/2,eave,-depth/2, -width/2,eave,depth/2, -width/2,eave+depth*.5*pitch,0,
    width/2,eave,depth/2, width/2,eave,-depth/2, width/2,eave+depth*.5*pitch,0
  ]);
  const ends = new THREE.BufferGeometry();
  ends.setAttribute('position', new THREE.BufferAttribute(points, 3));
  ends.computeVertexNormals();
  const gables = new THREE.Mesh(ends, walls);
  gables.castShadow = true;
  structure.add(gables);
  const angle = Math.atan(pitch);
  for (const sign of [-1, 1]) {
    const panel = box(width + .72, .23, span / Math.cos(angle), roof,
      0, eave + span * .5 * pitch, sign * span * .5);
    panel.rotation.x = sign * angle;
    box(width + .73, .18, .13, trim, 0, eave - .05, sign * (depth/2 + .34));
  }
  for (const x of [-5.8, -.1, 5.0]) {
    box(1.65, 1.34, .07, trim, x, 1.85, -depth / 2 - .045);
    box(1.42, 1.12, .07, windows, x, 1.85, -depth / 2 - .080);
    box(.055, 1.12, .06, trim, x, 1.85, -depth / 2 - .12);
  }
  box(.08, 2.15, 1.14, trim, width/2 + .05, 1.1, 1.25);
  box(.08, 1.92, .94, roof, width/2 + .095, 1.08, 1.25);
  structure.position.set(x, base - .18, z);
  structure.rotation.y = -.08;
  group.add(structure);
}
