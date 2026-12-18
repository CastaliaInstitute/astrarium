// Phase counts alternating steps. A planted foot stays at one world coordinate
// until the other has landed, including during the initial and final half steps.
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v))
const upper=.405,lower=.395,ankle=.12
// Sample the two edges and the ends of the sole in the route frame.
// The ankle sits above a tilted plane, so its vertical clearance grows
// with the slope. Resolve triangle boundaries against the contact points.
const soleEdge=[[0,-.097],[-.046,-.079],[.046,-.079],[-.06,.01],[.06,.01],
  [-.065,.114],[.065,.114],[-.047,.174],[.047,.174],[0,.197]]
function uphillContact(foot,actor,ground){
  const {x,z,side}=foot
  if(foot.anchorZ===z)return
  const {width,scale}=actor
  const along=(ground(x,z+.175)-ground(x,z-.085))/.26
  const across=(ground(x+.061,z+.04)-ground(x-.061,z+.04))/.122
  const bank=foot.soleBank=Math.atan(across*width/scale)
  const c=Math.cos(bank),s=Math.sin(bank)
  const pitch=foot.solePitch=-Math.atan(along*c/scale)
  const u=Math.cos(pitch),v=Math.sin(pitch)
  const a=Math.cos(.1),b=side*Math.sin(.1)
  let contact=-Infinity
  for(const [lateral,length] of soleEdge){
    const px=a*lateral+b*length,pz=a*length-b*lateral
    const y=-ankle*u-pz*v
    const sx=x+width*(c*px-s*y),sz=z-ankle*v+u*pz
    contact=Math.max(contact,ground(sx,sz)-scale*(s*px+c*y))
  }
  foot.contact=contact
  foot.anchorZ=z
}

export function sampleStride(actor,seconds,ground,coverWeight=0){
  if(actor.stones)return crossStones(actor,seconds,ground)
  if(actor.pivotStep){
    if(seconds<=actor.delay)return turnAway(actor,seconds,ground)
    actor.turnTime=seconds
    actor.pivotStep.planted=0
    actor.body.makeScale(actor.pivotStep.width,actor.scale,1)
    for(const foot of actor.feet){
      foot.x=actor.x+foot.side*.106*actor.pivotStep.width
      foot.bank=0
    }
  }
  const duration=actor.duration
  const steps=actor.steps
  const phase=clamp((seconds-actor.delay)/duration,0,steps+1)
  const step=Math.floor(phase)
  // Both soles bear weight briefly as the load passes across the hips.
  // Centre this overlap on the timing cue used for each footfall.
  const rest=actor.climb?.075:actor.doubleSupport??0
  const u=rest?clamp((phase-step-rest)/(1-2*rest),0,1):phase-step
  let progress=clamp(phase-.5,0,steps)
  // Ease into and out of the first and last transfers without moving
  // either foothold or changing the time of a landing.
  if(rest){
    if(phase<1)progress=.5*phase*phase
    if(phase>steps)progress=steps-.5*(steps+1-phase)**2
  }
  const distance=progress*actor.length
  const z=actor.z+distance
  const hipHeight=.92*actor.scale
  if(actor.climb){
    // Blend the overall grade with a sliding sample centred just ahead
    // of the hips. Avoid snapping at a terrain triangle boundary.
    const slope=(ground(actor.x,z+1.1)-ground(actor.x,z-.65))/1.75
    actor.gradeLean=.35*actor.climb+.65*clamp(.6*slope,.05,.24)
  }
  const shift=actor.climb?Math.min(actor.swayLimit?.(distance)??.04,.034+.006*Math.cos(actor.phase))*Math.sin(Math.PI*phase)*
    clamp(Math.min(phase,steps+1-phase),0,1):0
  let y=ground(actor.x+shift,z)-.007
  for(const foot of actor.feet){
    const swing=foot.side===(step%2?1:-1)
    const pace=swing?step-1+2*u*u*(3-2*u):step
    const travel=clamp(pace,0,steps)*actor.length
    const forward=travel-distance
    const lift=swing && u<1?(.094+.18*(actor.climb??0))*Math.sin(Math.PI*u)**2:0
    const fz=actor.climb?actor.z+travel:z+forward
    foot.z=fz
    foot.forward=forward
    // Let the toe trail after lift-off and rise before heel strike.
    // Tie the angle to actual clearance, including scale, so neither
    // extremity cuts into the slope and planted poses remain unchanged.
    const flex=lift*(3.6+.34*Math.cos(actor.phase??0))*Math.cos(Math.PI*u)/actor.scale
    if(actor.climb){
      uphillContact(foot,actor,ground)
      foot.y=foot.contact+lift
      foot.pitch=foot.solePitch+flex
      foot.lateral=foot.x/actor.width-foot.side*.092-shift/actor.width
      const reach=Math.sqrt(Math.max(0,(upper+lower-.008)**2-forward**2-foot.lateral**2))
      y=Math.min(y,foot.y+reach*actor.scale-hipHeight)
      continue
    }
    const contact=ground(foot.x,fz)
    foot.y=contact+ankle*actor.scale+lift
    foot.groundY=contact
    foot.rise=ground(foot.x,fz+.12)-contact
    foot.pitch=flex-Math.atan2(foot.rise,.12)
    // Lower the pelvis enough for the shorter reach over sloping terrain.
    const reach=Math.sqrt(Math.max(0,(upper+lower-.004)**2-(forward/actor.scale)**2))
    y=Math.min(y,foot.y+reach*actor.scale-hipHeight)
  }
  if(coverWeight){
    // Shift the hips back as the knees bend, leaving both soles fixed.
    const drop=actor.coverDepth*coverWeight
    const back=drop*.48
    for(const foot of actor.feet)foot.forward+=back
    return solveLegs(actor,y-drop*actor.scale,z-back,phase,shift)
  }
  return solveLegs(actor,y,z,phase,shift)
}

