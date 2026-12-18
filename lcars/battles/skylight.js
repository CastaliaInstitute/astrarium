import * as T from '../vendor/three.module.js'

// Project the panorama onto the nine diffuse lighting coefficients used
// by Three.js. Stratify in height and azimuth for equal solid angles.
export function skyProbe(texture){
  const {width,height,data}=texture.image
  const read=texture.type===T.HalfFloatType?T.DataUtils.fromHalfFloat:v=>v
  const probe=new T.LightProbe()
  probe.name='Gettysburg sky bounce'
  const samples=[],direction=new T.Vector3()
  const rows=16,columns=48,tau=2*Math.PI
  for(let j=0;j<rows;j++){
    const y=(j+.5)/rows,r=Math.sqrt(1-y*y)
    for(let i=0;i<columns;i++){
      const azimuth=tau*(i+.5*(j%2))/columns
      direction.set(Math.cos(azimuth)*r,y,Math.sin(azimuth)*r)
      const basis=new Float64Array(9)
      T.SphericalHarmonics3.getBasisAt(direction,basis)
      samples.push({basis,direction:direction.clone(),azimuth,altitude:Math.asin(y)/(Math.PI/2)})
    }
  }
  const radiance=new T.Vector3(),bounce=new T.Vector3()
  let lastAzimuth,lastHeight
  function update(sun,weight){
    probe.intensity=weight
    if(!weight)return
    const azimuth=Math.atan2(sun.z,sun.x)
    const altitude=T.MathUtils.clamp(Math.asin(sun.y)/(Math.PI/2),.035,.98)
    if(azimuth===lastAzimuth && altitude===lastHeight)return
    lastAzimuth=azimuth
    lastHeight=altitude
    const sh=probe.sh.zero()
    // Match the dome's UV transform. Limit the solar core because direct
    // illumination and its cast shadows are handled by the directional sun.
    for(const sample of samples){
      const a=sample.altitude
      const u=.6001+(sample.azimuth-azimuth)/tau
      const v=a<altitude?.5+.4131*a/altitude:.9131+.0869*(a-altitude)/(1-altitude)
      const x=Math.floor((u-Math.floor(u))*width)
      const texel=t=>4*(x+width*Math.floor((texture.flipY?1-t:t)*height))
      const k=texel(v),level=texel(.5+.5*a)
      const core=T.MathUtils.smoothstep(sample.direction.dot(sun),.94,.999)
      for(let j=0;j<3;j++)radiance.setComponent(j,
        T.MathUtils.lerp(Math.min(1.35,read(data[level+j])),read(data[k+j]),core))
      radiance.multiplyScalar(1/(.72+Math.max(radiance.x,radiance.y,radiance.z)))
      // Diffuse soil reflection has weaker blue and less directional contrast.
      bounce.set(.23*radiance.x,.165*radiance.y,.088*radiance.z)
      for(let i=0;i<9;i++){
        const c=sample.basis[i]*tau/samples.length
        sh.coefficients[i].addScaledVector(radiance,c)
          .addScaledVector(bounce,i===1 || i===4 || i===5?-c:c)
      }
    }
  }
  return {probe,update}
}

// Artistic clear-sky approximation in linear RGB. A low sun traverses
// more air, losing blue faster than red. This does not reconstruct the
// actual weather. Leave the modern survey's neutral lighting untouched.
export function illuminateSun(sun,elevation,era){
  const y=T.MathUtils.clamp(elevation,0,1)
  const extra=1/Math.sqrt(.0064+.9936*y*y)-1
  const strength=2.55*Math.exp(-.085*extra)*T.MathUtils.smoothstep(y,0,.16)
  const daylight=era*strength
  const neutral=(1-era)*1.52
  sun.intensity=neutral+daylight
  const mix=sun.intensity?daylight/sun.intensity:0
  sun.color.setRGB(1,
    T.MathUtils.lerp(1,.913*Math.exp(-.134*extra),mix),
    T.MathUtils.lerp(1,.802*Math.exp(-.323*extra),mix))
}

