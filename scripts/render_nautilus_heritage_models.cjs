// Capture selected Atlas meshes as deterministic camera orbits.
// Run against a local HTTP server rooted at the repository.
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

async function main() {
  const [origin, work] = process.argv.slice(2);
  const shots = JSON.parse(fs.readFileSync(path.join(work, 'shots.json')));
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 466, height: 466 } });
    await page.goto(origin);
    await page.evaluate(async () => {
      const THREE = await import('/parent-pwa/vendor/three.module.js');
      const { GLTFLoader } = await import('/parent-pwa/vendor/GLTFLoader.js');
      const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      renderer.setSize(466, 466);
      renderer.setClearColor(0x0a1b2a);
      const camera = new THREE.PerspectiveCamera(37, 1, 0.01, 20000);
      let scene, center, scale;
      window.loadShot = async (file) => {
        const model = (await new GLTFLoader().loadAsync(file)).scene;
        model.traverse(node => {
          if (node.isPoints) {
            node.material.sizeAttenuation = false;
            node.material.size = 1.35;
          }
        });
        const box = new THREE.Box3().setFromObject(model);
        center = box.getCenter(new THREE.Vector3());
        scale = box.getSize(new THREE.Vector3()).length();
        scene = new THREE.Scene();
        scene.add(model, new THREE.HemisphereLight(0xe8efff, 0x9a7c61, 2.45));
        const light = new THREE.DirectionalLight(0xffe2b8, 2.2);
        light.position.set(-4, 6, 2);
        scene.add(light);
        camera.near = scale / 2000;
        camera.far = scale * 20;
        camera.setViewOffset(466, 466, 0, 27, 466, 466);
        camera.updateProjectionMatrix();
      };
      window.renderShot = (t, start) => {
        const angle = start + 1.0 * t;
        const distance = scale * (1.72 - 0.32 * t);
        camera.position.copy(center).add(new THREE.Vector3(
          Math.cos(angle) * distance, scale * (.43 + .13 * t), Math.sin(angle) * distance));
        camera.lookAt(center);
        renderer.render(scene, camera);
        return renderer.domElement.toDataURL('image/png').split(',')[1];
      };
    });
    for (const [id, shot] of Object.entries(shots)) {
      await page.evaluate(file => window.loadShot(file), shot.renderSource || '/data/heritage/' + shot.filename);
      const output = path.join(work, id + '.rgb');
      const encoder = spawn('ffmpeg', ['-v', 'error', '-y', '-probesize', '32', '-analyzeduration', '0',
        '-f', 'image2pipe', '-vcodec', 'png',
        '-i', 'pipe:0', '-f', 'rawvideo', '-pix_fmt', 'rgb24', output], { stdio: ['pipe', 'ignore', 'inherit'] });
      const done = new Promise((resolve, reject) => {
        encoder.on('error', reject);
        encoder.on('exit', code => code === 0 ? resolve() : reject(new Error('FFmpeg exited ' + code)));
      });
      for (let frame = 0; frame < shot.frames; frame++) {
        const png = await page.evaluate(([t, angle]) => window.renderShot(t, angle),
          [frame / (shot.frames - 1), shot.angle]);
        if (!encoder.stdin.write(Buffer.from(png, 'base64'))) {
          await new Promise(resolve => encoder.stdin.once('drain', resolve));
        }
      }
      encoder.stdin.end();
      await done;
      console.log(id, shot.filename, shot.frames);
    }
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
