import {buildForeground} from './painted-solids.js?v=1'
import * as T from './vendor/three.module.js'

// Landmarks measured on a 400 by 300 reference grid. Each solid has a
// silhouette, a depth at its left and right ends, and optional floor slope.
// Bounds exclude the mounting paper. Route offsets are in scene units.
const studies={
  3:[[0,0,400,300],.61,-1,[
    [23,24,0,[0,179,58,179,65,175,82,178,88,162,93,178,110,188,159,180,160,173,172,173,176,153,182,174,191,174,207,194,228,193,240,180,251,178,255,157,260,186,278,170,295,171,304,186,322,185,328,168,334,185,360,185,363,167,369,188,400,196,400,236,0,223]],
    [15,14,4,[0,215,198,216,208,227,126,232,0,229]],
    [11,9,2,[0,249,16,249,19,244,25,249,73,251,77,257,88,259,94,265,110,265,111,255,116,260,121,254,126,266,236,281,330,300,0,300]]]],
  20:[[7,6,394,295],.61,1,[
    [18,28,0,[0,111,35,139,43,148,73,159,77,127,83,126,87,164,100,174,100,206,0,224]],
    [27,16,0,[273,175,310,172,347,155,347,139,373,113,400,96,400,219,278,204]],
    [16,14,1,[136,210,158,201,161,164,169,140,175,103,183,144,197,165,188,170,193,203,216,214,198,232,167,238,141,229]],
    [10,12,1,[235,218,251,213,261,216,278,212,287,224,311,234,302,242,258,238,240,229]]]],
  10:[[0,0,400,300],.552,-1,[
    [19,20,0,[95,180,119,179,130,183,145,194,118,195,98,189]],
    [11,12,1,[169,211,177,209,181,195,187,197,187,209,193,201,198,211,211,213,206,226,174,224]]]],
  5:[[0,0,400,300],.556,1,[
    [14,22,0,[0,69,25,88,50,77,83,73,107,50,126,47,149,58,179,57,194,84,205,121,195,149,164,172,166,198,197,215,126,226,0,234]],
    [12,10,1,[196,218,210,220,222,210,231,225,255,225,269,220,290,227,301,252,291,267,251,265,221,250,201,236]]]],
  21:[[10,8,391,291],.51,-1,[
    [16,13,2,[0,51,72,51,122,57,157,96,166,162,165,201,178,211,224,268,241,300,0,300]],
    [14,11,0,[199,211,222,190,251,174,275,144,304,109,270,99,301,85,350,43,400,22,400,58,335,107,307,149,282,183,264,201,317,176,340,184,400,222,400,300,328,300,265,247]]]],
  2:[[0,0,400,300],.5,-1,[
    [24,19,0,[168,182,192,173,207,166,225,141,234,121,266,119,274,89,280,115,320,99,322,90,364,92,367,108,400,105,400,154,306,149,229,177,169,196]],
    [11,15,5,[0,211,60,205,107,176,147,194,160,234,128,251,94,300,0,300]],
    [16,10,4,[190,300,236,253,253,218,293,206,334,153,400,169,400,300]]]],
  19:[[20,38,381,281],.56,1,[
    [16,13,2,[0,138,68,164,76,141,85,135,108,148,124,146,138,156,160,161,175,160,191,186,185,213,180,233,208,239,223,214,242,212,259,181,279,178,301,197,294,233,270,227,265,257,400,291,400,300,0,300]]]],
  23:[[30,12,372,287],.68,-1,[
    [9,21,1,[0,219,85,196,103,190,123,197,152,190,166,181,182,184,212,179,236,167,254,172,291,162,308,168,400,159,400,189,0,271]],
    [10,11,0,[86,240,151,228,155,291,142,291,138,240,102,252,98,300,87,300]],
    [15,16,0,[188,220,251,205,258,286,245,287,235,219,207,227,203,283,193,283]]]],
  22:[[16,36,374,277],.59,1,[
    [20,27,0,[0,148,61,133,95,146,159,125,197,132,242,113,267,113,274,122,287,117,340,110,400,125,400,158,326,158,280,176,171,199,0,191]],
    [20,9,2,[0,179,49,182,98,180,126,185,167,187,196,194,206,183,222,181,249,195,258,211,329,239,355,232,363,251,400,268,400,300,232,300,196,265,139,241,84,225,0,209]]]],
  0:[[0,0,400,300],.536,-1,[
    [13,21,1,[47,221,69,112,58,47,91,41,133,4,174,12,232,36,249,25,239,72,270,189,245,198,222,101,199,123,222,227,181,240,163,170,110,210,84,250]],
    [11,10,2,[0,260,80,239,119,180,150,169,177,190,207,239,250,258,312,215,348,249,400,265,400,300,0,300]]]],
  12:[[0,0,400,300],.5,1,[
    [15,11,5,[0,165,102,159,187,147,226,148,282,132,400,126,400,300,0,300]],
    [10,9,1,[193,145,211,65,182,49,178,21,224,6,249,28,259,51,234,60,243,149,239,150,228,60,219,64,196,147]]]],
  4:[[0,0,400,300],.5,-1,[
    [21,24,1,[0,99,41,51,80,78,103,61,140,0,201,0,218,41,274,6,325,24,337,53,400,112,400,148,321,142,261,166,203,129,98,178,49,184,0,157]],
    [15,10,3,[71,300,99,223,142,221,183,172,210,199,239,163,282,134,318,148,363,201,400,222,400,300]]]]
}
export const hasStudy=id=>Object.hasOwn(studies,id)

