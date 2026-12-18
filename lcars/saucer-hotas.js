// Atlas BLE HID usage order in Chrome on macOS: X Y Z ... Rz Slider ... Hat.
function axis(value = 0) {
  const magnitude = Math.min(1, Math.abs(value));
  return magnitude <= .1 ? 0 : Math.sign(value) * (magnitude - .1) / .9;
}

export function createHotas(root) {
  const display = document.createElement('output');
  display.id = 'hotasStatus';
  display.hidden = true;
  display.setAttribute('aria-live', 'off');
  display.style.cssText = 'position:absolute;bottom:12%;left:50%;transform:translateX(-50%);width:max-content;max-width:78%;text-align:center;background:#071821de;color:#a5f7ed;font:13px/1.5 monospace;padding:6px 12px;border-radius:8px;pointer-events:none;z-index:4';
  const hint=document.getElementById('hotasHint')
  ;(hint?.parentElement||root).append(display)
  if(hint&&!navigator.getGamepads)hint.textContent='Gamepad support unavailable in this browser.'
  let previous, lastPower, ready = false, index;
  const state = { yaw: 0, pitch: 0, display };
  function reset() {
    state.yaw = state.pitch = state.rocker = 0;
    previous = lastPower = index = undefined;
    ready = false;
    display.hidden = true;
    if(hint)hint.hidden=false;
  }
  window.addEventListener('blur', reset);
  state.poll = enabled => {
    const pad = enabled && document.hasFocus() && Array.from(navigator.getGamepads?.() || [])
      .find(p => p && /Atlas HOT[AU]S|ffff.*4154/i.test(p.id));
    if (!pad) { reset(); return null; }
    if (index !== pad.index) reset();
    index = pad.index;
    display.hidden = false;
    if(hint)hint.hidden=true;
    const axes = pad.axes;
    state.yaw = Math.max(-1, Math.min(1, axis(axes[0]) + axis(axes[5] ?? axes[3])));
    state.pitch = axis(axes[1]);
    state.rocker = Math.abs(axes[6]) > .16 ? axis(axes[6]) : 0;
    const buttons = pad.buttons.map(b => b.pressed);
    const pressed = buttons.map((v,i) => v && previous && !previous[i]);
    previous = buttons;
    const hat = axes[9];
    let direction;
    if (Number.isFinite(hat) && Math.abs(hat) <= 1) {
      const position = Math.round((hat + 1) * 3.5);
      if (ready && position % 2 === 0) {
        direction = position;
        ready = false;
      }
    } else ready = true;

    // Take over only on lever movement. A stationary lever must not undo
    // the simulator's throttle cut, launch assist or keyboard controls.
    let throttle;
    if (Number.isFinite(axes[2])) {
      const power = Math.round(Math.max(0, Math.min(1, (.48 - axes[2]/2) / .96)) * 100);
      if (lastPower !== undefined && (Math.abs(power - lastPower) >= 2 ||
          (power !== lastPower && (power === 0 || power === 100)))) throttle = power;
      if (lastPower === undefined || throttle !== undefined) lastPower = power;
    }
    return { pressed, direction, throttle, trigger: buttons[0], idle: lastPower === 0 };
  };
  return state;
}
