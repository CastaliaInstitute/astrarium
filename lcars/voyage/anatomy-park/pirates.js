const canvas = document.querySelector('canvas');
const ink = canvas.getContext('2d');
const cargo = document.querySelector('#cargo');
const status = document.querySelector('#status');
const launch = document.querySelector('#launch');
const demo = new URLSearchParams(location.search).has('demo');
const finish = 320;
const target = 6;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const cargoLanes = [0, -1, -1, 0, 1, 1, 0, -1, 1, 0];
const course = cargoLanes.flatMap((lane, index) => [
  { distance: 34 + index * 27, lane, crate: true },
  { distance: 34 + index * 27, lane: lane === 0 ? (index % 2 ? -1 : 1) : 0, crate: false }
]);
let distance = 0, lane = 0, score = 0, previous, running = false, flash = 0;
const keys = new Set();
let drag = null, pointerLane = null;

function start() {
  distance = lane = score = flash = 0;
  previous = undefined;
  for (const item of course) item.passed = false;
  document.querySelector('#objective').textContent = 'Collect six enzyme crates and deliver them to the duodenum. Avoid the rocks.';
  status.value = demo ? 'Demo pilot at the helm' : 'Underway';
  cargo.value = 'Cargo 0 / 6';
  launch.hidden = true;
  running = true;
  if (!demo) canvas.focus();
}

function advance(dt) {
  const next = course.find(item => item.crate && !item.passed);
  const steer = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft'));
  const desired = demo ? next?.lane ?? 0 : pointerLane ?? clamp(lane + steer * dt * 2.5, -1.35, 1.35);
  lane += clamp(desired - lane, -dt * 2.8, dt * 2.8);
  flash = Math.max(0, flash - dt);
  distance = Math.min(finish, distance + dt * (flash > 0 ? 8 : 12));
  for (const item of course) {
    if (item.passed || item.distance > distance) continue;
    item.passed = true;
    if (Math.abs(lane - item.lane) > .37) continue;
    if (item.crate) {
      score++;
      cargo.value = `Cargo ${score} / ${target}`;
    } else {
      score = Math.max(0, score - 1);
      cargo.value = `Cargo ${score} / ${target}`;
      flash = .65;
      status.value = 'Rock strike. One crate lost.';
    }
  }
  if (distance < finish) return;
  running = false;
  const success = score >= target && Math.abs(lane) < .48;
  status.value = success ? `Docked · ${score} crates delivered`
    : score < target ? 'Too little cargo. Collect six crates and try again.' : 'Missed the dock. Line up with the center channel.';
  document.querySelector('#objective').textContent = 'The pancreatic duct carries digestive enzymes to the duodenum.';
  launch.hidden = false;
  launch.textContent = 'Replay';
  if (demo && parent !== window) parent.postMessage({ type: 'pirates-demo-finished' }, location.origin);
}

function center(at) {
  return 480 + 85 * Math.sin(at * .046) + 43 * Math.sin(at * .11);
}

function coursePoint(ahead, side = 0) {
  const scale = 1 / (1 + Math.max(-4, ahead) * .052);
  return [480 + (center(distance + ahead) - center(distance) + side * 152) * scale, 135 + 300 * scale, scale];
}

function quad(a, b, c, d, color) {
  ink.fillStyle = color;
  ink.beginPath();
  ink.moveTo(...a.slice(0, 2));
  for (const point of [b, c, d]) ink.lineTo(...point.slice(0, 2));
  ink.closePath();
  ink.fill();
}

