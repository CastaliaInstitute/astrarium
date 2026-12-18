import * as T from '../vendor/three.module.js'
import {tailor} from './people.js'

// Adult day dress. Dimensions are in metres about the figure root. Vary
// the pleat phase along the bias and keep the fullness behind the waist.
export function dressShapes(){
  const bodice=tailor([
    [.967,.142,.119],[1.012,.15,.12],[1.086,.157,.125],
    [1.17,.176,.135],[1.24,.189,.15,.012],[1.31,.206,.16,.014],
    [1.357,.212,.146,.012],[1.4,.206,.134],[1.435,.175,.118],
    [1.465,.097,.095],[1.486,.078,.086],[1.49,0,0]
  ],.33)
  const skirt=new T.BufferGeometry(),points=[],colors=[],faces=[],uv=[]
  const n=88
  const rings=[.105,.119,.13,.144,.168,.19,.22,.27,.335,.415,.505,.59,.665,.735,.796,.847,.894,.922,.951,.978,1.004,1.026]
  for(const [j,y] of rings.entries()){
    const t=(y-.105)/.921
    for(let i=0;i<=n;i++){
      const a=2*Math.PI*i/n
      const pleat=Math.sin(18*a+.48*t)+.54*Math.cos(11*a-1.7*t)+.32*Math.sin(32*a+.52)
      const fold=pleat*(.013+.008*Math.sin(Math.PI*t))
      const r=.145+.31*(1-t**1.65)+fold
      const z=r*Math.cos(a)-.031*(1-t)
      const hem=(.011*Math.sin(5*a)+.006*Math.cos(11*a))*(1-t)**4
      const stripe=(j===2 || j===5)?.57:1
      points.push(Math.sin(a)*r,y+hem,z)
      const tone=stripe*(.8+.14*pleat)
      colors.push(tone,tone,tone)
      uv.push(i/n,y)
      if(i && j){
        const k=j*(n+1)+i
        faces.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
      }
    }
  }
  skirt.setAttribute('position',new T.Float32BufferAttribute(points,3))
  skirt.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  skirt.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  skirt.setIndex(faces)
  skirt.computeVertexNormals()
  return {bodice,skirt}
}
function drape(shader){
  shader.vertexShader='attribute vec4 stepPose;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    float loose=1.-smoothstep(.09,1.02,position.y);
    float leg=mix(stepPose.x,stepPose.y,smoothstep(-.16,.16,position.x));
    transformed.z+=loose*(leg*.37+stepPose.z*.022);
    transformed.x+=loose*loose*stepPose.z*.031;
    transformed.y+=loose*(stepPose.w+.065*abs(leg)+.011*stepPose.z*position.x);
  `)
}
const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
depth.onBeforeCompile=drape
export function skirtMaterial(wool){
  const mat=wool.clone()
  mat.side=T.DoubleSide
  mat.onBeforeCompile=shader=>{
    wool.onBeforeCompile(shader)
    drape(shader)
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 threadUV=vec2(atan(fabric.x,fabric.z+.001)*.478,fabric.y)*18.;
      vec2 fade=1.-smoothstep(vec2(.16),vec2(.55),fwidth(threadUV));
      vec2 crosshatch=(1.-smoothstep(vec2(.036),vec2(.11),abs(fract(threadUV)-.5)))*fade;
      diffuseColor.rgb*=1.-.19*(crosshatch.x+crosshatch.y);
    `)
  }
  return mat
}
export function fitSkirt(mesh){
  const geometry=mesh.geometry.clone()
  geometry.setAttribute('stepPose',new T.InstancedBufferAttribute(new Float32Array(mesh.count*4),4).setUsage(T.DynamicDrawUsage))
  mesh.geometry=geometry
  mesh.customDepthMaterial=depth
  mesh.frustumCulled=false
  mesh.addEventListener('dispose',()=>geometry.dispose())
}
export function swingSkirt(mesh,actor,seconds,ground){
  const p=actor.body.elements
  const rise=(ground(p[12],p[14])-p[13])/actor.scale
  const pose=mesh.geometry.attributes.stepPose
  const sway=Math.sin((seconds-actor.delay)*Math.PI/actor.duration-.44)
  pose.setXYZW(actor.skirtIndex,actor.feet[0].forward,actor.feet[1].forward,sway,rise)
  pose.needsUpdate=true
}

