import {registerPaint} from './painted-projection.js?v=10'
// Linear shallow-water continuity and momentum on a staggered 2D grid.
// One metre cells. The boundaries drive opposing swells toward the break.
export function swell(){
  const w=96,h=48,n=w*h,dt=1/60
  const level=new Float32Array(n),east=new Float32Array(n),south=new Float32Array(n)
  let time=0,remaining=0
  function step(){
    time+=dt
    for(let y=0;y<h;y++){
      const row=y*w
      level[row]=.75*Math.sin(2*time-y*.14)+.34*Math.sin(3.7*time+y*.23)
      level[row+w-1]=.52*Math.sin(2.6*time-y*.17)
      for(let x=0;x<w-1;x++){
        const k=row+x
        east[k]=.997*(east[k]-9.81*dt*(level[k+1]-level[k]))
        if(y<h-1)south[k]=.997*(south[k]-9.81*dt*(level[k+w]-level[k]))
      }
    }
    for(let y=0;y<h;y++)for(let x=1;x<w-1;x++){
      const k=y*w+x,div=east[k]-east[k-1]+south[k]-(y?south[k-w]:0)
      level[k]-=dt*(6-3*y/h)*div
    }
  }
  for(let i=0;i<420;i++)step()
  return {level,east,get time(){return time},advance(seconds){
    remaining+=Math.min(.2,seconds)
    while(remaining>=dt){step();remaining-=dt}
  }}
}

import * as T from './vendor/three.module.js'

