import * as T from './vendor/three.module.js'

// Same local AEQD frame as the site mesh. X is east, -Z is north.
// The 16 km tile is centred on the survey origin, not the centre of its bounds.
export async function makeLandscape({ image, heights }, dusk) {
  const map = await new T.TextureLoader().loadAsync(image)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  const samples = Uint8Array.from(atob(heights), c => c.charCodeAt(0))
  const side = 513
  if (samples.length !== side * side) throw new Error('Incomplete Chichén Itzá relief')
  const geometry = new T.PlaneGeometry(16000, 16000, side - 1, side - 1)
  geometry.rotateX(-Math.PI / 2)
  const pos = geometry.attributes.position
  const centre = samples[(samples.length - 1) / 2]
  // Leave the model's open cenotes and below-grade masonry unobstructed.
  // Extend the collar by one grid cell underneath the perimeter to close seams.
  const triangles = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i)
    const outside = Math.max(Math.abs(x) - 650, -910 - z, z - 590)
    const blend = T.MathUtils.smoothstep(outside, 0, 260)
    // Stretch only the last, fog-obscured row beyond the camera's far plane.
    if (Math.abs(x) === 8000) pos.setX(i, x * 2.5)
    if (Math.abs(z) === 8000) pos.setZ(i, z * 2.5)
    pos.setY(i, -.55 + blend * ((samples[i] - centre) * .5 + .55))
    if (i % side === side - 1 || i >= side * (side - 1)) continue
    if (x >= -625 && x < 625 && z >= -875 && z < 562.5) continue
    triangles.push(i, i + side, i + 1, i + 1, i + side, i + side + 1)
  }
  geometry.setIndex(triangles)
  geometry.computeVertexNormals()
  const uniforms = {
    satellite: { value: map },
    localMap: { value: map },
    detailWeight: { value: 0 },
    evening: dusk.evening,
  }
  const material = new T.MeshBasicMaterial()
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 locationM;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nlocationM=position;')
    blendLandscape(shader, uniforms, false)
  }
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Yucatán • satellite terrain'
  return { mesh, uniforms }
}

// Use the same coordinates on both sides of the model boundary. The ground
// and tree crowns fade independently of the set pieces used by the cast.
export function blendLandscape(shader, uniforms, edge, foliage = false) {
  Object.assign(shader.uniforms, uniforms)
  shader.fragmentShader = `
    uniform sampler2D satellite, localMap;
    uniform float detailWeight, evening;
    ${edge ? '' : 'varying vec3 locationM;'}
    vec3 landscapeAt(vec2 metres) {
      vec2 xy = vec2(metres.x, -metres.y);
      vec3 base = texture2D(satellite, clamp(.5 + xy / 16000., .001, .999)).rgb;
      base *= vec3(3.1, 3.1, 2.65);
      vec2 uv = .5 + xy / 4200.;
      float fade = 1. - smoothstep(.38, .5, max(abs(uv.x-.5), abs(uv.y-.5)));
      vec3 detail = texture2D(localMap, clamp(uv, .001, .999)).rgb;
      return mix(base, detail, fade * detailWeight) *
        mix(vec3(1.), vec3(.26,.18,.16), evening);
    }
  ` + shader.fragmentShader.replace('#include <opaque_fragment>', `
    ${edge ? `
      vec2 d = vec2(650.,750.) - abs(locationM.xz + vec2(0.,160.));
      float margin = min(d.x, d.y);
      float irregular = grain(locationM.xz*.016) * 90. + grain(locationM.xz*.068) * 24.;
      float weight = smoothstep(6., 220., margin + irregular * smoothstep(0.,55.,margin));
      vec3 localColor = landscapeAt(locationM.xz);
      float aerial = smoothstep(120.,750.,cameraPosition.y);
      ${foliage ? 'outgoingLight = mix(outgoingLight, localColor * clamp(.45+dot(outgoingLight,vec3(1.8)),.5,1.8), aerial*.87);' : 'weight *= 1. - .42*aerial;'}
      outgoingLight = mix(localColor, outgoingLight, weight);
    ` : 'outgoingLight = landscapeAt(locationM.xz);'}
    #include <opaque_fragment>
  `)
}

export async function loadLocalMap(uniforms) {
  if (location.protocol === 'file:' || !navigator.onLine || navigator.connection?.saveData) return
  const source = '/unesco/nautilus/inspect/earth-imagery.js?v=detail-2'
  const { localWorldImagery } = await import(source)
  const dx = 2100 / 104201, dy = 2100 / 110713
  const canvas = await localWorldImagery(-88.56865 - dx, 20.68274 - dy,
    -88.56865 + dx, 20.68274 + dy, { detail: true, priority: 'low' })
  const local = new T.CanvasTexture(canvas)
  local.colorSpace = T.SRGBColorSpace
  local.anisotropy = 4
  uniforms.localMap.value = local
  document.getElementById('aerial-credit').hidden = false
  const start = performance.now()
  function fade(now) {
    uniforms.detailWeight.value = T.MathUtils.smoothstep(now-start, 0, 900)
    if (uniforms.detailWeight.value < 1) requestAnimationFrame(fade)
  }
  requestAnimationFrame(fade)
}
