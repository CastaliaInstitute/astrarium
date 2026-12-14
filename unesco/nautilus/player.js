'use strict';
const { sites, chapters, fps, frames } = window.nautilusHeritage;
const $ = id => document.getElementById(id);
const film = $('film');
const filmError = $('film-error');
function showFilmError() {
  filmError.hidden = !film.error;
}
film.addEventListener('error', showFilmError);
showFilmError();
const map = $('map');
const ctx = map.getContext('2d');
const image = new Image();
const degree = Math.PI / 180;
const clock = sec => Math.floor(sec/60) + ':' + String(Math.floor(sec)%60).padStart(2,'0');
const catalogMap = document.createElement('canvas');
catalogMap.width = map.width;
catalogMap.height = map.height;
const backdrop = catalogMap.getContext('2d');
let selected = 0;
let lastButton;
function project(lat, lon) {
  return [(lon+180)/360*map.width, (90-lat)/180*map.height];
}
function globe(site) {
  const lat = site.latitude*degree, lon = site.longitude*degree;
  return [Math.cos(lat)*Math.cos(lon), Math.sin(lat), Math.cos(lat)*Math.sin(lon)];
}
function leg(draw, a, b, steps) {
  const u = globe(a), v = globe(b);
  const dot = Math.min(1, Math.max(-1, u.reduce((s,k,i) => s+k*v[i],0)));
  const angle = Math.acos(dot), span = Math.sin(angle);
  if (span < 1e-8) return;
  let previous;
  draw.beginPath();
  for (let i=0; i<=steps; i++) {
    const t = i/steps;
    const p = Math.sin(angle*(1-t))/span, q = Math.sin(angle*t)/span;
    const [x,y,z] = u.map((k,j) => p*k+q*v[j]);
    const next = project(Math.atan2(y,Math.hypot(x,z))/degree,Math.atan2(z,x)/degree);
    if (!previous || Math.abs(next[0]-previous[0]) > map.width/2) draw.moveTo(...next);
    else draw.lineTo(...next);
    previous = next;
  }
  draw.stroke();
}
function rebuildMap() {
  backdrop.fillStyle = '#142b43';
  backdrop.fillRect(0,0,map.width,map.height);
  if (image.complete && image.naturalWidth) {
    backdrop.globalAlpha = .68;
    backdrop.drawImage(image,0,0,map.width,map.height);
    backdrop.globalAlpha = 1;
  }
  backdrop.strokeStyle = '#acc4d52a';
  for (let lon=-150; lon<=150; lon+=30) {
    const [x] = project(0,lon);
    backdrop.beginPath(); backdrop.moveTo(x,0); backdrop.lineTo(x,map.height); backdrop.stroke();
  }
  for (let lat=-60; lat<=60; lat+=30) {
    const [,y] = project(lat,0);
    backdrop.beginPath(); backdrop.moveTo(0,y); backdrop.lineTo(map.width,y); backdrop.stroke();
  }
  if ($('all-legs').checked) {
    backdrop.strokeStyle = '#ffdc9d30';
    for (let i=1; i<sites.length; i++) leg(backdrop,sites[i-1],sites[i],9);
  }
  backdrop.fillStyle = '#f6ddab9e';
  for (const site of sites) {
    const [x,y] = project(site.latitude,site.longitude);
    backdrop.fillRect(x-1,y-1,2,2);
  }
  drawMap();
}
function drawMap() {
  ctx.drawImage(catalogMap,0,0);
  const site = sites[selected];
  if (selected) {
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#f1b66b';
    leg(ctx,sites[selected-1],site,28);
  }
  const [x,y] = project(site.latitude,site.longitude);
  ctx.beginPath(); ctx.arc(x,y,8,0,Math.PI*2);
  ctx.fillStyle = '#0a111b'; ctx.fill();
  ctx.strokeStyle = '#ffd49a'; ctx.stroke();
  ctx.beginPath(); ctx.arc(x,y,3,0,Math.PI*2);
  ctx.fillStyle = '#ffd49a'; ctx.fill();
}
function select(index,seek) {
  selected = index;
  const site = sites[index];
  $('stop-number').textContent = 'STOP '+site.stop+' / '+sites.length+' · '+clock(site.arrivalSeconds);
  $('stop-name').textContent = site.name;
  const basis = site.dateEvidence ? site.dateEvidence+' · approximate route anchor' : 'Inscribed '+site.inscribed;
  $('stop-dates').textContent = [chapters[site.chapter].name,basis,site.representative].filter(Boolean).join(' · ');
  $('unesco').href = site.unesco;
  $('inspect-stop').href = 'inspect/?site=' + encodeURIComponent(site.id);
  $('model-source').hidden = !site.detail;
  if (site.detail) $('model-source').href = site.detail.source;
  if (lastButton) lastButton.removeAttribute('aria-current');
  lastButton = $('roster').querySelector('[data-index="'+index+'"]');
  if (lastButton) lastButton.setAttribute('aria-current','true');
  if (seek) film.currentTime = site.arrivalSeconds;
  drawMap();
}
function createRoster() {
  const query = $('search').value.trim().toLocaleLowerCase();
  const period = $('chapter').value;
  const fragment = document.createDocumentFragment();
  for (const [index,site] of sites.entries()) {
    if (period !== '' && site.chapter !== Number(period)) continue;
    if (query && ![site.name,...site.countries,site.id].join(' ').toLocaleLowerCase().includes(query)) continue;
    const row = document.createElement('li'), button = document.createElement('button');
    button.type = 'button';
    button.dataset.index = index;
    const number = document.createElement('span'), name = document.createElement('span'), time = document.createElement('time');
    number.className = 'number';
    number.textContent = site.stop;
    name.textContent = site.name;
    time.textContent = clock(site.arrivalSeconds);
    button.append(number,name,time); row.append(button); fragment.append(row);
  }
  if (!fragment.childNodes.length) {
    const empty = document.createElement('li');
    empty.textContent = 'No matching properties';
    fragment.append(empty);
  }
  $('roster').replaceChildren(fragment);
  select(selected,false);
}
$('summary').textContent = sites.length.toLocaleString()+' properties · '+clock(frames/fps)+' flight · '+sites.filter(s=>s.detail).length+' close-range 3D flybys';
for (const period of chapters) $('chapter').add(new Option(period.name+' ('+period.count+')',period.index));
$('chapter').addEventListener('change',createRoster);
$('search').addEventListener('input',createRoster);
$('all-legs').addEventListener('change',rebuildMap);
$('roster').addEventListener('click',event => {
  const button = event.target.closest('button[data-index]');
  if (button) select(Number(button.dataset.index),true);
});
map.addEventListener('click',event => {
  const rect = map.getBoundingClientRect();
  const x = (event.clientX-rect.left)*map.width/rect.width, y = (event.clientY-rect.top)*map.height/rect.height;
  let best = 200, index = -1;
  sites.forEach((site,i) => {
    const [px,py] = project(site.latitude,site.longitude);
    const distance = (x-px)**2+(y-py)**2;
    if (distance<best) { best=distance; index=i; }
  });
  if (index>=0) select(index,true);
});
film.addEventListener('timeupdate',() => {
  let low=0,high=sites.length;
  while (low<high) {
    const mid=(low+high)>>>1;
    if (sites[mid].startFrame/fps>film.currentTime) high=mid;
    else low=mid+1;
  }
  const index=Math.max(0,high-1);
  if (index!==selected) select(index,false);
});
image.onload = rebuildMap;
image.src = 'earth.jpg';
rebuildMap();
createRoster();