// Waterline and horizon determine the perspective of each harbor floor.
// Hull paths are in the same 400 x 300 plate coordinates as the banks.
const harbors={
  10:{line:157,horizon:121,run:3.1,bias:.205,hulls:[
    [190,[97,183,106,183,107,176,111,176,111,182,118,182,120,177,123,181,135,185,137,189,130,193,107,193]],
    [225,[171,217,174,211,179,210,183,196,187,198,186,211,191,212,193,204,197,205,199,212,210,213,209,221,204,226,177,224]]]},
  20:{line:205,horizon:181,run:3.2,bias:-.19,hulls:[
    [237,[236,224,245,224,249,218,256,218,259,215,272,215,282,220,283,230,303,234,311,229,308,237,296,239,260,235,243,230]]]},
  3:{line:226,horizon:207,run:3.8,bias:.13,hulls:[]},
  5:{line:213,horizon:180,run:3.4,bias:-.23,hulls:[]}
}
function launchHull(scene,art,plate,outline,project,depth){
  const shape=new T.Shape()
  const path=new Path2D()
  for(let i=0;i<outline.length;i+=2){
    const x=outline[i],y=outline[i+1]
    for(const pen of [shape,path])if(i)pen.lineTo(x,y);else pen.moveTo(x,y)
  }
  path.closePath()
  // Continue neighboring water into the small occluded area as the boat
  // pulls away. The hull retains its own original, unmodified pigment.
  const ctx=plate.getContext('2d')
  ctx.save();ctx.scale(plate.width/400,plate.height/300);ctx.clip(path)
  const xs=outline.filter((_,i)=>i%2===0)
  const left=Math.min(...xs),right=Math.max(...xs)
  ctx.drawImage(art,(left-(right-left)-2)*plate.width/400,0,(right-left)*plate.width/400,plate.height,left,0,right-left,300)
  ctx.restore()
  const geometry=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:false})
  const {position,uv}=geometry.attributes
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
    const u=(x-left)/(right-left)
    // Taper the bow and stern and rotate the waterline into the channel.
    const d=depth*(.93+.09*u)
    const p=project(x,y,d)
    position.setXYZ(i,p.x,p.y,p.z-z*depth*(.006+.025*Math.sin(Math.PI*u)))
    uv.setXY(i,x/400,1-y/300)
  }
  geometry.computeVertexNormals()
  const map=new T.Texture(art)
  map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true
  const material=new T.MeshBasicMaterial({map,side:T.DoubleSide,toneMapped:false})
  scene.add(new T.Mesh(geometry,material))
  return ()=>{geometry.dispose();material.dispose();map.dispose()}
}
// Guide the ship along the projected ground rather than directly at the
// subject. Values are run, lateral excursion, boom offset and downward travel.
const passes={
  0:[3.6,1.75,-.21,-.31],2:[4.45,2.25,-.15,.26],19:[2.8,1.88,.13,.58],
  21:[2.55,2.15,.17,.16],22:[3.1,1.8,-.23,.47]
}
function sculpt(id,x,y,d){
  const {lerp,smoothstep}=T.MathUtils
  const rise=(a,b)=>smoothstep(y,a,b)
  switch(id){
    case 19:{
      // The porters occupy the inclined road. Their feet define its plane.
      const foot=167+.36*x
      const path=20-.024*x-.046*Math.max(0,y-foot)
      return lerp(42,path,rise(foot-123,foot-54))
    }
    case 22:{
      // Round the bridge deck over its span, with a separate bank behind.
      const arch=183+.00067*(x-67)**2
      const deck=1/lerp(1/23,1/12,x/400)
      const rail=lerp(41,28,rise(105,171))
      const deckZ=lerp(rail,deck-1.7*rise(arch+26,arch+87),rise(arch-23,arch+37))
      const railZ=1/(.047+.000098*x)+.52
      const contact=rise(arch-34,arch-4)*(1-rise(arch+24,arch+54))*(1-smoothstep(x,197,231))
      return lerp(deckZ,railZ,contact)
    }
    case 2:{
      // The ravine drops behind the two hills. Keep the cathedral upright
      // and distant while the left hillside passes under the ship.
      const gorge=1-smoothstep(Math.abs(x-161-.3*(y-220)),8,89)
      const near=lerp(10,23,gorge)+1.6*Math.cos(x*.032)
      return lerp(lerp(42,d,rise(52,148)),near,rise(153+gorge*36,253))
    }
    case 21:{
      const trees=smoothstep(Math.abs(x-185),13,124)
      return lerp(lerp(d,43,1-trees),10.4,rise(196,292))
    }
    case 0:{
      // Give the watchtower a receding side wall and a road through the gate.
      const wall=lerp(15,26,smoothstep(x,161,244))
      const gate=smoothstep(x,171,214)*(1-smoothstep(x,236,285))*rise(99,170)
      return lerp(lerp(wall,27,gate),10.7,rise(190,300))
    }
    default:return d
  }
}
export function createStudy(art,id,ship){
  const [[l,t,r,b],center,side,landmarks]=studies[id]
  const scene=new T.Scene()
  scene.userData.levelEntry=true
  const harbor=harbors[id]
  const w=r-l,h=b-t,ratio=art.naturalWidth*w/400/(art.naturalHeight*h/300)
  const lens=Math.tan(29*Math.PI/180)
  const {lerp,smoothstep,clamp}=T.MathUtils
  // Project the pigment once onto connected geometry. Soft shoulders between
  // depth regions keep the texture continuous when a view exposes a flank.
  const nx=320,ny=240
  const canvas=document.createElement('canvas')
  canvas.width=nx+1;canvas.height=ny+1
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  const geometry=new T.PlaneGeometry(1,1,nx,ny)
  const {position,uv}=geometry.attributes
  const depths=new Float32Array(position.count)
  for(let i=0;i<position.count;i++){
    const x=l+uv.getX(i)*w,y=t+(1-uv.getY(i))*h
    depths[i]=33-16*smoothstep(y,126,314)
    uv.setXY(i,x/400,1-y/300)
  }
  const waterDepth=y=>28*(harbor.line-harbor.horizon)/Math.max(harbor.line-harbor.horizon,y-harbor.horizon)
  for(const [left,right,slope,points] of landmarks){
    if(harbor?.hulls.length && (id===10 || left<=10))continue
    const path=new Path2D(),xs=[],ys=[]
    for(let i=0;i<points.length;i+=2){
      const x=points[i],y=points[i+1]
      if(i)path.lineTo(x,y);else path.moveTo(x,y)
      xs.push(x);ys.push(y)
    }
    path.closePath()
    const x0=Math.min(...xs),y0=Math.min(...ys),dx=Math.max(...xs)-x0,dy=Math.max(...ys)-y0
    ctx.clearRect(0,0,nx+1,ny+1)
    ctx.save()
    ctx.setTransform(nx/w,0,0,ny/h,.5-l*nx/w,.5-t*ny/h)
    ctx.filter='blur(16px)'
    ctx.fill(path)
    ctx.restore()
    const mask=ctx.getImageData(0,0,nx+1,ny+1).data
    for(let i=0;i<position.count;i++){
      const x=400*uv.getX(i),y=300*(1-uv.getY(i))
      const u=clamp((x-x0)/dx,0,1),v=clamp((y-y0)/dy,0,1)
      const d=lerp(left,right,u)-slope*v-.55*Math.sin(Math.PI*u)*Math.sin(Math.PI*v)
      depths[i]=1/lerp(1/depths[i],1/Math.max(10,d),.93*mask[4*i+3]/255)
    }
  }
  const pass=passes[id]
  if(pass){
    for(let i=0;i<position.count;i++){
      depths[i]=sculpt(id,uv.getX(i)*400,300*(1-uv.getY(i)),depths[i])
    }
  }
  const disposers=[]
  let pigment=art
  const project=(x,y,d)=>new T.Vector3((2*(x-l)/w-1)*ratio*lens*d,2*(center-(y-t)/h)*lens*d,-d)
  if(harbor){
    pigment=document.createElement('canvas')
    pigment.width=art.naturalWidth; pigment.height=art.naturalHeight
    pigment.getContext('2d').drawImage(art,0,0)
    for(const [base,outline] of harbor.hulls){
      disposers.push(launchHull(scene,art,pigment,outline,project,waterDepth(base)*.93))
    }
    for(let i=0;i<position.count;i++){
      const x=uv.getX(i)*400,y=(1-uv.getY(i))*300
      let wet=smoothstep(y,harbor.line-3,harbor.line+9)
      if(id===5)wet*=1-smoothstep(y,205,228)*smoothstep(x,180,212)*(1-smoothstep(x,290,322))
      if(id===20)wet*=1-smoothstep(y,187,220)*smoothstep(x,112,143)*(1-smoothstep(x,200,230))
      if(id===3)wet*=1-smoothstep(y,243+.10*x,253+.10*x)
      depths[i]=1/lerp(1/depths[i],1/waterDepth(y),wet)
    }
  }
  for(let i=0;i<position.count;i++){
    const u=(400*uv.getX(i)-l)/w,v=(300*(1-uv.getY(i))-t)/h,d=depths[i]
    position.setXYZ(i,(2*u-1)*ratio*lens*d,2*(center-v)*lens*d,-d)
  }
  const map=new T.Texture(pigment)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.needsUpdate=true
  const material=new T.MeshBasicMaterial({map,side:T.DoubleSide,toneMapped:false})
  scene.add(new T.Mesh(geometry,material))
  if([0,19,22].includes(id))disposers.push(buildForeground(scene,id,map,project))
  const focus=new T.Vector3(0,0,-19)
  const opening=new T.Matrix4().makePerspective(-ratio*lens,ratio*lens,2*center*lens,2*(center-1)*lens,1,120)
  const halfFor=a=>.94*Math.min(ratio/a,2*center,2*(1-center))
  const reach=1.65
  function draw(camera,time){
    const u=smoothstep(time,0,1),boom=.858/halfFor(camera.aspect)
    const run=pass?.[0]??harbor?.run??(id===21?1.95:id===23?3.4:2.6)
    const descent=pass?.[3]??(({10:.42,5:.31,20:.21})[id]||0)
    camera.position.set(side*(pass?.[1]??(harbor?1.85:1.2))*Math.sin(2.55*u),-descent*u,.858-boom-run*u)
    camera.lookAt(camera.position.x+side*(.24-.43*u),camera.position.y-descent*.1,camera.position.z-1)
    camera.far=120;camera.updateProjectionMatrix()
  }
  function beforeRender(camera,time,renderer,manual){
    if(manual)return
    const half=halfFor(camera.aspect),boom=.858/half
    const yaw=side*(pass ? .081 : harbor ? .072 : .044)*smoothstep(time,0,1)
    camera.position.copy(ship.position)
    camera.position.x+=boom*Math.sin(yaw)-(pass?.[2]??harbor?.bias??0)*lens*.858*camera.aspect
    camera.position.y+=.137
    camera.position.z+=boom*Math.cos(yaw)
    camera.rotation.set(0,yaw,0)
    camera.fov=2*Math.atan(lens*half)*180/Math.PI
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
  }
  function constrain(p){p.z=Math.max(-6.5,p.z)}
  function dispose(){disposers.forEach(fn=>fn());geometry.dispose();material.dispose();map.dispose()}
  return {scene,focus,opening,reach,draw,beforeRender,constrain,dispose,framed:true,paintedValley:true}
}
