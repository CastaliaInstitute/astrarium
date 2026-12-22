#!/usr/bin/env node
// Disable casting on each mesh in turn and report how much of the shadow
// diff against the unlit render disappears. Identifies a stray shadow caster.
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright', { paths: ['/Users/danielmcshan/GitHub'] }));

const ROOT = import.meta.dirname ? path.resolve(import.meta.dirname, '..') : path.resolve(process.cwd());
const ART = path.join(ROOT, 'artifacts/ritz-carlton-grand-cayman');

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const file = url.pathname === '/' ? '/index.html' : url.pathname;
  const base = file.startsWith('/vendor/') ? path.join(ROOT, 'parent-pwa') : ART;
  fs.readFile(path.join(base, file)).then((data) => {
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg' };
    res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  }).catch(() => { res.writeHead(404); res.end(); });
});
await new Promise(r => server.listen(0, r));
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await page.goto(`http://127.0.0.1:${server.address().port}/index.html?probe=1`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__sceneReady === true, null, { timeout: 120000 });

const render = () => page.evaluate(() => {
  const s = window.__scene;
  s.camera.position.set(-60, 300, -40);
  s.camera.lookAt(0, 10, 0);
  s.renderer.render(s.scene, s.camera);
  return s.renderer.domElement.toDataURL('image/png');
});
const shadowed = Buffer.from((await render()).split(',')[1], 'base64');
const noShadowData = await page.evaluate(() => {
  const s = window.__scene;
  s.sun.castShadow = false;
  s.renderer.render(s.scene, s.camera);
  const d = s.renderer.domElement.toDataURL('image/png');
  s.sun.castShadow = true;
  return d;
});
const clean = Buffer.from(noShadowData.split(',')[1], 'base64');

const names = await page.evaluate(() => {
  const out = [];
  window.__scene.model.traverse((n) => { if (n.isMesh) out.push(n.name); });
  return out;
});
for (const name of names) {
  const data = await page.evaluate((name) => {
    const s = window.__scene;
    const mesh = s.model.getObjectByName(name);
    mesh.castShadow = false;
    s.renderer.render(s.scene, s.camera);
    const d = s.renderer.domElement.toDataURL('image/png');
    mesh.castShadow = true;
    return d;
  }, name);
  const frame = Buffer.from(data.split(',')[1], 'base64');
  const size = Math.min(frame.length, clean.length, shadowed.length);
  const closeToClean = Buffer.compare(frame.subarray(0, size), clean.subarray(0, size)) === 0;
  console.log(name.padEnd(40), 'bytes', frame.length, closeToClean ? '== noshadow' : 'still shadowed');
  await fs.writeFile(path.join(ART, 'probe', `bisect-${name.replace(/[^a-z0-9]+/gi, '-')}.png`), frame);
}
await browser.close();
server.close();