function draw(time) {
  const background = ink.createLinearGradient(0, 0, 0, 540);
  background.addColorStop(0, '#1b0f22');
  background.addColorStop(.52, '#713044');
  background.addColorStop(1, '#2f1529');
  ink.fillStyle = background;
  ink.fillRect(0, 0, 960, 540);
  for (let z = 154; z >= -3; z -= 2) {
    const p = side => coursePoint(z, side), q = side => coursePoint(z + 2, side);
    const ripple = Math.floor((distance + z) / 5) % 2;
    quad(p(-3.8),p(-1.65),q(-1.65),q(-3.8),ripple ? '#823948' : '#713040');
    quad(p(1.65),p(3.8),q(3.8),q(1.65),ripple ? '#743144' : '#652c3d');
    quad(p(-1.65),p(1.65),q(1.65),q(-1.65),ripple ? '#358978' : '#2c7e72');
    // Islands separate the branch channels before they merge at the next fork.
    const fork = Math.sin((distance + z) * Math.PI / 27) ** 8;
    if (fork > .42 && distance + z < finish - 14) {
      const side = Math.floor((distance + z) / 27) % 2 ? -.52 : .52;
      const width = (fork - .42) * .34;
      quad(p(side-width),p(side+width),q(side+width),q(side-width),'#a55354');
    }
  }
  for (const item of [...course].reverse()) {
    const ahead = item.distance - distance;
    if (item.passed || ahead > 115) continue;
    const [x,y,s] = coursePoint(ahead, item.lane);
    if (item.crate) {
      ink.fillStyle = '#3e2d37';
      ink.fillRect(x - 23*s, y - 34*s, 46*s, 36*s);
      ink.fillStyle = '#ffc878';
      ink.fillRect(x - 19*s, y - 30*s, 38*s, 26*s);
      ink.strokeStyle = '#7e4734';
      ink.lineWidth = Math.max(1, 3*s);
      ink.strokeRect(x - 15*s, y - 26*s, 30*s, 18*s);
    } else {
      quad([x-25*s,y],[x-9*s,y-42*s],[x+14*s,y-30*s],[x+29*s,y], '#512d42');
    }
  }
  const dock = finish - distance;
  if (dock < 110) {
    const [x,y,s] = coursePoint(dock);
    ink.fillStyle = '#e5ac67';
    ink.fillRect(x-79*s,y-85*s,158*s,24*s);
    ink.fillRect(x-78*s,y-61*s,5*s,66*s);
    ink.fillRect(x+73*s,y-61*s,5*s,66*s);
    ink.fillStyle = '#311b2d';
    ink.textAlign = 'center';
    ink.font = `bold ${Math.max(7, 16*s)}px system-ui`;
    ink.fillText('DUODENUM DOCK',x,y-68*s);
  }
  const [x,y] = coursePoint(0,lane);
  ink.save();
  ink.translate(x,y+17);
  ink.rotate(Math.sin(time * 4) * .028);
  quad([-39,10],[-28,-19],[28,-19],[39,10], flash ? '#fa8263' : '#683d3e');
  quad([-31,3],[0,-36],[31,3],[0,18], '#ce8958');
  ink.strokeStyle = '#442b3a';
  ink.lineWidth = 5;
  ink.beginPath();
  ink.moveTo(0,4);
  ink.lineTo(0,-84);
  ink.stroke();
  quad([-4,-81],[32,-64],[29,-35],[-4,-39],'#fff0c7');
  ink.restore();
  ink.fillStyle = '#f1ba79';
  ink.fillRect(0,535,960 * distance / finish,5);
}

function frame(now) {
  if (running && previous !== undefined) advance(Math.min((now - previous) / 1000, .08));
  previous = now;
  draw(now / 1000);
  requestAnimationFrame(frame);
}

launch.addEventListener('click', start);
for (const key of ['ArrowLeft', 'ArrowRight']) {
  const button = document.querySelector(key === 'ArrowLeft' ? '#left' : '#right');
  if (demo) button.hidden = true;
  button.addEventListener('pointerdown', event => {
    button.setPointerCapture(event.pointerId);
    keys.add(key);
  });
  button.addEventListener('lostpointercapture', () => keys.delete(key));
  button.addEventListener('click', event => {
    if (event.detail === 0) lane = clamp(lane + (key === 'ArrowLeft' ? -.35 : .35), -1.35, 1.35);
  });
}
canvas.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  keys.add(event.key);
});
window.addEventListener('keyup', event => keys.delete(event.key));
window.addEventListener('blur', () => { keys.clear(); pointerLane = drag = null; });
function steerTo(event) {
  const area = canvas.getBoundingClientRect();
  pointerLane = clamp(((event.clientX - area.left) / area.width - .5) * 960 / 152, -1.35, 1.35);
}
canvas.addEventListener('pointerdown', event => {
  if (!running || drag !== null || demo) return;
  drag = event.pointerId;
  canvas.setPointerCapture(drag);
  steerTo(event);
});
canvas.addEventListener('pointermove', event => { if (event.pointerId === drag) steerTo(event); });
canvas.addEventListener('lostpointercapture', () => { pointerLane = drag = null; });
if (demo) start();
requestAnimationFrame(frame);
