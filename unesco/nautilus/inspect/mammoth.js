import {normals} from './cave-build.js?v=1';
import * as THREE from '/lcars/vendor/three.module.js';
import {createNautilusEscort} from './nautilus-escort.js?v=mounds-1';

// Approximate centreline traced in metres from Toomey et al., USGS SIR
// 2008-5023, Historic Route fig. 15. Section shapes are interpretive.
// Kentucky Geological Survey SP7, sec. 3: Rotunda 139 x 40 ft,
// Broadway about 60 x 40 ft. No navigation or surveying use.
const V=THREE.Vector3, {clamp,lerp,smoothstep}=THREE.MathUtils;
const scale=60.96/50;
const route=[[50,26],[60,38],[79,54],[101,67],[130,76],[151,83],[168,96],
  [179,116],[189,135],[201,149],[221,158],[242,171],[262,188],[274,204],
  [288,217],[305,223],[324,225],[345,233],[366,239],[384,243],[408,254],[425,264],
  // Lower levels traced in the 533 x 391 version of USGS figure 15.
  // Heights are illustrative relative to the mouth. Simplify the river
  // excursion into a through-flight so the ship need not reverse.
  ...[
    [351,221,-5],[377,226,-5],[402,239,-5],[430,254,-5],[455,266,-5],
    [475,286,-5],[458,300,-10],[445,282,-16],[447,253,-19],[434,241,-19],
    [416,247,-19],[405,225,-20],[395,198,-21],[376,196,-21],[356,199,-22],
    [336,208,-24],[317,200,-26],[304,218,-30],[288,213,-34],[263,206,-34],
    [244,202,-35],[234,218,-40],[241,237,-47],[230,252,-52],[242,269,-56],
    [237,291,-57],[215,291,-57],[204,272,-57],[214,249,-52],[219,229,-44],
    [213,214,-37],[201,221,-35],[189,231,-35],[161,243,-35],[143,235,-35],
    [121,244,-35],[101,261,-35],[93,249,-27],[102,224,-19],[106,197,-12],[123,173,-6]
  ].map(([x,z,h])=>[x*1.28,z*1.28,h])];
const path=new THREE.CatmullRomCurve3(route.map(([x,z,h],i)=>new V((x-50)*scale,
  (h??-Math.min(1,i/4)*5)+.4*Math.sin(i*.85),(z-26)*scale)));
