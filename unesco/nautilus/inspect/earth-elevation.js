import { landscapeImage } from '/lcars/landscape-cache.js';
const tiles = new Map();
const origin = 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/';
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function coordinates(lon, lat, count) {
  const x = ((lon + 180) / 360) * count;
  const angle = clamp(lat, -85.05, 85.05) * Math.PI / 180;
  const y = (.5 - Math.asinh(Math.tan(angle)) / (2 * Math.PI)) * count;
  return [x, y];
}

// Transparent pixels and the Terrarium zero code (-32768 m) denote gaps.
// Permit below-sea-level terrain and deep water, but reject impossible relief.
function usable(bytes, i) {
  return bytes[i+3] === 255 && bytes[i] >= 81 && bytes[i] < 166;
}

function readTile(x, y, zoom, count) {
  const wrappedX = ((x % count) + count) % count;
  const key = `${zoom}/${wrappedX}/${y}`;
  if (!tiles.has(key)) {
    if (tiles.size >= 48) tiles.delete(tiles.keys().next().value);
    tiles.set(key, (async () => {
      const blob = await landscapeImage(origin + key + '.png', AbortSignal.timeout(9000));
      if (!blob) throw new Error('Missing elevation tile');
      const bitmap = await createImageBitmap(blob, { colorSpaceConversion: 'none' });
      try {
        const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(bitmap, 0, 0);
        const image = context.getImageData(0, 0, canvas.width, canvas.height);
        for (let i=0; i<image.data.length; i+=4) {
          if (!usable(image.data,i)) return { image, partial:true };
        }
        return { image, partial:false };
      } finally { bitmap.close(); }
    })().catch(() => {
      tiles.delete(key);
      return null;
    }));
  }
  return tiles.get(key);
}

async function availableTile(x, y, zoom) {
  const layers = [];
  for (let level = zoom; level >= Math.max(0, zoom - 5); level--) {
    const scale = 2 ** (zoom - level);
    const column = Math.floor(x / scale);
    const row = Math.floor(y / scale);
    const tile = await readTile(column, row, level, 2 ** level);
    if (!tile) continue;
    layers.push({ image:tile.image, scale, column, row });
    if (!tile.partial) break;
  }
  return layers;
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
      pending.push(availableTile(x, y, zoom));
    }
  }
  // The requested rectangle is dense and at most 16 tiles. Avoid string
  // keys and temporary coordinate arrays for every vertex in a large mesh.
  const cache = await Promise.all(pending);
  const left = Math.floor(x0), top = Math.floor(y0), stride = Math.floor(x1) - left + 1;
  return (lon, lat) => {
    const x = ((lon + 180) / 360) * count;
    const angle = clamp(lat, -85.05, 85.05) * Math.PI / 180;
    const y = (.5 - Math.asinh(Math.tan(angle)) / (2 * Math.PI)) * count;
    const i = Math.floor(x) - left;
    if (i < 0 || i >= stride) return null;
    const layers = cache[(Math.floor(y) - top) * stride + i];
    if (!layers) return null;
    for (const tile of layers) {
      const { image, scale } = tile;
      const column = clamp(Math.floor((x / scale - tile.column) * image.width), 0, image.width - 1);
      const row = clamp(Math.floor((y / scale - tile.row) * image.height), 0, image.height - 1);
      const offset = (row * image.width + column) * 4;
      const bytes = image.data;
      if (usable(bytes, offset)) return bytes[offset]*256 + bytes[offset+1] + bytes[offset+2]/256 - 32768;
    }
    return null;
  };
}

export async function regionalElevationSampler(grid, signal = AbortSignal.timeout(9000)) {
  const { url, width, height, west, south, lonStep, latStep, blendCells = 24 } = grid;
  const blendWidth = Math.max(1, Math.min(blendCells, (Math.min(width, height) - 1) / 2));
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('Regional elevation grid HTTP ' + response.status);
  const data = new DataView(await response.arrayBuffer());
  if (data.byteLength !== width * height * 4) throw new Error('Invalid regional elevation grid');

  return (lon, lat, background) => {
    const x = (lon - west) / lonStep;
    const y = (lat - south) / latStep;
    const margin = Math.min(x, y, width - 1 - x, height - 1 - y);
    if (margin <= 0) return background;
    const column = Math.floor(x), row = Math.floor(y);
    const offset = 4 * (row * width + column);
    const leftBottom = data.getFloat32(offset, true);
    const rightBottom = data.getFloat32(offset + 4, true);
    const leftTop = data.getFloat32(offset + width * 4, true);
    const rightTop = data.getFloat32(offset + (width + 1) * 4, true);
    if (!Number.isFinite(leftBottom) || !Number.isFinite(rightBottom) ||
        !Number.isFinite(leftTop) || !Number.isFinite(rightTop)) return background;
    const bottom = leftBottom + (rightBottom - leftBottom) * (x - column);
    const top = leftTop + (rightTop - leftTop) * (x - column);
    const local = bottom + (top - bottom) * (y - row);
    if (background === null) return local;
    const t = Math.min(1, margin / blendWidth);
    return background + (local - background) * t * t * (3 - 2 * t);
  };
}
