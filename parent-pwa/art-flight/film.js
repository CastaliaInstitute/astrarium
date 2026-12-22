import {regionalCues} from '../regional-art-cues.js';

// A recording in the existing Reality View flight controls.
export function installFilm(bar, pause, resume, running) {
  const start = Number(new URLSearchParams(location.search).get("chapter"));
  const trigger = document.createElement('button');
  trigger.textContent = 'Art film';
  trigger.type = 'button';
  bar.querySelector('output').before(trigger);
  const dialog = document.createElement('dialog');
  dialog.id = 'artFilm';
  dialog.setAttribute('aria-label','Reality View art flights');
  dialog.innerHTML = `<style>
    #artFilm {width:min(96vw,145vh);max-width:96vw;max-height:96dvh;padding:0;background:#071321;color:#eefaff;border:1px solid #467282;border-radius:14px;font:16px system-ui}
    #artFilm::backdrop {background:#020710ec}
    #artFilm video {width:100%;max-height:72dvh;aspect-ratio:16/9;display:block;background:black}
    #artFilm header,#artFilm footer {display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:10px 16px}
    #artFilm select {flex:1;min-width:120px;max-width:100%;color:inherit;background:#142a3d;border:0;border-radius:6px;padding:9px;font:inherit}
    #artFilm button {background:#ffbb72;color:#061522;border:0;border-radius:22px;font:inherit;padding:8px 16px}
    #artFilm a {color:#88eedf}
    #artFilm span {margin-right:auto}
    #artFilm footer {font-size:14px}
    #artFilm audio {flex:1 1 260px;max-width:100%;height:36px}
    #artFilm section:not([hidden]) {display:flex;align-items:center;gap:16px;flex-wrap:wrap;padding:0 16px 12px}
    #artFilm:has(section:not([hidden])) video {max-height:55dvh}
    #artFilm footer button {font-size:14px;background:#88eedf}
  </style>
  <header><select aria-label="Art chapter"></select><button type="button">Close</button></header>
  <video controls playsinline preload="metadata" poster="./art-flight/poster.jpg"></video>
  <footer><span></span><button type="button" aria-expanded="false">Full score</button>
    <a download>MIDI cue</a><a download>Full MIDI</a><a href="./art-flight/art-scores.zip?v=reality43" download>All 39 scores</a></footer>
  <section hidden><audio controls preload="none" aria-label="Full score performance"></audio><a download>Download audio</a></section>`;
  document.body.append(dialog);
  const chapterSeconds = 16;
  const video = dialog.querySelector('video');
  const menu = dialog.querySelector('select');
  const [cue, movement] = dialog.querySelectorAll('a');
  const label = dialog.querySelector('span');
  const orchestra = dialog.querySelector('section');
  const listen = dialog.querySelector('footer button');
  const audio = orchestra.querySelector('audio');
  const download = orchestra.querySelector('a');
  let items, wasRunning, chapter = -1;
  function stopScore() {
    audio.pause();
    orchestra.hidden = true;
    listen.setAttribute('aria-expanded','false');
    listen.textContent = 'Full score';
  }
  listen.disabled = true;
  listen.onclick = () => {
    if (!orchestra.hidden) return stopScore();
    video.pause();
    orchestra.hidden = false;
    listen.setAttribute('aria-expanded','true');
    listen.textContent = 'Back to film';
    if (audio.src !== download.href) audio.src = download.href;
    audio.play().catch(() => { /* Native controls remain available. */ });
  };
  video.onplay = stopScore;
  audio.onplay = () => video.pause();
  function show(i) {
    if (chapter === i) return;
    chapter = i;
    stopScore();
    const item = items[i];
    listen.disabled = false;
    menu.selectedIndex = i;
    const regional = regionalCues[item.id];
    label.textContent = regional ? regional[0] : item.name+' · bar '+item.bar;
    cue.href = regional ? './art-flight/regional/'+item.id+'.mid' : './art-flight/midi/'+item.id+'.mid?v=gallery39';
    cue.download = item.key+'.mid';
    movement.href = regional ? './art-flight/regional/'+item.id+'.mid' : './art-flight/scores/'+item.score+'.mid';
    const title = regional ? regional[0] : item.name;
    movement.download = title+'.mid';
    download.href = regional ? './art-flight/audio/'+item.id+'.m4a' : './art-flight/orchestra/'+item.score+'.m4a';
    download.download = title+'.m4a';
  }
  menu.onchange = () => { video.currentTime = menu.selectedIndex * chapterSeconds; show(menu.selectedIndex); };
  video.ontimeupdate = () => {
    if(items && !video.seeking) show(Math.min(items.length-1, Math.floor(video.currentTime/chapterSeconds)));
  };
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.onclose = () => {
    video.pause();
    stopScore();
    if(wasRunning) resume();
  };
  dialog.addEventListener('keydown', e => e.stopPropagation());
  trigger.onclick = async () => {
    if(dialog.open) return;
    wasRunning = running();
    pause();
    dialog.showModal();
    if(!video.hasAttribute('src')) video.src='./art-flight/art-flight.mp4?v=reality43';
    if(items) return;
    try {
      items = await fetch('./art-flight/items.json?v=reality43').then(r=>r.json());
      items.forEach((x,i)=>menu.add(new Option((i+1)+' · '+x.title,i)));
      if (Number.isInteger(start) && start >= 1 && start <= items.length) {
        if (!video.readyState) await new Promise(resolve => video.addEventListener("loadedmetadata", resolve, {once:true}));
        video.currentTime = (start-1)*chapterSeconds;
      }
      show(Math.min(items.length-1,Math.floor(video.currentTime/chapterSeconds)));
    } catch { label.textContent='Chapter list unavailable'; }
  };
  return {open:()=>trigger.click(), get active(){return dialog.open;}};
}
