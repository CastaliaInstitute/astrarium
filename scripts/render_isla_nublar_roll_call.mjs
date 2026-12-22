// Serve the repository over HTTP, then pass the dinosaurs page URL and a
// destination directory. Produces numbered roster plates and their order.
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const [url, output] = process.argv.slice(2);
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] });
try {
  const page = await browser.newPage();
  await page.goto(new URL('island.html', url).href);
  const panels = await page.evaluate(async () => {
    const { animatedModels } = await import('./animated-models.js');
    const T = await import('../vendor/three.module.js');
    const { GLTFLoader } = await import('../vendor/GLTFLoader.js');
    const { DRACOLoader } = await import('../vendor/DRACOLoader.js');
    const residents = [...new Map(animatedModels.map(model => [model.taxon, model])).values()]
      .sort((a, b) => a.taxon.localeCompare(b.taxon));
    const dinosaurs = residents.filter(model => !model.marine);
    const marine = residents.filter(model => model.marine);
    const pages = [];
    for (const [models, batch, title] of [[dinosaurs, 8, 'Dinosaur roll call'], [marine, 5, 'Marine reptiles']]) {
      for (let i = 0; i < models.length; i += batch) {
        pages.push({ title, start: i + 1, total: models.length, models: models.slice(i, i + batch) });
      }
    }

    const loader = new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('../vendor/draco/'));
    const renderer = new T.WebGLRenderer({ antialias: true });
    renderer.setSize(450, 340);
    renderer.setClearColor(0x142620);
    const scene = new T.Scene();
    scene.add(new T.HemisphereLight(0xfff4e1, 0x829891, 2.4));
    const light = new T.DirectionalLight(0xffe2ba, 2.9);
    light.position.set(3, 5, 3);
    scene.add(light);
    const rim = new T.DirectionalLight(0xc3e7ff, 1.85);
    rim.position.set(-3, 2, -4);
    scene.add(rim);
    const camera = new T.PerspectiveCamera(36, 450 / 340, .02, 50);

    async function drawModel(ctx, model, x, y) {
      const asset = await loader.loadAsync(model.file);
      const bounds = new T.Box3().setFromObject(asset.scene);
      const size = bounds.getSize(new T.Vector3());
      const scale = 2.7 / Math.max(size.x, size.y, size.z);
      const frame = new T.Group();
      frame.add(asset.scene);
      frame.scale.setScalar(scale);
      frame.position.copy(bounds.getCenter(new T.Vector3()).multiplyScalar(-scale));
      scene.add(frame);
      const clip = asset.animations.find(clip => /^(walk|swim|flap)$/i.test(clip.name)) || asset.animations[0];
      const mixer = new T.AnimationMixer(asset.scene);
      mixer.clipAction(clip).play();
      mixer.setTime(clip.duration * .22);
      const angle = model.cameraAzimuth ?? 1.27;
      camera.position.set(4.5 * Math.sin(angle), 1.0, 4.5 * Math.cos(angle));
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
      ctx.drawImage(renderer.domElement, x, y, 450, 340);
      scene.remove(frame);
      mixer.stopAllAction();
      frame.traverse(node => {
        if (!node.isMesh) return;
        node.geometry.dispose();
        for (const material of [node.material].flat()) {
          for (const value of Object.values(material)) if (value?.isTexture) value.dispose();
          material.dispose();
        }
        node.skeleton?.dispose();
      });
    }

    window.drawRosterPage = async index => {
      const { models, title, start, total } = pages[index];
      const canvas = document.createElement('canvas');
      canvas.width = 1920;
      canvas.height = 1080;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#0c1916';
      ctx.fillRect(0, 0, 1920, 1080);
      ctx.fillStyle = '#e0af66';
      ctx.font = 'bold 26px system-ui';
      ctx.fillText('ISLA NUBLAR  /  NAUTILUS EXPEDITION', 42, 53);
      ctx.fillStyle = '#fff0d0';
      ctx.font = '62px Georgia';
      ctx.fillText(title, 42, 119);
      ctx.textAlign = 'right';
      ctx.font = '35px system-ui';
      ctx.fillText(start + '–' + (start + models.length - 1) + ' of ' + total, 1878, 117);
      ctx.textAlign = 'left';
      const rows = Math.ceil(models.length / 4);
      for (const [i, model] of models.entries()) {
        const row = Math.floor(i / 4);
        const count = Math.min(4, models.length - 4 * row);
        const x = (1920 - (count * 450 + (count - 1) * 12)) / 2 + i % 4 * 462;
        const y = (rows === 1 ? 338 : 155) + row * 446;
        ctx.fillStyle = '#142620';
        ctx.fillRect(x, y, 450, 416);
        await drawModel(ctx, model, x, y);
        ctx.fillStyle = '#fff0d0';
        ctx.font = '33px system-ui';
        ctx.fillText(model.taxon, x + 22, y + 382, 406);
      }
      return canvas.toDataURL('image/jpeg', .92).split(',')[1];
    };

    return pages.map(({ title, models }) => ({ title, taxa: models.map(model => model.taxon) }));
  });
  for (const [index, panel] of panels.entries()) {
    const jpeg = await page.evaluate(index => window.drawRosterPage(index), index);
    await writeFile(join(output, String(index).padStart(2, '0') + '.jpg'), Buffer.from(jpeg, 'base64'));
    console.log(panel.title + ' — ' + panel.taxa.join(', '));
  }
  await writeFile(join(output, 'panels.json'), JSON.stringify(panels, null, 2) + '\n');
} finally {
  await browser.close();
}
