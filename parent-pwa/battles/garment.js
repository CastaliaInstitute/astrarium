import * as T from '../vendor/three.module.js'
import {tailor,tailorNormals} from './people.js'

// Measurements are relative to the shoulder or hip. Finer rings across the
// joint allow cloth to follow a bend without exposing an open end.
const cuts={
  sleeve:[
    [-.588,.054,.056],[-.57,.057,.06],[-.543,.059,.061],[-.533,.061,.063],
    [-.509,.056,.057],[-.484,.055,.058],[-.461,.058,.061],[-.443,.061,.064],
    [-.412,.058,.062],[-.384,.062,.065],[-.36,.059,.062],[-.342,.064,.067],
    [-.325,.061,.065],[-.306,.064,.068],[-.287,.063,.066],[-.27,.061,.065],
    [-.25,.067,.071],[-.226,.063,.07],[-.196,.065,.072],[-.15,.068,.074],
    [-.12,.069,.075],[-.09,.071,.08],[-.066,.073,.083],[-.044,.074,.086],
    [-.012,.072,.085],[.016,.065,.072],[.037,.048,.052],[.05,.022,.027],[.054,0,0]
  ],
  walkingLeg:[
    [-.828,.076,.077],[-.816,.078,.079],[-.799,.075,.075],[-.78,.083,.081],
    [-.766,.073,.076],[-.724,.077,.078],[-.668,.079,.08],[-.6,.081,.084],
    [-.55,.08,.085],[-.515,.081,.086],[-.48,.085,.089],[-.456,.08,.086],
    [-.433,.087,.091],[-.405,.086,.093],[-.382,.086,.09],[-.36,.086,.09],
    [-.332,.091,.098],[-.301,.09,.097],[-.25,.094,.1],[-.186,.097,.104],
    [-.12,.1,.107],[-.07,.103,.109],[.015,.1,.104],[.023,0,0]
  ]
}
export function garment(key){
  const cut=cuts[key]
  const geometry=tailor(cut.map(([y,x,z])=>[y,x*5,z*5]),.58)
  geometry.scale(.2,1,.2)
  const pivot=key==='sleeve'?-.306:-.405
  geometry.translate(0,-pivot,0)
  geometry.userData.pivot=pivot
  return geometry
}

