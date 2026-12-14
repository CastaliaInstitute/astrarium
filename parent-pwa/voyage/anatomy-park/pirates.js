import { drawPirateShip } from './pirate-ship.js';
import { docks } from './pancreas-activities.js';
import { createPirateQueue } from './pirate-queue.js?v=2';
import { createPirateCavern } from './pirate-cavern.js?v=2';
import { pancreasCourseLength } from '../pancreas-route.js';
import { drawCavern, drawEntrance, loadPirateScenery, paintScenicShip } from './pirate-scenery.js';

const canvas = document.querySelector('#ride-view');
const queueView = document.querySelector('#queue-view');
const queueActions = document.querySelector('#queue-actions');
const objective = document.querySelector('#objective');
const cargo = document.querySelector('#cargo');
const status = document.querySelector('#status');
const launch = document.querySelector('#launch');
const dockPanel = document.querySelector('#dock');
const dockTitle = document.querySelector('#dock-title');
const dockPrompt = document.querySelector('#dock-prompt');
const dockOptions = document.querySelector('#dock-options');
const dockFeedback = document.querySelector('#dock-feedback');
const dockDisplay = document.querySelector('#dock-display');
const dockIndicator = document.querySelector('#dock-indicator');
const dockNext = document.querySelector('#dock-next');
const dockSkip = document.querySelector('#dock-skip');
const settings = new URLSearchParams(location.search);
const demo = settings.has('demo');
const atlasToggle = document.querySelector('#atlas-toggle');
const atlasLegend = document.querySelector('#atlas-legend');
const rideActions = document.querySelector('#ride-actions');
const isletDock = docks.find(({ kind }) => kind === 'islets');
const finish = pancreasCourseLength;
const target = 6;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const cargoLanes = [0, -1, -1, 0, 1, 1, 0, -1, 1, 0];
const course = cargoLanes.flatMap((lane, index) => [
  { distance: 34 + index * 27, lane, crate: true },
  { distance: 34 + index * 27, lane: lane === 0 ? (index % 2 ? -1 : 1) : 0, crate: false }
]);
let cavern, scenery, ink;
try {
  cavern = createPirateCavern(canvas, course, docks, finish, demo);
} catch (error) {
  if (!error.message.includes('WebGL')) throw error;
  scenery = await loadPirateScenery();
  ink = canvas.getContext('2d');
}
let distance = 0, lane = 0, score = 0, previous, running = false, flash = 0;
const keys = new Set();
let drag = null, pointerLane = null;
let nextDock = 0, activity = null, round = 0;
let queue, inQueue = false, queueDirection;
let atlas, showingAtlas = false, atlasOrbit = 0, atlasDrag = null;

async function showAtlas() {
  if (!cavern) return;
  atlasToggle.disabled = true;
  try {
    if (!atlas) {
      const { loadPirateAtlas } = await import('./pirate-atlas.js');
      atlas = await loadPirateAtlas();
    }
    showingAtlas = !showingAtlas;
    atlasLegend.hidden = !showingAtlas;
    objective.hidden = showingAtlas;
    rideActions.hidden = showingAtlas;
    queueView.hidden = queueActions.hidden = showingAtlas || !inQueue;
    canvas.hidden = !showingAtlas && inQueue;
    dockPanel.hidden = showingAtlas || !activity;
    atlasToggle.setAttribute('aria-pressed', String(showingAtlas));
    atlasToggle.textContent = showingAtlas ? (inQueue ? 'Back to queue' : 'Back to ship') : 'Pancreas view';
  } catch {
    status.value = 'The reference anatomy could not load.';
  } finally {
    atlasToggle.disabled = false;
  }
}
atlasToggle.addEventListener('click', showAtlas);
atlasToggle.hidden = !cavern;

