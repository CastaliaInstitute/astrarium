import * as THREE from '../vendor/three.module.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;

// DEM-column/row anchors constrain the valley-floor search to each drainage.
// Flow is stored in downstream order. Pipe Creek joins from the south.
const drainages = [
  { width: 49, axis: 'column', search: 23, offset: 7.2, anchors: [
    [767, 640], [704, 640], [640, 645], [580, 626], [512, 620], [450, 592], [390, 551],
    [325, 497], [275, 458], [225, 437], [175, 412], [125, 382], [70, 375], [1, 385]
  ] },
  { width: 16, axis: 'row', search: 16, offset: 11, anchors: [
    [11, 272], [48, 254], [105, 230], [159, 188], [205, 148], [258, 121], [313, 99], [353, 73], [377, 60]
  ] },
  { width: 13, axis: 'row', search: 13, offset: 10, anchors: [
    [563, 68], [525, 72], [492, 51], [465, 36], [425, 28], [398, 32], [388, 42]
  ] },
  { width: 15, axis: 'row', search: 13, offset: 10, anchors: [
    [252, 409], [300, 400], [327, 403], [354, 377], [367, 345], [399, 319], [441, 291], [452, 264]
  ] }
];

function followValley({ anchors, axis, search }, elevation, points, step) {
  const at = axis === 'column' ? (x, z) => [x, z] : (z, x) => [x, z];
  const path = anchors.flatMap(([last, center], index) => {
    if (!index) return [];
    const [first, previous] = anchors[index - 1];
    const count = Math.abs(last - first);
    return Array.from({ length: count + (index === anchors.length - 1 ? 1 : 0) }, (_, i) => {
      const scan = first + Math.sign(last - first) * i;
      const guide = lerp(previous, center, i / count);
      let best = Math.round(guide), lowest = Infinity;
      for (let candidate = Math.max(0, Math.round(guide) - search); candidate <= Math.min(points - 1, Math.round(guide) + search); candidate++) {
        const [x, z] = at(scan, candidate);
        const score = elevation[z * points + x] + .92 * Math.abs(guide - candidate);
        if (score < lowest) {
          best = candidate;
          lowest = score;
        }
      }
      return at(scan, best);
    });
  });
  // Smooth the cell-scale stair steps before forming strip normals.
  return path.map((point, i) => {
    const before = path[Math.max(0, i - 2)], after = path[Math.min(path.length - 1, i + 2)];
    return { x: (before[0] + 2 * point[0] + after[0]) * step / 4,
      z: (before[1] + 2 * point[1] + after[1]) * step / 4 };
  });
}

function waterMaterial(time, tint, tributary) {
  const water = new THREE.MeshStandardMaterial({ color: tint, roughness: .36, transparent: true, depthWrite: false });
  water.onBeforeCompile = shader => {
    shader.uniforms.flowTime = time;
    shader.uniforms.tributary = { value: Number(tributary) };
    shader.vertexShader = 'varying vec2 waterCourse; attribute float rapids; varying float rapid;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nwaterCourse = uv; rapid = rapids;');
    shader.fragmentShader = `varying vec2 waterCourse; varying float rapid;
      uniform float flowTime, tributary;
      float waterHash(vec2 p) {
        vec3 q = fract(vec3(p.xyx)*.1031);
        q += dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float waterNoise(vec2 p) {
        vec2 cell = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(waterHash(cell),waterHash(cell+vec2(1,0)),f.x),
          mix(waterHash(cell+vec2(0,1)),waterHash(cell+vec2(1,1)),f.x),f.y);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float drift = waterCourse.x - flowTime * mix(13.5, 8.5, tributary);
      float lateral = abs(waterCourse.y * 2. - 1.);
      vec2 uvFlow = vec2(drift*.061, waterCourse.y*2.8);
      float waves = waterNoise(uvFlow)*2.-1.;
      float ripples = .5+.5*sin(drift*.24+waterCourse.y*15.+waves*4.1);
      float broken = smoothstep(.28,.86,waterNoise(uvFlow*vec2(.68,2.17)+vec2(3.,1.)));
      float whitewater = smoothstep(.56,.98,broken*rapid + ripples*.29 + waves*.16);
      float shimmer = smoothstep(.62,.95, ripples*.40 + broken*.56);
      float rocks = smoothstep(.69,.97,lateral+waves*.08);
      diffuseColor.rgb *= .73 + .19*waves + .29*ripples;
      diffuseColor.rgb += vec3(.085,.15,.14)*shimmer;
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.46,.43,.31),rocks*.38);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.72,.88,.85),whitewater*.89);
      diffuseColor.a *= (1.-smoothstep(.79,1.,lateral));
    `);
  };
  return water;
}