// In elbow or knee space, round the corner with a quadratic curve tangent
// to both bones. Rotate each ring on the shortest arc between the two frames.
function bend(shader){
  shader.vertexShader=`
    varying vec2 woolBend;
    attribute vec4 bendRotation;
    attribute vec4 shoulderRotation;
    vec4 sleeveCap(float y){
      return normalize(mix(vec4(0.,0.,0.,1.),shoulderRotation,smoothstep(.173,.306,y)));
    }
    vec3 rotateRing(vec4 q,vec3 v){
      return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);
    }
    // Return radial scale and its gradient in the unbent cloth. Keep
    // creases on the compressed side, easing to zero before either cuff.
    vec4 gatherWool(vec3 p,vec3 down,float flex,float span){
      vec3 inward=vec3(down.x,0.,down.z)*12.;
      float compression=dot(inward,p);
      if(compression<=0. || abs(p.y)>=span)return vec4(1.,0.,0.,0.);
      float windowY=1.-p.y*p.y/(span*span);
      // Tilt the ridges across the inside of the joint. The wavelength
      // spans several rings even at the more widely spaced knee.
      vec3 frequency=vec3(18.*down.z,92.,-18.*down.x);
      float phase=dot(frequency,p);
      float profile=.084*sin(phase)-.113;
      float weight=flex*windowY*windowY;
      vec3 gradient=weight*(profile*inward+compression*.084*cos(phase)*frequency);
      gradient.y-=4.*flex*p.y*windowY*compression*profile/(span*span);
      return vec4(1.+weight*compression*profile,gradient);
    }
  `+shader.vertexShader.replace('#include <begin_vertex>',`
    vec3 down=rotateRing(bendRotation,vec3(0.,-1.,0.));
    float flex=length(bendRotation.xyz);
    float span=.1+.112*flex;
    float t=clamp(.5-.5*position.y/span,0.,1.);
    vec4 q=normalize(mix(vec4(0.,0.,0.,1.),bendRotation,t));
    vec3 center=vec3(0.,span*(1.-t)*(1.-t),0.)+down*span*t*t;
    center+=vec3(0.,max(0.,position.y-span),0.)+down*max(0.,-position.y-span);
    // Carry the signed load and ridge direction into the surface detail.
    // A positive load bunches the inside of the elbow or knee. The outer
    // face stretches and loses its fine folds as the joint closes.
    float envelope=max(0.,1.-position.y*position.y/(span*span));
    woolBend=vec2(12.*dot(position.xz,down.xz)*flex*envelope*envelope,
      dot(position.xz,vec2(down.z,-down.x))*18.);
    vec3 ring=vec3(position.x,0.,position.z)*gatherWool(position,down,flex,span).x;
    vec3 transformed=center+rotateRing(q,ring);
    vec3 shoulder=vec3(0.,.306,0.);
    transformed=shoulder+rotateRing(sleeveCap(position.y),transformed-shoulder);
  `)
  if(shader.vertexShader.includes('#include <beginnormal_vertex>')){
    shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      float extent=.1+.112*length(bendRotation.xyz);
      float weight=clamp(.5-.5*position.y/extent,0.,1.);
      vec3 direction=rotateRing(bendRotation,vec3(0.,-1.,0.));
      vec4 gather=gatherWool(position,direction,length(bendRotation.xyz),extent);
      // Inverse transpose for p' = (s*x,y,s*z), including variation
      // of s around each ring. Rotate the resulting normal with the joint.
      vec3 radial=vec3(position.x,0.,position.z);
      float denom=max(.25,gather.x+dot(radial,gather.yzw));
      objectNormal-=gather.yzw*(dot(radial,objectNormal)/denom);
      objectNormal.xz/=gather.x;
      objectNormal=rotateRing(normalize(mix(vec4(0.,0.,0.,1.),bendRotation,weight)),objectNormal);
      objectNormal=rotateRing(sleeveCap(position.y),objectNormal);
    `)
  }
}

const shadow=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
shadow.onBeforeCompile=bend
export function flexibleWool(fabric){
  const wool=fabric.clone()
  wool.onBeforeCompile=shader=>{
    fabric.onBeforeCompile(shader)
    bend(shader)
    shader.fragmentShader='#define FLEXIBLE_WOOL\nvarying vec2 woolBend;\n'+shader.fragmentShader
  }
  return wool
}
export function fitSleeve(geometry){
  // Ease the crown down to the jacket seam. Keep the lower rings
  // untouched so the elbow bend and cuff still meet their anchors.
  const p=geometry.attributes.position
  for(let i=0;i<p.count;i++){
    // The UV records the original cutting line before cloth sag.
    // Fade the sag toward the crown so the last ring stays below it.
    const line=geometry.attributes.uv.getY(i)-.5+.306
    const y=T.MathUtils.lerp(p.getY(i),line,T.MathUtils.smoothstep(line,.232,.352))
    const cap=T.MathUtils.smoothstep(y,.265,.365)
    // Diagonal tucks above the cuff and under the shoulder. Taper the
    // displaced fabric to zero at the cap, wrist and flexing elbow.
    const x=p.getX(i),z=p.getZ(i)
    const tuck=(v,width)=>Math.exp(-(v*v)/(width*width))
    const forearm=tuck(y+.174+.35*x-.19*z,.018)-.8*tuck(y+.207+.32*x,.015)
    const shoulder=tuck(y-.216+.27*z,.021)-.72*tuck(y-.184+.29*z+.16*x,.019)
    const fade=T.MathUtils.smoothstep(Math.abs(y),.09,.14)*(1-T.MathUtils.smoothstep(Math.abs(y),.213,.254))
    const scale=1+fade*(.068*forearm+.053*shoulder)
    p.setXYZ(i,x*scale,y-.018*cap,z*scale)
  }
  tailorNormals(geometry)
  return geometry
}

export function fit(mesh){
  const geometry=mesh.geometry.clone()
  const rotations=new T.InstancedBufferAttribute(new Float32Array(mesh.count*4),4)
  rotations.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('bendRotation',rotations)
  const shoulders=new T.InstancedBufferAttribute(new Float32Array(mesh.count*4),4)
  for(let i=0;i<mesh.count;i++)shoulders.setW(i,1)
  geometry.setAttribute('shoulderRotation',shoulders)
  if(geometry.userData.pivot===-.306){
    shoulders.setUsage(T.DynamicDrawUsage)
    fitSleeve(geometry)
  }
  mesh.geometry=geometry
  mesh.customDepthMaterial=shadow
  mesh.frustumCulled=false
  mesh.addEventListener('dispose',()=>geometry.dispose())
}

const relative=new T.Matrix4(),relativeRotation=new T.Matrix4(),rotation=new T.Quaternion()
export function articulate(mesh,index,lower,chest){
  mesh.getMatrixAt(index,relative)
  relative.invert()
  if(chest){
    // Both transforms include body scale. Cancel it before extracting
    // the local counterrotation around the shoulder joint.
    rotation.setFromRotationMatrix(relativeRotation.multiplyMatrices(relative,chest)).normalize()
    if(rotation.w<0)rotation.set(-rotation.x,-rotation.y,-rotation.z,-rotation.w)
    const anchor=mesh.geometry.attributes.shoulderRotation
    anchor.setXYZW(index,rotation.x,rotation.y,rotation.z,rotation.w)
    anchor.needsUpdate=true
  }
  relative.multiply(lower)
  rotation.setFromRotationMatrix(relative).normalize()
  const sign=rotation.w<0?-1:1
  const attr=mesh.geometry.attributes.bendRotation
  attr.setXYZW(index,sign*rotation.x,sign*rotation.y,sign*rotation.z,sign*rotation.w)
  attr.needsUpdate=true
}

// The coat hangs over both thighs. Sweep each panel outward on the
// leading side, and keep the opposite panel hanging loose.
// Arguments are in metres in the figure's local frame.
export const coatPanelGLSL=`
  vec3 coatPanel(vec3 p,vec2 slope){
    float fall=max(0.,.977-p.y);
    float front=sign(p.z);
    vec2 clearance=max(vec2(0.),front*slope*fall-.017);
    vec2 weight=1.-smoothstep(vec2(.081),vec2(.18),abs(vec2(p.x)+vec2(.092,-.092)));
    float lift=max(clearance.x*weight.x,clearance.y*weight.y)*smoothstep(.002,.064,abs(p.z));
    // Fold the bottom edge up over a steep thigh. Keep slack in the
    // panel over the knee without stretching the hem out like a shelf.
    float bend=smoothstep(.75,1.55,lift/max(.001,fall))*smoothstep(.065,.16,fall);
    float arc=fall*inversesqrt(max(.000001,fall*fall+lift*lift));
    p.z+=front*lift*mix(1.,arc,bend*.76);
    p.y+=mix(lift*.22,fall*(1.-arc),bend);
    return p;
  }
`
function drape(shader){
  shader.vertexShader=`
    attribute vec4 skirt;
    ${coatPanelGLSL}
    vec3 panel(vec3 p){
      vec3 scale=vec3(.474,skirt.z,.326);
      vec3 origin=vec3(0.,skirt.w,0.);
      return (coatPanel(p*scale+origin,skirt.xy)-origin)/scale;
    }
  `+shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=panel(position);')
    .replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      if(position.y<-.1){
        vec3 base=panel(position);
        vec3 du=panel(position+vec3(.002,0.,0.))-base;
        vec3 dv=panel(position+vec3(0.,.002,0.))-base;
        vec3 dw=panel(position+vec3(0.,0.,.002))-base;
        objectNormal=normalize(mat3(cross(dv,dw),cross(dw,du),cross(du,dv))*objectNormal);
      }
    `)
}
const coatShadow=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
coatShadow.onBeforeCompile=drape
export function hangingWool(fabric){
  const wool=fabric.clone()
  wool.onBeforeCompile=shader=>{
    fabric.onBeforeCompile(shader)
    drape(shader)
  }
  return wool
}
export function fitCoat(mesh){
  const geometry=mesh.geometry.clone()
  geometry.setAttribute('skirt',new T.InstancedBufferAttribute(new Float32Array(mesh.count*4),4).setUsage(T.DynamicDrawUsage))
  mesh.geometry=geometry
  mesh.customDepthMaterial=coatShadow
  mesh.addEventListener('dispose',()=>geometry.dispose())
}
export function moveCoat(mesh,actor){
  const data=mesh.geometry.attributes.skirt
  const left=actor.walking || actor.bend?actor.feet[0].hip:-actor.stance
  const right=actor.walking || actor.bend?actor.feet[1].hip:actor.stance
  // A raised thigh can pass horizontal on the wall. Limit the drape to
  // the available cloth before the tangent reverses across a right angle.
  // The coat moves with the chest. Measure each thigh in that frame
  // so a forward lean cannot push the coat back through the trousers.
  const slope=hip=>-Math.tan(T.MathUtils.clamp(hip-actor.chestPitch,-1.02,1.02))
  data.setXYZW(actor.coatIndex,slope(left),slope(right),.713+actor.drop,1.117-actor.drop/2)
  data.needsUpdate=true
}

