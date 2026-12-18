import { rearStationView } from './models/nautilus-layout.js';
export const flightChannel = 'astrarium-nautilus-flight';

const onboard = /^\/(?:saucer-(?:flight|world)\.html|projector\/(?:index\.html)?)$/.test(location.pathname);
const relayUrl = '/api/nautilus-flight';

function isFlightPacket(packet) {
  return ['local', 'world'].includes(packet?.kind) && Number.isFinite(packet.activeSince) && packet.state;
}

export function watchProjectedFlight(receive) {
  const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(flightChannel);
  if (channel) {
    channel.onmessage = ({ data }) => { if (isFlightPacket(data)) receive(data); };
    channel.postMessage({ request: true });
  }
  if (!onboard) return;

  async function poll() {
    let delay = 120;
    try {
      const response = await fetch(relayUrl, { cache: 'no-store', signal: AbortSignal.timeout(1500) });
      if (!response.ok) throw new Error('Flight relay unavailable');
      const packet = await response.json();
      if (isFlightPacket(packet)) receive(packet);
    } catch {
      delay = 1800;
    }
    setTimeout(poll, delay);
  }
  poll();
}
export const cameraViews = {
  cockpit: 'Cockpit',
  rearLeft: 'Rear left dashboard',
  rearRight: 'Rear right dashboard',
  follow: 'Follow',
  front: 'Front window',
  port: 'Port window',
  starboard: 'Starboard window'
};

const windowViews = {
  rearLeft: rearStationView(-1),
  rearRight: rearStationView(1),
  cockpit: [[.34, .90, -.31], [.97, .70, -.14]],
  front: [[1.10, .90, 0], [1.65, .89, 0]],
  port: [[-.16, .89, -.56], [-.16, .86, -1.25]],
  starboard: [[-.16, .89, .56], [-.16, .86, 1.25]]
};

export function bindCameraViews(select, initial, apply, views = cameraViews) {
  for (const [key, label] of Object.entries(views)) select.add(new Option(label, key));
  function choose(view) {
    if (!Object.hasOwn(views, view)) return;
    select.value = view;
    apply(view);
  }
  choose(initial);
  select.onchange = () => choose(select.value);
  return choose;
}

export function setWindowCamera(camera, cabin, view, target) {
  const [eye, aim] = windowViews[view];
  cabin.localToWorld(camera.position.set(...eye));
  cabin.localToWorld(target.set(...aim));
  camera.up.set(0, 1, 0).applyQuaternion(cabin.quaternion);
}

export function syncProjection(kind, receive) {
  const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(flightChannel);
  if (receive) {
    let activeSince = 0;
    function accept(packet) {
      if (!isFlightPacket(packet) || packet.kind !== kind || packet.activeSince < activeSince) return;
      activeSince = packet.activeSince;
      receive(packet.state);
    }
    if (channel) {
      channel.onmessage = ({ data }) => accept(data);
      channel.postMessage({ request: true });
    }
    window.addEventListener('message', event => {
      if (event.source === parent && event.origin === location.origin) accept(event.data?.flightState);
    });
    return () => {};
  }

  let activeSince = Date.now();
  let lastPublish = 0;
  let lastRelay = -Infinity;
  let relayBusy = false;
  let state;
  function publish() {
    if (!state) return;
    const packet = { kind, activeSince, state };
    channel?.postMessage(packet);
    const now = performance.now();
    if (!onboard || relayBusy || now - lastRelay < 120) return;
    relayBusy = true;
    lastRelay = now;
    fetch(relayUrl, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(packet), signal: AbortSignal.timeout(1500)
    }).then(response => {
      if (!response.ok) throw new Error('Flight relay unavailable');
    }).catch(() => {
      lastRelay = performance.now() + 1800;
    }).finally(() => { relayBusy = false; });
  }
  function makeActive() {
    activeSince = Date.now();
    publish();
  }
  window.addEventListener('focus', makeActive);
  window.addEventListener('pointerdown', makeActive);
  window.addEventListener('keydown', makeActive);
  if (channel) channel.onmessage = ({ data }) => { if (data?.request && state) channel.postMessage({ kind, activeSince, state }); };
  return (now, snapshot) => {
    if (now - lastPublish < 85) return;
    lastPublish = now;
    state = snapshot();
    publish();
  };
}
