import { animatedModels } from './animated-models.js';

const get = id => document.getElementById(id);
const number = new Intl.NumberFormat();
const names = new Intl.DisplayNames(['en'], { type: 'region' });
const countryName = code => /^[A-Z]{2}$/.test(code || '') ? names.of(code) : code || '';
const periods = { Triassic: [201.4, 251.902], Jurassic: [143.1, 201.4], Cretaceous: [66, 143.1] };
const pageSize = 12;
const models = [
  {
    credit: 'Smithsonian National Museum of Natural History', taxon: 'Triceratops horridus', label: 'Triceratops horridus · mounted skeleton', file: 'triceratops.glb',
    source: 'https://3d.si.edu/object/3d/d8c623be-4ebc-11ea-b77f-2e728ce88125',
  },
  {
    credit: 'Smithsonian National Museum of Natural History', taxon: 'Stegosaurus stenops', label: 'Stegosaurus stenops · tail spike', file: 'stegosaurus.glb',
    source: 'https://3d.si.edu/object/3d/stegosaurus-stenops-marsh-1887-b-tail-spike%3A49a64b98-2d21-4d9b-a1e0-b0360fcb9e2d',
  },
  ...[
    ['Tyrannosaurus rex', 'tyrannosaurus-rex'],
    ['Stegosaurus', 'stegosaurus'],
    ['Diplodocus', 'diplodocus'],
    ['Velociraptor', 'velociraptor'],
    ['Spinosaurus', 'spinosaurus'],
    ['Mosasaurus', 'mosasaurus', 'mosasaur'],
    ['Plesiosaurus', 'plesiosaurus', 'plesiosaur'],
    ['Ichthyosaurus', 'ichthyosaurus', 'ichthyosaur'],
  ].map(([taxon, slug, group]) => ({
    taxon, label: taxon + (group ? ' · marine reptile' : '') + ' · artistic reconstruction', credit: 'Mint',
    file: slug + '-reconstruction.glb', source: 'https://mint.gg/free-3d-models/' + slug,
  })),
];

const staticModelCount = models.length;
models.push(...animatedModels);

const residentModels = new Map();
for (const [index, model] of models.entries()) {
  if (model.animated) residentModels.set(model.taxon, index);
}
const taxonPicker = get('taxon');
const woodlandPark = new Set([
  'Anzu', 'Bambiraptor', 'Baryonyx', 'Brachiosaurus', 'Brontosaurus', 'Daspletosaurus',
  'Dromaeosaurus', 'Edmontosaurus', 'Pachycephalosaurus', 'Styracosaurus', 'Triceratops', 'Tyrannosaurus rex',
]);

function matchesTaxon(occurrence, taxon) {
  if (taxon === 'woodland-park') return woodlandPark.has(occurrence.taxon) || woodlandPark.has(occurrence.genus);
  return !taxon || occurrence.taxon === taxon || occurrence.genus === taxon;
}

const museum = document.createElement('optgroup');
museum.label = 'Woodland Park · past and present exhibits';
museum.append(new Option('All Woodland Park dinosaurs', 'woodland-park'));
for (const taxon of woodlandPark) museum.append(new Option(taxon, taxon));
const residents = document.createElement('optgroup');
residents.label = 'Other park residents';
for (const taxon of [...residentModels.keys()].sort((a, b) => a.localeCompare(b))) {
  if (!woodlandPark.has(taxon)) residents.append(new Option(taxon, taxon));
}
taxonPicker.append(museum, residents);
const query = new URLSearchParams(location.search);
const requestedTaxon = query.get('taxon');
if (requestedTaxon && [...taxonPicker.options].some(option => option.value === requestedTaxon)) taxonPicker.value = requestedTaxon;
const groupPicker = get('group');
if ([...groupPicker.options].some(option => option.value === query.get('group'))) {
  groupPicker.value = query.get('group');
}