// Use unbent pattern coordinates so wear stays on the same threads as a
// character moves. Both legs and the jacket share one level of weathering.
export const woolPieces={tunic:1,shirt:1,sleeve:2,walkingLeg:3,trouser:4,cuff:5}
export function wearWool(material){
  const compile=material.onBeforeCompile
  const key=material.customProgramCacheKey()
  material.customProgramCacheKey=()=>key+'-weathered'
  material.onBeforeCompile=shader=>{
    compile(shader)
    shader.vertexShader='attribute vec3 tailoring; varying vec3 pattern;\n'+
      shader.vertexShader.replace('fabric=position;', 'fabric=position; pattern=tailoring;')
    shader.fragmentShader='varying vec3 pattern;\n'+shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float piece=pattern.y;
      float age=.32+.68*fract(pattern.x*.737);
      float seed=pattern.x+pattern.z*.73;
      vec3 cloth=fabric;
      if(piece<1.5)cloth=cloth*vec3(.474,.713,.326)+vec3(0.,1.117,0.);
      // Sleeve coordinates already have their origin at the elbow.
      else if(piece>=2.5 && piece<3.5)cloth.y+=.515;
      else if(piece>=3.5 && piece<4.5)cloth=cloth*vec3(.195,.84,.204)+vec3(0.,.51,0.);
      float runs=sin(cloth.x*36.+cloth.z*21.+seed)*cos(cloth.y*42.-cloth.z*16.);
      float broken=sin(dot(cloth,vec3(83.,52.,-49.))+seed*7.)*.5+.5*runs;
      float relief=1.-smoothstep(.006,.026,length(fwidth(cloth)));
      float soil=0.,rub=0.,folds=0.;
      float clothHeight=cloth.y;
      if(piece<1.5){
        soil=.105*(1.-smoothstep(.76,.87,clothHeight+.026*broken));
        rub=.37*smoothstep(1.29,1.45,clothHeight)+.29*exp(-80.*abs(clothHeight-.771));
        folds=exp(-17.*abs(clothHeight-1.046))+.41*exp(-19.*abs(clothHeight-1.30));
      }else if(piece<2.5){
        rub=.82*exp(-21.*abs(clothHeight))+.27*smoothstep(.186,.31,clothHeight);
        folds=exp(-14.*abs(clothHeight));
      }else if(piece<4.5){
        float knee=exp(-16.*abs(clothHeight-.51))*smoothstep(.01,.077,cloth.z);
        soil=.38*(1.-smoothstep(.115,.4,clothHeight+.062*broken))+.12*knee;
        rub=.55*knee;
        folds=exp(-16.*abs(clothHeight-.51))+.92*exp(-26.*abs(clothHeight-.167));
      }else{
        rub=.72*(1.-smoothstep(-.005,.025,clothHeight));
      }
      // Height in metres on the unposed wool. Diagonal pull lines fan
      // from the armholes and die into the center fastening. The tucked
      // material above the belt has shorter, mostly vertical gathers.
      float nap=.00036*broken;
      if(piece<1.5){
        float side=abs(cloth.x);
        float across=smoothstep(.016,.113,side);
        float pullAngle=.44+.18*sin(seed+cloth.x*12.);
        float underarm=cloth.y-1.28-pullAngle*side+.005*broken+.013*cos(seed*3.+cloth.x*16.);
        float pull=exp(-19.*abs(underarm))*across;
        float bunch=exp(-21.*abs(cloth.y-1.071+.013*broken));
        float ridge=sin(underarm*91.+seed);
        float pleat=sin(cloth.x*134.+cloth.z*74.+seed+broken*1.2);
        nap+=.0036*pull*ridge+.0029*bunch*pleat;
        float hem=smoothstep(.76,.79,cloth.y)*(1.-smoothstep(.81,1.,cloth.y));
        nap+=.0028*hem*sin(cloth.x*69.+cloth.z*47.+seed+cloth.y*8.);
        float shade=.32*exp(-51.*abs(cloth.y-1.025));
        shade+=.37*across*smoothstep(.17,.231,side)*smoothstep(1.12,1.32,cloth.y);
        shade+=.21*smoothstep(1.382,1.443,cloth.y)*(1.-smoothstep(.08,.16,side));
        diffuseColor.rgb*=1.-shade;
      }else if(piece<2.5){
        float gathered=exp(-14.*abs(cloth.y+.032));
        float line=cloth.y+.54*cloth.z+.27*cloth.x+.004*broken;
        nap+=.0036*gathered*sin(line*122.+seed);
        nap+=.0026*smoothstep(.09,.23,cloth.y)*sin(78.*cloth.z+cloth.x*52.+cloth.y*21.+seed);
      }
      float wrinkle=sin(clothHeight*142.+cloth.z*32.+sin(cloth.x*26.+seed)*2.3+seed);
      #ifdef FLEXIBLE_WOOL
        float bunching=smoothstep(.015,.48,woolBend.x);
        float tension=smoothstep(.015,.45,-woolBend.x);
        float ridgePhase=fabric.y*92.+woolBend.y;
        // Smaller folds branch from each supported ridge. The broad
        // trough remains shaded when finer detail drops below one pixel.
        float crease=.5-.5*sin(ridgePhase);
        float branch=sin(2.*ridgePhase+.9*broken+seed);
        nap*=1.-.76*tension;
        nap+=.0024*bunching*branch;
        folds*=1.-.84*tension;
        diffuseColor.rgb*=1.-bunching*(.09+.32*crease*crease-.075*branch*relief);
      #endif
      nap+=.00135*folds*wrinkle;
      diffuseColor.rgb*=1.+relief*(.072*broken+.14*folds*wrinkle);
      diffuseColor.rgb+=vec3(.031,.032,.028)*age*rub*(1.+.46*broken*relief);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.32,.23,.135),soil*age*(1.+.35*broken*relief));
      `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      // Recover a surface gradient in view space after joint and coat
      // deformation. Fade before the smallest folds fall below a pixel.
      vec3 clothU=dFdx(-vViewPosition),clothV=dFdy(-vViewPosition);
      vec3 reciprocalU=cross(clothV,normal),reciprocalV=cross(normal,clothU);
      float area=dot(clothU,reciprocalU);
      vec3 slope=(dFdx(nap)*reciprocalU+dFdy(nap)*reciprocalV)*sign(area)/max(abs(area),1.e-10);
      float resolved=1.-smoothstep(.003,.012,length(fwidth(cloth)));
      normal=normalize(normal-resolved*slope/max(1.,length(slope)*1.65));
      `)
  }
  return material
}

