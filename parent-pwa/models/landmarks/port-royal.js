import * as THREE from '../../vendor/three.module.js';

// Interpretive street block. Dimensions and layout are illustrative.
export function buildPortRoyal() {
  const site = new THREE.Group();
  site.name = 'Port Royal · interpretive 1692 waterfront';
  const materials = new Map();
  function mat(color) {
    if (!materials.has(color)) materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.9}));
    return materials.get(color);
  }
  function box(x,y,z,w,h,d,c) {
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c));
    mesh.position.set(x,y+h/2,z); site.add(mesh); return mesh;
  }
  const brick=0x994f36, mortar=0xc09a72, timber=0x593c29, roof=0x794337;
  box(0,-3,0,118,3,82,0xab916b);
  box(0,-2.6,44,118,2.6,8,brick);
  box(0,-1.5,56,118,.2,22,0x398c98);
  box(0,0,0,104,.08,11,0xb6a187);
  // Paving stones along the street and raised footways.
  for(let x=-51;x<52;x+=2) {
    for(const z of [-6,6]) box(x,0,z,1.94,.25,1.6,((x+51)%6===0)?mortar:0xa99174);
    for(let z=-4;z<=4;z+=2) {
      if ((x+z)%4===0) box(x,.08,z,1.94,.035,1.9,0xbba98d);
    }
  }
  function house(x,z,w,d,h,face) {
    // Build each façade in local coordinates, leaving a real doorway and windows.
    const start=site.children.length;
    const wall=0.42, door=1.65, dh=2.65;
    box(x-w/2+wall/2,0,z,wall,h,d,brick);
    box(x+w/2-wall/2,0,z,wall,h,d,brick);
    box(x,0,z-d/2+wall/2,w,h,wall,brick);
    const front=z+d/2-wall/2;
    const segment=(a,b,y,height,c=brick)=>box(x+(a+b)/2,y,front,b-a,height,wall,c);
    segment(-w/2,-door/2,0,1.15);
    segment(door/2,w/2,0,1.15);
    const winW=Math.min(1.25,(w-door)/5);
    for(const [left,right,center] of [[-w/2,-door/2,-w*.31],[door/2,w/2,w*.31]]) {
      const l=center-winW/2,r=center+winW/2;
      segment(left,l,1.15,1.5);
      segment(r,right,1.15,1.5);
      box(x+center,1.12,front,winW+.2,.16,.62,timber);
    }
    segment(-w/2,w/2,dh,h-dh);
    box(x,dh-.03,front,door+.32,.22,.65,timber);
    if(h>5) {
      box(x,3.45,front,w+.14,.19,.6,timber);
      for(let xx=-w/2+1;xx<w/2-.5;xx+=2) {
        box(x+xx,4.05,front+.24,.9,1.25,.12,timber);
        box(x+xx,4.15,front+.32,.65,1.02,.08,0x76908a);
      }
    }
    // Two sloped roof planes with solid triangular gables.
    const rise=d*.27, slope=Math.atan2(rise,d/2), len=Math.hypot(d/2+.45,rise);
    for(const side of [-1,1]) {
      const m=box(x,h+rise/2-.09,z+side*d/4,w+.85,.22,len,roof);
      m.rotation.x=side*slope;
    }
    box(x,h+rise-.08,z,w+.9,.25,.35,timber);
    box(x-w*.32,h,z-d*.2,.8,rise+1,.8,brick);
    if(face<0) {
      const group=new THREE.Group();
      const parts=site.children.slice(start);
      group.position.set(x,0,z);
      for(const p of parts){p.position.x-=x;p.position.z-=z;group.add(p);}
      group.rotation.y=Math.PI;
      site.add(group);
    }
  }
  for(const side of [-1,1]) {
    let x=-49;
    for(let i=0;i<7;i++) {
      const w=[12,14,11,15,12,13,12][i],d=[12,13,11,14,12,13,11][i];
      house(x+w/2,side*(7+d/2),w,d,i%3===1?6.3:4.1,side>0?-1:1);
      x+=w+1.1;
    }
  }
  // Wharf piles and cargo.
  for(let x=-48;x<=48;x+=6) {
    box(x,-2.8,49,.42,3.2,.42,timber);
    if(x%12===0) {
      box(x,.02,43,1.3,1.2,1.3,timber);
      box(x+1.5,.02,44,1,1,1,mortar);
    }
  }
  for(let x=-52;x<=52;x+=4) box(x,.02,37,.28,1,.28,timber);
  const points=[
    [0,3,55],[0,2.6,42],[0,2.2,27],[0,2.2,10],
    [0,2.2,-8],[0,2.2,-24],[0,2.2,-35],[-25,3,-35],[-45,5,-26]
  ].map(p=>new THREE.Vector3(...p));
  // Batch the repeated masonry and paving for smooth flight.
  site.updateMatrixWorld(true);
  const batches=new Map();
  site.traverse(part=>{
    if(!part.isMesh) return;
    if(!batches.has(part.material)) batches.set(part.material,[]);
    const {width,height,depth}=part.geometry.parameters;
    batches.get(part.material).push(part.matrixWorld.clone().multiply(new THREE.Matrix4().makeScale(width,height,depth)));
  });
  site.clear();
  const cube=new THREE.BoxGeometry(1,1,1);
  for(const [material,matrices] of batches) {
    // Box geometry dimensions are baked into each original mesh.
    const batch=new THREE.InstancedMesh(cube,material,matrices.length);
    matrices.forEach((matrix,i)=>batch.setMatrixAt(i,matrix));
    batch.instanceMatrix.needsUpdate=true;
    site.add(batch);
  }
  site.userData.path=new THREE.CatmullRomCurve3(points);
  return site;
}
