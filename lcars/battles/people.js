import * as T from '../vendor/three.module.js'

// Built by scripts/build_gettysburg_people.py from CC0 MakeHuman core assets.
// The town portraits occupy slots 3–5 in the binary bundle.
export const fieldFaces=[0,1,2,6,7,8]
// The source heads are open between the lips. A recessed surface keeps
// light from the neck or far cheek out of the gap as the jaw moves.
function mouthInterior(mesh){
  const position=mesh.attributes.position,color=mesh.attributes.color
  const count=position.count,n=24
  const xyz=new Float32Array(position.array.length+3*(n+1))
  const rgb=new Uint8Array(xyz.length)
  xyz.set(position.array)
  rgb.set(color.array)
  const index=new Uint16Array(mesh.index.count+n*3)
  index.set(mesh.index.array)
  mesh.userData.skinVertices=count
  xyz.set([0,-.075,.085],3*count)
  rgb.set([8,3,3],3*count)
  for(let i=0;i<n;i++){
    const a=i*2*Math.PI/n,x=Math.cos(a)
    xyz.set([.028*x,-.075+.014*Math.sin(a),.077-.01*x*x],3*(count+i+1))
    rgb.set([14,5,4],3*(count+i+1))
    index.set([count,count+1+i,count+1+(i+1)%n],mesh.index.count+3*i)
  }
  mesh.setAttribute('position',new T.BufferAttribute(xyz,3))
  mesh.setAttribute('color',new T.BufferAttribute(rgb,3,true))
  mesh.setIndex(new T.BufferAttribute(index,1))
}

// The hand scan ends on an open loop. Round it into the sleeve so
// turning the palm toward the viewer cannot expose the mesh interior.
function closeWrist(mesh){
  const edges=new Map(),ix=mesh.index.array
  const {position,color}=mesh.attributes
  const n=position.count
  for(let i=0;i<ix.length;i++){
    const a=ix[i],b=ix[i%3===2?i-2:i+1]
    if(!edges.delete(b*n+a))edges.set(a*n+b,[a,b])
  }
  const xyz=Array.from(position.array),rgb=Array.from(color.array),triangles=Array.from(ix)
  const ring=new Map()
  for(const [a] of edges.values()){
    if(position.getY(a)<.01)throw Error('Unexpected opening outside wrist')
    ring.set(a,xyz.length/3)
    xyz.push(position.getX(a)*.78,.025,position.getZ(a)*.78)
    for(let j=0;j<3;j++)rgb.push(Math.round(color.array[3*a+j]*.68))
  }
  const tip=xyz.length/3
  xyz.push(0,.031,0)
  rgb.push(85,85,85)
  for(const [a,b] of edges.values()){
    const c=ring.get(a),d=ring.get(b)
    triangles.push(b,a,c,b,c,d,d,c,tip)
  }
  mesh.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  mesh.setAttribute('color',new T.Uint8BufferAttribute(rgb,3,true))
  mesh.setIndex(triangles)
}

export async function readPeople(){
  const [response,bake]=await Promise.all([fetch('./people.bin'),fetch('./occlusion.bin')])
  if(!bake.ok) throw Error('Missing figure shading')
  const ao=new Uint8Array(await bake.arrayBuffer())
  let vertex=0
  if(!response.ok) throw Error('Missing figure meshes')
  const buffer=await response.arrayBuffer()
  const view=new DataView(buffer)
  let cursor=0
  function geometry(isHead=false){
    const count=view.getUint32(cursor,true),length=view.getUint32(cursor+4,true)
    cursor+=8
    const positions=Float32Array.from(new Int16Array(buffer,cursor,count*3),n=>n*.0001)
    cursor+=count*6
    const colors=new Uint8Array(buffer,cursor,count*3)
    for(let i=0;i<count;i++){
      const k=3*i,shadow=ao[vertex++]/255
      colors[k]*=shadow
      colors[k+1]*=shadow
      colors[k+2]*=shadow
      if(isHead){
        // Recess the scanned socket under the articulated lid. Keep
        // the bridge, brow and cheek fixed beyond the orbital crease.
        const lateral=Math.abs(positions[k])-eyes[eyes.length-1]
        const vertical=positions[k+1]+.001
        const socket=Math.hypot(lateral/.017,vertical/.010)
        const inset=(1-T.MathUtils.smoothstep(socket,.38,1.14))*
          T.MathUtils.smoothstep(positions[k+2],.073,.088)
        positions[k+2]-=.0028*inset
        const narrowing=T.MathUtils.smoothstep(-positions[k+1],.104,.158)
        positions[k]*=1-.41*narrowing
        positions[k+2]*=1-.26*narrowing
        // The source cut includes the tops of the shoulders behind
        // the ears. Tuck those ends inside the separate articulated neck.
        const tuck=T.MathUtils.smoothstep(-positions[k+1],.074,.149)*
          (1-T.MathUtils.smoothstep(positions[k+2],.017,.048))
        positions[k]*=1-.37*tuck
        positions[k+2]=T.MathUtils.lerp(positions[k+2],-.012,.57*tuck)
        // Round the nape into the neck. Remove the flared cut edge below
        // the ears without narrowing the chin or flattening the jawline.
        const depth=-positions[k+1]
        const blend=T.MathUtils.smoothstep(depth,.074,.127)*
          (1-T.MathUtils.smoothstep(positions[k+2],.008,.052))
        const radius=Math.hypot(positions[k],positions[k+2]+.021)
        const target=.053-.026*T.MathUtils.smoothstep(depth,.088,.143)
        const scale=T.MathUtils.lerp(1,Math.min(1,target/Math.max(.023,radius)),blend)
        positions[k]*=scale
        positions[k+2]=(positions[k+2]+.021)*scale-.021+.012*blend
        for(let c=0;c<3;c++)colors[k+c]=T.MathUtils.lerp(colors[k+c],171-48*T.MathUtils.smoothstep(depth,.102,.135),blend)
      }
    }
    cursor+=count*3+(count%2)
    const indices=new Uint16Array(buffer,cursor,length)
    cursor+=length*2
    const mesh=new T.BufferGeometry()
    mesh.setAttribute('position',new T.BufferAttribute(positions,3))
    mesh.setAttribute('color',new T.BufferAttribute(colors,3,true))
    mesh.setIndex(new T.BufferAttribute(indices,1))
    if(isHead)mouthInterior(mesh)
    else closeWrist(mesh)
    mesh.computeVertexNormals()
    if(isHead)softenNape(mesh)
    return mesh
  }
  const shapes={},eyes=[]
  for(let i=0;i<9;i++){
    eyes.push(view.getFloat32(cursor,true))
    cursor+=4
    shapes['face'+i]=geometry(true)
  }
  shapes.leftHand=geometry()
  const right=shapes.rightHand=shapes.leftHand.clone().scale(-1,1,1)
  const ix=right.index.array
  for(let i=0;i<ix.length;i+=3) [ix[i],ix[i+2]]=[ix[i+2],ix[i]]
  if(cursor!==buffer.byteLength || vertex!==ao.length) throw Error('Inconsistent figure bundle')
  return {shapes,eyes}
}

// A loose hand at the end of a swing. Bend around successive knuckles
// with a deeper curl on the little-finger side and a separate thumb arc.
export function relaxedHand(hand,side){
  const g=hand.clone(),p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const z=p.getZ(i),y=p.getY(i)
    let x=-side*p.getX(i),h=-y
    const thumb=T.MathUtils.smoothstep(z,.045,.065)
    const small=1-T.MathUtils.smoothstep(z,-.045,.042)
    // Apply the distal rotation first so its axis follows the base joint.
    // The knuckle row runs diagonally through the scan. Bending around
    // one common X axis would stretch the index and pinch the little finger.
    const axis=-.009-.45*z
    const short=T.MathUtils.smoothstep(-z,.029,.043)
    for(const [pivot,center,angle] of [[.164-.028*short,axis+.015,.18],
      [.14-.02*short,axis+.004,.34],[.102-.009*short,axis,.42]]){
      const a=angle*(.74+.66*small)*(1-thumb)*T.MathUtils.smoothstep(h,pivot-.009,pivot+.009)
      const u=h-pivot,v=x-center
      x=center+v*Math.cos(a)+u*Math.sin(a)
      h=pivot+u*Math.cos(a)-v*Math.sin(a)
    }
    // The open scan fans out beyond the knuckles. Ease the fingers
    // together at the tips, with the thumb resting across the palm.
    const gather=T.MathUtils.smoothstep(-y,.098,.179)*(1-thumb)
    p.setXYZ(i,-side*(x+.023*thumb),-h,z*(1-.12*gather)-.017*thumb)
  }
  g.computeVertexNormals()
  hand.morphAttributes.position=[p]
  hand.morphAttributes.normal=[g.attributes.normal]
  if(side<0){
    const touch=strapContact(hand)
    hand.morphAttributes.position.push(touch.attributes.position)
    hand.morphAttributes.normal.push(touch.attributes.normal)
  }
}

// The four finger pads approach the strap at different distances in the
// lifted pose. Ease from the palm into each finger, keeping the wrist fixed.
function strapContact(hand){
  const g=hand.clone(),p=g.attributes.position
  const ease=T.MathUtils.smoothstep
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const index=ease(z,.010,.017)
    const middle=ease(z,-.016,-.012)
    const engage=ease(-y,.097,.122)*(1-ease(z,.047,.063))
    const angle=(.13+.04*middle+.48*index)*engage
    const u=-y-.105,v=x-.008
    p.setXYZ(i,.008+v*Math.cos(angle)+u*Math.sin(angle),
      -.105-u*Math.cos(angle)+v*Math.sin(angle),z-.011*index*ease(-y,.106,.17))
  }
  g.computeVertexNormals()
  return g
}

// Rings provide the cut. The closing column repeats the first vertex so the
// weave wraps the sleeve and torso without interpolating across the UV seam.
export function tailor(rings,folds=1,sides=32){
  const mesh=new T.BufferGeometry(),vertices=[],indices=[],colors=[],uv=[]
  for(const [j,[y,width,depth,offset=0]] of rings.entries()){
    for(let i=0;i<=sides;i++){
      const a=i*2*Math.PI/sides
      const tension=Math.sin(7*a+2*y)+.42*Math.sin(11*a-6*y)+.64*Math.sin(4*a+3*j)
      const fold=folds*.035*tension
      const sag=(Math.sin(a*2+y*3)*.016+Math.cos(a*3-y)*.009)*Math.min(1,width*5)
      const seam=Math.pow(Math.abs(Math.sin(a)),60)
      const pinch=folds*.031*seam
      vertices.push(width*Math.sin(a)*(1+fold-pinch),y+fold*.105*Math.min(1,width*5)+sag*folds,offset+depth*Math.cos(a)*(1+fold))
      const shade=.89+Math.min(.11,fold*2.1)-pinch*4
      colors.push(shade,shade,shade)
      uv.push(i/sides, y+.5)
      if(j && i<sides){
        const u=(j-1)*(sides+1)+i,v=u+1
        indices.push(u,v,v+sides+1,u,v+sides+1,u+sides+1)
      }
    }
  }
  mesh.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  mesh.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  mesh.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  mesh.setIndex(indices)
  tailorNormals(mesh,sides)
  return mesh
}

// Rejoin the normals on either side of the UV split after fitting a garment.
export function tailorNormals(mesh,sides=32){
  mesh.computeVertexNormals()
  const normal=mesh.attributes.normal
  const a=new T.Vector3(),b=new T.Vector3()
  for(let j=0;j<normal.count/(sides+1);j++){
    const first=j*(sides+1),last=first+sides
    a.fromBufferAttribute(normal,first).add(b.fromBufferAttribute(normal,last)).normalize()
    normal.setXYZ(first,a.x,a.y,a.z)
    normal.setXYZ(last,a.x,a.y,a.z)
  }
}

