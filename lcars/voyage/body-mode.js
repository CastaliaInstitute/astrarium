import * as THREE from '../vendor/three.module.js';
import { bodySites, createBodyAtlas } from './body-atlas.js';
import { createAortaFlight } from './aorta-flight.js';
import { createMicroscope } from './microscope.js';

const digestSource = 'https://www.niddk.nih.gov/health-information/digestive-diseases/digestive-system-how-it-works';
const gutSource = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6313343/';
const stomachModel = 'https://sketchfab.com/models/e0f1952de7204654ba469c3e887a029b/embed?autostart=1';
const hraSource = 'https://humanatlas.io/3d-reference-library';
const limbSource = 'https://github.com/Z-Anatomy/Models-of-human-anatomy';
const samples = new Set(['oral', 'stomach', 'smallGut', 'biome']);
const labels = {
  atlas: 'Human reference atlas', limbs: 'Skeleton and peripheral vessels', aorta: 'Aortic passage',
  digestive: 'Digestive journey', oral: 'Oral microbiome', stomach: 'Stomach microbiome',
  smallGut: 'Small intestine microbiome', biome: 'Colon microbiome', blood: 'Blood flow',
  bacteria: 'Bacteria sample', virus: 'Virus sample', cell: 'Inside an animal cell'
};
const aliases = { mouth: 'digestive', gut: 'digestive', microbiome: 'biome' };
const option = (label, value) => new Option(label, value);

