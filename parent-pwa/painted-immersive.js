import * as T from './vendor/three.module.js'
import {registerPaint} from './painted-projection.js?v=continuity1'

// Stage coordinates: the opening eye is at z=12, the channel follows -Z.
// The original print supplies the opening colour, never the collision surface.
export function createImmersivePrint(art,id){
  const V=(...a)=>new T.Vector3(...a), {lerp,smoothstep,clamp}=T.MathUtils
  const forest=id===19||id===21, dusk=id===21, venice=id===20, sunrise=id===10
  const crossing=id===22||id===23
  const scene=new T.Scene(), root=new T.Group(), ratio=art.naturalWidth/art.naturalHeight
  scene.add(root)
  scene.userData.levelEntry=true
  const ink=new T.Texture(art)
  ink.colorSpace=T.SRGBColorSpace
  ink.needsUpdate=true
  const rain=crossing||id===19
  const sky=dusk?0xa57558:venice?0xc4dcec:sunrise?0xa4a19b:id===23?0x57687a:0xe6d3ae
  const dark=dusk?0x241d1c:0x253539, wood=id===22?0x923e29:0x72513a
  const haze=dusk?0x8b6552:venice?0xefe1c2:sunrise?0xd09a77:0xbab8a0
  scene.fog=new T.FogExp2(haze,forest?.047:.032)
  let seed=id+81
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const sun=new T.DirectionalLight(dusk?0xffd09a:0xffe3ba,1.75)
  sun.position.set(-8,11,6)
  scene.add(sun,new T.HemisphereLight(0xfff3db,0x827876,dusk?1.05:1.85))
  const boxes=[], batches=new Map()
  const cube=new T.BoxGeometry(), ball=new T.IcosahedronGeometry(1,1)
  const pole=new T.CylinderGeometry(.83,1,1,9), roof=new T.CylinderGeometry(.02,1,1,4,Math.PI/4)
  const transform=new T.Object3D(),up=V(0,1,0)
  function add(g,c,x,y,z,w,h,d,rot=0){
    transform.position.set(x,y,z)
    transform.scale.set(w,h,d)
    if(typeof rot==='number')transform.rotation.set(0,rot,0)
    else transform.quaternion.copy(rot)
    transform.updateMatrix()
    if(!batches.has(g))batches.set(g,[])
    batches.get(g).push([transform.matrix.clone(),new T.Color(c).multiplyScalar(.87+.19*rand())])
  }
  function beam(a,b,r,c=wood){
    const dir=b.clone().sub(a),m=a.clone().lerp(b,.5),l=dir.length()
    add(pole,c,m.x,m.y,m.z,r,l,r,new T.Quaternion().setFromUnitVectors(up,dir.normalize()))
  }
  const solid=(x,y,z,w,h,d)=>boxes.push(new T.Box3().setFromCenterAndSize(V(x,y,z),V(w,h,d)))
  function person(x,y,z,coat,hat){
    for(const q of [-1,1])beam(V(x+q*.07,y,z+q*.08),V(x,y+.3,z),.036,dark)
    add(pole,coat,x,y+.43,z,.145,.48,.12)
    add(ball,0xba865b,x,y+.74,z,.088,.11,.088)
    add(roof,hat,x,y+.84,z,.22,.12,.22)
    beam(V(x-.13,y+.54,z),V(x+.12,y+.43,z+.14),.046,coat)
  }
  function tree(x,y,z,height){
    const sign=Math.sign(x),bark=dusk?0x39271f:0x504a37
    const base=V(x,y,z),fork=V(x+.12*height*sign,y+.47*height,z)
    beam(base,fork,.055*height,bark)
    solid(x,y+.25*height,z,.13*height,.52*height,.13*height)
    function limb(a,length,angle,level){
      const b=a.clone().add(V(Math.cos(angle)*length,Math.sin(angle)*length,(rand()-.5)*length))
      beam(a,b,.082*length,bark)
      if(level){
        limb(b,length*.68,angle+.21+rand()*.49,level-1)
        limb(b,length*.74,angle-.12-rand()*.5,level-1)
      }else if(!dusk||rand()>.48){
        for(let j=0;j<3;j++)add(ball,dusk?0x413729:[0x555d41,0x697357,0x394f46][j],b.x+rand()*.52,b.y+rand()*.25,b.z+rand()*.45,.45+rand()*.5,.23+rand()*.28,.65)
      }
    }
    for(let j=0;j<3;j++)limb(fork,height*.26,.35+j*1.06,3)
  }
  function house(x,z,h,w){
    if(crossing){
      if(id===23 && rand()<.65){
        add(ball,0x374546,x,.5,z,w,1+rand()*1.5,3)
        return
      }
      h*=.55
      const side=-Math.sign(x)
      add(cube,0xdbc8a4,x,h/2,z,w,h,2.2)
      for(let k=-4;k<=4;k++){
        add(cube,wood,x+side*w*.51,h*.43,z+k*.24,.06,h*.86,.05)
        add(cube,0x353843,x+k*w*.135,h+.76*(1-Math.abs(k)/4),z,w*.16,.24,2.55)
      }
      add(cube,wood,x+side*w*.51,h*.88,z,.11,.12,2.23)
      solid(x,h*.5+.4,z,w,h+.8,2.5)
      return
    }
    if(sunrise){
      h*=.38
      add(cube,0x596266,x,h/2,z,w,h,2.7)
      add(pole,0x39454b,x,h+1.1,z,.11,2.2,.11)
      beam(V(x,h,z),V(x*.5,h+2,z+.4),.047,dark)
      solid(x,h*.5+1,z,w,h+2,2.7)
      return
    }
    const wall=venice?[0xd9be92,0xe1d3b9,0xbd8963][Math.floor(rand()*3)]:0xd0b691
    add(cube,wall,x,h/2,z,w,h,2.2)
    for(const q of [-1,1]){
      add(cube,0xf7e2c0,x+q*w*.48,h/2,z,.16,h,2.38)
      for(let j=1;j<h;j++)add(cube,0xe3d8be,x,j,z,w+.12,.085,2.35)
    }
    add(roof,venice?0xa65536:0x394044,x,h+.35,z,w*.82,.85,1.84)
    for(let i=0;i<3;i++)for(let j=0;j<Math.floor(h);j++){
      const y=.5+j,xx=x+w*(i-1)*.29
      add(cube,dark,xx,y,z+1.11,.26,.52,.04)
      add(cube,0xe6cda1,xx,y-.28,z+1.15,.37,.06,.09)
      add(cube,dark,x-Math.sign(x)*(w/2+.02),y,z+(i-1)*.64,.04,.52,.28)
    }
    solid(x,h*.5+.34,z,w,h+.83,2.3)
  }
  function boat(x,z,s,yaw){
    const at=(a,b,c)=>V(x+s*(a*Math.cos(yaw)+c*Math.sin(yaw)),b*s,z+s*(c*Math.cos(yaw)-a*Math.sin(yaw)))
    for(let i=0;i<18;i++){
      const k=(i-8.5)/9,w=.5*(1-k*k)+.018,m=at(0,.21+.23*k*k,2*k)
      add(cube,i%2?0x573527:0x684433,m.x,m.y,m.z,w*2*s,.28*s,.245*s,yaw)
      for(const side of [-1,1]){
        const p=at(side*w,.39+.23*k*k,2*k)
        add(cube,0xd9af74,p.x,p.y,p.z,.044*s,.084*s,.25*s,yaw)
      }
    }
    if(venice||sunrise&&z<0){
      const peak=at(0,3.5,0)
      beam(at(0,.23,0),peak,.038*s)
      for(const side of [-1,1])beam(at(0,.55,1.8*side),peak,.009*s,dark)
      beam(at(-.89,2.76,0),at(.89,2.76,0),.03*s)
    }
    const seat=at(0,.28,.62)
    person(seat.x,seat.y,seat.z,dark,0xb77943)
    solid(x,1.7*s,z,1.4*s,3.5*s,4.1*s)
  }
  function bridge(z,slope){
    const at=(x,y,d)=>V(x,1.81-.008*x*x+y,z+x*slope+d)
    for(let i=-20;i<20;i++){
      const x=i*.5,m=at(x+.25,0,0)
      add(cube,wood,m.x,m.y,m.z,.53,.15,1.64)
      for(const q of [-1,1]){
        for(const y of [-.15,.36,.62])beam(at(x,y,.75*q),at(x+.5,y,.75*q),.053)
        if(i%2===0)beam(at(x,-.12,.75*q),at(x,.75,.75*q),.065,dark)
        if(i%4===0){
          beam(at(x,-2.2,.65*q),at(x,0,.65*q),.126)
          beam(at(x,-1.71,.65*q),at(x+1.9,-.08,.65*q),.086)
        }
      }
      if(i%5===0){
        person(m.x,m.y+.08,m.z,i%3?0x313d56:0xb77a30,0xf4d099)
        beam(m,V(m.x,m.y+1.13,m.z),.018)
        add(roof,i%3?0xd9ac65:0xb76a4b,m.x,m.y+1.12,m.z,.62,.19,.62)
      }
      solid(m.x,1.36,m.z,.54,3.15,1.68)
    }
  }
  const trail=z=>1.22*Math.sin((12-z)*.29)
  function floor(x,z){
    if(!forest)return 0
    const r=Math.abs(x-trail(z))
    return .12*Math.sin(z)+Math.min(4,Math.max(0,r-1.35)*.53)*(1+.23*Math.sin(z*.72+x))
  }
  const ground=new T.PlaneGeometry(80,88,200,220).rotateX(-Math.PI/2).translate(0,0,-17)
  const pos=ground.attributes.position,col=[]
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i)
    pos.setY(i,floor(x,z)+(forest?.035:.018)*Math.sin(4*x+13*z))
    const c=new T.Color(forest?(Math.abs(x-trail(z))<1.55?(dusk?0x7c5940:0xb19867):(dusk?0x42352a:0x687358)):sunrise?0x45545b:venice?0x446961:id===23?0x294754:0x375966)
    c.multiplyScalar(.79+.31*rand()).toArray(col,3*i)
  }
  ground.setAttribute('color',new T.Float32BufferAttribute(col,3));ground.computeVertexNormals()
  root.add(new T.Mesh(ground,new T.MeshLambertMaterial({vertexColors:true})))
  if(forest){
    for(let i=0;i<30;i++){
      const z=9-i*1.32,x=trail(z)+(i%2?-1:1)*(2.4+rand()*3.4)
      tree(x,floor(x,z)-.25,z,3.8+rand()*4)
    }
    for(let i=0;i<165;i++){
      const z=11-rand()*40,x=trail(z)+(i%2?-1:1)*(1.8+rand()*7)
      add(ball,dusk?0x473b35:0x62614d,x,floor(x,z),z,.65,.19+rand()*.6,.71)
    }
    for(let i=0;i<(dusk?2:6);i++){
      const z=5-i*(dusk?.38:1.12),x=trail(z)-1.15
      person(x,floor(x,z),z,dusk?0x2f3030:i%2?0xab703b:0xe0a44b,dusk?dark:0xe2bd66)
    }
  }else{
    if(crossing){bridge(-1,id===22?.29:-.29);bridge(-19,-.18)}
    for(const q of [-1,1]){
      for(let i=0;i<24;i++)house(q*((crossing?11:7)+rand()*2),10-i*2.48,1.8+rand()*(venice?5:2),3.1)
      for(let i=0;i<5;i++)boat(q*(2.7+rand()*1.2), (crossing?0:7)-i*6+q, .65+rand()*.54,.29*q)
    }
    for(let i=0;i<900;i++){
      const x=rand()*22-11,z=12-rand()*46
      add(cube,sunrise&&Math.abs(x-1)<1.4?0xf4a46a:rand()<.5?0xb9c6b3:0x385a65,x,.023,z,.08+rand()*.45,.008,.017)
    }
    if(venice){
      for(const x of [-5,5]){
        add(pole,0xe7d7b5,x,3,-21,1.65,6,1.65)
        add(ball,0x829991,x,6,-21,1.7,1.97,1.7)
        add(pole,wood,x,8.3,-21,.12,1.35,.12)
      }
    }
  }
  if(dusk||sunrise)add(ball,dusk?0xffdfa1:0xff6d36,1.2,dusk?5:3.8,-25,.87,.87,.87)
  for(let i=0;i<18;i++)add(ball,dusk?0x544139:0x737b70,i*4-34,-2,-38,6,3+rand()*4,5)
  // Bake each repeated primitive into one vertex-coloured batch, keeping
  // world positions available to the opening-view projection shader.
  const material=new T.MeshLambertMaterial({vertexColors:true,flatShading:true})
  for(const [g,list] of batches){
    const src=g.index?g.toNonIndexed():g, a=src.attributes.position
    const pts=new Float32Array(a.count*list.length*3),rgb=new Float32Array(pts.length),v=V()
    let k=0
    for(const [matrix,c] of list)for(let i=0;i<a.count;i++,k+=3){
      v.fromBufferAttribute(a,i).applyMatrix4(matrix).toArray(pts,k);c.toArray(rgb,k)
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.BufferAttribute(pts,3))
    geo.setAttribute('color',new T.BufferAttribute(rgb,3))
    geo.computeVertexNormals()
    root.add(new T.Mesh(geo,material))
    src.dispose();g.dispose()
  }
  const skyMesh=new T.Mesh(new T.SphereGeometry(75,36,20),new T.MeshBasicMaterial({side:T.BackSide,color:sky,fog:false}))
  root.add(skyMesh)
  const {opening,origin}=registerPaint(root,ink,6.2)
  // Reuse the work's paper grain and local marks on the exposed sides of
  // buildings, hills and trees. The sampling coordinates stay in world space.
  for(const mat of new Set(root.children.map(o=>o.material))){
    const register=mat.onBeforeCompile
    mat.customProgramCacheKey=()=> 'print-volume-'+id+'-'+(mat===skyMesh.material?'sky':'land')
    mat.onBeforeCompile=shader=>{
      register(shader)
      const isSky=mat===skyMesh.material
      shader.fragmentShader=shader.fragmentShader.replace('gl_FragColor.rgb=mix(gl_FragColor.rgb,texture2D(printMap,coord).rgb,weight);',`
        vec3 ray=normalize(printPoint-cameraPosition);
        vec2 paper=printPoint.xz*.063+printPoint.y*vec2(.024,.085);
        vec2 paperUV=.15+.7*abs(fract(paper*.5)*2.-1.);
        vec3 fleck=texture2D(printMap,paperUV).rgb;
        vec3 wash=texture2D(printMap,paperUV,3.).rgb;
        vec3 paint=gl_FragColor.rgb;
        ${isSky?`
          weight*=mix(1.,smoothstep(.61,.85,coord.y),smoothstep(.0,5.,length(cameraPosition-paintEye)));
          vec2 cloud=vec2(.48+.27*ray.x,.75+.07*clamp(ray.y*1.7,0.,1.));
          paint=mix(paint,texture2D(printMap,cloud).rgb,${forest?'.18':'.74'});
        `:`
          paint*=clamp(vec3(1.)+(fleck-wash)*1.6,.59,1.52);
          paint=mix(paint,paint*vec3(.35+.95*dot(wash,vec3(.333))),.28);
          paint=mix(paint,vec3(.07,.063,.055),.105);
        `}


        float margin=min(min(coord.x,coord.y),min(1.-coord.x,1.-coord.y));
        weight*=smoothstep(.0,.002+.19*smoothstep(.0,2.7,length(cameraPosition-paintEye)),margin);
        gl_FragColor.rgb=mix(paint,texture2D(printMap,coord).rgb,weight);
      `)
    }
  }
  let shower
  if(rain){
    const drops=[]
    for(let i=0;i<3200;i++){
      const x=rand()*32-16,y=rand()*14-3,z=12-rand()*45
      drops.push(x,y,z,x+(id===19?.28:.09),y-.41,z)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(drops,3))
    shower=new T.LineSegments(g,new T.LineBasicMaterial({color:id===19?0xffefd0:0x1f2834,transparent:true,opacity:.25,depthWrite:false}))
    root.add(shower)
  }
  const focus=V(0,2,-9),reach=1.75,frame=new T.Vector2()
  const height=z=>crossing?2.27+2.05*Math.exp(-((z+1)**2)/26):forest?1.87:2.02
  function draw(camera,t){
    const u=smoothstep(t,0,1),z=12-23*u
    if(shower){
      shower.position.y=-((performance.now()*.003)%3)
      shower.material.opacity=.26*smoothstep(t,.05,.28)
    }
    const lateral=z=>forest?trail(z):1.03*Math.sin((12-z)*.29)
    camera.position.set(lateral(z),height(z)+.48,z)
    camera.lookAt(lateral(z-2.6),height(z-2.6)+.32,z-2.6)
    camera.far=145
  }
  const bound=new T.Box3(),ray=new T.Ray(),hit=V()
  function constrain(p,r,from){
    p.y=Math.max(p.y,floor(p.x,p.z)+r+.24)
    if(!from)return
    ray.origin.copy(from);ray.direction.subVectors(p,from)
    let distance=ray.direction.length()
    if(distance<1e-6)return
    ray.direction.normalize()
    for(const b of boxes){
      bound.copy(b).expandByScalar(r)
      if(ray.intersectBox(bound,hit))distance=Math.min(distance,Math.max(0,hit.distanceTo(from)-.01))
    }
    ray.at(distance,p)
  }
  function beforeRender(camera,t,renderer,manual){
    if(manual)return
    const u=smoothstep(t,.06,.48),fit=Math.max(1,ratio/camera.aspect)
    camera.fov=lerp(2*Math.atan(.48*fit)*180/Math.PI,61,u)
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
    if(u<1){
      renderer.getSize(frame)
      const w=lerp(Math.min(frame.x,frame.y*ratio),frame.x,u),h=lerp(Math.min(frame.y,frame.x/ratio),frame.y,u)
      renderer.setScissorTest(false);renderer.clear()
      renderer.setScissor((frame.x-w)/2,(frame.y-h)/2,w,h);renderer.setScissorTest(true)
    }
  }
  function dispose(){
    root.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
    ink.dispose()
  }
  return {scene,focus,reach,opening,origin,draw,beforeRender,constrain,dispose}
}
