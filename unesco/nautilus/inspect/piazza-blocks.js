import * as THREE from '/lcars/vendor/three.module.js';

export async function streetData(id, signal) {
  const response = await fetch('surfaces/blocks-' + id + '.json', {signal, priority:'low'});
  if (!response.ok) throw new Error('Missing surrounding buildings');
  return response.json();
}

function pattern(roof) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  function rect(color,x,y,w,h) {
    ctx.fillStyle=color;
    ctx.fillRect(x,y,w,h);
  }
  rect('#fffdf8',0,0,128,128);
  if (roof) {
    for (let i=0;i<16;i++) {
      rect('#c0aea4',8*i,0,2,128);
      rect('#ede1db',8*i+2,0,2,128);
    }
    for (let j=0;j<8;j++) rect('#b9a59d',0,16*j,128,1);
  } else {
    rect('#dfd6ca',0,0,128,5);
    rect('#c7bfb1',35,25,58,81);
    rect('#504f46',39,29,50,73);
    rect('#303634',43,32,42,68);
    for (const x of [16,91]) {
      rect('#575f52',x,29,21,74);
      for(let y=31;y<102;y+=4) rect('#40483e',x,y,21,1);
    }
    rect('#8f8678',63,32,2,68);
    rect('#999284',42,64,44,2);
    rect('#b2a493',32,103,64,7);
    rect('#fffdf9',32,103,64,3);
  }
  const tex=new THREE.CanvasTexture(canvas);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.anisotropy=4;
  return tex;
}

export function releaseBlocks(group) {
  group?.removeFromParent();
  for (const mesh of group?.children || []) {
    mesh.material.map.dispose();
    mesh.material.dispose();
    mesh.geometry.dispose();
  }
}

// Coordinates are local metres east and south. Split work across frames and
// batch the entire neighbourhood into one wall draw and one roof draw.
export async function buildBlocks(data, metres, sample, valid) {
  const walls=[], roofs=[];
  const plaster=[0xeac7a6,0xdfbf93,0xf3d8b7,0xe6cbac,0xcfaa87,0xd7bfa8];
  const tiles=[0x997356,0x765947,0x916148,0xaa8267,0x835b46,0x897769,0xa7664f];
  const color=new THREE.Color();
  const put=(list,x,y,z,u,v,lum)=>list.push(x,y,z,u,v,color.r*lum,color.g*lum,color.b*lum);
  let tick=performance.now();
  for(const [id,levels,points,rings,tris] of data) {
    if (performance.now()-tick>4) {
      await new Promise(resolve=>requestAnimationFrame(resolve));
      if (!valid()) return;
      tick=performance.now();
    }
    const base=points.map(([x,z])=>sample(x/metres,z/metres)*metres);
    const grade=Math.max(...base);
    const floors=Math.max(1,levels);
    color.set(plaster[id%plaster.length]);
    for (const ring of rings) {
      for (let k=0;k<ring.length;k++) {
        const a=ring[k], b=ring[(k+1)%ring.length];
        const [x,z,h]=points[a], [X,Z]=points[b];
        const length=Math.hypot(X-x,Z-z);
        const n=length<1.85 ? .06 : Math.round(length/3.25);
        for (const [i,high] of [[a,0],[b,0],[a,1],[a,1],[b,0],[b,1]]) {
          const y=high ? h+grade : base[i]-1.5;
          put(walls,points[i][0],y,points[i][1],i===a?0:n,(y-grade)*floors/h,high?1:.52);
        }
      }
    }
    color.set(tiles[id%tiles.length]);
    for (const i of tris) {
      const [x,z,h]=points[i];
      put(roofs,x,h+grade,z,x/3,z/3,1);
    }
  }
  if (!valid()) return;
  const group=new THREE.Group();
  group.name='Mapped neighbourhood';
  group.userData.buildings=data.length;
  group.scale.setScalar(1/metres);
  for (const values of [walls,roofs]) {
    const geometry=new THREE.BufferGeometry();
    const buffer=new THREE.InterleavedBuffer(new Float32Array(values),8);
    for (const [key,count,offset] of [['position',3,0],['uv',2,3],['color',3,5]]) {
      geometry.setAttribute(key,new THREE.InterleavedBufferAttribute(buffer,count,offset));
    }
    geometry.computeVertexNormals();
    group.add(new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({
      map:pattern(values===roofs),side:THREE.DoubleSide,vertexColors:true
    })));
  }
  return group;
}