export function createBodyMode(ship, cabin, { resetCamera, change, dismiss }) {
  const el = id => document.getElementById(id);
  const environment = el('bodyEnvironment'), focus = el('bodyFocus'), chapters = el('bodyChapters');
  const seek = el('bodySeek'), sampleButton = el('bodySample'), returnButton = el('bodyReturn');
  const credit = el('bodyCredit'), stomachButton = el('bodyStomachModel');
  const stomachView = el('bodyStomachView'), stomachFrame = el('bodyStomachFrame');
  const controls = [...document.querySelectorAll('[data-body-layer]')];
  const empty = new THREE.Scene();
  empty.background = new THREE.Color(0x10232e);
  const environments = new Map();
  let current, kind, pending = false, failed = false, running = false, progress = 0;
  let turnLook = 0, climbLook = 0;
  let returnProgress = null, request = 0;
  const atlas = () => kind === 'atlas' || kind === 'limbs';
  const guided = () => kind === 'aorta' || kind === 'digestive';
  const passage = () => guided() ? current?.atProgress(progress) : null;

  environment.replaceChildren(...Object.entries(labels).map(([value, label]) => option(label, value)));
  focus.replaceChildren(option('Whole body', ''), ...Object.entries(bodySites).map(([value, [label]]) => option(label, value)));

  function updateControls() {
    const stage = passage();
    if (stage && chapters.value !== stage.title) chapters.value = stage.title;
    seek.valueAsNumber = progress;
    seek.setAttribute('aria-valuetext', stage?.title ?? 'Start');
    sampleButton.hidden = !stage?.sample;
    if (stage?.sample) {
      const label = 'Explore ' + labels[stage.sample].toLowerCase();
      if (sampleButton.textContent !== label) sampleButton.textContent = label;
    }
    returnButton.hidden = returnProgress === null || !samples.has(kind);
    stomachButton.hidden = kind !== 'stomach' && stage?.title !== 'Stomach';
    change();
  }

  function syncPanel() {
    el('bodyLayers').hidden = !atlas();
    el('bodyFocusLabel').hidden = kind !== 'atlas';
    el('bodyRoute').hidden = !guided() || pending || !current;
    const [label, url] = kind === 'atlas' || kind === 'aorta' ? ['HuBMAP Human Reference Atlas', hraSource] :
      kind === 'limbs' ? ['Z-Anatomy · CC BY-SA 4.0', limbSource] :
      kind === 'digestive' ? ['Illustrated passage · NIDDK anatomy', digestSource] :
      samples.has(kind) ? ['Illustrated microbes · Microbiota in the Gastrointestinal Tract', gutSource] :
      ['Illustrated cell and sample models', 'https://openstax.org/books/biology-2e/pages/4-3-eukaryotic-cells'];
    credit.textContent = label;
    credit.href = url;
    for (const input of controls)
      input.closest('label').hidden = kind === 'limbs' && !['vessels', 'skeleton'].includes(input.dataset.bodyLayer);
    updateControls();
  }

  function load(name) {
    if (name === 'atlas' || name === 'limbs') {
      const model = createBodyAtlas(name === 'limbs');
      return model.ready.then(results => {
        if (results.every(result => result.status === 'rejected')) throw new Error('Anatomy assets unavailable.');
        return model;
      });
    }
    if (name === 'aorta') return fetch(new URL('./assets/aorta.json', import.meta.url)).then(response => {
      if (!response.ok) throw new Error('Aortic passage unavailable.');
      return response.json();
    }).then(data => createAortaFlight(data, ship, cabin));
    if (name === 'digestive') return createAortaFlight(null, ship, cabin, true);
    return createMicroscope(name, ship, cabin);
  }

  async function set(name, { play = false, position = 0, keepReturn = false } = {}) {
    name = Object.hasOwn(aliases, name) ? aliases[name] : name;
    kind = Object.hasOwn(labels, name) ? name : 'atlas';
    const id = ++request;
    if (!keepReturn) returnProgress = null;
    current = null;
    progress = position;
    turnLook = climbLook = 0;
    pending = true;
    failed = false;
    running = false;
    environment.value = kind;
    resetCamera();
    dismiss();
    syncPanel();
    const selected = kind;
    try {
      if (!environments.has(selected)) {
        const loading = Promise.resolve().then(() => load(selected)).catch(error => {
          environments.delete(selected);
          throw error;
        });
        environments.set(selected, loading);
      }
      const model = await environments.get(selected);
      if (id !== request) return;
      current = model;
      if (atlas()) {
        focus.value = '';
        current.focus('');
        for (const input of controls) {
          const layer = input.dataset.bodyLayer;
          input.checked = selected === 'limbs' ? layer === 'skeleton' || layer === 'vessels' : layer !== 'skeleton';
          if (!input.closest('label').hidden && (input.checked || layer === 'skeleton' && usedHraSkeleton))
            current.layer(layer, input.checked).catch(() => { input.checked = false; });
        }
      }
      if (guided()) chapters.replaceChildren(...current.chapters.map(stage => option(stage.title, stage.title)));
      running = play;
    } catch (error) {
      if (id !== request) return;
      console.error(error);
      failed = true;
    } finally {
      if (id === request) {
        pending = false;
        syncPanel();
      }
    }
  }

  let usedHraSkeleton = false;
  function jump(value) {
    running = false;
    progress = value;
    updateControls();
  }
  stomachButton.onclick = () => {
    running = false;
    stomachFrame.src = stomachModel;
    stomachView.showModal();
    updateControls();
  };
  stomachView.addEventListener('close', () => {
    stomachFrame.removeAttribute('src');
    stomachButton.focus();
  });
  environment.onchange = () => set(environment.value);
  focus.onchange = () => {
    if (!current?.focus(focus.value)) return;
    resetCamera();
    dismiss();
  };
  for (const input of controls) input.onchange = async () => {
    if (!current || !atlas()) return;
    if (kind === 'atlas' && input.dataset.bodyLayer === 'skeleton') usedHraSkeleton = true;
    try { await current.layer(input.dataset.bodyLayer, input.checked); }
    catch { input.checked = false; }
  };
  seek.oninput = () => jump(seek.valueAsNumber);
  chapters.onchange = () => {
    const chapter = current?.chapters.find(stage => stage.title === chapters.value);
    if (chapter) jump(chapter.progress);
  };
  sampleButton.onclick = () => {
    const sample = passage()?.sample;
    if (!sample) return;
    returnProgress = progress;
    set(sample, { keepReturn: true });
  };
  returnButton.onclick = () => set('digestive', { position: returnProgress ?? 0 });

  function toggle() {
    if (pending) return;
    if (failed) return set(kind);
    if (atlas()) return set('aorta', { play: true });
    if (guided() && progress >= 1) progress = 0;
    running = !running;
    updateControls();
  }

  function step(dt, power, turn, climb) {
    if (!current || atlas()) return;
    if (guided()) {
      turnLook = THREE.MathUtils.damp(turnLook, turn * .8, 4, dt);
      climbLook = THREE.MathUtils.damp(climbLook, climb * .8, 4, dt);
      if (!running) return;
      progress = Math.min(1, progress + dt * power / (kind === 'digestive' ? 50 : 13));
      if (progress === 1) running = false;
    } else current.advance(dt, running ? power : 0, running ? turn : 0, running ? climb : 0);
  }

  function draw(camera, view, yaw, pitch, zoom) {
    if (!current || atlas()) {
      camera.near = .002; camera.far = 16; camera.fov = 37;
      current?.view(camera, yaw, pitch, zoom);
    } else {
      camera.near = guided() ? .00015 : .015;
      camera.far = guided() ? (kind === 'digestive' ? 1.5 : .25) : 260;
      camera.fov = THREE.MathUtils.clamp((guided() ? 71 : 58) * zoom, 31, 102);
      const look = { x: Math.sin(yaw) + turnLook, y: Math.sin(-pitch) + climbLook };
      if (guided()) current.show(camera, progress, view, look);
      else current.show(camera, view, look);
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return current?.scene ?? empty;
  }

  function pick(ray) {
    const hit = current?.pick?.(ray);
    if (!hit || !atlas()) return hit;
    const [label, url] = kind === 'limbs' ? ['Z-Anatomy', limbSource] : ['Human Reference Atlas', hraSource];
    return { point: hit.point, detail: { title: hit.title, category: 'Anatomy', links: [[label, url]] } };
  }

  return { set, toggle, step, draw, pick, updateControls,
    get pending() { return pending; },
    get overview() { return atlas(); },
    get guided() { return guided(); },
    get action() { return failed ? 'Retry' : atlas() ? 'Fly the aorta' : running ? 'Pause' :
      guided() ? progress >= 1 ? 'Restart journey' : progress ? 'Resume journey' : 'Start journey' : 'Pilot'; },
    get status() { return pending ? 'Loading anatomy…' : failed ? 'Anatomy could not load' :
      passage()?.title ?? labels[kind]; },
    get instruments() { return guided() ? (progress >= 1 ? 'Journey complete' : Math.round(progress * 100) + '% of route') :
      current?.readout ?? ''; }
  };
}
