import {pigmentWeight} from './painted-projection.js?v=11';
import * as THREE from './vendor/three.module.js';

const {lerp,clamp,smoothstep}=THREE.MathUtils;
const V=(...v)=>new THREE.Vector3(...v);
// Horizon and sample rectangles in the traced study grid, plus the building to circle.
// Palette samples come from the work itself, including the shadows and highlights.
const routes={
  0:[43,0,[5,0,60,107],[224,113,248,150],[85,45,143,75],[76,23,150,39]],
  2:[76,0,[0,0,301,121],[14,200,73,280],[241,111,272,132],[227,122,276,132]],
  3:[151,6,[0,0,340,138],[113,260,172,275],[139,180,160,200],[3,168,94,182]],
  4:[99,0,[0,0,340,113],[16,96,160,158],[235,155,273,172],[233,148,279,162]],
  5:[83,0,[172,1,333,78],[13,198,126,234],[9,127,46,151],[8,98,58,118]],
  10:[73,0,[0,0,340,113],[53,87,134,131],[53,89,134,117],[4,88,116,113]],
  11:[160,2,[87,10,323,132],[135,186,290,220],[152,214,242,242],[161,207,251,222]]
};

export function createVillage(art,id,study,panorama) {
  const [w,h]=study.size;
  const [horizon,subject,skyBox,soil,stone,tile]=routes[id];
  const ink=id===0 || id===4, swirl=id===11;
  const scene=new THREE.Scene(), root=new THREE.Group();
  scene.add(root);
  let seed=1823+id;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const maps=new Set(), materials=new Set(), geometries=new Set();
  function canvas(width,height) {
    const c=document.createElement('canvas');
    c.width=width; c.height=height;
    return c.getContext('2d');
  }
  const palette=canvas(w,h);
  palette.drawImage(art,0,0,w,h);
  const data=palette.getImageData(0,0,w,h).data;
  function sample(rect,light=1) {
    const [l,t,r,b]=rect;
    const i=4*(Math.floor(lerp(t,b,rnd()))*w+Math.floor(lerp(l,r,rnd())));
    return 'rgb('+[0,1,2].map(c=>Math.round(data[i+c]*light)).join(',')+')';
  }
  function texture(ctx) {
    const map=new THREE.CanvasTexture(ctx.canvas);
    map.colorSpace=THREE.SRGBColorSpace;
    map.wrapS=map.wrapT=THREE.MirroredRepeatWrapping;
    map.anisotropy=4;
    maps.add(map);
    return map;
  }
  function patch(ctx,rect,x,y,width,height) {
    const [l,t,r,b]=rect;
    ctx.drawImage(art,l*art.width/w,t*art.height/h,(r-l)*art.width/w,(b-t)*art.height/h,x,y,width,height);
  }
  function marks(c,rect,count,size,angle=0) {
    const {width,height}=c.canvas;
    c.save();
    c.lineCap='round';
    for(let i=0;i<count;i++){
      const x=rnd()*width,y=rnd()*height,n=size*(.22+rnd());
      const a=angle+(swirl?Math.sin(x/25+y/41)*.7:0)+(rnd()-.5)*.45;
      c.strokeStyle=sample(rect,.74+rnd()*.64);
      c.globalAlpha=(ink?.19:.36)*(.35+rnd());
      c.lineWidth=n*(ink?.09:.23);
      c.beginPath(); c.moveTo(x,y);
      c.quadraticCurveTo(x+n*.55,y+n*Math.sin(a)*.36,x+n*Math.cos(a),y+n*Math.sin(a));
      c.stroke();
    }
    c.restore();
  }
  function wash(rect,size=512) {
    const c=canvas(size,size);
    patch(c,rect,0,0,size,size);
    marks(c,rect,2500,size*.09);
    marks(c,rect,10000,size*.021);
    return c;
  }
  const dark=swirl?'#0b1931':ink?'#322b25':'#201c1c';
  function facade(variant) {
    const c=wash(stone);
    c.fillStyle=dark;
    c.globalAlpha=.22;
    c.fillRect(0,0,512,45);
    c.fillRect(0,482,512,30);
    c.lineWidth=2;
    for(let y=0;y<512;y+=14){
      c.strokeStyle=sample(stone,.52);
      c.beginPath(); c.moveTo(0,y); c.lineTo(512,y+rnd()*3); c.stroke();
      for(let x=rnd()*36;x<512;x+=39) c.fillRect(x,y,2,13);
    }
    c.globalAlpha=1;
    const bays=variant===1?2:3, floors=variant===2?1:2;
    for(let row=0;row<floors;row++) for(let j=0;j<bays;j++){
      const door=variant!==1 && row===floors-1 && j===1;
      const x=(j+.5)*512/bays, base=door?509:(row+.83)*500/floors;
      const radius=door?51:30, top=base-(door?173:97);
      c.lineWidth=10;
      c.strokeStyle=sample(stone,1.35);
      c.fillStyle=dark;
      c.beginPath(); c.moveTo(x-radius,base); c.lineTo(x-radius,top);
      c.arc(x,top,radius,Math.PI,Math.PI*2); c.lineTo(x+radius,base); c.closePath();
      c.stroke(); c.fill();
      c.globalAlpha=.68;
      for(let k=0;k<6;k++){
        c.fillStyle=door?sample(tile,.62):swirl && rnd()>.48?'#f0cd69':sample(skyBox,.85);
        c.fillRect(x-radius+6+k%2*(radius-1),top+4+Math.floor(k/2)*(base-top)/3,radius-10,(base-top)/3-9);
      }
      c.globalAlpha=1;
      c.fillStyle=sample(stone,1.25);c.fillRect(x-radius-11,base,2*radius+22,7);
    }
    if(ink)for(let i=0;i<=bays;i++){
      c.fillStyle=dark;c.globalAlpha=.55;c.fillRect(i*510/bays,0,6,512);
    }
    c.globalAlpha=1;
    marks(c,stone,6800,11,swirl?.7:0);
    return texture(c);
  }
  const facades=[0,1,2].map(facade);
  const roof=wash(tile);
  for(let i=0;i<512;i+=19) {
    roof.globalAlpha=.42;
    roof.fillStyle=sample(tile,.48);roof.fillRect(0,i,512,3);
    for(let j=rnd()*22;j<512;j+=24) {
      roof.fillStyle=sample(tile,1.35);roof.fillRect(j,i,3,16);
    }
  }
  roof.globalAlpha=1;
  marks(roof,tile,5000,12);
  const tiles=texture(roof);
  const plain=texture(wash(stone));
  function mat(map,light=1) {
    const material=new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide,toneMapped:false});
    material.color.setScalar(light);
    materials.add(material);
    return material;
  }
  function mesh(geometry,material,parent=root) {
    geometries.add(geometry);
    const obj=new THREE.Mesh(geometry,material);
    parent.add(obj);
    return obj;
  }
  // Panoramas wrap once. The sphere extends above the camera as well as
  // below the horizon, so looking up in Roam cannot reveal a ceiling edge.
  const horizonMap=new THREE.Texture(panorama||art);
  horizonMap.colorSpace=THREE.SRGBColorSpace;
  horizonMap.needsUpdate=true;
  maps.add(horizonMap);
  const skyMaterial=mat(horizonMap);
  skyMaterial.fog=false;
  const dome=mesh(new THREE.SphereGeometry(148,64,40),skyMaterial);
  dome.frustumCulled=false;

  const horizonHeight=({0:.14,2:.12,3:.123,4:.135,5:.11,10:.153,11:.178})[id];
  // Feather many small strokes across the ground to avoid stamping the same
  // recognizable feature once per tile.
  const groundPaint=wash(soil,768);
  marks(groundPaint,soil,18000,65);
  marks(groundPaint,soil,22000,16);
  if(id===3) {
    groundPaint.fillStyle='rgba(66,46,34,.52)';groundPaint.fillRect(0,0,768,768);
    marks(groundPaint,stone,25000,26);
  }
  const floorMap=texture(groundPaint);
  floorMap.repeat.set(16,16);
  const groundMaterials=new Set();
  function ground(map,width,length,y,z) {
    const floor=mesh(new THREE.PlaneGeometry(width,length,id===5&&y>0?480:1),mat(map));
    groundMaterials.add(floor.material);
    floor.rotation.x=-Math.PI/2;floor.position.set(0,y,z);
    return floor;
  }
  ground(floorMap,190,190,0,0);
  const focal=h*.83, eye=2.4;
  const main=study.buildings[subject];
  const baseDepth=eye*focal/(main[2]-horizon);
  const focus=new THREE.Vector3();
  const shadow=canvas(128,128);
  const fade=shadow.createRadialGradient(64,64,0,64,64,64);
  fade.addColorStop(0,'rgba(12,8,19,.8)');fade.addColorStop(1,'rgba(12,8,19,0)');
  shadow.fillStyle=fade;shadow.fillRect(0,0,128,128);
  const shade=mat(texture(shadow)); shade.transparent=true;shade.depthWrite=false;
  const box=new THREE.BoxGeometry(), foot=new THREE.PlaneGeometry();
  const stack=mat(plain,.9);
  const detail=mat(tiles,.64);
  const side=mat(facades[1],.65), sun=mat(facades[0],1.12), rear=mat(facades[2],.92);
  const trim=mat(plain,.57), cover=mat(tiles,.96);
  const buildings=[];
  function house(x,z,width,height,depth,rise,kind,front,rotation=0) {
    const group=new THREE.Group();root.add(group);
    group.position.set(x,0,z);group.rotation.y=rotation;
    const patch=mesh(foot,shade,group);
    patch.rotation.x=-Math.PI/2;patch.position.set(width*.2,.012,-depth*.21);
    patch.scale.set(width*2.35,depth*2.45,1);
    buildings.push(group);
    const walls=mesh(box,id===10&&width<height*.21?stack:[side,sun,trim,trim,front,rear],group);
    walls.scale.set(width,height,depth); walls.position.y=height/2;
    const ledge=mesh(box,trim,group);
    ledge.scale.set(width*1.07,Math.min(height*.046,.09),depth*1.06);
    ledge.position.y=height;
    const skirting=mesh(box,trim,group);
    skirting.scale.set(width*1.04,height*.09,depth*1.04);
    skirting.position.y=height*.045;
    if(ink){
      for(let i=0;i<=4;i++) {
        const post=mesh(box,detail,group);
        post.scale.set(width*.026,height,depth*1.04);
        post.position.set(width*(i/4-.5),height/2,0);
      }
    }
    const a=width*(kind==='pavilion'?.69:.56),b=depth*.55;
    const ridge=kind==='spire'?0:kind==='gable'?.96:.59;
    const p=[[-a,0,b],[a,0,b],[a,0,-b],[-a,0,-b],[-a*ridge,rise,0],[a*ridge,rise,0]];
    const pos=[],uv=[],shades=[];
    for(const [indices,level] of [[[0,1,5,4],1],[[1,2,5],.64],[[2,3,4,5],.78],[[3,0,4],1.12]]) {
      for(const i of indices.length===3?[0,1,2]:[0,1,2,0,2,3]){
        pos.push(...p[indices[i]]); shades.push(level,level,level);
        uv.push(i===2&&indices.length===3?.5:i===1||i===2?1:0,i>=2?1:0);
      }
    }
    const g=new THREE.BufferGeometry();
    for(const [key,array,n] of [['position',pos,3],['uv',uv,2],['color',shades,3]]) g.setAttribute(key,new THREE.Float32BufferAttribute(array,n));
    cover.vertexColors=true;
    mesh(g,cover,group).position.y=height;
    return group;
  }
  let extent;
  const obstacles=[];
  for(const [index,building] of study.buildings.entries()) {
    const [l,r,base,eave,peak,kind,span]=building;
    const d=clamp(eye*focal/Math.max(base-horizon,1),baseDepth*.66,baseDepth*1.75);
    const unit=d/focal, x=((l+r)/2-w/2)*unit;
    const width=(r-l)*unit, depth=span*unit, height=(base-eave)*unit;
    const rise=Math.max(peak<eave?(eave-peak)*unit:.02,.035);
    const z=-d-depth/2;
    if(index===subject) {
      focus.set(x,(height+rise)*.53,z);
      extent=Math.max(width,depth,height+rise);
    }
    if(index!==subject && ((id===11 && [3,6,7].includes(index)) || (id===3&&index===7) || (id===0&&[1,2].includes(index)) || (id===5 && index===2)))continue;
    const c=canvas(384,384);
    patch(c,[l,eave,r,base],0,0,384,384);
    marks(c,[l,eave,r,base],3000,8);
    const group=house(x,z,width,height,depth,rise,kind,id===11?sun:mat(texture(c)));
    if(index===subject) {
      if(id===11 || id===3) {
        const towerWidth=width*(id===11?.32:.19);
        const towerHeight=id===11?width*1.17:height*.44;
        const spire=house(x,z,towerWidth,towerHeight,towerWidth,id===11?width*1.2:height*.26,'spire',side);
        spire.position.set(x,id===11?0:height+rise*.6,z+(id===11?depth*.38:0));
        if(id===11) {
          extent=width*2.42;
          focus.y=width*1.02;
        }
      }
      if(id===0) {
        const upper=house(x,z,width*.79,height*.49,depth*.8,height*.35,'pavilion',sun);
        upper.position.y=height*.96;
        focus.y=height*.86;
        extent=width*1.35;
      }
      if(id===5) {
        const chimney=mesh(box,stack,group);
        chimney.scale.set(width*.095,height*1.65,depth*.18);
        chimney.position.set(width*.31,height*.825,0);
      }
      if(id===2) {
        for (const s of [-1,1])for(const t of [-1,1]) {
          house(x+width*.48*s,z+depth*.48*t,width*.19,height*1.2,width*.19,width*.19,'spire',side);
        }
      }
      if(id===10) {
        house(x,z-.6,1.54,.37,.74,.13,'hip',side);
        house(x-.88,z-.96,1.24,.34,.7,.16,'hip',sun);
        focus.y=height*.38;
      }
    } else {
      const delta=group.position.clone().sub(focus); delta.y=0;
      const min=extent?extent*1.26+Math.max(width,depth)*.5:0;
      if(id!==3 && id!==11 && id!==2 && delta.length()<min) group.position.copy(delta.normalize().multiplyScalar(min)).add(focus).setY(0);
      obstacles.push(group);
    }
  }
  const reach=Math.max(extent*(id===11?1.36:id===3||id===5||id===10?2.26:1.95),1.7);
  for(const group of obstacles) {
    if(id===3||id===11||id===2)continue;
    const delta=group.position.clone().sub(focus); delta.y=0;
    if(delta.length()<reach*1.47) {
      group.position.copy(delta.normalize().multiplyScalar(reach*1.47)).add(focus).setY(0);
    }
    if(group.position.z>focus.z && Math.abs(group.position.x)<extent*.9)group.position.x+=reach*1.52;
  }
  // Carry the town beyond the visible row, leaving the approach and orbit clear.
  for(let i=0;i<(id===4||id===5?2:82);i++){
    const theta=i*2.4, distance=reach*(2.1+3*rnd());
    const x=focus.x+distance*Math.sin(theta),z=focus.z+distance*Math.cos(theta);
    if(z>focus.z && (Math.abs(x)<4 || study.water)) continue;
    const s=extent*(.28+.48*rnd());
    house(x,z,s,s*(.42+rnd()*.44),s*.72,s*.32,ink?'pavilion':'hip',sun,theta);
  }
  const bank=-baseDepth+extent*.19;
  const channel=id===5?3.2:Math.max(9,extent*4);
  let river;
  if(study.water) {
    const water=texture(wash([45,study.water+5,265,Math.min(h,study.water+35)]));
    water.repeat.set(11,1.6);
    const course=ground(water,160,channel,.018,bank+channel/2);
    river=course.material;
    if(id===5){
      const vertices=course.geometry.attributes.position;
      for(let i=0;i<vertices.count;i++){
        const x=vertices.getX(i),y=vertices.getY(i);
        vertices.setY(i,y*(1+.14*Math.cos(x*1.5))-
          Math.sin(x*.52)*smoothstep(Math.abs(x),3,10)*2.3+.08*Math.sin(x*4));
      }
    }
    if(id===3||id===10){
      const quay=mesh(box,trim);
      quay.scale.set(110,.23,.19);quay.position.set(0,.04,bank);
      for(let j=-12;j<=12;j++){
        const bollard=mesh(box,trim);bollard.scale.set(.11,.22+rnd()*.17,.11);
        bollard.position.set(j*.77,.17,bank+.04);
      }
    }
    for(let i=0;i<(id===5?0:10);i++){
      const x=focus.x+(i%2===0?-1:1)*reach*(.83+rnd()*2.6),z=bank+.8+channel*.65*rnd();
      const boat=mesh(new THREE.SphereGeometry(1,12,6),trim);
      boat.scale.set(.94,.21,.32);
      boat.position.set(x,.025,z);
      const mast=mesh(box,detail);mast.scale.set(.033,1.7,.033);mast.position.set(x,.86,z);
    }
  }
  // Broken tree lines, distant banks and clustered roofs extend around the
  // original viewpoint. All materials use strokes sampled from this work.
  const leafRect=({0:[105,137,158,203],2:[197,174,259,239],3:[189,171,211,194],4:[89,123,145,165],5:[64,60,144,153],10:[91,104,167,126],11:[55,126,84,222]})[id];
  const leaves=wash(leafRect,256);
  marks(leaves,leafRect,11000,22,swirl?1.3:.8);
  const crownMap=texture(leaves);
  const crownMat=mat(crownMap,.87);
  const crownGeo=new THREE.SphereGeometry(1,16,13);
  const positions=crownGeo.attributes.position;
  const gradients=[];
  for(let i=0;i<positions.count;i++){
    const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
    const f=1+.16*Math.sin(8*x+4*z)*Math.cos(8*y+z);
    positions.setXYZ(i,x*f,y*f,z*f);
    const value=.68+.47*y-.21*x;
    gradients.push(value,value,value);
  }
  crownGeo.setAttribute('color',new THREE.Float32BufferAttribute(gradients,3));
  crownMat.vertexColors=true;
  const foliage=new THREE.InstancedMesh(crownGeo,crownMat,1900);
  geometries.add(crownGeo);root.add(foliage);
  const tree=new THREE.Object3D();
  let trees=0;
  const shadows=new THREE.InstancedMesh(foot,shade,240);
  shadows.rotation.x=-Math.PI/2;
  root.add(shadows);
  let shadowCount=0;
  function tuft(x,y,z,a,b,c){
    tree.position.set(x,y,z);tree.scale.set(a,b,c);tree.rotation.y=rnd()*6;
    tree.updateMatrix();
    foliage.setMatrixAt(trees++,tree.matrix);
  }
  // Constable's riverbank has a few broad, branching trees. Register
  // their trunks and crowns to the painted bank before adding distant trees.
  if(id===5){
    const branchGeo=new THREE.CylinderGeometry(.42,1,1,7);
    const bark=mat(plain,.66);
    const up=new THREE.Vector3(0,1,0);
    function branch(a,b,r){
      const stem=mesh(branchGeo,bark);
      stem.position.copy(a).lerp(b,.5);
      const axis=b.clone().sub(a);
      stem.scale.set(r,axis.length(),r);
      stem.quaternion.setFromUnitVectors(up,axis.normalize());
    }
    for(const [u,v,wide,tall] of [[69,157,34,83],[104,154,49,119],
      [134,158,42,107],[163,158,25,84],[207,151,29,64],[233,150,15,39]]){
      const d=clamp(eye*focal/(v-horizon),baseDepth*.66,baseDepth*1.75);
      const unit=d/focal, cx=(u-w/2)*unit, z=-d;
      const height=tall*unit, radius=wide*unit*.5;
      const base=new THREE.Vector3(cx,0,z);
      const fork=new THREE.Vector3(cx+radius*.12,height*.48,z);
      branch(base,fork,radius*.13);
      for(let k=0;k<11;k++){
        const a=k*2.39996, spread=radius*(.42+.53*rnd());
        const tip=new THREE.Vector3(cx+Math.cos(a)*spread,
          height*(.62+.35*rnd()),z+Math.sin(a)*spread*.63);
        branch(fork,tip,radius*(.038+.025*rnd()));
        for(let q=0;q<3;q++){
          tuft(tip.x+(rnd()-.5)*radius*.35,tip.y+(rnd()-.5)*height*.10,
            tip.z+(rnd()-.5)*radius*.4,radius*(.23+.19*rnd()),
            height*(.09+.075*rnd()),radius*(.22+.18*rnd()));
        }
      }
    }
  }
  for(let j=0;j<(id===5?24:240);j++) {
    const angle=j*2.4,radius=reach*(1.36+5.9*rnd());
    const x=focus.x+Math.sin(angle)*radius,z=focus.z+Math.cos(angle)*radius;
    if(study.water&&z>bank-.14&&z<bank+channel+.24)continue;
    if(z>focus.z && Math.abs(x)<2.2 && z<3)continue;
    const size=extent*(.22+rnd()*.64)*(id===5||id===4?1.75:id===10?.35:1);
    const a=size*(swirl?.16:.4);
    tree.position.set(x,-z,.009);
    tree.scale.set(4*a,3*a,1);
    tree.rotation.set(0,0,0);tree.updateMatrix();
    shadows.setMatrixAt(shadowCount++,tree.matrix);
    for(let q=0;q<5;q++){
      tuft(x+(rnd()-.5)*a,size*(.29+rnd()*.45),z+(rnd()-.5)*a,
        a*(.48+rnd()*.43),size*(.23+rnd()*.37),a*.68);
    }
    tuft(x,.21*size,z,a*.32,.4*size,a*.3);
  }
  if(id===5){
    for(let k=0;k<150;k++){
      const x=-6-rnd()*18,side=k%2===0?1:-1;
      const z=bank+channel/2+Math.sin(x*.52)*smoothstep(Math.abs(x),3,10)*2.3;
      const r=.12+rnd()*.34;
      tuft(x,r*.5,z+side*(channel*.54+rnd()*.6),r*1.45,r,r);
      if(k%4===0)tuft(x,r*2.7,z+side*(channel*.74+rnd()*1.8),r*1.7,r*3.5,r*1.9);
    }
  }
  foliage.count=trees;shadows.count=shadowCount;
  // Let the illustrated skyline replace the old opaque, leaf-textured ridge.
  // Nearby surfaces retain their geometry and parallax.
  const haze=new THREE.Color(sample(skyBox));
  scene.fog=new THREE.FogExp2(haze,.018);
  scene.background=haze;
  // At the initial eye point all surfaces share one perspective projection
  // of the original. Each surface then reveals its own UV painting as the
  // angle changes. The canvas is never placed on a billboard in the world.
  const source=new THREE.Texture(art);
  source.colorSpace=THREE.SRGBColorSpace;
  source.needsUpdate=true;
  maps.add(source);
  // Trace the foreground cypress in study coordinates. Each spire is a
  // tapered, irregular volume, registered to the initial eye like the town.
  if(swirl){
    const pos=[],uv=[],indices=[],sides=24,depth=eye*focal/(268-horizon);
    function spire(rows,offset){
      const first=pos.length/3;
      rows.forEach(([y,left,right],i)=>{
        for(let j=0;j<sides;j++){
          const a=j*2*Math.PI/sides, r=(right-left)*.5;
          const dx=Math.cos(a), x=left+r*(1+dx);
          const z=depth+offset-Math.sin(a)*r*depth/focal*(.68+.11*Math.sin(7*a+i));
          pos.push((x-w/2)*z/focal,eye+(horizon-y)*z/focal,-z);
          uv.push((left+r*(1+.89*dx))/w,1-Math.min(262,y)/h);
          if(i){
            const b=first+i*sides+j,c=first+i*sides+(j+1)%sides;
            indices.push(b-sides,c-sides,b,b,c-sides,c);
          }
        }
      });
    }
    spire([[273,48,145],[251,47,131],[229,52,113],[209,56,99],[187,55,91],[165,53,88],[139,57,84],[117,56,80],[93,55,78],[80,64,77],[65,68,73],[48,66,69],[23,71,71]],0);
    spire([[271,95,155],[249,91,143],[227,87,127],[201,93,118],[184,98,108],[164,101,101]],-.12);
    spire([[269,47,85],[242,48,74],[215,54,70],[193,60,64],[174,58,58]],-.2);
    const tree=new THREE.BufferGeometry();
    tree.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    tree.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    tree.setIndex(indices);
    const cypress=mesh(tree,mat(source));
    cypress.name='Saint-Rémy foreground cypress';
  }
  // Invert the painted lens for small structures and figures. Each solid
  // has its own contact point and joins the same swept collision test.
  function foreground(name,x,base,depth=eye*focal/(base-horizon)){
    const unit=depth/focal, group=new THREE.Group();
    group.name=name;
    group.position.set((x-w/2)*unit,eye-(base-horizon)*unit,-depth);
    group.scale.setScalar(unit);
    root.add(group);
    buildings.push(group);
    return (geometry,m,x,y,z,sx,sy,sz)=>{
      const obj=mesh(geometry,m,group);
      obj.position.set(x,y,z);
      obj.scale.set(sx,sy,sz);
      return obj;
    };
  }
  const round=new THREE.SphereGeometry(1,12,8);
  geometries.add(round);
  function person(add,x,y,size){
    add(round,trim,x,y+size*.88,0,size*.10,size*.12,size*.10);
    add(round,side,x,y+size*.50,0,size*.16,size*.37,size*.13);
    for(const k of [-1,1])add(box,trim,x+k*size*.06,y+size*.14,0,size*.065,size*.28,size*.09);
  }
  if(id===0){
    for(const [x,y] of [[27,177],[36,173],[49,169],[186,173],[199,181],[223,160],[231,164],[246,157],[265,168],[282,163]]){
      person(foreground('Procession',x,y),0,0,Math.max(9,(y-horizon)*.12));
    }
  }
  if(id===2){
    // The arch spans the ravine between the two towers.
    const add=foreground('Alcántara bridge',105,202);
    const arch=new THREE.Shape();
    arch.moveTo(-25,0);arch.lineTo(-25,9);arch.lineTo(25,9);arch.lineTo(25,0);
    arch.lineTo(20,0);arch.quadraticCurveTo(0,13,-20,0);arch.closePath();
    add(new THREE.ExtrudeGeometry(arch,{depth:5,bevelEnabled:false}),plain,0,0,-2.5,1,1,1);
    add(box,trim,0,10,0,51,2,6);
  }
  if(id===4){
    for(const [x,y,height] of [[206,170,33],[223,172,23],[254,149,30],[290,178,39],[304,170,29]]){
      const add=foreground('Inwang pine',x,y);
      add(box,trim,0,height/2,0,1,height,1);
      for(let j=0;j<4;j++)add(round,side,Math.sin(j*4)*4,height*(.57+.14*j),0,8-j,3.5,4);
    }
  }
  if(id===5){
    const add=foreground('Hay wain',218,204);
    add(box,side,0,14,0,34,8,13);
    const wheel=new THREE.TorusGeometry(8,1,6,24);
    for(const x of [-12,13]){
      add(wheel,trim,x,8,7,1,1,1);
      for(let k=0;k<5;k++)add(box,trim,x,8,7,.65,15,.7).rotation.z=k*Math.PI/5;
    }
    person(add,-8,19,11);
    for(const z of [-3,4]){
      add(round,trim,-31,13,z,13,5,3);
      add(round,trim,-43,17,z,4,5,2.8);
      for(const x of [-39,-24])add(box,trim,x,6,z,2,12,2);
    }
  }
  if(id===10){
    for(const [x,y,size] of [[162,194,1],[100,170,.66]]){
      const add=foreground('Harbor skiff',x,y);
      add(round,trim,0,4*size,0,16*size,4.2*size,4*size);
      person(add,-4*size,6*size,10*size);
      person(add,1*size,6*size,7*size);
    }
  }
  const opening=new THREE.Matrix4(),origin=V(), flow={value:0};
  // Register each town against the lens used to construct the waterfront.
  // Keep the paint fixed to its facades even when the chase camera turns.
  {
    scene.userData.levelEntry=true;
    if(id!==3)scene.userData.chaseLift=.19;
    const lens=new THREE.PerspectiveCamera(2*Math.atan(h/(2*focal))*180/Math.PI,w/h,.015,240);
    lens.position.set(0,eye,0);
    lens.updateMatrixWorld();
    lens.projectionMatrix.elements[9]=2*horizon/h-1;
    opening.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse);
    origin.copy(lens.position);
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const epoch=performance.now();

  for(const m of materials){
    if(!m.map) continue;
    m.onBeforeCompile=shader=>{
      shader.uniforms.flow=flow;
      shader.uniforms.movingSky={value:swirl && m===skyMaterial};
      shader.uniforms.movingWater={value:m===river};
      shader.uniforms.horizonMap={value:horizonMap};
      shader.uniforms.isSky={value:m===skyMaterial};
      shader.uniforms.onGround={value:groundMaterials.has(m)};
      shader.uniforms.skyTurn={value:swirl ? .13 : 0};
      shader.uniforms.horizonHeight={value:horizonHeight};
      shader.uniforms.skySlope={value:swirl ? .96 : .82};
      shader.uniforms.artSource={value:source};
      shader.uniforms.printRange={value:baseDepth*2.4};
      shader.uniforms.opening={value:opening};shader.uniforms.paintEye={value:origin};
      shader.uniforms.lens={value:new THREE.Vector4(focal/w,focal/h,horizon/h,eye)};
      shader.vertexShader='varying vec3 originalRay;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        vec4 worldPoint=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          worldPoint=instanceMatrix*worldPoint;
        #endif
        originalRay=(modelMatrix*worldPoint).xyz;
        #include <project_vertex>
      `);
      shader.fragmentShader=`
        uniform float flow;
        uniform bool movingSky,movingWater;
        // Tangent to each curl. Keep the eye, stars and perimeter registered.
        vec2 curl(vec2 p,vec2 center,vec2 radius,float phase){
          vec2 q=(p-center)/radius;
          float r=length(q);
          float band=smoothstep(.06,.28,r)*(1.-smoothstep(.62,1.,r));
          float turn=sin(flow*.38+phase-r*4.)-sin(phase-r*4.);
          return vec2(-q.y,q.x)*radius*(.092*band*turn);
        }
        uniform sampler2D horizonMap;
        uniform float horizonHeight;
        uniform float skySlope;
        uniform bool isSky;
        uniform bool onGround;
        uniform float skyTurn;
        // Crossfade an overlap at the longitude wrap. Explicit derivatives
        // prevent a stripe of blurred mip levels at the atan discontinuity.
        vec3 skyPaint(vec3 ray) {
          vec3 d=normalize(ray);
          float lon=fract(atan(d.x,-d.z)/6.2831853+.5+skyTurn);
          float alt=asin(clamp(d.y,-1.,1.));
          float u=.06+.94*lon;
          float v=clamp(horizonHeight+alt*skySlope,.002,.998);
          vec2 p=vec2(u,v);
          if(movingSky){
            float sky=smoothstep(horizonHeight+.03,horizonHeight+.15,v)*(1.-smoothstep(.68,.86,v));
            p.x+=sky*.009*(sin(flow*.29+v*22.)-sin(v*22.))*sin(3.14159*lon);
            p+=curl(p,vec2(.65,.43),vec2(.079,.20),.4);
          }
          vec2 dx=dFdx(p), dy=dFdy(p);
          dx.x=clamp(dx.x,-.01,.01);
          dy.x=clamp(dy.x,-.01,.01);
          vec3 col=textureGrad(horizonMap,p,dx,dy).rgb;
          if(u>.94){
            vec3 wrap=textureGrad(horizonMap,p-vec2(.94,0.),dx,dy).rgb;
            col=mix(col,wrap,smoothstep(.94,1.,u));
          }
          // Use a planar patch overhead so the poles never pinch or streak.
          vec2 cap=vec2(.48,.79)+d.xz*vec2(.115,.30);
          vec3 overhead=texture2D(horizonMap,cap).rgb;
          return mix(col,overhead,smoothstep(.74,1.,v));
        }
        uniform sampler2D artSource;
        uniform vec4 lens;
        uniform mat4 opening;uniform vec3 paintEye;
        ${pigmentWeight}
        varying vec3 originalRay;
        float pigment(vec2 p) {
          vec3 t=fract(vec3(p.xyx)*.1031);
          t+=dot(t,t.yzx+33.33);
          return fract((t.x+t.y)*t.z);
        }
      `+shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 paper=gl_FragCoord.xy;
        vec2 grain=paper*vec2(.17,.31);
        grain.y+=sin(paper.x*.03+paper.y*.025)*1.65;
        vec2 cell=floor(grain+.45*vec2(pigment(paper),pigment(paper.yx)));
        float stroke=pigment(cell)-.5;
        float fiber=pigment(paper)-.5;
        vec2 wobble=(stroke*.95+fiber*.48)*dFdx(vMapUv)+(pigment(cell.yx)-.5)*dFdy(vMapUv);
        if(movingWater){
          float bankFade=smoothstep(0.,.1,min(vMapUv.y,1.6-vMapUv.y));
          wobble+=bankFade*vec2(-flow*.019,.008*sin(41.*vMapUv.x-flow*1.8+vMapUv.y*9.));
        }
        vec4 painted=texture2D(map,vMapUv+wobble);
        painted.rgb*=1.+stroke*.135+fiber*.18;
        if(movingWater){
          vec3 reflection=skyPaint(normalize(vec3(originalRay.x-cameraPosition.x,abs(originalRay.y-cameraPosition.y),originalRay.z-cameraPosition.z)));
          float glint=.28+.15*sin(82.*vMapUv.y+flow+stroke*3.);
          painted.rgb=mix(painted.rgb,reflection,glint);
        }
        diffuseColor*=painted;
      `).replace('#include <colorspace_fragment>',`
        vec3 ray=originalRay-cameraPosition;
        float distanceFade=onGround ? smoothstep(12.,34.,length(ray)) : smoothstep(21.,35.,length(ray));
        if(isSky || distanceFade>0.) {
          vec3 sky=skyPaint(ray);
          gl_FragColor.rgb=mix(gl_FragColor.rgb,sky,isSky?1.:distanceFade);
        }
        vec3 registration=originalRay;
        ${id===0||id===2||id===11?`
        // Keep the skyline ink continuous across the seams between
        // individual gables, their rear walls and the far landscape.
        if(ray.z<-.001){
          float facade=${baseDepth.toFixed(5)};
          float surfaceDepth=-originalRay.z;
          float farDepth=min(surfaceDepth,facade*1.18);
          float registeredDepth=mix(surfaceDepth,farDepth,smoothstep(.6,1.2,surfaceDepth/facade));
          registration=cameraPosition+ray*((-registeredDepth-cameraPosition.z)/ray.z);
        }`:''}
        ${id===3?`
        // A distant floor fragment and the sky above it must sample the
        // same ray. Keep the waterfront at its traced depth across gaps.
        float farBank=smoothstep(11.,14.,-originalRay.z);
        if(ray.z<-.001){
          vec3 bankPoint=cameraPosition+ray*((-12.5-cameraPosition.z)/ray.z);
          registration=mix(originalRay,bankPoint,farBank);
        }`:''}
        vec4 initial=opening*vec4(registration,1.);
        vec2 uv=.5+.5*initial.xy/max(.001,initial.w);
        float edge=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
        if(movingSky){
          uv+=curl(uv,vec2(.466,.64),vec2(.178,.144),.1);
          uv-=curl(uv,vec2(.618,.596),vec2(.106,.13),1.3);
        }
        vec3 original=texture2D(artSource,uv).rgb;
        float blend=pigmentWeight(registration,paintEye,initial,uv);
        blend=max(blend,step(.0,initial.w)*smoothstep(.0,.065,edge)*
          (1.-smoothstep(.18,.53,length(cameraPosition-paintEye)/printRange)));
        ${id===3?`
        // Match the complete source at the lens, including its outer pixels.
        float travel=length(cameraPosition-paintEye);
        float valid=step(0.,initial.w)*step(0.,edge);
        // Keep distant roofs and the sky opaque at the same depth.
        // Otherwise procedural trees show through the clouds on approach.
        float front=smoothstep(.03,.26,-normalize(ray).z);
        float coverage=valid*smoothstep(0.,.025,edge)*front;
        float facing=dot(normalize(ray),normalize(registration-paintEye));
        blend=coverage*smoothstep(.38,.87,facing)*(1.-smoothstep(8.,12.,travel));
        blend=mix(valid,blend,smoothstep(.01,1.8,travel));
        if(isSky||distanceFade>0.){
          vec2 clouds=vec2(.5+.45*sin(atan(ray.x,-ray.z)),.54+.43*max(0.,normalize(ray).y));
          gl_FragColor.rgb=mix(gl_FragColor.rgb,texture2D(artSource,clouds).rgb,isSky?1.:distanceFade);
        }`:''}
        float flightDistance=length(cameraPosition-paintEye)/(printRange/2.4);
        blend*=1.-smoothstep(.02,.23,flightDistance);
        blend*=smoothstep(.0,.008+.17*smoothstep(.0,.13,flightDistance),edge);
        gl_FragColor.rgb=mix(gl_FragColor.rgb,original,blend);
        #include <colorspace_fragment>
      `).replace('#include <fog_fragment>',`
        vec3 unfogged=gl_FragColor.rgb;
        #include <fog_fragment>
        gl_FragColor.rgb=mix(gl_FragColor.rgb,unfogged,${id===3?"max(distanceFade,blend)":"distanceFade"});
      `);
    };
  }
  const nearBank=id===5||id===10;
  const elevated=id===0||id===2;
  const start=V(0,eye,0);
  const ratio=art.width/art.height;
  const offset=1-2*horizon/h;
  const rendererSize=new THREE.Vector2();
  function draw(camera,t,_x,_y,renderer) {
    flow.value=reduced.matches?0:(performance.now()-epoch)*.001;
    renderer.getSize(rendererSize);
    const previous=renderer.getClearColor(new THREE.Color()), alpha=renderer.getClearAlpha();
    renderer.setClearColor(0x080a11);
    renderer.clear();
    renderer.setClearColor(previous,alpha);
    // Climb above the eaves before the crossing, banking past the
    // main landmark and looking down the far side of its roof.
    const u=smoothstep(t,0,1)
    const rise=smoothstep(u,.01,.58)
    if(elevated)scene.userData.chaseLift=.19+.63*smoothstep(t,.18,.44)
    const arc=Math.sin(Math.PI*u)
    const lateral=(focus.x>0?-1:1)*Math.min(baseDepth*.21,2.8)
    const z=id===5?(bank+1.45)*smoothstep(u,0,.67):-(baseDepth+Math.max(2,extent*.5))*u
    const x=id===5?-4.8*u*u:focus.x*u+lateral*arc
    const y=lerp(eye,id===5?2.0:cruiseHeight,rise)
    camera.position.set(x,y,z)
    if(id===5)camera.lookAt(x-3.6*u,y-.25,z-4+3.9*u)
    else camera.lookAt(x+.18*(focus.x-x)*rise,y-.82*rise,z-4)
    camera.far=240
  }
  function dispose(){
    for(const set of [maps,materials,geometries])for(const item of set)item.dispose();
  }
  // Sweep the hull and the follow boom against actual transformed roof
  // and wall bounds. The large ground-shadow planes are not solid.
  root.updateWorldMatrix(true,true);
  const bounds=buildings.map(group=>{
    const box=new THREE.Box3();
    for(const part of group.children)if(part.material!==shade)box.expandByObject(part);
    return box;
  });
  const flightReach=clamp(baseDepth*.14,1.3,2.6)
  const cruiseHeight=bounds.reduce((y,b)=>b.min.z<0&&b.max.z>focus.z-4&&
    b.min.x<Math.max(0,focus.x)+3&&b.max.x>Math.min(0,focus.x)-3?
    Math.max(y,b.max.y+flightReach*.74):y,eye+.65)
  const ray=new THREE.Ray(),expanded=new THREE.Box3(),hit=V();
  function constrain(end,radius,from){
    end.y=Math.max(end.y,radius+.08);
    if(!from)return;
    ray.origin.copy(from);
    ray.direction.subVectors(end,from);
    let distance=ray.direction.length();
    if(distance<1e-7)return;
    ray.direction.normalize();
    for(const b of bounds){
      expanded.copy(b).expandByScalar(radius);
      if(ray.intersectBox(expanded,hit)){
        distance=Math.min(distance,Math.max(0,from.distanceTo(hit)-.002));
      }
    }
    ray.at(distance,end);
  }
  const level=new THREE.Quaternion();
  function beforeRender(camera,t,renderer,manual){
    if(manual)return;
    const u=smoothstep(t,0,.42);
    const fit=Math.max(1,ratio/camera.aspect);
    camera.position.lerp(start,1-u);
    camera.quaternion.slerp(level,1-u);
    const reveal=smoothstep(t,.27,.52);
    const endHalf=.56;
    const half=lerp(fit*h/(2*focal),Math.max(.43,endHalf),u);
    camera.fov=2*Math.atan(half)*180/Math.PI;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[9]=-offset/fit*(1-u);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.rotateX(id===5?.045*reveal:elevated?-.31*smoothstep(t,.17,.39):-.115*smoothstep(t,.32,.76))
    camera.updateMatrixWorld(true);
    if(reveal<1){
      const cw=rendererSize.x,ch=rendererSize.y;
      const ww=Math.min(cw,ch*ratio*h/(2*focal*half)),hh=Math.min(ch,ch*h/(2*focal*half));
      renderer.setScissor((cw-ww)*(1-reveal)/2,(ch-hh)*(1-reveal)/2,lerp(ww,cw,reveal),lerp(hh,ch,reveal));
      renderer.setScissorTest(true);
    }
  }
  return {draw,scene,dispose,focus,reach:flightReach,opening,origin,fixedPrint:true,beforeRender,constrain};
}
