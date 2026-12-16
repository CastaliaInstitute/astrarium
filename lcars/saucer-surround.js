import { Pbf, VectorTile } from './vendor/parking-vector-tile.js';

const n = 32768, radius = 6371000, rad = Math.PI / 180;
const span = 2 * Math.PI * radius / n;
const layers = ['landuse','natural','water','waterways','amenities','highways','buildings'];
const layersOrder = kind => ['green','water','lot','road','tree','building'].indexOf(kind);
function decode(bytes, x, y) {
  const tile = new VectorTile(new Pbf(bytes)), shapes = [];
  for (const key of layers) {
    const layer = tile.layers[key];
    for (let i=0; i<(layer?.length || 0); i++) {
      const f=layer.feature(i), p=f.properties;
      if (p.tunnel==='yes' || p.indoor==='yes' || Number(p.level)<0) continue;
      let kind;
      if (key==='buildings' && f.type===3) kind='building';
      else if (key==='highways' && f.type===2) kind='road';
      else if (['parking','parking_space'].includes(p.amenity) && f.type===3) kind='lot';
      else if (p.natural==='water' || key==='water' || key==='waterways') kind='water';
      else if (p.natural==='tree') kind='tree';
      else if (['forest','grass','meadow'].includes(p.landuse) || p.natural==='wood') kind='green';
      else continue;
      const path=new Path2D(), edges=[];
      let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
      for (const line of f.loadGeometry()) {
        let prev;
        for (const pt of line) {
          const a=(x+pt.x/f.extent)*span,b=(y+pt.y/f.extent)*span;
          minX=Math.min(minX,a);maxX=Math.max(maxX,a);
          minY=Math.min(minY,b);maxY=Math.max(maxY,b);
          if (prev) {
            path.lineTo(a-x*span,b-y*span);
            if(kind==='building') edges.push([...prev,a,b]);
          } else path.moveTo(a-x*span,b-y*span);
          prev=[a,b];
        }
        if(f.type===3) path.closePath();
      }
      const width=['path','footway','steps','cycleway'].includes(p.highway)?1.6:
        p.highway==='service'?3.5:['primary','secondary','motorway'].includes(p.highway)?10:6;
      shapes.push({ox:x*span,oy:y*span,kind,path,edges,minX,minY,maxX,maxY,width,line:f.type===2});
    }
  }
  return shapes;
}

