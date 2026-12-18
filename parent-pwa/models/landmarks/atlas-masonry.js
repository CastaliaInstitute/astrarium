import * as T from '../../vendor/three.module.js'

// One seamless, mipmapped mineral sample shared by the entire city.
// R: sediment clouds, G: fine bedding, B: pores, A: broken shell inclusions.
export const stoneWetness={value:0}
let limestone
function mineralSample(){
  if(limestone)return limestone
  const size=512, data=new Uint8Array(size*size*4)
  let seed=30195
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function octave(n){
    const field=Float32Array.from({length:n*n},random)
    return (u,v)=>{
      const x=u*n,y=v*n,i=Math.floor(x),j=Math.floor(y)
      const a=x-i,b=y-j,s=a*a*(3-2*a),t=b*b*(3-2*b)
      const x0=i&(n-1),x1=(i+1)&(n-1),y0=(j&(n-1))*n,y1=((j+1)&(n-1))*n
      return (1-t)*((1-s)*field[y0+x0]+s*field[y0+x1])+t*((1-s)*field[y1+x0]+s*field[y1+x1])
    }
  }
  const [cloud,vein,grain,sand]=[4,16,64,256].map(octave)
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size,v=y/size,k=(y*size+x)*4
    const c=cloud(u,v),g=grain(u,v),f=sand(u,v)
    data[k]=255*(.44*c+.28*vein(u,v)+.16*g+.12*f)
    data[k+1]=255*(.52*grain(u,v*2+.28*c+.04*g)+.26*f+.22*random())
    data[k+2]=255*Math.max(0,(f+.25*g-.91)*3)
  }
  // Small arcs of pale calcite around darker cavities, at millimetre scale.
  for(let i=0;i<720;i++){
    const x=random()*size,y=random()*size,r=1+random()**3*7,angle=random()*6.28
    const span=.6+random()*3.5
    for(let t=0;t<span;t+=.4/r){
      const dx=r*Math.cos(t),dy=r*.54*Math.sin(t)
      const a=Math.round(x+dx*Math.cos(angle)-dy*Math.sin(angle))&(size-1)
      const b=Math.round(y+dx*Math.sin(angle)+dy*Math.cos(angle))&(size-1)
      data[4*(a+b*size)+3]=220
    }
  }
  limestone=new T.DataTexture(data,size,size)
  limestone.wrapS=limestone.wrapT=T.RepeatWrapping
  limestone.generateMipmaps=true
  limestone.minFilter=T.LinearMipmapLinearFilter
  limestone.magFilter=T.LinearFilter
  limestone.anisotropy=4
  limestone.needsUpdate=true
  return limestone
}

export function dressMasonry(material,finish='ashlar'){
  material.roughness=finish==='carved' ? .72 : .89
  material.onBeforeCompile=shader=>{
    shader.uniforms.stoneWetness=stoneWetness
    shader.uniforms.minerals={value:mineralSample()}
    shader.uniforms.carved={value:finish==='carved'}
    const varyings='varying vec3 stonePoint; varying vec3 stoneLocal; varying float stoneBase;\n'
    shader.vertexShader=varyings+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      stonePoint=(instanceMatrix*vec4(position,1.)).xyz;
      stoneLocal=position*vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      stoneBase=instanceMatrix[3].y-length(instanceMatrix[1].xyz)*.5;`)
    shader.fragmentShader=varyings+`
      uniform sampler2D minerals;
      uniform bool carved;
      uniform float stoneWetness;
      float blockHash(vec2 cell){
        vec3 h=fract(cell.xyx*vec3(.1031,.1030,.0973));
        h+=dot(h,h.yzx+33.33);
        return fract((h.x+h.y)*h.z);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec3 p=stonePoint;
      vec3 faceDir=abs(normalize(cross(dFdx(stoneLocal),dFdy(stoneLocal))));
      bool terrace=abs(normalize(cross(dFdx(p),dFdy(p))).y)>.7;
      vec2 plane=terrace ? p.xz : vec2(faceDir.x>faceDir.z?stoneLocal.z:stoneLocal.x,p.y);
      vec2 pitch=terrace ? vec2(1.26,.81) : vec2(1.42,.59);
      vec2 grid=plane/pitch;
      vec2 footprint=max(fwidth(plane),vec2(.0001));
      float scale=max(footprint.x,footprint.y);
      float fade=1.-smoothstep(.05,.52,scale);
      grid.x+=.5*mod(floor(grid.y),2.);
      vec2 cell=floor(grid);
      float block=carved?.58:blockHash(cell);
      vec2 st=plane+vec2(block*7.21,block*3.33);
      vec2 du=dFdx(plane),dv=dFdy(plane);
      vec4 grit=textureGrad(minerals,st*.84,du*.84,dv*.84);
      vec2 bedScale=terrace?vec2(.31,.43):vec2(.24,.77);
      vec4 bed=textureGrad(minerals,st*bedScale,du*bedScale,dv*bedScale);
      vec2 edge=(.5-abs(fract(grid)-.5))*pitch;
      edge+=(grit.g-.5)*.014+(bed.g-.5)*.009;
      vec2 bevel=smoothstep(vec2(.004),vec2(.023)+footprint*.7,edge);
      float inset=carved?1.:mix(1.,bevel.x*bevel.y,fade);
      float pores=grit.b*(carved?.35:1.);
      float fossils=grit.a+.35*bed.a;
      float patina=.77+.24*bed.r+.14*(grit.g-.5)+.12*(bed.g-.5);
      vec3 chalk=mix(vec3(.79,.68,.54),vec3(.95,.93,.87),block);
      vec3 matrixColor=chalk*patina*(1.-.53*pores)+fossils*vec3(.3,.28,.22);
      matrixColor*=mix(.4,1.,inset);
      float heightMM=8.*inset+2.2*bed.r+.75*grit.g-1.9*pores+.65*fossils;
      if(terrace && !carved){
        float ring=length(p.xz);
        float axis=abs(sin(atan(p.x,p.z)*3.))*ring/3.;
        float stripe=1.-smoothstep(.085,.107+scale,abs(axis-4.5));
        matrixColor=mix(matrixColor,vec3(.032,.23,.2)*patina,stripe*fade);
        float shadow=min(abs(ring-112.),min(abs(ring-196.),abs(ring-285.)));
        matrixColor*=1.-.28*(1.-smoothstep(10.,16.,shadow))*smoothstep(7.,13.,axis);
      }else{
        float foot=1.-smoothstep(.0,1.45,p.y-stoneBase+.55*(bed.r-.5));
        matrixColor*=mix(vec3(1.),vec3(.62,.68,.64),foot);
      }
      float wet=stoneWetness*(terrace?1.:.38)*smoothstep(.05,.65,bed.r+.28);
      diffuseColor.rgb*=matrixColor*mix(vec3(1.),vec3(.58,.64,.69),wet);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+.11*(grit.g-.5)+.1*pores-.18*fossils-.54*wet,.21,1.);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition);
        vec3 rx=cross(sy,normal), ry=cross(normal,sx);
        float det=dot(sx,rx);
        vec3 gradient=(rx*dFdx(heightMM)+ry*dFdy(heightMM))*.001;
        normal=normalize(normal-sign(det)*gradient/max(abs(det),.0000001));`)
  }
}
