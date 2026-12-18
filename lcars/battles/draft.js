// A four-beat walk in local metres. Every position is a function of time,
// so scrubbing or replaying cannot accumulate wheel or hoof drift.
import * as T from '../vendor/three.module.js'
import {ridgeGuns,westernGuns} from './chronology.js'
export const period=1.36
const stride=1.42,stance=.62
export const travel=t=>t*stride/period
export const legs=[]
for(const front of [true,false]) for(const side of [-1,1]){
  const shift=side*(front?.074:-.087)
  const hoof=(front?.57:-.736)+shift+.05
  const ankle=hoof-.044-.122*shift
  const hip=front?.536:-.65,knee=front?.55:-.736
  legs.push({front,side,hoof,ankle,hip,knee,x:.182*side,
    phase:(front?.25:0)+(side>0?.5:0),
    upper:Math.hypot(.62,knee-hip),lower:Math.hypot(.448,ankle-knee)})
}

export function hoofPath(leg,t){
  const cycle=t/period+leg.phase
  const fraction=cycle-Math.floor(cycle)
  const swing=Math.max(0,(fraction-stance)/(1-stance))
  const landing=Math.floor(cycle)-leg.phase+stance/2
  // Let the hoof leave the ground before it swings forward.
  const u=T.MathUtils.clamp((swing-.08)/.84,0,1)
  // Fold the hoof toe-down as the leg lifts, then bring the toe up
  // before landing. Both pitch and angular velocity vanish at contact.
  const arc=Math.sin(Math.PI*swing)**2
  const pitch=arc*(leg.front?.49:.39)*Math.cos(Math.PI*(swing-.11))
  return {z:leg.hoof+stride*(landing+u*u*(3-2*u)),pitch,
    lift:(leg.front?.137:.116)*arc}
}

// The knee and hock flex in opposite directions. Bone origins are in the
// root frame, while their rotations are relative to the authored rest pose.
export function walk(bones,t,x,z,height,placement){
  const distance=travel(t)
  const cycle=2*Math.PI*t/period
  const base=height(x,z+distance)-.066+.013*Math.cos(2*cycle)
  placement.makeTranslation(x,base,z+distance)
  for(const [i,leg] of legs.entries()){
    const foot=hoofPath(leg,t)
    const a=x+leg.x,b=z+foot.z
    const ground=height(a,b)
    const pitch=foot.pitch-Math.atan2(height(a,b+.09)-height(a,b-.09),.18)
    const h=.122*Math.cos(pitch)-(leg.ankle-leg.hoof)*Math.sin(pitch)
    const f=.122*Math.sin(pitch)+(leg.ankle-leg.hoof)*Math.cos(pitch)
    const ankleY=ground+foot.lift-base+h,ankleZ=foot.z-distance+f
    const drop=1.19-ankleY,dz=ankleZ-leg.hip
    const reach=Math.hypot(drop,dz)
    const along=(leg.upper**2-leg.lower**2+reach**2)/(2*reach)
    const bend=(leg.front?1:-1)*Math.sqrt(Math.max(0,leg.upper**2-along**2))
    const kneeY=1.19+(-drop*along+dz*bend)/reach
    const kneeZ=leg.hip+(dz*along+drop*bend)/reach
    const [upper,lower,shoe]=bones[i]
    upper.position.set(leg.x,1.19,leg.hip)
    upper.rotation.x=Math.atan2(leg.hip-kneeZ,1.19-kneeY)-Math.atan2(leg.hip-leg.knee,.62)
    lower.position.set(leg.x,kneeY,kneeZ)
    lower.rotation.x=Math.atan2(kneeZ-ankleZ,kneeY-ankleY)-Math.atan2(leg.knee-leg.ankle,.448)
    shoe.position.set(leg.x,ankleY,ankleZ)
    shoe.rotation.x=pitch
  }
  return cycle
}

