// Compare co-located patches in sRGB, then send linear-light gains to Three.
// Keep only the estimates, never the source pixels or a full-size readback.
const estimates = new WeakMap();
const size = 32;
const linear = Array.from({length:256}, (_,n) => {
  const s = n / 255;
  return s <= .04045 ? s / 12.92 : ((s + .055) / 1.055) ** 2.4;
});
function patch(image, rect, area) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d', {willReadFrequently:true});
  const w = image.width / rect.z, h = image.height / rect.w;
  ctx.drawImage(image, (area.x-rect.x)*w, (rect.y+rect.w-area.y-area.w)*h,
    area.z*w, area.w*h, 0, 0, size, size);
  return ctx.getImageData(0,0,size,size).data;
}

export function overlapGain(parent, child) {
  const a = parent.rect, b = child.rect;
  const x = Math.max(a.x,b.x), y = Math.max(a.y,b.y);
  const z = Math.min(a.x+a.z,b.x+b.z)-x, w = Math.min(a.y+a.w,b.y+b.w)-y;
  if (!(z*w >= .65*b.z*b.w && z>0 && w>0)) return null;
  const key = [a.x,a.y,a.z,a.w,b.x,b.y,b.z,b.w].join(',');
  let cache = estimates.get(child.image);
  if (!cache) estimates.set(child.image, cache = new WeakMap());
  const prior = cache.get(parent.image);
  if (prior?.key === key) return prior.gain;
  let gain = null;
  try {
    const coarse = patch(parent.image,a,{x,y,z,w});
    const fine = patch(child.image,b,{x,y,z,w});
    const logs = [[],[],[]];
    // Average 4x4 patches to suppress small registration and sharpness differences.
    for (let row=0;row<size;row+=4) for (let col=0;col<size;col+=4) {
      const p=[0,0,0], q=[0,0,0];
      let count=0;
      for (let j=row;j<row+4;j++) for (let i=col;i<col+4;i++) {
        const k=4*(j*size+i);
        if (coarse[k+3]<250 || fine[k+3]<250) continue;
        for (let c=0;c<3;c++) {
          p[c]+=linear[coarse[k+c]];
          q[c]+=linear[fine[k+c]];
        }
        count++;
      }
      if (count<12 || p.some((v,c)=>Math.min(v,q[c])<count*.009 || Math.max(v,q[c])>count*.92)) continue;
      for (let c=0;c<3;c++) logs[c].push(Math.log(p[c]/q[c]));
    }
    if (logs[0].length>=16) {
      const median = values => values.sort((a,b)=>a-b)[Math.floor(values.length/2)];
      const rgb=logs.map(median);
      const exposure=median([...rgb]);
      // Limit white balance separately from exposure to preserve natural colour.
      gain=rgb.map(v=>Math.exp(exposure+Math.max(-.12,Math.min(.12,v-exposure))));
    }
  } catch {
    // Unreadable cross-origin imagery still renders at native exposure.
  }
  cache.set(parent.image,{key,gain});
  return gain;
}

export function balanceLayers(base, layers) {
  const parents = base ? [{image:base,rect:{x:0,y:0,z:1,w:1},rgb:[1,1,1]}] : [];
  for (const layer of layers) {
    let rgb=[1,1,1];
    if (layer.image) {
      for (let i=parents.length-1;i>=0;i--) {
        const gain=overlapGain(parents[i],layer);
        if (!gain) continue;
        rgb=gain.map((v,c)=>Math.max(.625,Math.min(1.6,v*parents[i].rgb[c])));
        break;
      }
      parents.push({...layer,rgb});
    }
    layer.uniform.value.set(...rgb);
  }
}
