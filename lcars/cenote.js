import {stoneMaterial,poolSurface} from './xibalba/surfaces.js?v=photo1'
// Interpretive chamber beneath El Castillo. Local metres, plaza at y=0.
// Geometry and water level are illustrative, as in the karst cutaway.
import * as T from './vendor/three.module.js';
export function createCenote(){
 const cave=new T.Group();
 cave.name='Inferred cenote';
 // Layered limestone grain shared by the walls and hanging formations.
 const pixels=new Uint8Array(512*512*4);
 for(let j=0;j<512;j++)for(let i=0;i<512;i++){
   const u=i*Math.PI/256,v=j*Math.PI/256;
   const band=v*29+2*Math.sin(u*5+Math.sin(v*9))+Math.cos(u*12+v*7);
   const value=190+22*Math.sin(band)+14*Math.cos(3*band+u*11)+
     13*Math.sin(u*81+v*59)*Math.cos(v*120)+24*Math.sin(i*57.13+j*89.12+i*j*17.4);
   pixels.set([value,value,value,255],4*(j*512+i));
 }
 const grainMap=new T.DataTexture(pixels,512,512);
 grainMap.wrapS=grainMap.wrapT=T.RepeatWrapping;
 grainMap.repeat.set(6,3);grainMap.magFilter=T.LinearFilter;
 grainMap.minFilter=T.LinearMipMapLinearFilter;grainMap.generateMipmaps=true;grainMap.needsUpdate=true;
 const wall=new T.SphereGeometry(1,156,88);
 const p=wall.attributes.position, colors=[],v=new T.Vector3(),c=new T.Color();
 const {sin,cos}=Math;
 for(let i=0;i<p.count;i++){
   v.fromBufferAttribute(p,i);
   const x=v.x*14,y=v.y*8,z=v.z*16;
   const bed=y+.43*sin(x*.46)+.18*cos(z*.85);
   const grain=sin(x*6+cos(z*8))*cos(y*10+sin(z*7));
   const ribs=.43*sin(bed*2.7)+.17*sin(bed*7.1)+.075*grain;
   const r=1+.056*cos(z*.91+x*.5)*sin(x*.52-y*.7)+ribs*.065;
   p.setXYZ(i,x*r,y*r-11,z*r);
   c.setHex(0x8b6244).lerp(new T.Color(0xe5c598),.49+.24*sin(bed*3)+grain*.12)
    .lerp(new T.Color(0x186669),T.MathUtils.smoothstep(-y,-1.5,2.3));
   colors.push(c.r,c.g,c.b);
 }
 wall.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 wall.computeVertexNormals();
 cave.add(new T.Mesh(wall,Object.assign(stoneMaterial(),{bumpMap:grainMap,bumpScale:.065,side:T.BackSide,vertexColors:true})));
 const calcite=new T.ConeGeometry(1,1,14,12);
 const verts=calcite.attributes.position;
 for(let i=0;i<verts.count;i++){
   const t=verts.getY(i)+.5;
   const r=(1+.13*sin(i*7.37))*(1-.55*sin(t*Math.PI));
   verts.setXYZ(i,verts.getX(i)*r+.08*sin(t*5),verts.getY(i),verts.getZ(i)*r);
 }
 calcite.computeVertexNormals();
 const spikes=new T.InstancedMesh(calcite,stoneMaterial('rock',0xc8b294),340);
 let seed=483;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const tip=new T.Object3D();
 for(let i=0;i<340;i++){
   const a=random()*Math.PI*2,r=.48+random()*.46,h=.7+random()**2*3.6;
   tip.position.set(14*r*cos(a),-10+8*Math.sqrt(1-r*r)-h/2,16*r*sin(a));
   tip.scale.set(.1+h*.12,h+1.8,.16+h*.08);
   tip.rotation.set(0,a,Math.PI+.09*sin(i));tip.updateMatrix();spikes.setMatrixAt(i,tip.matrix);
 }
 cave.add(spikes);
 const pool=new T.PlaneGeometry(34,36,180,180);
 const q=pool.attributes.position;
 for(let i=0;i<q.count;i++){
   const x=q.getX(i),z=q.getY(i);
   q.setZ(i,.024*sin(x*4+sin(z*3))+.015*cos(z*7+x*2)+.009*sin(x*9-z*5));
 }
 pool.computeVertexNormals();
 const lake=new T.Mesh(pool,poolSurface(0,0,14,'cave'));
 lake.material.transparent=true
 cave.userData.water=lake.material
 lake.rotation.x=-Math.PI/2;lake.position.y=-12;cave.add(lake);
 for(const [x,y,z,color,power] of [[-6,-9,-5,0x50ffef,75],[5,-7,3,0xffcc85,56],[0,-10,8,0x5ae9ff,45]]){
   const light=new T.PointLight(color,power,21);light.position.set(x,y,z);cave.add(light);
 }
 // Limestone pinnacles leave the submerged holding circuit clear.
 const pinnacles=new T.InstancedMesh(calcite,stoneMaterial('rock',0x7da29e),120)
 for(let i=0;i<120;i++){
   const a=i*2.39996,r=i<26?random()*1.6:7.1+random()*2.4
   const height=1.5+random()*3.8
   tip.position.set(r*cos(a),-18.25+height*.5,r*sin(a))
   tip.rotation.set(0,a,.13*sin(i))
   tip.scale.set(.28+height*.13,height,.29+height*.12)
   tip.updateMatrix()
   pinnacles.setMatrixAt(i,tip.matrix)
 }
 cave.add(pinnacles)
 const reflection=new T.PointLight(0x63fdef,52,14)
 reflection.position.set(0,-12.6,0)
 cave.add(reflection)
 cave.visible=false;
 return cave;
}