let catalog = [];
let matches = [];
let points = [];
let selected;
let page = 0;
const map = get('map');
const ctx = map.getContext('2d');
const baseMap = new Image();
baseMap.onload = drawMap;
baseMap.src = '../observations/earth-blue-marble.webp';
const siteName = site => site.name || 'PBDB collection ' + site.id;
const locationName = site => [site.region, countryName(site.country)].filter(Boolean).join(', ');
const siteUrl = site => 'https://paleobiodb.org/data1.2/colls/single.json?id=' + site.id + '&show=loc,strat';

function element(tag, value) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  return node;
}

function link(label, href) {
  const node = element('a', label);
  node.href = href;
  return node;
}

function drawMap() {
  ctx.fillStyle = '#14232c';
  ctx.fillRect(0, 0, map.width, map.height);
  if (baseMap.naturalWidth) {
    ctx.globalAlpha = .62;
    ctx.drawImage(baseMap, 0, 0, map.width, map.height);
    ctx.globalAlpha = 1;
  }
  ctx.fillStyle = '#f4ca74';
  for (const { x, y } of points) ctx.fillRect(x - 1, y - 1, 2, 2);
  const point = points.find(entry => entry.site === selected);
  if (!point) return;
  ctx.strokeStyle = '#fff3d5';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(point.x, point.y, 7, 0, 2 * Math.PI);
  ctx.stroke();
}

const groupNames = { dinosaur: 'Dinosaur', mosasaur: 'Mosasaur', plesiosaur: 'Plesiosaur', ichthyosaur: 'Ichthyosaur' };
const evidenceNames = { trace: 'Trace fossil', swim: 'Swim trace' };
const marineGroups = new Set(['mosasaur', 'plesiosaur', 'ichthyosaur']);
const occurrenceLabel = occurrence => evidenceNames[occurrence.evidence] || groupNames[occurrence.group];

function inGroup(occurrence, group) {
  if (group === 'spinosaurus') return occurrence.genus === 'Spinosaurus' || occurrence.taxon === 'Spinosaurus';
  if (group === 'marine') return marineGroups.has(occurrence.group);
  if (group === 'trace') return occurrence.group === 'dinosaur' && Boolean(occurrence.evidence);
  if (group === 'swim') return occurrence.evidence === 'swim';
  return occurrence.group === group;
}

function filter() {
  const taxon = taxonPicker.value;
  get('park-resident-link').hidden = !residentModels.has(taxon);
  if (residentModels.has(taxon)) get('view-park-resident').href = './island.html?' + new URLSearchParams({ resident: taxon });
  const terms = get('search').value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const country = get('country').value;
  const group = groupPicker.value;
  const period = periods[get('period').value];
  matches = catalog.filter(site => {
    if (country && site.country !== country) return false;
    if (period && !(site.olderMa > period[0] && site.youngerMa < period[1])) return false;
    site.visibleOccurrences = site.occurrences.filter(occurrence =>
      (!group || inGroup(occurrence, group)) &&
      matchesTaxon(occurrence, taxon));
    if (!site.visibleOccurrences.length) return false;
    return terms.every(term => site.locationSearch.includes(term) || site.visibleOccurrences.some(occurrence =>
      [occurrence.taxon, occurrence.genus, occurrenceLabel(occurrence), occurrence.description].join(' ').toLowerCase().includes(term)));
  });
  points = matches.filter(site => Number.isFinite(site.lat) && Number.isFinite(site.lon)).map(site => ({
    site, x: (site.lon + 180) / 360 * map.width, y: (90 - site.lat) / 180 * map.height,
  }));
  page = 0;
  if (!matches.includes(selected)) {
    selected = undefined;
    get('detail').replaceChildren(element('p', 'Select a collection to see its age, formation, and fossil evidence.'));
  }
  if (selected) showDetail(selected);
  get('summary').textContent = [
    number.format(matches.length) + ' collections',
    number.format(matches.reduce((sum, site) => sum + site.visibleOccurrences.length, 0)) + ' occurrences',
    number.format(points.length) + ' mapped collections',
  ].join(' · ');
  renderList();
  drawMap();
}

