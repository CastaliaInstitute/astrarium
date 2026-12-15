import {crewTrails,untouched,isApollo,experiments,trailFocus} from './apollo-trails.js'
import {regolith,suspension,ejecta} from './regolith.js'
import {landingHardware} from './hardware.js'
import * as T from '../vendor/three.module.js'
import {createLunarRover} from '../models/lunar-rover.js'

const R = 1737.4
const direction = ([,,lat,lon]) => new T.Vector3().setFromSphericalCoords(
  1, T.MathUtils.degToRad(90-lat), T.MathUtils.degToRad(lon))

// Concentric rings concentrate vertices under the vehicle and reach past the limb.
// Local +X follows the great circle, +Y is the radius and +Z is cross-track.
function terrain(maps, basis, travel, relief, shade, parked, departed, lighting, grid) {
  const vertices = [], indices = []
  const sectors = 256, rings = 246
  for (let i=0;i<=rings;i++) {
    const angle = i<=122 ? i*.20/R : 24.4/R+(1.87-24.4/R)*((i-122)/(rings-122))**2.7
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
  // Raster positions are fixed in the local drive frame. Sample the same
  // surveyed coordinate for elevation, slope and LROC reflectance.
  const coordinates=`
    uniform vec2 gridOrigin;
    uniform float driveBlend;
    vec2 gridUV(vec2 p){return ((p-gridOrigin)*4.+.5)/vec2(1024.,384.);}
    float measured(vec2 p){
      vec2 f=gridUV(p);
      vec2 edge=min(f,1.-f)*vec2(256.,96.);
      return driveBlend*smoothstep(1.,18.,min(edge.x,edge.y));
    }
  `
  const mat = new T.ShaderMaterial({
    uniforms:{padHeight:{value:new T.Vector2()},driveBlend:{value:0},gridOrigin:{value:grid.origin},routeDir:{value:grid.directionMap},crew:{value:new T.Vector2()},currentEVA:{value:untouched},previousEVA:{value:untouched},basis:{value:basis},travel,relief:{value:relief},soil:{value:maps.soil},groundLight:{value:lighting},shade,parked,departed,albedo:{value:maps.map},heightMap:{value:maps.displacementMap},slopes:{value:maps.normalMap}},
    vertexShader:`
      uniform mat3 basis;
      uniform sampler2D heightMap, relief, routeDir;
      uniform vec2 padHeight;
      uniform vec2 parked, departed;
      uniform float travel;
      varying vec3 local, radial;
      varying float mapLevel;
      ${coordinates}
      vec2 coords(vec3 n) {
        return vec2(.5+atan(n.x,n.z)/6.2831853,.5+asin(clamp(n.y,-1.,1.))/3.14159265);
      }
      void main() {
        radial = basis*position;
        float height = texture2D(heightMap,coords(radial)).r;
        float origin = texture2D(heightMap,coords(basis[1])).r;
        local = position*(1737.4+22.*(height-.5)) - vec3(0.,1737.4+22.*(origin-.5),0.);
        // The ground-frame XZ must not inherit changes in orbital elevation.
        local.xz=mix(local.xz,position.xz*1737.4,driveBlend);
        vec2 ground=local.xz+vec2(travel,0.);
        vec2 tc=gridUV(ground);
        float weight=measured(ground);
        float nearHeight=texture2D(relief,tc).r;
        float col=clamp(tc.x*1024.-.5,0.,1022.999);
        int k=int(col);
        vec4 path=mix(texelFetch(routeDir,ivec2(k,0),0),texelFetch(routeDir,ivec2(k+1,0),0),fract(col));
        mapLevel=log2(1.+path.w*1.8);
        // Extrapolate the ground frame beyond the fine grid, so the horizon
        // never samples imagery moving at the accelerated orbital rate.
        float extra=ground.x-(gridOrigin.x+col*.25);
        vec3 tangent=normalize(cross(path.xyz,basis[2]));
        vec3 surveyed=normalize(path.xyz+(basis[2]*ground.y*path.w+tangent*extra*.5)/1737.4);
        radial=normalize(mix(radial,surveyed,driveBlend));
        float distant=textureLod(heightMap,coords(surveyed),mapLevel+1.5).r;
        local.y=mix(local.y,44.*(distant-.5)+3474.8*(position.y-1.),driveBlend);
        local.y=mix(local.y,nearHeight,weight);
        for(int i=0;i<2;i++){
          vec2 pad=i==0 ? parked : departed;
          float level=padHeight[i];
          local.y=mix(level,local.y,smoothstep(4.,5.1,length(local.xz-pad)));
        }
        gl_Position = projectionMatrix*modelViewMatrix*vec4(local,1.);
      }`,
    fragmentShader:`
      uniform sampler2D albedo, slopes, soil, groundLight;
      uniform sampler2D currentEVA,previousEVA;
      uniform vec2 crew;
      uniform float shade;
      uniform vec2 parked, departed;
      uniform mat3 basis;
      uniform float travel;
      varying vec3 local, radial;
      varying float mapLevel;
      ${coordinates}
      vec3 impression(sampler2D field,vec2 delta){
        vec2 at=delta/12.+.5;
        vec2 tick=vec2(1./1536.,0.);
        float depth=texture2D(field,at).r-128./255.;
        float dx=texture2D(field,at+tick.xy).r-texture2D(field,at-tick.xy).r;
        float dz=texture2D(field,at+tick.yx).r-texture2D(field,at-tick.yx).r;
        return vec3(dx,dz,depth)*(1.-smoothstep(5.1,5.9,length(delta)));
      }
      void main() {
        vec3 n=normalize(radial);
        vec2 uv=vec2(.5+atan(n.x,n.z)/6.2831853,.5+asin(clamp(n.y,-1.,1.))/3.14159265);
        vec3 e=normalize(vec3(n.z,0.,-n.x));
        vec3 slope=mix(texture2D(slopes,uv).xyz,textureLod(slopes,uv,mapLevel+1.).xyz,driveBlend)*2.-1.;
        vec3 normal=normalize(mat3(e,cross(n,e),n)*slope);
        vec3 sun=basis*normalize(vec3(-.45,.65,-.65));
        vec3 eastward=normalize(cross(n,basis[2]));
        sun=mix(sun,normalize(-.45*eastward+.65*n-.65*basis[2]),driveBlend);
        float light=max(0.,dot(normal,sun))*smoothstep(-.04,.04,dot(n,sun));
        vec2 q=local.xz+vec2(travel,0.);
        float detail=measured(q);
        vec4 terrainLight=texture2D(groundLight,gridUV(q));
        float padDistance=min(distance(local.xz,parked),distance(local.xz,departed));
        float reliefWeight=smoothstep(3.9,5.2,padDistance);
        vec2 grade=(terrainLight.rg-.5)*4.*reliefWeight;
        // Repeat at incommensurate scales and rotate the second sample.
        // Mipmaps suppress grain shimmer at grazing angles and in flight.
        mat2 twist=mat2(.8,.6,-.6,.8);
        vec3 coarse=texture2D(soil,q/21.7).rgb;
        vec3 grit=texture2D(soil,twist*q/6.3).rgb;
        vec3 grains=texture2D(soil,q/1.71).rgb;

        grade+=((coarse.rg-.5)*.73+transpose(twist)*(grit.rg-.5)*.61+(grains.rg-.5)*.46)*2.5;
        vec3 imprint=vec3(0.);
        vec2 scuff=(grains.rg+grit.rg-1.)*.024;
        if(crew.x>0.) imprint+=impression(currentEVA,local.xz-parked+scuff);
        if(crew.y>0.) imprint+=impression(previousEVA,local.xz-departed+scuff);
        imprint*=clamp(.94+1.4*(grains.b-.55),.54,1.1);
        grade=grade*(1.-.65*smoothstep(.035,.16,abs(imprint.z)))+1.22*imprint.xy;
        vec3 surfaceNormal=normalize(vec3(-grade.x,1.,-grade.y));
        float rimLight=max(0.,dot(surfaceNormal,normalize(vec3(-.45,.65,-.65))));
        float sunlight=mix(1.,terrainLight.a,reliefWeight);
        float ambient=mix(1.,terrainLight.b,reliefWeight);
        light=mix(light,rimLight*sunlight*ambient,detail);
        // Keep the ground brightness tied to the survey grid. Camera-dependent
        // mip selection on a compressed transit can look like moving illumination.
        vec3 base=mix(texture2D(albedo,uv).rgb,textureLod(albedo,uv,mapLevel).rgb,driveBlend);
        float dust=clamp(1.+dot(vec3(.8,.66,.48),vec3(coarse.b,grit.b,grains.b)-.55),.28,1.53);
        float lateral=abs(q.y)-1.42;
        float tracks=(1.-smoothstep(.15,.23,abs(lateral)))*step(local.x,0.)*smoothstep(0.,1.,q.x);
        float tread=1.-smoothstep(.06,.22,fwidth(q.x));
        float grooves=cos(28.*(q.x-.48*abs(lateral)));
        float soilTone=dust*clamp(1.+imprint.z*2.18,.23,1.45)*(1.-tracks*(.23+.18*tread*grooves));
        vec3 c=base*(mix(.085,.064*ambient,detail)+1.65*light)*mix(1.,soilTone,detail);
        float shadow=1.-smoothstep(.76,1.12,length((local.xz-vec2(.22,.48))/vec2(3.1,1.86)));
        float footprint=1.-smoothstep(.54,1.,length((local.xz-parked-vec2(.45,.5))/vec2(2.7,1.8)));
        footprint=max(footprint,1.-smoothstep(.54,1.,length((local.xz-departed-vec2(.45,.5))/vec2(2.7,1.8))));
        c*=1.-max(shade*shadow,.21*footprint);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  })
  const mesh = new T.Mesh(geo,mat)
  mesh.frustumCulled = false
  return mesh
}

export function surfaceScene(maps,sites,refresh) {
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(48,1,.08,16000)
  scene.background = new T.Color(0x010205)
  const basis = new T.Matrix3(), travel = {value:0}
  const ship = createLunarRover()
  const grid=regolith(maps.survey)
  const {sample,texture,lighting}=grid
  const suspensionModel=suspension(sample), dust=ejecta(sample)
  const {state}=suspensionModel
  const shade={value:0},parked={value:new T.Vector2(999,999)},departed={value:new T.Vector2(999,999)}
  const exhibits=new Map()
  let exhibit, destination, previous
  // Project the actual chassis, legs and instruments onto the level display pad.
  // Reuse the loaded geometry and one flat material, with no shadow-map pass.
  const shadowInk=new T.ShaderMaterial({
    transparent:true, side:T.DoubleSide, forceSinglePass:true, depthFunc:T.LessDepth,
    uniforms:{pad:{value:new T.Vector3()}},
    vertexShader:`
      uniform vec3 pad;
      varying vec2 footprint;
      void main(){
        vec3 world=(modelMatrix*vec4(position,1.)).xyz;
        world.xz+=vec2(.45/.65,1.)*(world.y-pad.y);
        world.y=pad.y+.012;
        footprint=world.xz-pad.xz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec2 footprint;
      void main(){
        float a=1.-smoothstep(3.5,4.,length(footprint));
        if(a<=0.) discard;
        gl_FragColor=vec4(.012,.013,.021,.73*a);
      }`
  })
  function projectShadow(site) {
    if(site.shadow) scene.remove(site.shadow)
    const silhouette=site.model.clone()
    silhouette.traverse(child=>{
      if(child.isMesh){
        child.material=site.ink
        child.frustumCulled=false
      }
    })
    site.shadow=silhouette
    scene.add(silhouette)
  }
  function removeSite(site) {
    if(!site) return
    scene.remove(site.model,site.shadow)
    site.ink.dispose()
    if(site.trail!==untouched) site.trail.dispose()
  }
  // Site coordinates are metres along the compressed drive, never kilometres
  // remaining on the geographic route. Keep a clear lane beside the hardware.
  function anchor(stopOdometer,begin,approach) {
    grid.build(start,axis,angle,begin,stopOdometer,approach,sites[currentIndex][0])
    suspensionModel.reset(begin)
    const x=stopOdometer+7.9,z=-6.7
    destination={model:exhibit,trail:crewTrails(sites[currentIndex][0]),stop:stopOdometer,x,y:sample(x,z),z,ink:shadowInk.clone()}
    scene.add(exhibit)
    projectShadow(destination)
  }
  function positionSite(site,pad,travel,visible) {
    if(!site) {pad.value.set(999,999);return}
    const {model,shadow,ink,x,y,z}=site
    model.visible=shadow.visible=visible
    if(!visible) {pad.value.set(999,999);return}
    model.position.set(x-travel,y,z)
    shadow.position.copy(model.position)
    ink.uniforms.pad.value.copy(model.position)
    pad.value.set(model.position.x,z)
  }
  scene.add(dust.points)
  const sun = new T.DirectionalLight(0xfff6e3,3.6)
  sun.position.set(-.45,.65,-.65)
  const ground=terrain(maps,basis,travel,texture,shade,parked,departed,lighting,grid)
  scene.add(ground,ship,sun,new T.HemisphereLight(0xe5efff,0xab9986,1.55))
  const points = []
  for (let i=0;i<1400;i++) points.push(...new T.Vector3().randomDirection().multiplyScalar(9000))
  scene.add(new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points,3)),
    new T.PointsMaterial({color:0x9097a7,size:1,sizeAttenuation:false})))
  const basalt=new T.DodecahedronGeometry(1,1)
  const pointsRock=basalt.attributes.position
  for(let i=0;i<pointsRock.count;i++){
    const x=pointsRock.getX(i),y=pointsRock.getY(i),z=pointsRock.getZ(i)
    const r=1+.12*Math.sin(5*x+3*z)*Math.cos(7*y-2*x)
    pointsRock.setXYZ(i,x*r,y*r,z*r)
  }
  basalt.computeVertexNormals()
  const rocks = new T.InstancedMesh(basalt,new T.MeshStandardMaterial({color:0x625f5b,flatShading:true}),180)
  rocks.frustumCulled=false
  const pebble=new T.Object3D()
  const field=Array.from({length:180},()=>[Math.random()*56,(Math.random()-.5)*38,.045+Math.random()**4*.46])
  scene.add(rocks)
  let start,axis,angle,finish,currentIndex
  function route(from,to) {
    currentIndex=to
    const name=sites[to][0]
    // Keep the last reached stop through departure, including a manual
    // reroute. A fresh flight or warp starts a separate surface drive.
    const continuing=from?.isVector3 || from>=0
    const reached=destination && destination.stop<=travel.value+.001
    const retain=continuing ? (reached ? destination : previous) : null
    const keep=retain?.model===exhibits.get(name) ? null : retain
    if(previous!==keep) removeSite(previous)
    if(destination!==keep) removeSite(destination)
    previous=keep
    destination=null
    if(!exhibits.has(name)){
      const group=landingHardware(name)
      if(isApollo(name)) group.add(experiments(name))
      exhibits.set(name,group)
      // Keep the local reconstruction usable while the compressed model loads.
      import('./lander-assets.js').then(({upgrade})=>upgrade(group,name)).then(()=>{
        if(previous?.model===group) projectShadow(previous)
        if(destination?.model===group) { projectShadow(destination); refresh(group.userData.label) }
      }).catch(error=>console.warn('Using simplified model for '+name,error))
    }
    exhibit=exhibits.get(name)

    finish=direction(sites[to])
    // A fixed angular arc keeps polar approaches as long as equatorial ones.
    const east=new T.Vector3().crossVectors(new T.Vector3(0,1,0),finish).normalize()
    start=from?.isVector3 ? from : from<0
      ? finish.clone().multiplyScalar(Math.cos(1.05)).addScaledVector(east,-Math.sin(1.05))
      : direction(sites[from])
    angle=start.angleTo(finish)
    axis=new T.Vector3().crossVectors(start,finish).normalize()
    if(angle<1e-7) axis.crossVectors(finish,east).normalize()
    return angle*R
  }
  function draw(renderer,w,h,fraction,odometer,orbit,flight,dt,inspection) {
    const altitude=flight?.height ?? 0
    const extension=flight?.extension ?? 1
    const up=start.clone().applyAxisAngle(axis,angle*fraction)
    const along=new T.Vector3().crossVectors(axis,up)
    basis.setFromMatrix4(new T.Matrix4().makeBasis(along,up,axis.clone().negate()))
    // Maintain surface parallax through the flare and stop during hover.
    const groundMotion=flight ? (flight.progress-1)*(angle*R-22) : odometer
    const driveBlend=flight ? T.MathUtils.smoothstep(flight.t,12,17) : 1
    ground.material.uniforms.driveBlend.value=driveBlend
    travel.value=groundMotion
    const speed=dt>0 ? (odometer-state.x)/dt : 0
    if(flight) suspensionModel.reset(groundMotion)
    else suspensionModel.update(odometer,dt)
    const grains=dust.update(state,flight?0:speed,flight?0:dt)
    const blend=driveBlend
    ship.rotation.set((flight?.roll??0)+state.roll*blend,0,(flight?.pitch??0)+state.pitch*blend,'ZXY')
    ship.setThrust(flight)
    ship.position.y=1.595+altitude+state.y*blend
    ship.setDrive(extension,odometer,(x,z)=>blend*T.MathUtils.clamp(
      sample(x+groundMotion,z)-state.y-x*Math.sin(state.pitch)+z*Math.sin(state.roll),-.18,.24))
    shade.value=.79*Math.max(0,1-(altitude+state.air)/6)
    ground.material.uniforms.crew.value.set(destination.trail!==untouched ? 1 : 0,
      previous && previous.trail!==untouched && !inspection ? 1 : 0)
    ground.material.uniforms.currentEVA.value=destination.trail
    ground.material.uniforms.previousEVA.value=previous?.trail ?? untouched
    ground.material.uniforms.padHeight.value.set(destination.y,previous?.y ?? 0)
    positionSite(destination,parked,groundMotion,driveBlend>.98)
    positionSite(previous,departed,groundMotion,!inspection)
    rocks.visible=driveBlend>.98
    if(rocks.visible) {
      field.forEach(([seed,z,size],i)=>{
        const x=T.MathUtils.euclideanModulo(seed-groundMotion,56)-17
        const padDistance=Math.min(Math.hypot(x-parked.value.x,z-parked.value.y),
          Math.hypot(x-departed.value.x,z-departed.value.y))
        const r=size*T.MathUtils.smoothstep(padDistance,4,5)*T.MathUtils.smoothstep(Math.abs(z),2,3)*(1-T.MathUtils.smoothstep(Math.hypot(x,z),6,15))
        pebble.position.set(x,sample(x+groundMotion,z),z)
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
    const toStop=Math.min(Math.abs(destination.stop-odometer),
      previous ? Math.abs(previous.stop-odometer) : Infinity)
    const show=flight ? 0 : 1-T.MathUtils.smoothstep(toStop,0,19)
    const range=(16+4*high-2.6*landing+5*show)/Math.min(1,camera.aspect)
    const az=orbit+1.17-.7*sweep+.27*T.MathUtils.smoothstep(time,12,16)-.6*landing+.57*show
    const pitch=.18+.36*high+.19*landing
    const follow=ship.position.y-.55*state.air
    camera.position.set(-range*Math.cos(az)*Math.cos(pitch),follow+range*Math.sin(pitch),range*Math.sin(az)*Math.cos(pitch))
    camera.lookAt(2.25-.75*landing-1.05*high+1.75*show,follow+.66-.85*high,-2.6*show)
    ship.visible=!inspection
    if(inspection) {
      if(!exhibit.userData.bounds){
        const position=exhibit.position.clone()
        exhibit.position.set(0,0,0)
        exhibit.userData.bounds=new T.Box3().setFromObject(exhibit,true)
        exhibit.position.copy(position)
      }
      const bounds=exhibit.userData.bounds
      const target=bounds.getCenter(new T.Vector3()).add(exhibit.position)
      if(inspection.boots) target.fromArray(trailFocus).add(exhibit.position)
      const radius=inspection.boots ? .87 : bounds.getSize(new T.Vector3()).length()*.54
      const halfFov=Math.atan(Math.tan(camera.fov*Math.PI/360)*Math.min(1,camera.aspect))
      const distance=radius/Math.sin(halfFov)/inspection.zoom
      const {yaw,elevation}=inspection
      camera.position.setFromSphericalCoords(distance,Math.PI/2-elevation,yaw).add(target)
      camera.lookAt(target)
      camera.setViewOffset(w,h,0,h*.054,w,h)
      shade.value=0
    }
    renderer.render(scene,camera)
    if(inspection) camera.clearViewOffset()
    return [Math.asin(up.y)*180/Math.PI,Math.atan2(up.x,up.z)*180/Math.PI,state.air,grains]
  }
  function reset(x) {
    dust.clear()
    suspensionModel.reset(x)
  }
  return {route,anchor,draw,reset,jump:suspensionModel.jump,description:()=>exhibit.userData.label,position:()=>new T.Vector3().setFromMatrix3Column(basis,1)}
}
