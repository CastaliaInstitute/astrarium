// The dial runs the same joints as the movie but owns its position and clock.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=(v,a,b)=>{const u=clamp((v-a)/(b-a),0,1);return u*u*(3-2*u)};
const durations=[1.45,1.6,2.35,2.9];
const speeds=[6,3.9,1.6,2.65,9];
export function createPilot(form=0){
  return {form,target:form,x:-4,z:-5,heading:Math.PI/2,speed:0,turn:0,
    stride:0,wave:0,gait:0,clock:0,chase:0};
}
export function advancePilot(p,dt,throttle,steer){
  const direction=Math.sign(p.target-p.form);
  if(direction){
    const segment=direction>0?Math.floor(p.form):Math.ceil(p.form)-1;
    p.form+=direction*Math.min(Math.abs(p.target-p.form),dt/durations[segment]);
    if(Math.abs(p.target-p.form)<1e-7) p.form=p.target;
  }
  const form=Math.round(p.form);
  const approach=(v,target,k)=>v+(target-v)*(1-Math.exp(-k*dt));
  p.speed=approach(p.speed,direction?0:throttle*speeds[form],10);
  p.turn=approach(p.turn,direction?0:-steer*1.85,13);
  if(Math.abs(p.speed)<.008)p.speed=0;
  if(Math.abs(p.turn)<.008)p.turn=0;
  p.heading+=p.turn*dt;
  p.wave=p.form===4?p.wave+dt:Math.max(0,p.wave-4*dt);
  const step=p.speed*dt;
  const x=p.x+step*Math.cos(p.heading),z=p.z-step*Math.sin(p.heading);
  // Keep the ground course on dry sand and outside the sanctuary steps.
  if(x>1 || x< -55 || z< -65 || z>24 || (Math.abs(x+24)<14 && Math.abs(z-9)<14)){
    p.speed=0;
  }else{
    p.x=x;p.z=z;
  }
  const rate=Math.abs(p.speed)+1.3*Math.abs(p.turn);
  p.stride+=rate*dt;
  p.gait=approach(p.gait,Math.min(1,rate*2),12);
  if(p.gait<.001)p.gait=0;
  if(throttle || steer) p.chasing=true;
  p.chase=approach(p.chase,p.chasing?1:0,3);
  p.clock+=dt;
}
export function pilotPose(p){
  const f=p.form;
  // Skip travel and holds, preserving the articulated intervals in either direction.
  if(f<=1) return 4*f;
  if(f<=2) return 6+4*(f-1);
  if(f<=3) return 10+8.5*(f-2);
  return Math.min(26,18.5+(f-3)*12);
}
export function applyPilot(state,p){
  const f=p.form, rise=ease(f,2.26,2.94), flight=ease(f,3.24,3.65);
  const support=ease(f,1.72,2)*(1-ease(f,2,2.24));
  state.manual=p;
  state.walk=f>=2.99 && f<=3 ? {steps:4,stepLength:1.35,progress:2}:null;
  state.crawl=support>0 ? {steps:4,stepLength:.5125,progress:2,support}:null;
  state.land=ease(f,1.45,1.94);
  state.flight=0;
  state.conversion=5*ease(f,3.35,4);
  state.heading=p.heading;
  state.x=state.course=p.x;
  state.y=.95+state.floor(p.x);
  state.origin.set(p.x,state.y+flight*8,p.z);
  state.focus.copy(state.origin);
  state.focus.y+=.5+rise*3.25+flight*4;
  state.speed=Math.abs(p.speed);
  return state;
}