export function dayDress(wear,color,hair,style){
  const trim=style%2?0xeee1cc:0xd6ceb9
  wear('chest','bodice',color,0,0,0,1,1,1)
  wear('skirt','skirt',color,0,0,0,1,1,1)
  wear('chest','pole',0x352829,0,1.019,0,.335,.049,.283)
  wear('chest','pole',trim,0,1.469,0,.219,.035,.204)
  for(const side of [-1,1]){
    wear('chest','oval',trim,side*.058,1.438,.088,.13,.072,.033,0,side*.25,side*.29)
    wear('lower'+side,'pole',trim,0,-.284,0,.125,.033,.131)
    wear('head','oval',hair,side*.044,1.679,.009,.105,.108,.196,.19,side*.18,-side*.38)
    wear('head','oval',hair,side*.076,1.624,-.03,.048,.132,.128,-.31)
  }
  wear('head','oval',hair,0,1.592,-.117,.148,.117,.111)
  wear('head','wheel',hair,0,1.589,-.147,.112,.095,.29)
  wear('chest','oval',0x896331,0,1.446,.114,.039,.043,.017)
  for(let i=0;i<6;i++) wear('chest','oval',0x3b3236,0,1.094+i*.055,.124+.046*Math.sin(i*.48),.014,.014,.014)
}

// Local origin at the hand grip. Separate staves and bands leave the rim
// open and keep the pail readable from the elevated town view.
export function pail(wear){
  for(let j=0;j<18;j++){
    const a=j*Math.PI/9
    wear('bucket','planks',j%2?0xd4aa75:0xb89068,.147*Math.sin(a),-.346,.147*Math.cos(a),.053,.31,.016,0,a)
  }
  for(const y of [-.218,-.46])
    wear('bucket','wheel',0x585349,0,y,0,.33,.33,.19,Math.PI/2)
  wear('bucket','pole',0x45372f,0,-.493,0,.311,.021,.311)
  wear('water','pailWater',0x546a69,0,0,0,1,1,1)
  for(const side of [-1,1]){
    wear('bucket','oval',0x3c382d,0,-.199,.155*side,.037,.038,.025)
    for(let j=0;j<10;j++){
      const a=(j+.5)*Math.PI/20
      wear('bail','block',0x514e44,0,-.197*(1-Math.cos(a)),side*.155*Math.sin(a),
        .01,.011,.017+Math.hypot(.031*Math.sin(a),.024*Math.cos(a))*.7,side*Math.atan2(.197*Math.sin(a),.155*Math.cos(a)))
    }
  }
  wear('bail','pole',0x805b40,0,0,0,.027,.125,.027,Math.PI/2)
}

const grip=new T.Matrix4(),center=new T.Vector3(),swing=new T.Matrix4()
export function carry(actor,seconds,mesh,pose){
  mesh.getMatrixAt(actor.hand1[0].index,grip)
  center.set(-.03,-.075,0).applyMatrix4(grip)
  const t=seconds*Math.PI/actor.duration+actor.phase
  const walking=Math.max(0,Math.min(1,(seconds-actor.delay)*3,actor.delay+actor.duration*22-seconds))
  swing.makeRotationX(.119*Math.sin(t-.48)*walking)
  swing.setPosition(center)
  const angle=actor.offer?actor.offer.angle*actor.lift:0
  if(angle)swing.multiply(grip.makeRotationZ(-angle))
  pose(actor.bail,swing)
  if(angle){
    // Rotate the handle around its two pins. The vessel stays upright.
    center.set(0,-.197,0).applyMatrix4(swing)
    swing.makeTranslation(center.x,center.y+.197,center.z)
  }
  pose(actor.bucket,swing)
  // Follow the pail center but keep the water close to horizontal.
  // A small delayed tilt settles as the carrier comes to rest.
  center.set(0,-.264,0).applyMatrix4(swing)
  swing.makeRotationX(.034*Math.sin(t-1.26)*walking).setPosition(center)
  pose(actor.water,swing)
}

// Move in a local walking frame. The stride solver samples world-space
// terrain through this frame, including under both feet on a cross-slope.
export function residentRoute(actor,index,date,ground){
  const south=date===1?[0,.09,.21,.37,.51]:[0,.14,.28,.49]
  const north=date===1?[.42,.19,.04,-.15,-.37]:[.38,.16,-.09,-.3]
  const yaw=index<south.length?south[index]:Math.PI+north[index%north.length]
  streetPath(actor,yaw,ground)
}

// Anonymous York Street pedestrians. Positions are east and south of the
// square in metres. Keep the footpaths inside the curb and off the rails.
export function yorkRoutes(day,period){
  const routes=[
    [38,-4.24,1.46,.48,.36,1],
    [54,3.45,-1.48,.44,.91,-1],
    [62,-3.73,-1.65,.52,1.74,4],
    [78,1.62,1.39,.47,.12,-1],
    [46,4.69,-1.62,.51,.62,2],
    [93,-2.29,-1.37,.43,1.11,-1]
  ]
  if(day===2)return routes.slice(0,4)
  if(day===3)return routes.slice(1).map(([x,z,yaw,...rest])=>[x+3,-z,Math.PI-yaw,...rest])
  if(period==='evening')return routes.slice(0,2)
  if(period==='morning')return routes.slice(0,5)
  return routes
}