function renderList() {
  const results = matches.slice(page * pageSize, (page + 1) * pageSize).map(site => {
    const row = element('li');
    const button = element('button', siteName(site));
    button.setAttribute('aria-current', String(site === selected));
    button.append(element('small', [locationName(site), site.formation].filter(Boolean).join(' · ')));
    button.onclick = () => selectSite(site);
    row.append(button);
    return row;
  });
  get('results').replaceChildren(...results);
  const pages = Math.ceil(matches.length / pageSize);
  get('page').textContent = pages ? 'Page ' + number.format(page + 1) + ' of ' + number.format(pages) : 'No matches';
  get('prev').disabled = page === 0;
  get('next').disabled = page + 1 >= pages;
}

function showDetail(site) {
  const detail = get('detail');
  const intervals = [...new Set([site.earlyInterval, site.lateInterval].filter(Boolean))].join(' to ');
  const ages = Number.isFinite(site.olderMa) && Number.isFinite(site.youngerMa)
    ? site.olderMa + '–' + site.youngerMa + ' million years ago' : '';
  const byTaxon = new Map();
  for (const occurrence of site.visibleOccurrences) {
    if (!byTaxon.has(occurrence.taxon)) byTaxon.set(occurrence.taxon, []);
    byTaxon.get(occurrence.taxon).push(occurrence);
  }
  const taxa = [...byTaxon.keys()].sort();
  const list = element('ul');
  for (const taxon of taxa) {
    const occurrences = byTaxon.get(taxon);
    const groups = [...new Set(occurrences.map(occurrenceLabel))];
    const row = element('li', taxon + ' · ' + groups.join(', '));
    for (const description of new Set(occurrences.map(occurrence => occurrence.description).filter(Boolean))) {
      row.append(element('small', description));
    }
    const bodyRecords = occurrences.filter(occurrence => !occurrence.evidence);
    const genera = new Set(bodyRecords.map(occurrence => occurrence.genus));
    for (const [index, model] of models.entries()) {
      if (!bodyRecords.length || (model.taxon !== taxon && !genera.has(model.taxon))) continue;
      const button = element('button', model.animated ? 'Play animation' : model.credit === 'Mint' ? 'View reconstruction' : 'View specimen');
      button.onclick = () => {
        get('model').value = index;
        updateModel();
        get('models-heading').scrollIntoView({ block: 'start' });
        get('load-model').focus({ preventScroll: true });
        loadModel();
      };
      row.append(' ', button);
    }
    list.append(row);
  }
  detail.replaceChildren(element('h3', siteName(site)),
    element('p', [locationName(site), site.formation, site.member].filter(Boolean).join(' · ') || 'Location details unavailable'),
    element('p', [intervals, ages].filter(Boolean).join(' · ') || 'Age unavailable'),
    ...[site.locationNote, site.studyNote].filter(Boolean).map(note => element('p', note)),
    ...(Number.isInteger(site.id) ? [link('PBDB collection record', siteUrl(site))] : []),
    ...(site.publication ? [link('Published tracksite study', site.publication)] : []),
    list);
}

function selectSite(site, fromMap = false) {
  selected = site;
  showDetail(site);
  if (fromMap) {
    page = Math.floor(matches.indexOf(site) / pageSize);
    renderList();
  } else {
    for (const [index, button] of [...get('results').querySelectorAll('button')].entries()) {
      button.setAttribute('aria-current', String(matches[page * pageSize + index] === site));
    }
  }
  drawMap();
}

map.addEventListener('click', event => {
  const rect = map.getBoundingClientRect();
  const scale = rect.width / map.width;
  const x = (event.clientX - rect.left) / scale;
  const y = (event.clientY - rect.top) / scale;
  let nearest;
  let distance = 12 / scale;
  for (const point of points) {
    const delta = Math.hypot(point.x - x, point.y - y);
    if (delta < distance) {
      nearest = point;
      distance = delta;
    }
  }
  if (nearest) selectSite(nearest.site, true);
});
get('prev').onclick = () => { page--; renderList(); };
get('next').onclick = () => { page++; renderList(); };
get('search').addEventListener('input', filter);
taxonPicker.addEventListener('change', () => {
  const url = new URL(location.href);
  if (taxonPicker.value) url.searchParams.set('taxon', taxonPicker.value);
  else url.searchParams.delete('taxon');
  history.replaceState(history.state, '', url);
  filter();
});
for (const id of ['country', 'group', 'period']) get(id).addEventListener('change', filter);