// Soft luggage follows a closed loop from the shoulder to the opposite hip.
export function blanketGeometry(segments=62,sides=12){
  const curve=new T.CatmullRomCurve3([
    [-.135,1.435,-.135],[-.158,1.486,.008],[-.154,1.397,.158],
    [-.041,1.243,.205],[.163,1.04,.16],[.216,.951,.033],
    [.187,.995,-.155],[.024,1.193,-.194]
  ].map(([x,y,z])=>new T.Vector3(x,y,z)),true)
  const g=new T.TubeGeometry(curve,segments,.058,sides,true)
  const pos=g.attributes.position,colors=[],v=new T.Vector3()
  for(let i=0;i<pos.count;i++){
    const t=Math.floor(i/(sides+1))/segments
    const center=curve.getPointAt(t)
    const pinch=Math.abs(t-.54)<.024 || Math.abs(t-.165)<.019
    v.fromBufferAttribute(pos,i).sub(center)
    v.multiplyScalar((pinch?.8:1)+.038*Math.sin(191*t+i%(sides+1))+.04*Math.cos(i%(sides+1)*2.4))
    v.add(center)
    pos.setXYZ(i,v.x,v.y,v.z)
    const tone=pinch?.14:.83+.13*Math.sin(t*90)
    colors.push(tone,tone,tone)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return g
}

// Profile rows are in metres about the hat band. Angle zero faces forward.
// Keep the seam duplicated for the weave, with matching normals on each edge.
function hatSurface(rows,point,closed=true){
  const steps=40,xyz=[],uv=[],faces=[]
  for(let j=0;j<rows.length;j++) for(let i=0;i<=steps;i++){
    const u=i/steps,k=xyz.length/3
    xyz.push(...point(rows[j],u))
    uv.push(u,j/(rows.length-1))
    if(i && j) faces.push(k-steps-2,k-steps-1,k,k-steps-2,k,k-1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(faces)
  g.computeVertexNormals()
  if(closed){
    const n=g.attributes.normal
    for(let i=0;i<n.count;i+=steps+1){
      const v=new T.Vector3().fromBufferAttribute(n,i)
        .add(new T.Vector3().fromBufferAttribute(n,i+steps)).normalize()
      for(const k of [i,i+steps]) n.setXYZ(k,v.x,v.y,v.z)
    }
  }
  return g
}

// Give the single-sided crowd shader a lower surface and a narrow
// finished edge. Preserve the upper vertices and their original UVs.
function boundEdge(surface,columns,thickness,wrap){
  const {position,normal,uv}=surface.attributes
  const count=position.count
  const xyz=Array.from(position.array),normals=Array.from(normal.array),tex=Array.from(uv.array)
  const faces=Array.from(surface.index.array)
  for(let i=0;i<count;i++){
    xyz.push(position.getX(i),position.getY(i)-thickness,position.getZ(i))
    normals.push(-normal.getX(i),-normal.getY(i),-normal.getZ(i))
    tex.push(uv.getX(i),uv.getY(i))
  }
  for(let i=0;i<surface.index.count;i+=3)
    faces.push(faces[i]+count,faces[i+2]+count,faces[i+1]+count)
  const edge=(i,j)=>{
    const k=xyz.length/3
    const dx=position.getX(j)-position.getX(i),dz=position.getZ(j)-position.getZ(i)
    const length=Math.hypot(dx,dz)
    for(const index of [i,j,i+count,j+count]){
      xyz.push(xyz[3*index],xyz[3*index+1],xyz[3*index+2])
      normals.push(-dz/length,0,dx/length)
      tex.push(tex[index*2],tex[index*2+1]+(index>=count?.015:0))
    }
    faces.push(k,k+2,k+1,k+1,k+2,k+3)
  }
  // RingGeometry walks the outer loop in the opposite direction to
  // hatSurface. The visor also has two open ends along the sides.
  for(let i=count-columns;i<count-1;i++)wrap?edge(i,i+1):edge(i+1,i)
  if(!wrap)for(let i=0;i<count-columns;i+=columns){
    edge(i+columns,i)
    edge(i+columns-1,i+2*columns-1)
  }
  surface.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  surface.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  surface.setAttribute('uv',new T.Float32BufferAttribute(tex,2))
  surface.setIndex(faces)
  return surface
}

export function headwear(){
  const ring=([y,r],u)=>{
    const a=u*2*Math.PI
    return [.099*r*Math.sin(a),y-.007*Math.cos(a),.118*r*Math.cos(a)]
  }
  const band=hatSurface([[-.005,.97],[-.004,1.01],[.013,1.014],[.015,.976]],ring)
  const felt=hatSurface([[-.005,.98],[.017,.97],[.045,.963],[.079,.951],
    [.101,.93],[.109,.89],[.113,.81],[.112,.73],[.101,.6],[.087,.44],[.085,.21],[.084,0]],
    ([y,r],u)=>{
      const a=u*2*Math.PI,s=Math.sin(a),c=Math.cos(a)
      const high=T.MathUtils.smoothstep(y,.021,.11)
      const pinch=Math.exp(-((Math.abs(a-Math.PI)-2.54)**2)/.095)
      return [.099*r*s*(1-high*.21*pinch),y+high*r*(.007*Math.sin(3*a)-.006*c),
        .118*r*c*(1-.084*high*pinch)-high*.008]
    })
  const cap=hatSurface([[-.006,.98],[.014,.99],[.026,1.034],[.039,1.061],
    [.053,1.046],[.069,.99],[.079,.956],[.083,.97],[.086,.953],[.087,.89],[.082,.67],[.08,.32],[.08,0]],
    ([y,r],u)=>{
      const a=u*2*Math.PI,c=Math.cos(a),s=Math.sin(a)
      const rise=T.MathUtils.smoothstep(y,.008,.086)
      const fullness=Math.sin(Math.PI*rise)
      // A diagonal crease runs out of the band and dissipates at the welt.
      const fold=Math.sin(3*a+61*y+.62*Math.sin(a*5))
      const tuck=fullness*(.005*Math.sin(7*a+y*41)+.003*Math.cos(11*a-y*70)
        -.006*Math.exp(-fold*fold*9))
      return [(.098*r+tuck)*s+.005*rise,y-r*c*(.007+.02*rise)+tuck*.57,
        (.117*r+tuck)*c+.021*rise]
    })
  const visor=hatSurface([0,.18,.53,.87,.98,1],(t,u)=>{
    const a=(.5-u)*2.34,s=Math.sin(a),c=Math.cos(a)
    // Start inside the band at every angle, then roll down at the lip.
    return [.097*s*(1+.092*t+.025*Math.sin(Math.PI*t)),-.007*c-.019*s*s*t*t-.022*t*t-(t===1?.002:0),
      .116*c+t*(.058*c-.007)]
  },false)
  // A folded leather strap curves from button to button above the bill.
  // The section turns back into the band under each rolled edge.
  const capStrap=hatSurface([[-.007,-.002],[-.007,.0026],[-.0061,.0034],
    [-.005,.003],[-.0046,.0026],[-.004,.003],[.004,.003],[.0046,.0026],
    [.005,.003],[.0061,.0034],[.007,.0026],[.007,-.002]],([dy,depth],u)=>{
    const a=(u-.5)*2.44,c=Math.cos(a),s=Math.sin(a)
    const r=depth+.0011*Math.exp(-((a-.13)**2)/.018)
    return [(.1002+r)*s,.006-.007*c+dy,(.1195+r)*c]
  },false)
  return {cap,capStrap,wideCrown:felt,hatBand:band,visor:boundEdge(visor,41,.003,false)}
}

export function feltBrim(){
  const g=new T.RingGeometry(.073,.187,44,6).rotateX(-Math.PI/2)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)
    const curve=1.12*x*x-.61*z*z+.014*Math.sin(27*x+7*z)
    p.setXYZ(i,x,curve,z*1.07)
  }
  g.computeVertexNormals()
  return boundEdge(g,45,.004,true)
}

// Skin detail follows the head in local metres. Filter the smallest scales
// as the face recedes to keep pores and freckles from sparkling in motion.
export const skinGLSL=`
      float cell(vec2 p){
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1017,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float mottling(vec2 p){
        vec2 i=floor(p),u=fract(p);
        u=u*u*(3.-2.*u);
        return mix(mix(cell(i),cell(i+vec2(1,0)),u.x),
          mix(cell(i+vec2(0,1)),cell(i+vec2(1)),u.x),u.y);
      }
      float spot(vec2 p,vec2 center,vec2 extent){
        vec2 d=(p-center)/extent;
        return exp(-dot(d,d));
      }
    // Masks in millimetres on the undeformed head.
    float skinRoughness(vec3 cheek){
      vec2 p=vec2(abs(cheek.x),cheek.y)*1000.;
      float oil=spot(p,vec2(0,-22),vec2(15,29))+
        .72*spot(p,vec2(0,27),vec2(44,18))+.53*spot(p,vec2(38,-24),vec2(17,10));
      return .68-.21*clamp(oil,0.,1.)*smoothstep(.04,.081,cheek.z);
    }
    vec3 skinTint(vec3 cheek,float variation){
      vec2 uv=vec2(atan(cheek.x,cheek.z)*.094,cheek.y);
      float mm=max(length(dFdx(uv)),length(dFdy(uv)))*1000.;
      vec2 patchUV=uv+variation;
      float flush=mottling(patchUV*95.)-.5;
      float fine=mottling(patchUV*460.);
      float grain=(fine-.5)*(1.-smoothstep(1.,4.,mm));
      vec2 p=vec2(abs(cheek.x),cheek.y)*1000.;
      float front=smoothstep(.032,.082,cheek.z);
      float blush=spot(p,vec2(41,-31),vec2(24,17))+.83*spot(p,vec2(0,-42),vec2(17,13));
      float lips=spot(p,vec2(0,-77),vec2(23,6));
      float socket=spot(p,vec2(31,-7),vec2(19,6));
      float line=spot(p,vec2(29,-10.-.008*pow(abs(p.x-30.),2.)),vec2(17,1.35));
      float fold=spot(p,vec2(19.-.42*(p.y+49.),-64),vec2(1.8,16));
      float detail=1.-smoothstep(.65,2.6,mm);
      float age=.38+.62*variation;
      float arch=p.y-15.+.012*pow(abs(p.x-32.),2.)-.85*flush;
      float brow=spot(vec2(p.x,arch),vec2(32,0),vec2(19,3.9));
      // Hair direction changes from nose to temple.
      float strand=mottling(vec2(p.x-.052*p.x*arch,arch*.23)+variation*83.);
      float brows=brow*(.82+detail*(strand-.5)*.76);
      float temple=0.;
      for(int k=0;k<3;k++){
        float crease=p.y+3.+(float(k)-.8)*(.4*(p.x-46.)+1.9)+flush;
        temple+=spot(vec2(p.x,crease),vec2(51.,0.),vec2(6.5,.75));
      }
      float browLine=p.y-29.+.002*p.x*p.x+1.2*flush;
      float forehead=spot(vec2(p.x,browLine),vec2(0.),vec2(33.,.82))+
        .74*spot(vec2(p.x,browLine),vec2(0.,6.5),vec2(39.,.75));
      float nose=spot(p,vec2(8.,-43.),vec2(4.,2.2));
      float lipLine=spot(p,vec2(0.,-77.+.004*p.x*p.x),vec2(19.,1.5));
      // The lower lip catches light, and casts a narrow shadow into
      // the crease between lip and chin. Both follow the jaw morph.
      float chinFold=spot(p,vec2(0.,-89.),vec2(15.,2.6));
      float lowerLip=spot(p,vec2(0.,-81.),vec2(14.,2.5));
      float philtrum=spot(p,vec2(0.,-60.),vec2(2.8,8.));
      float nostril=spot(p,vec2(9.,-47.),vec2(3.4,1.9));
      // Shallow socket and jaw shadows soften the junction with moving lids
      // and the top of the neck. Keep these gradients in head coordinates.
      float orbit=spot(p,vec2(32.,2.),vec2(23.,13.));
      float jawShade=smoothstep(83.,115.,-p.y)*(1.-smoothstep(.034,.086,cheek.z));
      float ear=spot(p,vec2(78.,-21.),vec2(12.,23.))*(1.-smoothstep(.005,.044,cheek.z));
      float freckles=smoothstep(.75,.94,fine)*(1.-smoothstep(.7,2.4,mm))*blush;
      vec3 tint=vec3(1.)+vec3(.11,-.075,-.08)*blush+
        vec3(.13,-.18,-.09)*lips-vec3(.12,.17,.13)*socket;
      tint*=1.+.14*lowerLip-.18*chinFold-.11*philtrum-.34*nostril;
      tint*=1.-.23*freckles-(.095+.14*variation)*(line+fold)-.47*nose-.46*lipLine-.23*orbit;
      tint*=1.-.18*age*detail*(temple+.7*forehead);
      tint=mix(tint,vec3(.075,.058,.042),clamp(brows*1.21,0.,.97));
      vec3 complexion=mix(vec3(1.),tint,front)*(1.+.14*flush+.12*grain);
      complexion*=vec3(1.)+vec3(.12,-.11,-.095)*ear;
      // Follow the growth boundary of the modeled whiskers. The broad
      // cool shadow survives minification, individual follicles fade out.
      float edge=-98.+.72*p.x+3.*flush;
      float jaw=smoothstep(-8.,7.,edge-p.y)*smoothstep(.003,.045,cheek.z)
        *smoothstep(-129.,-110.,p.y)*smoothstep(-5.,5.,max(p.x-26.,-86.-p.y));
      float upper=spot(p,vec2(0.,-62.-.28*p.x),vec2(22.,6.))*front;
      float growth=clamp(jaw+upper,0.,1.)*(.33+.67*variation);
      float dots=smoothstep(.58,.93,mottling(patchUV*1120.))*(1.-smoothstep(.28,1.25,mm));
      complexion*=1.-growth*(vec3(.26,.18,.13)+.29*dots+.094*flush);
      return complexion*(1.-.38*jawShade);
    }
`

// Keep head and chest normals close at the overlap, including every
// facial morph. The two pieces still turn independently.
function softenNape(mesh,neck=false){
  const {position:p,normal:n}=mesh.attributes
  const v=new T.Vector3(),radial=new T.Vector3()
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),depth=-p.getY(i)
    const amount=neck?T.MathUtils.smoothstep(.19-depth,-.026,.018):
      T.MathUtils.smoothstep(depth,.084,.116)
    const blend=amount*(1-T.MathUtils.smoothstep(z,.012,.054))
    if(!blend)continue
    radial.set(x,.004,z+(neck ? .016 : .021)).normalize()
    v.fromBufferAttribute(n,i).lerp(radial,.91*blend).normalize()
    n.setXYZ(i,v.x,v.y,v.z)
  }
}

