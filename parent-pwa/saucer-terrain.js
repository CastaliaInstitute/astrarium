import { insideDriveway, roofs, addDrivewayStructure, addDrivewayWoodland, drivewayDetail, drivewaySurface } from './monument-scenery.js?v=437';
import * as THREE from './vendor/three.module.js';
import './vendor/geotiff.js';

export const defaultSite = { latitude: 40.3356, longitude: -105.585 };
// Model axes are east and south in metres. Preserve the DEM origin.
const barn = roofs[2];
export const monumentDriveway = {
  parking(lat, lon, metresPerDegree) {
    const east = metresPerDegree * Math.cos(this.latitude * Math.PI / 180);
    // Device location can land anywhere on the house, drive or barn.
    // Limit this preference to the modeled property, never the 650 m DEM.
    const x=(lon-this.longitude)*east, z=(this.latitude-lat)*metresPerDegree;
    if(!Number.isFinite(x+z)||x< -32||x>32||z< -34||z>32)return null;
    return {latitude:this.latitude-barn.z/metresPerDegree, longitude:this.longitude+barn.x/east};
  },
  support(x,z,ground) {
    const dx=x-barn.x, dz=z-barn.z, c=Math.cos(barn.angle), s=Math.sin(barn.angle);
    if(Math.abs(c*dx-s*dz)>barn.w/2 || Math.abs(s*dx+c*dz)>barn.d/2)return ground(x,z);
    // The vent is 1.83 m above the eaves with a 0.95 m tall cap.
    return ground(barn.x,barn.z)+barn.h+1.83+.95/2+.35;
  },
  latitude: 39.124146, longitude: -104.880685, bearing: 37,
  terrain: { dem: './earth-landing/monument/dem.tif', aerial: './earth-landing/monument/aerial.jpg',
    cover: './earth-landing/monument/woodland.png', woodland: true,
    // USGS MapServer export extent, EPSG:4326. The square JPEG and its
    // woodland mask cover more latitude than the square-in-metres DEM.
    aerialBounds: {west:-104.89232549082082,east:-104.86914050917919,
      south:39.11265450917918,north:39.135839490820814} }
};
export const planetRadius = 6371000;
const degrees = Math.PI / 180;
const forestColors = new Set(['104,171,95', '28,95,44', '181,197,143', '108,159,184']);
const localRadius = 1000;

async function fetchRaster(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('Terrain data returned HTTP ' + response.status);
  return response.blob();
}

function urlWith(base, entries) {
  const url = new URL(base);
  url.search = new URLSearchParams(entries);
  return url;
}

function rasterUrls(site) {
  const latOffset = localRadius / (planetRadius * degrees);
  const lonOffset = latOffset / Math.cos(site.latitude * degrees);
  const bounds = [site.longitude - lonOffset, site.latitude - latOffset,
    site.longitude + lonOffset, site.latitude + latOffset];
  if (Math.abs(site.latitude) > 80 || bounds[0] < -180 || bounds[2] > 180) {
    throw new Error('Terrain tiles are unavailable at this coordinate.');
  }
  const common = { bbox: bounds.join(','), bboxSR: 4326, imageSR: 4326,
    size: '1024,1024', f: 'image', adjustAspectRatio: 'false' };
  return {
    aerialBounds:{west:bounds[0],east:bounds[2],south:site.latitude-lonOffset,north:site.latitude+lonOffset},
    dem: urlWith('https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/exportImage',
      { ...common, format: 'tiff', pixelType: 'F32' }),
    aerial: urlWith('https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/export',
      { ...common, format: 'jpg' }),
    cover: urlWith('https://www.mrlc.gov/geoserver/mrlc_Land-Cover-Native_conus_year_data/wms',
      { service: 'WMS', version: '1.1.1', request: 'GetMap', layers: 'Land-Cover-Native_conus_year_data',
        styles: '', srs: 'EPSG:4326', bbox: common.bbox, width: 128, height: 128, format: 'image/png', time: '2024-01-01' })
  };
}

