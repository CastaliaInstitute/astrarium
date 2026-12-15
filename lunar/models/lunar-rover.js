import * as T from '../vendor/three.module.js'
import {createAluminumSaucer,hullLengthScale} from './aluminum-saucer.js?v=337'

// Paint the name directly onto the two sides of the upper hull, above the seam.
function markings(ship) {
  const label=document.createElement('canvas')
  label.width=1024
  label.height=184
  const ctx=label.getContext('2d')
  ctx.fillStyle='#10233a'
  ctx.font='bold 170px Arial'
  ctx.textAlign='center'
  ctx.fillText('NAUTILUS',512,151,998)
  const map=new T.CanvasTexture(label)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const hull=ship.getObjectByName('Upper hull')
  const paint=hull.material
  const stripe=paint.onBeforeCompile.bind(paint)
  paint.onBeforeCompile=shader=>{
    stripe(shader)
    shader.uniforms.hullName={value:map}
    shader.fragmentShader='uniform sampler2D hullName;\n'+shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',`
        vec2 labelUV=vec2(.5+sign(hullPosition.z)*(hullPosition.x-.45)/.54,
                          .5+(hullPosition.y+.015)/.20);
        if(all(greaterThanEqual(labelUV,vec2(0.))) && all(lessThanEqual(labelUV,vec2(1.)))) {
          vec4 ink=texture2D(hullName,labelUV);
          diffuseColor.rgb=mix(diffuseColor.rgb,ink.rgb,ink.a);
        }
        #include <roughnessmap_fragment>
      `)
  }
}

export function createLunarRover() {
  const body = new T.Group()
  body.name = 'Nautilus lunar rover'
  const craft = createAluminumSaucer()
  craft.setPaint({hull:0xf6f8fc,underside:0x242935,trim:0x243042,fittings:0xd72530,
    glass:0x102438,glassGlow:0x061525,metalness:.18,roughness:.34,stripe:0xc71924})
  markings(craft.ship)
  craft.setUnderway(true)
  craft.updateLandingGear(false)
  craft.ship.scale.x = hullLengthScale
  body.add(craft.ship)
  const chassis = new T.Group()
  body.add(chassis)
  const wheels = []
  const metal = (color,metalness=.45) => new T.MeshStandardMaterial({color,metalness,roughness:.52,side:T.DoubleSide})
  const silver = metal(0xc4c9ce), copper = metal(0xc72c31), rubber = metal(0x222631,0)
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
    const length=start.distanceTo(end)
    const tube = part(chassis,new T.CylinderGeometry(r,r,start.distanceTo(end),12),mat,...mid)
    const up=new T.Vector3(0,1,0)
    function connect(hub){
      tube.position.copy(start).lerp(hub,.5)
      tube.scale.y=start.distanceTo(hub)/length
      tube.quaternion.setFromUnitVectors(up,mid.subVectors(hub,start).normalize())
    }
    connect(end)
    return connect
  }
  // The two aft nacelles vector down for landing. Smaller forward jets balance the hull.
  const jets = []
  const glow = new T.MeshBasicMaterial({color:0xe2faff})
  const plume = new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`
      varying vec2 v;
      void main(){
        v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 v;
      void main(){
        vec3 c=mix(vec3(.04,.26,1.),vec3(.68,.96,1.),pow(v.y,3.));
        gl_FragColor=vec4(c,v.y*v.y*.85);
      }`
  })
  function thruster(x,y,z,size,aft) {
    const nozzle = new T.Group()
    nozzle.name = aft ? 'Vectoring main thruster' : 'Forward landing thruster'
    nozzle.position.set(x,y,z)
    nozzle.scale.setScalar(size)
    body.add(nozzle)
    part(nozzle,new T.SphereGeometry(.235,24,16),dark,0,0,0)
    part(nozzle,new T.CylinderGeometry(.195,.29,.36,32,true),dark,0,-.23,0)
    part(nozzle,new T.TorusGeometry(.28,.028,8,32),copper,0,-.41,0).rotation.x=Math.PI/2
    const core = part(nozzle,new T.CircleGeometry(.257,32),glow,0,-.395,0)
    core.rotation.x=Math.PI/2
    const flame = new T.Group()
    flame.position.y=-.405
    nozzle.add(flame)
    part(flame,new T.CylinderGeometry(.245,.54,1,32,1,true),plume,0,-.5,0)
    part(flame,new T.CylinderGeometry(.22,.008,.68,32,1,true),plume,0,-.34,0)
    jets.push({nozzle,core,flame,aft,size})
  }
  for(const side of [-1,1]) {
    thruster(-2.78*hullLengthScale,.19,side*1.26,1,true)
    thruster(1.42,-.43,side*.65,.72,false)
  }
  const wash = new T.PointLight(0x78cfff,0,6,2)
  wash.position.set(-1,-1,0)
  body.add(wash)
  body.setThrust = flight => {
    const {t:seconds,height:altitude,lift:landing,power,vector} = flight ??
      {t:0,height:0,lift:0,power:0,vector:0}
    for (const {nozzle,core,flame,aft,size} of jets) {
      nozzle.rotation.z = vector
      const throttle = power*(aft ? 1-.5*landing : landing)
      core.visible = flame.visible = throttle>0
      const pulse = 1+.045*Math.sin(31*seconds+nozzle.position.z)
      const clearance = (altitude+1.595+nozzle.position.y)/size-.43
      flame.scale.y = Math.min(clearance,3.6*throttle*pulse)
      flame.scale.x = flame.scale.z = Math.sqrt(throttle)
    }
    wash.intensity=power*landing*4
  }
  body.setThrust(null)
  const lugGeometry = new T.BoxGeometry(.085,.055,.27)
  const lug = new T.Object3D()

  for (const x of [-1.68,1.88]) for (const side of [-1,1]) {
    const z = side*1.42, y = -.83
    const links=[]
    for (const offset of [-.45,.45]) links.push(rod([x+offset,-.35,side*.52],[x,y,z],.072,silver))
    links.push(rod([x,-.12,side*.75],[x,y,z],.095,copper))
    const wheel = new T.Group()
    wheel.name = 'Lunar tire'
    wheel.position.set(x,y,z)
    chassis.add(wheel)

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
    const fender=part(chassis,new T.CylinderGeometry(.83,.83,.55,48,1,true,-1.16,2.32),copper,x,y,z)
    fender.rotation.x=-Math.PI/2
    wheels.push({wheel,fender,x,y,z,links})
  }
  const mast=chassis.children.length
  rod([-2,.14,0],[-2,1.79,0],.043,silver)
  const dish = part(chassis,new T.LatheGeometry([0,.16,.32,.48,.64].map(r=>new T.Vector2(r,r*r*.58)),48),silver,-2,1.77,0)
  dish.rotation.z=.52
  part(dish,new T.CylinderGeometry(.017,.017,.48,10),dark,0,.24,0)
  part(dish,new T.SphereGeometry(.067),copper,0,.48,0)
  const antenna=new T.Group()
  antenna.add(...chassis.children.slice(mast))
  chassis.add(antenna)
  body.setDrive = (extension, distance, offset=()=>0) => {
    chassis.visible = extension > 0
    antenna.position.y=-1.5*(1-T.MathUtils.smoothstep(extension,.5,1))
    antenna.visible=extension>.5
    const angle=(1-extension)*Math.PI/2
    for (const {wheel,fender,x,y,z,links} of wheels) {
      wheel.rotation.z = -distance / .763
      const side=Math.sign(z)
      wheel.position.set(x*(.64+.36*extension),.08+(y-.08)*extension+offset(x,z),side*(.55+.87*extension))
      wheel.rotation.x=side*angle
      fender.position.copy(wheel.position)
      fender.rotation.x=side*angle-Math.PI/2
      for(const connect of links) connect(wheel.position)
    }
  }
  return body
}
