// Natural Earth only indicates connections at common endpoints. Keep separate
// tracks separate at crossings and tolerate coordinate rounding of about 1 m.
export function buildNetwork(lines, stations, routeFor){
  const nodes=new Map();
  function node(x,y){
    const key=Math.round(x*1e5)+','+Math.round(y*1e5);
    if(!nodes.has(key))nodes.set(key,{arcs:[],stations:[]});
    return nodes.get(key);
  }
  const edges=lines.map((line,id)=>{
    const a=node(line[0],line[1]), b=node(line.at(-2),line.at(-1));
    const edge={id,line,a,b,stations:[],...routeFor(line)};
    a.arcs.push({edge,from:0,to:edge.length,end:b});
    b.arcs.push({edge,from:edge.length,to:0,end:a});
    return edge;
  });
  const stops=stations.map(([name,country,id,km])=>{
    const edge=edges[id], d=Math.min(edge.length,km);
    const stop={name,country,edge,d,xy:edge.point(d)};
    if(d<.001)edge.a.stations.push(stop);
    else if(edge.length-d<.001)edge.b.stations.push(stop);
    else edge.stations.push(stop);
    return stop;
  });

  // Search from both ends of the departure edge. The final leg can also
  // enter the destination edge in either direction.
  function plan(start,finish){
    const best=new Map(), queue=[];
    let answer=null,limit=Infinity;
    function visit(end,edge,from,to,prev){
      const cost=(prev?.cost||0)+Math.abs(to-from);
      if(cost>=limit || cost>=(best.get(end)?.cost??Infinity))return;
      const leg={end,edge,from,to,prev,cost};
      if(!end){limit=cost;answer=leg;return}
      best.set(end,leg);
      let lo=0,hi=queue.length;
      while(lo<hi){
        const mid=(lo+hi)>>1;
        if(queue[mid].cost>cost)lo=mid+1;else hi=mid;
      }
      queue.splice(lo,0,leg);
    }
    if(start.edge===finish.edge)visit(null,start.edge,start.d,finish.d);
    visit(start.edge.a,start.edge,start.d,0);
    visit(start.edge.b,start.edge,start.d,start.edge.length);
    while(queue.length){
      const leg=queue.pop(), n=leg.end;
      if(leg.cost>=limit)break;
      if(best.get(n)!==leg)continue;
      if(n===finish.edge.a)visit(null,finish.edge,0,finish.d,leg);
      if(n===finish.edge.b)visit(null,finish.edge,finish.edge.length,finish.d,leg);
      for(const arc of n.arcs)visit(arc.end,arc.edge,arc.from,arc.to,leg);
    }
    if(!answer || limit<.001)return null;
    const legs=[];
    for(let leg=answer;leg;leg=leg.prev)legs.push(leg);
    return assemble(legs.reverse(),start,finish);
  }

  // Without a chosen destination, follow the straightest unused branch.
  function explore(start){
    const legs=[], used=new Set();
    let edge=start.edge,from=start.d,to=from>edge.length/2?0:edge.length;
    while(edge && !used.has(edge)){
      const end=to===0?edge.a:edge.b;
      legs.push({edge,from,to,end});
      used.add(edge);
      const [x,y]=edge.point(to), c=Math.cos(y*Math.PI/180);
      function angle(e,d){
        const [u,v]=e.point(d===0?.1:e.length-.1);
        return Math.atan2(v-y,(u-x)*c);
      }
      const incoming=angle(edge,to);
      const score=arc=>Math.cos(angle(arc.edge,arc.from)-incoming);
      const next=end.arcs.filter(a=>!used.has(a.edge)).sort((a,b)=>score(a)-score(b))[0];
      if(!next)break;
      ({edge,from,to}=next);
    }
    return assemble(legs,start);
  }

  function assemble(legs,start,finish){
    const line=[], marks=[], junctions=[], branches=[];
    let distance=0;
    function add(x,y){
      if(line.at(-2)!==x || line.at(-1)!==y)line.push(x,y);
    }
    function mark(stop,d){if(stop?.name)marks.push({name:stop.name,d})}
    mark(start,0);
    add(...start.edge.point(start.d));
    for(const [index,{edge,from,to,end}] of legs.entries()){
      const dir=Math.sign(to-from);
      if(dir){
        for(let i=dir>0?0:edge.km.length-1;i>=0 && i<edge.km.length;i+=dir){
          const d=edge.km[i];
          if((d-from)*dir>0 && (to-d)*dir>0)add(edge.line[i*2],edge.line[i*2+1]);
        }
        add(...edge.point(to));
        for(const stop of edge.stations){
          if((stop.d-from)*dir>=0 && (to-stop.d)*dir>=0)mark(stop,distance+Math.abs(stop.d-from));
        }
        distance+=Math.abs(to-from);
      }
      if(end){
        for(const stop of end.stations)mark(stop,distance);
        if(end.arcs.length>2){
          junctions.push(distance);
          for(const arc of end.arcs){
            if(arc.edge!==edge && arc.edge!==legs[index+1]?.edge)branches.push({d:distance,arc});
          }
        }
      }
    }
    const route=routeFor(line);
    mark(finish,route.length);
    marks.sort((a,b)=>a.d-b.d);
    const calls=[];
    for(const m of marks){
      if(m.d<.001)m.d=0;
      if(m.d>route.length-.001)m.d=route.length;
      const last=calls.at(-1);
      if(last && m.d-last.d<.001){
        if(last.name!==m.name)last.name+=' / '+m.name;
      }else calls.push(m);
    }
    return {...route,line,d:0,dir:1,calls,junctions,branches,legs:legs.filter(l=>l.from!==l.to).length};
  }
  return {edges,stops,plan,explore};
}

// Advance by kilometres. Never skip a station, even at high simulation rates.
export function moveTrain(train,km,dt){
  if(train.dwell>0){
    train.dwell=Math.max(0,train.dwell-dt);
    return true;
  }
  const {dir,d,length,calls}=train;
  const target=Math.min(length,Math.max(0,d+km*dir));
  const next=dir>0?calls.find(s=>s.d>d):calls.findLast(s=>s.d<d);
  if(next && (target-next.d)*dir>=0){
    train.d=next.d;
    if(train.d>0 && train.d<length)train.dwell=5;
    return true;
  }
  train.d=target;
  return target===(dir>0?length:0);
}

export function trainLabel(train,speed){
  const {calls,dir,d,length}=train;
  const left=dir>0?length-d:d;
  const here=calls.find(s=>s.d===d);
  const next=dir>0?calls.find(s=>s.d>d):calls.findLast(s=>s.d<d);
  const status=!left?'Arrived · '+(here?.name||'End of route'):
    train.dwell>0?here.name+' · Departing in '+Math.ceil(train.dwell)+' s':
    next?'Next · '+next.name+' in '+Math.abs(next.d-d).toFixed(2)+' km':'';
  return ['Train',Math.round(speed*3.6)+' km/h',status,left?left.toFixed(2)+' km left':''].filter(Boolean).join(' · ');
}
