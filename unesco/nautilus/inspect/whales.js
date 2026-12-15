import * as T from '/lcars/vendor/three.module.js';

// Interpretive fossil beds. Vertebral column lengths after Gingerich et al.
// https://doi.org/10.1371/journal.pone.0225391. Individual bone
// positions are inferred from the field photographs in the Science drawer.
export function whales(data,metres,sample){
  const group=new T.Group();
  group.name='Whale Valley fossil trail';
  group.userData.ownMaterials=true;
  group.scale.setScalar(1/metres);
  const height=(x,z)=>sample(x/metres,z/metres)*metres;
  let seed=1186;
  const rand=()=> (seed=seed*16807%2147483647)/2147483647;
  const canvas=n=>{const c=document.createElement('canvas');c.width=c.height=n;return c};
  const bed=canvas(1536),ctx=bed.getContext('2d');
  const stone=canvas(128),grain=stone.getContext('2d');
  grain.fillStyle='#ead7ad';grain.fillRect(0,0,128,128);
  for(let i=0;i<4800;i++){
    grain.fillStyle=rand()<.5?'#512a1548':'#fff2cc75';
    grain.fillRect(rand()*128,rand()*128,1+rand()*3,1+rand());
  }
  const texture=new T.CanvasTexture(stone);
  texture.colorSpace=T.SRGBColorSpace;
  const bone=new T.IcosahedronGeometry(1,2);
  const points=bone.attributes.position;
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),y=points.getY(i),z=points.getZ(i);
    const r=1+.065*Math.sin(x*12+y*7)*Math.sin(z*6+x*4);
    points.setXYZ(i,x*r,y*r,z*r);
  }
  bone.computeVertexNormals();
  const pieces=new T.InstancedMesh(bone,new T.MeshStandardMaterial({
    map:texture,bumpMap:texture,bumpScale:.015,roughness:.95
  }),2400);
  const obj=new T.Object3D(),color=new T.Color();
  let count=0;
  ctx.translate(768,768);ctx.scale(64,64);
  function piece(x,z,y,l,h,w,angle,tint=0xb89268){
    obj.position.set(x,height(x,z)+y,z);
    obj.rotation.set(.1*rand(),-angle,.09*(rand()-.5),'YXZ');
    obj.scale.set(l,h,w);
    obj.updateMatrix();
    pieces.setMatrixAt(count,obj.matrix);
    pieces.setColorAt(count++,color.setHex(tint).multiplyScalar(.72+rand()*.4));
    ctx.save();ctx.translate(x+.025,z+.025);ctx.rotate(angle);
    ctx.scale(l*1.35+.025,w*1.42+.025);
    const shade=ctx.createRadialGradient(0,0,0,0,0,1);
    shade.addColorStop(0,'#3e251aaa');shade.addColorStop(1,'#69482a00');
    ctx.fillStyle=shade;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  function skeleton(large){
    const unit=large?1:.57;
    const length=large?15:3.8;
    const headX=large?-7.4:5.65;
    const curve=t=>large?-1.6+1.35*Math.sin(t*4.6):.28+.31*Math.sin(t*5);
    const axis=t=>Math.atan2(curve(t+.001)-curve(t-.001),.002*length);
    function place(t,u,v,y,l,h,w,turn=0,tint){
      const a=axis(t),c=Math.cos(a),s=Math.sin(a);
      piece(headX+length*t+unit*(c*u-s*v),curve(t)+unit*(s*u+c*v),
        unit*y,unit*l,unit*h,unit*w,a+turn,tint);
    }
    // Flattened cranium, paired jaw branches, cheek arches and tooth rows.
    place(0,-.19,0,.085,.32,.18,.28);
    place(0,-.71,0,.06,.61,.11,.115);
    for(const side of [-1,1]){
      place(0,-.32,side*.25,.06,.27,.085,.055,-side*.19);
      place(0,-.83,side*.155,.038,.63,.075,.057,side*.14);
      place(0,-.43,side*.19,.10,.11,.054,.073,0,0x544032);
      for(let i=0;i<11;i++)place(0,-.60-i*.071,side*(.15-i*.008),.115,.031,.045,.023,.14,0xe0c99a);
    }
    // Cervicals and thoracics are short. The long lumbar centra distinguish
    // Basilosaurus. Bones become broad, low and short toward the fluke.
    const weights=Array.from({length:large?68:58},(_,i)=>i<7?.38:i<23?.72:i<46?(large?1.67:1):.66);
    const total=weights.reduce((a,b)=>a+b);
    let t=0;
    weights.forEach((weight,i)=>{
      const step=weight/total;
      const half=step*length/unit*.47;
      const r=.109*(1-.70*T.MathUtils.smoothstep(t,.62,1));
      const offset=.035*(rand()-.5);
      t+=step/2;
      place(t,0,offset,r*.64,half,r,r);
      for(const sign of [-1,1]){
        place(t,sign*half*.78,offset,r*.62,half*.22,r*1.12,r*1.14,0,0xc7aa81);
        if(t<.79)place(t,0,offset+sign*r*1.26,.043,half*.55,.044,r*.75,.15*sign);
      }
      if(t<.65)place(t,-.01,offset,.15,.045,.13,.035,.04);
      if(i>=7&&i<23){
        for(const side of [-1,1]){
          if(rand()<.19)continue;
          const span=.39+.68*Math.sin((i-6)*Math.PI/18);
          let x=0,z=side*.14;
          for(let j=1;j<=7;j++){
            const a=j/7,u=.31*a*a,v=side*(.14+span*a);
            place(t,(x+u)/2,(z+v)/2,.025+.057*Math.sin(a*Math.PI),
              Math.hypot(u-x,v-z)*.69,.031,.027,Math.atan2(v-z,u-x),0xceaa7c);
            x=u;z=v;
          }
        }
      }
      t+=step/2;
    });
  }
  skeleton(true);skeleton(false);
  for(let i=0;i<420;i++){
    const x=rand()*21-10.5,z=rand()*9-4.5,s=.01+.057*rand()**3;
    piece(x,z,.002,s,s*.59,s*.78,rand()*3,0xa87d50);
  }
  pieces.count=count;
  pieces.name='Basilosaurus and Dorudon';
  group.add(pieces);
  // Drape contact shading on the same sampled surface as the fossil bones.
  const patch=new T.PlaneGeometry(24,24,96,96).rotateX(-Math.PI/2);
  const p=patch.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,height(p.getX(i),p.getZ(i))+.006);
  const map=new T.CanvasTexture(bed);map.colorSpace=T.SRGBColorSpace;
  group.add(new T.Mesh(patch,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})));
  return group;
}
