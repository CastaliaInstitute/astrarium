import * as THREE from '../vendor/three.module.js';

const panelVertex=`
  varying vec2 texcoord;
  void main() {
    texcoord=uv;
    gl_Position=vec4(position.xy,0.,1.);
  }`;

// Estimate short-range ground and foliage occlusion from each shutter
// sample's depth, then filter across similar depths to protect silhouettes.
export function makeReelOcclusion(width,height,depth) {
  const reducedWidth=Math.ceil(width/2),reducedHeight=Math.ceil(height/2);
  const target=new THREE.WebGLRenderTarget(reducedWidth,reducedHeight,{
    type:THREE.HalfFloatType,format:THREE.RGFormat,depthBuffer:false,
    minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,
  });
  const uniforms={
    sceneDepth:{value:depth},
    inverseProjection:{value:new THREE.Matrix4()},
    projectionScale:{value:1},
    frameSize:{value:new THREE.Vector2(width,height)},
    strength:{value:1},
  };
  const material=new THREE.ShaderMaterial({
    uniforms,vertexShader:panelVertex,depthTest:false,depthWrite:false,toneMapped:false,
    fragmentShader:`
      varying vec2 texcoord;
      uniform sampler2D sceneDepth;
      uniform mat4 inverseProjection;
      uniform float projectionScale,strength;
      uniform vec2 frameSize;
      vec3 positionAt(vec2 coord){
        coord=(clamp(floor(coord*frameSize),vec2(0.),frameSize-1.)+.5)/frameSize;
        float z=texture2D(sceneDepth,coord).r;
        vec4 pos=inverseProjection*vec4(coord*2.-1.,z*2.-1.,1.);
        return pos.xyz/pos.w;
      }
      void main(){
        vec2 pixel=1.99/frameSize;
        vec3 p=positionAt(texcoord);
        float distance=-p.z;
        if(strength<.015||distance>183.){
          gl_FragColor=vec4(0.,distance,0.,1.);
          return;
        }
        vec3 a=positionAt(texcoord+vec2(pixel.x,0.))-p;
        vec3 b=p-positionAt(texcoord-vec2(pixel.x,0.));
        vec3 c=positionAt(texcoord+vec2(0.,pixel.y))-p;
        vec3 d=p-positionAt(texcoord-vec2(0.,pixel.y));
        vec3 dx=abs(a.z)<abs(b.z)?a:b;
        vec3 dy=abs(c.z)<abs(d.z)?c:d;
        vec3 n=normalize(cross(dx,dy));
        if(dot(n,-p)<0.)n=-n;
        float reach=mix(1.65,2.75,smoothstep(15.,107.,distance));
        float screenRadius=reach*projectionScale/max(distance,2.);
        vec2 search=screenRadius*vec2(frameSize.y/frameSize.x,1.)*.5;
        float obscured=0.;
        for(int direction=0;direction<8;direction++){
          float angle=float(direction)*.785398163+.23;
          vec2 stepDirection=vec2(cos(angle),sin(angle))*search;
          float maximum=0.;
          for(int ring=0;ring<3;ring++){
            float radius=.22+float(ring)*.34;
            vec2 tap=texcoord+stepDirection*radius;
            vec3 delta=positionAt(clamp(tap,pixel,1.-pixel))-p;
            float lengthSquared=dot(delta,delta);
            float vertical=dot(delta,n);
            float distanceWeight=1.-smoothstep(.16,1.,lengthSquared/(reach*reach));
            float angleWeight=smoothstep(.18,.82,(vertical-.091)*inversesqrt(max(lengthSquared,.002)));
            maximum=max(maximum,distanceWeight*angleWeight);
          }
          obscured+=maximum;
        }
        float farFade=1.-smoothstep(102.,178.,distance);
        gl_FragColor=vec4(clamp(obscured*.145,0.,.88)*farFade*strength,distance,0.,1.);
      }
    `,
  });
  return {
    target,material,
    values:{
      occlusionFrame:{value:target.texture},
      inverseProjection:uniforms.inverseProjection,
      occlusionSize:{value:new THREE.Vector2(reducedWidth,reducedHeight)},
      depthInput:uniforms.sceneDepth,
    },
    resize(width,height) {
      target.setSize(Math.ceil(width/2),Math.ceil(height/2));
      uniforms.frameSize.value.set(width,height);
      this.values.occlusionSize.value.set(target.width,target.height);
    },
    focus(camera,wetness) {
      uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse);
      uniforms.projectionScale.value=camera.projectionMatrix.elements[5];
      uniforms.strength.value=1-.77*wetness;
    },
  };
}

export const softenOcclusion=`
  uniform sampler2D occlusionFrame;
  uniform sampler2D depthInput;
  uniform mat4 inverseProjection;
  uniform vec2 occlusionSize;
  float sampleOcclusion(vec2 coord){
    float depth=texture2D(depthInput,coord).r;
    vec4 view=inverseProjection*vec4(coord*2.-1.,depth*2.-1.,1.);
    float distance=-view.z/view.w;
    vec2 receiving=coord*occlusionSize-.5;
    vec2 base=floor(receiving);
    vec2 blend=fract(receiving);
    float total=0.,proportion=0.;
    for(int row=0;row<2;row++){
      for(int col=0;col<2;col++){
        vec2 ij=vec2(float(col),float(row));
        vec2 tapUV=(base+ij+.5)/occlusionSize;
        vec2 tap=texture2D(occlusionFrame,tapUV).rg;
        vec2 feather=mix(1.-blend,blend,ij);
        float edge=1.-smoothstep(.16,.92,abs(tap.y-distance));
        float weight=feather.x*feather.y*edge;
        total+=tap.x*weight;
        proportion+=weight;
      }
    }
    return total/max(.20,proportion);
  }
`;
