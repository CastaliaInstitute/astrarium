import * as THREE from './vendor/three.module.js';
const {clamp}=THREE.MathUtils;
const rad=Math.PI/180;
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
  let nextHud=0;
  function instruments(s,overhead) {
    panel.dataset.ready='1';
    panel.hidden=!enabled;
    if(!enabled) return;
    const now=performance.now();
    if(!s.orbit && now<nextHud) return;
    nextHud=now+50;
    const {heading,speed,height,landing,flying,driving}=s;
    const degrees=heading/rad;
    const relative=s.bearing-heading;
    const phase=s.phase || (landing?'Landing':flying?'Flight':driving?'Drive':'Parked');
    mode.textContent=phase+(overhead?' · Overhead':'');
    const metres=Math.max(0,height);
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

