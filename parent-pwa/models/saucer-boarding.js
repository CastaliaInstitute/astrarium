import * as THREE from '../vendor/three.module.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const up = new THREE.Vector3(0,1,0);

export function buildSaucerBoarding(hullMaterial, aluminum, trim, gasket, wheelClearance, animate) {
  const underside = new THREE.Group();
  const stairs = new THREE.Group();
  stairs.name = 'Rear-left boarding stairs';
  const sill = new THREE.Vector3(-.53,-.64,-.51);
  const toe = new THREE.Vector3(sill.x,-wheelClearance,-1.62);

  // A patch of the curved belly is the hatch. The same vertices seal the opening when stowed.
  const columns = 96, rows = 72;
  const skin = new THREE.SphereGeometry(1,columns,rows).scale(2.03,.56,1.20).translate(.16,-.17,0);
  const frame = [], panel = [];
  const source = skin.index.array;
  const vertices = skin.attributes.position;
  for (let i=0; i<source.length; i+=3) {
    const a=source[i], b=source[i+1], c=source[i+2];
    // The cabin floor covers this upper cap. Keep the belly out of the cockpit aisle.
    if (Math.max(vertices.getY(a),vertices.getY(b),vertices.getY(c)) > .29) continue;
    const row = Math.floor(Math.min(a,b,c)/(columns+1));
    const column = Math.min(a%(columns+1),b%(columns+1),c%(columns+1));
    const destination = row >= 57 && row < 64 && column >= 80 && column < 87 ? panel : frame;
    destination.push(a,b,c);
  }
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-.48,-.65,-.185);
  const movingSkin = skin.clone().setIndex(panel).translate(-doorPivot.position.x,-doorPivot.position.y,-doorPivot.position.z);
  skin.setIndex(frame);
  const fixedHull = new THREE.Mesh(skin,hullMaterial);
  fixedHull.name = 'Lower hull with port access opening';
  const hatch = new THREE.Mesh(movingSkin,hullMaterial);
  hatch.name = 'Curved underside boarding hatch';
  doorPivot.add(hatch);
  underside.add(fixedHull,doorPivot,stairs);

  const stepMaterial = new THREE.MeshStandardMaterial({
    color:0xb2b9be, roughness:.61, metalness:.36, emissive:0x425566, emissiveIntensity:.21
  });
  const lampMaterial = new THREE.MeshBasicMaterial({ color:0xffd298 });
  const barGeometry = new THREE.CylinderGeometry(1,1,1,10);
  const start = new THREE.Vector3(), end = new THREE.Vector3(), axis = new THREE.Vector3();

  function part(parent, geometry, material) {
    const mesh = new THREE.Mesh(geometry,material);
    parent.add(mesh);
    return mesh;
  }

  function box(parent,material,x,y,z) {
    return part(parent,new THREE.BoxGeometry(x,y,z),material);
  }

  function barBetween(mesh,x,y,z,xx,yy,zz,radius) {
    start.set(x,y,z);
    end.set(xx,yy,zz);
    axis.subVectors(end,start);
    mesh.position.addVectors(start,end).multiplyScalar(.5);
    mesh.scale.set(radius,Math.max(.001,axis.length()),radius);
    mesh.quaternion.setFromUnitVectors(up,axis.normalize());
  }

  const recess = new THREE.Group();
  recess.name = 'Recessed boarding well';
  const ceiling = box(recess,gasket,.58,.04,.55);
  ceiling.position.set(sill.x,-.54,-.39);
  for (const edge of [-1,1]) {
    const light = box(recess,lampMaterial,.035,.028,.37);
    light.position.set(sill.x+edge*.145,-.567,-.40);
  }
  underside.add(recess);

  const treads = Array.from({length:6}, () => {
    const tread = box(stairs,stepMaterial,.47,.048,.19);
    const grip = box(stairs,gasket,.42,.009,.074);
    return {tread,grip};
  });
  const rails = [-1,1].map(side => ({
    x:sill.x+side*.223,
    stringer:part(stairs,barGeometry,trim),
    post:part(stairs,barGeometry,aluminum),
    footPost:part(stairs,barGeometry,aluminum),
    handrail:part(stairs,barGeometry,aluminum)
  }));
  const landing = box(stairs,stepMaterial,.46,.053,.24);
  landing.position.set(sill.x,sill.y-.015,sill.z+.028);

  let extension = animate ? 0 : 1;
  let requested = true;
  function update(dt, ground = () => -wheelClearance) {
    extension = clamp(extension + (requested ? dt : -dt) / 1.15,0,1);
    const opening = smoothstep(extension,0,.43);
    const travel = smoothstep(extension,.26,1);
    const reachedGround = clamp(ground(toe.x,toe.z)+.048,-1.42,sill.y-.085);
    toe.y = lerp(sill.y-.085,reachedGround,travel);

    doorPivot.rotation.x = -1.47*opening;
    recess.visible = opening>.08;
    stairs.visible = travel>.007;
    if (!stairs.visible) return;
    const footZ = lerp(sill.z-.13,toe.z,travel);
    for (const [index,{tread,grip}] of treads.entries()) {
      const fraction = (index+1)/treads.length;
      tread.position.set(sill.x,lerp(sill.y,toe.y,fraction),lerp(sill.z,footZ,fraction));
      grip.position.copy(tread.position);
      grip.position.y += .027;
    }

    const railHeight = .28*smoothstep(travel,.27,.93);
    const topY=sill.y+.027, topZ=sill.z-.12;
    const footY=toe.y+.024, postZ=footZ+.065;
    for (const {x,stringer,post,footPost,handrail} of rails) {
      barBetween(stringer,x,topY-.06,topZ,x,footY-.043,postZ,.032);
      barBetween(post,x,topY,topZ,x,topY+railHeight,topZ,.018);
      barBetween(footPost,x,footY,postZ,x,footY+railHeight,postZ,.018);
      barBetween(handrail,x,topY+railHeight,topZ,x,footY+railHeight,postZ,.025);
    }
  }

  function setDeployed(open) {
    requested = open;
    if (!animate) update(Infinity);
  }
  update(0);
  return { underside, stairs, sill, toe, update, setDeployed };
}
