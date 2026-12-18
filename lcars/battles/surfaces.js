import * as T from '../vendor/three.module.js'

export async function horseMesh(){
  const response=await fetch('./horse.bin')
  if(!response.ok) throw Error('Missing horse mesh')
  const buffer=await response.arrayBuffer()
  const [count,length]=new Uint32Array(buffer,0,2)
  const points=Float32Array.from(new Int16Array(buffer,8,count*3),v=>v*.0001)
  const colors=[]
  for(let i=0;i<points.length;i+=3){
    const y=points[i+1],z=points[i+2]
    const tone=(.24+.76*T.MathUtils.smoothstep(y,.23,.79))*
      (1-.68*T.MathUtils.smoothstep(z,1.4,1.6))*(.9+.1*Math.sin(i*782.3))
    colors.push(tone,tone,tone)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(new T.BufferAttribute(new Uint16Array(buffer,8+6*count,length),1))
  shapeEars(g)
  g.computeVertexNormals()
  return g
}

// Refine the ear fronts locally. Split shared edges on both incident
// triangles, so there are no cracks when the ears rotate independently.
function shapeEars(g){
  const points=Array.from(g.attributes.position.array),tones=Array.from(g.attributes.color.array)
  let faces=g.index.array
  for(let pass=0;pass<2;pass++){
    const halves=new Map(),next=[]
    function split(a,b){
      if(Math.min(points[3*a+1],points[3*b+1])<2.17 ||
         Math.min(Math.abs(points[3*a]),Math.abs(points[3*b]))<.04)return -1
      const key=Math.min(a,b)*65536+Math.max(a,b)
      if(halves.has(key))return halves.get(key)
      const id=points.length/3
      halves.set(key,id)
      for(const data of [points,tones])for(let j=0;j<3;j++)data.push((data[3*a+j]+data[3*b+j])*.5)
      return id
    }
    for(let i=0;i<faces.length;i+=3){
      const a=faces[i],b=faces[i+1],c=faces[i+2]
      const u=split(a,b),v=split(b,c),w=split(c,a)
      if(u>=0 && v>=0 && w>=0)next.push(a,u,w,u,b,v,w,v,c,u,v,w)
      else if(u>=0)next.push(a,u,c,u,b,c)
      else if(v>=0)next.push(b,v,a,v,c,a)
      else if(w>=0)next.push(c,w,b,w,a,b)
      else next.push(a,b,c)
    }
    faces=next
  }
  for(let i=0;i<points.length;i+=3){
    const y=points[i+1]
    if(y<=2.18)continue
    const h=(y-2.195)/.115
    const side=Math.sign(points[i])
    const x=(Math.abs(points[i])-.096-.026*h)/(.037-.024*h)
    const front=T.MathUtils.smoothstep(points[i+2]-1.044-.036*h,0,.019)
    const rim=Math.hypot(x,(h-.395)*1.97)
    const bowl=front*(1-T.MathUtils.smoothstep(rim,.33,.93))
    points[i+2]-=.029*bowl*(1-.47*h)
    points[i]+=side*.004*x*bowl
    tones[i]*=1-.64*bowl
    tones[i+1]*=1-.79*bowl
    tones[i+2]*=1-.72*bowl
  }
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(tones,3))
  g.setIndex(faces)
}

