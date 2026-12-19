import {pigmentWeight} from './painted-projection.js?v=10';
import * as THREE from './vendor/three.module.js';

const {clamp,lerp,smoothstep}=THREE.MathUtils;
// Grid side, elevation datum, vertical range, rendered height, opening lens
// offset, sky crop, and samples of lowland, hillside and summit brushwork.
// Coordinates for samples use the original reproduction, top to bottom.
const ranges={
  6:[513,60,3690,6.3,.51,.29,[.09,.84,.37,.94],[.59,.57,.89,.74],[.74,.32,.797,.43]],
  8:[385,2657,3604,5.4,-.61,.12,[.25,.58,.47,.7],[.38,.28,.62,.45],[.125,.228,.21,.27]],
  1:[385,8,1130,4,.45,.14,[.35,.69,.66,.88],[.52,.4,.69,.62],[.21,.21,.39,.29]],
  7:[769,30.6,258,258*32/6800,.18,.41,[.58,.67,.75,.75],[.3,.62,.4,.77],[.58,.56,.81,.62]],
  12:[385,4,134,1.75,.04,.28,[.14,.54,.51,.68],[.37,.74,.72,.87],[.02,.38,.27,.46]]
};
export const hasMountain=id=>Object.hasOwn(ranges,id);

export async function loadMountain(id,loadImage){
  const [response,sky]=await Promise.all([
    fetch('./landscapes/terrain/'+(id===7?'oxbow':id)+'.i16'),
    id===6||id===1?loadImage('./landscapes/horizons/'+id+'.webp').catch(()=>null):null
  ]);
  if(!response.ok)throw Error('Elevation unavailable');
  const samples=new Int16Array(await response.arrayBuffer());
  if(samples.length!==ranges[id][0]**2)throw Error('Incomplete elevation grid');
  return {samples,sky};
}

