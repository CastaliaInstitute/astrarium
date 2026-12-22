import {dressCockpit,sunDisk,plumage,featheredSerpent} from './xolotl-regalia.js?v=19';
import * as T from '../vendor/three.module.js';
import {hullLengthScale} from '../nautilus-engine.js';

function primitives() {
  const sphere = new T.SphereGeometry(1, 28, 18);
  function group(parent, x=0, y=0, z=0) {
    const g = new T.Group();
    parent.add(g);
    g.position.set(x,y,z);
    return g;
  }
  function shell(parent, material, x,y,z, a,b,c) {
    const m = new T.Mesh(sphere,material);
    parent.add(m);
    m.position.set(x,y,z);
    m.scale.set(a,b,c);
    return m;
  }
  return {group,shell};
}

function footfall({progress,steps,stepLength},first,height,manual,side){
  if(manual){
    const distance=manual.stride;
    const cycle=T.MathUtils.euclideanModulo(distance/stepLength-first,2);
    const swing=Math.min(cycle,1);
    const turn=1.3*manual.turn;
    const speed=manual.speed;
    const rate=Math.abs(speed)+Math.abs(turn);
    const direction=rate ? (speed+side*turn)/rate : 1;
    const stride=(-.5-cycle+2*T.MathUtils.smootherstep(swing,0,1))*stepLength;
    return {stride:manual.gait*stride*direction,lift:manual.gait*height*Math.sin(Math.PI*swing)**2};
  }
  const cycle=T.MathUtils.clamp(Math.floor((progress-first)/2),0,steps/2-1);
  const start=2*cycle+first;
  const swing=T.MathUtils.clamp(progress-start,0,1);
  const from=cycle===0 ? 0 : start-.5;
  const to=start>=steps-2 ? steps : start+1.5;
  // A planted sole holds its last contact point while the body moves past it.
  const contact=T.MathUtils.lerp(from,to,T.MathUtils.smootherstep(swing,0,1));
  return {stride:(contact-progress)*stepLength,lift:height*Math.sin(Math.PI*swing)**2};
}

function plantLimb(top,middle,end,target,orientation){
  const upper=middle.position.clone().applyQuaternion(top.quaternion);
  const lowerRotation=top.quaternion.clone().multiply(middle.quaternion);
  const lower=end.position.clone().applyQuaternion(lowerRotation);
  const aim=target.clone().sub(top.position);
  const a=upper.length(), b=lower.length();
  const distance=T.MathUtils.clamp(aim.length(),Math.abs(a-b)+.001,a+b);
  aim.normalize();
  // Keep the existing bend plane as the endpoint moves between contacts.
  const bend=upper.clone().addScaledVector(aim,-upper.dot(aim)).normalize();
  const along=(a*a-b*b+distance*distance)/(2*distance);
  const first=bend.multiplyScalar(Math.sqrt(Math.max(0,a*a-along*along))).addScaledVector(aim,along);
  const second=aim.multiplyScalar(distance).sub(first);
  const upperTurn=new T.Quaternion().setFromUnitVectors(upper.normalize(),first.normalize()).multiply(top.quaternion);
  const lowerTurn=new T.Quaternion().setFromUnitVectors(lower.normalize(),second.normalize()).multiply(lowerRotation);
  const wristTurn=lowerTurn.clone().invert().multiply(orientation);
  lowerTurn.premultiply(upperTurn.clone().invert());
  top.quaternion.copy(upperTurn);
  middle.quaternion.copy(lowerTurn);
  end.quaternion.copy(wristTurn);
}

// The same sliding shoulder, telescoping links and fingers work in both modes.
// Local -Y follows each link. Rotating the shoulder makes it extend outboard.
export function createArms({paint, metal, trim, joint}) {
  const {group,shell} = primitives();
  const root = new T.Group();
  root.name = 'Nautilus manipulators';
  root.visible = false;
  const arms = [-1,1].map(side=>{
    const shoulder = group(root);
    shell(shoulder,paint,0,0,0,.24,.29,.28);
    const piston = shell(shoulder,metal,0,0,0,.115,1,.14);
    shell(shoulder,trim,0,-.23,0,.17,.065,.19);
    const elbow = group(shoulder);
    shell(elbow,joint,0,0,0,.15,.18,.18);
    const sleeve = shell(elbow,paint,0,0,0,.18,1,.21);
    const wrist = group(elbow);
    wrist.name=side<0 ? 'Port forefoot' : 'Starboard forefoot';
    shell(wrist,trim,0,.14,0,.15,.08,.18);
    shell(wrist,metal,0,0,0,.14,.17,.11);
    const fingers = [-1,0,1].map(j=>{
      const knuckle = group(wrist,j*.086,-.1,0);
      knuckle.rotation.z=j*.14;
      shell(knuckle,trim,0,-.12,0,.038,.14,.05);
      return knuckle;
    });
    const thumb = group(wrist,.135,0,0);
    shell(thumb,metal,0,-.085,0,.052,.13,.06);
    return {side,shoulder,piston,elbow,sleeve,wrist,fingers,thumb};
  });
  function pose(reach,grip=0,y=.06,unfold=0,stand=0,fly=0,ax=0,phase=0) {
    root.visible = reach>0;
    const slide = T.MathUtils.smootherstep(reach,0,.53);
    const extension = T.MathUtils.smootherstep(reach,.22,1);
    const upper = .16+.57*extension, lower = .18+.63*extension;
    for(const {side,shoulder,piston,elbow,sleeve,wrist,fingers,thumb} of arms){
      shoulder.scale.setScalar(1);
      shoulder.position.set(.55*(1-unfold),y+.1*unfold,side*(.42+.92*slide-.52*unfold));
      shoulder.rotation.x=-side*(Math.PI/2-.26*unfold-1.14*stand+.37*fly);
      piston.position.y=-upper/2;
      piston.scale.y=upper/2+.04;
      elbow.position.y=-upper;
      elbow.rotation.z=extension*(.86-.23*unfold-.42*stand+(side===-1?1.78:.22)*fly);
      sleeve.position.y=-lower*.45;
      sleeve.scale.y=lower*.47;
      wrist.position.y=-lower;
      // Sweep back with an open palm, then fold the elbow for recovery.
      const stroke=phase+side*Math.PI/2;
      shoulder.position.x += .34*ax;
      shoulder.position.z -= side*.18*ax;
      shoulder.rotation.y = side*ax*(-.53+.74*Math.cos(stroke));
      shoulder.rotation.x += side*ax*(.22+.21*Math.sin(stroke));
      elbow.rotation.x = side*ax*(.18+.19*Math.cos(stroke));
      elbow.rotation.y = 0;
      elbow.rotation.z = T.MathUtils.lerp(elbow.rotation.z,-.42+.38*Math.sin(stroke),ax);
      wrist.rotation.set(0,0,-.24*ax);
      for(const finger of fingers) {
        finger.rotation.x=-side*grip*1.55;
        finger.rotation.y=(finger.position.x*5)*ax;
      }
      thumb.rotation.z=.45-1.65*grip;
    }
  }
  return {root,pose,arms};
}

