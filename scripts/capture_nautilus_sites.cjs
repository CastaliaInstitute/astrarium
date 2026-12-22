const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require(require.resolve('playwright', { paths: [process.cwd()] }));
const base = 'https://astrarium.castalia.institute/unesco/';
const out = path.resolve('artifacts/nautilus-heritage/site-screenshots');
const live = process.argv.includes('--live');
const retryTerrain = process.argv.includes('--retry-terrain');
const shim = `
async function waitForCaptureTerrain() {
  const deadline = performance.now() + 14000;
  while ((earth.ground.userData.imagery !== 'esri' || !earth.ground.userData.hasElevation) &&
    performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 120));
}
window.captureHeritageStop = async (id) => {
  while (!catalog) await new Promise(resolve => setTimeout(resolve, 30));
  stopMotion();
  await selectStop(id, undefined, false);
  if (asset) {
    Object.assign(motion, asset.userData.caveCeiling ? { azimuth: .42, elevation: -.58, distance: 1.4 } :
      { azimuth: .53, elevation: asset.userData.bareSurvey ? .64 : .42, distance: 3.1 });
    if (anchor && !asset.userData.caveCeiling && !asset.userData.specimen) await waitForCaptureTerrain();
    needsRender = true;
    render(performance.now());
  } else if (anchor) {
    earth.placeSurface(245,0,null,true);
    await waitForCaptureTerrain();
    if (!$('local-imagery').hidden || earth.ground.userData.hasElevation) {
      Object.assign(motion, {azimuth: .55, elevation: .82, distance: 5.9});
      target.set(0,0,0);
      viewingEarth=false;
      holdUntil=performance.now()+6500;
      needsRender = true;
      render(performance.now());
    } else earth.draw(renderer, camera.aspect, .58, .00045);
  }
  const imagerySource = earth.ground.userData.imagery || null;
  return { model: asset ? $('models').value : null, localImagery: Boolean(imagerySource), terrainElevation: Boolean(earth.ground.userData.hasElevation), imagerySource, anchor: Boolean(anchor) };
};
`;
async function main() {
  await fs.mkdir(out, {recursive:true});
  const tour = JSON.parse(await fs.readFile('artifacts/nautilus-heritage/route.json','utf8')).sites;
  const modelManifest = await (await fetch(base+'nautilus/inspect/models.json')).json();
  const catalog = await (await fetch(base+'catalog.json')).json();
  const hasModel = new Set(catalog.filter(site=>site.models.some(m=>!m.specimen && modelManifest[m.filename])).map(site=>String(site.id)));
  const queues = [tour.filter(s=>hasModel.has(String(s.id))),tour.filter(s=>!hasModel.has(String(s.id)))];
  const browser = await chromium.launch({ args:['--enable-unsafe-swiftshader','--use-angle=swiftshader'] });
  async function openPage() {
    const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});
    if (!live) {
      await page.route(url=>url.origin===new URL(base).origin && url.pathname==='/unesco/',
        route=>route.fulfill({path:'artifacts/nautilus-heritage/simulator.html',contentType:'text/html'}));
    }
    await page.route(base+'nautilus/inspect/*.js*',async route=>{
      const leaf=new URL(route.request().url()).pathname.split('/').at(-1);
      if (live && leaf !== 'inspect.js') return route.continue();
      if (!['inspect.js','earth-approach.js','earth-elevation.js','earth-imagery.js','navigation-map.js'].includes(leaf)) return route.continue();
      const source=live ? await (await route.fetch()).text() :
        await fs.readFile('artifacts/nautilus-heritage/inspect/'+leaf,'utf8');
      await route.fulfill({contentType:'text/javascript',body:source+(leaf==='inspect.js'?shim:'')});
    });
    try {
      await page.goto(base+'?site=1575',{waitUntil:'domcontentloaded',timeout:45000});
      await page.waitForFunction(()=>typeof window.captureHeritageStop==='function',null,{timeout:45000});
      return page;
    } catch (error) {
      await page.close().catch(()=>{});
      throw error;
    }
  }
  async function createPage() {
    for (let attempt=0; attempt<4; attempt++) {
      try { return await openPage(); }
      catch (error) {
        if (attempt === 3) throw error;
        await new Promise(resolve=>setTimeout(resolve,1200*(attempt+1)));
      }
    }
  }
  async function worker(queue) {
    let page=await createPage();
    while(queue.length) {
      const site=queue.shift();
      const id=String(site.id);
      const slug=site.name.normalize('NFKD').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,92).toLowerCase();
      const metadata=path.join(out,id+'.json');
      const previous=await fs.readFile(metadata,'utf8').then(JSON.parse, error=>{
        if(error.code!=='ENOENT') throw error;
        return null;
      });
      const filename=previous?.file || id+'-'+(slug||'site')+'.jpg';
      const jpg=path.join(out,filename);
      const existing=previous && await fs.stat(jpg).then(()=>true,()=>false);
      if (existing && (!retryTerrain || (previous.localImagery && previous.terrainElevation))) continue;
      let success=false;
      for(let attempt=0;attempt<3&&!success;attempt++) {
        try {
          let timeout;
          const result=await Promise.race([
            page.evaluate(id=>window.captureHeritageStop(id),id),
            new Promise((_,reject)=>{timeout=setTimeout(()=>reject(new Error('Capture timed out')),40000);}),
          ]).finally(()=>clearTimeout(timeout));
          if(!result.anchor || (attempt<2&&hasModel.has(id)&&!result.model)) throw new Error('Expected scene did not load');
          if(existing && (result.model !== previous.model || !result.terrainElevation || result.imagerySource!=='esri')) {
            console.log(id, 'Kept previous capture',site.name);
            success=true;
            continue;
          }
          await page.screenshot({path:jpg,type:'jpeg',quality:88,timeout:28000});
          await fs.writeFile(metadata,JSON.stringify({...previous,id,name:site.name,file:filename,...result})+'\n');
          success=true;
          console.log(id, result.model?'model':result.localImagery?'local imagery':'globe imagery',site.name);
        } catch(error) {
          console.error(id,attempt+1,error.message);
          await page.close().catch(()=>{});
          page=await createPage();
        }
      }
      if(!success)await fs.appendFile(path.join(out,'failures.log'),id+' '+site.name+'\n');
    }
    await page.close();
  }
  try {
    await Promise.all([worker(queues[0]),worker(queues[0]),worker(queues[1]),worker(queues[1])]);
    const names=(await fs.readdir(out)).filter(name=>/^\d+\.json$/.test(name));
    const records=await Promise.all(names.map(name=>fs.readFile(path.join(out,name),'utf8').then(JSON.parse)));
    const byId=new Map(records.map(record=>[record.id,record]));
    const ordered=tour.map(site=>byId.get(String(site.id))).filter(Boolean);
    await fs.writeFile(path.join(out,'index.json'),JSON.stringify(ordered,null,2)+'\n');
    console.log('Verified records',ordered.length,'expected',tour.length);
    if(ordered.length!==tour.length)process.exitCode=1;
  } finally {await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1;});
