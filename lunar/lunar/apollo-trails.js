import * as T from '../vendor/three.module.js'

// Illustrative EVA paths in the compressed lander frame, not measured tracks.
// References: https://svs.gsfc.nasa.gov/10818/ and Apollo frame AS11-40-5877.
export const trailFocus = [-3.28,0,.56]
export const isApollo = name => /^Apollo (11|12|14|15|16|17)$/.test(name)
const resolution=1536, metres=12
function texture(data,n){
  const map=new T.DataTexture(data,n,n,T.RedFormat)
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}
export const untouched=texture(new Uint8Array([128]),1)

export function crewTrails(name){
  if(!isApollo(name)) return untouched
  const mission=Number(name.slice(7))
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=resolution
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#808080'
  ctx.fillRect(0,0,resolution,resolution)
  ctx.translate(resolution/2,resolution/2)
  ctx.scale(resolution/metres,resolution/metres)
  // Light values represent a raised rim, dark values a compressed tread.
  function stamp(x,z,heading,foot){
    ctx.save()
    ctx.translate(x,z)
    ctx.rotate(heading)
    ctx.scale(foot,1)
    ctx.beginPath()
    ctx.moveTo(-.089,-.123)
    ctx.bezierCurveTo(-.09,-.211,.085,-.208,.092,-.119)
    ctx.lineTo(.087,-.025)
    ctx.lineTo(.069,.064)
    ctx.lineTo(.071,.128)
    ctx.bezierCurveTo(.066,.188,-.072,.185,-.081,.135)
    ctx.closePath()
    ctx.lineWidth=.026
    ctx.strokeStyle='#adadad'
    ctx.stroke()
    ctx.fillStyle='#292929'
    ctx.fill()
    ctx.clip()
    ctx.fillStyle='#676767'
    for(let i=0;i<10;i++) ctx.fillRect(-.069,-.164+i*.035,.136,.016)
    ctx.restore()
  }
  function walk(points,phase){
    let count=0,offset=0
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],dx=points[i][0]-x,dz=points[i][1]-z
      const length=Math.hypot(dx,dz),heading=Math.atan2(dx,-dz)
      for(;offset<length;offset+=.42+.046*Math.sin(count*3.7+phase)){
        const foot=count++%2?1:-1
        const shift=foot*(.11+.024*Math.cos(phase+count*2.6))
        stamp(x+dx*offset/length-dz*shift/length,z+dz*offset/length+dx*shift/length,
          heading+foot*.15+.085*Math.sin(count*4+phase),foot)
      }
      offset-=length
    }
  }
  // J-mission rover wheels leave paired chevron impressions behind their final parking spot.
  if(mission>=15){
    for(const side of [-1,1]){
      for(let i=0;i<38;i++){
        const x=-2.47-i*.087
        ctx.save()
        ctx.translate(x,3.24+side*.61-.09*(x+2.47)**2)
        ctx.rotate(Math.atan(-.18*(x+2.47)))
        ctx.fillStyle='#595959'
        ctx.fillRect(-.047,-.095,.094,.19)
        ctx.beginPath()
        ctx.moveTo(-.024,-.09)
        ctx.lineTo(.023,0)
        ctx.lineTo(-.024,.09)
        ctx.strokeStyle='#292929'
        ctx.lineWidth=.032
        ctx.stroke()
        ctx.restore()
      }
    }
  }
  const bend=.27*Math.sin(mission*2)
  walk([[.06,2.77],[.38,3.22],[1.62,3.46],[2.62,3.14+bend],[3.4,2.13],[3.65,.42],[3.48,-.98]],mission)
  walk([[.24,2.89],[1.42,2.77],[2.46,2.23],[3.13,.96],[3.12,-.76]],mission+2)
  walk([[-.2,2.82],[-1.06,2.2],[-2.46,1.68+bend],[-3.28,.76],[-3.49,-1.2],[-4.4,-3.1],[-5.8,-4.38]],mission+5)
  if(mission>=15) walk([[-.03,3.05],[-.55,3.89],[-1.68,4.2]],mission+3)
  else walk([[-.18,3.04],[-1.25,3.41],[-2.8,3.32+bend],[-4.8,4.1]],mission+7)
  const rgba=ctx.getImageData(0,0,resolution,resolution).data
  const depth=new Uint8Array(resolution*resolution)
  for(let i=0;i<depth.length;i++) depth[i]=rgba[4*i]
  return texture(depth,resolution)
}

// Small science station beside the path. Only Apollo 11, 14 and 15 deployed
// laser arrays. The later Apollo 15 panel had three times as many reflectors.
export function experiments(name){
  const group=new T.Group()
  const alloy=new T.MeshStandardMaterial({color:0xc6c6bc,metalness:.37,roughness:.45})
  const foil=new T.MeshStandardMaterial({color:0xc39346,metalness:.38,roughness:.52})
  function part(geo,mat,x,y,z){
    const mesh=new T.Mesh(geo,mat)
    mesh.position.set(x,y,z)
    group.add(mesh)
    return mesh
  }
  part(new T.BoxGeometry(.54,.29,.37),foil,3.04,.18,-1.53)
  part(new T.BoxGeometry(.57,.035,.4),alloy,3.04,.35,-1.53)
  part(new T.CylinderGeometry(.012,.017,.88,10),alloy,3.22,.79,-1.57)
  if(['Apollo 11','Apollo 14','Apollo 15'].includes(name)){
    const cols=name==='Apollo 15'?20:10,rows=cols===20?15:10
    const frame=part(new T.BoxGeometry(cols*.049+.04,.049*rows+.04,.05),alloy,3.54,.34,-.45)
    frame.rotation.x=-.75
    const cells=new T.InstancedMesh(new T.CylinderGeometry(.019,.019,.014,10),
      new T.MeshStandardMaterial({color:0x243248,roughness:.18}),cols*rows)
    const matrix=new T.Matrix4()
    for(let i=0;i<cols*rows;i++){
      matrix.makeRotationX(Math.PI/2)
      matrix.setPosition(((i%cols)-(cols-1)/2)*.049,(Math.floor(i/cols)-(rows-1)/2)*.049,.028)
      cells.setMatrixAt(i,matrix)
    }
    frame.add(cells)
    for(const side of [-1,1]) part(new T.BoxGeometry(.03,.34,.04),alloy,3.54+side*.19,.17,-.45)
  } else {
    part(new T.CylinderGeometry(.2,.24,.28,24),alloy,3.52,.14,-.48)
    part(new T.CylinderGeometry(.21,.21,.04,24),foil,3.52,.3,-.48)
  }
  return group
}