// Positions are local to the moving wagon. The five support lines stay
// fixed while each unsupported panel settles and responds to the breeze.
export const bowSpacing=.78
export function canvasCover(){
  const g=new T.PlaneGeometry(1,1,72,96)
  const p=g.attributes.position,uv=g.attributes.uv
  const colors=[],flex=[]
  for(let i=0;i<p.count;i++){
    const a=Math.PI*uv.getX(i),v=uv.getY(i),z=(v-.5)*4*bowSpacing
    const x=Math.cos(a),y=Math.sin(a)
    const loose=Math.sin(v*4*Math.PI)**2
    const edge=Math.exp(-y*6)
    const wrinkle=.011*Math.sin(25*a+3*z)+.005*Math.cos(47*a-5*z)
    const fold=loose*(wrinkle*(.52+edge)-.047+.013*Math.sin(5*a+2*z))
    const hem=Math.min(v,1-v)<.012 || y<.015
    p.setXYZ(i,x*(.802+fold),y*(.96+fold)-.042*edge*loose,z)
    const tone=(hem?.66:1)*(.94-.18*edge+.06*Math.cos(13*a+z)+.035*Math.sin(43*a-4*z))
    colors.push(tone,tone*(1-.06*edge),tone*(1-.14*edge))
    flex.push(x*loose,y*loose,a)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  g.userData.rest=p.array.slice()
  g.userData.flex=Float32Array.from(flex)
  return g
}

export function billow(g,seconds){
  const p=g.attributes.position,{rest,flex}=g.userData
  for(let i=0;i<p.count;i++){
    const k=3*i,z=rest[k+2],a=flex[k+2]
    const gust=.008*Math.sin(2.3*seconds+3*z+a)+.004*Math.cos(4.7*seconds-6*z+7*a)
    p.setXY(i,rest[k]+gust*flex[k],rest[k+1]+gust*flex[k+1])
  }
  p.needsUpdate=true
  g.computeVertexNormals()
}

export function wagonBow(){
  // Sample at the same angles as the cover. Offset the timber along
  // the ellipse normal to leave two millimetres for the folded seam.
  const arc=new T.Curve()
  arc.getPoint=(t,target=new T.Vector3())=>{
    const a=Math.PI*t,x=Math.cos(a),y=Math.sin(a)
    const inset=.021/Math.hypot(x/.802,y/.96)
    return target.set(.802*x-inset*x/.802,.96*y-inset*y/.96,0)
  }
  // TubeGeometry normally spaces samples by arc length. Use the same
  // angular parameter as the canvas grid for both positions and tangents.
  arc.getPointAt=arc.getPoint
  arc.getTangentAt=arc.getTangent
  return new T.TubeGeometry(arc,72,.019,12,false)
}

// Closed cord loop. The upper bight passes through the reinforced hem
// and the lower bight catches behind the button on the timber socket.
function coverTie(){
  const path=new T.CatmullRomCurve3([
    [.796,.039,0],[.807,.037,.015],[.812,.015,.019],
    [.813,-.113,.014],[.812,-.126,0],[.813,-.113,-.014],
    [.812,.015,-.019],[.807,.037,-.015]
  ].map(p=>new T.Vector3(...p)),true)
  return new T.TubeGeometry(path,48,.0045,6,true)
}

// One cord crosses all three bound rolls and turns around the
// underside of the crate. A short raised loop makes a carrying handle.
function wagonCord(points,radius,closed){
  const path=new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x,y,0)),closed)
  return new T.TubeGeometry(path,closed?144:28,radius,7,closed)
}

function cargoLashing(){
  const half=[[0,.528],[.12,.528],[.18,.528],[.218,.521],[.249,.499],
    [.267,.469],[.276,.432],[.294,.369],[.3,.35],[.301,.33],
    [.301,.22],[.301,0],[.301,-.22],[.301,-.32],[.299,-.34],
    [.292,-.35],[.275,-.352],[.21,-.352],[0,-.352]]
  return wagonCord([...half,...half.slice(1,-1).reverse().map(([x,y])=>[-x,y])],.009,true)
}

function canvasMaterial(){
  const cloth=new T.MeshStandardMaterial({roughness:.96,side:T.DoubleSide,vertexColors:true})
  cloth.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 clothUV;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      clothUV=uv;
    `)
    shader.fragmentShader='varying vec2 clothUV;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=clothUV*vec2(2.78,3.12);
      vec2 width=fwidth(p);
      float thread=sin(p.x*1730.)*sin(p.y*1630.);
      float grain=thread*(1.-smoothstep(.001,.004,max(width.x,width.y)));
      float distanceToSeam=abs(fract(4.*clothUV.y+.5)-.5)*.78;
      float seam=1.-smoothstep(.006,.009+width.y,distanceToSeam);
      float stitch=1.-smoothstep(.0007,.0014+width.y,abs(distanceToSeam-.004));
      float line=step(.35,fract(p.x*97.))*(1.-smoothstep(.003,.012,width.x));
      float stain=sin(12.*p.x+4.*p.y)*sin(17.*p.y-3.*p.x);
      diffuseColor.rgb*=1.+.13*grain+.026*stain-.15*seam-.26*stitch*line;
      if(!gl_FrontFacing) diffuseColor.rgb*=.53;
    `)
  }
  return cloth
}

