import * as THREE from '../vendor/three.module.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const opening = { left: -.88, right: -.20, port: -.86, inboard: -.44, top: -.04 };
const sillHeight = -.511;
const footprint = [
  p => p.x - opening.left, p => opening.right - p.x,
  p => p.z - opening.port, p => opening.inboard - p.z,
];
const undersideCut = [...footprint,p=>opening.top-p.y];

function appendTriangles(polygon, positions, normals) {
  for (let i = 1; i + 1 < polygon.length; i++) {
    for (const vertex of [polygon[0], polygon[i], polygon[i + 1]]) {
      positions.push(vertex.point.x, vertex.point.y, vertex.point.z);
      normals.push(vertex.normal.x, vertex.normal.y, vertex.normal.z);
    }
  }
}

function geometryFrom(positions, normals) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

// Cut the opening from the actual shell triangles. Retain the clipped surface as the door skin.
export function cutBoardingOpening(mesh, { deck = false } = {}) {
  mesh.updateMatrix();
  const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrix);
  const { position, normal } = mesh.geometry.attributes;
  const index = mesh.geometry.index;
  const frame = { points: [], normals: [] }, door = { points: [], normals: [] };
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    let inside = [0, 1, 2].map(offset => {
      const vertex = index ? index.getX(i + offset) : i + offset;
      return {
        point: new THREE.Vector3().fromBufferAttribute(position, vertex).applyMatrix4(mesh.matrix),
        normal: new THREE.Vector3().fromBufferAttribute(normal, vertex).applyNormalMatrix(normalMatrix)
      };
    });
    for (const distance of (deck?footprint:undersideCut)) {
      if (!inside.length) break;
      const keep = [], reject = [];
      let a = inside.at(-1), da = distance(a.point);
      for (const b of inside) {
        const db = distance(b.point);
        if ((da >= 0) !== (db >= 0)) {
          const fraction = da / (da - db);
          const edge = { point: a.point.clone().lerp(b.point, fraction), normal: a.normal.clone().lerp(b.normal, fraction).normalize() };
          keep.push(edge);
          reject.push(edge);
        }
        (db >= 0 ? keep : reject).push(b);
        a = b;
        da = db;
      }
      appendTriangles(reject, frame.points, frame.normals);
      inside = keep;
    }
    appendTriangles(inside, door.points, door.normals);
  }
  if (!door.points.length) return null;
  mesh.geometry = geometryFrom(frame.points, frame.normals);
  mesh.position.set(0, 0, 0);
  mesh.rotation.set(0, 0, 0);
  mesh.scale.set(1, 1, 1);
  mesh.updateMatrix();
  return geometryFrom(door.points, door.normals);
}

