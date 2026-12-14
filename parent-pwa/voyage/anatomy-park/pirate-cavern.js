import * as THREE from '../../vendor/three.module.js';
import { barrel, beam, bone, box, brass, darkTimber, hemp, iron, lantern, marquee, orb, part, plaque, rock, rockShape, skull, timber } from './pirate-props.js';
import { createPirateVessel } from './pirate-vessel.js';
import { pancreaticChannel as channel } from '../pancreas-route.js';

const laneWidth=2.83;
const bank = d => 10.8 + 2.1*Math.sin(d*.029+.23) + 1.15*Math.cos(d*.082);
const hash = n => (Math.sin(n*219.37+4.91)*45318.35%1+1)%1;
const timberGrain = timber.clone();
timberGrain.onBeforeCompile = shader => {
  shader.vertexShader='varying vec3 grainPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\ngrainPoint=position;');
  shader.fragmentShader='varying vec3 grainPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float rings=sin(grainPoint.x*127. + 7.*sin(grainPoint.z*4.8+grainPoint.x*52.));
    diffuseColor.rgb *= .91 + .12*rings + .16*sin(grainPoint.x*48.+sin(grainPoint.z*6.7));
  `);
};
const wall = new THREE.MeshStandardMaterial({
  color:0x70615a,roughness:.83,metalness:.07,side:THREE.DoubleSide,vertexColors:true
});
wall.onBeforeCompile = shader => {
  shader.vertexShader='varying vec3 stonePoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nstonePoint=position;');
  shader.fragmentShader=`
    varying vec3 stonePoint;
    float strata(vec3 p){
      return .5+.5*sin(1.27*p.y+1.5*sin(.39*p.x)+.7*sin(p.z*.48+sin(.25*p.x)));
    }
  `+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    float ridges = strata(stonePoint);
    float stain = .5+.5*sin(3.1*stonePoint.x + 7.*sin(stonePoint.z*.68)) * cos(stonePoint.y*.91);
    float grit = sin(34.*stonePoint.x+5.*sin(stonePoint.z*12.))*cos(37.*stonePoint.y)*sin(31.*stonePoint.z);
    diffuseColor.rgb *= .64 + .20*ridges + .17*stain + .105*grit;
    diffuseColor.rgb *= mix(vec3(1.19,.85,.74),vec3(.68,1.02,.99),smoothstep(.11,.85,stain));
  `);
};

function caveWalls(scene,finish) {
  const vertices=[], colors=[], faces=[];
  const rings=132,sides=40;
  const tint=new THREE.Color();
  for(let i=0;i<=rings;i++){
    const d=7+i*(finish+29)/rings;
    for(let j=0;j<=sides;j++){
      const a=Math.PI*j/sides;
      const width=bank(d) + 1.8*Math.sin(d*.17+j*.64) + .56*Math.cos(j*1.8-d*.49);
      const height=11.8 + 1.42*Math.cos(d*.071) + 1.5*Math.sin(d*.14+j*.62);
      const ribs=.56*Math.sin(19*a+d*.16)+.29*Math.sin(35*a-d*.62)+.22*Math.cos(22*a+1.8*d);
      const x=channel(d)+(width+ribs)*Math.cos(a);
      const y=-.68+(height+ribs*1.45)*Math.sin(a);
      vertices.push(x,y,-d);
      tint.setHSL(.045+.038*Math.sin(d*.08+a*5),.12+.22*hash(i*2.9+j),.34+.22*hash(i+j*6.3));
      colors.push(tint.r,tint.g,tint.b);
      if(!i||!j)continue;
      const at=i*(sides+1)+j,b=at-sides-1;
      faces.push(b-1,b,at-1,b,at,at-1);
    }
  }
  const mesh=new THREE.BufferGeometry();
  mesh.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  mesh.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  mesh.setIndex(faces);
  mesh.computeVertexNormals();
  part(scene,mesh,wall);
  const stones=new THREE.InstancedMesh(rockShape,rock,265);
  const pose=new THREE.Object3D(), color=new THREE.Color();
  for(let i=0;i<stones.count;i++){
    const d=-8+hash(i*4.9)*(finish+23);
    const side=i%2*2-1;
    const ceiling=i%7===0 && d>13;
    pose.position.set(channel(d)+(ceiling ? (hash(i*.7)-.5)*12 : side*(bank(d)+hash(i*.7)*3.4)),
      ceiling?10.5+hash(i*.678)*2.1:-.52+hash(i*1.21)*2.4, -d);
    pose.rotation.set(hash(i*.55)*4,hash(i*2.8)*5,hash(i*.324)*3);
    pose.scale.set(.9+hash(i*1.73)*3.8,ceiling?2.4+2*hash(i*1.9):1.35+hash(i*.462)*2.8,
      1.2+hash(i*2.23)*3.4);
    color.setHSL(.05+.034*hash(i*2.37),.16+.20*hash(i*.399),.30+.34*hash(i*.89));
    pose.updateMatrix();
    stones.setMatrixAt(i,pose.matrix);
    stones.setColorAt(i,color);
  }
  scene.add(stones);
}

