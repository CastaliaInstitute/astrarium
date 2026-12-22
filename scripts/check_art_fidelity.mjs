// Run with: node scripts/check_art_fidelity.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { chromium } from 'playwright';

const root = new URL('../parent-pwa/', import.meta.url);
const types = {
  js: 'text/javascript', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp'
};
const server = createServer(async (request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  if (pathname === '/') {
    response.writeHead(200, { 'Content-Type': 'text/html' });
    response.end(`<!doctype html><title>Art flight check</title>
      <main id="world"><canvas></canvas><div id="sceneDock"></div>
        <details id="flightDrawer"><div class="display-panel"></div></details>
        <details id="navigationDrawer"></details>
      </main>`);
    return;
  }
  if (pathname === '/favicon.ico') {
    response.writeHead(204).end();
    return;
  }
  try {
    const data = await readFile(new URL('.' + pathname, root));
    const type = types[pathname.split('.').pop()] ?? 'application/octet-stream';
    response.writeHead(200, { 'Content-Type': type }).end(data);
  } catch (error) {
    response.writeHead(error.code === 'ENOENT' ? 404 : 500).end();
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));

let browser;
try {
  browser = await chromium.launch({
    args: process.platform === 'darwin' ? ['--use-angle=metal'] : ['--enable-unsafe-swiftshader']
  });
  const page = await browser.newPage({ viewport: { width: 240, height: 160 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('response', response => {
    if (!response.ok()) errors.push(`${response.status()} ${response.url()}`);
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const works = await page.evaluate(async () => {
    const [THREE, { installPaintingFlight }, { default: catalogue }] = await Promise.all([
      import('/vendor/three.module.js'),
      import('/painting-flight.js'),
      import('/landscapes/works.js')
    ]);
    const world = document.getElementById('world');
    const canvas = world.querySelector('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, logarithmicDepthBuffer: true });
    let projectionPasses = 0, reliefPasses = 0, renderPasses = 0, artworkId;
    const render = renderer.render.bind(renderer);
    renderer.render = (scene, camera) => {
      renderPasses++;
      if (scene.children.some(child => child.material?.uniforms?.sceneColor)) projectionPasses++;
      if (scene.children.some(child => child.material?.uniforms?.ridge)) reliefPasses++;
      return render(scene, camera);
    };
    renderer.setSize(innerWidth, innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const camera = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, .22, 400000);
    camera.position.set(1, 2, 3);
    const homePosition = camera.position.clone();
    const homeScene = new THREE.Scene();
    const ship = new THREE.Group(), cabin = new THREE.Group();
    homeScene.add(ship, cabin);
    let lens = 'follow';
    const flight = installPaintingFlight({
      renderer, camera, demand: () => 0, hotas: { poll: () => null }, actions: new Set(),
      vehicle: {
        ship, cabin, lens: () => lens, enterArt() {}, progress() {}, exitArt() {},
        updateLandingGear() {}, setCockpitHull() {}, setUnderway() {}, restoreFlight() {},
        boarding: { setDeployed() {}, update() {} },
        updateGimbals: (dt, yaw, pitch) => ({ x: yaw, y: pitch })
      }
    });
    const [back, play, original] = document.querySelectorAll('#paintingHelm button');
    const gl = renderer.getContext();
    function hasImage() {
      const pixels = new Uint8Array(canvas.width * canvas.height * 4);
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      const colors = new Set();
      for (let i = 0; i < pixels.length; i += 4 * 97) {
        colors.add((pixels[i] >> 4) * 256 + (pixels[i + 1] >> 4) * 16 + (pixels[i + 2] >> 4));
      }
      return colors.size > 12;
    }
    window.artCheck = {
      async launch(index) {
        const work = catalogue[index].properties;
        artworkId = Number(work.image.split('/').pop().split('.')[0]);
        const depth = new Image();
        depth.src = '/landscapes/' + work.image.replace('images/', 'depth/').replace('.jpg', '.png');
        await depth.decode();
        world.dispatchEvent(new CustomEvent('painting-flight', { detail: { work } }));
      },
      run() {
        lens = 'follow';
        flight.step(0);
        const initialImage = hasImage();
        const start = ship.position.clone();
        if (play.textContent !== 'Pause') play.click();
        for (let i = 0; i < 3; i++) flight.step(.05);
        const travel = ship.position.distanceTo(start);
        const flightImage = hasImage();
        const validPose = [...camera.position, ...camera.quaternion, ...ship.position]
          .every(Number.isFinite);
        lens = 'cockpit';
        const previousPasses = projectionPasses, previousRelief = reliefPasses, previousRenders = renderPasses;
        flight.step(.05);
        const cockpitProjection = [15,18].includes(artworkId) ? renderPasses > previousRenders : [7,16,25,26,27,28].includes(artworkId)
          ? reliefPasses > previousRelief : projectionPasses > previousPasses;
        const cockpit = cabin.parent === ship.parent && cabin.visible && !ship.visible;
        original.click();
        const { art } = world.artFlight;
        const originalShown = art.isConnected && art.naturalWidth > 0 &&
          canvas.style.visibility === 'hidden';
        back.click();
        const restored = !flight.active && camera.position.equals(homePosition) &&
          ship.parent === homeScene && cabin.parent === homeScene &&
          !art.isConnected && canvas.style.visibility === '';
        return { initialImage, flightImage, travel, validPose, cockpit, cockpitProjection, originalShown, restored };
      }
    };
    return catalogue.map(({ properties }) => properties.title);
  });
  assert.ok(works.length > 0, 'The art catalogue is empty');
  for (const [index, title] of works.entries()) {
    await page.evaluate(index => window.artCheck.launch(index), index);
    await page.waitForFunction(() => {
      const world = document.getElementById('world');
      return world.artFlight || document.querySelector('#paintingHelm output').textContent
        .includes('Painting unavailable');
    }, undefined, { timeout: 10000 });
    assert.deepEqual(errors, [], `Loading ${title}`);
    const { travel, ...checks } = await page.evaluate(() => window.artCheck.run());
    assert.deepEqual(errors, [], `Rendering ${title}`);
    assert.ok(travel > .001, `${title}: no movement from thrust`);
    for (const [check, passed] of Object.entries(checks)) {
      assert.ok(passed, `${title}: ${check}`);
    }
    if ((index + 1) % 8 === 0) console.log(`Checked ${index + 1} of ${works.length} artworks.`);
  }
  console.log(`Checked assets, WebGL render, flight controls and scene restoration for ${works.length} artworks.`);
} finally {
  await browser?.close();
  server.close();
}
