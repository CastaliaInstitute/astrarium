import {createReality} from '../saucer-reality.js';
import {Vector3,MathUtils} from '../vendor/three.module.js';
import {lagoon,ellipse} from './island-geography.js';
import {islandFootprintScale as scale} from './island-continuous-flight.js';
import {landingRideHeight,touchdownTime} from './island-reel-landing.js';
import {habitats} from './island-habitats.js';

export function installReality(root,reel,floor,controls,recenter){
  const {live,chapters,duration}=reel;
  const {scene,camera,ship}=live;
  const group=document.createElement('fieldset');
  group.id='reality-controls';
  group.innerHTML='<legend>Nautilus Reality View</legend><button id="realityTop">Overhead</button><button id="realityGuide" aria-pressed="false">Path off</button><button id="hudToggle">HUD on</button><button id="realityCenter">Recenter</button>';
  root.querySelector('#pause').after(group);
  const rig=createReality(scene,camera,root,floor,true,true);
  // This tour has a speed command, not a simulated engine throttle.
  root.querySelector('#realityHud .flightData span:last-child small').textContent='Pace';
  const path=group.querySelector('#realityGuide');
  rig.toggleGuide();
  rig.chase();
  group.querySelector('#realityTop').onclick=()=>rig.toggleOverhead();
  group.querySelector('#realityCenter').onclick=()=>{recenter();rig.chase();};
  path.onclick=()=>{
    const enabled=path.getAttribute('aria-pressed')!=='true';
    rig.toggleGuide();
    path.setAttribute('aria-pressed',String(enabled));
    path.textContent=enabled?'Path on':'Path off';
  };
  const previous=new Vector3(),delta=new Vector3();
  let last=0,lastTime=0,previousHeading=0,observing=false;
  live.cameraController=(time,pilot,submerged)=>{
    const now=performance.now(),dt=MathUtils.clamp((now-last)/1000,.001,.1);
    const {yaw,pitch,zoom,stopped,watching,fieldLab,phase}=controls();
    const origin=ship.position;
    const heading=Math.PI/2-ship.rotation.y;
    const jump=!last||previous.distanceToSquared(origin)>144;
    const elapsed=time-lastTime;
    const step=elapsed>0&&elapsed<=.101?elapsed:dt;
    lastTime=time;
    delta.subVectors(origin,previous).multiplyScalar(jump?0:1/step);
    const turn=heading-previousHeading;
    const turnRate=jump?0:Math.atan2(Math.sin(turn),Math.cos(turn))/step;
    previous.copy(origin);previousHeading=heading;last=now;
    const underwater=submerged||origin.y<lagoon.y&&ellipse(origin.x/scale,origin.z/scale,lagoon.x,lagoon.z,lagoon.rx,lagoon.rz)<1;
    // Preserve the wildlife observation camera and the synchronized dive.
    const special=watching||fieldLab||underwater;
    if(special!==observing){
      for(const button of group.querySelectorAll('button:not(#hudToggle)'))button.disabled=special;
    }
    if(special!==observing||jump){rig.hide();observing=special;}
    const touchdown=chapters.at(-1).start+touchdownTime;
    const driving=!!pilot?.ground||!pilot&&time>=touchdown;
    const approach=pilot?0:MathUtils.smoothstep(time,touchdown-12,touchdown-3);
    const height=Math.max(0,origin.y-floor(origin.x,origin.z)-landingRideHeight);
    const elevation=driving?.68:MathUtils.lerp(.57,.33,MathUtils.smoothstep(height,0,85));
    const speed=delta.length();
    const parked=!pilot&&time>=duration;
    if(root.classList.contains('at-gate')!==parked)root.classList.toggle('at-gate',parked);
    const chapter=chapters.findLast(c=>time>=c.start);
    const destination=pilot?habitats.reduce((best,h)=>{
      const d=Math.hypot(origin.x-h.x*scale,origin.z-h.z*scale);
      return d<best.d?{d,h}:best;
    },{d:Infinity}).h:habitats.find(h=>h.id===chapter?.id);
    const bearing=destination?Math.atan2(destination.x*scale-origin.x,origin.z-destination.z*scale):undefined;
    const state={origin,dt,speed,heading,height,turnRate,vertical:delta.y,
      bank:ship.rotation.z,pitch:Math.atan2(delta.y,Math.hypot(delta.x,delta.z)),
      driving,flying:!driving&&!special,landing:false,sun:2.4,
      throttle:Math.min(100,speed/(driving?8:pilot?76:39)*100),
      zoom:pilot?zoom/22:1,tilt:pilot?elevation-pitch:MathUtils.lerp(.19,elevation-.19,approach),
      yaw:0,cameraHeading:pilot?-yaw:heading,driveClearance:5,chaseScale:MathUtils.lerp(.4,.57,approach),
      phase:underwater?'Dive':!pilot&&stopped&&time<duration?'Paused':phase,
      navigation:watching?'Brachiosaurus':pilot?destination.name:chapter?.name,bearing,
      depth:underwater?Math.max(0,lagoon.y-origin.y):undefined};
    if(special){
      rig.instruments(state,false);
      root.classList.add('reality-active');
    }else rig.update(state);
  };
}