export function createMountain(art,id,{samples,sky}) {
  const [n,datum,range,height,offset,skyCrop,...patches]=ranges[id];
  const peak=id===6||id===8;
  const ratio=art.width/art.height;
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x080a11);
  const geometry=new THREE.PlaneGeometry(32,32,n-1,n-1);
  geometry.rotateX(-Math.PI/2);
  const {position}=geometry.attributes;
  for(let i=0;i<samples.length;i++){
    // Reject below-sea-level voids in inland river data.
    const meters=Math.max(datum,samples[i]/(id===7?100:1));
    position.setY(i,(meters-datum)/range*height);
  }
  geometry.computeVertexNormals();
  // The camera and the ship query the same two triangles as the GPU.
  function ground(x,z){
    const u=clamp((x/32+.5)*(n-1),0,n-1.00001);
    const v=clamp((z/32+.5)*(n-1),0,n-1.00001);
    const a=Math.floor(u), b=Math.floor(v), k=b*n+a, f=u-a, g=v-b;
    const left=position.getY(k+n), right=position.getY(k+1);
    return f+g<1 ? position.getY(k)*(1-f-g)+right*f+left*g :
      position.getY(k+n+1)*(f+g-1)+left*(1-f)+right*(1-g);
  }
  const texture=image=>{
    const map=new THREE.Texture(image);
    map.colorSpace=THREE.SRGBColorSpace;
    map.needsUpdate=true;
    return map;
  };
  const source=texture(art), horizon=sky?texture(sky):source;
  const falls=id===8?andesCascade(scene,position,source):null;
  if(falls)geometry.computeVertexNormals();
  const start=new THREE.Vector3(0,peak?height*.43:height*1.25,13);
  const focus=new THREE.Vector3(0,peak?height*.58:height*.23,0);
  const original=new THREE.PerspectiveCamera(48,ratio,.025,160);
  original.position.copy(start);
  original.lookAt(focus);
  original.updateMatrixWorld();
  original.projectionMatrix.elements[8]=-offset;
  const projection=new THREE.Matrix4().multiplyMatrices(original.projectionMatrix,original.matrixWorldInverse);
  const paintEye=start.clone();
  const uniforms={
    source:{value:source},horizon:{value:horizon},opening:{value:projection},
    printRange:{value:3.6},paintEye:{value:paintEye},maxHeight:{value:height},skyCrop:{value:sky?1:skyCrop},
    samples:{value:patches.map(rect=>new THREE.Vector4(...rect))}
  };
  const vertexShader=`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    varying vec3 world;
    varying vec3 slope;
    void main(){
      world=(modelMatrix*vec4(position,1.)).xyz;
      slope=normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      #include <logdepthbuf_vertex>
    }`;
  const fragmentShader=`
    #include <common>
    #include <logdepthbuf_pars_fragment>
    uniform sampler2D source,horizon;
    uniform mat4 opening;
    uniform float maxHeight,skyCrop;
    uniform vec3 paintEye;
    ${pigmentWeight}
    uniform vec4 samples[3];
    varying vec3 world,slope;
    float hash(vec2 v) {
      vec3 p=fract(vec3(v.xyx)*.1031);
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float noise(vec2 p) {
      vec2 i=floor(p),f=smoothstep(vec2(0.),vec2(1.),fract(p));
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                 mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    vec3 swatch(vec4 rect,vec2 p){
      vec2 uv=mix(rect.xy,rect.zw,abs(fract(p*.5)*2.-1.));
      return texture2D(source,vec2(uv.x,1.-uv.y)).rgb;
    }
    vec3 skyColor(vec3 ray) {
      float a=asin(clamp(ray.y,-1.,1.));
      float u=.06+.94*fract(.5+atan(ray.x,-ray.z)/6.2831853);
      float v=clamp(.12+a*1.18,.055,.998);
      vec2 st=vec2(u,1.-skyCrop*(1.-v));
      #if WORK == 7
        st.x=.55+.43*st.x;
      #endif
      vec2 dx=dFdx(st),dy=dFdy(st);
      dx.x=clamp(dx.x,-.01,.01);
      dy.x=clamp(dy.x,-.01,.01);
      vec3 col=textureGrad(horizon,st,dx,dy).rgb;
      vec2 wrap=st-vec2(.94,0.);
      #if WORK == 7
        wrap.x=.55+.43*(u-.94);
      #endif
      col=mix(col,textureGrad(horizon,wrap,dx,dy).rgb,smoothstep(.94,1.,u));
      vec3 cap=texture2D(horizon,vec2(.65,.999-skyCrop*.17)+ray.xz*vec2(.13,.16*skyCrop)).rgb;
      vec3 haze=textureLod(horizon,vec2(.71,1.-skyCrop*.81),5.).rgb;
      #if WORK == 6
        haze=vec3(.86,.72,.51);
      #elif WORK == 1
        haze=vec3(.77,.65,.44);
      #endif
      return mix(haze,mix(col,cap,smoothstep(.72,1.,v)),smoothstep(-.055,.12,a));
    }
    vec3 terrainColor(){
      vec2 p=world.xz;
      vec3 n=normalize(slope);
      float level=world.y/maxHeight;
      float facing=dot(n,normalize(vec3(-.72,.76,.45)));
      float paper=hash(floor(p*155.))-.5;
      float grain=noise(p*17.)-.5;
      float band=level+grain*.022+(noise(p*2.)-.5)*.048;
      vec2 brush=p*.37+vec2(noise(p*2.7),noise(p*3.9))*.029+grain*.04;
      vec3 grass=swatch(samples[0],brush);
      vec3 rock=swatch(samples[1],brush*.73);
      vec3 summit=swatch(samples[2],brush*.55);
      #if WORK == 6
        // Bokashi bands, sparse cedar marks and snow following radial gullies.
        vec2 radial=p-vec2(.31,-.12);
        float r=length(radial);
        vec2 dir=radial/max(.001,r);
        float gullies=noise(dir*10.+r*.43)*.72+noise(dir*19.+r*.8)*.28;
        float fracture=noise(dir*16.+r*.43+grain*.12);
        float deposit=noise(dir*5.+vec2(.15*r,0.));
        float streak=.72*fracture+.28*deposit+.045*grain;
        float snow=smoothstep(.595,.672,streak+(.95-band)*-.34);
        snow*=smoothstep(.6,.98,band+.12*deposit);
        snow+=smoothstep(.967,.998,band+.038*(gullies-.45));
        float crater=1.-smoothstep(.27,.5,r);
        snow=clamp(snow,0.,1.)*(1.-crater);
        vec3 forest=mix(vec3(.024,.068,.086),grass,.46);
        forest*=.67+.46*floor(noise(p*vec2(39.,12.))*3.);
        vec3 red=mix(vec3(.57,.205,.124),rock,.51);
        red=mix(red,vec3(.17,.068,.043),smoothstep(.59,.99,band));
        float edge=smoothstep(.32,.53,band+noise(p*.9)*.06);
        vec3 col=mix(forest,red,edge);
        col*=.73+.46*facing+.12*grain+.12*paper;
        col*=1.-.51*crater;
        col*=1.-.16*smoothstep(.46,.79,band)*(1.-gullies);
        col*=.94+.09*noise(p*6.);
        col=mix(col,vec3(.97,.856,.64),snow);
        float rim=abs(dot(n,normalize(cameraPosition-world)));
        return col*mix(.51,1.,smoothstep(.0,.075,rim));
      #else
        float ledge=1.-n.y;
        vec3 col=mix(grass,rock,smoothstep(.14,.52,band+ledge*.43));
        #if WORK == 8
          col=mix(col,summit,smoothstep(.65,.87,band-ledge*.19));
        #else
          col=mix(col,summit,smoothstep(.55,.93,band));
        #endif
        col*=.58+.61*facing+.24*grain+.17*paper+.085*noise(p*76.);
        #if WORK == 1
          col=mix(col,vec3(.72,.59,.37),.16);
          col=mix(col,vec3(.51,.46,.32),1.-smoothstep(.007,.014,level));
        #elif WORK == 7
          col=mix(col,vec3(.29,.345,.33),1.-smoothstep(.006,.012,level));
        #endif
        return col;
      #endif
    }
    void main() {
      #include <logdepthbuf_fragment>
      vec3 sky=skyColor(normalize(world-cameraPosition));
      vec3 color=sky;
      #ifndef SKY
        float border=max(abs(world.x),abs(world.z));
        float haze=smoothstep(5.,23.,distance(world,cameraPosition))*.39;
        color=mix(terrainColor(),sky,max(haze,smoothstep(12.6,15.9,border)));
      #endif
      vec4 initial=opening*vec4(world,1.);
      vec2 uv=initial.xy/max(.001,initial.w)*.5+.5;
      color=mix(color,texture2D(source,uv).rgb,pigmentWeight(world,paintEye,initial,uv));
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`;
  const makeMaterial=sky=>new THREE.ShaderMaterial({uniforms,vertexShader,fragmentShader,
    defines:sky?{WORK:id,SKY:1}:{WORK:id},toneMapped:false,side:THREE.DoubleSide});
  const surface=new THREE.Mesh(geometry,makeMaterial(false));
  const shell=new THREE.Mesh(new THREE.SphereGeometry(95,40,24),makeMaterial(true));
  scene.add(surface,shell);
  const reach=3.1;
  const screen=new THREE.Vector2();
  function constrain(pos,margin=.45) {
    const r=Math.hypot(pos.x,pos.z);
    if(r>13.2){pos.x*=13.2/r;pos.z*=13.2/r;}
    pos.y=clamp(pos.y,ground(pos.x,pos.z)+margin,13);
  }
  function draw(camera,t,x,y,renderer){
    if(falls){
      falls.step();
      const u=.12*t+.88*smoothstep(t,.14,1);
      camera.position.set(-.28+2.75*Math.sin(Math.PI*u),3.42-.68*Math.sin(2*Math.PI*u)+3.45*u,13-13.6*u);
      constrain(camera.position,.46);
      camera.lookAt(.66,1.91+3.6*u,7.6-12*u);
      camera.far=160;camera.fov=58;camera.updateProjectionMatrix();
      return;
    }
    // One complete turn, then bank in over the rim, still looking at the summit.
    if(id===7){
      // Approach from Mount Holyoke, descend along the river bend and
      // climb out across the valley. Use the measured surface for clearance.
      const u=smoothstep(t,0,1);
      camera.position.set(8.8-16*u,1.48-.86*Math.sin(Math.PI*u),7.2-9*u+2.8*Math.sin(u*2*Math.PI));
      constrain(camera.position,.46);
      camera.lookAt(camera.position.x-3,camera.position.y-.46,camera.position.z-1.3);
      camera.far=160;camera.fov=58;camera.updateProjectionMatrix();
      return;
    }
    const enter=smoothstep(t,.095,.34), climb=smoothstep(t,.37,.87);
    const pass=smoothstep(t,.845,1);
    const turn=smoothstep(t,.17,.94)*Math.PI*2+x*enter;
    const radius=lerp(13,8.4,enter)-climb*3.25-pass*(peak?3.6:2.1);
    const elevation=lerp(start.y,height*(peak?.65:1.15),enter)+climb*(height*.43+.52)+pass*.92;
    camera.position.set(radius*Math.sin(turn),elevation+y*enter*3.5,radius*Math.cos(turn));
    constrain(camera.position,.65);
    camera.up.set(0,1,0);
    camera.lookAt(0,focus.y+climb*(height-focus.y)*(peak?.74:.18)+pass*height*.08,0);
    const fit=Math.max(1,ratio/camera.aspect);
    const half=lerp(Math.tan(24*Math.PI/180)*fit,.56,enter);
    camera.fov=2*Math.atan(half)*180/Math.PI;
    camera.far=160;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8]=-offset*(1-enter)*ratio/(fit*camera.aspect);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    if(enter<1){
      renderer.getSize(screen);
      const w=lerp(Math.min(screen.x,screen.y*ratio),screen.x,enter);
      const h=lerp(Math.min(screen.y,screen.x/ratio),screen.y,enter);
      renderer.clear();
      renderer.setScissor((screen.x-w)/2,(screen.y-h)/2,w,h);
      renderer.setScissorTest(true);
    }
  }
  function dispose(){
    for(const obj of [surface,shell]){obj.geometry.dispose();obj.material.dispose();}
    falls?.dispose();
    source.dispose();
    if(sky)horizon.dispose();
  }
  return {scene,focus,reach,draw,dispose,constrain,opening:projection,origin:paintEye};
}

