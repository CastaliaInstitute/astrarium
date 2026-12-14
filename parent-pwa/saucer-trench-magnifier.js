import * as THREE from './vendor/three.module.js';

const { smoothstep } = THREE.MathUtils;
const point = () => new THREE.Vector3();
const axis = new THREE.Vector3(0, 1, 0);

export function createTrenchMagnifier(scene, ship) {
  const hardware = new THREE.Group();
  hardware.name = 'Retractable seafloor magnifier';
  hardware.visible = false;
  scene.add(hardware);

  const blue = new THREE.MeshStandardMaterial({color:0x337ed0, metalness:.27, roughness:.33,
    emissive:0x194987, emissiveIntensity:.65});
  const yellow = new THREE.MeshStandardMaterial({color:0xffd94c, metalness:.19, roughness:.34,
    emissive:0x8d6514, emissiveIntensity:.62});
  const green = new THREE.MeshStandardMaterial({color:0x4bc95d, metalness:.20, roughness:.34,
    emissive:0x185e26, emissiveIntensity:.64});
  const lime = new THREE.MeshStandardMaterial({color:0x9ee95e, metalness:.13, roughness:.31,
    emissive:0x4d911d, emissiveIntensity:.35});
  const dark = new THREE.MeshStandardMaterial({color:0x18383a, roughness:.68});
  const glassTint = new THREE.MeshBasicMaterial({color:0x6ef1d3, opacity:.27, transparent:true,
    depthWrite:false, side:THREE.DoubleSide});
  const jointGeometry = new THREE.SphereGeometry(1, 20, 12);

  function mesh(parent, geometry, material) {
    const part = new THREE.Mesh(geometry, material);
    parent.add(part);
    return part;
  }

  function joint(radius) {
    const part = mesh(hardware,jointGeometry,yellow);
    part.scale.setScalar(radius);
    return part;
  }

  function rod(top, bottom) {
    return mesh(hardware,new THREE.CylinderGeometry(top,bottom,1,16),blue);
  }

  function profile(points) {
    return new THREE.LatheGeometry(points.map(([r,z]) => new THREE.Vector2(r,z)),40).rotateX(Math.PI/2);
  }

  const base = joint(.49), elbow = joint(.46), wrist = joint(.38), scopeJoint = joint(.24);
  const firstLink = rod(.23,.28), secondLink = rod(.18,.23), lensLink = rod(.14,.17), scopeLink = rod(.13,.15);

  const head = new THREE.Group();
  hardware.add(head);
  mesh(head,profile([[0,-.56],[.25,-.54],[.49,-.45],[.79,-.30],[1.01,-.08],[1.16,.16],
    [1.16,.25],[1.06,.31],[1.01,.24],[.94,.09],[.73,-.14],[.41,-.29],[0,-.33]]),green);
  mesh(head,new THREE.TorusGeometry(1.10,.067,10,48),lime).position.z=.257;
  mesh(head,new THREE.CircleGeometry(.91,48),glassTint).position.z=.245;
  mesh(head,new THREE.TorusGeometry(.285,.055,10,32),yellow).position.z=.288;
  mesh(head,profile([[0,-.18],[.22,-.18],[.29,.04],[.23,.37],[.16,.46],[0,.46]]),blue);
  mesh(head,new THREE.CircleGeometry(.154,28),glassTint).position.z=.468;

  const finder = new THREE.Group();
  hardware.add(finder);
  mesh(finder,profile([[0,-1.15],[.31,-1.15],[.40,-1],[.46,-.83],[.46,-.30],[.41,-.21],
    [.41,.11],[.34,.23],[.30,.61],[.25,.87],[.22,.93],[.17,.93],[.17,.83],[0,.83]]),green);
  mesh(finder,new THREE.TorusGeometry(.407,.055,10,36),lime).position.z=-.26;
  mesh(finder,new THREE.TorusGeometry(.224,.043,10,28),lime).position.z=.88;
  mesh(finder,new THREE.CircleGeometry(.176,28),dark).position.z=.892;
  mesh(finder,new THREE.CircleGeometry(.14,28),glassTint).position.z=.898;

  const target = new THREE.WebGLRenderTarget(512, 512, { minFilter: THREE.LinearFilter });
  const overlay = new THREE.Scene();
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, .01, 10);
  flat.position.z = 3;
  const surround = new THREE.Group();
  overlay.add(surround);
  const rim = mesh(surround, new THREE.RingGeometry(.955,1.03,64),
    new THREE.MeshBasicMaterial({ color: 0x71bc43, transparent: true, depthTest: false }));
  const trim = mesh(surround, new THREE.RingGeometry(.922,.96,64),
    new THREE.MeshBasicMaterial({ color: 0x254a38, transparent: true, depthTest: false }));
  const glass = mesh(surround, new THREE.CircleGeometry(.93,64),
    new THREE.MeshBasicMaterial({ map: target.texture, transparent: true, depthTest: false, toneMapped: false }));

  const surveyCamera = new THREE.PerspectiveCamera(51, 1, .16, 420);
  const anchor = point(), mountTip = point(), tip = point(), bend = point(), join = point(), direction = point();
  const targetPosition = point(), wantedPosition = point(), overviewAim = point(), overviewEye = point();
  const sourceAim = point(), lensNormal = point(), lensFacing = point(), finderTip = point();
  let extension = 0, cropOpacity = 0, ready = false, grabAt = -Infinity;

  function setLink(part, from, to) {
    direction.subVectors(to, from);
    part.scale.y = Math.max(.01,direction.length());
    part.position.addVectors(from,to).multiplyScalar(.5);
    part.quaternion.setFromUnitVectors(axis,direction.normalize());
  }

  function update(dt, macroCamera, flightCamera) {
    const movement = macroCamera ? 1 : -1;
    extension = THREE.MathUtils.clamp(extension + movement * dt / 1.12, 0, 1);
    cropOpacity = macroCamera ? smoothstep(extension,.66,.96) : 0;
    hardware.visible = extension > .001;
    if (!hardware.visible) {
      ready = false;
      return flightCamera;
    }

    ship.localToWorld(anchor.set(1.38,-.39,.56));
    ship.localToWorld(mountTip.set(1.66,-.44,.62));
    if (macroCamera) {
      // The observer at the lens sits just ahead of the glass.
      macroCamera.getWorldDirection(tip);
      wantedPosition.copy(macroCamera.position).addScaledVector(tip,-.37);
      wantedPosition.y += .35;
      if (!ready) targetPosition.copy(wantedPosition);
      else targetPosition.lerp(wantedPosition,1-Math.exp(-dt*10));
      macroCamera.getWorldDirection(lensNormal).negate();
      ready = true;
    }
    const reach = smoothstep(extension, 0, 1);
    tip.copy(mountTip).lerp(targetPosition, reach);
    bend.copy(anchor).lerp(tip,.40);
    bend.y -= .44*reach;
    join.copy(bend).lerp(tip,.55);
    join.y -= .42*reach;
    finderTip.copy(join).lerp(tip,.14);
    finderTip.y += .18 + 2.31*reach;

    base.position.copy(anchor);
    elbow.position.copy(bend);
    wrist.position.copy(join);
    scopeJoint.position.copy(finderTip);
    setLink(firstLink,anchor,bend);
    setLink(secondLink,bend,join);
    setLink(lensLink,join,tip);
    setLink(scopeLink,join,finderTip);
    head.position.copy(tip);
    head.scale.setScalar(.38+.82*reach);
    finder.position.copy(finderTip);
    finder.scale.setScalar(.18+.97*reach);

    // Pull out to an external angle for the survey and restore the previous view on stow.
    const narrow = flightCamera.aspect < .9;
    const blend = smoothstep(extension,0,.63);
    overviewAim.copy(ship.position).lerp(tip, narrow ? .24 : .43);
    overviewAim.y += narrow ? -3.6 : 2.30;
    overviewEye.set(-31, 17, -13).multiplyScalar(narrow ? 1.72 : 1.24).add(overviewAim);
    lensFacing.subVectors(overviewEye,tip).normalize().lerp(lensNormal,.32).add(tip);
    head.lookAt(lensFacing);
    finder.quaternion.copy(head.quaternion);
    finder.rotateY(.98);
    finder.rotateX(-.19);
    flightCamera.getWorldDirection(sourceAim).multiplyScalar(24).add(flightCamera.position);
    surveyCamera.aspect = flightCamera.aspect;
    surveyCamera.position.copy(flightCamera.position).lerp(overviewEye,blend);
    surveyCamera.position.y = Math.max(surveyCamera.position.y, Math.min(overviewAim.y, ship.position.y)+1);
    surveyCamera.lookAt(sourceAim.lerp(overviewAim,blend));
    surveyCamera.updateProjectionMatrix();
    surveyCamera.updateMatrixWorld();
    return surveyCamera;
  }

  function layout(width, height) {
    const narrow = width/height < .90;
    const size = Math.min(width,height) * (narrow ? .289 : .275);
    return { x:width*(narrow ? .50 : .787), y:height*(narrow ? .615 : .338), size };
  }

  function render(renderer, scene, camera, now) {
    if (!camera || cropOpacity < .005) return;
    if (now - grabAt >= 34) {
      const previous = renderer.getRenderTarget();
      const visible = hardware.visible;
      // The macro feed starts at the sensor. Render the housing in the exterior view only.
      hardware.visible = false;
      try {
        renderer.setRenderTarget(target);
        renderer.render(scene,camera);
        grabAt = now;
      } finally {
        renderer.setRenderTarget(previous);
        hardware.visible = visible;
      }
    }
    const { width,height } = renderer.domElement;
    const { x,y,size } = layout(width,height);
    surround.position.set(x/width*2-1, 1-y/height*2, 0);
    surround.scale.set(2*size/width, 2*size/height,1);
    for (const part of [rim,trim,glass]) part.material.opacity = cropOpacity;
    const previous = renderer.autoClear;
    renderer.autoClear = false;
    renderer.render(overlay,flat);
    renderer.autoClear = previous;
  }

  function pointInLens(x,y,width,height,out) {
    if (cropOpacity < .75) return false;
    const center = layout(width,height);
    out.set((x-center.x)/center.size, (center.y-y)/center.size);
    return out.lengthSq() <= .852;
  }

  function reset() {
    hardware.visible = false;
    extension = cropOpacity = 0;
    ready = false;
    grabAt = -Infinity;
  }

  return { update,render,pointInLens,reset };
}
