import * as T from '../vendor/three.module.js'

const down=new T.Vector3(0,-1,0)
const rotation=new T.Quaternion(),turn=new T.Quaternion(),angles=new T.Euler()
const upper=new T.Matrix4(),lower=new T.Matrix4(),wrist=new T.Matrix4()
const joint=new T.Vector3(),elbow=new T.Vector3(),hand=new T.Vector3()
const direction=new T.Vector3(),aim=new T.Vector3(),outward=new T.Vector3()
const chestInverse=new T.Matrix4()
const palm=new T.Quaternion(),headTurn=new T.Quaternion()
const unit=new T.Vector3(1,1,1),twist=new T.Quaternion()
const ease=T.MathUtils.smoothstep

// Taper both ends of a gesture so the pose can be sampled at any playback
// time without accumulating state or depending on the last rendered frame.
function gesture(t,start,hold,speed){
  return ease(t,start,start+speed)*(1-ease(t,start+speed+hold,start+2*speed+hold))
}

// Express the other person's eye position in this figure's rest frame.
// A shared clock keeps the two responses in sequence when scrubbing.
export function pairGlance(a,b,start){
  for(const [actor,other] of [[a,b],[b,a]]){
    const eye=new T.Vector3(0,1.606,0).applyMatrix4(other.body)
      .applyMatrix4(actor.body.clone().invert())
    actor.exchange={start,reply:actor===b,
      turn:T.MathUtils.clamp(Math.atan2(eye.x,eye.z),-1.16,1.16),
      tilt:T.MathUtils.clamp(Math.atan2(1.606-eye.y,Math.hypot(eye.x,eye.z)),-.24,.24)}
  }
}

// Build an individual, seekable performance once. A separate random
// stream keeps changes here independent of crowd placement and wardrobe.
function performanceFor({phase,style,march,longScene}){
  let seed=(Math.floor(phase*1e7)^Math.imul(style+1,0x9e3779b1))>>>0
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const onset=.23+rand()*4.78,hold=.66+rand()*1.51,speed=.42+.27*rand()
  const after=onset+hold+2*speed+.36
  const second=after+rand()*(10.46-after)
  const blinks=[]
  for(let at=.15+rand()*3;at<12;at+=1.73+rand()*2.51){
    blinks.push(at)
    if(rand()<.11)blinks.push(at+.29+rand()*.1)
  }
  const timing={onset,hold,speed,second,blinks,shift:.24+.11*rand(),
    rate:1.23+.83*rand(),depth:.65+rand()*.47,turn:.34+rand()*.33,
    pause:.22+rand()*.51,tilt:(rand()-.5)*.19}
  // Append new cues after drawing the original performance parameters.
  // Re-seeding those at the chapter boundary would change the first shot.
  for(let at=Math.max(12.18,blinks.at(-1)+1.73+rand()*2.51);at<(march || longScene?164:24);at+=1.73+rand()*2.51)
    blinks.push(at)
  return timing
}
// After step eight one boot is planted and the other moves between
// alternate footholds. Sample their midpoint without reading the other
// actor's current transform, which may still belong to a previous frame.
function eastOfWall({delay,duration,stones,steps},seconds){
  const phase=T.MathUtils.clamp((seconds-delay)/duration,8,steps+1)
  const k=Math.floor(phase)
  const at=i=>stones[Math.min(i,steps)].z
  return .5*(at(k)+T.MathUtils.lerp(at(k-1),at(k+1),ease(phase-k,0,1)))
}

// Pick the closest reports in an adjacent rank. Cache a small set of
// cues in local scene time so rewinding and frame skips reproduce them.
export function nearbyReports(actor,shots){
  const m=actor.rest.elements
  const cues=[]
  for(const shot of shots){
    if(shot.weapon===actor.weapon[0]?.index)continue
    const dx=shot.point.x-m[12],dz=shot.point.z-m[14]
    const range=Math.hypot(dx,dz,shot.point.y-m[13]-1.48*actor.scale)
    if(range>6.5)continue
    const side=Math.sign(dx*m[0]+dz*m[2])
    const delay=.066+.046*(.5+.5*Math.sin(3*actor.phase+shot.time))
    const onset=shot.time+range/343+delay
    const strength=(1-.65*ease(range,1,6.5))*(.86+.14*Math.cos(5*actor.phase+shot.time))
    cues.push({onset,side,range,strength})
  }
  const selected=[]
  for(const cue of cues.sort((a,b)=>a.range-b.range)){
    if(selected.every(other=>Math.abs(cue.onset-other.onset)>1.45))selected.push(cue)
    if(selected.length===2)break
  }
  return selected
}

