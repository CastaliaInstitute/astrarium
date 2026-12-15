import * as THREE from '/lcars/vendor/three.module.js';

export async function streetData(id, signal) {
  const response = await fetch('surfaces/blocks-' + id + '.json', {signal, priority:'low'});
  if (!response.ok) throw new Error('Missing surrounding buildings');
  return response.json();
}

function pattern(roof, style) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  function rect(color,x,y,w,h) {
    ctx.fillStyle=color;
    ctx.fillRect(x,y,w,h);
  }
  rect('#fffdf8',0,0,128,128);
  if (style && roof) {
    // Fine plaster grain under the projected aerial image.
    for (let i=0;i<2048;i++) rect('#d9d3cb',(i*71)%128,(i*i*17+(i>>7)*29)%128,1,1);
  } else if (style==='tower') {
    rect('#dfc9ae',0,4,128,3);
    rect('#b39b86',44,31,40,58);
    rect('#392c26',48,35,32,50);
    rect('#ba9773',62,35,4,50);
    rect('#ba9773',48,57,32,4);
    rect('#ede2d0',42,85,44,4);
  } else if (style==='modern') {
    rect('#cecac6',0,91,128,7);
    rect('#52646c',0,33,128,42);
    for(let x=0;x<128;x+=32) rect('#efeae0',x,32,4,44);
  } else if (style) {
    const trim = style==='blue' ? '#1869b4' : '#786855';
    rect('#e1d7c8',0,0,128,4);
    rect('#ece5dc',44,30,40,58);
    rect(trim,47,33,34,52);
    rect('#302f2a',51,37,26,44);
    for(let x=54;x<77;x+=7) rect(trim,x,37,2,44);
    for(let y=41;y<81;y+=9) rect(trim,51,y,26,2);
    rect('#c6bfb1',43,85,42,5);
  } else if (roof) {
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
export async function buildBlocks(data, metres, sample, valid, site) {
  const walls=[], roofs=[];
  // Illustrative finishes only. Positions and outlines come from the survey.
  const style = +site===192 ? 'tower' : +site===1096 ? 'modern' :
    [1437,1346,689,1042,1361].includes(+site) ? 'lime' : [1769,1401].includes(+site) ? 'blue' : [498,565,1058].includes(+site) ? 'lime' :
    [331,188].includes(+site) ? 'earth' : null;
  const plaster=+site===192 ? [0xbf855e,0xd6aa82,0xb98260,0xc59468] :
    [1437,1346,689,1042].includes(+site) ? [0xdcb993,0xe4cea5,0xcfb498,0xe0c29e] :
    +site===948 ? [0xe3b75e,0xf3d58f,0xe9c97f,0xe2c69b] :
    +site===1605 ? [0xd48b70,0xc87a60,0xe2a084,0xdc9b86] :
    [1223,502,1541].includes(+site) ? [0xf3e9d2,0xcadace,0xd5dfdf,0xefd6ba] :
    style==='earth' ? [0xd69772,0xe0aa88,0xc78967,0xdab08e] :
    style ? [0xfffdf8,0xeeeae0,0xf6f4eb,0xfaf7ed] : [0xeac7a6,0xdfbf93,0xf3d8b7,0xe6cbac,0xcfaa87,0xd7bfa8];
  const tiles=+site===192 ? [0xf0e1ca,0xe6cfaf] : +site===1324 ? [0x595454,0x605953,0xb4935b,0x88745b] : style ? plaster : [0x997356,0x765947,0x916148,0xaa8267,0x835b46,0x897769,0xa7664f];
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
        const n=id===205174843 || length<1.85 ? .06 : Math.round(length/3.25);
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
      map:pattern(values===roofs,style),side:THREE.DoubleSide,vertexColors:true
    })));
  }
  return group;
}
