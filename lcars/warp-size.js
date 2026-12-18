import {setHullPercent,hullFactor} from './nautilus-engine.js';
export function installSizeDial(panel, change, persist=true, max=100) {
  if (!panel || panel.querySelector('#warpSize')) return;
  const host = document.createElement('div');
  host.id = 'warpSize';
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = `
    <style>
      :host {display:block; grid-column:1/-1; margin:0 0 10px; color:inherit}
      section {display:flex;align-items:center;gap:12px;border:1px solid #709caf80;
        background:#5599ac12;border-radius:12px;padding:9px 12px;font:14px system-ui}
      [role=slider] {width:82px;height:82px;flex:none;cursor:grab;touch-action:none;
        border-radius:50%;position:relative;user-select:none;-webkit-user-select:none}
      [role=slider]:focus-visible,button:focus-visible {outline:3px solid #28bde9;outline-offset:2px}
      svg {width:100%;height:100%;transform:rotate(135deg);display:block}
      circle {fill:none;stroke-width:6;stroke-linecap:round}
      output {position:absolute;inset:0;display:grid;place-items:center;font-weight:700;font-size:17px}
      strong {display:block;margin-bottom:5px} button {color:inherit;border:1px solid #709caf99;
        padding:7px 10px;border-radius:8px;background:transparent;font:inherit;cursor:pointer}
      button:hover {background:#379dc229}
    </style>
    <section>
      <div role="slider" aria-label="Nautilus size" aria-valuemin="1" aria-valuemax="${max}" tabindex="0">
        <svg viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="36" pathLength="360" stroke="#7199ac55" stroke-dasharray="270 360"/>
        <circle cx="42" cy="42" r="36" pathLength="360" stroke="#159ccb"/>
        <circle cx="78" cy="42" r="5" style="stroke-width:2;stroke:#06769c;fill:white"/></svg>
        <output></output>
      </div>
      <div><strong>Ship size</strong><button type="button">${max===100?'Full size':'Passage size'}</button></div>
    </section>`;
  panel.prepend(host);
  let percent = Math.round(100*hullFactor());
  const dial = root.querySelector('[role=slider]');
  const [, arc, pointer] = root.querySelectorAll('circle');
  function update(n, save=true) {
    setHullPercent(Math.min(max,n),save && persist && max===100);
    percent=Math.round(100*hullFactor());
    // Logarithmic travel gives more room for fine adjustments at small scales.
    const angle = 270 * Math.log(percent) / Math.log(max);
    arc.setAttribute('stroke-dasharray', angle + ' 360');
    pointer.setAttribute('transform','rotate('+angle+' 42 42)');
    root.querySelector('output').textContent = percent + '%';
    dial.setAttribute('aria-valuenow',percent);
    dial.setAttribute('aria-valuetext',percent+' percent');
    change(hullFactor());
  }
  function turn(e) {
    const rect=dial.getBoundingClientRect();
    const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2;
    if(Math.hypot(x,y)<12)return;
    const angle=(Math.atan2(y,x)*180/Math.PI+225)%360;
    if(angle>270 && e.type==='pointermove')return;
    update(max**((angle>315?0:angle)/270));
  }
  dial.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    dial.focus({preventScroll:true});dial.setPointerCapture(e.pointerId);turn(e);
  };
  dial.onpointermove=e=>{if(dial.hasPointerCapture(e.pointerId))turn(e)};
  dial.onkeydown=e=>{
    const values={ArrowUp:percent+1,ArrowRight:percent+1,ArrowDown:percent-1,ArrowLeft:percent-1,
      PageUp:percent+10,PageDown:percent-10,Home:1,End:100};
    if(Object.hasOwn(values,e.key)){e.preventDefault();e.stopPropagation();update(values[e.key])}
  };
  root.querySelector('button').onclick=()=>update(100);
  update(percent,false);
  return (ceiling,value)=>{
    max=ceiling;
    dial.setAttribute('aria-valuemax',max);
    root.querySelector('button').textContent=max===100?'Full size':'Passage size';
    update(value,false);
  };
}
