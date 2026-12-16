import {shelf} from "./palace-frame.js?v=1";
import { balanceLayers } from './imagery-balance.js?v=1';
import { buildBlocks, releaseBlocks, streetData } from './piazza-blocks.js?v=origins-1';
import { landscapeImage } from '/lcars/landscape-cache.js';
import * as THREE from '/lcars/vendor/three.module.js';
import { createNautilusEscort } from './nautilus-escort.js?v=reality-444';
import { elevationSampler, regionalElevationSampler } from './earth-elevation.js?v=slices-1';
import { localWorldImagery, inspectionImagery } from './earth-imagery.js?v=slices-1';
import { createStreamTerrain } from '/lcars/saucer-stream-terrain.js?v=void-1';
import { flightArc, coordinates } from './navigation-map.js';
import { hullLengthScale } from '/lcars/models/aluminum-saucer.js';

const radiusMetres = 6371008.8;
const flightCeiling = 40000 * .3048 / radiusMetres;
const { degToRad, lerp, smoothstep } = THREE.MathUtils;

function frame({ lat, lon }) {
  const latitude = degToRad(lat);
  const longitude = degToRad(lon);
  const up = new THREE.Vector3(Math.cos(latitude) * Math.cos(longitude), Math.sin(latitude),
    -Math.cos(latitude) * Math.sin(longitude));
  const east = new THREE.Vector3(-Math.sin(longitude), 0, -Math.cos(longitude));
  const north = new THREE.Vector3().crossVectors(up, east);
  return { up, east, north };
}

// Interpolate direction and altitude separately so the approach never follows a chord through Earth.
function blendFlightPoint(point, endpoint, weight) {
  const radius = lerp(point.length(), endpoint.length(), weight);
  return point.normalize().lerp(endpoint.clone().normalize(), weight).setLength(radius);
}