// Local X spans the ridge. Keep the two end triangles vertical so that
// masonry uses the same scale and course heights as the wall underneath.
export function gableGeometry(){
  const geometry=new T.BoxGeometry(1,1,1,1,1,2)
  const p=geometry.attributes.position
  for(let i=0;i<p.count;i++){
    if(p.getY(i)>0) p.setY(i,.5-2*Math.abs(p.getZ(i)))
  }
  geometry.computeVertexNormals()
  return geometry
}

// Project a recessed curtain onto each pane along the camera ray. No
// transparency sorting, interior meshes or per-window environment maps.
// World centre and strength of the illustrative Leister evening light.
export const councilLight={value:new T.Vector4()}
councilLight.value.w=0
function glazing(){
  const glass=new T.MeshStandardMaterial({roughness:.24})
  glass.onBeforeCompile=shader=>{
    shader.uniforms.councilLight=councilLight
    const vary='uniform vec4 councilLight; varying float lamp; varying vec2 pane; varying vec3 sight; varying float room;\n'
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      mat4 frame=modelMatrix*instanceMatrix;
      lamp=councilLight.w*(1.-smoothstep(4.,4.9,distance(frame[3].xyz,councilLight.xyz)))
        *step(frame[3].y,councilLight.y+1.);
      vec3 eye=cameraPosition-(frame*vec4(position,1.)).xyz;
      vec3 across=normalize(frame[0].xyz);
      vec3 forward=normalize(frame[2].xyz);
      bool side=abs(normal.x)>.5;
      sight=vec3(dot(eye,side?forward:across),eye.y,abs(dot(eye,side?across:forward)));
      pane=vec2(side?position.z:position.x,position.y);
      room=fract(sin(dot(instanceMatrix[3].xyz,vec3(.93,4.72,2.31)))*317.5);
    `)
    shader.fragmentShader=vary+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 ray=normalize(sight);
      vec2 fabric=pane-vec2(.155,.102)*ray.xy/max(.13,ray.z);
      float border=max(abs(fabric.x),abs(fabric.y));
      float fold=.62+.2*sin(61.*fabric.x+2.*fabric.y)+.14*cos(93.*fabric.x);
      float gap=.08+.32*room+.052*cos(fabric.y*6.);
      float curtain=smoothstep(gap-.025,gap+.025,abs(fabric.x))*(1.-smoothstep(.47,.51,border));
      float shade=smoothstep(.48-room*.44,.5-room*.44,fabric.y)*step(.6,room);
      vec2 cell=floor((pane+.5)*vec2(3.,4.));
      float ripple=.026*sin(dot(cell,vec2(12.,27.))+room*30.);
      float sky=smoothstep(-.09,.31,-ray.y+ripple);
      float fresnel=.065+.38*pow(1.-clamp(ray.z,0.,1.),4.);
      vec3 reflection=mix(vec3(.32,.23,.13),vec3(.56,.74,.96),sky);
      outgoingLight=outgoingLight*.42+reflection*fresnel+
        vec3(.23,.19,.135)*max(curtain*fold,shade*.72)*(1.-fresnel);
      float pool=1.-smoothstep(.05,.86,length(pane-vec2(.12,-.16)));
      vec3 warm=vec3(1.,.39,.085)*(.46+.83*pool)*(.76+.24*room);
      outgoingLight=mix(outgoingLight,warm*(1.-.66*max(curtain*fold,shade)),lamp);
      #include <opaque_fragment>
    `)
  }
  return glass
}

