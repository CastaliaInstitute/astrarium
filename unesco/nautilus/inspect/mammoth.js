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
  // Continue the mesh beyond the last viewpoint to conceal the cutoff.
  [444,276],[475,282],[492,292],[503,310],[526,320],[555,337]];
const path=new THREE.CatmullRomCurve3(route.map(([x,z],i)=>new V((x-50)*scale,
  -Math.min(1,i/4)*5+.4*Math.sin(i*.85),(z-26)*scale)));
path.arcLengthDivisions=1300;
const arc=path.getLengths((route.length-1)*100);
const length=path.getLength(), rotunda=arc[900], finish=arc[2100]-15;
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
  return {p,side,w,h,dir};
};
function seeded(seed){
  return ()=>((seed=seed*16807%2147483647)/2147483647);
}
// Periodic limestone grain, bedding fractures and fine mineral speckle.
function limestone(){
  const rand=seeded(891),n=512,noise=Float32Array.from({length:65536},rand);
  const value=(x,y,m,mx=m)=>{
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
    const at=(u,v)=>noise[(u&mx)+((v&m)<<8)];
    return lerp(lerp(at(i,j),at(i+1,j),a),lerp(at(i,j+1),at(i+1,j+1),a),b);
  };
  const pixels=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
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
export function createMammoth(){
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(65,1,.035,125);
  scene.background=new THREE.Color(0x090706);
  scene.fog=new THREE.FogExp2(0x110e0c,.027);
  const escort=createNautilusEscort(scene);
  const rand=seeded(1704), map=limestone();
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
  const positions=[],colors=[],uv=[],indices=[],stride=81,rows=Math.ceil(length/.45);
  const grit=(x,z)=>.06*Math.sin(x*3.1+z*.8)+.035*Math.sin(z*4-x*2);
  const bank=(u,w)=>smoothstep(Math.abs(u)*w,1.2,w*.96);
  for(let i=0;i<=rows;i++){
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
      const local=y*h+(1-y)*rim*(.56+.16*irregular)+
        y*(bed+.055*h*Math.sin(.35*s+u*6)-1.1*Math.abs(u)**4+.28*irregular+.12*Math.sin(.94*s+u*12))+
        grit(lateral,s)*(floor?.4:1);
      const point=p.clone().addScaledVector(side,lateral);
      positions.push(point.x,point.y+local,point.z);
      const occlusion=1-.45*rim*(1-smoothstep(y,0,.26)+smoothstep(y,.79,1));
      const tone=(.58+.12*Math.cos(layer*3.8)+.075*irregular)*occlusion;
      const pool=glow*(.18+.95*Math.max(0,u*(nearest%2?1:-1)))*(1-.54*y);
      const light=tone+pool;
      colors.push(light*(floor?.82:1),tone*.88+pool*.62,tone*.79+pool*.32);
      uv.push(s/5.6,(floor||k>=40&&k<=60?lateral:local)/4.7);
      if(i && k){
        const q=i*stride+k;
        indices.push(q-stride-1,q-1,q,q-stride-1,q,q-stride);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  for(const [name,values,n] of [['position',positions,3],['color',colors,3],['uv',uv,2]])
    geo.setAttribute(name,new THREE.Float32BufferAttribute(values,n));
  geo.setIndex(indices);geo.computeVertexNormals();
  const shell=new THREE.Mesh(geo,mat);shell.name='Historic Route limestone';scene.add(shell);
  // Talus along the shoulders. Keep an unobstructed corridor for manual flight.
  const count=3400,rocks=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,0),stone,count);
  const obj=new THREE.Object3D();
  for(let i=0;i<count;i++){
    const s=rand()*length,{p,side,w}=section(s);
    const f=.63+.34*rand(), r=(.08+.62*rand()**3)*Math.min(1.6,w/6);
    obj.position.copy(p).addScaledVector(side,(i%2?1:-1)*w*f);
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
  const vats=new THREE.InstancedMesh(new THREE.BoxGeometry(),wood,timber.length);
  timber.forEach((m,i)=>vats.setMatrixAt(i,m));scene.add(vats);
  let distance=0, lateral=0, lift=0, speed=0;
  return {
    get distance(){return distance;},
    get length(){return finish;},
    reset(){distance=lateral=lift=speed=0;},
    draw(renderer,aspect,dt,automatic,keys,stick,headlights){
      const turn=clamp(stick.turn+Number(keys.has('right'))-Number(keys.has('left')),-1,1);
      const throttle=clamp(stick.thrust+Number(keys.has('forward')),0,1);
      const rise=Number(keys.has('up'))-Number(keys.has('down'));
      const slow=Math.exp(-(((distance-rotunda)/23)**2));
      if(automatic){
        speed=lerp(speed,6.4-3.9*slow,1-Math.exp(-dt*2.4));
        lateral=lerp(lateral,.14*Math.sin(distance*.045),1-Math.exp(-dt*1.35));
        lift=lerp(lift,0,1-Math.exp(-dt*1.3));
      }else{
        speed=throttle*6.8;
        lateral=clamp(lateral+turn*dt*.42,-.54,.54);
        lift=clamp(lift+rise*dt*.36,-.23,.27);
      }
      distance=Math.min(finish,distance+speed*dt);
      function pos(s,offset,vertical){
        const {p,w,h,side}=section(s);
        p.addScaledVector(side,offset*Math.min(7,w));
        p.y+=h*vertical;
        return p;
      }
      camera.aspect=aspect;camera.fov=aspect<.85?78:66;camera.updateProjectionMatrix();
      camera.position.copy(pos(distance,lateral,.455+lift));
      const target=pos(distance+6,lateral*.9,.43+lift);
      camera.lookAt(target);camera.updateMatrixWorld();
      follow.position.copy(camera.position).lerp(target,.67);
      const first=clamp(Math.floor((distance-9)/19),0,markers.length-4);
      for(let i=0;i<4;i++){
        const mark=markers[first+i];
        lamps[i].position.copy(mark.p).lerp(section(mark.s).p,.32);
        lamps[i].position.y+=1.4;
        lamps[i].intensity=54*(1-smoothstep(Math.abs(mark.s-distance-19),12,37));
      }
      const aim=pos(distance+12,lateral*.8+(automatic?.36*Math.sin(distance*.09):0),.25+lift*.7);
      escort(camera,aim,1.72,true,headlights,1.85,undefined,undefined,undefined,.38);
      renderer.render(scene,camera);
      return distance>=finish;
    }
  };
}
