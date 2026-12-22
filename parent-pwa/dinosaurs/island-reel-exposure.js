import * as THREE from '../vendor/three.module.js';
import { makeReelOcclusion, softenOcclusion } from './island-reel-occlusion.js';

// Accumulate the open-shutter interval into a linear floating-point target.
// Tone mapping and title compositing happen once, after the exposure.
export function makeExposure(renderer, width, height, samples, shutterSeconds, useOcclusion = false, waterLevel = null) {
  const waterScattering=waterLevel!==null;
  const depth=useOcclusion||waterScattering?new THREE.DepthTexture(width,height,THREE.UnsignedIntType):null;
  const sample=new THREE.WebGLRenderTarget(width,height,{type:THREE.HalfFloatType,depthTexture:depth});
  const occlusion=useOcclusion?makeReelOcclusion(width,height,depth):null;
  const waterUniforms={
    sceneDepth:{value:depth}, waterLevel:{value:waterLevel??0}, dive:{value:0}, sampleTime:{value:0},
    projectionInverse:{value:new THREE.Matrix4()}, cameraWorld:{value:new THREE.Matrix4()},
  };
  const exposure = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType, depthBuffer: false,
  });
  const quad = new THREE.PlaneGeometry(2, 2);
  const camera = new THREE.Camera();
  const vertexShader = `
    varying vec2 texcoord;
    void main() {
      texcoord = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }
  `;
  const accumulate = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader: `
      uniform sampler2D inputFrame;
      uniform float weight;
      varying vec2 texcoord;
      ${occlusion?softenOcclusion:''}
      ${waterScattering?`
      uniform sampler2D sceneDepth;
      uniform mat4 projectionInverse, cameraWorld;
      uniform float waterLevel, dive, sampleTime;
      float waveLens(vec2 p) {
        vec2 warped=p+vec2(sin(p.y*.29+sampleTime*.71),sin(p.x*.27-sampleTime*.63))*.85;
        float crests=sin(dot(warped,vec2(.49,.29))+sampleTime*.54);
        float crossflow=sin(dot(warped,vec2(-.24,.66))-sampleTime*.39);
        return smoothstep(.41,.92,.54*crests+.46*crossflow);
      }
      vec3 scatterWater(vec2 uv) {
        float depth=texture2D(sceneDepth,uv).r;
        vec4 point=projectionInverse*vec4(uv*2.-1.,depth*2.-1.,1.);
        vec3 view=point.xyz/point.w;
        vec3 direction=mat3(cameraWorld)*normalize(view);
        vec3 origin=cameraWorld[3].xyz;
        float lengthInWater=min(length(view),32.);
        if(direction.y>.001)lengthInWater=min(lengthInWater,max(0.,waterLevel-origin.y)/direction.y);
        float stepLength=lengthInWater/8.;
        float rays=0.;
        for(int i=0;i<8;i++){
          float distance=(float(i)+.5)*stepLength;
          vec3 world=origin+direction*distance;
          float immersion=max(0.,waterLevel-world.y);
          vec2 entry=world.xz+vec2(-.48,.38)*immersion;
          rays+=waveLens(entry)*exp(-distance*.092-immersion*.20);
        }
        return vec3(.012,.036,.029)*rays*stepLength*dive;
      }
      `:''}
      void main() {
        vec3 color=texture2D(inputFrame,texcoord).rgb;
        ${occlusion?`float shadow=sampleOcclusion(texcoord);
          float luminance=dot(color,vec3(.2126,.7152,.0722));
          float protectedLight=1.-.68*smoothstep(.78,2.6,luminance);
          color*=1.-shadow*.44*protectedLight;`:''}
        ${waterScattering?'if(dive>.001)color+=scatterWater(texcoord);':''}
        gl_FragColor = vec4(color * weight, 0.0);
      }
    `,
    uniforms: {inputFrame:{value:sample.texture},weight:{value:1/samples},...occlusion?.values,...waterUniforms},
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    toneMapped: false,
  });
  const develop = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader: `
      uniform sampler2D exposedFrame;
      varying vec2 texcoord;
      void main() {
        gl_FragColor = vec4(texture2D(exposedFrame, texcoord).rgb, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    uniforms: { exposedFrame: { value: exposure.texture } },
    depthTest: false,
    depthWrite: false,
  });
  const pass = new THREE.Mesh(quad, develop);
  pass.frustumCulled = false;
  const black = new THREE.Color(0);
  const scratch = new THREE.Color();

  const capture=(time, start, end, shoot) => {
    const oldClear = renderer.getClearColor(scratch);
    const oldAlpha = renderer.getClearAlpha();
    const oldAutoClear = renderer.autoClear;
    renderer.setRenderTarget(exposure);
    renderer.setClearColor(black, 0);
    renderer.clearColor();
    renderer.setClearColor(oldClear, oldAlpha);
    for (let i = 0; i < samples; i++) {
      const offset = ((i + .5) / samples - .5) * shutterSeconds;
      // Clip at the cut. Mixing either adjacent shot into this exposure
      // would introduce a single-frame dissolve throughout the edit.
      const subframe = THREE.MathUtils.clamp(time + offset, start, end - 1e-7);
      renderer.setRenderTarget(sample);
      renderer.autoClear = true;
      shoot(subframe,i,(viewCamera,dive)=>{
        occlusion?.focus(viewCamera,dive);
        if(waterScattering){
          waterUniforms.dive.value=dive;
          if(dive>.001){
            viewCamera.updateMatrixWorld();
            waterUniforms.sampleTime.value=subframe;
            waterUniforms.projectionInverse.value.copy(viewCamera.projectionMatrixInverse);
            waterUniforms.cameraWorld.value.copy(viewCamera.matrixWorld);
          }
        }
      });
      if(occlusion){
        renderer.setRenderTarget(occlusion.target);
        renderer.autoClear=false;
        pass.material=occlusion.material;
        renderer.render(pass,camera);
      }
      renderer.setRenderTarget(exposure);
      renderer.autoClear = false;
      pass.material = accumulate;
      renderer.render(pass, camera);
    }
    renderer.setRenderTarget(null);
    renderer.autoClear = oldAutoClear;
    pass.material = develop;
    renderer.render(pass, camera);
  };
  capture.resize=(width,height)=>{
    sample.setSize(width,height);
    exposure.setSize(width,height);
    occlusion?.resize(width,height);
  };
  return capture;
}
