import {cloudDensityGLSL} from './skylight.js'
import * as T from '../vendor/three.module.js'

// Estimate skylight blocked by nearby geometry in metres. Reuse scene depth,
// including animated meshes and leaf cutouts, without another geometry pass.
export function contactLight(renderer,sun,weather){
  const size=new T.Vector2()
  const target=new T.WebGLRenderTarget(1,1,{
    colorSpace:T.SRGBColorSpace, samples:Math.min(4,renderer.capabilities.maxSamples),
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  })
  const uniforms={
    ...weather,viewWorld:{value:new T.Matrix4()},
    viewToShadow:{value:new T.Matrix4()},solar:{value:new T.Vector3()},
    airDensity:{value:0},direct:{value:0},sunDepth:{value:null},sunTint:{value:new T.Color()},haze:{value:0},
    picture:{value:target.texture},depthMap:{value:target.depthTexture},
    pixel:{value:new T.Vector2()},lens:{value:new T.Vector2()},
    clipPlanes:{value:new T.Vector2()},strength:{value:1}
  }
  const material=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D picture,depthMap;
      uniform vec2 pixel,lens,clipPlanes;
      uniform float strength,haze,direct,airDensity;
      uniform highp sampler2DShadow sunDepth;
      uniform mat4 viewToShadow;
      uniform vec3 solar,sunTint;
      uniform mat4 viewWorld;
      ${cloudDensityGLSL}
      vec3 pointAt(vec2 uv){
        float d=texture2D(depthMap,uv).r;
        float z=clipPlanes.x/(1.-d*(1.-clipPlanes.x/clipPlanes.y));
        return vec3((2.*uv-1.)*lens,-1.)*z;
      }
      vec3 slope(vec3 p,vec2 stepUV){
        vec3 a=p-pointAt(coord-stepUV),b=pointAt(coord+stepUV)-p;
        return abs(a.z)<abs(b.z)?a:b;
      }
      void main(){
        vec3 color=texture2D(picture,coord).rgb;
        vec3 p=pointAt(coord);
        vec3 worldSun=mat3(viewWorld)*solar;
        // Beyond contact range the ground normal is more stable than a
        // depth derivative across several rows of grass or distant ranks.
        float cloudFace=smoothstep(.0,.5,worldSun.y);
        if(-p.z<85.){
          vec3 n=cross(slope(p,vec2(pixel.x,0.)),slope(p,vec2(0.,pixel.y)));
          n/=max(length(n),1.e-10);
          float scale=1./(-2.*p.z*lens.y*pixel.y);
          float angle=6.2831853*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
          vec2 dir=vec2(cos(angle),sin(angle));
          float blocked=0.;
          for(int i=0;i<20;i++){
            float f=(float(i)+.5)/20.;
            vec2 shift=round(dir*(1.5+min(68.,scale*.84)*f*f))*pixel;
            vec3 v=pointAt(coord+shift)-p;
            float d2=dot(v,v);
            float cosine=dot(n,v)*inversesqrt(max(d2,1.e-9));
            blocked+=max(0.,cosine-.095)/(1.+d2*4.);
            dir=mat2(-.73737,.67549,-.67549,-.73737)*dir;
          }
          float shade=min(.57,blocked*.12)*strength*(1.-smoothstep(38.,85.,-p.z));
          color*=1.-shade;
          // Resolve shadows shorter than the directional map's texel span.
          // Trace toward the sun in view space, skipping back-facing surfaces.
          float incidence=dot(n,solar);
          cloudFace=mix(smoothstep(.0,.5,incidence),cloudFace,smoothstep(42.,85.,-p.z));
          if(direct>0. && incidence>.08 && -p.z<32.){
            float occlusion=0.;
            float bias=clamp(1.1/scale,.002,.028);
            // At portrait distances one sample can cover several millimetres
            // of skin. Integrate across a small cone with staggered samples
            // so a single depth discontinuity cannot stamp the whole shadow.
            float nearWeight=1.-smoothstep(1.1,2.7,-p.z);
            int rays=nearWeight>0.?5:1;
            vec3 across=normalize(cross(solar,abs(solar.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.)));
            vec3 up=cross(across,solar);
            for(int r=0;r<rays;r++){
              float a=2.399963*float(r);
              vec3 offset=(cos(a)*across+sin(a)*up)*sqrt(float(r)*.25)*nearWeight;
              vec3 start=p+n*bias+offset*.0014;
              float shadow=0.;
              for(int k=1;k<=14;k++){
                float t=(float(k)-float(r)*.2*nearWeight)/14.;
                float distanceAlong=.008+.36*t*t;
                vec3 q=start+(solar+offset*.027)*distanceAlong;
                if(q.z>=-clipPlanes.x)break;
                vec2 uv=.5-.5*q.xy/(q.z*lens);
                if(any(lessThan(uv,pixel)) || any(greaterThan(uv,1.-pixel)))break;
                float gap=pointAt(uv).z-q.z;
                // Reject unrelated foreground silhouettes and depth noise.
                float thick=.035+.11*t;
                float hit=smoothstep(.002,.006+bias,gap)*(1.-smoothstep(thick*.46,thick,gap));
                float travel=length((uv-coord)/pixel);
                float confidence=smoothstep(1.,2.8,travel)*(1.-smoothstep(.64,1.,t));
                shadow=max(shadow,hit*confidence);
              }
              occlusion+=shadow/float(rays);
            }
            // Keep the indirect light under brims. A surface already in
            // the directional shadow should not lose the same light twice.
            if(nearWeight>0.){
              vec3 uvz=(viewToShadow*vec4(p+n*.015,1.)).xyz;
              float sunlight=texture(sunDepth,uvz);
              occlusion*=mix(1.,.26+.74*sunlight,nearWeight);
            }
            float weight=direct*smoothstep(.08,.43,incidence)*(1.-smoothstep(14.,32.,-p.z));
            color*=1.-vec3(.39,.35,.29)*weight*occlusion;
          }
        }
        // Project the moving cloud deck onto the visible valley. Fade
        // with the remaining surface contrast in exponential fog so the
        // shadow never paints over the skyline or the sky itself.
        float opticalDepth=-p.z*airDensity;
        if(worldSun.y>.14 && cloudFace>0. && skyWeight>0. &&
           -p.z<clipPlanes.y*.998 && opticalDepth<2.4){
          vec3 point=(viewWorld*vec4(p,1.)).xyz;
          vec3 base=point+(1430.-point.y)*worldSun/worldSun.y;
          float shelter=0.;
          for(int k=0;k<3;k++){
            float t=.16+.23*float(k);
            vec2 location=base.xz+worldSun.xz*(244.*t/worldSun.y);
            shelter+=vaporAt(vec3(location.x,t,location.y),1.5);
          }
          float transmittance=exp(-opticalDepth*opticalDepth);
          float weight=smoothstep(.14,.34,worldSun.y)*cloudFace*transmittance*skyWeight*strength;
          color*=1.-vec3(.27,.245,.215)*weight*(1.-exp(-1.2*shelter));
        }
        // Integrate sunlight only in front of the first opaque surface.
        // The directional shadow camera is orthographic, so an entire
        // segment can be interpolated in its texture coordinates.
        if(haze>0.){
          vec3 ray=normalize(p);
          float toward=max(0.,dot(ray,solar));
          float phase=.18+.65*pow(toward,5.)+1.35*pow(toward,23.);
          // Carry the low sun's warmth across the skyline. Integrate
          // only the air between the eye and the surface, with the same
          // distant limit for a foreground ridge and the adjoining sky.
          vec3 worldRay=mat3(viewWorld)*ray;
          float lowSun=1.-smoothstep(.12,.42,(mat3(viewWorld)*solar).y);
          float belt=exp(-13.*abs(worldRay.y));
          float path=1.-exp(-max(0.,length(p)-45.)*.00135);
          float glow=lowSun*belt*path*pow(toward,6.)*direct;
          color+=vec3(.29,.124,.036)*glow*(1.-clamp(color,0.,1.));
          float reach=min(55.,length(p));
          float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
          vec3 origin=viewToShadow[3].xyz;
          vec3 delta=mat3(viewToShadow)*ray*reach;
          float lit=0.;
          for(int j=0;j<20;j++){
            float fraction=(float(j)+jitter)/20.;
            vec3 uvz=origin+delta*fraction;
            float edge=max(abs(uvz.x-.5),abs(uvz.y-.5));
            float valid=(1.-smoothstep(.40,.498,edge))*step(.001,uvz.z)*step(uvz.z,.999);
            float light=texture(sunDepth,uvz);
            lit+=light*valid*(1.-smoothstep(33.,55.,reach*fraction));
          }
          float optical=reach*haze*lit/20.;
          color+=sunTint*phase*(1.-exp(-optical))*(1.-clamp(color,0.,1.));
        }
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
  quad.frustumCulled=false
  const screen=new T.OrthographicCamera()
  return (scene,camera,amount)=>{
    if(amount<=0 || renderer.xr.isPresenting) return renderer.render(scene,camera)
    renderer.getDrawingBufferSize(size)
    target.setSize(size.x,size.y)
    uniforms.pixel.value.set(1/size.x,1/size.y)
    const projection=camera.projectionMatrix.elements
    uniforms.lens.value.set(1/projection[0],1/projection[5])
    uniforms.clipPlanes.value.set(camera.near,camera.far)
    uniforms.airDensity.value=scene.fog.density
    uniforms.strength.value=amount
    uniforms.direct.value=amount*T.MathUtils.smoothstep(sun.intensity,0,1.9)
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    // Read after rendering so both matrices and the depth image describe
    // this frame, including camera motion, shadow updates and time scrubs.
    uniforms.viewWorld.value.copy(camera.matrixWorld)
    uniforms.sunDepth.value=sun.shadow.map.depthTexture
    uniforms.viewToShadow.value.multiplyMatrices(sun.shadow.matrix,camera.matrixWorld)
    const direction=uniforms.solar.value.subVectors(sun.position,sun.target.position).normalize()
    const low=1-T.MathUtils.smoothstep(direction.y,.12,.62)
    uniforms.haze.value=amount*sun.intensity*(.00063+.0018*low)*Math.min(1,scene.fog.density*300)
    direction.transformDirection(camera.matrixWorldInverse)
    uniforms.sunTint.value.copy(sun.color)
    renderer.render(quad,screen)
  }
}