path.arcLengthDivisions=4200;
const arc=path.getLengths((route.length-1)*100);
const at=i=>arc[i*100];
const length=path.getLength(),rotunda=at(9),shortEnd=at(21)-15,longEnd=at(59);
const coffin=at(27),shaft=at(35),river=at(47),dome=at(58);
const visits=[
  [-38,'Historic Entrance','Follow the stairs into the hollow. Water entering cracks in limestone dissolves the rock. A roof collapse can expose a passage to daylight.'],
  [24,'Houchins’ Narrows','Trace the horizontal seams in the walls. Slightly acidic water can widen the spaces between limestone beds as well as vertical fractures.'],
  [rotunda-34,'Rotunda','The narrow passage opens into a broad junction. Follow the ceiling across it and compare its span with the width of the passage behind you.'],
  [rotunda+34,'Broadway','This high, dry corridor once carried water. As the Green River cut down, drainage shifted into lower passages. The older conduits remained above them.'],
  [coffin-60,'Giant’s Coffin','Look beside the flight path for a slab of fallen limestone. Gravity can reshape a passage long after the water that carved it has drained away.'],
  [at(28),'Wooden Bowl Room','Watch the descent from the upper corridor. In the real cave, Dante’s Gateway leads to a junction in thick beds of the Karnak limestone.'],
  [shaft-48,'Bottomless Pit','Look below the crossing. This shaft extends about 30 m below the trail and 18 m above it. Falling water enlarges fractures vertically.'],
  [at(37),'Fat Man’s Misery','Notice how tightly the walls close in. A narrow winding channel cuts down through the floor of an older passage.'],
  [at(40)-4,'Great Relief Hall','The constriction opens into a much larger tube. Look up for cracks along the roof where water has dissolved the limestone.'],
  [at(42)-8,'River Hall','Old flood marks in this part of the cave record water rising from the River Styx. Watch the floor drop towards the active drainage level.'],
  [at(45),'River Styx','The water below shows the active river level. Compare the low stream with the dry passage high above it at Broadway.'],
  [at(51),'Sparks Avenue','The route climbs again. A water-filled passage can carry water uphill under pressure. Sand and gravel banked along the walls record earlier flows.'],
  [dome-54,'Mammoth Dome','Look up into the shaft. Water descending from above has helped excavate a chamber about 58 m high. The flight ends at the climb beyond the dome.']
];
const visitIndex=s=>visits.findLastIndex(v=>s>=v[0]);
const bell=(s,center,width)=>Math.exp(-(((s-center)/width)**2));
const section=s=>{
  const t=clamp(s/length,0,1);
  const p=path.getPointAt(t),dir=path.getTangentAt(t);
  const side=new V(-dir.z,0,dir.x).normalize();
  const wide=smoothstep(s,rotunda-17,rotunda+18);
  const hall=Math.exp(-(((s-rotunda)/20)**2));
  const mouth=1-smoothstep(s,0,42);
  const alcove=Math.exp(-(((s-rotunda-144)/18)**2));
  const w=lerp(3.9,9.12,wide)+14.6*hall+mouth*4+3*alcove;
  const h=lerp(5.35,12.19,wide)+3.65*hall+mouth*3+alcove*2;
  const lower=smoothstep(s,coffin-8,coffin+18);
  const squeeze=bell(s,at(39),17),water=bell(s,river,52);
  return {p,side,dir,w:lerp(w,5.2-2.45*squeeze+3.6*water+4*bell(s,dome,15),lower),
    h:lerp(h,7.4-2.7*squeeze+2*water,lower)};
};
function seeded(seed){
  return ()=>((seed=seed*16807%2147483647)/2147483647);
}
// Periodic limestone grain, bedding fractures and fine mineral speckle.
export function* limestone(){
  const rand=seeded(891),n=512,noise=Float32Array.from({length:65536},rand);
  const value=(x,y,m,mx=m)=>{
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
    const at=(u,v)=>noise[(u&mx)+((v&m)<<8)];
    return lerp(lerp(at(i,j),at(i+1,j),a),lerp(at(i,j+1),at(i+1,j+1),a),b);
  };
  const pixels=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    if(x===0&&y%4===0)yield;
    const u=x/n,v=y/n,grain=value(u*32,v*32,31);
    const warp=value(u*8,v*8,7)*.038+grain*.008;
    const bed=value(u*8,(v+warp)*64,63,7);
    const vein=Math.abs(value(u*16+warp,(v+warp)*16,15)-.47);
    const l=clamp(.34+.24*value(u*4,v*4,3)+.23*grain+.29*bed+
      .19*(rand()-.5)+.14*value(u*128,v*128,127)-.18*(1-smoothstep(vein,0,.04)),0,1);
    const j=4*(x+n*y);
    pixels[j]=255*l;pixels[j+1]=l*(217+25*grain);pixels[j+2]=l*(182+42*grain);pixels[j+3]=255;
  }
  const tex=new THREE.DataTexture(pixels,n,n);
  tex.colorSpace=THREE.SRGBColorSpace;
  tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
  tex.generateMipmaps=true;tex.minFilter=THREE.LinearMipmapLinearFilter;
  tex.magFilter=THREE.LinearFilter;tex.anisotropy=4;tex.needsUpdate=true;
  return tex;
}
// Historic Entrance study from the park photograph (specimens/mammoth-entrance.jpg).
// Local z points out of the cave. The apron and arch share the tunnel's first ring.
const approachLength=38;
const grade=z=>.35*(Math.sqrt(z*z+16)-4);
const bend=z=>2.35*(1-Math.cos(.137*z))*smoothstep(z,0,14);
function* buildEntrance(scene,map,positions){
  const root=new THREE.Group(), {side,dir}=section(0);
  root.name='Historic Entrance';
  root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side,new V(0,1,0),
    new V(-dir.x,0,-dir.z).normalize()));
  scene.add(root);
  const rand=seeded(3091), sin=Math.sin, cos=Math.cos;
  const stone=new THREE.Color(0x99866d),moss=new THREE.Color(0x73862e);
  function* terrain(cols,rows,vertex){
    const p=[],uv=[],c=[],idx=[];
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      if(!i&&j%4===0)yield;
      const [x,y,z,g,u,v]=vertex(i,j);
      p.push(x,y,z);uv.push(u/3,v/3);
      const color=stone.clone().lerp(moss,clamp(g,0,1)).multiplyScalar(.8+.4*rand());
      c.push(color.r,color.g,color.b);
      const a=i+j*(cols+1);
      if(i&&j)idx.push(a-cols-2,a-1,a,a-cols-2,a,a-cols-1);
    }
    const geo=new THREE.BufferGeometry();
    for(const [key,values,size] of [['position',p,3],['uv',uv,2],['color',c,3]])
      geo.setAttribute(key,new THREE.Float32BufferAttribute(values,size));
    geo.setIndex(idx);geo.computeVertexNormals();
    root.add(new THREE.Mesh(geo,new THREE.MeshStandardMaterial({map,bumpMap:map,bumpScale:.1,
      vertexColors:true,roughness:1,side:THREE.DoubleSide})));
  }
  const ground=(x,z)=>{
    const d=Math.abs(x-bend(z));
    return grade(z)-.35+smoothstep(d,1.7,12)*(5.8+.72*sin(z*.36+x*.6)+.32*sin(x*4+z*3))
      +smoothstep(d,9,30)*4;
  };
  yield* terrain(240,156,(i,j)=>{
    const x=(i-120)*.32,z=j*.32-.7;
    return [x,ground(x,z),z,.44+.55*sin(x*1.5+z)*cos(z*.7)+.3*rand(),x,z];
  });
  // Fan the actual rim out to the wooded bluff. Keep the inner edge exact.
  yield* terrain(60,55,(i,j)=>{
    const pt=new V().fromArray(positions,3*(20+i)),t=j/55;
    const x0=pt.dot(side), y0=pt.y;
    const x=lerp(x0,i<20?39:i>40?-39:39-(i-20)*3.9,t);
    const y=lerp(y0,i<20?i-2:i>40?58-i:18,t)+.36*t*sin(x*.8);
    const shelf=.46*sin(y*2.8+.15*x)+.16*sin(y*8)+.09*sin(x*5+y);
    const z=smoothstep(t,0,.16)*(1+shelf+.27*sin(x*.85)+.5*sin(y));
    return [x,y,z,.2+.7*smoothstep(y,10,17)+.6*shelf,x,y];
  });
  yield* terrain(160,48,(i,j)=>{
    const x=(i-80)*.48,z=3-j*.65;
    return [x,17.3+.4*sin(x*.8)+.18*sin(z*3+x),z,.92,x,z];
  });
  const dummy=new THREE.Object3D();
  function batch(geometry,material){
    const parts=[];
    return {
      add(a,b,r,h,color){
        dummy.position.lerpVectors(a,b,.5);dummy.lookAt(b);
        dummy.scale.set(r,h,a.distanceTo(b));dummy.updateMatrix();
        parts.push([dummy.matrix.clone(),new THREE.Color(color)]);
      },
      finish(){
        const mesh=new THREE.InstancedMesh(geometry,material,parts.length);
        parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
        root.add(mesh);
      }
    };
  }
  const steps=batch(new THREE.BoxGeometry(),new THREE.MeshLambertMaterial({map}));
  const rails=batch(new THREE.CylinderGeometry(.045,.045,1,8).rotateX(Math.PI/2),new THREE.MeshStandardMaterial({roughness:.48}));
  function stair(z,offset,h){
    const a=Math.atan((bend(z+.1)-bend(z-.1))*5);
    return new V(bend(z)+offset*cos(a),grade(z)+h,z-offset*sin(a));
  }
  for(let i=0;i<104;i++){
    const z=i*.4;
    const a=stair(z,0,-.23),b=stair(z+.4,0,-.23);b.y=a.y;
    const edge=b.clone().sub(a).normalize().multiplyScalar(.14);
    steps.add(a.sub(edge),b.add(edge),2.76,.5,0xbfb7a5);
    for(const sign of [-1,1]){
      const rail=(s,h)=>stair(s,sign*1.24,h);
      rails.add(rail(z,1),rail(z+.4,1),1,1,0x938b7b);
      rails.add(rail(z,.48),rail(z+.4,.48),.62,.62,0x847d70);
      if(i%4===0)rails.add(rail(z,-.2),rail(z,1),1,1,0x76746b);
    }
  }
  // Continue the landing and rails past the lip before the path narrows.
  const landing=(s,x,h)=>{
    const {p,side}=section(s);
    const foot=p.addScaledVector(side,x).applyQuaternion(root.quaternion.clone().invert());
    foot.y+=h-.12*smoothstep(s,11,18);
    return foot;
  };
  for(let i=0;i<36;i++){
    const s=i*.5;
    const a=landing(s,0,-.145),b=landing(s+.5,0,-.145);
    const pad=b.clone().sub(a).normalize().multiplyScalar(.035);
    const shade=new THREE.Color(0x958975).multiplyScalar(.45+.55*(1-smoothstep(s,0,12)));
    steps.add(a.sub(pad),b.add(pad),2.68-.65*smoothstep(s,9,17),.38,shade);
    if(i<16)for(const x of [-1.24,1.24]){
      rails.add(landing(s,x,1),landing(s+.5,x,1),1,1,0x61594f);
      if(i%3===0)rails.add(landing(s,x,0),landing(s,x,1),1,1,0x61594f);
    }
  }
  steps.finish();rails.finish();
  const trunks=batch(new THREE.CylinderGeometry(.29,.5,1,7).rotateX(Math.PI/2),new THREE.MeshLambertMaterial({map}));
  const leaves=batch(new THREE.DodecahedronGeometry(.5),new THREE.MeshLambertMaterial({map,flatShading:true}));
  const crown=(p,r)=>leaves.add(p,p.clone().add(new V(r*.24,.08,r)),r*1.2,r*.74,
    [0x628d26,0x8caa33,0x49741f,0x34531e,0x9db836][Math.floor(rand()*5)]);
  for(let i=0;i<310;i++){
    if(i%16===0)yield;
    const x=64*rand()-32,z=rand()*69-26;
    if(z>0 && Math.abs(x-bend(z))<6.7)continue;
    const a=new V(x,(z>0?ground(x,z):17)-.7,z);
    const b=a.clone().add(new V(rand()*3-1.5,9+rand()*13,rand()*3-1.5));
    trunks.add(a,b,.35+rand()*.54,.47,0x665447);
    for(let k=0;k<7;k++){
      const f=a.clone().lerp(b,.48+.44*rand());
      const g=f.clone().add(new V(rand()*6-3,2+rand()*2,rand()*6-3));
      trunks.add(f,g,.14,.14,0x695747);crown(g,2+rand()*3);
    }
  }
  for(let i=0;i<2600;i++){
    if(i%64===0)yield;
    const x=rand()*44-22,z=rand()*42;
    if(Math.abs(x-bend(z))>2.2)crown(new V(x,ground(x,z)+.13,z),.2+rand()*.96);
    if(i<550)crown(new V(x,17.55+.35*sin(x*.8),rand()*2),.45+rand()*1.6);
  }
  trunks.finish();leaves.finish();
  // Small compound leaves break up the silhouette of the forest floor.
  const fronds=[],tones=[];
  for(let i=0;i<2800;i++){
    if(i%64===0)yield;
    const z=rand()*42,x=bend(z)+(i%2?1:-1)*(1.78+rand()*7);
    const y=ground(x,z)+.12;
    const tone=new THREE.Color([0x537525,0x75a329,0x365318,0x96b93e][i%4]);
    for(let j=0;j<9;j++){
      const a=j*2.4+rand(),r=.14+rand()*.44,dx=cos(a)*r,dz=sin(a)*r;
      const h=r*(.4+rand());
      for(const sign of [-1,1]){
        fronds.push(x,y,z, x+.48*dx-sign*.16*dz,y+h,z+.48*dz+sign*.16*dx,x+dx,y+h*.66,z+dz);
        for(const k of [.35,.92,1.1])tones.push(k*tone.r,k*tone.g,k*tone.b);
      }
    }
  }
  const plants=new THREE.BufferGeometry();
  plants.setAttribute('position',new THREE.Float32BufferAttribute(fronds,3));
  plants.setAttribute('color',new THREE.Float32BufferAttribute(tones,3));
  root.add(new THREE.Mesh(plants,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide})));
  return root;
}

