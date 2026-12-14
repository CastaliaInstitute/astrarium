import * as THREE from '../../vendor/three.module.js';
import { beam, bone, box, brass, darkTimber, iron, orb, part, skull } from './pirate-props.js';

const clamp = THREE.MathUtils.clamp;

export function createIsletShow(dock, stop) {
  const insulin = stop.hormone === 'Insulin';
  const glow = insulin ? 0x65ffe1 : 0xffb563;
  const pigment = insulin ? 0x277f89 : 0xa25244;
  const cells = new THREE.MeshStandardMaterial({ color: pigment, emissive: glow, emissiveIntensity: .22, roughness: .61 });
  const vessel = new THREE.MeshStandardMaterial({ color: 0xa34658, emissive: 0x601f37, emissiveIntensity: .37, roughness: .5 });
  const hormone = new THREE.MeshBasicMaterial({ color: glow });
  const coat = new THREE.MeshStandardMaterial({ color: pigment, roughness: .95 });
  const ring = new THREE.TorusGeometry(.43,.065,8,24);

  const stage = new THREE.Group();
  dock.add(stage);
  stage.position.set(-stop.shore*1.20,.17,.67);
  stage.rotation.y = -stop.shore*.45;
  stage.scale.x = stop.shore;
  part(stage,box,darkTimber,0,.12,0,5.6,.26,3.7);
  part(stage,box,iron,0,.23,0,5.3,.14,3.4);
  const figure = new THREE.Group();
  stage.add(figure);
  figure.position.set(-1.44,.33,-.6);
  figure.scale.setScalar(1.56);
  for (const side of [-1,1]) {
    beam(figure,iron,[side*.21,.09,.05],[side*.15,.92,0],.1);
    part(figure,box,darkTimber,side*.23,.08,.13,.25,.16,.47);
  }
  const torso = new THREE.Group();
  torso.position.y = .90;
  figure.add(torso);
  part(torso,orb,coat,0,.39,0,.43,.56,.24);
  part(torso,box,darkTimber,0,.13,.09,.68,.14,.39);
  part(torso,box,brass,0,.14,.30,.21,.16,.05);
  for (let i = 0; i < 3; i++) part(torso,orb,brass,0,.36+i*.15,.226,.055,.055,.035);
  const head = new THREE.Group();
  head.position.set(0,1.02,0);
  torso.add(head);
  skull(head,0,.10,0,.44);
  part(head,orb,darkTimber,0,.37,0,.56,.21,.36);
  part(head,orb,coat,0,.46,-.05,.39,.27,.26);
  part(head,orb,brass,0,.39,.28,.10,.073,.028);
  const arms = [-1,1].map(side => {
    const shoulder = new THREE.Group(), elbow = new THREE.Group();
    shoulder.position.set(side*.37,.69,0);
    torso.add(shoulder);
    part(shoulder,orb,coat,0,-.12,0,.17,.33,.16);
    beam(shoulder,bone,[0,-.15,0],[0,-.49,0],.065);
    elbow.position.y = -.49;
    shoulder.add(elbow);
    part(elbow,orb,brass,0,0,0,.085,.085,.085);
    beam(elbow,bone,[0,0,0],[0,-.39,0],.058);
    part(elbow,orb,bone,0,-.40,0,.13,.12,.09);
    return {shoulder, elbow, side};
  });

  const display = new THREE.Group();
  stage.add(display);
  display.position.set(1.04,.58,.25);
  part(display,orb,vessel,0,.61,0,1.47,.57,.95);
  for (let i = 0; i < 25; i++) {
    const angle = i*2.39996, radius = .255*Math.sqrt(i);
    const cell = part(display,orb,cells,Math.cos(angle)*radius,.90+.26*Math.cos(i),Math.sin(angle)*radius*.69,.22,.25,.22);
    part(cell,orb,hormone,0,.31,.33,.22,.17,.22);
  }

  const route = new THREE.CatmullRomCurve3(
    [[.02,.94,.52],[.57,.70,1.04],[1.28,.49,1.13],[1.66,.33,.72],[2.19,.29,.17]]
      .map(point => new THREE.Vector3(...point))
  );
  part(display,new THREE.TubeGeometry(route,25,.164,8),vessel);
  const lights = Array.from({length:7},() => part(display,orb,hormone,0,0,0,.11,.11,.11));
  const valve = new THREE.Group();
  display.add(valve);
  valve.position.set(-.98,.86,.70);
  part(valve,ring,brass);
  for (let i = 0; i < 5; i++) {
    const a = i*Math.PI*2/5;
    beam(valve,iron,[0,0,0],[.41*Math.cos(a),.41*Math.sin(a),0],.038);
  }
  part(valve,orb,brass,0,0,0,.12,.12,.095);

  return (time, distance) => {
    const cue = clamp((distance - stop.distance + 19) / 22,0,1.25);
    const lift = THREE.MathUtils.smoothstep(cue,.08,.35)*(1-THREE.MathUtils.smoothstep(cue,.85,1.22));
    const motion = Math.sin(time*3.3);
    torso.rotation.y = -.08 + lift*(.22+.12*Math.sin(time*1.8));
    head.rotation.y = -.18 - lift*.32;
    head.rotation.x = .06 + lift*.20*motion;
    for (const {shoulder,elbow,side} of arms) {
      shoulder.rotation.z = side*(.20+lift*(side===1 ? .93 : .46));
      shoulder.rotation.x = -.09 - lift*(.28+.21*motion);
      elbow.rotation.x = -.36-lift*(.83+.44*Math.cos(time*3.3+side));
    }
    valve.rotation.z = -cue*6.6;
    cells.emissiveIntensity = .11+lift*(.35+.20*motion);
    for (let i=0; i<lights.length; i++) {
      const dot = lights[i];
      const u = (cue - .18)*2.7 - i*.085;
      dot.visible = u > 0 && u < 1;
      if (!dot.visible) continue;
      route.getPoint(u,dot.position);
      dot.position.y += .158;
    }
  };
}
