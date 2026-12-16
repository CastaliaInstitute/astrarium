import * as THREE from '/lcars/vendor/three.module.js';

export async function streetData(id, signal) {
  if(String(id)==="1405")return {build:(await import("./catalhoyuk.js?v=1")).excavation};
  if(String(id)==="1186")return {build:(await import("./whales.js?v=1")).whales};
  if(String(id)==="514")return {build:(await import("./brodgar.js?v=1")).ring};
  if(String(id)==="27")return {build:(await import("./cliff-palace.js?v=1")).palace};
  const [response,temple,lattice,sahel]=await Promise.all([
    fetch('surfaces/blocks-' + id + '.json', {signal, priority:'low'}),
    String(id)==='668' ? import('./angkor.js?v=1') : ['231','232','251','252','255'].includes(String(id)) ? import('./mughal.js?v=2') : null,
    String(id)==='232' ? loadLattice().catch(()=>null) : null,
    [116,119,1268].includes(+id) ? import('./djenne.js?v=sahel-1') : null
  ]);
  if (!response.ok) throw new Error('Missing surrounding buildings');
  const data=await response.json();
  if(lattice)data.lattice=lattice;
  if(sahel)data.addMosque=sahel.mosque;
  if(temple)data.build=temple.angkor || temple.gardenTomb;
  return data;
}

async function loadLattice(){
  const plate=new Image(1024,1724);
  plate.src='specimens/jali.svg';
  await plate.decode();
  const c=document.createElement('canvas');
  c.width=1024;c.height=1724;
  c.getContext('2d').drawImage(plate,0,0,c.width,c.height);
  return c;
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
  if(style==='limewash'){
    for(let i=0;i<2600;i++)rect('#e8e7e3',i*19%128,(i*67+(i>>7)*39)%128,1,1);
  }else if(style==='hollyhock'){
    rect('#f6eee2',0,0,128,128);
    rect('#b8aa9d',0,4,128,27);
    for(let x=0;x<128;x+=32){
      rect('#e4dac9',x+1,5,30,23);
      rect('#b3a798',x+14,7,4,20);
      for(let j=0;j<3;j++)rect('#c7bba7',x+6+j*2,8+j*5,20-j*4,3);
      rect('#483b32',x+3,46,26,52);
      rect('#404140',x+5,48,22,48);
      rect('#8b775d',x+15,48,2,48);
      rect('#8b775d',x+5,58,22,2);
    }
    rect('#b1a392',0,99,128,5);
  }else if(style==='desert'){
    if(roof){
      for(let x=0;x<128;x+=32)rect('#954d37',x,0,3,128);
      rect('#943b24',0,0,128,4);
    }else{
      rect('#d1bda6',0,0,128,128);
      for(let i=0;i<125;i++){
        ctx.fillStyle=['#886659','#a2806a','#8b7665','#d7b399'][i%4];
        ctx.beginPath();ctx.ellipse(i*47%128,i*i*13%127,4+i%7,3+i%4,i*.3,0,Math.PI*2);ctx.fill();
      }
      rect('#75382b',0,0,128,46);
      for(let x=0;x<128;x+=32)rect('#34383c',x+2,6,28,36);
    }
  }else if(style==='taliesin' && !roof){
    // Illustrative limestone base and timber-framed ribbon windows.
    for(let row=0;row<16;row++){
      for(let x=-(row%2)*12;x<128;x+=24)
        rect(['#dfd3be','#fff4d8','#ece3d4'][(row+Math.floor((x+12)/24))%3],x,row*8,23,7);
    }
    rect('#694d3d',0,16,128,71);
    for(let x=0;x<128;x+=32){
      rect('#343e46',x+2,20,28,62);
      rect('#556468',x+3,21,26,15);
      rect('#785d42',x,36,32,2);
    }
    rect('#764a35',0,0,128,9);
    rect('#876348',0,86,128,4);
  }else if(style==='sandstone'){
    rect('#bbad97',0,0,128,128);
    let seed=353;
    for(let row=0;row<16;row++){
      for(let x=-(row%2)*8;x<128;){
        seed=seed*16807%2147483647;
        const w=9+seed%17;
        rect(['#f1eadd','#dcd2bc','#e7e1d5','#fffaf5'][seed%4],x,row*8,w-1,7);
        x+=w;
      }
    }
  }else if (style && roof) {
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
    if(mesh.isInstancedMesh)mesh.dispose();
    mesh.material.map?.dispose();
    mesh.material.dispose();
    mesh.geometry.dispose();
  }
}

