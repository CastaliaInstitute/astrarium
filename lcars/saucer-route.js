// Route on directed road segments. Split the first and last links at the
// projected stops, so short trips on a single street work in either direction.
const key=(x,y)=>Math.round(x*100)+','+Math.round(y*100);
function snap(e,x,y) {
  const t=Math.max(0,Math.min(e.length,(x-e.x)*e.dx+(y-e.y)*e.dy));
  return {e,t,d:Math.hypot(e.x+t*e.dx-x,e.y+t*e.dy-y)};
}
function part(e,a,b){
  return {...e,x:e.x+a*e.dx,y:e.y+a*e.dy,u:e.x+b*e.dx,v:e.y+b*e.dy,length:b-a};
}
// Vector tiles simplify straight roads across intersections. Restore junctions
// using a spatial index, avoiding crossings between distinct elevation layers.
export function junctions(links,scale) {
  const bins=new Map(),cuts=links.map(e=>[0,e.length]);
  const size=55/scale;
  for(const [i,a] of links.entries()){
    const seen=new Set();
    for(let x=Math.floor(Math.min(a.x,a.u)/size);x<=Math.floor(Math.max(a.x,a.u)/size);x++)
      for(let y=Math.floor(Math.min(a.y,a.v)/size);y<=Math.floor(Math.max(a.y,a.v)/size);y++){
        const id=x+':'+y;
        if(!bins.has(id))bins.set(id,[]);
        const bin=bins.get(id);
        for(const j of bin){
          if(seen.has(j))continue;
          seen.add(j);
          const b=links[j];
          if(a.level!==b.level)continue;
          const cross=a.dx*b.dy-a.dy*b.dx;
          if(Math.abs(cross)<.02){
            if(a.name!==b.name)continue;
            for(const [e,f,k] of [[a,b,i],[b,a,j]]){
              const {t,d}=snap(e,f.x,f.y);
              if(d*scale<.003)cuts[k].push(t);
            }
            continue;
          }
          const dx=b.x-a.x,dy=b.y-a.y;
          const p=(dx*b.dy-dy*b.dx)/cross,q=(dx*a.dy-dy*a.dx)/cross;
          if(p>=0&&p<=a.length&&q>=0&&q<=b.length){cuts[i].push(p);cuts[j].push(q);}
        }
        bin.push(i);
      }
  }
  const result=[];
  for(const [i,e] of links.entries()){
    const sorted=cuts[i].sort((a,b)=>a-b);
    let start=0;
    for(const stop of sorted)if(stop-start>.001){result.push(part(e,start,stop));start=stop;}
  }
  return result;
}
export function routePath(links,start,end,scale) {
  if(!links.length)return null;
  const outgoing=new Map(),starts=[],ends=[];
  let first=Infinity,last=Infinity;
  for(const e of links){
    const id=key(e.x,e.y);
    if(!outgoing.has(id))outgoing.set(id,[]);
    outgoing.get(id).push(e);
    const a=snap(e,...start),b=snap(e,...end);
    if(a.d*scale<=140){starts.push(a);first=Math.min(first,a.d);}
    if(b.d*scale<=95){ends.push(b);last=Math.min(last,b.d);}
  }
  if(!starts.length || !ends.length)return null;
  const targets=ends.filter(b=>b.d<=last+1/scale);
  const queue=[],cost=new Map();
  let best=Infinity,finish;
  function push(prev,e) {
    const g=(prev?.g||0)+e.length,id=key(e.u,e.v);
    if(g>=(cost.get(id)??Infinity))return;
    const node={e,g,id,prev,f:g+Math.hypot(e.u-end[0],e.v-end[1])};
    cost.set(id,g);
    let lo=0,hi=queue.length;
    while(lo<hi){const m=(lo+hi)>>1;if(queue[m].f>node.f)lo=m+1;else hi=m;}
    queue.splice(lo,0,node);
  }
  function accept(prev,e){
    const g=(prev?.g||0)+e.length;
    if(g<best){best=g;finish={prev,e};}
  }
  for(const a of starts)if(a.d<=first+1/scale){
    push(null,part(a.e,a.t,a.e.length));
    for(const b of targets)if(a.e===b.e&&b.t>=a.t)accept(null,part(a.e,a.t,b.t));
  }
  while(queue.length){
    const node=queue.pop();
    if(node.g>cost.get(node.id)||node.g>=best)continue;
    for(const b of targets)if(key(b.e.x,b.e.y)===node.id)accept(node,part(b.e,0,b.t));
    for(const e of outgoing.get(node.id)||[])push(node,e);
  }
  if(!finish)return null;
  const path=[];
  for(let n=finish;n;n=n.prev)if(n.e.length>.005)path.push(n.e);
  path.reverse();
  if(!path.length || best*scale<4)return null;
  let remain=0,turn=null;
  for(let i=path.length-1;i>=0;i--){
    const e=path[i],next=path[i+1];
    if(next){
      const angle=Math.atan2(e.dx*next.dy-e.dy*next.dx,e.dx*next.dx+e.dy*next.dy);
      if(Math.abs(angle)>.64 || e.name!==next.name)
        turn={arrow:Math.abs(angle)<.35?'↑':angle>0?'↱':'↰',name:next.name,remain};
    }
    e.turn=turn;e.after=remain;remain+=e.length;
    e.planned=true;e.next=next;
  }
  return {path,metres:remain*scale,approach:first*scale,offset:last*scale};
}
export const distanceLabel=m=>m>=1000?(m/1000).toFixed(2)+' km':Math.round(m)+' m';

