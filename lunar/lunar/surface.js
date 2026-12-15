import * as T from '../vendor/three.module.js'
import {createLunarRover} from '../models/lunar-rover.js'

const R = 1737.4
const direction = ([,,lat,lon]) => new T.Vector3().setFromSphericalCoords(
  1, T.MathUtils.degToRad(90-lat), T.MathUtils.degToRad(lon))

// Concentric rings concentrate vertices under the vehicle and reach past the limb.
// Local +X follows the great circle, +Y is the radius and +Z is cross-track.
function terrain(maps, basis, travel) {
  const vertices = [], indices = []
  const sectors = 192, rings = 192
  for (let i=0;i<=rings;i++) {
    const angle = 1.87*(i/rings)**3
    for (let j=0;j<sectors;j++) {
      const az = 2*Math.PI*j/sectors
      vertices.push(Math.sin(angle)*Math.cos(az), Math.cos(angle), Math.sin(angle)*Math.sin(az))
      if (i) {
        const a = i*sectors+j, b = i*sectors+(j+1)%sectors
        indices.push(a-sectors,b-sectors,a, b-sectors,b,a)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices,3))
  geo.setIndex(indices)
  const mat = new T.ShaderMaterial({
    uniforms:{basis:{value:basis},travel,albedo:{value:maps.map},heightMap:{value:maps.displacementMap},slopes:{value:maps.normalMap}},
    vertexShader:`
      uniform mat3 basis;
      uniform sampler2D heightMap;
      varying vec3 local, radial;
      vec2 coords(vec3 n) {
        return vec2(.5+atan(n.x,n.z)/6.2831853,.5+asin(clamp(n.y,-1.,1.))/3.14159265);
      }
      void main() {
        radial = basis*position;
        float height = texture2D(heightMap,coords(radial)).r;
        float origin = texture2D(heightMap,coords(basis[1])).r;
        local = position*(1737.4+22.*(height-.5)) - vec3(0.,1737.4+22.*(origin-.5),0.);
        // Smooth only the immediate wheel contact area at the exaggerated vehicle scale.
        local.y *= smoothstep(2.7,8.,length(local.xz));
        gl_Position = projectionMatrix*modelViewMatrix*vec4(local,1.);
      }`,
    fragmentShader:`
      uniform sampler2D albedo, slopes;
      uniform mat3 basis;
      uniform float travel;
      varying vec3 local, radial;
      float hash(vec2 p) {
        vec3 v=fract(p.xyx*.1031);
        v+=dot(v,v.yzx+33.33);
        return fract((v.x+v.y)*v.z);
      }
      float noise(vec2 p) {
        vec2 f=fract(p),i=floor(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main() {
        vec3 n=normalize(radial);
        vec2 uv=vec2(.5+atan(n.x,n.z)/6.2831853,.5+asin(clamp(n.y,-1.,1.))/3.14159265);
        vec3 e=normalize(vec3(n.z,0.,-n.x));
        vec3 slope=texture2D(slopes,uv).xyz*2.-1.;
        vec3 normal=normalize(mat3(e,cross(n,e),n)*slope);
        vec3 sun=basis*normalize(vec3(-.45,.65,-.65));
        float light=max(0.,dot(normal,sun))*smoothstep(-.04,.04,dot(n,sun));
        vec3 base=texture2D(albedo,uv).rgb;
        vec2 q=local.xz+vec2(travel,0.);
        float dust=.66+.38*noise(q*2.)+.26*noise(q*14.)+.32*noise(q*67.);
        float tracks=(1.-smoothstep(.12,.25,abs(abs(q.y)-1.42)))*step(local.x,0.)*smoothstep(0.,1.,q.x);
        float nearField=1.-smoothstep(6.,65.,length(local.xz));
        vec3 c=base*(.085+1.65*light)*mix(1.,dust*(1.-.28*tracks),nearField);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  })
  const mesh = new T.Mesh(geo,mat)
  mesh.frustumCulled = false
  return mesh
}

export function surfaceScene(maps,sites) {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(48,1,.08,16000)
  scene.background = new T.Color(0x010205)
  const basis = new T.Matrix3(), travel = {value:0}
  const ship = createLunarRover()
  const sun = new T.DirectionalLight(0xfff6e3,3.6)
  sun.position.set(-.45,.65,-.65)
  scene.add(terrain(maps,basis,travel),ship,sun,new T.HemisphereLight(0xe5efff,0xab9986,1.55))
  const points = []
  for (let i=0;i<1400;i++) points.push(...new T.Vector3().randomDirection().multiplyScalar(9000))
  scene.add(new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points,3)),
    new T.PointsMaterial({color:0x9097a7,size:1,sizeAttenuation:false})))
  const shadow = new T.Mesh(new T.CircleGeometry(1,48),new T.MeshBasicMaterial({color:0,transparent:true,opacity:.82}))
  shadow.rotation.x=-Math.PI/2
  shadow.scale.set(3.2,1.94,1)
  shadow.position.set(.12,.018,.14)
  scene.add(shadow)
  // A survey marker identifies the stop without claiming to reconstruct lost hardware.
  const beacon = new T.Group()
  function marker(geo,color,x,y) {
    const part = new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.6}))
    part.position.set(x,y,0)
    beacon.add(part)
  }
  marker(new T.CylinderGeometry(.32,.6,.42,8),0x535762,0,.21)
  marker(new T.CylinderGeometry(.042,.06,3,12),0xeae8dd,0,1.8)
  marker(new T.BoxGeometry(1.1,.64,.05),0xffaa38,.55,2.94)
  scene.add(beacon)
  const rocks = new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshStandardMaterial({color:0x746f69,flatShading:true}),180)
  rocks.frustumCulled=false
  const pebble=new T.Object3D()
  const field=Array.from({length:180},()=>[Math.random()*56,(Math.random()-.5)*38,.045+Math.random()**4*.46])
  scene.add(rocks)
  let start,axis,angle,finish
  function route(from,to) {
    finish=direction(sites[to])
    // A fixed angular arc keeps polar approaches as long as equatorial ones.
    const east=new T.Vector3().crossVectors(new T.Vector3(0,1,0),finish).normalize()
    start=from?.isVector3 ? from : from<0
      ? finish.clone().multiplyScalar(Math.cos(1.05)).addScaledVector(east,-Math.sin(1.05))
      : direction(sites[from])
    angle=start.angleTo(finish)
    axis=new T.Vector3().crossVectors(start,finish).normalize()
    return angle*R
  }
  function draw(renderer,w,h,fraction,odometer,orbit,flight) {
    const altitude=flight?.height ?? 0
    const extension=flight?.extension ?? 1
    const up=start.clone().applyAxisAngle(axis,angle*fraction)
    const along=new T.Vector3().crossVectors(axis,up)
    basis.setFromMatrix4(new T.Matrix4().makeBasis(along,up,axis.clone().negate()))
    // Maintain surface parallax through the flare and stop during hover.
    const groundMotion=flight ? (flight.progress-1)*(angle*R-22) : odometer
    travel.value=groundMotion
    ship.rotation.set(flight?.roll ?? 0,0,flight?.pitch ?? 0,'ZXY')
    ship.setThrust(flight)
    ship.setDrive(extension,odometer)
    ship.position.y=1.595+altitude
    shadow.visible=altitude<6
    shadow.material.opacity=.66*Math.max(0,1-altitude/6)
    const remaining=angle*R*(1-fraction)
    beacon.visible=remaining<12 && altitude<12
    beacon.position.set(4.8+remaining,0,.55)
    rocks.visible=altitude<50
    if(rocks.visible) {
      field.forEach(([seed,z,size],i)=>{
        const x=T.MathUtils.euclideanModulo(seed-groundMotion,56)-17
        const r=size*T.MathUtils.smoothstep(Math.abs(z),2,3)*(1-T.MathUtils.smoothstep(Math.hypot(x,z),6,15))
        pebble.position.set(x,0,z)
        pebble.scale.set(r,r*.71,r*.95)
        pebble.rotation.set(seed,seed*.8,seed*.3)
        pebble.updateMatrix()
        rocks.setMatrixAt(i,pebble.matrix)
      })
      rocks.instanceMatrix.needsUpdate=true
    }
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    // A side chase tracks the horizon, then swings aft for the drive.
    const time=flight?.t ?? 24
    const high=T.MathUtils.smoothstep(altitude,5,180)
    const sweep=T.MathUtils.smoothstep(time,0,7)-T.MathUtils.smoothstep(time,8,14)
    const landing=T.MathUtils.smoothstep(time,16,24)
    const range=(16+4*high-2.6*landing)/Math.min(1,camera.aspect)
    const az=orbit+1.17-.7*sweep+.27*T.MathUtils.smoothstep(time,12,16)-.6*landing
    const pitch=.18+.36*high+.1*landing
    camera.position.set(-range*Math.cos(az)*Math.cos(pitch),ship.position.y+range*Math.sin(pitch),range*Math.sin(az)*Math.cos(pitch))
    camera.lookAt(2.25-.75*landing-1.05*high,ship.position.y+.66-.85*high,0)
    renderer.render(scene,camera)
    return [Math.asin(up.y)*180/Math.PI,Math.atan2(up.x,up.z)*180/Math.PI]
  }
  return {route,draw,position:()=>new T.Vector3().setFromMatrix3Column(basis,1)}
}
