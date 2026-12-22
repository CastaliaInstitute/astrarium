import {registerPaint} from './painted-projection.js?v=continuity1'
import * as T from './vendor/three.module.js'
import {channels} from './niagara-flow.js?v=9'

export async function loadNiagara(){
  const response=await fetch('./landscapes/terrain/9.i16')
  if(!response.ok)throw Error('Niagara elevation unavailable')
  const dem=new Int16Array(await response.arrayBuffer())
  if(dem.length!==513*513)throw Error('Incomplete Niagara elevation')
  return {dem}
}

// USGS 3DEP, 513 pixels over 0.026 degrees on both axes. East is +X,
// south +Z. All geometry including the camera uses the same metre scale.
export function createNiagara(art,{dem}){
  const {sin,cos,PI}=Math,unit=1/50,dx=4.127,dz=5.631
  const sample=(i,j)=>dem[j*513+i]*.01
  const basin=sample(225,274),upper=sample(240,342)
  const scene=new T.Scene(),focus=new T.Vector3(.7,.8,3.8)
  const ink=new T.Texture(art)
  ink.colorSpace=T.SRGBColorSpace;ink.needsUpdate=true
  const clock={value:0},quiet=matchMedia('(prefers-reduced-motion: reduce)')
  scene.background=new T.Color(0xcfbaa1)
  scene.fog=new T.FogExp2(0xa18d76,.062)
  function mesh(geo,mat){
    const obj=new T.Mesh(geo,mat)
    scene.add(obj)
    return obj
  }
  const terrain=new T.PlaneGeometry(1,1,256,256),pos=terrain.attributes.position
  const color=new T.Color(),colors=new Float32Array(pos.count*3)
  for(let j=0;j<=256;j++)for(let i=0;i<=256;i++){
    const k=j*257+i,x=i*2,z=j*2,h=sample(x,z)
    pos.setXYZ(k,(x-227)*dx*unit,(h-basin)*unit,(z-279)*dz*unit)
    const water=h<basin+1||Math.abs(h-upper)<.48
    color.set(water?0x213b36:h<upper-1?0x524932:h>upper+8?0x393821:0x48422a)
    color.multiplyScalar(.9+.12*sin(x*21+z*14)+.07*cos(x+z)).toArray(colors,k*3)
  }
  terrain.setAttribute('color',new T.BufferAttribute(colors,3))
  terrain.computeVertexNormals()
  mesh(terrain,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  scene.add(new T.HemisphereLight(0xfff3db,0x787272,1.65))
  const sun=new T.DirectionalLight(0xffdf9c,2.2)
  sun.position.set(-5,7,-3);scene.add(sun)
  const sky=new T.SphereGeometry(55,64,32),uv=sky.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,.5+.48*sin(2*PI*uv.getX(i)),.635+.34*Math.min(1,Math.max(0,uv.getY(i)*2-1)*3.4))
  mesh(sky,new T.MeshBasicMaterial({map:ink,side:T.BackSide,fog:false,toneMapped:false})).userData.skipPrintProjection=true
  // The upper bank carries a low, broken tree line above the river.
  const canopy=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),
    new T.MeshLambertMaterial({color:0x383321,flatShading:true}),240)
  const trunk=new T.Object3D()
  for(let i=0;i<240;i++){
    const x=i*.098-11.7,z=11.5+.4*sin(i*.25)+.2*cos(i*.87)
    const altitude=sample(Math.round(227+x/(unit*dx)),Math.round(279+z/(unit*dz)))
    trunk.position.set(x,(altitude-basin)*unit+.06,z)
    trunk.scale.set(.14+.08*sin(i),.12+.06*sin(i*.6)+.034*cos(i*2.4),.18)
    trunk.updateMatrix()
    canopy.setMatrixAt(i,trunk.matrix)
  }
  scene.add(canopy)
  const count=129,flow=channels(count),rows=flow.rows
  const lip=[]
  for(let i=0;i<count;i++){
    const a=(-62+167*i/(count-1))*PI/180,x=sin(a),z=cos(a)
    let r=60
    while(r<330 && sample(Math.round(227+x*r/dx),Math.round(279+z*r/dz))<upper-1)r++
    if(r===330)throw Error('Missing crest')
    lip.push({x,z,r})
  }
  const raw=lip.map(l=>l.r)
  for(let i=2;i<count-2;i++)lip[i].r=(raw[i-2]+2*raw[i-1]+3*raw[i]+2*raw[i+1]+raw[i+2])/9
  // Water cells in the DEM interpolate across the near-vertical brink.
  // Lower just the interpolated ramp underneath the falling sheet.
  for(let k=0;k<pos.count;k++){
    const x=pos.getX(k)/unit,z=pos.getZ(k)/unit
    const i=Math.round((Math.atan2(x,z)*180/PI+62)/167*(count-1))
    if(i>=0&&i<count&&Math.hypot(x,z)<lip[i].r+6)pos.setY(k,-.04)
  }
  terrain.computeVertexNormals()
  // A small deterministic noise tile breaks up the sheet into irregular,
  // advected filaments. Its red channel carries short waves, green carries mist.
  let seed=231
  const grain=new Uint8Array(256*256*4)
  for(let i=0;i<grain.length;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    grain[i]=seed>>>24
  }
  const noise=new T.DataTexture(grain,256,256)
  noise.minFilter=noise.magFilter=T.LinearFilter
  noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.needsUpdate=true
  const water=(kind,segments)=>{
    const geo=new T.PlaneGeometry(1,1,count-1,segments)
    const mat=new T.ShaderMaterial({
      side:T.DoubleSide,uniforms:{noiseMap:{value:noise},paint:{value:ink},seconds:clock},
      vertexShader:`
        #include <common>
        #include <logdepthbuf_pars_vertex>
        varying vec2 st;varying vec3 world;
        void main(){st=uv;world=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          #include <logdepthbuf_vertex>
        }`,
      fragmentShader:`
        #include <common>
        #include <logdepthbuf_pars_fragment>
        uniform sampler2D noiseMap,paint;uniform float seconds;varying vec2 st;varying vec3 world;
        void main(){
          #include <logdepthbuf_fragment>
          vec3 eye=normalize(cameraPosition-world);
          vec3 n=normalize(cross(dFdx(world),dFdy(world)));
          if(dot(n,eye)<0.)n=-n;
          float lane=texture2D(noiseMap,vec2(st.x*1.82,0.2)).r*2.-1.;
          vec2 p=world.xz;
          float turbulence=texture2D(noiseMap,p*.019+vec2(.0,seconds*.004)).g*2.-1.;
          float ripple=texture2D(noiseMap,p*vec2(.077,.164)+seconds*vec2(.002,.012)+turbulence*.003).r;
          n=normalize(n+vec3(.05*lane+.05*turbulence,0.,.08*ripple));
          vec3 ray=reflect(-eye,n);
          vec3 sky=texture2D(paint,vec2(.5+.46*ray.x,.68+.24*abs(ray.y))).rgb;
          float fresnel=.12+.58*pow(1.-max(0.,dot(eye,n)),3.);
          // Church's water is olive and warm gray under the cloud cover.
          // Draw its local pigment from the painting before adding reflection.
          vec3 pigment=texture2D(paint,vec2(.10+.76*st.x,.20+.24*st.y)).rgb;
          vec3 base=mix(pigment,sky,.12+.36*fresnel);
          ${kind==='pool'?`
            float spray=smoothstep(.59,.92,1.-st.y+.14*turbulence+.09*ripple);
            // Sample in pool coordinates. Polar UVs converge at the
            // basin centre and previously produced long radial streaks.
            vec2 poolUV=.5+.45*sin(p*vec2(1.8,1.25)+.12*turbulence+.065*ripple);
            vec3 poolInk=texture2D(paint,vec2(.58+.35*poolUV.x,.027+.18*poolUV.y)).rgb;
            base=mix(poolInk,vec3(.024,.082,.065),.36);
            base=mix(base,sky,.14+fresnel*.22)+.018*turbulence+.022*ripple;
            base=mix(base,vec3(.87,.88,.77),spray*.84);
          `:kind==='curtain'?`
            float t=1.-st.y;
            vec2 stream=vec2(st.x*1.5+.001*turbulence,t*.035-seconds*.0105);
            float streak=texture2D(noiseMap,stream).r*.62+texture2D(noiseMap,stream*vec2(2.3,1.8)).g*.38;
            vec3 sheetInk=texture2D(paint,vec2(.11+.65*st.x,.56-.193*t*t)).rgb;
            float foam=smoothstep(.38,1.32,t*t+.22*streak+.16*lane);
            float emerald=(1.-smoothstep(.16,.44,st.x+.028*lane))*(1.-smoothstep(.28,.89,t));
            sheetInk=mix(sheetInk,vec3(.008,.087,.063),emerald*(.90+.09*lane));
            base=mix(base,sheetInk,.88)+.046*streak*streak;
            base=mix(base,vec3(.94,.92,.81),foam*.62);
            float impact=smoothstep(.76,1.,t+.09*turbulence+.08*ripple);
            base=mix(base,vec3(.79,.80,.68),impact*.86);
          `:`
            float foam=smoothstep(.53,.98,ripple*.48+.12*lane+.24*turbulence+.19*(1.-st.y));
            base=mix(base,vec3(.85,.91,.82),foam*.66);
          `}
          gl_FragColor=vec4(base,1.);
          #include <colorspace_fragment>
        }`
    })
    const obj=mesh(geo,mat)
    obj.frustumCulled=false
    return geo.attributes.position
  }
  // The plume rises from the measured impact arc. A translucent
  // turbulent edge hides the hard boundary between sheet and pool.
  const plume=new T.PlaneGeometry(1,1,count-1,8)
  const plumePos=plume.attributes.position
  const veil=mesh(plume,new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,
    uniforms:{grainMap:{value:noise},seconds:clock},
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 v;
      void main(){
        v=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec2 v;uniform sampler2D grainMap;uniform float seconds;
      void main(){
        #include <logdepthbuf_fragment>
        float cloud=texture2D(grainMap,v*vec2(.29,.023)-vec2(.002,.004)*seconds).g;
        float curls=texture2D(grainMap,v*vec2(.75,.057)-vec2(-.001,.013)*seconds).r;
        float a=(1.-smoothstep(.15,.92,v.y+.23*cloud-.26*curls))*smoothstep(0.,.19,v.y);
        gl_FragColor=vec4(.82,.81,.69,a*(.47+.26*cloud));
        #include <colorspace_fragment>
      }`
  }))
  veil.frustumCulled=false
  const channel=water('rapids',rows-1),sheet=water('curtain',28)
  const pool=water('pool',32)
  for(let i=0;i<count;i++)for(let j=0;j<=32;j++){
    const {x,z,r}=lip[i],d=(r+1)*j/32
    pool.setXYZ(j*count+i,x*d*unit,.012,z*d*unit)
  }
  // Impact spray uses ballistic trajectories seeded along the wet lip.
  const sprayGeo=new T.BufferGeometry(),drops=new T.BufferAttribute(new Float32Array(1800*3),3)
  sprayGeo.setAttribute('position',drops)
  const spray=new T.Points(sprayGeo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
        #include <common>
        #include <logdepthbuf_pars_vertex>
        void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=clamp(85./max(.3,-p.z),2.,48.);
          #include <logdepthbuf_vertex>
        }`,
    fragmentShader:`
        #include <common>
        #include <logdepthbuf_pars_fragment>
        void main(){
          #include <logdepthbuf_fragment>
          float a=1.-smoothstep(.02,.50,length(gl_PointCoord-.5));gl_FragColor=vec4(.98,.97,.92,a*.067);}`
  }))
  spray.frustumCulled=false;scene.add(spray)
  function update(){
    for(let i=0;i<count;i++){
      const {x,z,r}=lip[i],end=(i+1)*rows-1
      for(let j=0;j<rows;j++){
        const d=r+(rows-1-j)*flow.dx
        const y=upper-basin+flow.h[i*rows+j]-.86
        channel.setXYZ(j*count+i,d*x*unit,y*unit,d*z*unit)
      }
      const speed=flow.q[end]/flow.h[end],height=upper-basin+flow.h[end]-.86
      for(let j=0;j<=8;j++){
        const v=j/8,d=r-speed*Math.sqrt(2*height/9.81)-17-11*v
        plumePos.setXYZ((8-j)*count+i,d*x*unit,v*(.38+.12*cos(i*.34+flow.time)),d*z*unit)
      }
      for(let j=0;j<=28;j++){
        const t=j/28,d=r-speed*Math.sqrt(2*height/9.81)*t
        sheet.setXYZ(j*count+i,x*d*unit,height*(1-t*t)*unit,z*d*unit)
      }
    }
    for(let k=0;k<drops.count;k++){
      const i=k%count,{x,z,r}=lip[i],end=(i+1)*rows-1
      const v=flow.q[end]/flow.h[end],age=(flow.time+k*.618)%2.6
      const d=r-v*3.3-age*(3+3*sin(k*37))
      drops.setXYZ(k,(x*d+5*sin(k))*unit,Math.max(0,age*(14+6*sin(k*91)-4.905*age))*unit,(z*d+4*cos(k))*unit)
    }
    plumePos.needsUpdate=channel.needsUpdate=sheet.needsUpdate=drops.needsUpdate=true
  }
  update()
  // A broken foreground shelf, placed below the curved lip. Seeded
  // facets pick up the warm highlights and deep shadows of the painting.
  const rock=new T.DodecahedronGeometry(1,0)
  const basalt=new T.MeshStandardMaterial({color:0x44392a,roughness:.98,flatShading:true})
  const shelf=new T.InstancedMesh(rock,basalt,23)
  const stone=new T.Object3D()
  for(let i=0;i<23;i++){
    const u=i/22
    stone.position.set(-1.66+1.25*u,-.04+.036*sin(73*i),1.08+.54*u+.13*sin(i*13))
    stone.rotation.set(.22*sin(i),i*.7,.21*cos(7*i))
    stone.scale.set(.17+.07*cos(i),.096+.055*cos(i*31),.21)
    stone.updateMatrix()
    shelf.setMatrixAt(i,stone.matrix)
  }
  scene.add(shelf)
  scene.userData.levelEntry=true
  const projection=registerPaint(scene,ink,1.25)
  let last=performance.now()
  function draw(camera,t,x,y){
    const now=performance.now()
    if(!quiet.matches){
      flow.advance((now-last)/1000)
      if(flow.time!==clock.value){clock.value=flow.time;update()}
    }
    last=now
    const a=-.52+t*t*(3-2*t)*.93+x*.7
    camera.position.set(sin(a)*1.85,1.39-.16*t+y, -.50+1.09*t)
    camera.lookAt(focus.x+.85*sin(a),.58-.23*t+.22*y,focus.z+2.4)
    camera.fov=58;camera.near=.018;camera.far=100;camera.updateProjectionMatrix()
  }
  function dispose(){
    canopy.dispose();shelf.dispose()
    scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
    ink.dispose();noise.dispose()
  }
  return {scene,focus,cascade:.62,reach:1.8,draw,dispose,...projection}
}
