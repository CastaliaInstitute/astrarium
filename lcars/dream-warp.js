import * as THREE from './vendor/three.module.js';

// Sample the finished view so the ship, sky and terrain bend together.
const size=new THREE.Vector2();
const scene=new THREE.Scene(), camera=new THREE.OrthographicCamera(-1,1,1,-1,0,2);
const uniforms={frame:{value:null},aspect:{value:1},phase:{value:0},motion:{value:1}};
const plane=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
    varying vec2 p;
    uniform sampler2D frame;
    uniform float aspect,phase,motion;
    void main(){
      vec2 scale=vec2(aspect,1.);
      vec2 q=(p-.5)*scale;
      float t=phase*6.283185;
      float a=sin(.5*t);
      float r=length(q);
      vec2 wave=vec2(sin(14.*q.y-t+1.5*sin(6.*q.x+t)),
                     cos(11.*q.x+t+sin(9.*q.y-t)));
      wave+=q/(r+.08)*sin(25.*r-2.*t);
      vec2 shift=motion*a*a*wave/scale;
      vec2 uv=p+.032*shift;
      vec3 c=texture2D(frame,uv).rgb;
      c=mix(c,.5*(texture2D(frame,uv+.014*shift).rgb+
                  texture2D(frame,uv-.014*shift).rgb),.56);
      vec3 mist=mix(vec3(.78,.91,.98),vec3(.96,.83,.98),.5+.25*wave.x*motion);
      float veil=.22*a*a+.78*smoothstep(.79,1.,a);
      gl_FragColor=vec4(mix(c,mist,veil),1.);
    }`
}));
plane.frustumCulled=false;
scene.add(plane);
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
export function dreamWarp(renderer,phase){
  let texture=uniforms.frame.value;
  if(!(phase>0 && phase<1)){
    texture?.dispose();
    uniforms.frame.value=null;
    return;
  }
  renderer.getDrawingBufferSize(size);
  if(!texture || texture.image.width!==size.x || texture.image.height!==size.y){
    texture?.dispose();
    texture=uniforms.frame.value=new THREE.FramebufferTexture(size.x,size.y);
    texture.minFilter=texture.magFilter=THREE.LinearFilter;
  }
  uniforms.phase.value=phase;
  uniforms.motion.value=reduced.matches?0:1;
  uniforms.aspect.value=size.x/size.y;
  renderer.copyFramebufferToTexture(texture);
  renderer.render(scene,camera);
}
