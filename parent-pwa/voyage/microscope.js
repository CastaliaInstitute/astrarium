import * as THREE from '../vendor/three.module.js';
import { hullLengthScale } from '../models/aluminum-saucer.js?v=446';
import { bacterium, createBacterialInterior } from './bacteria.js?v=3';
import { cellSurface } from './cell-surface.js';
import { createMatterLens } from './matter-lens.js?v=5';
import { setWindowCamera } from '../saucer-projection.js?v=446';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sphere = new THREE.SphereGeometry(1, 32, 20);
const make = (geometry, color, extra = {}) => new THREE.Mesh(geometry,
  new THREE.MeshStandardMaterial({ color, roughness: .44, ...extra }));
const cellularSource = 'https://openstax.org/books/biology-2e/pages/4-3-eukaryotic-cells';
const sizeSource = 'https://openstax.org/books/microbiology/pages/1-3-types-of-microorganisms';
const bloodSource = 'https://openstax.org/books/anatomy-and-physiology-2e/pages/18-3-erythrocytes';

function named(object, title, fact, url = cellularSource) {
  object.userData.specimen = { title, category: 'Illustrated anatomy', facts: [fact],
    links: [['OpenStax reference', url]] };
  return object;
}

const profiles = [[0,.47],[.19,.48],[.4,.62],[.62,.96],[.78,1.08],[.91,.83],[.98,.43],[1,0],
  [.98,-.43],[.91,-.83],[.78,-1.08],[.62,-.96],[.4,-.62],[.19,-.48],[0,-.47]];
const redGeometry = new THREE.LatheGeometry(profiles.slice().reverse().map(([x,y])=>new THREE.Vector2(x * 3.75,y)), 44);
const redMaterial = new THREE.MeshStandardMaterial({ color: 0xc23a4a, roughness: .38, metalness: .04 });
function redCell() {
  return named(new THREE.Mesh(redGeometry, redMaterial), 'Red blood cell', ['Typical diameter', '7–8 µm'], bloodSource);
}

function whiteCell() {
  const object = make(sphere, 0xc7a9d4, { roughness: .55 });
  const geometry = sphere.clone();
  const a = geometry.attributes.position;
  for (let i=0; i<a.count; i++) {
    const x=a.getX(i), y=a.getY(i), z=a.getZ(i);
    const bump=1+.041*Math.sin(x*22+y*17)*Math.cos(z*21-y*18);
    a.setXYZ(i,x*bump,y*bump,z*bump);
  }
  geometry.computeVertexNormals();
  object.geometry = geometry;
  object.scale.setScalar(5.7);
  return named(object,'White blood cell',['Illustrated diameter','11 µm'], sizeSource);
}

const virusCore = new THREE.IcosahedronGeometry(.40, 3);
const coreMaterial = new THREE.MeshStandardMaterial({color:0x9e84ec,roughness:.44});
const spikeMaterial = new THREE.MeshStandardMaterial({color:0xe1a9d6,roughness:.46});
const spike = new THREE.CapsuleGeometry(.020, .105, 4, 7);
const axisY = V(0,1,0);
function virus() {
  const group = new THREE.Group();
  group.add(new THREE.Mesh(virusCore, coreMaterial));
  const pins = new THREE.InstancedMesh(spike,spikeMaterial,32);
  const dummy = new THREE.Object3D();
  for (let i=0; i<32; i++) {
    const y=(i+.5)/16-1, a=i*2.399963, r=Math.sqrt(1-y*y);
    const dir=V(r*Math.cos(a),y,r*Math.sin(a));
    dummy.position.copy(dir).multiplyScalar(.44);
    dummy.quaternion.setFromUnitVectors(axisY,dir);
    dummy.updateMatrix();
    pins.setMatrixAt(i,dummy.matrix);
  }
  group.add(pins);
  return named(group,'Illustrative enveloped virus',['Illustrated diameter','About 100 nm'],
    'https://openstax.org/books/microbiology/pages/6-1-viruses');
}