// Keep this pose available independently and as a stop on the transformation timeline.
export function axolotlBlend(seconds) {
  return T.MathUtils.smootherstep(seconds,2.15,3.65)*(1-T.MathUtils.smootherstep(seconds,6,9.6));
}

function createAxolotl(parts,parent) {
  const {group,shell} = primitives();
  const crest = group(parent);
  crest.name = 'Axolotl gills and tail';
  const coral = new T.MeshStandardMaterial({color:0xff5277,emissive:0x641226,roughness:.38});
  const fronds = [];
  for(const side of [-1,1]) for(let i=0;i<3;i++){
    const branch = group(crest,.72-i*.27,.35,side*1.03);
    shell(branch,parts.paint,0,.46,0,.074,.56,.082);
    for(let j=0;j<6;j++) for(const sign of [-1,1]){
      const plume = shell(branch,coral,sign*.082,.32+j*.123,0,.043,.17-j*.009,.05);
      plume.rotation.z=-sign*.82;
    }
    fronds.push({branch,side,i});
  }
  const tail = group(crest,-1.77,-.07);
  const links = [];
  let link = tail;
  for(let j=0;j<10;j++){
    const r = 1-j*.085;
    link = group(link,j ? -.32 : 0);
    shell(link,parts.paint,-.16,0,0,.27,.32*r,.32*r);
    shell(link,coral,-.16,.12,0,.25,.46*Math.sin((j+1)*Math.PI/11),.055);
    links.push(link);
  }
  return (amount,phase,height)=>{
    crest.visible=amount>0;
    if (!amount) return;
    crest.position.y=height;
    for(const {branch,side,i} of fronds){
      branch.scale.setScalar(amount);
      branch.rotation.x=side*(.32+.39*i+.08*Math.sin(phase+i));
      branch.rotation.z=.03+.27*i;
    }
    tail.scale.setScalar(amount);
    links.forEach((segment,j)=>segment.rotation.y=(.075+.019*j)*Math.sin(phase-.49*j));
  };
}

// The pressure hull, glazing, ridge, mast and lamps are a single rigid unit.
// Counteract the parent's longitudinal stretch before turning the entire unit.
function cockpit(parent,parts,boarding) {
  const frame=new T.Group(), pivot=new T.Group(), assembly=new T.Group();
  frame.scale.x=1/hullLengthScale;
  assembly.scale.x=hullLengthScale;
  assembly.name='Nautilus cockpit assembly';
  // The belly pivots in physical units, outside the stretched cabin frame.
  const hinge=new T.Group(), plate=new T.Group();
  hinge.name='Ventral hinge';
  hinge.position.set(1.85,-.42,0);
  plate.position.copy(hinge.position).negate();
  plate.scale.x=hullLengthScale;
  pivot.add(hinge);
  hinge.add(plate);
  // Keep the actual boarding skin latched to the belly as it becomes armor.
  // Share the finish only between these clones, leaving the flight model alone.
  const silver=new T.MeshStandardMaterial({name:'Satin silver',color:0xe1e8ef,
    metalness:.41,roughness:.32,emissive:0x536477,emissiveIntensity:.6});
  for(const part of [...parts.shell,...parts.face]){
    const copy=part.clone();
    if(part.name==='Ventral hull'){
      copy.material=silver;
      plate.add(copy);
    } else assembly.add(copy);
  }
  const hatch=boarding?.assembly.getObjectByName('Curved underside boarding hatch')?.clone();
  if(hatch){
    hatch.position.copy(boarding.sill);
    hatch.material=silver;
    plate.add(hatch);
  }
  const seal=new T.Group();
  seal.name='Chest emblem';
  seal.visible=false;
  hinge.add(seal);
  seal.position.set(.46*hullLengthScale-hinge.position.x,-.73-hinge.position.y,0);
  seal.rotation.x=Math.PI/2;
  sunDisk(seal,0,0,0,.69);
  assembly.children[0].visible=true;
  parent.add(frame);
  frame.add(pivot);
  pivot.add(assembly);
  dressCockpit(pivot);
  return pivot;
}

