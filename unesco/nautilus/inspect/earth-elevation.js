const tiles = new Map();
const origin = 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/';
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function coordinates(lon, lat, count) {
  const x = ((lon + 180) / 360) * count;
  const angle = clamp(lat, -85.05, 85.05) * Math.PI / 180;
  const y = (.5 - Math.asinh(Math.tan(angle)) / (2 * Math.PI)) * count;
  return [x, y];
}

function readTile(x, y, zoom, count) {
  const wrappedX = ((x % count) + count) % count;
  const key = `${zoom}/${wrappedX}/${y}`;
  if (!tiles.has(key)) {
    if (tiles.size >= 48) tiles.delete(tiles.keys().next().value);
    tiles.set(key, (async () => {
      const response = await fetch(origin + key + '.png', { signal: AbortSignal.timeout(9000) });
      if (!response.ok) throw new Error('Elevation tile HTTP ' + response.status);
      const bitmap = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none' });
      try {
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(bitmap, 0, 0);
        return context.getImageData(0, 0, canvas.width, canvas.height);
      } finally { bitmap.close(); }
    })().catch(() => {
      tiles.delete(key);
      return null;
    }));
  }
  return tiles.get(key);
}

export async function elevationSampler(west, south, east, north) {
  let zoom, count, x0, y0, x1, y1;
  for (zoom = 14; zoom >= 0; zoom--) {
    count = 2 ** zoom;
    [x0, y0] = coordinates(west, north, count);
    [x1, y1] = coordinates(east, south, count);
    const tilesAcross = Math.floor(x1) - Math.floor(x0) + 1;
    const tilesDown = Math.floor(y1) - Math.floor(y0) + 1;
    if (tilesAcross * tilesDown <= 16) break;
  }
  const pending = [];
  for (let y = Math.floor(y0); y <= Math.floor(y1); y++) {
    for (let x = Math.floor(x0); x <= Math.floor(x1); x++) {
      pending.push(readTile(x, y, zoom, count).then(image => [`${x}/${y}`, image]));
    }
  }
  const cache = new Map(await Promise.all(pending));
  return (lon, lat) => {
    const [x, y] = coordinates(lon, lat, count);
    const image = cache.get(`${Math.floor(x)}/${Math.floor(y)}`);
    if (!image) return null;
    const column = Math.floor((x % 1 + 1) % 1 * image.width);
    const row = Math.floor((y % 1 + 1) % 1 * image.height);
    const offset = (row * image.width + column) * 4;
    const [red, green, blue] = image.data.subarray(offset, offset + 3);
    return red * 256 + green + blue / 256 - 32768;
  };
}