function sea(scene, finish) {
  const clock={ value:0 };
  const boat={ value:new THREE.Vector2() };
  const sailing={ value:0 };
  const material=new THREE.ShaderMaterial({
    fog:true,
    uniforms:{...THREE.UniformsLib.fog,clock,boat,sailing},
    vertexShader:`
      uniform float clock;
      varying vec3 waterPoint;
      #include <fog_pars_vertex>
      void main(){
        vec3 p=position;
        p.y += .042*sin(p.x*1.8+p.z*.62+clock*1.95)+.028*cos(p.x*.85-p.z*1.47+clock*1.8);
        waterPoint=(modelMatrix*vec4(p,1.)).xyz;
        vec4 mvPosition=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      uniform float clock;
      uniform vec2 boat;
      uniform float sailing;
      varying vec3 waterPoint;
      #include <fog_pars_fragment>
      void main(){
        vec2 p=waterPoint.xz;
        float a=p.x*1.8+p.y*.62+clock*1.95;
        float b=p.x*.85-p.y*1.47+clock*1.8;
        float c=p.x*2.4-p.y*.4+clock*1.1;
        vec3 normal=normalize(vec3(-.075*cos(a)+.023*sin(b)-.034*cos(c),1.,
          -.027*cos(a)-.041*sin(b)+.020*cos(c)));
        vec3 eye=normalize(cameraPosition-waterPoint);
        float fresnel=pow(1.-max(0.,dot(eye,normal)),3.7);
        float reflection=.5+.5*sin(2.7*p.x+sin(p.y*2.15+clock*1.5)*1.9+sin(p.y*4.7-clock*2.3)*.42);
        float glint=pow(reflection,12.)*(.5+.5*sin(p.y*14.1+cos(p.x*9.)+clock*4.));
        float d=max(0.,-p.y);
        float center=5.2*sin(d*.018)+2.6*sin(d*.039);
        float sides=smoothstep(3.5,11.5,abs(p.x-center)+sin(p.y*.46+a*.11));
        float pools=pow(.5+.5*cos((p.y+2.0)*.157+sin(p.x*1.2+p.y*.7)*.36),18.);
        vec3 water=mix(vec3(.009,.033,.037),vec3(.018,.125,.093),
          fresnel*.61+(.5+.5*sin(b)*cos(c))*.14);
        water+=glint*(.038+fresnel*.087)*vec3(.35,.88,.74);
        water+=glint*pools*sides*vec3(.86,.38,.11);
        vec2 wake=p-boat;
        float wash=exp(-36.*abs(abs(wake.x)-.76-wake.y*.23))+
          .34*exp(-7.*abs(abs(wake.x)-1.07-wake.y*.23));
        wash*=smoothstep(.6,3.,wake.y)*(1.-smoothstep(10.5,17.,wake.y));
        wash*=.43+.49*sin(wake.y*6.-clock*7.+wake.x*8.);
        water+=wash*sailing*vec3(.28,.52,.43);
        gl_FragColor=vec4(water,1.);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const surface=new THREE.PlaneGeometry(68,finish+78,38,170).rotateX(-Math.PI/2);
  part(scene,surface,material,0,0,-finish/2);
  return {clock,boat,sailing};
}

function platform(scene, x, y, z, width, length) {
  const group=new THREE.Group();
  scene.add(group);
  group.position.set(x,y,z);
  part(group,box,darkTimber,0,-.23,0,width,.36,length);
  for(let n=0;n<12;n++) {
    part(group,box,timberGrain,0,0,(n-5.5)*length/12,width,.16,length/12-.032);
  }
  for(const side of [-1,1])for(const end of [-1,1]){
    part(group,box,darkTimber,side*width*.45,-.50,end*length*.43,.26,2.4,.26);
    part(group,box,iron,side*width*.45,.69,end*length*.43,.31,.105,.31);
  }
  return group;
}

function chest(parent,x,y,z) {
  const group=new THREE.Group();
  group.position.set(x,y,z);
  group.rotation.y=.23;
  parent.add(group);
  part(group,box,darkTimber,0,.29,0,1.41,.63,.91);
  const lid=new THREE.Group();
  group.add(lid);
  lid.position.set(0,.63,-.43);
  lid.rotation.x=.9;
  part(lid,box,timber,0,.01,.41,1.45,.18,.91);
  for(const x of [-.45,.45]){
    part(group,box,brass,x,.33,.46,.12,.63,.046);
    part(lid,box,brass,x,.105,.41,.12,.057,.91);
  }
  for(let i=0;i<21;i++){
    const coin=part(group,orb,brass,(hash(i*1.24)-.50)*1.23,.617+hash(i*1.88)*.14,
      (hash(i*3.55)-.5)*.69,.09,.023,.09);
    coin.rotation.x=i*.44;
  }
}

function skeleton(parent,x,y,z,heading) {
  const group=new THREE.Group();
  parent.add(group);
  group.position.set(x,y,z);
  group.rotation.y=heading;
  skull(group,0,1.94,0,.44);
  beam(group,bone,[0,.83,0],[0,1.77,0],.081);
  const rib=new THREE.TorusGeometry(.36,.036,6,14);
  for(let i=0;i<5;i++){
    const mesh=part(group,rib,bone,0,1.26+i*.085,.063,.64,1,.55);
    mesh.rotation.x=Math.PI/2;
  }
  for(const side of [-1,1]){
    beam(group,bone,[side*.16,.91,0],[side*.22,.43,.11],.071);
    beam(group,bone,[side*.22,.43,.11],[side*.28,.07,.04],.055);
    beam(group,bone,[side*.23,1.67,.01],[side*.50,1.30,.06],.048);
    beam(group,bone,[side*.50,1.30,.06],[side*.59,side===1?1.56:1.04,.23],.040);
  }
  part(group,box,iron,.61,1.64,.23,.32,.066,.054);
  part(group,box,brass,.60,1.69,.23,.11,.47,.037).rotation.z=-.10;
}

function entryPortal(scene) {
  const z=-8.2, x=channel(8.2);
  for(let i=0;i<17;i++){
    const a=Math.PI*i/16;
    const stone=part(scene,rockShape,rock,x+Math.cos(a)*8.55,-.35+Math.sin(a)*9.3,z,
      1.78+hash(i*1.2),1.17+hash(i*.67),1.5+hash(i*2.2));
    stone.rotation.set(hash(i)*2.3,i*.643,a);
  }
  for (const side of [-1,1]) {
    part(scene,rockShape,rock,x+side*11.7,6.7,z-3.2,4.1,7.8,4.3).rotation.z=side*.33;
    beam(scene,darkTimber,[x+side*4.25,7.24,z+.1],[x+side*4.25,7.24,z+3.25],.18);
  }
  part(scene,rockShape,rock,x,13.3,z-4.4,11.8,4.6,4.1).rotation.y=.44;
  marquee(scene,x,7.33,z+3.22,.92);
  const port=platform(scene,x-7.05,.49,z+1.80,5.4,11.1);
  const starboard=platform(scene,x+7.20,.52,z+1.40,4.8,9.8);
  for(const [deck,side] of [[port,-1],[starboard,1]]){
    for(let i=0;i<4;i++)barrel(deck,side*(1.05+hash(i*.9)),.075,-3.15+i*1.63,1.04+hash(i*.26)*.43);
    for(const end of [-1,1]){
      part(deck,box,timber,0,1.3,end*4.05,.19,2.51,.19);
      lantern(deck,-side*.23,2.16,end*4.05,.96);
    }
  }
  chest(port,-.62,.115,2.35);
  skeleton(starboard,.1,.09,1.28,-.21);
}

function isletModel(dock, shore) {
  const cells=new THREE.Group();
  dock.add(cells);
  cells.position.set(-shore*2.42,.61,1.54);
  cells.rotation.y=shore*.36;
  const alpha=new THREE.MeshStandardMaterial({color:0x9e456a,emissive:0x6d2337,emissiveIntensity:.55,roughness:.64});
  const beta=new THREE.MeshStandardMaterial({color:0x935cb6,emissive:0x50257d,emissiveIntensity:.54,roughness:.63});
  const vessel=new THREE.MeshStandardMaterial({color:0x873448,roughness:.6,emissive:0x672133,emissiveIntensity:.55});
  const flow=new THREE.CatmullRomCurve3([[-2.25,.45,1.2],[-1.48,.26,.54],[-.25,.54,.12],[.76,.86,-.61],[2.18,1.17,-1.25]].map(p=>new THREE.Vector3(...p)));
  part(cells,new THREE.TubeGeometry(flow,28,.19,9),vessel);
  for(let i=0;i<33;i++){
    const a=i*2.39996,r=.27*Math.sqrt(i);
    part(cells,orb,i%5===0?alpha:beta,Math.cos(a)*r,.48+.29*hash(i*.67),.14+Math.sin(a)*r,.20,.22,.20);
  }
  const hormone=new THREE.MeshBasicMaterial({color:0xffb2c8});
  const pulses=Array.from({length:5},()=>part(cells,orb,hormone,0,0,0,.105,.105,.105));
  return time=>pulses.forEach((dot,i)=>{
    const u=(time*.27+i/pulses.length)%1;
    flow.getPoint(u,dot.position);
    dot.position.y+=.135;
  });
}

export function createPirateCavern(canvas, course, docks, finish, capture = false) {
  const scene=new THREE.Scene();
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:capture});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.15));
  renderer.setSize(960,540,false);
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.25;
  scene.background=new THREE.Color(0x0b191d);
  scene.fog=new THREE.FogExp2(0x0b191d,.022);
  const camera=new THREE.PerspectiveCamera(55,16/9,.08,110);
  const aim=new THREE.Vector3();
  const warm=new THREE.DirectionalLight(0xffbd8b,1.12);
  warm.position.set(-17,14,20);
  const rim=new THREE.DirectionalLight(0x5ab1a0,.93);
  rim.position.set(14,9,-20);
  scene.add(warm,rim,new THREE.HemisphereLight(0x94c5c1,0x362128,1.10));
  const lightMarks=[];
  const lamps=Array.from({length:6},(_,i)=>{
    const source=new THREE.PointLight(i===5?0x69ffc7:0xffa459,0,i===5?27:15,2);
    scene.add(source);
    return source;
  });
  const boatLamp=new THREE.PointLight(0xffac61,12,11,2);
  scene.add(boatLamp);

  caveWalls(scene,finish);
  const water=sea(scene,finish);
  entryPortal(scene);
  lightMarks.push({x:channel(8)-5.5,y:7,z:-6,d:6},{x:channel(8)+5.6,y:7,z:-7,d:7});
  for(let k=0;k<19;k++) {
    const d=18+k*17.2, side=k%2*2-1, x=channel(d)+side*(bank(d)-.78);
    const p=platform(scene,x,.58,-d,3.8,5.8);
    barrel(p,side*.68,.09,-1.31,1.23);
    barrel(p,side*1.15,.09,-.10,.93);
    if(k%3===0)chest(p,.1,.09,1.14);
    beam(p,timber,[-side*1.3,.08,1.22],[-side*1.3,2.67,1.22],.13);
    beam(p,darkTimber,[-side*1.3,2.53,1.22],[-side*1.74,2.53,1.22],.096);
    lantern(p,-side*1.74,2.03,1.22,1.15);
    lightMarks.push({x:x-side*1.8,y:2.73,z:-d+1.22,d});
  }

  let pulse=()=>{};
  const stations=[...docks,{name:'Duodenum dock',distance:finish,shore:1}];
  for(const stop of stations){
    const side=stop.shore, d=stop.distance, x=channel(d)+side*8.85;
    const dock=platform(scene,x,.61,-d,6.2,10.0);
    for(const end of [-1,1]){
      const signX=end*2.26;
      part(dock,box,darkTimber,signX,1.71,2.98,.27,3.23,.31);
      lantern(dock,signX,2.33,3.12,.95);
    }
    const sign=plaque(dock,[stop.name.toUpperCase()],-side*.93,2.75,3.41,4.5,.93);
    sign.rotation.y=-side*.17;
    part(dock,box,timberGrain,-side*3.05,.01,0,2.37,.16,3.62);
    for(const end of [-1,1]) barrel(dock,side*2.15,.1,4.0*end,1.13);
    lightMarks.push({x:x-side*2.7,y:2.39,z:-d+3.12,d});
    if(stop.kind==='islets') pulse=isletModel(dock,side);
  }

  const crateProps=course.map(item=>{
    const x=channel(item.distance)+item.lane*laneWidth,z=-item.distance;
    if(!item.crate) {
      return part(scene,rockShape,rock,x,-.17,z,.82,1.12,.82);
    }
    const crate=new THREE.Group();
    scene.add(crate);
    crate.position.set(x,.30,z);
    part(crate,box,timberGrain,0,0,0,.90,.69,.86);
    for(const end of [-1,1]){
      part(crate,box,brass,end*.32,.03,0,.082,.73,.899);
      part(crate,box,darkTimber,0,end*.248,.451,.92,.095,.059);
    }
    const seal=part(crate,box,brass,0,.018,.451,.24,.22,.063);
    seal.rotation.z=.17;
    return crate;
  });

  const {ship,billow}=createPirateVessel();
  scene.add(ship);
  function draw(distance,lane,time,moving,flash,docked) {
    const x=channel(distance)+lane*laneWidth;
    ship.position.set(x,.065+.074*Math.sin(time*2.8),-distance);
    ship.rotation.set(Math.sin(time*1.82)*.043,-Math.atan2(channel(distance+.7)-channel(distance-.7),1.4),
      Math.sin(time*2.8)*.039+lane*-.051+(flash?Math.sin(time*26)*.048:0));
    billow(time);
    pulse(time);
    for(const [i,item] of course.entries()){
      const prop=crateProps[i];
      prop.visible=!item.passed && Math.abs(item.distance-distance)<112;
      if(item.crate&&prop.visible){
        prop.rotation.y=.19+Math.sin(time+i*.4)*.12;
        prop.rotation.z=Math.sin(time*1.8+i)*.106;
        prop.position.y=.27+.085*Math.sin(time*2+i);
      }
    }
    water.clock.value=time;
    water.boat.value.set(x,-distance);
    water.sailing.value=moving ? THREE.MathUtils.smoothstep(distance, .1, 4) : 0;
    const near=[...lightMarks].sort((a,b)=>Math.abs(a.d-distance)-Math.abs(b.d-distance));
    for(let i=0;i<lamps.length-1;i++){
      const {x,y,z}=near[i];
      lamps[i].position.set(x,y,z);
      lamps[i].intensity=58;
    }
    lamps[5].position.set(channel(distance+17),4.3,-distance-17);
    lamps[5].intensity=67;
    boatLamp.position.set(x,2.58,-distance+1.8);
    const boarding=1-THREE.MathUtils.smoothstep(distance,0,16);
    camera.position.set(channel(distance-8)+lane*.78+(2.10+.55*Math.sin(time*.48))*(1-boarding),
      5.65+boarding*2.05,-distance+12.9+boarding*6.5);
    aim.set(channel(distance+18)+lane*.40,1.40+boarding*2.65,-distance-16.8);
    const stop = stations.find(station => distance > station.distance-18 && distance < station.distance+6);
    if (stop) {
      const strength = THREE.MathUtils.smoothstep(distance,stop.distance-18,stop.distance-5) *
        (1-THREE.MathUtils.smoothstep(distance,stop.distance+1,stop.distance+6));
      const featured = docked || capture ? .60 : .24;
      aim.x = THREE.MathUtils.lerp(aim.x,channel(stop.distance)+stop.shore*6.2,strength*featured);
      aim.y += strength*.6;
      aim.z = THREE.MathUtils.lerp(aim.z,-stop.distance-1.7,strength*featured*.57);
    }
    camera.lookAt(aim);
    renderer.render(scene,camera);
  }

  return { draw, drawAtlas(atlas, distance, lane, time, orbit) { atlas.draw(renderer,distance,lane,time,orbit); } };
}