// Anonymous passersby in the July 1 scene. Each row describes a start
// in the square, heading, seconds per step and delay. Paths are illustrative.
export const crossings=[
  [-6.8,1.3,.06,.36,-.35],[-9.1,.5,-.09,.32,-.12],
  [-12.9,2.3,-.22,.39,.14],[-14.4,1.1,-.27,.34,.31],
  [-7.3,-2.5,-.04,.40,.32],[-10.8,-3.1,.08,.38,-.42],
  [-16,-2.3,.11,.35,.18],[-17.7,-2.8,.17,.38,.62],
  [-6.4,-6.2,.02,.34,1.13],[-8.8,-6.9,-.08,.41,.56],
  [-13.1,-5.6,.04,.34,.81],[-18.2,-7.5,.29,.39,.82],
  [-7.8,-10.6,.13,.37,.19],[-10.5,-11.4,-.16,.33,1.36],
  [-14.3,-11.9,.09,.43,.68],[-18.7,-12.5,.17,.36,1.72],
  [-9.6,-16,.19,.35,1.21],[-12.9,-17,.22,.32,2.06]
]
export function streetClock(actor,t){
  if(!actor.crossing)return t
  const {phase}=actor
  const rate=.88+.23*Math.cos(phase)
  return t+.18*(Math.sin(phase+t*rate)-Math.sin(phase))
}

export function streetPath(actor,yaw,ground){
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const {x,z}=actor
  actor.origin=new T.Matrix4().makeRotationY(yaw).setPosition(x,0,z)
  actor.ground=(a,b)=>ground(x+c*a+s*b,z-s*a+c*b)
  for(const foot of actor.feet) foot.x-=x
  actor.x=actor.z=0
  actor.rest=actor.body.clone().setPosition(0,0,0)
}

// A worn heel and forefoot, with a broken edge on loose ground.
function impressionMaterial(){
  const w=40,h=80,bytes=new Uint8Array(w*h*4)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=(i+.5)/w-.5,z=(j+.5)/h-.5
    const heel=(x/.246)**4+((z-.244)/.117)**4
    const toe=(x/.306)**2+((z+.145)/.234)**2
    const edge=1-T.MathUtils.smoothstep(Math.min(heel,toe),.49,1.26)
    const grain=.68+.24*Math.sin(i*11.17+j*7.37)+.08*Math.cos(i*5.33-j*1.49)
    bytes.set([26,16,8,Math.round(129*grain*edge)],4*(j*w+i))
  }
  const map=new T.DataTexture(bytes,w,h)
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
}
const soleMark=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
const dust=impressionMaterial()

export function streetImpressions(actors,height,include=()=>true){
  const events=[]
  for(const actor of actors){
    if(!actor.walking || !actor.origin)continue
    for(let step=1;step<=actor.steps;step++){
      const landing=actor.delay+step*actor.duration
      if(landing>streetClock(actor,12))break
      if(landing<streetClock(actor,0))continue
      let lo=0,hi=12
      for(let n=0;n<23;n++){
        const mid=(lo+hi)/2
        if(streetClock(actor,mid)<landing)lo=mid
        else hi=mid
      }
      const foot=actor.feet[step%2?0:1]
      const point=new T.Vector3(foot.x,0,step*actor.length).applyMatrix4(actor.origin)
      const yaw=Math.atan2(actor.origin.elements[8],actor.origin.elements[10])+.1*foot.side
      const c=Math.cos(yaw),s=Math.sin(yaw)
      const x=point.x+.059*s,z=point.z+.059*c
      const y=height(x,z)
      if(!include(x,y,z,hi,actor,step))continue
      const dx=(height(x+.06,z)-height(x-.06,z))/.12
      const dz=(height(x,z+.06)-height(x,z-.06))/.12
      const matrix=new T.Matrix4().set(1,0,0,x,dx,1,dz,y+.003,0,0,1,z,0,0,0,1)
        .multiply(new T.Matrix4().makeRotationY(yaw))
        .scale(new T.Vector3(.191,1,.348*actor.scale))
      events.push({time:hi,matrix})
    }
  }
  events.sort((a,b)=>a.time-b.time)
  const mesh=new T.InstancedMesh(soleMark,dust,events.length)
  mesh.name='Street impressions'
  events.forEach(({matrix},i)=>mesh.setMatrixAt(i,matrix))
  mesh.computeBoundingSphere()
  mesh.count=0
  return {mesh,seek(seconds){
    let lo=0,hi=events.length
    while(lo<hi){
      const mid=(lo+hi)>>1
      if(events[mid].time<=seconds)lo=mid+1
      else hi=mid
    }
    mesh.count=lo
  }}
}