export async function loadLandingTerrain(site, signal, localTerrain, compactGpu = false) {
  const isDefault = site.latitude === defaultSite.latitude && site.longitude === defaultSite.longitude;
  const urls = localTerrain ? localTerrain : isDefault ?
    { dem: './earth-landing/dem.tif', aerial: './earth-landing/aerial.jpg', cover: './earth-landing/cover.png' } : rasterUrls(site);
  async function aerialImage(blob) {
    if(!compactGpu || !localTerrain?.woodland)return createImageBitmap(blob);
    // Two terrain materials reference the same aerial. Keep a single reduced
    // bitmap, including on WebKit versions that ignore bitmap resize options.
    const target=1536;
    const bitmap=await createImageBitmap(blob,{resizeWidth:target,resizeHeight:target})
      .catch(()=>createImageBitmap(blob));
    if(bitmap.width<=target)return bitmap;
    const small=document.createElement('canvas');
    small.width=small.height=target;
    try {
      small.getContext('2d').drawImage(bitmap,0,0,target,target);
      return await createImageBitmap(small);
    } finally {
      bitmap.close();
      small.width=small.height=1;
    }
  }
  const [demBlob, aerial, cover] = await Promise.all([
    fetchRaster(urls.dem, signal),
    urls.aerial ? fetchRaster(urls.aerial, signal).then(aerialImage).catch(() => null) : null,
    urls.cover ? fetchRaster(urls.cover, signal).then(blob => createImageBitmap(blob)).catch(() => null) : null
  ]);
  // AbortController stops fetch, but a finished response may still have a
  // bitmap decode in progress when a different flight takes over.
  function checkRequest() {
    if (!signal?.aborted) return;
    aerial?.close();
    cover?.close();
    throw new DOMException('Landing terrain superseded', 'AbortError');
  }
  checkRequest();
  const bytes = await demBlob.arrayBuffer();
  checkRequest();
  const image = await (await globalThis.GeoTIFF.fromArrayBuffer(bytes)).getImage();
  checkRequest();
  const [west, south, east, north] = image.getBoundingBox();
  const width = image.getWidth(), height = image.getHeight();
  const samples = (await image.readRasters())[0];
  checkRequest();
  if (![west, south, east, north].every(Number.isFinite) ||
      !(west < site.longitude && site.longitude < east && south < site.latitude && site.latitude < north) ||
      width < 2 || height < 2) throw new Error('Terrain grid does not cover the selected coordinates.');
  const metresPerDegree = degrees * planetRadius;
  const longitudeScale = metresPerDegree * Math.cos(site.latitude * degrees);
  // +X is east and +Z is south. The elevation scene is in metres from this origin.
  // Keep georeferencing for imagery independent of the terrain samples.
  const photoBounds=urls.aerialBounds ?? {west,south,east,north};
  const photoU=x=>(x/longitudeScale+(site.longitude-photoBounds.west))/(photoBounds.east-photoBounds.west);
  const photoV=z=>(z/metresPerDegree+(photoBounds.north-site.latitude))/(photoBounds.north-photoBounds.south);
  const minX = (west - site.longitude) * longitudeScale, maxX = (east - site.longitude) * longitudeScale;
  const minZ = (site.latitude - north) * metresPerDegree, maxZ = (site.latitude - south) * metresPerDegree;
  function sample(x, z) {
    if (x < minX || x > maxX || z < minZ || z > maxZ) return NaN;
    const u = THREE.MathUtils.clamp((x - minX) / (maxX - minX) * width - .5, 0, width - 1);
    const v = THREE.MathUtils.clamp((z - minZ) / (maxZ - minZ) * height - .5, 0, height - 1);
    const row = Math.floor(v), column = Math.floor(u);
    const i = row * width + column;
    const nextColumn = Math.min(column + 1, width - 1) - column;
    const nextRow = (Math.min(row + 1, height - 1) - row) * width;
    const values = [samples[i], samples[i + nextColumn], samples[i + nextRow], samples[i + nextRow + nextColumn]];
    if (!values.every(value => Number.isFinite(value) && value > -1000 && value < 9000)) return NaN;
    const [a,b,c,d] = values;
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(a,b,u-column), THREE.MathUtils.lerp(c,d,u-column), v-row);
  }
  const elevation = sample(0, 0);
  if (!Number.isFinite(elevation)) throw new Error('The terrain grid has no elevation at this location.');
  function ground(x, z) {
    const value = sample(x, z);
    return Number.isFinite(value) ? value - elevation - (x * x + z * z) / (2 * planetRadius) : NaN;
  }

  // Preserve the outer 3/4 at its original spacing. Use one vertex per
  // source cell in the central quarter with no seams between resolutions.
  const size = !compactGpu && Math.min(width, height) >= 1024 ? 448 : 256;
  const segments=size!==448 && !localTerrain && !isDefault ? (compactGpu ? 320 : 384) : size;
  const geometry = new THREE.PlaneGeometry(maxX - minX, maxZ - minZ, segments, segments);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate((maxX + minX) / 2, 0, (maxZ + minZ) / 2);
  const vertices = geometry.attributes.position;
  if (size === 448) {
    const uv = geometry.attributes.uv;
    const fraction = i => i <= 96 ? i / 256 : i >= 352 ? 1 - (448 - i) / 256 : .375 + (i - 96) / 1024;
    geometry.userData.cellAt = t => t <= .375 ? t * 256 : t >= .625 ? 448 - (1 - t) * 256 : 96 + (t - .375) * 1024;
    for (let i = 0; i < vertices.count; i++) {
      const u = fraction(i % (size + 1)), v = fraction(Math.floor(i / (size + 1)));
      vertices.setX(i, THREE.MathUtils.lerp(minX, maxX, u));
      vertices.setZ(i, THREE.MathUtils.lerp(minZ, maxZ, v));
      uv.setXY(i, u, 1 - v);
    }
  }
  for (let index = 0; index < vertices.count; index++) {
    const value = ground(THREE.MathUtils.clamp(vertices.getX(index), minX, maxX),
      THREE.MathUtils.clamp(vertices.getZ(index), minZ, maxZ));
    vertices.setY(index, Number.isFinite(value) ? value : -1);
  }
  geometry.computeVertexNormals();

  const meshHeight = createTerrainHeightSampler(geometry, minX, maxX, minZ, maxZ);
  let contactHeight = meshHeight, apronDetail;

  const texture = aerial ? new THREE.Texture(aerial) : null;
  if (texture) {
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = false;
    texture.anisotropy = compactGpu ? 2 : 8;
    texture.needsUpdate = true;
    const uv = geometry.attributes.uv;
    for (let i=0;i<uv.count;i++) {
      uv.setXY(i,photoU(vertices.getX(i)),photoV(vertices.getZ(i)));
    }
  }
  const group = new THREE.Group();
  const surface = new THREE.MeshStandardMaterial({ map: texture,
    color: texture ? 0xffffff : (localTerrain?.color ?? 0x777b67), roughness: 1 });
  group.add(new THREE.Mesh(geometry, localTerrain?.woodland ? drivewaySurface(surface) : surface));
  if (localTerrain?.woodland) {
    const { x, z } = drivewayDetail;
    const apron = new THREE.PlaneGeometry(x * 2, z * 2, 144, 164).rotateX(-Math.PI / 2);
    const points = apron.attributes.position, uv = apron.attributes.uv;
    for (let i = 0; i < points.count; i++) {
      const east = points.getX(i), south = points.getZ(i);
      const edge = Math.min(x - Math.abs(east), z - Math.abs(south));
      const blend = THREE.MathUtils.smoothstep(edge, 0, 9);
      points.setY(i, THREE.MathUtils.lerp(meshHeight(east, south), ground(east, south), blend));
      uv.setXY(i,photoU(east),photoV(south));
    }
    apron.computeVertexNormals();
    apron.computeBoundingBox();
    apronDetail = new THREE.Mesh(apron, drivewaySurface(surface.clone(), true));
    apronDetail.receiveShadow = true;
    group.add(apronDetail);
    const near = createTerrainHeightSampler(apron, -x, x, -z, z);
    contactHeight = (east, south) => Math.abs(east) <= x && Math.abs(south) <= z
      ? near(east, south) : meshHeight(east, south);
  }
  const trees = cover ? addForest(group, cover, contactHeight, minX, maxX, minZ, maxZ, localTerrain?.woodland, compactGpu, photoU, photoV) : 0;
  if (localTerrain?.woodland) addDrivewayStructure(group, contactHeight);
  cover?.close();
  return {
    group, footprints: localTerrain?.woodland ? roofs : null, apron: apronDetail, ground: contactHeight, elevation, aerial: !!aerial, trees,
    map: aerial ? { image: aerial, ...photoBounds } : null,
    dispose() {
      group.traverse(part => {
        part.geometry?.dispose();
        part.material?.dispose();
      });
      texture?.dispose();
      aerial?.close();
    }
  };
}

