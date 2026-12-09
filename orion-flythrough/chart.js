const canvas = document.querySelector('#sky');
const ctx = canvas.getContext('2d');
const play = document.querySelector('#play');
const home = document.querySelector('#home');
const depth = document.querySelector('#depth');
const distance = document.querySelector('#distance');
const imageToggle = document.querySelector('#image');
const details = document.querySelector('#details');
const plate = new Image();
const radians = Math.PI / 180;
const plateDistance = 1400;
const plateWidth = 2 * plateDistance * Math.tan(120 / 3600 * radians);
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);
const smooth = t => t * t * (3 - 2 * t);
let stars = [];
let shown = [];
let selected = null;
let frameRequest = 0;
let playing = false;
let width, height;

function localBasis([ra, dec]) {
  ra *= radians;
  dec *= radians;
  return [
    [-Math.sin(ra), Math.cos(ra), 0],
    [-Math.sin(dec) * Math.cos(ra), -Math.sin(dec) * Math.sin(ra), Math.cos(dec)],
    [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)]
  ];
}

function render() {
  const z = Number(depth.value);
  distance.textContent = `${z.toLocaleString(undefined, {maximumFractionDigits: 1})} ly`;
  const near = smooth(Math.max(0, Math.min(1, (z - 650) / 750)));
  const x = near * 1.4 * Math.sin(z / 160);
  const y = near * 0.45;
  const fov = (2.9 + near * 13) * radians;
  const focal = width / (2 * Math.tan(fov / 2));
  ctx.fillStyle = '#03060c';
  ctx.fillRect(0, 0, width, height);
  shown = [];

  const project = ([sx, sy, sz]) => [
    width / 2 + focal * (sx - x) / (sz - z),
    height / 2 - focal * (sy - y) / (sz - z)
  ];
  const drawPlate = () => {
    if (!imageToggle.checked || !plate.complete || !plate.naturalWidth || z >= plateDistance) return;
    const [left, top] = project([-plateWidth / 2, plateWidth / 2, plateDistance]);
    const size = focal * plateWidth / (plateDistance - z);
    ctx.save();
    ctx.globalAlpha = 0.76 * Math.min(1, (plateDistance - z) / 2);
    ctx.drawImage(plate, left, top, size, size);
    if (size < 30) {
      ctx.strokeStyle = '#719ab6';
      ctx.strokeRect(left + size / 2 - 5, top + size / 2 - 5, 10, 10);
    }
    ctx.restore();
  };

  let planeDrawn = false;
  for (const star of stars) {
    const separation = star.xyz[2] - z;
    if (!planeDrawn && star.xyz[2] < plateDistance) {
      drawPlate();
      planeDrawn = true;
    }
    if (separation < 0.15) continue;
    const [sx, sy] = project(star.xyz);
    if (sx < 0 || sx > width || sy < 0 || sy > height) continue;
    const brightness = Math.max(0.25, Math.min(1, 1.24 - (star.gMag ?? 18) * 0.043 + Math.log(star.distanceLy / separation) * 0.16));
    const radius = 0.7 + 1.9 * brightness;
    const warm = Math.min(1, Math.max(0, (star.bpRp ?? 0.6) / 2));
    ctx.globalAlpha = brightness;
    ctx.fillStyle = `rgb(255, ${Math.round(238 - warm * 20)}, ${Math.round(248 - warm * 80)})`;
    ctx.beginPath();
    ctx.arc(sx, sy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (star === selected) {
      ctx.strokeStyle = '#72ddff';
      ctx.beginPath();
      ctx.arc(sx, sy, 7, 0, Math.PI * 2);
      ctx.stroke();
    }
    shown.push({sx, sy, star});
  }
  if (!planeDrawn) drawPlate();
  ctx.fillStyle = '#dbeaff';
  ctx.font = '13px system-ui';
  ctx.fillText(z ? 'Looking toward Orion from the flight path' : 'Earth · toward the Orion Nebula', 16, 24);
  ctx.fillText(`${shown.length.toLocaleString()} matched stars in view`, 16, height - 17);
}

function stop() {
  cancelAnimationFrame(frameRequest);
  frameRequest = 0;
  playing = false;
  play.textContent = Number(depth.value) === 0 ? 'Fly from Earth' : 'Resume flight';
}

play.addEventListener('click', () => {
  if (playing) return stop();
  let start = Number(depth.value);
  if (start >= 1800) start = 0;
  playing = true;
  play.textContent = 'Pause flight';
  let previous;
  const tick = now => {
    if (previous !== undefined) start = Math.min(1800, start + Math.min(0.05, (now - previous) / 1000) * 85);
    previous = now;
    depth.value = start;
    render();
    if (start < 1800) frameRequest = requestAnimationFrame(tick);
    else stop();
  };
  frameRequest = requestAnimationFrame(tick);
});
home.addEventListener('click', () => {
  depth.value = 0;
  stop();
  render();
});
depth.addEventListener('input', () => { stop(); render(); });
imageToggle.addEventListener('change', render);
plate.addEventListener('load', render);
plate.src = 'roman-orion.png';
canvas.addEventListener('click', event => {
  const rect = canvas.getBoundingClientRect();
  let nearest = 12;
  let candidate;
  for (const item of shown) {
    const gap = Math.hypot(item.sx + rect.left - event.clientX, item.sy + rect.top - event.clientY);
    if (gap < nearest) {
      nearest = gap;
      candidate = item.star;
    }
  }
  if (!candidate) return;
  selected = candidate;
  const estimate = Math.round(selected.distanceLy).toLocaleString();
  const error = Math.round(selected.distanceErrorLy).toLocaleString();
  details.textContent = `Gaia DR3 ${selected.gaia} · ${estimate} ± ${error} ly · Roman ${selected.romanFilters.join(', ')}`;
  render();
});
new ResizeObserver(() => {
  const rect = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  width = rect.width;
  height = rect.height;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  render();
}).observe(canvas);

try {
  const response = await fetch('roman-orion-3d.json');
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const catalog = await response.json();
  const basis = localBasis(catalog.center);
  stars = catalog.stars.map(star => ({...star, xyz: basis.map(vector => dot(vector, star.positionLy))}));
  stars.sort((a, b) => b.xyz[2] - a.xyz[2]);
  details.textContent = `${stars.length.toLocaleString()} Roman-detected stars with Gaia distances. Select a star to inspect it.`;
  play.disabled = home.disabled = depth.disabled = false;
  render();
} catch (error) {
  details.textContent = `Could not load the star catalog. ${error.message}`;
}