const palette = {
  oral: { title:'Oral microbiome', size:11, span:32, flow:.75, scale:.12, distance:4.7, color:0x33211e, limit:5, particles:45 },
  stomach: { title:'Stomach microbiome', size:12, span:34, flow:1.35, scale:.13, distance:5, color:0x3e2722, limit:5, particles:10 },
  smallGut: { title:'Small intestine microbiome', size:12, span:34, flow:1.2, scale:.13, distance:5, color:0x342227, limit:5, particles:28 },
  blood: { title:'Blood flow', size:40, span:140, flow:7, scale:.38, distance:9, color:0x260e18, limit:19 },
  bacteria: { title:'Bacteria sample', size:9, span:35, flow:.85, scale:.11, distance:4.5, color:0x102823, limit:5 },
  biome: { title:'Colon microbiome', particles:82, size:13, span:40, flow:1.7, scale:.14, distance:5.3, color:0x302131, limit:6 },
  virus: { title:'Virus sample', size:6, span:26, flow:.62, scale:.075, distance:3.4, color:0x211737, limit:3.5 },
  bacterial: { title:'Inside a bacterium', size:1.2, scale:.025, distance:.18, color:0x102b30, limit:.35 },
  cell: { title:'Inside an animal cell', size:24, scale:.25, distance:5.5, color:0x13323c, limit:10.6 }
};

function chamber(environment) {
  const objects = new THREE.Group();
  const membrane = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48),
    cellSurface(0x4caab2, 35, .105, { side: THREE.BackSide, roughness: .65, emissive: 0x143741, emissiveIntensity: .52 }));
  membrane.name = 'Cell membrane';
  membrane.scale.setScalar(12);
  environment.add(membrane, objects);

  const nucleusShape = new THREE.SphereGeometry(1, 64, 44);
  const nucleus = named(new THREE.Mesh(nucleusShape, cellSurface(0x9986bf, 39, .049, { roughness: .56 })),
    'Nucleus', ['Function','Houses most of the cell’s DNA']);
  nucleus.scale.set(3.95,3.58,3.7);
  nucleus.position.set(-3.8,.9,-1.3);
  objects.add(nucleus);
  const pores = new THREE.InstancedMesh(new THREE.TorusGeometry(.019,.0035,6,12),
    new THREE.MeshStandardMaterial({ color: 0xcbb5e5, roughness: .61 }), 160);
  const pore = new THREE.Object3D(), normal = V(), out = V(0,0,1);
  for (let i = 0; i < pores.count; i++) {
    const y = 1 - 2 * (i + .5) / pores.count;
    const r = Math.sqrt(1 - y*y), angle = i * 2.39996;
    normal.set(r*Math.cos(angle), y, r*Math.sin(angle));
    pore.position.copy(normal).multiplyScalar(1.0015);
    pore.quaternion.setFromUnitVectors(out, normal);
    pore.updateMatrix();
    pores.setMatrixAt(i, pore.matrix);
  }
  nucleus.add(pores);

  const mitochondrialSkin = cellSurface(0xda9a7d, 32, .026,
    { transparent: true, opacity: .53, depthWrite: false, roughness: .56 });
  const cristaMaterial = cellSurface(0xf4bc8b, 34, .05, { roughness: .59 });
  const golgiMaterial = cellSurface(0x90cba1, 21, .055, { roughness: .61 });

  for (const [x,y,z,roll] of [[2,3,-4,.65],[6,-2,-3,-.2],[-1,-4,-5,.3],[3,3,4,-.5],[1,-4,4,.7]]) {
    const group = named(new THREE.Group(),'Mitochondrion',['Function','Produces ATP through cellular respiration']);
    const shell = new THREE.Mesh(new THREE.CapsuleGeometry(.47,1.25,12,30), mitochondrialSkin);
    shell.rotation.z=Math.PI/2;
    group.add(shell);
    for(let i=0;i<6;i++){
      const fold=new THREE.Mesh(new THREE.TorusGeometry(.29,.042,9,28,Math.PI*1.65), cristaMaterial);
      fold.position.x=(i-2.5)*.24;
      fold.rotation.y=Math.PI/2;
      fold.rotation.z=i*.62;
      group.add(fold);
    }
    group.position.set(x,y,z);
    group.rotation.z=roll;
    objects.add(group);
  }

  const golgi = named(new THREE.Group(),'Golgi apparatus',['Function','Sorts and packages cargo for transport']);
  for (let i=0;i<6;i++) {
    const bend=new THREE.CatmullRomCurve3([V(-1.6,0,.7),V(-.65,.28,.18),V(.4,.3,-.16),V(1.65,0,.18)]);
    const slab=new THREE.Mesh(new THREE.TubeGeometry(bend,34,.16,12,false), golgiMaterial);
    slab.scale.z=2;
    slab.position.y=i*.33;
    slab.rotation.y=i*.075;
    golgi.add(slab);
  }
  golgi.position.set(4.8,-2,-5.4);
  golgi.rotation.z=.35;
  objects.add(golgi);

  const er = named(new THREE.Group(),'Endoplasmic reticulum',['Function','A membrane network involved in protein and lipid production']);
  for(let i=0;i<8;i++){
    const arc=make(new THREE.TorusGeometry(4+i*.21,.071,8,64,Math.PI*(.68+(i%3)*.12)),0x52a9b5);
    arc.rotation.set(i*.35,.38+i*.66,.33);
    er.add(arc);
  }
  er.position.copy(nucleus.position);
  objects.add(er);

  const vesicleMaterial=new THREE.MeshStandardMaterial({color:0x82e0cf,roughness:.38,emissive:0x154e51,emissiveIntensity:.34});
  const cargo = Array.from({length:44},(_,i)=>{
    const item=named(new THREE.Mesh(sphere,vesicleMaterial),'Transport vesicle',['Function','Moves cargo within the cell']);
    item.scale.setScalar(.1+(i%4)*.041);
    objects.add(item);
    return item;
  });
  function animate(time) {
    for(let i=0;i<cargo.length;i++){
      const angle=i*2.39996+time*(.21+(i%7)*.046);
      const phase=i*.91+time*.27;
      const r=4.4+(i%8)*.65;
      cargo[i].position.set(r*Math.cos(angle),Math.sin(phase)*(2+(i%6)*.75),r*Math.sin(angle));
    }
  }
  return {objects,animate,nucleus};
}