function respond(pose,seconds,cues){
  for(const {onset,side,strength} of cues){
    const t=seconds-onset
    if(t<0 || t>1.42)continue
    // Reflex first. The eyes then lead a short turn toward the sound.
    // Attenuate the response as the rifle rises, preserving the authored
    // muzzle position and both hands at the instant of discharge.
    const free=1-ease(pose.raise??0,.12,.89)
    const recoil=strength*gesture(t,0,.061,.095)*free
    const wince=strength*gesture(t,0,.18,.14)
    const head=gesture(t,.24,.32,.41)
    const eyes=gesture(t,.15,.3,.28)
    const turn=side*strength*free
    pose.blink=Math.max(pose.blink,gesture(t,0,.048,.062)*Math.min(1,1.45*strength))
    pose.squint+=.48*wince*(.46+.54*free)
    pose.brow-=.49*wince
    pose.jaw*=1-.77*wince
    pose.pitch+=.115*recoil
    pose.lean+=side*.068*recoil
    pose.eyeX+=turn*.0047*(eyes-.68*head)
    pose.yaw+=turn*.29*head
  }
}

export function attention(actor,seconds){
  const {phase,style}=actor
  const timing=actor.timing??=performanceFor(actor)
  const {onset,hold,speed,second,shift,pause,rate,depth}=timing
  const gazeTime=actor.march || actor.longScene?seconds%(13+.31*phase):seconds>=13?seconds-13:seconds
  const look=gesture(gazeTime,onset,hold,speed)
  const glance=gesture(gazeTime,second,pause,shift)
  let blink=0
  for(const at of timing.blinks){
    const t=seconds-at
    if(t>=0 && t<.21)blink=ease(t,0,.064)*(1-ease(t,.091,.21))
  }
  const cycle=seconds*rate+phase+.18*Math.sin(.93*seconds+phase)
  const breath=depth*(.86*Math.sin(cycle)-.14*Math.sin(2*cycle))
  // A brief eye movement leads each head turn and relaxes as it catches up.
  const lead=gesture(gazeTime+.14,onset,hold,speed)-look
  const glanceLead=gesture(gazeTime+.11,second,pause,shift)-glance
  const pose={
    blink,breath,
    brow:.66*look-.42*glance-.23*blink+.12*Math.sin(seconds*1.7+phase),
    squint:.52*look+.39*glance+.34*blink,
    jaw:(.5+.44*breath)*(.5+.32*look)+.13*glance,
    eyeX:(style%2?1:-1)*(.006*lead-.004*glanceLead)+.00053*Math.sin(seconds*2.2+phase),
    eyeY:-.0013*glance-.00051*Math.sin(seconds*1.44+phase),
    yaw:(style%2?1:-1)*(timing.turn*look-.31*glance)+.079*Math.sin(phase+seconds*.79),
    pitch:.031*Math.sin(1.27*seconds+phase)+.14*glance+(style===2?.16:timing.tilt)*look,
    lean:.019*Math.sin(seconds*.91+phase)+.041*look*(style%2?1:-1),
    adjust:actor.packed && style!==0?gesture(seconds,.76+phase*.98,.64+phase*.27,.68):0,
    rest:style===0 || style===2?gesture(seconds,phase*.92,2.3+.3*phase,1.15):0
  }
  if(actor.reactions){
    pose.brace=0
    for(const {onset,strength,side,recovery} of actor.reactions){
      const t=seconds-onset
      if(t<0 || t>recovery+1)continue
      // Eyes close first, then the knees give way. Lift the head before
      // straightening and glance toward the disturbance during recovery.
      const recoil=strength*ease(t,0,.23)*(1-ease(t,.37,.37+recovery))
      pose.brace=Math.max(pose.brace,recoil)
      pose.blink=Math.max(pose.blink,gesture(t,0,.056,.07))
      pose.pitch+=.26*recoil*(1-ease(t,.27,.62))
      pose.lean+=side*.085*recoil
      pose.yaw=T.MathUtils.lerp(pose.yaw,-side*.48,strength*gesture(t,.35,recovery*.48,.31))
      pose.adjust*=1-recoil
      pose.rest*=1-recoil
    }
  }
  if(actor.volley!==undefined){
    const t=seconds-actor.volley
    pose.raise=gesture(t,-2.4,1.86,1.34)
    pose.kick=ease(t,0,.076)*(1-ease(t,.08,.49))
    pose.yaw*=1-.94*pose.raise
    pose.pitch=pose.pitch*(1-pose.raise)+.088*pose.raise-.063*pose.kick
    pose.blink=Math.max(pose.blink,gesture(t,.018,.053,.068))
    pose.squint+=.24*pose.raise
    pose.brace=-.84*actor.bend*pose.raise/.18+.22*pose.kick
  }
  if(actor.summit){
    // Each defender looks over cover at a different point in the scene.
    // Shooters straighten during the lift, then settle behind the rocks.
    const peek=actor.volley===undefined?
      gesture(seconds,phase*1.76-.8,.96+.21*phase,.91+.09*phase):pose.raise
    const low=(1-peek)*(.5+.48*Math.sin(phase*3.7+actor.z))
    const dip=(.39-actor.bend)*low
    pose.brace=(pose.brace??0)+dip/.18
    pose.tuck=ease(actor.bend+.18*pose.brace,.04,.39)
    pose.pitch-=.082*pose.tuck
  }
  if(actor.shot!==undefined){
    // Arrive before the report. Keep the gaze settled while the palms
    // are in contact, then let the head lead the release.
    const t=seconds-actor.shot
    const lift=.58+.22*timing.depth
    const ready=.14+.54*timing.shift+.14*Math.sin(phase)
    pose.cover=gesture(t,-ready-lift,ready+.24+.38*timing.pause,lift)
    pose.yaw*=1-.79*pose.cover
    pose.pitch+=(.078+.055*timing.depth)*pose.cover
    pose.squint+=.4*pose.cover
    pose.brace=Math.max(pose.brace??0,(.16+.17*timing.depth)*pose.cover)
    pose.rest=0
  }
  if(actor.crossing){
    // A few people glance back at different times. Keep the arms free
    // during the brisk crossing instead of settling hands at the waist.
    const check=phase>3.6?gesture(seconds,1.5+(phase-3.6)*3,.37,.58):0
    const side=style%2?1:-1
    pose.yaw=T.MathUtils.lerp(pose.yaw,side*1.12,check)
    pose.pitch+=.066
    pose.lean+=.025*side*check
    pose.rest=0
    pose.adjust=0
  }
  if(actor.stones){
    const local=seconds-actor.poseOffset
    const step=(local-actor.delay)/actor.duration
    // Look down before stepping off, then absorb the landing. Transfer
    // the weight from the first boot to the second before looking up.
    const check=gesture(step,5.34,1.16,.8)
    const land=gesture(step,7.35,.12,.41)
    const clear=ease(step,7.5,9.3)
    pose.pitch+=.38*check+.09*land
    pose.lean+=.081*land
    pose.incline=.17*land+.096*clear
    pose.rest*=1-ease(step,2,3)
    pose.adjust*=1-ease(step,2,3)
    if(actor.regroup){
      const {start,side,lead,partner}=actor.regroup
      const elapsed=local-start-(lead?0:.46)
      const glance=t=>gesture(t,0,.87,.56)
      const face=glance(elapsed)
      const dz=eastOfWall(partner,local)-eastOfWall(actor,local)
      const bearing=T.MathUtils.clamp(Math.atan2(partner.x-actor.x,dz),-1.95,1.95)
      const turn=.38*bearing*glance(elapsed-.15)
      pose.twist=turn
      pose.yaw=pose.yaw*(1-face)+(bearing*face-turn)/1.18
      pose.eyeX+=side*.005*(glance(elapsed+.13)-face)
      if(lead){
        pose.signalSide=side
        pose.signal=gesture(elapsed,.29,.42,.53)
        pose.open=gesture(elapsed,.49,.37,.42)
        pose.beat=gesture(elapsed,.74,.055,.23)
      }else pose.pitch+=.18*gesture(elapsed,.65,.04,.24)
    }else{
      const scan=gesture(step,9.45+phase*.51,2.1,1.5)
      pose.yaw+=scan*(actor.wallPassage<4?-.79:.79)
      pose.gather=clear*(.53+.28*Math.sin(phase))
    }
  }
  if(actor.coverAt!==undefined){
    const t=seconds-actor.coverAt
    const waiting=actor.riseAt===undefined?1:1-ease(seconds,actor.riseAt,11.94)
    const down=ease(t,0,.7+.06*phase)*waiting
    const glance=gesture(t,1.45+.34*phase,.52+.13*phase,.69)
      +gesture(t,8.1+.47*phase,.97,.76)
    const weight=pose.coverWeight=down*(1-.66*glance)
    pose.incline=weight*(.31+.34*actor.coverDepth)
    pose.yaw=pose.yaw*(1-.72*down)+actor.watchSide*(.16*weight+.53*glance*waiting)
    pose.pitch=pose.pitch*(1-.61*down)-.058*weight
    pose.lean+=.063*actor.watchSide*weight
    pose.rest*=1-down
    pose.adjust*=1-down
    pose.gather=down
  }
  if(actor.exchange){
    const {start,reply,turn,tilt}=actor.exchange
    const time=seconds-start-(reply?.39:0)
    const facing=gesture(time,0,2.05,.72)
    const nod=gesture(time,reply?1.42:.94,.045,.23)
    const lead=gesture(time+.14,0,2.05,.72)-facing
    pose.yaw=T.MathUtils.lerp(pose.yaw,turn/1.18-.036*Math.sin((seconds+phase)*.71),facing)
    pose.pitch=T.MathUtils.lerp(pose.pitch,tilt,facing)+nod*(reply?.158:.087)
    pose.eyeX=T.MathUtils.lerp(pose.eyeX,0,facing)+lead*.006*Math.sign(turn)
    pose.brow+=.21*nod
    pose.lean*=1-.62*facing
    // Let the eyes and head lead. Turn the rib cage a moment later,
    // subtracting the same angle at the neck to keep eye contact.
    const follow=gesture(time,.24,1.85,.84)
    pose.twist=turn*(.34*follow-.15*facing)
    pose.yaw-=pose.twist/1.18
    pose.lean-=.046*follow*Math.sign(turn)
    pose.incline=(reply?.038:.068)*follow+.032*nod
    pose.pitch-=pose.incline*.28
    if(!reply && !actor.held && !actor.carrying && !actor.dress && !actor.handler){
      const side=Math.sign(turn)
      // Free the nearer hand before raising it. The palm opens a beat
      // after the elbow starts moving, then relaxes during the answer.
      const free=gesture(time,.02,1.86,.59)
      pose.rest*=1-free
      if(side<0)pose.adjust*=1-free
      pose.signalSide=side
      pose.signal=gesture(time,.48,.52,.69)
      pose.open=gesture(time,.70,.42,.55)
      pose.beat=gesture(time,1.09,.06,.23)
    }
  }
  if(actor.nearby)respond(pose,seconds,actor.nearby)
  return pose
}

