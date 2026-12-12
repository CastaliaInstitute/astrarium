import { cameraViews } from '../saucer-projection.js?v=280';

export const projectorScreens = {
  front: 'Front',
  port: 'Left (port)',
  starboard: 'Right (starboard)'
};

const onboard = /^\/projector\/(?:index\.html)?$/.test(location.pathname);
const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('astrarium-projector-cameras');
const keys = {
  ArrowUp: 'front', ArrowDown: 'follow', ArrowLeft: 'port', ArrowRight: 'starboard',
  KeyA: 'cockpit', KeyB: 'follow'
};
const buttons = [[12, 'front'], [13, 'follow'], [14, 'port'], [15, 'starboard'], [0, 'cockpit'], [1, 'follow']];

function relay(screen) {
  return '/api/nautilus-camera?' + new URLSearchParams({ screen });
}

export async function sendCamera(screen, camera) {
  channel?.postMessage({ screen, camera });
  if (!onboard) return false;
  const response = await fetch(relay(screen), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ camera }),
    signal: AbortSignal.timeout(1500)
  });
  if (!response.ok) throw new Error('Camera relay unavailable');
  return true;
}

export function receiveCamera(getScreen, apply) {
  function accept(packet, screen) {
    if (screen && getScreen() === screen && Object.hasOwn(cameraViews, packet?.camera)) apply(packet.camera);
  }
  if (channel) channel.onmessage = ({ data }) => accept(data, data?.screen);
  if (!onboard) return;

  let previousScreen;
  let sequence;
  async function poll() {
    let delay = 250;
    const screen = getScreen();
    if (screen !== previousScreen) {
      previousScreen = screen;
      sequence = undefined;
    }
    if (screen) {
      try {
        const response = await fetch(relay(screen), { cache: 'no-store', signal: AbortSignal.timeout(1500) });
        if (!response.ok) throw new Error('Camera relay unavailable');
        const command = await response.json();
        if (command.sequence && command.sequence !== sequence && getScreen() === screen) {
          sequence = command.sequence;
          accept(command, screen);
        }
      } catch {
        delay = 1500;
      }
    }
    setTimeout(poll, delay);
  }
  poll();
}

export function bindLocalCameraInput(frame, apply) {
  function keydown(event) {
    if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
      event.target.closest?.('input, select, textarea, button, [contenteditable]')) return;
    const view = keys[event.code];
    if (view) {
      event.preventDefault();
      event.stopPropagation();
      apply(view);
    }
  }
  window.addEventListener('keydown', keydown);
  frame.addEventListener('load', () => frame.contentDocument?.addEventListener('keydown', keydown));

  if (!navigator.getGamepads) return;
  let previous;
  function poll() {
    let pad;
    try {
      pad = Array.from(navigator.getGamepads()).find(device => device?.connected && device.mapping === 'standard');
    } catch {
      return;
    }
    const view = buttons.find(([index]) => pad?.buttons[index]?.pressed)?.[1];
    if (view && view !== previous) apply(view);
    previous = view;
    requestAnimationFrame(poll);
  }
  requestAnimationFrame(poll);
}
