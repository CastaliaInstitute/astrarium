import * as T from '../vendor/three.module.js'

// Pack four independently grown crowns. Fit each whole silhouette inside
// its tile, including space for filtering, so leaf edges never get cropped.
const tipSets=[]
function canopyTexture(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=1024
  // Use a CPU-backed canvas for this one-time texture upload. GPU path
  // coverage varied across reloads, flipping distant leaves at alphaTest.
  const c=canvas.getContext('2d',{willReadFrequently:true})
  let seed=508
  const rand=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296)
  for(let tile=0;tile<4;tile++){
    const twigs=[],tips=[]
    const fork=[.68,.91,.55,.79][tile]
    function branch(x,y,a,length,level){
      const u=x+Math.cos(a)*length,v=y+Math.sin(a)*length
      twigs.push([x,y,u,v,level])
      if(!level) return tips.push([u,v])
      for(let j=-1;j<=1;j++){
        const heading=a+j*fork+rand()*.55-.275
        branch(u,v,heading*.89-Math.PI*.055,length*(.56+rand()*.27),level-1)
      }
    }
    branch(0,0,-Math.PI/2,112,5)
    const width=Math.max(...tips.map(([x])=>Math.abs(x)))+29
    const height=Math.max(...tips.map(([,y])=>-y))+31
    tipSets.push(tips.filter((_,i)=>i%11===0).map(([x,y])=>[
      x*248/width/512, .5-(504+y*494/height)/512
    ]))
    c.save()
    c.beginPath()
    c.rect(512*(tile%2)+3,512*Math.floor(tile/2)+3,506,506)
    c.clip()
    c.translate(256+512*(tile%2),504+512*Math.floor(tile/2))
    c.scale(248/width,494/height)
    c.strokeStyle='#736352'
    c.lineCap='round'
    for(const [x,y,u,v,level] of twigs){
      c.lineWidth=level*level*.29+.6
      c.beginPath()
      c.moveTo(x,y)
      c.lineTo(u,v)
      c.stroke()
    }
    // Grow paired blades along three short shoots. Keep their bases
    // connected to the twig, with openings between adjacent fans.
    tips.sort((a,b)=>b[1]-a[1])
    const green=l=>'rgb('+Math.round(235*l)+','+Math.round(255*l)+','+Math.round(191*l)+')'
    for(const [x,y] of tips){
      const light=(.66+.38*(-y/height))*(.81+.33*rand())
      const start=rand()*6.28
      for(let shoot=0;shoot<3;shoot++){
        const a=start+shoot*2.1+rand()*.87
        const dx=Math.cos(a),dy=Math.sin(a),length=9+rand()*9
        c.strokeStyle=green(light*.61)
        c.lineWidth=1.1
        c.beginPath()
        c.moveTo(x,y)
        c.lineTo(x+dx*length,y+dy*length)
        c.stroke()
        for(let i=0;i<7;i++){
          const along=length*(i+1)/7
          const u=x+dx*along,v=y+dy*along
          const angle=a+(i===6?0:(i%2?1:-1)*(.65+rand()*.83))
          const reach=6+rand()*5,wide=reach*(.22+rand()*.19)
          const tx=Math.cos(angle),ty=Math.sin(angle)
          const l=light*(.67+.4*rand())
          for(const sign of [-1,1]){
            const w=wide*sign*1.5
            c.fillStyle=green(l*(sign===1?1.08:.78))
            c.beginPath()
            c.moveTo(u,v)
            c.quadraticCurveTo(u+.38*reach*tx-ty*w,v+.38*reach*ty+tx*w,u+reach*tx,v+reach*ty)
            c.closePath()
            c.fill()
          }
        }
      }
    }
    c.restore()
  }
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  return texture
}
export const crowns={}
for(let tile=0;tile<4;tile++){
  // Shallow curvature carries light around the crown instead of changing
  // the brightness of a whole flat sheet at once when the camera turns.
  const g=new T.PlaneGeometry(1,1,4,4)
  const {position,uv}=g.attributes
  for(let i=0;i<position.count;i++){
    const x=position.getX(i),y=position.getY(i)
    position.setZ(i,(.25-x*x)*(.54+y*.51))
    uv.setXY(i,(uv.getX(i)+tile%2)*.5,(uv.getY(i)+1-Math.floor(tile/2))*.5)
  }
  g.computeVertexNormals()
  crowns['branch'+tile]=g
}
export const leaves=new T.MeshLambertMaterial({
  map:canopyTexture(),side:T.DoubleSide,alphaTest:.38
})
// Nearby leaf sprays start on the exact triangles of the curved canopy.
// Sample both sides of the sheet to keep volume at grazing angles.
export const sprays=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
for(const [tile,tips] of tipSets.entries()){
  const sheet=crowns['branch'+tile].attributes.position
  const points=[],colors=[],faces=[]
  function vertex(p,l){
    points.push(...p)
    colors.push(l,l*1.04,l*.78)
    return points.length/3-1
  }
  for(const [i,[x,y]] of tips.entries()){
    const u=(x+.5)*4,v=(.5-y)*4,col=Math.floor(u),row=Math.floor(v)
    const dx=u-col,dy=v-row,n=5*row+col
    const z=dx+dy<=1 ?
      (1-dx-dy)*sheet.getZ(n)+dx*sheet.getZ(n+1)+dy*sheet.getZ(n+5) :
      (dx+dy-1)*sheet.getZ(n+6)+(1-dx)*sheet.getZ(n+5)+(1-dy)*sheet.getZ(n+1)
    const root=new T.Vector3(x,y,z)
    for(let j=0;j<5;j++){
      const a=i*2.4+j*1.27+tile
      const axis=new T.Vector3(Math.cos(a),Math.sin(a)+.22,(i%2?1:-1)*(.65+.5*Math.sin(a*3)))
      const length=.026+.012*Math.cos(a*7)
      axis.normalize().multiplyScalar(length)
      const side=new T.Vector3(-axis.y,axis.x,0).normalize().multiplyScalar(length*.24)
      const mid=root.clone().addScaledVector(axis,.44)
      const ridge=mid.clone().addScaledVector(new T.Vector3().crossVectors(axis,side).normalize(),length*.08)
      const light=1.12+.25*y+.21*Math.sin(31*a)
      const b=vertex(root,light*.53)
      vertex(mid.clone().add(side),light*.8)
      vertex(ridge,light)
      vertex(mid.sub(side),light*.91)
      vertex(root.clone().add(axis),light*1.12)
      faces.push(b,b+1,b+2,b+2,b+1,b+4,b,b+2,b+3,b+2,b+4,b+3)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(faces)
  g.computeVertexNormals()
  crowns['spray'+tile]=g
}
export const blade=new T.BufferGeometry()
const points=[],indices=[],shades=[],roots=[]
for(let i=0;i<11;i++){
  const a=i*2.39996,r=.49*Math.sqrt((i+.25)/11)
  const x=r*Math.cos(a),z=r*Math.sin(a)
  // Keep the two root vertices and three triangles per leaf. Stagger
  // the bends and turn the upper edges so the tuft catches light in
  // several directions even when seen along the prevailing wind.
  const heading=a+.54+.68*Math.sin(i*8.53)
  const u=Math.cos(heading),v=Math.sin(heading)
  const h=.49+.51*Math.sin(i*11.35)**2
  const dry=.5+.5*Math.cos(i*1.739)
  const lean=.108+.245*dry+.045*Math.sin(i*7.3)
  const twist=.62*Math.sin(3.73*i+.46)
  const mid=.53+.13*dry
  for(let vertex=0;vertex<5;vertex++)roots.push(x,z)
  const b=points.length/3
  const w=.016+.005*Math.cos(a)
  for(const t of [0,mid]){
    const dx=x+u*lean*t*t,dz=z+v*lean*t*t
    const span=w*(1-t*.44)
    const angle=heading+twist*(t/mid-.45)
    const acrossX=-Math.sin(angle)*span,acrossZ=Math.cos(angle)*span
    points.push(dx+acrossX,t*h,dz+acrossZ,dx-acrossX,t*h,dz-acrossZ)
    const light=.39+.89*t
    const red=light*(.89+.24*dry),blue=light*(.86+.15*dry)
    shades.push(red,light,blue,red*.84,light*.86,blue*.87)
  }
  const bend=.097*twist
  points.push(x+u*lean-v*bend,h*(1-.25*dry**3),z+v*lean+u*bend)
  shades.push(1.12+.42*dry,1.22+.07*dry,1.03+.23*dry)
  indices.push(b,b+1,b+2,b+2,b+1,b+3,b+2,b+3,b+4)
}
blade.setIndex(indices)
blade.setAttribute('bladeRoot',new T.Float32BufferAttribute(roots,2))
blade.setAttribute('position',new T.Float32BufferAttribute(points,3))
blade.setAttribute('color',new T.Float32BufferAttribute(shades,3))
blade.computeVertexNormals()
export const meadow=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
const wind={value:0}
function ripple(material,amount,base){
  material.onBeforeCompile=shader=>{
    shader.uniforms.wind=wind
    shader.vertexShader='uniform float wind;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',`
        vec4 mvPosition=instanceMatrix*vec4(transformed,1.);
        float freeWind=1.;
        // groundContact
        // Use the same world-space gust front across rotated landmarks
        // and camera-following patches. Pressure is applied locally first.
        mvPosition=modelMatrix*mvPosition;
        vec2 site=(modelMatrix*instanceMatrix[3]).xz;
        float gust=sin(wind-dot(site,vec2(.63,.25)));
        float ripple=sin(wind*1.73-site.x*1.16-transformed.y*2.);
        float flex=max(0.,transformed.y+${base.toFixed(1)});
        ${base===0?'flex*=smoothstep(.05,.48,length(instanceMatrix[1].xyz));':''}
        mvPosition.xz+=vec2(.86,.34)*freeWind*flex*flex*(gust+.35*ripple)*${amount.toFixed(3)};
        mvPosition=viewMatrix*mvPosition;
        gl_Position=projectionMatrix*mvPosition;`)
  }
}
ripple(meadow,.085,0)
ripple(leaves,.119,.5)
ripple(sprays,.119,.5)
export function sway(seconds){wind.value=seconds*1.65}

// Folded leaves with a raised midrib. All coordinates are local to the
// root, so the shared wind shader leaves the base of each plant fixed.
function plant(build){
  const p=[],c=[],faces=[]
  function vertex([x,y,z],light){
    p.push(x,y,z)
    c.push(light,light,light*.91)
    return p.length/3-1
  }
  function leaf(start,end,width,light){
    const dx=end[0]-start[0],dz=end[2]-start[2]
    const q=width/(Math.hypot(dx,dz)||1)
    const [x,y,z]=end.map((v,i)=>start[i]*.58+v*.42)
    const a=vertex(start,light*.52),b=vertex([x-dz*q,y,z+dx*q],light*.8)
    const m=vertex([x,y+width*.45,z],light),d=vertex([x+dz*q,y,z-dx*q],light*.86)
    const e=vertex(end,light*1.18)
    faces.push(a,b,m,m,b,e,a,m,d,m,e,d)
  }
  function stem(a,b,x,z,l){
    const base=vertex([a[0]-x,a[1],a[2]-z],l)
    vertex([a[0]+x,a[1],a[2]+z],l)
    vertex([b[0]-x,b[1],b[2]-z],l+.04)
    vertex([b[0]+x,b[1],b[2]+z],l+.04)
    faces.push(base,base+1,base+2,base+2,base+1,base+3)
  }
  build(leaf,stem)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(c,3))
  g.setIndex(faces)
  g.computeVertexNormals()
  return g
}
// A spray rooted at a branch tip. The local +Z axis continues the
// parent branch outward. Leaves alternate along each curving shoot.
export const twigFan=plant((leaf,stem)=>{
  for(let j=0;j<5;j++){
    const angle=(j-2)*.63+.13*Math.sin(j*5)
    const u=Math.sin(angle),v=Math.cos(angle)
    const reach=.63+.31*Math.sin(j*3.72+1.2)**2
    const lift=.17+.32*Math.cos(j*2.54)**2
    const point=t=>[u*t*reach+.05*Math.sin(t*4)*v,lift*t*(1.55-.76*t),v*t*reach+.28*t]
    for(let k=0;k<5;k++){
      const w=.009-.0013*k
      stem(point(k/5),point((k+1)/5),v*w,-u*w,.39+.04*k)
    }
    for(let i=0;i<12;i++){
      const t=(i+2)/14,side=i%2?1:-1
      const a=angle+side*(1.3-.75*t+.17*Math.cos(i*3.7+j))
      const [x,y,z]=point(t)
      const length=.12+.106*Math.cos(i*5.29+j)**2
      leaf([x,y,z],[x+length*Math.sin(a),y+.093*Math.sin(i*1.67+j)+.015,z+length*Math.cos(a)],
        length*(.22+.09*Math.sin(i*3+j)**2),.69+.56*t+.16*Math.cos(i*3.12))
    }
  }
})