// Build once, sharing the flight model's geometry and paint. The flight rig
// keeps its own matrices so navigation, boarding and gimbals never need a reset.
export function createTransformation({transformationParts: parts,boarding}) {
  const {paint, metal, trim, joint} = parts;
  const outer = new T.Group();
  outer.name = 'Nautilus transformation';
  const head = cockpit(outer,parts,boarding);
  let serpent;
  const root = new T.Group();
  outer.add(root);
  const {group,shell} = primitives();
  const arms = createArms(parts);
  root.add(arms.root);
  const axolotl = createAxolotl(parts,root);
  // Apply the ship's longitudinal stretch in part space, before rotation.
  // Otherwise the vertical jetpack shortens and the turning canopy distorts.
  function rigidPivot(part) {
    const frame = group(root);
    frame.scale.x = 1/hullLengthScale;
    const pivot = group(frame);
    part.scale.x = hullLengthScale;
    pivot.add(part);
    return pivot;
  }
  const body = group(root);
  const chest=head.getObjectByName('Ventral hinge');
  const [skin,seal]=chest.children;
  const pin=chest.position.clone(), badge=seal.position.clone();
  const up=new T.Vector3(0,1,0);
  let opening=0;
  function seatHull(amount){
    // As the keel swings down, draw its ends in and spread the sides
    // into the shoulder sockets. Keep the sun disk circular.
    const seat=T.MathUtils.smoothstep(amount,.16,1);
    const length=1-.56*seat, depth=1+.78*seat;
    skin.scale.set(hullLengthScale*length,depth,1+.30*seat);
    skin.position.set(-pin.x*length,-pin.y*depth,0);
    seal.position.set(badge.x*length,badge.y*depth,0);
    const reveal=T.MathUtils.smootherstep(amount,.89,1);
    seal.visible=reveal>0;
    seal.scale.setScalar(.78*reveal);
    // Once seated, the breastbone tracks the rib cage through cockpit turns.
    const yaw=-head.rotation.y*seat;
    chest.position.copy(pin);
    chest.position.x-=1.47*seat;
    chest.position.y-=.99*seat;
    chest.position.applyAxisAngle(up,yaw);
    chest.rotation.set(0,yaw,amount*Math.PI/2,'YXZ');
  }
  const core=group(body);
  shell(core,paint,0,.03,0,.56,.64,.72);
  shell(core,paint,0,0,0,.54,.39,.61);
  // The red flank panels close over the lower edges of the silver shell.
  const ribs=[-1,1].map(side=>{
    const rib=shell(core,paint,.37,-.18,side*.52,.34,.40,.10);
    rib.rotation.x=side*.54;
    return {rib,size:rib.scale.clone()};
  });
  shell(body,metal,0,.46,0,.16,.55,.2);
  shell(body,joint,0,-.43,0,.29,.48,.4);
  for (let i=0;i<3;i++) shell(body,trim,0,-.39-i*.105,0,.31,.06,.41);
  shell(body,paint,0,-.8,0,.4,.27,.54);
  const sides = parts.motorParts.map(({pod,mount,fin},i)=>{
    const side = i ? 1 : -1;
    const engine = rigidPivot(pod.clone());
    const motor = engine.children[0];
    motor.matrixAutoUpdate = true;
    motor.position.set(0,0,0);
    motor.rotation.set(0,0,0);
    // Hinge only the cloned fin around the pod axis, leaving its turbine fixed.
    const blade = motor.children[pod.children.indexOf(fin)];
    const hinge = group(motor);
    hinge.add(blade);
    const feathers=plumage(hinge);
    const jets = [];
    engine.traverse(m=>{
      if(m.name==='Vectored exhaust'){
        m.material=m.material.clone();
        jets.push(m);
      }
      if(m.name==='Propeller rotor') m.visible=false;
    });
    const wing = mount.clone();
    root.add(wing);
    // One continuous hip chain from the rear hull sockets to the pelvis.
    const hip = group(root);
    hip.name = side < 0 ? 'Port hind leg' : 'Starboard hind leg';
    shell(hip,metal,0,-.46,0,.145,.52,.17);
    const knee = group(hip,0,-.92);
    shell(knee,joint,0,0,0,.18,.21,.21);
    shell(knee,paint,0,-.47,0,.2,.49,.24);
    const boot = group(knee,0,-.92);
    shell(boot,paint,.09,0,0,.32,.2,.3);
    shell(boot,trim,.09,-.13,0,.33,.08,.31);
    const socket=shell(hip,paint,0,0,0,.21,.20,.21);
    const link=shell(hip,metal,0,0,0,.15,.2,.15);
    link.name=hip.name+' hull link';
    const panel = shell(body,paint,0,-.77,side*.55,.49,.52,.105);
    return {side,mount,engine,hinge,blade,feathers,jets,wing,hip,knee,boot,socket,link,panel};
  });
  function pose(time, initialReach=0, motionTime=time,land=0,path=null) {
    const manual=path?.manual;
    const ax=manual ? manual.weights[2] : axolotlBlend(time);
    const human=manual?.weights[3] ?? 0;
    // The stopped swimming pose establishes the axolotl's four ground contacts.
    const phase = (manual && path.crawl ? 20.65+manual.stroke : motionTime)*Math.PI;
    const t = Math.max(0,time-7);
    const ease=(a,b)=>T.MathUtils.smootherstep(t,a,b);
    const deploy=manual ? ax+human : T.MathUtils.smootherstep(time,2.15,3.65);
    const open=T.MathUtils.smootherstep(time,6,9.6);
    const walk=path?.walk, crawl=path?.crawl;
    // On shore the body finishes standing while the engines are still packing.
    const rise=t+(path ? 3.9*ease(0,3.5) : 0);
    const unfold=T.MathUtils.smootherstep(rise,1.3,5);
    const stand=T.MathUtils.smootherstep(rise,5.4,7.7);
    const jet=manual?.jet ?? 0;
    const armSpread=T.MathUtils.smoothstep(jet,0,.68);
    const pack=ease(5.1,8.6), fly=ease(9.4,11.7);
    const fire=Math.max(path ? ease(8.68,9.18) : ease(9,9.65),T.MathUtils.smoothstep(jet,0,.2));
    // Rotate the nozzles as the torso rises. The pods can finish drawing in for flight later.
    const jetpackTilt=ease(3, path ? 3.8 : 7.7);
    const fan=ease(5.4,8.25), span=path ? ease(8.6,9.65) : ease(6.6,9.25);
    const bend=1.04-.25*unfold-.75*stand+.37*fly;
    const takeoff=fly*(1.42+.075*Math.sin(t*3));
    const lift=ax*(.14+.085*(1-land)*Math.sin(2*phase))+takeoff+.30*(crawl?.support ?? 0);
    const splay=1.44*(1-open);
    const flex=bend*open;
    // Both links pivot in the same plane as the hips move beneath the hull.
    // Solve the body height from their vertical projection and boot thickness.
    const drop=.92*Math.cos(flex)*(1+Math.cos(splay));
    const hipOffset=.8*open;
    const crouch=walk ? .16*(manual?.gait ?? Math.sin(Math.PI*walk.progress/walk.steps))*(1-jet) : 0;
    const y=.06+hipOffset+drop-.92*(1+Math.cos(1.44))+.095*open+lift-crouch;
    const reach=manual ? deploy : T.MathUtils.lerp(initialReach,1,T.MathUtils.smootherstep(time,.4,2.15));
    arms.pose(reach,0,y,unfold,stand,fly,ax,phase);
    axolotl(ax,phase,y-.06);
    body.position.set(0,y,0);
    body.scale.setScalar(.01+.99*open);
    body.scale.x*=1-.38*T.MathUtils.smootherstep(t,1,2.5);
    // Leave room for the plate to pass before expanding the shoulder casing.
    core.scale.setScalar(1-.78*ease(.6,1.9)*(1-ease(2.7,3.65)));
    core.scale.x*=1-.36*ease(2.7,3.65);
    for(const {rib,size} of ribs) rib.scale.copy(size).multiplyScalar(ease(2.1,3.45));
    body.visible=open>0;
    // Extend the body about the soles. The cockpit only translates and turns.
    const growth=1+1.1*unfold;
    root.scale.setScalar(growth);
    root.position.y=.95*(growth-1);
    head.position.y=root.position.y+growth*(y-.06+1.1*unfold);
    // As the legs lift the cabin, swing the aft edge down over the sternum.
    opening=T.MathUtils.smootherstep(t,1.2,3.65);
    head.rotation.y=1.35*pack*(1-.81*land);
    seatHull(opening);
    for(const {shoulder} of arms.arms) shoulder.rotation.z=0;
    if(crawl){
      const flatPalm=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),Math.PI/2);
      for(const {side,shoulder,elbow,wrist} of arms.arms){
        const step=footfall(crawl,side<0 ? 0 : 1,.23,manual,side);
        const target=new T.Vector3(1.12+step.stride/hullLengthScale,-.80+step.lift,side*(manual?1.48:1.65));
        if(manual){
          const footX=path.x+hullLengthScale*target.x*Math.cos(path.heading)+target.z*Math.sin(path.heading);
          target.y+=path.floor(footX)-path.floor(path.x);
        }
        const swimmingWrist=wrist.position.clone().applyQuaternion(elbow.quaternion)
          .add(elbow.position).applyQuaternion(shoulder.quaternion).add(shoulder.position);
        const palm=shoulder.quaternion.clone().multiply(elbow.quaternion).multiply(wrist.quaternion);
        target.lerp(swimmingWrist,1-crawl.support);
        target.y+=.10*Math.sin(Math.PI*crawl.support);
        plantLimb(shoulder,elbow,wrist,target,palm.slerp(flatPalm,crawl.support));
      }
    }
    const shipBlend=manual ? 1-deploy : 0;
    for(const {side,mount,engine,hinge,blade,feathers,jets,wing,hip,knee,boot,socket,link,panel} of sides){
      const kick=phase-side*Math.PI/2;
      const sweep=ax*(.89+.31*Math.sin(kick));
      hip.visible=deploy>0;
      hip.scale.setScalar(.001+.999*deploy);
      // Fold the rear limbs down from their wide stance, keeping the soles level.
      const angle=splay-.39*land*ax;

      hip.position.set(-.98*(1-open),0,side*(.96-.60*open));
      hip.rotation.set(-side*angle,-side*sweep,flex,'YXZ');
      knee.rotation.set(side*angle*(1-.85*ax),0,-2*flex-.48*ax,'ZXY');
      let socketSlope=0;
      if(walk){
        const step=footfall(walk,side<0 ? 0 : 1,.45,manual,side);
        const stride=step.stride*(1-jet)/(growth*hullLengthScale);
        const footX=path.x+growth*((stride+.09)*hullLengthScale*Math.cos(path.heading)
          +hip.position.z*Math.sin(path.heading));
        const slope=(path.floor(footX)-path.floor(path.x))*(1-jet)*(1-(manual?.water ?? 0))/growth;
        // Keep the initial stance's uphill/downhill socket offset until
        // the knees have bent far enough to accommodate the slope.
        socketSlope=slope*(1-T.MathUtils.smoothstep(crouch,0,.06));
        const vertical=drop-crouch+socketSlope-slope-step.lift/growth;
        const bend=Math.acos(T.MathUtils.clamp(Math.hypot(stride,vertical)/1.84,0,1));
        hip.rotation.z=Math.atan2(stride,vertical)+bend;
        knee.rotation.z=-2*bend;
        // Trail both boots in flight instead of cycling through walking steps.
        hip.rotation.z=T.MathUtils.lerp(hip.rotation.z,.13,jet);
        knee.rotation.z=T.MathUtils.lerp(knee.rotation.z,-.61,jet);
        const {shoulder,elbow}=arms.arms[side<0 ? 0 : 1];
        // Reach out to either side as thrust builds, then lower on landing.
        shoulder.rotation.x=T.MathUtils.lerp(shoulder.rotation.x,-side*(Math.PI/2-.12),armSpread);
        shoulder.rotation.z=T.MathUtils.lerp(-stride*1.25,-.06,armSpread);
        elbow.rotation.z=T.MathUtils.lerp(elbow.rotation.z,.10,armSpread);
      }
      boot.quaternion.copy(hip.quaternion).multiply(knee.quaternion).invert();
      boot.rotateY(-side*ax*.38);
      boot.scale.set(1+.18*ax,1-.58*ax,1-.22*ax);
      // Derive the socket height from the posed boot, blending to free kicks in water.
      const sole=boot.position.clone().applyQuaternion(knee.quaternion)
        .add(knee.position).applyQuaternion(hip.quaternion);
      hip.position.y=walk ? -.95+.21+drop-crouch+socketSlope :
        T.MathUtils.lerp(-.95+.21*boot.scale.y+takeoff-sole.y,y-.13,ax*(1-land))*deploy;
      if(path && land && !fly && !walk){
        const pad=new T.Vector3(.09*boot.scale.x,0,0).applyQuaternion(boot.quaternion);
        const dx=hullLengthScale*growth*(hip.position.x+sole.x+pad.x);
        const dz=growth*(hip.position.z+sole.z+pad.z);
        const footX=path.x+dx*Math.cos(path.heading)+dz*Math.sin(path.heading);
        hip.position.y+=land*(path.floor(footX)-path.floor(path.x))/growth;
      }
      if(crawl){
        const step=footfall(crawl,side<0 ? 1 : 0,.23,manual,side);
        const target=sole.add(hip.position);
        target.x+=step.stride/hullLengthScale;
        const bootTurn=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-side*ax*.38);
        const pad=new T.Vector3(.09*boot.scale.x,0,0).applyQuaternion(bootTurn).add(target);
        const footX=path.x+hullLengthScale*pad.x*Math.cos(path.heading)+pad.z*Math.sin(path.heading);
        target.y=-.95+.21*boot.scale.y+path.floor(footX)-path.floor(path.x)+step.lift;
        hip.position.x-=.32*crawl.support;
        hip.position.y-=.09*crawl.support;
        plantLimb(hip,knee,boot,target,bootTurn);
      }
      // Follow the planted hip back to a point inside the rigid rear rim.
      const anchor=new T.Vector3(-1.02,y-.19,side*.76)
        .sub(hip.position).applyQuaternion(hip.quaternion.clone().invert());
      const width=1-open;
      socket.scale.setScalar(.21*width);
      link.position.copy(anchor).multiplyScalar(.5);
      link.scale.set(.155*width,(anchor.length()*.5+.09)*width,.155*width);
      link.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),anchor.normalize());
      panel.rotation.x=side*(.84-.65*stand);
      panel.position.z=side*(.51+.19*(1-stand));
      const spread=Math.sin(pack*Math.PI);
      engine.scale.setScalar(1/growth);
      engine.position.set(hullLengthScale*(-2.30+1.72*unfold-.03*pack),y+.13+.28*spread,
        side*(1.26-.32*unfold+.26*spread-.72*pack+.2*fire));
      engine.rotation.z=jetpackTilt*Math.PI/2;
      hinge.rotation.x=side*fan*Math.PI/2;
      feathers.visible=span>0;
      feathers.scale.setScalar(span);
      feathers.position.set(-.08,.21,0);
      // Sweep the tips upward and extend from the root as the pods lock in.
      const rake=.4-.69*fan;
      const length=.57+1.36*span;
      blade.rotation.z=rake;
      blade.scale.y=length;
      blade.position.set(-.22+.57*Math.sin(.4)-length*Math.sin(rake),
        .54-.57*Math.cos(.4)+length*Math.cos(rake),0);
      wing.position.copy(mount.position);
      wing.position.x+=1.39*unfold;
      wing.position.z=engine.position.z*.55;
      wing.position.y=y+.03+.28*spread;
      wing.scale.set(.54-.30*unfold,.21-.07*unfold,.70-.16*unfold+.10*spread-.35*pack);
      if(shipBlend){
        wing.position.lerp(new T.Vector3(-1.82,.09,side*.73),shipBlend);
        wing.scale.lerp(mount.scale,shipBlend);
      }
      for(const jet of jets){
        jet.visible=fire>0;
        jet.scale.set(fire*(2.45+.15*Math.sin(39*(manual?.clock ?? path?.flight ?? t))),1,1);
        jet.material.opacity=.94*fire;
      }
    }
  }
  const limbs = sides.map(({hip,knee,boot,side},i)=>{
    const {shoulder,elbow,wrist}=arms.arms[i];
    return {side,front:[shoulder,elbow,wrist],rear:[hip,knee,boot]};
  });
  function flight(seconds,wave=0,plumage=null){
    const ease=(a,b)=>T.MathUtils.smootherstep(seconds,a,b);
    const fold=ease(.15,1.85), tuck=ease(.95,2.45), align=ease(1.6,3.1);
    const spine=plumage ?? ease(1.15,4.45);
    if(spine>0) serpent ??= featheredSerpent(head);
    serpent?.(spine,(plumage==null?seconds:5*spine)+wave*spine);
    head.rotation.y*=1-ease(.15,1.65);
    seatHull(opening*(1-ease(.45,2.95)));
    root.visible=align<1;
    if(seconds<=0) return;
    // Fold into the torso before it pivots behind the cockpit as a collar.
    // The cockpit itself never inherits any of these joint transforms.
    for(const {side,front:[arm,elbow],rear:[hip,knee]} of limbs){
      arm.rotation.x *= 1-fold;
      arm.position.z *= 1-.72*fold;
      elbow.rotation.z=T.MathUtils.lerp(elbow.rotation.z,2.72,fold);
      hip.position.z *= 1-.52*fold;
      hip.rotation.z=T.MathUtils.lerp(hip.rotation.z,1.32,fold);
      knee.rotation.z=T.MathUtils.lerp(knee.rotation.z,-2.73,fold);
      hip.position.y=T.MathUtils.lerp(hip.position.y,body.position.y+.58*align,tuck);
      hip.position.x=-.54*align;
      hip.scale.multiplyScalar((1-.8*tuck)*(1-align));
      arm.position.x=-.54*align; arm.position.y+=.72*align;
      arm.scale.setScalar((1-.82*tuck)*(1-align));
    }
    for(const {engine,wing,hinge,side} of sides){
      hinge.rotation.x*=1-fold;
      engine.position.z=side*(.42-.27*fold);
      engine.position.y+=.58*align;
      wing.position.y+=.58*align;
      engine.scale.multiplyScalar((1-.85*tuck)*(1-align));
      wing.scale.multiplyScalar((1-.85*tuck)*(1-align));
    }
    body.scale.multiplyScalar(1-.95*align);
    body.position.x=-.62*align;
    body.position.y+=.83*align;
  }
  return {root:outer,pose,limbs,flight,head,sides};
}

