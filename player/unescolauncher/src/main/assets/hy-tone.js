// Render the tour's existing score notes with a rounded string or reed tone.
// One precomputed periodic waveform per family, with no extra audio tracks.
window.tourTone = (() => {
  const waves = new Map();
  return function(context, oscillator, title, lead, beats) {
    const family = /Spring|Swan Lake|Cello|Peer Gynt|Vltava/.test(title) ? 'bow' :
      /Largo|Ode to Joy/.test(title) ? 'reed' : 'pluck';
    if(!waves.has(family)){
      const partials=family==='bow' ? [0,1,.34,.2,.12,.06,.04,.022,.01] :
        family==='reed' ? [0,1,.08,.32,.04,.065,.02] : [0,1,.34,.12,.055,.03];
      waves.set(family,context.createPeriodicWave(new Float32Array(partials.length),new Float32Array(partials)));
    }
    oscillator.setPeriodicWave(waves.get(family));
    const attack=family==='pluck'?.012:family==='bow'?.048:.062;
    const gain=.19*(lead?1.05:.93)*Math.min(1.08,.85+.15*beats);
    return {attack,gain,sustain:gain*(family==='pluck'?.28:.73)};
  };
})();

// Short, damped early reflections. Keep the dry signal centered for mono speakers.
// Each cue owns its returns so pause, mute and preview stop silence the whole room.
window.tourRoom = (context, master) => {
  const input = context.createGain(), output = context.createGain();
  const stone = context.createBiquadFilter();
  stone.type = 'lowpass';
  stone.frequency.value = 3400;
  stone.Q.value = .5;
  input.connect(output);
  input.connect(stone);
  for (const [seconds, level] of [[.021,.13],[.037,.09],[.059,.05]]) {
    const delay = context.createDelay(.1), reflection = context.createGain();
    delay.delayTime.value = seconds;
    reflection.gain.value = level;
    stone.connect(delay).connect(reflection).connect(output);
  }
  output.gain.setValueAtTime(0, context.currentTime);
  output.gain.linearRampToValueAtTime(.88, context.currentTime + .09);
  output.connect(master);
  return {input, output};
};