async function loadCatalog() {
  try {
    const response = await fetch('./collections.json');
    if (!response.ok) throw new Error('Could not download collections');
    const snapshot = await response.json();
    catalog = snapshot.collections;
    for (const site of catalog) {
      site.locationSearch = [site.id, siteName(site), site.alias, site.formation, site.member, locationName(site)]
        .join(' ').toLowerCase();
    }
    const countries = [...new Set(catalog.map(site => site.country).filter(Boolean))];
    countries.sort((a, b) => countryName(a).localeCompare(countryName(b)));
    for (const code of countries) get('country').add(new Option(countryName(code), code));
    get('snapshot').textContent = '· snapshot ' + snapshot.snapshotDate + ' UTC';
    filter();
    const site = matches.find(site => String(site.id) === query.get('site'));
    if (site) selectSite(site, true);
  } catch (error) {
    console.error(error);
    get('summary').textContent = 'The fossil catalog could not load. Reload the page to retry.';
  }
}

let disposeViewer;
let modelRequest = 0;
function updateModel() {
  modelRequest++;
  disposeViewer?.();
  disposeViewer = undefined;
  get('viewer').hidden = true;
  get('animation-controls').hidden = true;
  get('animation-play').onclick = null;
  get('animation').onchange = null;
  get('model-status').textContent = '';
  get('load-model').disabled = false;
  const model = models[get('model').value];
  get('model-credit').replaceChildren(link(model.credit, model.source),
    ' · CC0 · ', link('Download GLB', model.file));
}

async function loadModel() {
  const request = ++modelRequest;
  const model = models[get('model').value];
  get('load-model').disabled = true;
  get('model-status').textContent = 'Loading ' + model.taxon + '…';
  try {
    const { showModel } = await import('./viewer.js');
    if (request !== modelRequest) return;
    const viewer = get('viewer');
    viewer.hidden = false;
    const session = showModel(viewer, model);
    disposeViewer = session.dispose;
    const clips = await session.ready;
    if (request === modelRequest) {
      if (clips?.length) bindAnimation(session, clips);
      get('model-status').textContent = 'Drag or use arrow keys to rotate. Scroll or press + and − to zoom.';
    }
  } catch (error) {
    if (request !== modelRequest) return;
    updateModel();
    get('model-status').textContent = 'The interactive viewer could not load. The museum viewer and GLB download are available above.';
    console.error(error);
  }
}

function bindAnimation(session, clips) {
  const picker = get('animation');
  const button = get('animation-play');
  picker.replaceChildren(...clips.map((name, index) => new Option(name || 'Clip ' + (index + 1), index)));
  const idle = clips.findIndex(name => /idle/i.test(name));
  picker.value = String(Math.max(idle, 0));
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  function sync() {
    if (playing) session.play(Number(picker.value), () => {
      playing = false;
      button.textContent = 'Play';
    });
    else session.pause();
    button.textContent = playing ? 'Pause' : 'Play';
  }
  picker.onchange = () => { playing = true; sync(); };
  button.onclick = () => { playing = !playing; sync(); };
  get('animation-controls').hidden = false;
  sync();
}

const animatedGroup = element('optgroup');
animatedGroup.label = 'Animated models';
const staticGroup = element('optgroup');
staticGroup.label = 'Scans and still reconstructions';
models.forEach((model, index) => {
  const group = model.animated ? animatedGroup : staticGroup;
  group.append(new Option(model.label, index));
});
get('model').append(animatedGroup, staticGroup);
get('model').value = String(residentModels.get(taxonPicker.value) ?? staticModelCount);
get('model').onchange = updateModel;
get('load-model').onclick = loadModel;
updateModel();
drawMap();
loadCatalog();
