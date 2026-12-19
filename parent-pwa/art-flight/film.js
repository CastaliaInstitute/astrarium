// A recording in the existing Reality View flight controls.
export function installFilm(bar, pause, resume, running) {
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
  </style>
  <header><select aria-label="Art chapter"></select><button type="button">Close</button></header>
  <video controls playsinline preload="metadata" poster="./art-flight/poster.jpg"></video>
  <footer><span></span><a download>MIDI cue</a><a download>Movement</a><a href="./art-flight/art-cues.zip" download>All 32 cues</a></footer>`;
  document.body.append(dialog);
  const chapterSeconds = 16;
  const video = dialog.querySelector('video');
  const menu = dialog.querySelector('select');
  const [cue, movement] = dialog.querySelectorAll('a');
  const label = dialog.querySelector('span');
  let items, wasRunning;
  function show(i) {
    const item = items[i];
    menu.selectedIndex = i;
    label.textContent = 'Holst · ' + item.name[0].toUpperCase()+item.name.slice(1)+' · bar '+item.bar;
    cue.href = './art-flight/midi/'+item.id+'.mid';
    cue.download = item.key+'.mid';
    movement.href = './planets/'+item.name+'.mid';
  }
  menu.onchange = () => { video.currentTime = menu.selectedIndex * chapterSeconds; show(menu.selectedIndex); };
  video.ontimeupdate = () => {
    if(items) show(Math.min(items.length-1, Math.floor(video.currentTime/chapterSeconds)));
  };
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.onclose = () => {
    video.pause();
    if(wasRunning) resume();
  };
  dialog.addEventListener('keydown', e => e.stopPropagation());
  trigger.onclick = async () => {
    if(dialog.open) return;
    wasRunning = running();
    pause();
    dialog.showModal();
    if(!video.hasAttribute('src')) video.src='./art-flight/art-flight.mp4?v=volume3';
    if(items) return;
    try {
      items = await fetch('./art-flight/items.json?v=volume3').then(r=>r.json());
      items.forEach((x,i)=>menu.add(new Option((i+1)+' · '+x.title,i)));
      show(0);
    } catch { label.textContent='Chapter list unavailable'; }
  };
  return {open:()=>trigger.click(), get active(){return dialog.open;}};
}
