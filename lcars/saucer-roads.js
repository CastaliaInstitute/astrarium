// Road coordinates use the surround map's Web Mercator metres (east, south).
export const maxDriveSpeed=40; // m/s (144 km/h)
export function driveSpeed(speed,power,limit,dt) {
  // Preserve parking control and the existing 50% route cruise.
  const demand=power<=.5 ? power*16 : 8+(power-.5)*2*(maxDriveSpeed-8);
  const target=Math.min(limit??maxDriveSpeed,demand);
  const change=(target-speed)*(1-Math.exp(-1.7*dt));
  return speed+Math.min(change,8*dt);
}
const drivable=/^(motorway|trunk|primary|secondary|tertiary)(_link)?$|^(residential|unclassified|living_street|service|road|track)$/;
export function roadLines(tags) {
  if(!drivable.test(tags.highway) || tags.area==='yes' || tags.covered==='yes' ||
     [tags.access,tags.vehicle,tags.motor_vehicle,tags.motorcar].some(v=>v==='private'||v==='no')) return null;
  const one=tags.oneway ?? (tags.junction==='roundabout'||tags.highway==='motorway'?'yes':'no');
  return {name:tags.name || tags.ref || tags.highway[0].toUpperCase()+tags.highway.slice(1).replaceAll('_',' '),
    direction:one==='-1'?-1:['yes','1','true'].includes(one)?1:0,
    level:String(tags.layer??(tags.bridge && tags.bridge!=='no'?1:0)), links:[]};
}
export function addLink(road,a,b,c,d) {
  const length=Math.hypot(c-a,d-b);
  if(length<.01)return;
  function link(x,y,u,v) {
    road.links.push({x,y,u,v,length,dx:(u-x)/length,dy:(v-y)/length,name:road.name,level:road.level});
  }
  if(road.direction>=0)link(a,b,c,d);
  if(road.direction<=0)link(c,d,a,b);
}
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function project(e,x,y) {
  return clamp((x-e.x)*e.dx+(y-e.y)*e.dy,0,e.length);
}
// Choose a connected continuation. Do not turn onto a nearby parallel street.
function continuation(edge,links,scale) {
  if(edge.planned)return edge.next;
  let best,score=-.35;
  for(const e of links) {
    if(e===edge)continue;
    if(Math.hypot(edge.u-e.x,edge.v-e.y)*scale>.65) {
      // A driveway can end midway along a simplified street segment.
      // Split only at the terminus, at the same level, and follow its legal direction.
      if(e.level===edge.level && e.name!==edge.name) {
        const t=project(e,edge.u,edge.v);
        const dot=edge.dx*e.dx+edge.dy*e.dy;
        if(t*scale>.65 && (e.length-t)*scale>.65 && dot>-.35 &&
           Math.hypot(e.x+e.dx*t-edge.u,e.y+e.dy*t-edge.v)*scale<.65 && dot>score){
          best={...e,x:e.x+e.dx*t,y:e.y+e.dy*t,length:e.length-t};
          score=dot;
        }
      }
      // Adjacent vector tiles may clip the same way at different positions.
      if(e.name!==edge.name || e.level!==edge.level || e.dx*edge.dx+e.dy*edge.dy<.98)continue;
      const t=project(e,edge.u,edge.v);
      if((e.length-t)*scale<1 || Math.hypot(e.x+e.dx*t-edge.u,e.y+e.dy*t-edge.v)*scale>.55)continue;
      if(score<.99){
        best={...e,x:e.x+e.dx*t,y:e.y+e.dy*t,length:e.length-t};
        score=.99;
      }
      continue;
    }
    const dot=edge.dx*e.dx+edge.dy*e.dy;
    if(dot<-.35)continue;
    const value=dot+(e.name===edge.name ? .12 : 0)+(e.level===edge.level ? .04 : 0);
    if(value>score){best=e;score=value;}
  }
  return best;
}
export function createRoadPilot() {
  let edge,override=0,joined=false,wait=0;
  function reset(){edge=null;joined=false;override=wait=0;}
  function step({x,y,scale,heading,speed,dt,manual,links,ready,plan}) {
    if(Math.abs(manual)>.045){reset();override=1.15;}
    if(override>0){override-=dt;return {label:'Manual steering'};}
    if(plan&&!edge)edge=plan.path[0];
    if(!ready&&!edge) {
      wait+=dt;
      return wait<2?{label:'Finding road',limit:0}:{label:'Manual · no map'};
    }
    wait=0;
    const fx=Math.sin(heading),fy=-Math.cos(heading);
    if(!edge) {
      let score=Infinity;
      for(const e of links) {
        const p=project(e,x,y);
        const dist=Math.hypot(e.x+e.dx*p-x,e.y+e.dy*p-y)*scale;
        const dot=fx*e.dx+fy*e.dy;
        if(dist>140 || (dist<12 && dot<-.65)) continue;
        const rank=dist+6*(1-dot)+(e.length-p<.25?2:0);
        if(rank<score){edge=e;score=rank;}
      }
    }
    if(!edge)return {label:'Manual · no road'};
    let p=project(edge,x,y);
    // Look ahead along the connected chain: a bend or off-road approach
    // can pass a short segment without crossing its exact endpoint.
    let scan=edge, along=(edge.length-p)*scale;
    let best=Math.hypot(edge.x+edge.dx*p-x,edge.y+edge.dy*p-y)*scale;
    for(let i=0;i<20 && along<26;i++) {
      const next=continuation(scan,links,scale);
      if(!next)break;
      const q=project(next,x,y);
      const range=Math.hypot(next.x+next.dx*q-x,next.y+next.dy*q-y)*scale;
      if(range<best-.01 || (range<=best+.01 && q<.01 && p>=edge.length-.01)) {
        edge=next;p=q;best=range;
      }
      scan=next;
      along+=scan.length*scale;
    }
    const gap=Math.hypot(edge.x+edge.dx*p-x,edge.y+edge.dy*p-y)*scale;
    if(edge.planned)plan.current=edge;
    if(gap>155){reset();return {label:'Manual · off road'};}
    if(gap<4)joined=true;
    let e=edge,pos=p,available=0,limit=maxDriveSpeed;
    const ahead=clamp(4+speed*.72,5,32);
    let tx,ty;
    for(let i=0;i<32;i++){
      const length=(e.length-pos)*scale;
      if(tx===undefined && available+length>=ahead) {
        const t=pos+(ahead-available)/scale;
        tx=e.x+e.dx*t;ty=e.y+e.dy*t;
      }
      available+=length;
      // Include the distance needed to slow from motorway speed.
      if(available>=Math.max(40,speed*2.6))break;
      const next=continuation(e,links,scale);
      if(!next) {
        if(tx===undefined){tx=e.u;ty=e.v;}
        const end=available+(joined?0:gap);
        limit=Math.min(limit,Math.max(0,Math.min((end-1)*1.15,(end-1)*.52+6)));
        if(end<1.5) return {label:edge.planned?'Arrived':'Road end',arrived:!!edge.planned,limit:0,rate:0,gap};
        break;
      }
      const bend=Math.acos(clamp(e.dx*next.dx+e.dy*next.dy,-1,1));
      if(bend>.3)limit=Math.min(limit,Math.max(2.5,5/bend)+Math.max(0,available-6)*.5);
      e=next;pos=0;
    }
    const target=Math.atan2((tx??e.u)-x,y-(ty??e.v));
    const error=Math.atan2(Math.sin(target-heading),Math.cos(target-heading));
    if(Math.abs(error)>.55)limit=Math.min(limit,Math.max(1.8,3/Math.abs(error)));
    if(gap>5)limit=Math.min(limit,8);
    const rate=clamp(error*Math.max(1.9,2.5*speed/ahead),-1.15,1.15)*Math.min(1,speed*2);
    if(edge.planned) {
      const remaining=(edge.length-p+edge.after)*scale;
      const metres=Math.round(remaining-(edge.turn?.remain||0)*scale);
      const label=gap>5?'Join '+edge.name:edge.turn?edge.turn.arrow+' '+metres+' m · '+edge.turn.name:'⚑ '+metres+' m · '+edge.name;
      return {label,rate,limit,gap,remaining};
    }
    return {label:gap>5?'Joining · '+edge.name:edge.name,rate,limit,gap};
  }
  return {step,reset};
}
