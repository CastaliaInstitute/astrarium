// The dial runs the same joints as the movie but owns its position and clock.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=(v,a,b)=>{const u=clamp((v-a)/(b-a),0,1);return u*u*(3-2*u)};
// Deployment is independent of the order of icons on the dial.
const durations=[1.5,1.6,2.2,3.8,3.6,1.65,1.65,2.4];
const speeds=[6,3.9,1.6,2.65,9];
export const BOAT=5, SUBMARINE=6, TRAIN=7;
export function createPilot(target=0){
  const form=target;
  const weights=durations.map((_,i)=>Number(i===form));
  return {form,target,weights,boat:Number(target===BOAT),submarine:Number(target===SUBMARINE),changing:false,jet:0,flying:false,
    x:-4,z:-5,heading:0,destination:target,water:0,stroke:0,diving:false,canDive:false,dive:0,speed:0,turn:0,
    railDistance:0,stride:0,wave:0,gait:0,clock:0,chase:0};
}
export function selectPilotForm(p,index){
  p.target=index;
  // Walking into the water still calls up the swimmer. A deliberate selection
  // offshore takes priority until the pilot reaches land again.
  p.waterChoice=p.x>5;
}
export function toggleJetpack(p){
  if(p.form!==3 || p.changing) return;
  p.flying=!p.flying;
  p.waterChoice=p.x>5;
}
export function advancePilot(p,dt,throttle,steer){
  // Enter the swim pose in the shallows. Keep the chosen land form for the return.
  if(p.target!==3) p.flying=false;
  p.jet=clamp(p.jet+(p.flying?dt:-dt)/1.9,0,1);
  if(p.flying || p.jet>0) p.waterChoice=true;
  else if(p.x<=5) p.waterChoice=false;
  const target=p.x>5 && p.target>0 && p.target<4 && !p.waterChoice ? 2 : p.target;
  if(target!==p.destination){
    // Retarget from the actual joint mix, even halfway through a reversal.
    p.destination=target;
    p.start=p.weights.slice();
    p.progress=0;
    p.duration=Math.max(durations[target],...durations.map((t,i)=>p.start[i]>0?t:0))
      * (1-p.start[target]);
  }
  const surfacing=p.dive>0 && target!==0 && target!==2 && target!==SUBMARINE;
  if(p.start && !surfacing){
    p.progress=p.duration ? Math.min(1,p.progress+dt/p.duration) : 1;
    const blend=ease(p.progress,0,1);
    for(let i=0;i<p.weights.length;i++){
      p.weights[i]=p.start[i]*(1-blend)+Number(i===target)*blend;
    }
    if(p.progress===1){
      p.form=target;
      p.start=null;
    }
  }
  p.changing=!!p.start;
  p.boat=p.weights[BOAT];
  p.submarine=p.weights[SUBMARINE];
  const speed=p.jet>0 ? 2.65+6.35*ease(p.jet,.18,.9)
    : target===BOAT ? 3+5*p.water : target===SUBMARINE ? 2.5+2*p.water
    : target===TRAIN ? 7 : target===2 ? 1.6+2.4*p.water : speeds[target];
  const approach=(v,target,k)=>v+(target-v)*(1-Math.exp(-k*dt));
  p.speed=approach(p.speed,p.changing?0:throttle*speed,target===TRAIN && !p.changing ? 3 : 10);
  const yawRate=target===TRAIN ? p.speed*.12 : 1.85;
  p.turn=approach(p.turn,p.changing?0:-steer*yawRate,13);
  if(Math.abs(p.speed)<.008)p.speed=0;
  if(Math.abs(p.turn)<.008)p.turn=0;
  p.heading+=p.turn*dt;
  p.wave=p.weights[4]>0?p.wave+dt:0;
  const step=p.speed*dt;
  const x=p.x+step*Math.cos(p.heading),z=p.z-step*Math.sin(p.heading);
  // Stay within the terrain and outside the sanctuary steps.
  if(x>65 || x< -55 || z< -65 || z>24 || (Math.abs(x+24)<14 && Math.abs(z-9)<14)){
    p.speed=0;
  }else{
    if(p.weights[TRAIN]) p.railDistance+=step;
    p.x=x;p.z=z;
  }
  p.water=ease(p.x,6,11);
  // Keep clearance for the hull above the sloping seabed, even in reverse.
  const wasReady=p.canDive;
  p.canDive=p.x>=20 && !p.changing && (target===0 || target===2 || target===SUBMARINE);
  // Dive once on entry to deep water. A manual Surface command stays in effect.
  if(target===SUBMARINE && p.canDive && !wasReady) p.diving=true;
  if(!p.canDive) p.diving=false;
  const limit=ease(p.x,13,26);
  p.dive=clamp(p.dive+(p.diving?dt:-dt)/2.6,0,limit);
  // Finish the current two-second kick as the feet take weight again.
  if(p.water===1) p.stroke=(p.stroke+dt)%2;
  else if(p.stroke) p.stroke=Math.min(2,p.stroke+2*dt)%2;
  const rate=Math.abs(p.speed)+1.3*Math.abs(p.turn);
  p.stride+=rate*dt;
  p.gait=approach(p.gait,Math.min(1,rate*2),12);
  if(p.gait<.001)p.gait=0;
  if(throttle || steer) p.chasing=true;
  p.chase=approach(p.chase,p.chasing?1:0,3);
  p.clock+=dt;
}
export function pilotPose(p){
  // Only the humanoid drives the torso hinge. Other parts have independent actuators.
  const h=p.weights[3]-.5;
  return 8.25+8.5*h*(.66+1.36*h*h);
}
export function applyPilot(state,p){
  const [,,ax,human,flight]=p.weights;
  const rise=ease(pilotPose(p),7.3,10.1);
  const support=ax*(1-p.water);
  p.cameraRise=rise+flight*(1-rise);
  state.manual=p;
  state.swim=p.water*(1-p.weights[TRAIN]);
  state.walk=human>.999 ? {steps:4,stepLength:1.35,progress:2}:null;
  state.crawl=support>0 ? {steps:4,stepLength:.5125,progress:2,support}:null;
  state.land=human+support;
  state.flight=0;
  state.conversion=0;
  state.heading=p.heading;
  state.x=state.course=p.x;
  state.y=(.95+state.floor(p.x))*(1-p.water)-.06*p.water;
  // The preview track follows the beach grade and levels out over water.
  const trackHeight=x=>Math.max(.2,state.floor(x)+.10);
  const rail=p.weights[TRAIN];
  if(rail){
    const grade=(trackHeight(p.x+1.5)-trackHeight(p.x-1.5))/3;
    state.pitch=rail*Math.atan(grade*Math.cos(p.heading));
    state.y+=(trackHeight(p.x)+.95-state.y)*rail;
  }
  state.dive=p.dive;
  const hover=ease(p.jet,.18,1);
  const wade=rise*(1-flight)*p.water*(1-hover);
  state.y+=p.water*(.38*p.boat-.10*p.submarine);
  // Keep the feet clear of the shallows and float waist-deep offshore.
  state.y+=wade*(Math.max(-2.6,.95+state.floor(p.x))+.06);
  state.y+=hover*(8+.12*Math.sin(2.8*p.clock))-5.6*p.dive;
  state.origin.set(p.x,state.y+flight*14,p.z);
  state.focus.copy(state.origin);
  state.focus.y+=.5+rise*3.25+flight*1.25;
  state.speed=Math.abs(p.speed);
  return state;
}
