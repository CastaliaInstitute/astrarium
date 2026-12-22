// Run with node scripts/test_heritage_preload.cjs against the published simulator.
// The test adds probes to a browser-local copy of the live module, never the server.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const root = 'https://astrarium.castalia.institute/unesco/';

async function check(browser) {
  const page = await browser.newPage({ viewport: { width: 720, height: 480 } });
  const errors = [];
  if (process.env.PREVIEW || process.env.STRESS_TERRAIN || process.env.DISTRICTS) await page.route(root + 'nautilus/inspect/earth-approach.js*', async route => {
    let body = process.env.PREVIEW ? require('node:fs').readFileSync('/tmp/unesco-home-quiet/unesco/nautilus/inspect/earth-approach.js','utf8') : await (await route.fetch()).text();
    if (process.env.DISTRICTS) body = body
      .replace('buffer.district = group;', 'buffer.district = group; window.warmed = group;')
      .replaceAll('neighbourhood = group;', 'neighbourhood = group; window.reused = group === window.warmed;');
    if (process.env.STRESS_TERRAIN) body = body
      .replace('const deadline = performance.now() + 3;', 'const sliceStart = performance.now(); const deadline = sliceStart + 3;')
      .replace('const step = iterator.next();\n        if (step.done)', 'const step = iterator.next(); window.maxSlice=Math.max(window.maxSlice, performance.now()-sliceStart); if (step.done)');
    await route.fulfill({contentType:'text/javascript',body});
  });
  if (process.env.PREVIEW) await page.route(root + 'nautilus/inspect/{earth-elevation,earth-imagery,cave-build,mammoth,carlsbad}.js*',
    r => r.fulfill({path: '/tmp/unesco-home-quiet'+new URL(r.request().url()).pathname}));
  if (process.env.PREVIEW) await page.route(root + 'nautilus/inspect/surfaces/{arena-*,pisa-395,florence-174,cuenca-863}.glb',
    r => r.fulfill({path: '/tmp/unesco-home-quiet'+new URL(r.request().url()).pathname}));
  if (process.env.PREVIEW) await page.route(/\/(districts\.js|district-\d+\.f32|parks\.js|park-\d+\.f32|earthworks\.js|earthwork-\d+\.f32|grand-canyon\.js|grand-canyon-3dep\.f32|el-capitan\.js|el-capitan-3dep\.f32|catalhoyuk.js|whales.js|brodgar.js|djenne.js|piazza-blocks\.js|landforms\.js|landform-\d+\.f32|blocks-\d+\.json)/,
    r => r.fulfill({path: '/tmp/unesco-home-quiet'+new URL(r.request().url()).pathname}));
  page.on('pageerror', error => errors.push(error.name));
  await page.route(root + 'nautilus/inspect/inspect.js*', async route => {
    const code = process.env.PREVIEW ? require('node:fs').readFileSync('/tmp/unesco-home-quiet/unesco/nautilus/inspect/inspect.js','utf8') : await (await route.fetch()).text();
    const body = code + `
      window.terrainTest = {
        stop: () => stopMotion(),
        prepare(id,model) {
          bufferStop([id,model]);
        },
        ready: (id,model) => earth.landscapeBuffered(destination(id,model)),
        async load(id,model) {
          await selectStop(id, model, false);
          return earth.ground.userData.hasElevation;
        },
        loaded: () => earth.localTerrainReady() && earth.ground.userData.hasRegionalImagery,
        normalMatch() {
          const actual = earth.ground.geometry;
          const {width,height,widthSegments,heightSegments} = actual.parameters;
          const reference = new THREE.PlaneGeometry(width,height,widthSegments,heightSegments);
          reference.rotateX(-Math.PI/2);
          if (!reference.index.array.every((v,i)=>v===actual.index.array[i])) return false;
          const ref = reference.attributes.position, pos = actual.attributes.position;
          for(let i=0;i<ref.count;i++){
            if(ref.getX(i)!==pos.getX(i) || ref.getZ(i)!==pos.getZ(i)) return false;
            ref.setY(i,pos.getY(i));
          }
          reference.computeVertexNormals();
          const expected = reference.attributes.normal.array;
          const equal = actual.attributes.normal.array.every((n,i)=>n===expected[i]);
          reference.dispose();
          return equal;
        },
        snapshot() {
          let hash = 0;
          for (const field of ['position', 'normal', 'uv']) {
            const data = earth.ground.geometry.attributes[field].array;
            for (const n of new Uint32Array(data.buffer, data.byteOffset, data.length)) {
              hash = Math.imul(hash ^ n, 16777619);
            }
          }
          const groups = earth.ground.children.filter(m=>m.name==='Mapped neighbourhood'||m.name==='Surveyed canopy'||m.userData.ownMaterials||m.userData.aerialCourt);
          for (const group of groups) for(const mesh of group.children){
            const pos=mesh.geometry.attributes.position;
            for(const data of [pos.data?.array || pos.array,mesh.instanceMatrix?.array,mesh.instanceColor?.array].filter(Boolean))
            for (const n of new Uint32Array(data.buffer)){
              hash = Math.imul(hash ^ n, 16777619);
            }
          }
          return {
            blocks: groups.map(group=>group.userData.buildings??group.userData.canopy??group.name),
            segments: earth.ground.geometry.parameters.widthSegments, regional: earth.ground.userData.hasRegionalElevation, hash, focus: earth.ground.userData.focusLevel, lat: anchor.lat, lon: anchor.lon, source: earth.ground.userData.imagery,
            approach: earth.ground.userData.hasApproachImagery,
            baseWidth: earth.ground.material.map.image.width,
          };
        }
      };`;
    await route.fulfill({ contentType: 'text/javascript', body });
  });

  let requests = 0;
  const glbs = [];
  let countModels = false;
  page.on('response', r => {
    if(countModels && new URL(r.url()).pathname.endsWith('.glb'))glbs.push(new URL(r.url()).pathname.split('/').pop());
  });
  page.on('request', request => {
    if (/district-\d+|landform-\d+|park-\d+|earthwork-\d+|grand-canyon-3dep|el-capitan-3dep|blocks-\d+\.json|arcgisonline|terrarium|tiles\.maps\.eox/.test(request.url())) requests++;
  });
  const loaded = () => page.waitForFunction(() => window.terrainTest?.loaded());
  const warm = async (id,model) => {
    await page.evaluate(args => terrainTest.prepare(...args), [id,model]);
    await page.waitForFunction(args => terrainTest.ready(...args), [id,model], { timeout: 16000 });
  };
  const visit = async (id,model) => {
    const elevated = await page.evaluate(([id,model]) => terrainTest.load(id,model), [id,model]);
    await loaded();
    return { elevated, surface: await page.evaluate(() => terrainTest.snapshot()) };
  };
  await page.goto(root + '?site=373', { waitUntil: 'commit' });
  await loaded();
  await page.evaluate(() => terrainTest.stop());
  if (process.env.PEAKS) {
    for(const id of process.env.PEAKS.split(',')){
      await warm(id);
      const before=requests;
      const result=await visit(id);
      assert.ok(result.elevated && result.surface.regional && result.surface.focus>=18);
      assert.equal(requests,before,'New imagery at handoff '+id);
      assert.deepEqual(result.surface,(await visit(id)).surface);
      console.log(id,'matched direct approach');
    }
    assert.deepEqual(errors,[]);
    return;
  }
  if (process.env.YOSEMITE || process.env.RIM) {
    for(const rim of (process.env.RIM || '308').split(',')){
      const [id,detail] = rim==='cliff'?['27']:rim.split('@');
      const model = rim==='cliff'?'mesa-verde-cliff-palace-usgs-terrain-1m.glb':detail;
      countModels=true;
      glbs.length=0;
      await page.evaluate(([id,model])=>terrainTest.prepare(id,model),[id,model]);
      await page.waitForFunction(([id,model])=>terrainTest.ready(id,model),[id,model],{timeout:22000});
      const before = requests;
      const result = await visit(id,model);
      if(model)assert.equal(await page.locator("#models").inputValue(),model);
      assert.ok(result.elevated && result.surface.regional && result.surface.segments===1024);
      assert.equal(requests,before,'Extra downloads at '+rim);
      assert.deepEqual(result.surface,(await visit(id,model)).surface);
      assert.deepEqual(errors,[]);
      console.log(rim,result.surface.hash,JSON.stringify(glbs));
      if (!process.env.BASELINE) assert.deepEqual(glbs,[]);
    }
    return;
  }
  if (process.env.GRIDS) {
    for(const id of process.env.GRIDS.split(',')){
      await warm(id);
      const before=requests;
      const visitResult=await visit(id);
      assert.ok(visitResult.elevated && visitResult.surface.regional,'Missing local elevation '+id);
      assert.equal(requests,before,'Map requests at handoff '+id);
      assert.deepEqual(visitResult.surface,(await visit(id)).surface);
      console.log(id,visitResult.surface.source,'exact geometry match');
    }
    assert.deepEqual(errors,[]);
    return;
  }
  if (process.env.DISTRICTS) {
    for (const entry of process.env.DISTRICTS.split(',')) {
      const [id,model]=entry.split('@');
      await page.evaluate(()=>{window.warmed=null;window.reused=false});
      await warm(id,model);
      assert.ok(await page.evaluate(()=>window.warmed && !window.warmed.parent), 'No prepared district '+id);
      const before = requests;
      const result = await visit(id,model);
      if(model)assert.equal(await page.locator("#models").inputValue(),model);
      assert.ok(await page.evaluate(()=>window.reused), 'Rebuilt district '+id);
      assert.equal(requests,before,'Extra downloads '+id);
      const direct = await visit(id,model);
      assert.deepEqual(result.surface,direct.surface);
      console.log(entry,result.surface.blocks,'reused, exact geometry match');
    }
    await warm('95');
    await page.evaluate(()=>{window.released=0;for (const mesh of window.warmed.children) mesh.geometry.addEventListener('dispose',()=>window.released++)});
    await warm('97');
    assert.equal(await page.evaluate(()=>window.released),2);
    assert.deepEqual(errors,[]);
    console.log('Discarded superseded district');
    return;
  }
  if (process.env.STRESS_TERRAIN) {
    // Pace the page like a slow renderer, without changing its terrain code.
    await page.evaluate(() => {
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = callback => setTimeout(() => raf(callback), 120);
    });
    const assertPrepared = async id => {
      await page.evaluate(()=>{window.maxSlice=0;});
      const start = Date.now();
      await warm(id);
      const ms = Date.now() - start;
      const before = requests;
      const result = await visit(id);
      const normalMatch = await page.evaluate(() => terrainTest.normalMatch());
      assert.ok(normalMatch, 'Terrain normals differ from Three.js');
      console.log(id, {ms, maxSlice:await page.evaluate(()=>window.maxSlice), prepared:result.elevated, regional:result.surface.regional, extraRequests:requests-before});
      assert.ok(result.elevated && result.surface.regional, 'Missing prepared local heights at '+id);
      assert.equal(requests, before, 'Map requests at handoff');
      assert.deepEqual(result.surface, (await visit(id)).surface);
    };
    await assertPrepared('492');
    let attempts = 0;
    await page.route('**/surfaces/spruce-3dep.f32', route => ++attempts === 1 ? route.abort() : route.continue());
    await assertPrepared('27');
    assert.equal(attempts,3, 'One failed attempt, one successful preload and one direct comparison');
    for (const id of ['174','800','755','403']) {
      await visit(id);
      const segments = await page.evaluate(()=>terrainTest.snapshot().segments);
      assert.ok(await page.evaluate(()=>terrainTest.normalMatch()), 'Topology or normals differ at '+id);
      console.log(id, segments, 'segments matched Three.js');
    }
    assert.deepEqual(errors,[]);
    return;
  }
  // Fail the initial close-up probe without breaking the underlying regional mosaic.
  const probe = /arcgisonline.*MapServer\/tile\/20\//;
  let blocked = 0;
  await page.route(probe, route => { blocked++; return route.abort(); });
  await warm('403');
  await page.unroute(probe);
  assert.ok(blocked > 0, 'Expected a high-resolution probe at Kilimanjaro');
  const restored = await visit('403');
  assert.ok(restored.surface.focus >= 18, 'Missing Kilimanjaro close-up after failed preload');
  console.log('Kilimanjaro recovered at level', restored.surface.focus);
  const samples = new Map();
  for (const id of ['1100','1000','1','820','1386','740','629','877','577','487','500','863','309','204','1202','1270','460','285','742','1308','810','809','493','978','902','865','174', '395', '829', '91', '38', '915', '39', '593', '1388', '492', '27', '373', '393', '426', '308', '353']) {
    await warm(id);
    const before = requests;
    const buffered = await visit(id);
    const counts = {'353':4,'500':171,'863':269,'309':438,'204':248,'1202':319,'1270':376,'460':343,'285':318,'742':304,'1308':344,'174':315,'395':84,'810':358,'809':230,'493':345,'978':630,'902':370,'865':307};
    assert.deepEqual(buffered.surface.blocks,counts[id] ? [counts[id]] : [], 'Missing or stale neighbourhood at '+id);
    assert.ok(buffered.elevated, 'Missing prepared heights at ' + id);
    assert.equal(requests, before, 'Unexpected map download during handoff at ' + id);
    if (id === '353') {
      assert.ok(buffered.surface.approach, 'Missing Aztec Ruins approach imagery');
      assert.ok(buffered.surface.baseWidth > 1000, 'Base imagery did not reach the expected resolution');
    }
    const direct = await visit(id);
    assert.deepEqual(buffered.surface, direct.surface);
    samples.set(id, direct.surface);
    console.log(id, 'prepared and direct surfaces match');
  }

  // Interrupt an unfinished projection, then visit a different site from the buffered one.
  await page.evaluate(() => terrainTest.prepare('915'));
  await page.waitForTimeout(60);
  await warm('39');
  assert.deepEqual((await visit('915')).surface, samples.get('915'));
  const tiles = /arcgisonline.*MapServer/;
  let failures = 0;
  await page.route(tiles, route => { failures++; return route.abort(); });
  await warm('115');
  await page.unroute(tiles);
  assert.ok(failures > 0);
  const recovered = await visit('115');
  assert.deepEqual(recovered.surface, (await visit('115')).surface);
  assert.deepEqual(errors, []);
  console.log('Reroute and failed prefetch recovered');
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
  try { await check(browser); } finally { await Promise.race([browser.close(),new Promise(resolve=>browser.once('disconnected',resolve))]); }
})().then(() => process.exit(process.exitCode ?? 0)).catch(error => { console.error(error.message.slice(0, 220)); process.exitCode = 1; });
