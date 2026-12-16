import { createSurround } from './saucer-surround.js?v=423';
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
      const y = ground ? floor(px, pz) + .56 : origin.y + vertical * step * i / Math.max(speed, 4);
      positions.setXYZ(i*4+j, px, y, pz);
    }
  }
  positions.needsUpdate = true;
}

// Heading-up terrain overlay. Sample the same surface used by the chase camera.
function survey(scene, floor, surround) {
  const texture = document.createElement('canvas');
  texture.width = texture.height = 1024;
  const g = texture.getContext('2d');
  g.translate(512,512);
  g.scale(10,10);
  const wash = g.createRadialGradient(0,0,4,0,0,50);
  wash.addColorStop(0,'rgba(144,160,174,.98)');
  wash.addColorStop(.6,'rgba(125,143,158,.93)');
  wash.addColorStop(1,'rgba(100,130,150,0)');
  g.fillStyle = wash;
  g.fillRect(-51,-51,102,102);
  const base=g.getImageData(0,0,1024,1024);
  g.clearRect(-52,-52,104,104);
  g.lineWidth=.07;
  g.strokeStyle='#ddf7ff55';
  for(let i=-40;i<=40;i+=10) {
    const end=Math.sqrt(45**2-i*i);
    g.beginPath(); g.moveTo(i,-end); g.lineTo(i,end);
    g.moveTo(-end,i); g.lineTo(end,i); g.stroke();
  }
  for(const radius of [20,30,40]) {
    g.setLineDash([.45,.65]);
    g.strokeStyle='#e0faff99';
    g.beginPath(); g.arc(0,0,radius,0,Math.PI*2); g.stroke();
  }
  g.setLineDash([]);
  g.strokeStyle='#efffff';
  g.lineWidth=.24;
  for(let i=0;i<4;i++) {
    g.beginPath(); g.arc(0,0,19,i*Math.PI/2-.5,i*Math.PI/2+.5); g.stroke();
  }
  const marks=document.createElement('canvas');
  marks.width=marks.height=1024;
  marks.getContext('2d').drawImage(texture,0,0);
  const map=new THREE.CanvasTexture(texture);
  map.colorSpace=THREE.SRGBColorSpace;
  const geo=new THREE.PlaneGeometry(102.4,102.4,24,24);
  const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map,transparent:true,
    depthWrite:false,side:THREE.DoubleSide,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-2}));
  mesh.frustumCulled=false;
  mesh.renderOrder=2;
  mesh.visible=false;
  scene.add(mesh);
  const pos=geo.attributes.position, uv=geo.attributes.uv;
  let elapsed=1, refresh=1;
  return {mesh,update(s) {
    mesh.visible=s.height<65;
    refresh+=s.dt;
    if(s.height>450 || s.speed>100) surround.hide();
    else if(refresh>.18) {
      const changed=surround.update(s,mesh.visible?g:null,base);
      if(mesh.visible && changed!==false) {
        g.drawImage(marks,-51.2,-51.2,102.4,102.4);
        map.needsUpdate=true;
      }
      refresh=0;
    }
    if(!mesh.visible) {elapsed=1;return;}
    mesh.material.opacity=1-smoothstep(s.height,25,65);
    elapsed+=s.dt;
    if(elapsed<.08)return;
    elapsed=0;
    const c=Math.cos(s.heading),sn=Math.sin(s.heading);
    for(let i=0;i<pos.count;i++){
      const x=(uv.getX(i)-.5)*102.4,z=(.5-uv.getY(i))*102.4;
      const px=s.origin.x+c*x-sn*z,pz=s.origin.z+sn*x+c*z;
      const y=floor(px,pz);
      pos.setXYZ(i,px,Number.isFinite(y)?y+.48:s.origin.y-s.height,pz);
    }
    pos.needsUpdate=true;
  }};
}

