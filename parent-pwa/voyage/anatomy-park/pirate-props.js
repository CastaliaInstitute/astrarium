import * as THREE from '../../vendor/three.module.js';

export const box = new THREE.BoxGeometry();
export const orb = new THREE.SphereGeometry(1, 20, 14);
export const rockShape = new THREE.DodecahedronGeometry(1, 1);
export const timber = new THREE.MeshStandardMaterial({ color: 0x704024, roughness: .88 });
export const darkTimber = new THREE.MeshStandardMaterial({ color: 0x392216, roughness: .86 });
export const brass = new THREE.MeshStandardMaterial({ color: 0xbb8a43, roughness: .37, metalness: .49 });
export const iron = new THREE.MeshStandardMaterial({ color: 0x25272b, roughness: .49, metalness: .62 });
export const hemp = new THREE.MeshStandardMaterial({ color: 0x8f6845, roughness: .95 });
export const bone = new THREE.MeshStandardMaterial({ color: 0xcbb7a0, roughness: .74 });
export const rock = new THREE.MeshStandardMaterial({ color: 0x5e4740, roughness: .89, flatShading: true });
const glass = new THREE.MeshStandardMaterial({ color: 0xffb85c, emissive: 0xff8233, emissiveIntensity: 2.55 });
const barrelShape = new THREE.LatheGeometry(
  [[.34,0],[.375,.075],[.405,.22],[.415,.4],[.403,.65],[.375,.78],[.34,.82]]
    .map(([r,y])=>new THREE.Vector2(r,y)), 12
);
const hoop = new THREE.CylinderGeometry(.416,.416,.065,12,1,true);
const rigging = new THREE.CylinderGeometry(1,1,1,7);
const up = new THREE.Vector3(0,1,0);

export function part(parent, geometry, material, x=0,y=0,z=0, sx=1,sy=1,sz=1) {
  const object = new THREE.Mesh(geometry,material);
  object.position.set(x,y,z);
  object.scale.set(sx,sy,sz);
  parent.add(object);
  return object;
}

export function beam(parent, material, from, to, thickness) {
  const a=new THREE.Vector3(...from), b=new THREE.Vector3(...to), direction=b.clone().sub(a);
  const mid=a.lerp(b,.5);
  const mesh=part(parent,rigging,material,mid.x,mid.y,mid.z,thickness,direction.length(),thickness);
  mesh.quaternion.setFromUnitVectors(up,direction.normalize());
  return mesh;
}

export function barrel(parent,x,y,z,scale=1) {
  const group=new THREE.Group();
  group.position.set(x,y,z);
  group.scale.setScalar(scale);
  parent.add(group);
  part(group,barrelShape,timber);
  for(const level of [.13,.68])part(group,hoop,iron,0,level,0);
  part(group, new THREE.CylinderGeometry(.34,.34,.035,12),darkTimber,0,.814,0);
  return group;
}

export function lantern(parent,x,y,z,size=1) {
  const group = new THREE.Group();
  group.position.set(x,y,z);
  group.scale.setScalar(size);
  parent.add(group);
  const bottom = new THREE.CylinderGeometry(.23,.26,.105,8);
  const top = new THREE.ConeGeometry(.28,.25,8);
  part(group,bottom,iron,0,-.24,0);
  part(group,new THREE.CylinderGeometry(.155,.185,.42,8),glass);
  for(let i=0;i<4;i++){
    const a=(i+.5)*Math.PI/2;
    part(group,box,iron,Math.cos(a)*.19,0,Math.sin(a)*.19,.038,.48,.038);
  }
  part(group,top,iron,0,.31,0);
  return group;
}

function signTexture(lines, main) {
  const canvas=document.createElement('canvas');
  canvas.width=1024;
  canvas.height=main?390:230;
  const ink=canvas.getContext('2d');
  const g=ink.createLinearGradient(0,0,0,canvas.height);
  g.addColorStop(0,main?'#51704a':'#6a3b22');
  g.addColorStop(.45,main?'#344b2b':'#351f17');
  g.addColorStop(1,main?'#1c2c1a':'#2d1b13');
  ink.fillStyle=g;
  ink.fillRect(0,0,canvas.width,canvas.height);
  for(let y=5;y<canvas.height;y+=8) {
    ink.strokeStyle=y%5===0?'#170e0e50':'#d8b0751e';
    ink.beginPath();
    ink.moveTo(0,y);
    ink.bezierCurveTo(304,y+7,780,y-9,1024,y+3);
    ink.stroke();
  }
  ink.strokeStyle=main?'#cba45b':'#bc8943';
  for(const [pad,size] of [[21,9],[33,3]]) {
    ink.lineWidth=size;
    ink.strokeRect(pad,pad,canvas.width-pad*2,canvas.height-pad*2);
  }
  ink.textAlign='center';
  ink.textBaseline='middle';
  for(const [i,label] of lines.entries()) {
    ink.font=main?'900 119px Georgia':'700 94px Georgia';
    ink.strokeStyle='#22170c';
    ink.lineWidth=main?10:7;
    const y=(i+.5)*canvas.height/lines.length;
    ink.strokeText(label,512,y,890);
    ink.fillStyle='#f4da9b';
    ink.fillText(label,512,y,890);
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}

export function plaque(parent, lines, x,y,z,width,height, main=false) {
  const group=new THREE.Group();
  parent.add(group);
  group.position.set(x,y,z);
  part(group,box,darkTimber,0,0,0,width,height,.29);
  const map=signTexture(lines,main);
  part(group,new THREE.PlaneGeometry(width*.995,height*.988),new THREE.MeshStandardMaterial({
    map,roughness:.74,emissive:0x754218,emissiveMap:map,emissiveIntensity:.32
  }),0,0,.147);
  for(const side of [-1,1]) {
    part(group,new THREE.CylinderGeometry(.12,.135,height*1.09,12),brass,side*width*.50,0,.13);
    for(const hy of [-.38,.38])part(group,orb,brass,side*width*.45,height*hy,.155,.069,.069,.041);
  }
  return group;
}

export function skull(parent,x,y,z,size) {
  const group=new THREE.Group();
  parent.add(group);
  group.position.set(x,y,z);
  group.scale.setScalar(size);
  part(group,orb,bone,0,.34,0,.60,.62,.49);
  part(group,orb,bone,0,-.09,.17,.40,.27,.28);
  part(group,box,bone,0,-.31,.23,.46,.17,.26);
  for(const side of [-1,1])part(group,orb,iron,side*.248,.27,.409,.19,.21,.085);
  part(group,orb,iron,0,.024,.45,.101,.126,.061);
  for(let i=-2;i<=2;i++)part(group,box,bone,i*.077,-.222,.372,.056,.172,.099);
  return group;
}

export function marquee(parent,x,y,z,scale=1) {
  const group=new THREE.Group();
  parent.add(group);
  group.position.set(x,y,z);
  group.scale.setScalar(scale);
  const sign=plaque(group,['PIRATES OF THE','PANCREAS'],0,0,0,8.8,2.9,true);
  for(const side of [-1,1]) {
    part(group,box,timber,side*4.57,-.18,-.09,.29,3.37,.35);
    lantern(group,side*5.0,-.29,.37,1.1);
  }
  skull(group,0,1.80,.25,.91);
  for(const side of [-1,1]) beam(group,bone,[-.68,1.54-side*.26,.14],[.68,1.54+side*.26,.14],.085);
  return sign;
}