// Coordinates are local metres east and south. Split work across frames and
// batch the entire neighbourhood into one wall draw and one roof draw.
export async function buildBlocks(data, metres, sample, valid, site) {
  if(data.build)return data.build(data,metres,sample);
  if(data.hall==='Karnak')return karnak(data,metres,sample);
  if(data.peaks)return forest(data.peaks,metres,sample,site);
  const trees=data.trees;
  const mosque=data.mosque,addMosque=data.addMosque;
  const estate=Boolean(data.estate);
  if(estate || data.blocks)data=data.estate || data.blocks;
  const walls=[], roofs=[];
  let towerGrade, chapelGrade, classical;
  const chapel={14661:120248909,14662:120248309,14664:130922311,14665:92060042}[site];
  // Illustrative finishes only. Positions and outlines come from the survey.
  const ruin=+site===353 || +site===3531;
  const style = +site===14966 ? 'desert' : ruin ? 'sandstone' : +site===192 ? 'tower' : +site===1096 ? 'modern' :
    [14661,14662,14664,14665,1466,1437,1346,689,1042,1361].includes(+site) ? 'lime' : [1769,1401].includes(+site) ? 'blue' : [498,565,1058].includes(+site) ? 'lime' :
    [116,119,1268,331,188].includes(+site) ? 'earth' : null;
  const plaster=+site===14967 ? [0xbd9479,0xcbb9a3,0xcaac8f,0x99604c,0xddd0bf] : +site===4421 ? [0xb27158,0xb1684c,0xa8644f,0xb87962] : ruin ? [0xd6b48b,0xd7b793,0xcfa982,0xc7a580] : +site===192 ? [0xbf855e,0xd6aa82,0xb98260,0xc59468] :
    [14661,14662,14664,14665,1466,1437,1346,689,1042].includes(+site) ? [0xdcb993,0xe4cea5,0xcfb498,0xe0c29e] :
    +site===948 ? [0xe3b75e,0xf3d58f,0xe9c97f,0xe2c69b] :
    +site===1605 ? [0xd48b70,0xc87a60,0xe2a084,0xdc9b86] :
    [1223,502,1541].includes(+site) ? [0xf3e9d2,0xcadace,0xd5dfdf,0xefd6ba] :
    +site===119 ? [0xd5b18a,0xd6b794,0xc79b76,0xdcc4a8] : style==='earth' ? [0xd69772,0xe0aa88,0xc78967,0xdab08e] :
    style ? [0xfffdf8,0xeeeae0,0xf6f4eb,0xfaf7ed] : [0xeac7a6,0xdfbf93,0xf3d8b7,0xe6cbac,0xcfaa87,0xd7bfa8];
  const tiles=[442,4421,14961,14962,14967].includes(+site) ? [0x59636d,0x747e85] : +site===192 ? [0xf0e1ca,0xe6cfaf] : +site===1324 ? [0x595454,0x605953,0xb4935b,0x88745b] : style ? plaster : [0x997356,0x765947,0x916148,0xaa8267,0x835b46,0x897769,0xa7664f];
  const color=new THREE.Color();
  const put=(list,x,y,z,u,v,lum)=>list.push(x,y,z,u,v,color.r*lum,color.g*lum,color.b*lum);
  let tick=performance.now();
  for(const [id,levels,points,rings,tris,parts] of data) {
    if (performance.now()-tick>4) {
      await new Promise(resolve=>requestAnimationFrame(resolve));
      if (!valid()) return;
      tick=performance.now();
    }
    const base=points.map(([x,z])=>sample(x/metres,z/metres)*metres);
    const grade=Math.max(...base);
    if(id===335689529 || id===82291009) towerGrade=grade;
    if(id===chapel)chapelGrade=grade;
    if(parts)classical={parts,grade};
    const gradeAt=i=>estate ? 0 : ruin && id!==182794442 ? base[i] : grade;
    const floors=Math.max(1,levels);
    color.set(+site===14965 ? 0xe6cda3 : +site===14966 ? 0xffefde : estate ? 0xc49a68 : parts ? 0xb76c50 : id>=335689527 && id<=335689537 ? 0xb06650 : id===82291009 ? 0xe9d1ac : plaster[id%plaster.length]);
    for (const ring of rings) {
      for (let k=0;k<ring.length;k++) {
        const a=ring[k], b=ring[(k+1)%ring.length];
        const [x,z,h]=points[a], [X,Z]=points[b];
        const length=Math.hypot(X-x,Z-z);
        const n=ruin ? length/2.8 : id===chapel || id===205174843 || (+site===1466 && h===2.4) || length<1.85 ? .06 : Math.round(length/3.25);
        for (const [i,high] of [[a,0],[b,0],[a,1],[a,1],[b,0],[b,1]]) {
          const y=high ? (estate ? points[i][2] : h)+gradeAt(i) : base[i]-1.5;
          const column=id===420183337 && Math.floor(z/3)!==Math.floor(Z/3);
          const wallY=id===420183337 && !column && !high ? points[i][2]-.26 : y;
          const v=id===6246565 || +site===14966 ? 1+(wallY-points[i][2])/Math.max(3,points[i][2]-base[i]) :
            estate ? y/3 : ruin ? y/2.3 : (y-grade)*floors/h;
          put(walls,points[i][0],wallY,points[i][1],estate ? (points[i][0]+points[i][1])/3 : i===a?0:n,v,high?1:.52);
        }
      }
    }
    color.set(+site===14965 ? 0xbba78b : +site===14966 ? 0xf0dbbf : estate ? 0x716153 : tiles[id%tiles.length]);
    for (const i of tris) {
      const [x,z,h]=points[i];
      put(roofs,x,h+gradeAt(i),z,x/3,z/3,1);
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
      map:pattern(values===roofs,+site===14965 && values===walls ? "hollyhock" : +site===14964 && values===walls ? "taliesin" : style),side:THREE.DoubleSide,vertexColors:true
    })));
  }
  if(trees){
    const woods=forest(trees,metres,sample,site);
    group.userData.canopy=trees.length;
    group.add(...woods.children);
  }
  if(mosque)group.add(addMosque(mosque,sample(0,0)*metres,+site));
  if(+site===14967)group.add(guggenheim(sample(0,0)*metres));
  if(+site===14963)group.add(wrightHouse(false,sample(7/metres,103/metres)*metres,true));
  if(+site===14961 || +site===14962)group.add(wrightHouse(+site===14961,sample(0,0)*metres));
  if(classical)group.add(virginia(classical,+site===4421,(x,z)=>sample(x/metres,z/metres)*metres));
  if(towerGrade!==undefined)group.add(tower(+site===78,towerGrade));
  if(chapelGrade!==undefined)group.add(mission(chapelGrade,+site));
  if(+site===1466)group.add(mission(sample(.037,-.195)*metres));
  return group;
}

// Local metres. Tower centres follow the mapped building parts. The upper
// profiles are illustrative, with the Philadelphia tip fixed at 168 ft 7¼ in.
function tower(hall, grade) {
  const values=[], cream=0xfff7dc, slate=0x465663, dark=0x30363a, brass=0xd3a650;
  const rot=hall ? -.16 : -.014;
  const origin=new THREE.Vector3(hall ? -.86 : -67.12,grade,hall ? 5.24 : 15.12);
  const axis=new THREE.Vector3(0,1,0);
  function part(shape,x,y,z,tint,turn=0,clock=false){
    const c=new THREE.Color(tint),v=new THREE.Vector3();
    const {position,uv}=shape.attributes;
    for(let i=0;i<shape.index.count;i++){
      const k=shape.index.getX(i);
      v.fromBufferAttribute(position,k).applyAxisAngle(axis,turn);
      const roof = !hall && shape.parameters?.radialSegments===3;
      const u = roof ? .5+v.x/48 : clock ? uv.getX(k) : .01;
      const t = roof ? .5+v.z/24 : clock ? uv.getY(k) : .01;
      v.x+=x;v.y+=y;v.z+=z;
      v.applyAxisAngle(axis,rot).add(origin);
      values.push(v.x,v.y,v.z,u,t,c.r,c.g,c.b);
    }
    shape.dispose();
  }
  function band(bottom,top,r,R,tint,n=16){
    part(new THREE.CylinderGeometry(R,r,top-bottom,n),0,(top+bottom)/2,0,tint,Math.PI/n);
  }
  function colonnade(bottom,top,r,n){
    band(bottom,top,r*.78,r*.78,dark);
    for(let i=0;i<n;i++){
      const a=2*Math.PI*i/n;
      part(new THREE.CylinderGeometry(.17,.21,top-bottom,8),r*Math.sin(a),(top+bottom)/2,r*Math.cos(a),cream);
    }
  }
  if(hall){
    part(new THREE.BoxGeometry(8.8,.64,9.4),0,21,0,cream);
    part(new THREE.BoxGeometry(6.55,7.6,7.12),0,25,0,cream);
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2, r=i%2?3.31:3.61;
      part(new THREE.PlaneGeometry(4.85,4.85),r*Math.sin(a),25,r*Math.cos(a),0xffffff,a,true);
    }
    part(new THREE.BoxGeometry(7.4,.68,7.8),0,28.88,0,cream);
    band(29,30,4,3.14,slate,8);
    colonnade(30,35.8,2.8,8);
    band(35.8,36.4,3.4,3.4,cream,8);
    band(36.4,38,3.4,1.8,slate,8);
    colonnade(38,41.5,1.55,8);
    band(41.5,42,1.98,1.98,cream,8);
    band(42,43.6,2,1.14,slate,8);
    band(43.6,49.8,1.14,.11,cream,8);
    band(49.8,51.39055,.12,.05,brass,8);
  }else{
    // Triangular gable end and ridge running east–west above the sanctuary.
    const gable = new THREE.CylinderGeometry(13,13,46.6,3,1,false,Math.PI/2)
      .rotateZ(Math.PI/2).scale(1,.40,1);
    part(gable,0,15.4,0,slate);
    band(18,21,3.15,3.15,cream);
    colonnade(20.5,25,2.65,12);
    band(25,25.6,3.25,3.25,cream);
    band(25.6,27.5,3.2,2.6,slate);
    band(27.5,28.7,2.6,.6,slate);
    band(28.7,31,.23,.04,brass);
  }
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff9ed';ctx.fillRect(0,0,256,256);
  ctx.translate(128,128);
  ctx.fillStyle='#242426';ctx.strokeStyle='#dbb55b';ctx.lineWidth=7;
  ctx.beginPath();ctx.arc(0,0,119,0,2*Math.PI);ctx.fill();ctx.stroke();
  ctx.fillStyle='#ffe7a2';ctx.textAlign='center';ctx.font='bold 25px serif';
  for(const numeral of ['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI']){
    ctx.fillText(numeral,0,-85);ctx.rotate(Math.PI/6);
  }
  ctx.beginPath();ctx.moveTo(-53,-31);ctx.lineTo(0,0);ctx.lineTo(67,-39);ctx.stroke();
  if(!hall){
    ctx.resetTransform();
    ctx.fillStyle='#fff';ctx.fillRect(0,0,256,256);
    for(let row=0;row<48;row++){
      ctx.fillStyle='#afb6bc';ctx.fillRect(5,row*5.25,246,.8);
      for(let j=0;j<64;j++){
        ctx.fillStyle=(row+j)%3?'#e8e8e8':'#d5d7d8';
        ctx.fillRect(5+j*3.8+row%2*1.9,row*5.25+1,3,4);
      }
    }
  }
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;
  return landmark(values,map);
}