// The neck narrows below the jaw and flares into the collar.
export function neckGeometry(){
  const neck=new T.CylinderGeometry(.063,.076,.138,52,24)
  const neckPoints=neck.attributes.position
  const tones=[]
  for(let i=0;i<neckPoints.count;i++){
    const x=neckPoints.getX(i),y=neckPoints.getY(i),z=neckPoints.getZ(i)
    const h=y/.138+.5
    const tendon=Math.exp(-(((Math.abs(x)-.023-.036*h)/.012)**2))
    // Bury the top rim inside the head, including when it turns.
    const contour=1-.155*Math.sin(Math.PI*h)-.45*T.MathUtils.smoothstep(h,.37,.95)
    // Two tendons run up behind the jaw. A soft central rise at the
    // throat breaks up the cylindrical silhouette above the collar.
    const front=T.MathUtils.smoothstep(z,.012,.048)
    const throat=Math.exp(-((x/.017)**2+((h-.4)/.128)**2))
    const muscle=front*(.004*tendon+.005*throat)
    // Occlusion under the jaw and at the collar seam.
    const collar=1-T.MathUtils.smoothstep(h,.12,.31)
    const jaw=T.MathUtils.smoothstep(h,.27,.59)
    // The skin shader already shades the underside of the jaw. Match
    // the moving nape at the sides and keep the hollow beneath the chin.
    const shade=1.04-.47*collar-(.08+.43*front)*jaw-.064*tendon
    tones.push(shade,shade,shade)
    neckPoints.setXYZ(i,x*contour,y-.016*(1-h)**3,z*contour+muscle-.009-.007*h-.006*Math.sin(Math.PI*h)*(1-front))
  }
  neck.setAttribute('color',new T.Float32BufferAttribute(tones,3))
  neck.computeVertexNormals()
  // Keep the local skin coordinates below the facial markings.
  neck.translate(0,-.19,0)
  softenNape(neck,true)
  return neck
}

// Diffuse wrap approximates short-range scattering in skin. Integrate
// max(0, N.L + w) over the sphere and divide by (1+w)^2 to retain the
// original diffuse energy per channel. Use the shadowed incident light,
// leaving cornea, wet highlights and the specular lobe alone.
export function skinLight(shader,point,condition='true',thin='clamp(ear+.45*nose,0.,1.)'){
  const direct=T.ShaderChunk.lights_fragment_begin.replace(
    /RE_Direct\( directLight,[^;]+;/g,call=>call+`
      if(${condition}){
        vec3 tissuePoint=${point};
        float ear=spot(vec2(abs(tissuePoint.x),tissuePoint.y),vec2(.078,-.021),vec2(.014,.026))
          *(1.-smoothstep(.006,.048,tissuePoint.z));
        float nose=spot(tissuePoint.xy,vec2(0.,-.041),vec2(.015,.014))*smoothstep(.082,.105,tissuePoint.z);
        float thin=${thin};
        float incidence=dot(geometryNormal,directLight.direction);
        vec3 width=vec3(.24,.115,.058)+thin*vec3(.36,.13,.07);
        vec3 wrap=max(vec3(0.),incidence+width)/((1.+width)*(1.+width));
        vec3 dye=BRDF_Lambert(material.diffuseContribution);
        vec3 scatter=.62*(wrap-max(0.,incidence));
        float through=pow(max(0.,-dot(directLight.direction,geometryViewDir)),3.);
        scatter+=thin*vec3(.68,.13,.056)*through*max(0.,-incidence);
        reflectedLight.directDiffuse+=directLight.color*dye*scatter;
      }`)
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',direct)
}

// Keep coordinates in the open left hand so the grip, mirrored hand
// and both animated poses carry the same markings through every bend.
export function handSurface(hand,side){
  const {position,normal}=hand.attributes
  const rest=new T.BufferAttribute(new Float32Array(position.count*4),4)
  for(let i=0;i<position.count;i++)
    rest.setXYZW(i,position.getX(i)*side,-position.getY(i),position.getZ(i),normal.getX(i)*side)
  hand.setAttribute('handRest',rest)
}

export function handMaterial(){
  const material=new T.MeshStandardMaterial({roughness:.66,vertexColors:true})
  material.onBeforeCompile=shader=>{
    const varying='varying vec4 handPoint;\n'
    shader.vertexShader=varying+'attribute vec4 handRest;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nhandPoint=handRest;')
    shader.fragmentShader=varying+skinGLSL+`
      // Rounded distal plates in millimetres, following each fingertip.
      float fingerZone(vec2 p,vec2 center,vec2 radii){
        vec2 q=(p-center)/radii;
        return exp(-dot(q,q));
      }
      float nailDistance(vec2 p,vec2 center,vec2 radius,float slope){
        vec2 q=p-center;
        q.y-=slope*q.x;
        q=abs(q/radius);
        return pow(dot(q*q,q*q),.25);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 mm=handPoint.yz*1000.;
      float back=smoothstep(.12,.6,handPoint.w);
      float pixel=length(fwidth(mm));
      float detail=1.-smoothstep(1.4,5.,pixel);
      float plate=nailDistance(mm,vec2(142.,-46.),vec2(4.6,3.85),.24);
      plate=min(plate,nailDistance(mm,vec2(173.,-30.),vec2(5.6,5.),.24));
      plate=min(plate,nailDistance(mm,vec2(184.,.5),vec2(5.9,5.3),.22));
      plate=min(plate,nailDistance(mm,vec2(173.,39.),vec2(5.6,5.1),.18));
      plate=min(plate,nailDistance(mm,vec2(102.,83.),vec2(5.4,5.8),.56));
      float feather=clamp(pixel*.09,.08,.44);
      float nail=back*detail*(1.-smoothstep(1.-feather,1.+feather,plate));
      float rim=back*detail*exp(-9.*abs(plate-1.08));
      float grain=mottling(mm*.36+handPoint.x*174.)-.5;
      float stain=mottling(mm*.094+handPoint.x*52.)-.5;
      float joint=fingerZone(mm,vec2(91.,25.),vec2(9.,7.))
        +fingerZone(mm,vec2(87.,4.),vec2(9.,7.))
        +fingerZone(mm,vec2(90.,-16.),vec2(9.,7.))
        +fingerZone(mm,vec2(95.,-35.),vec2(8.,6.))
        +fingerZone(mm,vec2(78.,66.),vec2(6.,7.));
      float segment=fingerZone(mm,vec2(130.,29.),vec2(6.,7.))
        +fingerZone(mm,vec2(134.,-1.),vec2(6.,7.))
        +fingerZone(mm,vec2(128.,-25.),vec2(6.,7.))
        +fingerZone(mm,vec2(119.,-43.),vec2(6.,6.));
      joint+=.83*segment;
      float crease=joint*detail*pow(.5+.5*cos(mm.x*1.87+sin(mm.y*.35)*1.3+3.*stain+grain),4.);
      vec3 tint=vec3(1.)+vec3(.106,-.086,-.073)*joint;
      tint+=vec3(.135,.058,.044)*smoothstep(.18,.8,-handPoint.w);
      tint*=1.+detail*(.14*grain+.18*stain)-.17*crease-.23*rim;
      diffuseColor.rgb*=mix(tint,vec3(1.17,1.06,1.12),nail);
      diffuseColor.rgb+=vec3(.055,.039,.038)*nail;
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=mix(.66+.09*grain*detail,.385,nail);
    `)
    skinLight(shader,'handPoint.xyz','true','smoothstep(.078,.124,handPoint.y)*.56+.18')
  }
  return material
}

