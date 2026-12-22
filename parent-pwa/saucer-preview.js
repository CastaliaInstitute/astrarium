import * as THREE from './vendor/three.module.js';
import { bindSaucerPaint } from './saucer-paint.js?v=444';
import { createNautilus, createSaucerInterior, hullLengthScale } from './models/aluminum-saucer.js?v=446';

export function mountSaucerPreview(canvas, paintSelect) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x090e1c);
  const nautilus = createNautilus();
  const { ship, setUnderway, updateLandingGear, setPaint } = nautilus;
  ship.scale.x = hullLengthScale;
  const cabin = createSaucerInterior(nautilus.cabin);
  cabin.visible = false;
  scene.add(cabin);
  scene.add(ship, new THREE.HemisphereLight(0xdceeff, 0x4c536d, 1.6));
  const key = new THREE.DirectionalLight(0xfff2dd, 3.0);
  key.position.set(2, 5, 3);
  scene.add(key);

  // Studio cards produce broad reflections that make the satin metal readable.
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x404956);
  const cardGeometry = new THREE.PlaneGeometry(12, 6);
  const cardMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 3, 3.3) });
  for (const [x, y, z] of [[3, 6, 1], [-4, 2, -4], [1, 0, 6]]) {
    const card = new THREE.Mesh(cardGeometry, cardMaterial);
    card.position.set(x, y, z);
    card.lookAt(0, 0, 0);
    studio.add(card);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  scene.environment = generator.fromScene(studio, .08).texture;
  generator.dispose();
  cardMaterial.dispose();
  cardGeometry.dispose();

  const camera = new THREE.PerspectiveCamera(34, 1, .1, 320);
  const views = {
    exterior: { focus: new THREE.Vector3(-.38, .57, 0), radius: 11.0, azimuth: 2.61, elevation: .32 },
    interior: { focus: new THREE.Vector3(0, 3.2, 0), radius: 103, azimuth: 4.18, elevation: .94 }
  };
  let view = views.exterior;
  let activePointer = null;
  let lastX, lastY;

  function draw() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const { focus, azimuth, elevation } = view;
    const radius = view.radius / Math.min(1, camera.aspect);
    camera.position.set(
      focus.x + radius * Math.sin(azimuth) * Math.cos(elevation),
      focus.y + radius * Math.sin(elevation),
      focus.z + radius * Math.cos(azimuth) * Math.cos(elevation)
    );
    camera.lookAt(focus);
    renderer.render(scene, camera);
  }

  function rotate(horizontal, vertical) {
    view.azimuth += horizontal;
    view.elevation = THREE.MathUtils.clamp(view.elevation + vertical, cabin.visible ? .35 : -1.3, 1.3);
    draw();
  }

  canvas.addEventListener('pointerdown', event => {
    if (activePointer !== null || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    activePointer = event.pointerId;
    lastX = event.clientX;
    lastY = event.clientY;
  });
  canvas.addEventListener('pointermove', event => {
    if (activePointer !== event.pointerId) return;
    rotate((lastX - event.clientX) * .009, (event.clientY - lastY) * .009);
    lastX = event.clientX;
    lastY = event.clientY;
  });
  canvas.addEventListener('lostpointercapture', event => {
    if (activePointer === event.pointerId) activePointer = null;
  });
  canvas.addEventListener('keydown', event => {
    const direction = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, .12], ArrowDown: [0, -.12] }[event.key];
    if (!direction) return;
    event.preventDefault();
    rotate(...direction);
  });

  bindSaucerPaint(paintSelect, preset => {
    setPaint(preset);
    draw();
  });
  new ResizeObserver(draw).observe(canvas);
  draw();
  let underway = false;
  return {
    setRunning(running) {
      if (running === underway) return;
      underway = running;
      setUnderway(underway);
      updateLandingGear(!underway);
      if (ship.visible) draw();
    },
    showInterior(interior) {
      cabin.visible = interior;
      ship.visible = !interior;
      view = interior ? views.interior : views.exterior;
      draw();
    }
  };
}
