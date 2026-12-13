import * as THREE from './vendor/three.module.js';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';

const fishProfiles = [
  { body: '#c3cdc1', stripes: true, count: 34, x: -18, z: 9, height: 4.0, scale: .34 },
  { body: '#e8bc30', stripes: false, count: 24, x: 11, z: -23, height: 3.1, scale: .27 },
  { body: '#6f939a', stripes: false, count: 38, x: 23, z: -58, height: 3.2, scale: .21 }
];

function paintGeometry(geometry, color) {
  const num = geometry.attributes.position.count;
  const colors = new Float32Array(num * 3);
  for (let i = 0; i < num; i++) color.toArray(colors, i * 3);
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function buildFishGeometry(profile) {
  const base = new THREE.Color(profile.body);
  const dark = new THREE.Color('#283939');
  const silver = new THREE.Color('#e8e2cc');
  const positions = [], colors = [], triangles = [];
  const sections = 24, sides = 12;
  const tint = new THREE.Color();
  for (let i = 0; i <= sections; i++) {
    // Longitudinal coordinates run from tail to nose.
    const along = i / sections, x = along * 1.52 - .72;
    const fullness = Math.sin(Math.PI * along) ** .78;
    const width = .023 + .20 * fullness * (.68 + .32 * along);
    const depth = .022 + .41 * fullness * (profile.stripes ? .82 : 1);
    for (let j = 0; j <= sides; j++) {
      const angle = j / sides * Math.PI * 2;
      const back = Math.cos(angle);
      positions.push(x, back * depth, Math.sin(angle) * width);
      tint.copy(base).lerp(back > 0 ? dark : silver, Math.abs(back) * .29);
      tint.toArray(colors, colors.length);
      if (i && j) {
        const a = i * (sides + 1) + j, b = a - sides - 1;
        triangles.push(b - 1, b, a - 1, a - 1, b, a);
      }
    }
  }
  const body = new THREE.BufferGeometry();
  body.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  body.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  body.setIndex(triangles);
  body.computeVertexNormals();
  const parts = [body.toNonIndexed()];
  function fin(vertices, tintColor) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.computeVertexNormals();
    parts.push(paintGeometry(geometry, tintColor));
  }
  const finTint = base.clone().lerp(dark, .25);
  fin([-.63,0,0,-1.17,.31,0,-1.02,0,.015, -.63,0,0,-1.02,0,.015,-1.17,-.305,0], finTint);
  fin([-.59,.26,0,.20,.38,0,-.24,.56,0, -.59,.26,0,-.24,.56,0,-.68,.37,0], finTint);
  fin([-.59,-.24,0,-.15,-.47,0,.14,-.29,0], finTint);
  const eye = new THREE.SphereGeometry(.045, 9, 6);
  eye.deleteAttribute('uv');
  for (const side of [-1, 1]) {
    fin([.29,-.08,side*.19,-.07,-.24,side*.36,-.18,-.14,side*.23], finTint);
    parts.push(paintGeometry(eye.clone().translate(.55,.082,side*.135).toNonIndexed(), dark));
  }
  const combined = mergeGeometries(parts);
  // Shader derives markings and tail motion from undeformed position in local metres.
  return combined;
}

export function buildReefFish(group, sample, random) {
  const clock = { value: 0 };
  const pose = new THREE.Object3D();
  const schools = fishProfiles.map((profile, schoolIndex) => {
    const material = new THREE.MeshStandardMaterial({
      vertexColors: true, side: THREE.DoubleSide, roughness: .36, metalness: .07
    });
    material.onBeforeCompile = shader => {
      shader.uniforms.fishClock = clock;
      shader.vertexShader = 'uniform float fishClock; varying vec3 fishLocal;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', `#include <begin_vertex>
          fishLocal = position;
          float tail = smoothstep(.05, 1.18, -position.x);
          float phase = fishClock * 13.5 + instanceMatrix[3].x * .41 + instanceMatrix[3].z * .18;
          transformed.z += sin(phase + position.x * 2.1) * tail * .29;
        `);
      shader.fragmentShader = 'varying vec3 fishLocal;\n' + shader.fragmentShader.replace(
        '#include <color_fragment>', `#include <color_fragment>
          ${profile.stripes ? `
          float phase = 25.1 * (fishLocal.x + .09 * fishLocal.y * fishLocal.y - .05 * fishLocal.y);
          float stripes = smoothstep(.36, .70, cos(phase)) * smoothstep(-.87, -.63, fishLocal.x)
            * (1. - smoothstep(.59,.76,fishLocal.x));
          diffuseColor.rgb *= 1. - .83 * stripes;
          ` : ''}
        `);
    };
    material.customProgramCacheKey = () => profile.stripes ? 'reef-fish-striped' : 'reef-fish-solid';
    const mesh = new THREE.InstancedMesh(buildFishGeometry(profile), material, profile.count);
    mesh.count = profile.count;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    group.add(mesh);
    const members = Array.from({length: mesh.count}, () => ({
      x: (random() - .5) * 14, y: (random() - .5) * 2.3, z: (random() - .5) * 7,
      phase: random() * Math.PI * 2, size: profile.scale * (.68 + random() * .65)
    }));
    return { profile, mesh, members, phase: schoolIndex * 2.17 };
  });

  return (now, visible) => {
    clock.value = now / 1000;
    for (const {profile, mesh, members, phase} of schools) {
      mesh.visible = visible;
      if (!visible) continue;
      const a = clock.value * .145 + phase;
      const centreX = profile.x + Math.sin(a) * 15, centreZ = profile.z + Math.cos(a) * 14;
      const course = Math.atan2(14 * Math.sin(a), 15 * Math.cos(a));
      members.forEach((part, i) => {
        const flick = clock.value * 1.45 + part.phase;
        const x = centreX + part.x * Math.cos(course) + part.z * Math.sin(course) + .4 * Math.sin(flick);
        const z = centreZ - part.x * Math.sin(course) + part.z * Math.cos(course) + .25 * Math.cos(flick);
        const floor = sample(x, z);
        pose.position.set(x, Math.min(-1.05, floor + profile.height + part.y + .29 * Math.cos(flick)), z);
        pose.rotation.set(.10 * Math.sin(flick), course + .20 * Math.cos(flick), .055 * Math.sin(flick));
        pose.scale.setScalar(part.size);
        pose.updateMatrix();
        mesh.setMatrixAt(i, pose.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}
