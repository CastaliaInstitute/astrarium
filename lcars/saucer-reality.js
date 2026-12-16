import * as THREE from './vendor/three.module.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const rad = Math.PI / 180;
const segments = 64;

// One reusable strip with two bright margins and a translucent centre.
function trajectory() {
  const geometry = new THREE.BufferGeometry();
  const position = new THREE.BufferAttribute(new Float32Array((segments + 1) * 12), 3);
  position.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', position);
  const colors = [], indices = [];
  for (let row = 0; row <= segments; row++) {
    const fade = 1 - smoothstep(row / segments, .68, 1);
    for (let col = 0; col < 4; col++) {
      const edge = col === 0 || col === 3;
      colors.push(.02, edge ? .95 : .38, 1, fade * (edge ? 1 : .46));
      if (row && col) {
        const i = row * 4 + col;
        indices.push(i-5,i-4,i, i-5,i,i-1);
      }
    }
  }
  geometry.setIndex(indices);
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false
  }));
  mesh.name = 'Nautilus predicted path';
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 3;
  return mesh;
}

const widths = [-1, -.83, .83, 1];
function trace(mesh, origin, heading, speed, turnRate, vertical, ground, floor) {
  const positions = mesh.geometry.attributes.position;
  // Show an aim guide at rest. Limit tight turns to less than half a circle.
  const distance = Math.min(ground ? Math.max(42, speed * 5) : clamp(speed * 4, 70, 1700),
    Math.abs(turnRate) > .001 ? Math.max(speed, 4) * 2.65 / Math.abs(turnRate) : Infinity);
  const step = distance / segments, delta = turnRate * step / Math.max(speed, 4);
  const width = ground ? 1.8 : clamp(speed * .04, 2, 9);
  let x = origin.x, z = origin.z;
  for (let i = 0; i <= segments; i++) {
    const angle = heading + i * delta;
    if (i) {
      x += Math.sin(angle - delta / 2) * step;
      z -= Math.cos(angle - delta / 2) * step;
    }
    for (let j = 0; j < 4; j++) {
      const side = widths[j] * width;
      const px = x + Math.cos(angle) * side, pz = z + Math.sin(angle) * side;
      const y = ground ? floor(px, pz) + .20 : origin.y + vertical * step * i / Math.max(speed, 4);
      positions.setXYZ(i*4+j, px, y, pz);
    }
  }
  positions.needsUpdate = true;
}

export function createReality(scene, camera, root, floor) {
  const ribbon = trajectory();
  scene.add(ribbon);
  const panel = document.createElement('section');
  panel.id = 'realityHud';
  panel.hidden = true;
  panel.setAttribute('aria-label','Reality View');
  panel.innerHTML = `<div><small>REALITY VIEW</small><strong></strong></div>
    <div><b></b> <small>km/h</small></div><div><small>HDG</small><strong></strong></div>
    <div><small>Navigation</small><strong></strong></div>`;
  const [mode,speedText,headingText,nav] = panel.querySelectorAll('strong,b');
  root.append(panel);
  const offset = new THREE.Vector3(), aim = new THREE.Vector3(), desired = new THREE.Vector3();
  let active = false, overhead = false, guide = true;
  function hide() {
    panel.hidden = true;
    active = ribbon.visible = false;
    root.classList.remove('reality-active');
  }
  function update(s) {
    if (!active) root.classList.add('reality-active');
    panel.hidden = false;
    const { origin, dt, speed, heading, driving, flying, landing, height, yaw, tilt, zoom } = s;
    const ground = !flying;
    const air = flying ? smoothstep(height, 0, 85) : 0;
    const fast = smoothstep(speed, 0, 155);
    const distance = (overhead ? 79 : 54 + 12 * air + 35 * fast) * Math.max(.85, zoom) *
      Math.max(1, .86 / camera.aspect);
    const elevation = overhead ? 1.55 : clamp((landing ? .94 : lerp(driving ? .68 : .57, .33, air)) - tilt, .14, 1.52);
    const angle = heading - yaw + (overhead ? 0 : lerp(driving ? .14 : .49, 0, air));
    desired.set(-Math.sin(angle)*Math.cos(elevation), Math.sin(elevation),
      Math.cos(angle)*Math.cos(elevation)).multiplyScalar(distance);
    const alpha = 1 - Math.exp(-dt * 5);
    if (!active) {
      offset.subVectors(camera.position, origin);
      aim.set(0,0,0);
      active = true;
    }
    offset.lerp(desired, alpha);
    const ahead = overhead ? 0 : driving ? 9 : flying ? 11 + fast * 13 : 5;
    desired.set(Math.sin(heading)*ahead, 0, -Math.cos(heading)*ahead);
    aim.lerp(desired, alpha);
    const eye = camera.position.copy(origin).add(offset);
    // Lift the camera if the slope between it and the hull obscures the ship.
    for (let i = 2; i <= 12; i++) {
      const t = i / 12;
      const y = floor(origin.x + t * offset.x, origin.z + t * offset.z);
      if (Number.isFinite(y)) eye.y = Math.max(eye.y, origin.y + (y + 1.6 - origin.y) / t);
    }
    offset.y = eye.y - origin.y;
    camera.lookAt(desired.copy(origin).add(aim));
    ribbon.visible = guide;
    if (guide) trace(ribbon, origin, heading, speed, s.turnRate, s.vertical, ground, floor);
    mode.textContent = overhead ? 'Overhead' : landing ? 'Landing' : flying ? 'Flight' : driving ? 'Drive' : 'Parked';
    speedText.textContent = Math.round(speed * 3.6);
    headingText.textContent = String((Math.round(heading / rad) + 360) % 360).padStart(3,'0') + '°';
    const relative = s.bearing - heading;
    const arrow = Number.isFinite(relative) ? '↑↗→↘↓↙←↖'[(Math.round(relative * 4 / Math.PI) + 8) % 8] + ' ' : '';
    nav.textContent = arrow + (s.navigation || 'HAT ↑ Nearest');
    panel.dataset.clearance = (eye.y - floor(eye.x,eye.z)).toFixed(2);
    panel.dataset.path = guide ? 'on' : 'off';
  }
  return { hide, update, toggleOverhead(){ overhead = !overhead; },
    toggleGuide(){ guide = !guide; }, reset(){ overhead = false; } };
}