export function createXolotl({transformationParts: parts,boarding}) {
  const {paint,trim,metal,joint} = parts;
  const {group} = primitives();
  const root = new T.Group();
  root.name = 'Xolotl';
  const hull = cockpit(root,parts,boarding);
  const jade = new T.MeshStandardMaterial({color:0x11bec3,emissive:0x035a65,metalness:.35});
  const gold = new T.MeshStandardMaterial({color:0xfcb54a,metalness:.54,roughness:.32});
  const graphite = new T.MeshStandardMaterial({color:0x202c38,metalness:.5,roughness:.36});
  const linkLength=.91;
  function barrel(parent,material,x,y,z,top,bottom,length,cross=false){
    const mesh=new T.Mesh(new T.CylinderGeometry(top,bottom,length,24),material);
    mesh.position.set(x,y,z);
    if(cross) mesh.rotation.x=Math.PI/2;
    parent.add(mesh);
    return mesh;
  }
  const frame=group(root);
  // One continuous housing, with a rounded front fascia and inset sensor panel.
  function panel(parent,material,outline,depth,radius,z=0){
    const shape=new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)));
    shape.closePath();
    const geometry=new T.ExtrudeGeometry(shape,{depth,bevelThickness:radius,
      bevelSize:radius,bevelSegments:5});
    geometry.translate(0,0,-depth/2);
    const mesh=new T.Mesh(geometry,material);
    mesh.position.z=z;
    parent.add(mesh);
    return mesh;
  }
  const casing=[[-1.07,-.16],[1.06,-.16],[1.11,-.11],[1.11,.15],
    [.99,.21],[-1.07,.21]];
  panel(frame,paint,casing,.63,.119);
  const visor=panel(frame,graphite,[[-.30,-.17],[.30,-.17],[.24,.025],[-.24,.025]],.03,.056);
  visor.rotation.y=Math.PI/2;
  visor.position.x=1.217;
  const legs=[], motors=[];
  for(const side of [-1,1]){
    panel(frame,joint,[[-.69,-.12],[.68,-.12],[.68,.135],[-.69,.135]],.025,.018,side*.428);
    panel(frame,jade,[[-.26,.13],[-.12,.13],[.02,0],[-.12,-.13],[-.26,-.13],[-.13,0]],.018,.009,side*.46);
    for(let j=0;j<4;j++){
      const vent=new T.Mesh(new T.BoxGeometry(.038,.17,.025),trim);
      vent.position.set(.18+j*.09,0,side*.46);
      vent.rotation.z=-.26;
      frame.add(vent);
    }
    const {pod,mount}=parts.motorParts[side===1?1:0];
    const motor=pod.clone(), wing=mount.clone();
    motor.matrixAutoUpdate=true;
    motor.rotation.set(0,0,0);
    motor.traverse(m=>{if(m.name==='Vectored exhaust')m.visible=false;});
    root.add(motor,wing);
    motors.push({motor,wing,side,mount});
    for(const end of [-1,1]){
      const hip=group(root);
      sunDisk(hip,0,0,side*.227,.179,side===1?0:Math.PI);
      barrel(hip,graphite,0,0,0,.207,.207,.26,true);
      barrel(hip,paint,0,0,side*.13,.194,.194,.117,true);
      barrel(hip,trim,0,0,side*.194,.063,.063,.018,true);
      panel(hip,paint,[[-.143,0],[-.132,-.29],[-.057,-.85],[.057,-.85],
        [.09,-.55],[.162,-.21],[.143,0]],.115,.033,side*.079);
      panel(hip,graphite,[[-.095,-.3],[-.033,-.84],[.03,-.84],[.08,-.38]],.07,.012,side*.01);
      const knee=group(hip,0,-linkLength);
      barrel(knee,graphite,0,0,0,.112,.112,.25,true);
      barrel(knee,paint,0,0,side*.137,.102,.102,.034,true);
      barrel(knee,metal,0,0,side*.158,.04,.04,.01,true);
      panel(knee,graphite,[[-.068,0],[-.1,-.29],[-.045,-.87],[.04,-.87],
        [.075,-.43],[.052,0]],.093,.019);
      const paw=group(knee,0,-linkLength);
      barrel(paw,joint,0,0,0,.096,.096,.213,true);
      for(const edge of [-1,1]) barrel(paw,metal,0,0,edge*.075,.097,.097,.041,true);
      barrel(paw,gold,0,0,side*.109,.035,.035,.011,true);
      legs.push({hip,knee,paw,side,end});
    }
  }
  function pose(time,reach,clock=time,swim=0,path=null){
    const ease=(a,b)=>T.MathUtils.smootherstep(time,a,b);
    const deploy=ease(.35,2.35), form=ease(1.2,3.5)*(1-swim);
    const manual=path?.manual;
    const phase=(manual ? manual.stride/1.05 : clock*2.3)*Math.PI;
    const trot=manual?.gait ?? (path ? ease(3,3.5) : ease(3.5,4.5)*(.5-.5*Math.cos((clock-3.5)*1.4)));
    const height=T.MathUtils.lerp(.69*deploy+.032*trot*Math.cos(2*phase),
      .14+.085*Math.sin(2*Math.PI*clock),swim);
    const legScale=1+.47*form;
    const lift=height+.95*(legScale-1);
    hull.position.y=lift;
    frame.position.set(.18,lift-.39*form,0);
    frame.scale.set(1.42*form,.81*form,1.66*form);
    frame.visible=form>0;
    for(const {motor,wing,side,mount} of motors){
      motor.position.set(-2.3+.52*form,lift+.19,side*(1.26-.44*form));
      wing.scale.copy(mount.scale);
      wing.position.set(-1.82+.32*form,lift+.09,side*.73);
    }
    for(const {hip,knee,paw,side,end} of legs){
      hip.visible=deploy>0;
      // Both pairs track the elliptical rim, inset by the joint radius.
      const along=.64;
      const rimZ=1.29*Math.sqrt(1-along*along);
      const extension=(.36+.64*deploy)*legScale;
      hip.scale.setScalar(extension);
      hip.position.set(.18+end*along*2.17,
        lift-.09-.21*deploy,side*(rimZ-.14+.09*deploy));
      // Diagonal pairs share a gait phase. Solve the two links to keep paws level.
      const stride=side*end;
      let x=.37*trot*stride*Math.cos(phase)+.045*end;
      let step=.21*trot*Math.max(0,stride*Math.sin(phase))**2;
      let slope=0;
      if(manual){
        const gait=footfall({stepLength:1.05},stride<0 ? 0 : 1,.45,manual,side);
        x=(gait.stride/(hullLengthScale*extension))+.045*end;
        step=gait.lift/extension;
        const footX=path.x+hullLengthScale*(hip.position.x+x*extension)*Math.cos(path.heading)
          +hip.position.z*Math.sin(path.heading);
        slope=path.floor(footX)-path.floor(path.x);
      }else if(path && trot){
        // The stance foot travels backward at exactly the ground speed.
        const cycle=((path.x/2.1+(stride<0?.5:0))%1);
        const swing=Math.max(0,cycle*2-1);
        x=trot*(.525-2.1*cycle+2.1*T.MathUtils.smootherstep(swing,0,1))/(extension*hullLengthScale);
        step=.31*Math.sin(Math.PI*swing);
        slope=path.floor(path.x+hullLengthScale*(hip.position.x+x*extension))-path.floor(path.x);
      }
      const groundDrop=hip.position.y+.95-.097*extension-slope;
      const drop=T.MathUtils.lerp(.2,groundDrop/extension,deploy)
        -step;
      const bend=Math.acos(Math.min(1,Math.hypot(x,drop)/(2*linkLength)));
      hip.rotation.z=Math.atan2(x,drop)-bend;
      knee.rotation.z=2*bend;
      paw.rotation.z=-hip.rotation.z-knee.rotation.z;
    }
  }
  return {root,pose,legs,hull,motors};
}

