import * as T from "../vendor/three.module.js";
const layers = [
  ["core", 0, -160, 1580, 1740, 18],
  ["east", 2400, -28, 610, 610, 18],
  ["west", -2599, -28, 610, 610, 18],
  ["region", 0, 0, 6500, 2600, 15]
];
const live = {};
let ready, detailPending;
function satelliteLayers() {
  return ready || (ready = load());
}
async function load() {
  var _a;
  const base = await new T.TextureLoader().loadAsync(new URL("../terrain-data/chichen/satellite.jpg", import.meta.url).href);
  base.colorSpace = T.SRGBColorSpace;
  base.anisotropy = 4;
  live.sentinel = { value: base };
  for (const [key] of layers) {
    live[key + "Photo"] = { value: base };
    live[key + "Weight"] = { value: 0 };
  }
  if (navigator.onLine !== false && !((_a = navigator.connection) == null ? void 0 : _a.saveData)) {
    // Native GLES already maps the bundled Sentinel tile. Ask for web
    // imagery only once Three actually prepares the textured grounds.
    detailPending = true;
  }
}
async function stream() {
  var _a;
  const { localWorldImagery } = await import("/unesco/nautilus/inspect/earth-imagery.js?v=detail-2");
  const small = navigator.deviceMemory <= 2 || ((_a = navigator.connection) == null ? void 0 : _a.effectiveType) === "3g";
  async function request([key, x, z, w, h, level]) {
    const lon = (east) => -88.56865 + east / 104201;
    const lat = (south) => 20.68274 - south / 110713;
    const zoom = small && key === "core" ? 17 : level;
    for (const n of [zoom, zoom - 1]) {
      try {
        let reveal = function(now) {
          const a = live[key + "Weight"].value = T.MathUtils.smoothstep(now - start, 0, 650);
          if (a < 1) requestAnimationFrame(reveal);
        };
        const canvas = await localWorldImagery(lon(x - w / 2), lat(z + h / 2), lon(x + w / 2), lat(z - h / 2), { level: n, priority: key === "core" ? "auto" : "low" });
        const tile = new T.CanvasTexture(canvas);
        tile.colorSpace = T.SRGBColorSpace;
        tile.anisotropy = 4;
        live[key + "Photo"].value = tile;
        const credit = document.getElementById("chichenImagery");
        if (credit) credit.dataset[key] = String(n);
        const start = performance.now();
        requestAnimationFrame(reveal);
        return;
      } catch (error) {
        if (n < zoom) console.warn("Sentinel-2 fallback for " + key, error);
      }
    }
  }
  await Promise.all([request(layers[0]), request(layers[3])]);
  await request(layers[1]);
  await request(layers[2]);
}
function drape(material, coords, weight) {
  const build = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + "-satellite";
  material.onBeforeCompile = function(shader, renderer) {
    if (detailPending) {
      detailPending = false;
      stream().catch((e) => console.warn("Using the bundled Sentinel-2 map", e));
    }
    build.call(this, shader, renderer);
    Object.assign(shader.uniforms, live);
    const fn = layers.slice().reverse().map(([id, x, z, w, h]) => `
      {
        vec2 uv=.5+(metres-vec2(${x}.,${z}.))*vec2(1.,-1.)/vec2(${w}.,${h}.);
        float fade=1.-smoothstep(.444,.498,max(abs(uv.x-.5),abs(uv.y-.5)));
        vec2 dx=dFdx(uv),dy=dFdy(uv);
        if(fade>0.&&${id}Weight>0.){
          vec2 sampleUV=clamp(uv,.001,.999);
          vec3 rgb=textureGrad(${id}Photo,sampleUV,dx,dy).rgb;
          // Recover local contrast from the same photo's next mip level.
          vec3 coarse=textureLod(${id}Photo,sampleUV,1.5).rgb;
          rgb=max(rgb*.73,rgb+.44*(rgb-coarse)*(1.-smoothstep(100.,280.,eyeDistance)));
          aerial=mix(aerial,rgb,fade*${id}Weight);
        }
      }`).join("\n");
    const uniforms = layers.map(([id]) => "uniform sampler2D " + id + "Photo; uniform float " + id + "Weight;").join("\n");
    shader.fragmentShader = `
      uniform sampler2D sentinel;
      ${uniforms}
      vec3 siteImage(vec2 metres,float eyeDistance){
        vec3 aerial=texture2D(sentinel,.5+metres*vec2(1.,-1.)/16000.).rgb*vec3(2.85,2.85,2.48);
        ${fn}
        return pow(max(aerial,vec3(0.)),vec3(.90));
      }
    ` + shader.fragmentShader.replace("#include <opaque_fragment>", `
      // Registered square aperture in the plaza under El Osario.
      vec2 shaftXZ=siteP.xz-vec2(-225.843,147.511);
      vec2 shaftLocal=mat2(.951057,-.309017,.309017,.951057)*shaftXZ;
      if(max(abs(shaftLocal.x),abs(shaftLocal.y))<.53)discard;
      vec3 photo=siteImage(${coords},distance(worldP,cameraPosition));
      outgoingLight=mix(outgoingLight,photo,${weight});
      #include <opaque_fragment>`);
  };
  return material;
}
export {
  drape,
  satelliteLayers
};
