(() => {
  const host = document.getElementById('tour-music');
  const { cues, fps, works } = window.heritageMusic;
  const byId = new Map(cues.map(cue => [String(cue[1]), cue]));
  const base = new URL('.', document.currentScript.src);
  const film = document.getElementById('film');
  const quick = document.getElementById('music-toggle');
  host.innerHTML = `
    <label><input type="checkbox" checked> Tour music</label>
    <input type="range" min="0" max="100" value="55" aria-label="Music volume">
    <button type="button" disabled>Preview</button>
    ${quick ? '<span>Preparing music…</span>' : '<a target="_blank" rel="noopener">Music atlas</a>'}`;
  const [toggle, volume, preview, link] = host.children;
  const enabled = toggle.firstElementChild;
  let context, master, voice, current, running = false, previewing = false;

  function updateToggle() {
    if (!quick) return;
    const audible = context?.state === 'running' && voice && Number(volume.value) > 0;
    quick.setAttribute('aria-pressed', String(Boolean(audible)));
    quick.textContent = !enabled.checked ? '♫ Music off' :
      !Number(volume.value) ? '♫ Unmute music' :
      context?.state !== 'running' ? '♫ Tap for sound' :
      audible ? '♫ Music on' : '♫ Play music';
  }

  function unlock() {
    if (!context) {
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = volume.value / 100;
      master.connect(context.destination);
      context.addEventListener('statechange', () => {
        updateToggle();
        if (context.state === 'running' && !voice) play();
      });
    }
    if (context.state !== 'running') context.resume().catch(updateToggle);
    updateToggle();
  }
  volume.oninput = () => {
    if (enabled.checked && context?.state !== 'running') unlock();
    updateToggle();
    if (master) master.gain.setTargetAtTime(volume.value / 100, context.currentTime, .02);
  };
  function silence() {
    previewing = false;
    preview.textContent = 'Preview';
    updateToggle();
    if (!voice) return;
    const old = voice;
    voice = null;
    updateToggle();
    old.gain.setTargetAtTime(0, context.currentTime, .018);
    old.sources.forEach(node => node.stop(context.currentTime + .09));
  }
  function play(isPreview = false) {
    silence();
    if (!current || !context || (!isPreview && (!running || !enabled.checked || context.state !== 'running'))) return;
    previewing = isPreview;
    preview.textContent = isPreview ? 'Stop preview' : 'Preview';
    const work = works[current[2]];
    const group = context.createGain();
    group.connect(master);
    group.sources = [];
    voice = group;
    updateToggle();
    let t = context.currentTime + .02;
    for (const [pitch, beats] of work.notes) {
      const end = t + beats * 60 / work.bpm;
      const osc = context.createOscillator(), env = context.createGain();
      osc.type = 'triangle';
      osc.frequency.value = 440 * 2 ** ((pitch - 69) / 12);
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(.26, t + .012);
      env.gain.exponentialRampToValueAtTime(.05, end - .035);
      env.gain.linearRampToValueAtTime(0, end);
      osc.connect(env).connect(group);
      group.sources.push(osc);
      osc.start(t);
      osc.stop(end);
      t = end;
    }
    group.sources.at(-1).onended = () => {
      group.disconnect();
      if (voice !== group) return;
      voice = null;
      if (previewing) play();
      else if (running && enabled.checked) play();
    };
  }
  function select(id) {
    const cue = byId.get(String(id));
    if (current === cue) return;
    const changed = current?.[2] !== cue?.[2];
    current = cue;
    preview.disabled = !cue;
    if (!cue) {
      silence();
      link.textContent = 'Music atlas';
      link.href = new URL('index.html', base);
      return;
    }
    const work = works[cue[2]];
    if (!quick) link.href = new URL('index.html?site=' + encodeURIComponent(id), base);
    const label = cue[3] === 'Proximity' ? 'Nearest suggestion' : cue[3] + ' match';
    link.textContent = work.title + ' · ' + label + (quick ? ' · ' + work.place : ' ↗');
    link.title = work.credit + ' · ' + work.place + ' · ' + work.country;
    if (changed || previewing) play();
  }
  function motion(active) {
    if (active === running && !previewing) return;
    running = active;
    play();
  }
  enabled.onchange = () => {
    if (enabled.checked) unlock();
    updateToggle();
    play();
  };
  if (quick) {
    quick.hidden = false;
    quick.onclick = () => {
      if (!Number(volume.value)) {
        volume.value = '55';
        volume.oninput();
      } else if (enabled.checked && voice && context?.state === 'running') {
        enabled.click();
        return;
      }
      enabled.checked = true;
      unlock();
      play(!running);
      updateToggle();
    };
    quick.title = 'Volume and music details are in Navigation';
  }
  function unlockOnInteraction(event) {
    if (enabled.checked && !quick?.contains(event.target) && context?.state !== 'running') unlock();
  }
  window.addEventListener('pointerup', unlockOnInteraction, { capture: true, passive: true });
  window.addEventListener('keydown', unlockOnInteraction, true);
  preview.onclick = () => {
    unlock();
    if (previewing) play();
    else {
      if (film && !film.paused) film.pause();
      running = film ? false : running;
      play(true);
    }
  };
  window.tourMusic = { select, motion };
  window.addEventListener('pagehide', () => motion(false));
  if (quick) {
    // Resolve the opening cue before the terrain and route are ready.
    const site = new URLSearchParams(location.search).get('site');
    running = true;
    if (byId.has(site)) select(site);
    else {
      const opening = works.spring;
      current = [0, null, 'spring', 'Launch'];
      link.textContent = 'Launch · ' + opening.title + ' · ' + opening.credit;
      link.title = opening.score;
      preview.disabled = false;
    }
  }
  unlock();
  if (quick && context.state === 'running' && !voice) play();
  if (!film) return;

  function sync() {
    const frame = film.currentTime * fps;
    let lo = 0, hi = cues.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (cues[mid][0] <= frame) lo = mid + 1;
      else hi = mid;
    }
    select(cues[Math.max(0, lo - 1)][1]);
  }
  film.addEventListener('timeupdate', sync);
  film.addEventListener('playing', () => { sync(); motion(true); });
  for (const event of ['pause','waiting','ended','seeking','error']) {
    film.addEventListener(event, () => {
      if (event !== 'pause' || !previewing) motion(false);
    });
  }
  film.addEventListener('seeked', () => {
    sync();
    if (!film.paused && film.readyState >= 3) motion(true);
  });
  sync();
  motion(!film.paused && film.readyState >= 3);
})();