function createMarineGear(parent,{paint,metal,trim,joint},motors) {
  const {group,shell}=primitives();
  const boat=group(parent);
  boat.name='Nautilus boat';
  const submarine=group(parent);
  submarine.name='Nautilus submarine';
  const pontoons=[], tanks=[];
  // The clamshell has a broad stern and a tapered bow along the +X axis.
  const profile=new T.SplineCurve([
    new T.Vector2(0,-1),new T.Vector2(.69,-.95),new T.Vector2(.96,-.68),
    new T.Vector2(1,-.2),new T.Vector2(.87,.44),new T.Vector2(.56,.79),
    new T.Vector2(0,1)
  ]).getPoints(36);
  for(const side of [-1,1]){
    const pontoon=group(boat);
    pontoon.name=side<0 ? 'Port pontoon' : 'Starboard pontoon';
    for(const [material,angle] of [[metal,0],[paint,Math.PI]]){
      const geometry=new T.LatheGeometry(profile,32,angle,Math.PI);
      geometry.rotateZ(-Math.PI/2);
      geometry.scale(2.24,.35,.38);
      pontoon.add(new T.Mesh(geometry,material));
    }
    for(const x of [-.83,.76]){
      const strut=shell(pontoon,trim,x,.2,-side*.24,.17,.10,.48);
      strut.rotation.x=-side*.29;
    }
    pontoons.push({side,pontoon});

    const tank=group(submarine);
    tank.name=side<0 ? 'Port ballast tank' : 'Starboard ballast tank';
    shell(tank,metal,0,0,0,1.65,.32,.33);
    shell(tank,paint,.09,.17,0,1.46,.20,.29);
    for(const x of [-.74,.73]) shell(tank,joint,x,.01,0,.08,.32,.33);
    const plane=group(tank,-.84,.02,side*.12);
    plane.name=side<0 ? 'Port dive plane' : 'Starboard dive plane';
    shell(plane,paint,-.04,0,side*.35,.52,.067,.65);
    shell(plane,trim,-.095,0,side*.81,.31,.05,.18);
    tanks.push({side,tank,plane});
  }
  const periscope=group(submarine,-.89,1.09,.39);
  periscope.name='Periscope';
  shell(periscope,paint,0,.03,0,.15,.19,.13);
  const tube=new T.Mesh(new T.CylinderGeometry(.058,.067,.77,20),metal);
  tube.position.y=.52;
  periscope.add(tube);
  const visor=new T.Mesh(new T.CylinderGeometry(.091,.091,.29,20),trim);
  visor.position.set(.085,.91,0);
  visor.rotation.z=Math.PI/2;
  periscope.add(visor);
  shell(periscope,joint,.24,.91,0,.025,.061,.061);
  boat.visible=submarine.visible=false;
  return function poseMarine(boatWeight,subWeight,pitch){
    const extend=boatWeight+subWeight;
    boat.visible=boatWeight>0;
    submarine.visible=subWeight>0;
    for(const {side,pontoon} of pontoons){
      pontoon.position.set(.22*boatWeight,-.5+.42*boatWeight,side*(.76+.72*boatWeight));
      pontoon.scale.set(boatWeight,boatWeight,boatWeight);
    }
    for(const {side,tank,plane} of tanks){
      tank.position.set(-.25,-.56,side*(.51+.39*subWeight));
      tank.scale.setScalar(subWeight);
      plane.rotation.x=-side*(1-subWeight)*1.34;
      plane.rotation.z=-pitch*.45;
    }
    periscope.scale.set(1,subWeight,1);
    // Move the existing propulsion pods toward water level on their mounts.
    if(extend) for(const {motor,wing,side} of motors){
      motor.position.y-=.33*boatWeight+.58*subWeight;
      motor.position.z+=side*(.22*boatWeight-.30*subWeight);
      wing.position.y-=.16*boatWeight+.29*subWeight;
      wing.position.z+=side*(.11*boatWeight-.15*subWeight);
    }
  };
}