function atBoarding() {
  inQueue = false;
  queueDirection = undefined;
  queueView.hidden = queueActions.hidden = true;
  canvas.hidden = launch.hidden = launch.disabled = false;
  status.value = 'Ready to board';
  objective.textContent = 'Board your ship at the cavern entrance.';
  launch.focus();
}

function openQueue() {
  queue = createPirateQueue(queueView, atBoarding);
  if (!queue) {
    atBoarding();
    return;
  }
  inQueue = true;
  canvas.hidden = true;
  queueView.hidden = queueActions.hidden = false;
  queueView.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    queueDirection = event.key;
    queue.next(event.key);
  });
  queueView.addEventListener('blur', () => { queueDirection = undefined; });
  window.addEventListener('keyup', event => {
    if (event.key === queueDirection) queueDirection = undefined;
  });
  for (const direction of queueActions.querySelectorAll('[data-direction]')) {
    direction.addEventListener('click', () => queue.next(direction.dataset.direction));
  }
  document.querySelector('#follow-queue').addEventListener('click', () => {
    status.value = 'Walking to the boarding dock';
    queue.follow();
  });
}

function returnToShip() {
  dockPanel.hidden = true;
  activity = null;
  running = true;
  status.value = 'Underway';
  canvas.focus();
}

function showActivityEffect(question, solved) {
  dockDisplay.hidden = false;
  dockDisplay.toggleAttribute('data-solved', solved);
  let amount;
  if (activity.kind === 'enzymes') {
    dockIndicator.textContent = `${question.subject} · ${solved ? 'Broken into smaller pieces' : 'Large molecules'}`;
    amount = solved ? 32 : 86;
  } else if (activity.kind === 'buffer') {
    dockIndicator.textContent = solved ? 'Stomach acid · Buffered' : 'Stomach acid · High acidity';
    amount = solved ? 35 : 90;
  } else {
    const afterMeal = round === 0;
    dockIndicator.textContent = solved ? 'Blood glucose · Moving toward balance' :
      `Blood glucose · ${afterMeal ? 'High after a meal' : 'Falling between meals'}`;
    amount = solved ? 52 : afterMeal ? 87 : 20;
  }
  dockDisplay.style.setProperty('--amount',`${amount}%`);
}

function presentRound() {
  const question = activity.rounds[round];
  dockPrompt.textContent = question.prompt;
  dockFeedback.textContent = '';
  showActivityEffect(question, false);
  dockNext.hidden = true;
  dockOptions.replaceChildren();
  question.choices.forEach((choice, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = choice;
    button.onclick = () => {
      if (index !== question.correct) {
        dockFeedback.textContent = 'Try another answer.';
        return;
      }
      dockFeedback.textContent = question.result;
      showActivityEffect(question, true);
      for (const option of dockOptions.children) option.disabled = true;
      dockNext.hidden = false;
      dockNext.textContent = round + 1 < activity.rounds.length ? 'Next' : 'Continue sailing';
      dockNext.focus();
    };
    dockOptions.append(button);
  });
  dockOptions.firstElementChild.focus();
}

function visitDock(dock) {
  activity = dock;
  round = 0;
  running = false;
  keys.clear();
  drag = pointerLane = null;
  status.value = dock.name;
  dockTitle.textContent = dock.name;
  dockPanel.hidden = false;
  presentRound();
}

dockNext.onclick = () => {
  round++;
  if (round === activity.rounds.length) returnToShip();
  else presentRound();
};
dockSkip.onclick = returnToShip;
dockPanel.addEventListener('keydown', event => {
  if (event.key === 'Escape') returnToShip();
  if (event.key !== 'Tab') return;
  const choices = Array.from(dockPanel.querySelectorAll('button:not([hidden]):not(:disabled)'));
  const edge = event.shiftKey ? choices[0] : choices.at(-1);
  if (document.activeElement !== edge) return;
  event.preventDefault();
  (event.shiftKey ? choices.at(-1) : choices[0]).focus();
});