// A continuous wool roll, in metres along local Y. Build both exposed
// ends from the same winding so the inner folds line up along the roll.
function blanketRadius(r,a,y){
  return r*(1+.025*Math.sin(3*a+6*y)+.019*Math.cos(5*a-4*y))
}

// Both bands follow the compressed blanket. Bridge the tiny wrinkles
// in the wool and turn the edges inward to meet the fabric.
export function bedrollBands(){
  const p=[],uv=[],index=[],edge=[]
  const sides=32
  for(const center of [-.106,.106]){
    const rows=[[-13,-3],[-13,2],[-12,3.4],[-10,3.6],[0,3.6],[10,3.6],[12,3.4],[13,2],[13,-3]]
    for(const [row,[offset,raise]] of rows.entries()){
      const y=center+offset*.001
      for(let i=0;i<=sides;i++){
        const a=i*2*Math.PI/sides
        const radius=blanketRadius(.064+raise*.001,a,y)
        const k=p.length/3
        p.push(radius*Math.sin(a),y,.95*radius*Math.cos(a))
        uv.push(offset*.004,i/sides*1.7)
        edge.push(offset+5*Math.sign(offset),i/sides*87*4.6,raise/3.6)
        if(row && i){
          const j=k-sides-1
          index.push(j-1,j,k,j-1,k,k-1)
        }
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('leatherPoint',new T.Float32BufferAttribute(edge,3))
  g.setIndex(index)
  g.computeVertexNormals()
  const n=g.attributes.normal,v=new T.Vector3(),w=new T.Vector3()
  for(let i=0;i<n.count;i+=sides+1){
    v.fromBufferAttribute(n,i).add(w.fromBufferAttribute(n,i+sides)).normalize()
    for(const j of [i,i+sides])n.setXYZ(j,v.x,v.y,v.z)
  }
  return g
}

export function bedroll(){
  const points=[],tones=[],uv=[],index=[]
  const sides=32
  function ring(sample){
    const start=points.length/3
    for(let i=0;i<=sides;i++){
      const a=i*2*Math.PI/sides
      const [r,y,c,v]=sample(a)
      const radius=blanketRadius(r,a,y)
      points.push(radius*Math.sin(a),y,.95*radius*Math.cos(a))
      tones.push(c,c,c)
      uv.push(i/sides,v)
      if(start && i){
        const k=start+i,j=k-sides-1
        if(start>sides+1)index.push(j-1,j,k)
        if(r>0)index.push(j-1,k,k-1)
      }
    }
  }
  function end(sign){
    for(let i=0;i<=22;i++){
      const t=sign<0?i/22:1-i/22
      ring(a=>{
        const seam=Math.pow(.5+.5*Math.cos(8*Math.PI*t-a),3)
        const lip=.211+.002*Math.sin(2*a+.4)+.0015*Math.cos(5*a)
        const depth=lip-.004*seam-.006*(1-t)
        return [.064*t,sign*(.201+t*(depth-.201)),.29+t*(.72-.63*seam),sign*(.211+.064*(1-t))]
      })
    }
  }
  end(-1)
  for(const y of [-.207,-.201,-.182,-.146,-.123,-.118,-.106,-.094,-.089,-.064,-.03,0,
    .03,.064,.089,.094,.106,.118,.123,.146,.182,.201,.207]){
    ring(a=>{
      const pull=1-T.MathUtils.smoothstep(Math.abs(Math.abs(y)-.106),.01,.035)
      const crease=Math.pow(.5+.5*Math.cos(a-2.6+.09*Math.sin(21*y)),50)
      return [.068-.004*pull-.002*crease+.0014*Math.sin(7*a+22*y),y,
        .97-.27*pull-.43*crease,y]
    })
  }
  end(1)
  const g=new T.BufferGeometry()
  for(const [name,array,size] of [['position',points,3],['color',tones,3],['uv',uv,2]])
    g.setAttribute(name,new T.Float32BufferAttribute(array,size))
  g.setIndex(index)
  g.computeVertexNormals()
  // Keep the UV split invisible under grazing light and give the
  // duplicated centers a shared axial normal, including the unused ends.
  const normal=g.attributes.normal
  const direction=new T.Vector3(),other=new T.Vector3()
  for(let i=0;i<normal.count;i+=sides+1){
    if(i===0 || i+sides===normal.count-1){
      for(let j=0;j<=sides;j++)normal.setXYZ(i+j,0,i===0?-1:1,0)
    }else{
      direction.fromBufferAttribute(normal,i).add(other.fromBufferAttribute(normal,i+sides)).normalize()
      for(const j of [i,i+sides])normal.setXYZ(j,direction.x,direction.y,direction.z)
    }
  }
  return g
}