export function complexion(){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.67})
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 cheek; varying float variation;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
      #include <begin_vertex>
      cheek=position;
      variation=fract(dot(instanceColor,vec3(8.71,4.27,2.41)));
    `)
    shader.fragmentShader=`
      varying vec3 cheek;
      varying float variation;
      ${skinGLSL}
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      diffuseColor.rgb*=skinTint(cheek,variation);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor=skinRoughness(cheek);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      // Fade pore relief below the sampling limit.
      vec2 skinUV=vec2(atan(cheek.x,cheek.z)*.094,cheek.y);
      float sizeMM=length(fwidth(skinUV))*1000.;
      float pore=mottling((skinUV+variation)*900.);
      vec3 du=dFdx(-vViewPosition),dv=dFdy(-vViewPosition);
      vec3 across=cross(dv,normal),along=cross(normal,du);
      float area=dot(du,across);
      vec3 grad=across*dFdx(pore)+along*dFdy(pore);
      normal=normalize(normal-.000085*(1.-smoothstep(.45,1.7,sizeMM))*sign(area)*grad/max(abs(area),1.e-10));
    `)
    skinLight(shader,'cheek')
  }
  return material
}

// Scatter tapered locks by triangle area, using interpolated surface
// normals. A lock begins just under the skin and bends down as it grows.
export function whiskers(face,far=false,style='full'){
  const brow=style==='brow',crowd=style==='crowd',swept=style==='moustache'
  const regions=[]
  const motion=(brow || !far && !crowd) && face.morphAttributes.position?.map(()=>[])
  const positions=face.attributes.position,normals=face.attributes.normal
  const xyz=[],tone=[],normal=[],faces=[]
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  const root=new T.Vector3(),n=new T.Vector3(),tmp=new T.Vector3()
  const axis=new T.Vector3(),direction=new T.Vector3(),point=new T.Vector3()
  let seed=face.userData.skinVertices??positions.count
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const ix=face.index.array
  for(let i=0;i<ix.length;i+=3){
    if(ix[i]>=face.userData.skinVertices)continue
    a.fromBufferAttribute(positions,ix[i])
    b.fromBufferAttribute(positions,ix[i+1])
    c.fromBufferAttribute(positions,ix[i+2])
    if(Math.min(a.y,b.y,c.y)>.023 || Math.max(a.z,b.z,c.z)<-.013) continue
    if(brow && (Math.max(a.y,b.y,c.y)<.004 || Math.max(a.z,b.z,c.z)<.052))continue
    const area=tmp.subVectors(b,a).cross(axis.subVectors(c,a)).length()*.5
    const count=Math.floor(area*(brow?(far?125000:640000):crowd?90000:far?39000:swept?1120000:305000)+rand())
    for(let k=0;k<count;k++){
      const s=Math.sqrt(rand()),t=rand(),weights=[1-s,s*(1-t),s*t]
      root.copy(a).multiplyScalar(weights[0]).addScaledVector(b,weights[1]).addScaledVector(c,weights[2])
      const {x,y,z}=root,u=Math.abs(x)
      const lip=z>.078 && u<.034 && y>-.068-u*.4 && y<-.054-u*.29
      // The cheek line runs back into the temple in a continuous curve.
      // Blend the two growth areas before thinning their outer border.
      const edge=-.098+u*.72+.004*Math.cos(93*x)+.002*Math.sin(177*z+64*x)
      const cheek=Math.min(edge-y,z-.022,y+.128,u>.027?1:-.085-y)
      const temple=Math.min(u-.047,z+.004,.021-y,.031-z-.31*y,y+.091)
      const border=Math.max(cheek,temple)
      const feather=lip || brow || swept || crowd?1:T.MathUtils.smoothstep(border,-.007,.010)
      const chin=y<edge && y>-.128 && z>.026 && (u>.027 || y<-.085)
      const side=u>.047 && z>-.009 && z<.039 && y<.016 && y>-.093
      if(brow){
        // The medial hairs stand upright. The outer third narrows to a tail.
        const arch=.015-12*(u-.032)**2+.0004*Math.sin(x*221)
        const breadth=.0035-.0022*T.MathUtils.smoothstep(u,.029,.05)
        if(z<.052 || u<.012 || u>.05 || Math.abs(y-arch)>breadth*(.6+.55*rand()))continue
      }else if(crowd || swept){
        if(!lip && !chin && !side)continue
      }else if(!lip && (feather===0 || rand()>Math.sqrt(feather)))continue
      if(swept){
        // Thin the outer corners and keep the growth above the lip.
        const corner=T.MathUtils.smoothstep(u,.018,.031)
        if(!lip || u>.031 || y<-.067-.26*u+.002*corner ||
          y>-.054-.37*u-.002*corner)continue
      }
      if(style==='side' && (lip || u<.038 || y<-.086+.32*Math.abs(u-.05)))continue
      n.set(0,0,0)
      for(let j=0;j<3;j++) n.addScaledVector(tmp.fromBufferAttribute(normals,ix[i+j]),weights[j])
      n.normalize()
      if(n.x*x+n.z*z<.01 || n.y>.64) continue
      const length=(.25+.75*feather)*(brow?.0041:swept?.009+.005*T.MathUtils.smoothstep(u,.004,.022):lip?.012:chin?.014+.014*(1-u*11):.011)*(.77+rand()*.41)
      const width=(.18+.82*feather)*(brow?.00018:swept && !far?.00029:far || crowd?(lip?.0014:.00195):lip?.00051:.00068)*(.66+rand()*.66)*(crowd?1.5:far?2.35:1)
      direction.set((rand()-.5)*.35+(lip?Math.sign(x)*.74:-x*2),-1,lip?.22:.12).normalize()
      if(swept){
        const part=T.MathUtils.smoothstep(u,0,.007)
        const comb=.13*Math.sin(540*x+79*y)+.085*Math.cos(k*2.36+i)
        direction.set(Math.sign(x)*part*(.52+u*22)+comb,-1,.16).normalize()
      }
      if(brow){
        const sweep=T.MathUtils.smoothstep(u,.012,.037)
        direction.set(Math.sign(x)*(.34+.66*sweep),.85-sweep-19*(u-.03)+.37*(rand()-.5),0)
        direction.addScaledVector(n,-direction.dot(n)).normalize()
      }
      if(!brow && !crowd && !swept){
        // Sweep down from the ears toward the chin. Neighboring locks
        // share the local wave and separate slightly toward the tips.
        direction.z+=.37*T.MathUtils.smoothstep(u,.022,.054)+.105*Math.sin(364*x+146*y)
        direction.x+=.14*Math.sin(255*z-116*y)
        direction.normalize()
      }
      if(style==='side')direction.x-=Math.sign(x)*.21
      axis.crossVectors(direction,n).normalize()
      // One region per six-vertex ribbon. Keep the entire strand attached
      // when the crowd renderer selects sideburns or a moustache.
      if(crowd)regions.push(lip?2:u>.038 && y>-.086+.32*Math.abs(u-.05)?1:0)
      // A strand rides the triangle beneath it. Interpolate the actual
      // expression displacements so coarse triangles cannot shed the hair.
      if(motion)face.morphAttributes.position.forEach((delta,index)=>{
        tmp.set(0,0,0)
        for(let j=0;j<3;j++)tmp.addScaledVector(point.fromBufferAttribute(delta,ix[i+j]),weights[j])
        for(let j=0;j<6;j++)motion[index].push(tmp.x,tmp.y,tmp.z)
      })
      const shade=.44+.81*rand(),base=xyz.length/3
      for(const r of [0,.5,1]){
        for(const sign of [-1,1]){
          point.copy(root).addScaledVector(direction,length*r)
            .addScaledVector(n,brow?length*(.45*r-.34*r*r)-.0001:length*(.57*r-.24*r*r)-.00032)
            .addScaledVector(axis,width*sign*(1-.95*r*r))
          if(swept){
            const turn=T.MathUtils.smoothstep(u,.002,.026)
            point.x+=Math.sign(x)*.0026*turn*r*r
            point.y+=(.0025+.0019*Math.sin(k*3.7+1042*x))*r*r*turn
            // Grow outward from the root, then curve over the upper lip.
            point.z+=.0022*r*(1.-r*1.42)
          }
          xyz.push(point.x,point.y,point.z)
          // Roll the ribbon normal at each edge so neighboring locks
          // pick up different parts of the sky along their length.
          tmp.copy(n).addScaledVector(axis,.56*sign).addScaledVector(direction,.24*r).normalize()
          normal.push(tmp.x,tmp.y,tmp.z)
          const l=shade*(swept?.67+.94*r:.52+.71*r)
          tone.push(l,l,l)
        }
      }
      for(const j of [base,base+2]) faces.push(j,j+1,j+2,j+2,j+1,j+3)
    }
  }
  const hair=new T.BufferGeometry()
  hair.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  hair.setAttribute('color',new T.Float32BufferAttribute(tone,3))
  hair.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  hair.setIndex(faces)
  if(!crowd){
    // Interpolate the root, middle and tip directions independently.
    // Each pair of vertices straddles the same curved centerline.
    const fiber=new Int8Array(xyz.length/3*4)
    const chord=new T.Vector3()
    for(let i=0;i<xyz.length/3;i+=6)for(let j=0;j<3;j++){
      const lo=3*(i+2*Math.max(j-1,0)),hi=3*(i+2*Math.min(j+1,2))
      const delta=k=>xyz[hi+k]+xyz[hi+3+k]-xyz[lo+k]-xyz[lo+3+k]
      chord.set(delta(0),delta(1),delta(2)).normalize().multiplyScalar(127).round()
      for(const side of [0,1])fiber.set([chord.x,chord.y,chord.z,Math.round(j*63.5)],4*(i+2*j+side))
    }
    hair.setAttribute('fiber',new T.BufferAttribute(fiber,4,true))
  }
  if(motion){
    hair.morphTargetsRelative=true
    hair.morphAttributes.position=motion.map(array=>new T.Float32BufferAttribute(array,3))
  }
  if(crowd)hair.userData.regions=regions
  return hair
}

// A broad sky/ground reflection for small worn fittings. Use the world
// horizon so the highlight stays fixed when the visitor rotates the camera.
export const reflectedDay={value:1}
export function brassReflection(shader,condition){
  shader.uniforms.reflectedDay=reflectedDay
  shader.fragmentShader='uniform float reflectedDay;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    if(${condition}){
      vec3 reflected=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      vec3 light=mix(vec3(.17,.118,.072),vec3(.49,.56,.64),smoothstep(-.26,.38,reflected.y));
      outgoingLight+=light*material.specularColor*reflectedDay;
    }
    #include <opaque_fragment>
  `)
}

