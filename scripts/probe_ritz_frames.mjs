#!/usr/bin/env node
// Render single frames of the Ritz-Carlton fly-through for visual checks.
// Usage: node scripts/probe_ritz_frames.mjs 0.1 0.35 0.6 [width height]
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright', { paths: ['/Users/danielmcshan/GitHub'] }));

const ROOT = import.meta.dirname ? path.resolve(import.meta.dirname, '..') : path.resolve(process.cwd());
const ART = path.join(ROOT, 'artifacts/ritz-carlton-grand-cayman');
const times = process.argv.slice(2).filter(a => !a.startsWith('--')).map(Number);
const width = 1280, height = 720;

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  let file = url.pathname === '/' ? '/index.html' : url.pathname;
  const base = file.startsWith('/vendor/') ? path.join(ROOT, 'parent-pwa') : ART;
  file = file.replace(/^\/vendor\//, '/vendor/');
  const full = path.join(base, file);
  fs.readFile(full).then((data) => {
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.png': 'image/png' };
    res.writeHead(200, { 'content-type': types[path.extname(full)] || 'application/octet-stream' });
    res.end(data);
  }).catch(() => { res.writeHead(404); res.end('missing'); });
});
await new Promise(r => server.listen(0, r));
const port = server.address().port;

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
page.on('console', m => console.log('[page]', m.text()));
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto(`http://127.0.0.1:${port}/index.html?probe=1`, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__sceneReady === true, null, { timeout: 120000 });
if (process.argv.includes('--noshadow')) {
  await page.evaluate(() => { window.__scene.sun.castShadow = false; });
}
if (process.argv.includes('--noterraincast')) {
  await page.evaluate(() => {
    window.__scene.model.traverse((n) => {
      if (n.isMesh && /draped ground|Caribbean Sea/i.test(n.name)) n.castShadow = false;
    });
  });
}
const tag = ['--noshadow', '--flatshadows', '--noterraincast'].filter(f => process.argv.includes(f)).join('').replace(/^-+|--+$/g, '') || 'shadowed';
await fs.mkdir(path.join(ART, 'probe'), { recursive: true });
for (const t of times) {
  const data = await page.evaluate(async (t) => {
    const s = window.__scene;
    s.update(t, t * 42);
    s.renderer.render(s.scene, s.camera);
    return s.renderer.domElement.toDataURL('image/png');
  }, t);
  await fs.writeFile(path.join(ART, 'probe', `probe-${tag}-${String(t).replace('.', '-')}.png`), Buffer.from(data.split(',')[1], 'base64'));
  console.log('frame', tag, t, 'written');
}
await browser.close();
server.close();
