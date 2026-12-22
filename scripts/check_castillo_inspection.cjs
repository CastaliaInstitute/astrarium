// Smoke-test the published flight and capture the actual 3D approach after Street View.
const {chromium} = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const site=process.argv[2] || '483'
const model=({'483':'castillo','958':'baku','492':'taos','27':'mesa','755':'porto','233':'qutb','524':'sanchi','1398':'qabus','1113':'chengqi','880':'foxiang','1334':'leifeng'})[site]
assert.ok(model)
const dir = 'artifacts/'+(site==='483'?'chichen':model)
const file = site==='27'?'mesa-spruce-hd.glb':site==='492'?'taos-hlauuma.glb':model+'-'+site+'.glb'
const option = site==='27'?'mesa-verde-spruce-tree-house-masonry-oh3d.glb':site==='492'?'taos-pueblo-north-house-oh3d.glb':file
fs.mkdirSync(dir,{recursive:true})
async function inspect(browser, name, width, height) {
  const page = await browser.newPage({viewport:{width,height}})
  const errors = []
  page.on('pageerror', e=>errors.push(e.name))
  try {
    const glb = page.waitForResponse(r=>r.url().endsWith('/'+file) && r.ok(),{timeout:155000})
    const pano = page.waitForResponse(r=>r.url().includes('maps/embed/v1/streetview') && r.ok(),{timeout:155000})
    await page.goto('https://astrarium.castalia.institute/unesco/?site='+site,{waitUntil:'commit'})
    await Promise.all([glb,pano])
    assert.equal(await page.locator('#models').inputValue(),option)
    await page.locator('#street-panel').waitFor({state:'visible'})
    assert.match(await page.locator('#coverage').textContent(),['233','1398','524','1113','880','1334'].includes(site)?/estimat|approximate/:site==='755'?/172 m iron arch/:site==='27'?/ledge, upper rock infill/:site==='492'?/Hlauuma/:site==='958'?/29.5 m/:/nine terraces/)
    if (['233','524','1398','1113','880','1334'].includes(site)) {
      await page.waitForTimeout(6000)
      await page.screenshot({path:dir+'/'+model+'-'+name+'-panorama.jpg',quality:88})
    }
    await page.locator('#street-close').click()
    await page.locator('#street-panel').waitFor({state:'hidden'})
    await page.waitForTimeout(4100)
    for(let i=0;i<(['27','755','233','524','1398','1113','880','1334'].includes(site)?5:3);i++){
      await page.waitForTimeout(i===0?550:2200)
      await page.screenshot({path:dir+'/'+model+'-'+name+'-'+i+'.jpg',quality:92})
    }
    assert.deepEqual(errors,[])
    console.log(name,'loaded model, panorama and returned to inspection')
  } finally {await page.close()}
}
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
  try {
    await inspect(browser,'desktop',1100,690)
    await inspect(browser,'mobile',390,760)
  } finally {await browser.close()}
})().then(()=>process.exit(0)).catch(e=>{console.error(e.name,e.message.split('\n')[0].split('?')[0]);process.exitCode=1})
