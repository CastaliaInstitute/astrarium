// Run with node scripts/check_saucer_roads.mjs. Coordinates are planar metres.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../parent-pwa/saucer-roads.js', import.meta.url));
const {createRoadPilot,roadLines,addLink,driveSpeed,maxDriveSpeed}=await import('data:text/javascript;base64,'+source.toString('base64'));
function way(name,points,extra={}) {
  const road=roadLines({highway:'residential',name,...extra});
  for(let i=1;i<points.length;i++)addLink(road,...points[i-1],...points[i]);
  return road.links;
}
function run(links,seconds) {
  const pilot=createRoadPilot();
  const s={x:0,y:0,heading:Math.PI/2,dt:.05,manual:0,speed:0,ready:true,scale:1,links};
  const visited=new Set();
  for(let i=0;i<seconds/s.dt;i++){
    const out=pilot.step(s);
    visited.add(out.label);
    s.speed+=(Math.min(13,out.limit??16)-s.speed)*(1-Math.exp(-1.7*s.dt));
    if(out.limit===0)s.speed=0;
    s.heading+=(out.rate??0)*s.dt;
    s.x+=s.speed*Math.sin(s.heading)*s.dt;
    s.y-=s.speed*Math.cos(s.heading)*s.dt;
  }
  return {s,visited,pilot};
}
for(const highway of ['footway','cycleway','steps','path'])assert.equal(roadLines({highway}),null);
assert.equal(roadLines({highway:'service',access:'private'}),null);
assert.equal(way('Reverse',[[0,0],[30,0]],{oneway:'-1'})[0].dx,-1);
const route=[...way('Main',[[0,0],[40,0],[70,0]]),
  ...way('Cross',[[40,0],[40,80]]),...way('Main',[[60,0],[120,0],[125,1],[130,4],[135,10],[135,75]])];
const {s,visited,pilot}=run(route,32);
assert.ok(visited.has('Road end')&&!visited.has('Cross'));
assert.ok(Math.abs(s.x-135)<2 && Math.abs(s.y-75)<3 && s.speed===0);
assert.equal(pilot.step({...s,manual:1}).label,'Manual steering');
assert.equal(pilot.step(s).label,'Manual steering');
pilot.reset();
assert.equal(pilot.step({...s,links:[]}).label,'Manual · no road');
assert.equal(pilot.step({...s,ready:false}).limit,0);
assert.equal(pilot.step({...s,ready:false,dt:3}).label,'Manual · no map');
console.log('Road following checks passed');

const routeSource=await readFile(new URL('../parent-pwa/saucer-route.js',import.meta.url));
const {junctions,routePath}=await import('data:text/javascript;base64,'+routeSource.toString('base64'));
const main=way('Main',[[0,0],[100,0]]);
const cross=way('Cross',[[40,-80],[40,80]]);
const grid=junctions([...main,...cross],1);
const plan=routePath(grid,[10,0],[40,60],1);
assert.equal(plan.metres,90);
assert.equal(plan.path[0].turn.name,'Cross');
assert.equal(plan.path[0].turn.arrow,'↱');
assert.equal(routePath(junctions([...main,...way('Bridge',[[40,-80],[40,80]],{bridge:'yes'})],1),[10,0],[40,60],1),null);
assert.equal(routePath(way('One',[[0,0],[100,0]],{oneway:'yes'}),[70,0],[20,0],1),null);
assert.equal(routePath(main,[70,0],[20,0],1).metres,50);
const driver=createRoadPilot();
const car={x:10,y:0,heading:Math.PI/2,dt:.05,manual:0,speed:0,ready:true,scale:1,links:grid,plan};
for(let i=0;i<700;i++){
  const out=driver.step(car);
  if(out.arrived)break;
  car.speed+=(Math.min(8,out.limit)-car.speed)*(1-Math.exp(-1.7*car.dt));
  car.heading+=out.rate*car.dt;
  car.x+=car.speed*Math.sin(car.heading)*car.dt;
  car.y-=car.speed*Math.cos(car.heading)*car.dt;
}
assert.ok(driver.step(car).arrived && Math.hypot(car.x-40,car.y-60)<2);
console.log('Routing checks passed');

// The driveway ends at the midpoint of a simplified one-way street.
const tee=run([...way('Driveway',[[0,0],[40,0]]),
  ...way('Street',[[40,-80],[40,80]],{oneway:'yes'})],14);
assert.ok(tee.visited.has('Street') && tee.s.y>30);
const bridge=run([...way('Driveway',[[0,0],[40,0]]),
  ...way('Bridge',[[40,-80],[40,80]],{bridge:'yes'})],14);
assert.ok(bridge.visited.has('Road end')&&!bridge.visited.has('Bridge'));
console.log('Driveway junction checks passed');

const highway=way('Highway',[[0,0],[600,0],[600,350]]);
const motor=createRoadPilot();
const c={x:0,y:0,heading:Math.PI/2,dt:.045,manual:0,speed:0,ready:true,scale:1,links:highway};
let peak=0,turnSpeed=Infinity,maxGap=0;
for(let i=0;i<1500;i++){
  const v=motor.step(c);
  c.speed=driveSpeed(c.speed,1,v.limit,c.dt);
  if(v.limit===0 && v.rate===0)c.speed=0;
  peak=Math.max(peak,c.speed);
  if(Math.hypot(c.x-600,c.y)<6)turnSpeed=Math.min(turnSpeed,c.speed);
  maxGap=Math.max(maxGap,v.gap??0);
  c.heading+=v.rate*c.dt;
  c.x+=c.speed*Math.sin(c.heading)*c.dt;
  c.y-=c.speed*Math.cos(c.heading)*c.dt;
}
console.log({peak,turnSpeed,maxGap,end:[c.x,c.y],speed:c.speed});
assert.equal(Math.round(peak*3.6),144);
assert.equal(maxDriveSpeed,40);
assert.ok(turnSpeed<8 && maxGap<4);
assert.ok(c.speed===0 && Math.hypot(c.x-600,c.y-350)<3);
assert.equal(driveSpeed(8,.5,undefined,.045),8);
