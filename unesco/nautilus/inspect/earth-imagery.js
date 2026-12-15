import { landscapeImage } from '/lcars/landscape-cache.js';
const origin = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/';
const tileSize = 256;

function mercatorY(lat) {
  return .5 - Math.asinh(Math.tan(lat * Math.PI / 180)) / (2 * Math.PI);
}

// World Imagery can return this grey JPEG with status 200 outside detailed coverage.
async function unavailable(blob) {
  if (blob.size !== 2521) return false;
  if (!globalThis.crypto?.subtle) return true;
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  return Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('') ===
    '9eafd300d61393184a4abc1d458564cfd1cd9b6f9c4e9c74687045c0a0e5b858';
}

export async function localWorldImagery(west, south, east, north, options = {}) {
  const box = [(west + 180) / 360, mercatorY(north), (east + 180) / 360, mercatorY(south)];
  const span = Math.max(box[2] - box[0], box[3] - box[1]);
  // Double the base resolution on ordinary connections. Keep a smaller
  // request budget for metered devices and slow connections.
  const connection = navigator.connection;
  const limited = connection?.saveData || ['slow-2g', '2g'].includes(connection?.effectiveType);
  const budget = options.detail ? 6.5 : options.approach ? 4.9 : limited ? 3 : 6;
  const zoom = Math.min(19, Math.max(0, Math.floor(Math.log2(budget / span))));
  const count = 2 ** zoom;
  const [left, top, right, bottom] = box.map(point => point * count);
  const x0 = Math.floor(left), y0 = Math.floor(top);
  const columns = Math.ceil(right) - x0, rows = Math.ceil(bottom) - y0;
  const tileCanvas = new OffscreenCanvas(tileSize * columns, tileSize * rows);
  const grid = tileCanvas.getContext('2d');
  const pending = [];
  const signal = options.signal ?? AbortSignal.timeout(11000);
  const requests = new Map();
  function tile(url) {
    if (!requests.has(url)) requests.set(url,
      landscapeImage(url, signal, options.priority).then(async blob =>
        blob && blob.type.startsWith('image/') && !await unavailable(blob) ? blob : null)
        .catch(error => { if (signal.aborted) throw error; return null; }));
    return requests.get(url);
  }
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const tileX = ((x0 + col) % count + count) % count;
      const tileY = y0 + row;
      pending.push(async () => {
        // Crop the corresponding quadrant from a parent tile if detailed coverage is missing.
        for (let level = zoom; level >= Math.max(0, zoom - 3); level--) {
          const scale = 2 ** (zoom - level);
          const url = origin + [level, Math.floor(tileY / scale), Math.floor(tileX / scale)].join('/');
          const blob = await tile(url);
          if (!blob) continue;
          const bitmap = await createImageBitmap(blob).catch(() => null);
          if (!bitmap) continue;
          try {
            const width = bitmap.width / scale, height = bitmap.height / scale;
            grid.drawImage(bitmap, tileX % scale * width, tileY % scale * height, width, height,
              col * tileSize, row * tileSize, tileSize, tileSize);
          } finally { bitmap.close(); }
          return;
        }
        throw new Error('World Imagery has no tile at this location');
      });
    }
  }
  // Bound simultaneous downloads and image decodes during next-stop preloading.
  const worker = async () => {
    while (pending.length) await pending.shift()();
  };
  await Promise.all(Array.from({length: Math.min(6, pending.length)}, worker));

  const x = (left - x0) * tileSize, width = (right - left) * tileSize;
  const height = Math.max(2, Math.round((bottom - top) * tileSize));
  const canvas = new OffscreenCanvas(Math.max(2, Math.round(width)), height);
  const aligned = canvas.getContext('2d');
  // The terrain's UVs are linear in latitude, while the source tiles are in Web Mercator.
  for (let row = 0; row < height; row++) {
    const latitude = north + (south - north) * (row + .5) / height;
    const y = (mercatorY(latitude) * count - y0) * tileSize;
    aligned.drawImage(tileCanvas, x, Math.max(0, Math.min(tileCanvas.height - 1, y - .5)),
      width, 1, 0, row, canvas.width, 1);
  }
  return canvas;
}
