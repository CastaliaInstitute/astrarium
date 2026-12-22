import { chromosomeLength, chromosomeSample, readChromosome } from './chromosome-reference.js';
import { humanDNA } from './human-reference-dna.js';
import { createInvestigationFlight } from './scale-flight.js?v=2';
import * as THREE from '../vendor/three.module.js';
import { bodySites, createBodyAtlas } from './body-atlas.js?v=341';
import { createAortaFlight } from './aorta-flight.js?v=6';
import { createMicroscope } from './microscope.js?v=7';

const digestSource = 'https://www.niddk.nih.gov/health-information/digestive-diseases/digestive-system-how-it-works';
const gutSource = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6313343/';
const stomachModel = 'https://sketchfab.com/models/e0f1952de7204654ba469c3e887a029b/embed?autostart=1';
const hraSource = 'https://humanatlas.io/3d-reference-library';
const limbSource = 'https://github.com/Z-Anatomy/Models-of-human-anatomy';
const samples = new Set(['oral', 'stomach', 'smallGut', 'biome']);
const labels = {
  voyager: 'Voyager 1 escort', origins: 'From stars to life', earthTime: 'Earth through time', atlas: 'Female reference anatomy', limbs: 'Skeleton and peripheral vessels', aorta: 'Aortic passage',
  digestive: 'Digestive journey', oral: 'Oral microbiome', stomach: 'Stomach microbiome',
  smallGut: 'Small intestine microbiome', biome: 'Colon microbiome', blood: 'Blood flow',
  bacteria: 'Bacteria sample', virus: 'Virus sample', cell: 'Inside an animal cell'
};
const aliases = { mouth: 'digestive', gut: 'digestive', microbiome: 'biome' };
const option = (label, value) => new Option(label, value);

