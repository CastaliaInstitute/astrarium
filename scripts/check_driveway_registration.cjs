// Offline check of the rendered Monument mesh against roads in the 4096px aerial.
const {chromium}=require('playwright');
const path=require('node:path');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try {
    const page=await browser.newPage();
    await page.route('https://terrain.test/**',request=>{
      const file=new URL(request.request().url()).pathname;
      return file==='/'?request.fulfill({contentType:'text/html',body:'<!doctype html>'}):
        request.fulfill({path:path.join(__dirname,'../parent-pwa',file)});
    });
    await page.goto('https://terrain.test/');
    for(const compact of [true,false]){
      const result=await page.evaluate(async compact=>{
        const {loadLandingTerrain,monumentDriveway:site}=await import('./saucer-terrain.js');
        const data=await loadLandingTerrain(site,undefined,site.terrain,compact);
        function pixel(mesh,axis,metres){
          const {position,uv}=mesh.geometry.attributes;
          const step=axis==='z'?mesh.geometry.parameters.widthSegments+1:1;
          const coord=i=>axis==='z'?position.getZ(i):position.getX(i);
          const sample=i=>axis==='z'?uv.getY(i):uv.getX(i);
          for(let i=step;i<position.count;i+=step)if(coord(i)>=metres){
            const fraction=(metres-coord(i-step))/(coord(i)-coord(i-step));
            return 4096*(sample(i-step)+(sample(i)-sample(i-step))*fraction);
          }
          throw Error('Control outside mesh');
        }
        const mesh=data.group.children[0];
        const pixels=[pixel(mesh,'z',-633.6),pixel(mesh,'z',-57.06),pixel(data.apron,'z',-57.06),
          pixel(mesh,'x',99),pixel(mesh,'x',-266)];
        data.dispose();
        return pixels;
      },compact);
      const expected=[1058,1974,1974,2259,1512];
      result.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<5,JSON.stringify(result)));
      assert.ok(Math.abs(result[1]-result[2])<.01);
      console.log(compact?'Mobile':'Desktop',result.map(Math.round));
    }
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
