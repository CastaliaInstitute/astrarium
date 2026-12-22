#!/usr/bin/env node
// Usage: node scripts/extract_plateau_building.cjs tile.b3dm model.glb BUILDING_GML_ID [...]
const { readFileSync, writeFileSync } = require('node:fs');
const draco3d = require('draco3d');

function readTile(file) {
  const tile = readFileSync(file);
  if (tile.length < 28 || tile.toString('ascii', 0, 4) !== 'b3dm' ||
      tile.readUInt32LE(4) !== 1 || tile.readUInt32LE(8) !== tile.length) {
    throw new Error('Expected a complete version 1 B3DM tile');
  }
  const featureLength = tile.readUInt32LE(12) + tile.readUInt32LE(16);
  const batchStart = 28 + featureLength;
  const batchEnd = batchStart + tile.readUInt32LE(20);
  const glb = tile.subarray(batchEnd + tile.readUInt32LE(24));
  if (glb.length < 28 || glb.toString('ascii', 0, 4) !== 'glTF' || glb.readUInt32LE(4) !== 2) {
    throw new Error('Expected an embedded GLB 2.0 model');
  }
  const jsonEnd = 20 + glb.readUInt32LE(12);
  const document = JSON.parse(glb.toString('utf8', 20, jsonEnd));
  const binary = glb.subarray(jsonEnd + 8, jsonEnd + 8 + glb.readUInt32LE(jsonEnd));
  return { document, binary, batch: JSON.parse(tile.toString('utf8', batchStart, batchEnd)) };
}

function viewBytes(binary, view) {
  const start = view.byteOffset ?? 0;
  return binary.subarray(start, start + view.byteLength);
}

function localAxes(center) {
  const [x, y, z] = center;
  const horizontal = Math.hypot(x, y);
  const lon = Math.atan2(y, x);
  let lat = Math.atan2(z, horizontal);
  const eccentricity = 0.00669437999014;
  for (let i = 0; i < 7; i++) {
    const sin = Math.sin(lat);
    const radius = 6378137 / Math.sqrt(1 - eccentricity * sin * sin);
    lat = Math.atan2(z + eccentricity * radius * sin, horizontal);
  }
  const sl = Math.sin(lon), cl = Math.cos(lon);
  const sp = Math.sin(lat), cp = Math.cos(lat);
  return [[-sl, cl, 0], [cp * cl, cp * sl, sp], [sp * cl, sp * sl, -cp]];
}

// PLATEAU's B3DM geometry is glTF Y-up. The 3D Tiles transform puts it in
// Earth-fixed coordinates before the RTC translation is added.
function transformVector(values, at, axes) {
  const x = values[at], y = -values[at + 2], z = values[at + 1];
  return axes.map(axis => axis[0] * x + axis[1] * y + axis[2] * z);
}

function decodePrimitive(draco, decoder, primitive, source, selected, axes) {
  const compression = primitive.extensions?.KHR_draco_mesh_compression;
  if (!compression || primitive.mode !== 4) throw new Error('Expected Draco triangle geometry');
  const compressed = viewBytes(source.binary, source.document.bufferViews[compression.bufferView]);
  const buffer = new draco.DecoderBuffer();
  const mesh = new draco.Mesh();
  const face = new draco.DracoInt32Array();
  try {
    buffer.Init(new Int8Array(compressed.buffer, compressed.byteOffset, compressed.length), compressed.length);
    const status = decoder.DecodeBufferToMesh(buffer, mesh);
    if (!status.ok() || !mesh.num_faces()) throw new Error('Could not decode PLATEAU triangles');
    const attributes = {};
    for (const semantic of ['_BATCHID', 'POSITION', 'NORMAL', 'TEXCOORD_0']) {
      const id = compression.attributes[semantic];
      if (id === undefined) continue;
      const attribute = decoder.GetAttributeByUniqueId(mesh, id);
      const values = new draco.DracoFloat32Array();
      try {
        if (!decoder.GetAttributeFloatForAllPoints(mesh, attribute, values)) {
          throw new Error('Could not decode ' + semantic);
        }
        attributes[semantic] = {
          width: attribute.num_components(),
          data: Float32Array.from({ length: values.size() }, (_, i) => values.GetValue(i))
        };
      } finally {
        draco.destroy(values);
      }
    }
    const batch = attributes._BATCHID?.data;
    if (!batch || !attributes.POSITION) throw new Error('Missing building IDs or vertex positions');
    delete attributes._BATCHID;

    const indexes = [];
    const remap = new Map();
    for (let i = 0; i < mesh.num_faces(); i++) {
      decoder.GetFaceFromMesh(mesh, i, face);
      const a = face.GetValue(0), b = face.GetValue(1), c = face.GetValue(2);
      if (!selected.has(batch[a])) continue;
      if (batch[a] !== batch[b] || batch[a] !== batch[c]) throw new Error('Triangle crosses building IDs');
      for (const index of [a, b, c]) {
        if (!remap.has(index)) remap.set(index, remap.size);
        indexes.push(remap.get(index));
      }
    }
    if (!indexes.length) return null;
    for (const [semantic, attribute] of Object.entries(attributes)) {
      const output = new Float32Array(remap.size * attribute.width);
      for (const [old, index] of remap) {
        const at = old * attribute.width;
        const values = semantic === 'POSITION' || semantic === 'NORMAL'
          ? transformVector(attribute.data, at, axes)
          : attribute.data.subarray(at, at + attribute.width);
        output.set(values, index * attribute.width);
      }
      attribute.data = output;
    }
    return { attributes, indexes: Uint32Array.from(indexes), material: primitive.material };
  } finally {
    draco.destroy(face);
    draco.destroy(mesh);
    draco.destroy(buffer);
  }
}

