import * as T from '../vendor/three.module.js'

// Render the material around the moving scanner as translucent slices.
// These planes, not an open chamber, occupy the inferred solid core.
export function createScan(){
  const group=new T.Group()
  const pts=[],colors=[]
  let seed=184
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  for(let i=0;i<22500;i++){
    const x=rand()*18-9,z=rand()*18-9,y=rand()*23-5
    pts.push(x,y,z)
    const c=new T.Color(y>10?0xf6b86d:y>0?0x78dfd4:0x81c2ed)
    c.multiplyScalar(.23+rand()*.7)
    colors.push(c.r,c.g,c.b)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const specks=new T.PointsMaterial({size:.026,vertexColors:true,transparent:true,opacity:.68,depthWrite:false})
  group.add(new T.Points(g,specks))
  const bands=new T.LineBasicMaterial({color:0x86e7d9,transparent:true,opacity:.24,depthWrite:false})
  const grid=[]
  for(let y=-4;y<17;y+=.52){
    for(let x=-8;x<8;x+=1.2)grid.push(x,y,-8,x,y,8,-8,y,x,8,y,x)
  }
  const lines=new T.BufferGeometry()
  lines.setAttribute('position',new T.Float32BufferAttribute(grid,3))
  group.add(new T.LineSegments(lines,bands))
  const tiers=new T.LineBasicMaterial({color:0xffb761,transparent:true,depthWrite:false})
  for(let i=0;i<8;i++){
    const side=23-i*2.15
    const border=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(side,1.25,side)),tiers)
    border.position.y=i*1.25+.625
    group.add(border)
  }
  const sphere=new T.Mesh(new T.SphereGeometry(24,36,18),new T.MeshBasicMaterial({
    side:T.BackSide,color:0x031323,transparent:true,depthWrite:false,fog:false
  }))
  sphere.position.y=6
  sphere.renderOrder=-5
  group.add(sphere)
  group.userData.update=alpha=>{
    specks.opacity=.78*alpha
    bands.opacity=.22*alpha
    tiers.opacity=.8*alpha
    sphere.material.opacity=alpha
  }
  return group
}

export function bubbles(){
  const g=new T.BufferGeometry()
  const verts=[]
  for(let i=0;i<1550;i++){
    const a=i*2.39996,r=8*Math.sqrt((i+.5)/1550)
    verts.push(Math.sin(a)*r,-12-((i*1.719)%6),Math.cos(a)*r)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  return new T.Points(g,new T.PointsMaterial({color:0x93f5e4,size:.021,opacity:.62,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
}
