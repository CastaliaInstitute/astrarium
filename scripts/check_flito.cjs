// Offline browser check with recorded API shapes and an existing Astrarium mesh.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '../parent-pwa');

(async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const live = process.argv.includes('--live');
    if (live) {
      page.setDefaultTimeout(600000);
      await page.route('**/astrarium/check.html', route => route.fulfill({contentType:'text/html', body:'<body></body>'}));
    } else await page.route('**/*', route => {
      const key = new URL(route.request().url()).pathname;
      const send = event => route.fulfill({body: 'data: '+JSON.stringify({type:'complete', ...event})+'\n\n'});
      switch (key) {
        case '/astrarium/check.html': return route.fulfill({contentType:'text/html', body:'<body></body>'});
        case '/models': return route.fulfill({json:{models:[{model_id:'a',default_sampling_steps:1,
          default_inference_mode:'meanflow',default_cfg_scale:1,default_ode_sampling_method:'euler'}]}});
        case '/preprocess': return route.fulfill({json:{preprocess_id:'photo'}});
        case '/generate-stream': return send({result_id:'object'});
        case '/decode-sdf-mesh-stream': return send({glb_url:'./assets/object.glb'});
        case '/assets/object.glb': return route.fulfill({path:path.join(root,'heritage/qin/warrior.glb')});
        default: return route.fulfill({path:path.join(root,key.replace('/astrarium/', ''))});
      }
    });
    await page.goto('http://127.0.0.1:18765/astrarium/check.html');
    await page.evaluate(async () => {
      const {mountFlito} = await import('./flito.js');
      const {Scene, PerspectiveCamera} = await import('./vendor/three.module.js');
      window.scene = new Scene();
      mountFlito(scene, new PerspectiveCamera(), () => 3, () => true);
    });
    await page.setInputFiles('input[type=file]', path.join(root,'earth.png'));
    await page.locator('input[type=checkbox]').uncheck();
    await page.getByText('Generate',{exact:true}).click();
    await page.waitForFunction(() => !document.querySelector('button').disabled);
    assert.match(await page.getByRole('status').innerText(), /Ready/);
    await page.getByText('Place ahead',{exact:true}).click();
    assert.deepEqual(await page.evaluate(() => scene.children[0].position.toArray()),[0,3,-5]);
    await page.getByText('Remove',{exact:true}).click();
    assert.equal(await page.evaluate(() => scene.children.length),0);
    console.log('FLiTo browser flow passed');
  } finally {
    await browser.close();
  }
})();