// Turn in four weight transfers. Each boot advances only during its
// own swing, with the pelvis rotating continuously between both contacts.
function turnAway(actor,t,ground){
  const {x,z,body,scale,feet,pivotStep:turn}=actor
  const ease=u=>{const v=clamp(u,0,1);return v*v*(3-2*v)}
  actor.turnTime=t
  const phase=4*clamp((t-turn.start)/turn.duration,0,1)
  const yaw=turn.yaw*(1-phase/4)
  const c=Math.cos(yaw),s=Math.sin(yaw)
  body.makeRotationY(yaw)
  const e=body.elements
  e[0]*=turn.width
  e[2]*=turn.width
  e[5]=scale
  let y=ground(x,z)-.007
  for(const foot of feet){
    const first=foot.side===turn.handed
    const u=phase-(first?0:1)
    const a=ease(u),b=ease(u-2)
    const progress=(first?.375:.625)*a+(first?.625:.375)*b
    const angle=turn.yaw*(1-progress)
    const lift=.089*Math.sin(Math.PI*(a+b))**2
    const bx=foot.side*.092*1.15*turn.width
    const bz=-foot.side*turn.stance*.84*(1-a)
    foot.x=x+bx*Math.cos(angle)+bz*Math.sin(angle)
    foot.z=z-bx*Math.sin(angle)+bz*Math.cos(angle)
    foot.yaw=angle
    foot.release=a
    const base=ground(foot.x,foot.z)
    foot.y=base+ankle*scale+lift
    foot.pitch=-Math.atan2(ground(foot.x+.12*Math.sin(angle),foot.z+.12*Math.cos(angle))-base,.12)
    foot.forward=s*(foot.x-x)+c*(foot.z-z)
    foot.lateral=(c*(foot.x-x)-s*(foot.z-z))/turn.width-foot.side*.092
    const reach=Math.sqrt(Math.max(0,(upper+lower-.004)**2-(foot.forward/scale)**2-foot.lateral**2))
    y=Math.min(y,foot.y+(reach-.92)*scale)
  }
  // Release the planted weight shift gradually while the first foot turns.
  turn.planted=1-ease(phase/2)
  const sway=turn.sway*turn.planted
  for(const foot of feet)foot.forward-=sway
  y+=(turn.height-y)*turn.planted
  return solveLegs(actor,y-scale*.037*Math.sin(Math.PI*phase/4)**2,z+c*sway,0,s*sway)
}

