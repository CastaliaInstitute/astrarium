import * as T from '../vendor/three.module.js'
import {createAluminumSaucer,hullLengthScale} from './aluminum-saucer.js?v=337'

export function createLunarRover() {
  const body = new T.Group()
  body.name = 'Nautilus lunar rover'
  const craft = createAluminumSaucer()
  craft.setPaint('nautilus')
  craft.updateLandingGear(false)
  craft.ship.scale.x = hullLengthScale
  body.add(craft.ship)
  const chassis = new T.Group()
  body.add(chassis)
  const wheels = []
  const metal = (color,metalness=.45) => new T.MeshStandardMaterial({color,metalness,roughness:.52,side:T.DoubleSide})
  const silver = metal(0xc4c9ce), copper = metal(0xb76432), rubber = metal(0x222631,0)
  const dark = metal(0x454954,.18)
  function part(parent,geo,mat,x,y,z) {
    const mesh = new T.Mesh(geo,mat)
    mesh.position.set(x,y,z)
    parent.add(mesh)
    return mesh
  }
  function rod(a,b,r,mat) {
    const start = new T.Vector3(...a), end = new T.Vector3(...b)
    const mid = start.clone().lerp(end,.5)
    const tube = part(chassis,new T.CylinderGeometry(r,r,start.distanceTo(end),12),mat,...mid)
    tube.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize())
  }
  const lugGeometry = new T.BoxGeometry(.085,.055,.27)
  const lug = new T.Object3D()

  for (const x of [-1.68,1.88]) for (const side of [-1,1]) {
    const z = side*1.42, y = -.83
    for (const offset of [-.45,.45]) rod([x+offset,-.35,side*.52],[x,y,z],.072,silver)
    rod([x,-.12,side*.75],[x,y,z],.095,copper)
    const wheel = new T.Group()
    wheel.name = 'Lunar tire'
    wheel.position.set(x,y,z)
    chassis.add(wheel)
    wheels.push(wheel)
    const tread = new T.InstancedMesh(lugGeometry,dark,64)
    wheel.add(tread)
    let index = 0
    part(wheel,new T.TorusGeometry(.535,.21,24,80),rubber,0,0,0).scale.z=1.16
    for (let i=0;i<32;i++) for (const half of [-1,1]) {
      const a=i*Math.PI/16
      lug.position.set(-.735*Math.sin(a),.735*Math.cos(a),half*.104)
      lug.rotation.set(0,half*.48,a,'ZXY')
      lug.updateMatrix()
      tread.setMatrixAt(index++,lug.matrix)
    }
    part(wheel,new T.CylinderGeometry(.38,.38,.32,48),silver,0,0,0).rotation.x=Math.PI/2
    part(wheel,new T.TorusGeometry(.33,.035,12,48),copper,0,0,side*.17)
    part(wheel,new T.CylinderGeometry(.14,.14,.49,32),dark,0,0,0).rotation.x=Math.PI/2
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4
      part(wheel,new T.CylinderGeometry(.035,.035,.06,6),dark,.237*Math.cos(a),.237*Math.sin(a),side*.17).rotation.x=Math.PI/2
    }
    part(chassis,new T.CylinderGeometry(.83,.83,.55,48,1,true,-1.16,2.32),copper,x,y,z).rotation.x=-Math.PI/2
  }
  rod([-2,.14,0],[-2,1.79,0],.043,silver)
  const dish = part(chassis,new T.LatheGeometry([0,.16,.32,.48,.64].map(r=>new T.Vector2(r,r*r*.58)),48),silver,-2,1.77,0)
  dish.rotation.z=.52
  part(dish,new T.CylinderGeometry(.017,.017,.48,10),dark,0,.24,0)
  part(dish,new T.SphereGeometry(.067),copper,0,.48,0)
  body.setDrive = (extension, distance) => {
    chassis.visible = extension > 0
    chassis.scale.y = Math.max(.001, extension)
    for (const wheel of wheels) wheel.rotation.z = -distance / .763
  }
  return body
}
