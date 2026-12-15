const origin = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/';
const tileSize = 256;

function mercatorY(lat) {
  return .5 - Math.asinh(Math.tan(lat * Math.PI / 180)) / (2 * Math.PI);
}

export async function localWorldImagery(west, south, east, north) {
  const box = [(west + 180) / 360, mercatorY(north), (east + 180) / 360, mercatorY(south)];
  const span = Math.max(box[2] - box[0], box[3] - box[1]);
  const zoom = Math.min(18, Math.max(0, Math.floor(Math.log2(3 / span))));
  const count = 2 ** zoom;
  const [left, top, right, bottom] = box.map(point => point * count);
  const x0 = Math.floor(left), y0 = Math.floor(top);
  const columns = Math.ceil(right) - x0, rows = Math.ceil(bottom) - y0;
  const tileCanvas = new OffscreenCanvas(tileSize * columns, tileSize * rows);
  const grid = tileCanvas.getContext('2d');
  const pending = [];
  const signal = AbortSignal.timeout(11000);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const tileX = ((x0 + col) % count + count) % count;
      const tileY = y0 + row;
      pending.push((async () => {
        // Crop the corresponding quadrant from a parent tile if detailed coverage is missing.
        for (let level = zoom; level >= Math.max(0, zoom - 3); level--) {
          const scale = 2 ** (zoom - level);
          const url = origin + [level, Math.floor(tileY / scale), Math.floor(tileX / scale)].join('/');
          const response = await fetch(url, { signal });
          if (response.status === 404 || response.status === 204) continue;
          if (!response.ok) throw new Error('World Imagery tile HTTP ' + response.status);
          const bitmap = await createImageBitmap(await response.blob());
          try {
            const width = bitmap.width / scale, height = bitmap.height / scale;
            grid.drawImage(bitmap, tileX % scale * width, tileY % scale * height, width, height,
              col * tileSize, row * tileSize, tileSize, tileSize);
          } finally { bitmap.close(); }
          return;
        }
        throw new Error('World Imagery has no tile at this location');
      })());
    }
  }
  await Promise.all(pending);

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