export async function wardrobe(){
  const loader=new T.TextureLoader()
  const [wool,grain]=await Promise.all(['wool','leather'].map(name=>loader.loadAsync('./'+name+'-normal.jpg')))
  for(const map of [wool,grain]){
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.anisotropy=4
  }
  const surface=new T.MeshStandardMaterial({roughness:.91,vertexColors:true,normalMap:wool,normalScale:new T.Vector2(.47,.47)})
  const leather=new T.MeshStandardMaterial({roughness:.68,normalMap:grain,normalScale:new T.Vector2(.76,.76)})
  const brim=new T.MeshStandardMaterial({roughness:.91,normalMap:wool,normalScale:new T.Vector2(.24,.24),side:T.DoubleSide})
  surface.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 fabric;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', `#include <begin_vertex>
        fabric=position;
        vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
        vNormalMapUv*=vec2(6.2*size.x,2.75*size.y);`)
    shader.fragmentShader='varying vec3 fabric;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
        #include <color_fragment>
        vec3 grain=floor(fabric*240.);
        vec3 h=fract(grain*vec3(.1031,.11369,.13787));
        h+=dot(h,h.yxz+19.19);
        float thread=fract((h.x+h.y)*h.z);
        float wear=.93+.045*sin(fabric.y*31.+fabric.x*11.)+.035*cos(fabric.x*54.+fabric.z*7.);
        diffuseColor.rgb*=wear+(.34*thread-.17)*smoothstep(.05,1.6,4.-length(vViewPosition));`)
  }
  const cap=brim.clone()
  cap.normalScale.set(.62,.62)
  cap.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <normal_vertex>',`
      #include <normal_vertex>
      vNormalMapUv*=vec2(3.,1.);
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      // Crown rows 6–9 form the pressed seam around the top disc.
      float row=vNormalMapUv.y*12.;
      float welt=smoothstep(6.,7.4,row)*(1.-smoothstep(8.,9.,row));
      float recess=1.-smoothstep(.1,.83,abs(row-6.));
      float sides=1.-smoothstep(8.,9.,row);
      float sideMM=abs(fract(vNormalMapUv.x*2./3.)-.5)*340.;
      float aa=max(.2,fwidth(vNormalMapUv.x)*227.);
      float seam=(1.-smoothstep(.3,1.65+aa,sideMM))*sides*(1.-smoothstep(2.,9.,aa));
      float fade=.5+.25*sin(37.6991*vNormalMapUv.x+row)+.25*sin(43.9823*vNormalMapUv.x-row*.4);
      diffuseColor.rgb*=.69+.31*smoothstep(.6,2.2,row)+.25*welt-.32*recess-.39*seam;
      diffuseColor.rgb+=vec3(.011,.010,.008)*fade*(.55+welt);
    `)
  }
  const visor=leather.clone()
  visor.side=T.DoubleSide
  const bill=visor.clone()
  bill.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float inset=1.-vNormalMapUv.y;
      float rolled=1.-smoothstep(.12,.25,inset);
      float channel=1.-smoothstep(.01,.065,abs(inset-.28));
      float rub=.6+.19*sin(vNormalMapUv.x*62.)+.21*sin(vNormalMapUv.x*93.);
      diffuseColor.rgb*=.61+.39*smoothstep(0.,.18,vNormalMapUv.y)-.31*channel;
      diffuseColor.rgb+=vec3(.045,.026,.013)*rolled*rub;
    `)
  }
  const straps=leather.clone()
  straps.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec3 leatherPoint; varying vec3 strapMM;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n strapMM=leatherPoint;')
    shader.fragmentShader='varying vec3 strapMM;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      // A pressed channel and a short running stitch along both edges.
      // Measure the pixel footprint before repeating the thread pattern.
      vec2 footprint=fwidth(strapMM.xy);
      float resolve=1.-smoothstep(.55,2.6,max(footprint.x,footprint.y));
      float inset=18.-abs(strapMM.x);
      float turn=smoothstep(.25,.85,strapMM.z);
      float edgeWear=1.-smoothstep(.1,1.65,inset);
      float groove=1.-smoothstep(.38,1.26,abs(inset-3.));
      float threadY=mod(strapMM.y,4.6)-2.3;
      float threadX=inset-3.+.09*threadY;
      float radius=length(vec2(threadX,max(0.,abs(threadY)-1.32)));
      float width=clamp(.38*max(footprint.x,footprint.y),.08,.54);
      float stitch=1.-smoothstep(.34-width,.34+width,radius);
      diffuseColor.rgb*=1.+.27*edgeWear-.46*groove*turn;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.168,.091),turn*resolve*stitch);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor+=.12*stitch*turn*resolve-.115*edgeWear;
    `)
  }
  return {fabric:surface,leather,straps,brim,cap,wideCrown:brim,visor:bill,capStrap:visor,hatBand:visor}
}

// Cluster adjacent vertices for figures that occupy only a few pixels. Build
// these once at load and retain the full-resolution source for nearby subjects.
export function simplify(source,step){
  const cells=new Map(),points=[],colors=[],counts=[],triangles=[]
  const {position,color}=source.attributes
  const remap=new Uint16Array(position.count)
  const p=new T.Vector3(),c=new T.Vector3()
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i)
    // Do not average the dark interior into the visible lips at low detail.
    const layer=i>=source.userData.skinVertices?1e9:0
    const key=layer+Math.round(p.x/step)*65536+Math.round(p.y/step)*256+Math.round(p.z/step)
    if(!cells.has(key)){
      cells.set(key,counts.length)
      counts.push(0)
      points.push(new T.Vector3())
      colors.push(new T.Vector3())
    }
    const index=cells.get(key)
    remap[i]=index
    points[index].add(p)
    colors[index].add(c.fromBufferAttribute(color,i))
    counts[index]++
  }
  const indices=source.index.array
  for(let i=0;i<indices.length;i+=3){
    const a=remap[indices[i]],b=remap[indices[i+1]],c=remap[indices[i+2]]
    if(a!==b && b!==c && a!==c) triangles.push(a,b,c)
  }
  const average=values=>new T.Float32BufferAttribute(values.flatMap((v,i)=>v.divideScalar(counts[i]).toArray()),3)
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',average(points))
  geometry.setAttribute('color',average(colors))
  geometry.setIndex(triangles)
  geometry.computeVertexNormals()
  return geometry
}

// A single leather shell from welt to cuff. The toe box grows wider
// toward the ball of the foot, then rolls inward over the instep.
export function bootUpper(){
  const rows=[
    [.021,.066,.142,.049],[.028,.067,.143,.049],[.032,.066,.141,.049],
    [.045,.066,.14,.049],[.061,.065,.137,.048],[.074,.064,.128,.042],
    [.081,.062,.112,.032],[.085,.061,.105,.025],[.089,.061,.103,.024],
    [.095,.06,.097,.018],[.102,.059,.094,.016],[.119,.058,.084,.009],
    [.139,.057,.076,.004],[.152,.059,.071,.002],[.159,.058,.068,.001],
    [.167,.06,.069,0],[.184,.062,.068,0],[.186,.052,.059,0]
  ]
  const g=tailor(rows,0)
  const {position:p,color,uv}=g.attributes
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const side=x/.067,front=T.MathUtils.smoothstep(z,.04,.17)
    const roll=T.MathUtils.smoothstep(y,.032,.086)
    const crease=Math.sin(343*y+side*2.7+1.4*Math.cos(34*z))*roll
    const scuff=.22*front+.08*Math.sin(167*z+93*x)
    const seam=y===Math.fround(.032)||y===Math.fround(.085)||y===Math.fround(.159)
    const tone=(seam?.58:1)+scuff+.105*crease
    color.setXYZ(i,tone,tone*.96,tone*.91)
    const round=1+.32*(1-side*side)*(1-roll*.72)
    p.setXYZ(i,x*round*(.87+.18*front)+.0016*crease*side,y,z+.0015*crease)
    uv.setY(i,3*y)
  }
  g.computeVertexNormals()
  return g
}

export function soleGeometry(){
  // Forefoot, instep and heel in metres around an ankle pivot.
  const footprint=new T.Shape()
  footprint.moveTo(0,-.197)
  footprint.bezierCurveTo(.085,-.197,.076,-.119,.062,-.046)
  footprint.lineTo(.058,.049)
  footprint.quadraticCurveTo(.053,.097,0,.097)
  footprint.quadraticCurveTo(-.053,.097,-.058,.049)
  footprint.lineTo(-.062,-.046)
  footprint.bezierCurveTo(-.076,-.119,-.085,-.197,0,-.197)
  return new T.ExtrudeGeometry(footprint,{
    depth:.022,bevelThickness:.003,bevelSize:.003,bevelSegments:1,curveSegments:5
  }).rotateX(-Math.PI/2)
}

// Work in the pack's undeformed frame so the seams turn with the load.
// Keep the layer dimensions independent of the wearer's scale and lean.
export const packPanelGLSL=`
        float back=1.-smoothstep(-9.,0.,p.z);
        float upright=1.-smoothstep(144.,166.,abs(p.x));
        float heightMM=mix(halfHeight.x,halfHeight.y,flap);
        float hem=heightMM-abs(p.y+.003*(166.-abs(p.x)));
        float returnPanel=smoothstep(151.,164.,abs(p.x))*(1.-flap);
        float side=mix(166.-abs(p.x),87.-abs(p.z),returnPanel);
        float margin=min(hem,side);
        float path=hem<side?mix(p.x,p.z,returnPanel):p.y;
        float detail=1.-smoothstep(.65,3.7,pixel);
        float channel=1.-smoothstep(.4,2.1,abs(margin-8.));
        float stitch=length(vec2(margin-8.,.42*(mod(path,5.)-2.5)));
        float thread=1.-smoothstep(.28,.88,stitch);
        float piping=1.-smoothstep(.5,3.6,abs(margin-4.));
        float edge=1.-smoothstep(1.,18.,margin);
        float rub=.5+.27*sin(.18*path)+.23*sin(.51*path);
        // Compression beneath both straps and the projecting flap.
        float under=1.-smoothstep(9.,21.,abs(abs(p.x)-106.));
        float lip=smoothstep(43.,67.,p.y)*(1.-flap);
        float fold=sin(.116*p.y+.033*p.x+sin(.077*p.x)+
          returnPanel*(.049*p.z+sin(p.z*.08+.03*p.y)));
        float wear=.045*sin(.088*p.x+.03*p.y)+.09*fold*(.3+under+edge);
        diffuseColor.rgb*=1.+wear-.45*lip*back*upright-.47*under*back-.21*edge
          +detail*(.36*piping-.54*channel);
        diffuseColor.rgb+=vec3(.10,.067,.039)*(
          .32*rub*edge+.75*thread*detail+.10*flap*upright*back);