// The sky and its lighting share a stationary HDR backdrop. A second,
// wind-driven layer uses a tileable density field in local map coordinates.
export function cloudMap(){
  const size=512,values=new Float32Array(size*size)
  let seed=73531
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for(let cells=8,weight=.46;cells<=size;cells*=2,weight*=.58){
    const grid=Float32Array.from({length:cells*cells},rand)
    const sample=(i,j)=>grid[(j%cells)*cells+i%cells]-.5
    const ease=t=>t*t*(3-2*t)
    for(let j=0;j<size;j++){
      const y=j*cells/size,b=Math.floor(y),v=ease(y-b)
      for(let i=0;i<size;i++){
        const x=i*cells/size,a=Math.floor(x),u=ease(x-a)
        const top=sample(a,b)*(1-u)+sample(a+1,b)*u
        const bottom=sample(a,b+1)*(1-u)+sample(a+1,b+1)*u
        values[j*size+i]+=weight*(top*(1-v)+bottom*v)
      }
    }
  }
  const data=Uint8Array.from(values,n=>255*T.MathUtils.clamp(.5+n,0,1))
  const texture=new T.DataTexture(data,size,size,T.RedFormat)
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.generateMipmaps=true
  texture.needsUpdate=true
  return texture
}

export const cloudDensityGLSL=`
  uniform sampler2D cloudField;
  uniform highp sampler3D cloudStructure;
  uniform vec2 cloudDrift;
  uniform float skyWeight;

  float vaporAt(vec3 p,float lod){
    vec2 uv=p.xz+cloudDrift;
    float mass=textureLod(cloudField,uv/8192.,lod).r;
    vec3 volume=vec3(uv,p.y*244.);
    float curl=textureLod(cloudStructure,volume/6620.,0.).r;
    float tuft=textureLod(cloudStructure,volume.yzx/2840.,0.).r;
    float edge=textureLod(cloudStructure,volume.zxy/1260.,0.).r;
    float layer=smoothstep(-.05,.16,p.y)*(1.-smoothstep(.25,.98,p.y));
    float shape=mass+.24*(curl-.5)+.134*(tuft-.5)+.062*(edge-.5);
    return smoothstep(.525,.72,shape-.127*p.y)*layer;
  }
`
export const cloudGLSL=cloudDensityGLSL+`
  vec3 summerClouds(vec3 background,vec3 d,float toward,float dusk){
    if(d.y<.068 || skyWeight<=0. || cameraPosition.y>1430.)return background;
    // March from the underside toward the top. The low sun lights the
    // sides of the banks, leaving a cooler shadow beneath each crown.
    vec3 ray=vec3(d.x/d.y,1.,d.z/d.y);
    vec3 base=cameraPosition+(1430.-cameraPosition.y)*ray;
    vec3 sunlight=vec3(lightDirection.x,lightDirection.y/244.,lightDirection.z);
    float lod=max(0.,log2(.24/d.y));
    float transmittance=1.;
    vec3 radiance=vec3(0.);
    vec3 warm=mix(vec3(.97,.95,.91),vec3(1.,.59,.32),dusk);
    vec3 ambient=mix(vec3(.065,.073,.11),vec3(.37,.43,.51),daylight);
    float edgeLight=.26*pow(toward,18.)+.5*pow(toward,140.);
    // Interleave adjacent view rays to suppress bands near the horizon.
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    for(int j=0;j<12;j++){
      float t=(float(j)+mix(.5,jitter,.82))/12.;
      vec3 p=vec3(base.xz+ray.xz*244.*t,t).xzy;
      float density=vaporAt(p,lod);
      if(density<.002)continue;
      float shade=.62*vaporAt(p+54.*sunlight,lod)+.38*vaporAt(p+147.*sunlight,lod);
      float direct=exp(-1.82*shade);
      vec3 light=ambient*(.92+.21*t-.14*density)+warm*(.16+.84*daylight)*
        (.055+.36*direct+edgeLight*.62*(1.-density));
      float opacity=1.-exp(-density*.29/d.y);
      radiance+=transmittance*opacity*light;
      transmittance*=1.-opacity;
      if(transmittance<.012)break;
    }
    float air=smoothstep(.068,.39,d.y)*skyWeight*smoothstep(-.19,.04,lightDirection.y);
    return mix(background,radiance+transmittance*background,air);
  }
`