// Plot the same local metre coordinates used by the flight. This is a route
// diagram, without a claim to compass orientation or unsurveyed side passages.
export function caveMap(panel,ship,finish,geology,custom){
  const sample=custom?.sample??section;
  const approach=custom?0:approachLength;
  const world=panel.querySelector('.world-map');
  const box=panel.querySelector('#cave-chart');
  const toggle=panel.querySelector('#switch-map');
  const marker=box.querySelector('#cave-marker');
  const readout=box.querySelector('output');
  box.querySelector('#carlsbad-labels').style.display=custom?'':'none';
  box.querySelector('svg').setAttribute('aria-label',custom?'Carlsbad Cavern flight route':'Mammoth Cave Historic Route');
  box.querySelector('#short-labels').style.display=geology||custom?'none':'';
  box.querySelector('#long-labels').style.display=geology&&!custom?'':'none';
  const project=custom?.project??(geology?(x,z)=>[25+x*.40,23+z*.40]:(x,z)=>[34+x*.565,32+z*.565]);
  const line=[],left=[],right=[];
  for(let i=-approach;i<=Math.ceil(finish);i++){
    const {p,w,side,dir}=sample(Math.min(i,finish));
    if(i<0)p.addScaledVector(dir,i/Math.hypot(dir.x,dir.z)).addScaledVector(side,bend(-i));
    const point=offset=>project(p.x+offset*side.x,p.z+offset*side.z).map(n=>n.toFixed(2)).join(',');
    line.push(point(0));
    if(i>=0){left.push(point(w));right.push(point(-w));}
  }
  box.querySelector('#cave-walls').setAttribute('d','M'+left.concat(right.reverse()).join('L')+'Z');
  const route='M'+line.join('L');
  box.querySelector('#cave-track').setAttribute('d',route);
  const trail=box.querySelector('#cave-trail');
  trail.setAttribute('d',route);
  const total=trail.getTotalLength();
  const locator=document.getElementById('cave-locator');
  const [outline,traveled]=locator.querySelectorAll('path');
  const dot=locator.querySelector('#locator-ship'),label=locator.querySelector('span');
  for(const part of [outline,traveled])part.setAttribute('d',route);
  locator.querySelector('g').replaceChildren(...(custom?.stops??(geology?[0,rotunda,coffin,shaft,river,dome]:[0,rotunda,finish])).map(s=>{
    const {p}=sample(s),[x,y]=project(p.x,p.z);
    const stop=document.createElementNS('http://www.w3.org/2000/svg','circle');
    stop.setAttribute('cx',x);stop.setAttribute('cy',y);stop.setAttribute('r',6);
    return stop;
  }));
  locator.onclick=()=>{
    view(true);
    panel.open=true;
    panel.querySelector('.display-panel').scrollTop=0;
    panel.querySelector('summary').focus({preventScroll:true});
  };
  if(!custom)for(const [id,s] of [['mouth',0],['hall',rotunda],['end',finish]]){
    const {p}=sample(s);
    const [x,y]=project(p.x,p.z);
    box.querySelector('#cave-'+id).setAttribute('transform','translate('+x+' '+y+')');
  }
  let previous=-Infinity,lastX=Infinity,lastZ=Infinity;
  function view(local){
    box.hidden=!local;
    world.hidden=local;
    toggle.textContent=local?'World map':'Cave map';
    previous=-Infinity;
  }
  toggle.onclick=()=>view(box.hidden);
  return {
    show(active){
      locator.hidden=!active;
      toggle.hidden=!active;
      view(active);
    },
    update(distance){
      if(Math.abs(previous-distance)<.12 && Math.abs(ship.position.x-lastX)<.12 &&
        Math.abs(ship.position.z-lastZ)<.12 && (previous===finish || distance!==finish))return;
      lastX=ship.position.x;lastZ=ship.position.z;
      previous=distance;
      const [x,y]=project(ship.position.x,ship.position.z);
      for(const icon of [marker,dot])icon.setAttribute('transform','translate('+x+' '+y+')');
      const progress=clamp((distance+approach)/(finish+approach),0,1);
      for(const segment of [trail,traveled])segment.setAttribute('stroke-dasharray',(total*progress)+' '+(total+1));
      const place=custom?custom.place(distance):geology?visits[visitIndex(distance)][1]:distance<0?'Historic Entrance':
        distance<rotunda-20?'Houchins’ Narrows':distance<rotunda+20?'Rotunda':'Broadway';
      if(label.textContent!==place){
        label.textContent=place;
        locator.setAttribute('aria-label',place+' · Open cave map in Navigation');
      }
      const text=custom||geology?place:distance<0?Math.ceil(-distance)+' m to entrance':place+' · '+Math.round(distance)+' m';
      if(readout.textContent!==text)readout.textContent=text;
    }
  };
}

