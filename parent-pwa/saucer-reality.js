import { createSurround } from './saucer-surround.js?v=442';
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
function trace(mesh, origin, heading, speed, turnRate, vertical, ground, floor, unit=1) {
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
      x += Math.sin(angle - delta / 2) * step * unit;
      z -= Math.cos(angle - delta / 2) * step * unit;
    }
    for (let j = 0; j < 4; j++) {
      const side = widths[j] * width * unit;
      const px = x + Math.cos(angle) * side, pz = z + Math.sin(angle) * side;
      const y = ground ? floor(px, pz) + .56 * unit : origin.y + vertical * step * i / Math.max(speed, 4) * unit;
      positions.setXYZ(i*4+j, px, y, pz);
    }
  }
  positions.needsUpdate = true;
}

// Heading-up terrain overlay. Sample the same surface used by the chase camera.
function survey(scene, floor, surround, compactGpu) {
  const texture = document.createElement('canvas');
  const size=compactGpu ? 512 : 1024;
  texture.width=texture.height=size;
  const g=texture.getContext('2d',{willReadFrequently:compactGpu});
  g.translate(size/2,size/2);
  g.scale(size/102.4,size/102.4);
  const wash = g.createRadialGradient(0,0,4,0,0,50);
  wash.addColorStop(0,'rgba(144,160,174,.34)');
  wash.addColorStop(.6,'rgba(125,143,158,.23)');
  wash.addColorStop(1,'rgba(100,130,150,0)');
  g.fillStyle = wash;
  g.fillRect(-51,-51,102,102);
  const blank=g.createImageData(size,size);
  const base=g.getImageData(0,0,size,size);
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
  marks.width=marks.height=size;
  marks.getContext('2d').drawImage(texture,0,0);
  // A moving drive map changes every few frames. Avoid transferring a new
  // full-size GPU-backed canvas and generating mipmaps on mobile WebKit.
  const pixels=compactGpu ? new Uint8Array(size*size*4) : null;
  const map=compactGpu ? new THREE.DataTexture(pixels,size,size) : new THREE.CanvasTexture(texture);
  if(compactGpu){
    map.minFilter=map.magFilter=THREE.LinearFilter;
    map.flipY=true;
    map.generateMipmaps=false;
  }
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
    mesh.material.opacity=1-smoothstep(s.height,42,85);
    mesh.visible=mesh.material.opacity>0;
    refresh+=s.dt;
    if(s.height>450 || s.speed>100) surround.hide();
    else if(refresh>.18) {
      const changed=surround.update(s,mesh.visible?g:null,(s.driveway||s.photoDrive)?blank:base);
      if(mesh.visible && changed!==false) {
        if(!s.photoDrive)g.drawImage(marks,-51.2,-51.2,102.4,102.4);
        if(pixels)pixels.set(g.getImageData(0,0,size,size).data);
        map.needsUpdate=true;
      }
      refresh=0;
    }
    if(!mesh.visible) {elapsed=1;return;}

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

export function createRealityHud(root,hasGrid=()=>false) {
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
  const toggle=root.querySelector('#hudToggle');
  const keyName='nautilus-flight-hud';
  let enabled=true;
  try { enabled=localStorage.getItem(keyName)!=='off'; } catch {}
  function syncHud() {
    toggle.textContent=enabled?'HUD on':'HUD off';
    toggle.setAttribute('aria-pressed',String(enabled));
    panel.hidden=!enabled || !panel.dataset.ready;
  }
  syncHud();
  toggle.onclick=()=>{
    enabled=!enabled;
    try { localStorage.setItem(keyName,enabled?'on':'off'); } catch {}
    syncHud();
  };
  const tape=document.createElement('canvas');
  tape.width=800;tape.height=76;tape.className='headingTape';
  tape.setAttribute('aria-hidden','true');
  const ctx=tape.getContext('2d');
  ctx.scale(2,2);
  panel.append(tape);
  const flight=document.createElement('aside');
  flight.className='flightData';
  flight.innerHTML=`<span><small>Vertical</small><strong></strong></span>
    <svg viewBox="-40 -40 80 80" role="img" aria-label="Attitude">
      <defs><clipPath id="attitudeClip"><circle r="35"/></clipPath></defs>
      <g clip-path="url(#attitudeClip)">
        <circle r="35" fill="#245f7c"/>
        <g data-level><rect x="-70" width="140" height="110" fill="#654b39"/>
        <path d="M-55 0H55 M-9 -12H9 M-9 12H9 M-6 -24H6 M-6 24H6" fill="none" stroke="white" stroke-width="1.5"/></g>
      </g>
      <circle r="35" fill="none" stroke="#9cbccb"/>
      <path d="M-29 0H-11L-5 5M29 0H11L5 5M-2 0H2" fill="none" stroke="#ffcf68" stroke-width="3"/>
    </svg>
    <span><small>Throttle</small><strong></strong><i></i></span>`;
  panel.append(flight);
  const [climb,power]=flight.querySelectorAll('strong');
  const horizon=flight.querySelector('[data-level]'), bar=flight.querySelector('i');
  const cardinal=['N','NE','E','SE','S','SW','W','NW'];
  let nextHud=0,lastOrbit=null,compass=null;
  function instruments(s,overhead) {
    if(!panel.dataset.ready)panel.dataset.ready='1';
    if(panel.hidden===enabled)panel.hidden=!enabled;
    if(!enabled) return;
    if(s.orbit){
      const o=s.orbit
      const key=[s.navigation,s.phase,o.latitude.toFixed(1),o.longitude.toFixed(1),o.zoom<.1?o.zoom.toExponential(0):o.zoom.toFixed(1),s.heading.toFixed(3)].join('|')
      if(lastOrbit===key)return
      lastOrbit=key
    }else lastOrbit=null
    const now=performance.now();
    if(!s.orbit && now<nextHud) return;
    nextHud=now+50;
    const {heading,speed,height,landing,flying,driving}=s;
    const degrees=heading/rad;
    const relative=s.bearing-heading;
    const phase=s.phase || (landing?'Landing':flying?'Flight':driving?'Drive':'Parked');
    mode.textContent=phase+(overhead?' · Overhead':'');
    if(!s.orbit) altitude.previousElementSibling.textContent=s.depth!=null?'Est. depth':'Above ground';
    const metres=Math.max(0,s.depth??height);
    altitude.textContent=metres>=10000?(metres/1000).toFixed(1)+' km':Math.round(metres)+' m';
    speedText.textContent=Math.round(speed*3.6);
    headingText.textContent=String((Math.round(degrees)+360)%360).padStart(3,'0')+'°';
    const arrow=Number.isFinite(relative)?'↑↗→↘↓↙←↖'[(Math.round(relative*4/Math.PI)+8)%8]+' ':'';
    nav.textContent=s.roadLabel || arrow+(s.navigation || (s.cockpit?'Cockpit':hasGrid()?'10 m grid':flying?'Free flight':'Exterior'));
    // Atlas units are illustrative. Show camera coordinates instead of flight telemetry.
    if(s.orbit){
      speedText.nextElementSibling.textContent='×'
      altitude.previousElementSibling.textContent='Latitude'
      headingText.previousElementSibling.textContent='Longitude'
      speedText.textContent=s.orbit.zoom<.1?s.orbit.zoom.toExponential(0):s.orbit.zoom.toFixed(1)
      altitude.textContent=s.orbit.latitude.toFixed(1)+'°'
      headingText.textContent=s.orbit.longitude.toFixed(1)+'°'
    }
    else if(speedText.nextElementSibling.textContent==='×'){
      speedText.nextElementSibling.textContent='km/h'
      altitude.previousElementSibling.textContent='Above ground'
      headingText.previousElementSibling.textContent='Heading'
    }
    ctx.clearRect(0,0,400,38);
    // One north-to-north strip plus margins for wrapping past zero.
    if(window.NautilusGL){
      if(!compass){
        compass=document.createElement('canvas');
        compass.width=1840;compass.height=38;
        const ink=compass.getContext('2d');
        ink.textAlign='center';
        for(let d=-50;d<=410;d+=5){
          const angle=(d+360)%360,x=200+d*4,major=angle%15===0;
          ink.fillStyle=major?'#e6f8ff':'#89a5b7';
          ink.fillRect(x-.6,0,1.2,major?10:5);
          if(major){
            ink.font=angle%45?'12px system-ui':'bold 14px system-ui';
            ink.fillText(angle%45?angle:cardinal[angle/45],x,26);
          }
        }
      }
      ctx.drawImage(compass,Math.round(((degrees%360+360)%360)*4),0,400,38,0,0,400,38);
      ctx.textAlign='center';
    }else{
      ctx.textAlign='center';
      for(let d=Math.floor(degrees/5)*5-50;d<=degrees+50;d+=5) {
        const x=200+(d-degrees)*4, angle=(d+360)%360;
        const major=angle%15===0;
        ctx.fillStyle=major?'#e6f8ff':'#89a5b7';
        ctx.fillRect(x-.6,0,1.2,major?10:5);
        if(major) {
          ctx.font=angle%45?'12px system-ui':'bold 14px system-ui';
          ctx.fillText(angle%45?angle:cardinal[angle/45],x,26);
        }
      }
    }
    ctx.fillStyle='#61e8ff';
    ctx.beginPath();ctx.moveTo(194,38);ctx.lineTo(200,29);ctx.lineTo(206,38);ctx.fill();
    if(Number.isFinite(relative)) {
      const delta=Math.atan2(Math.sin(relative),Math.cos(relative))/rad;
      const x=200+clamp(delta*4,-191,191);
      ctx.fillStyle='#ffcb62';
      ctx.font='bold 15px system-ui';
      ctx.fillText(delta>48?'▶':delta< -48?'◀':'◆',x,12);
    }
    flight.hidden=!flying;
    if(!flying)return;
    horizon.setAttribute('transform',`rotate(${s.bank/rad}) translate(0 ${clamp(s.pitch/rad*1.2,-35,35)})`);
    climb.textContent=(s.vertical>0?'+':'')+s.vertical.toFixed(1)+' m/s';
    power.textContent=Math.round(s.throttle)+'%';
    bar.style.setProperty('--power',s.throttle+'%');
  }

  return {panel,instruments};
}

export function createReality(scene, camera, root, floor, compactGpu=false, localMap=false) {
  const ribbon = trajectory();
  // Local worlds provide their own navigation instead of geographic road tiles.
  const surround=localMap ? {hide(){}} : createSurround(root);
  const terrain=localMap ? {mesh:{visible:false}} : survey(scene,floor,surround,compactGpu);
  const fill=new THREE.HemisphereLight(0xf2f8ff,0x9bb3ce,1.6);
  const key=new THREE.DirectionalLight(0xfff6e5,2);
  fill.visible=key.visible=false;
  scene.add(ribbon,fill,key,key.target);
  const {panel,instruments}=createRealityHud(root,()=>terrain.mesh.visible);
  const offset = new THREE.Vector3(), aim = new THREE.Vector3(), desired = new THREE.Vector3();
  const upAxis = new THREE.Vector3(0,1,0);
  let active = false, manual = null, automatic = false, guide = true, local=null;
  const siteView=new URLSearchParams(location.search).get('view');
  const porchView=siteView==='porch';
  const homeView=porchView || siteView==='courtyard';
  function hide() {
    surround.hide();
    panel.hidden = true;
    active = ribbon.visible = fill.visible = key.visible = terrain.mesh.visible = false;
    root.classList.remove('reality-active');
  }
  function update(s) {
    if(s.cockpit) {
      if(active) hide();
      // Keep the road visible through the windscreen after sunset.
      fill.visible=key.visible=s.driving;
      if(s.driving){
        const night=1-clamp(s.sun/2.4,0,1);
        fill.intensity=.95*night;
        key.intensity=1.7*night;
        key.target.position.copy(s.origin);
        key.position.set(s.origin.x-28*Math.sin(s.heading),s.origin.y+24,
          s.origin.z+28*Math.cos(s.heading));
      }
      instruments(s,false);
      return;
    }
    if (!active) root.classList.add('reality-active');

    const { origin, dt, speed, heading, driving, flying, landing, height, yaw, tilt, zoom } = s;
    const unit=local?.unit??1, groundAt=local?.floor??floor;
    const ground = !flying;
    automatic = landing || (automatic && flying && height<8 && speed<32) || (ground && (!driving || speed < (automatic ? 3 : 1.5)));
    const drivewayParked=s.driveway && !driving && !flying &&
      Math.hypot(origin.x-s.driveway.group.position.x-15.5, origin.z-s.driveway.group.position.z)<10;
    const overhead = s.transformTime != null ? false : manual ?? (homeView && drivewayParked ? false : automatic);
    const top=root.querySelector('#realityTop');
    if(top) top.textContent=overhead ? 'Chase' : 'Overhead';
    fill.visible=key.visible=true;
    const daylight=clamp(s.sun ?? 0,0,2.4)/2.4;
    fill.intensity=1.65*(1-daylight);
    key.intensity=2.25*(1-daylight);
    key.target.position.copy(origin);
    key.position.set(origin.x+32,origin.y+47,origin.z+22);
    if(guide && !localMap && !local && s.shoreTime==null) terrain.update(s);
    else {terrain.mesh.visible=false;surround.hide();}
    const air = flying ? smoothstep(height, 0, 85) : 0;
    const fast = smoothstep(speed, 0, 155);
    const distance = (overhead ? (drivewayParked ? 105 : 70) : (homeView && drivewayParked ? 43 : 54) + 12 * air + 35 * fast) * Math.max(.85, zoom) *
      Math.max(1, .86 / camera.aspect);
    const elevation = overhead ? (drivewayParked ? 1.16 : 1.43) : clamp((drivewayParked ? .79 : landing ? .94 : lerp(driving ? .68 : .57, .33, air)) - tilt, .14, 1.52);
    const angle = s.cameraHeading ?? (drivewayParked && !overhead ? Math.PI : heading + (overhead ? 0 : lerp(driving ? .14 : .49, 0, air))) - yaw;
    desired.set(-Math.sin(angle)*Math.cos(elevation), Math.sin(elevation),
      Math.cos(angle)*Math.cos(elevation)).multiplyScalar(distance);
    // Keep the drive camera above the trees and out of the roof line, even
    // when a parked inspection or a touch drag left the view near ground level.
    if(s.rail && !overhead){
      // A low three-quarter chase keeps the driving wheels and the track visible.
      const az=heading+.93-yaw, el=clamp(.29-tilt,.12,1.48);
      const radius=52*zoom*Math.max(1,1.18/camera.aspect);
      desired.set(-Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(radius);
    }else if(driving && !overhead)desired.y=Math.max(desired.y,24);
    const alpha = 1 - Math.exp(-dt * 5);
    if (!active) {
      offset.copy(desired);
      aim.set(0,0,0);
      active = true;
    }
    if(drivewayParked && !overhead){
      desired.x-=homeView?24:20;
      if(homeView)desired.z+=7;
    }
    if(porchView && drivewayParked && !overhead){
      const range=34*Math.max(.85,zoom)*Math.max(1,1.03/camera.aspect);
      const az=.36-yaw, el=clamp(.49-tilt,.18,1.4);
      desired.set(-30.2+range*Math.sin(az)*Math.cos(el),range*Math.sin(el),
        19+range*Math.cos(az)*Math.cos(el));
    }
    if(s.coaster && !overhead){
      // Follow the track behind the ship, retaining the normal orbit controls.
      desired.copy(s.coaster.behind);
      desired.y+=15;
      desired.z+=28;
      desired.applyAxisAngle(upAxis, yaw);
      desired.y=Math.max(3,desired.y-tilt*desired.length());
      desired.multiplyScalar(Math.max(.85,zoom));
    }
    const sequence = s.transformTime;
    const growth = sequence == null ? 1 : 1+1.1*THREE.MathUtils.smootherstep(sequence,1.3,5);
    const rise = sequence == null ? 0 : growth*(4.6*smoothstep(sequence,2,7.7)+5.6*smoothstep(sequence,9,12))+4.16*(growth-1);
    if (sequence != null) {
      const ax = s.axolotl ?? 0, dog = s.xolotl ?? 0;
      const sweep = smoothstep(s.axTime ?? 0,3.4,6.2);
      const az = heading + Math.PI - .58 - dog*.13*smoothstep(s.axTime,1,5) - ax*(.07+.59*sweep) - 2.29*smoothstep(sequence,5.6,10.3) - yaw;
      const el = clamp(.26+ax*(.67-.5*sweep)-.16*Math.sin(Math.PI*smoothstep(sequence,0,4.6))-tilt,.09,1.42);
      const range = (39+4*dog)*growth * Math.max(.85,zoom) * Math.max(1,(.82+.24*dog+.45*ax)/camera.aspect);
      desired.set(-Math.sin(az)*Math.cos(el), Math.sin(el), Math.cos(az)*Math.cos(el))
        .multiplyScalar(range);
      desired.y += rise;
    }
    if(s.shoreTime!=null){
      // The local shoreline is in hull units, with travel along +X.
      const t=s.shoreTime;
      // A low three-quarter view exposes the near pair of feet on the sand.
      const beachWalk=smoothstep(t,25,28.5)-smoothstep(t,31,34);
      let az=.7+.55*smoothstep(t,2,9)+.81*smoothstep(t,15,23)
        -.34*beachWalk-.42*smoothstep(t,26,34)+.31*smoothstep(t,34,41)
        +.78*(smoothstep(t,33,38)-smoothstep(t,40,43))
        +.57*(smoothstep(t,42,44)-smoothstep(t,46,49))-.68*smoothstep(t,46,50)+1.54*smoothstep(t,50,57)+yaw;
      let el=clamp(.23+.61*smoothstep(t,9,16)-.55*smoothstep(t,19,25)
        -.095*beachWalk-.14*smoothstep(t,26,32)+.28*smoothstep(t,42,48)-.26*smoothstep(t,49,55)-tilt,.09,1.48);
      let range=(10.6+1.6*smoothstep(t,8,13)-1.65*beachWalk+8*smoothstep(t,31,36)
        +7.4*smoothstep(t,46,50))*zoom*Math.max(1,1.14/camera.aspect);
      if(s.shorePilot){
        const {weights,heading,chase}=s.shorePilot;
        const air=weights[4];
        // View a dive broadside so the chase camera clears the sloping beach.
        const submerged=smoothstep(s.shoreDive ?? 0,0,.34);
        // Show both hands as the jetpack lifts off, retaining the pilot's orbit offset.
        const jetLift=smoothstep(s.shorePilot.jet,0,1);
        // Frame the raised cab and both wheel sizes, including while rolling.
        const rail=weights[7];
        const viewAngle=lerp(lerp(1.02+1.74*chase,.46+2.42*chase,jetLift),.98+1.19*chase,rail);
        az=heading-lerp(viewAngle,Math.PI/2,submerged)+yaw;
        el=clamp(.24+.12*chase+.14*air-.075*rail-tilt,.1,1.48);
        range=(11.7+9*s.shorePilot.cameraRise+6*air+2.8*s.shorePilot.water)*zoom*Math.max(1,1.09/camera.aspect);
      }
      offset.set(Math.cos(az)*Math.cos(el),Math.sin(el),-Math.sin(az)*Math.cos(el)).multiplyScalar(range);
      camera.position.copy(origin).add(offset);
      const dive=s.shoreDive ?? 0;
      const above=Math.max(camera.position.y,1.65);
      camera.position.y=lerp(above,origin.y-.38+tilt*2,smoothstep(dive,.015,.43));
      if(dive>.43) camera.position.y=clamp(camera.position.y,-7.8,-.7);
      camera.lookAt(origin);
      ribbon.visible=false;
      instruments(s,false);
      active=false;
      return;
    }
    const chaseScale = (sequence != null ? s.hullSize : s.chaseScale ?? 1)*unit;
    offset.lerp(desired.multiplyScalar(chaseScale), alpha);
    if(driving && !s.rail)offset.y=Math.max(offset.y,s.driveClearance??20);
    const ahead = overhead ? 0 : s.rail ? 3 : driving ? 9 : flying ? 11 + fast * 13 : 5;
    desired.set(Math.sin(heading)*ahead, 0, -Math.cos(heading)*ahead);
    if(drivewayParked)desired.set(overhead ? -12 : homeView ? -26 : -20,0,overhead ? 3 : homeView ? 8 : 7);
    if(porchView && drivewayParked && !overhead)desired.set(-30.2,-.8,19);
    if(s.coaster && !overhead)desired.copy(s.coaster.ahead);
    if(s.cameraHeading!=null && !overhead)desired.set(Math.sin(s.cameraHeading)*ahead,0,-Math.cos(s.cameraHeading)*ahead);
    if (sequence != null) desired.set(0,rise+1,0);
    aim.lerp(desired.multiplyScalar(chaseScale), alpha);
    const eye = camera.position.copy(origin).add(offset);
    // Lift the camera if the slope between it and the hull obscures the ship.
    for (let i = 2; i <= 12; i++) {
      const t = i / 12;
      const y = groundAt(origin.x + t * offset.x, origin.z + t * offset.z);
      if (Number.isFinite(y)) eye.y = Math.max(eye.y, origin.y + (y + 1.6 * (s.hullSize ?? 1)*unit - origin.y) / t);
    }
    offset.y = eye.y - origin.y;
    // Local art worlds retain their surveyed composition until the pilot
    // explicitly orbits the hull. The chase position still follows the ship.
    if(local?.focus && !overhead && Math.abs(yaw)+Math.abs(tilt)<.0001)camera.lookAt(local.focus);
    else camera.lookAt(desired.copy(origin).add(aim));
    ribbon.visible = guide && !s.rail;
    if (ribbon.visible) trace(ribbon, origin, heading, speed, s.turnRate ?? 0, s.vertical, ground, groundAt,unit);
    instruments(s,overhead);
    const clearance=eye.y-groundAt(eye.x,eye.z);
    if(Number.isFinite(clearance))panel.dataset.clearance = (clearance/unit).toFixed(2);
    panel.dataset.path = guide ? 'on' : 'off';
  }
  function enterLocal(world,unit,focus,localFloor=()=>NaN){
    hide();local={unit,focus,floor:localFloor};world.add(ribbon);manual=false;automatic=false;
  }
  function leaveLocal(){
    if(!local)return;
    hide();scene.add(ribbon);local=null;manual=null;
  }
  return { hide, update, instruments, enterLocal,leaveLocal,planDrive:surround.planDrive, steer:surround.steer, resetRoad:surround.resetRoad, toggleOverhead(){ manual = !(manual ?? automatic); },
    chase(){ manual=false; active=false; }, toggleGuide(){ guide = !guide; }, reset(){ manual = null; } };
}

// HY320F exposes the remote's motion sensor through Android's mouse device.
// Hover is a temporary glance. A drag acts like a spring-centred flight stick.
export function bindRemoteFlight(canvas, enabled, story=false) {
  const limit = x => Math.min(1,Math.max(-1,x))
  const axis = x => Math.sign(x)*Math.max(0,Math.abs(limit(x))-.08)/.92
  let drag=null, hover=null, until=0, yaw=0, pitch=0
  const state={x:0,y:0,lookX:0,lookY:0,turn:0,climb:0}
  const keys=new Set()
  const release=()=>{
    drag=null
    state.x=state.y=0
  }
  const reset=()=>{
    release()
    hover=null
    keys.clear()
    until=yaw=pitch=0
    state.lookX=state.lookY=state.turn=state.climb=0
  }
  const pointer=(e)=>{
    if(!enabled()){reset();return}
    if(e.pointerType!=='mouse' && !story)return
    if(e.type==='pointerdown'){
      if(e.button!==0)return
      drag={id:e.pointerId,x:e.clientX,y:e.clientY}
      canvas.setPointerCapture(e.pointerId)
    }else if(drag && e.pointerId===drag.id){
      if(e.type!=='pointermove')release()
      else {
        const scale=Math.max(1,canvas.clientHeight*.21)
        state.x=axis((e.clientX-drag.x)/scale)
        state.y=axis((drag.y-e.clientY)/scale)
      }
    }else if(story && e.type==='pointermove' && !e.buttons){
      if(hover && Math.hypot(e.clientX-hover.x,e.clientY-hover.y)<3)return
      hover={x:e.clientX,y:e.clientY}
      const box=canvas.getBoundingClientRect()
      yaw=axis(2*(e.clientX-box.left)/box.width-1)
      pitch=axis(1-2*(e.clientY-box.top)/box.height)
      until=performance.now()+1050
      return
    }else return
    e.stopImmediatePropagation()
    if(story)e.preventDefault()
  }
  for(const name of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])
    canvas.addEventListener(name,pointer,true)
  if(story){
    const key=e=>{
      const k=e.code||e.key
      if(!/^Arrow(Left|Right|Up|Down)$/.test(k))return
      if(e.type==='keyup')keys.delete(k)
      if(!enabled())return
      if(e.type==='keydown')keys.add(k)
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    window.addEventListener('keydown',key,true)
    window.addEventListener('keyup',key,true)
  }
  window.addEventListener('blur',reset)
  document.addEventListener('visibilitychange',reset)
  function step(dt,now,flying){
    if(!enabled()){reset();return state}
    const x=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'))||state.x
    const y=Number(keys.has('ArrowUp'))-Number(keys.has('ArrowDown'))||state.y
    const ease=1-Math.exp(-Math.min(dt,.16)*5)
    const settle=(a,b)=>Math.abs(a-b)<.002?b:a+(b-a)*ease
    state.turn=settle(state.turn,flying?x:0)
    state.climb=settle(state.climb,flying?y:0)
    state.lookX=settle(state.lookX,(!flying&&x)||(now<until?yaw:0))
    state.lookY=settle(state.lookY,(!flying&&y)||(now<until?pitch:0))
    return state
  }
  return {state,step,reset}
}

// The selected atlas entry owns the dimension. A single landmark may have
// both a present-day entry (Great Meteor) and a Fae entry (Atlantis).
export function selectDestinationDimension(dimension, item) {
  if (item.interior) return // Cross at the visible entrance.
  if (item.dimension === 'fae') dimension.select('fae')
  else if (item.dimension === 'reality' || (dimension.fae && item.type === 'earth' && !item.coast))
    dimension.select('reality')
}
