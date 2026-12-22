import * as T from '../vendor/three.module.js';

// Rest positions sampled along the trailing edges of the atlas meshes.
// The rows use different wing bones so the vanes follow wrist flexion.
const wingRows={
  Archaeopteryx:[
    ['upper',.236,.342,.084,.108,.168,.154,7],
    ['outer',.331,.545,.108,-.29,.154,.196,9],
    ['feathers',.508,.704,-.23,-.612,.188,.219,8],
  ],
  Microraptor:[
    ['upper',.203,.448,.085,.109,.094,.101,8],
    ['outer',.424,.697,.117,.139,.102,.125,10],
    ['feathers',.663,.913,.139,.145,.119,.201,9],
  ],
};

function plumageMaterial(taxon,clock,phase,visibility) {
  const microraptor=taxon==='Microraptor';
  const material=new T.MeshPhysicalMaterial({
    side:T.DoubleSide,vertexColors:true,roughness:.61,alphaHash:true,
    sheen:.25,sheenColor:new T.Color(microraptor?'#58768c':'#ad8667'),
    sheenRoughness:.69,iridescence:microraptor?.28:.03,iridescenceIOR:1.27,
    iridescenceThicknessRange:[145,279],
  });
  material.customProgramCacheKey=()=>`reel-feather-vane-${microraptor}`;
  material.onBeforeCompile=shader=>{
    shader.uniforms.plumeTime=clock;
    shader.uniforms.plumePhase={value:phase};
    shader.uniforms.plumeVisibility=visibility;
    shader.vertexShader=`attribute vec3 plumeCoord;
      varying vec3 vPlume;
      uniform float plumeTime,plumePhase;
    `+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vPlume=plumeCoord;
      float bend=sin(plumeTime*17.+plumePhase+plumeCoord.z*6.283);
      transformed.z+=.009*bend*plumeCoord.x*plumeCoord.x;
      transformed.x+=.004*bend*plumeCoord.x*plumeCoord.x;
    `);
    shader.fragmentShader=`varying vec3 vPlume;
      uniform float plumeVisibility;
    `+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      float s=vPlume.x, edge=abs(vPlume.y), id=vPlume.z;
      float barbPhase=s*144.-edge*18.+id*33.;
      float barbVisibility=1.-smoothstep(.28,1.15,fwidth(barbPhase));
      float barb=sin(barbPhase*6.283)*.5+.5;
      float rachis=(1.-smoothstep(.035,.115,edge))*(1.-smoothstep(.72,.99,s));
      float pigment=sin(6.283*(s*${microraptor?'2.3':'3.14'}+id*.31))*.5+.5;
      float wear=smoothstep(.55,1.,s)*(.45+.55*sin(id*24.+4.*vPlume.y));
      diffuseColor.rgb*=.88+.19*pigment+.16*barb*barbVisibility+.24*rachis+.10*wear;
      diffuseColor.a*=plumeVisibility;
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.15*wear-.15*rachis,.29,.86);
    `);
  };
  return material;
}

function vane(points,coords,colors,origin,tip,width,seed,color,bone,body) {
  const axis=tip.clone().sub(origin);
  const cross=new T.Vector3(-axis.z,0,axis.x).normalize();
  const p=new T.Vector3();
  const rows=8, columns=4;
  function vertex(row,col){
    const t=row/rows,v=2*col/columns-1;
    const edge=Math.pow(Math.sin(Math.PI*(.11+.89*t)),.72);
    p.copy(origin).addScaledVector(axis,t).addScaledVector(cross,v*width*edge*(v<0?.77:1.17));
    p.y+=.023*Math.sin(Math.PI*t)*(1-v*v)-.012*t*t;
    bone.worldToLocal(body.localToWorld(p));
    points.push(p.x,p.y,p.z);
    coords.push(t,v,seed);
    const shade=.90+.16*t+.10*(1-Math.abs(v));
    colors.push(color.r*shade,color.g*shade,color.b*shade);
  }
  for(let row=0;row<rows;row++){
    for(let col=0;col<columns;col++){
      vertex(row,col);vertex(row+1,col);vertex(row,col+1);
      vertex(row,col+1);vertex(row+1,col);vertex(row+1,col+1);
    }
  }
}

function fitVanedFeathers(bone,material,vertices,coords,colors) {
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('plumeCoord',new T.Float32BufferAttribute(coords,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Layered flight feathers';
  mesh.castShadow=true;
  mesh.receiveShadow=true;
  bone.add(mesh);
}

export function addFlightFeathers(body,taxon,clock,phase,visibility) {
  const edges=wingRows[taxon];
  if(!edges)return;
  const material=plumageMaterial(taxon,clock,phase,visibility);
  const cold=taxon==='Microraptor';
  const base=new T.Color(cold?'#172633':'#39291d');
  const buff=new T.Color(cold?'#303c48':'#886442');
  const color=new T.Color();
  body.updateWorldMatrix(true,true);
  for(const [side,sign] of [['left',-1],['right',1]]){
    for(const [part,x0,x1,y0,y1,z0,z1,count] of edges){
      const bone=body.getObjectByName(side+'_wing_'+part);
      if(!bone)continue;
      const vertices=[],coords=[],colors=[];
      for(let row=0;row<2;row++){
        for(let i=0;i<count;i++){
          const t=(i+.48)/count;
          const seed=((i+row*13+part.length*4)*.382962)%1;
          const x=T.MathUtils.lerp(x0,x1,t);
          const y=T.MathUtils.lerp(y0,y1,t);
          const z=T.MathUtils.lerp(z0,z1,t);
          const shortening=row===0?0:.051;
          const origin=new T.Vector3(x*sign,y+.021+row*.015,z+.100);
          const tip=new T.Vector3((x+.026+t*.017)*sign,y-.013+row*.012,z-.049+shortening);
          color.copy(base).lerp(buff,.17+seed*.62);
          vane(vertices,coords,colors,origin,tip,.018+(1-t)*.008,seed,color,bone,body);
        }
      }
      fitVanedFeathers(bone,material,vertices,coords,colors);
    }
    const leg=body.getObjectByName(side+'_leg_foot');
    if(cold&&leg){
      const vertices=[],coords=[],colors=[];
      for(let i=0;i<7;i++){
        const t=(i+.5)/7;
        const seed=(i*.61287)%1;
        const origin=new T.Vector3(sign*(.134+.051*t),-.266-.216*t,.096-.10*t);
        const tip=new T.Vector3(sign*(.288+.069*t),-.337-.158*t,-.098-.204*t);
        color.copy(base).lerp(buff,.23+seed*.43);
        vane(vertices,coords,colors,origin,tip,.019,seed,color,leg,body);
      }
      fitVanedFeathers(leg,material,vertices,coords,colors);
    }
  }
}
