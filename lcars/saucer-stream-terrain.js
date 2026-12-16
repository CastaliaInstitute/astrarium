import { landscapeImage } from './landscape-cache.js';
import * as THREE from './vendor/three.module.js';

const radius = 6371000;
const rootZoom = 8;
const elevationZoom = 14;
const imageryZoom = 18;
const elevationGrid = 32;
const tileKey = (z, x, y) => z + '/' + x + '/' + y;
const clamp = THREE.MathUtils.clamp;
const wrap = THREE.MathUtils.euclideanModulo;
export const terrariumOrigin = 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/';
const imageryRoot = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/';

function mercatorY(lat) {
  return .5 - Math.asinh(Math.tan(clamp(lat, -1.484422, 1.484422))) / (2 * Math.PI);
}

function latitudeAt(y) {
  return Math.atan(Math.sinh(Math.PI * (1 - 2 * y)));
}

function surfacePoint(latitude, longitude, height) {
  const r = radius + height;
  return new THREE.Vector3(r * Math.cos(latitude) * Math.cos(longitude), r * Math.sin(latitude),
    r * Math.cos(latitude) * Math.sin(longitude));
}

async function imageAt(url) {
  const data = await landscapeImage(url, AbortSignal.timeout(8500));
  if (!data) throw new Error('Missing landscape tile');
  if (typeof createImageBitmap === 'function') return createImageBitmap(data);
  const image = new Image();
  const src = URL.createObjectURL(data);
  try {
    image.src = src;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(src);
  }
}

function tileElevation(tile, u, v) {
  const grid = tile.grid;
  const gx = clamp(u, 0, 1) * grid, gy = clamp(v, 0, 1) * grid;
  const col = Math.min(grid - 1, Math.floor(gx)), row = Math.min(grid - 1, Math.floor(gy));
  const dx = gx - col, dy = gy - row, offset = row * (grid + 1) + col;
  const a = tile.height[offset], b = tile.height[offset + 1];
  const c = tile.height[offset + grid + 1], d = tile.height[offset + grid + 2];
  return dx + dy <= 1 ? a + dx * (b - a) + dy * (c - a) : d + (1 - dx) * (c - d) + (1 - dy) * (b - d);
}

