import {buildNetwork} from './rail-network.js';
import * as T from './vendor/three.module.js';

const rad = Math.PI / 180;
export function decode(data) {
  const lines = [];
  for (let i=0; i<data.length;) {
    const n=data[i++];
    if (!Number.isInteger(n) || n<2 || i+2*n>data.length) throw Error('Invalid railway data');
    lines.push(data.subarray(i,i+2*n));
    i+=2*n;
  }
  return lines;
}

export function routeFor(line) {
  const km=[0];
  for(let i=2;i<line.length;i+=2){
    const x=(line[i]-line[i-2])*Math.cos(rad*(line[i+1]+line[i-1])/2);
    km.push(km.at(-1)+6371*rad*Math.hypot(x,line[i+1]-line[i-1]));
  }
  function point(d){
    let lo=0,hi=km.length-1;
    while(hi-lo>1){
      const m=(lo+hi)>>1;
      if(km[m]<d)lo=m; else hi=m;
    }
    const f=Math.max(0,Math.min(1,(d-km[lo])/(km[hi]-km[lo])));
    return [0,1].map(k=>line[2*lo+k]*(1-f)+line[2*hi+k]*f);
  }
  return {km,point,length:km.at(-1)};
}

export function installRailAtlas(board){
  const el=id=>document.getElementById(id);
  const dialog=el('railDialog'), map=el('railMap'), ctx=map.getContext('2d');
  const info=el('railInfo'), ride=el('railRide'), search=el('railSearch');
  const results=el('railResults'), itinerary=el('railItinerary');
  let lines, network, selection, origin, destination, choosingEnd=false;
  let zoom=1, cx=0,cy=0, visible=[];
  function draw(){
    const s=map.width*zoom/360;
    ctx.setTransform(s,0,0,-s,map.width/2-cx*s,map.height/2+cy*s);
    ctx.fillStyle='#071b28';
    ctx.fillRect(-180,-90,360,180);
    function path(line){
      ctx.moveTo(line[0],line[1]);
      for(let i=2;i<line.length;i+=2)ctx.lineTo(line[i],line[i+1]);
    }
    function dot([x,y],color,r){
      ctx.beginPath();ctx.arc(x,y,r/s,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();
    }
    ctx.strokeStyle='#68c4c4';
    ctx.lineWidth=1.3/s;
    for(let i=0;i<lines.length;i+=250){
      ctx.beginPath();
      lines.slice(i,i+250).forEach(path);
      ctx.stroke();
    }
    if(selection){
      ctx.beginPath();path(selection.line);
      ctx.lineWidth=4/s;ctx.strokeStyle='#ffb35d';ctx.stroke();
      for(const d of selection.junctions)dot(selection.point(d),'#ffb35d',5);
    }
    visible=zoom>=16?network.stops.filter(({xy:[x,y]})=>
      Math.abs(cx-x)<180/zoom && Math.abs(cy-y)<90/zoom):[];
    for(const stop of visible)dot(stop.xy,'#ebf6ff',zoom>=64?5:2);
    if(origin)dot(origin.xy,'#83ff97',9);
    if(destination)dot(destination.xy,'#ff779a',9);
  }
  function focus(x,y,z){
    zoom=z;
    const limit=180-180/z;
    cx=Math.max(-limit,Math.min(limit,x));
    cy=Math.max(-limit/2,Math.min(limit/2,y));
    draw();
  }
  function fit(){
    const [x,y]=origin.xy;
    let span=.03;
    for(let i=0;i<selection.line.length;i+=2){
      span=Math.max(span,Math.abs(selection.line[i]-x),2*Math.abs(selection.line[i+1]-y));
    }
    focus(x,y,Math.max(1,Math.min(512,156/span)));
  }
  const describe=stop=>stop.name?stop.name+' ('+stop.country+')':stop.xy.map(n=>n.toFixed(3)+'°').join(', ');
  function mode(end){
    choosingEnd=end;
    el('railFrom').setAttribute('aria-pressed',String(!end));
    el('railTo').setAttribute('aria-pressed',String(end));
    search.placeholder=end?'Find arrival station':'Find departure station';
    search.value='';
    results.replaceChildren();
  }
  function select(stop){
    if(choosingEnd)destination=stop;
    else {origin=stop;destination=null}
    selection=destination?network.plan(origin,destination):network.explore(origin);
    ride.disabled=!selection;
    el('railFit').disabled=!selection;
    el('railTo').disabled=false;
    el('railFrom').textContent='From · '+describe(origin);
    el('railTo').textContent=destination?'To · '+describe(destination):'Choose destination';
    mode(true);
    itinerary.replaceChildren();
    el('railCalls').hidden=!selection;
    if(!selection){
      info.textContent='No connected journey between these points. Choose another destination.';
      draw();
      return;
    }
    const {length,calls,junctions,legs}=selection;
    info.textContent=(destination?'Planned journey':'Automatic route · Pick a destination to change branches')+
      ' · '+length.toFixed(2)+' km · '+legs+' segment'+(legs===1?'':'s')+' · '+junctions.length+' junction'+(junctions.length===1?'':'s');
    el('railSummary').textContent=calls.length+' mapped station'+(calls.length===1?'':'s')+' · 5 s at intermediate stops';
    for(const call of calls){
      const li=document.createElement('li');
      li.textContent=call.d.toFixed(2)+' km · '+call.name;
      itinerary.append(li);
    }
    if(destination)fit();
    else focus(...stop.xy,stop.name?64:Math.min(512,zoom*4));
  }
  el('railFrom').onclick=()=>mode(false);
  el('railTo').onclick=()=>mode(true);
  el('railFit').onclick=fit;
  el('railWorld').onclick=()=>{if(network)focus(0,0,1)};
  el('railZoom').onclick=()=>{if(network)focus(cx,cy,Math.min(1024,zoom*4))};
  el('railOut').onclick=()=>{if(network)focus(cx,cy,Math.max(1,zoom/4))};
  const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  search.oninput=()=>{
    results.replaceChildren();
    const terms=fold(search.value.trim()).split(/\s+/);
    if(!terms[0])return;
    const matches=network.stops.filter(stop=>terms.every(word=>stop.key.includes(word)));
    matches.sort((a,b)=>a.key.indexOf(terms[0])-b.key.indexOf(terms[0])||a.name.length-b.name.length);
    for(const stop of matches.slice(0,12)){
      const button=document.createElement('button');
      button.textContent=describe(stop)+' · '+stop.xy.map(v=>v.toFixed(2)+'°').join(', ');
      button.onclick=()=>select(stop);
      results.append(button);
    }
    if(!matches.length)results.textContent='No matching stations. Try a local spelling or tap the map.';
  };
  let drag;
  map.style.touchAction='none';
  map.onpointerdown=e=>{
    if(!network)return;
    map.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,cx,cy};
  };
  map.onpointermove=e=>{
    if(!drag || !map.hasPointerCapture(e.pointerId))return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)<5 && !drag.moved)return;
    drag.moved=true;
    const scale=360/zoom/map.clientWidth;
    focus(drag.cx-dx*scale,drag.cy+dy*scale,zoom);
  };
  map.onwheel=e=>{
    if(!network)return;
    e.preventDefault();
    const z=Math.max(1,Math.min(1024,zoom*(e.deltaY>0?.5:2)));
    const shift=360*(1/zoom-1/z);
    focus(cx+(e.offsetX/map.clientWidth-.5)*shift,cy-(e.offsetY/map.clientHeight-.5)*shift/2,z);
  };
  map.onclick=e=>{
    if(drag?.moved)return;
    if(!network)return;
    const x=cx+(e.offsetX/map.clientWidth-.5)*360/zoom;
    const y=cy-(e.offsetY/map.clientHeight-.5)*180/zoom;
    let best=(10*360/zoom/map.clientWidth)**2,hit;
    for(const stop of visible){
      const score=(stop.xy[0]-x)**2+(stop.xy[1]-y)**2;
      if(score<best){best=score;hit=stop}
    }
    if(hit)return select(hit);
    best=Infinity;
    for(const edge of network.edges){
      const line=edge.line;
      for(let i=2;i<line.length;i+=2){
        const a=line[i-2]-x,b=line[i-1]-y,u=line[i]-line[i-2],v=line[i+1]-line[i-1];
        const f=Math.max(0,Math.min(1,-(a*u+b*v)/(u*u+v*v)));
        const score=(a+f*u)**2+(b+f*v)**2;
        if(score<best){best=score;hit={edge,i,f};}
      }
    }
    const {edge,i,f}=hit;
    const d=edge.km[i/2-1]*(1-f)+edge.km[i/2]*f;
    select({edge,d,xy:edge.point(d)});
  };
  ride.onclick=()=>{dialog.close();board({...selection})};
  el('openRail').onclick=async()=>{
    dialog.showModal();
    if(network)return;
    info.textContent='Loading world railways…';
    try{
      const [response,data]=await Promise.all(['rail-atlas.bin','rail-stations.json'].map(path=>fetch(new URL(path,import.meta.url))));
      if(!response.ok || !data.ok)throw Error('Missing railway data');
      lines=decode(new Float32Array(await response.arrayBuffer()));
      network=buildNetwork(lines,await data.json(),routeFor);
      for(const stop of network.stops)stop.key=fold(stop.name+' '+stop.country);
      search.disabled=false;
      info.textContent='Tap a railway or search for a station. White dots show stations when zoomed in.';
      draw();
    }catch(error){console.error(error);info.textContent='Railways unavailable. Close and reopen to retry.'}
  };
}

