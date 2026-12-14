import { drawPirateShip } from './pirate-ship.js';
import { sceneAlongRide, scenes } from './pancreas-scenes.js';
import { createPirateQueue } from './pirate-queue.js?v=2';
import { createPirateCavern } from './pirate-cavern.js?v=3';
import { pancreasCourseLength } from '../pancreas-route.js';
import { drawCavern, drawEntrance, loadPirateScenery, paintScenicShip } from './pirate-scenery.js';

const canvas = document.querySelector('#ride-view');
const queueView = document.querySelector('#queue-view');
const queueActions = document.querySelector('#queue-actions');
const objective = document.querySelector('#objective');
const status = document.querySelector('#status');
const launch = document.querySelector('#launch');
const pause = document.querySelector('#pause');
const showCard = document.querySelector('#show-card');
const showTitle = document.querySelector('#show-title');
const showDescription = document.querySelector('#show-description');
const settings = new URLSearchParams(location.search);
const demo = settings.has('demo');
const atlasToggle = document.querySelector('#atlas-toggle');
const atlasLegend = document.querySelector('#atlas-legend');
const rideActions = document.querySelector('#ride-actions');
const finish = pancreasCourseLength;
let cavern, scenery, ink;
try {
  cavern = createPirateCavern(canvas, scenes, finish, demo);
} catch (error) {
  if (!error.message.includes('WebGL')) throw error;
  scenery = await loadPirateScenery();
  ink = canvas.getContext('2d');
}
let distance = 0, previous, running = false, rideTime = 0, activeScene = null;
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
    showCard.hidden = showingAtlas || !activeScene;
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

function start() {
  distance = rideTime = 0;
  activeScene = null;
  showCard.hidden = true;
  previous = undefined;
  objective.textContent = 'Follow the pancreatic duct from the tail of the pancreas to the duodenum.';
  status.value = 'Underway';
  launch.hidden = true;
  pause.hidden = demo;
  pause.textContent = 'Pause ride';
  running = true;
}

pause.addEventListener('click', () => {
  running = !running;
  pause.textContent = running ? 'Pause ride' : 'Resume ride';
  status.value = running ? 'Underway' : 'Ride paused';
});

function describeScene(scene) {
  if (scene === activeScene) return;
  activeScene = scene;
  showCard.hidden = !scene;
  if (scene) {
    showTitle.textContent = scene.name;
    showDescription.textContent = scene.description;
  }
}

function advance(dt) {
  rideTime += dt;
  const islet = scenes.find(scene => scene.hormone && Math.abs(distance - scene.distance + 8) < 17);
  const speed = islet ? 12 - 6 * Math.cos((distance - islet.distance + 8) * Math.PI / 34) ** 2 : 12;
  distance = Math.min(finish, distance + dt * speed);
  describeScene(sceneAlongRide(distance));
  if (distance < finish) return;
  running = false;
  status.value = 'Docked at the duodenum';
  objective.textContent = 'The pancreatic duct carries digestive enzymes to the duodenum.';
  pause.hidden = true;
  launch.hidden = false;
  launch.textContent = 'Ride again';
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
  for (const station of scenes.filter(scene => scene.hormone)) {
    const ahead = station.distance - distance;
    if (ahead < -8 || ahead > 94) continue;
    const [x,y,scale] = coursePoint(ahead, station.shore * 2.26);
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
      ink.fillStyle = station.hormone === 'Insulin' ? '#8af2da' : '#ffc378';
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
    // Articulated silhouette for browsers without WebGL.
    const swing = .2 + .56 * Math.sin(time * 3.3);
    ink.translate(-station.shore*47,-17);
    ink.strokeStyle = '#d5b29a';
    ink.lineWidth = 5;
    ink.beginPath();
    ink.moveTo(-6,26);
    ink.lineTo(-5,4);
    ink.lineTo(7,4);
    ink.lineTo(8,26);
    ink.moveTo(3,-7);
    ink.lineTo(15,-3);
    ink.lineTo(17+Math.cos(swing)*12,-3-Math.sin(swing)*16);
    ink.stroke();
    ink.fillStyle = station.hormone === 'Insulin' ? '#71c5ad' : '#d78f6a';
    ink.fillRect(-10,-13,22,22);
    ink.fillStyle = '#efccac';
    ink.beginPath();
    ink.ellipse(0,-22,8,12,0,0,Math.PI*2);
    ink.fill();
    ink.fillStyle = '#382a31';
    ink.fillRect(-13,-32,26,5);
    ink.restore();
  }
}

function draw(time) {
  canvas.dataset.position = String(distance);
  if (cavern) {
    cavern.draw(distance, time, running);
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
  drawIsletBank(time);
  for (const station of scenes) {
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
  const [x,y] = coursePoint(0);
  if (!paintScenicShip(ink,scenery.ship,x,y,time,0,running)) drawPirateShip(ink,x,y,time,0,running);
  ink.fillStyle = '#f1ba79';
  ink.fillRect(0,535,960 * distance / finish,5);
  drawEntrance(ink,scenery.entrance,distance,time);
}

function frame(now) {
  const dt = previous === undefined ? 0 : Math.min((now - previous) / 1000, .08);
  previous = now;
  if (showingAtlas) cavern.drawAtlas(atlas,distance,0,now/1000,atlasOrbit);
  else if (inQueue) queue.update(dt, queueDirection);
  else {
    if (running) advance(dt);
    draw(pause.hidden && distance === 0 ? now / 1000 : rideTime);
  }
  if (demo) canvas.dataset.distance = String(distance);
  requestAnimationFrame(frame);
}

launch.addEventListener('click', start);
canvas.addEventListener('pointerdown', event => {
  if (!showingAtlas) return;
  atlasDrag = { id: event.pointerId, x: event.clientX, angle: atlasOrbit };
  canvas.setPointerCapture(event.pointerId);
});
canvas.addEventListener('pointermove', event => {
  if (event.pointerId === atlasDrag?.id) atlasOrbit = atlasDrag.angle + (event.clientX-atlasDrag.x)*.013;
});
canvas.addEventListener('lostpointercapture', () => { atlasDrag = null; });
if (demo) start();
else openQueue();
requestAnimationFrame(frame);
if (settings.get('view') === 'atlas') showAtlas();
