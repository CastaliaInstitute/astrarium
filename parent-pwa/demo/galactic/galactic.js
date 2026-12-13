const params = new URLSearchParams(location.search);
const focus = params.get('focus') === '1' ? params.get('target') : null;
const archive = '../../observations/';
const pillarsReference = 'https://science.nasa.gov/asset/webb/pillars-of-creation-hubble-and-webb-images-side-by-side/';
const webbCredit = 'NASA, ESA, CSA, STScI · Astrarium processing of MAST data';
const hubbleCredit = 'NASA, ESA, STScI · Astrarium processing of MAST data';
const feastCredit = 'ESA/Webb, NASA & CSA, A. Adamo (Stockholm University) and the FEAST JWST team';
const jemsReference = 'https://science.nasa.gov/asset/webb/webb-observations-of-hudf-nircam-image/';

function observation(id, label, band, image, detail, credit, source) {
  return { id, label, band, image, detail, credit, source };
}
function pillarWebb(id, label, band, image, detail) {
  return observation(id, label, band, archive + 'm16-jwst/' + image, detail, webbCredit, pillarsReference);
}
function pillarHubble(id, label, band, image, detail) {
  return observation(id, label, band, archive + 'm16-hst/' + image, detail, hubbleCredit, pillarsReference);
}
function deepWebb(id, label, band, image, detail) {
  return observation(id, label, band, archive + 'hudf12/' + image, detail, webbCredit, jemsReference);
}
const allTargets = [
  {
    id: 'pillars', label: 'Pillars', title: 'Pillars of Creation', location: 'Eagle Nebula · Milky Way',
    ratio: 1, reference: 'visible', alternate: 'infrared',
    filters: [
      pillarWebb('infrared', 'Webb NIRCam composite', '0.90–4.70 μm · 6 filters', 'm16-nircam-mast-composite.png',
        'Near-infrared light reveals stars embedded in the dust.'),
      pillarHubble('visible', 'Hubble WFC3 composite', '0.50–0.67 μm · 3 filters', 'm16-wfc3uvis-mast-composite.png',
        'Visible emission from ionized gas outlines the pillars and their surroundings.'),
      pillarHubble('f502n', 'Hubble F502N · [O III]', '0.502 μm · narrowband', 'm16-f502n-aligned.png',
        'A narrow view of an emission line from doubly ionized oxygen.'),
      pillarHubble('f657n', 'Hubble F657N · Hα + [N II]', '0.657 μm · narrowband', 'm16-f657n-aligned.png',
        'Ionized hydrogen and nitrogen emission traces the glow around the dust.'),
      pillarWebb('f090w', 'Webb F090W', '0.90 μm · wide', 'm16-f090w-aligned.png',
        'This short near-infrared band shows dense dust silhouettes and the brighter exposed stars.'),
      pillarWebb('f444w', 'Webb F444W', '4.44 μm · wide', 'm16-f444w-aligned.png',
        'Longer near-infrared light brings out different stars and structure within the dust.')
    ]
  },
  {
    id: 'm51', label: 'Whirlpool Galaxy', title: 'Whirlpool Galaxy',
    location: 'Messier 51 · About 27 million light-years away',
    ratio: 8792 / 3303, reference: 'nircam', alternate: 'miri',
    filters: [
      observation('nircam', 'Webb NIRCam composite', '1.15–4.44 μm · 8 bands', './assets/m51-nircam.jpg',
        'Stars and warm dust trace the galaxy’s spiral arms.', feastCredit, 'https://esawebb.org/images/potm2308b/'),
      observation('miri', 'Webb MIRI composite', '5.6 and 7.7 μm · 2 filters', './assets/m51-miri.jpg',
        'Mid-infrared light reveals dust filaments and cavities. Black wedges at the edges are outside the aligned image coverage.',
        feastCredit, 'https://esawebb.org/images/potm2308d/')
    ]
  },
  {
    id: 'deep-field', label: 'Ultra Deep Field', title: 'Ultra Deep Field',
    location: 'Fornax · A field of distant galaxies', ratio: 1, reference: 'hubble', alternate: 'webb',
    filters: [
      observation('hubble', 'Hubble XDF composite', '0.43–1.60 μm · 9 filters', archive + 'hudf12/hudf-xdf-composite.png',
        'Years of Hubble observations combine visible and near-infrared light in a small patch of sky.',
        hubbleCredit, 'https://archive.stsci.edu/hlsp/xdf'),
      deepWebb('webb', 'Webb JEMS composite', '1.82–4.80 μm · 5 filters', 'hudf-jwst-jems-composite.png',
        'Webb’s longer wavelengths reveal details beyond Hubble’s wavelength range in the same field.'),
      deepWebb('f182m', 'Webb F182M', '1.82 μm · medium band', 'hudf-jwst-f182m-aligned.png',
        'A shorter Webb band highlights objects and structures bright in this part of the infrared.'),
      deepWebb('f480m', 'Webb F480M', '4.80 μm · medium band', 'hudf-jwst-f480m-aligned.png',
        'Compare the same field at a longer wavelength. Brightness also depends on the exposure and display stretch.')
    ]
  }
];

const targets = allTargets.some(item => item.id === focus)
  ? allTargets.filter(item => item.id === focus) : allTargets;
const steps = [
  ['pillars', 'visible'], ['pillars', 'infrared'], ['pillars', 'f444w'],
  ['m51', 'nircam'], ['m51', 'miri'],
  ['deep-field', 'hubble'], ['deep-field', 'webb'], ['deep-field', 'f480m']
].filter(([id]) => targets.some(item => item.id === id));
const $ = id => document.getElementById(id);
const nav = $('targets'), filter = $('filter'), stage = $('stage');
const primary = $('primary'), secondary = $('secondary'), compare = $('compare');
const play = $('play'), fullscreen = $('fullscreen'), observatory = $('observatory');
nav.hidden = targets.length === 1;
const pictures = new Map();
let target, frame, selected, comparison = false, playing = false, timer, revision = 0, wipeRevision = 0;

