const cues = {
  drive: [55, 60], parked: [60, 55], air: [60, 64, 69], water: [62, 57, 52],
  warp: [64, 69, 76], coast: [67, 60], brake: [64, 60, 55],
  course: [65, 69], arrival: [60, 64, 67, 72], accept: [67], reject: [59, 55]
};

export function createVehicleCues(toggle) {
  let context, output, listening = false, lastCue = -Infinity;
  try {
    toggle.checked = localStorage.getItem('nautilus-marimba') !== 'off';
  } catch {
    toggle.checked = true;
  }

  function unlock() {
    if (!toggle.checked || !window.AudioContext) return;
    if (!context) {
      context = new AudioContext();
      output = context.createGain();
      output.gain.value = listening ? 0 : .35;
      output.connect(context.destination);
      if (window.astralTap) window.astralTap(output, context);
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
  }

  document.addEventListener('pointerdown', unlock, { passive: true });
  document.addEventListener('keydown', unlock);
  toggle.addEventListener('change', () => {
    try { localStorage.setItem('nautilus-marimba', toggle.checked ? 'on' : 'off'); } catch {}
    if (toggle.checked) unlock();
    if (output) output.gain.value = toggle.checked && !listening ? .35 : 0;
  });

  function strike(note, at) {
    const fundamental = 440 * 2 ** ((note - 69) / 12);
    // A tuned bar has a strong fundamental and brief, higher inharmonic modes.
    for (const [ratio, peak, decay] of [[1, .38, .23], [4, .10, .08], [9.2, .025, .035]]) {
      if (fundamental * ratio >= context.sampleRate / 2) continue;
      const oscillator = context.createOscillator();
      const envelope = context.createGain();
      oscillator.frequency.value = fundamental * ratio;
      envelope.gain.setValueAtTime(.0001, at);
      envelope.gain.exponentialRampToValueAtTime(peak, at + .004);
      envelope.gain.exponentialRampToValueAtTime(.0001, at + decay);
      oscillator.connect(envelope).connect(output);
      oscillator.start(at);
      oscillator.stop(at + decay + .012);
    }
  }

  return {
    unlock,
    setListening(active) {
      listening = active;
      if (output) output.gain.value = toggle.checked && !active ? .35 : 0;
    },
    play(cue) {
      if (!toggle.checked || listening || !context || context.state !== 'running') return false;
      if (cue === 'accept' && context.currentTime - lastCue < .24) return false;
      lastCue = context.currentTime;
      cues[cue].forEach((note, index) => strike(note, context.currentTime + .018 + index * .075));
      return true;
    }
  };
}