// Church combined several landscapes. Fit a local channel to the painted
// foreground without treating the cascade as a measured Chimborazo feature.
function andesCascade(scene,position,source){
  const cx=.88,lip=9.38,top=1.96,base=1.31
  const center=z=>cx+.17*Math.sin((z-lip)*3.6)
  for(let k=0;k<position.count;k++){
    const x=position.getX(k),z=position.getZ(k)
    if(z<7.35||z>14)continue
    const width=.18+.16*smoothstep(z,lip-.36,lip)+.48*smoothstep(z,lip,lip+.8)
    const mask=(1-smoothstep(Math.abs(x-center(z)),width,width+.38))*smoothstep(z,7.35,7.86)*(1-smoothstep(z,13,14))
    const floor=z<lip-.12?top-.045+(lip-z)*.065:base-.09
    position.setY(k,lerp(position.getY(k),floor,mask))
  }
  const parts=[],time={value:0},motion=matchMedia('(prefers-reduced-motion: reduce)')
  function section(kind,point){
    const geo=new THREE.PlaneGeometry(1,1,54,48),p=geo.attributes.position
    for(let i=0;i<p.count;i++)p.setXYZ(i,...point(i%55/54,Math.floor(i/55)/48))
    const mat=new THREE.ShaderMaterial({
      transparent:true,side:THREE.DoubleSide,uniforms:{clock:time,painting:{value:source}},
      vertexShader:`varying vec2 st;
        void main(){st=vec2(uv.x,1.-uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`uniform float clock;uniform sampler2D painting;varying vec2 st;
        void main(){
          float u=st.x,v=st.y;
          float grain=fract(sin(floor(u*134.)*31.71)*4357.);
          float streak=sin(v*28.-clock*8.+grain*7.);
          float curl=sin(36.*u+v*76.-clock*3.)*.006;
          ${kind===1?`
            vec3 col=texture2D(painting,vec2(.575+u*.075,.24-.094*v*v+.002*streak)).rgb;
            float foam=.18+.28*grain+.14*streak+.42*smoothstep(.48,1.,v);
            col=mix(col,vec3(.97,.96,.87),foam);
          `:`
            vec3 col=texture2D(painting,vec2(.55+.112*u,.134-.092*v+curl)).rgb;
            float froth=${kind===2?'1.-smoothstep(0.,.5,v+.045*streak)':'smoothstep(.62,1.,v)'};
            col=mix(vec3(.026,.056,.044),col,.10+.04*sin(49.*v+grain+clock*1.8));
            col=mix(col,vec3(.91,.94,.86),.56*froth+.064*grain);
          `}
          float fade=smoothstep(0.,.11,min(u,1.-u)+curl*2.);
          ${kind===1?'fade*=smoothstep(.0,.23,grain+.16*sin(u*31.)+.08*streak+.26*v);':''}
          gl_FragColor=vec4(col,fade);
          #include <colorspace_fragment>
        }`
    })
    const piece=new THREE.Mesh(geo,mat)
    scene.add(piece);parts.push(piece)
  }
  section(0,(u,v)=>{
    const z=lerp(7.88,lip,v)
    return [center(z)+(u-.5)*(.33+.37*smoothstep(v,.54,1)),top+(lip-z)*.065,z]
  })
  section(1,(u,v)=>[cx+(u-.5)*(.72+.06*v),lerp(top,base,v*v),lip+.16*v])
  section(2,(u,v)=>{
    const z=lerp(lip+.12,13.95,v)
    return [center(z)+(u-.5)*(.94+.85*smoothstep(v,0,.18)),base,z]
  })
  const spray=new THREE.BufferGeometry(),p=new THREE.BufferAttribute(new Float32Array(420*3),3)
  spray.setAttribute('position',p)
  const mist=new THREE.Points(spray,new THREE.PointsMaterial({color:0xfff9df,size:.018,transparent:true,opacity:.48,depthWrite:false}))
  scene.add(mist);parts.push(mist)
  mist.frustumCulled=false
  let last=performance.now()
  function step(){
    const now=performance.now()
    if(!motion.matches)time.value+=Math.min(.12,(now-last)*.001)
    last=now
    for(let i=0;i<p.count;i++){
      const t=(i*.618+time.value*.91)%1
      p.setXYZ(i,cx+.37*Math.sin(i*58)+.08*t*Math.sin(i*127),
        base+.78*t*(1-t)*(.65+.35*Math.cos(i)),lip+.14+.26*t)
    }
    p.needsUpdate=true
  }
  return {step,dispose(){for(const o of parts){o.dispose?.();o.geometry.dispose();o.material.dispose()}}}
}