function imageReady(src) {
  if (!pictures.has(src)) {
    const image = new Image();
    image.src = src;
    const ready = image.decode().catch(error => {
      pictures.delete(src);
      throw error;
    });
    pictures.set(src, ready);
  }
  return pictures.get(src);
}
function formatCredit(element, view) {
  element.textContent = view.credit;
  element.href = view.source;
}
function setWipe(value) {
  stage.style.setProperty('--wipe', value + '%');
}
async function showComparison() {
  const request = ++wipeRevision;
  secondary.hidden = $('wipeLine').hidden = $('secondaryCredit').hidden = true;
  $('comparison').hidden = !comparison;
  compare.setAttribute('aria-pressed', String(comparison));
  if (!comparison || !frame || selected !== frame) return;
  const other = target.filters.find(item => item.id === (frame.id === target.reference ? target.alternate : target.reference));
  $('leftLabel').textContent = other.label;
  $('rightLabel').textContent = frame.label;
  $('wipe').disabled = true;
  try {
    await imageReady(other.image);
    if (request !== wipeRevision) return;
    secondary.src = other.image;
    secondary.alt = `${target.title} through ${other.label}`;
    formatCredit($('secondaryCredit'), other);
    if (other.credit === frame.credit) $('secondaryCredit').textContent = other.label + ' source';
    secondary.hidden = $('wipeLine').hidden = $('secondaryCredit').hidden = false;
    $('wipe').disabled = false;
    setWipe($('wipe').value);
  } catch {
    if (request === wipeRevision) $('status').textContent = 'The comparison image could not load.';
  }
}

async function show(targetId, filterId, share = true) {
  const change = ++revision;
  target = targets.find(item => item.id === targetId) ?? targets[0];
  const view = target.filters.find(item => item.id === filterId) ?? target.filters[0];
  selected = view;
  for (const button of nav.children) button.setAttribute('aria-pressed', String(button.value === target.id));
  filter.replaceChildren(...target.filters.map(item => new Option(item.label, item.id)));
  filter.value = view.id;
  $('status').textContent = 'Loading observation…';
  showComparison();
  try {
    await imageReady(view.image);
    if (change !== revision) return false;
    frame = view;
    primary.src = view.image;
    primary.alt = `${target.title} through ${view.label}`;
    primary.hidden = false;
    stage.style.setProperty('--aspect', target.ratio);
    $('targetName').textContent = target.title;
    $('location').textContent = target.location;
    $('band').textContent = view.band;
    $('detail').textContent = view.detail;
    formatCredit($('primaryCredit'), view);
    $('status').textContent = '';
    if (playing) {
      observatory.classList.remove('playing');
      requestAnimationFrame(() => { if (playing && change === revision) observatory.classList.add('playing'); });
    }
    if (share) {
      const url = new URL(location.href);
      url.searchParams.set('target', target.id);
      url.searchParams.set('filter', view.id);
      url.searchParams.delete('play');
      history.replaceState(null, '', url);
    }
    showComparison();
    return true;
  } catch {
    if (change === revision) $('status').textContent = 'This observation could not load. Select another view to continue.';
    return false;
  }
}
let tourRun = 0, tourIndex = 0;
function stopTour(resume = false) {
  clearTimeout(timer);
  playing = false;
  tourRun++;
  if (!resume) tourIndex = 0;
  play.textContent = resume ? 'Resume tour' : 'Play tour';
  observatory.classList.remove('playing');
}
async function playStep(index, run) {
  if (!playing || run !== tourRun) return;
  if (index >= steps.length) return stopTour();
  tourIndex = index;
  const loaded = await show(...steps[index], false);
  if (!playing || run !== tourRun) return;
  const next = steps[index + 1];
  if (next) {
    const view = targets.find(item => item.id === next[0]).filters.find(item => item.id === next[1]);
    imageReady(view.image).catch(() => {});
  }
  timer = setTimeout(() => playStep(index + 1, run), loaded ? 6500 : 1000);
}
function startTour() {
  comparison = false;
  playing = true;
  play.textContent = 'Pause tour';
  playStep(tourIndex, ++tourRun);
}
function step(delta) {
  stopTour();
  const order = targets.flatMap(item => item.filters.map(view => [item.id, view.id]));
  const index = order.findIndex(pair => pair[0] === target.id && pair[1] === selected.id);
  show(...order[(index + delta + order.length) % order.length]);
}
for (const item of targets) {
  const button = document.createElement('button');
  button.type = 'button';
  button.value = item.id;
  button.textContent = item.label;
  button.addEventListener('click', () => { stopTour(); show(item.id); });
  nav.append(button);
}
play.addEventListener('click', () => playing ? stopTour(true) : startTour());
compare.addEventListener('click', () => {
  stopTour();
  comparison = !comparison;
  showComparison();
});
$('wipe').addEventListener('input', event => setWipe(event.target.value));
filter.addEventListener('change', () => { stopTour(); show(target.id, filter.value); });
$('previous').addEventListener('click', () => step(-1));
$('next').addEventListener('click', () => step(1));
if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
  fullscreen.hidden = false;
  fullscreen.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      $('status').textContent = 'Full screen is unavailable in this browser.';
    }
  });
  document.addEventListener('fullscreenchange', () => {
    fullscreen.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
  });
}
for (const control of [compare, filter, play, $('previous'), $('next')]) control.disabled = false;
if (params.get('play') === '1') startTour();
else show(params.get('target'), params.get('filter'), false);