// Coordinates in metres. The curl folds back over the trough and the camera
// follows the open channel. The distant cone and boats have their own depth.
export function kanagawa(art){
  const scene=new T.Scene(),ocean=swell(),quiet=matchMedia('(prefers-reduced-motion: reduce)')
  const {sin,cos,exp,PI}=Math,{clamp,lerp,smoothstep}=T.MathUtils
  const focus=new T.Vector3(1,4,-22),paper=new T.Texture(art)
  paper.colorSpace=T.SRGBColorSpace;paper.needsUpdate=true
  scene.background=new T.Color(0xf5e8c7)
  // The print spans sea and sky. Post-projection fog would split it at the horizon.
  function add(geo,mat,parent=scene){
    const obj=new T.Mesh(geo,mat)
    parent.add(obj);return obj
  }
  const flat=color=>new T.MeshBasicMaterial({color,side:T.DoubleSide,toneMapped:false})
  const sky=new T.SphereGeometry(330,48,24)
  add(sky,new T.ShaderMaterial({
    side:T.BackSide,
    vertexShader:`varying float altitude;
      void main(){altitude=position.y/330.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying float altitude;
      void main(){
        vec3 sky=mix(vec3(.50,.43,.33),vec3(.96,.88,.69),smoothstep(-.03,.18,altitude));
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
  }))
  const fuji=add(new T.ConeGeometry(34,19,68,14),flat(0x162d48))
  fuji.position.set(26,8,-148)
  const peak=fuji.geometry.attributes.position
  for(let i=0;i<peak.count;i++){
    const y=peak.getY(i),k=1-.20*sin(PI*(y+9.5)/19)
    peak.setXYZ(i,k*peak.getX(i),y,k*peak.getZ(i))
  }
  const snow=new T.ConeGeometry(16.5,10.1,72,12)
  const cap=snow.attributes.position
  for(let i=0;i<cap.count;i++){
    const a=Math.atan2(cap.getX(i),cap.getZ(i)),y=cap.getY(i)
    cap.setY(i,y-(1.1+sin(a*21)+.6*cos(a*41))*smoothstep(-y,2,5))
  }
  add(snow,flat(0xfff9df)).position.set(26,12.85,-148)
  const distanceSea=add(new T.PlaneGeometry(580,580),new T.ShaderMaterial({
    vertexShader:`varying vec2 sea;
      void main(){sea=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 sea;
      void main(){
        float stripe=sea.y*3.+sin(.42*sea.x+sea.y)+.6*sin(.97*sea.x+.71*sea.y);
        float sheen=smoothstep(.5,1.,sin(stripe))*(1.-smoothstep(.5,3.,fwidth(stripe)));
        vec3 color=mix(vec3(.03,.09,.17),vec3(.26,.43,.49),.27+.26*sin(.7*stripe)+.45*sheen);
        gl_FragColor=vec4(mix(color,vec3(.5,.43,.33),smoothstep(55.,200.,length(sea))),1.);
        #include <colorspace_fragment>
      }`
  }))
  distanceSea.rotation.x=-PI/2
  distanceSea.position.y=-2
  const nx=128,nz=84
  const sheet=new T.PlaneGeometry(1,1,nx,nz),pos=sheet.attributes.position
  const material=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{ink:{value:paper},clock:{value:0}},
    vertexShader:`varying vec3 p; varying vec2 st;
      void main(){p=position;st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform sampler2D ink;uniform float clock;varying vec3 p;varying vec2 st;
      void main(){
        vec3 n=normalize(cross(dFdx(p),dFdy(p)));
        float f=st.x+.009*sin(p.z*.48+clock)+.004*sin(3.*p.z+st.x*18.);
        float line=sin(264.*f-clock*1.1)+.47*sin(523.*f+clock*.62);
        float curl=sin(2.4*p.z+clock+1.3*sin(83.*f-clock));
        float foam=smoothstep(9.4,10.2,p.y+.55*line+.52*curl)
          +smoothstep(1.18,1.47,line)*.36;
        vec3 blue=texture2D(ink,vec2(.31+.062*sin(f*12.),.707+.055*sin(1.7*p.z+f*20.))).rgb;
        vec3 col=mix(vec3(.006,.035,.113),vec3(.16,.46,.55),.18+.54*abs(n.y)+.14*line);
        col=mix(col,blue,.24);
        col=mix(col,vec3(.98,.94,.77),clamp(foam,0.,1.));
        gl_FragColor=vec4(mix(col,vec3(.29,.41,.50),smoothstep(34.,84.,-p.z)),1.);
        #include <colorspace_fragment>
      }`
  })
  add(sheet,material).frustumCulled=false
  // Cross-section through the breaking wave, in order along the water skin.
  const path=new T.CatmullRomCurve3([[-58,0],[-29,.5],[-18,4],[-13,9],[-8,12],[-3.5,11.4],[-1.6,9.1],[-4.7,10],[-7.7,8.6],[-8,5.3],[-6,2.1],[0,.5],[9,.8],[18,2.8],[30,1],[58,.4]].map(([x,y])=>new T.Vector3(x,y,0)))
  const profile=path.getPoints(nx)
  const boats=[]
  for(const [x,z] of [[6,3],[-3,-16],[10,-33]]){
    const boat=new T.Group()
    scene.add(boat);boats.push(boat);boat.position.set(x,0,z)
    const hull=new T.SphereGeometry(1,24,10,0,2*PI,PI/2,PI/2)
    const points=hull.attributes.position
    for(let i=0;i<points.count;i++)points.setY(i,points.getY(i)+.72*points.getZ(i)**4)
    const body=add(hull,flat(0xbc824a),boat);body.scale.set(.89,.95,5.6)
    for(const side of [-1,1]){
      const rail=add(new T.BoxGeometry(.09,.17,8.6),flat(0xf8d79c),boat)
      rail.position.set(side*.7,.05,0)
      for(let j=0;j<6;j++){
        const crew=add(new T.SphereGeometry(.29,7,5),flat(0x183556),boat)
        crew.position.set(side*.36,.14,j*1.16-3);crew.scale.z=1.5
      }
    }
  }
  const index=(u,v)=>Math.round(u*95)+96*Math.round(v*47)
  function deform(){
    const t=ocean.time
    material.uniforms.clock.value=t
    for(let j=0;j<=nz;j++){
      const v=j/nz,z=26-104*v
      const crest=exp(-((z+9)**2)/400)
      for(let i=0;i<=nx;i++){
        const u=i/nx,k=index(u,v),a=profile[i]
        const weight=1-smoothstep(Math.abs(a.x),34,57)
        const x=lerp(-58+116*u,a.x,crest)+ocean.east[k]*weight*.26
        const y=.25+weight*(a.y*crest+.43*ocean.level[k]+.32*sin(.46*x+t+z*.13))
        pos.setXYZ(j*(nx+1)+i,x,y,z)
      }
    }
    pos.needsUpdate=true
    for(const boat of boats){
      const x=boat.position.x,z=boat.position.z,k=index(.68+x*.005,(26-z)/104)
      boat.position.y=1.12+.42*ocean.level[k]+.29*sin(.46*x+t+z*.13)
      boat.rotation.set(.06*sin(t+z),.14,.08*ocean.east[k])
    }

  }
  deform()
  const projection=registerPaint(scene,paper,14)
  let last=performance.now()
  function constrain(p){p.x=clamp(p.x,-3,24);p.y=clamp(p.y,3.4,22);p.z=clamp(p.z,-55,23)}
  function draw(camera,t,x,y){
    const now=performance.now()
    if(!quiet.matches){ocean.advance((now-last)/1000);deform()}
    last=now
    const u=smoothstep(t,0,1)
    camera.position.set(2.2-3.9*sin(PI*u),5.3+2.1*cos(PI*2*u)+y*1.4,18-u*51)
    constrain(camera.position)
    camera.lookAt(-2+sin(x)*10+u*6,6.5+y*3,camera.position.z-17)
    camera.fov=57;camera.near=.035;camera.far=420;camera.updateProjectionMatrix()
  }
  function dispose(){
    scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
    paper.dispose()
  }
  return {scene,draw,focus,reach:6,...projection,constrain,dispose}
}
