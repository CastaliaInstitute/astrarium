// Run against scripts/flito.sh. Input is a transparent PNG of one object.
const {chromium}=require('playwright');
const fs=require('node:fs');
const [source,target]=process.argv.slice(2);
if (!source || !target || fs.existsSync(target)) throw Error('Provide an input PNG and a new output GLB path');
(async()=>{
  const browser=await chromium.launch();
  try {
    const page=await browser.newPage();
    await page.route('**/astrarium/asset.html',r=>r.fulfill({contentType:'text/html',body:'<input type=file>'}));
    await page.goto('http://127.0.0.1:18765/astrarium/asset.html');
    await page.setInputFiles('input',source);
    page.on('console',m=>console.log(m.text()));
    const download=page.waitForEvent('download',{timeout:0});
    await page.evaluate(async()=>{
      const {generate}=await import('./flito.js');
      const blob=await generate(document.querySelector('input').files[0],false,console.log);
      const a=document.createElement('a');
      a.href=URL.createObjectURL(blob);
      a.download='object.glb';
      a.click();
    });
    await (await download).saveAs(target);
  } finally {await browser.close()}
})();
