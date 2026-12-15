import * as T from '/lcars/vendor/three.module.js';

// Bearings read clockwise from north on fig. 3, Bevins et al. (2024),
// doi:10.1016/j.jasrep.2024.104738. Dimensions distributed within fig. 5's
// ranges, not surveyed per stone. Negative lengths denote fallen slabs.
const stones=[
 [1,2.9,1.24],[8,2.2,1.1],[35,3.8,1.7],[40,2.7,.93],
 [68,3.1,1.2],[79,2.2,1.1],[86,.78,1.1],[92,2.8,1.1],
 [108,2.3,1.06],[112,2.5,.92],[130,-3.5,1.24],[138,2.8,1.05],
 [161,.31,.76],[166,-2.7,.87],[171,3.25,1.2],[176,4.6,1.36],
 [188,2.1,.9],[193,2.46,1.17],[199,.55,.65],[210,.74,.65],
 [216,.65,.74],[222,3.23,1.4],[228,3.72,1.17],[236,1.96,1],
 [243,-2.3,.94],[259,3.72,1.5],[264,.37,.88],[273,2.6,.77],
 [278,2.5,1.03],[285,.51,.71],[294,.4,.83],[300,.35,.74],
 [306,-3.1,1.1],[329,.58,1.2],[342,3.87,1.68]
];
export function ring(data,metres,sample){
  const group=new T.Group();
  group.name='Ring of Brodgar';
  group.userData.ownMaterials=true;
  group.scale.setScalar(1/metres);
  let seed=514;
  function random(){seed=seed*16807%2147483647;return seed/2147483647}
  const c=document.createElement('canvas');
  c.width=c.height=512;
  const ctx=c.getContext('2d');
  ctx.fillStyle='#8b7665';ctx.fillRect(0,0,512,512);
  for(let i=0;i<65000;i++){
    const r=random()**6*8+.25;
    ctx.fillStyle=random()<.5?'#32282b32':'#dad7b538';
    ctx.beginPath();ctx.ellipse(random()*512,random()*512,r*.65,r,0,0,Math.PI*2);ctx.fill();
  }
  for(let i=0;i<110;i++){
    const y=random()*512;
    ctx.strokeStyle='#2a1b1939';ctx.beginPath();ctx.moveTo(0,y);
    ctx.quadraticCurveTo(200,y+random()*6,512,y);ctx.stroke();
  }
  const map=new T.CanvasTexture(c);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;
  const pos=[],uv=[],colors=[];
  for(const [deg,length,w] of stones){
    const a=T.MathUtils.degToRad(deg),s=Math.sin(a),b=-Math.cos(a);
    const x=s*52,z=b*52;
    const h=length<0?.35:length,d=length<0?-length:.26+random()*.29;
    const y=sample(x/metres,z/metres)*metres;
    const tilt=(random()-.5)*.32,lean=(random()-.5)*.22;
    const tint=new T.Color().setHSL(.065+random()*.04,.09+random()*.2,.62+random()*.24);
    const rows=18,cols=16;
    const points=[];
    for(let j=0;j<=rows;j++){
      const t=j/rows;
      for(let i=0;i<cols;i++){
        const phi=2*Math.PI*i/cols;
        const edge=f=>Math.sign(f)*Math.pow(Math.abs(f),.44);
        const u=edge(Math.cos(phi)),v=edge(Math.sin(phi));
        const taper=1-.1*t-.18*t**12;
        const across=w*.5*u*taper+lean*t+.042*random();
        const radial=d*.5*v*taper+.036*random();
        points.push([x+b*across+s*radial,y-.42+t*(h+.42)+h*tilt*u*t**7+.055*random(),z-s*across+b*radial]);
      }
    }
    function vertex(i,j){
      pos.push(...points[j*cols+i%cols]);uv.push(i/cols*(w+d)*.86,j/rows*(h+.4)*.55);
      const fade=.62+.38*Math.min(1,j/6);
      colors.push(tint.r*fade,tint.g*fade,tint.b*fade);
    }
    for(let i=0;i<cols;i++){
      for(let j=0;j<rows;j++){
        vertex(i,j);vertex(i,j+1);vertex(i+1,j);
        vertex(i+1,j);vertex(i,j+1);vertex(i+1,j+1);
      }
      if(i>0&&i<cols-1){vertex(0,rows);vertex(i+1,rows);vertex(i,rows)}
    }
  }
  const geometry=new T.BufferGeometry();
  for(const [name,array,n] of [['position',pos,3],['uv',uv,2],['color',colors,3]])
    geometry.setAttribute(name,new T.Float32BufferAttribute(array,n));
  geometry.computeVertexNormals();
  group.add(new T.Mesh(geometry,new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.035,vertexColors:true,side:T.DoubleSide})));
  return group;
}
