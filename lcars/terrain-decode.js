// The same decoder runs inline on WebViews without module workers.
import './vendor/geotiff.js';

import * as THREE from './vendor/three.module.js';

export function gridSampler(grid,{minX,maxX,minZ,maxZ},planetRadius){
  const {width,height,samples}=grid;
  const valid=value=>Number.isFinite(value) && value > -1000 && value < 9000;
  function sample(x, z) {
    if (x < minX || x > maxX || z < minZ || z > maxZ) return NaN;
    const u = THREE.MathUtils.clamp((x - minX) / (maxX - minX) * width - .5, 0, width - 1);
    const v = THREE.MathUtils.clamp((z - minZ) / (maxZ - minZ) * height - .5, 0, height - 1);
    const row = Math.floor(v), column = Math.floor(u);
    const i = row * width + column;
    const nextColumn = Math.min(column + 1, width - 1) - column;
    const nextRow = (Math.min(row + 1, height - 1) - row) * width;
    const a=samples[i], b=samples[i+nextColumn], c=samples[i+nextRow], d=samples[i+nextRow+nextColumn];
    if(!(valid(a)&&valid(b)&&valid(c)&&valid(d)))return NaN;
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(a,b,u-column), THREE.MathUtils.lerp(c,d,u-column), v-row);
  }
  const elevation = sample(0, 0);
  if (!Number.isFinite(elevation)) throw new Error('The terrain grid has no elevation at this location.');
  function ground(x, z) {
    const value = sample(x, z);
    return Number.isFinite(value) ? value - elevation - (x * x + z * z) / (2 * planetRadius) : NaN;
  }

  return {ground,elevation};
}

function buildGrid(grid,{site,planetRadius,compactGpu,localTerrain,isDefault}){
  const degrees=Math.PI/180;
  const {bounds:[west,south,east,north],width,height,samples}=grid;
  if (![west, south, east, north].every(Number.isFinite) ||
      !(west < site.longitude && site.longitude < east && south < site.latitude && site.latitude < north) ||
      width < 2 || height < 2) throw new Error('Terrain grid does not cover the selected coordinates.');
  const metresPerDegree = degrees * planetRadius;
  const longitudeScale = metresPerDegree * Math.cos(site.latitude * degrees);
  // +X is east and +Z is south. The elevation scene is in metres from this origin.
  const minX = (west - site.longitude) * longitudeScale, maxX = (east - site.longitude) * longitudeScale;
  const minZ = (site.latitude - north) * metresPerDegree, maxZ = (site.latitude - south) * metresPerDegree;
  const extent={minX,maxX,minZ,maxZ};
  const {ground}=gridSampler(grid,extent,planetRadius);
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

  return {...grid,extent,parameters:geometry.parameters,indices:geometry.index.array,
    positions:vertices.array,normals:geometry.attributes.normal.array,uv:geometry.attributes.uv.array};
}

async function decode({blob,options}) {
  const file=await globalThis.GeoTIFF.fromArrayBuffer(await blob.arrayBuffer());
  const image=await file.getImage();
  const samples=(await image.readRasters())[0];
  return buildGrid({bounds:image.getBoundingBox(),width:image.getWidth(),height:image.getHeight(),samples},options);
}

if(typeof WorkerGlobalScope!=='undefined' && self instanceof WorkerGlobalScope){
  self.onmessage=async ({data})=>{
    try{
      const grid=await decode(data);
      self.postMessage(grid,[grid.samples,grid.indices,grid.positions,grid.normals,grid.uv].map(a=>a.buffer));
    }catch(error){self.postMessage({error:error.message});}
  };
}

export async function decodeTerrain(blob,signal,options){
  const task={blob,options};
  if(typeof Worker==='undefined')return decode(task);
  let worker;
  try{worker=new Worker(new URL('./terrain-decode.js',import.meta.url),{type:'module'});}
  catch{return decode(task);}
  let abort;
  try{
    const result=await new Promise((resolve,reject)=>{
      abort=()=>reject(new DOMException('Landing terrain superseded','AbortError'));
      if(signal?.aborted)return abort();
      signal?.addEventListener('abort',abort,{once:true});
      worker.onmessage=({data})=>data.error?reject(new Error(data.error)):resolve(data);
      worker.onerror=event=>{event.preventDefault();resolve(null);};
      worker.postMessage(task);
    });
    return result??decode(task);
  }finally{
    signal?.removeEventListener('abort',abort);
    worker.terminate();
  }
}