// Reuse the same geometry as the local Earth frame moves under the ship.
export function createTrack(scene){
  function rails(color,capacity){
    const geometry=new T.BufferGeometry();
    const positions=new T.BufferAttribute(new Float32Array(capacity*6*3),3);
    geometry.setAttribute('position',positions);
    const mesh=new T.LineSegments(geometry,new T.LineBasicMaterial({color}));
    mesh.frustumCulled=mesh.visible=false;
    scene.add(mesh);
    let n=0;
    function put(p,x,z){positions.setXYZ(n++,p.x+x,p.y+.18,p.z+z)}
    function trace(path,from,to,project,halfGauge){
      let p=project(...path.point(from));
      const dir=Math.sign(to-from);
      while(from!==to && n+6<=positions.count){
        from=Math.abs(to-from)<.004?to:from+dir*.004;
        const q=project(...path.point(from)),angle=Math.atan2(q.z-p.z,q.x-p.x);
        const x=-Math.sin(angle)*halfGauge,z=Math.cos(angle)*halfGauge;
        for(const sign of [-1,1]){put(p,x*sign,z*sign);put(q,x*sign,z*sign)}
        put(p,-x*1.5,-z*1.5);put(p,x*1.5,z*1.5);
        p=q;
      }
    }
    function flush(){
      geometry.setDrawRange(0,n);
      mesh.visible=n>0;
      positions.needsUpdate=true;
      n=0;
    }
    return {trace,flush};
  }
  const main=rails(0xffdb96,182),side=rails(0x8bbbc8,500);
  const plate=document.createElement('canvas');
  plate.width=768;plate.height=96;
  const ctx=plate.getContext('2d'), texture=new T.CanvasTexture(plate);
  texture.colorSpace=T.SRGBColorSpace;
  const sign=new T.Sprite(new T.SpriteMaterial({map:texture}));
  sign.scale.set(12,1.5,1);
  sign.visible=false;
  scene.add(sign);
  let last=-Infinity,previous='';
  return (route,project,now,halfGauge=.8)=>{
    if(!route){main.flush();side.flush();sign.visible=false;last=-Infinity;return}
    if(now-last<100)return;
    last=now;
    const start=Math.max(0,route.d-(route.dir>0?.24:.48));
    const end=Math.min(route.length,route.d+(route.dir>0?.48:.24));
    main.trace(route,start,end,project,halfGauge);
    for(const {d,arc} of route.branches){
      if(d<start || d>end)continue;
      const to=arc.from===0?Math.min(.24,arc.to):Math.max(0,arc.from-.24);
      side.trace(arc.edge,arc.from,to,project,halfGauge);
    }
    main.flush();side.flush();
    let nearest;
    for(const call of route.calls){
      if(call.d<start || call.d>end)continue;
      if(!nearest || Math.abs(call.d-route.d)<Math.abs(nearest.d-route.d))nearest=call;
    }
    sign.visible=!!nearest;
    if(!nearest)return;
    if(previous!==nearest.name){
      previous=nearest.name;
      ctx.fillStyle='#103548';ctx.fillRect(0,0,768,96);
      ctx.strokeStyle='#89eadc';ctx.lineWidth=6;ctx.strokeRect(3,3,762,90);
      ctx.font='bold 54px system-ui';ctx.fillStyle='#fff';ctx.textAlign='center';
      ctx.fillText(previous,384,67,730);
      texture.needsUpdate=true;
    }
    const p=project(...route.point(nearest.d));
    const tangent=project(...route.point(nearest.d+.01)).sub(project(...route.point(nearest.d-.01)));
    const angle=Math.atan2(tangent.z,tangent.x);
    sign.position.set(p.x-9*Math.sin(angle),p.y+4,p.z+9*Math.cos(angle));
  };
}
