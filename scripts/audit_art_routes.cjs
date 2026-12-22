// Serve parent-pwa on localhost, then run with Playwright on NODE_PATH.
// node scripts/audit_art_routes.cjs http://127.0.0.1:18533/ results [ids...]
const {chromium}=require('playwright')
const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const [origin,out,...ids]=process.argv.slice(2)
const viewport={width:Number(process.env.WIDTH||960),height:Number(process.env.HEIGHT||540)}
const entry=new URL('saucer-world.html',origin)
assert(['127.0.0.1','localhost'].includes(entry.hostname))
fs.mkdirSync(out,{recursive:true})

// Exercise all 720 updates. Keep the actual Reality View renderer and
// instrument the art step only, skipping GPU submissions between samples.
function instrument(body){
  const begin='step(dt){',draw='renderer.render(scene,camera);'
  assert(body.includes(begin)&&body.includes(draw))
  return body.replace(begin,begin+`
    if(!current||!window.auditSteps)return;
    dt=1/30;
    while(window.auditSteps-->0){
  `).replace(draw,`
    const log=window.auditLog;
    const position=vehicle.ship.position;
    const clip=position.clone().project(camera);
    const up=camera.up.clone().set(0,1,0).applyQuaternion(camera.quaternion);
    const values=[...position,...camera.position,...camera.quaternion,...clip,up.y];
    if(!values.every(Number.isFinite))throw Error('Nonfinite pose');
    if(log.last)log.travel+=position.distanceTo(log.last);
    log.last=position.clone();
    log.steps++;
    log.minUp=Math.min(log.minUp,up.y);
    log.maxX=Math.max(log.maxX,Math.abs(clip.x));
    log.minY=Math.min(log.minY,clip.y);
    log.maxY=Math.max(log.maxY,clip.y);
    if(!vehicle.ship.visible||Math.max(...clip.toArray().map(Math.abs))>1)log.outside++;
    if(window.auditSteps===0)renderer.render(scene,camera);
    }
  `)
}
async function run(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']})
  try{
    const catalogue=await browser.newPage()
    await catalogue.goto(new URL('landscapes/works.js',entry).href)
    const works=await catalogue.evaluate(async()=>{
      const {default:items}=await import('/landscapes/works.js')
      const {artKey}=await import('/mission-links.js?v=1')
      return items.map(({properties:p})=>({id:p.image.match(/(\d+)\.jpg/)[1],title:p.title,key:artKey(p)}))
    })
    await catalogue.close()
    assert(works.length&&ids.every(i=>works.some(w=>w.id===i)))
    for(const work of works){
      if(ids.length&&!ids.includes(work.id))continue
      const page=await browser.newPage({viewport,serviceWorkers:'block'})
      const errors=[]
      page.on('pageerror',e=>errors.push(e.message))
      page.on('console',m=>{if(/shader error|invalid_operation|uncaught/i.test(m.text()))errors.push(m.text())})
      try{
        await page.route('**/painting-flight.js*',async route=>{
          const response=await route.fetch()
          await route.fulfill({response,body:instrument(await response.text())})
        })
        entry.searchParams.set('mission',work.key)
        await page.goto(entry.href,{waitUntil:'domcontentloaded'})
        await page.waitForFunction(()=>document.querySelector('#world').artFlight)
        await page.evaluate(()=>{window.auditLog={steps:0,travel:0,minUp:1,maxX:0,minY:1,maxY:-1,outside:0}})
        for(const t of [2,20,50,80,100]){
          await page.evaluate(t=>{window.auditSteps=Math.round(t*7.2)-window.auditLog.steps},t)
          await page.waitForFunction(()=>window.auditSteps<0)
          const progress=await page.evaluate(()=>document.querySelector('#world').artFlight.progress)
          assert(Math.abs(progress-t/100)<.003)
          await page.screenshot({path:path.join(out,work.id+'-'+t+'.jpg'),quality:94})
        }
        const stats=await page.evaluate(()=>window.auditLog)
        delete stats.last
        console.log(JSON.stringify({...work,...stats,errors}))
        if(errors.length||stats.steps!==720||stats.travel<.1||stats.minUp<=0||stats.outside)process.exitCode=1
      }catch(e){console.error(work.id,e.message,errors);process.exitCode=1}
      finally{await page.close()}
    }
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