const body=new T.Matrix4(),rotation=new T.Matrix4(),hub=new T.Matrix4()
export const wheelRadius=.6
// Cross-sections run around the axle. Duplicate corners so the side
// faces stay flat and the narrow bevels catch light independently.
export function wagonRim(iron){
  const r=wheelRadius,outer=iron?r:r-.014,inner=iron?r-.014:r-.082
  const half=iron?.034:.032,bevel=iron?.002:.004
  const profile=[[-half,inner+bevel],[-half,outer-bevel],[-half+bevel,outer],
    [half-bevel,outer],[half,outer-bevel],[half,inner+bevel],
    [half-bevel,inner],[-half+bevel,inner]]
  const points=[],uv=[],normals=[],indices=[]
  const steps=iron?96:16
  for(let j=0;j<8;j++){
    const [x,a]=profile[j],[u,b]=profile[(j+1)%8]
    const length=Math.hypot(u-x,b-a),nx=(a-b)/length,nr=(u-x)/length
    for(let i=0;i<=steps;i++){
      const angle=iron?i*Math.PI*2/steps:.0015+i*(Math.PI/3-.003)/steps
      const c=Math.cos(angle),s=Math.sin(angle),k=points.length/3
      points.push(x,a*c,a*s,u,b*c,b*s)
      for(let v=0;v<2;v++){
        normals.push(nx,nr*c,nr*s)
        uv.push(angle*.57,v*length)
      }
      if(i)indices.push(k-2,k,k-1,k-1,k,k+1)
    }
  }
  if(!iron)for(const end of [0,1]){
    const angle=end?Math.PI/3-.0015:.0015,c=Math.cos(angle),s=Math.sin(angle)
    const start=points.length/3
    for(const [x,a] of profile){
      points.push(x,a*c,a*s)
      normals.push(0,end?-s:s,end?c:-c)
      uv.push(x,a)
    }
    for(let i=1;i<7;i++)indices.push(start,start+i+end,start+i+1-end)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  return g
}
function rutDepth(z){
  return .006*(.92+.08*Math.sin(z*57))
}
// A rear wheel settles into the depression left by the leading wheel.
export function wheelSink(x,z){
  if(!tracks.active.value)return 0
  let depth=0
  for(const m of tracks.wheels.value){
    if(Math.abs(x-m.x)>.001 || z>=m.z-.05)continue
    depth+=rutDepth(z)*T.MathUtils.smoothstep(z-m.y,0,.09)*T.MathUtils.smoothstep(m.z-z,.05,.16)
  }
  return depth
}
const axleFrame=new T.Matrix4()
export const carriageRadius=wheelRadius*1.13
// Both hubs share a rigid axle. Solve the contact spacing projected onto
// the map, then bank the assembly about the line through the tire contacts.
export function seatCarriage(rig,ground,pose){
  const {x,z,wheels,travel,trailDrop}=rig
  const east=z+travel,half=.77
  let span=half,cross=0,low,high
  for(let k=0;k<3;k++){
    low=ground(x-span,east)
    high=ground(x+span,east)
    cross=Math.atan2(high-low,2*span)
    span=half*Math.cos(cross)
  }
  const c=Math.cos(cross),s=Math.sin(cross)
  const center=x-carriageRadius*s,y=(low+high)*.5+carriageRadius*c
  axleFrame.makeRotationZ(cross).setPosition(center,y,east)
  for(const wheel of wheels){
    const side=wheel.u<x?-1:1
    wheel.contactX=x+side*span
    hub.makeTranslation(side*half,0,0).multiply(rotation.makeRotationX(travel/carriageRadius))
      .premultiply(axleFrame)
    pose(wheel.parts,hub)
  }
  // Pitch the trail about that axle. Its end follows an arc as the
  // ground rises, so sample at the displaced tip on each iteration.
  let pitch=0
  for(let k=0;k<3;k++){
    const rise=trailDrop*Math.cos(pitch)-2.1*Math.sin(pitch)
    const run=trailDrop*Math.sin(pitch)+2.1*Math.cos(pitch)
    const target=ground(center-s*rise,east+run)+.083
    pitch+=(y+c*rise-target)/(c*run)
  }
  body.copy(axleFrame).multiply(rotation.makeRotationX(pitch))
  pose(rig.chassis,body)
}

export function roll(vehicle,t,height,pose,sink=wheelSink){
  const {x,z,chassis,wheels,axles}=vehicle
  const distance=travel(t),center=z+distance
  let level=0,slope=0,bank=0,lateral=0
  // Wheels are built left rear, left front, right rear, right front.
  // Tilt each rigid pair through its own road contacts. The bank shifts
  // the hub downhill relative to the tire's contact line on the ground.
  for(let i=0;i<2;i++){
    const left=wheels[i],right=wheels[i+2],b=center+left.dz
    const a=x+left.dx,c=x+right.dx
    const low=height(a,b)-(t>0?sink(a,b):0)
    const high=height(c,b)-(t>0?sink(c,b):0)
    const cross=Math.atan2(high-low,c-a)
    const offset=-wheelRadius*Math.sin(cross)
    const y=(low+high)*.5+wheelRadius*Math.cos(cross)
    axleFrame.makeRotationZ(cross).setPosition(x+offset,y,b)
    if(axles)pose(axles[i],axleFrame)
    for(const wheel of [left,right]){
      wheel.contactX=x+wheel.dx*Math.cos(cross)
      hub.makeTranslation(wheel.dx,0,0).multiply(rotation.makeRotationX(distance/wheelRadius))
        .premultiply(axleFrame)
      pose(wheel.parts,hub)
    }
    lateral+=offset*.5
    level+=y*.5
    slope+=y/(2*left.dz)
    bank+=cross*.5
  }
  // Pivot around the axle line. Rotating about the road displaces the
  // body from its mountings as the grade changes.
  body.makeTranslation(x+lateral,level,center)
    .multiply(rotation.makeRotationX(-Math.atan(slope)))
    .multiply(rotation.makeRotationZ(bank))
    .multiply(rotation.makeTranslation(0,-wheelRadius,0))
  pose(chassis,body)
}

// Each wheel compresses the same strip a second time. Each leg has its
// own evenly spaced series of landings. Store the first and last contact
// so seeking never needs to replay intermediate frames.
// The axle and trail share their displacement with the carriage meshes.
// Local coordinates here are north and east of the ridge scene origin.
export const carriageTracks={
  active:{value:false},
  runs:{value:[...ridgeGuns,...westernGuns].map(({north,east})=>new T.Vector3(north,east,0))}
}
export const tracks={
  wheels:{value:Array.from({length:4},()=>new T.Vector3())},
  prints:{value:legs.map(()=>new T.Vector3())},
  origins:[],
  active:{value:false}
}
export function traceTeam(vehicle,contacts,t){
  tracks.active.value=!!vehicle
  if(!vehicle)return
  vehicle.wheels.forEach(({dx,dz},i)=>{
    const z=vehicle.z+dz
    tracks.wheels.value[i].set(vehicle.x+dx,z,z+travel(t))
  })
  for(const {moving,leg,x,z} of contacts){
    if(!moving || !leg)continue
    const first=Math.ceil(leg.phase-stance)
    const last=Math.floor(t/period+leg.phase)
    const origin=z+leg.hoof+stride*(stance/2-leg.phase)
    tracks.origins[legs.indexOf(leg)]=z+leg.hoof
    tracks.prints.value[legs.indexOf(leg)].set(x,origin+stride*first,origin+stride*last)
  }
}
// Cull the terrain work to the two battery footprints. Include both
// wheels, the full recoil and the length of the wooden trail.
function batteryBounds(guns){
  const north=guns.map(g=>g.north),east=guns.map(g=>g.east)
  return `ridge.x>${(Math.min(...north)-1.3).toFixed(3)} && ridge.x<${(Math.max(...north)+1.3).toFixed(3)}
    && ridge.y>${(Math.min(...east)-3.4).toFixed(3)} && ridge.y<${(Math.max(...east)+3.4).toFixed(3)}`
}
export const trackGLSL=`
  {
    float pixel=max(fwidth(ridge.x),fwidth(ridge.y));
    bool eastBank=${batteryBounds(ridgeGuns)};
    bool westBank=${batteryBounds(westernGuns)};
    if(carriageActive && pixel<.18 && (eastBank || westBank)){
      float blur=.009+.55*pixel;
      float torn=.46+.28*sin(119.*ridge.x+48.*ridge.y)+.23*sin(167.*ridge.y);
      for(int i=0;i<${ridgeGuns.length+westernGuns.length};i++){
        vec3 run=carriageRuns[i];
        vec2 delta=ridge-run.xy;
        if(abs(delta.x)>1.25)continue;
        if(i>=${ridgeGuns.length})delta.y=-delta.y;
        float across=abs(delta.x);
        float along=clamp(delta.y,0.,run.z);
        float track=length(vec2(across-.77,delta.y-along));
        float rear=delta.y-2.1;
        float scrape=length(vec2(max(0.,across-.126),rear-clamp(rear,0.,run.z)));
        float worn=1.-smoothstep(.043-blur,.043+blur,track);
        float cut=1.-smoothstep(.064-blur,.064+blur,scrape+.019*torn);
        float fade=(1.-smoothstep(.055,.18,pixel))*(.69+.31*torn);
        meadow=mix(meadow,dirt*vec3(.94,.78,.57),fade*max(.68*worn,cut));
      }
    }
  }
  vec2 lane=(vMapUv-.5)*vec2(6847.2,-8882.4)-centers[0];
  float footprint=max(fwidth(lane.x),fwidth(lane.y));
  if(teamActive && abs(lane.x-wheelRuns[0].x)<2.1 && footprint<.14){
    float pressure=0.,lip=0.;
    float blurTrack=.006+footprint*.54;
    float grit=.5+.5*sin(157.*lane.y+3.*sin(123.*lane.x));
    for(int i=0;i<4;i++){
      vec3 wheel=wheelRuns[i];
      float along=smoothstep(-.025,.025,lane.y-wheel.y)*(1.-smoothstep(-.025,.025,lane.y-wheel.z));
      float edge=abs(lane.x-wheel.x)-.034+.008*(grit-.5);
      pressure+=along*(1.-smoothstep(-blurTrack,blurTrack,edge));
      lip+=along*(1.-smoothstep(.002,.009+blurTrack,abs(edge-.012)));
      vec3 mark=hoofRuns[i];
      float landing=mark.y+${stride}*floor(.5+(lane.y-mark.y)/${stride});
      if(landing>=mark.y-.001 && landing<=mark.z+.001){
        vec2 p=(lane-vec2(mark.x,landing))/vec2(.071,.084);
        float rim=length(p)+.095*(grit-.5);
        float aa=blurTrack*13.;
        float stamp=1.-smoothstep(.91-aa,1.+aa,rim);
        float shoe=(1.-smoothstep(.08,.19+aa,abs(rim-.77)))*smoothstep(-.76,-.38,p.y);
        pressure+=.58*stamp+1.12*shoe;
        lip+=1.-smoothstep(.05,.17+aa,abs(rim-1.12));
      }
    }
    float weight=(1.-smoothstep(.03,.14,footprint))*(.74+.26*grit);
    meadow*=1.+weight*(.105*lip-.29*min(pressure,2.));
  }
`

// Oak Ridge only. Sample the survey once, then change the narrow bands of
// soil the team passes over. Recompute from rest even on a backward seek.
export function roadRelief(anchor,height,width,depth,material){
  const group=new T.Group()
  group.name='Oak Ridge road relief'
  group.position.set(anchor.x,0,anchor.z)
  const lanes=[]
  const cols=18,rows=950
  for(const center of [-8.86,-7.14,-8.182,-7.818]){
    const hoof=Math.abs(center+8)<.5
    const geometry=new T.PlaneGeometry(.24,19,cols,rows).rotateX(-Math.PI/2)
    const {position:p,uv}=geometry.attributes
    const colors=new Float32Array(p.count*3)
    for(let i=0;i<p.count;i++){
      const x=center+p.getX(i),z=9+p.getZ(i)
      const wx=anchor.x+x,wz=anchor.z+z
      p.setXYZ(i,x,height(wx,wz),z)
      uv.setXY(i,wx/width+.5,.5-wz/depth)
      const tint=.83+.1*Math.sin(wx*.017+wz*.028)+.07*Math.cos(wz*.09-wx*.034)
      colors.set([1.25*tint,1.1*tint,.8*tint],3*i)
    }
    geometry.setAttribute('color',new T.BufferAttribute(colors,3))
    p.setUsage(T.DynamicDrawUsage)
    geometry.computeBoundingSphere()
    geometry.boundingSphere.radius+=.04
    const mesh=new T.Mesh(geometry,material)
    mesh.name=hoof?'Hoof impressions':'Wheel rut'
    mesh.receiveShadow=true
    group.add(mesh)
    lanes.push({center,hoof,p,base:p.array.slice()})
  }
  let previous=-1,previousAmount=-1
  function update(amount){
    group.visible=tracks.active.value && amount>0
    if(!group.visible)return
    const distance=tracks.wheels.value[0].z-tracks.wheels.value[0].y
    if(distance===previous && amount===previousAmount)return
    previousAmount=amount
    previous=distance
    for(const {center,hoof,p,base} of lanes){
      const marks=(hoof?tracks.prints:tracks.wheels).value.filter(m=>Math.abs(m.x-center)<.001)
      p.array.set(base)
      for(const mark of marks){
        if(hoof){
          for(let landing=mark.y;landing<=mark.z+.0001;landing+=stride){
            // Reveal the depression as the foot leaves the ground.
            const origin=tracks.origins[tracks.prints.value.indexOf(mark)]
            const lift=T.MathUtils.smoothstep(distance-(landing-origin),stride*stance/2,stride*.44)
            if(!lift)continue
            const row=Math.round((landing+.5)*50)
            for(let j=Math.max(0,row-5);j<=Math.min(rows,row+5);j++){
              for(let i=j*(cols+1);i<(j+1)*(cols+1);i++){
                const dz=(p.getZ(i)-landing)/.084
                const r=Math.hypot((p.getX(i)-center)/.071,dz)
                const rim=1-T.MathUtils.smoothstep(Math.abs(r-.77),.04,.29)
                const hollow=1-T.MathUtils.smoothstep(r,.72,1.04)
                const lip=1-T.MathUtils.smoothstep(Math.abs(r-1.13),0,.22)
                p.setY(i,p.getY(i)+amount*lift*(.003*lip-.007*hollow-.009*rim*T.MathUtils.smoothstep(dz,-.8,-.35)))
              }
            }
          }
        }else{
          for(let j=0;j<=rows;j++){
            const start=j*(cols+1),z=p.getZ(start)
            const weight=T.MathUtils.smoothstep(z-mark.y,0,.09)*T.MathUtils.smoothstep(mark.z-z,.05,.16)
            if(!weight)continue
            const compression=amount*weight*rutDepth(z)
            for(let i=start;i<=start+cols;i++){
              const dx=Math.abs(p.getX(i)-center)
              const hollow=1-T.MathUtils.smoothstep(dx,.018,.049)
              const ridge=1-T.MathUtils.smoothstep(Math.abs(dx-.058),0,.025)
              p.setY(i,p.getY(i)+compression*(.25*ridge-hollow))
            }
          }
        }
      }
      p.needsUpdate=true
    }
  }
  return {group,update}
}

// A spoke runs along local +Y from the turned hub into the wooden rim.
// The broad shoulder narrows into an oval shaft and a squared end.
export function wagonSpoke(){
  const sections=[
    [.077,.033,.018,.52],[.119,.036,.024,.54],[.148,.033,.023,.65],
    [.193,.027,.021,.86],[.38,.023,.017,.94],[.485,.022,.016,.83],
    [.501,.024,.017,.65],[.529,.023,.016,.54]
  ]
  const points=[],uv=[],index=[]
  for(const [y,w,d,power] of sections){
    for(let i=0;i<=16;i++){
      const a=i*Math.PI/8,k=points.length/3
      const bevel=x=>Math.sign(x)*Math.pow(Math.abs(x),power)
      points.push(w*bevel(Math.sin(a)),y,d*bevel(Math.cos(a)))
      uv.push(i/16*.27,y*1.5)
      if(i && k>=17)index.push(k-18,k-17,k,k-18,k,k-1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  for(let i=0;i<points.length/3;i+=17){
    const n=g.attributes.normal
    const v=new T.Vector3().fromBufferAttribute(n,i)
      .add(new T.Vector3().fromBufferAttribute(n,i+16)).normalize()
    n.setXYZ(i,v.x,v.y,v.z)
    n.setXYZ(i+16,v.x,v.y,v.z)
  }
  return g
}

export function wagonHub(){
  return new T.LatheGeometry([
    [0,-.139],[.073,-.139],[.079,-.131],[.082,-.093],[.094,-.061],
    [.105,-.043],[.106,.043],[.094,.061],[.082,.093],[.079,.131],
    [.073,.139],[0,.139]
  ].map(([r,x])=>new T.Vector2(r,x)),32).rotateZ(Math.PI/2)
}

// The horse rises with its stride while the wagon follows four wheel
// contacts. Sample both frames, including when the visitor seeks backward.
const hitchFrame=new T.Matrix4(),bar=new T.Matrix4()
const start=new T.Vector3(),end=new T.Vector3(),point=new T.Vector3(),previous=new T.Vector3()
const axis=new T.Vector3(0,0,1),tangent=new T.Vector3(),center=new T.Vector3()
const turn=new T.Quaternion(),scale=new T.Vector3()
function connect(mesh,index,a,b,width,depth){
  tangent.subVectors(b,a)
  const span=tangent.length()
  turn.setFromUnitVectors(axis,tangent.normalize())
  center.lerpVectors(a,b,.5)
  bar.compose(center,turn,scale.set(width,depth,span))
  mesh.setMatrixAt(index,bar)
}
export const traceSegments=16
export function hitch(meshes,horse,seconds,moving){
  const {canvas,shaft,trace}=meshes
  canvas.getMatrixAt(0,hitchFrame)
  horse.updateMatrix()
  const beat=moving?2*Math.PI*seconds/period:0
  for(let i=0;i<2;i++){
    const side=2*i-1
    // Canvas origin is on the wagon's top rail. The shaft terminates
    // inside the lower loop of the horse's harness.
    start.set(side*.43,-.484,1.48).applyMatrix4(hitchFrame)
    end.set(side*.43,.981,.255).applyMatrix4(horse.matrix)
    connect(shaft,i,start,end,.063,.066)
    start.set(side*.43,-.239,1.48).applyMatrix4(hitchFrame)
    end.set(side*.43,1.16,.29).applyMatrix4(horse.matrix)
    previous.copy(start)
    for(let j=1;j<=traceSegments;j++){
      const t=j/traceSegments,w=4*t*(1-t)
      point.lerpVectors(start,end,t)
      point.y-=w*(.062+.015*Math.cos(2*beat-2.7*t+side))
      point.x+=side*w*(.021+.008*Math.sin(beat-3*t))
      connect(trace,i*traceSegments+j-1,previous,point,.022,.042)
      previous.copy(point)
    }
  }
  for(const mesh of [shaft,trace]){
    mesh.instanceMatrix.needsUpdate=true
    mesh.computeBoundingSphere()
  }
}