`

export function packSurface(leather){
  const surface=leather.clone()
  surface.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 panelMM; varying float flap;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`
        #include <begin_vertex>
        flap=1.-step(.23,length(instanceMatrix[1].xyz));
        panelMM=position*mix(vec3(335.,380.,174.),vec3(333.,137.,24.),flap);
      `)
    shader.fragmentShader='varying vec3 panelMM; varying float flap;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`
        #include <color_fragment>
        vec3 p=panelMM;
        float pixel=length(fwidth(p));
        vec2 halfHeight=vec2(190.,68.5);
        ${packPanelGLSL}
      `)
  }
  return surface
}

export function packGeometry(){
  const g=new T.BoxGeometry(1,1,1,10,10,6)
  const pos=g.attributes.position
  const p=new T.Vector3(),edge=new T.Vector3()
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i)
    edge.copy(p).clampScalar(-.39,.39)
    p.sub(edge).setLength(.11).add(edge)
    p.z*=1+.036*Math.sin(26*p.y+2*p.x)+.045*Math.cos(12*p.x+4*p.y)
    p.y+=.04*(p.x*p.x-.22)
    pos.setXYZ(i,p.x,p.y,p.z)
  }
  g.computeVertexNormals()
  return g
}

export function contactMaterial(){
  const n=48,bytes=new Uint8Array(n*n*4)
  for(let i=0;i<n*n;i++){
    const x=(i%n+.5)/n-.5,y=(Math.floor(i/n)+.5)/n-.5
    // Black with coverage only. A fixed brown color emits light against
    // the predawn ground, as does fog blended into a transparent decal.
    bytes.set([0,0,0,Math.round(146*Math.max(0,1-4*(x*x+y*y))**2)],i*4)
  }
  const texture=new T.DataTexture(bytes,n,n)
  texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  return new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,fog:false,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
}

// Roll the lower edge out over the coat and turn both front edges
// inward. The recessed strip between them is the overlap at the throat.
export function standingCollar(){
  const sides=80
  const g=tailor([
    [-.036,.109,.116],[-.011,.116,.12],[-.007,.117,.121],
    [-.005,.116,.119],[-.004,.111,.115],[.014,.097,.106],
    [.025,.095,.105],[.03,.092,.104],[.032,.088,.098],
    [.028,.082,.09],[-.009,.082,.091]
  ],.12,sides)
  const {position:p,color:c}=g.attributes
  for(let i=0;i<p.count;i++){
    const row=Math.floor(i/(sides+1))
    const edge=Math.min(i%(sides+1),sides-i%(sides+1))
    const rise=T.MathUtils.smoothstep(p.getY(i),-.018,.031)
    const dip=Math.max(0,1-edge/3)
    const seam=edge===0?1:edge===1?.19:0
    const shade=[.42,.58,1,.97,.67,.92,.92,1,.88,.48,.34][row]*(1-.67*seam)
    c.setXYZ(i,shade,shade,shade)
    p.setXYZ(i,p.getX(i)*(edge===1?.48+.41*rise:1),
      p.getY(i)-.014*dip*rise,p.getZ(i)-.009*seam)
  }
  tailorNormals(g,sides)
  return g
}

export function fieldCoat(){
  return tailor([
    [-.5,.51,.54],[-.485,.513,.54],[-.43,.5,.53],[-.36,.48,.51],
    [-.31,.477,.51],[-.27,.468,.507],[-.23,.46,.5],
    [-.17,.435,.456],[-.12,.45,.464],[-.105,.47,.49],[-.06,.45,.47],
    [.025,.47,.48],[.15,.49,.5],[.265,.5,.51],[.335,.49,.46],[.4,.448,.4],
    [.455,.34,.348],[.475,.19,.304],[.48,.174,.27],[.468,.123,.18],[.464,0,0]
  ],.69)
}

// Fit the overlapping front edge in normalized coat space. Each hem
// length can then use the same strip with the jacket's instance scale.
export function coatFront(geometry){
  const surface=new T.Mesh(geometry,new T.MeshBasicMaterial({side:T.DoubleSide}))
  const probe=new T.Raycaster()
  probe.ray.direction.set(0,0,-1)
  const vertices=[],colors=[],uv=[],indices=[],centers=[]
  const edge=[[-.065,-.012,.4],[-.062,.006,.68],[-.054,.011,1.06],
    [-.047,.01,.73],[-.041,.012,1],[0,.013,.95],[.015,.011,.89],
    [.021,.015,1.15],[.025,-.01,.48]]
  const stride=edge.length,steps=56
  for(let i=0;i<=steps;i++){
    const y=-.21+.68*i/steps
    for(const [j,[x,raise,tone]] of edge.entries()){
      probe.ray.origin.set(x,y,1)
      const z=probe.intersectObject(surface,false)[0].point.z+raise
      if(x===0)centers.push(z)
      const k=vertices.length/3
      vertices.push(x,y,z)
      colors.push(tone,tone,tone)
      uv.push(x,y)
      if(i && j)indices.push(k-stride-1,k-stride,k,k-stride-1,k,k-1)
    }
  }
  surface.material.dispose()
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  g.userData.depthAt=y=>{
    const at=T.MathUtils.clamp((y+.21)*steps/.68,0,steps)
    return T.MathUtils.lerp(centers[Math.floor(at)],centers[Math.ceil(at)],at%1)
  }
  return g
}

// Sweep a rounded rectangular cross-section along each shoulder. The strap
// follows the chest transform, including the shoulder where the pack rests.
export function shoulderStraps(coat){
  // Project the ribbon onto the folded jacket once, before instancing.
  // Keep the belt and buckle anchors fixed and release onto the pack.
  const surface=coat && new T.Mesh(coat,new T.MeshBasicMaterial({side:T.DoubleSide}))
  if(surface){
    surface.scale.set(.474,.743,.326)
    surface.position.y=1.102
    surface.updateMatrixWorld()
  }
  const probe=new T.Raycaster()
  const radial=new T.Vector3(),origin=new T.Vector3()
  const xyz=[],uv=[],edge=[],indices=[],sides=12
  for(const sign of [-1,1]){
    const path=new T.CatmullRomCurve3([
      [.095,.987,.15],[.112,1.1,.146],[.124,1.215,.151],[.142,1.334,.147],
      [.15,1.399,.121],[.149,1.448,.065],[.145,1.463,0],
      [.141,1.451,-.068],[.129,1.408,-.144],[.125,1.354,-.181]
    ].map(([x,y,z])=>new T.Vector3(x*sign,y,z)))
    const count=40
    const length=path.getLength()
    let width=new T.Vector3(1,0,0)
    for(let i=0;i<=count;i++){
      const t=i/count,center=path.getPointAt(t),along=path.getTangentAt(t)
      const outward=new T.Vector3().crossVectors(width,along).normalize()
      width.crossVectors(along,outward).normalize()
      for(let j=0;j<=sides;j++){
        const a=2*Math.PI*(j%sides)/sides
        const rounded=x=>Math.sign(x)*Math.abs(x)**.43
        const p=center.clone().addScaledVector(width,.018*rounded(Math.cos(a)))
          .addScaledVector(outward,.004*rounded(Math.sin(a)))
        const fit=T.MathUtils.smoothstep(center.y,1.29,1.40)*
          T.MathUtils.smoothstep(center.z,-.155,-.075)
        if(surface && fit){
          origin.set(p.x,1.31,0)
          radial.subVectors(center,origin).setX(0).normalize()
          origin.addScaledVector(radial,.35)
          probe.set(origin,radial.negate())
          const hit=probe.intersectObject(surface,false)[0]
          if(hit){
            const thickness=.008+.004*rounded(Math.sin(a))
            p.lerp(hit.point.addScaledVector(radial,-thickness),fit)
          }
        }
        const k=xyz.length/3
        xyz.push(p.x,p.y,p.z)
        uv.push(j/sides*.35,t*3)
        // Physical coordinates across the strap and along the leather.
        edge.push(18*rounded(Math.cos(a)),1000*t*length,rounded(Math.sin(a)))
        if(i && j){
          const base=k-sides-2
          // The length tangent crossed with the perimeter tangent
          // points toward the outside of the leather.
          indices.push(base,k,base+1,base,k-1,k)
        }
      }
    }
  }
  surface?.material.dispose()
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setAttribute('leatherPoint',new T.Float32BufferAttribute(edge,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const normals=geometry.attributes.normal
  const seam=new T.Vector3(),opposite=new T.Vector3()
  for(let i=0;i<normals.count;i+=sides+1){
    seam.fromBufferAttribute(normals,i).add(opposite.fromBufferAttribute(normals,i+sides)).normalize()
    normals.setXYZ(i,seam.x,seam.y,seam.z)
    normals.setXYZ(i+sides,seam.x,seam.y,seam.z)
  }
  return geometry
}

// Relative morphs in metres. Evaluate hair at each lock's root so the
// strands keep their length as the lower face moves.
export function facialMotion(g,hair=false){
  const p=g.attributes.position
  const deltas=Array.from({length:5},()=>new T.Float32BufferAttribute(new Float32Array(p.count*3),3))
  const step=hair?6:1
  for(let i=0;i<p.count;i+=step){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),u=Math.abs(x)
    const front=T.MathUtils.smoothstep(z,.023,.081)
    const region=(a,b,w,h)=>front*Math.exp(-(((u-a)/w)**2+((y-b)/h)**2))
    const brow=region(.028,.015,.021,.010)
    const cheek=region(.039,-.021,.021,.014)
    const lower=region(.028,-.007,.018,.006)
    const jaw=front*T.MathUtils.smoothstep(-y,.073,.091)*(1-T.MathUtils.smoothstep(-y,.12,.157))
    const corner=region(.022,-.077,.011,.009)
    // Two signed identity shapes share the expression rig. Keep the eye
    // sockets, hat line and neck seam fixed, including at negative weights.
    const mask=T.MathUtils.smoothstep(-y,.013,.031)
    const mandible=mask*region(.045,-.079,.032,.036)
    const chin=region(0,-.105,.031,.022)*mask
    const malar=mask*region(.043,-.033,.022,.023)
    const tip=mask*region(0,-.033,.014,.021)
    const wing=mask*region(.013,-.043,.008,.011)
    for(let j=i;j<i+step;j++){
      deltas[0].setXYZ(j,0,.0035*brow,.0006*brow)
      deltas[1].setXYZ(j,0,.0018*lower+.0012*cheek,.001*cheek)
      deltas[2].setXYZ(j,-Math.sign(x)*.0008*corner,-.0028*jaw-.001*corner,-.0016*jaw)
      deltas[3].setXYZ(j,.0039*mandible*Math.tanh(x/.018),.0029*chin,.0018*chin-.0014*malar)
      deltas[4].setXYZ(j,.0018*wing*Math.tanh(x/.009)+.0007*tip,-.0018*tip,.0039*tip+.0023*malar)
    }
  }
  g.morphTargetsRelative=true
  g.morphAttributes.position=deltas
  if(!hair){
    const temp=new T.BufferGeometry().setIndex(g.index)
    temp.setAttribute('position',p.clone())
    g.morphAttributes.normal=deltas.map(delta=>{
      const a=temp.attributes.position.array
      for(let i=0;i<a.length;i++) a[i]=p.array[i]+delta.array[i]
      temp.computeVertexNormals()
      softenNape(temp)
      const n=temp.attributes.normal.clone()
      for(let i=0;i<n.array.length;i++) n.array[i]-=g.attributes.normal.array[i]
      return n
    })
  }
}

// Below the widest part of the ear the cut falls toward the nape,
// avoiding a hooked point behind the lobe.
function earClearance(y,z){
  const height=Math.max(0,y+.021)
  return Math.hypot((z+.012)/.021,height/.035)
}

// Clip a thin hair layer from the actual scalp, preserving the source
// triangle winding. Fade the offset to skin level along the cut edge.
export function scalp(face,variant){
  const {position,normal}=face.attributes
  const vertices=[],indices=[],colors=[],cache=new Map()
  function sample(i){
    const p=new T.Vector3().fromBufferAttribute(position,i)
    const n=new T.Vector3().fromBufferAttribute(normal,i)
    const {x,y,z}=p
    // Follow the helix around the ear. A little extra clearance above
    // the rim leaves space for the ends of the combed strands.
    const ear=(earClearance(y,z)-1)*.021+.0009*Math.sin(460*z+311*y+variant)
    const temple=Math.exp(-(((z-.014)/.013)**2))
    const neck=-.062+.009*variant+.012*Math.cos(37*x)
    const edge=neck+.035*temple+.004*Math.sin(142*z+variant)
    const fringe=.017+.52*Math.max(y,0)+.003*Math.sin(124*y+variant)
    return {p,n,d:Math.min(ear,y-edge,fringe-z,.068-y),i}
  }
  function vertex({p,n,d,i}){
    if(cache.has(i))return cache.get(i)
    const k=vertices.length/3
    const wave=Math.sin(192*p.x+107*p.z+3*Math.sin(p.y*62)+variant)
    const amount=T.MathUtils.smoothstep(d,0,.016)
    const offset=.00032+amount*(.006+.002*wave)
    vertices.push(...p.clone().addScaledVector(n,offset))
    const light=(.83+.24*wave)*(.57+.43*amount)
    colors.push(light,light,light)
    cache.set(i,k)
    return k
  }
  const samples=Array.from({length:position.count},(_,i)=>sample(i))
  const ix=face.index.array
  for(let i=0;i<ix.length;i+=3){
    const polygon=[]
    for(let j=0;j<3;j++){
      const a=samples[ix[i+j]],b=samples[ix[i+(j+1)%3]]
      if(a.d>=0)polygon.push(vertex(a))
      if((a.d>=0)===(b.d>=0))continue
      const t=a.d/(a.d-b.d)
      polygon.push(vertex({p:a.p.clone().lerp(b.p,t),n:a.n.clone().lerp(b.n,t).normalize(),
        d:0,i:Math.min(a.i,b.i)+','+Math.max(a.i,b.i)}))
    }
    for(let j=2;j<polygon.length;j++)indices.push(polygon[0],polygon[j-1],polygon[j])
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// Add overlapping tapered ribbons to the clipped scalp for portrait views.
// Stable samples in triangle area keep roots attached across head turns.
export function groomedHair(cap,variant){
  const {position,normal,color}=cap.attributes
  const xyz=Array.from(position.array),tones=Array.from(color.array)
  const normals=Array.from(normal.array),indices=Array.from(cap.index.array)
  let seed=1337+variant*179
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const tri=new T.Triangle(),root=new T.Vector3(),n=new T.Vector3(),v=new T.Vector3()
  const flow=new T.Vector3(),axis=new T.Vector3(),point=new T.Vector3()
  const ix=cap.index.array
  for(let i=0;i<ix.length;i+=3){
    tri.setFromAttributeAndIndices(position,ix[i],ix[i+1],ix[i+2])
    const count=Math.floor(tri.getArea()*110000+rand())
    for(let k=0;k<count;k++){
      const u=Math.sqrt(rand()),s=rand(),w=[1-u,u*(1-s),u*s]
      root.copy(tri.a).multiplyScalar(w[0]).addScaledVector(tri.b,w[1]).addScaledVector(tri.c,w[2])
      if(root.y>.052)continue
      n.set(0,0,0)
      for(let j=0;j<3;j++)n.addScaledVector(v.fromBufferAttribute(normal,ix[i+j]),w[j])
      if(n.lengthSq()<.2)continue
      n.normalize()
      const {x,y,z}=root
      const wave=Math.sin(143*x+78*z+variant*2+Math.sin(54*y))
      const temple=T.MathUtils.smoothstep(z,-.045,.003)
      const rim=earClearance(y,z)
      const free=T.MathUtils.smoothstep(rim,1,1.55)
      const length=(.011+.012*rand()+.002*(variant%3))*(1-.43*temple)*(.36+.64*free)
      const width=(.00019+rand()*.00065)*(.54+.46*free)
      flow.set(-2*x+.28*wave+.32*(rand()-.5),-1,-.47*temple-.13+.24*wave)
      flow.addScaledVector(n,-flow.dot(n))
      if(flow.lengthSq()<.04)continue
      flow.normalize()
      axis.crossVectors(flow,n).normalize()
      const base=xyz.length/3,shade=(.63+1.28*rand())*(1+.15*wave)
      const curl=((rand()-.5)*.004+.002*wave)*(.25+.75*free)
      for(const t of [0,.53,1])for(const side of [-1,1]){
        point.copy(root).addScaledVector(flow,length*t)
          .addScaledVector(n,-.00021+.0036*t*(1.35-t))
          .addScaledVector(axis,curl*t*t+side*width*(1-.97*t*t))
        xyz.push(point.x,point.y,point.z)
        v.copy(n).addScaledVector(axis,side*.36).addScaledVector(flow,.24*(t-.5)).normalize()
        normals.push(v.x,v.y,v.z)
        const l=shade*(.54+.52*t)
        tones.push(l,l,l)
      }
      for(const j of [base,base+2])indices.push(j,j+1,j+2,j+2,j+1,j+3)
    }
  }
  const g=new T.BufferGeometry()
  for(const [key,values] of Object.entries({position:xyz,color:tones,normal:normals}))
    g.setAttribute(key,new T.Float32BufferAttribute(values,3))
  g.setIndex(indices)
  return g
}

// Two curved skin patches wrap the eyeball. The upper rim travels farther
// than the lower one. An intermediate pose keeps the rim above the cornea.
const upperOpening=.0032,lowerOpening=-.0039,closedLine=-.0016,cornerFall=.68
export function eyelids(){
  const poses=[[],[],[]],colors=[],indices=[]
  for(const upper of [true,false]){
    const start=colors.length/3
    for(let j=0;j<=4;j++)for(let i=0;i<=20;i++){
      const u=i/10-1,x=.0155*u,v=[0,.065,.34,.68,1][j]
      const arch=Math.sqrt(1-u*u)
      for(let k=0;k<3;k++){
        const rim=T.MathUtils.lerp(upper?upperOpening:lowerOpening,closedLine,k/2)
        const y=arch*T.MathUtils.lerp(rim*(1-cornerFall*u*u),upper?.0125:-.0115,v)
        const z=.076+.0178*Math.sqrt(Math.max(0,1-u*u-(y/.0145)**2))-.0012*v-.0022*v*v*arch
        poses[k].push(x,y,z)
      }
      const shade=(upper?[.078,.29,.43,.55,.7]:[.36,.57,.69,.8,.79])[j]
      colors.push(shade,shade*.95,shade*.93)
      if(i && j){
        const q=start+j*21+i
        if(upper)indices.push(q-22,q-21,q,q-22,q,q-1)
        else indices.push(q-22,q,q-21,q-22,q-1,q)
      }
    }
  }
  // Each upper lash is rooted by interpolation on the rim, including
  // both intermediate and shut poses. Steer the tips down during closure.
  for(let i=0;i<48;i++){
    const t=1.4+17.2*(i+.5)/48,j=Math.floor(t),u=t-j
    const spread=(t-10)*.00018
    const length=.0036+.0012*Math.sin(37*i)+.001*Math.sin(t*.32)
    const base=colors.length/3
    for(const [k,points] of poses.entries()){
      const coord=a=>T.MathUtils.lerp(points[3*j+a],points[3*j+3+a],u)
      const x=coord(0),y=coord(1),z=coord(2)
      const rise=length*(.12-.29*k+.09*Math.sin(i*1.82))
      points.push(x-.00023,y,z,x+.00023,y,z,x+spread,y+rise,z+length)
    }
    colors.push(.041,.029,.018,.041,.029,.018,.19,.145,.09)
    indices.push(base,base+1,base+2)
  }
  const geometry=new T.BufferGeometry()
  const attr=p=>new T.Float32BufferAttribute(p,3)
  geometry.setAttribute('position',attr(poses[0]))
  geometry.setAttribute('color',attr(colors))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  geometry.morphAttributes.position=poses.slice(1).map(attr)
  geometry.morphAttributes.normal=poses.slice(1).map(points=>{
    const target=new T.BufferGeometry().setAttribute('position',attr(points)).setIndex(indices)
    target.computeVertexNormals()
    return target.attributes.normal
  })
  return geometry
}

// Shared by foreground eyes and the merged marcher geometry. Pass the
// visible cornea and lower rim to the lighting step after normal mapping.
export const eyeColorGLSL=`
        vec3 iris=diffuseColor.rgb;
        vec2 p=globe.xy*vec2(15.5,14.5);
        float r=length(p);
        float aa=clamp(.55*fwidth(r),.06,2.);
        float a=atan(p.y,p.x+.00001);
        float thread=sin(43.*a+.73*sin(19.*a)+r)*sin(28.*a-r*.52);
        float fibers=thread*(1.-smoothstep(.09,.43,aa));
        iris*=.73+.29*fibers+.43*exp(-pow(abs(r-3.6),2.));
        iris=mix(iris,vec3(.021,.016,.013),smoothstep(4.95-aa,5.85+aa,r));
        iris=mix(vec3(.004,.003,.003),iris,smoothstep(2.27-aa,2.27+aa,r));
        vec3 white=mix(vec3(.55,.48,.41),vec3(.31,.14,.11),smoothstep(5.,12.,r));
        // The gaze rotates within the socket. Measure the opening in
        // the fixed lid frame so the wet line does not move with the iris.
        float opening=sqrt(max(0.,1.-lateral*lateral))*(1.-${cornerFall}*lateral*lateral);
        float upperRim=mix(${upperOpening/.0145},${closedLine/.0145},lidSpace.y)*opening;
        float lowerRim=mix(${lowerOpening/.0145},${closedLine/.0145},lidSpace.y)*opening;
        float clearance=min(upperRim-lidSpace.x,lidSpace.x-lowerRim);
        float wet=smoothstep(-.015,.045,clearance);
        if(clearance<-.04)discard;
        float shade=1.-.64*smoothstep(upperRim-.42,upperRim,lidSpace.x)
                      -.20*smoothstep(.08,.31,-lidSpace.x);
        diffuseColor.rgb=mix(iris,white*.68,smoothstep(5.85-aa,5.85+aa,r))*shade;
        reflectionMask=vec4(globe.xy,lidSpace.x-lowerRim,wet*shade);
