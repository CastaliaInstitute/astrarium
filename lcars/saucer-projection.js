export const flightChannel = 'astrarium-nautilus-flight';
export const cameraViews = {
  cockpit: 'Cockpit',
  follow: 'Follow',
  front: 'Front window',
  port: 'Port window',
  starboard: 'Starboard window'
};

const windowViews = {
  cockpit: [[.34, .90, -.31], [.97, .70, -.14]],
  front: [[1.10, .90, 0], [1.65, .89, 0]],
  port: [[-.16, .89, -.56], [-.16, .86, -1.25]],
  starboard: [[-.16, .89, .56], [-.16, .86, 1.25]]
};

export function bindCameraViews(select, initial, apply) {
  for (const [key, label] of Object.entries(cameraViews)) select.add(new Option(label, key));
  function choose(view) {
    if (!Object.hasOwn(cameraViews, view)) return;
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
  if (typeof BroadcastChannel === 'undefined') return () => {};
  const channel = new BroadcastChannel(flightChannel);
  if (receive) {
    let activeSince = 0;
    channel.onmessage = ({ data }) => {
      if (data?.kind !== kind || !data.state || data.activeSince < activeSince) return;
      activeSince = data.activeSince;
      receive(data.state);
    };
    channel.postMessage({ request: true });
    return () => {};
  }

  let activeSince = Date.now();
  let lastPublish = 0;
  let state;
  function publish() {
    if (state) channel.postMessage({ kind, activeSince, state });
  }
  function makeActive() {
    activeSince = Date.now();
    publish();
  }
  window.addEventListener('focus', makeActive);
  window.addEventListener('pointerdown', makeActive);
  window.addEventListener('keydown', makeActive);
  channel.onmessage = ({ data }) => { if (data?.request) publish(); };
  return (now, snapshot) => {
    if (now - lastPublish < 85) return;
    lastPublish = now;
    state = snapshot();
    publish();
  };
}