function makeMesh(tile, grid, readHeight, texture, detailBounds, reefBounds, unlitImagery) {
  const centres = [];
  const height = new Float32Array((grid + 1) ** 2);
  const color = new THREE.Color();
  const origin = surfacePoint(latitudeAt((tile.y + .5) / tile.count),
    ((tile.x + .5) / tile.count - .5) * Math.PI * 2, 0);
  const positions = [], uvs = [], colors = [], indices = [];
  function addVertex(point, u, v, h) {
    positions.push(point.x - origin.x, point.y - origin.y, point.z - origin.z);
    uvs.push(u, 1 - v);
    color.setHSL(h < 0 ? .48 : .21 - clamp(h / 7500, 0, 1) * .11, .24, .28 + clamp(h / 5000, 0, 1) * .38);
    if (texture && h >= 0) color.set(0xffffff);
    colors.push(color.r, color.g, color.b);
  }
  const stride = grid + 1;
  for (let row = 0; row <= grid; row++) {
    const v = row / grid;
    const lat = latitudeAt((tile.y + v) / tile.count);
    for (let column = 0; column <= grid; column++) {
      const u = column / grid;
      const lon = ((tile.x + u) / tile.count - .5) * Math.PI * 2;
      const h = readHeight(u, v);
      const point = surfacePoint(lat, lon, h);
      centres.push(point);
      height[row * stride + column] = h;
      addVertex(point, u, v, h);
      if (row < grid && column < grid) {
        const a = row * stride + column;
        indices.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride);
      }
    }
  }

  // Drop vertices around the tile edges to hide gaps at mixed LOD boundaries.
  const skirts = [
    i => i, i => i * stride + grid,
    i => grid * stride + (grid - i), i => (grid - i) * stride
  ];
  const skirtDepth = clamp(2 * Math.PI * radius / tile.count * .024, 14, 1600);
  for (const edge of skirts) {
    const skirtStart = positions.length / 3;
    for (let i = 0; i <= grid; i++) {
      const a = edge(i);
      const u = (a % stride) / grid, v = Math.floor(a / stride) / grid;
      const lowered = centres[a].clone().setLength(radius + height[a] - skirtDepth);
      addVertex(centres[a], u, v, height[a]);
      addVertex(lowered, u, v, height[a]);
      const top = skirtStart + i * 2;
      if (i) indices.push(top - 2, top - 1, top, top, top - 1, top + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  const unlit = unlitImagery && Boolean(texture);
  if (!unlit) geometry.computeVertexNormals();
  const material = unlit ? new THREE.MeshBasicMaterial({ vertexColors: true, map: texture }) :
    new THREE.MeshStandardMaterial({ vertexColors: true, map: texture, roughness: 1 });
  material.onBeforeCompile = shader => {
    shader.uniforms.localTerrainCutout = { value: detailBounds };
    shader.uniforms.reefCutout = { value: reefBounds };
    shader.vertexShader = 'varying vec2 worldTerrainXZ;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nworldTerrainXZ = (modelMatrix * vec4(position, 1.)).xz;');
    shader.fragmentShader = 'uniform vec4 localTerrainCutout, reefCutout;\nvarying vec2 worldTerrainXZ;\n' +
      shader.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (all(greaterThan(worldTerrainXZ, localTerrainCutout.xy)) &&
            all(lessThan(worldTerrainXZ, localTerrainCutout.zw))) discard;
        if (all(greaterThan(worldTerrainXZ, reefCutout.xy)) &&
            all(lessThan(worldTerrainXZ, reefCutout.zw))) discard;`);
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = `Earth tile ${tile.key}`;
  mesh.position.copy(origin);
  mesh.visible = false;
  mesh.receiveShadow = !unlit;
  return { mesh, height, grid };
}

// Terrarium RGB encodes signed metres with a 32768 offset. Preserve
// below-sea-level relief, rejecting transparent and impossible heights.
function validHeight(pixels, i) {
  return pixels[i+3] === 255 && pixels[i] >= 81 && pixels[i] < 166;
}

function demSampler(pixels, size, fallback) {
  return (u, v) => {
    const x = clamp(u * size - .5, 0, size - 1), y = clamp(v * size - .5, 0, size - 1);
    const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(size - 1, x0 + 1), y1 = Math.min(size - 1, y0 + 1);
    const decode = (column, row) => {
      const i = (row * size + column) * 4;
      // Replace a void before interpolation. Otherwise one missing corner
      // can pull both the mesh and the flight clearance down kilometres.
      if (!validHeight(pixels, i)) {
        const height = fallback?.((column+.5)/size, (row+.5)/size);
        if (!Number.isFinite(height)) throw new Error('Missing terrain height');
        return height;
      }
      return pixels[i] * 256 + pixels[i + 1] + pixels[i + 2] / 256 - 32768;
    };
    return THREE.MathUtils.lerp(
      THREE.MathUtils.lerp(decode(x0, y0), decode(x1, y0), x - x0),
      THREE.MathUtils.lerp(decode(x0, y1), decode(x1, y1), x - x0), y - y0);
  };
}

export function createStreamTerrain(scene, detailBounds, reefBounds, { roadPhotos, compactGpu = false, requireImagery = false, unlitImagery = false, reuseElevationGrid = false } = {}) {
  const earth = new THREE.Group();
  earth.name = 'Streamed Earth terrain';
  earth.matrixAutoUpdate = false;
  scene.add(earth);
  const coverage = Array.from({ length: 9 }, () => new THREE.Vector4(1, 1, -1, -1));
  const cache = new Map();
  const cacheLimit = compactGpu ? 52 : requireImagery ? 256 : 108;
  let active = new Map(), pending = 0, nextUpdate = 0, imageryCount = 0, detailReady = false;
  const raw = document.createElement('canvas');
  const ctx = raw.getContext('2d', { willReadFrequently: true });

  function address(z, x, y) {
    const count = 2 ** z;
    y = clamp(y, 0, count - 1);
    x = wrap(x, count);
    const key = tileKey(z, x, y);
    let tile = cache.get(key);
    if (!tile) {
      tile = { z, x, y, count, key };
      cache.set(key, tile);
    }
    return tile;
  }

  function readPixels(dem) {
    try {
      raw.width = raw.height = dem.width;
      ctx.drawImage(dem, 0, 0);
      return ctx.getImageData(0, 0, raw.width, raw.height).data;
    } finally {
      dem.close?.();
    }
  }

  // Refined tiles already have a complete parent mesh. Only the outermost
  // level needs to fetch an extra DEM if it contains missing samples.
  async function rootSampler(z, x, y, pixels, size) {
    if (z > rootZoom - 5) {
      for (let i = 0; i < pixels.length; i += 4) {
        if (validHeight(pixels, i)) continue;
        const col = Math.floor(x/2), row = Math.floor(y/2);
        const dem = await imageAt(terrariumOrigin + tileKey(z-1, col, row) + '.png');
        const width = dem.width;
        const parent = await rootSampler(z-1, col, row, readPixels(dem), width);
        return demSampler(pixels, size, (u,v) => parent((x%2+u)/2, (y%2+v)/2));
      }
    }
    return demSampler(pixels, size);
  }

  function request(tile, now, parent) {
    if (tile.mesh || tile.loading || now < (tile.retryAfter ?? 0) || pending >= (compactGpu ? 2 : 6)) return;
    tile.loading = true;
    pending++;
    const coarse = cache.get(tileKey(tile.z-1, Math.floor(tile.x/2), Math.floor(tile.y/2)));
    Promise.all([
      parent ? null : imageAt(terrariumOrigin + tile.key + '.png').catch(() => null),
      imageAt(imageryRoot + tile.z + '/' + tile.y + '/' + tile.x).catch(() => null)
    ]).then(async ([dem, photo]) => {
      if (requireImagery && !photo) {
        dem?.close?.();
        throw new Error('Waiting for terrain imagery');
      }
      if (!parent && !dem) {
        photo?.close?.();
        throw new Error('Waiting for elevation');
      }
      const source = parent || coarse;
      const inherit = source?.height && ((u,v) => tileElevation(source,
        (tile.x % 2 + u) / 2, (tile.y % 2 + v) / 2));
      let readHeight;
      if (parent) {
        if (!photo) throw new Error('No higher-resolution imagery for this terrain tile');
        readHeight = inherit;
      } else {
        const size = dem.width;
        const pixels = readPixels(dem);
        readHeight = inherit ? demSampler(pixels, size, inherit) :
          await rootSampler(tile.z, tile.x, tile.y, pixels, size).catch(error => {
            photo?.close?.();
            throw error;
          });
      }
      let texture = null;
      if (photo) {
        texture = new THREE.Texture(photo);
        texture.colorSpace = THREE.SRGBColorSpace;
        if (typeof ImageBitmap !== 'undefined' && photo instanceof ImageBitmap) {
          texture.flipY = false;
          // ImageBitmap data is already vertically ordered from the north edge.
        }
        texture.anisotropy = compactGpu ? 4 : 8;
        texture.needsUpdate = true;
      }
      // Each imagery child covers half of the parent's width. Keep the same elevation
      // cell spacing and inherit the same triangle diagonals when there is no new DEM.
      const grid = parent && reuseElevationGrid ? Math.max(1, parent.grid / 2) :
        roadPhotos && tile.z === elevationZoom ? (compactGpu ? 64 : 128) : elevationGrid;
      try {
        Object.assign(tile, makeMesh(tile, grid, readHeight, texture, detailBounds, reefBounds, unlitImagery), { photo });
      } catch (error) {
        texture?.dispose();
        photo?.close?.();
        throw error;
      }
      if (texture && !texture.flipY) {
        const uv = tile.mesh.geometry.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));
      }
      roadPhotos?.apply(tile.mesh.material);
      earth.add(tile.mesh);
    }).catch(() => { tile.retryAfter = performance.now() + 16000; }).finally(() => {
      pending--;
      tile.loading = false;
    });
  }

  // The photographic tiles contain the modern waterline. Retain their cache
  // while viewing the ETOPO reconstruction, but release the terrain cutouts.
  function setEnabled(enabled) {
    earth.visible = enabled;
    if (!enabled) for (const bounds of coverage) bounds.set(1,1,-1,-1);
    nextUpdate = 0;
  }

  function rebase(anchor, east, south) {
    earth.matrix.set(east.x, east.y, east.z, 0,
      anchor.x, anchor.y, anchor.z, -radius,
      south.x, south.y, south.z, 0,
      0, 0, 0, 1);
    earth.matrixWorldNeedsUpdate = true;
  }

  function update(now, lat, lon, flyingHeight, viewportHeight, sharpen = false, lookAhead) {
    if (!earth.visible || now < nextUpdate) return;
    nextUpdate = now + (compactGpu ? 260 : 170);
    const u = (lon / (2 * Math.PI) + .5), v = mercatorY(lat);
    const count = 2 ** rootZoom;
    const rootX = Math.floor(u * count), rootY = Math.floor(v * count);
    const roots = [address(rootZoom, rootX, rootY)];
    if (lookAhead) {
      const [latitude, longitude] = lookAhead;
      const ahead = address(rootZoom,
        Math.floor((longitude / (2 * Math.PI) + .5) * count),
        Math.floor(mercatorY(latitude) * count));
      if (ahead !== roots[0]) roots.push(ahead);
    }
    for (const [x, y] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]]) {
      const neighbor = address(rootZoom, rootX+x, rootY+y);
      if (!roots.includes(neighbor)) roots.push(neighbor);
    }
    const next = new Map();
    const open = new Set();
    detailReady = false;
    let splits = 0;
    const maxZoom = sharpen ? imageryZoom : elevationZoom;
    const consider = tile => {
      tile.lastUsed = now;
      open.add(tile.key);
      if (!tile.mesh) {
        request(tile, now);
        return;
      }
      const width = 2 * Math.PI * radius * Math.cos(lat) / tile.count;
      const du = wrap(u - (tile.x + .5) / tile.count + .5, 1) - .5;
      const dv = v - (tile.y + .5) / tile.count;
      const containsFlight = Math.floor(wrap(u, 1) * tile.count) === tile.x &&
        clamp(Math.floor(v * tile.count), 0, tile.count - 1) === tile.y;
      const distance = Math.hypot(
        Math.max(0, Math.abs(du * tile.count) - .46) * width,
        Math.max(0, Math.abs(dv * tile.count) - .46) * width, Math.max(55, flyingHeight));
      const projectedPixels = width * Math.min(900, viewportHeight) / Math.max(distance, 60);
      const needsRefinement = tile.z < maxZoom && distance < width * 1.1 && projectedPixels > 240;
      if (splits < (compactGpu ? 9 : 20) && needsRefinement) {
        const children = [[0,0],[1,0],[0,1],[1,1]].map(([x,y]) => address(tile.z+1, tile.x*2+x, tile.y*2+y));
        for (const child of children) {
          open.add(child.key);
          child.lastUsed = now;
          request(child, now, tile.z >= elevationZoom ? tile : undefined);
        }
        if (children.every(child => child.mesh && (!requireImagery || child.photo))) {
          splits++;
          const proximity = child => Math.hypot(
            wrap(u * child.count - child.x - .5 + child.count / 2, child.count) - child.count / 2,
            v * child.count - child.y - .5);
          children.sort((a,b) => proximity(a) - proximity(b)).forEach(consider);
          return;
        }
      }
      if (containsFlight) detailReady = Boolean(tile.photo) && !needsRefinement;
      next.set(tile.key, tile);
    };
    roots.forEach((tile, i) => {
      consider(tile);
      if (tile.mesh) coverage[i]?.set(tile.x / tile.count, tile.y / tile.count, (tile.x+1) / tile.count, (tile.y+1) / tile.count);
      else coverage[i]?.set(1, 1, -1, -1);
    });
    for (const tile of active.values()) tile.mesh.visible = false;
    for (const tile of next.values()) tile.mesh.visible = !requireImagery || Boolean(tile.photo);
    active = next;
    imageryCount = [...active.values()].filter(tile => tile.photo).length;
    if (cache.size > cacheLimit) {
      const stale = [...cache.values()].filter(tile => !tile.loading && !open.has(tile.key))
        .sort((a,b) => (a.lastUsed ?? 0) - (b.lastUsed ?? 0));
      for (const tile of stale.slice(0, cache.size - cacheLimit)) {
        tile.mesh?.removeFromParent();
        tile.mesh?.geometry.dispose();
        tile.mesh?.material.map?.dispose();
        tile.mesh?.material.dispose();
        tile.photo?.close?.();
        cache.delete(tile.key);
      }
    }
  }

  function tileAt(latitude, longitude, tiles = active) {
    const u = wrap(longitude / (2 * Math.PI) + .5, 1), v = mercatorY(latitude);
    for (let z = imageryZoom; z >= rootZoom; z--) {
      const count = 2 ** z, x = Math.floor(u * count), y = Math.floor(v * count);
      const tile = tiles.get(tileKey(z, x, y));
      if (!tile?.mesh || (tiles === cache && !tile.photo)) continue;
      if (tiles === cache && z > rootZoom) {
        const siblingX = x - x % 2, siblingY = y - y % 2;
        const siblings = [[siblingX, siblingY], [siblingX + 1, siblingY],
          [siblingX, siblingY + 1], [siblingX + 1, siblingY + 1]];
        const family = siblings.map(([col, row]) => cache.get(tileKey(z, col, row)));
        if (!family.every(sibling => sibling?.photo)) continue;
        const now = performance.now();
        for (const sibling of family) sibling.lastUsed = now;
      }
      return { tile, u: u * count - x, v: v * count - y };
    }
  }

  function sample(latitude, longitude) {
    if (!earth.visible) return NaN;
    const hit = tileAt(latitude, longitude);
    return hit ? tileElevation(hit.tile, hit.u, hit.v) : NaN;
  }

  function readyAt(latitude, longitude, flyingHeight, viewportHeight) {
    // A prefetched patch remains ready as the render focus moves down the flight corridor.
    const hit = tileAt(latitude, longitude, cache);
    if (!hit?.tile.photo) return false;
    const width = 2 * Math.PI * radius * Math.cos(latitude) / hit.tile.count;
    const distance = Math.hypot(Math.max(0, Math.abs(hit.u - .5) - .46) * width,
      Math.max(0, Math.abs(hit.v - .5) - .46) * width, Math.max(55, flyingHeight));
    return hit.tile.z >= imageryZoom || distance >= width * 1.1 ||
      width * Math.min(900, viewportHeight) <= distance * 240;
  }

  function pick(ray) {
    if (!earth.visible) return;
    const inside = (point, bounds) => point.x > bounds.x && point.x < bounds.z &&
      point.z > bounds.y && point.z < bounds.w;
    const meshes = Array.from(active.values(), tile => tile.mesh);
    return ray.intersectObjects(meshes, false).find(hit =>
      !inside(hit.point, reefBounds) && !inside(hit.point, detailBounds));
  }

  return { setEnabled, rebase, update, sample, readyAt, pick, coverage, get detailReady() { return detailReady; },
    get tiles() { return earth.visible ? active.size : 0; }, get photos() { return earth.visible ? imageryCount : 0; } };
}