export function createEarthApproach(onTextureReady, onLocalImagery) {
  const space = new THREE.Scene();
  space.background = new THREE.Color(document.body.classList.contains('simulator') ? 0x91bbd6 : 0x07111b);
  const distantCamera = new THREE.PerspectiveCamera(38, 1, 0.00001, 12);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 48),
    new THREE.MeshBasicMaterial({ color: 0x365c75 }));
  const texture = new THREE.TextureLoader().load('../earth.jpg', loaded => {
    loaded.colorSpace = THREE.SRGBColorSpace;
    loaded.wrapS = THREE.RepeatWrapping;
    globe.material.color.set(0xffffff);
    globe.material.map = loaded;
    globe.material.needsUpdate = true;
    onTextureReady();
  });
  texture.colorSpace = THREE.SRGBColorSpace;
  space.add(globe);
  const simulator = document.body.classList.contains('simulator');
  const escort = simulator ? createNautilusEscort(space, { globe: true }) : null;
  const streamScene = new THREE.Group();
  streamScene.scale.set(1 / radiusMetres, 1 / radiusMetres, -1 / radiusMetres);
  space.add(streamScene);
  const noCutout = new THREE.Vector4(1, 1, -1, -1);
  const streamedTerrain = simulator ? createStreamTerrain(streamScene, noCutout, noCutout, { requireImagery: true, unlitImagery: true, reuseElevationGrid: true }) : null;
  if (escort) {
    space.add(new THREE.HemisphereLight(0xe5f5ff, 0x54697c, 2));
    const sun = new THREE.DirectionalLight(0xfff0d8, 2.2);
    sun.position.set(3, 5, 4);
    space.add(sun);
  }

  function renderSpace(renderer, position, framingDistance, minimumRadius, forward, placement) {
    if (escort) {
      distantCamera.updateMatrixWorld();
      escort(distantCamera, position, framingDistance ??
        Math.max(.0003, distantCamera.position.distanceTo(position)), true, false, 7, minimumRadius, forward, placement);
    }
    renderer.render(space, distantCamera);
  }

  const pin = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8),
    new THREE.MeshBasicMaterial({ color: 0xffb365, depthTest: false }));
  pin.renderOrder = 2;
  space.add(pin);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.68, 1, 48),
    new THREE.MeshBasicMaterial({ color: 0xffbe82, transparent: true, opacity: 0.7, depthTest: false }));
  ring.renderOrder = 1;
  space.add(ring);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: 0x243540 }));
  ground.visible = false;
  ground.renderOrder = -1;
  const alcove = { value: new THREE.Vector4(0, 0, -1, -1) };
  const alcoveHeight = { value: new THREE.Vector2(1, -1) };
  const approachMap = { value: null };
  const approachRect = { value: new THREE.Vector4() };
  const approachEnabled = { value: false };
  const focusMap = { value: null };
  const focusRect = { value: new THREE.Vector4() };
  const focusEnabled = { value: false };
  const approachGain = {value:new THREE.Vector3(1,1,1)};
  const regionalGain = {value:new THREE.Vector3(1,1,1)};
  const focusGain = {value:new THREE.Vector3(1,1,1)};
  function matchImagery() {
    balanceLayers(ground.material.map?.image, [
      {image:approachMap.value?.image,rect:approachRect.value,uniform:approachGain},
      {image:regionalMap.value?.image,rect:regionalRect.value,uniform:regionalGain},
      {image:focusMap.value?.image,rect:focusRect.value,uniform:focusGain},
    ]);
  }
  const approachUniforms = { approachGain, regionalGain, focusGain, focusMap, focusRect, focusEnabled, approachMap, approachRect, approachEnabled };
  const approachDeclarations = `
    uniform vec3 approachGain, regionalGain, focusGain;
    uniform sampler2D focusMap;
    uniform vec4 focusRect;
    uniform bool focusEnabled;
    uniform sampler2D approachMap;
    uniform vec4 approachRect;
    uniform bool approachEnabled;
  `;
  const regionalMap = { value: null };
  const regionalRect = { value: new THREE.Vector4() };
  const regionalEnabled = { value: false };
  const aerialFragment = `
        #ifdef USE_MAP
          vec4 aerial = texture2D(map, vMapUv);
          if (approachEnabled) {
            vec2 localUv = (vMapUv - approachRect.xy) / approachRect.zw;
            vec2 edge = min(localUv, 1.0 - localUv);
            float blend = smoothstep(0.0, 0.28, min(edge.x, edge.y));
            aerial = mix(aerial, vec4(approachGain,1.) * texture2D(approachMap, clamp(localUv, 0.0, 1.0)), blend);
          }
          if (regionalEnabled) {
            vec2 detailUv = (vMapUv - regionalRect.xy) / regionalRect.zw;
            vec2 edge = min(detailUv, 1.0 - detailUv);
            float blend = smoothstep(0.0, 0.12, min(edge.x, edge.y));
            aerial = mix(aerial, vec4(regionalGain,1.) * texture2D(regionalMap, clamp(detailUv, 0.0, 1.0)), blend);
          }
          if (focusEnabled) {
            vec2 uvFocus = (vMapUv - focusRect.xy) / focusRect.zw;
            vec2 edge = min(uvFocus, 1.0 - uvFocus);
            float weight = smoothstep(0., .15, min(edge.x, edge.y));
            aerial = mix(aerial, vec4(focusGain,1.) * texture2D(focusMap, clamp(uvFocus, 0., 1.)), weight);
          }
          diffuseColor *= aerial;
        #endif
      `;
  const contactMap = { value: null }, contactScale = { value: 0 };
  // Terrain uses an unlit aerial mosaic. Project the two actual lamp cones
  // into local terrain coordinates, with the same angle and reach as the ship.
  const excavationScale = {value:0};
  const fossilScale = {value:0};
  const shadowLift = {value:false};
  const lampGain = {value:1};
  const rakingLight = {value:0};
  const canyonScale = { value:0 };
  const palace = {value:0};
  const cliffScale = { value:0 };
  const lamps = { value:[new THREE.Vector4(0,0,0,0),new THREE.Vector4(0,0,0,0)] };
  const lampAxes = { value:[new THREE.Vector3(),new THREE.Vector3()] };
  function lightTerrain(fixtures) {
    fixtures.forEach(({light}, i) => {
      const pos = light.position;
      const axis = lampAxes.value[i].subVectors(light.target.position,pos);
      lamps.value[i].set(pos.x,pos.y,pos.z,light.visible ? axis.length() : 0);
      axis.normalize();
    });
  }
  const ledgeScale = { value: 0 };
  const douroProjection = { value: new THREE.Vector3() };
  ground.material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, { excavationScale, fossilScale, shadowLift, palace, contactMap, contactScale, cliffScale, canyonScale, rakingLight, lampGain, lamps, lampAxes });
    shader.uniforms.ledgeScale = ledgeScale;
    shader.uniforms.douroProjection = douroProjection;
    shader.uniforms.alcove = alcove;
    shader.uniforms.alcoveHeight = alcoveHeight;
    Object.assign(shader.uniforms, approachUniforms, { regionalMap, regionalRect, regionalEnabled });
    shader.vertexShader = 'varying vec3 terrainPoint, terrainNormal;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nterrainPoint = position; terrainNormal = normal;');
    shader.fragmentShader = approachDeclarations + `
      uniform sampler2D contactMap;
      uniform float excavationScale, fossilScale;
      uniform bool shadowLift;
      uniform float lampGain;
      uniform float rakingLight;
      uniform float palace, contactScale, ledgeScale, cliffScale, canyonScale;
      float rockHash(vec2 p) {
        vec3 q = fract(p.xyx * .1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x+q.y)*q.z);
      }
      float rockNoise(vec2 p) {
        vec2 cell = floor(p), f = fract(p);
        f = f*f*(3.-2.*f);
        return mix(mix(rockHash(cell),rockHash(cell+vec2(1,0)),f.x),
                   mix(rockHash(cell+vec2(0,1)),rockHash(cell+vec2(1)),f.x),f.y);
      }
      uniform vec4 lamps[2];
      uniform vec3 lampAxes[2];
      uniform vec3 douroProjection;
      varying vec3 terrainPoint, terrainNormal;
      uniform vec4 alcove, regionalRect;
      uniform vec2 alcoveHeight;
      uniform sampler2D regionalMap;
      uniform bool regionalEnabled;
    ` +
      shader.fragmentShader.replace('#include <clipping_planes_fragment>', [
        '#include <clipping_planes_fragment>',
        'bool alcoveBackdrop = all(greaterThan(terrainPoint.xz, alcove.xy)) &&',
        '    all(lessThan(terrainPoint.xz, alcove.zw)) &&',
        '    terrainPoint.y > alcoveHeight.x && terrainPoint.y < alcoveHeight.y;',
        'gl_FragDepth = alcoveBackdrop ? 1.0 : gl_FragCoord.z;',
      ].join('\n')).replace('#include <map_fragment>', aerialFragment.replace('diffuseColor *= aerial;', `
        if (excavationScale>0.) {
          vec2 p=terrainPoint.xz*excavationScale;
          float edge=max(abs(p.x)+.004*p.y*p.y-14.,abs(p.y)-24.);
          float dust=.8+.25*rockNoise(p*.71)+.18*rockNoise(p*9.);
          aerial.rgb=mix(aerial.rgb,vec3(.53,.38,.24)*dust,1.-smoothstep(0.,2.8,edge));
        }
        if (fossilScale>0.) {
          vec2 p=terrainPoint.xz*fossilScale;
          float footprint=length(fwidth(p));
          float weight=(1.-smoothstep(10.,20.,length(p)))*(1.-smoothstep(.04,.13,footprint));
          if(weight>0.){
            float sand=rockNoise(p*7.)*.22+rockNoise(p*39.)*.19+rockNoise(p*100.)*.10;
            float flecks=smoothstep(.70,.96,rockNoise(p*19.));
            aerial.rgb*=mix(vec3(1.),vec3(1.03,.96,.92)*(.76+sand-.42*flecks),weight);
          }
        }
        if (shadowLift) {
          // Expose dark lava in the merged aerial mosaic. Retain the snow highlights.
          float luma = dot(aerial.rgb,vec3(.2126,.7152,.0722));
          float slope = dot(normalize(terrainNormal),normalize(vec3(.6,.7,-.4)));
          aerial.rgb *= (1. + 20./(1.+luma*75.))*(.84+.29*slope);
          aerial.rgb /= 1. + .46*aerial.rgb;
        }
        if (contactScale > 0.) {
          vec2 local = terrainPoint.xz * vec2(1., -1.) * contactScale + .5;
          aerial.rgb *= 1. - .84 * texture2D(contactMap,local).r;
        }
        if (ledgeScale > 0.) {
          // Overhead imagery sees the dark canopy and rim instead of the
          // sandstone below. Match the apron tint across the scan feather.
          vec2 p = terrainPoint.xz * ledgeScale;
          float blend = (1. - smoothstep(18., 31., abs(p.x))) *
                        (1. - smoothstep(35., 47., abs(p.y)));
          float value = dot(aerial.rgb, vec3(.30,.59,.11));
          float grain = fract(52.982 * fract(dot(floor(p * 14.), vec2(.06711,.00584))));
          vec3 sand = vec3(.47,.37,.27) * (.88 + .48 * sqrt(value) + .12 * grain);
          aerial.rgb = mix(aerial.rgb, sand, .95 * blend);
        }
        if (rakingLight > 0.) {
          // Illuminate the measured surface from the northwest. Fade toward
          // the lower-resolution background so the grid boundary stays quiet.
          vec3 n = normalize(terrainNormal);
          float slope = dot(n.xz, vec2(-.78,-.625));
          float weight = 1.-smoothstep(.93,1.32,max(abs(terrainPoint.x),abs(terrainPoint.z)));
          aerial.rgb *= 1.+weight*clamp(rakingLight*slope,-.45,.43);
        }
        if (canyonScale > 0.) {
          vec3 n = normalize(terrainNormal);
          vec3 p = terrainPoint*canyonScale;
          float steep = 1.-smoothstep(.28,.75,abs(n.y));
          if (steep > 0.) {
            vec2 uv = vec2(p.z+p.x*.42,p.y);
            float bed = p.y + 3.*rockNoise(uv/75.) + .7*rockNoise(uv/7.);
            float strata = rockNoise(vec2(bed/13.,1.));
            float ledge = rockNoise(vec2(bed/3.,2.));
            float cuts = rockNoise(uv/vec2(5.,19.));
            vec3 rock = mix(vec3(.38,.156,.083),vec3(.62,.445,.31),strata);
            rock = mix(rock,vec3(.65,.54,.405),smoothstep(-155.,-52.,bed)*.76);
            float light = .79 + .38*dot(n,normalize(vec3(.51,.76,-.46)));
            aerial.rgb = mix(aerial.rgb, rock*light*(.63+.21*ledge+.30*cuts+.12*rockNoise(uv/24.)), steep*.78);
          }
        }
        if (cliffScale < 0.) {
          vec3 n = normalize(terrainNormal);
          float steep = 1. - smoothstep(.28,.69,abs(n.y));
          if (steep > 0.) {
            vec3 p = -cliffScale * terrainPoint;
            vec2 uv = vec2(p.x + p.z*.57, p.y);
            vec2 warp = vec2(rockNoise(uv/27.),rockNoise(uv/39.+22.));
            vec2 slabs = uv + warp*13. + 2.4*rockNoise(uv/5.);
            float coarse = rockNoise(slabs/vec2(75.,98.));
            float veins = rockNoise(slabs/vec2(20.,36.));
            float fine = rockNoise(uv/3.7);
            float joint = abs(rockNoise((slabs+uv*.4)/vec2(39.,63.))-.49);
            float shade = .79 + .42 * dot(n,normalize(vec3(-.78,.60,.36)));
            vec3 granite = mix(vec3(.185,.17,.153),vec3(.66,.624,.57),coarse);
            granite *= shade * (.66 + .42*veins + .24*fine + .17*warp.y);
            granite *= .75 + .25*smoothstep(.0,.028,joint);
            aerial.rgb = mix(aerial.rgb,granite,steep);
          }
        }
        if (cliffScale > 0.) {
          vec3 p = terrainPoint * cliffScale;
          vec3 n = normalize(terrainNormal);
          float steep = 1. - smoothstep(.28,.72,abs(n.y));
          if(palace>0.){
            vec2 delta=p.xz-vec2(31.,-7.);
            float u=380.+dot(delta,vec2(.209,.978))/.13;
            float v=180.+dot(delta,vec2(-.978,.209))/.13;
            float front=242.+.0005*(u-390.)*(u-390.)+164.*clamp((254.-u)/94.,0.,1.);
            float pad=smoothstep(45.,103.,u)*(1.-smoothstep(661.,712.,u))*
                      (1.-smoothstep(front,front+66.,v)) * smoothstep(9.,20.,p.y)*(1.-smoothstep(23.,30.,p.y));
            aerial.rgb=mix(aerial.rgb,vec3(.48,.31,.17)*(.54+.38*rockNoise(p.xz*.6)+.22*rockNoise(p.xz*7.)),pad);
          }
          float bed = p.y + .15*sin(p.x*.32) + .09*sin(p.z*.45);
          float seam = smoothstep(.35,.49,abs(fract(bed*.61)-.5));
          float grain = fract(52.982 * fract(dot(floor(p*9.),vec3(.06711,.00584,.036))));
          vec3 stone = vec3(.51,.38,.25) * (.89 + .07*sin(bed*2.) - .13*seam + .13*grain);
          aerial.rgb = mix(aerial.rgb,stone*(.76+.24*abs(n.x)),steep*.89);
        }
        for(int i=0;i<2;i++){
          if(lamps[i].w<=0.) continue;
          vec3 ray=terrainPoint-lamps[i].xyz;
          float dist=max(length(ray),.00001);
          float cone=smoothstep(cos(.18),cos(.048),dot(ray/dist,lampAxes[i]));
          aerial.rgb += vec3(.065,.078,.086)*lampGain*cone*(1.-smoothstep(.8,1.4,dist/lamps[i].w));
        }
        if (douroProjection.z > 0.) {
          vec2 metres = terrainPoint.xz * douroProjection.z;
          float water = (1. - smoothstep(6., 13., abs(metres.x))) *
            (1. - smoothstep(66., 78., abs(metres.y - 29.3)));
          vec2 riverUv = vMapUv + douroProjection.xy;
          vec4 river = texture2D(map, riverUv);
          if (regionalEnabled) river = vec4(regionalGain,1.) * texture2D(regionalMap, (riverUv-regionalRect.xy)/regionalRect.zw);
          aerial = mix(aerial,river,water);
        }
        diffuseColor *= aerial;
      `));
  };

  let anchor;
  let axes;
  let modelMetres = 130;
  let surfaceY = 0;
  let request = 0;

  let neighbourhood;
  let nextRegional;
  let currentImages;

  function clearRegionalBuffer() {
    nextRegional?.controller.abort();
    releaseBlocks(nextRegional?.district);
    nextRegional = null;
  }

  function regionalImage(detail, signal, priority) {
    return detail.tiled
      ? localWorldImagery(detail.west, detail.south, detail.east, detail.north,
          { detail: true, signal, priority })
      : landscapeImage(detail.url, signal, priority);
  }

  // Direct visits consume the same projection as a buffered arrival.
  function* projectGrid(anchor, modelMetres, y, survey, geographic) {
    const bearing = degToRad(anchor.bearing || 0);
    const { up, east, north } = frame(anchor);
    const xAxis = east.clone().multiplyScalar(Math.cos(bearing)).addScaledVector(north, -Math.sin(bearing));
    const zAxis = east.clone().multiplyScalar(-Math.sin(bearing)).addScaledVector(north, -Math.cos(bearing));
    const span = anchor.earthwork || anchor.park || anchor.precinct ? 8 : anchor.grandCanyon ? 9 : survey?.regionalGround ? 5 : survey || geographic || anchor.regionalImagery ? 16 : 46;
    const segments = anchor.cliffPalace || anchor.rimGrid ? 1024 : anchor.surveyGround ? 512 : anchor.terrainScale > 500 ? 448 : anchor.douro ? 384 : survey?.regionalGround ? 512 : (anchor.elevationGrid || (simulator && geographic)) ? 256 : 64;
    // Write the horizontal plane straight into GPU-ready arrays. PlaneGeometry
    // otherwise constructs several large JS arrays and rotates them in one task.
    const geometry = new THREE.BufferGeometry();
    geometry.parameters = {width:span, height:span, widthSegments:segments, heightSegments:segments};
    const stride = segments + 1, count = stride * stride, step = span / segments;
    // Preserve two-metre samples near the wall, spreading the outer rows
    // over the valley and plateau without increasing the mobile mesh budget.
    const core = anchor.rimGrid ? 400 : anchor.blocks==='514' ? 128 : 0;
    const spacing = (anchor.blocks==="514" ? .8 : anchor.earthwork || anchor.park || anchor.precinct ? 1 : 2) / modelMetres;
    const outer = (span/2 - core*spacing) / (segments/2 - core);
    if (core) geometry.userData.spacing = {core, spacing, outer};
    function coord(i) {
      const k = i - segments/2;
      if (!core) return Math.fround(i*step - span/2);
      return Math.fround(Math.abs(k)<=core ? k*spacing :
        Math.sign(k)*(core*spacing + (Math.abs(k)-core)*outer));
    }
    const positions = new THREE.BufferAttribute(new Float32Array(count*3), 3);
    const normal = new THREE.BufferAttribute(new Float32Array(count*3), 3);
    const uv = new THREE.BufferAttribute(new Float32Array(count*2), 2);
    const Index = count > 65535 ? Uint32Array : Uint16Array;
    const indices = new Index(segments*segments*6);
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.setAttribute('position', positions);
    geometry.setAttribute('normal', normal);
    geometry.setAttribute('uv', uv);
    const centreU = (anchor.lon + 180) / 360;
    let west = Infinity, eastBound = -Infinity, south = Infinity, northBound = -Infinity;
    const point = new THREE.Vector3();
    for (let i = 0; i < positions.count; i++) {
      if (i && i % 4096 === 0) yield;
      const row = Math.floor(i / stride), col = i % stride;
      const px = coord(col), pz = coord(row);
      const x = px * modelMetres, z = pz * modelMetres;
      normal.setY(i, 1);
      // Match the diagonal used by inspectionGroundHeight and Three.js.
      if (row < segments && col < segments) {
        const j = (row*segments + col)*6;
        indices[j] = i;
        indices[j+1] = i + stride;
        indices[j+2] = i + 1;
        indices[j+3] = i + stride;
        indices[j+4] = i + stride + 1;
        indices[j+5] = i + 1;
      }
      point.copy(up).multiplyScalar(radiusMetres).addScaledVector(xAxis, x)
        .addScaledVector(zAxis, z).normalize();
      const lon = Math.atan2(-point.z, point.x);
      const u = (lon + Math.PI) / (2 * Math.PI);
      const longitude = (u + Math.round(centreU - u)) * 360 - 180;
      const latitude = THREE.MathUtils.radToDeg(Math.asin(point.y));
      // Store small offsets so float UVs retain centimetre-scale differences.
      uv.setXY(i, longitude - anchor.lon, latitude - anchor.lat);
      west = Math.min(west, longitude);
      eastBound = Math.max(eastBound, longitude);
      south = Math.min(south, latitude);
      northBound = Math.max(northBound, latitude);
      const curvature = -(x * x + z * z) / (2 * radiusMetres * modelMetres);
      positions.setXYZ(i, px, y + curvature, pz);
    }
    for (let i = 0; i < uv.count; i++) {
      if (i % 8192 === 0) yield;
      uv.setXY(i, (uv.getX(i) + (anchor.lon - west)) / (eastBound - west), (uv.getY(i) + (anchor.lat - south)) / (northBound - south));
    }
    return { geometry, positions, uv, west, south, eastBound, northBound };
  }

  function finishGrid(iterator) {
    let step;
    do { step = iterator.next(); } while (!step.done);
    return step.value;
  }

  // Accumulate area-weighted normals in the same index order as Three.js.
  // Yield between chunks rather than processing half a million faces at once.
  function* terrainNormals(geometry) {
    const indices = geometry.index.array;
    const {position, normal} = geometry.attributes;
    const p = position.array, n = normal.array;
    n.fill(0);
    for (let i = 0; i < indices.length; i += 3) {
      if (i % 24576 === 0) yield;
      const a = indices[i]*3, b = indices[i+1]*3, c = indices[i+2]*3;
      const x = p[c]-p[b], y = p[c+1]-p[b+1], z = p[c+2]-p[b+2];
      const u = p[a]-p[b], v = p[a+1]-p[b+1], w = p[a+2]-p[b+2];
      const nx = y*w-z*v, ny = z*u-x*w, nz = x*v-y*u;
      for (let j = i; j < i+3; j++) {
        const k = 3*indices[j];
        n[k] += nx;
        n[k+1] += ny;
        n[k+2] += nz;
      }
    }
    for (let i = 0; i < n.length; i += 3) {
      if (i % 24576 === 0) yield;
      const x = n[i], y = n[i+1], z = n[i+2];
      const inv = 1 / (Math.sqrt(x*x+y*y+z*z) || 1);
      n[i] *= inv;
      n[i+1] *= inv;
      n[i+2] *= inv;
    }
    normal.needsUpdate = true;
  }

  function* applyHeights(grid, anchor, global, local, survey, modelMetres, y) {
    const { geometry, positions, uv, west, south, eastBound, northBound } = grid;
    const sample = local ? (lon, lat) => local(lon, lat, global(lon, lat)) : global;
    // At an overhang the airborne surface follows the rim, not the inhabited ledge.
    // The surface DEM includes temple roofs. Use the perimeter ground for
    // the platform and blend back to the DEM beyond the enclosures.
    const terrace=anchor.blocks==='668';
    const tomb=anchor.blocks==='252'||anchor.blocks==='232';
    const controls=terrace ? [[-126,-61],[-126,61],[104,65],[104,-65],[0,-105],[0,105]]
      : anchor.blocks==='252' ? [[-88,46],[88,46],[-87,-31],[87,-31],[0,73],[52,72],[-52,72]]
      : tomb ? [[-56,45],[56,45],[-56,-45],[56,-45],[0,57],[0,-56]] : [];
    const apron=controls.map(([x,z])=>sample(anchor.lon+x/(111195*Math.cos(degToRad(anchor.lat))),anchor.lat-z/111195))
      .filter(Number.isFinite).sort((a,b)=>a-b);
    const sampledCentre = apron.length ? apron[Math.floor(apron.length/2)] : anchor.ledgeMetres ?? sample(anchor.lon, anchor.lat);
    if (!Number.isFinite(sampledCentre)) return false;
    // Anchor narrow peaks to the mapped spot height. Taper only the local
    // residual so the regional relief and vertical scale remain unchanged.
    const centre = local && Number.isFinite(anchor.summitMetres) ? anchor.summitMetres : sampledCentre;
    const residual = centre - sampledCentre;
    const radius = Math.max(95, Math.abs(residual)*2.1);
    if (!Number.isFinite(centre)) return false;
    // Keep the datum on this mesh, including meshes built for a future stop.
    // A scan uses the sampled centre even when its anchor has an elevation.
    const absolute = !survey?.scanSurface && Number.isFinite(anchor.elevationMetres);
    geometry.userData.zeroMetres = absolute ? anchor.elevationMetres : centre - y * modelMetres;
    for (let i = 0; i < positions.count; i++) {
      if (i && i % 4096 === 0) yield;
      const lon = lerp(west, eastBound, uv.getX(i));
      const lat = lerp(south, northBound, uv.getY(i));
      let height = sample(lon, lat);
      if (height === null) continue;
      if (residual) {
        const r = Math.hypot(positions.getX(i),positions.getZ(i))*modelMetres/radius;
        if (r < 1) height += residual*(1-r)*(1-r);
      }
      let strength = 1;
      if (survey?.terrain) {
        const x = positions.getX(i), z = positions.getZ(i);
        const margin = Math.max(survey.min.x - x, x - survey.max.x, survey.min.z - z, z - survey.max.z);
        strength = smoothstep(margin, 0, anchor.surveyGround ? .38 : 1.65);
      }
      // Terrestrial crops have approximate vertical registration. Anchor their floor
      // to the local DEM centre so datum differences cannot create a surrounding ridge.
      const elevationOffset = absolute
        ? (height - anchor.elevationMetres) / modelMetres - y
        : (height - centre) / modelMetres;
      let relief = elevationOffset * strength;
      if(anchor.blocks==='255'){
        const x=positions.getX(i)*modelMetres,z=positions.getZ(i)*modelMetres;
        const delta=Math.max(Math.abs(x)-92,Math.abs(z+69)-102);
        const stairs=-9*THREE.MathUtils.clamp((z-2)/30,0,1)*(1-smoothstep(Math.abs(x),20,46));
        relief=lerp(stairs/modelMetres,relief,smoothstep(delta,0,38));
      }
      if(tomb){
        const x=Math.abs(positions.getX(i)*modelMetres),z=Math.abs(positions.getZ(i)*modelMetres);
        const edge=anchor.blocks==='252' ? Math.max(x-160,z-58) : Math.max(x,z)-52;
        relief*=smoothstep(edge,0,anchor.blocks==='252'?36:29);
      }
      if(terrace){
        const x=positions.getX(i)*modelMetres,z=positions.getZ(i)*modelMetres;
        const margin=Math.min(Math.max(Math.abs(x+13)-122,Math.abs(z)-100),Math.max(Math.abs(x+138)-24,Math.abs(z)-24));
        relief*=smoothstep(margin,0,45);
      }
      if (anchor.court) {
        // Carry the same recessed floor into preloaded and direct visits.
        const court = anchor.court;
        const dx = Math.abs(positions.getX(i) * modelMetres - court.x);
        const dz = Math.abs(positions.getZ(i) * modelMetres - court.z);
        const edge = court.ellipse ? (Math.hypot(dx/court.halfX,dz/court.halfZ)-1)*court.halfZ :
          court.radius ? Math.hypot(dx,dz) - court.radius :
          Math.max(dx - court.halfX, dz - court.halfZ);
        relief -= (court.depth + .08) * (1 - smoothstep(edge, -.02, .65)) / modelMetres;
      }
      if (survey?.scanSurface && Number.isFinite(anchor.ledgeMetres)) {
        // The occupation floor is above the apron. Lower the map beneath the
        // sloping scan so the floor plane cannot slice through the foreground.
        const apron = (positions.getX(i) - survey.min.x) * modelMetres;
        const drop = 3.7 - 3.7 * smoothstep(apron, 2, 19);
        relief -= drop * (1 - strength) / modelMetres;
      }
      if (anchor.douro) {
        // Keep the channel level and tie the embankments to the surveyed deck ends.
        const across = positions.getX(i) * modelMetres;
        const along = positions.getZ(i) * modelMetres;
        const bank = Math.abs(along - 29.3);
        relief *= lerp(smoothstep(bank, 69, 102), 1, smoothstep(Math.abs(across), 45, 145));
        const approach = along < 29.3 ? 139 : 80;
        const grade = Math.max(0, Math.min(1, (bank-81)/approach));
        const target = (grade * 60 + smoothstep(bank, 69, 83) * (1-grade) * 8.55) / modelMetres;
        const influence = (1-smoothstep(Math.abs(across), 10, 68)) *
          (1-smoothstep(Math.abs(along), 198, 229));
        relief = lerp(relief, target, influence);
      }
      if(anchor.blocks==='1405'){
        const x=Math.abs(positions.getX(i)*modelMetres),z=Math.abs(positions.getZ(i)*modelMetres);
        relief*=smoothstep(Math.max(x-14,z-24),0,10);
      }
      if(anchor.blocks==='514'){
        const x=positions.getX(i)*modelMetres,z=positions.getZ(i)*modelMetres;
        const ditch=Math.abs(Math.hypot(x,z)-63);
        const crossing=Math.abs(x*.8-z*.6);
        relief-=1.35*(1-smoothstep(ditch,1,5))*smoothstep(crossing,3,8)/modelMetres;
      }
      if(anchor.cliffPalace)relief=shelf(positions.getX(i)*modelMetres,positions.getZ(i)*modelMetres,relief*modelMetres)/modelMetres;
      positions.setY(i, positions.getY(i) + relief);
    }
    positions.needsUpdate = true;
    yield* terrainNormals(geometry);
    return true;
  }

  // Reuse a model preview only if the real scene has exactly the same ground
  // footprint, scale and vertical registration. Never reuse an estimated crop.
  function sameLayout(layout, metres, floor, survey, geographic) {
    if (!layout || layout.geographic !== geographic || layout.metres !== metres || layout.floor !== floor) return false;
    const other = layout.survey;
    if (survey === other) return true;
    if (!survey || !other || !survey.min || !other.min) return false;
    return survey.terrain === other.terrain && survey.regionalGround === other.regionalGround &&
      survey.scanSurface === other.scanSurface && survey.min.equals(other.min) && survey.max.equals(other.max);
  }

  // Fill the resolution gap between the full landscape and the close-up
  // with one intermediate mosaic. Keep each dimension below five source tiles.
  function approachExtent(grid, location) {
    const detail = location.regionalImagery;
    if (!simulator || !(detail?.tiled || detail?.preloadApproach) || navigator.connection?.saveData ||
        ['slow-2g', '2g'].includes(navigator.connection?.effectiveType)) return null;
    const width = grid.eastBound - grid.west, height = grid.northBound - grid.south;
    const ratio = Math.min(width / (detail.east - detail.west), height / (detail.north - detail.south));
    if (ratio < 4) return null;
    const scale = Math.max(.15625, .5 / Math.sqrt(ratio));
    const dx = width * scale, dy = height * scale;
    if (Math.abs(location.lon) + dx > 180 || Math.abs(location.lat) + dy > 85) return null;
    return { west: location.lon - dx, east: location.lon + dx,
      south: location.lat - dy, north: location.lat + dy };
  }

  function approachImage(area, signal) {
    return localWorldImagery(area.west, area.south, area.east, area.north,
      { signal, priority: 'low', approach: true });
  }

  // A 512-segment surface needs over 128 batches. Tying each to a display
  // frame exhausts the preload deadline below 11 fps, even with cached tiles.
  // Leave time for input and drawing between short slices of terrain work.
  async function prepareGrid(iterator, valid, foreground = false) {
    while (valid()) {
      const deadline = performance.now() + 3;
      do {
        const step = iterator.next();
        if (step.done) return step.value;
      } while (performance.now() < deadline);
      // Foreground requests must let the browser paint between slices but
      // should not accumulate the speculative preload delay on every yield.
      if (foreground && globalThis.scheduler?.yield) await globalThis.scheduler.yield();
      else await new Promise(resolve => setTimeout(resolve, foreground ? 0 : 8));
    }
    return null;
  }

  async function preloadElevation(grid, signal) {
    try {
      return await regionalElevationSampler(grid, signal);
    } catch {
      if (signal.aborted) return null;
      await new Promise(resolve => setTimeout(resolve, 300));
      if (signal.aborted) return null;
      return regionalElevationSampler(grid, signal).catch(() => null);
    }
  }

  async function prepareLandscape(buffer, signal, geographic, prediction) {
    const layout = geographic ? { metres: buffer.anchor.terrainScale || 340, floor: 0, survey: null } : await prediction;
    if (!layout || signal.aborted || buffer !== nextRegional) return;
    const { metres, floor, survey } = layout;
    buffer.layout = { metres, floor, survey, geographic };
    const run = iterator => prepareGrid(iterator, () => !signal.aborted && buffer === nextRegional);
    const grid = await run(projectGrid(buffer.anchor, metres, floor, survey, geographic));
    if (!grid || grid.south < -85 || grid.northBound > 85) return;
    const { west, south, eastBound, northBound } = grid;
    buffer.image = localWorldImagery(west, south, eastBound, northBound, { signal, priority: 'low' })
      .catch(() => null);
    // The approach crop depends on projected bounds only. Start it alongside
    // the base and DEM so a slow height grid cannot consume its entire deadline.
    const area = approachExtent(grid, buffer.anchor);
    const approach = area ? approachImage(area, signal).catch(() => null) : null;
    const [global, local] = await Promise.all([elevationSampler(west, south, eastBound, northBound), buffer.elevation]);
    if (global && (!buffer.anchor.elevationGrid || local) &&
        await run(applyHeights(grid, buffer.anchor, global, local, survey, metres, floor))) {
      // Never hand off a partially elevated mesh if navigation interrupts the work.
      buffer.surface = grid;
    }
    // Fit the next district to its own elevated grid while imagery is in flight.
    // A reroute or early arrival invalidates the build before it can be published.
    if (buffer.surface && buffer.blocks) {
      const valid = () => buffer === nextRegional && !signal.aborted;
      const sample = (x, z) => gridHeight(grid.geometry, floor, x, z);
      buffer.districtReady = buffer.blocks.then(async data => {
        if (!data || !valid()) return;
        const group = await buildBlocks(data, metres, sample, valid, buffer.anchor.blocks);
        if (!valid()) return releaseBlocks(group);
        buffer.district = group;
      }).catch(() => {}); // Arrival can still rebuild from the downloaded footprints.
    }
    [buffer.canvas, buffer.approach] = await Promise.all([buffer.image, approach, buffer.districtReady]);
  }

  function landscapeBuffered(to) {
    return !nextRegional || nextRegional.anchor !== to || nextRegional.settled;
  }

  function bufferRegional(to, geographic = false, prediction) {
    clearRegionalBuffer();
    if (!to || navigator.connection?.saveData || !(to.elevationGrid || to.regionalImagery)) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]);
    const buffer = {
      anchor: to, controller, settled: false,
      blocks: to.blocks && streetData(to.blocks, signal).catch(() => null),
      elevation: to.elevationGrid && preloadElevation(to.elevationGrid, signal),
      ortho: to.regionalImagery && regionalImage(to.regionalImagery, signal, 'low').catch(() => null),
    };
    if (simulator && to.regionalImagery?.tiled) {
      // null means the provider has no finer level. Only undefined needs a retry.
      buffer.focus = buffer.ortho.then(image => image ? inspectionImagery(to.regionalImagery, signal) : undefined)
        .catch(() => undefined);
    }
    nextRegional = buffer;
    const landscape = (geographic || prediction) && simulator && !to.elevationGrid?.compactTerrain
      ? prepareLandscape(buffer, signal, geographic, prediction) : null;
    // On timeout or failure let the arrival path retry missing resources.
    const finish = () => { buffer.settled = true; };
    signal.addEventListener('abort', finish, { once: true });
    Promise.all([landscape, buffer.ortho, buffer.elevation, buffer.focus, buffer.blocks]).then(finish, finish);
  }

  function locate(value) {
    releaseBlocks(neighbourhood);
    neighbourhood = null;
    ground.userData.blocksPending = false;
    currentImages?.abort();
    alcove.value.set(0, 0, -1, -1);
    alcoveHeight.value.set(1, -1);
    request++;
    contactMap.value?.dispose();
    contactMap.value = null;
    contactScale.value = 0;
    ground.material.map?.dispose();
    ground.material.map = null;
    regionalMap.value?.dispose();
    regionalMap.value = null;
    focusMap.value?.dispose();
    focusMap.value = null;
    focusEnabled.value = false;
    ground.userData.focusPending = false;
    ground.userData.focusLevel = null;
    approachMap.value?.dispose();
    approachMap.value = null;
    approachEnabled.value = false;
    ground.userData.hasApproachImagery = false;
    ground.userData.approachPending = false;
    regionalEnabled.value = false;
    ground.userData.hasRegionalImagery = false;
    ground.userData.regionalImageryPending = false;
    ground.material.color.set(0x243540);
    ground.material.needsUpdate = true;
    onLocalImagery(false);
    if (value !== nextRegional?.anchor) clearRegionalBuffer();
    anchor = value;
    modelMetres = 130;
    surfaceY = 0;
    axes = value ? frame(value) : null;
    ground.visible = false;
    ground.userData.hasElevation = false;
    ground.userData.localTerrainExpected = false;
    ground.userData.hasRegionalElevation = false;
    ground.userData.imagery = null;
    if (!axes) return;
    pin.position.copy(axes.up).multiplyScalar(1.0002);
    ring.position.copy(pin.position);
    ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), axes.up);
  }

  async function placeSurface(metresPerUnit, y, survey, geographic = false) {
    if (!axes) return;
    modelMetres = metresPerUnit > 0 ? metresPerUnit : 130;
    if (survey?.alcove) {
      // The elevation raster bridges the overhang. Use the measured alcove over that section.
      const { min, max } = survey;
      alcove.value.set(min.x - .9, min.z - .12, max.x + .15, max.z + .12);
      alcoveHeight.value.set(min.y - .28, max.y + .6);
    }
    surfaceY = y;
    const bearing = degToRad(anchor.bearing || 0);
    const buffered = nextRegional?.anchor === anchor ? nextRegional : null;
    if (buffered) nextRegional = null;
    const matched = sameLayout(buffered?.layout, modelMetres, y, survey, geographic);
    const prepared = matched ? buffered.surface : null;
    if (!prepared) releaseBlocks(buffered?.district);
    // A cold arrival, a missed prediction or a timed-out preload still needs
    // the full grid. Cancel the iterator if navigation changes mid-build.
    const current = request;
    const valid = () => current === request;
    ground.userData.localTerrainExpected = simulator;
    const projection = prepared ? null : projectGrid(anchor, modelMetres, y, survey, geographic);
    const grid = prepared || (simulator ? await prepareGrid(projection, valid, true) : finishGrid(projection));
    if (!grid || !valid()) return;
    const { geometry, west, eastBound, south, northBound } = grid;
    if (anchor.contactMap) {
      const id = request;
      new THREE.TextureLoader().load(anchor.contactMap, texture => {
        if (id !== request) return texture.dispose();
        contactMap.value = texture;
        contactScale.value = modelMetres / 409.6;
        onTextureReady();
      });
    }
    rakingLight.value = anchor.bankView ? (["16892","16893","16894"].includes(anchor.earthwork) ? 14 : 5) : (anchor.earthwork || anchor.park) ? 3.6 : 0;
    excavationScale.value = anchor.blocks==='1405' ? modelMetres : 0;
    fossilScale.value = anchor.blocks==='1186' ? modelMetres : 0;
    shadowLift.value = !!anchor.shadowLift;
    lampGain.value = rakingLight.value || geographic || anchor.precinct ? .23 : 1;
    canyonScale.value = anchor.grandCanyon ? modelMetres : 0;
    palace.value = anchor.cliffPalace ? 1 : 0;
    cliffScale.value = (anchor.cliffPalace || anchor.precinct==='3531') ? modelMetres : anchor.elCapitan ? -modelMetres : 0;
    ledgeScale.value = Number.isFinite(anchor.ledgeMetres) ? modelMetres : 0;
    douroProjection.value.set(0,0,0);
    if (anchor.douro) douroProjection.value.set(
      26*Math.cos(bearing)/(111195*Math.cos(degToRad(anchor.lat))*(eastBound-west)),
      -26*Math.sin(bearing)/(111195*(northBound-south)), modelMetres);
    ground.geometry.dispose();
    ground.geometry = geometry;
    if (south < -85 || northBound > 85) {
      ground.userData.localTerrainExpected = false;
      return;
    }
    const crossesAntimeridian = west < -180 || eastBound > 180;
    const params = new URLSearchParams({
      SERVICE: 'WMS', VERSION: '1.1.1', REQUEST: 'GetMap', SRS: 'EPSG:4326',
      BBOX: [west, south, eastBound, northBound].map(degrees => degrees.toFixed(7)).join(','),
      WIDTH: survey || geographic ? '2048' : '1024', HEIGHT: survey || geographic ? '2048' : '1024', LAYERS: 's2cloudless', STYLES: '', FORMAT: 'image/jpeg',
    });
    currentImages?.abort();
    currentImages = new AbortController();
    const imageSignal = AbortSignal.any([currentImages.signal, AbortSignal.timeout(12000)]);
    const city = simulator && anchor.blocks;
    ground.userData.blocksPending = Boolean(city);
    const blocks = city && Promise.resolve(buffered?.blocks)
      .then(data => data || (valid() && streetData(city, imageSignal))).catch(() => null);
    async function placeBlocks() {
      if (!city) return;
      try {
        let group = prepared && buffered.district;
        if (!group) {
          const data = await blocks;
          if (!valid() || !data) return;
          group = await buildBlocks(data, modelMetres, inspectionGroundHeight, valid, city);
        }
        if (!valid() || !group) return releaseBlocks(group);
        if(group.userData.canopy || group.userData.ownMaterials){
          neighbourhood = group;
          ground.add(group);
          return;
        }
        // Roof positions are in local metres, with +z pointing south. Reuse the
        // terrain mosaics, preserving the procedural tiles outside their bounds.
        const roof = group.userData.aerialCourt ? group.getObjectByName('Aerial courtyard').material : group.children[1].material;
        const projection = new THREE.Vector4(
          (anchor.lon-west)/(eastBound-west), (anchor.lat-south)/(northBound-south),
          1/(111195*Math.cos(degToRad(anchor.lat))*(eastBound-west)),
          -1/(111195*(northBound-south)));
        roof.onBeforeCompile = shader => {
          Object.assign(shader.uniforms, approachUniforms, {regionalMap, regionalRect, regionalEnabled,
            roofProjection:{value:projection}});
          shader.vertexShader = 'uniform vec4 roofProjection; varying vec2 roofUv;\n' +
            shader.vertexShader.replace('#include <begin_vertex>', `
              #include <begin_vertex>
              roofUv = roofProjection.xy + position.xz * roofProjection.zw;
            `);
          const projected = aerialFragment.replace('texture2D(map, vMapUv)', 'diffuseColor')
            .replaceAll('vMapUv','roofUv')
            .replace('diffuseColor *= aerial;', 'diffuseColor.rgb = mix(diffuseColor.rgb, aerial.rgb, .70);');
          shader.fragmentShader = approachDeclarations + `
            varying vec2 roofUv;
            uniform sampler2D regionalMap;
            uniform vec4 regionalRect;
            uniform bool regionalEnabled;
          ` + shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + projected);
        };
        neighbourhood = group;
        ground.add(group);
      } catch (error) {
        console.warn('Surrounding buildings unavailable', error.name);
      } finally {
        if (valid()) {
          ground.userData.blocksPending = false;
          onTextureReady();
        }
      }
    }
    const detail = anchor.regionalImagery;
    if (detail && !crossesAntimeridian) {
      ground.userData.regionalImageryPending = true;
      const settled = () => {
        if (current !== request) return;
        ground.userData.regionalImageryPending = false;
        onTextureReady();
      };
      const timeout = setTimeout(settled, 12000);
      const install = texture => {
        clearTimeout(timeout);
        if (current !== request) {
          texture.dispose();
          return;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 8;
        regionalMap.value?.dispose();
        regionalMap.value = texture;
        regionalRect.value.set(
          (detail.west - west) / (eastBound - west), (detail.south - south) / (northBound - south),
          (detail.east - detail.west) / (eastBound - west), (detail.north - detail.south) / (northBound - south)
        );
        regionalEnabled.value = true;
        matchImagery();
        ground.userData.hasRegionalImagery = true;
        if (detail.tiled) onLocalImagery(true, 'esri');
        settled();
      };
      const failed = () => {
        clearTimeout(timeout);
        settled();
      };
      if (simulator && detail.tiled) {
        ground.userData.focusPending = true;
        const focus = Promise.resolve(buffered?.focus).then(result => {
          if (current !== request || imageSignal.aborted || result !== undefined) return result;
          return inspectionImagery(detail, AbortSignal.any([imageSignal, AbortSignal.timeout(5000)]));
        });
        focus.then(result => {
          if (!result || current !== request) return;
          const {area, image, level} = result;
          const texture = new THREE.CanvasTexture(image);
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = 8;
          focusMap.value = texture;
          focusRect.value.set((area.west-west)/(eastBound-west), (area.south-south)/(northBound-south),
            (area.east-area.west)/(eastBound-west), (area.north-area.south)/(northBound-south));
          focusEnabled.value = true;
          matchImagery();
          ground.userData.focusLevel = level;
          onLocalImagery(true, 'esri');
        }).catch(() => {}).finally(() => {
          if (current !== request) return;
          ground.userData.focusPending = false;
          onTextureReady();
        });
      }
      const load = () => regionalImage(detail, imageSignal);
      Promise.resolve(buffered?.ortho).then(image => {
        if (current !== request) return null;
        return image || load();
      }).then(image => {
        if (current !== request) return clearTimeout(timeout);
        if (detail.tiled) return image ? install(new THREE.CanvasTexture(image)) : failed();
        const url = image ? URL.createObjectURL(image) : detail.url;
        const release = () => { if (image) URL.revokeObjectURL(url); };
        new THREE.TextureLoader().load(url, texture => {
          release();
          install(texture);
        }, undefined, () => { release(); failed(); });
      }).catch(failed);
    }
    if (prepared) {
      ground.userData.hasElevation = true;
      ground.userData.hasRegionalElevation = Boolean(anchor.elevationGrid);
      placeBlocks();
    } else if (simulator) {
      const regional = anchor.elevationGrid
        ? Promise.resolve(buffered?.elevation).then(sample => sample ||
          (current === request ? preloadElevation(anchor.elevationGrid, imageSignal) : null))
        : null;
      // A temporary network failure must not leave a direct visit or arrival
      // waiting forever on an already settled elevation request.
      let delay = 1500;
      function retry() {
        if (current !== request || ground.userData.hasElevation) return;
        setTimeout(loadHeights, delay);
        delay = Math.min(30000, delay * 2);
      }
      function loadHeights() {
        if (current !== request) return;
        if (delay > 1500 && !navigator.onLine) return retry();
        const load = () => elevationSampler(west, south, eastBound, northBound);
        Promise.all([load(), regional]).then(async ([global, local]) => {
          if (current !== request) return;
          if (!global) return retry();
          const elevated = await prepareGrid(applyHeights(grid, anchor, global, local, survey, modelMetres, y), valid, true);
          if (!valid()) return;
          if (!elevated) return retry();
          ground.userData.hasElevation = true;
          ground.visible = Boolean(ground.material.map);
          ground.userData.hasRegionalElevation = Boolean(local);
          placeBlocks();
          onTextureReady();
        }).catch(retry);
      }
      loadHeights();
    }
    function useImagery(imagery, provider) {
      if (current !== request || (ground.userData.imagery === 'esri' && provider === 'eox')) {
        imagery.dispose();
        return;
      }
      const previousImagery = ground.material.map;
      ground.userData.imagery = provider;
      imagery.colorSpace = THREE.SRGBColorSpace;
      imagery.anisotropy = 4;
      ground.material.map = imagery;
      matchImagery();
      ground.visible = !simulator || ground.userData.hasElevation;
      ground.material.color.set(0xd8dedb);
      if (survey?.drape) {
        const { root, min, max } = survey;
        const extentLon = eastBound - west, extentLat = northBound - south;
        const lonScale = THREE.MathUtils.radToDeg(modelMetres / (radiusMetres * Math.cos(degToRad(anchor.lat))));
        const latScale = THREE.MathUtils.radToDeg(modelMetres / radiusMetres);
        const scale = new THREE.Vector4(
          Math.cos(bearing) * lonScale / extentLon, -Math.sin(bearing) * lonScale / extentLon,
          -Math.sin(bearing) * latScale / extentLat, -Math.cos(bearing) * latScale / extentLat);
        const centre = new THREE.Vector2((anchor.lon - west) / extentLon, (anchor.lat - south) / extentLat);
        const edge = new THREE.Vector4(min.x, max.x, min.z, max.z);
        root.traverse(node => {
          if (!node.isMesh || (survey.bridgeSpan && node.geometry.attributes.color) || Array.isArray(node.material) ||
            (node.material.map && node.material.map !== previousImagery)) return;
          const material = node.material;
          material.map = imagery;
          material.transparent = true;
          material.depthWrite = Boolean(anchor.occludeSurvey);
          material.color.copy(ground.material.color);
          material.customProgramCacheKey = () => survey.bridgeSpan ? 'river-span' : 'draped-survey';
          material.onBeforeCompile = shader => {
            Object.assign(shader.uniforms, approachUniforms, {
              surveyProjection: { value: scale }, surveyCentre: { value: centre },
              surveyEdge: { value: edge }, regionalMap, regionalRect, regionalEnabled,
            });
            shader.vertexShader = `
              uniform vec4 surveyProjection, surveyEdge;
              uniform vec2 surveyCentre;
              varying float surveyOpacity;
            ` + shader.vertexShader.replace('#include <uv_vertex>', `
              #include <uv_vertex>
              vec3 localSurvey = (modelMatrix * vec4(position, 1.)).xyz;
              vMapUv = surveyCentre + vec2(dot(localSurvey.xz, surveyProjection.xy),
                dot(localSurvey.xz, surveyProjection.zw));
            `).replace('#include <begin_vertex>', `
              #include <begin_vertex>
              vec4 edgeDistance = vec4(localSurvey.x - surveyEdge.x, surveyEdge.y - localSurvey.x,
                localSurvey.z - surveyEdge.z, surveyEdge.w - localSurvey.z);
              float edgeBlend = smoothstep(0., .24,
                min(min(edgeDistance.x, edgeDistance.y), min(edgeDistance.z, edgeDistance.w)));
              surveyOpacity = edgeBlend;
            `);
            shader.fragmentShader = approachDeclarations + 'varying float surveyOpacity; uniform vec4 regionalRect; uniform sampler2D regionalMap; uniform bool regionalEnabled;\n' + shader.fragmentShader
              .replace('#include <map_fragment>', aerialFragment)
              .replace('#include <alphatest_fragment>', 'diffuseColor.a *= surveyOpacity;\n#include <alphatest_fragment>');
            if (survey.bridgeSpan) {
              // The aerial photograph contains the elevated deck. Blend neighbouring
              // river pixels across its footprint so it is not projected onto the water.
              shader.uniforms.surveyMetres = { value: modelMetres };
              shader.vertexShader = 'uniform float surveyMetres; varying vec2 bridgeCoord;\n' +
                shader.vertexShader.replace('surveyOpacity = edgeBlend;', `
                  surveyOpacity = edgeBlend;
                  vec2 d = localSurvey.xz * surveyMetres + vec2(29., 4.75);
                  bridgeCoord = vec2(dot(d, vec2(.826, -.564)), dot(d, vec2(.564, .826)));
                `);
              shader.fragmentShader = 'varying vec2 bridgeCoord; uniform vec4 surveyProjection; uniform float surveyMetres;\n' +
                shader.fragmentShader.replace('diffuseColor *= aerial;', `
                  float water = (1. - smoothstep(70., 76., abs(bridgeCoord.x))) *
                    (1. - smoothstep(6., 10., abs(bridgeCoord.y - 27.5)));
                  vec2 across = vec2(dot(vec2(.564,.826),surveyProjection.xy),
                    dot(vec2(.564,.826),surveyProjection.zw)) / surveyMetres;
                  vec2 uv = vMapUv + across * 21.;
                  vec4 river = texture2D(map,uv);
                  if (regionalEnabled) river = vec4(regionalGain,1.) * texture2D(regionalMap,(uv-regionalRect.xy)/regionalRect.zw);
                  diffuseColor *= mix(aerial,river,water);
                `);
            }
          };
          material.needsUpdate = true;
        });
        root.visible = true;
      }
      previousImagery?.dispose();
      ground.material.needsUpdate = true;
      onLocalImagery(true, detail?.tiled && regionalEnabled.value ? 'esri' : provider);
      onTextureReady();
    }
    if (!crossesAntimeridian && !(matched && buffered.canvas)) {
      new THREE.TextureLoader().load('https://tiles.maps.eox.at/wms?' + params,
        imagery => useImagery(imagery, 'eox'), undefined, () => {});
    }
    if (simulator) {
      const loadBase = () => localWorldImagery(west, south, eastBound, northBound, { signal: imageSignal });
      const base = matched && buffered.image ? buffered.image.then(canvas => canvas || (current === request && loadBase())) : loadBase();
      const area = approachExtent(grid, anchor);
      if (area) {
        ground.userData.approachPending = true;
        base.then(() => {
          if (current !== request) return null;
          return (matched && buffered.approach) || approachImage(area, imageSignal);
        }).then(canvas => {
          if (current !== request || !canvas) return;
          const texture = new THREE.CanvasTexture(canvas);
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = 8;
          approachMap.value = texture;
          approachRect.value.set(
            (area.west - west) / (eastBound - west), (area.south - south) / (northBound - south),
            (area.east - area.west) / (eastBound - west), (area.north - area.south) / (northBound - south)
          );
          approachEnabled.value = true;
          matchImagery();
          ground.userData.hasApproachImagery = true;
        }).catch(() => {}).finally(() => {
          if (current !== request) return;
          ground.userData.approachPending = false;
          onTextureReady();
        });
      }
      // A temporary failure of both providers must not strand the flight.
      // Each retry owns a fresh timeout and respects navigation cancellation.
      const siteSignal = currentImages.signal;
      function installBase(canvas) {
        if (current === request && canvas) useImagery(new THREE.CanvasTexture(canvas), 'esri');
      }
      function retryBase(delay) {
        if (current !== request || siteSignal.aborted || ground.material.map) return;
        setTimeout(() => {
          if (current !== request || siteSignal.aborted || ground.material.map) return;
          const retry = () => retryBase(Math.min(30000, delay * 2));
          if (!navigator.onLine) return retry();
          const signal = AbortSignal.any([siteSignal, AbortSignal.timeout(12000)]);
          localWorldImagery(west, south, eastBound, northBound, {signal}).then(installBase).catch(retry);
        }, delay);
      }
      base.then(installBase).catch(() => retryBase(1500));
    }
  }

  function draw(renderer, aspect, phase, startHeight = 2.15) {
    distantCamera.near = .00001;
    if (!axes) return;
    distantCamera.fov = 38;
    streamScene.visible = false;
    const { up, east, north } = axes;
    const zoom = smoothstep(phase, 0, 1);
    const arrivalHeight = simulator
      ? Math.min(.003, Math.max(.00006, modelMetres * 5.4 / radiusMetres))
      : Math.max(.0013, modelMetres * 14 / radiusMetres);
    const height = Math.exp(lerp(Math.log(startHeight), Math.log(arrivalHeight), zoom));
    const relativeHeight = height / 2.15;
    distantCamera.aspect = aspect;
    distantCamera.up.copy(north);
    distantCamera.position.copy(up).multiplyScalar(1 + height)
      .addScaledVector(east, -.42 * relativeHeight).addScaledVector(north, .24 * relativeHeight);
    distantCamera.lookAt(up.clone().multiplyScalar((startHeight < .1 ? .98 + .02 * zoom : smoothstep(phase, 0, .65))));
    distantCamera.updateProjectionMatrix();
    pin.scale.setScalar(Math.max(.000025, .016 * relativeHeight));
    ring.scale.setScalar(Math.max(.00011, .052 * relativeHeight));
    const visible = pin.visible;
    if (simulator) pin.visible = ring.visible = false;
    renderSpace(renderer, up);
    pin.visible = ring.visible = visible;
    if (escort) {
      const {ship,direction}=escort.pose;
      return {point:ship.position, metres:radiusMetres,
        height:(ship.position.length()-1)*radiusMetres,
        heading:Math.atan2(direction.dot(east),direction.dot(north))};
    }
  }

  function worldPose(eye, aim) {
    if (!axes) return null;
    const { up, east, north } = axes;
    const bearing = degToRad(anchor.bearing || 0);
    const metre = modelMetres / radiusMetres;
    function transform(point, cameraPoint) {
      const zero = ground.userData.hasElevation ? ground.geometry.userData.zeroMetres : undefined;
      const metres = (zero ?? anchor.elevationMetres ?? -surfaceY * modelMetres) + point.y * modelMetres;
      const height = THREE.MathUtils.clamp(metres / radiusMetres, cameraPoint ? 16 / radiusMetres : 0, flightCeiling);
      return up.clone().multiplyScalar(1 + height)
        .addScaledVector(east, (point.x * Math.cos(bearing) - point.z * Math.sin(bearing)) * metre)
        .addScaledVector(north, (-point.x * Math.sin(bearing) - point.z * Math.cos(bearing)) * metre);
    }
    const agl = (eye.y - inspectionGroundHeight(eye.x, eye.z)) * modelMetres;
    return { eye: transform(eye, true), aim: transform(aim, false),
      clearance: THREE.MathUtils.clamp(agl, 16, 160), fov: 37 };
  }

  function drivewayPose(location, pose) {
    const { up, east, north } = frame(location);
    const point = local => up.clone().multiplyScalar(1 + (pose.elevation + local.y) / radiusMetres)
      .addScaledVector(east, local.x / radiusMetres).addScaledVector(north, -local.z / radiusMetres);
    return {
      eye: point(pose.eye), aim: point(pose.aim), ship: point(pose.ship), fov: pose.fov,
      scale: new THREE.Vector3(hullLengthScale, 1, 1).multiplyScalar(pose.scale / radiusMetres),
      forward: east.multiplyScalar(pose.forward.x).addScaledVector(north, -pose.forward.z).normalize(),
    };
  }
  function transitPose(flight, phase) {
    const { arc, distance, departure, arrival } = flight;
    const progress = smoothstep(phase, 0, 1);
    const position = arc.start.clone().applyAxisAngle(arc.axis, arc.angle * progress);
    const ahead = new THREE.Vector3().crossVectors(arc.axis, position).normalize();
    const height = Math.min(flightCeiling, .00072 + Math.sin(Math.PI * progress) * Math.min(.0006, distance * .0007));
    const eye = position.clone().multiplyScalar(1 + height);
    const aim = position.clone().addScaledVector(ahead, .002);
    const leave = 1 - smoothstep(phase, 0, .22);
    const land = smoothstep(phase, .78, 1);
    if (departure) {
      blendFlightPoint(eye, departure.eye, leave);
      blendFlightPoint(aim, departure.aim, leave);
    }
    if (arrival) {
      blendFlightPoint(eye, arrival.eye, land);
      blendFlightPoint(aim, arrival.aim, land);
    }
    return { progress, position, eye, aim };
  }

  function terrainPosition(eye) {
    const { lat, lon } = coordinates(eye.clone().normalize());
    return [degToRad(lat), degToRad(lon), Math.max(.00002, eye.length() - 1) * radiusMetres];
  }

  function transitBuffer(renderer, flight, phase, now) {
    if (!streamedTerrain) return { safe: 1, horizon: 1 };
    const progress = smoothstep(phase, 0, 1);
    const nextProgress = Math.min(1, progress + .0018 / Math.max(flight.arc.angle, .0018));
    const phaseAt = value => .5 - Math.sin(Math.asin(1 - 2 * value) / 3);
    const horizon = nextProgress === 1 ? 1 : phaseAt(nextProgress);
    const start = terrainPosition(transitPose(flight, phase).eye);
    const viewportHeight = renderer.domElement.clientHeight;
    let safe = phase;
    let focus = start;
    // Cover camera motion as well as arc distance. Near departure and landing
    // the camera blends between local and world poses while arc speed is low.
    const samples = flight.duration ? 64 : 256;
    for (let checkpoint = 0; checkpoint <= samples; checkpoint++) {
      const candidate = checkpoint === samples ? horizon : lerp(phase, horizon, checkpoint / samples);
      const point = terrainPosition(transitPose(flight, candidate).eye);
      focus = point;
      if (!streamedTerrain.readyAt(...point, viewportHeight)) break;
      safe = candidate;
    }
    streamedTerrain.update(now, ...focus, viewportHeight, true, start);
    return { safe, horizon };
  }

  function advanceTransit(renderer, flight, phase, limit, elapsed, now) {
    if (!streamedTerrain) return Math.min(limit, phase + elapsed / flight.duration);
    const cruise = Math.min(1 / flight.duration, .00075 / (1.5 * flight.arc.angle + .002));
    const { safe } = transitBuffer(renderer, flight, phase, now);
    const buffer = Math.max(0, Math.min(safe, limit) - phase);
    // Brake with the remaining buffer, then ease back to cruise as it refills.
    const goal = safe >= limit && limit === 1 ? cruise : Math.min(cruise, buffer / 1.1);
    const speed = lerp(flight.terrainSpeed ?? 0, goal, 1 - Math.exp(-elapsed / .65));
    // When the landing patch is still decoding, retain room to decelerate
    // without ever exhausting the last verified section of the approach.
    const step = Math.min(limit === 1 ? buffer : buffer * (1 - Math.exp(-elapsed / .85)), speed * elapsed);
    flight.terrainSpeed = elapsed > 0 ? step / elapsed : speed;
    return Math.min(limit, phase + step);
  }

  function prepareTransit(renderer, flight, now, coverage = .75) {
    const { safe, horizon } = transitBuffer(renderer, flight, 0, now);
    return safe >= horizon * coverage;
  }

  function drawTransit(renderer, aspect, flight, phase) {
    const { progress, position, eye, aim } = transitPose(flight, phase);
    if (streamedTerrain) {
      streamedTerrain.update(performance.now(), ...terrainPosition(eye), renderer.domElement.clientHeight, true);
      streamScene.visible = true;
    }
    function groundRadius(point) {
      const { lat, lon } = coordinates(point.clone().normalize());
      const elevation = streamedTerrain?.sample(degToRad(lat), degToRad(lon));
      return 1 + Math.max(0, Number.isFinite(elevation) ? elevation : 0) / radiusMetres;
    }

    // Taper the cruise margin only at a verified local camera endpoint.
    // Keep the streamed terrain floor active throughout the handoff.
    function margin(t) {
      const exit = 1 - smoothstep(t, 0, .12);
      const entry = smoothstep(t, .88, 1);
      return (160 + ((flight.departure?.clearance ?? 160) - 160) * exit +
        ((flight.arrival?.clearance ?? 160) - 160) * entry) / radiusMetres;
    }
    const clearance = margin(phase);
    const terrainRadius = groundRadius(eye);
    const departure = flight.departure;
    const weight = departure?.ship ? 1 - smoothstep(phase, 0, .12) : 0;
    // Start climbing while a ridge is still ahead and ease down after passing it.
    const routeStep = .0008 / (1.5 * flight.arc.angle + .002);
    const height = eye.length();
    let lift = Math.max(0, terrainRadius + clearance - height);
    for (let sample = 1; sample <= 8; sample++) {
      const fraction = sample / 8;
      const ahead = transitPose(flight, Math.min(1, phase + routeStep * fraction)).eye;
      const shortfall = groundRadius(ahead) + margin(phase + routeStep * fraction) - ahead.length();
      lift = Math.max(lift, shortfall * (1 - weight) * (1 - smoothstep(fraction, 0, 1)));
    }
    const now = performance.now();
    const previous = flight.clearanceLift;
    if (previous && phase >= previous.phase) {
      const elapsed = Math.min(.3, Math.max(0, now - previous.time) / 1000);
      lift = Math.max(lift, previous.value - elapsed * 160 / radiusMetres);
    }
    flight.clearanceLift = { value: lift, phase, time: now };
    eye.setLength(Math.min(1 + flightCeiling, height + lift));
    distantCamera.aspect = aspect;
    distantCamera.near = Math.min(.00001, clearance * .125);
    distantCamera.fov = lerp(lerp(38, departure?.fov ?? 38, 1 - smoothstep(phase, 0, .12)),
      flight.arrival?.fov ?? 38, smoothstep(phase, .88, 1));
    distantCamera.position.copy(eye);
    const localUp = eye.clone().normalize();
    distantCamera.up.copy(localUp);
    // An uphill endpoint can otherwise aim the camera into the underside of the hull.
    const sight = aim.clone().sub(eye);
    const horizontal = sight.clone().projectOnPlane(localUp).length();
    const rise = sight.dot(localUp) + horizontal * .18;
    if (rise > 0) aim.addScaledVector(localUp, -rise);
    distantCamera.lookAt(aim);
    distantCamera.updateProjectionMatrix();
    pin.visible = ring.visible = false;
    const forward = transitPose(flight, Math.min(1, phase + .0002)).eye
      .sub(transitPose(flight, Math.max(0, phase - .0002)).eye);
    renderSpace(renderer, aim, (eye.length() - terrainRadius) * .85,
      point => groundRadius(point) + clearance / 3, forward, weight ? { ...departure, weight } : null);
    pin.visible = ring.visible = true;
    if (escort && flight.onPose) {
      const {ship,direction}=escort.pose;
      const point=ship.position;
      const {east,north}=frame(coordinates(point.clone().normalize()));
      flight.onPose(point,radiusMetres,(point.length()-groundRadius(point))*radiusMetres,
        Math.atan2(direction.dot(east),direction.dot(north)));
    }
    return progress;
  }

  function drawLocator(renderer, canvas) {
    if (!axes) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const size = Math.round(Math.min(w * .24, h * .29, 138));
    const x = w - size - 11;
    renderer.setScissorTest(true);
    renderer.setViewport(x, 11, size, size);
    renderer.setScissor(x, 11, size, size);
    draw(renderer, 1, 0);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, w, h);
  }

  function inspectionGroundHeight(x, z) {
    if (!axes) return -Infinity;
    return gridHeight(ground.geometry, surfaceY, x, z);
  }

  function gridHeight(geometry, floor, x, z) {
    const { width, height, widthSegments, heightSegments } = geometry.parameters;
    const layout = geometry.userData.spacing;
    function indexAt(v) {
      const {core,spacing,outer} = layout;
      return Math.abs(v)<=core*spacing ? v/spacing :
        Math.sign(v)*(core+(Math.abs(v)-core*spacing)/outer);
    }
    const column = layout ? widthSegments/2 + indexAt(x) : (x / width + .5) * widthSegments;
    const row = layout ? heightSegments/2 + indexAt(z) : (z / height + .5) * heightSegments;
    if (column < 0 || row < 0 || column >= widthSegments || row >= heightSegments) return floor;
    const left = Math.floor(column), top = Math.floor(row);
    const stride = widthSegments + 1;
    const index = top * stride + left;
    const positions = geometry.attributes.position;
    const u = column - left, v = row - top;
    // Follow the actual PlaneGeometry diagonal on steep slopes.
    const right = positions.getY(index + 1), bottom = positions.getY(index + stride);
    if (u + v <= 1) return positions.getY(index) * (1 - u - v) + right * u + bottom * v;
    return positions.getY(index + stride + 1) * (u + v - 1) + right * (1 - v) + bottom * (1 - u);
  }

  function localTerrainReady() {
    return !ground.userData.localTerrainExpected || Boolean(ground.visible && ground.material.map &&
      ground.userData.hasElevation && !ground.userData.blocksPending && !ground.userData.focusPending && !ground.userData.approachPending && !ground.userData.regionalImageryPending);
  }

  return { ground, locate, lightTerrain, placeSurface, localTerrainReady, inspectionGroundHeight, landscapeBuffered, bufferRegional, clearRegionalBuffer, draw, drawTransit, drawLocator, worldPose, drivewayPose, advanceTransit, prepareTransit };
}
