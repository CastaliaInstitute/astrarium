// Render a catalog-based flight. Requires Playwright, Chromium and FFmpeg.
import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { readFile, rename, unlink } from 'node:fs/promises';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const target = process.env.ATLAS_FLIGHT_TARGET || 'orion';
if (!['orion','eagle','pleiades','carina','m13'].includes(target)) throw new Error(`Unknown flight target: ${target}`);
const isOrion = target === 'orion';
const targetPath = `artifacts/flythroughs/${target}`;
const output = process.env.ROMAN_FLIGHT_OUTPUT ||
  fileURLToPath(new URL(isOrion ? 'artifacts/roman-orion/orion-flythrough.mp4' : `${targetPath}/flight.mp4`, root));
const staging = output + '.' + process.pid + '.part.mp4';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const fps = 24;
const duration = 60;
const frames = Number(process.env.ROMAN_FLIGHT_FRAMES || duration * fps);
const preview = Boolean(process.env.ROMAN_FLIGHT_PREVIEW);
const assets = new Map([
  ['/three.module.js', ['parent-pwa/vendor/three.module.js', 'text/javascript']],
  ['/three.core.js', ['parent-pwa/vendor/three.core.js', 'text/javascript']],
  ['/flight.json', ['artifacts/roman-orion/roman-f213-flight.json', 'application/json']],
  ['/density.gz', ['artifacts/roman-orion/roman-f213-density.gz', 'application/octet-stream']],
  ['/dust.json', ['artifacts/roman-orion/orion-dust.json', 'application/json']],
  ['/dust.gz', ['artifacts/roman-orion/orion-dust.gz', 'application/octet-stream']],
  ['/sky.json', ['parent-pwa/stars.json', 'application/json']],
  ['/orion-sky-sources.json', ['artifacts/roman-orion/orion-sky-sources.json', 'application/json']],
  ['/orion-wide-gaia.bin', ['artifacts/roman-orion/orion-wide-gaia.bin', 'application/octet-stream']],
  ['/orion.png', ['player/app/src/main/assets/sky/art/orion.png', 'image/png']],
]);
if (!isOrion) {
  const config = JSON.parse(await readFile(new URL(`${targetPath}/flight.json`,root),'utf8'));
  assets.set('/flight.json',[`${targetPath}/flight.json`,'application/json']);
  assets.set('/density.gz',[`${targetPath}/density.gz`,'application/octet-stream']);
  assets.set('/orion-sky-sources.json',[`${targetPath}/stars.json`,'application/json']);
  assets.set('/orion-wide-gaia.bin',[`${targetPath}/wide-gaia.bin`,'application/octet-stream']);
  assets.set('/orion.png',[`player/app/src/main/assets/sky/art/${config.art.image}`,'image/png']);
  if (target === 'eagle') assets.set('/pillars.gz',[`${targetPath}/pillars.gz`,'application/octet-stream']);
}
const server = createServer((req, res) => {
  if (req.url === '/') return res.end('<!doctype html><title>Roman multiband capture</title>');
  if (!assets.has(req.url)) return res.writeHead(404).end();
  const [path, type] = assets.get(req.url);
  res.setHeader('Content-Type', type);
  const file = createReadStream(new URL(path, root));
  file.on('error', error => res.end(error.message));
  file.pipe(res);
});
server.listen(0, '127.0.0.1');
await once(server, 'listening');
let browser;
let encoder;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH,
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  });
  const page = await browser.newPage();
  page.on('console', message => {
    if (message.type() === 'error' && !message.text().includes('404')) console.error(message.text());
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.evaluate(async isOrion => {
    const THREE = await import('/three.module.js');
    const [data, densityResponse, sky, dust, dustResponse, orionSources, wideGaia] = await Promise.all([
      fetch('/flight.json').then(response => response.json()),
      fetch('/density.gz'),
      fetch('/sky.json').then(response => response.json()),
      fetch('/dust.json').then(response => response.json()),
      fetch('/dust.gz'),
      fetch('/orion-sky-sources.json').then(response => response.json()),
      fetch('/orion-wide-gaia.bin').then(response => response.arrayBuffer()),
    ]);
    const raw = await new Response(densityResponse.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const [nx, ny, nz] = data.grid;
    if (raw.byteLength !== nx * ny * nz * 2) throw new Error('Flight density file size mismatch');
    const texture = new THREE.Data3DTexture(new Uint8Array(raw), nx, ny, nz);
    texture.format = THREE.RGFormat;
    texture.type = THREE.UnsignedByteType;
    texture.minFilter = texture.magFilter = THREE.LinearFilter;
    texture.needsUpdate = true;

    const dustRaw = await new Response(dustResponse.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    if (dustRaw.byteLength !== dust.grid.reduce((total, size) => total * size)) {
      throw new Error('Orion dust file size mismatch');
    }
    const dustTexture = new THREE.Data3DTexture(new Uint8Array(dustRaw), ...dust.grid);
    dustTexture.format = THREE.RedFormat;
    dustTexture.minFilter = dustTexture.magFilter = THREE.LinearFilter;
    dustTexture.needsUpdate = true;
    const widthPc = 2*data.nominalDistancePc*Math.tan(THREE.MathUtils.degToRad(data.fieldArcsec/7200));
    const screen = document.createElement('canvas');
    const W = screen.width = 1280, H = screen.height = 720;
    const ctx = screen.getContext('2d');
    const renderer = new THREE.WebGLRenderer({preserveDrawingBuffer: true});
    renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
      throw new Error([gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment)].join("\n"));
    };
    renderer.setSize(640, 360);
    renderer.setClearColor(0x050910);
    renderer.autoClear = false;
    const camera = new THREE.PerspectiveCamera(48, W / H, 0.002, 20000);
    const backdrop = new THREE.Scene();
    const clip = new THREE.Camera();
    const stars = new THREE.Scene();
    const structures = new THREE.Scene();
    if (data.displayName === 'Pillars of Creation') {
      const response = await fetch('/pillars.gz');
      const bytes = await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      const header = new DataView(bytes);
      const vertices = header.getUint32(0,true), indices = header.getUint32(4,true);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(bytes,8,vertices*3),3));
      geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(bytes,8+vertices*12,indices),1));
      geometry.setAttribute('color',new THREE.BufferAttribute(new Float32Array(bytes,8+vertices*12+indices*4,vertices*3),3));
      geometry.computeVertexNormals();
      const surface = new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
      structures.add(new THREE.Mesh(geometry,surface),new THREE.AmbientLight(0x9dc0ff,1.0));
      const light = new THREE.DirectionalLight(0xffe6cd,2.0);
      light.position.set(-.7,.8,1.4);
      structures.add(light);
    }
    const material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
      uniforms: {
        density: {value: texture}, viewInverse: {value: camera.projectionMatrixInverse},
        rotation: {value: camera.matrixWorld}, eye: {value: camera.position},
        depth: {value: data.depthWidthRatio}, count: {value: nz},
        dustDensity: {value: dustTexture},
        dustMin: {value: new THREE.Vector3(...dust.lowerPc).divideScalar(widthPc)},
        dustMax: {value: new THREE.Vector3(...dust.upperPc).divideScalar(widthPc)},
        widthPc: {value: widthPc},
        earthZenith: {value: new THREE.Vector3()},
        hasDust: {value: isOrion},
        hasVolume: {value: !data.stellarOnly},
        shortColor: {value: new THREE.Vector3(...(data.palette?.[0] ?? [.06,.61,1]))},
        longColor: {value: new THREE.Vector3(...(data.palette?.[1] ?? [1,.36,.10]))},
        ascent: {value: 1},
        altitudeKm: {value: 0},
      },
      vertexShader: `
        out vec2 pos;
        void main(){pos=position.xy;gl_Position=vec4(pos,0.,1.);}
      `,
      fragmentShader: `
        precision highp sampler3D;
        uniform sampler3D density, dustDensity;
        uniform mat4 viewInverse, rotation;
        uniform vec3 eye, dustMin, dustMax, earthZenith;
        uniform vec3 shortColor, longColor;
        uniform bool hasDust, hasVolume;
        uniform float depth, count, widthPc, ascent, altitudeKm;
        in vec2 pos;
        out vec4 pixel;
        vec2 interval(vec3 lower, vec3 upper, vec3 direction){
          vec3 a=(lower-eye)/direction, b=(upper-eye)/direction;
          vec3 lo=min(a,b), hi=max(a,b);
          return vec2(max(0.,max(lo.x,max(lo.y,lo.z))),min(hi.x,min(hi.y,hi.z)));
        }
        void main(){
          vec3 sky=vec3(0.018,0.029,0.047);
          vec4 v=viewInverse*vec4(pos,1.,1.);
          vec3 ray=normalize((rotation*vec4(v.xyz/v.w,0.)).xyz);
          if(ascent>0.){
            float radiusRatio=6371./(6371.+altitudeKm);
            float horizon=-sqrt(max(0.,1.-radiusRatio*radiusRatio));
            float elevation=dot(ray,earthZenith)-horizon;
            if(elevation<0.){
              float earthLimb=exp(elevation*23.);
              vec3 ground=vec3(.008,.012,.021)+earthLimb*vec3(.023,.030,.039);
              pixel=vec4(mix(sky,ground,ascent),1.);
              return;
            }
            float airglow=exp(-elevation*10.)*exp(-altitudeKm/19.);
            sky+=ascent*airglow*vec3(.073,.137,.199);
          }
          vec3 safe=mix(ray,vec3(.000001),lessThan(abs(ray),vec3(.000001)));
          vec2 dustRange=interval(dustMin,dustMax,safe);
          if(hasDust && dustRange.y>dustRange.x){
            float dustStep=(dustRange.y-dustRange.x)/48.;
            float column=0.;
            for(int i=0;i<48;i++){
              vec3 p=eye+ray*(dustRange.x+(float(i)+.5)*dustStep);
              column+=texture(dustDensity,(p-dustMin)/(dustMax-dustMin)).r;
            }
            // A neutral density visualization of the surrounding cloud.
            sky+=vec3(.13,.14,.16)*(1.-exp(-column*dustStep*widthPc*.060));
          }
          vec3 box=vec3(.5,.5,depth*.5);
          vec2 coreRange=interval(-box,box,safe);
          float start=coreRange.x, end=coreRange.y;
          if(!hasVolume || end<=start){pixel=vec4(sky,1.);return;}
          float stepSize=(end-start)/88.;
          vec3 light=vec3(0.);
          float transmission=1.;
          for(int i=0;i<88;i++){
            vec3 p=eye+ray*(start+(float(i)+.5)*stepSize);
            vec3 uv=p/(2.*box)+.5;
            uv.xy=1.-uv.xy;
            vec3 edge=smoothstep(vec3(0.),vec3(.045,.045,.055),min(uv,1.-uv));
            vec2 column=texture(density,uv).rg*edge.x*edge.y*edge.z*stepSize*count/depth;
            light+=(column.r*shortColor+column.g*longColor)*transmission*.66;
            transmission*=exp(-max(column.r,column.g)*.42);
          }
          float peak=max(max(light.r,light.g),light.b);
          vec3 displayed=light*(1.-exp(-peak))/max(peak,.000001);
          pixel=vec4(sky*transmission+displayed,1.);
        }
      `,
    });
    backdrop.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2), material));

    const rad = THREE.MathUtils.degToRad;
    const [a,d] = data.center.map(rad);
    const east = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0);
    const north = new THREE.Vector3(-Math.sin(d)*Math.cos(a), -Math.sin(d)*Math.sin(a), Math.cos(d));
    const radial = new THREE.Vector3(Math.cos(d)*Math.cos(a), Math.cos(d)*Math.sin(a), Math.sin(d));
    const widthLy = 2*data.nominalDistanceLy*Math.tan(rad(data.fieldArcsec/7200));
    const observerZ = data.nominalDistanceLy/widthLy;
    const pos = [], fluxes = [], colors = [], fieldStyle = [], pointWeights = [];
    const pcPerLy = data.nominalDistancePc/data.nominalDistanceLy;
    const fieldBrightness = magnitude=>THREE.MathUtils.clamp(.53+.20*(10-magnitude),-.3,1.3);
    const faintWeight = magnitude=>Math.exp(-.48*Math.max(0,magnitude-10));
    const backgroundWeight = distancePc=>THREE.MathUtils.smoothstep(distancePc,440,620);
    const logFlux = data.stars.map(row => Math.log10(row.flux));
    const sortedFlux = [...logFlux].sort((x,y) => x-y);
    const floor = sortedFlux[Math.floor(sortedFlux.length*.05)];
    const ceiling = sortedFlux[Math.floor(sortedFlux.length*.98)];
    const logFluxRange = ceiling-floor || 4;
    for (const [index,row] of data.stars.entries()) {
      const xyz = new THREE.Vector3(...row.positionLy);
      pos.push(-east.dot(xyz)/widthLy, north.dot(xyz)/widthLy,
        (data.nominalDistanceLy-radial.dot(xyz))/widthLy);
      const magnitude = orionSources.matchedGaiaMagnitudes[index] ?? 16;
      const background = backgroundWeight(xyz.length()*pcPerLy);
      fluxes.push(THREE.MathUtils.lerp((logFlux[index]-floor)/(ceiling-floor),fieldBrightness(magnitude),background));
      fieldStyle.push(background);
      pointWeights.push(THREE.MathUtils.lerp(1,faintWeight(magnitude),background));
      const ratio = row.f146Flux ? row.f146Flux / (row.f146Flux + row.flux) : .5;
      const cyan = THREE.MathUtils.clamp(ratio,0,1);
      colors.push(1-.61*cyan,.56+.37*cyan,.43+.57*cyan);
    }
    for (const anchor of orionSources.anchors) {
      const position = skyPoint(anchor.ra,anchor.dec).multiplyScalar(anchor.adoptedDistanceLy/widthLy);
      pos.push(position.x,position.y,observerZ+position.z);
      fluxes.push(1.3-.18*(anchor.visualMagnitude-5.13));
      colors.push(.86,.93,1);
      fieldStyle.push(0);
      pointWeights.push(1);
    }
    for (const star of orionSources.romanPoints ?? []) {
      const p = skyPoint(star.ra,star.dec).multiplyScalar(star.distanceLy/widthLy);
      pos.push(p.x,p.y,observerZ+p.z);
      const short = star.shortFraction ?? .5;
      fluxes.push(star.brightness);
      colors.push(1-.61*short,.56+.37*short,.43+.57*short);
      fieldStyle.push(0);
      const offset = Math.acos(THREE.MathUtils.clamp(-p.z/p.length(),-1,1));
      const edge = data.romanCluster ? 1-THREE.MathUtils.smoothstep(offset,rad(.055),rad(.17)) : 1;
      pointWeights.push(.45*edge);
    }
    for (const star of orionSources.gaiaOnly) {
      const xyz = new THREE.Vector3(...star.positionLy);
      pos.push(-east.dot(xyz)/widthLy,north.dot(xyz)/widthLy,observerZ-radial.dot(xyz)/widthLy);
      // G is optical photometry. Use it only to rank the neutral display points.
      const background = backgroundWeight(xyz.length()*pcPerLy);
      const base = THREE.MathUtils.clamp((20-star.gMag)/12,-.3,1);
      if (isOrion) {
        fluxes.push(THREE.MathUtils.lerp(base,fieldBrightness(star.gMag),background));
        colors.push(.83,.88,.96);
        fieldStyle.push(background);
        pointWeights.push(THREE.MathUtils.lerp(1,faintWeight(star.gMag),background));
      } else if (star.member) {
        const warm = THREE.MathUtils.clamp(((star.bpRp ?? .5)-.1)/2,0,1);
        fluxes.push(THREE.MathUtils.clamp((15-star.gMag)/8+.2,0,1.3));
        colors.push(.61+.39*warm,.81-.13*warm,1-.46*warm);
        fieldStyle.push(0);
        pointWeights.push(1.5);
      } else {
        fluxes.push(fieldBrightness(star.gMag));
        colors.push(...(data.stellarOnly ? [.83,.85,.88] : [.77,.86,1]));
        fieldStyle.push(1);
        const offset = Math.acos(THREE.MathUtils.clamp(radial.dot(xyz)/xyz.length(),-1,1));
        const taper = star.approachField ? 1-THREE.MathUtils.smoothstep(offset,rad(26),rad(32))
          : 1-THREE.MathUtils.smoothstep(offset,rad(3.5),rad(data.romanCluster ? 6 : data.stellarOnly ? 8 : 5));
        const weight = data.romanCluster ? Math.exp(-.21*Math.max(0,star.gMag-10))*2.4 : faintWeight(star.gMag);
        pointWeights.push(taper*weight);
      }
    }
    const wideData = new Float32Array(wideGaia);
    const xyz = new THREE.Vector3();
    for (let i=0; i<wideData.length; i+=4) {
      xyz.fromArray(wideData,i).multiplyScalar(data.nominalDistanceLy/data.nominalDistancePc);
      pos.push(-east.dot(xyz)/widthLy,north.dot(xyz)/widthLy,observerZ-radial.dot(xyz)/widthLy);
      const distancePc = Math.hypot(wideData[i],wideData[i+1],wideData[i+2]);
      const g = wideData[i+3]+5*Math.log10(distancePc/10);
      if (!isOrion && g>10.01) {
        pos.length -= 3;
        continue;
      }
      fluxes.push(fieldBrightness(g));
      colors.push(...(data.stellarOnly ? [.83,.85,.88] : [.77,.86,1]));
      fieldStyle.push(1);
      // The deeper Gaia query covers Orion and its surroundings. Taper
      // its angular edge so the wider footprint does not become visible.
      const offset = Math.acos(THREE.MathUtils.clamp(radial.dot(xyz)/xyz.length(),-1,1));
      const context = isOrion && i/4 >= wideData.length/4-orionSources.wideGaia.orionContextCount;
      const taper = context ? 1-THREE.MathUtils.smoothstep(offset,rad(4.5),rad(7)) : 1;
      pointWeights.push(taper*faintWeight(g));
    }
    const pointsGeometry = new THREE.BufferGeometry();
    pointsGeometry.setAttribute('position', new THREE.Float32BufferAttribute(pos,3));
    pointsGeometry.setAttribute('brightness', new THREE.Float32BufferAttribute(fluxes,1));
    pointsGeometry.setAttribute('bandColor', new THREE.Float32BufferAttribute(colors,3));
    pointsGeometry.setAttribute('isWide', new THREE.Float32BufferAttribute(fieldStyle,1));
    pointsGeometry.setAttribute('pointWeight', new THREE.Float32BufferAttribute(pointWeights,1));
    const visibleIndex = new THREE.BufferAttribute(new Uint32Array(fluxes.length),1);
    visibleIndex.setUsage(THREE.DynamicDrawUsage);
    pointsGeometry.setIndex(visibleIndex);
    const pointMaterial = new THREE.ShaderMaterial({
      transparent:true, depthTest:false, depthWrite:false, blending:THREE.AdditiveBlending,
      uniforms:{ visibility:{value:0}, coreDistance:{value:observerZ}, clusterGain:{value:1} },
      vertexShader:`
        attribute float brightness;
        attribute float isWide;
        attribute float pointWeight;
        varying float flux;
        varying vec3 tint;
        attribute vec3 bandColor;
        uniform float visibility, coreDistance, clusterGain;
        void main(){
          vec4 eye=modelViewMatrix*vec4(position,1.);
          float observerDistance=length(vec3(position.xy,position.z-${observerZ.toFixed(5)}));
          // Adjust exposure for the approach while preserving relative
          // inverse-square changes for stars at different distances.
          float exposureDistance=min(observerDistance, coreDistance);
          float distanceFactor=2.*log(exposureDistance/max(length(eye.xyz),.01))/(log(10.)*${logFluxRange.toFixed(6)});
          tint=bandColor;
          flux=visibility*(.07+.67*pow(clamp(brightness+distanceFactor,0.,1.),1.40));
          flux=mix(flux,max(flux*.64,visibility*.10),isWide);
          gl_Position=projectionMatrix*eye;
          gl_PointSize=mix(1.3,1.15,isWide)+2.8*flux+1.2*max(0.,pointWeight-1.);
          flux*=pointWeight*mix(clusterGain,1.,isWide);
        }
      `,
      fragmentShader:`
        varying float flux;
        varying vec3 tint;
        void main(){
          float r=length(gl_PointCoord-.5);
          gl_FragColor=vec4(tint,flux*exp(-r*r*16.)*(1.-smoothstep(.38,.5,r)));
        }
      `,
    });
    const pointCloud = new THREE.Points(pointsGeometry,pointMaterial);
    pointCloud.frustumCulled=false;
    stars.add(pointCloud);

    const art = new Image();
    art.src='/orion.png';
    await art.decode();
    const catalog = sky.stars.filter(row => row[2] > -5 && row[2] < 6.2).map(([hours,declination,mag],index)=>{
      const ra=rad(hours*15), dec=rad(declination);
      const xyz=new THREE.Vector3(Math.cos(dec)*Math.cos(ra),Math.cos(dec)*Math.sin(ra),Math.sin(dec));
      const phase = index*2.39996323;
      return [new THREE.Vector3(-east.dot(xyz),north.dot(xyz),-radial.dot(xyz)),mag,phase];
    });
    function skyPoint(ra,dec) {
      const x=rad(ra), y=rad(dec);
      const xyz=new THREE.Vector3(Math.cos(y)*Math.cos(x),Math.cos(y)*Math.sin(x),Math.sin(y));
      return new THREE.Vector3(-east.dot(xyz),north.dot(xyz),-radial.dot(xyz));
    }
    const artAnchors = (data.art?.pts ?? [[88.596,20.276,59,11],[86.939,-9.67,329,477],[72.46,6.961,421,91]])
      .map(([ra,dec,x,y])=>[skyPoint(ra,dec),x,y]);
    const earth = new THREE.Vector3(0,0,observerZ);
    const earthAim = earth.clone().add(skyPoint(...(data.skyAim ?? [84,3])));
    const earthZenith = skyPoint(...(data.earthZenith ?? [156,27]));
    material.uniforms.earthZenith.value.copy(earthZenith);
    // Interpolate depth in asinh space, which gives the long approach
    // proportional motion and stays smooth through the nebula's sky plane.
    const path = [
      [7, 0, 0, observerZ],
      [16, data.stellarOnly ? .25 : .9, -0.14, isOrion ? 129 : observerZ*(data.stellarOnly ? .83 : .45)],
      [24, data.stellarOnly ? 1.35 : 4.8, -0.35, isOrion ? 32 : observerZ*(data.romanCluster ? .69 : data.stellarOnly ? .51 : .11)],
      [32, data.stellarOnly ? 1.2 : 2.8, 0.02, data.romanCluster ? observerZ*.36 : data.stellarOnly ? 3.7 : 6.5],
      [40, 1.15, 0.13, data.romanCluster ? 3.7 : 1.9],
      [46, data.stellarOnly ? .28 : .57, .14, .71],
      [51, data.romanCluster ? .64 : data.stellarOnly ? .19 : .36, .11, data.romanCluster ? .43 : .02],
      [56, data.romanCluster ? .82 : data.openCloud ? .65 : .46, .17, data.romanCluster ? .27 : data.openCloud ? -.16 : -.66],
      [60, data.romanCluster ? 1.1 : data.openCloud ? 1.02 : .54, .24, data.romanCluster ? .35 : data.openCloud ? -.21 : -1.04],
    ].map(([time,x,y,z])=>[time,new THREE.Vector3(x,y,Math.asinh(z))]);
    const pathVelocity = path.map(([time,position], i)=>{
      if (!i) return new THREE.Vector3();
      const [priorTime,prior] = path[i-1];
      const [nextTime,next] = path[i+1] ?? [time,position];
      return next.clone().sub(prior).divideScalar(nextTime-priorTime);
    });
    function setCameraPosition(time, position = camera.position) {
      if (time <= path[0][0]) {
        position.copy(earth);
        return;
      }
      const i = path.findIndex(([timeAtKnot])=>time<=timeAtKnot);
      const [start,from] = path[i-1], [end,to] = path[i];
      const span = end-start, u = (time-start)/span;
      position.copy(from).multiplyScalar(2*u**3-3*u**2+1)
        .addScaledVector(pathVelocity[i-1],span*(u**3-2*u**2+u))
        .addScaledVector(to,-2*u**3+3*u**2)
        .addScaledVector(pathVelocity[i],span*(u**3-u**2));
      position.z = Math.sinh(position.z);
    }
    const belt = (isOrion ? [[83.0017,-0.2991],[84.0534,-1.2019],[85.1897,-1.9429]] : [])
      .map(([ra,dec])=>skyPoint(ra,dec));
    const smooth = t => {t=THREE.MathUtils.clamp(t,0,1);return t*t*(3-2*t);};
    function skyColumn(direction) {
      const ascent = material.uniforms.ascent.value;
      if (!ascent) return 0;
      const altitudeKm = material.uniforms.altitudeKm.value;
      const elevation = direction.dot(earthZenith) + Math.sqrt(1-(6371/(6371+altitudeKm))**2);
      if (elevation < 0) return -ascent;
      return ascent*Math.exp(-altitudeKm/8)/Math.hypot(.060,elevation);
    }
    const chartOrigin = new THREE.Vector3();
    function projectSky(direction) {
      const ndc = chartOrigin.copy(camera.position).addScaledVector(direction, 100).project(camera);
      return [(ndc.x+.999)*W/2,(1-ndc.y)*H/2,ndc.z];
    }
    const angularSources = orionSources.skyOnly.map(([ra,dec,flux])=>[skyPoint(ra,dec),Math.log10(flux)]);
    const angularFlux = angularSources.map(([,flux])=>flux).sort((a,b)=>a-b);
    const angularFloor = angularFlux[Math.floor(angularFlux.length*.1)];
    const angularSpan = angularFlux[Math.floor(angularFlux.length*.95)]-angularFloor;
    function drawAngularSources(t) {
      const visibility=smooth((t-2.5)/2.8)*(1-smooth((t-6.5)/1.5));
      if (!visibility) return 0;
      let count=0;
      ctx.save();
      ctx.globalAlpha=visibility;
      for (const [direction,flux] of angularSources) {
        if (direction.dot(chartForward)<=0) continue;
        const [x,y]=projectSky(direction);
        if (x<0||x>W||y<0||y>H) continue;
        count++;
        const brightness=THREE.MathUtils.clamp((flux-angularFloor)/angularSpan,0,1);
        const column = skyColumn(direction);
        const transmission = column<0 ? 1+column : Math.exp(-.025*column);
        ctx.fillStyle=`rgba(255,154,82,${(.03+.18*brightness)*transmission})`;
        ctx.fillRect(x-.3,y-.3,.6,.6);
      }
      ctx.restore();
      return count;
    }
    function drawSky(t) {
      const alpha = 1-smooth((t-8)/11);
      const beltAlpha = 1-smooth((t-15)/9);
      const artAlpha = .92*(1-smooth((t-16)/11));
      if (!beltAlpha && !artAlpha) return 0;
      let visible = 0;
      ctx.save();
      ctx.globalAlpha=alpha;
      camera.getWorldDirection(chartForward);
      for (const [direction,mag,phase] of catalog) {
        if (direction.dot(chartForward)<=0) continue;
        const [x,y]=projectSky(direction);
        if(x<0||x>W||y<0||y>H) continue;
        const isBelt = belt.some(anchor=>anchor.dot(direction)>.999999);
        const column = skyColumn(direction);
        ctx.globalAlpha=(isBelt ? beltAlpha : alpha)*(column<0 ? 1+column : 1);
        if (!ctx.globalAlpha) continue;
        visible++;
        const intensity=THREE.MathUtils.clamp(.88-mag*.11,.19,1);
        if (column>0) {
          // Optical extinction strengthens toward blue and toward the horizon.
          // Scintillation is decorative, with independent phases per star.
          const flutter = .58*Math.sin(2*Math.PI*2.7*t+phase)
            + .42*Math.sin(2*Math.PI*4.3*t+phase*1.77);
          const twinkle = 1+Math.min(.32,.11*column)*flutter;
          const warm = [
            Math.round(166*Math.exp(-.052*column)),
            Math.round(216*Math.exp(-.102*column)),
            Math.round(255*Math.exp(-.173*column)),
          ];
          ctx.fillStyle=`rgba(${warm.join(',')},${Math.min(1,intensity*twinkle)})`;
        } else {
          ctx.fillStyle=`rgba(166,216,255,${intensity})`;
        }
        ctx.beginPath();
        ctx.arc(x,y,isBelt ? 3.7 : Math.max(.5,2-mag*.24),0,Math.PI*2);
        ctx.fill();
      }
      const [[v0,x0,y0],[v1,x1,y1],[v2,x2,y2]]=artAnchors;
      const [u0,w0]=projectSky(v0), [u1,w1]=projectSky(v1), [u2,w2]=projectSky(v2);
      const dx1=x1-x0,dx2=x2-x0,dy1=y1-y0,dy2=y2-y0;
      const determinant=dx1*dy2-dx2*dy1;
      const a=((u1-u0)*dy2-(u2-u0)*dy1)/determinant;
      const c=(dx1*(u2-u0)-dx2*(u1-u0))/determinant;
      const b=((w1-w0)*dy2-(w2-w0)*dy1)/determinant;
      const d=(dx1*(w2-w0)-dx2*(w1-w0))/determinant;
      ctx.globalAlpha=artAlpha;
      ctx.setTransform(a,b,c,d,u0-a*x0-c*y0,w0-b*x0-d*y0);
      ctx.drawImage(art,0,0);
      ctx.restore();
      return visible;
    }
    const chartForward = new THREE.Vector3();
    const aimPoint = new THREE.Vector3();
    const earthDirection = earthAim.clone().sub(earth);
    const viewProjection = new THREE.Matrix4();
    const earlierPosition = new THREE.Vector3();
    const laterPosition = new THREE.Vector3();
    const heading = new THREE.Vector3();
    const celestialUp = new THREE.Vector3(0,1,0);
    const cameraUp = new THREE.Vector3();
    const levelRight = new THREE.Vector3();
    const formatCoordinate = new Intl.NumberFormat('en-US', {maximumFractionDigits: 1, minimumFractionDigits: 1});
    function visibleFlightStars() {
      if (!pointMaterial.uniforms.visibility.value) return 0;
      const m = viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements;
      let visible = 0;
      for (let index=0; index<pos.length; index+=3) {
        const x=pos[index], y=pos[index+1], z=pos[index+2];
        const w=m[3]*x+m[7]*y+m[11]*z+m[15];
        if(w<=0 || pointWeights[index/3]<=0) continue;
        if(Math.abs(m[0]*x+m[4]*y+m[8]*z+m[12])>w) continue;
        if(Math.abs(m[1]*x+m[5]*y+m[9]*z+m[13])>w) continue;
        if(Math.abs(m[2]*x+m[6]*y+m[10]*z+m[14])<=w) visibleIndex.array[visible++]=index/3;
      }
      visibleIndex.clearUpdateRanges();
      if (visible) visibleIndex.addUpdateRange(0,visible);
      visibleIndex.needsUpdate=true;
      return visible;
    }
    function drawFlightReadout(t, visibleStars) {
      const before = Math.max(0,t-1/48), after = Math.min(60,t+1/48);
      setCameraPosition(before,earlierPosition);
      setCameraPosition(after,laterPosition);
      const speed = earlierPosition.distanceTo(laterPosition)*widthLy/(after-before);
      camera.getWorldDirection(heading);
      const yaw = Math.atan2(heading.x,-heading.z)*180/Math.PI;
      const pitch = Math.asin(heading.y)*180/Math.PI;
      levelRight.crossVectors(heading,celestialUp).normalize();
      cameraUp.setFromMatrixColumn(camera.matrixWorld,1);
      const roll = Math.asin(THREE.MathUtils.clamp(cameraUp.dot(levelRight),-1,1))*180/Math.PI;
      const coordinates = [
        camera.position.x*widthLy,
        camera.position.y*widthLy,
        (observerZ-camera.position.z)*widthLy,
      ].map(value=>formatCoordinate.format(Math.abs(value)<.05?0:value));
      const ascentSpeed = 220*smooth(t/7)*6*(t/7)*(1-t/7)/7;
      const speedLabel = t<7
        ? `Sim. ascent ${formatCoordinate.format(ascentSpeed)} km/s`
        : `Sim. speed ${formatCoordinate.format(speed)} ly/s`;
      const sections = [
        `X ${coordinates[0]}   Y ${coordinates[1]}   Z ${coordinates[2]} ly`,
        `Yaw ${yaw.toFixed(1)}°   Pitch ${pitch.toFixed(1)}°   Roll ${(Math.abs(roll)<.05?0:roll).toFixed(1)}°`,
        speedLabel,
        `Rendered stars ${visibleStars.toLocaleString('en-US')}`,
      ];
      const margin = 35, minimumGap = 22;
      const available = W-2*margin;
      ctx.fillStyle=captionShade;
      ctx.fillRect(0,H-76,W,76);
      ctx.fillStyle='#eef5ff';
      ctx.font='500 25px system-ui';
      const originalWidth = sections.reduce((total,section)=>total+ctx.measureText(section).width,0);
      const fontSize = Math.min(25,25*(available-minimumGap*(sections.length-1))/originalWidth);
      ctx.font=`500 ${fontSize}px system-ui`;
      const widths = sections.map(section=>ctx.measureText(section).width);
      const gap = (available-widths.reduce((total,width)=>total+width,0))/(sections.length-1);
      let x = margin;
      for (const [index,section] of sections.entries()) {
        ctx.fillText(section,x,H-24);
        x += widths[index]+gap;
      }
    }
    const headingShade = ctx.createLinearGradient(0,0,0,108);
    headingShade.addColorStop(0,'rgba(5,9,16,.85)');
    headingShade.addColorStop(1,'rgba(5,9,16,0)');
    const captionShade = ctx.createLinearGradient(0,H-76,0,H-12);
    captionShade.addColorStop(0,'rgba(5,9,16,0)');
    captionShade.addColorStop(1,'rgba(5,9,16,.88)');
    window.renderRomanFrame = t => {
      setCameraPosition(t);
      const aim = smooth((t-2.5)/8);
      // Lead the core slightly during each glance, and keep it inside
      // the viewing cone as the camera passes to the far side.
      const glance = Math.sin(2*Math.PI*smooth((t-36)/24));
      aimPoint.set(-0.12*glance, 0.09*glance, -0.13).sub(camera.position).normalize();
      aimPoint.lerp(earthDirection,1-aim);
      const altitudeKm=110*smooth(t/7)**2;
      material.uniforms.altitudeKm.value=altitudeKm;
      material.uniforms.ascent.value=1-smooth((t-4.5)/2.5);
      camera.up.copy(earthZenith).lerp(celestialUp,smooth(t/7)).normalize();
      camera.lookAt(aimPoint.add(camera.position));
      camera.fov=THREE.MathUtils.lerp(64,48,smooth((t-2)/6));
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      pointMaterial.uniforms.visibility.value=smooth((t-8)/13);
      pointMaterial.uniforms.coreDistance.value=Math.hypot(camera.position.length(), 3/widthPc);
      const range = camera.position.length();
      pointMaterial.uniforms.clusterGain.value = data.romanCluster ? 1/(1+(range/2.2)**2) : 1;
      const flightStars = visibleFlightStars();
      pointsGeometry.setDrawRange(0,flightStars);
      renderer.clear();
      renderer.render(backdrop,clip);
      renderer.render(structures,camera);
      renderer.render(stars,camera);
      ctx.drawImage(renderer.domElement,0,0,W,H);
      const skyStars = drawSky(t);
      const angularCount = drawAngularSources(t);
      const heading = t<7 ? 'Earth night sky' : t<12 ? 'Leaving Earth' : (data.displayName ?? 'Orion Nebula');
      ctx.fillStyle=headingShade;
      ctx.fillRect(0,0,W,108);
      ctx.fillStyle='#eef5ff';
      ctx.font='600 40px system-ui';
      ctx.fillText(heading,35,55);
      if(t<7){
        ctx.font='500 30px system-ui';
        ctx.fillStyle='#c7d9f0';
        ctx.fillText(`Simulated altitude  ${Math.round(altitudeKm)} km`,35,94);
      } else if(t<27) {
        ctx.font='500 30px system-ui';
        ctx.fillStyle='#c7d9f0';
        ctx.fillText(data.art ? `${data.art.name} · Earth-view artwork` : 'Earth-view artwork',35,94);
      }
      if(angularCount){
        ctx.save();
        ctx.fillStyle='#ffd6aa';
        ctx.font='500 30px system-ui';
        ctx.textAlign='right';
        ctx.fillText(`Roman sources · depth unknown  ${angularCount.toLocaleString('en-US')}`,W-35,55);
        ctx.restore();
      }
      if(t>=31){
        ctx.save();
        ctx.globalAlpha=smooth((t-31)/2);
        ctx.fillStyle='#eef5ff';
        ctx.font='600 34px system-ui';
        ctx.textAlign='right';
        ctx.fillText(data.subtitle ?? 'Modeled 3D view',W-35,55);
        ctx.restore();
      }
      drawFlightReadout(t,skyStars+flightStars);
      return screen.toDataURL('image/jpeg',.94).split(',')[1];
    };
  }, isOrion);
  if (preview) {
    const {writeFile} = await import('node:fs/promises');
    for (const time of [0,2,4,6,8,10,19,28,30,32,37.125,43,48,51,54,57,59]) {
      const jpg = await page.evaluate(t=>window.renderRomanFrame(t),time);
      const prefix = isOrion ? 'roman-data-flight' : `atlas-flight-${target}`;
      await writeFile(`/tmp/${prefix}-${time}.jpg`,Buffer.from(jpg,'base64'));
    }
  } else {
    encoder=spawn('ffmpeg',['-v','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','-',
      '-c:v','libx264','-preset','fast','-crf','18','-pix_fmt','yuv420p','-movflags','+faststart','-f','mp4',staging],
      {stdio:['pipe','ignore','inherit']});
    const done=once(encoder,'exit');
    for(let frame=0;frame<frames;frame++) {
      const data=await page.evaluate(t=>window.renderRomanFrame(t),duration*frame/frames);
      if(!encoder.stdin.write(Buffer.from(data,'base64'))) await once(encoder.stdin,'drain');
      if(frame%120===0) console.log(`Rendered frame ${frame}/${frames}`);
    }
    encoder.stdin.end();
    const [code]=await done;
    if(code!==0) throw new Error(`FFmpeg exited with ${code}`);
    await rename(staging,output);
  }
} finally {
  await browser?.close();
  server.close();
  await unlink(staging).catch(error=>{if(error.code!=='ENOENT') throw error;});
}
