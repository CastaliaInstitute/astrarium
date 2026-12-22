#!/usr/bin/env node
// Render the guided fly-through of the Ritz-Carlton, Grand Cayman study model
// and encode it with ffmpeg.
// Usage: node scripts/render_ritz_flythrough.cjs [--width 1920] [--height 1080]
//        [--fps 30] [--seconds 42] [--frames-dir DIR] [--keep-frames]
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(require.resolve('playwright', { paths: ['/Users/danielmcshan/GitHub'] }));

const ROOT = import.meta.dirname ? path.resolve(import.meta.dirname, '..') : path.resolve(process.cwd());
const ART = path.join(ROOT, 'artifacts/ritz-carlton-grand-cayman');

const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 ? Number(args[i + 1]) : fallback;
};
const width = flag('--width', 1920);
const height = flag('--height', 1080);
const fps = flag('--fps', 30);
const seconds = flag('--seconds', 42);
const output = path.join(ART, 'flythrough.mp4');

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const file = url.pathname === '/' ? '/index.html' : url.pathname;
  const base = file.startsWith('/vendor/') ? path.join(ROOT, 'parent-pwa') : ART;
  fs.readFile(path.join(base, file)).then((data) => {
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg' };
    res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  }).catch(() => { res.writeHead(404); res.end('missing'); });
});
await new Promise(r => server.listen(0, r));

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/index.html?probe=1`, { waitUntil: 'load', timeout: 60000 });
await page.waitForFunction(() => window.__sceneReady === true, null, { timeout: 120000 });
const total = Math.round(fps * seconds);
console.log(`rendering ${total} frames at ${width}x${height} ${fps} fps`);
// Stream JPEG frames straight into ffmpeg so no intermediate frame files
// are written; the checkout disk has been tight.
const ffmpeg = require('node:child_process').spawn('ffmpeg', [
  '-hide_banner', '-loglevel', 'error', '-y',
  '-f', 'image2pipe', '-framerate', String(fps), '-i', 'pipe:0',
  '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p',
  '-movflags', '+faststart', output,
], { stdio: ['pipe', 'inherit', 'inherit'] });
const started = Date.now();
for (let i = 0; i < total; i += 1) {
  const t = i / (total - 1);
  const data = await page.evaluate(({ t, w }) => {
    const s = window.__scene;
    s.update(t, t * w);
    s.renderer.render(s.scene, s.camera);
    return s.renderer.domElement.toDataURL('image/jpeg', 0.92);
  }, { t, w: seconds });
  const wrote = ffmpeg.stdin.write(Buffer.from(data.split(',')[1], 'base64'));
  if (!wrote) await new Promise(r => ffmpeg.stdin.once('drain', r));
  if (i % 60 === 0) {
    const rate = (i + 1) / ((Date.now() - started) / 1000);
    console.log(`frame ${i + 1}/${total} · ${rate.toFixed(2)} fps · eta ${Math.round((total - i - 1) / rate / 60)} min`);
  }
}
ffmpeg.stdin.end();
await new Promise((resolve, reject) => {
  ffmpeg.on('close', code => code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`)));
});
await browser.close();
server.close();
console.log('wrote', output);
