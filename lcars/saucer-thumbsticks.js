export function bindThumbstick(base, { vertical = false, onMove }) {
  const puck = base.firstElementChild;
  let pointer, originX, originY;

  function move(event) {
    if (event.pointerId !== pointer) return;
    const rect = base.getBoundingClientRect();
    const radius = rect.width * .32;
    if (!(radius > 0) || !Number.isFinite(event.clientX+event.clientY)) return reset();
    const dx = vertical ? 0 : event.clientX - originX;
    const dy = event.clientY - originY;
    const distance = Math.hypot(dx, dy);
    const scale = distance > radius ? radius / distance : 1;
    const x = dx * scale, y = dy * scale;
    puck.style.translate = `${x}px ${y}px`;
    const strength = Math.max(0, (Math.hypot(x, y) / radius - .12) / .88) ** 1.4;
    onMove(distance ? dx / distance * strength : 0, distance ? -dy / distance * strength : 0);
  }

  function reset() {
    if (pointer !== undefined && base.hasPointerCapture(pointer)) base.releasePointerCapture(pointer);
    pointer = undefined;
    base.removeAttribute('data-active');
    puck.style.translate = '';
    onMove(0, 0);
  }

  base.addEventListener('pointerdown', event => {
    if (pointer !== undefined || event.button !== 0) return;
    if(event.cancelable)event.preventDefault();
    pointer = event.pointerId;
    originX = event.clientX;
    originY = event.clientY;
    base.setPointerCapture(pointer);
    base.setAttribute('data-active', '');
    move(event);
  });
  base.addEventListener('pointermove', move);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    base.addEventListener(type, event => {
      if (event.pointerId === pointer) reset();
    });
  }
  return reset;
}