// Two of the paling silhouettes on PA-341 sheet 3. Extrude the whole
// outline so the shoulder below each tip continues into the board.
export function paling(shoulder){
  const outline=new T.Shape()
  outline.moveTo(-.5,-.5)
  outline.lineTo(-.5,.337)
  if(shoulder){
    outline.bezierCurveTo(-.5,.36,-.23,.362,-.23,.376)
    outline.bezierCurveTo(-.23,.39,-.49,.397,-.49,.413)
    outline.quadraticCurveTo(-.45,.45,0,.5)
    outline.quadraticCurveTo(.45,.45,.49,.413)
    outline.bezierCurveTo(.49,.397,.23,.39,.23,.376)
    outline.bezierCurveTo(.23,.362,.5,.36,.5,.337)
  }else{
    outline.lineTo(-.5,.433)
    outline.quadraticCurveTo(-.49,.47,0,.5)
    outline.quadraticCurveTo(.49,.47,.5,.433)
    outline.lineTo(.5,.337)
  }
  outline.lineTo(.5,-.5)
  outline.closePath()
  return new T.ExtrudeGeometry(outline,{depth:1,bevelEnabled:false,curveSegments:5}).translate(0,0,-.5)
}

// Read a different strip of wood grain for each board. Keep the UVs
// within a plank so the source texture cannot introduce a second joint.
function timber(map,painted){
  const surface=new T.MeshStandardMaterial({map,roughness:.89})
  surface.customProgramCacheKey=()=>painted?'washedBoards':'woodShingles'
  surface.onBeforeCompile=shader=>{
    if(painted){
      shader.vertexShader='varying vec2 vBoard;\n'+shader.vertexShader
      shader.fragmentShader='varying vec2 vBoard;\n'+shader.fragmentShader
    }
    shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      float key=fract(dot(instanceMatrix[3].xyz,vec3(7.27,5.31,8.93)));
      vec3 extent=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec3 p=extent*position;
      float grain=${painted?'extent.x>max(extent.y,extent.z)?p.x:extent.y>extent.z?p.y:p.z':'p.z'};
      float lateral=${painted?'extent.y>max(extent.x,extent.z)?position.x:position.y':'position.x'};
      ${painted?'vBoard=vec2(position.y+.5,step(extent.y,max(extent.x,extent.z)));':''}
      vMapUv=vec2((floor(8.*key)+.5+lateral*.68)/8.,grain*.56+key);
    `)
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 fibers=texture2D(map,vMapUv).rgb;
      float tone=dot(fibers,vec3(.26,.61,.13));
      ${painted?`
        // Lap shadow under the course above. Filter at distance to avoid stripes.
        float top=1.-vBoard.x;
        float pixel=max(fwidth(top),.001);
        float lap=(1.-smoothstep(.01,.088+pixel,top))*vBoard.y/(1.+pixel*14.);
        float wear=1.-smoothstep(.028,.089,tone);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.67,.54,.40),wear)*(1.-.51*lap);
      `:''}
      diffuseColor.rgb*=${painted?'clamp(.84+tone*1.15,.83,1.08)':'clamp(.49+tone*2.85,.41,1.32)'};
    `)
  }
  return surface
}

// Preserve matching edge vertices on the end caps and the UV seam.
export function fallenTimber(){
  const g=new T.CylinderGeometry(.45,.5,1,32,22)
  const {position:p,normal,uv}=g.attributes
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),h=p.getY(i)
    const a=Math.atan2(z,x)
    const r=1+.056*Math.cos(3*a+2*h)+.029*Math.sin(8*a-4*h)+.018*Math.cos(13*a+3*h)
    const bend=.063*Math.sin(7*h)+.028*Math.cos(14*h)
    p.setXYZ(i,x*r+bend,h,z*r+.051*Math.sin(h*10))
    if(Math.abs(normal.getY(i))<.5)
      uv.setXY(i,uv.getX(i)+.012*Math.sin(h*21+a*3),uv.getY(i))
  }
  g.computeVertexNormals()
  return g
}

