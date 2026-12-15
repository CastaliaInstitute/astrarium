// Photographs stay separate from the landscape mesh. Only decode this stop's plates.
export function createFossilViewer() {
  const dialog = document.getElementById('fossil-viewer');
  if (!dialog) return;
  const find = selector => dialog.querySelector(selector);
  const stage = find('.plate-stage'), caption = find('figcaption');
  const previous = find('[data-prev]');
  const next = find('[data-next]'), pause = find('[data-pause]');
  let plates = [], title, index, timer, done, scale, x, y, image, inspected;
  const pointers = new Map();
  // Warm only the upcoming stop. Request decoding at site selection.
  let upcoming = new Map();
  function request(link) {
    const picture = new Image();
    const source = link.querySelector('img');
    picture.alt = source.alt;
    if (source.srcset) {
      picture.sizes = source.sizes;
      picture.srcset = source.srcset;
    }
    picture.fetchPriority = 'low';
    picture.decoding = "async";
    picture.src = link.dataset.preview || link.href;
    return picture;
  }
  function stop() {
    clearTimeout(timer);
    timer = null;
    pause.textContent = 'Play';
  }
  function transform() {
    const box = stage.getBoundingClientRect();
    const fit = Math.min(box.width / image.naturalWidth, box.height / image.naturalHeight);
    const width = image.naturalWidth * fit * scale, height = image.naturalHeight * fit * scale;
    const limit = (value, extent) => Math.sign(value) * Math.min(Math.abs(value), Math.max(0, extent / 2));
    x = limit(x, width - box.width);
    y = limit(y, height - box.height);
    image.style.width = width + 'px';
    image.style.height = height + 'px';
    image.style.transform = 'translate(' + x + 'px,' + y + 'px)';
  }
  // Keep the decoded preview in place until the larger source is ready.
  // Never replace a subsequent plate when a slow request finishes.
  async function detail() {
    const plate = plates[index];
    if (!plate.full || plate.loading || scale <= 1 || image.currentSrc === plate.full) return;
    plate.loading = true;
    const full = new Image();
    full.alt = image.alt;
    full.src = plate.full;
    try {
      await full.decode();
      if (!dialog.open || plate !== plates[index] || scale <= 1) return;
      image = plate.image = full;
      stage.replaceChildren(image);
      transform();
    } catch {
      // A cached preview can still be inspected offline.
    } finally {
      plate.loading = false;
    }
  }
  function zoom(factor, focusX=0, focusY=0) {
    stop();
    const before=scale;
    scale = Math.max(1, Math.min(10, before * factor));
    x = focusX + (x-focusX)*scale/before;
    y = focusY + (y-focusY)*scale/before;
    transform();
    detail();
  }
  function show(i, play) {
    stop();
    pointers.clear();
    index = i;
    const plate = plates[i];
    image = plate.image;
    scale = 1;
    x = y = 0;
    stage.replaceChildren(image);
    caption.replaceChildren(...Array.from(plate.caption.childNodes, node => node.cloneNode(true)));
    caption.querySelectorAll('a').forEach(a => { a.target = '_blank'; a.rel = 'noopener'; });
    find('strong').textContent = title + (plates.length > 1 ? ' · ' + (i + 1) + ' / ' + plates.length : '');
    caption.scrollTop = 0;
    previous.hidden = next.hidden = plates.length < 2;
    previous.disabled = next.disabled = false;
    transform();
    if (play) {
      pause.textContent = 'Pause';
      timer = setTimeout(() => {
        const following = plates.findIndex((item, n) => n > index && item.ready);
        if (following < 0) dialog.close();
        else show(following, true);
      }, 10000);
    }
  }
  function open(i, onClose) {
    if (dialog.open || !plates[i]?.ready) return false;
    inspected = true;
    done = onClose;
    pause.hidden = !done;
    dialog.showModal();
    show(i, Boolean(done));
    return true;
  }
  dialog.addEventListener('close', () => {
    stop();
    stage.replaceChildren();
    pointers.clear();
    image = null;
    const resume = done;
    done = null;
    resume?.();
  });
  find('[data-close]').onclick = () => dialog.close();
  pause.onclick = () => timer ? stop() : show(index, true);
  async function move(step) {
    stop();
    const current=index;
    const sequence=plates;
    previous.disabled = next.disabled = true;
    for(let n=1;n<sequence.length;n++){
      const i=(index+n*step+sequence.length)%sequence.length;
      const plate=sequence[i];
      if(!plate.ready)await plate.decoded;
      if(!dialog.open || sequence!==plates || index!==current)return;
      if(plate.ready)return show(i,false);
    }
    previous.disabled = next.disabled = false;
  }
  previous.onclick = () => move(-1);
  next.onclick = () => move(1);
  find('[data-in]').onclick = () => zoom(1.5);
  find('[data-out]').onclick = () => zoom(1 / 1.5);
  caption.onclick = stop;
  function point(event) {
    const box=stage.getBoundingClientRect();
    return {x:event.clientX-box.left-box.width/2,y:event.clientY-box.top-box.height/2};
  }
  stage.onwheel = event => {
    event.preventDefault();
    const p=point(event);
    zoom(event.deltaY > 0 ? .85 : 1.18,p.x,p.y);
  };
  stage.onpointerdown = event => {
    if(pointers.size>=2)return;
    stop();
    stage.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId,point(event));
  };
  stage.onpointermove = event => {
    const prior=pointers.get(event.pointerId);
    if(!prior)return;
    const p=point(event);
    pointers.set(event.pointerId,p);
    const other=[...pointers.values()].find(value=>value!==p);
    if(other){
      const d=Math.hypot(prior.x-other.x,prior.y-other.y);
      x+=(p.x-prior.x)/2;
      y+=(p.y-prior.y)/2;
      zoom(Math.hypot(p.x-other.x,p.y-other.y)/Math.max(1,d),(p.x+other.x)/2,(p.y+other.y)/2);
    }else{
      x+=p.x-prior.x;
      y+=p.y-prior.y;
      transform();
    }
  };
  stage.onlostpointercapture = event => pointers.delete(event.pointerId);
  new ResizeObserver(() => { if (image && dialog.open) transform(); }).observe(stage);
  return {
    get active() { return dialog.open; },
    preload(id) {
      if (!id || navigator.connection?.saveData || ['slow-2g', '2g'].includes(navigator.connection?.effectiveType)) return;
      const group = document.querySelector('[data-specimen-site="' + id + '"]');
      const next = new Map();
      for (const link of group?.querySelectorAll('figure > a') || []) {
        next.set(link.href, upcoming.get(link.href) || request(link));
      }
      upcoming = next;
    },
    prepare(id) {
      inspected = false;
      const group = document.querySelector('[data-specimen-site="' + id + '"]');
      title = group?.querySelector('summary').textContent;
      plates = Array.from(group?.querySelectorAll('figure') || [], (figure, i) => {
        const link = figure.querySelector('a');
        const cached = upcoming.get(link.href);
        const picture = cached && (!cached.complete || cached.naturalWidth) ? cached : request(link);
        const full = link.dataset.preview || picture.srcset ? link.href : null;
        const item = { full, image: picture, caption: figure.querySelector('figcaption'), ready: false };
        item.decoded = picture.decode().then(() => { item.ready = true; }).catch(() => {});
        link.onclick = event => { if (open(i)) event.preventDefault(); };
        return item;
      });
      upcoming.clear();
    },
    present(filename, onClose) {
      // Multi-location properties visit a separate quarry or pavement after the main survey.
      const group = document.querySelector('[data-specimen-site]:not([hidden])');
      if (group?.dataset.afterModel && group.dataset.afterModel !== filename) return false;
      return !inspected && open(plates.findIndex(item => item.ready), onClose);
    }
  };
}