// Forked saplings at the forest edge. Leaves share their stem vertices
// and the same world-space gust field as the ferns.
export const sapling=plant((leaf,stem)=>{
  for(let i=0;i<6;i++){
    const a=i*2.4,dx=Math.cos(a),dz=Math.sin(a)
    const h=.57+.46*Math.sin(1.6*i+.3)**2
    const r=.19+.077*i
    const at=t=>[dx*r*t*t+.045*dz*Math.sin(4*t),h*t,dz*r*t*t-.045*dx*Math.sin(4*t)]
    for(let j=0;j<5;j++){
      const t=j/5,w=.012-.008*t
      stem(at(t),at(t+.2),w*dz,-w*dx,.37+.19*t)
      if(!j)continue
      for(const side of [-1,1]){
        const q=at(t+.055*side)
        const fork=a+side*(.77+.18*Math.cos(i+j))
        const u=Math.cos(fork),v=Math.sin(fork)
        const l=.31-.13*t
        const end=[q[0]+u*l,q[1]+.16,q[2]+v*l]
        stem(q,end,.004*v,-.004*u,.46)
        for(let k=1;k<=5;k++){
          const point=q.map((n,c)=>n+(end[c]-n)*k/5)
          const turn=fork+(k===5?0:k%2?.94:-.94)
          const length=.12+.043*Math.sin(k+i)
          leaf(point,[point[0]+Math.cos(turn)*length,point[1]+.048*Math.cos(k*1.6),
            point[2]+Math.sin(turn)*length],length*.32,.62+.43*t)
        }
      }
    }
  }
})
export const fern=plant((leaf,stem)=>{
  for(let i=0;i<7;i++){
    const angle=i*2.4,u=Math.cos(angle),v=Math.sin(angle)
    const reach=.52+.45*i/6,h=1.23-.52*i/6
    function tip(t){
      const r=reach*t*(.49+.51*t)
      return [u*r,h*t*(1.67-t),v*r]
    }
    for(let j=1;j<=10;j++){
      const t=j*.1,a=tip(t-.1),b=tip(t)
      stem(a,b,-v*.009,u*.009,.45+t*.67)
      if(j<2) continue
      for(const side of [-1,1]){
        const w=.167*Math.sin((t-.05)*Math.PI)**.62*side
        const [x,y,z]=tip(t+.085)
        leaf(b,[x-v*w,y+.03*side,z+u*w],.029*(1.37-t*.72),.64+.66*t)
      }
    }
  }
})
export const litter=broadLeaves(true)
export const culm=plant((leaf,stem)=>{
  for(let i=0;i<4;i++){
    const u=Math.cos(2.4*i),v=Math.sin(2.4*i),h=.78+.21*Math.cos(i*4)
    const point=t=>[u*(.11+.24*t*t),t*h,v*(.11+.24*t*t)]
    for(let k=0;k<4;k++) stem(point(k*.25),point((k+1)*.25),-.009*v,.009*u,.39+k*.28)
    leaf(point(.44),[u*.62,h*.67,v*.62],.024,.91)
    for(let j=0;j<6;j++){
      const t=.81+j*.032,[x,y,z]=point(t+.065),w=.029*(j%2?1:-1)
      leaf(point(t),[x-v*w,y,z+u*w],.017,1.32)
    }
  }
})