function landmark(values,map){
  const geometry=new THREE.BufferGeometry();
  const buffer=new THREE.InterleavedBuffer(new Float32Array(values),8);
  for(const [key,count,offset] of [['position',3,0],['uv',2,3],['color',3,5]])
    geometry.setAttribute(key,new THREE.InterleavedBufferAttribute(buffer,count,offset));
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({map,vertexColors:true,side:THREE.DoubleSide}));
}

// OSM 368488495. NPS reports 110 by 33 feet. Vertical details are estimates.
function mission(grade,site=1466){
  const [east,south,rotation]={
    1466:[1.7,-84.5,-.475],14661:[89.5,-55.8,-.075],
    14662:[-88.5,-36.6,-.097],14664:[70.5,-85,-.15],14665:[150.6,13,-.18]
  }[site];
  const values=[], stone=0xc9a781, trim=0xefd4ae, shadow=0x46352c;
  const pt=new THREE.Vector3(),axis=new THREE.Vector3(0,1,0);
  function put(shape,x,y,z,color){
    const c=new THREE.Color(color);
    for(let i=0;i<shape.index.count;i++){
      pt.fromBufferAttribute(shape.attributes.position,shape.index.getX(i));
      pt.x+=x;pt.y+=y;pt.z+=z;
      const u=(pt.x+pt.z)/5,v=(pt.y+.09*pt.z)/5;
      pt.applyAxisAngle(axis,rotation);
      values.push(pt.x+east,pt.y+grade,pt.z+south,u,v,c.r,c.g,c.b);
    }
    shape.dispose();
  }
  const box=(x,y,z,w,h,d,c=stone)=>put(new THREE.BoxGeometry(w,h,d),x,y,z,c);
  const dome=(x,y,z,r,c)=>put(new THREE.SphereGeometry(r,32,12,0,Math.PI*2,0,Math.PI/2),x,y,z,c);
  function entry(x,z){
    box(x,1.5,z,.45,3,2.4,shadow);
    put(new THREE.CylinderGeometry(1.2,1.2,.45,20).rotateZ(Math.PI/2),x,3,z,shadow);
  }
  if(site===14661){
    for(const z of [-6,6]){
      box(3,11,z,5.8,4,5.6);
      for(const h of [10,13,17])box(3,h,z,6.1,.4,5.9,trim);
      for(const x of [1,5])for(const dz of [-2,2])box(x,15,z+dz,1.5,4,1.5);
      dome(3,17,z,2.64,trim);
    }
    entry(-.13,0);
    put(new THREE.CylinderGeometry(4.3,4.5,3,12),19,11,0,stone);
    dome(19,12.5,0,4.35,trim);
    box(19,17,0,1.1,2,1.1);
    dome(19,18,0,.7,trim);
  }else if(site===14665){
    for(let i=-32;i<=32;i++){
      const h=1.1+1.5*Math.cos(i*Math.PI/32);
      box(.35,6.7+h/2,i*.2,1.2,h+.6,.21,trim);
    }
    entry(-.32,0);
    for(const z of [-4,-2,2,4]){
      box(-.45,3,z,.5,6,.45,trim);
      box(-.45,5.9,z,.75,.4,.65);
    }
    box(-.38,5.4,0,.35,1.3,1.3,shadow);
    box(-.3,4.4,0,.85,.3,10,trim);
  }else if(site===14662 || site===14664){
    const h=site===14662?5:6;
    entry(0,0);
    for(const z of [-2.4,0,2.4])box(0,h+1.15,z,1,2.7,.82,trim);
    box(0,h+2.55,0,1,.65,5.7,trim);
    for(const z of [-1.1,1.1])box(0,h+3.8,z,1,2.1,.7,trim);
    box(0,h+5,0,1,.7,3,trim);
    for(const z of [-1.2,0,1.2])
      put(new THREE.CylinderGeometry(.28,.55,.9,12),0,h+(z?1.5:3.9),z,shadow);
  }else{
  box(16.75,4,0,33.5,12,10);
  box(25,3.8,3,15,11.5,15);
  box(16.75,10,0,34,.5,10.6,trim);
  put(new THREE.CylinderGeometry(4.4,4.4,32,32).rotateZ(Math.PI/2).scale(1,.65,1),16.75,9.9,0,trim);
  for(const side of [-1,1])for(let i=0;i<4;i++){
    box(1+5*i,4,side*5.2,1.2,10,1.6);
    box(3.45+5*i,7.6,side*5.02,1,2,.14,shadow);
  }
  put(new THREE.CylinderGeometry(5,5.2,4,12),26,12,0,stone);
  dome(26,14,0,5.05,0xe5c9a0);
  box(26,19,0,1.35,2,1.35,trim);
  dome(26,20,0,.85,stone);
  box(3,5,7,6,14,5.8);
  for(const h of [12,16,20])box(3,h,7,6.6,.55,6.4,trim);
  for(const x of [.75,5.25])for(const z of [4.85,9.15])box(x,16,z,1.5,8,1.5);
  for(const h of [14,18])put(new THREE.CylinderGeometry(.55,.9,1.55,12),3,h,7,shadow);
  dome(3,20,7,2.85,trim);
  box(-.1,5,0,.5,10,6.5,trim);
  for(const z of [-2.8,-1.85,1.85,2.8])box(-.5,4.8,z,.5,9.6,.45);
  box(-.4,2,0,.4,4,2.8,shadow);
  put(new THREE.CylinderGeometry(1.4,1.4,.45,24).rotateZ(Math.PI/2),-.4,4,0,shadow);
  box(-.42,7.4,0,.3,1.8,1.45,shadow);
  for(const y of [5.8,9.5])box(-.55,y,0,.65,.36,6.8);
  }
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#b9afa0';ctx.fillRect(0,0,256,256);
  let seed=1466;
  for(let y=0;y<256;y+=16)for(let x=-32+(y%32);x<256;x+=32){
    seed=seed*16807%2147483647;
    const l=210+seed%46;
    ctx.fillStyle='rgb('+[l,l,l]+')';ctx.fillRect(x,y,31,15);
  }
  const map=new THREE.CanvasTexture(canvas);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.colorSpace=THREE.SRGBColorSpace;
  return landmark(values,map);
}

