// Run against the served Pages tree, or pass a local tour URL as the first argument.
import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const url=process.argv[2]||'https://castaliainstitute.github.io/isla-nublar/tour/?view=fast1';
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage({viewport:{width:1366,height:768}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
  await page.goto(url,{waitUntil:'domcontentloaded'});
  const hud=page.locator('#realityHud');
  await hud.waitFor({timeout:60000});
  const control=page.locator('[aria-controls="control-panel"]');
  const expectPhase=async text=>{
    await page.waitForFunction(t=>document.querySelector('#realityHud').innerText.toLowerCase().includes(t),text,{timeout:15000});
    assert.doesNotMatch(await hud.textContent(),/NaN|undefined/);
    console.log(text);
  };
  const close=async()=>{await page.keyboard.press('Escape');await page.waitForTimeout(300)};
  await expectPhase('guided flight');
  await control.click();
  await page.click('#realityTop');
  await page.click('#realityGuide');
  await close();
  await expectPhase('overhead');
  assert.equal(await hud.getAttribute('data-path'),'on');
  await control.click();
  await page.click('#realityCenter');
  await page.click('#hudToggle');
  await close();
  assert.ok(await hud.isHidden());
  await control.click();
  await page.click('#hudToggle');
  await close();
  await page.keyboard.down('w');
  await expectPhase('manual flight');
  await page.keyboard.up('w');
  for(const [id,phase] of [['-1','brachiosaurus'],['116','dive']]){
    await page.click('[aria-controls="warp-panel"]');
    await page.selectOption('#chapter',id);
    await page.click('#warp-go');
    await expectPhase(phase);
  }
  await page.setViewportSize({width:390,height:844});
  await page.click('[aria-controls="navigation-screen"]');
  await page.frameLocator('#navigation-map').locator('.pin').first().waitFor();
  await close();
  const box=await hud.boundingBox();
  assert.ok(box.x>=0&&box.x+box.width<=390);
  assert.deepEqual(errors,[]);
  console.log('Mobile map and HUD passed');
}finally{await browser.close()}
