import * as T from './vendor/three.module.js'

// Keep the standard sphere UVs, with the first NOAA row at the north pole.
export function coastMaterial(grid,maxSize){
  const stride=maxSize>=grid.width ? 1 : Math.ceil(grid.width/maxSize)
  const w=Math.floor(grid.width/stride), h=Math.floor(grid.height/stride)
  // Encode inland water separately before interpolation. The sentinel would
  // otherwise blend with its neighbours as a mountain at every lake edge.
  const pixels=new Uint8Array(w*h)
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const k=grid.bytes[(y*grid.width+x)*stride]
    pixels[y*w+x]=k===255 ? 164 : k
  }
  const map=new T.DataTexture(pixels,w,h,T.RedFormat)
  map.wrapS=T.RepeatWrapping
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  return new T.ShaderMaterial({
    uniforms:{drop:{value:55},relief:{value:map},pixel:{value:new T.Vector2(1/w,1/h)}},
    vertexShader:`varying vec2 p; varying vec3 n;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){
        n=normalize(normalMatrix*normal);
        p=vec2(uv.x,1.-uv.y);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`uniform float drop; uniform sampler2D relief; uniform vec2 pixel;
      varying vec2 p; varying vec3 n;
      #include <logdepthbuf_pars_fragment>
      float level(vec2 q){return texture2D(relief,q).r*255.;}
      void main(){
        #include <logdepthbuf_fragment>
        float z=level(p);
        vec3 sea=mix(vec3(.004,.019,.072),vec3(.012,.19,.27),smoothstep(12.,109.,z));
        vec3 land=mix(vec3(.074,.215,.14),vec3(.39,.36,.23),smoothstep(164.,214.,z));
        land=mix(land,vec3(.89,.91,.82),smoothstep(213.,247.,z));
        vec3 shelf=mix(vec3(1.,.74,.28),vec3(.68,.35,.09),smoothstep(109.,164.,z));
        float aa=clamp(.45*fwidth(z),.15,6.);
        float shore=163.5-drop;
        vec3 color=mix(sea,mix(sea,shelf,min(1.,drop)),smoothstep(shore-aa,shore+aa,z));
        color=mix(color,land,smoothstep(163.5-aa,163.5+aa,z));
        float shade=level(p+pixel)-level(p-pixel);
        color*=1.+clamp(shade*.015,-.26,.26);
        color*=.55+.55*max(0.,dot(normalize(n),normalize(vec3(-.35,.45,1.))));
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  })
}
