import * as T from './vendor/three.module.js'

// A paper theatre seen straight on. The shadow is a planar projection of each
// moving wing and the body from a point light onto a linen screen at z = 0.
export function shadowPlay(lula) {
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.01,12)
  camera.position.z=6
  const cloth=document.createElement('canvas')
  cloth.width=cloth.height=1536
  const pen=cloth.getContext('2d')
  const grad=pen.createRadialGradient(750,710,60,760,715,1060)
  grad.addColorStop(0,'#fff1c4')
  grad.addColorStop(.62,'#f3cd90')
  grad.addColorStop(1,'#cd9153')
  pen.fillStyle=grad
  pen.fillRect(0,0,1536,1536)
  let seed=1109
  function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
  for(let i=0;i<1536;i+=3){
    pen.fillStyle='rgba(116,76,39,'+(.015+rand()*.055)+')'
    pen.fillRect(i,0,1,1536);pen.fillRect(0,i,1536,1)
  }
  for(let i=0;i<30000;i++){
    pen.fillStyle=rand()<.5?'#70492c10':'#ffffff28'
    pen.fillRect(rand()*1536,rand()*1536,1+rand()*6,1)
  }
  const texture=new T.CanvasTexture(cloth)
  texture.colorSpace=T.SRGBColorSpace
  scene.background=texture
  const puppet=new T.Group(), shade=new T.Group()
  const wings=[]
  for(const key of ['left-hind','right-hind','left-fore','right-fore','body']){
    const src=lula.getObjectByName('lula/'+key)
    if(!src)throw Error('Missing Lula artwork')
    const layer=wings.length
    for(const [group,shadow] of [[puppet,false],[shade,true]]){
      const hinge=new T.Group()
      const mat=new T.MeshBasicMaterial({map:src.material.map,transparent:true,alphaTest:.34,side:T.DoubleSide,depthWrite:false,toneMapped:false,color:shadow?0x241b29:0xffffff,opacity:shadow?.78:1})
      const plane=new T.Mesh(src.geometry,mat)
      plane.position.copy(src.position)
      plane.renderOrder=layer+(shadow?0:10)
      hinge.position.copy(src.parent.position)
      hinge.add(plane)
      group.add(hinge)
      if(key!=='body')wings.push({hinge,key})
    }
  }
  scene.add(shade,puppet)
  // Use the same projected shape as the cutout, including the pierced cells.
  const light=new T.Vector4(-1,1,3.8,1)
  shade.matrixAutoUpdate=false
  const project=new T.Matrix4()
  const leaves=new T.Group()
  scene.add(leaves)
  for(let i=0;i<16;i++){
    const shape=new T.Shape()
    shape.moveTo(0,0);shape.bezierCurveTo(-.13,.1,-.07,.28,0,.38)
    shape.bezierCurveTo(.07,.28,.13,.1,0,0)
    const leaf=new T.Mesh(new T.ShapeGeometry(shape),new T.MeshBasicMaterial({color:[0x356454,0x487465,0x638969,0x919c65][i%4],side:T.DoubleSide}))
    leaf.name='Leaf'
    leaves.add(leaf)
  }
  return (renderer,time,position)=>{
    const ratio=innerWidth/innerHeight
    const w=Math.max(1,ratio),h=Math.max(1,1/ratio)
    Object.assign(camera,{left:-w,right:w,top:h,bottom:-h})
    camera.updateProjectionMatrix()
    leaves.children.forEach((leaf,i)=>{
      const side=i%2?1:-1, j=Math.floor(i/2)
      leaf.position.set(side*(w-.06-j*.08),-h-.045,-.04)
      leaf.rotation.z=side*(.65-j*.16)
      leaf.scale.setScalar(1.8-j*.17)
    })
    const u=position?.x??(.49+.21*Math.sin(time*.35))
    const y=position?.y??(.42+.10*Math.cos(time*.45))
    const depth=.54+.37*(1-y)
    puppet.position.set((u-.5)*Math.min(1.9,2*w-1.12),(.5-y)*Math.min(1.75,2*h-1.12)+.12,depth)
    puppet.scale.setScalar(.0056)
    puppet.rotation.z=.22*Math.sin(.72*time)-.17
    const flutter=position?.expression==null ? .46 : .08+.65*position.expression
    for(const {hinge,key} of wings){
      hinge.rotation.y=(key.startsWith('left')?-1:1)*flutter*Math.sin(time*4.3+(key.endsWith('fore')?0:.85))
    }
    puppet.updateMatrix()
    light.x=-.82+.38*Math.sin(time*.21)
    light.y=1.64
    const {x:lx,y:ly,z:lz}=light
    project.set(1,0,-lx/lz,0, 0,1,-ly/lz,0, 0,0,0,0, 0,0,-1/lz,1)
    shade.matrix.multiplyMatrices(project,puppet.matrix)
    shade.matrixWorldNeedsUpdate=true
    renderer.render(scene,camera)
  }
}
