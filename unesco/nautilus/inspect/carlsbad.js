import {normals} from './cave-build.js?v=1';
import * as T from '/lcars/vendor/three.module.js';
import {createNautilusEscort} from './nautilus-escort.js?v=mounds-1';
import {caveMap,limestone} from './mammoth.js?v=navigation-caves-1';

// Simplified aerial line based on NMGS guidebook 57, figs 1–6.
// Local east, height and south in metres. Depth controls are approximate.
const V=T.Vector3,{lerp,clamp,smoothstep}=T.MathUtils,{sin,cos,exp}=Math;
const points=[
 [272,12,-190],[313,0,-181],[347,-24,-171],[384,-48,-165],[409,-62,-155],
 [399,-70,-133],[348,-81,-125],[298,-92,-113],[243,-109,-98],[182,-135,-82],
 [120,-148,-76],[68,-155,-72],[18,-169,-75],[-29,-188,-83],[-61,-199,-72],
 [-52,-209,-47],[-22,-221,-32],[0,-228,0],[4,-229,32],[-6,-229,67],
 [0,-229,108],[12,-229,150],[6,-229,184],[-23,-229,215],[-61,-229,247],
 [-94,-229,275],[-133,-229,307],[-121,-229,340],[-97,-229,376],[-103,-229,416],
 [-92,-229,459],[-70,-229,491],[-41,-229,477],[-35,-229,440],[-50,-229,397],
 [-59,-229,352],[-40,-229,319],[-10,-229,286],[10,-229,251],[33,-229,202],
 [54,-229,161],[49,-229,122],[31,-229,93],[16,-229,57],[5,-229,26],[0,-228,0]
];
const path=new T.CatmullRomCurve3(points.map(p=>new V(...p)));
path.arcLengthDivisions=4500;
const arcs=path.getLengths(),at=i=>arcs[i*100],length=path.getLength(),finish=at(43);
const visits=[
 [0,'Natural Entrance','Follow the sloping opening beneath the desert. The walking trail uses switchbacks to descend about 229 metres. Nautilus glides over the bends.'],
 [3,'Bat Cave junction','Watch the passage turn back beneath the entrance. The side passage beyond this bend is a seasonal roost for Brazilian free-tailed bats.'],
 [6,'Devil’s Spring','Look for the pool below. Even in the desert, rainwater can reach the cavern through fractures and collect in low spots.'],
 [7,'Whale’s Mouth','Follow the folds hanging from the sloping roof. Drops running down a tilted surface can leave ribbons of calcite called draperies.'],
 [9,'Devil’s Den','Look across the breakdown blocks. After dissolution opened the passage, gravity helped reshape it as pieces fell from the roof.'],
 [12,'Iceberg Rock','Look to the side for the great tilted slab. The ceiling lost a vast block of limestone here. Its exposed edge makes up only part of the fallen rock.'],
 [15,'Boneyard','The passage tightens. The maze of holes and ribs here records irregular dissolution of the limestone.'],
 [17,'Big Room','The ceiling rises as the corridor opens into a chamber. Hydrogen sulfide reacting with oxygen produced sulfuric acid that dissolved the surrounding limestone.'],
 [19,'Hall of Giants','Look for the massive Giant Dome and the Twin Domes. Water dripping from above deposits calcite on the floor, building stalagmites upwards.'],
 [21,'Fairyland','Compare the slender stalagmites rising from the floor with the stalactites hanging above them. Where the two meet, they form a column.'],
 [24,'Temple of the Sun','Look for the tall calcite formation beside the trail. Notice how smaller lobes overlap and broaden its base.'],
 [26,'Top of the Cross','Notice the change in the chamber’s direction and width. Follow the route south towards the lower pools and pit.'],
 [29,'Mirror Lake','Watch the reflected lights in the pool. Water collects in depressions along the uneven floor of the Big Room.'],
 [31,'Bottomless Pit','Look down into the opening. Despite its name, the pit has a floor about 40 metres below the rim.'],
 [33,'Gypsum deposits','The pale banks are a clue to the origin of the cavern. Sulfuric acid reacting with limestone leaves gypsum behind.'],
 [36,'Crystal Spring Dome','Look for the pale, fluted surface. Thin films of water can coat a formation with successive layers of calcite.'],
 [38,'Rock of Ages','Notice the thick shoulders of the stalagmite. Drip water can build out the sides as well as the summit.'],
 [40,'Painted Grotto','Compare the warm bands with the paler mineral surfaces along the flight. Trace impurities can colour calcite as it grows.']
].map(([i,name,note])=>[Math.max(0,at(i)-13),name,note]);
const index=s=>visits.findLastIndex(row=>s>=row[0]);
const bell=(x,w)=>exp(-((x/w)**2));
function sample(s){
  const t=clamp(s/length,0,1),p=path.getPointAt(t),dir=path.getTangentAt(t);
  const side=new V(-dir.z,0,dir.x).normalize();
  const w=12+14*(1-smoothstep(s,0,50))+4*sin(s*.023)**2+5*bell(s-at(10),65)-5*bell(s-at(15),22);
  return {p,dir,side,w};
}
// A common longitudinal shell opens into a single Big Room around the loop.
function chamber(z){
  const center=-76*smoothstep(z,179,344)+8*smoothstep(z,395,480);
  const width=12+smoothstep(z,0,83)*64+23*bell(z-155,60)+48*bell(z-272,66);
  const height=19+28*smoothstep(z,0,105)+20*bell(z-290,70);
  return {center,width,height};
}
const pit=(x,z)=>smoothstep(Math.hypot(x+69,z-484),10,16)-1;
const rough=(x,z)=>.43*sin(x*.35+z*.11)+.24*cos(z*.87-x*.13)+.14*sin(x*2+z);
export function* createCarlsbad(panel){
  let seed=721;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(67,1,.04,220);
  const escort=createNautilusEscort(scene),map=yield* limestone();
  scene.fog=new T.FogExp2(0x160f0b,.013);
  const dark=new T.Color(0x120d0b),sky=new T.Color(0xb6ddf8);
  scene.background=sky.clone();
  const ambient=new T.HemisphereLight(0xfff6e8,0x65594f,1);
  const sun=new T.DirectionalLight(0xfff2cf,1);
  sun.position.set(-2,6,4);
  scene.add(ambient,sun);
  const rock=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.16,vertexColors:true,roughness:1,side:T.DoubleSide});
  const ring=144,rows=Math.ceil(at(17)),countVertices=(rows+556)*(ring+1);
  // Preserve full precision where hanging formations attach to the ceiling.
  const roots=new Float64Array((rows+556)*28*3);
  const vertices=new Float32Array(countVertices*3),uv=new Float32Array(countVertices*2);
  const colors=new Float32Array(countVertices*3),faces=new Uint32Array((rows+555)*ring*6);
  let ix=0;
  const tint=new T.Color(),warm=new T.Color(0xe7cca4);
  for(let i=0;i<=rows+555;i++){
    if(i%4===0)yield;
    const room=i>=rows,s=Math.min(i/rows,1)*at(17),z=i-rows;
    const {p,side,w}=sample(s),ch=chamber(z);
    if(room){p.set(ch.center,-228-smoothstep(z,0,28),z);side.set(-1,0,0)}
    const mix=smoothstep(s,at(17)-28,at(17));
    const width=lerp(w,ch.width,mix),height=lerp(22+6*cos(s*.03),ch.height,mix);
    for(let j=0;j<=ring;j++){
      const k=j/36;
      let u=k<1?k*2-1:k<2?1:k<3?1-2*(k-2):-1;
      const v=k<1?0:k<2?k-1:k<3?1:4-k;
      const roof=j>=72&&j<=108;
      const edge=Math.abs(u),bank=smoothstep(edge,.78,1);
      const q=room?z:s;
      const flute=sin(5*u+q*.28)+.47*sin(q*.81+u*19)+.2*sin(2.9*q-u*32);
      const layer=v*height+sin(q*.07)*2;
      const swell=.44*sin(layer*2.7)+.24*cos(layer*6.1)+.26*sin(q*.6+layer);
      const x=u*(width*(1-.23*v**4)+swell+flute);
      const pos=p.clone().addScaledVector(side,x);
      const drop=room?pit(pos.x,z)*40:0;
      const open=room?0:1-smoothstep(s,0,46);
      const y=(1-v)*(bank*(height*.15+flute)+drop)+v*((height-21*open)*(1-.23*edge**3)+flute*1.6)
        +rough(pos.x,pos.z)+(roof?-.42*Math.abs(sin(x*1.7+q)):0);
      pos.y+=y;
      const n=i*(ring+1)+j;
      if(j>=76&&j<104)roots.set([pos.x,pos.y,pos.z],(i*28+j-76)*3);
      vertices.set([pos.x,pos.y,pos.z],3*n);
      const pocket=.55+.4*sin(q*.083+v*2+u*2)+.18*flute;
      tint.set(0x897462).lerp(warm,clamp(pocket,0,1));
      const value=(1.08-.39*bank+.09*flute+v*(room?1.5:.5)+.3*room)*(drop<0?1+.021*drop*(1-v):1);
      colors.set([tint.r*value,tint.g*value,tint.b*value],3*n);
      uv.set([(i+drop*.7*(1-v))/7,(j<=36||roof?x:y)/6],2*n);
      if(!i||!j)continue;
      if(!room&&s<45 && j>72&&j<=108)continue;
      faces.set([n-ring-2,n-1,n,n-ring-2,n,n-ring-1],ix);ix+=6;
    }
  }
  const shell=new T.BufferGeometry();
  for(const [name,values,size] of [['position',vertices,3],['uv',uv,2],['color',colors,3]])shell.setAttribute(name,new T.BufferAttribute(values,size));
  shell.setIndex(new T.BufferAttribute(faces.subarray(0,ix),1));
  shell.setAttribute("normal",new T.BufferAttribute(yield* normals(shell),3));
  const totalIndices=shell.index.count;
  scene.add(new T.Mesh(shell,rock));
  const obj=new T.Object3D();
  function batch(geo,material){
    const groups=new Map();
    return {
      put(x,y,z,w,h,d,c,yaw=0,lean=0){
        obj.position.set(x,y,z);obj.rotation.set(0,yaw,lean,'YXZ');obj.scale.set(w,h,d);
        obj.updateMatrix();
        const cell=Math.floor(x/42)+100*Math.floor(z/42);
        if(!groups.has(cell))groups.set(cell,[]);
        groups.get(cell).push([obj.matrix.clone(),new T.Color(c)]);
      },
      *add(){
        for(const parts of groups.values()){
        yield;
        const mesh=new T.InstancedMesh(geo,material,parts.length);
        parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
        scene.add(mesh);
        }
      }
    };
  }
  const stone=new T.MeshLambertMaterial({map,flatShading:true});
  const blocks=batch(new T.DodecahedronGeometry(1,0),stone);
  const calcite=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.07,roughness:.64});
  function needle(domelike,segments,n){
    const g=new T.CylinderGeometry(1,1,1,segments,n,true);
    const a=g.attributes.position;
    for(let i=0;i<a.count;i++){
      const t=a.getY(i)+.5,angle=Math.atan2(a.getZ(i),a.getX(i));
      const radius=domelike?Math.pow(1-t**5,.38)*(.82+.25*(1-t)**4):(1-t)**1.22;
      const f=radius*(1+.12*cos(7*angle+t)+.085*cos(13*angle)+.028*sin(19*angle-t*3)+.06*sin(t*23+angle*2));
      a.setXYZ(i,f*cos(angle),t,f*sin(angle));
    }
    g.computeVertexNormals();
    return g;
  }
  const pillars=batch(needle(true,48,22),calcite);
  const needles=batch(needle(false,7,4),calcite);
  const spires=batch(needle(true,10,6),calcite);
  // Rounded terraces and slumping ribs contrast with the thin drip tips.
  const knobs=new T.SphereGeometry(1,10,7);
  const kp=knobs.attributes.position;
  for(let j=0;j<kp.count;j++){
    const x=kp.getX(j),y=kp.getY(j),z=kp.getZ(j);
    const r=(1-.46*y)*(1+.11*sin(11*x+3*y)+.068*sin(16*y+5*z));
    kp.setXYZ(j,x*r,y,z*r);
  }
  knobs.computeVertexNormals();
  const lobes=batch(knobs,calcite);
  const bulbs=[];
  function beacon(x,y,z,color=0xffcc88,power=100){
    bulbs.push({p:new V(x,y,z),color,power});
  }
  // Keep incidental formations clear of all passes, including the return leg.
  const clearance=[];
  for(let s=0;s<length;s+=2)clearance.push(sample(s).p);
  function free(x,z,r){return !clearance.some(p=>(p.x-x)**2+(p.z-z)**2<r*r)}
  for(let i=0;i<2100;i++){
    if(i%32===0)yield;
    const s=random()*at(17),{p,w,side}=sample(s);
    const sign=i%2?1:-1,off=sign*w*(.58+.35*random());
    p.addScaledVector(side,off);
    const r=.34+random()**3*2.8;
    blocks.put(p.x,p.y+r*.36,p.z,r*1.35,r,r,0xaa9376,random()*6,.4*random());
    if(s>54){
      const ceiling=22+6*cos(s*.03);
      const b=sample(s);b.p.addScaledVector(side,random()*w*.86);
      const tip=Math.min(6+random()*5,ceiling-8);
      needles.put(b.p.x,b.p.y+ceiling+3,b.p.z,r*.65,-tip,r*.66,0xd9ba92);
    }
  }
  // Layered lintel and daylight-facing talus at the entrance.
  for(let i=0;i<100;i++){
    const s=46+random()*9,{p,side}=sample(s);
    p.addScaledVector(side,random()*58-29);
    blocks.put(p.x,p.y+25+random()*6,p.z,5+random()*6,4+random()*4,5,0x9a8264,random());
  }
  for(let i=0;i<170;i++){
    const pos=random()*43,{p,w,side}=sample(pos);
    p.addScaledVector(side,(i%2?1:-1)*(w+random()*8));
    blocks.put(p.x,p.y+6+18*smoothstep(pos,0,46),p.z,3,6+random()*6,4,0xa68967,random());
  }
  // Switchbacks at the surface are a visual reference for the drop.
  const pathMat=new T.MeshLambertMaterial({map,color:0xb7a688});
  const walk=batch(new T.BoxGeometry(),pathMat);
  let last;
  for(let i=0;i<=310;i++){
    const s=i*.32;
    const {p,side,w}=sample(s);
    p.addScaledVector(side,.46*w*sin(.25*s));
    p.y+=rough(p.x,p.z)+.04;
    if(last){
      const m=p.clone().lerp(last,.5);
      walk.put(m.x,m.y-.21,m.z,1.7,.46,p.distanceTo(last)+.32,0xd7d1c7,Math.atan2(p.x-last.x,p.z-last.z));
    }
    last=p;
  }
  yield* walk.add();
  const ice=sample(at(12));
  ice.p.addScaledVector(ice.side,14);
  blocks.put(ice.p.x,ice.p.y+5,ice.p.z,22,10,9,0xcbaf8d,.22,.32);
  // Calcite curtains grow in parallel folds under the sloping roof.
  for(let i=0;i<48;i++){
    const {p,side}=sample(at(7)-13+i*.52);
    p.addScaledVector(side,6.7+sin(i*.63));
    pillars.put(p.x,p.y+28,p.z,1.12,-(17+sin(i*.18)*3),.5,0xffdeb0,.36,.04);
  }
  for(let i=0;i<5100;i++){
    if(i%32===0)yield;
    const z=random()*537,{center,width,height}=chamber(z),u=random()*1.85-.925;
    const x=center+width*u,r=.12+random()**3*2.2;
    needles.put(x,-229+height*(1-.23*Math.abs(u)**3)+3,z,r,-(6+random()**3*height*.41),r,0xe2bd89);
    if(!free(x,z,6+r)||pit(x,z)<0)continue;
    const lake=Math.hypot(x+111,z-424)<16;
    const gypsum=z>395&&z<452&&x>-35;
    if(i%3===0||gypsum)blocks.put(x,lake?-240:-229,z,r*1.6,r*1.3,r*1.4,gypsum?0xfff9de:0x9e8764,random()*5);
    else spires.put(x,lake?-240:-230,z,r,1.25+random()**3*8,r,0xcaa575,random()*5,.09*random());
  }
  for(let i=0;i<640;i++){
    if(i%32===0)yield;
    const x=24+random()*42,z=120+random()*58,r=.15+random()*.51;
    if(free(x,z,6))spires.put(x,-230,z,r,1.6+random()**2*6,r,0xf8d7a4,random()*6,.05);
  }
  function dome(x,z,r,h){
    pillars.put(x,-230,z,r,h,r*.94,0xffe0ac);
    for(let i=0;i<65;i++){
      const a=i*2.4,d=r*(.63+random()*.76),size=r*(.09+.27*random());
      spires.put(x+d*cos(a),-230,z+d*sin(a),size,h*(1.35-d/r*.84)*(.55+.45*random())+1,size,0xffe6b7,a,.025);
    }
    beacon(x-r-2,-224,z-r-1,0xffddae,215);
  }
  dome(10,76,7,20);dome(-15,103,4,14);dome(-19,97,3.8,13);
  dome(-73,238,4,12);dome(-19,333,6,18);dome(32,250,5,17);
  // Interpretive drip lines. Keep floor and ceiling growth in the same
  // pockets, with low shelves and occasional joined columns between them.
  const honey=new T.Color(0xe4ae70),ivory=new T.Color(0xfff4da);
  const dripMat=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.51});
  function dripShape(down){
    const g=new T.CylinderGeometry(1,1,1,14,10,true);
    const pos=g.attributes.position,uv=g.attributes.uv,values=[];
    for(let i=0;i<pos.count;i++){
      const t=pos.getY(i)+.5,a=Math.atan2(pos.getZ(i),pos.getX(i));
      const curve=down?(1-t)**.83*(.65+.56*exp(-6*t)):Math.sqrt(1-t**4)*(.56+.62*exp(-4*t));
      const radius=curve*(1+.16*sin(5*a+1.2*t)+.09*cos(3*a-2*t)+.047*sin(t*33+cos(4*a)));
      pos.setXYZ(i,radius*cos(a)+.085*t*sin(4*t),t,radius*sin(a));
      uv.setY(i,2*t);
      const value=(.42+.78*smoothstep(t,0,.28))*(1+.18*cos(5*a+t)+.08*cos(t*41));
      values.push(value,value,value);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(values,3));
    g.computeVertexNormals();
    return g;
  }
  const pendants=batch(dripShape(true),dripMat),towers=batch(dripShape(false),dripMat);
  const strata=new T.Color();
  // A spatial index keeps clusters clear of the full return flight too.
  const cells=new Map();
  for(const p of clearance){
    const k=Math.floor(p.x/12)*1000+Math.floor(p.z/12);
    if(!cells.has(k))cells.set(k,[]);
    cells.get(k).push(p);
  }
  function clearOfTrail(x,z,r){
    const k=Math.floor(x/12)*1000+Math.floor(z/12);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const points=cells.get(k+i*1000+j);
      if(points&&points.some(p=>(x-p.x)**2+(z-p.z)**2<r*r))return false;
    }
    return true;
  }
  for(let s=69;s<finish;s+=2.8+random()*3.5){
    yield;
    const {p,side,w}=sample(s);
    const big=s>=at(17);
    const sideSign=random()<.5?-1:1;
    const d=sideSign*(big?7+random()**1.8*24:5.6+random()*Math.max(0,w*.73-5.6));
    const x=p.x+side.x*d,z=p.z+side.z*d;
    const ch=chamber(z);
    const edge=big?Math.abs(x-ch.center)/ch.width:Math.abs(d)/w;
    if(edge>.76 || (big && (Math.hypot(x+111,z-424)<23||Math.hypot(x+69,z-484)<23)))continue;
    if(!clearOfTrail(x,z,5.4))continue;
    const base=big?-229:p.y;
    const height=(big?ch.height:22+6*cos(s*.03))*(1-.23*edge**3);
    const pale=.45+.31*cos(s*.064)+.22*random();
    const size=.36+random()**1.6;
    const joined=random()<.075&&Math.abs(d)>9;
    const bottom=joined?height*.55:Math.min(height*.56,(big?10:7)*size);
    const top=joined?height*.56:Math.min(height-bottom-1,height*(.26+random()*.52));
    for(let j=0;j<12;j++){
      const a=j*2.4+s,r=j===0?0:(.25+random())*(big?3.3:2.3);
      const X=x+r*cos(a),Z=z+r*sin(a);
      const main=j===0,thick=main?(joined?2.6:size*1.25):(.12+.66*random()**2);
      if(!clearOfTrail(X,Z,4.1+thick*1.45))continue;
      strata.copy(honey).lerp(ivory,clamp(pale+random()*.31,0,1));
      const h=bottom*(main?1:.12+random()*.69);
      const l=top*(main?1:.28+.62*random());
      if(!main && j%3===1){
        lobes.put(X,base+h*.29,Z,thick*1.25,h*.67+1,thick,strata,a,.07*cos(a));
      }else{
        const growth=main?towers:spires;
        growth.put(X,base-1.4,Z,thick,h+1.4,thick*.86,strata,a,.018*sin(a));
      }
      if(main || j%3===0){
        const breadth=thick*(main?1.48:1.25);
        lobes.put(X,base-.15,Z,breadth,thick*1.8+.78,breadth*1.18,0xb48a60,a);
      }
      const hanging=main?pendants:needles;
      hanging.put(X,base+height+4,Z,thick*1.42,-l-4,thick,strata,a,.014*cos(a));
    }
    if(joined||random()<.22)beacon(x-side.x*sideSign*2.8,base+2,z-side.z*sideSign*2.8,0xffdfa5,95);
  }
  // Overhead fringes grow from actual mesh vertices. The shorter tips
  // over the flight lane leave room for manual climb and steering.
  for(let i=60;i<rows+535;i+=3){
    if(i%12===0)yield;
    const j=76+Math.floor(random()*28);
    const k=(i*28+j-76)*3;
    const x=roots[k],y=roots[k+1],z=roots[k+2];
    const floor=i<rows?sample(i/rows*at(17)).p.y:-229;
    const limit=y-floor-12;
    if(limit<2)continue;
    const len=Math.min(limit,3+random()**2*limit);
    for(let m=0;m<9;m++){
      const X=x+random()*2-1,Z=z+random()*2-1;
      const r=m===0?.75:.11+.37*random();
      needles.put(X,y+2,Z,r,-2-len*(m===0?1:.3+.65*random()),r*.86,0xffedce,random()*6);
    }
  }
  yield* lobes.add();yield* towers.add();yield* pendants.add();
  yield* blocks.add();yield* pillars.add();yield* needles.add();yield* spires.add();
  function pool(x,y,z,w,d){
    const basin=new T.CircleGeometry(1,96);
    const rim=basin.attributes.position;
    for(let i=1;i<rim.count;i++){
      const a=(i-1)*Math.PI/48;
      const f=1+.11*sin(5*a)+.06*cos(12*a)+.04*sin(23*a);
      rim.setXY(i,f*cos(a),f*sin(a));
    }
    const water=new T.Mesh(basin,new T.MeshPhongMaterial({
      color:0x356765,specular:0xe4f5ff,shininess:22,bumpMap:map,bumpScale:.008}));
    water.rotation.x=-Math.PI/2;water.scale.set(w,d,1);water.position.set(x,y,z);scene.add(water);
    beacon(x+w*.7,y+1,z-1,0x9de6ef,56);
  }
  pool(-111,-228.31,424,12,15);
  const spring=sample(at(6)).p;
  pool(spring.x,spring.y+.42,spring.z-4,7,4);
  for(let s=30;s<length;s+=24){
    const {p,side}=sample(s);p.addScaledVector(side,(random()>.5?-1:1)*7);
    beacon(p.x,p.y+2.3,p.z,random()>.6?0xffefd7:0xffbb70,70+random()*70);
  }
  // Illuminate the calcite canopy from below as the ship crosses the Big Room.
  const canopy=new T.PointLight(0xd2e8ff,0,78,1.55);
  scene.add(canopy);
  // The tourist path gives the large formations a human scale. The line is
  // illustrative and bends around the rock and water rather than crossing them.
  const trail=new T.MeshLambertMaterial({map,color:0x9f9483});
  const rail=new T.MeshStandardMaterial({color:0x695644,roughness:.56});
  const deck=[],deckUV=[],deckIndices=[],posts=batch(new T.BoxGeometry(),rail);
  const edges=[[],[]];
  for(let s=at(17);s<=at(42);s+=1){
    const {p,side}=sample(s);
    const offset=-2-9*bell(s-at(29),22)-15*bell(s-at(31),26);
    p.addScaledVector(side,offset);
    const y=-228.12+.15*sin(s*.1);
    for(const k of [0,1]){
      const v=p.clone().addScaledVector(side,k?1:-1);v.y=y;
      deck.push(v.x,y,v.z);deckUV.push(k,s/2);
      if(edges[k].length%3===0)posts.put(v.x,y+.12,v.z,.07,1.8,.07,0xffffff);
      v.y+=1;edges[k].push(v);
    }
    const a=deck.length/3-2;
    if(a)deckIndices.push(a-2,a,a-1,a-1,a,a+1);
  }
  const surface=new T.BufferGeometry();
  surface.setAttribute('position',new T.Float32BufferAttribute(deck,3));
  surface.setAttribute('uv',new T.Float32BufferAttribute(deckUV,2));
  surface.setIndex(deckIndices);surface.computeVertexNormals();
  trail.side=T.DoubleSide;scene.add(new T.Mesh(surface,trail));
  yield* posts.add();
  for(const edge of edges)scene.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(edge),edge.length,.045,5),rail));
  const lamps=Array.from({length:6},()=>{const l=new T.PointLight(0xffffff,1,46,1.72);scene.add(l);return l});
  // Keep the same lights on a given formation as it enters and leaves view.
  const mapConfig={sample,project:(x,z)=>[114+x*.24,60+z*.24],stops:[0,at(6),at(12),at(19),at(26),at(31),finish],
    place:s=>visits[index(s)][1]};
  const notes=document.getElementById('geology-notes');
  let distance=0,offset=0,lift=0,speed=0,station=-1,chart,geology=false;
  const targets=[ [7,6,6],[12,9,5],[19,-10,8],[20,10,6],[21,-13,3],[24,11,4],[29,9,-1],[31,0,-9],[36,12,7],[38,12,6] ];
  function point(s,sideways,up){
    const {p,side}=sample(s);
    p.addScaledVector(side,sideways);p.y+=up;return p;
  }
  return {
    get distance(){return distance},get length(){return finish},
    reset(extended=false){
      offset=distance=lift=speed=0;station=-1;geology=extended;
      chart=caveMap(panel,scene.getObjectByName('Nautilus'),finish,geology,mapConfig);
    },
    scene,
    showMap(active){
      chart?.show(active);notes.hidden=!active;
    },
    draw(renderer,aspect,dt,automatic,keys,stick,headlights){
      const turn=clamp(stick.turn+Number(keys.has('right'))-Number(keys.has('left')),-1,1);
      const thrust=clamp(stick.thrust+Number(keys.has('forward')),0,1);
      const rise=Number(keys.has('up'))-Number(keys.has('down'));
      let slow=0,focus=0,vertical=0;
      for(const [i,x,y] of targets){
        const weight=bell(distance-at(i)+9,15);
        slow=Math.max(slow,weight);focus+=x*weight;vertical+=y*weight;
      }
      if(automatic){
        const cruise=lerp(3.6,geology?5.6:7.1,smoothstep(distance,6,80));
        speed=lerp(speed,lerp(cruise,geology?2.1:3.7,slow),1-exp(-2*dt));
        offset=lerp(offset,0,1-exp(-dt));lift=lerp(lift,0,1-exp(-dt));
      }else{
        speed=thrust*6.7;
        offset=clamp(offset+turn*dt*2.4,-2.6,2.6);
        lift=clamp(lift+rise*dt*2,-2.4,3);
      }
      distance=Math.min(finish,distance+speed*dt);
      const n=index(distance);
      if(n!==station){
        station=n;
        notes.querySelector('strong').textContent=(n+1)+' / '+visits.length+' · '+visits[n][1];
        notes.querySelector('p').textContent=visits[n][2];
      }
      // Restrict rendering to the visible corridor and adjacent chamber.
      const first=Math.max(0,Math.floor(Math.min(distance,at(17))-110));
      const last=distance<at(17)-220?Math.ceil(distance+225):rows+555;
      const startIndex=Math.max(0,first*ring*6-45*36*6);
      shell.setDrawRange(startIndex,Math.min(totalIndices,last*ring*6)-startIndex);
      const day=1-smoothstep(distance,5,60);
      ambient.intensity=1.01+day*1.47;sun.intensity=.87+day*2.0;
      scene.background.copy(dark).lerp(sky,day);
      scene.fog.color.copy(dark).lerp(sky,day*.08);
      const y=6.4+lift+2.5*bell(distance-at(31),23);
      camera.aspect=aspect;camera.fov=aspect<.9?77:66;camera.updateProjectionMatrix();
      camera.position.copy(point(distance,offset,y));
      const view=automatic ? .55 : 0;
      const eye=point(distance+10,offset+view*focus,y-.6+view*vertical-4*bell(distance-at(31)+8,13));
      canopy.position.copy(point(distance+17,0,19));
      const chamberLight=smoothstep(distance,at(17),at(18));
      canopy.position.y-=8*(1-chamberLight);
      canopy.intensity=lerp(73,440,chamberLight)*smoothstep(distance,35,85);
      const aim=point(distance+14,offset+focus*.67,y-2+vertical*.67);
      const lookUp=bell(distance-at(8),26)+bell(distance-at(16),20)+bell(distance-at(23),24)+bell(distance-at(41),22);
      if(automatic){
        eye.y+=4.5*lookUp;
        aim.y+=11*lookUp;
      }
      if(automatic){
        for(const [i,x,z,h] of [[19,10,76,10],[20,-15,103,6],[21,31,151,3],[24,-73,238,6],[29,-111,424,1],[31,-69,484,-5],[36,-19,333,8],[38,32,250,8]]){
          const weight=bell(distance-at(i)+19,12);
          if(weight<.01)continue;
          const pos=new V(x,-229+h,z);
          aim.lerp(pos,weight);
          eye.lerp(pos,.68*weight);
        }
      }
      camera.lookAt(eye);camera.updateMatrixWorld();
      for(const b of bulbs)b.dist=b.p.distanceTo(camera.position);
      bulbs.sort((a,b)=>a.dist-b.dist);
      for(let i=0;i<lamps.length;i++){
        const b=bulbs[i],light=lamps[i];light.position.copy(b.p);
        light.color.set(b.color);light.intensity=.74*b.power*(1-smoothstep(b.dist,20,Math.min(69,bulbs[6].dist)));
      }
      escort(camera,aim,1.82,true,headlights,.81,undefined,undefined,undefined,.27);
      chart.update(distance);
      renderer.render(scene,camera);
      return distance>=finish;
    }
  };
}