export function buildSaucerBoarding(paint, aluminum, trim, gasket, clearance, animate) {
  const assembly = new THREE.Group();
  const hinge = new THREE.Group();
  hinge.name = 'Underside port airstair hinge';
  const sill = new THREE.Vector3((opening.right + opening.left) / 2, sillHeight, opening.port);
  hinge.position.copy(sill);
  assembly.add(hinge);

  const stairs = new THREE.Group();
  stairs.name = 'Rear-left boarding stairs';
  hinge.add(stairs);
  const fold = new THREE.Group();
  stairs.add(fold);
  const toe = new THREE.Vector3(sill.x, -clearance, -2.34);
  const panel = new THREE.Vector3(0, -.13, opening.inboard - opening.port);
  const panelLength = panel.length();
  const panelAngle = Math.atan2(panel.z, panel.y);
  const extensionLength = 1.10;
  const stairWidth = .62;
  const door = new THREE.Group();
  door.name = 'Folding ventral hatch panel';
  hinge.add(door);
  const deckMaterial = new THREE.MeshStandardMaterial({ color: 0x879aa7, metalness: .28, roughness: .55,
    emissive: 0x43596a, emissiveIntensity: .30 });
  const lightMaterial = new THREE.MeshBasicMaterial({ color: 0xffd4a1 });

  function box(parent, material, size, position) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...position);
    parent.add(mesh);
    return mesh;
  }

  // This inner deck is bolted to the painted outer skin and rotates with it.
  box(stairs, deckMaterial, [stairWidth,.045,panelLength], [0,panel.y/2+.058,panel.z/2])
    .rotation.x = panelAngle - Math.PI / 2;
  fold.position.copy(panel);
  const extensionEnd = panel.clone().normalize().multiplyScalar(extensionLength);
  box(fold, paint, [stairWidth,.077,extensionLength], [0,extensionEnd.y/2,extensionEnd.z/2+.040])
    .rotation.x = panelAngle - Math.PI / 2;

  function steps(parent, length, count) {
    const direction = panel.clone().normalize();
    return Array.from({ length: count }, (_, i) => {
      const fraction = (i + .56) / count;
      const y = direction.y * fraction * length, z = direction.z * fraction * length;
      const tread = new THREE.Group();
      tread.position.set(0,y,z+.055);
      parent.add(tread);
      box(tread,aluminum,[stairWidth-.032,.052,.19],[0,0,0]);
      box(tread,gasket,[stairWidth-.075,.008,.075],[0,.03,0]);
      for (const side of [-1,1]) box(tread,lightMaterial,[.018,.016,.075],[side*(stairWidth/2-.034),.028,0]);
      return tread;
    });
  }

  const upperSteps = steps(stairs,panelLength,3);
  const lowerSteps = steps(fold,extensionLength,4);
  const jambs = new THREE.Group();
  jambs.name = 'Illuminated ventral hatch and access ladder';
  assembly.add(jambs);
  for (const x of [opening.left+.008,opening.right-.008]) {
    const points = [[x,sillHeight+.012,opening.port],[x,-.595,opening.inboard]];
    for (let i=1;i<points.length;i++) {
      const a=new THREE.Vector3(...points[i-1]), b=new THREE.Vector3(...points[i]);
      const light = new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,a.distanceTo(b),10),lightMaterial);
      light.position.addVectors(a,b).multiplyScalar(.5);
      light.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),b.sub(a).normalize());
      jambs.add(light);
    }
  }
  box(jambs,trim,[.66,.043,.052],[sill.x,sill.y+.017,sill.z+.035]);
  const ladderZ = opening.inboard - .024;
  const ladderBottom = -.51;
  const ladderTop = .305;
  for (const side of [-1, 1]) {
    box(jambs, aluminum, [.025, ladderTop-ladderBottom, .036],
      [sill.x + side*.225, (ladderTop+ladderBottom)/2, ladderZ]);
  }
  for (let rung = 0; rung < 6; rung++) {
    box(jambs, deckMaterial, [.47, .026, .078], [sill.x, lerp(ladderBottom, ladderTop, rung/5), ladderZ - .028]);
  }
  const doorwayLight = new THREE.PointLight(0xffddac,17,13,2);
  doorwayLight.position.set(sill.x,-.46,-.44);
  jambs.add(doorwayLight);

  let seal;
  let amount = animate ? 0 : 1;
  let requested = true;
  function update(dt, ground = () => -clearance) {
    amount = clamp(amount + (requested ? dt : -dt) / 1.30,0,1);
    const release = smoothstep(amount,0,.48);
    const extend = smoothstep(amount,.48,1);
    const fullLength = panelLength + extensionLength;
    const y = clamp(ground(toe.x,toe.z) + .065, sill.y-fullLength+.08,sill.y-.15);
    const rise = y-sill.y;
    const run = -Math.sqrt(fullLength ** 2 - rise ** 2);
    const dropAngle = THREE.MathUtils.euclideanModulo(Math.atan2(run,rise)-panelAngle,Math.PI*2);
    hinge.rotation.x = dropAngle * release;
    stairs.scale.set(1,extend,extend);
    toe.set(sill.x,y,sill.z+run);
    stairs.visible = extend>.001;
    jambs.visible = amount > .06;
    if (seal) seal.visible = amount > .04;
    for (const step of upperSteps) step.rotation.x = -hinge.rotation.x;
    for (const step of lowerSteps) step.rotation.x = -hinge.rotation.x;
  }

  function fitDoor(mesh) {
    const skin = cutBoardingOpening(mesh);
    if (!skin) return;
    const boundary = new THREE.EdgesGeometry(skin,180);
    boundary.translate(0,-.006,0);
    seal = new THREE.LineSegments(boundary,new THREE.LineBasicMaterial({color:gasket.color}));
    seal.visible = amount > .04;
    seal.name = 'Ventral hatch perimeter seal';
    seal.raycast = () => {};
    assembly.add(seal);
    skin.translate(-sill.x,-sill.y,-sill.z);
    const shell = new THREE.Mesh(skin,paint);
    shell.name = 'Curved underside boarding hatch';
    door.add(shell);
  }

  function setDeployed(open) {
    requested = open;
    if (!animate) update(Infinity);
  }

  function contains(object) {
    for (let part = object; part; part = part.parent) if (part === hinge || part === jambs) return true;
    return false;
  }

  update(0);
  return { assembly, stairs, sill, toe, update, setDeployed, fitDoor, contains };
}