// Column centroids, dome radii and portico axes follow the mapped building parts.
function virginia({parts,grade},lawn,ground){
  const values=[], trim=0xfff7e4, slate=0x647582, brick=0xac5840;
  const axis=new THREE.Vector3(0,1,0),v=new THREE.Vector3();
  const turn=lawn?-.407:-1.17;
  function add(shape,x,y,z,tint,angle=0){
    const c=new THREE.Color(tint);
    for(let i=0;i<shape.index.count;i++){
      v.fromBufferAttribute(shape.attributes.position,shape.index.getX(i)).applyAxisAngle(axis,angle);
      values.push(v.x+x,v.y+y+grade,v.z+z,(v.x+v.z)/4,v.y/4,c.r,c.g,c.b);
    }
    shape.dispose();
  }
  function cylinder(x,z,y,h,r,c,top=r,n=32){
    add(new THREE.CylinderGeometry(top,r,h,n),x,y+h/2,z,c,turn);
  }
  const base=lawn?3.1:.45, cornice=lawn?12.7:5.35;
  for(const [kind,x,z,r] of parts){
    if(kind==='chimney'){
      add(new THREE.BoxGeometry(1.15,4,1.2),x,7.7,z,brick,turn);
      add(new THREE.BoxGeometry(1.34,.25,1.38),x,9.7,z,trim,turn);
    }else{
      cylinder(x,z,base, cornice-base,r*.9,trim,r*.76,16);
      for(const h of [base,cornice-.42])cylinder(x,z,h,.45,r*1.12,trim);
    }
  }
  const [x,z,r]=lawn?[1.8,-127.9,10]:[68.1,-187.8,4];
  // 44 ft 7 in to the oculus, Monticello House FAQ.
  const drum=lawn?13:7, h=lawn?2:3.2;
  cylinder(x,z,drum-.5,h+.5,r+.7,brick,r+.7,lawn?48:8);
  cylinder(x,z,drum-.25,.48,lawn?12.4:5.25,trim);
  cylinder(x,z,drum+h-.2,.42,r+.8,trim);
  if(!lawn)for(let i=0;i<8;i++){
    const a=turn+(i+.5)*Math.PI/4;
    for(const [w,height,offset,c] of [[1.75,1.6,4.35,trim],[1.48,1.28,4.44,0x30383c],[.09,1.32,4.52,trim]]){
      add(new THREE.BoxGeometry(w,height,.14),x+offset*Math.sin(a),drum+h/2,z+offset*Math.cos(a),c,a);
    }
  }
  const rise=lawn?7.6:3.22;
  add(new THREE.SphereGeometry(r+.32,48,16,0,Math.PI*2,0,Math.PI/2).scale(1,rise/(r+.32),1),x,drum+h,z,trim);
  cylinder(x,z,drum+h+rise-.17,.34,r*.16,slate);
  for(const [cx,cz,w,d,sign] of lawn?[[-4.65,-111.4,16.8,7.8,1],[6.7,-141.5,16.6,5.6,-1]]:[[63,-186,10.2,4.5,1],[83.7,-194.6,10.4,4.8,-1]]){
    const box=(y,height,width,depth,c)=>add(new THREE.BoxGeometry(width,height,depth),cx,y,cz,c,turn);
    box((base-2)/2,base+2,w,d,brick);
    box(base-.14,.34,w+.3,d+.24,trim);
    box(cornice+.25,.7,w+.35,d+.36,trim);
    const peak=lawn?3.1:1.85;
    const pediment=new THREE.CylinderGeometry(1,1,d+.28,3,1,false,Math.PI/2).rotateX(Math.PI/2);
    // Align the upper vertex along the local vertical.
    pediment.rotateZ(Math.PI/2).scale(w/Math.sqrt(3),peak/1.5,1);
    add(pediment,cx,cornice+.54+peak/3,cz,trim,turn);
    const steps=lawn?16:4;
    const end=sign*(d/2+steps*.34);
    const bottom=ground(cx+end*Math.sin(turn),cz+end*Math.cos(turn))-grade;
    const foundation=Math.min(-2,bottom-1);
    for(let i=0;i<steps;i++){
      const offset=sign*(d/2+.18+i*.34);
      const tread=base+(bottom-base)*(i+.5)/steps;
      add(new THREE.BoxGeometry(w-.5,tread-foundation,.36),
        cx+offset*Math.sin(turn),(tread+foundation)/2,cz+offset*Math.cos(turn),0xc9beb0,turn);
    }
  }
  const map=pattern(true,'lime');
  return landmark(values,map);
}

