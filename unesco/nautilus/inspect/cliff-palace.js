import * as T from '/lcars/vendor/three.module.js';
import {scale,yaw,east,south,floor} from './palace-frame.js?v=1';

// Approximate transcription of R. G. Fuller, plate 8 in Fewkes (1911).
// https://www.gutenberg.org/files/42266/42266-h/images/dp038_pg022pa.jpg
export function palace(data,metres){
  const g=new T.Group();
  g.name='Cliff Palace';
  g.userData.ownMaterials=true;
  g.scale.setScalar(1/metres);
  g.position.set(east/metres,floor/metres,south/metres);
  g.rotation.y=yaw;
  let seed=27;
  function rand(){seed=seed*16807%2147483647;return seed/2147483647}
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#795035';ctx.fillRect(0,0,256,256);
  for(let j=0;j<256;j+=16)for(let i=-50;i<256;){
    const w=21+rand()*35;
    ctx.fillStyle='hsl('+(28+rand()*8)+' 43% '+(54+rand()*24)+'%)';
    ctx.fillRect(i,j,w-1,14+rand());i+=w;
  }
  for(let i=0;i<24000;i++){
    ctx.fillStyle=rand()<.5?'#44190024':'#ffebcf30';
    ctx.fillRect(rand()*256,rand()*256,1,1);
  }
  const map=new T.CanvasTexture(canvas);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.colorSpace=T.SRGBColorSpace;
  const pos=[],uv=[],rgb=[];
  function face(a,b,c,d,tint,w,h){
    const col=new T.Color(tint);
    for(const p of [a,b,c,a,c,d]){pos.push(...p);rgb.push(col.r,col.g,col.b)}
    uv.push(0,0,w,0,w,h,0,0,w,h,0,h);
  }
  const X=u=>(u-380)*scale,Z=v=>(v-180)*scale;
  function wall(x,z,r,a,b,h,tower=false){
    const point=(angle,y,size=r)=>[x+size*Math.cos(angle),y,z+size*Math.sin(angle)];
    const shade=rand()*.16+.82;
    const color=new T.Color(shade,shade*.95,shade*.88);
    face(point(a,-.32),point(b,-.32),point(b,h),point(a,h),color,2*r*Math.sin((b-a)/2)/3,(h+.32)/3);
    for(let y=.78;y<h-1.15;y+=2.2){
      if(tower===null||(!tower&&rand()<.34))continue;
      const mid=(a+b)/2,half=Math.min(.29/r,.36*(b-a));
      const slit=(angle,height)=>point(angle,height,(r*Math.cos((b-a)/2)+.025)/Math.cos(half));
      face(slit(mid-half,y),slit(mid+half,y),slit(mid+half,y+1),slit(mid-half,y+1),0x291b13,.18,.32);
    }
  }
  function room(u,v,size,h,angle=0,n=4){
    const x=X(u),z=Z(v),r=size*scale/(2*Math.cos(Math.PI/n));
    for(let i=0;i<n;i++){
      const a=angle+(2*i-1)*Math.PI/n,b=a+2*Math.PI/n;
      wall(x,z,r,a,b,h+rand()*.17,n>4 ? (i%4===0 ? true : null) : false);
    }
  }
  // Chamber blocks grouped along the curved back wall. Heights are illustrative.
  for(const [u,v,count,size,angle,levels] of [
    [112,328,3,21,-1.44,1],[162,251,3,22,-1.29,2],[191,202,2,20,-1.28,1],
    [201,126,5,21,-.4,1],[231,146,3,24,-.38,2],[295,88,6,16,-.09,1],
    [334,110,2,18,-1.38,3],[383,116,2,20,-1.3,3],[408,116,2,18,.09,1],
    [468,99,3,18,.1,1],[513,118,4,15,.6,2],[485,183,3,14,.06,1],
    [546,162,4,15,.39,2],[590,169,2,17,.57,2],[618,206,3,14,.47,1],
    [300,142,3,14,1.22,2],[247,162,2,14,-.46,2],[397,189,2,13,-1.43,1]
  ])for(let i=0;i<count;i++)room(u+i*size*Math.cos(angle),v+i*size*Math.sin(angle),size,levels*2.15-rand()*.95,angle);
  room(503,143,21,8.2,.52);
  room(432,137,20,6.5,0,16);
  const courts=[[642,244,12],[607,226,16],[565,195,17],[625,176,16],[551,136,16],[509,207,17],[454,206,15],[419,191,15],[375,201,14],[469,139,17],[399,143,15],[368,165,14],[358,116,13],[326,151,16],[334,183,16],[281,182,14],[229,198,14],[226,166,13],[202,268,15],[178,312,14],[135,355,19],[137,419,17]];
  // Retaining walls step down toward the canyon. Leave the chambers open.
  const terrace=new T.Shape();
  const outline=[[77,380],[87,284],[144,266],[150,180],[188,102],[321,37],[451,43],[586,109],[667,183],[665,268],[510,242],[392,226],[294,225],[228,273],[205,294],[166,344],[165,449],[109,448]];
  for(const [i,[u,v]] of outline.entries())terrace[i?'lineTo':'moveTo'](X(u),-Z(v));
  terrace.closePath();
  for(const [u,v,r] of courts){
    const hole=new T.Path();
    hole.absarc(X(u),-Z(v),(r-2)*scale,0,Math.PI*2,true);
    terrace.holes.push(hole);
  }
  const base=new T.ExtrudeGeometry(terrace,{depth:1.25,bevelEnabled:false,curveSegments:12});
  base.rotateX(-Math.PI/2);base.translate(0,-.64,0);
  const uvBase=base.attributes.uv;
  for(let i=0;i<uvBase.count;i++)uvBase.setXY(i,uvBase.getX(i)/3,uvBase.getY(i)/3);
  g.add(new T.Mesh(base,new T.MeshStandardMaterial({map:map.clone(),color:0xd7c4a7})));
  for(const [u,v,r] of courts){
    const x=X(u),z=Z(v);
    for(let i=0;i<24;i++){
      const p=(j,h,d)=>[x+Math.cos(j*Math.PI/12)*d*scale,h,z+Math.sin(j*Math.PI/12)*d*scale];
      const a=p(i,.83,r),b=p(i+1,.83,r),c=p(i+1,.83,r-3),d=p(i,.83,r-3);
      face(p(i,-.28,r),p(i+1,-.28,r),b,a,0xe8ccaf,.22,.4);
      face(a,b,c,d,0xffe5c5,.2,.12);
      face(d,c,p(i+1,.04,r-3),p(i,.04,r-3),0x765244,.2,.3);
      face(p(i,.04,r-3),p(i+1,.04,r-3),[x,.04,z],[x,.04,z],0x41291c,.2,.2);
    }
  }
  // Blend a rolled sandstone brow back into the rim. The survey records
  // the outer cliff only, so this soffit is an interpretive profile.
  function brow(u,j){
    const arch=Math.sin(Math.PI*(u-156)/520);
    const back=53+.0015*(u-380)**2;
    const reach=-68+arch*(212+11*Math.sin(u*.065)+4*Math.cos(u*.28));
    const a=Math.PI*j/24;
    return [X(u),14.5-5.1*Math.cos(a)+.44*Math.sin(u*.074)+.11*Math.cos(j*1.5+u*.26),
      Z(back-82+(82+reach)*Math.sin(a)+2*Math.cos(u*.44+j*.2))];
  }
  for(let u=156;u<676;u+=4)for(let j=0;j<24;j++){
    const light=(.32+.62*Math.sin(j*Math.PI/48))*(.94+.06*Math.sin(j*3)+rand()*.06);
    face(brow(u,j),brow(u+4,j),brow(u+4,j+1),brow(u,j+1),new T.Color(light,.87*light,.68*light),.12,.04);
  }
  const geo=new T.BufferGeometry();
  for(const [key,array,size] of [['position',pos,3],['uv',uv,2],['color',rgb,3]])geo.setAttribute(key,new T.Float32BufferAttribute(array,size));
  geo.computeVertexNormals();
  g.add(new T.Mesh(geo,new T.MeshStandardMaterial({map,vertexColors:true,side:T.DoubleSide})));
  return g;
}