function weatheredBark(map){
  const material=new T.MeshStandardMaterial({map,roughness:.98})
  material.onBeforeCompile=shader=>{
    const vary='varying vec3 timberPoint; varying float endFace,vertical;\n'
    shader.vertexShader=vary+shader.vertexShader.replace('#include <uv_vertex>',`
      #include <uv_vertex>
      timberPoint=position;
      vertical=dot(position.xz,vec2(normalize(instanceMatrix[0].xyz).y,normalize(instanceMatrix[2].xyz).y));
      endFace=step(.95,abs(normal.y));
      vec2 offset=fract(instanceMatrix[3].xy*vec2(.371,.773));
      // Keep the scale of the bark independent of the cut length.
      vMapUv=uv*vec2(1.,length(instanceMatrix[1].xyz)/2.2)+offset;
    `)
    shader.fragmentShader=vary+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec3 p=timberPoint;
      float radius=length(p.xz);
      vec2 heart=p.xz+vec2(.047,-.034);
      float angle=atan(heart.y,heart.x+.00001);
      float radial=length(heart)+.007*sin(9.*angle)+.003*sin(21.*angle);
      float phase=radial*174.+1.6*sin(22.*radial+angle);
      float ring=sin(phase)*(1.-smoothstep(.8,3.1,fwidth(phase)));
      float exposed=endFace*(1.-smoothstep(.36,.44,radius));
      float crevice=smoothstep(.26,.50,abs(vertical));
      // Taper checks inward from the bark and soften them at distance.
      float split=abs(sin(angle*2.+.51*sin(angle*3.)+.047*sin(43.*radial)))*radial;
      float crack=(1.-smoothstep(.001,.006+fwidth(split),split))*
        smoothstep(.17,.42,radial)*(1.-smoothstep(.006,.028,fwidth(split)));
      float grain=dot(diffuseColor.rgb,vec3(.25,.62,.13));
      vec3 cut=vec3(.31,.178,.087)*(.76+.13*ring+.47*grain)*(1.-.81*crack);
      diffuseColor.rgb=mix(diffuseColor.rgb*(1.34-.66*crevice),cut,exposed);
      float relief=mix(.009*grain,.00024*ring-.0016*crack,exposed);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 du=dFdx(-vViewPosition),dv=dFdy(-vViewPosition);
      vec3 along=cross(dv,normal),across=cross(normal,du);
      float area=dot(du,along);
      float close=1.-smoothstep(.003,.016,max(length(du),length(dv)));
      vec3 slope=along*dFdx(relief)+across*dFdy(relief);
      normal=normalize(normal-close*sign(area)*slope/max(abs(area),1.e-10));
    `)
  }
  return material
}

// Angular fieldstone with broad bedding faces. Deform by position only
// so duplicate vertices on neighboring facets never open visible seams.
export function fieldstone(variant,outcrop=false){
  const rock=new T.IcosahedronGeometry(.5,outcrop?9:2)
  // Split slabs keep sharper shoulders than the rounded cobbles.
  const power=outcrop?6:[4,8,6,10,5][variant%5]
  const p=rock.attributes.position
  for(let i=0;i<p.count;i++){
    const x=2*p.getX(i),y=2*p.getY(i),z=2*p.getZ(i)
    const phase=variant*1.79
    const r=.5/Math.pow(Math.abs(x)**power+Math.abs(y)**power+Math.abs(z)**power,1/power)
    const grain=outcrop?.019*Math.sin(19*x+12*z+phase)*Math.cos(21*y+5*z)+
      .012*Math.sin(36*z-11*y+phase)*Math.cos(31*x+4*z):
      .019*Math.sin(11*z+7*x+phase)*Math.cos(9*y-3*x)-
      .078*Math.max(0,Math.sin(4*x+phase)*Math.cos(5*z-2*y+phase))**4
    const chip=1+grain+.074*Math.sin(7*x-4*z+phase)+.051*Math.cos(9*y+5*x-phase)
    p.setXYZ(i,r*x*chip+.063*y*Math.cos(phase),r*y*(.93+grain+.09*Math.cos(5*z+phase))+.035*x,
      r*z*chip+.061*x*Math.sin(phase))
  }
  // Weld the icosahedron faces before computing normals. A continuous
  // three-axis projection below lets us discard the spherical UV seam.
  const smooth=new T.BufferGeometry(),vertices=[],indices=[],shared=new Map()
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const key=[x,y,z].map(v=>Math.round(v*1e6)).join(',')
    if(!shared.has(key)){
      shared.set(key,vertices.length/3)
      vertices.push(x,y,z)
    }
    indices.push(shared.get(key))
  }
  smooth.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  smooth.setIndex(indices)
  smooth.computeVertexNormals()
  rock.dispose()
  return smooth
}

function outcropMaterial(map,loose=false){
  const stone=new T.MeshStandardMaterial({map,roughness:.88})
  if(loose)stone.defines={LOOSE_STONE:1}
  stone.onBeforeCompile=shader=>{
    const vary='varying vec3 granite,rockAxis;\n'
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 extent=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      granite=position*extent+instanceMatrix[3].xyz;
      #ifdef LOOSE_STONE
        // Use a continuous projection across duplicated facet edges. The
        // actual face normals still carry the angular silhouette in light.
        rockAxis=position;
      #else
        rockAxis=normalize(normal/extent);
      #endif
    `)
    shader.fragmentShader=vary+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 weights=pow(abs(rockAxis),vec3(4.));
      weights/=max(dot(weights,vec3(1.)),.0001);
      #ifdef LOOSE_STONE
        vec3 st=granite/.83;
      #else
        vec3 st=granite/1.7;
      #endif
      vec3 mineral=texture2D(map,st.yz).rgb*weights.x+
        texture2D(map,st.xz).rgb*weights.y+texture2D(map,st.xy).rgb*weights.z;
      float grain=dot(mineral,vec3(.30,.58,.12));
      float layer=dot(granite,vec3(.19,.97,-.13))+.042*grain;
      float split=abs(fract(layer*.91)-.5);
      float aa=max(.001,fwidth(layer));
      float crack=1.-smoothstep(.002,.009+aa,split);
      float vein=crack*(1.-smoothstep(.005,.05,aa))*(1.-smoothstep(.28,.63,grain));
      #ifdef LOOSE_STONE
        // Loose blocks darken below their bedding line. Broken patches
        // of pale lichen collect on the upper shoulders of the stone.
        vec2 patchUV=vec2(granite.x+.71*granite.z,granite.y-.59*granite.z);
        float speck=texture2D(map,patchUV*3.65).g;
        float crust=smoothstep(.23,.42,speck+.22*grain)*smoothstep(.08,.44,rockAxis.y);
        float bed=smoothstep(-.47,-.07,rockAxis.y+.21*(grain-.24));
        float detail=1.-smoothstep(.003,.022,length(fwidth(granite)));
        mineral*=mix(vec3(.59,.55,.48),vec3(1.),bed);
        mineral*=1.+detail*.55*(speck-.25);
        mineral=mix(mineral,vec3(.34,.37,.21),.49*crust);
      #endif
      diffuseColor.rgb*=mineral*(1.-.72*vein);
    `).replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      #ifdef LOOSE_STONE
        float relief=detail*(.004*grain+.0014*speck-.0018*vein+.0007*crust);
      #else
        float relief=.009*grain-.004*vein;
      #endif
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 a=cross(dy,normal),b=cross(normal,dx);
      #ifdef LOOSE_STONE
        // Keep some planar fracture shading on the welded mesh, easing
        // toward the shared vertex normals along the worn corners.
        vec3 facet=normalize(cross(dx,dy));
        normal=normalize(mix(normal,facet,.38));
        a=cross(dy,normal);
        b=cross(normal,dx);
      #endif
      float area=dot(dx,a);
      normal=normalize(normal-sign(area)*(a*dFdx(relief)+b*dFdy(relief))/max(abs(area),1.e-10));
    `)
  }
  return stone
}