// Fold each blade along a midrib, with asymmetric droop at the two edges.
// The dark base and lighter tip give each rosette depth even in shade.
function broadLeaves(fallen=false){
  const p=[],colors=[],uv=[],index=[]
  function vertex(x,y,z,l,u,v){
    p.push(x,y,z)
    colors.push(l,l,l*.92)
    uv.push(u,v)
  }
  for(let i=0;i<(fallen?1:7);i++){
    const angle=i*2.4,u=Math.cos(angle),v=Math.sin(angle)
    const length=fallen?1:.42+.39*(i%3)/2
    const width=fallen?.27:.089+.069*Math.sin(i*2.12)**2
    const h=fallen?.07:.39+.38*Math.sin(3.7*i)**2
    const arch=fallen?.037:.14+.067*Math.cos(i*4.7)
    const segments=fallen?8:6
    const start=p.length/3
    for(let j=0;j<=segments;j++){
      const t=j/segments
      const lobe=fallen && j%2?.7:1
      const spread=.009+width*lobe*Math.sin(Math.PI*t)**.84*(1.23-.41*t)
      const bend=t*(1-t)
      const r=t*length
      for(const side of [-1,0,1]){
        const w=side*spread+.17*bend*Math.sin(i*1.31+.28)
        const tilt=side*(.17*Math.sin(i*7+t*6))-.25*side*side
        const y=h*t+4*bend*arch+tilt*spread
        const light=(fallen?.94:.34+.7*t)*(.95+.09*Math.sin(6*i+t*6)+.085*side)
        vertex(u*r-v*w,y,v*r+u*w,light,side,t)
      }
      if(j)for(let s=0;s<2;s++){
        const k=start+j*3+s
        index.push(k-3,k-2,k,k-2,k+1,k)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
export const woodHerb=broadLeaves()
export const woodLeaf=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
woodLeaf.onBeforeCompile=shader=>{
  meadow.onBeforeCompile(shader)
  shader.vertexShader='varying vec2 leafCoord;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\nleafCoord=uv;')
  shader.fragmentShader='varying vec2 leafCoord;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float across=abs(leafCoord.x),along=leafCoord.y;
    float footprint=max(fwidth(across),fwidth(along)*5.);
    float vein=abs(fract(5.7*along-.91*across+.16*across*across)-.5);
    float rib=1.-smoothstep(.01,.067+footprint,across);
    float network=1.-smoothstep(.01,.063+footprint,vein);
    float clarity=1.-smoothstep(.04,.33,footprint);
    diffuseColor.rgb*=1.+clarity*(.48*rib+.24*network-.19*across);
    diffuseColor.rgb*=mix(vec3(.84,.93,.95),vec3(1.21,1.07,.86),along);
  `)
}
// Short arching blades with a raised ridge. The outer blades bend over
// farther than the new growth at the middle of the clump.
function grassFan(){
  const p=[],colors=[],index=[]
  for(let j=0;j<11;j++){
    const a=j*2.4,u=Math.cos(a),v=Math.sin(a)
    const bend=.24+.71*j/10,lean=.18*Math.sin(j*4.62)
    const start=p.length/3
    for(let i=0;i<=3;i++){
      const t=i/3,r=.083*bend+t*t*bend
      const y=t*(1.5-.96*t*bend)
      const width=(.026+.016*Math.sin(j*4.13)**2)*(1-.97*t*t)
      for(const side of [-1,1]){
        const lateral=side*width+lean*t*t
        p.push(u*r-v*lateral,y+side*width*.54,v*r+u*lateral)
        const shade=(.21+.84*t)*(.79+.24*Math.cos(j*6.7))
        colors.push(shade,shade*.99,shade*.77)
      }
      const k=start+i*2
      if(i)index.push(k-2,k-1,k,k-1,k+1,k)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
export const woodGrass=grassFan()
