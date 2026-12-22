import { animatedModels } from './animated-models.js';
import { paintIsland, projectIsland } from './island-terrain.js';
import { parkLandmarks } from './island-geography.js';

import { habitats } from './island-habitats.js';

const get = id => document.getElementById(id);
const habitatFor = taxon => habitats.find(habitat => habitat.taxa.includes(taxon))
  || habitats.find(habitat => habitat.id === 'reserve');
const residents = [...new Map(animatedModels.map(model => [model.taxon, model])).values()]
  .map(model => ({ ...model, habitat: habitatFor(model.taxon) }))
  .sort((left, right) => left.taxon.localeCompare(right.taxon));
const count = residents.filter(model => !model.habitat.marine).length;
get('dinosaur-count').textContent = count;
get('dinosaur-progress').value = count;
get('marine-count').textContent = residents.length - count;

let activeHabitat = '';
let currentResident;
let currentViewer;
let requestId = 0;
const selectors = [];

function button(text, action) {
  const control = document.createElement('button');
  control.type = 'button';
  control.textContent = text;
  control.addEventListener('click', action);
  return control;
}

function chooseHabitat(id) {
  activeHabitat = id;
  get('park-search').value = '';
  renderRoster();
}

function renderRoster() {
  const term = get('park-search').value.trim().toLowerCase();
  const habitat = habitats.find(area => area.id === activeHabitat);
  const matches = residents.filter(model =>
    (!habitat || model.habitat === habitat) && model.taxon.toLowerCase().includes(term));
  get('roster-title').textContent = habitat?.name || 'Park roster';
  get('habitat-description').textContent = habitat?.description || 'Select a habitat on the map or choose any resident.';
  get('result-count').textContent = matches.length === 1 ? '1 resident' : matches.length + ' residents';
  for (const { id, control } of selectors) control.setAttribute('aria-pressed', String(id === activeHabitat));
  get('residents').replaceChildren(...matches.map(model => {
    const row = document.createElement('li');
    const control = button(model.taxon, () => openResident(model, control));
    control.dataset.taxon = model.taxon;
    control.setAttribute('aria-current', String(model === currentResident));
    const location = document.createElement('small');
    location.textContent = habitat ? 'View 3D' : model.habitat.name;
    control.append(location);
    row.append(control);
    return row;
  }));
}

function bindMovement(viewer, clips) {
  const select = get('park-animation');
  const play = get('park-play');
  select.replaceChildren(...clips.map((name, index) => new Option(name, index)));
  const walk = clips.findIndex(name => /walk|locomotion/i.test(name));
  select.value = String(Math.max(0, walk));
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let playing = !reducedMotion;
  function refresh() {
    if (playing) viewer.play(Number(select.value), () => {
      playing = false;
      play.textContent = 'Play';
    });
    else viewer.pause();
    play.textContent = playing ? 'Pause' : 'Play';
  }
  select.onchange = () => { playing = true; refresh(); };
  play.onclick = () => { playing = !playing; refresh(); };
  refresh();
}

async function openResident(model, control) {
  const request = ++requestId;
  currentResident = model;
  for (const row of get('residents').querySelectorAll('button')) {
    row.setAttribute('aria-current', String(row === control));
  }
  currentViewer?.dispose();
  currentViewer = undefined;
  const section = get('field-viewer');
  const target = get('park-viewer');
  const message = get('field-status');
  const select = get('park-animation');
  const play = get('park-play');
  select.onchange = play.onclick = null;
  select.replaceChildren();
  select.disabled = play.disabled = true;
  section.hidden = false;
  get('resident-title').textContent = model.taxon;
  get('resident-habitat').textContent = model.habitat.name + (model.habitat.marine ? ' · Marine reptile' : ' · Dinosaur');
  get('resident-credit').textContent = model.credit;
  get('resident-credit').href = model.source;
  get('resident-download').href = model.file;
  get('resident-fossils').href = './?' + new URLSearchParams({ taxon: model.taxon });
  message.textContent = 'Loading 3D model…';
  section.scrollIntoView({ block: 'nearest' });
  try {
    const { showModel } = await import('./viewer.js');
    if (requestId !== request) return;
    currentViewer = showModel(target, model);
    const clips = await currentViewer.ready;
    if (requestId !== request) return;
    if (!clips?.length) throw new Error('Animated model has no ready clips');
    bindMovement(currentViewer, clips);
    select.disabled = play.disabled = false;
    message.textContent = 'Drag or use arrow keys to orbit. Use + and − to zoom.';
  } catch (error) {
    if (requestId !== request) return;
    currentViewer?.dispose();
    currentViewer = undefined;
    message.textContent = 'The model could not load. Select the resident again to retry or download the GLB.';
    console.error(error);
  }
}

selectors.push({ id: '', control: button('All habitats', () => chooseHabitat('')) });
get('habitats').append(selectors[0].control);
for (const habitat of habitats) {
  const control = button(habitat.name, () => chooseHabitat(habitat.id));
  get('habitats').append(control);
  selectors.push({ id: habitat.id, control });
  const marker = button(habitat.marker, () => chooseHabitat(habitat.id));
  marker.className = 'marker';
  const [x, y] = projectIsland(habitat.x, habitat.z);
  marker.style.left = x * 100 + '%';
  marker.style.top = y * 100 + '%';
  marker.style.setProperty('--habitat-color', habitat.color);
  marker.setAttribute('aria-label', habitat.name);
  marker.title = habitat.name;
  get('markers').append(marker);
  selectors.push({ id: habitat.id, control: marker });
}

for (const landmark of Object.values(parkLandmarks)) {
  const link=document.createElement('a');
  link.href='./island-reel.html?start='+landmark.reelTime;
  link.textContent=landmark.name;
  get('facility-views').append(link);
}

get('park-search').addEventListener('input', renderRoster);
paintIsland(get('island-map'));
renderRoster();

const residentName = new URLSearchParams(location.search).get('resident');
const requestedResident = residents.find(model => model.taxon === residentName);
if (requestedResident) {
  chooseHabitat(requestedResident.habitat.id);
  const control = [...get('residents').querySelectorAll('button')]
    .find(row => row.dataset.taxon === requestedResident.taxon);
  openResident(requestedResident, control);
}