const weapon=new T.Matrix4(),contact=new T.Vector3(),grasp=new T.Quaternion()
const rightTurn=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI)
export function carryFrame(actor,seconds,{raise=0,kick=0}){
  // One rigid frame drives the weapon and both wrist targets. The load
  // shifts across the body with weight transfer, independently of playback.
  const phase=actor.phaseStep??0
  const sway=actor.walking?Math.sin(Math.PI*phase):0
  const rise=.024*Math.sin(seconds*1.6+actor.phase)+.018*sway
  angles.set(.12+.09*Math.cos(actor.phase),.06*sway,-.95+.17*Math.sin(actor.phase)+.045*sway)
  grasp.setFromEuler(angles)
  aim.set(.004,1.186+rise,.34)
  if(raise){
    turn.setFromEuler(angles.set(1.46+.014*Math.sin(actor.phase)-.085*kick,0,-.17))
    grasp.slerp(turn,raise)
    aim.lerp(contact.set(-.046,1.392+.014*kick,.566-.043*kick),raise)
  }
  return weapon.compose(aim,grasp,unit)
}

export function arms(actor,chest,seconds,look,pose,head){
  let {adjust,rest,cover=0,raise=0}=look
  if(actor.held){
    carryFrame(actor,seconds,look)
    pose(actor.weapon,wrist.multiplyMatrices(chest,weapon))
    adjust=rest=0
  }
  const t=seconds+actor.phase
  const step=actor.phaseStep
  const marching=actor.march || actor.approach
  const moving=marching?T.MathUtils.smoothstep(Math.min(step,actor.steps+1-step),0,1):1
  for(const side of [-1,1]){
    const foot=actor.feet[side===1?1:0]
    const swing=foot?foot.forward*(1-(actor.pivotStep?.planted??0)):0
    const balance=actor.stones?gesture(actor.phaseStep,3.12,3.89,.84):0
    const lift=side===-1?adjust*(1-balance):0
    const settle=rest*(side===1?1:.83)*(1-balance)
    const signal=side===look.signalSide?look.signal:0
    joint.set(.212*side,1.396,0)
    // The wrist moves with a counter-swing or briefly draws up to the
    // shoulder strap. Solve the two segments before placing the sleeve.
    hand.set(side*(.252+.023*Math.sin(t*.89)+.015*lift),
      .862+.038*Math.cos(actor.phase)+.012*Math.sin(2*t),
      .043+.032*Math.cos(actor.phase*3)-.95*swing)
    if(marching && !actor.stones && !actor.held && !actor.pivotStep){
      // The wrist trails the leg reversal. Rotate about the shoulder
      // instead of stretching the elbow as the planted boot falls behind.
      // Fade at both ends so a halt returns to the exact resting pose.
      const lag=.29+.1*Math.sin(actor.phase*2+side)
      const amplitude=(actor.packed?.36:.41)+.062*Math.cos(actor.phase*3+side*.42)
      const angle=-side*amplitude*moving*Math.cos(Math.PI*step-lag)
      const y=joint.y-hand.y,z=.043+.032*Math.cos(actor.phase*3)
      const c=Math.cos(angle),s=Math.sin(angle)
      hand.y=joint.y-y*c+z*s
      hand.z=z*c+y*s
      hand.x+=side*.018*s*s
    }
    if(actor.climb){
      // Bend the elbows and open the arms for balance on steep ground.
      const effort=actor.climb*(.84+.16*moving*Math.sin(step*Math.PI+side))
      hand.x+=side*.51*effort
      hand.y+=effort
      hand.z+=.77*effort
    }
    if(look.gather)hand.lerp(aim.set(side*.254,1.06+.055*side,.24),look.gather)
    if(balance)hand.lerp(aim.set(side*.529,1.13+.083*Math.cos(actor.phaseStep+side),.25-.45*swing),balance)
    hand.lerp(aim.set(-.244,1.265,.211),lift)
    hand.lerp(aim.set(.066*side,.995,.205+(side===1?.024:0)),settle)
    if(signal){
      const reach=.299+.041*look.beat
      hand.lerp(aim.set(side*(.252+.058*look.beat),1.153+.056*look.beat,reach),signal)
      hand.z+=.055*Math.sin(signal*Math.PI)
    }
    if(actor.dress) hand.set(side*.334,.883+.017*Math.sin(t),.097-.61*swing)
    if(actor.carrying && side>0) hand.set(.577,.983,.206-.13*swing)
    if(actor.offer && actor.lift){
      // Invert the chest frame before solving the two arm segments.
      // Cancel the closed hand's grip offset at the end of the reach.
      contact.copy(side>0?actor.offer.grip:actor.offer.support)
      // Draw the pail back along the muzzle’s arc as the head lowers.
      const reach=1-ease(seconds,9.95,10.55)
      contact.x-=.015*reach
      contact.z+=.06*reach
      contact.applyMatrix4(chestInverse.copy(chest).invert())
      if(side>0){
        turn.setFromEuler(angles.set(-.04,0,.49))
        contact.sub(aim.set(-.03,-.075,0).multiplyScalar(.9).applyQuaternion(turn))
      }
      hand.lerp(contact,side>0?actor.lift:ease(actor.lift,0,.96))
    }
    if(actor.standard && side>0)hand.set(.269,1.235+.014*Math.sin(t*1.5),.238)
    if(actor.handler && side>0) hand.set(.464,1.32+.026*Math.sin(4*t),.343)
    if(actor.held){
      // The closed grip wraps around local Z, 81 mm below its wrist.
      // Its mesh is stamped at 90 percent scale in the figure rig.
      turn.setFromEuler(angles.set(-Math.PI/2,0,0))
      turn.premultiply(grasp)
      if(side<0)turn.multiply(rightTurn)
      contact.set(0,side<0?-.213:.232-.35*raise,side<0?.006:0).applyMatrix4(weapon)
      hand.copy(contact).sub(aim.set(-.031,-.081,0).multiplyScalar(.9).applyQuaternion(turn))
    }
    if(cover){
      // Solve the wrist from the palm center in the moving head frame.
      // Local -Y runs along the fingers, local +Z toward the thumb.
      headTurn.setFromRotationMatrix(head)
      palm.setFromEuler(angles.set(2.78,0,side*.1)).premultiply(headTurn)
      const ear=aim.set(side*(.079*actor.headWidth+.021),1.585,-.016).applyMatrix4(head)
      hand.lerp(ear.sub(direction.set(0,-.066,0).applyQuaternion(palm)),cover)
    }
    direction.subVectors(hand,joint)
    const distance=Math.min(.599,direction.length())
    direction.normalize()
    hand.copy(joint).addScaledVector(direction,distance)
    const a=.306,b=.295
    const along=(a*a-b*b+distance*distance)/(2*distance)
    const reach=Math.sqrt(Math.max(0,a*a-along*along))
    outward.set(side*(.215+1.08*lift*lift),-.5-1.1*lift,-1+1.84*lift)
    if(cover)outward.lerp(aim.set(side*.74,-.61,.48),cover)
    outward.addScaledVector(direction,-outward.dot(direction)).normalize()
    elbow.copy(joint).addScaledVector(direction,along).addScaledVector(outward,reach)
    rotation.setFromUnitVectors(down,aim.subVectors(elbow,joint).normalize())
    upper.compose(joint,rotation,unit).premultiply(chest)
    rotation.setFromUnitVectors(down,aim.subVectors(hand,elbow).normalize())
    lower.compose(elbow,rotation,unit).premultiply(chest)
    // Let a free palm face the thigh. Thumb points ahead, turning
    // slightly inward on the return swing. Preserve the strap reach.
    const loose=marching && !actor.held && !actor.pivotStep?(1-lift)*(1-settle)*(1-signal)*(1-cover):0
    const trail=loose?moving*Math.sin(Math.PI*step-.35):0
    angles.set(-.11-.49*lift+loose*(.16+.072*side*trail),
      side*(.36-.43*loose)+.065*loose*trail,side*(.1-.084*loose))
    rotation.multiply(turn.setFromEuler(angles))
    // A loose wrist hangs below the elbow, even at peak forward reach.
    if(loose)rotation.slerp(turn.setFromEuler(angles.set(0,-side*.08,0)),.28*loose)
    // Bring the fingertips back toward the coat as the hand comes up.
    const curl=aim.set(.62,.64,-.248).normalize()
    turn.setFromUnitVectors(down,curl)
    turn.multiply(twist.setFromAxisAngle(down,3.79))
    if(lift){
      // Pass through a forward-facing hand before turning the palm in.
      // This keeps opposing orientations from switching arcs mid-stride.
      twist.setFromEuler(angles.set(-1.49,-.28,-.16))
      rotation.slerp(twist,ease(lift,0,.68))
      rotation.slerp(turn,ease(lift,.25,1))
    }
    turn.setFromUnitVectors(down,aim.set(-side,-.26,.04).normalize())
    rotation.slerp(turn,settle)
    if(signal){
      // Forearm supination follows the lift. Keep the wrist neutral
      // through the middle of the arc and uncurl only near the top.
      turn.setFromEuler(angles.set(-1.74-.17*look.beat,side*.17,-side*.23))
      turn.multiply(twist.setFromAxisAngle(down,side*1.08))
      rotation.slerp(turn,ease(signal,.14,1))
    }
    if(actor.offer && side<0 && actor.lift)
      rotation.slerp(turn.setFromEuler(angles.set(-.33,-.35,.32)),actor.lift)
    if(actor.carrying && side>0) rotation.setFromEuler(angles.set(-.04,0,.49))
    if(actor.standard && side>0)rotation.setFromEuler(angles.set(-Math.PI/2,0,0))
    if(actor.handler && side>0) rotation.setFromEuler(angles.set(-1.2,.25,.39))
    if(actor.held){
      rotation.setFromEuler(angles.set(-Math.PI/2,0,0)).premultiply(grasp)
      if(side<0)rotation.multiply(rightTurn)
    }
    if(cover){
      // Guide the fingertips forward before folding the wrist up. A
      // single shortest-path interpolation can flip across 180 degrees.
      turn.setFromEuler(angles.set(-1.52,0,side*.18))
      rotation.slerp(turn,ease(cover,0,.55))
      rotation.slerp(palm,ease(cover,.36,1))
    }
    wrist.compose(hand,rotation,unit).premultiply(chest)
    pose(actor['upper'+side],upper)
    pose(actor['lower'+side],lower)
    pose(actor['hand'+side],wrist)
  }
}