export function createPlanner(root,load,span,radius,startDrive,cancel) {
  const dialog=document.createElement('dialog');
  dialog.id='roadPlanner';
  dialog.setAttribute('aria-label','Plan a drive');
  dialog.innerHTML=`<header><strong>Plan a drive</strong><button type="button" aria-label="Close">×</button></header>
    <select aria-label="Destination street"><option>Loading roads…</option></select>
    <canvas width="900" height="640" aria-label="North-up map. Tap a road for your destination."></canvas>
    <small>North up · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a></small>
    <output aria-live="polite">Loading nearby streets…</output>
    <details hidden><summary>Directions</summary><ol></ol></details>
    <footer><button type="button">Clear route</button><button type="button" disabled>Start drive</button></footer>`;
  root.append(dialog);
  const details=dialog.querySelector('details'),directions=details.querySelector('ol');
  const [close,clear,go]=dialog.querySelectorAll('button');
  const map=dialog.querySelector('canvas'),ctx=map.getContext('2d'),status=dialog.querySelector('output'),select=dialog.querySelector('select');
  let x,y,k,scale,links,route,serial=0,partial=false;
  const px=a=>450+(a-x)*k,py=b=>320+(b-y)*k;
  function draw(){
    ctx.fillStyle='#112536';ctx.fillRect(0,0,900,640);
    ctx.lineCap=ctx.lineJoin='round';
    function lines(edges,color,width){
      ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();
      for(const e of edges){ctx.moveTo(px(e.x),py(e.y));ctx.lineTo(px(e.u),py(e.v));}
      ctx.stroke();
    }
    lines(links,'#608198',5);
    function dot(a,b,color){
      ctx.beginPath();ctx.arc(px(a),py(b),11,0,Math.PI*2);
      ctx.fillStyle=color;ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=4;ctx.stroke();
    }
    if(route){
      const first=route.path[0],last=route.path.at(-1);
      ctx.setLineDash([7,10]);lines([{x,y,u:first.x,v:first.y}],'#adeef9',4);ctx.setLineDash([]);
      lines(route.path,'#13c9ff',10);dot(last.u,last.v,'#ffab44');
    }
    dot(x,y,'#13c9ff');
    ctx.fillStyle='white';ctx.font='bold 22px system-ui';ctx.fillText('N ↑',834,40);
    ctx.fillRect(24,610,100*k/scale,4);ctx.fillText('100 m',24,599);
  }
  function plan(a,b) {
    route=routePath(links,[x,y],[a,b],scale);
    go.disabled=!route;
    details.hidden=!route;
    directions.replaceChildren();
    if(route){
      const first=route.path[0],last=route.path.at(-1);
      const turn=first.turn;
      function instruction(text){
        const li=document.createElement('li');
        li.textContent=text;directions.append(li);
      }
      instruction('Start on '+first.name);
      let before=route.metres;
      for(let i=0;i<route.path.length;i++){
        const e=route.path[i];
        if(e.turn && e.turn!==route.path[i+1]?.turn) {
          const after=e.after*scale;
          instruction(distanceLabel(before-after)+' · '+e.turn.arrow+' '+e.turn.name);
          before=after;
        }
      }
      instruction(distanceLabel(before)+' · Arrive on '+last.name);
      status.textContent=[distanceLabel(route.metres+route.approach)+' to '+last.name,
        route.approach>5?'Join road in '+distanceLabel(route.approach):'',
        turn?turn.arrow+' '+turn.name:'',route.offset>8?'Stop '+distanceLabel(route.offset)+' from pin':''].filter(Boolean).join(' · ');
    }else status.textContent='No connected route here. Try a different point on a nearby road.';
    draw();
  }
  close.onclick=()=>dialog.close();
  clear.onclick=()=>{cancel();dialog.close();};
  go.onclick=()=>{if(route){startDrive(route);dialog.close();}};
  dialog.onclose=()=>serial++;
  map.onclick=event=>{
    if(!links.length)return;
    const r=map.getBoundingClientRect();
    select.selectedIndex=0;
    plan(x+((event.clientX-r.left)*900/r.width-450)/k,y+((event.clientY-r.top)*640/r.height-320)/k);
  };
  select.onchange=()=>{
    const e=links[Number(select.value)];
    if(select.value && e)plan((e.x+e.u)/2,(e.y+e.v)/2);
  };
  return async function open(lat,lon,active) {
    const revision=++serial;
    x=(Math.PI+lon)*radius;y=(Math.PI-Math.asinh(Math.tan(lat)))*radius;
    scale=Math.cos(lat);
    const range=Math.min(680,span*scale*.85);
    k=450*scale/range;
    details.hidden=true;details.open=false;links=[];route=null;clear.disabled=!active;go.disabled=true;select.disabled=true;
    select.replaceChildren(new Option('Choose a street or tap the map',''));
    draw();dialog.showModal();
    if(Math.abs(lat)>85*Math.PI/180){status.textContent='No road map at this latitude.';return;}
    status.textContent='Loading nearby streets…';
    const tiles=[];
    for(let i=Math.floor((x-460/k)/span);i<=Math.floor((x+460/k)/span);i++)
      for(let j=Math.floor((y-330/k)/span);j<=Math.floor((y+330/k)/span);j++)tiles.push([i,j]);
    const deadline=performance.now()+12000;
    let data;
    do {
      if(revision!==serial||!dialog.open)return;
      data=tiles.map(([i,j])=>load(i,j));
      partial=data.some(t=>!t);
      if(!partial)break;
      await new Promise(resolve=>setTimeout(resolve,160));
    }while(performance.now()<deadline);
    if(revision!==serial||!dialog.open)return;
    for(const tile of data)for(const f of tile||[])if(f.road)for(const e of f.road.links) {
      if(Math.max(px(e.x),px(e.u))>=0&&Math.min(px(e.x),px(e.u))<=900&&
        Math.max(py(e.y),py(e.v))>=0&&Math.min(py(e.y),py(e.v))<=640) links.push(e);
    }
    links=junctions(links,scale);
    const streets=new Map();
    for(const [index,e] of links.entries()){
      const a=(px(e.x)+px(e.u))/2,b=(py(e.y)+py(e.v))/2;
      if(a<5||b<5||a>895||b>635)continue;
      const d=Math.hypot(a-450,b-320);
      if(d>(streets.get(e.name)?.d??0))streets.set(e.name,{index,d});
    }
    for(const name of [...streets.keys()].sort())select.add(new Option(name,String(streets.get(name).index)));
    select.disabled=!streets.size;
    status.textContent=links.length?(partial?'Partial map. ':'')+'Tap a road to preview a route from the blue dot.':'No mapped roads available nearby.';
    draw();
  };
}