function start() {
  distance = lane = score = flash = nextDock = 0;
  activity = null;
  dockPanel.hidden = true;
  previous = undefined;
  for (const item of course) item.passed = false;
  objective.textContent = 'Steer around rocks, collect six enzyme crates, and visit the docks on your way to the duodenum.';
  status.value = demo ? 'Demo pilot at the helm' : 'Underway';
  cargo.hidden = false;
  cargo.value = 'Cargo 0 / 6';
  for (const id of ['left', 'right']) document.querySelector('#' + id).hidden = demo;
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
  if (!demo && docks[nextDock]?.distance <= distance) {
    visitDock(docks[nextDock++]);
    return;
  }
  if (distance < finish) return;
  running = false;
  const success = score >= target && Math.abs(lane) < .48;
  status.value = success ? `Docked · ${score} crates delivered`
    : score < target ? 'Too little cargo. Collect six crates and try again.' : 'Missed the dock. Line up with the center channel.';
  objective.textContent = 'The pancreatic duct carries digestive enzymes to the duodenum.';
  launch.hidden = false;
  launch.textContent = 'Replay';
  if (demo && parent !== window) parent.postMessage({ type: 'pirates-demo-finished' }, location.origin);
}

function center(at) {
  return 480 + 85 * Math.sin(at * .046) + 43 * Math.sin(at * .11);
}

function coursePoint(ahead, side = 0) {
  const scale = 1 / (1 + Math.max(-4, ahead) * .052);
  return [480 + (center(distance + ahead) - center(distance) + side * 152) * scale, (scenery.cavern ? 248 + 180 * scale : 135 + 300 * scale), scale];
}

function quad(a, b, c, d, color) {
  ink.fillStyle = color;
  ink.beginPath();
  ink.moveTo(...a.slice(0, 2));
  for (const point of [b, c, d]) ink.lineTo(...point.slice(0, 2));
  ink.closePath();
  ink.fill();
}

function drawIsletBank(time) {
  for (const [index, distanceAlong] of [-13, 5, 19].entries()) {
    const ahead = isletDock.distance + distanceAlong - distance;
    if (ahead < -8 || ahead > 94) continue;
    const [x,y,scale] = coursePoint(ahead, isletDock.shore * (2.7 + index*.41));
    ink.save();
    ink.translate(x,y - 22*scale);
    ink.scale(scale,scale);
    ink.strokeStyle = '#572342';
    ink.lineWidth = 13;
    ink.beginPath();
    ink.moveTo(-52,38);
    ink.bezierCurveTo(18,22,-14,-31,63,-31);
    ink.stroke();
    ink.strokeStyle = '#eb697b';
    ink.lineWidth = 5;
    ink.stroke();
    for (let pulse = 0; pulse < 4; pulse++) {
      const position = (time*.59 + pulse*.25) % 1;
      ink.fillStyle = '#ffd0bb';
      ink.beginPath();
      ink.arc(-43+99*position,34-64*position,2.8,0,Math.PI*2);
      ink.fill();
    }
    ink.fillStyle = '#3c2446';
    ink.beginPath();
    ink.ellipse(-8,-12,45,37,-.2,0,Math.PI*2);
    ink.fill();
    for (let i=0;i<23;i++) {
      const angle=i*2.39996323;
      const radius=5.9*Math.sqrt(i);
      const alpha=i%6===0;
      ink.fillStyle = alpha ? '#ee9e80' : '#aa91d0';
      ink.beginPath();
      ink.arc(-12+Math.cos(angle)*radius,-13+Math.sin(angle)*radius*.84,5.3+i%3,0,Math.PI*2);
      ink.fill();
      ink.fillStyle = alpha ? '#ad506f' : '#654b99';
      ink.beginPath();
      ink.arc(-11+Math.cos(angle)*radius,-14+Math.sin(angle)*radius*.84,2.6,0,Math.PI*2);
      ink.fill();
    }
    ink.restore();
  }
}

