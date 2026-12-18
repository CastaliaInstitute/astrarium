import {legs,walk} from './draft.js'
import * as T from '../vendor/three.module.js'

// Half sections sampled radially from horse.bin in the shoulder
// and girth planes, in millimeters. Mirror around the spine.
export function harnessBand(collar){
  const path=collar?[
    [0,1720,328],[94,1702,336],[171,1650,360],[231,1591,386],
    [283,1529,413],[315,1457,446],[326,1380,480],[331,1299,516],
    [321,1211,556],[303,1104,603],[256,974,661],[133,926,683],[0,911,690]
  ]:[
    [0,1605,-89],[92,1592,-88],[175,1553,-87],[246,1496,-85],
    [300,1423,-82],[336,1340,-79],[354,1250,-76],[353,1155,-73],
    [331,1059,-69],[284,966,-66],[210,886,-63],[113,830,-61],[0,809,-60]
  ]
  const half=path.map(v=>new T.Vector3(...v).multiplyScalar(.001))
  const curve=new T.CatmullRomCurve3([...half,...half.slice(1,-1).reverse().map(p=>new T.Vector3(-p.x,p.y,p.z))],true)
  const axis=new T.Vector3(0,collar?.408:.036,collar?.913:.99935).normalize()
  // Axial position, outward offset and edge shading. Raised welts
  // surround the padded collar and the turned edges of the belly band.
  const profile=collar?[
    [-54,-9,.55],[-61,13,.78],[-52,38,.94],[-35,54,1],[-22,55,.93],
    [-17,51,.51],[-14,57,1.28],[-9,58,1.16],[-6,51,.64],[18,49,1],
    [35,39,.98],[39,39,.48],[42,43,1.12],[48,39,1],[55,16,.84],[48,-9,.61]
  ]:[
    [-47,-7,.6],[-48,9,.7],[-46,15,1.12],[-41,15,1],[-39,12,.55],
    [-36,14,.92],[36,14,.92],[39,12,.55],[41,15,1],[46,15,1.12],[48,9,.7],[47,-7,.6]
  ]
  const xyz=[],uv=[],colors=[],indices=[],n=profile.length,segments=96
  for(let i=0;i<segments;i++){
    const t=i/segments,center=curve.getPointAt(t)
    const outward=new T.Vector3().crossVectors(axis,curve.getTangentAt(t)).normalize()
    for(const [j,[width,depth,tone]] of profile.entries()){
      xyz.push(...center.clone().addScaledVector(axis,width*.001).addScaledVector(outward,depth*.001))
      uv.push(t,j/n)
      colors.push(tone,tone,tone)
      const a=i*n,b=(i+1)%segments*n,k=(j+1)%n
      indices.push(a+j,a+k,b+j,b+j,a+k,b+k)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

const smooth=T.MathUtils.smoothstep
const joints=[
  // parent, height, fore/aft position, lateral position, name in local metres
  [-1,0,0,0,'root'],[0,1.52,.52,0,'neck'],[1,2.02,.995,0,'head'],
  [2,2.132,1.023,-.078,'earL'],[2,2.132,1.023,.078,'earR'],
  [0,1.46,-.93,0,'dock'],[5,1.02,-1.08,0,'tail'],[6,.56,-1.15,0,'tip'],
  [0,1.24,0,0,'ribcage']
]

const firstLeg=joints.length
for(const [i,l] of legs.entries()){
  joints.push([0,1.19,l.hip,l.x,'upper'+i],[0,.57,l.knee,l.x,'lower'+i],
    [0,.122,l.ankle,l.x,'hoof'+i])
}
// Blend into the trunk above each leg and keep the hooves rigid.
function weights(x,y,z,tail){
  if(tail){
    const tip=1-smooth(y,.4,.79)
    const middle=1-smooth(y,.85,1.28)
    return [5,6,7,0,1-middle,middle-tip,tip,0]
  }
  const limb=(1-smooth(y,.89,1.27))*smooth(Math.abs(z),.22,.43)*smooth(Math.abs(x),.018,.095)
  if(limb>0){
    const index=firstLeg+3*((z>0?0:2)+(x>0?1:0))
    const lower=1-smooth(y,.44,.7)
    const foot=1-smooth(y,.125,.245)
    return [0,index,index+1,index+2,1-limb,limb*(1-lower),limb*(lower-foot),limb*foot]
  }
  const neck=smooth(y+.32*z,1.73,2.08)*smooth(z,.07,.51)
  const head=neck*smooth(z+.34*(y-2),.84,1.082)
  const ear=head*smooth(y,2.137,2.225)*smooth(Math.abs(x),.037,.071)
  if(neck>0) return [0,1,2,x<0?3:4,1-neck,neck-head,head-ear,ear]
  const chest=smooth(y,.83,1.04)*(1-smooth(y,1.43,1.68))*(1-smooth(Math.abs(z),.11,.51))
  return [0,8,0,0,1-chest,chest,0,0]
}

export function rigGeometry(source){
  const positions=[],colors=[],indices=[],bones=[],influences=[]
  const v=new T.Vector3(),color=new T.Color()
  function append(geometry,tail=false,shade=null){
    const base=positions.length/3
    for(let i=0;i<geometry.attributes.position.count;i++){
      v.fromBufferAttribute(geometry.attributes.position,i)
      positions.push(v.x,v.y,v.z)
      const w=weights(v.x,v.y,v.z,tail)
      bones.push(...w.slice(0,4))
      influences.push(...w.slice(4))
      if(shade===null){
        color.fromBufferAttribute(geometry.attributes.color,i)
        colors.push(color.r,color.g,color.b)
      }else colors.push(shade,shade,shade)
    }
    for(const i of geometry.index.array) indices.push(base+i)
  }
  append(source)
  const wisps=[],locks=[]
  function lock(points,width,tail,shade,fringe=false){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    // Split the silhouette into a tapered core and loose ends. The
    // lighter threads follow the same skeleton as their parent lock.
    locks.push({start:positions.length/3,rings:13,sides:6,tail,fringe,path})
    if(!fringe)wisps.push({path,width,tail,shade})
    const geometry=new T.TubeGeometry(path,12,width,5,false)
    const pos=geometry.attributes.position
    for(let i=0;i<pos.count;i++){
      const t=Math.floor(i/6)/12
      v.fromBufferAttribute(pos,i).lerp(path.getPointAt(t),.96*t**(tail?1.65:1.4))
      pos.setXYZ(i,v.x,v.y,v.z)
    }
    append(geometry,tail,shade)
    geometry.dispose()
  }
  for(let j=0;j<64;j++){
    // Fan outward below the dock, leaving a broken edge at the tips.
    const a=j*2.39996,r=Math.sqrt((j+.5)/64),x=Math.cos(a)*r,z=Math.sin(a)*r
    const wave=.023*Math.sin(3.7*j)
    lock([[.045*x,1.48,-.87],[.055*x,1.36,-1.015+.04*z],
      [.085*x+wave,.97,-1.115+.058*z],[.107*x-wave,.62,-1.15+.069*z],
      [.12*x+wave,.16+.17*r+.061*Math.sin(j*3),-1.22+.09*z]],
      .016+.006*(1-r),true,.103+.056*Math.sin(j))
  }
  // Crest height and half widths sampled from horse.bin every 5 cm
  // along the neck. Widths follow the sweep back toward the shoulder.
  const sections=[
    [1.660,.147,.241,.304],[1.695,.097,.210,.284],[1.731,.093,.176,.261],
    [1.768,.091,.143,.234],[1.805,.086,.145,.202],[1.850,.067,.130,.172],
    [1.896,.063,.114,.166],[1.941,.063,.102,.153],[1.984,.065,.102,.141],
    [2.020,.076,.108,.137],[2.056,.079,.112,.138],[2.090,.083,.115,.140],
    [2.117,.095,.121,.143],[2.143,.102,.127,.145],[2.168,.098,.131,.144],
    [2.195,.095,.132,.141]
  ]
  for(let j=0;j<80;j++){
    const u=15*j/79,i=Math.min(14,Math.floor(u)),z=.25+.05*u
    const [y,a,b,c]=sections[i].map((v,k)=>T.MathUtils.lerp(v,sections[i+1][k],u-i))
    const side=(j%2===0)!==(Math.sin(j*.51)>0)?1:-1,crest=.021+.006*Math.sin(3.1*u)+.004*Math.cos(j)
    const end=.59+.39*Math.sin(5.3*j)
    lock([[0,y-.026,z],[side*.024,y+crest,z-.013],
      [side*(a+.013),y-.05,z-.035],[side*(b+.01),y-.13,z-.091],
      [side*(b+end*(c-b)+.013),y-.13-.09*end,z-.091-.063*end]],
      .009+.003*Math.cos(j*2),false,.129+.068*Math.sin(j*1.9))
  }
  // Short, irregular locks sweep from the poll across the forehead.
  // Keep their roots between the ear joints, where the skull moves as one.
  for(let j=0;j<42;j++){
    const u=j/41-.5,wave=.006*Math.sin(j*2.76)
    const x=.063*u,part=.023+.048*u
    const z=1.239+.041*Math.cos(3.73*j)-.056*Math.abs(u)
    const y=2.115-.66*(z-1.24)-.009*Math.abs(u)
    lock([[x,2.183,1.042],[x+wave,2.218+wave,1.071],
      [part,2.194+wave,1.132],[part+.022+wave,y+.039,z-.039],
      [part+.024+wave*2,y+.009,z]],.0037+.0013*Math.cos(2.32*j),false,.115+.076*Math.sin(1.37*j),true)
  }
  // Interleave smaller locks between the crests. Keep their roots
  // embedded and spread their tips along the neck rather than fanning
  // them straight out from the skin. Closed triangular cross sections
  // stay visible as the horse turns in the model viewer.
  for(const [j,{path,width,tail,shade}] of wisps.entries()){
    const count=tail?2:4
    const direction=Math.sign(path.points.at(-1).x)
    const frames=path.computeFrenetFrames(9,false)
    for(let strand=0;strand<count;strand++){
      const phase=2.4*j+3.71*strand
      const spread=(strand+.5)/count-.5
      const base=positions.length/3
      locks.push({start:base,rings:10,sides:3,tail,path})
      const light=shade*(1.12+.59*Math.cos(phase))
      for(let k=0;k<=9;k++){
        const t=k/9,center=path.getPointAt(t)
        const wave=Math.sin(phase+6*t)
        const separation=width*(1.12+.36*wave)*smooth(t,0,.24)
        if(tail){
          center.x+=separation*Math.cos(phase)+.014*t*wave
          center.z+=separation*Math.sin(phase)
          center.y+=.052*t*t*Math.sin(phase)
        }else{
          center.x+=direction*separation
          center.y+=t*(.025*Math.sin(phase)+.005*wave)
          center.z+=smooth(t,0,.32)*(.046*spread+.006*wave)+.014*t*Math.sin(phase)
        }
        const radius=(tail?.0036:.0026)*(1-.94*t*t)
        const skin=weights(center.x,center.y,center.z,tail)
        for(let q=0;q<3;q++){
          const a=phase+q*2*Math.PI/3
          v.copy(center).addScaledVector(frames.normals[k],radius*Math.cos(a))
            .addScaledVector(frames.binormals[k],radius*Math.sin(a))
          positions.push(v.x,v.y,v.z)
          colors.push(light,light,light)
          bones.push(...skin.slice(0,4))
          influences.push(...skin.slice(4))
          if(k){
            const row=base+3*k,a=row+q,b=row+(q+1)%3
            indices.push(a-3,b-3,a,a,b-3,b)
          }
        }
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4))
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(influences,4))
  // Two relative shapes sample a travelling wave. Blend them before
  // skinning so the loose tips lag the roots in both lit and shadow passes.
  const sway=[new Float32Array(positions.length),new Float32Array(positions.length)]
  for(const {start,rings,sides,tail,fringe,path} of locks){
    const root=path.points[0],tip=path.points.at(-1)
    const side=Math.sign(tip.x)
    for(let k=1;k<rings;k++){
      const t=k/(rings-1)
      const phase=(tail?root.x*12:root.z*4.2)-1.64*t
      const amplitude=t*t*(tail?.026:fringe?.004:.012)
      for(let mode=0;mode<2;mode++){
        const d=amplitude*(mode?Math.cos(phase):Math.sin(phase))
        for(let j=0;j<sides;j++){
          const i=3*(start+k*sides+j)
          sway[mode][i]=tail?d:fringe?d*.8:d*.22
          sway[mode][i+1]=tail?0:d*.48*side
          sway[mode][i+2]=tail?d*.26*side:fringe?0:d*.8*side
        }
      }
    }
  }
  geometry.morphTargetsRelative=true
  geometry.morphAttributes.position=sway.map(values=>new T.BufferAttribute(values,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  // Smooth shading across the irregular triangles of the decimated body.
  // Keep the actual silhouette, hoof contacts and separate mane locks intact.
  const normal=geometry.attributes.normal
  const count=source.attributes.position.count
  const sums=new Float32Array(count*3)
  for(let pass=0;pass<3;pass++){
    sums.fill(0)
    const faces=source.index.array
    for(let i=0;i<faces.length;i+=3){
      for(let j=0;j<3;j++){
        const a=faces[i+j],b=faces[i+(j+1)%3]
        if(normal.getX(a)*normal.getX(b)+normal.getY(a)*normal.getY(b)+
          normal.getZ(a)*normal.getZ(b)<.75) continue
        for(let k=0;k<3;k++){
          sums[a*3+k]+=normal.array[b*3+k]
          sums[b*3+k]+=normal.array[a*3+k]
        }
      }
    }
    for(let i=0;i<count;i++){
      v.fromArray(sums,i*3).addScaledVector(v3.fromBufferAttribute(normal,i),6).normalize()
      normal.setXYZ(i,v.x,v.y,v.z)
    }
  }
  source.dispose()
  return geometry
}

// Sample in bind space so the coat follows the neck, head and ribcage.
// Mipmaps suppress individual hair strokes at field viewing distances.
let grain
function coatMaterial(coat,phase){
  if(!grain){
    const bytes=new Uint8Array(256*256)
    let state=1863
    for(let i=0;i<bytes.length;i++){
      state=(Math.imul(1664525,state)+1013904223)>>>0
      bytes[i]=state>>>24
    }
    grain=new T.DataTexture(bytes,256,256,T.RedFormat)
    grain.wrapS=grain.wrapT=T.RepeatWrapping
    grain.magFilter=T.LinearFilter
    grain.minFilter=T.LinearMipmapLinearFilter
    grain.generateMipmaps=true
    grain.needsUpdate=true
  }
  const material=new T.MeshStandardMaterial({color:coat,vertexColors:true,roughness:.61})
  material.onBeforeCompile=shader=>{
    shader.uniforms.coatGrain={value:grain}
    shader.uniforms.marking={value:phase===0?1:0}
    shader.vertexShader='varying vec3 bindPoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n bindPoint=position;')
    shader.fragmentShader='varying vec3 bindPoint; uniform sampler2D coatGrain; uniform float marking;\n'+
      shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 p=bindPoint;
        vec2 flank=vec2(p.z-.6*p.x,p.y+.34*p.x);
        vec2 leg=vec2(p.y,p.z+.75*p.x);
        float body=smoothstep(.64,1.18,p.y);
        vec2 uv=mix(leg,flank,body);
        float fibre=texture2D(coatGrain,uv*vec2(.35,2.8)).r-.5;
        float mottle=texture2D(coatGrain,flank*.037).r-.5;
        float down=1.-smoothstep(.88,1.42,p.y);
        diffuseColor.rgb*=vec3(1.,1.+.22*down,1.+.38*down)*(1.04+.43*fibre+.23*mottle);
        float edge=mottle*.025+fibre*.012;
        float sock=(1.-smoothstep(.25,.273,p.y+edge))*
          smoothstep(.08,.095,p.y)*step(.05,p.x)*step(p.z,-.52);
        float bridge=abs(p.x+.009*sin(23.*p.z))+.32*edge;
        float blaze=(1.-smoothstep(.029,.038,bridge))*smoothstep(1.14,1.21,p.z)*
          smoothstep(2.59,2.63,p.y+.48*p.z)*(1.-smoothstep(1.54,1.61,p.z));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.7,.625,.505)*(1.+.36*fibre+.19*mottle),
          marking*max(blaze,sock));
        // Keep both eye sockets and the soft muzzle shading on the
        // moving skin. The nearer rigid inserts supply the wet highlights.
        vec3 eye=(vec3(abs(p.x),p.yz)-vec3(.148,2.029,1.18))/vec3(.07,.044,.064);
        vec3 nose=(vec3(abs(p.x),p.yz)-vec3(.102,1.819,1.56))/vec3(.076,.045,.065);
        float socket=exp(-dot(eye,eye));
        eye.y-=1.06;
        float ridge=exp(-dot(eye,eye)*1.32);
        diffuseColor.rgb*=1.-.69*socket+.18*ridge-.63*exp(-dot(nose,nose));
        if(p.y<.078) diffuseColor.rgb=vec3(.045,.034,.026)*(1.+.27*mottle);
      `)
  }
  return material
}

export function createHorse(geometry,coat,placement,phase,attachments,draft){
  const material=coatMaterial(coat,phase)
  const body=new T.SkinnedMesh(geometry,material)
  body.name='Horse'
  body.castShadow=body.receiveShadow=true
  const bones=[]
  for(const [parent,y,z,x,name] of joints){
    const bone=new T.Bone()
    bone.name=name
    bone.position.set(x,y,z)
    if(parent>=0){
      const [,py,pz,px]=joints[parent]
      bone.position.sub(v3.set(px,py,pz))
      bones[parent].add(bone)
    }else body.add(bone)
    bones.push(bone)
  }
  body.bind(new T.Skeleton(bones))
  placement.decompose(body.position,body.quaternion,body.scale)
  // All head accessories are authored relative to the same poll pivot.
  const poll=new T.Matrix4().makeTranslation(0,2.02,.995)
  const inverse=poll.clone().invert()
  const headTransform=new T.Matrix4(),neckTransform=new T.Matrix4()
  const [,neck,head,left,right,dock,tail,tip,chest]=bones
  const chains=legs.map((_,i)=>bones.slice(firstLeg+3*i,firstLeg+3*i+3))
  let drinking=false
  function animate(seconds,pose){
    let beat=0
    if(draft){
      beat=walk(chains,seconds,draft.x,draft.z,draft.height,placement)
      placement.decompose(body.position,body.quaternion,body.scale)
      pose(draft.harness,placement)
    }
    const t=seconds+phase
    const lower=(.5+.5*Math.sin(.84*t-.77))**3
    const glance=Math.sin(.58*t+.7)*.148+.05*Math.sin(1.43*t)
    const flick=Math.exp(-18*(1-Math.cos(2.35*t)))
    const swish=Math.sin(5.7*t)*(.075+.45*(.5+.5*Math.sin(1.13*t))**5)
    neck.rotation.set((draft?.056:.237)*lower+.018*Math.sin(2.03*t)+.054*Math.sin(2*beat),glance,.014*Math.sin(.63*t))
    head.rotation.set(.124*lower+.044*Math.sin(1.29*t),.48*glance,-.024*Math.cos(.8*t))
    if(drinking){
      const reach=T.MathUtils.smoothstep(seconds,8.4,10.55)
      neck.rotation.x+=reach*(.78-neck.rotation.x)
      neck.rotation.y+=reach*(.17-neck.rotation.y)
      neck.rotation.z*=1-reach
      head.rotation.x+=reach*(.4+.007*Math.sin((seconds-10.55)*7)*T.MathUtils.smoothstep(seconds,10.55,10.95)-head.rotation.x)
      head.rotation.y*=1-reach
      head.rotation.z*=1-reach
    }
    left.rotation.z=.073+.34*flick
    right.rotation.z=-.07-.27*Math.exp(-15*(1-Math.cos(2.13*t+.63)))
    const ripple=2.4*t+.56*Math.sin(.58*t+.7)
    const stride=draft?.4:0
    body.morphTargetInfluences[0]=.34*Math.cos(ripple)+stride*Math.cos(2*beat-.39)+.4*swish
    body.morphTargetInfluences[1]=.34*Math.sin(ripple)+stride*Math.sin(2*beat-.39)
    dock.rotation.z=.55*swish
    tail.rotation.z=.8*swish+.2*Math.sin(5.7*t-.64)*(.08+.35*lower)
    tip.rotation.z=.7*swish+.13*Math.sin(5.7*t-1.16)
    chest.scale.x=1+.017*Math.sin(2.03*t)
    neck.updateMatrix()
    head.updateMatrix()
    neckTransform.multiplyMatrices(placement,neck.matrix)
    headTransform.multiplyMatrices(neckTransform,head.matrix).multiply(inverse)
    pose(attachments,headTransform)
  }
  return {body,animate,drinkAt(){
    // Project the lower lip from the same head transform as the bridle.
    drinking=true
    animate(10.55,()=>{})
    return new T.Vector3(0,1.7163,1.6487).applyMatrix4(headTransform)
  },dispose(){
    body.skeleton.dispose()
    material.dispose()
  }}
}
const v3=new T.Vector3()