function field(scene,type,config) {
  let seed=56580;
  const random=()=> {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  };
  const group = new THREE.Group();
  scene.add(group);
  const count=config.particles ?? ({blood:55,bacteria:52,virus:40}[type]);
  const extent=config.size*.37;
  const particles=Array.from({length:count},(_,i)=>{
    const object=type==='blood'?(i%22===0?whiteCell():redCell()):type==='virus'?virus():bacterium(type,i);
    const angle=random()*Math.PI*2;
    const radius=Math.sqrt(random())*extent;
    group.add(object);
    return {object,x:Math.cos(angle)*radius,y:Math.sin(angle)*radius,z:random()*config.span,
      rate:.72+random()*.6,phase:random()*Math.PI*2};
  });
  // A nearby specimen always provides a readable scale even before the first drift cycle.
  Object.assign(particles[1],{x:-config.size*.14,y:config.size*.018,z:config.span*.48,phase:.65});
  function animate(time) {
    for (const {object,x,y,z,rate,phase} of particles) {
      const downstream=THREE.MathUtils.euclideanModulo(z-time*config.flow*rate,config.span)-config.span*.5;
      const drift=config.size*.018;
      object.position.set(x+drift*Math.sin(time*.61+phase),y+drift*Math.cos(time*.46+phase),downstream);
      object.rotation.set(.5*Math.sin(phase+time*.39*rate),phase+time*.31*rate,.23*Math.cos(phase+time*.43));
    }
  }
  return {objects:group,animate};
}

