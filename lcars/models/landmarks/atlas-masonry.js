// Local metre coordinates preserve the scale of individual stone courses on
// bridges, round quays and instanced facades even when the Earth frame rebases.
export function dressMasonry(material){
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 blockPosition;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      blockPosition=(instanceMatrix*vec4(position,1.)).xyz;`)
    shader.fragmentShader='varying vec3 blockPosition;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      vec3 p=blockPosition;
      bool floorTile=abs(normalize(cross(dFdx(p),dFdy(p))).y)>.7;
      vec2 uv=floorTile ? p.xz/vec2(1.35,.85) : vec2((p.x+p.z*.73)/1.55,p.y/.69);
      uv.x+=.5*mod(floor(uv.y),2.);
      vec2 f=fract(uv);
      vec2 aa=max(fwidth(uv),vec2(.001));
      vec2 inset=smoothstep(vec2(.009),vec2(.016)+aa,min(f,1.-f));
      float stone=fract(sin(dot(floor(uv),vec2(7.27,57.8)))*4578.);
      float fade=1.-smoothstep(.04,.52,max(aa.x,aa.y));
      float grain=sin(53.*uv.y+sin(uv.x*8.)+sin(uv.y*3.));
      diffuseColor.rgb*=mix(1.,(.79+.18*stone+.025*grain)*(.52+.48*inset.x*inset.y),fade);
      if(floorTile){
        float ring=length(p.xz);
        float axis=abs(sin(atan(p.x,p.z)*3.))*ring/3.;
        float stripe=1.-smoothstep(.09,.11+fwidth(axis),abs(axis-4.5));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.025,.24,.22),stripe*fade);
        float shadow=min(abs(ring-112.),min(abs(ring-196.),abs(ring-285.)));
        diffuseColor.rgb*=1.-.25*(1.-smoothstep(10.,16.,shadow))*smoothstep(7.,13.,axis);
      }`)
  }
}