function solveLegs(actor,y,z,phase,shift=0){
  const hipHeight=.92*actor.scale
  actor.body.setPosition(actor.x+shift,y,z)
  for(const foot of actor.feet){
    let drop=(y+hipHeight-foot.y)/actor.scale
    if(actor.climb || actor.pivotStep && phase===0){
      foot.bank=Math.atan2(foot.lateral,drop)
      drop=Math.hypot(foot.lateral,drop)
    }
    const dz=actor.climb || actor.stones?foot.forward:foot.forward/actor.scale
    const length=clamp(Math.hypot(drop,dz),.01,upper+lower)
    const cosHip=(upper**2+length**2-lower**2)/(2*upper*length)
    const cosKnee=(length**2-upper**2-lower**2)/(2*upper*lower)
    foot.hip=-Math.atan2(dz,drop)-Math.acos(clamp(cosHip,-1,1))
    foot.knee=Math.acos(clamp(cosKnee,-1,1))
    foot.ankle=foot.pitch-foot.hip-foot.knee
  }
  return phase
}

// Fixed footholds on either side of the crest and two on the stonework.
// Lift before moving forward on ascent, then reverse that order on descent.
function crossStones(actor,seconds,ground){
  const phase=clamp((seconds-actor.delay)/actor.duration,0,actor.steps+1)
  const k=Math.floor(phase),u=phase-k
  const ease=t=>{const v=clamp(t,0,1);return v*v*(3-2*v)}
  const step=n=>actor.stones[clamp(n,0,actor.steps)]
  const a=step(k-1),b=step(k),c=step(k+1)
  const rise=k===4 || k===5,fall=k===6 || k===7
  // The trailing boot leaves the ground before the leading one reaches
  // the crest. Overlap the swings so the pelvis can clear the high step.
  for(const foot of actor.feet){
    const lead=foot.side<0
    if(rise || fall){
      const from=(rise?3:5)+(lead?0:1)
      const p=step(from),q=step(from+2)
      const t=phase-(rise?4:6)-(lead?0:.37)
      const along=rise?ease((t-.53)/.83):ease(t/.84)
      const up=rise?ease(t/.88):ease((t-.56)/.9)
      foot.z=p.z+(q.z-p.z)*along
      foot.y=p.y+(q.y-p.y)*up+.17*Math.sin(Math.PI*clamp(t/1.42,0,1))**2
    }else{
      const swing=foot.side===(k%2?1:-1)
      const p=swing?a:b,q=swing?c:b
      foot.z=p.z+(q.z-p.z)*ease(u)
      foot.y=p.y+(q.y-p.y)*ease(u)+(swing && k<=actor.steps?.094*Math.sin(Math.PI*u)**2:0)
    }
    // The first step starts with each boot on its own side of the slope.
    if(k<2){
      const blend=ease(phase-(foot.side<0?0:1))
      foot.y+=(ground(foot.x,step(0).z)-step(0).y)*(1-blend)
    }
    foot.y+=ankle*actor.scale
    // Match the individual shoe to its support plane before landing.
    // Keep the angle fixed until this foot leaves the crest.
    const local=phase-(lead?0:.37)
    const onStone=ease((local-4)/1.3)*(1-ease((local-6)/.84))
    foot.pitch=onStone*(step(lead?5:6).pitch??0)-(1-onStone)*Math.atan2(ground(foot.x,foot.z+.12)-ground(foot.x,foot.z),.12)
  }
  const z=(actor.feet[0].z+actor.feet[1].z)/2
  const transfer=ease(phase)
  let y=Infinity
  for(const foot of actor.feet){
    foot.forward=foot.z-z
    const reach=Math.sqrt(Math.max(0,(upper+lower-.004-.008*transfer)**2-foot.forward**2))
    y=Math.min(y,foot.y+(reach-.92)*actor.scale)
  }
  if(transfer<1){
    const approach=Math.min(y,ground(actor.x,z)-.007)
    y=approach+(y-approach)*transfer
  }
  const crouch=ease(phase-3)*(1-ease(phase-8))
  // Compress after the front sole touches down at phase 7.46.
  // Shorten the leg through the knee without moving the planted shoe.
  const impact=ease((phase-7.46)/.29)*(1-ease((phase-7.75)/.82))
  const drop=clamp(step(5).y-step(7).y,0,1)*.094*impact
  return solveLegs(actor,y-.057*crouch-drop,z,phase)
}