// Evaluate wear in wheel space. Dirt stays on the same area of iron
// during rotation, recoil, close inspection and timeline scrubbing.
function ironTire(){
  const material=new T.MeshStandardMaterial({roughness:.67,metalness:.32})
  material.onBeforeCompile=shader=>{
    const vary='varying vec3 rimPoint;\n'
    shader.vertexShader=vary+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      rimPoint=position;
    `)
    shader.fragmentShader=vary+`
      float ironGrain(vec3 p){
        vec3 cell=fract(p*.1031);
        cell+=dot(cell,cell.yzx+33.33);
        return fract((cell.x+cell.y)*cell.z);
      }
      float ironNoise(vec3 p){
        vec3 i=floor(p),u=fract(p);
        u=u*u*(3.-2.*u);
        vec3 x=vec3(1,0,0),y=x.zxy,z=x.yzx;
        return mix(mix(mix(ironGrain(i),ironGrain(i+x),u.x),
          mix(ironGrain(i+y),ironGrain(i+x+y),u.x),u.y),
          mix(mix(ironGrain(i+z),ironGrain(i+x+z),u.x),
          mix(ironGrain(i+y+z),ironGrain(i+x+y+z),u.x),u.y),u.z);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float pixel=length(fwidth(rimPoint));
      float detail=1.-smoothstep(.002,.012,pixel);
      float fleck=ironNoise(rimPoint*218.);
      float stain=.71*ironNoise(rimPoint*36.)+.29*mix(.5,fleck,detail);
      float tread=smoothstep(.597,.599,length(rimPoint.yz))*
        (1.-smoothstep(.022,.034,abs(rimPoint.x)));
      float score=sin(2270.*rimPoint.x+2.*stain)*(1.-smoothstep(.0006,.002,pixel));
      float polish=tread*(.71+.23*stain+.06*score);
      float earth=smoothstep(.49,.76,stain)*(1.-.68*polish);
      diffuseColor.rgb*=.76+.49*stain+.4*polish;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.208,.129,.064),.69*earth);
    `).replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      roughnessFactor+=.18*earth-.29*polish;
    `).replace('#include <metalnessmap_fragment>',`
      #include <metalnessmap_fragment>
      metalnessFactor+=.21*polish-.24*earth;
    `)
  }
  return material
}