function bounds(values, width) {
  const min = Array(width).fill(Infinity), max = Array(width).fill(-Infinity);
  for (let i = 0; i < values.length; i++) {
    const axis = i % width;
    min[axis] = Math.min(min[axis], values[i]);
    max[axis] = Math.max(max[axis], values[i]);
  }
  return { min, max };
}

function makeGlb(source, parts, selected, center, axes) {
  const gltf = source.document;
  const chunks = [], bufferViews = [], accessors = [];
  let offset = 0;
  function append(bytes, target) {
    const view = { buffer: 0, byteOffset: offset, byteLength: bytes.length };
    if (target) view.target = target;
    chunks.push(bytes);
    const pad = (4 - bytes.length % 4) % 4;
    if (pad) chunks.push(Buffer.alloc(pad));
    offset += bytes.length + pad;
    bufferViews.push(view);
    return bufferViews.length - 1;
  }
  const asBuffer = array => Buffer.from(array.buffer, array.byteOffset, array.byteLength);
  const images = (gltf.images ?? []).map(image => {
    if (image.bufferView === undefined) throw new Error('Expected embedded PLATEAU textures');
    return { ...image, bufferView: append(viewBytes(source.binary, gltf.bufferViews[image.bufferView])) };
  });
  const primitives = parts.map(part => {
    const attributes = {};
    for (const [semantic, { data, width }] of Object.entries(part.attributes)) {
      const accessor = { bufferView: append(asBuffer(data), 34962), componentType: 5126,
        count: data.length / width, type: 'VEC' + width };
      if (semantic === 'POSITION') Object.assign(accessor, bounds(data, width));
      accessors.push(accessor);
      attributes[semantic] = accessors.length - 1;
    }
    accessors.push({ bufferView: append(asBuffer(part.indexes), 34963), componentType: 5125,
      count: part.indexes.length, type: 'SCALAR' });
    return { attributes, indices: accessors.length - 1, material: part.material, mode: 4 };
  });
  const extensions = values => values?.filter(name => !['CESIUM_RTC','KHR_draco_mesh_compression'].includes(name));
  const output = {
    asset: { version: '2.0', generator: 'Atlas Projector PLATEAU building extraction' },
    scene: 0, scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, extras: { source: 'MLIT Project PLATEAU', buildingIds: [...selected].map(i => source.batch.gml_id[i]),
      ecefOrigin: center, localBasisEastUpSouth: axes } }],
    meshes: [{ primitives }], materials: gltf.materials, samplers: gltf.samplers,
    images, textures: gltf.textures, extensionsUsed: extensions(gltf.extensionsUsed),
    extensionsRequired: extensions(gltf.extensionsRequired),
    buffers: [{ byteLength: offset }], bufferViews, accessors
  };
  let json = Buffer.from(JSON.stringify(output));
  json = Buffer.concat([json, Buffer.alloc((4 - json.length % 4) % 4, 32)]);
  const header = Buffer.alloc(20), binaryHeader = Buffer.alloc(8);
  header.write('glTF'); header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + json.length + offset, 8);
  header.writeUInt32LE(json.length, 12); header.write('JSON', 16);
  binaryHeader.writeUInt32LE(offset); binaryHeader.write('BIN\0', 4);
  return Buffer.concat([header, json, binaryHeader, ...chunks]);
}

async function main([input, output, ...ids]) {
  if (!input || !output || !ids.length) throw new Error('Pass a B3DM tile, a GLB output path, and building GML IDs');
  const source = readTile(input);
  const selected = new Set(ids.map(id => {
    const index = source.batch.gml_id.indexOf(id);
    if (index < 0) throw new Error('Building ID is absent from the tile: ' + id);
    return index;
  }));
  const center = source.document.extensions?.CESIUM_RTC?.center;
  if (!center || center.length !== 3) throw new Error('The source tile has no Earth-fixed RTC anchor');
  const axes = localAxes(center);
  const draco = await draco3d.createDecoderModule({});
  const decoder = new draco.Decoder();
  try {
    const parts = source.document.meshes.flatMap(mesh => mesh.primitives)
      .map(primitive => decodePrimitive(draco, decoder, primitive, source, selected, axes)).filter(Boolean);
    if (!parts.length) throw new Error('The selected buildings contain no triangles');
    writeFileSync(output, makeGlb(source, parts, selected, center, axes));
    process.stdout.write(String(parts.reduce((total, part) => total + part.indexes.length / 3, 0)) + '\n');
  } finally {
    draco.destroy(decoder);
  }
}

main(process.argv.slice(2)).catch(error => { process.stderr.write(error.message + '\n'); process.exitCode = 1; });
