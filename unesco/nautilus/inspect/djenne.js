import * as THREE from '/lcars/vendor/three.module.js';

// Great Mosque of Djenné. OSM relation 11916275 supplies the two rings and
// tower projections. Indicative profiles after Archnet 3465 and Smarthistory.
export function mosque(data,base){
  const [, ,points,rings,faces]=data;
  const xyz=[],uv=[],rgb=[];
  const adobe=0xd79d6d, clay=0xe3ac7e, earth=0xc58a59, palm=0x573725;
  const tint=new THREE.Color();
  // Texture in metres, preserving grain on the narrow engaged buttresses.
  function tri(a,b,c,col){
    tint.set(col);
    const u=b.map((q,i)=>q-a[i]),v=c.map((q,i)=>q-a[i]);
    const normal=u.map((_,i)=>Math.abs(u[(i+1)%3]*v[(i+2)%3]-u[(i+2)%3]*v[(i+1)%3]));
    const axis=normal.indexOf(Math.max(...normal));
    for(const pt of [a,b,c]){
      // Shared position noise keeps adjoining plaster faces closed.
      const [x,y,z]=pt;
      const amount=col===palm?0:.055;
      xyz.push(x+amount*Math.sin(y*2.5+z),y+amount*Math.sin(x*3+z*4),z+amount*Math.sin(x*4+y));
      uv.push(pt[(axis+1)%3]/3,pt[(axis+2)%3]/3);
      const light=(.52+.48*Math.min(1,Math.max(0,y-2)/5))*(.96+.04*Math.sin(x*13+z));
      rgb.push(tint.r*light,tint.g*light,tint.b*light);
    }
  }
  const quad=(a,b,c,d,col)=>{tri(a,b,c,col);tri(a,c,d,col)};
  function block(x,y,z,w,h,d,col,top=1){
    const ring=(v,k)=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([i,j])=>[x+i*w*k/2,v,z+j*d*k/2]);
    const lower=ring(y,1),upper=ring(y+h,top);
    quad(...upper,col);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      quad(lower[i],lower[j],upper[j],upper[i],col);
    }
  }
  // Terrace, steps and low outer parapet. Footing continues below grade.
  block(0,-4,-1.2,75,7,74,earth);
  for(const sign of [-1,1]){
    for(let k=0;k<12;k++)block(1.8,.01,-1.2+sign*(37.1+k*.39),5.8,3-k*.25,.43,clay);
    for(const x of [-21,22])block(x,3,-1.2+sign*36.7,30,.83,.55,adobe);
    block(sign*37.1,3,-1.2,.62,.8,74,adobe);
  }
  const vertex=(i,y)=>[points[i][0],y,points[i][1]];
  for(let k=0;k<faces.length;k+=3)tri(...faces.slice(k,k+3).map(i=>vertex(i,10)),clay);
  for(const ring of rings)for(let k=0;k<ring.length;k++){
    const i=ring[k],j=ring[(k+1)%ring.length];
    quad(vertex(i,3),vertex(i,10),vertex(j,10),vertex(j,3),adobe);
    const [x,z]=points[i],[X,Z]=points[j];
    const n=Math.ceil(Math.hypot(X-x,Z-z)/3.1);
    for(let a=0;a<n;a++){
      const t=a/n,px=x+(X-x)*t,pz=z+(Z-z)*t;
      block(px,3,pz,1.25,7.65,1.31,clay,.59);
      block(px,10.46,pz,.72,1.1,.79,adobe,.17);
      if(n>3){
        const wx=px+(X-x)*.5/n,wz=pz+(Z-z)*.5/n;
        block(wx,7.5,wz,.54,.78,.55,0x533421);
        block(px,6,pz,2.4,.13,.13,palm);
        block(px,8.3,pz,.14,.14,2.55,palm);
      }
    }
  }
  // East-facing mihrab towers. The rows of toron are permanent palm
  // timbers used when the community replasters the earthen walls.
  for(const [a,b,height] of [[2,3,15.6],[6,7,16],[10,11,15.6]]){
    const x=points[a][0]-2.84,z=(points[a][1]+points[b][1])*.5;
    block(x,3,z,6.7,height-3,6.55,clay,.71);
    for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
      if(!j&&!k)continue;
      block(x+j*2.1,height-.1,z+k*2.1,.68,1,.69,clay,.26);
    }
    block(x,height,z,1.58,1.9,1.58,adobe,.18);
    block(x,height+1.88,z,.23,.29,.23,0xfff3cb,.7);
    for(let j=0;j<7;j++){
      const y=5.1+j*1.52,ext=3.35-.075*(y-3);
      for(let k=-1.5;k<=1.5;k++){
        block(x+ext+.28,y,z+k*1.25,1.8,.17,.18,palm);
        for(const sign of [-1,1])block(x+k*1.28,y,z+sign*(ext+.26),.16,.16,1.75,palm);
      }
    }
  }
  for(const [x,z] of [[2.1,-27.6],[12.5,-26.4],[0,27.1]]){
    block(x,3,z,4.45,9,3.5,clay,.8);
    block(x,3,z+Math.sign(z)*1.58,1.9,3.8,.42,0x42291d,.77);
    for(const q of [-1,0,1])block(x+q*1.4,12,z,.58,1.2,.6,adobe,.16);
  }
  for(let x=0;x<=18;x+=3)for(let z=-21;z<=21;z+=3){
    block(x,10,z,.58,.21,.58,earth,.86);
    block(x,10.2,z,.45,.19,.45,0x8b5034,.53);
  }
  const pixels=new Uint8Array(256*256*4);
  let seed=116;
  for(let i=0;i<pixels.length;i+=4){
    seed=seed*16807%2147483647;
    const x=i/4%256,y=i>>10;
    const a=Math.PI/128;
    const tone=202+seed%32+10*Math.sin(5*a*x+2*Math.sin(a*y))*Math.cos(8*a*y)+
      7*Math.sin(a*(10*x+16*y))+4*Math.cos(a*(43*x-51*y));
    pixels.set([tone,tone,tone,255],i);
  }
  const map=new THREE.DataTexture(pixels,256,256);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.magFilter=THREE.LinearFilter;map.minFilter=THREE.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  const geo=new THREE.BufferGeometry();
  for(const [key,list,size] of [['position',xyz,3],['color',rgb,3],['uv',uv,2]])
    geo.setAttribute(key,new THREE.Float32BufferAttribute(list,size));
  geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({map,bumpMap:map,bumpScale:.065,roughness:1,vertexColors:true,side:THREE.DoubleSide}));
  mesh.name='Great Mosque of Djenné';
  mesh.position.y=base;
  return mesh;
}