function draw(time) {
  canvas.dataset.position = String(distance);
  if (cavern) {
    cavern.draw(distance, lane, time, running, flash, Boolean(activity) || distance === finish);
    return;
  }
  const background = ink.createLinearGradient(0, 0, 0, 540);
  background.addColorStop(0, '#1b0f22');
  background.addColorStop(.52, '#713044');
  background.addColorStop(1, '#2f1529');
  ink.fillStyle = background;
  ink.fillRect(0, 0, 960, 540);
  const scenicRide = drawCavern(ink,scenery.cavern,distance,time);
  for (let z = 154; !scenicRide && z >= -3; z -= 2) {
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
      const timber = ink.createLinearGradient(0,y-30*s,0,y-4*s);
      timber.addColorStop(0,'#ffd18a');
      timber.addColorStop(.6,'#a46d39');
      timber.addColorStop(1,'#704330');
      ink.fillStyle = timber;
      ink.fillRect(x - 19*s, y - 30*s, 38*s, 26*s);
      ink.strokeStyle = '#6f402f';
      ink.lineWidth = Math.max(1, 3*s);
      ink.strokeRect(x - 15*s, y - 26*s, 30*s, 18*s);
    } else {
      quad([x-25*s,y],[x-9*s,y-42*s],[x+14*s,y-30*s],[x+29*s,y], '#3c2c39');
      quad([x-25*s,y],[x-9*s,y-42*s],[x+2*s,y-14*s],[x+5*s,y], '#766160');
    }
  }
  drawIsletBank(time);
  for (const station of docks) {
    const ahead = station.distance - distance;
    if (ahead < -4 || ahead > 88) continue;
    const [x,y,scale] = coursePoint(ahead, station.shore * 1.9);
    ink.fillStyle = '#442639';
    ink.fillRect(x-11*scale,y-58*scale,5*scale,59*scale);
    ink.fillRect(x+5*scale,y-58*scale,5*scale,59*scale);
    ink.fillStyle = '#f3bc72';
    ink.fillRect(x-68*scale,y-70*scale,136*scale,24*scale);
    ink.fillStyle = '#301d2c';
    ink.textAlign = 'center';
    ink.font = `bold ${Math.max(6,14*scale)}px system-ui`;
    ink.fillText(station.name,x,y-53*scale,125*scale);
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
  if (!paintScenicShip(ink,scenery.ship,x,y,time,flash,running)) drawPirateShip(ink,x,y,time,flash,running);
  ink.fillStyle = '#f1ba79';
  ink.fillRect(0,535,960 * distance / finish,5);
  drawEntrance(ink,scenery.entrance,distance,time);
}

function frame(now) {
  const dt = previous === undefined ? 0 : Math.min((now - previous) / 1000, .08);
  previous = now;
  if (showingAtlas) cavern.drawAtlas(atlas,distance,lane,now/1000,atlasOrbit);
  else if (inQueue) queue.update(dt, queueDirection);
  else {
    if (running) advance(dt);
    draw(now / 1000);
  }
  if (demo) canvas.dataset.distance = String(distance);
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
  if (showingAtlas) {
    atlasDrag = { id: event.pointerId, x: event.clientX, angle: atlasOrbit };
    canvas.setPointerCapture(event.pointerId);
    return;
  }
  if (!running || drag !== null || demo) return;
  drag = event.pointerId;
  canvas.setPointerCapture(drag);
  steerTo(event);
});
canvas.addEventListener('pointermove', event => {
  if (event.pointerId === atlasDrag?.id) atlasOrbit = atlasDrag.angle + (event.clientX-atlasDrag.x)*.013;
  else if (event.pointerId === drag) steerTo(event);
});
canvas.addEventListener('lostpointercapture', () => { pointerLane = drag = atlasDrag = null; });
if (demo) start();
else openQueue();
requestAnimationFrame(frame);
if (settings.get('view') === 'atlas') showAtlas();