export async function surfaces(shapes){
  const loader=new T.TextureLoader()
  const materials={}
  const specifications={
    brick:[new T.BoxGeometry(),1.2],slate:[new T.BoxGeometry(),4.5],
    planks:[new T.BoxGeometry(),1.6],bark:[new T.CylinderGeometry(.44,.5,1,12),2.2],
    stone:[new T.DodecahedronGeometry(.5,1),1.7]
  }
  await Promise.all([
    horseMesh().then(g=>{shapes.horse=g}),
    ...Object.entries(specifications).map(async ([name,[geometry,size]])=>{
      const map=await loader.loadAsync('./'+name+'.jpg')
      map.colorSpace=T.SRGBColorSpace
      map.wrapS=map.wrapT=T.RepeatWrapping
      map.anisotropy=4
      shapes[name]=geometry
      const surface=materials[name]=new T.MeshStandardMaterial({map,roughness:.91})
      // Project at a fixed physical scale across differently sized instances.
      surface.onBeforeCompile=shader=>{
        shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
          #include <uv_vertex>
          vec3 s=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
          vec3 p=position*s;
          vec3 n=abs(normal);
          vec2 plane=n.y>max(n.x,n.z)?p.xz:n.x>n.z?p.zy:p.xy;
          vMapUv=plane/${size.toFixed(2)};
          ${name==='brick'?'vMapUv.y+=instanceMatrix[3].y/1.2;':''}
          ${name==='bark'?'vMapUv=uv*vec2(1.,s.y/2.2);':''}
          ${name==='planks'?'if(s.y<max(s.x,s.z)) vMapUv=vMapUv.yx;':''}
        `)
      }
      surface.customProgramCacheKey=()=>name
    })
  ])
  // Break up the rounded outline of loose stone. Use position alone so
  // duplicated vertices along facet edges receive the same displacement.
  shapes.shale=new T.IcosahedronGeometry(.5,1)
  const rock=shapes.shale.attributes.position
  for(let i=0;i<rock.count;i++){
    const x=rock.getX(i),y=rock.getY(i),z=rock.getZ(i)
    const r=1+.17*Math.sin(x*13+y*16-z*6)+.09*Math.cos(z*19+x*7)
    rock.setXYZ(i,x*r+.19*z,Math.max(-.31,Math.min(.26,y*r))+.14*x,z*r*.83)
  }
  shapes.shale.computeVertexNormals()
  materials.shale=materials.stone
  const granite=outcropMaterial(materials.stone.map)
  const loose=outcropMaterial(materials.stone.map,true)
  for(let i=0;i<5;i++){
    shapes['fieldstoneLarge'+i]=fieldstone(i,true)
    materials['fieldstoneLarge'+i]=granite
    shapes['fieldstone'+i]=fieldstone(i)
    materials['fieldstone'+i]=loose
  }
  shapes.timber=fallenTimber()
  materials.timber=weatheredBark(materials.bark.map)
  shapes.paling=paling(true)
  shapes.roundPaling=paling(false)
  shapes.shingle=new T.BoxGeometry()
  shapes.clapboard=new T.BoxGeometry()
  materials.shingle=timber(materials.planks.map,false)
  materials.paling=materials.roundPaling=materials.clapboard=timber(materials.planks.map,true)
  shapes.shopGlass=new T.PlaneGeometry(1,1)
  const shopGlass=materials.shopGlass=new T.MeshStandardMaterial({
    transparent:true,depthWrite:false,roughness:.24
  })
  shopGlass.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 paneGrid;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\n paneGrid=uv*4.;')
    shader.fragmentShader='varying vec2 paneGrid;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 cell=floor(paneGrid),p=fract(paneGrid)-.5;
      float seed=dot(cell,vec2(23.7,41.3));
      // Small variations between the sixteen lights of each sash.
      // Waviness fades before it aliases on distant windows.
      float nearGlass=1.-smoothstep(.04,.18,length(fwidth(paneGrid)));
      vec2 ripple=vec2(sin(p.y*11.+seed),cos(p.x*16.+p.y*4.+seed));
      vec2 tilt=.021*vec2(cos(seed),sin(seed))+.012*ripple+.032*p;
      vec3 gaze=normalize(vViewPosition);
      vec3 worldNormal=inverseTransformDirection(normal,viewMatrix);
      vec3 tangent=cross(vec3(0.,1.,0.),worldNormal);
      vec3 surface=normalize(worldNormal+nearGlass*(tilt.x*tangent+vec3(0.,tilt.y,0.)));
      vec3 sky=reflect(-inverseTransformDirection(gaze,viewMatrix),surface);
      float side=1.-clamp(dot(normal,gaze),0.,1.);
      float horizon=smoothstep(-.035,.19,sky.y);
      vec3 light=mix(vec3(.13,.084,.051),vec3(.47,.61,.74),horizon);
      float dust=smoothstep(.32,.5,max(abs(p.x),abs(p.y)))*nearGlass;
      outgoingLight=.14*outgoingLight+light*(.93+.07*cos(seed))+.048*dust;
      diffuseColor.a*=.115+.53*pow(side,3.)+.056*dust;
      #include <opaque_fragment>
    `)
  }
  shapes.pane=new T.BoxGeometry()
  materials.pane=glazing()
  shapes.brickGable=shapes.plankGable=gableGeometry()
  materials.brickGable=materials.brick
  materials.plankGable=materials.planks
  shapes.canvas=canvasCover()
  shapes.bow=wagonBow()
  shapes.coverTie=coverTie()
  shapes.lashing=cargoLashing()
  shapes.crateHandle=wagonCord([[-.128,0],[-.117,-.037],[-.087,-.058],
    [0,-.068],[.085,-.057],[.117,-.037],[.128,0]],.012,false)
  shapes.cargoBand=new T.CylinderGeometry(.09,.09,.034,32,1,true)
  shapes.cargoBand.scale(1,1,.95)
  materials.crateHandle=materials.lashing=materials.coverTie=new T.MeshStandardMaterial({roughness:.91})
  materials.cargoBand=new T.MeshStandardMaterial({roughness:.79,side:T.DoubleSide})
  materials.tire=ironTire()
  materials.hoop=materials.nut=new T.MeshStandardMaterial({roughness:.67,metalness:.32})
  materials.spoke=materials.hub=materials.felloe=materials.bow=materials.planks
  materials.canvas=canvasMaterial()
  return materials
}
