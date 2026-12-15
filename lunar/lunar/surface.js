import {orbitalImagery} from './orbital-imagery.js'
import {equipment} from './locations.js'
import {crewTrails,untouched,isApollo,experiments,trailFocus} from './apollo-trails.js'
import {regolith,suspension,ejecta} from './regolith.js?v=416'
import {landingHardware} from './hardware.js'
import * as T from '../vendor/three.module.js'
import {createLunarRover} from '../models/lunar-rover.js?v=417'

import {R,direction,routeGeometry,offset,separation} from './navigation.js?v=417'

// Concentric rings concentrate vertices under the vehicle and reach past the limb.
// Local +X follows the great circle, +Y is the radius and +Z is cross-track.
function terrain(maps, basis, travel, shade, parked, departed, grid, photos) {
  const vertices = [], indices = []
  const sectors = 256, rings = 328
  for (let i=0;i<=rings;i++) {
    const angle = i<=96 ? i*.25/R : 24/R*Math.pow(1.87*R/24,(i-96)/(rings-96))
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
    uniforms:{...photos.uniforms,...grid.shader,crew:{value:new T.Vector2()},currentEVA:{value:untouched},
      previousEVA:{value:untouched},basis:{value:basis},travel,soil:{value:maps.soil},
      shade,parked,departed,albedo:{value:maps.map},heightMap:{value:maps.displacementMap},slopes:{value:maps.normalMap}},
    vertexShader:`
      uniform mat3 basis;
      uniform sampler2D heightMap,relief;
      uniform vec3 localEast,localSouth,localUp;
      uniform float datum,nativeSize,gridEnabled;
      varying vec3 local,radial;
      varying vec2 grade;
      varying float surveyWeight;
      void main(){
        const float R=1737400.;
        radial=basis*position;
        vec2 coords=vec2(.5+atan(radial.x,radial.z)/6.2831853,.5+asin(clamp(radial.y,-1.,1.))/3.14159265);
        float elevation=22000.*(texture2D(heightMap,coords).r-.5)-datum;
        vec2 uv=vec2(dot(radial,localEast),dot(radial,localSouth))*R/max(.5,dot(radial,localUp));
        surveyWeight=gridEnabled*(1.-smoothstep(10000.,15400.,max(abs(uv.x),abs(uv.y))));
        vec2 tc=((uv/32000.+.5)*nativeSize+.5)/512.;
        vec2 stepUV=vec2(.5/512.,0.);
        vec2 gradient=vec2(texture2D(relief,tc+stepUV).r-texture2D(relief,tc-stepUV).r,
                           texture2D(relief,tc+stepUV.yx).r-texture2D(relief,tc-stepUV.yx).r)*nativeSize/32000.;
        vec3 slope=gradient.x*localEast+gradient.y*localSouth;
        grade=vec2(dot(slope,basis[0]),dot(slope,basis[2]));
        elevation=mix(elevation,texture2D(relief,tc).r,surveyWeight);
        // Stable form of R*(cos(theta)-1) at metre-scale distances.
        float sag=-R*dot(position.xz,position.xz)/(1.+position.y);
        local=vec3(position.x*R,sag+position.y*elevation,position.z*R);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(local,1.);
      }`,
    fragmentShader:`
      uniform sampler2D albedo, slopes, soil;
      uniform sampler2D regional,narrow,wide;
      uniform vec4 regionalRect,narrowRect,wideRect;
      vec2 tileUV(vec2 ll,vec4 rect){
        vec2 delta=ll*rect.z-rect.xy;
        if(delta.x>rect.z) delta.x-=2.*rect.z;
        if(delta.x< -rect.z) delta.x+=2.*rect.z;
        return delta/max(rect.w,1.);
      }
      float border(vec2 at){
        vec2 edge=abs(at-.5);
        return 1.-smoothstep(.34,.495,max(edge.x,edge.y));
      }
      float photo(sampler2D layer,vec4 rect,vec2 ll){
        if(rect.w==0.) return 0.;
        vec2 at=tileUV(ll,rect);
        return (texture2D(layer,at).r-128./255.)*border(at);
      }
      uniform sampler2D currentEVA,previousEVA;
      uniform vec2 crew;
      uniform float shade;
      uniform vec2 parked, departed;
      uniform mat3 basis;
      uniform float travel;
      varying vec3 local, radial;
      varying vec2 grade;
      varying float surveyWeight;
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
        vec3 slope=texture2D(slopes,uv).xyz*2.-1.;
        vec3 normal=normalize(mat3(e,cross(n,e),n)*slope);
        vec3 sun=basis*normalize(vec3(-.45,.65,-.65));
        float light=max(0.,dot(normal,sun))*smoothstep(-.04,.04,dot(n,sun));
        vec2 q=local.xz+vec2(travel,0.);
        float detail=1.-smoothstep(60.,480.,length(local.xz));
        vec2 localGrade=grade;
        // Repeat at incommensurate scales and rotate the second sample.
        // Mipmaps suppress grain shimmer at grazing angles and in flight.
        mat2 twist=mat2(.8,.6,-.6,.8);
        vec3 coarse=texture2D(soil,q/21.7).rgb;
        vec3 grit=texture2D(soil,twist*q/6.3).rgb;
        vec3 grains=texture2D(soil,q/1.71).rgb;

        localGrade+=((coarse.rg-.5)*.73+transpose(twist)*(grit.rg-.5)*.61+(grains.rg-.5)*.46)*2.5;
        vec3 imprint=vec3(0.);
        vec2 scuff=(grains.rg+grit.rg-1.)*.024;
        if(crew.x>0.) imprint+=impression(currentEVA,local.xz-parked+scuff);
        if(crew.y>0.) imprint+=impression(previousEVA,local.xz-departed+scuff);
        imprint*=clamp(.94+1.4*(grains.b-.55),.54,1.1);
        localGrade=localGrade*(1.-.65*smoothstep(.035,.16,abs(imprint.z)))+1.22*imprint.xy;
        vec3 surfaceNormal=normalize(vec3(-localGrade.x,1.,-localGrade.y));
        float rimLight=max(0.,dot(surfaceNormal,normalize(vec3(-.45,.65,-.65))));
        light=mix(light,rimLight,surveyWeight);
        vec3 base=texture2D(albedo,uv).rgb;
        vec2 ll=vec2(2.*uv.x,1.-uv.y);
        float regionalDetail=photo(regional,regionalRect,ll);
        float fineDetail=photo(narrow,narrowRect,ll);
        float orbital=0.;
        if(wideRect.w>0.){
          vec2 at=tileUV(ll,wideRect);
          vec4 wac=texture2D(wide,at);
          vec4 mean=texture2D(wide,at,3.5);
          orbital=clamp((wac.r-mean.r)/max(.15,mean.r),-.65,.8)*border(at)*smoothstep(.94,1.,mean.a);
        }
        float rangeToEye=distance(cameraPosition,local);
        // Preserve fine regolith shading below the orbital pixel scale.
        // Anchor it to the site grid and fade by pixel footprint in flight.
        vec2 st=q/284.;
        vec2 mineral=texture2D(soil,st).rg+texture2D(soil,twist*st*.53).rg-1.;
        float grain=dot(mineral,vec2(.95,1.28))*surveyWeight*
          (1.-smoothstep(1800.,7500.,rangeToEye));
        float contrast=orbital*1.35+regionalDetail*2.85+fineDetail*2.25+grain;
        base*=clamp(1.+contrast*smoothstep(10.,85.,rangeToEye),.22,2.2);
        float dust=clamp(1.+dot(vec3(.8,.66,.48),vec3(coarse.b,grit.b,grains.b)-.55),.28,1.53);
        float lateral=abs(q.y)-1.42;
        float tracks=(1.-smoothstep(.15,.23,abs(lateral)))*step(local.x,0.)*smoothstep(0.,1.,q.x);
        float tread=1.-smoothstep(.06,.22,fwidth(q.x));
        float grooves=cos(28.*(q.x-.48*abs(lateral)));
        float soilTone=dust*clamp(1.+imprint.z*2.18,.23,1.45)*(1.-tracks*(.23+.18*tread*grooves));
        vec3 c=base*(mix(.085,.064,detail)+1.65*light)*mix(1.,soilTone,detail);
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
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(48,1,.08,4500000)
  scene.background = new T.Color(0x010205)
  const basis = new T.Matrix3(), travel = {value:0}
  const ship = createLunarRover()
  const grid=regolith(maps.survey)
  const {sample}=grid
  const suspensionModel=suspension(sample), dust=ejecta(sample)
  const {state}=suspensionModel
  const shade={value:0},parked={value:new T.Vector2(999,999)},departed={value:new T.Vector2(999,999)}
  const exhibits=new Map()
  let landingRun=false
  let exhibit, destination, previous, arrivalNeighbour
  // Project the equipment shadow onto the local tangent plane.
  // Reuse the loaded geometry and one flat material, with no shadow-map pass.
  const shadowInk=new T.ShaderMaterial({
    transparent:true, side:T.DoubleSide, forceSinglePass:true, depthFunc:T.LessDepth,
    uniforms:{gradient:{value:new T.Vector2()},pad:{value:new T.Vector3()}},
    vertexShader:`
      uniform vec3 pad;
      uniform vec2 gradient;
      varying vec2 footprint;
      void main(){
        vec3 world=(modelMatrix*vec4(position,1.)).xyz;
        world.xz+=vec2(.45/.65,1.)*(world.y-pad.y);
        world.y=pad.y+.016+dot(gradient,world.xz-pad.xz);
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
    scene.remove(site.model,site.shadow,site.gear)
    site.ink.dispose()
    if(site.trail!==untouched) site.trail.dispose()
  }
  function siteModel(index) {
    const name=sites[index][0]
    if(!exhibits.has(name)){
      const group=landingHardware(name)

      exhibits.set(name,group)
      import('./lander-assets.js').then(({upgrade})=>upgrade(group,name)).then(()=>{
        for(const site of [destination,previous]) if(site?.model===group) {
          placeEquipment(site)
          projectShadow(site)
        }
        if(exhibit===group) refresh(group.userData.label)
      }).catch(error=>console.warn('Using simplified model for '+name,error))
    }
    return exhibits.get(name)
  }
  function anchor(index) {
    const model=siteModel(index)
    const site={index,model,trail:crewTrails(sites[index][0]),ink:shadowInk.clone()}
    model.visible=false
    site.gear=new T.Group()
    if(isApollo(sites[index][0])) site.gear.add(experiments(sites[index][0]))
    scene.add(model,site.gear)
    placeEquipment(site)
    projectShadow(site)
    return site
  }
  function positionSite(site,pad,travel,visible) {
    if(!site) {pad.value.set(99999,99999);return}
    const {model,shadow,ink,index}=site
    const [x,z]=offset(direction(sites[index]),gridOrigin,leg.axis)
    site.gear.visible=visible
    if(visible) site.gear.traverse(item=>{
      if(!item.userData.point) return
      const [a,b]=offset(item.userData.point,gridOrigin,leg.axis)
      const range=Math.hypot(a-travel,b)
      item.visible=range<3000
      if(item.visible) item.position.set(a-travel,sample(a,b)-range*range/(2*R),b)
    })
    model.visible=shadow.visible=visible && Math.hypot(x-travel,z)<3000
    if(!model.visible) {pad.value.set(99999,99999);return}
    const y=sample(x,z)
    const dx=(sample(x+2,z)-sample(x-2,z))/4
    const dz=(sample(x,z+2)-sample(x,z-2))/4
    model.position.set(x-travel,y-(x-travel)**2/(2*R)-z*z/(2*R),z)
    model.rotation.set(-Math.atan(dz),0,Math.atan(dx))
    shadow.position.copy(model.position)
    shadow.quaternion.copy(model.quaternion)
    ink.uniforms.gradient.value.set(dx,dz)
    ink.uniforms.pad.value.copy(model.position)
    pad.value.set(model.position.x,z)
  }
  scene.add(dust.points)
  const sun = new T.DirectionalLight(0xfff6e3,3.6)
  sun.position.set(-.45,.65,-.65)
  const photos=orbitalImagery(()=>refresh(exhibit.userData.label))
  const ground=terrain(maps,basis,travel,shade,parked,departed,grid,photos)
  scene.add(ground,ship,sun,new T.HemisphereLight(0xe5efff,0xab9986,1.55))
  const points = []
  for (let i=0;i<1400;i++) points.push(...new T.Vector3().randomDirection().multiplyScalar(4100000))
  const stars=new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(points,3)),
    new T.PointsMaterial({color:0x9097a7,size:1,sizeAttenuation:false}))
  stars.material.depthWrite=false
  stars.renderOrder=-10
  scene.add(stars)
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
  let leg,gridOrigin,activeIndex,local=false,currentIndex,airHeight=0
  function placeEquipment(site) {
    const carrier=site.model.getObjectByName('Companion rover')
    const locations=equipment[sites[site.index][0]] || {}
    if(carrier && locations.rover) {
      // Keep the original container available to the asynchronous GLB loader.
      const rover=carrier.clone()
      rover.name='rover'
      rover.visible=true
      site.gear.getObjectByName('rover')?.removeFromParent()
      site.gear.add(rover)
    }
    for(const [key,coord] of Object.entries(locations)){
      const item=site.gear.getObjectByName(key)
      if(item) item.userData.point=direction([0,0,...coord])
    }
  }
  function setGrid(index){
    activeIndex=index
    photos.select(index)
    gridOrigin=direction(sites[index])
    grid.build(gridOrigin,leg.axis,sites[index][0])
  }
  function route(from,to){
    removeSite(previous)
    removeSite(destination)
    landingRun=false
    currentIndex=to
    leg=routeGeometry(from,sites[to])
    const near=sites.map((site,index)=>({index,d:separation(direction(site),leg.start)}))
      .filter(p=>p.index!==to).sort((a,b)=>a.d-b.d)[0]
    const neighbour=sites.map((site,index)=>({index,d:separation(direction(site),leg.end)}))
      .filter(p=>p.index!==to).sort((a,b)=>a.d-b.d)[0]
    arrivalNeighbour=neighbour.d<3000?neighbour.index:null
    const adjacent=near.d<3000 ? near : neighbour
    setGrid(to)
    destination=anchor(to)
    previous=adjacent.d<3000 ? anchor(adjacent.index) : null
    exhibit=destination.model
    dust.clear()
    local=false
    return leg.length
  }
  function elevation(distance){
    const p=leg.point(distance)
    const index=leg.length-distance<15000?currentIndex:
      previous && separation(p,direction(sites[previous.index]))<14500?previous.index:-1
    const patch=maps.survey.patches.find(item=>item.name===sites[index]?.[0])
    return maps.survey.height(p.x,p.y,p.z,patch?[patch]:[])
  }
  function draw(renderer,w,h,distance,orbit,flight,dt,inspection) {
    const altitude=flight?.height ?? 0
    airHeight=altitude
    const extension=flight?.extension ?? 1
    const up=leg.point(distance)
    photos.update(leg.point(distance+2.9*altitude),altitude>160000?0:altitude)
    const along=new T.Vector3().crossVectors(leg.axis,up)
    basis.setFromMatrix4(new T.Matrix4().makeBasis(along,up,leg.axis.clone().negate()))
    const remaining=leg.length-distance
    if(remaining<15000 && arrivalNeighbour!==null && previous?.index!==arrivalNeighbour){
      removeSite(previous)
      previous=anchor(arrivalNeighbour)
    }
    const nearby=remaining<15000 ? currentIndex :
      previous && separation(up,direction(sites[previous.index]))<14500 ? previous.index : -1
    if(nearby>=0 && activeIndex!==nearby) setGrid(nearby)
    grid.shader.gridEnabled.value=Number(nearby>=0)
    const groundMotion=nearby===currentIndex ? -remaining : offset(up,gridOrigin,leg.axis)[0]
    travel.value=groundMotion
    const speed=dt>0 ? (groundMotion-state.x)/dt : 0
    if(flight || !local) suspensionModel.reset(groundMotion)
    else suspensionModel.update(groundMotion,dt)
    local=!flight
    const grains=dust.update(state,flight?0:speed,flight?0:dt)
    const odometer=distance
    const deep=T.MathUtils.smoothstep(Math.log1p(altitude),Math.log(60000),Math.log(1800000))
    const tilt=deep*Math.PI/2
    ship.rotation.set((flight?.roll??0)+(flight?0:state.roll),0,(flight?.pitch??0)+(flight?0:state.pitch)-tilt,'ZXY')
    ship.setThrust(deep?{...flight,vector:flight.vector+tilt}:flight)
    const groundLevel=nearby>=0 ? state.y : maps.survey.height(up.x,up.y,up.z,[])-grid.shader.datum.value
    ship.position.y=1.595+(flight?flight.elevation-grid.shader.datum.value:groundLevel)
    ship.setDrive(extension,odometer,(x,z)=>flight?0:T.MathUtils.clamp(
      sample(x+groundMotion,z)-state.y-x*Math.sin(state.pitch)+z*Math.sin(state.roll),-.18,.24))
    shade.value=.79*Math.max(0,1-(altitude+state.air)/6)
    ground.material.uniforms.crew.value.set(destination.trail!==untouched ? 1 : 0,
      previous && previous.trail!==untouched && !inspection ? 1 : 0)
    ground.material.uniforms.currentEVA.value=destination.trail
    ground.material.uniforms.previousEVA.value=previous?.trail ?? untouched
    positionSite(destination,parked,groundMotion,nearby===currentIndex)
    positionSite(previous,departed,groundMotion,nearby>=0 && !inspection)
    rocks.visible=altitude<50 && nearby>=0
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
    camera.near=.08+deep*3
    camera.far=Math.max(4500000,altitude+4000000)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    const high=T.MathUtils.smoothstep(Math.log1p(altitude),2,11)
    const landing=1-T.MathUtils.smoothstep(altitude,0,30)
    const follow=ship.position.y-.55*state.air
    const approach=1-T.MathUtils.smoothstep(remaining,250,600)
    const close=1-T.MathUtils.smoothstep(remaining,12,65)
    const az=orbit+T.MathUtils.lerp(1.44-.6*landing,.14+.51*close,approach)
    const pitch=T.MathUtils.lerp(.18+.5*high+.19*landing,.14+.23*close,approach)
    const back=new T.Vector3(-Math.cos(az)*Math.cos(pitch),Math.sin(pitch),Math.sin(az)*Math.cos(pitch))
    const focus=new T.Vector3(2.25-.75*landing-1.05*high,follow+.66-2.5*high,0)
    let range=(16+4*high-2.6*landing)/Math.min(1,camera.aspect)
    ship.visible=!inspection
    if(inspection || (!flight && approach>0)) {
      if(!exhibit.userData.bounds){
        const position=exhibit.position.clone()
        exhibit.position.set(0,0,0)
        const bounds=new T.Box3()
        exhibit.updateMatrixWorld(true)
        for(const child of exhibit.children) if(child.visible) bounds.expandByObject(child,true)
        exhibit.userData.bounds=bounds
        exhibit.position.copy(position)
      }
      const bounds=exhibit.userData.bounds
      const target=bounds.getCenter(new T.Vector3()).add(exhibit.position)
      if(!inspection){
        // Fit both subjects to the narrower viewport axis with room for the HUD.
        const rover=new T.Vector3(0,follow+1.4,0)
        const aim=rover.clone().lerp(target,.12+.35*close)
        const right=new T.Vector3(back.z,0,-back.x).normalize()
        const vertical=new T.Vector3().crossVectors(back,right)
        const tan=Math.tan(camera.fov*Math.PI/360)
        let fit=0
        for(const [center,radius] of [[rover,3.9],[target,bounds.getSize(new T.Vector3()).length()*.51]]){
          const v=center.clone().sub(aim)
          for(const [axis,k] of [[right,tan*camera.aspect*.88],[vertical,tan*.62]]){
            fit=Math.max(fit,v.dot(back)+(Math.abs(v.dot(axis))+radius*Math.hypot(1,k))/k)
          }
        }
        focus.lerp(aim,approach)
        range=T.MathUtils.lerp(range,fit,approach)
      }
    }
    // Swing around the hull before gear deployment, then blend directly
    // from this same angle into the parked view as the rover rolls forward.
    if(flight) landingRun=true
    const side=flight?flight.landingView:landingRun?1:0
    const lock=flight?1:T.MathUtils.smoothstep(remaining,49,67)
    if(lock>0){
      const yaw=.81*side
      const aft=new T.Vector3(-Math.cos(yaw),.32-.22*side,Math.sin(yaw)).normalize().applyQuaternion(ship.quaternion)
      const nose=new T.Vector3(1.2-1.62*side,.22-.29*side,0).applyQuaternion(ship.quaternion).add(ship.position)
      focus.lerp(nose,lock)
      back.lerp(aft,lock).normalize()
      range=T.MathUtils.lerp(range,(17-.5*side)/Math.min(1,(1.6-.2*side)*camera.aspect),lock)
    }
    camera.position.copy(focus).addScaledVector(back,range)
    // Rotate the chase view through nadir without a pole flip.
    if(deep){
      range*=1+.15*deep
      const down=T.MathUtils.lerp(Math.atan(.32),.14,deep)
      const boom=new T.Vector3(-Math.cos(down),Math.sin(down),0).applyQuaternion(ship.quaternion)
      const vertical=new T.Vector3(Math.sin(down),Math.cos(down),0).applyQuaternion(ship.quaternion)
      focus.addScaledVector(vertical,deep*range*.135)
      camera.position.copy(focus).addScaledVector(boom,range)
      camera.up.copy(vertical)
    }else camera.up.set(0,1,0)
    stars.position.copy(camera.position)
    camera.lookAt(focus)
    if(inspection) {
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
  return {route,draw,reset,elevation,jump:suspensionModel.jump,altitude:()=>airHeight,
    description:()=>exhibit.userData.label,position:()=>new T.Vector3().setFromMatrix3Column(basis,1)}
}