// Peak positions and heights are derived from first returns. Batch stems and
// layered foliage separately so thousands of crowns need only two draws.
function forest(peaks,metres,sample,site){
  let seed=+site;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  // Keep the downstream inspection corridor open in the compressed forest.
  if(+site===1496)peaks=peaks.filter(([x,z])=>z<21 || z>105 || x<-10 || x>25);
  const group=new THREE.Group();
  group.name='Surveyed canopy';
  group.userData.canopy=peaks.length;
  group.scale.setScalar(1/metres);
  const stems=new THREE.InstancedMesh(new THREE.CylinderGeometry(.34,1,1,7),
    new THREE.MeshLambertMaterial({color:0x54392a}),peaks.length);
  // Use a fixed seed so direct and preloaded passes have identical foliage.
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.lineCap='round';
  function twig(x,y,angle,length,depth){
    const dx=Math.sin(angle)*length,dy=Math.cos(angle)*length;
    const brightness=Math.floor(145+random()*110);
    ctx.strokeStyle='rgb('+[brightness,brightness,brightness]+')';
    ctx.lineWidth=depth*1.65+1.2;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx,y+dy);ctx.stroke();
    if(depth)for(let i=0;i<12;i++){
      const t=(i+.5)/12;
      twig(x+t*dx,y+t*dy,angle+(i%2?-1:1)*(.45+random()*.67),
        length*(.18+.23*(1-t)),depth-1);
    }
  }
  ctx.fillStyle='#adadad';
  ctx.fillRect(0,0,256,119);
  for(let i=0;i<9;i++)twig(i*32,38,(random()-.5)*.42,134+random()*79,2);
  const leaves=new THREE.CanvasTexture(canvas);
  leaves.colorSpace=THREE.SRGBColorSpace;
  leaves.wrapS=THREE.RepeatWrapping;
  leaves.anisotropy=4;
  const vertices=[],colors=[],triangles=[],uv=[];
  // Each branch tier has a hanging, irregular lower margin.
  for(let layer=0;layer<9;layer++){
    const t=layer/9;
    const profile=[150,14963,14964,14965,14966,14967].includes(+site) ? .69+.54*Math.sin((t+.08)*Math.PI) : 1-.76*t;
    const w=profile*(.91+.17*random());
    const start=vertices.length/3;
    for(let j=0;j<=12;j++){
      const angle=j*Math.PI/6+layer*1.7;
      for(let level=0;level<2;level++){
        const radius=w*(level?.14:(j%2?.75:1.16))*(.78+.49*random());
        uv.push(j/3,level);
        vertices.push(radius*Math.sin(angle),level?Math.min(1,t+.235):t+.06*(random()-.5),radius*Math.cos(angle));
        const light=(.5+.5*t)*(.7+.35*random())*(level?1.25:.79);
        colors.push(light,light,light);
      }
      if(j===12){
        vertices.splice(-6,6,...vertices.slice(start*3,start*3+6));
        continue;
      }
      const a=start+j*2,b=a+2;
      triangles.push(a,b,a+1,b,b+1,a+1);
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setIndex(triangles);
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.computeVertexNormals();
  const crowns=new THREE.InstancedMesh(geo,new THREE.MeshLambertMaterial({
    map:leaves,alphaTest:.36,vertexColors:true,side:THREE.DoubleSide}),peaks.length);
  const transform=new THREE.Object3D(),color=new THREE.Color();
  const center=+site===134?-175:+site===150?210:0;
  peaks.forEach(([x,z,height,width],i)=>{
    const y=sample(x/metres,z/metres)*metres;
    const fade=1-THREE.MathUtils.smoothstep(Math.hypot(x-center,z),232,315);
    const h=height*fade,r=width*fade;
    const trunk=Math.min(2.5,h*.018);
    transform.position.set(x,y+h*.46-1,z);
    transform.scale.set(trunk,h*.92+2,trunk);
    transform.rotation.y=random()*Math.PI*2;
    transform.updateMatrix();
    stems.setMatrixAt(i,transform.matrix);
    const start=+site===150 ? .49+.19*random() : .16+.32*random();
    transform.position.y=y+h*start;
    transform.scale.set(r,h*(1-start),r*(.8+.37*random()));
    transform.updateMatrix();
    crowns.setMatrixAt(i,transform.matrix);
    color.setHSL((+site===150?.17:.244)+random()*.104,.16+random()*.18,.335+random()*.18,THREE.SRGBColorSpace);
    crowns.setColorAt(i,color);
  });
  group.add(stems,crowns);
  if(+site===1496){
    const ground=(x,z)=>sample(x/metres,z/metres)*metres;
    group.add(fallingwater(ground),bearRun(ground));
  }
  if(+site===28)group.add(geyser(sample(0,0)*metres));
  return group;
}

// NPS reports an average jet height of 40 m. The tour compresses the event.
// Animate in the shader so the preloaded geometry and camera stay independent.
function geyser(grade){
  const geometry=new THREE.PlaneGeometry(1,1);
  const material=new THREE.ShaderMaterial({
    uniforms:{seconds:{value:0}},transparent:true,depthWrite:false,
    vertexShader:`
      uniform float seconds;
      varying vec2 coord;
      varying float opacity;
      float hash(float x){return fract(sin(x*45.71)*2483.8);}
      void main(){
        float id=float(gl_InstanceID)+1.;
        float mist=step(145.,id);
        float burst=smoothstep(2.,5.,seconds)*(1.-smoothstep(13.,17.,seconds));
        float t=fract(hash(id)+seconds*mix(.52,.18,mist)*(.8+.3*hash(id+5.)));
        float angle=hash(id+1.)*6.28318;
        float arc=4.*t*(1.-t);
        float height=mix(arc*(.45+.55*hash(id+8.)),t,mist);
        float radius=t*mix(3.+hash(id+6.)*8.,16.,mist);
        float size=mix(1.8+arc*3.,5.+t*17.,mist);
        vec3 p=vec3(cos(angle)*radius,height*(3.+37.*burst),sin(angle)*radius);
        p.x+=mist*t*t*17.;
        p.xz*=.18+.82*burst;
        vec4 eye=modelViewMatrix*vec4(p,1.);
        eye.xy+=position.xy*size*vec2(1.,mix(1.8,1.,mist))*length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*eye;
        coord=uv*2.-1.;
        opacity=mix(.64*burst,.21*(.4+.6*burst),mist)*(1.-smoothstep(.65,1.,t));
      }`,
    fragmentShader:`
      varying vec2 coord;
      varying float opacity;
      void main(){
        float density=max(0.,1.-dot(coord,coord));
        gl_FragColor=vec4(.9,.96,1.,opacity*density*density);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new THREE.InstancedMesh(geometry,material,220);
  mesh.name='Old Faithful spray';
  mesh.position.y=grade;
  mesh.frustumCulled=false;
  return mesh;
}

// OSM 354728127–9, rotated to the two terrace axes. The bare-earth grid
// slopes under the building. Use a common floor datum for the cantilevers.
function fallingwater(ground){
  const values=[], axis=new THREE.Vector3(0,1,0),point=new THREE.Vector3();
  const ochre=0xffe0a1, brick=0x873923, glass=0x344a48, rock=0xb39977;
  const angle=.805, floor=ground(8,8)+1.24;
  function box(x,y,z,w,h,d,tint,stone=false){
    const shelf=stone && y< -3.6;
    const shape=shelf?new THREE.DodecahedronGeometry(1,0).scale(w*.67,h*.87,d*.64):new THREE.BoxGeometry(w,h,d),color=new THREE.Color(tint);
    if(shelf)shape.setIndex(Array.from({length:shape.attributes.position.count},(_,i)=>i));
    for(let i=0;i<shape.index.count;i++){
      point.fromBufferAttribute(shape.attributes.position,shape.index.getX(i));
      point.x+=x;point.y+=y;point.z+=z;
      const u=stone?(point.x+point.z)/4:.01,v=stone?point.y/2:.01;
      point.applyAxisAngle(axis,angle);
      values.push(point.x+8,point.y+floor,point.z+8,u,v,color.r,color.g,color.b);
    }
    shape.dispose();
  }
  function windows(x,y,z,w,d,h){
    box(x,y+h/2,z,w,h,d,glass);
    for(const s of [-1,1]){
      for(let i=0;i<=Math.ceil(w/1.1);i++)
        box(x+w*(i/Math.ceil(w/1.1)-.5),y+h/2,z+s*d/2,.085,h,.1,brick);
      for(let j=0;j<=Math.ceil(d/1.1);j++)
        box(x+s*w/2,y+h/2,z+d*(j/Math.ceil(d/1.1)-.5),.1,h,.085,brick);
      for(const dy of [.19,h-.49]){
        box(x,y+dy,z+s*d/2,w,.09,.1,brick);
        box(x+s*w/2,y+dy,z,.1,.09,d,brick);
      }
    }
  }
  function slab(x,y,z,w,d,rail=true){
    box(x,y-.18,z,w,.38,d,ochre);
    if(!rail)return;
    box(x,y+.38,z+d/2-.11,w,.78,.22,ochre);
    for(const s of [-1,1])box(x+s*(w/2-.11),y+.38,z,.22,.78,d,ochre);
  }
  // Bedrock piers stop short of the slab edges.
  for(const x of [-5.7,-1.3,3.3,7.8]){
    box(x,-3.5,1.1,1.5,7,10.2,rock,true);
    box(x,-.58,3.4,1.2,.68,14,ochre);
  }
  slab(1.6,0,3.6,19,18.5);
  slab(-11.6,0,-4.1,11.3,4.7);
  slab(12,0,1.4,11,5.3);
  windows(1.4,0,.1,15,10.5,2.85);
  slab(.4,2.88,3,14.2,17);
  slab(11,2.88,1.5,12.8,5.6,false);
  windows(1.4,2.9,-.45,11.6,9.8,2.62);
  slab(1.3,5.55,.1,13.7,11.8,false);
  slab(9.9,5.55,1.3,8.4,5.3,false);
  windows(.5,5.55,-2.4,8.5,5.4,2.04);
  slab(.6,7.6,-2,10.2,6.8,false);
  box(-3.35,2.45,-.2,2.7,13.3,4.6,rock,true);
  box(4.85,1,-4.22,2.4,12,3.4,rock,true);
  box(-7.3,1,-3.7,1.5,9,4.3,rock,true);
  // Guest wing and service wing sit further up the hill.
  for(const [x,z,w,d] of [[8.7,-28.6,19.6,7.4],[-5.8,-34,9.2,12.8]]){
    const v=new THREE.Vector3(x,0,z).applyAxisAngle(axis,angle);
    const y=ground(v.x+8,v.z+8)-floor;
    box(x,y-2,z,w,5,d,rock,true);
    windows(x,y+.5,z,w,d,2.6);
    slab(x,y+3.1,z,w+.95,d+.95,false);
  }
  // Thin, irregular shelves flank the two channels below the house.
  for(const [cx,cz,w,d] of [[-7,9,6,4],[1,15,2.4,3.6],[5,16,5.4,4.4],[-4,14,2,2.5]]){
    const v=new THREE.Vector3(cx,0,cz).applyAxisAngle(axis,angle);
    const lip=ground(v.x+8,v.z+8)-floor+.72;
    const bed=-11.4;
    box(cx,(lip+bed)/2,cz,w,Math.max(1.4,lip-bed),d,0x736b59,true);
    box(cx+.21,lip-.5,cz+.12,w+.45,1.4,d+.27,0x988771,true);
  }
  const map=pattern(false,'sandstone');
  const mesh=landmark(values,map);
  mesh.name='Fallingwater';
  return mesh;
}

// Cross-sections in metres along the surveyed ledge and plunge pool.
// The animated whitewater is illustrative, not a hydraulic simulation.
function bearRun(ground){
  const cuts=[[4,23,4],[10,21,5],[15,18,5],[17,17,5.4],[19,17,5.2],
    [21,16,5.2],[25,14,6.5],[33,10,7.2],[42,8,6],[52,5,4.5],[61,2,3]];
  const pos=[],uv=[],indices=[];
  let row=0;
  for(let k=1;k<cuts.length;k++){
    const [z0,x0,w0]=cuts[k-1], [z1,x1,w1]=cuts[k];
    for(let z=z0;z<z1;z+=.5,row++){
      const t=(z-z0)/(z1-z0);
      for(let j=0;j<=24;j++){
        const u=j/12-1;
        const x=x0+(x1-x0)*t+u*(w0+(w1-w0)*t+.64*Math.sin(z*1.34)+.37*Math.cos(z*.57));
        const edge=THREE.MathUtils.smoothstep(Math.abs(u),.74,1);
        const crest=THREE.MathUtils.smoothstep(z,15,18)*(1-THREE.MathUtils.smoothstep(z,20,22));
        const y=ground(x,z)+.18+crest*.57-edge*1.3+.09*Math.sin(x*2.71+z);
        pos.push(x,y,z);
        uv.push(u,z);
        const a=row*25+j;
        if(row && j)indices.push(a-26,a-1,a,a-26,a,a-25);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  const mat=new THREE.ShaderMaterial({
    uniforms:{seconds:{value:0}},side:THREE.DoubleSide,
    vertexShader:`varying vec2 p;
      void main(){p=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float seconds; varying vec2 p;
      float rand(vec2 q){return fract(sin(dot(q,vec2(37.2,91.7)))*7841.7);}
      float noise(vec2 v){
        vec2 a=floor(v), b=smoothstep(vec2(0.),vec2(1.),fract(v));
        return mix(mix(rand(a),rand(a+vec2(1,0)),b.x),mix(rand(a+vec2(0,1)),rand(a+1.),b.x),b.y);
      }
      void main(){
        float z=p.y;
        float fall=smoothstep(15.5,18.,z+noise(p*4.))*(1.-smoothstep(21.,26.,z));
        float jet=noise(vec2(p.x*16.,z*.15));
        float ripple=noise(vec2(p.x*42.,z*(2.-fall*1.52)-seconds*3.));
        float streak=noise(vec2(p.x*107.,z*.39-seconds*2.7));
        float white=fall*(.07+jet*.37+ripple*.32+streak*.41);
        white*=smoothstep(.03,.43,jet+.24*streak);
        white+=smoothstep(20.,22.,z)*(1.-smoothstep(22.,29.,z))*ripple*.5;
        vec3 water=vec3(.022,.066,.059)*(.62+ripple*.72);
        gl_FragColor=vec4(mix(water,vec3(.89,.94,.9),clamp(white,0.,1.)),1.);
        #include <colorspace_fragment>
      }`
  });
  const mesh=new THREE.Mesh(geo,mat);
  mesh.name='Bear Run';
  return mesh;
}

// OSM ways 125667497 and 25885395. Roof bands measured relative to local
// ground in the USGS Cook County first returns. Details are interpretive.
function wrightHouse(robie,grade,jacobs=false){
  const values=[],vertex=new THREE.Vector3(),axis=new THREE.Vector3(0,1,0);
  const brick=0x974934,stone=0xe8d8b1,glass=0x334346,bronze=0x583728;
  const cement=0xc8bda6, shadow=0x746855, roof=0x594338;
  function block(x,y,z,w,h,d,tint,hip=0){
    const shape=new THREE.BoxGeometry(w,h,d);
    const c=new THREE.Color(tint);
    for(let i=0;i<shape.index.count;i++){
      vertex.fromBufferAttribute(shape.attributes.position,shape.index.getX(i));
      if(hip && vertex.y>0){
        vertex.x*=Math.max(.01,1-d/w);
        vertex.z*=.018;
      }
      vertex.x+=x;vertex.y+=y;vertex.z+=z;
      const masonry=tint===brick;
      const u=masonry?(vertex.x+vertex.z)/3:.01;
      const v=masonry?vertex.y/1.3:.01;
      vertex.applyAxisAngle(axis,jacobs ? 0 : robie?.019:.008);
      values.push(vertex.x,vertex.y+grade,vertex.z,u,v,c.r,c.g,c.b);
    }
    shape.dispose();
  }
  function strip(x,y,z,w,d,h,step){
    block(x,y,z,w,h,d,glass);
    const tint=robie?bronze:shadow;
    for(const sign of [-1,1]){
      for(let i=0;i<=Math.ceil(w/step);i++)
        block(x+w*(i/Math.ceil(w/step)-.5),y,z+sign*d/2,.103,h,.135,tint);
      for(let j=0;j<=Math.ceil(d/step);j++)
        block(x+sign*w/2,y,z+d*(j/Math.ceil(d/step)-.5),.135,h,.103,tint);
      for(const dy of [-.34,.28]){
        block(x,y+h*dy,z+sign*d/2,w,.06,.1,stone);
        block(x+sign*w/2,y+h*dy,z,.1,.06,d,stone);
      }
    }
  }
  function eaves(x,y,z,w,d,rise){
    block(x,y-.14,z,w,.26,d,bronze);
    block(x,y-.28,z,w-.17,.09,d-.17,stone);
    block(x,y+rise/2,z,w,rise,d,roof,1);
  }
  if(jacobs){
    // Garden-facing glazing and flat eaves within the L of OSM way 411719928.
    const cedar=0x9c5731;
    for(const [x,z,w,d,h] of [[6.5,105,9.9,19,3.25],[11.85,97.1,25.1,4.5,2.8],[15.6,100.9,8.4,3.2,2.8]]){
      block(x,-1,z,w,2.4,d,brick);
      block(x,h*.5,z,w,h,d,cedar);
      block(x,h,z,w+1.8,.3,d+1.9,bronze);
      block(x,h+.16,z,w+1.65,.09,d+1.75,roof);
      for(let y=.26;y<h;y+=.25)block(x,y,z,w+.06,.034,d+.06,bronze);
    }
    strip(11.5,1.48,108.45,.19,11.55,2.64,1.12);
    strip(15.66,1.34,102.55,8.1,.18,2.34,1.12);
    strip(6.5,1.47,114.55,9.2,.18,2.62,1.12);
    strip(11.9,2.23,94.82,24.5,.18,.54,1.1);
    block(7.1,2.2,100,3.2,4.5,1.8,brick);
    block(7.1,4.48,100,3.35,.12,1.95,bronze);
    block(1.5,1.5,101,1.3,3.3,8,brick);
  }else if(robie){
    block(-1,0,2.2,30,4.7,8.4,brick);
    strip(-1,1.64,2.25,29,8.5,.97,1.15);
    block(-1,2.45,2.35,31,.31,9.4,stone);
    block(-1,3.0,2.35,29,.84,8.65,brick);
    strip(-1,4.3,2.1,26.6,7.5,2.01,.94);
    block(-.8,2.94,7.54,16.3,1,.55,brick);
    block(-.8,3.49,7.54,16.6,.13,.74,stone);
    for(const x of [-8.7,7.1])block(x,2.94,6.36,.51,1,2.4,brick);
    eaves(-1.5,5.6,2.2,35,10.9,1.24);
    block(8.9,.93,-4.6,31,5.9,5.6,brick);
    strip(9,3.93,-4.6,30.5,5.7,1.37,1.21);
    eaves(9,4.93,-4.6,32.8,7.1,.95);
    block(1.6,5.9,-.2,11.7,2.48,9.4,brick);
    strip(1.6,7.49,-.2,11.8,9.5,1.6,.89);
    eaves(1.6,8.55,-.2,15.1,11.4,1.3);
    block(-.56,6,1.18,3.95,9.5,2.34,brick);
    block(-.56,10.77,1.18,4.18,.21,2.59,stone);
  }else{
    // Sanctuary, low connecting hall and south gathering space.
    for(const [z,w,d,h] of [[-2.35,20.3,19.9,11.1],[22.05,28.8,11.4,7.4]]){
      block(0,(h-5)/2,z,w,h-1,d,cement);
      strip(0,h-1.91,z,w-.45,d-.46,2.34,1.15);
      for(const sign of [-1,1]){
        for(let i=-2;i<=2;i++){
          const x=i*(z<0?2.88:4.1);
          block(x,h-1.77,z+sign*(d/2-.08),.62,2.99,1.04,cement);
          block(x,h-.66,z+sign*d/2,1.01,.35,1.24,stone);
        }
        for(const x of [-1,1])block(x*(w/2-1.78),(h-2.4)/2,z+sign*(d/2-1.5),3.48,h+1,3.4,cement);
        const side=sign*(w/2+.55);
        block(side,(h-5.1)/2,z,2,h-3.1,d*.63,cement);
        block(side,h-1.92,z,1.8,2.25,d*.61,glass);
        for(let j=-2;j<=2;j++){
          const along=z+j*d*.131;
          block(side,h-1.94,along,2.25,2.9,.56,cement);
          block(side,h-.76,along,2.55,.36,.9,stone);
        }
        block(side,h-3.13,z,2.22,.32,d*.66,cement);
      }
      block(0,h-.47,z,w+3.9,.25,d+2.9,shadow);
      block(0,h-.13,z,w+4.2,.47,d+3.2,cement);
      block(0,h+.13,z,w+3.55,.1,d+2.66,shadow);
      block(0,h+.73,z,w*.61,1.4,d*.64,cement);
      block(0,h+1.52,z,w*.64,.27,d*.67,shadow);
    }
    block(0,13.05,-2.35,12.4,.89,12.3,cement);
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++)
      block(2.28*i,13.53,-2.35+2.28*j,2.04,.16,2.04,0x758384);
    block(0,1.8,12,9.3,7.6,9,cement);
    block(0,5.8,12,11,.45,10,shadow);
    block(0,6.12,12,11.5,.22,10.4,cement);
  }
  return landmark(values,pattern(false,'sandstone'));
}

// Fifth Avenue axis from OSM way 170149134. Rotunda and tower envelopes
// estimated from NY_NewYorkCity first returns. The museum describes six
// ramp levels and 96 feet from the rotunda floor to the skylight.
function guggenheim(grade){
  const values=[],point=new THREE.Vector3(),color=new THREE.Color();
  const ivory=0xf6f3e9,trim=0xc9c7bd,glass=0x394c55,metal=0x696b6a;
  function put(p){
    values.push(.873*p.x-.488*p.z,p.y+grade,.488*p.x+.873*p.z,
      (p.x+p.z)/4,p.y/4,color.r,color.g,color.b);
  }
  function part(g,x,y,z,tint,angle=0){
    color.set(tint);
    g.rotateY(angle);g.translate(x,y,z);
    for(let i=0;i<g.index.count;i++)put(point.fromBufferAttribute(g.attributes.position,g.index.getX(i)));
    g.dispose();
  }
  const box=(x,y,z,w,h,d,tint,angle)=>part(new THREE.BoxGeometry(w,h,d),x,y,z,tint,angle);
  const drum=(x,z,y,h,r,R,tint)=>part(new THREE.CylinderGeometry(R,r,h,96),x,y+h/2,z,tint);
  // Continuous rising exterior ribbon and recessed glazing.
  const tau=2*Math.PI;
  function edge(t,dy,offset){
    const r=13.85+.75*t+offset;
    const a=t*tau;
    return new THREE.Vector3(3+r*Math.cos(a),4.3+3.7*t+dy,1+r*Math.sin(a));
  }
  for(let i=0;i<576;i++){
    const a=i/96,b=(i+1)/96;
    for(const [low,high,r,R,tint] of [[0,3.15,0,.55,ivory],[3.15,3.3,.55,.55,trim],
      [3.3,3.3,.55,-.28,metal],[3.3,3.71,-.28,-.28,glass],[3.71,3.71,-.28,.75,trim]]){
      color.set(tint);
      const A=edge(a,low,r),B=edge(b,low,r),C=edge(b,high,R),E=edge(a,high,R);
      for(const v of [A,B,C,A,C,E])put(v);
    }
  }
  drum(3,1,-3,7.4,13.3,13.3,glass);
  drum(3,1,4.25,21.7,13.6,17.8,glass);
  drum(3,1,25.65,2.75,18.45,18.8,ivory);
  drum(3,1,28.4,.22,18.8,18.8,trim);
  drum(3,1,28.62,.58,9.2,8.7,0x7996a1);
  for(const r of [3.4,5.9,8.7]){
    part(new THREE.TorusGeometry(r,.105,6,96).rotateX(Math.PI/2),3,29.23,1,ivory);
  }
  // A thin parapet and vertical glazing bars keep the upper terrace legible.
  part(new THREE.TorusGeometry(18.52,.23,8,128).rotateX(Math.PI/2),3,28.73,1,ivory);
  for(let i=0;i<48;i++){
    const a=tau*i/48;
    box(3+13.3*Math.cos(a),2.05,1+13.3*Math.sin(a),.15,4.6,.15,metal);
    box(-1+9.35*Math.cos(a),11.45,-29+9.35*Math.sin(a),.14,2.14,.14,trim);
  }
  for(let i=0;i<16;i++)box(3,29.22,1,17.5,.14,.16,ivory,i*Math.PI/16);
  drum(3,1,29.23,.16,1.8,1.8,ivory);
  // Monitor pavilion and low entrance gallery.
  drum(-1,-29,-3,13.4,9.2,9.2,ivory);
  drum(-1,-29,10.4,2.1,9.35,9.35,glass);
  drum(-1,-29,12.5,1.25,10,10.3,ivory);
  drum(-1,-29,13.75,1.4,6.2,5.8,trim);
  box(0,2,-16,18,9,19,glass);
  box(-4,5,-17,13,1.7,27,ivory);
  box(-7,4.2,-18,10,.32,28,trim);
  for(let z=-28;z<=-8;z+=4)box(-9,.8,z,.45,6.8,.45,ivory);
  box(14.2,18.8,-24.5,12.3,44.6,30.7,0xd8d5cb);
  box(14.2,41.4,-24.5,12.5,.65,30.9,metal);
  for(let j=0;j<8;j++){
    const y=10+j*4;
    box(14.2,y,-39.91,9.6,1.8,.2,glass);
    box(8,y,-25,.2,1.8,21,glass);
    box(20.42,y,-25,.2,1.8,21,glass);
  }
  box(21,9,5,7.6,24,30,trim);
  const mesh=landmark(values,pattern(false,'limewash'));
  mesh.name='Guggenheim rotunda and annex';
  return mesh;
}

// Transcribe the column centres in metres from the University of Memphis plan.
// The OSM hall outline establishes the local axes, not the individual shafts.
function karnak(hall,metres,sample){
  const group=new THREE.Group();
  group.name='Karnak Great Hypostyle Hall';
  group.userData.ownMaterials=true;
  group.scale.setScalar(1/metres);
  const [east,south]=hall.aisle;
  group.rotation.y=-Math.atan2(south,east);
  const grade=(x,z)=>sample((east*x-south*z)/metres,(south*x+east*z)/metres)*metres;
  const rand=(()=>{let seed=87;return ()=>((seed=seed*16807%2147483647)/2147483647);})();
  const obj=new THREE.Object3D();
  const stone=()=>{
    const c=document.createElement('canvas');c.width=c.height=512;
    const g=c.getContext('2d');
    g.fillStyle='#f7dbad';g.fillRect(0,0,512,512);
    for(let i=0;i<35000;i++){
      g.fillStyle=rand()<.5?'#8e55251a':'#fff7e838';
      g.fillRect(512*rand(),512*rand(),rand()*8,rand()*3);
    }
    for(let i=0;i<12;i++){
      const y=Math.floor(i*512/12);
      g.fillStyle='#875a38';g.fillRect(0,y,512,1);
      g.fillStyle='#fff3d3';g.fillRect(0,y+1,512,1);
      for(let j=0;j<4;j++){
        g.fillStyle='#9a653f9c';g.fillRect((i%2)*64+128*j,y,1,43);
      }
    }
    const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
    map.wrapS=map.wrapT=THREE.RepeatWrapping;map.anisotropy=4;
    return new THREE.MeshLambertMaterial({map,side:THREE.DoubleSide});
  };
  function batch(name,shape,items){
    const mesh=new THREE.InstancedMesh(shape,stone(),items.length);
    mesh.name=name;
    items.forEach(([x,y,z,w,h,d],i)=>{
      obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.updateMatrix();
      mesh.setMatrixAt(i,obj.matrix);
      mesh.setColorAt(i,new THREE.Color().setScalar(.59+.33*rand()));
    });
    group.add(mesh);
  }
  const large=[],small=[],beams=[];
  function column(x,z,big){
    const h=big?hall.naveHeight:hall.wingHeight;
    (big?large:small).push([x,grade(x,z)-.55,z,1,h+.55,1]);
    beams.push([x,grade(x,z)+h-.34,z,big?3.85:2.84,.7,big?3.85:2.84]);
  }
  for(const sign of [-1,1]){
    for(let j=0;j<6;j++)column((j-2.5)*7.45,sign*4.86,true);
    for(let j=0;j<9;j++){
      const x=(j-4)*5.54;
      for(let k=0;k<6;k++)column(x,sign*(19.3+k*5.87),false);
      if(j<7)column(x,sign*13.31,false);
    }
    for(const z of [4.86,13.31]){
      const y=z<10?20:14;
      for(let j=-2;j<=2;j++){
        const x=j*7.45;
        beams.push([x,grade(x,z*sign)+y+.79,z*sign,7.51,1.58,2.52]);
      }
    }
    // Perimeter masonry is partial to expose the interior during the pass.
    for(const x of [-1,1])for(let i=0;i<6;i++){
      const z=sign*(9+i*7.5),y=grade(x*26,z),h=5+rand()*4;
      beams.push([x*26,y+h/2-1,z,3,h+2,7.55]);
    }
    for(const x of [-15,15])beams.push([x,grade(x,sign*51)+3,sign*51,22,9,2.6]);
  }
  const profile=rows=>{
    const geo=new THREE.LatheGeometry(rows.map(([r,y])=>new THREE.Vector2(r,y)),48);
    // The rings have uneven spacing. Map stone courses by height.
    for(let i=0;i<geo.attributes.uv.count;i++){
      geo.attributes.uv.setY(i,geo.attributes.position.getY(i));
    }
    return geo;
  };
  batch('Open papyrus',profile([[1.95,0],[1.95,.065],[1.65,.068],[1.72,.16],[1.48,.78],[1.52,.81],[1.57,.85],[1.83,.9],[2.5,.95],[3.05,.958],[3.05,.966],[0,.966]]),large);
  batch('Closed buds',profile([[1.77,0],[1.77,.09],[1.47,.093],[1.55,.2],[1.23,.76],[1.34,.78],[1.37,.8],[1.28,.81],[1.58,.86],[1.55,.9],[1.27,.96],[0,.96]]),small);
  batch('Abaci and lintels',new THREE.BoxGeometry(),beams);
  // Reconstructed paving replaces stretched overhead shadows along the aisle.
  const floor=[],tex=[],shade=[],indices=[];
  for(let j=0;j<=20;j++)for(let i=0;i<=120;i++){
    const x=(i-60)*.5,z=(j-10)*.52;
    floor.push(x,grade(x,z)+.055,z);
    tex.push(x/6,z/12);
    const dx=x-7.45*(Math.round(x/7.45-.5)+.5);
    const light=.46+.39*THREE.MathUtils.smoothstep(Math.hypot(dx,Math.abs(z)-4.86),1.5,4.8);
    shade.push(light,light,light);
    const a=j*121+i;
    if(i*j)indices.push(a-122,a-1,a,a-122,a,a-121);
  }
  const slab=new THREE.BufferGeometry();
  slab.setAttribute('position',new THREE.Float32BufferAttribute(floor,3));
  slab.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));
  slab.setAttribute('color',new THREE.Float32BufferAttribute(shade,3));
  slab.setIndex(indices);slab.computeVertexNormals();
  const paving=stone();paving.vertexColors=true;
  group.add(new THREE.Mesh(slab,paving));
  return group;
}