export function createSurround(root) {
  const box=document.createElement('aside');
  box.id='surroundMap';
  box.hidden=true;
  box.innerHTML=`<canvas width="400" height="400" aria-label="Heading-up local map"></canvas>
    <output></output><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>`;
  root.append(box);
  const ctx=box.firstElementChild.getContext('2d'), status=box.querySelector('output');
  const cache=new Map(), probe=document.createElement('canvas').getContext('2d');
  let lastRequest=0, previous;
  function load(x,y) {
    const id=x+'/'+y;
    const now=performance.now();
    let item=cache.get(id);
    if(item && now<item.until) return item.data;
    if(now-lastRequest<250) return null;
    lastRequest=now;
    item={data:null,until:Infinity};
    cache.set(id,item);
    if(cache.size>16) cache.delete(cache.keys().next().value);
    fetch('https://tiles.openstreetmap.us/vector/sourdough/15/'+((x+n)%n)+'/'+y+'.mvt',
      {signal:AbortSignal.timeout(12000)}).then(async r=>{
      if(!r.ok) throw Error();
      item.data=r.status===204?[]:decode(new Uint8Array(await r.arrayBuffer()),x,y);
    }).catch(()=>{item.until=performance.now()+60000;});
    return null;
  }
  function update(s,g,base) {
    box.hidden=false;
    const scale=Math.cos(s.latitude);
    const x=(Math.PI+s.longitude)*radius, y=(Math.PI-Math.asinh(Math.tan(s.latitude)))*radius;
    const range=180, extent=range/scale, shapes=[];
    let complete=true;
    if(Math.abs(s.latitude)>85*rad || s.height>450 || s.speed>100) complete=false;
    else for(let i=Math.floor((x-extent)/span);i<=Math.floor((x+extent)/span);i++)
      for(let j=Math.floor((y-extent)/span);j<=Math.floor((y+extent)/span);j++) {
        const data=load(i,j);
        if(!data){complete=false;continue;}
        for(const f of data) if(f.maxX>=x-extent && f.minX<=x+extent && f.maxY>=y-extent && f.minY<=y+extent) shapes.push(f);
      }
    const frame=[x,y,s.heading,s.bearing,!!g,s.height<10].join('/');
    if(complete && previous===frame) return false;
    previous=complete ? frame : undefined;
    let nearest=Infinity;
    const paint=[];
    shapes.sort((a,b)=>layersOrder(a.kind)-layersOrder(b.kind));
    for(const f of shapes) {
      let gap=Infinity;
      if(f.kind==='building' && s.height<10) {
        if(probe.isPointInPath(f.path,x-f.ox,y-f.oy,'evenodd')) gap=0;
        for(const [a,b,c,d] of f.edges) {
          const dx=c-a,dy=d-b;
          const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)));
          gap=Math.min(gap,Math.max(0,Math.hypot(x-a-dx*t,y-b-dy*t)*scale-19));
        }
        nearest=Math.min(nearest,gap);
      }
      paint.push([f,gap]);
    }
    function draw(c,k) {
      c.save();
      c.rotate(-s.heading);
      c.scale(scale,scale);

      c.lineJoin=c.lineCap='round';
      for(const [f,gap] of paint) {
        const {kind,path}=f;
        c.save();
        c.translate(f.ox-x,f.oy-y);
        if(kind==='road'||f.line) {
          c.lineWidth=(kind==='water'?3:f.width+1)/scale;
          c.strokeStyle=kind==='water'?'#589dc5':'#788998'; c.stroke(path);
          if(kind==='road') {c.lineWidth=f.width/scale;c.strokeStyle='#e8eef2';c.stroke(path);}
        } else if(kind==='tree') {
          c.fillStyle='#649581'; c.beginPath();c.arc(f.minX-f.ox,f.minY-f.oy,2/scale,0,2*Math.PI);c.fill();
        } else {
          c.fillStyle={building:'#526678',lot:'#bdcbd6',water:'#74bad8',green:'#93b4a4'}[kind];
          c.fill(path,'evenodd');
          if(kind==='building'||kind==='lot') {
            c.strokeStyle=gap<3?'#ff483e':gap<12?'#ffb429':'#f4faff';
            c.lineWidth=(gap<12?2:Math.max(.35,1/k))/scale;c.stroke(path);
          }
        }
        c.restore();
      }
      c.restore();
    }
    if(g) {
      g.putImageData(base,0,0);
      draw(g,10);
      g.save();g.globalCompositeOperation='destination-in';
      const fade=g.createRadialGradient(0,0,35,0,0,50);
      fade.addColorStop(0,'white');fade.addColorStop(1,'transparent');
      g.fillStyle=fade;g.fillRect(-52,-52,104,104);g.restore();
    }
    ctx.setTransform(1,0,0,1,200,200);
    ctx.fillStyle='#233648';ctx.fillRect(-200,-200,400,400);
    draw(ctx,1);
    ctx.strokeStyle='#ffffff55';ctx.lineWidth=1.5;
    for(const r of [50,100,150]){ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();}
    ctx.save();ctx.rotate(-s.heading);
    ctx.fillStyle='white';ctx.textAlign='center';ctx.font='bold 26px system-ui';
    ctx.fillText('N',0,-157);ctx.restore();
    if(Number.isFinite(s.bearing)){
      ctx.save();ctx.rotate(s.bearing-s.heading);ctx.strokeStyle='#12d8ff';ctx.lineWidth=6;
      ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-148);ctx.stroke();ctx.restore();
    }
    ctx.fillStyle='#00baff';ctx.strokeStyle='white';ctx.lineWidth=4;
    ctx.beginPath();ctx.moveTo(0,-24);ctx.lineTo(16,18);ctx.lineTo(0,10);ctx.lineTo(-16,18);ctx.closePath();ctx.fill();ctx.stroke();
    status.textContent=nearest<12?'Building gap ~'+Math.floor(nearest)+' m':
      !complete?'Partial map':shapes.length?'50 m rings':'No mapped features';
    status.title='Estimated horizontal gap from a 19 m circle around Nautilus to mapped buildings';
    status.style.color=nearest<3?'#ff827a':nearest<12?'#ffd17b':'white';
  }
  return {update,hide(){previous=undefined;box.hidden=true;}};
}