function createTrainGear(parent,{paint,metal,trim,joint}){
  const {group,shell}=primitives();
  const train=group(parent);
  train.name='Nautilus train';
  const chassis=group(train);
  const brass=new T.MeshStandardMaterial({color:0xeab753,metalness:.58,roughness:.35});
  const lamp=new T.MeshStandardMaterial({color:0xffe3a4,emissive:0xffad3b,emissiveIntensity:1.8});
  function add(parent,geometry,material,x,y,z){
    const mesh=new T.Mesh(geometry,material);
    mesh.position.set(x,y,z);
    parent.add(mesh);
    return mesh;
  }
  function box(parent,material,x,y,z,length,height,width){
    return add(parent,new T.BoxGeometry(length,height,width),material,x,y,z);
  }
  const blue=new T.MeshStandardMaterial({color:0x274d9e,metalness:.24,roughness:.36});
  const blueTrim=new T.MeshStandardMaterial({color:0x608ad3,metalness:.36,roughness:.31});
  const cabGlass=new T.MeshStandardMaterial({color:0x16445f,metalness:.4,roughness:.25});
  box(chassis,joint,-.09,-.43,0,5.73,.26,1.41);
  box(chassis,paint,-.07,-.32,0,5.79,.24,1.56);
  for(const side of [-1,1]){
    box(chassis,blue,-.25,-.39,side*.798,4.78,.115,.12);
    box(chassis,brass,-.25,-.318,side*.868,4.75,.035,.03);
  }

  // The rear cab overlaps the aft seam, with shoulders that taper into the hull.
  const cab=group(chassis,-2.05,-.30,0);
  cab.name='Train cab';
  const cabSide=new T.Shape([
    new T.Vector2(-.62,.06),new T.Vector2(.63,.06),
    new T.Vector2(.63,1.77),new T.Vector2(-.62,1.77)
  ]);
  const cabBody=new T.ExtrudeGeometry(cabSide,{
    depth:1.30,bevelEnabled:true,bevelThickness:.06,bevelSize:.06,bevelSegments:5
  });
  add(cab,cabBody,paint,0,0,-.65);
  shell(cab,paint,.40,.42,0,1.24,.43,.84);
  shell(cab,paint,-.52,.41,0,.46,.35,.73);
  for(const side of [-1,1]){
    // The trim curves down from the seam and wraps into the cab sill.
    const points=[
      [-.75,.21,.58],[-.46,.23,.72],[.17,.23,.76],
      [.57,.22,.78],[.96,.25,.88],[1.36,.26,1.05]
    ].map(([x,y,z])=>new T.Vector3(x,y,side*z));
    add(cab,new T.TubeGeometry(new T.CatmullRomCurve3(points),36,.033,8),metal,0,0,0);
    const pinstripe=points.map(point=>point.clone().add(new T.Vector3(0,.067,0)));
    add(cab,new T.TubeGeometry(new T.CatmullRomCurve3(pinstripe),36,.017,7),brass,0,0,0);
  }
  const gable=new T.Shape([
    new T.Vector2(-.71,0),new T.Vector2(.71,0),new T.Vector2(0,.22)
  ]);
  const roofEnds=new T.ExtrudeGeometry(gable,{depth:1.44,bevelEnabled:false});
  roofEnds.rotateY(-Math.PI/2);
  add(cab,roofEnds,paint,.72,1.83,0);
  for(const side of [-1,1]){
    const roof=box(cab,blue,-.02,1.97,side*.426,1.78,.105,.912);
    roof.rotation.x=side*Math.atan2(.27,.87);
    for(const x of [-.41,.24]){
      box(cab,blueTrim,x,1.11,side*.719,.43,.72,.055);
      box(cab,cabGlass,x,1.11,side*.751,.33,.60,.024);
    }
    sunDisk(cab,-.05,.43,side*.732,.135,side>0?0:Math.PI);
  }
  box(cab,blue,0,2.105,0,1.79,.065,.085);
  add(cab,new T.TorusGeometry(.227,.044,10,36),blueTrim,.735,1.61,0).rotation.y=Math.PI/2;
  shell(cab,cabGlass,.742,1.61,0,.04,.223,.223);
  for(const z of [-.36,.36]){
    box(cab,blueTrim,-.731,1.08,z,.045,.62,.47);
    box(cab,cabGlass,-.76,1.08,z,.026,.52,.37);
  }
  shell(cab,brass,-.16,2.16,0,.11,.062,.11);
  shell(cab,paint,-.16,2.24,0,.072,.086,.072);

  // Seat the stack on the crown of the cockpit, ahead of the existing mast.
  shell(chassis,paint,1.92,-.09,0,.80,.36,.52);
  const stack=group(chassis,.48,1.40,0);
  stack.name='Train smokestack';
  shell(stack,paint,0,.024,0,.32,.13,.26);
  shell(stack,brass,0,.111,0,.264,.047,.223);
  add(stack,new T.CylinderGeometry(.203,.245,.47,28),paint,0,.20,0);
  const stackProfile=[
    [.17,0],[.17,.49],[.23,.74],[.26,.92],[.26,.99],
    [.215,.99],[.215,.92],[.182,.77],[.138,.52],[.138,0]
  ].map(([r,y])=>new T.Vector2(r,y));
  add(stack,new T.LatheGeometry(stackProfile,28),blue,0,.43,0);
  add(stack,new T.TorusGeometry(.23,.027,8,28),blueTrim,0,1.414,0).rotation.x=Math.PI/2;

  // The slats run diagonally down the face of the red wedge pilot.
  const wedge=new T.Shape([
    new T.Vector2(2.63,-.19),new T.Vector2(2.67,-.87),new T.Vector2(3.40,-.87)
  ]);
  const pilot=new T.ExtrudeGeometry(wedge,{depth:1.32,bevelEnabled:false});
  add(chassis,pilot,paint,0,0,-.66);
  box(chassis,paint,2.72,-.21,0,.23,.18,1.43);
  box(chassis,paint,3.38,-.86,0,.14,.12,1.53);
  for(let i=-4;i<=4;i++){
    const slat=box(chassis,blueTrim,3.033,-.53,i*.149,1.0,.06,.065);
    slat.rotation.z=-.755;
  }
  for(const side of [-1,1]){
    shell(chassis,brass,2.777,-.088,side*.437,.102,.127,.127);
    shell(chassis,lamp,2.852,-.088,side*.437,.037,.089,.089);
  }

  const driveRadius=.51;
  const wheelbase=group(train,0,-.95,0);
  wheelbase.name='Train wheel carriage';
  const runningGear=group(wheelbase);
  // Cancel the hull stretch for round wheels and a consistent rolling radius.
  runningGear.scale.x=1/hullLengthScale;
  const driverXs=[-2.64,-1.70].map(x=>x*hullLengthScale);
  const axles=[
    ...driverXs.map(x=>({x,radius:driveRadius})),
    ...[.63,1.55].map(x=>({x:x*hullLengthScale,radius:.255}))
  ];
  for(const {x,radius} of axles){
    const axle=add(runningGear,new T.CylinderGeometry(.054,.054,1.62,16),metal,x,radius,0);
    axle.rotation.x=Math.PI/2;
    for(const side of [-1,1]) box(runningGear,joint,x,(radius+.61)/2,side*.64,.15,.65-radius,.1);
  }
  const rods=[];
  for(const side of [-1,1]){
    const wheels=axles.map(({x,radius})=>{
      const wheel=group(runningGear,x,radius,side*.81);
      wheel.name='Train drive wheel';
      wheel.userData.radius=radius;
      const tread=new T.CylinderGeometry(radius,radius,.124,40,1,true);
      tread.rotateX(Math.PI/2);
      add(wheel,tread,joint,0,0,0);
      for(const ringSide of [-1,1]){
        add(wheel,new T.TorusGeometry(radius-.026,.026,10,40),brass,0,0,ringSide*.063);
      }
      const spoke=new T.BoxGeometry(.10*radius,1.82*radius,.049);
      for(let i=0;i<5;i++){
        add(wheel,spoke,brass,0,0,side*.046).rotation.z=i*Math.PI/5;
      }
      shell(wheel,brass,0,0,side*.102,.24*radius,.24*radius,.062);
      if(radius===driveRadius){
        shell(wheel,metal,.17,0,side*.131,.075,.075,.04);
      }
      return wheel;
    });
    const rodLength=driverXs[1]-driverXs[0];
    const rod=group(runningGear,(driverXs[0]+driverXs[1])/2,driveRadius,side*.968);
    box(rod,blue,0,0,0,rodLength+.21,.106,.064);
    for(const x of driverXs){
      shell(rod,brass,x-rod.position.x,0,side*.042,.077,.077,.032);
    }
    rods.push({side,wheels,rod,x:rod.position.x});
  }
  train.visible=false;
  return function poseTrain(weight,distance,deckHeight){
    train.visible=weight>0;
    if(!weight) return;
    chassis.position.y=deckHeight-.12*(1-weight);
    chassis.scale.setScalar(weight);
    stack.scale.y=.82*weight;
    cab.scale.y=1.12*weight;
    // Swing the wheel assembly down from the belly onto the running surface.
    wheelbase.position.y=T.MathUtils.lerp(deckHeight-.28,-.95,weight);
    wheelbase.scale.setScalar(weight);
    for(const {side,wheels,rod,x} of rods){
      const crankOffset=side>0?Math.PI/2:0;
      for(const wheel of wheels){
        wheel.rotation.z=-distance/wheel.userData.radius+crankOffset;
      }
      const crankAngle=-distance/driveRadius+crankOffset;
      rod.position.x=x+.17*Math.cos(crankAngle);
      rod.position.y=driveRadius+.17*Math.sin(crankAngle);
    }
  };
}

