import * as T from '../vendor/three.module.js'

// NY State Military Museum, 125th NY, accession 1995.3689. The catalog
// supplies the dimensions and star count. Layout and movement are illustrative.
const columns=56,rows=32
// The Minnesota Historical Society records a 48 by 44½ inch wool
// flag with cotton stars and borders, captured during the July 3 assault.
// The stitching, wear and placement of the stars are approximations.
function infantryColors(ctx){
  const w=1040,h=964
  ctx.fillStyle='#993a30'
  ctx.fillRect(0,0,w,h)
  for(const [ink,width] of [['#e9dcbf',168],['#233655',140]]){
    ctx.strokeStyle=ink
    ctx.lineWidth=width
    ctx.beginPath()
    ctx.moveTo(0,0)
    ctx.lineTo(w,h)
    ctx.moveTo(w,0)
    ctx.lineTo(0,h)
    ctx.stroke()
  }
  ctx.fillStyle='#efe1c6'
  for(let i=-3;i<=3;i++)for(const side of [-1,1]){
    if(i===0 && side===1)continue
    const x=w*(.5+i*.137),y=h*(.5+i*.137*side)
    ctx.beginPath()
    for(let k=0;k<10;k++){
      const a=k*Math.PI/5,r=k%2?17:44
      ctx.lineTo(x+Math.sin(a)*r,y-Math.cos(a)*r)
    }
    ctx.fill()
  }
  ctx.strokeStyle='#decea8'
  ctx.lineWidth=23
  ctx.strokeRect(0,0,w,h)
  ctx.fillStyle='#baa585'
  ctx.fillRect(0,0,25,h)
  ctx.strokeStyle='#39251580'
  ctx.lineWidth=2
  ctx.setLineDash([4,3])
  ctx.strokeRect(17,8,w-25,h-16)
}
function swallowtail(ctx){
  for(let j=0;j<13;j++){
    ctx.fillStyle=j%2?'#ede1bd':'#ac3028'
    ctx.fillRect(0,j*60,1040,60)
  }
  ctx.fillStyle='#213966'
  ctx.fillRect(0,0,492,420)
  ctx.fillStyle='#edc566'
  for(let row=0;row<5;row++){
    const count=row===2?6:7
    for(let j=0;j<count;j++){
      const x=246+(j-(count-1)/2)*68,y=54+78*row
      ctx.beginPath()
      for(let i=0;i<10;i++){
        const a=i*Math.PI/5,r=i%2?10:25
        ctx.lineTo(x+Math.sin(a)*r,y-Math.cos(a)*r)
      }
      ctx.fill()
    }
  }
  ctx.fillStyle='#c9ac80'
  ctx.fillRect(0,0,16,780)
  ctx.strokeStyle='#47392755'
  ctx.setLineDash([4,3])
  for(let j=1;j<13;j++){
    ctx.beginPath()
    ctx.moveTo(j<7?492:16,j*60)
    ctx.lineTo(1040,j*60)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.moveTo(22,6)
  ctx.lineTo(1027,6)
  ctx.lineTo(677,390)
  ctx.lineTo(1027,774)
  ctx.lineTo(22,774)
  ctx.closePath()
  ctx.stroke()
}
function textile(infantry){
  const canvas=document.createElement('canvas')
  canvas.width=1040
  canvas.height=infantry?964:780
  const ctx=canvas.getContext('2d')
  if(infantry)infantryColors(ctx)
  else swallowtail(ctx)
  // The weave is baked once. Mipmaps soften it outside the close view.
  const data=ctx.getImageData(0,0,1040,canvas.height)
  for(let y=0;y<canvas.height;y++)for(let x=0;x<1040;x++){
    const i=4*(y*1040+x)
    const yarn=1+.032*Math.sin(x*2.71)+.026*Math.cos(y*2.37)+.018*Math.sin(y*.42+x*.04)
    for(let c=0;c<3;c++)data.data[i+c]*=yarn
  }
  ctx.putImageData(data,0,0)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

export function makeGuidon(infantry=false){
  const fly=(infantry?48:40)*.0254,hoist=(infantry?44.5:29.75)*.0254
  const extension=infantry?.64:0
  const span=v=>infantry?1:1-.34*(1-Math.abs(2*v-1))
  const group=new T.Group()
  group.name=infantry?'Confederate colors':'Union guidon'
  const wood=new T.MeshStandardMaterial({color:0x885937,roughness:.71})
  const brass=new T.MeshStandardMaterial({color:0xeac98c,roughness:.39,metalness:.45})
  const fabric=new T.MeshStandardMaterial({map:textile(infantry),side:T.DoubleSide,roughness:infantry?.92:.62})
  const cloth=new T.PlaneGeometry(fly,hoist,columns,rows)
  const {position,uv}=cloth.attributes
  position.setUsage(T.DynamicDrawUsage)
  for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*span(uv.getY(i)))
  function add(geometry,material,y,name){
    const mesh=new T.Mesh(geometry,material)
    mesh.position.y=y
    mesh.name=name
    mesh.castShadow=mesh.receiveShadow=true
    group.add(mesh)
    return mesh
  }
  add(new T.CylinderGeometry(.013,.017,2.62+extension,18),wood,.46+extension/2,'Guidon staff')
  add(new T.CylinderGeometry(.019,.019,.069,18),brass,1.745+extension,'Staff collar')
  add(new T.SphereGeometry(.029,16,10),brass,1.797+extension,'Staff cap')
  const flag=add(cloth,fabric,1.69+extension,infantry?'Regimental colors':'Swallowtail')
  flag.frustumCulled=false
  // Integrate unit tangents along each row. Waves travel away from the
  // fixed edge without changing the length of the material as they pass.
  function update(time,grip){
    group.position.set(-.03,-.075,0).applyMatrix4(grip)
    group.rotation.set(.028*Math.sin(time*1.7),0,.036+.023*Math.cos(time*1.4))
    const wind=.37+.17*Math.sin(time*.94)
    const sag=.21+.09*Math.cos(time*1.11)
    for(let j=0;j<=rows;j++){
      const v=j/rows
      const length=fly*span(v)
      const step=length/columns
      let x=.008,y=-v*hoist,z=0
      for(let i=0;i<=columns;i++){
        position.setXYZ(j*(columns+1)+i,x,y,z)
        const u=(i+.5)*step
        const wave=10*u-4.5*time+.74*v+(infantry?1.65:0)
        const turn=wind+.56*Math.sin(wave)+.23*Math.cos(2.41*wave+v*2.6)+.085*Math.sin(4.6*wave-3*v)
        const dip=sag+.19*Math.sin(.67*wave-v*.89)+.072*Math.sin(19*u-6*time+v)
        const run=step*Math.cos(dip)
        x+=run*Math.cos(turn)
        z+=run*Math.sin(turn)
        y-=step*Math.sin(dip)
      }
    }
    position.needsUpdate=true
    cloth.computeVertexNormals()
  }
  const materials=infantry?{colorsWood:wood,colorsBrass:brass,colorsWool:fabric}:
    {guidonWood:wood,guidonBrass:brass,guidonSilk:fabric}
  return {group,update,materials}
}
