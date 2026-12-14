import * as THREE from './vendor/three.module.js';

const { smoothstep } = THREE.MathUtils;
const point = () => new THREE.Vector3();
const axis = new THREE.Vector3(0, 1, 0);

export function createTrenchMagnifier(scene, ship) {
  const hardware = new THREE.Group();
  hardware.name = 'Retractable seafloor magnifier';
  hardware.visible = false;
  scene.add(hardware);

  const brass = new THREE.MeshStandardMaterial({ color: 0xecac51, metalness: .57, roughness: .32,
    emissive: 0x7d4922, emissiveIntensity: .35 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xa4b5b9, metalness: .60, roughness: .32,
    emissive: 0x405765, emissiveIntensity: .48 });
  const gasket = new THREE.MeshStandardMaterial({ color: 0x293644, roughness: .83 });
  const glow = new THREE.MeshBasicMaterial({ color: 0xa9f5ff });
  const lensGlass = new THREE.MeshBasicMaterial({ color: 0x6dd5e2, opacity: .19, transparent: true,
    depthWrite: false, side: THREE.DoubleSide });
  const jointGeometry = new THREE.SphereGeometry(1, 16, 10);

  function mesh(parent, geometry, material) {
    const part = new THREE.Mesh(geometry, material);
    parent.add(part);
    return part;
  }

  const base = mesh(hardware, jointGeometry, gasket);
  base.scale.setScalar(.54);
  const elbow = mesh(hardware, jointGeometry, brass);
  elbow.scale.setScalar(.32);
  const barrels = [
    mesh(hardware, new THREE.CylinderGeometry(.30, .36, 1, 16), brass),
    mesh(hardware, new THREE.CylinderGeometry(.19, .25, 1, 16), steel),
    mesh(hardware, new THREE.CylinderGeometry(.11, .15, 1, 16), steel)
  ];
  const head = new THREE.Group();
  hardware.add(head);
  mesh(head, new THREE.TorusGeometry(.79,.109,12,40), brass);
  mesh(head, new THREE.TorusGeometry(.666,.048,9,36), gasket);
  mesh(head, new THREE.CircleGeometry(.645, 40), lensGlass);
  for (let i = 0; i < 4; i++) {
    const angle = Math.PI * i / 2 + .35;
    const light = mesh(head, jointGeometry, glow);
    light.position.set(.79*Math.cos(angle),.79*Math.sin(angle),.105);
    light.scale.setScalar(.055);
  }

  const target = new THREE.WebGLRenderTarget(512, 512, { minFilter: THREE.LinearFilter });
  const overlay = new THREE.Scene();
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, .01, 10);
  flat.position.z = 3;
  const surround = new THREE.Group();
  overlay.add(surround);
  const rim = mesh(surround, new THREE.RingGeometry(.955,1.03,64),
    new THREE.MeshBasicMaterial({ color: 0xc89449, transparent: true, depthTest: false }));
  const trim = mesh(surround, new THREE.RingGeometry(.922,.96,64),
    new THREE.MeshBasicMaterial({ color: 0x15282d, transparent: true, depthTest: false }));
  const glass = mesh(surround, new THREE.CircleGeometry(.93,64),
    new THREE.MeshBasicMaterial({ map: target.texture, transparent: true, depthTest: false, toneMapped: false }));

  const surveyCamera = new THREE.PerspectiveCamera(51, 1, .16, 420);
  const anchor = point(), mountTip = point(), tip = point(), bend = point(), join = point(), direction = point();
  const targetPosition = point(), wantedPosition = point(), overviewAim = point(), overviewEye = point();
  const sourceAim = point(), lensNormal = point(), lensFacing = point();
  let extension = 0, cropOpacity = 0, ready = false, grabAt = -Infinity;

  function sleeve(part, from, to) {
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

    ship.localToWorld(anchor.set(1.66,-.31,.64));
    ship.localToWorld(mountTip.set(1.94,-.37,.83));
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
    bend.copy(anchor).lerp(tip,.42);
    bend.y += 1.42*reach;
    join.copy(bend).lerp(tip,.58);
    base.position.copy(anchor);
    elbow.position.copy(bend);
    sleeve(barrels[0],anchor,bend);
    sleeve(barrels[1],bend,join);
    sleeve(barrels[2],join,tip);
    head.position.copy(tip);
    head.scale.setScalar(.44+.56*reach);

    // Pull out to an external angle for the survey and restore the previous view on stow.
    const narrow = flightCamera.aspect < .9;
    const blend = smoothstep(extension,0,.63);
    overviewAim.copy(ship.position).lerp(tip, narrow ? .24 : .43);
    overviewAim.y += narrow ? -3.6 : 2.30;
    overviewEye.set(-31, 17, -13).multiplyScalar(narrow ? 1.72 : 1.24).add(overviewAim);
    lensFacing.subVectors(overviewEye,tip).normalize().lerp(lensNormal,.32).add(tip);
    head.lookAt(lensFacing);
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
      renderer.setRenderTarget(target);
      renderer.render(scene,camera);
      renderer.setRenderTarget(previous);
      grabAt = now;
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