export function createReality(scene, camera, root, floor) {
  const ribbon = trajectory();
  const surround=createSurround(root);
  const terrain=survey(scene,floor,surround);
  const fill=new THREE.HemisphereLight(0xf2f8ff,0x9bb3ce,1.6);
  const key=new THREE.DirectionalLight(0xfff6e5,2);
  fill.visible=key.visible=false;
  scene.add(ribbon,fill,key,key.target);
  const panel = document.createElement('section');
  panel.id = 'realityHud';
  panel.hidden = true;
  panel.setAttribute('aria-label','Reality View');
  panel.innerHTML = `<div><b></b> <small>km/h</small></div>
    <div><small>Above ground</small><strong></strong></div>
    <div><small>Heading</small><strong></strong></div>
    <div><small></small><strong></strong></div>`;
  const [speedText,altitude,headingText,nav]=panel.querySelectorAll('strong,b');
  const mode=panel.lastElementChild.firstElementChild;
  root.append(panel);
  const offset = new THREE.Vector3(), aim = new THREE.Vector3(), desired = new THREE.Vector3();
  let active = false, manual = null, automatic = false, guide = true;
  function hide() {
    surround.hide();
    panel.hidden = true;
    active = ribbon.visible = fill.visible = key.visible = terrain.mesh.visible = false;
    root.classList.remove('reality-active');
  }
  function update(s) {
    if (!active) root.classList.add('reality-active');
    panel.hidden = false;
    const { origin, dt, speed, heading, driving, flying, landing, height, yaw, tilt, zoom } = s;
    const ground = !flying;
    automatic = landing || (ground && (!driving || speed < (automatic ? 3 : 1.5)));
    const overhead = manual ?? automatic;
    const top=root.querySelector('#realityTop');
    if(top) top.textContent=overhead ? 'Chase' : 'Overhead';
    fill.visible=key.visible=true;
    const daylight=clamp(s.sun ?? 0,0,2.4)/2.4;
    fill.intensity=1.65*(1-daylight);
    key.intensity=2.25*(1-daylight);
    key.target.position.copy(origin);
    key.position.set(origin.x+32,origin.y+47,origin.z+22);
    if(guide) terrain.update(s);
    else {terrain.mesh.visible=false;surround.hide();}
    const air = flying ? smoothstep(height, 0, 85) : 0;
    const fast = smoothstep(speed, 0, 155);
    const distance = (overhead ? 70 : 54 + 12 * air + 35 * fast) * Math.max(.85, zoom) *
      Math.max(1, .86 / camera.aspect);
    const elevation = overhead ? 1.43 : clamp((landing ? .94 : lerp(driving ? .68 : .57, .33, air)) - tilt, .14, 1.52);
    const angle = heading - yaw + (overhead ? 0 : lerp(driving ? .14 : .49, 0, air));
    desired.set(-Math.sin(angle)*Math.cos(elevation), Math.sin(elevation),
      Math.cos(angle)*Math.cos(elevation)).multiplyScalar(distance);
    const alpha = 1 - Math.exp(-dt * 5);
    if (!active) {
      offset.copy(desired);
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
    const phase=landing ? 'Landing' : flying ? 'Flight' : driving ? 'Drive' : 'Parked';
    mode.textContent=phase+(overhead ? ' · Overhead' : '');
    const metres=Math.max(0,height);
    altitude.textContent=metres>=10000 ? (metres/1000).toFixed(1)+' km' : Math.round(metres)+' m';
    speedText.textContent = Math.round(speed * 3.6);
    headingText.textContent = String((Math.round(heading / rad) + 360) % 360).padStart(3,'0') + '°';
    const relative = s.bearing - heading;
    const arrow = Number.isFinite(relative) ? '↑↗→↘↓↙←↖'[(Math.round(relative * 4 / Math.PI) + 8) % 8] + ' ' : '';
    nav.textContent = arrow + (s.navigation || (terrain.mesh.visible ? '10 m grid' : 'Free flight'));
    panel.dataset.clearance = (eye.y - floor(eye.x,eye.z)).toFixed(2);
    panel.dataset.path = guide ? 'on' : 'off';
  }
  return { hide, update, toggleOverhead(){ manual = !(manual ?? automatic); },
    toggleGuide(){ guide = !guide; }, reset(){ manual = null; } };
}