export function* createMammoth(panel){
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(65,1,.035,125);
  scene.background=new THREE.Color(0x090706);
  scene.fog=new THREE.FogExp2(0x110e0c,.027);
  const escort=createNautilusEscort(scene);
  const rand=seeded(1704), map=yield* limestone();
  const mat=new THREE.MeshStandardMaterial({map,bumpMap:map,bumpScale:.075,
    vertexColors:true,roughness:1,side:THREE.DoubleSide});
  const stone=new THREE.MeshLambertMaterial({map,color:0xa49785});
  const lamp=new THREE.MeshBasicMaterial({color:0xffd596});
  const hemisphere=new THREE.HemisphereLight(0xfff0dc,0x9e826c,.71);
  scene.add(hemisphere);
  const key=new THREE.DirectionalLight(0xffebcd,1.16);
  key.position.set(-2,6,3);scene.add(key);
  const follow=new THREE.PointLight(0xffd4a5,12,17,1.6);scene.add(follow);
  const lamps=[];
  for(let i=0;i<4;i++){
    const l=new THREE.PointLight(0xffb769,0,27,1.7);lamps.push(l);scene.add(l);
  }
  const stride=81,rows=Math.ceil(length/.45),countVertices=stride*(rows+1);
  const rimPoints=new Float64Array(stride*3),positions=new Float32Array(3*countVertices),colors=new Float32Array(3*countVertices);
  const uv=new Float32Array(2*countVertices),indices=new Uint32Array(rows*80*6);
  let ix=0;
  const grit=(x,z)=>.06*Math.sin(x*3.1+z*.8)+.035*Math.sin(z*4-x*2);
  const bank=(u,w)=>smoothstep(Math.abs(u)*w,1.2,w*.96);
  for(let i=0;i<=rows;i++){
    if(i%8===0)yield;
    const s=i*length/rows, {p,side,w,h}=section(s);
    const bed=.24*Math.sin(.29*s)+.14*Math.sin(.65*s);
    const nearest=Math.round((s-9)/19);
    const glow=Math.exp(-(((s-9-19*nearest)/6.4)**2));
    for(let k=0;k<=80;k++){
      const a=k/20;
      let u,y,edge=0;
      if(k<=20){u=a*2-1;y=0;}
      else if(k<=40){u=1;y=a-1;}
      else if(k<=60){u=1-2*(a-2);y=1;}
      else{u=-1;y=4-a;}
      const floor=k<=20;
      const irregular=Math.sin(.45*s+u*3)+.4*Math.sin(1.6*s+y*4);
      const layer=y*h+bed;
      const strata=.23*Math.sin(layer*3.8)+.085*Math.sin(layer*11)+.054*Math.sin(layer*23);
      const recess=6*Math.exp(-(((s-rotunda)/6)**2))*Math.max(0,u)**3;
      const lateral=recess+u*(w*(1-.17*y**5-.08*(1-y)**5)+.32*irregular+
        (.46+.09*w)*Math.sin(.138*s+2*u)+strata+.047*Math.sin(2.31*s+layer*7));
      const rim=bank(u,w);
      const pit=1-smoothstep(Math.abs(s-shaft),3,6);
      const vertical=pit*(18*y-30*(1-y))+50.6*bell(s,dome,8)*y;
      const local=vertical+y*h+(1-y)*rim*(.56+.16*irregular)+
        y*(bed+.055*h*Math.sin(.35*s+u*6)-1.1*Math.abs(u)**4+.28*irregular+.12*Math.sin(.94*s+u*12))+
        grit(lateral,s)*(floor?.4:1);
      const point=p.clone().addScaledVector(side,lateral);
      const q=i*stride+k;
      if(!i)rimPoints.set([point.x,point.y+local,point.z],3*q);
      positions.set([point.x,point.y+local,point.z],3*q);
      const occlusion=1-.45*rim*(1-smoothstep(y,0,.26)+smoothstep(y,.79,1));
      const tone=(.58+.12*Math.cos(layer*3.8)+.075*irregular)*occlusion;
      const pool=glow*(.18+.95*Math.max(0,u*(nearest%2?1:-1)))*(1-.54*y);
      const light=tone+pool;
      const dim=1-.93*pit*(1-y);
      colors.set([dim*light*(floor?.82:1),dim*(tone*.88+pool*.62),dim*(tone*.79+pool*.32)],3*q);
      uv.set([(s+vertical*.65)/5.6,(floor||k>=40&&k<=60?lateral:local)/4.7],2*q);
      if(i && k){
        indices.set([q-stride-1,q-1,q,q-stride-1,q,q-stride],ix);ix+=6;
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  for(const [name,values,n] of [['position',positions,3],['color',colors,3],['uv',uv,2]])
    geo.setAttribute(name,new THREE.BufferAttribute(values,n));
  geo.setIndex(new THREE.BufferAttribute(indices,1));
  geo.setAttribute("normal",new THREE.BufferAttribute(yield* normals(geo),3));
  const shell=new THREE.Mesh(geo,mat);shell.name='Historic Route limestone';scene.add(shell);
  // Talus along the shoulders. Keep an unobstructed corridor for manual flight.
  const count=7800,rocks=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,0),stone,count);
  const obj=new THREE.Object3D();
  for(let i=0;i<count;i++){
    if(i%64===0)yield;
    const s=rand()*length,{p,side,w}=section(s);
    const f=.63+.34*rand(), r=(.08+.62*rand()**3)*Math.min(1.6,w/6);
    obj.position.copy(p).addScaledVector(side,(i%2?1:-1)*w*f);
    if(Math.abs(s-shaft)<6)obj.position.y-=30;
    obj.position.y+=.52*bank(f,w)+.06;
    obj.scale.set(r*1.35,r*(.38+.55*rand()),r);
    obj.rotation.set(.3*rand(),rand()*6,.4*rand());obj.updateMatrix();
    rocks.setMatrixAt(i,obj.matrix);
    rocks.setColorAt(i,new THREE.Color().setScalar(.31+.6*rand()));
  }
  scene.add(rocks);
  const markers=[];
  const bulbs=new THREE.InstancedMesh(new THREE.SphereGeometry(.08,8,5),lamp,Math.floor((length-9)/19)+1);
  for(let i=0;i<bulbs.count;i++){
    const s=9+i*19,{p,side,w}=section(s);
    p.addScaledVector(side,(i%2?1:-1)*w*.63);p.y+=.69;
    markers.push({p,s});
    bulbs.setMatrixAt(i,new THREE.Matrix4().makeTranslation(p.x,p.y,p.z));
  }
  scene.add(bulbs);
  // Historic saltpeter leaching vats and timber pipes in the Rotunda.
  const wood=new THREE.MeshLambertMaterial({color:0x96603b,map});
  const timber=[];
  function beam(a,b,width,depth){
    obj.position.lerpVectors(a,b,.5);obj.lookAt(b);
    obj.scale.set(width,depth,a.distanceTo(b));obj.updateMatrix();
    timber.push(obj.matrix.clone());
  }
  for(const sign of [-1,1]){
    const {p,side,dir}=section(rotunda);
    const at=(x,y,z)=>p.clone().addScaledVector(side,sign*x).addScaledVector(dir,z).add(new V(0,y,0));
    for(let i=0;i<3;i++){
      const z=-8+5*i;
      for(let j=0;j<6;j++){
        const h=.13+j*.27;
        for(const x of [6.2,10.6])beam(at(x,h,z),at(x,h,z+4.7),.23,.24);
        for(const end of [z,z+4.7])beam(at(6.2,h,end),at(10.6,h,end),.23,.24);
      }
      for(const x of [6,10.8])for(const end of [z,z+4.6])beam(at(x,-.2,end),at(x,2.05,end),.25,.25);
    }
    beam(at(5.5,1.85,-12),at(5.5,1.85,11),.25,.25);
    for(let z=-12;z<=11;z+=3)beam(at(5.5,-.2,z),at(5.5,1.92,z),.16,.16);
  }
  // Bridge, breakdown block and active stream are interpretive.
  for(let j=-8;j<8;j+=.5)beam(section(shaft+j).p,section(shaft+j+.51).p,2.1,.22);
  const block=new THREE.Mesh(new THREE.DodecahedronGeometry(1),stone);
  const ledge=section(coffin-10);
  block.position.copy(ledge.p).addScaledVector(ledge.side,5.9);
  block.position.y+=1.2;
  block.scale.set(2.7,3,5.2);
  block.rotation.y=Math.atan2(ledge.dir.x,ledge.dir.z);
  scene.add(block);
  const wet=[],faces=[];
  for(let i=0;i<=128;i++){
    const s=river-64+i,{p,side,w}=section(s);
    for(const sign of [-1,1]){
      const v=p.clone().addScaledVector(side,sign*w*.88);
      wet.push(v.x,-56.15+.035*Math.sin(i*1.7+sign),v.z);
    }
    const j=i*2;
    if(i)faces.push(j-2,j-1,j,j,j-1,j+1);
  }
  const stream=new THREE.BufferGeometry();
  stream.setAttribute('position',new THREE.Float32BufferAttribute(wet,3));
  stream.setIndex(faces);stream.computeVertexNormals();
  stream.setAttribute('uv',new THREE.Float32BufferAttribute(wet.flatMap((v,i)=>i%3===1?[]:[v*.24]),2));
  scene.add(new THREE.Mesh(stream,new THREE.MeshPhongMaterial({color:0x195460,emissive:0x041c20,
    specular:0xaadadd,shininess:35,bumpMap:map,bumpScale:.025,side:THREE.DoubleSide})));
  const vats=new THREE.InstancedMesh(new THREE.BoxGeometry(),wood,timber.length);
  timber.forEach((m,i)=>vats.setMatrixAt(i,m));scene.add(vats);
  const exterior=yield* buildEntrance(scene,map,rimPoints);
  const domeLight=new THREE.PointLight(0xffe3bd,360,45,1.55);
  domeLight.position.copy(section(dome).p);
  domeLight.position.y+=22;
  scene.add(domeLight);
  const sky=new THREE.Color(0xc4deee),dark=new THREE.Color(0x090706),haze=new THREE.Color(0x110e0c);
  let chart,geology=false,finish=shortEnd,station=-1;
  const science=document.getElementById('geology-notes');

  let distance=-approachLength, lateral=0, lift=0, speed=0;
  return {
    scene,
    showMap(active){
      chart?.show(active);
      science.hidden=!(active&&geology);
    },
    get distance(){return distance;},
    get length(){return finish;},
    reset(extended=false){
      geology=extended;
      finish=geology?longEnd:shortEnd;
      chart=caveMap(panel,scene.getObjectByName("Nautilus"),finish,geology);
      station=-1;
      distance=-approachLength;lateral=lift=speed=0;
    },
    draw(renderer,aspect,dt,automatic,keys,stick,headlights){
      const turn=clamp(stick.turn+Number(keys.has('right'))-Number(keys.has('left')),-1,1);
      const throttle=clamp(stick.thrust+Number(keys.has('forward')),0,1);
      const rise=Number(keys.has('up'))-Number(keys.has('down'));
      const slow=geology?Math.max(...[rotunda,coffin,at(28),shaft,at(39),river,at(52),dome].map(c=>bell(distance,c-5,22))):bell(distance,rotunda,23);
      if(automatic){
        speed=lerp(speed,lerp(3.1,6.4,smoothstep(distance,0,28))-3.9*slow,1-Math.exp(-dt*2.4));
        lateral=lerp(lateral,.14*Math.sin(distance*.045),1-Math.exp(-dt*1.35));
        lift=lerp(lift,0,1-Math.exp(-dt*1.3));
      }else{
        speed=throttle*6.8;
        lateral=clamp(lateral+turn*dt*.42,-.54,.54);
        lift=clamp(lift+rise*dt*.36,-.23,.27);
      }
      distance=Math.min(finish,distance+speed*dt);
      // Limit the index buffer to a corridor beyond the camera's 125 m
      // far plane. This also hides adjoining passages at tight hairpins.
      const begin=Math.max(0,Math.floor((distance-35)*rows/length));
      const end=Math.min(rows,Math.ceil((distance+155)*rows/length));
      geo.setDrawRange(begin*480,(end-begin)*480);
      const daylight=1-smoothstep(distance,-10,13);
      exterior.visible=distance<24;
      // Allow the eyes to adjust over several metres as daylight falls away.
      const adapted=smoothstep(distance,-6,14);
      mat.color.setScalar(.056+.944*adapted);
      stone.color.set(0xa49785).multiplyScalar(.06+.94*adapted);
      scene.background.copy(dark).lerp(sky,daylight);
      scene.fog.color.copy(haze).lerp(sky,0.12*(1-smoothstep(distance,-36,-2)));
      scene.fog.density=.012+.015*(1-daylight);
      hemisphere.intensity=.71+daylight*1.44;
      key.intensity=1.16+daylight*1.25;
      function pos(s,offset,vertical){
        const {p,w,h,side,dir}=section(s);
        if(s<0){
          p.addScaledVector(dir,s/Math.hypot(dir.x,dir.z)).addScaledVector(side,bend(-s));
          p.y=grade(-s);
        }
        p.addScaledVector(side,offset*lerp(2.25,Math.min(7,w),smoothstep(s,-9,4)));
        p.y+=h*vertical;
        return p;
      }
      camera.aspect=aspect;camera.fov=aspect<.85?78:66;camera.updateProjectionMatrix();
      camera.position.copy(pos(distance,lateral,.455+lift));
      const target=pos(distance+6,lateral*.9,.43+lift);
      if(geology)target.y+=6*bell(distance,dome-6,10)-2.6*bell(distance,shaft-5,7)-1.4*bell(distance,river,21);
      camera.lookAt(target);camera.updateMatrixWorld();
      follow.position.copy(camera.position).lerp(target,.67);
      const first=clamp(Math.floor((distance-9)/19),0,markers.length-4);
      for(let i=0;i<4;i++){
        const mark=markers[first+i];
        lamps[i].position.copy(mark.p).lerp(section(mark.s).p,.32);
        lamps[i].position.y+=1.4;
        lamps[i].intensity=(4+50*adapted)*(1-smoothstep(Math.abs(mark.s-distance-19),12,37));
      }
      const aim=pos(distance+12,lateral*.8+(automatic?.36*Math.sin(distance*.09):0),.25+lift*.7);
      if(geology)aim.y+=14*bell(distance,dome-9,11)-5*bell(distance,shaft-6,6);
      escort(camera,aim,1.72,true,headlights,.55+1.3*adapted,undefined,undefined,undefined,.38);
      if(geology){
        const n=visitIndex(distance);
        if(n!==station){
          station=n;
          science.querySelector('strong').textContent=(n+1)+' / '+visits.length+' · '+visits[n][1];
          science.querySelector('p').textContent=visits[n][2];
        }
      }
      chart.update(distance);
      renderer.render(scene,camera);
      return distance>=finish;
    }
  };
}
