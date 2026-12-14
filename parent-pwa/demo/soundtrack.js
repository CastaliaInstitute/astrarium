const scores = ['magic-flute-allegro', 'bach-orchestra', 'mountain-king-orchestra'];

export function attachSoundtrack(video, button) {
  const audio = new Audio();
  audio.preload = 'auto';
  let score;
  let enabled = false;

  function chooseScore() {
    const choices = scores.filter(candidate => candidate !== score);
    score = choices[Math.floor(Math.random() * choices.length)];
    audio.src = new URL(`./music/${score}.m4a?v=slower-great-wall`, import.meta.url).href;
    video.dataset.score = score;
  }

  function updateButton() {
    const audible = enabled || (!video.muted && video.volume > 0);
    button.setAttribute('aria-pressed', String(audible));
    button.setAttribute('aria-label', audible ? 'Mute soundtrack' : 'Play with sound');
    button.title = button.getAttribute('aria-label');
    button.textContent = audible ? '♪' : 'Play with sound';
  }

  function sync() {
    if (!enabled) return;
    audio.playbackRate = video.playbackRate;
    if (audio.readyState >= 1 && Math.abs(video.currentTime - audio.currentTime) > 0.18) {
      audio.currentTime = video.currentTime;
    }
  }

  function useEmbeddedSoundtrack() {
    if (!enabled) return;
    enabled = false;
    audio.pause();
    video.muted = false;
    updateButton();
  }

  function playSoundtrack() {
    if (!enabled || video.paused || video.seeking || video.hidden) return;
    sync();
    const source = audio.src;
    audio.play().catch(error => {
      if (error.name !== 'AbortError' && source === audio.src) useEmbeddedSoundtrack();
    });
  }

  button.addEventListener('click', () => {
    if (enabled || (!video.muted && video.volume > 0)) {
      enabled = false;
      audio.pause();
      video.muted = true;
    } else {
      enabled = true;
      video.muted = true;
      if (!score || audio.error) chooseScore();
      video.play().catch(() => {});
      playSoundtrack();
    }
    updateButton();
  });

  video.addEventListener('volumechange', () => {
    if (!video.muted && enabled) {
      enabled = false;
      audio.pause();
    }
    updateButton();
  });
  for (const event of ['pause', 'seeking', 'waiting']) {
    video.addEventListener(event, () => audio.pause());
  }
  for (const event of ['playing', 'seeked']) video.addEventListener(event, playSoundtrack);
  for (const event of ['timeupdate', 'ratechange']) video.addEventListener(event, sync);
  audio.addEventListener('loadedmetadata', sync);
  audio.addEventListener('error', useEmbeddedSoundtrack);
  video.addEventListener('ended', () => {
    if (score) chooseScore();
    video.currentTime = 0;
    video.play().catch(() => {});
  });
  video.loop = false;
  updateButton();
  button.hidden = false;
}
