import * as THREE from '../vendor/three.module.js';
import { hash, smooth } from './island-geography.js';

export function makeMarshShower(scene) {
  const strength={value:0};
  const time={value:0};
  const drops=3400;
  const points=new Float32Array(drops*6);
  const traits=new Float32Array(drops*4);
  for(let i=0;i<drops;i++){
    const origin=[hash(i,12)*96,hash(i,47)*54,hash(i,65)*96];
    points.set(origin,i*6);
    points.set(origin,i*6+3);
    const size=.44+hash(i,71)*.75;
    traits.set([0,size,1,size],i*4);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(points,3));
  geometry.setAttribute('drop',new THREE.BufferAttribute(traits,2));
  const material=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,
    uniforms:{strength,time},
    vertexShader:`
      uniform float time, strength;
      attribute vec2 drop;
      varying float opacity;
      void main(){
        const vec3 span=vec3(96.,54.,96.);
        vec3 velocity=vec3(-3.5,-20.*drop.y,1.7);
        vec3 origin=mod(position+velocity*time-cameraPosition+span*.5,span)-span*.5;
        float distanceToLens=length(origin);
        float nearFade=smoothstep(2.8,8.,distanceToLens);
        float farFade=1.-smoothstep(22.,49.,distanceToLens);
        float taper=mix(.11,1.,drop.x);
        opacity=strength*(.23+.18*drop.y)*nearFade*farFade*taper;
        vec3 streak=velocity*(drop.x*.052);
        gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+origin+streak,1.);
      }`,
    fragmentShader:`
      varying float opacity;
      void main(){
        gl_FragColor=vec4(.43,.55,.59,opacity);
        #include <colorspace_fragment>
      }`,
  });
  const rain=new THREE.LineSegments(geometry,material);
  rain.frustumCulled=false;
  rain.visible=false;
  scene.add(rain);
  return {
    strength,
    pose(t){
      const band=smooth(t,64.15,66.2)*(1-smooth(t,70.2,73.15));
      strength.value=band*(.88+.12*Math.sin(t*2.2));
      time.value=t;
      rain.visible=band>0;
      return strength.value;
    },
  };
}
