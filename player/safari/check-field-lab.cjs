// Run after the projector build. Keep the WebView offline and mock only its GL bridge.
const {chromium}=require('playwright');
const path=require('node:path');
const assert=require('node:assert/strict');
const root=path.join(__dirname,'build/tour');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1920,height:1080}});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await page.route('**/*',r=>{
   const url=new URL(r.request().url());
   const file=url.pathname.endsWith('/tour/')?'index.html':path.basename(url.pathname);
   if(!['index.html','tour.css','tour.js','tour-fossils.json'].includes(file))return r.abort();
   return r.fulfill({path:path.join(root,file)});
  });
  await page.addInitScript(()=>{window.NautilusGL={submit(){},submitParts(){},submitScene(){},prefetch(){}}});
  await page.goto('https://castaliainstitute.github.io/isla-nublar/tour/');
  const science=page.locator('[aria-controls="science-panel"]');
  await science.waitFor({timeout:45000});
  const key=k=>page.keyboard.press(k);
  const focus=()=>page.evaluate(()=>document.activeElement.id);
  for(const width of [1920,1280,960]){
   await page.setViewportSize({width,height:width*9/16});
   await page.locator('#field-note').waitFor();
   await science.click();
   assert.ok(await page.locator('#field-note').isHidden());
   await page.waitForTimeout(320);
   assert.equal(await focus(),'start-lab');
   await key('Enter');
   for(const [i,correct] of [0,1,0].entries()){
    const answer=page.locator('#lab-options button');
    assert.equal(await answer.count(),2);
    if(correct===0)await key('ArrowDown');
    await key('Enter');
    assert.ok(await page.locator('#lab-feedback').innerText());
    assert.ok(await page.locator('#lab-next').isHidden());
    await key('Enter');
    assert.equal(await focus(),'lab-next');
    const overflow=await page.locator('#science-panel').evaluate(p=>p.scrollWidth-p.clientWidth);
    assert.ok(overflow<2);
    await key('Enter');
   }
   assert.equal(await focus(),'lab-exit');
   await key('Enter');
   await page.waitForTimeout(300);
   assert.equal(await page.locator('#mode').textContent(),'Guided flight');
   assert.ok(await page.locator('#field-lab').isHidden());
   await page.locator('#field-note').waitFor();
   console.log(width,'passed');
  }
  const control=page.locator('[aria-controls="control-panel"]');
  for(const on of [false,true]){
   await control.click();
   await page.click('#notes-toggle');
   assert.equal(await page.getAttribute('#notes-toggle','aria-pressed'),String(on));
   await key('Escape');
   await page.waitForTimeout(750);
   assert.equal(await page.locator('#field-note').isVisible(),on);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
