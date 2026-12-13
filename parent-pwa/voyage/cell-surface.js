import * as THREE from '../vendor/three.module.js';

// Local coordinates give the illustrative membranes continuous grain at UV seams.
export function cellSurface(color, frequency, relief, options = {}) {
  const material = new THREE.MeshStandardMaterial({ color, roughness: .57, ...options });
  material.onBeforeCompile = shader => {
    shader.uniforms.cellFrequency = { value: frequency };
    shader.uniforms.cellRelief = { value: relief };
    shader.vertexShader = 'varying vec3 cellPoint;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\ncellPoint = position;');
    shader.fragmentShader = `
      uniform float cellFrequency, cellRelief; varying vec3 cellPoint;
      float cellHash(vec3 p) {
        p = fract(p * .3183099 + vec3(.19,.37,.53)) * 17.;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float cellNoise(vec3 p) {
        vec3 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        float a = mix(cellHash(i), cellHash(i + vec3(1,0,0)), f.x);
        float b = mix(cellHash(i + vec3(0,1,0)), cellHash(i + vec3(1,1,0)), f.x);
        float c = mix(cellHash(i + vec3(0,0,1)), cellHash(i + vec3(1,0,1)), f.x);
        float d = mix(cellHash(i + vec3(0,1,1)), cellHash(i + vec3(1,1,1)), f.x);
        return mix(mix(a,b,f.y),mix(c,d,f.y),f.z);
      }
    ` + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      vec3 q = cellPoint * cellFrequency;
      float large = cellNoise(q * .31);
      float grain = cellNoise(q + 1.9 * large);
      float detailFade = 1. - smoothstep(.2, 1., length(fwidth(q * 2.6)));
      float fine = mix(.5, cellNoise(q * 2.6), detailFade);
      diffuseColor.rgb *= .65 + .25 * large + .21 * grain + .12 * fine;
      float micro = cellRelief * (.49 * grain + .30 * fine + .21 * large);
    `).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
      vec3 s = cross(dy, normal), t = cross(normal, dx);
      float determinant = dot(dx,s);
      if (abs(determinant) > .0000001) {
        vec3 gradient = sign(determinant) * (dFdx(micro) * s + dFdy(micro) * t);
        normal = normalize(abs(determinant) * normal - gradient);
      }
    `);
  };
  return material;
}