// Two crest contacts can fall inside one playback frame. Keep them
// separate and use the same overlap as the climbing pose above.
const wallSteps=[[4,1],[5.42,0],[5.79,1],[7.46,0],[7.83,1]]
export function wallContacts(actor,previous,emit){
  for(const [at,index] of wallSteps){
    if(actor.phaseStep+1e-10>=at && previous+1e-10<actor.delay+at*actor.duration)
      emit(actor.feet[index],actor,at>5 && at<6?actor.stones[5+index].support:null)
  }
}

// Return only a new landing. During stance the same foot stays on the
// ground for the whole step, so its sampled coordinates remain valid.
export function plantedFoot(actor,previous){
  // Treat equivalent floating-point representations of a landing as one
  // instant on both sides of the frame boundary.
  const tolerance=1e-10
  previous+=tolerance
  if(actor.pivotStep && previous<actor.delay){
    const {start,duration,handed}=actor.pivotStep
    for(let k=1;k<=4;k++){
      const at=start+duration*k/4
      if(previous<at && actor.turnTime+tolerance>=at)return actor.feet[(k%2?handed:-handed)>0?1:0]
    }
    return null
  }
  if(actor.stones && actor.phaseStep+tolerance>=4 && actor.phaseStep+tolerance<9){
    for(const [at,index] of wallSteps){
      if(actor.phaseStep+tolerance>=at && previous<actor.delay+at*actor.duration)return actor.feet[index]
    }
    return null
  }
  const k=Math.floor(actor.phaseStep+tolerance)
  if(k<1 || k>actor.steps || previous>=actor.delay+k*actor.duration)return null
  return actor.feet[k%2?0:1]
}

// Sample the same local time for leg motion and audible foot contacts.
// Taper the variation at both ends to keep the planned arrival time.
export function approachClock(actor,t){
  const span=actor.duration*(actor.steps+1)
  const u=clamp((t-actor.delay)/span,0,1)
  return t+.215*Math.sin(Math.PI*u)**2*Math.sin(1.38*t+actor.phase)
}

// Transfer weight over the planted leg. The shoulder above the advancing
// foot draws back. Both offsets vanish when the feet settle together.
export function shoulderMotion(actor,out){
  const step=actor.phaseStep
  const weight=clamp(Math.min(step,actor.steps+1-step),0,1)
  out.roll=-.044*Math.sin(Math.PI*step)*weight
  out.turn=.225*(actor.feet[1].forward-actor.feet[0].forward)*(1-(actor.pivotStep?.planted??0))
  out.pitch=(.07+.022*Math.cos(actor.phase))*weight
  if(actor.stones)out.pitch+=.31*Math.exp(-(((step-5)/1.13)**2))+.13*Math.exp(-(((step-7)/.91)**2))
  return out
}

// A standing figure shifts over two fixed boot positions. Solve in body
// space so yaw, stature and the grade under each ankle all survive seeking.
export function plantedStance(actor,seconds,brace=0,setback=0){
  const {phase,scale,feet,rest,body}=actor
  const shift=Math.sin(phase+seconds*(.68+.06*phase))
  let bend=actor.bend+.18*brace+.021*shift+.014*Math.sin(.47*seconds+phase*2)
  const sway=.038*shift-setback
  // On a cross-slope, lower the hips just enough for the downhill
  // ankle to stay within reach at the extremes of the weight shift.
  for(const foot of feet){
    const dz=foot.restZ-sway
    const reach=Math.sqrt(Math.max(0,(upper+lower-.003)**2-dz**2))
    bend=Math.max(bend,upper+lower-foot.grade/scale-reach)
  }
  body.copy(rest)
  const e=body.elements
  e[12]+=sway*e[8]
  e[13]-=bend*scale
  e[14]+=sway*e[10]
  for(const foot of feet){
    const dz=foot.restZ-sway
    const drop=upper+lower-bend-foot.grade/scale
    const span=clamp(Math.hypot(drop,dz),.01,upper+lower)
    const cosine=(upper*upper+span*span-lower*lower)/(2*upper*span)
    foot.hip=-Math.atan2(dz,drop)-Math.acos(clamp(cosine,-1,1))
    foot.knee=Math.acos(clamp((span*span-upper*upper-lower*lower)/(2*upper*lower),-1,1))
  }
  return .062+.68*bend-.16*sway
}