`
export const eyeLightGLSL=`
        vec3 skyRay=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        float catchlight=smoothstep(.18,.63,skyRay.y)*(1.-smoothstep(.63,.97,skyRay.y));
        // Reflect a soft patch of sky in the upper cornea.
        vec3 reflected=reflect(-normalize(vViewPosition),normal);
        // The cornea curves more tightly than the globe. Use its
        // optical axis for the inner highlight under a cap brim.
        vec2 cornea=reflected.xy*.31+reflectionMask.xy*1.64;
        float separation=length(cornea-vec2(-.21,.14));
        float blur=clamp(.48*fwidth(separation),.01,.4);
        float glint=exp(-pow(separation/(.115+blur),2.))*.115/(.115+blur);
        // Follow the lower eyelid as it rises during a blink.
        float wetRim=exp(-pow(abs(reflectionMask.z-.04)*29.,2.));
        outgoingLight+=reflectionMask.w*eyeDay*(vec3(.065,.079,.098)*catchlight+
          vec3(.48,.54,.61)*glint+vec3(.041,.046,.052)*wetRim);
`

// Rotate texture coordinates with the globe while the world-space sky
// reflection stays on the wet surface. Instance color supplies the iris.
export function eyeMaterial(){
  const material=new T.MeshStandardMaterial({roughness:.29})
  material.onBeforeCompile=shader=>{
    shader.uniforms.eyeDay=reflectedDay
    shader.vertexShader='attribute vec4 lidFrame; attribute vec3 lidAcross; varying vec2 lidSpace; varying vec3 globe; varying float lateral;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n globe=position*2.; lateral=dot(globe,lidAcross); lidSpace=vec2(dot(globe,lidFrame.xyz),lidFrame.w);')
    shader.fragmentShader='varying vec2 lidSpace; varying vec3 globe; varying float lateral; uniform float eyeDay;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec4 reflectionMask;
        ${eyeColorGLSL}
      `).replace('#include <opaque_fragment>',`
        ${eyeLightGLSL}
        #include <opaque_fragment>
      `)
  }
  return material
}

// Reference the carried frame so the grain follows the object when the
// same exterior is displayed on a shoulder, in a hand or on its own.
export const armGLSL=`
  float finishNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    vec4 a=vec4(i.x,i.x+1.,i.x,i.x+1.);
    vec4 b=vec4(i.y,i.y,i.y+1.,i.y+1.);
    vec4 n=fract(a*.1031+b*.11369);
    n=fract(n*(n+33.33)*(n+17.97));
    return mix(mix(n.x,n.y,f.x),mix(n.z,n.w,f.x),f.y);
  }
  vec3 historicFinish(vec3 color,vec3 p,float kind,float pixel){
    float visible=1.-smoothstep(.001,.008,pixel);
    float fine=1.-smoothstep(.0004,.002,pixel);
    if(kind<1.5){
      // Growth rings bend across the heel and run along the fore-end.
      vec2 crossSection=p.xz+vec2(.046+.009*sin(p.y*8.),.029+.003*sin(p.y*16.));
      float burl=length(vec2((p.y+.512)*.31,p.x-.053));
      float curl=length(crossSection)+.005*sin(p.y*7.+p.x*22.)
        +.009*exp(-burl*77.)+.0021*finishNoise(vec2(p.y*9.,p.x*22.));
      float warp=finishNoise(vec2(p.y*19.,curl*115.));
      float broad=finishNoise(vec2(p.y*8.,curl*186.+.91*warp));
      float pores=finishNoise(vec2(p.y*46.,curl*781.+1.4*warp));
      float line=pow(.5+.5*sin(curl*1270.+3.*warp+1.7*broad),5.);
      float tone=.92+visible*(.62*(broad-.5)-.19*line)+fine*.53*(pores-.5);
      tone*=1.-.29*exp(-burl*142.)+.095*(finishNoise(p.xy*57.)-.5)*visible;
      float rub=smoothstep(.017,.024,abs(p.z))*(1.-smoothstep(-.32,-.18,p.y));
      return color*tone*mix(vec3(1.04,.95,.88),vec3(1.32,1.29,1.18),rub);
    }
    if(kind<2.5){
      vec2 uv=vec2(p.y,p.x+.73*p.z);
      float patina=finishNoise(uv*80.);
      float brush=finishNoise(uv*vec2(54.,1480.));
      if(p.y>.78){
        vec2 endFace=p.xz+vec2(.02,0.);
        float rim=smoothstep(.8394,.83998,p.y);
        float scuff=finishNoise(endFace*1280.);
        brush=mix(brush,scuff,rim);
        float flecks=smoothstep(.63,.87,finishNoise(vec2(p.y,p.x-p.z)*468.));
        color*=1.+fine*smoothstep(.78,.81,p.y)*(.22*(scuff-.5)-.23*flecks);
      }
      float stain=smoothstep(.63,.92,patina);
      return color*(1.+.62*visible*(patina-.5)+.32*fine*(brush-.5))*
        mix(vec3(1.),vec3(1.16,.79,.61),stain*visible);
    }
    float grain=finishNoise(vec2(p.y+.72*p.x,p.z)*515.);
    return color*(1.+.52*fine*(grain-.5));
  }
`
export function armMaterial(){
  const material=new T.MeshStandardMaterial({vertexColors:true})
  material.onBeforeCompile=shader=>{
    const vary='varying vec4 armSurface;\n'
    shader.vertexShader=vary+'attribute vec4 armPoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n armSurface=armPoint;')
    shader.fragmentShader=vary+armGLSL+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 localArm=armSurface.xyz;
        float kind=armSurface.w;
        diffuseColor.rgb=historicFinish(diffuseColor.rgb,localArm,kind,length(fwidth(localArm)));
      `).replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        roughnessFactor=kind<1.5?.56:kind<2.5?.38:.79;
      `).replace('#include <metalnessmap_fragment>',`
        #include <metalnessmap_fragment>
        metalnessFactor=kind>1.5 && kind<2.5?.58:.0;
      `).replace('#include <opaque_fragment>',`
        if(armSurface.y>.828 && armSurface.y<.84){
          float inside=1.-smoothstep(.008,.0087,length(armSurface.xz+vec2(.02,0.)));
          outgoingLight*=1.-inside*(1.-smoothstep(.829,.840,armSurface.y));
        }
        #include <opaque_fragment>
      `)
  }
  return material
}