export function createBodyMode(ship, cabin, { resetCamera, change, dismiss, measure, inspect }) {
  const el = id => document.getElementById(id);
  const environment = el('bodyEnvironment'), focus = el('bodyFocus'), chapters = el('bodyChapters');
  const seek = el('bodySeek'), sampleButton = el('bodySample'), returnButton = el('bodyReturn');
  const credit = el('bodyCredit'), stomachButton = el('bodyStomachModel');
  const stomachView = el('bodyStomachView'), stomachFrame = el('bodyStomachFrame');
  const piratesView = el('pancreasRideView'), piratesFrame = el('pancreasRideFrame');
  const piratesPortal = el('pancreasPortal'), piratesBoard = el('pancreasBoard'), piratesMenu = el('pancreasMenu');
  piratesBoard.onclick = () => {
    running = false;
    dismiss();
    piratesFrame.src = new URL('./anatomy-park/pirates.html?view=atlas&v=7', import.meta.url).href;
    piratesView.showModal();
  };
  piratesMenu.onclick = () => piratesBoard.click();
  piratesView.addEventListener('close', () => {
    piratesFrame.removeAttribute('src');
    piratesBoard.focus();
  });
  const dnaPicker = el('dnaReference'), dnaBases = el('dnaBases');
  const dnaStart = el('dnaStart'), dnaLoad = el('dnaLoad'), dnaStatus = el('dnaStatus');
  dnaStart.max = chromosomeLength - 143;
  for (const item of [chromosomeSample, ...humanDNA]) dnaPicker.add(new Option(item.id + ' · ' + item.chrom, item.id));
  dnaPicker.onchange = () => {
    lens()?.selectDNA(dnaPicker.value);
    dnaStatus.textContent = '';
    resetCamera();
    dismiss();
    updateControls();
  };
  dnaLoad.onclick = async () => {
    const microscope = lens(), previous = microscope?.dnaReference;
    dnaLoad.disabled = true;
    dnaStatus.textContent = 'Loading chromosome sequence…';
    try {
      const sequence = await readChromosome(dnaStart.valueAsNumber);
      if (lens() === microscope && microscope.dnaReference === previous) {
        microscope.selectDNA(sequence);
        dismiss();
        updateControls();
      }
      dnaStatus.textContent = '';
    } catch (error) {
      dnaStatus.textContent = error.message;
    } finally {
      dnaLoad.disabled = false;
    }
  };
  const matterTarget = el('matterTarget'), matterZoom = el('matterZoom'), matterBack = el('matterBack');
  const valveSelect = el('bodyValve');
  const launchEvent = el('voyagerLaunchEvent'), launchCredit = el('voyagerLaunchCredit');
  const missionPanel = el('voyagerMission'), missionPlay = el('voyagerPlay');
  const missionSkip = el('voyagerSkip'), missionRate = el('voyagerRate');
  const missionStage = el('voyagerStage'), missionClock = el('voyagerClock');
  let missionTick = null, missionActive = false;
  const waterButton = el('bodyWater'), bacteriumSelect = el('bodySpecimen');
  const exitBacterium = el('bodyExitBacterium'), interiorOption = option('Inside a bacterium', 'bacterial');
  let lastBacteria, bacterialReturn;
  let matterChoices = [];
  const controls = [...document.querySelectorAll('[data-body-layer]')];
  const empty = new THREE.Scene();
  empty.background = new THREE.Color(0x10232e);
  const environments = new Map();
  let current, kind, pending = false, failed = false, running = false, progress = 0;
  let turnLook = 0, climbLook = 0, lateralTrim = 0, verticalTrim = 0;
  let returnProgress = null, request = 0;
  const atlas = () => kind === 'atlas' || kind === 'limbs';
  const guided = () => kind === 'aorta' || kind === 'digestive' || kind === 'origins' || kind === 'earthTime' || kind === 'voyager';
  const passage = () => guided() ? current?.atProgress(progress) : null;

  interiorOption.hidden = true;
  environment.replaceChildren(...Object.entries(labels).map(([value, label]) => option(label, value)), interiorOption);
  focus.replaceChildren(option('Whole body', ''), ...Object.entries(bodySites).map(([value, [label]]) => option(label, value)));

  const lens = () => current?.lens;
  const waterAction = () => kind === 'digestive' ? current?.waterAction(progress) : null;

  const onLaunch = () => kind === 'voyager' && current?.isLaunch(progress);

  function updateVoyagerControls() {
    const active = missionActive && kind === 'voyager' && current;
    const launch = active && onLaunch();
    missionPanel.hidden = !active;
    el('world').classList.toggle('voyager-mission', Boolean(active));
    if (!active) return;
    launchEvent.hidden = launchCredit.hidden = missionSkip.hidden = !launch;
    for (const option of missionRate.options) {
      option.disabled = launch && Number(option.value) > 60;
    }
    if (launch && missionRate.selectedOptions[0]?.disabled) missionRate.value = '1';
    const title = launch ? 'Voyager 1 · Launch' : passage().title;
    const clock = current.missionClock(progress);
    const event = launch ? current.launchStatus(progress) : '';
    if (missionStage.textContent !== title) missionStage.textContent = title;
    if (missionClock.textContent !== clock) missionClock.textContent = clock;
    if (launchEvent.textContent !== event) launchEvent.textContent = event;
    if (missionPlay.textContent !== voyagerAction()) missionPlay.textContent = voyagerAction();
  }

  function voyagerAction() {
    if (running) return 'Pause';
    if (onLaunch()) return progress > 0 ? 'Resume launch' : 'Simulate launch';
    return progress === 1 ? 'Replay mission' : 'Follow Voyager';
  }

  missionSkip.onclick = () => {
    if (!onLaunch()) return;
    jump(current.departure.progress);
    missionPlay.focus();
  };
  missionPlay.onclick = () => toggle();
  missionRate.onchange = () => { missionTick = null; };

  const park = el('anatomyPark'), parkRide = el('parkRideView'), parkFrame = el('parkRideFrame');
  const piratesCourse = el('piratesCourse'), parkBoard = el('piratesBoard');
  const parkPreference = 'atlas.anatomyPark';
  try { park.checked = localStorage.getItem(parkPreference) === 'true'; } catch {}
  function closeParkRide() {
    if (!parkRide.open) return;
    parkFrame.removeAttribute('src');
    parkRide.close();
  }
  function syncPark() {
    current?.anatomyPark?.(park.checked && kind === 'atlas');
    piratesCourse.hidden = !park.checked;
    parkBoard.hidden = !park.checked || kind !== 'atlas' || focus.value !== 'pancreas' || !current;
  }
  function boardPirates() {
    if (!park.checked || parkRide.open) return;
    running = false;
    dismiss();
    parkFrame.src = new URL('./anatomy-park/pirates.html?view=atlas&v=7', import.meta.url).href;
    parkRide.showModal();
  }
  park.onchange = () => {
    try { localStorage.setItem(parkPreference, String(park.checked)); } catch {}
    if (!park.checked) closeParkRide();
    syncPark();
  };
  piratesCourse.onclick = async () => {
    if (kind !== 'atlas' || !current) await set('atlas');
    if (!park.checked || kind !== 'atlas' || !current) return;
    focus.value = 'pancreas';
    focus.onchange();
  };
  parkBoard.onclick = boardPirates;
  el('closeAnatomyPark').onclick = () => {
    park.checked = false;
    park.onchange();
    park.focus();
  };
  parkRide.addEventListener('close', () => {
    if (!parkRide.open) parkFrame.removeAttribute('src');
  });

  function deactivate() {
    closeParkRide();
    if (piratesView.open) piratesView.close();
    piratesPortal.hidden = piratesMenu.hidden = true;
    running = false;
    missionActive = false;
    missionTick = null;
    missionPanel.hidden = true;
    el('world').classList.remove('voyager-mission');
  }

  function updateControls() {
    updateVoyagerControls();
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
    const bacteria = current?.bacteria;
    if (bacteria !== lastBacteria) {
      lastBacteria = bacteria;
      bacteriumSelect.replaceChildren(...[...(bacteria ?? [])].map(([id, object]) => option(object.userData.specimen.title, id)));
    }
    el('bodyBacteria').hidden = !bacteria?.size;
    exitBacterium.hidden = !bacterialReturn || kind !== 'bacterial';
    stomachButton.hidden = kind !== 'digestive' && kind !== 'stomach';
    piratesPortal.hidden = piratesMenu.hidden = !current || pending || kind !== 'atlas' || focus.value !== 'pancreas';
    const water = waterAction();
    waterButton.hidden = !water;
    if (water && waterButton.textContent !== water) waterButton.textContent = water;
    const matter = lens();
    el('bodyMatter').hidden = !matter;
    const reference = matter?.dnaReference;
    el('dnaViewer').hidden = !reference;
    if (reference && dnaPicker.value !== reference.id) dnaPicker.value = reference.id;
    el('dnaPosition').hidden = reference?.id !== chromosomeSample.id;
    if (reference) {
      const text = reference.chrom + ':' + reference.start + '–' + reference.end +
        ' · ' + (reference.assembly || 'GRCh38') + ' forward strand (5′→3′)';
      if (el('dnaInterval').textContent !== text) el('dnaInterval').textContent = text;
      if (dnaBases.textContent !== reference.sequence) dnaBases.textContent = reference.sequence;
    }
    if (matter) {
      const choices = matter.targetList();
      if (choices.length !== matterChoices.length || choices.some((item, i) => item !== matterChoices[i])) {
        matterChoices = choices;
        matterTarget.replaceChildren(...choices.map((item, i) => option(item.userData.matter.title, i)));
      }
      const path = matter.breadcrumbs.join(' › ');
      if (el('matterPath').textContent !== path) el('matterPath').textContent = path;
      matterZoom.disabled = matter.changing || !choices[matterTarget.value]?.userData.matter.next;
      matterBack.hidden = !matter.active;
      matterBack.disabled = matter.changing;
    }
    change();
  }

  function syncPanel() {
    syncPark();
    el('bodyLayers').hidden = !atlas();
    el('bodyFocusLabel').hidden = kind !== 'atlas';
    el('bodyRoute').hidden = !guided() || pending || !current;
    el('bodySeekLabel').textContent = kind === 'earthTime' ? 'Geologic timeline' : kind === 'voyager' ? 'Mission timeline' : 'Progress';
    el('bodyValveLabel').hidden = !current?.landmarks;
    if (current?.landmarks) valveSelect.replaceChildren(option('Valves and sphincters', ''),
      ...current.landmarks.map((item, index) => option(item.detail.title, index)));
    const [label, url] = kind === 'atlas' || kind === 'aorta' ? ['HuBMAP female reference anatomy · CC BY 4.0', hraSource] :
      kind === 'limbs' ? ['Z-Anatomy · CC BY-SA 4.0', limbSource] :
      kind === 'digestive' ? ['Illustrated passage · NIDDK anatomy', digestSource] :
      kind === 'origins' ? ['NASA Astrobiology · Life’s building blocks', 'https://science.nasa.gov/astrobiology/learning-resources/alp/where-lifes-building-blocks-come-from/'] :
      kind === 'voyager' ? ['JPL Horizons · Modeled Voyager 1 trajectory', 'https://ssd.jpl.nasa.gov/horizons/'] :
      kind === 'earthTime' ? ['NPS · Grand Canyon geologic history', 'https://www.nps.gov/grca/learn/nature/grca-geology.htm'] :
      samples.has(kind) ? ['Illustrated microbes · Microbiota in the Gastrointestinal Tract', gutSource] :
      ['Illustrated cell and sample models', 'https://openstax.org/books/biology-2e/pages/4-3-eukaryotic-cells'];
    credit.textContent = label;
    credit.href = url;
    for (const input of controls)
      input.closest('label').hidden = kind === 'limbs' && !['vessels', 'skeleton'].includes(input.dataset.bodyLayer);
    updateControls();
  }

  async function load(name, profile) {
    if (name === 'atlas' || name === 'limbs') {
      const model = createBodyAtlas(name === 'limbs');
      return model.ready.then(results => {
        if (results.every(result => result.status === 'rejected')) throw new Error('Anatomy assets unavailable.');
        return model;
      });
    }
    if (name === 'voyager') return import('./voyager-flight.js?v=4').then(({ createVoyagerFlight }) => createVoyagerFlight(ship, cabin));
    if (name === 'earthTime') return import('./earth-time.js?v=10').then(({ createEarthTime }) => createEarthTime(ship, cabin));
    if (name === 'origins') return import('./origins.js?v=7').then(({ createOriginsFlight }) => createOriginsFlight(ship, cabin));
    if (name === 'aorta') return fetch(new URL('./assets/aorta.json?v=338', import.meta.url)).then(response => {
      if (!response.ok) throw new Error('Aortic passage unavailable.');
      return response.json();
    }).then(data => createAortaFlight(data, ship, cabin));
    if (name === 'digestive') {
      const model = await (environments.get('atlas') ?? load('atlas'));
      return createAortaFlight(null, ship, cabin, model.reference);
    }
    return createMicroscope(name, ship, cabin, profile);
  }

  async function set(name, { play = false, position = 0, keepReturn = false, profile, restore } = {}) {
    closeParkRide();
    missionActive = true;
    missionTick = null;
    name = Object.hasOwn(aliases, name) ? aliases[name] : name;
    kind = Object.hasOwn(labels, name) || name === 'bacterial' && profile ? name : 'atlas';
    const id = ++request;
    if (!keepReturn) returnProgress = null;
    if (kind !== 'bacterial') bacterialReturn = null;
    measure(null);
    current?.lens?.reset();
    current?.cancelInspection?.();
    current?.endSunApproach?.();
    current = null;
    progress = position;
    turnLook = climbLook = lateralTrim = verticalTrim = 0;
    pending = true;
    failed = false;
    running = false;
    environment.value = kind;
    resetCamera();
    dismiss();
    syncPanel();
    const selected = kind;
    const cacheKey = profile ?? selected;
    try {
      if (!environments.has(cacheKey)) {
        const loading = Promise.resolve().then(() => load(selected, profile)).catch(error => {
          environments.delete(cacheKey);
          throw error;
        });
        environments.set(cacheKey, loading);
      }
      const model = await environments.get(cacheKey);
      if (id !== request) return;
      current = model;
      if (restore) current.restore?.(restore);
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
    current?.endSunApproach?.();
    running = false;
    progress = value;
    missionTick = null;
    updateControls();
  }
  function zoomInto(node) {
    if (!node || lens()?.changing) return;
    running = false;
    dismiss();
    lens()?.begin(node);
    updateControls();
  }
  matterZoom.onclick = () => zoomInto(matterChoices[matterTarget.value]);
  matterBack.onclick = () => { dismiss(); lens()?.back(); updateControls(); };
  matterTarget.onchange = updateControls;
  function enterBacterium(profile) {
    if (kind !== 'digestive' && !current?.bacteria?.has(profile)) return;
    bacterialReturn = { kind, position: progress, snapshot: current.snapshot?.() };
    set('bacterial', { profile, keepReturn: true });
  }
  function withBacteriumAction(info) {
    return { ...info, zoomLabel: 'Enter bacterium', zoom: () => enterBacterium(info.bacterium) };
  }
  el('bodyInspectSpecimen').onclick = () => {
    const object = current?.bacteria?.get(bacteriumSelect.value);
    if (object) {
      el('flightDrawer').open = false;
      inspect(withBacteriumAction(object.userData.specimen), object.getWorldPosition(new THREE.Vector3()));
    }
  };
  exitBacterium.onclick = () => {
    if (!bacterialReturn) return;
    const { kind: previous, position, snapshot } = bacterialReturn;
    set(previous, { keepReturn: true, position, restore: snapshot });
  };
  waterButton.onclick = () => {
    if (!waterAction()) return;
    progress = current.toggleWater(progress);
    updateControls();
  };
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
    syncPark();
    const survey = atlasFlights.get(current);
    if (survey) {
      survey.arrived = visualTime;
      survey.flight.reset();
    }
    resetCamera();
    dismiss();
    updateControls();
  };
  for (const input of controls) input.onchange = async () => {
    if (!current || !atlas()) return;
    if (kind === 'atlas' && input.dataset.bodyLayer === 'skeleton') usedHraSkeleton = true;
    try { await current.layer(input.dataset.bodyLayer, input.checked); }
    catch { input.checked = false; }
  };
  valveSelect.onchange = () => {
    if (valveSelect.value === '') return;
    const item = current?.landmarks?.[valveSelect.value];
    if (!item) return;
    jump(item.progress);
    el('flightDrawer').open = false;
    inspect(item.detail, item.point);
    valveSelect.value = '';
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
    if (current?.enteringSun) return current.endSunApproach();
    if (lens()?.active) {
      if (matterZoom.disabled) matterBack.click();
      else matterZoom.click();
      return;
    }
    if (current?.inspecting) return brake();
    if (failed) return set(kind);
    if (atlas()) return set('aorta', { play: true });
    if (kind === 'voyager' && progress === 1) jump(0);
    if (guided() && progress >= 1) progress = 0;
    missionTick = null;
    running = !running;
    updateControls();
  }

  function pilot() {
    if (!current || atlas() || lens()?.active || guided() && progress >= 1 || running) return;
    current.cancelInspection?.();
    missionTick = null;
    running = true;
    updateControls();
  }
  function brake() {
    if (!running && !current?.inspecting) return;
    current?.cancelInspection?.();
    running = false;
    updateControls();
  }

  let visualTime = 0;
  const atlasFlights = new WeakMap();
  const mapOrigin = new THREE.Vector3();
  function step(dt, power, turn, climb, now, rewindRate = 1) {
    visualTime += dt;
    if (!current || atlas()) return;
    if (lens()?.active) {
      lens().advance(dt);
      lens().turn(dt, turn);
      return;
    }
    if (guided()) {
      current.advance?.(dt, progress, climb);
      turnLook = THREE.MathUtils.damp(turnLook, turn * .8, 4, dt);
      climbLook = THREE.MathUtils.damp(climbLook, climb * .8, 4, dt);
      const manualTrim = running && kind === 'digestive';
      lateralTrim = THREE.MathUtils.damp(lateralTrim, manualTrim ? turn * .0025 : 0, 5, dt);
      verticalTrim = THREE.MathUtils.damp(verticalTrim, manualTrim && !current.medium ? climb * .002 : 0, 5, dt);
      if (!running) return;
      if (kind === 'voyager') {
        const elapsed = missionTick === null ? 0 : (now - missionTick) / 1000;
        missionTick = now;
        progress = current.advanceTimeline(progress, elapsed, missionRate.value);
      } else if (kind === 'earthTime') {
        progress = current.advanceTimeline(progress, dt * rewindRate);
      } else {
        progress = Math.min(1, progress + dt * power / (kind === 'digestive' ? 50 : kind === 'origins' ? 37 : 13));
      }
      if (progress === 1) running = false;
    } else current.advance(dt, running ? power : 0, running ? turn : 0, running ? climb : 0);
  }

  function draw(camera, view, yaw, pitch, zoom) {
    if (!current || atlas()) {
      camera.near = .002; camera.far = 16; camera.fov = 37;
      current?.view(camera, yaw, pitch, zoom);
      if (current && atlas()) {
        cabin.visible = false;
        if (!atlasFlights.has(current)) {
          atlasFlights.set(current, { flight: createInvestigationFlight(ship, current.scene), arrived: visualTime });
        }
        const { flight, arrived } = atlasFlights.get(current);
        const study = visualTime - arrived;
        const distance = camera.position.length();
        camera.getWorldDirection(mapOrigin).multiplyScalar(distance).add(camera.position);
        flight.show(camera, mapOrigin, { specimen: current, radius: distance * .23,
          progress: Math.min(1, study / 2.7), time: study });
      }
    } else {
      camera.near = kind === 'voyager' ? .06 : kind === 'earthTime' ? .16 : kind === 'origins' ? .02 : guided() ? .00015 : .015;
      camera.far = kind === 'voyager' ? 210000 : guided() ? (kind === 'earthTime' ? 36000 : kind === 'origins' ? 170 : kind === 'digestive' ? 12 : .25) : 260;
      camera.fov = THREE.MathUtils.clamp((guided() ? 71 : 58) * zoom, 31, 102);
      const look = { x: Math.sin(yaw) + turnLook, y: Math.sin(-pitch) + climbLook };
      if (guided()) current.show(camera, progress, view, look, lateralTrim, verticalTrim);
      else {
        current.show(camera, view, look);
        lens()?.draw(camera, yaw, pitch, zoom);
      }
    }
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return current?.scene ?? empty;
  }

  function flyToPickedSpecimen(hit) {
    if (!hit?.approach) return hit;
    const approach = hit.approach;
    return { ...hit, approach() {
      running = false;
      approach();
      updateControls();
    } };
  }

  function pick(ray) {
    const sign = park.checked && kind === 'atlas' && current?.pickParkSign?.(ray);
    if (sign) return { point: sign.point, board: boardPirates,
      detail: { title: 'Pirates of the Pancreas', category: 'Anatomy Park', facts: [], links: [] } };

    const matter = lens();
    const matterHit = matter?.pick(ray);
    if (matterHit?.detail.zoom) {
      const down = matterHit.detail.zoom;
      matterHit.detail.zoom = () => { running = false; down(); updateControls(); };
    }
    if (matterHit) {
      if (!matter.active && !matterHit.approach) {
        const specimen = current?.pick?.(ray);
        if (specimen?.point.distanceToSquared(matterHit.point) < 1e-8) matterHit.approach = specimen.approach;
      }
      return flyToPickedSpecimen(matterHit);
    }
    if (matter?.active) return null;
    const hit = current?.pick?.(ray);
    if (hit?.detail?.bacterium) hit.detail = withBacteriumAction(hit.detail);
    if (!hit || !atlas()) return flyToPickedSpecimen(hit);
    if (hit.isPancreas && kind === 'atlas') return { point: hit.point, detail: {
      title: 'Pancreas', category: 'Anatomy',
      facts: [['Attraction', 'Follow the illustrated pancreatic duct from the tail to the duodenum.']],
      links: [['Human Reference Atlas', hraSource]],
      zoomLabel: focus.value === 'pancreas' ? 'Enter Pirates of the Pancreas' : 'Focus pancreas',
      zoom: () => {
        if (focus.value === 'pancreas') piratesBoard.click();
        else openScale('pancreas');
      }
    }};
    const [label, url] = kind === 'limbs' ? ['Z-Anatomy', limbSource] : ['Human Reference Atlas', hraSource];
    return { point: hit.point, detail: { title: hit.title, category: 'Anatomy', facts: [], links: [[label, url]] } };
  }

  function openScale(scale) {
    if (kind === 'atlas' && current && Object.hasOwn(bodySites,scale)) {
      focus.value = scale;
      focus.onchange();
      return;
    }
    if ((kind === 'origins' || kind === 'earthTime' || kind === 'digestive' || kind === 'voyager') && current) {
      const stage = current.chapters.find(entry => (entry.id ?? entry.title.toLowerCase().replaceAll(' ', '-')) === scale);
      if (stage) jump(stage.progress);
      return;
    }
    const chromosome = ['Nuclear DNA'];
    const chromatin = [...chromosome, 'Sister chromatid'];
    const dna = [...chromatin, 'DNA double helix'];
    const molecule = [...dna, 'Adenine–thymine pair'];
    const atom = [...molecule, 'Carbon'];
    const paths = {
      chromosome, chromatin, dna, measuredDna: [...dna, 'Measured B-DNA comparison'], molecule, atom,
      proton: [...atom, 'Carbon-12 nucleus', 'Proton']
    };
    if (!Object.hasOwn(paths, scale)) return;
    if (current?.lens?.openPath(paths[scale])) {
      running = false;
      updateControls();
    }
  }

  return { set, toggle, pilot, brake, step, draw, pick, updateControls, openScale, deactivate,
    beginSunApproach() {
      if (kind !== 'origins' || !current) return;
      progress = 0;
      running = false;
      current.beginSunApproach();
      updateControls();
    },
    get flying() { return running || Boolean(current?.inspecting); },
    get spacecraft() { return kind === 'voyager'; },
    get digestive() { return kind === 'digestive'; },
    get region() { return kind === 'voyager' ? 'Spacecraft' : kind === 'origins' ? 'Origins' : kind === 'earthTime' ? 'Earth timeline' : 'Body'; },
    get submarine() { return !!current?.swimming && !lens()?.active; },
    get navigation() {
      if (onLaunch()) return null;
      if (guided() && current) return current.navigation?.(progress) ?? { path: current.mapPoints, position: current.mapPosition(progress) };
      return current?.mapPosition ? { position: current.mapPosition } : null;
    },
    get waterAction() { return waterAction(); },
    get matterActive() { return !!lens()?.active; },
    get pending() { return pending; },
    get overview() { return atlas(); },
    get guided() { return guided(); },
    get action() { return lens()?.active ? (matterZoom.disabled ? 'Zoom out' : 'Zoom in') : failed ? 'Retry' : current?.enteringSun ? 'Skip to core' : atlas() ? 'Fly the aorta' : current?.inspecting ? 'Stop approach' : running ? 'Pause' :
      kind === 'earthTime' ? progress >= 1 ? 'Restart rewind' : progress ? 'Resume rewind' : 'Rewind' :
      kind === 'voyager' ? voyagerAction() :
      guided() ? progress >= 1 ? 'Restart journey' : progress ? 'Resume journey' : 'Start journey' : current?.swimming ? 'Swim' : 'Fly'; },
    get status() { return pending ? 'Loading scene…' : failed ? 'Scene could not load' :
      (current?.enteringSun && 'Approaching the Sun') || (lens()?.active && lens().breadcrumbs.at(-1)) || passage()?.title || current?.title || labels[kind] || 'Inside a bacterium'; },
    get instruments() { return kind === 'voyager' ? onLaunch() ? current.launchStatus(progress) : current?.telemetry() ?? '' : kind === 'earthTime' ? current?.age(progress) ?? '' : kind === 'origins' ? current?.solarTelemetry ?? current?.atProgress(progress).detail ?? '' : guided() ? (progress >= 1 ? 'Journey complete' : Math.round(progress * 100) + '% of route' + (current?.medium ? ' · ' + current.medium : '')) :
      (lens()?.active ? lens().readout : current?.readout) ?? ''; }
  };
}