export function createMicroscope(type, ship, cabin, profile) {
  const config=palette[type];
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(config.color);
  scene.fog=new THREE.FogExp2(config.color,type==='cell'?.033:1/(config.size*2.2));
  const environment = new THREE.Group();
  scene.add(environment);
  const inBacterium = type === 'bacterial';
  const swimming = type === 'cell' || inBacterium;
  const fieldView=type==='cell'?chamber(environment):inBacterium?createBacterialInterior(environment, profile):field(environment,type,config);
  const lens = type === 'cell' || inBacterium ? createMatterLens(scene, environment, ship, cabin, inBacterium ? .047 : 1) : null;
  if (lens) lens.addGeneticFocus(inBacterium ? fieldView.dna : fieldView.nucleus, inBacterium ? 'Nucleoid DNA' : 'Nuclear DNA', !inBacterium);
  const key=new THREE.DirectionalLight(0xffddd1,2.55);
  key.position.set(-1,2,3);
  const rim=new THREE.DirectionalLight(0x89d9fa,1.65);
  rim.position.set(1,-.3,-2);
  const beam=new THREE.PointLight(type==='blood'?0xff938b:0xb4f4f6,config.size**2*.48,config.size*3,2);
  scene.add(key,rim,new THREE.AmbientLight(0x9ea9dc,1.1),beam);
  const position=type==='cell'?V(0,1.4,8):inBacterium?V(0,.10,fieldView.spherical?.31:.48):V(0,0,config.distance*.78);
  const direction=V(0,0,-1), up=V(), side=V(), aim=V(), candidate=V();
  const attitude=new THREE.Matrix4();
  const velocity=V(), desiredVelocity=V();
  const specimenPoint = V(), standOff = V();
  let yaw=0,pitch=0,speed=0,clock=0;
  let inspection;

  function cancelInspection() { inspection = undefined; }
  function approachSpecimen(object, hit) {
    const surface = object.worldToLocal(hit.clone());
    inspection = { object, surface, dwell: 0, title: object.userData.specimen.title,
      distance: Math.max(config.scale * 4.5, config.distance * .39), lastPoint: hit.clone() };
  }

  function inspectionVelocity(dt) {
    if (!inspection) return false;
    const { object, surface, distance, lastPoint } = inspection;
    object.localToWorld(specimenPoint.copy(surface));
    if (lastPoint.distanceTo(specimenPoint) > config.size * .5) {
      cancelInspection();
      return false;
    }
    lastPoint.copy(specimenPoint);
    aim.subVectors(specimenPoint, position);
    const separation = aim.length();
    const requestedYaw = Math.atan2(aim.x, -aim.z);
    const yawError = THREE.MathUtils.euclideanModulo(requestedYaw - yaw + Math.PI, Math.PI * 2) - Math.PI;
    yaw = THREE.MathUtils.damp(yaw, yaw + yawError, 4.5, dt);
    pitch = THREE.MathUtils.damp(pitch, THREE.MathUtils.clamp(
      Math.atan2(aim.y, Math.hypot(aim.x, aim.z)), -1.22, 1.22), 4.5, dt);
    standOff.copy(specimenPoint).addScaledVector(aim.normalize(), -distance);
    desiredVelocity.subVectors(standOff, position).multiplyScalar(1.9).clampLength(0, config.size * .23);
    if (Math.abs(separation - distance) < config.scale * .72) inspection.dwell += dt;
    else inspection.dwell = 0;
    if (inspection.dwell >= 2.6) cancelInspection();
    return true;
  }

  function advance(dt, power, turn, climb) {
    clock+=dt;
    if (power || turn || climb) cancelInspection();
    const approaching = inspectionVelocity(dt);
    if (!approaching) {
      yaw+=turn*dt*1.25;
      pitch=swimming ? THREE.MathUtils.damp(pitch, 0, 6, dt) :
        THREE.MathUtils.clamp(pitch+climb*dt*.95,-1.36,1.36);
    }
    direction.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
    if (!approaching) {
      const thrust = power * config.size * (swimming ? .15 : .23);
      desiredVelocity.copy(direction).multiplyScalar(thrust);
      if (swimming) desiredVelocity.y = climb * config.size * .11;
    }
    velocity.lerp(desiredVelocity, swimming || approaching ? 1 - Math.exp(-5 * dt) : 1);
    candidate.copy(position).addScaledVector(velocity, dt);
    if (type==='cell') {
      if (candidate.length()>config.limit) candidate.setLength(config.limit);
      const nucleus=fieldView.nucleus.position;
      const fromNucleus=aim.subVectors(candidate,nucleus);
      if (fromNucleus.length()<4.1) candidate.copy(nucleus).add(fromNucleus.setLength(4.1));
    } else if (inBacterium) {
      const corridor = fieldView.spherical ? 0 : .42;
      aim.copy(candidate);
      aim.z -= THREE.MathUtils.clamp(aim.z, -corridor, corridor);
      if (aim.length() > config.limit) candidate.addScaledVector(aim, config.limit / aim.length() - 1);
    } else {
      candidate.x=THREE.MathUtils.clamp(candidate.x,-config.limit,config.limit);
      candidate.y=THREE.MathUtils.clamp(candidate.y,-config.limit,config.limit);
      candidate.z=THREE.MathUtils.clamp(candidate.z,-config.span*.34,config.span*.34);
    }
    if (dt > 0) {
      velocity.subVectors(candidate, position).multiplyScalar(1 / dt);
      speed = velocity.length();
    }
    position.copy(candidate);
  }

  function show(camera, view, look) {
    if (ship.parent!==scene) scene.add(ship,cabin);
    fieldView.animate(clock);
    side.crossVectors(direction,axisY).normalize();
    up.crossVectors(side,direction).normalize();
    ship.scale.set(config.scale*hullLengthScale,config.scale,config.scale);
    ship.position.copy(position);
    ship.quaternion.setFromRotationMatrix(attitude.makeBasis(direction,up,side));
    ship.visible=view==='follow';
    cabin.visible=!ship.visible;
    cabin.position.copy(position);
    cabin.quaternion.copy(ship.quaternion);
    cabin.scale.copy(ship.scale);
    beam.position.copy(position).addScaledVector(direction, config.distance * (inspection ? .42 : .6))
      .addScaledVector(up, config.distance * (inspection ? .06 : .3));
    beam.intensity = config.size ** 2 * (inspection ? .72 : .48);
    if (ship.visible) {
      const chase=type==='cell'?2.1:config.distance*.65;
      camera.position.copy(position).addScaledVector(direction,-chase).addScaledVector(up,chase*.37);
      if (type==='cell' && camera.position.length()>11.55) camera.position.setLength(11.55);
      aim.copy(position).addScaledVector(direction,chase*.6);
      if (inspection) {
        camera.position.addScaledVector(side, -chase * .46);
        aim.lerp(specimenPoint, .53);
      }
      camera.up.copy(up);
    } else {
      setWindowCamera(camera,cabin,view,aim);
    }
    aim.addScaledVector(side,look.x*config.scale*3).addScaledVector(up,look.y*config.scale*3);
    camera.lookAt(aim);
  }

  function pick(ray) {
    const hit=ray.intersectObject(fieldView.objects,true)[0];
    for (let item=hit?.object;item;item=item.parent)
      if (item.userData.specimen) return {
        detail: item.userData.specimen, point: hit.point,
        approach: () => approachSpecimen(item, hit.point)
      };
    return null;
  }

  function snapshot() {
    return {clock,yaw,pitch,position:position.toArray(),speed};
  }

  function restore(state) {
    cancelInspection();
    clock=state.clock;
    yaw=state.yaw;
    pitch=state.pitch;
    speed=state.speed;
    position.fromArray(state.position);
    velocity.set(0, 0, 0);
    direction.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
  }

  const bacteria = new Map();
  for (const object of fieldView.objects.children) {
    const profile = object.userData.specimen?.bacterium;
    if (profile && !bacteria.has(profile)) bacteria.set(profile, object);
  }
  return {scene,advance,show,pick,snapshot,restore,lens,bacteria,swimming,cancelInspection,
    get inspecting() { return Boolean(inspection); },
    get mapPosition() { return { x: position.x / config.limit, y: -position.z / (config.span ? config.span * .34 : config.limit) }; },
    get title(){return inBacterium ? 'Inside ' + fieldView.title : config.title;},
    get readout(){
      if (inspection) return (inspection.dwell ? 'Inspecting ' : 'Approaching ') + inspection.title;
      if (swimming) {
        const depth = (inBacterium ? .45 : 12) - position.y;
        return speed.toFixed(2) + ' µm/s · depth ' + depth.toFixed(inBacterium ? 2 : 1) + ' µm';
      }
      return type==='virus'?Math.round(speed*100)+' nm/s':speed.toFixed(1)+' µm/s';
    }
  };
}