// A solid display silhouette, with baked walnut and dark iron tones.
// Coordinates are relative to the coat so both detail levels follow the
// same shoulder. There are no moving or internal parts.
export function slungArm(close=true,held=false){
  const positions=[],colors=[],indices=[]
  const sides=close?20:5
  const profile=close?[
    [.55,.024,.063,.035],[.56,.025,.063,.035],[.61,.025,.061,.034],
    [.72,.024,.055,.031],[.81,.022,.047,.026],[.875,.021,.038,.020],
    [.925,.019,.029,.014],[.966,.018,.023,.009],[1.01,.019,.024,.005],
    [1.055,.021,.031,.003],[1.1,.023,.035,0],[1.18,.023,.034,0],
    [1.29,.021,.031,0],[1.46,.019,.027,0],[1.65,.017,.022,0],
    [1.78,.015,.019,0],[1.79,.014,.018,0]
  ]:[
    [.55,.024,.063,.035],[.58,.024,.062,.033],[.84,.021,.044,.023],
    [.98,.019,.026,.006],[1.1,.023,.035,0],[1.29,.021,.031,0],
    [1.65,.017,.022,0],[1.79,.015,.019,0],[1.8,.014,.014,0],[2.04,.014,.014,0]
  ]
  for(const [y,w,d,offset] of profile){
    for(let i=0;i<sides;i++){
      const a=i*2*Math.PI/sides,k=positions.length/3
      const x=Math.sin(a),z=Math.cos(a)
      // On the carried model +X points down toward the loose sling.
      // Present the broad face of the stock to the side of the figure.
      // The simplified stock includes the thickness of the butt plate.
      const end=!close && y===.55?.007:0
      positions.push(y>=1.8?-.02+d*z:offset+d*z,y-1.2-end,-w*x)
      const tone=new T.Color(close?0x805135:y>=1.8 || y===.55 || (y>1.28 && -z>.39)?0x484746:0x69452e)
      tone.multiplyScalar(.94+.09*Math.sin(17*a+y*9))
      colors.push(tone.r,tone.g,tone.b)
      if(k>=sides){
        const j=i===sides-1?k-i:k+1
        indices.push(k-sides,j-sides,j,k-sides,j,k)
      }
    }
  }
  const base=positions.length/3-sides
  for(let i=1;i<sides-1;i++)indices.push(0,i+1,i,base,base+i,base+i+1)
  const woodEnd=positions.length/3
  // In the carry frame the forestock runs along local Y. The leather
  // hangs underneath it instead of wrapping around a shoulder.
  if(close){
    function metal(shape,tone=.095){
      const start=positions.length/3
      for(const i of shape.index.array)indices.push(start+i)
      positions.push(...shape.attributes.position.array)
      for(let i=0;i<shape.attributes.position.count;i++)colors.push(tone,tone*.97,tone*.91)
      shape.dispose()
    }
    // Bevels catch the raking light in the rotating display.
    for(const [y,r,w] of [[.01,.037,.026],[.31,.032,.023],[.56,.028,.019]]){
      const band=new T.LatheGeometry([[-.011,.93],[-.009,1],[.009,1],[.011,.93]]
        .map(([along,k])=>new T.Vector2(r*k,along)),24)
      metal(band.scale(1,1,w/r).translate(r-.035,y,0),.15)
    }
    // Exterior silhouette shared by the hill figures and the object viewer.
    const oval=(x,y,z,w,h,d,tone)=>metal(new T.SphereGeometry(1,20,12).scale(w,h,d).translate(x,y,z),tone)
    const curve=(points,r)=>metal(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),18,r,8))
    oval(.035,-.65,0,.064,.007,.025)
    oval(0,-.138,.021,.021,.084,.005,.13)
    oval(-.003,-.163,.027,.011,.011,.005)
    for(const y of [-.195,-.084]){
      oval(.002,y,.025,.0048,.0048,.0017,.19)
      metal(new T.BoxGeometry(.0011,.007,.0004).rotateZ(11*y).translate(.002,y,.0266),.035)
    }
    oval(-.049,-.126,.027,.009,.011,.009,.13)
    curve([[0,-.163,.027],[-.032,-.173,.027],[-.052,-.153,.027],[-.049,-.126,.027]],.007)
    curve([[.023,-.235,0],[.049,-.218,0],[.056,-.18,0],[.05,-.147,0],[.028,-.136,0]],.004)
    curve([[.022,-.181,0],[.036,-.186,0],[.047,-.197,0]],.004)
    // The display barrel rolls over a worn rim into a shallow dark recess.
    // Bake occlusion into the vertex colors for both field and studio light.
    const rim=[[0,-.08,.08],[.016,-.08,.09],[.016,-.079,.115],
      [.013,.8385,.115],[.0128,.8395,.19],[.0123,.84,.23],
      [.0087,.84,.18],[.0081,.8396,.085],[.008,.837,.022],
      [.008,.83,.004],[0,.829,.002]]
    const ring=new T.LatheGeometry(rim.map(([r,h])=>new T.Vector2(r,h)),32)
    const first=colors.length
    metal(ring.translate(-.02,0,0))
    for(let k=first;k<colors.length;k+=3){
      const tone=rim[(k-first)/3%rim.length][2]
      colors[k]=tone
      colors[k+1]=tone*.97
      colors[k+2]=tone*.91
    }
    const profile=new T.Shape()
    profile.moveTo(-.007,-.011)
    profile.lineTo(.006,-.011)
    profile.lineTo(.006,.011)
    profile.lineTo(.002,.011)
    profile.lineTo(-.007,.003)
    profile.closePath()
    const sight=new T.ExtrudeGeometry(profile,{depth:.004,bevelThickness:.0006,
      bevelSize:.0006,bevelSegments:2})
    sight.setIndex(Array.from({length:sight.attributes.position.count},(_,i)=>i))
    metal(sight.translate(-.035,.796,-.002),.09)
  }
  const finish=[]
  if(close)for(let i=0;i<positions.length;i+=3)
    finish.push(positions[i],positions[i+1],positions[i+2],i<woodEnd*3?1:2)
  if(!held){
    // Fit the same stock and metalwork to the shoulder strap. Keep the
    // sling itself in body space so it wraps around the coat.
    for(let i=0;i<positions.length;i+=3){
      const [x,y,z]=[positions[i],positions[i+1]+1.2,positions[i+2]]
      positions[i]=.235-z
      positions[i+1]=y
      positions[i+2]=-.183-.121*(y-1.4)+x
    }
  }
  const sling=rifleSling(close,held)
  const start=positions.length/3
  for(const i of sling.index.array)indices.push(start+i)
  positions.push(...sling.attributes.position.array)
  for(let i=0;i<sling.attributes.position.count;i++){
    colors.push(.094,.054,.032)
    const p=sling.attributes.position
    if(close)finish.push(p.getX(i),p.getY(i),p.getZ(i),3)
  }
  sling.dispose()
  const g=new T.BufferGeometry()
  if(close)g.setAttribute('armPoint',new T.Float32BufferAttribute(finish,4))
  g.userData.slingStart=start
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

export function rifleSling(close,held){
  const path=new T.CatmullRomCurve3((held?[
    [.018,-.18,0],[.069,-.083,.008],[.09,.091,.012],[.066,.23,.007],[.017,.31,0]
  ]:[
    [.235,1.5,-.19],[.207,1.462,-.089],[.172,1.453,.007],
    [.167,1.391,.112],[.188,1.274,.124],[.218,1.12,.056],[.235,1.03,-.14]
  ]).map(p=>new T.Vector3(...p)))
  const divisions=close?24:8,edges=close?8:4
  const strap=new T.TubeGeometry(path,divisions,.011,edges,false)
  if(close){
    // Lay the broad face over the shoulder. A loose sling hangs in the
    // stock frame instead. Both strips keep rounded edges at the bends.
    const p=strap.attributes.position
    for(let i=0;i<=divisions;i++){
      const t=i/divisions,center=path.getPointAt(t),tangent=path.getTangentAt(t)
      const lateral=held?new T.Vector3(0,0,1):new T.Vector3(1,0,0)
      const across=lateral.cross(tangent).normalize()
      const width=tangent.clone().cross(across).normalize().applyAxisAngle(tangent,(held?.18:.08)*Math.sin(t*6.28))
      across.crossVectors(width,tangent)
      for(let j=0;j<=edges;j++){
        const a=j*2*Math.PI/edges
        const flat=v=>Math.sign(v)*Math.abs(v)**.47
        const point=center.clone().addScaledVector(width,.014*flat(Math.cos(a)))
          .addScaledVector(across,.003*flat(Math.sin(a)))
        p.setXYZ(i*(edges+1)+j,point.x,point.y,point.z)
      }
    }
    strap.computeVertexNormals()
    const n=strap.attributes.normal,v=new T.Vector3(),w=new T.Vector3()
    for(let j=0;j<n.count;j+=edges+1){
      v.fromBufferAttribute(n,j).add(w.fromBufferAttribute(n,j+edges)).normalize()
      for(const index of [j,j+edges])n.setXYZ(index,v.x,v.y,v.z)
    }
  }
  return strap
}

// The rifle pitches around a point behind the shoulder. Counter-rotate
// only the leather resting on the coat. The free sections at the back
// interpolate to the stock so both attachment points stay fixed.
export function carryFit(u,v){
  const pivot=new T.Vector3(.19,1.42,-.166)
  const rotation=new T.Euler(-.015+.19*u,0,-.092+.184*v)
  const offset=pivot.clone().sub(pivot.applyEuler(rotation))
  offset.y-=.008
  return {rotation,offset,weights:[(1-u)*(1-v),u*(1-v),(1-u)*v,u*v]}
}

export function shoulderArm(coat){
  const g=slungArm(),start=g.userData.slingStart
  const surface=new T.Mesh(coat,new T.MeshBasicMaterial({side:T.DoubleSide}))
  surface.scale.set(.474,.743,.326)
  surface.position.y=1.102
  surface.updateMatrixWorld()
  const ray=new T.Raycaster(),center=new T.Vector3(),p=new T.Vector3()
  const position=g.attributes.position
  const targets=[],normals=[],stations=[]
  for(let i=start;i<position.count;i+=9){
    center.fromBufferAttribute(position,i).lerp(p.fromBufferAttribute(position,i+4),.5)
    // Blend between vertical shoulder sections and horizontal chest
    // sections. The leather spans the pack behind the shoulder.
    const chest=1-T.MathUtils.smoothstep(center.y,1.23,1.37)
    const origin=new T.Vector3(center.x*(1-chest),Math.min(1.30,center.y),0)
    ray.ray.direction.subVectors(origin,center).normalize()
    ray.ray.origin.copy(center).addScaledVector(ray.ray.direction,-.24)
    const hit=ray.intersectObject(surface,false)[0]
    const support=T.MathUtils.smoothstep(center.z,-.123,-.034)
    const shift=new T.Vector3()
    if(hit){
      const inward=hit.distance-.24-.01
      const limit=center.y>1.39?.019*T.MathUtils.smoothstep(center.z,-.094,.012):.05
      shift.copy(ray.ray.direction).multiplyScalar(Math.min(inward,limit))
    }
    stations.push({i,shift,support})
  }
  for(let corner=0;corner<4;corner++){
    const {rotation,offset}=carryFit(corner%2,corner>>1)
    const inverse=new T.Matrix4().makeRotationFromEuler(rotation).setPosition(offset).invert()
    const shape=position.clone()
    for(const {i,shift,support} of stations){
      for(let j=i;j<i+9;j++){
        p.fromBufferAttribute(position,j).add(shift).applyMatrix4(inverse)
        p.lerp(center.fromBufferAttribute(position,j),1-support)
        shape.setXYZ(j,p.x,p.y,p.z)
      }
    }
    const temp=new T.BufferGeometry().setAttribute('position',shape).setIndex(g.index)
    temp.computeVertexNormals()
    targets.push(shape)
    normals.push(temp.attributes.normal)
    temp.dispose()
  }
  surface.material.dispose()
  g.morphAttributes.position=targets
  g.morphAttributes.normal=normals
  return g
}