// Sample the same triangles used to render the terrain instead of smoothing across valleys.
export function createTerrainHeightSampler(geometry, minX, maxX, minZ, maxZ) {
  const vertices = geometry.attributes.position;
  const { widthSegments: xSegments, heightSegments: zSegments } = geometry.parameters;
  return (x, z) => {
    if (x < minX || x > maxX || z < minZ || z > maxZ) return NaN;
    const tx = (x - minX) / (maxX - minX), tz = (z - minZ) / (maxZ - minZ);
    const cellAt = geometry.userData.cellAt;
    const u = cellAt ? cellAt(tx) : tx * xSegments;
    const v = cellAt ? cellAt(tz) : tz * zSegments;
    const col = Math.min(Math.floor(u), xSegments - 1), row = Math.min(Math.floor(v), zSegments - 1);
    const du = u - col, dv = v - row;
    const i = row * (xSegments + 1) + col;
    const a = vertices.getY(i), b = vertices.getY(i + xSegments + 1);
    const c = vertices.getY(i + xSegments + 2), d = vertices.getY(i + 1);
    return du + dv <= 1 ? a + du * (d - a) + dv * (b - a) :
      c + (1 - du) * (b - c) + (1 - dv) * (d - c);
  };
}

function addForest(group, cover, ground, minX, maxX, minZ, maxZ, woodland, compactGpu, photoU, photoV) {
  const canvas = document.createElement('canvas');
  canvas.width = cover.width;
  canvas.height = cover.height;
  const paint = canvas.getContext('2d');
  paint.drawImage(cover, 0, 0);
  const pixels = paint.getImageData(0, 0, cover.width, cover.height).data;
  let seed = 417;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const trees = [];
  const spacing = woodland ? 9 : 18;
  for (let row = minZ + 8; row < maxZ - 8; row += spacing) {
    for (let col = minX + 8; col < maxX - 8; col += spacing) {
      const x = col + (random() - .5) * spacing * .66, z = row + (random() - .5) * spacing * .66;
      const distance = Math.hypot(x, z);
      if (compactGpu && woodland && distance>350)continue;
      if (woodland && insideDriveway(x,z)) continue;
      if (distance < (woodland ? 10 : 22) || (distance > (woodland ? 160 : 360) && random() > (woodland ? .092 : .47))) continue;
      const u=woodland ? photoU(x) : (x-minX)/(maxX-minX);
      const v=woodland ? photoV(z) : (z-minZ)/(maxZ-minZ);
      const i=(Math.floor(v*cover.height)*cover.width+Math.floor(u*cover.width))*4;
      if (!forestColors.has(pixels.slice(i, i + 3).join(','))) continue;
      const y = ground(x, z);
      if (Number.isFinite(y)) trees.push([x, y, z, woodland ? 5.5 + random() * 10 : 18 + random() * 14]);
    }
  }
  if (!trees.length) return 0;
  if (woodland) {
    addDrivewayWoodland(group, trees);
    return trees.length;
  }
  const bark = new THREE.InstancedMesh(new THREE.CylinderGeometry(.15, .24, 1, 5),
    new THREE.MeshStandardMaterial({ color: 0x634b32 }), trees.length);
  const needles = new THREE.InstancedMesh(new THREE.ConeGeometry(1.5, 1, 7),
    new THREE.MeshStandardMaterial({ color: 0x344f34, roughness: 1 }), trees.length * 2);
  const pose = new THREE.Object3D();
  const tint = new THREE.Color();
  for (const [index, [x, y, z, height]] of trees.entries()) {
    pose.position.set(x, y + height * .3, z);
    pose.scale.set(1, height * .6, 1);
    pose.updateMatrix();
    bark.setMatrixAt(index, pose.matrix);
    for (let tier = 0; tier < 2; tier++) {
      const width = height * (tier ? .102 : .145);
      pose.position.set(x, y + height * (.53 + tier * .22), z);
      pose.scale.set(width, height * .5, width);
      pose.updateMatrix();
      needles.setMatrixAt(index * 2 + tier, pose.matrix);
      needles.setColorAt(index * 2 + tier, tint.setHSL(.25 + random() * .07, .24 + random() * .15, .20 + random() * .12));
    }
  }
  group.add(bark, needles);
  return trees.length;
}
