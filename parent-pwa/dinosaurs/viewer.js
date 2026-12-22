import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { DRACOLoader } from '../vendor/DRACOLoader.js';

export function showModel(container, model) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x0e1c19);
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Interactive 3D model of ' + model.label);
  container.replaceChildren(canvas);

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x758c87, 2));
  const key = new THREE.DirectionalLight(0xffedd5, 2.5);
  key.position.set(3, 5, 4);
  scene.add(key);

  const camera = new THREE.PerspectiveCamera(40, 1, .02, 50);
  let orbit = model.cameraAzimuth ?? .85;
  let elevation = .32;
  let distance = model.cameraDistance ?? 4.6;
  let disposed = false;
  let mesh;
  let mixer;
  let action;
  let frameRequest = 0;
  let lastFrame;
  let onFinish;
  let renderedWidth;
  let renderedHeight;
  let drag;
  const render = () => {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    if (width !== renderedWidth || height !== renderedHeight) {
      renderer.setSize(width, height, false);
      renderedWidth = width;
      renderedHeight = height;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    const radius = distance / Math.min(camera.aspect, 1);
    camera.position.set(radius * Math.cos(elevation) * Math.sin(orbit),
      radius * Math.sin(elevation), radius * Math.cos(elevation) * Math.cos(orbit));
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  };
  function tick(now) {
    if (lastFrame !== undefined) mixer.update(Math.min((now - lastFrame) / 1000, .1));
    lastFrame = now;
    render();
    if (frameRequest) frameRequest = requestAnimationFrame(tick);
  }

  function pause() {
    cancelAnimationFrame(frameRequest);
    frameRequest = 0;
    lastFrame = undefined;
  }

  function play(index, finished) {
    if (!mixer || !clips[index] || disposed) return;
    const next = mixer.clipAction(clips[index]);
    onFinish = finished;
    if (next !== action || !next.isRunning()) {
      action?.stop();
      action = next.reset();
      if (model.ranges?.[index]?.once || /death/i.test(clips[index].name)) {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = true;
      }
      action.play();
    }
    if (!frameRequest) frameRequest = requestAnimationFrame(tick);
  }

  const resize = new ResizeObserver(render);
  resize.observe(container);

  function rotate(dx, dy) {
    orbit -= dx;
    elevation = THREE.MathUtils.clamp(elevation + dy, -1.5, 1.5);
    render();
  }

  function zoom(factor) {
    distance = THREE.MathUtils.clamp(distance * factor, 1.3, 10);
    render();
  }

  canvas.onpointerdown = event => {
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    drag = event;
  };
  canvas.onpointermove = event => {
    if (drag?.pointerId !== event.pointerId) return;
    rotate((event.clientX - drag.clientX) * .01, (event.clientY - drag.clientY) * .01);
    drag = event;
  };
  canvas.onlostpointercapture = () => { drag = undefined; };
  canvas.addEventListener('wheel', event => {
    if (document.activeElement !== canvas) return;
    event.preventDefault();
    zoom(Math.exp(THREE.MathUtils.clamp(event.deltaY, -100, 100) * .003));
  }, { passive: false });
  canvas.onkeydown = event => {
    switch (event.key) {
      case 'ArrowLeft': rotate(.15, 0); break;
      case 'ArrowRight': rotate(-.15, 0); break;
      case 'ArrowUp': rotate(0, .12); break;
      case 'ArrowDown': rotate(0, -.12); break;
      case '+': case '=': zoom(.85); break;
      case '-': case '−': zoom(1.18); break;
      default: return;
    }
    event.preventDefault();
  };

  const draco = new DRACOLoader().setDecoderPath('../vendor/draco/');
  let clips = [];
  const ready = new GLTFLoader().setDRACOLoader(draco).loadAsync(model.file).then(gltf => {
    mesh = gltf.scene;
    if (disposed) {
      release(mesh);
      return;
    }
    const bounds = new THREE.Box3().setFromObject(mesh);
    const size = bounds.getSize(new THREE.Vector3());
    const scale = 2.5 / Math.max(size.x, size.y, size.z);
    const frame = new THREE.Group();
    frame.add(mesh);
    frame.scale.setScalar(scale);
    frame.position.copy(bounds.getCenter(new THREE.Vector3()).multiplyScalar(-scale));
    scene.add(frame);
    const imported = gltf.animations.filter(clip => clip.duration > 0 && clip.tracks.length);
    clips = model.ranges && imported.length
      ? model.ranges.map(({ name, start, end }) => THREE.AnimationUtils.subclip(imported[0], name, start, end, 24))
      : imported;
    if (clips.length) {
      mixer = new THREE.AnimationMixer(mesh);
      mixer.addEventListener('finished', event => {
        if (event.action !== action) return;
        pause();
        onFinish?.();
      });
    }
    render();
    return clips.map(clip => clip.name);
  }).finally(() => draco.dispose());

  return {
    ready, play, pause,
    dispose() {
      disposed = true;
      pause();
      mixer?.stopAllAction();
      if (mixer) mixer.uncacheRoot(mesh);
      resize.disconnect();
      if (mesh) release(mesh);
      renderer.dispose();
      canvas.remove();
    },
  };
}

function release(mesh) {
  const resources = new Set();
  mesh.traverse(node => {
    if (!node.isMesh) return;
    resources.add(node.geometry);
    for (const material of [node.material].flat()) {
      for (const value of Object.values(material)) {
        if (value?.isTexture) resources.add(value);
      }
      resources.add(material);
    }
  });
  for (const resource of resources) resource.dispose();
}