// Match corresponding joints in local space. The dog shell expands as the
// four leg chains spread, then their fairings give way to the swimming limbs.
export function createSequence(vehicle) {
  const dog=createXolotl(vehicle), swimmer=createTransformation(vehicle);
  const root=new T.Group();
  root.add(dog.root,swimmer.root);
  const crest=createAxolotl(vehicle.transformationParts,dog.root);
  // The live dial keeps one rigid cockpit. Dog fittings move with its underside,
  // while the existing pods slide between their marine, flight and land mounts.
  const marine=new T.Group();
  root.add(marine);
  const poseMarine=createMarineGear(marine,vehicle.transformationParts,
    swimmer.sides.map(({engine,wing,side})=>({motor:engine,wing,side})));
  const poseTrain=createTrainGear(root,vehicle.transformationParts);
  const pairs=dog.legs.map(({side,end,hip,knee,paw})=>{
    const source=[hip,knee,paw];
    const limbs=swimmer.limbs.find(pair=>pair.side===side);
    const target=end>0 ? limbs.front : limbs.rear;
    // Preserve rest transforms for replay and reverse scrubbing.
    const rest=source.map(joint=>({position:joint.position.clone(),rotation:joint.rotation.clone()}));
    const shells=[];
    source.forEach((joint,i)=>{
      for(const mesh of joint.children){
        if(mesh.isMesh) shells.push({mesh,scale:mesh.scale.clone()});
      }
      for(const child of target[i].children){
        if(child===target[i+1]) continue;
        const mesh=child.clone();
        joint.add(mesh);
        shells.push({mesh,original:child});
      }
    });
    return {source,target,rest,shells};
  });
  function poseManual(time,clock,path){
    const p=path.manual;
    const [,hound,,,serpent]=p.weights;
    dog.root.visible=hound>0;
    swimmer.root.visible=true;
    swimmer.pose(time,0,clock-6,path.land,path);
    swimmer.flight(0,p.wave,serpent);
    const {head}=swimmer;
    // Stow the quadruped carriage independently of the other limb sets.
    let lift=0;
    if(hound>0){
      dog.hull.visible=false;
      for(const {motor,wing} of dog.motors) motor.visible=wing.visible=false;
      crest(0,0,0);
      for(const {source,rest,shells} of pairs){
        source.forEach((joint,i)=>{
          joint.position.copy(rest[i].position);
          joint.rotation.copy(rest[i].rotation);
          joint.scale.setScalar(1);
        });
        for(const {mesh,original,scale} of shells){
          mesh.visible=!original;
          if(!original) mesh.scale.copy(scale);
        }
      }
      dog.pose(4,0,clock,0,path);
      lift=dog.hull.position.y*hound;
      dog.root.scale.setScalar(hound);
      dog.root.position.y=head.position.y;
    }
    swimmer.root.position.y=lift;
    marine.visible=p.boat+p.submarine>0;
    marine.position.y=head.position.y+lift;
    poseMarine(p.boat,p.submarine,path.pitch);
    const train=p.weights[7] ?? 0;
    poseTrain(train,p.railDistance ?? 0,head.position.y+lift);
    for(const {engine,wing,side} of swimmer.sides){
      engine.position.x+=.52*hullLengthScale*hound;
      engine.position.z-=side*.44*hound;
      wing.position.x+=.32*hound;
      engine.position.y-=.38*train;
      engine.position.x+=.90*hullLengthScale*train;
      engine.position.z-=side*.36*train;
      wing.position.x+=.86*train;
      wing.position.y-=.25*train;
      engine.scale.multiplyScalar(1-serpent-.46*train);
      wing.scale.multiplyScalar(1-serpent-.56*train);
    }
  }
  function pose(time,reach,clock=time,path=null) {
    if(path?.manual) return poseManual(time,clock,path);
    // Restore the movie rigs after manual control or scrubbing.
    marine.visible=false;
    poseTrain(0,0,0);
    swimmer.root.position.y=0;
    dog.root.position.y=0;
    dog.root.scale.setScalar(1);
    dog.hull.visible=true;
    for(const {motor,wing} of dog.motors) motor.visible=wing.visible=true;
    const blend=T.MathUtils.smootherstep(time,6,10);
    const phase=clock-6;
    dog.root.visible=time<10;
    swimmer.root.visible=!dog.root.visible;
    if(swimmer.root.visible){
      swimmer.pose(time-6,reach,phase-(path?.strokeDelay ?? 0),path?.land,path);
      swimmer.flight(path?.conversion ?? 0,path?.manual?.wave);
      return;
    }
    for(const {source,rest} of pairs) source.forEach((joint,i)=>{
      joint.position.copy(rest[i].position);
      joint.rotation.copy(rest[i].rotation); joint.scale.setScalar(1);
    });
    dog.pose(time,reach,clock,blend,path);
    crest(blend,phase*Math.PI,dog.hull.position.y);
    if(time>6) swimmer.pose(4,reach,phase,0,null);
    const fins=T.MathUtils.smootherstep(time,7.6,9.6);
    for(const {source,target,shells} of pairs){
      for(const {mesh,original,scale} of shells){
        if(original){
          mesh.visible=fins>0;
          mesh.position.copy(original.position);
          mesh.quaternion.copy(original.quaternion);
          mesh.scale.copy(original.scale).multiplyScalar(fins);
        }else{
          mesh.visible=fins<1;
          mesh.scale.copy(scale).multiplyScalar(1-fins);
        }
      }
      if(time<=6) continue;
      for(let i=0;i<3;i++){
        source[i].quaternion.slerp(target[i].quaternion,blend);
        source[i].position.lerp(target[i].position,blend);
        source[i].scale.lerp(target[i].scale,blend);
      }
    }
  }
  return {root,pose};
}