export function canyonWater(heights, rise, points, width) {
  const group = new THREE.Group();
  group.name = 'Colorado River and tributaries';
  const step = width / (points - 1), half = width / 2;
  const time = { value: 0 };
  const centerlines = drainages.map(drainage => followValley(drainage, heights, points, step));
  const mainCourse = centerlines[0];
  function sample(data, { x, z }) {
    const u = clamp(x / step, 0, points - 1.001), v = clamp(z / step, 0, points - 1.001);
    const col = Math.floor(u), row = Math.floor(v), index = row * points + col;
    return lerp(lerp(data[index], data[index + 1], u - col),
      lerp(data[index + points], data[index + points + 1], u - col), v - row);
  }
  const mouths = centerlines.slice(1).map(course => course.at(-1));
  const channels = centerlines.map((route, channelIndex) => {
    const tributary = channelIndex > 0;
    const spec = drainages[channelIndex], variation = channelIndex * .83;
    const spans = route.filter((_, i) => i % 2 === 0 || i === route.length - 1);
    const geometry = new THREE.BufferGeometry(), faces = [];
    const positions = new Float32Array(spans.length * 6);
    const uv = new Float32Array(spans.length * 4), rapids = new Float32Array(spans.length * 2);
    let distance = 0;
    const samples = spans.map((point, i) => {
      const previous = spans[Math.max(0, i - 1)], next = spans[Math.min(spans.length - 1, i + 1)];
      const length = Math.hypot(next.x - previous.x, next.z - previous.z) || 1;
      const altitude = sample(heights, point);
      const grade = Math.max(0, (sample(heights, previous) - sample(heights, next)) / length);
      const junction = tributary ? 0 : Math.max(...mouths.map(mouth =>
        1 - smoothstep(Math.hypot(point.x - mouth.x, point.z - mouth.z), 22, 220)));
      const narrowing = .70 + .24 * Math.sin(distance * .0051 + variation) ** 2 + .10 * Math.sin(distance * .014) ** 2;
      const whitewater = clamp(.13 + .55 * smoothstep(grade, .008, .040) + .67 * junction, 0, 1);
      uv.set([distance, 0, distance, 1], i * 4);
      rapids.fill(whitewater, i * 2, i * 2 + 2);
      if (i < spans.length - 1) faces.push(i*2,i*2+2,i*2+1, i*2+1,i*2+2,i*2+3);
      distance += Math.hypot(next.x - point.x, next.z - point.z);
      return { altitude, rise: sample(rise, point), x: point.x - half, z: point.z - half,
        dx: (next.z - previous.z) / length * spec.width * narrowing,
        dz: -(next.x - previous.x) / length * spec.width * narrowing };
    });
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geometry.setAttribute('rapids', new THREE.BufferAttribute(rapids, 1));
    geometry.setIndex(faces);
    const mesh = new THREE.Mesh(geometry, waterMaterial(time, tributary ? 0x688e7e : 0x507772, tributary));
    mesh.frustumCulled = false;
    group.add(mesh);
    return { mesh, samples, spec, tributary };
  });
  let previousRewind = -1;
  function update(rewind, clock) {
    time.value = clock;
    if (rewind === previousRewind) return;
    previousRewind = rewind;
    for (const { mesh, samples, spec, tributary } of channels) {
      const opacity = 1 - smoothstep(rewind, tributary ? .61 : .77, tributary ? .88 : .96);
      mesh.visible = opacity > .005;
      if (!mesh.visible) continue;
      mesh.material.opacity = opacity;
      const position = mesh.geometry.attributes.position;
      const spread = lerp(1, tributary ? 1.29 : 1.46, rewind);
      for (const [index, { altitude, rise, x, z, dx, dz }] of samples.entries()) {
        const y = altitude + rise * rewind + spec.offset + (tributary ? 6 : 15) * rewind;
        position.setXYZ(index * 2, x - dx*spread, y, z - dz*spread);
        position.setXYZ(index * 2 + 1, x + dx*spread, y, z + dz*spread);
      }
      position.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    }
  }
  update(0, 0);
  function heightAt(x, z, rewind) {
    const point = { x: x + half, z: z + half };
    return sample(heights, point) + sample(rise, point) * rewind;
  }
  function atFraction(fraction, rewind) {
    const { x, z } = mainCourse[Math.round(fraction * (mainCourse.length - 1))];
    return new THREE.Vector3(x - half, heightAt(x - half, z - half, rewind), z - half);
  }
  return { group, update, heightAt, atFraction, river: mainCourse.map(({ x, z }) => ({ x: x - half, z: z - half })) };
}
