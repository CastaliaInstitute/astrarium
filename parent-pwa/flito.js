import {Box3, Group, Vector3} from './vendor/three.module.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';

async function request(path, fields) {
  const body = new FormData();
  for (const [key, value] of Object.entries(fields || {})) body.append(key, value);
  const response = await fetch(path, fields ? {method: 'POST', body} : {});
  if (!response.ok) throw Error(path + ' failed (' + response.status + ')');
  return response;
}

async function completion(path, fields) {
  const response = await request(path, fields);
  // Apple streams one JSON object per data line, followed by a final summary.
  for (const line of (await response.text()).split('\n')) {
    if (!line.startsWith('data:')) continue;
    const event = JSON.parse(line.slice(5));
    if (event.type === 'error') throw Error(event.message);
    if (event.type === 'complete') return event;
  }
  throw Error('Incomplete response from ' + path);
}

export async function generate(image, removeBackground, status) {
  status('Preparing image…');
  const {models: [model]} = await (await request('/models')).json();
  const {preprocess_id} = await (await request('/preprocess', {
    image, remove_bg: String(removeBackground)
  })).json();
  const options = {preprocess_id, model_ids: model.model_id};
  for (const key of ['sampling_steps', 'cfg_scale', 'inference_mode', 'ode_sampling_method']) {
    options[key + '_by_model'] = JSON.stringify({[model.model_id]: model['default_' + key]});
  }
  status('Generating 3D object…');
  const {result_id} = await completion('/generate-stream', options);
  status('Building colored mesh…');
  const mesh = await completion('/decode-sdf-mesh-stream', {result_id, model_id: model.model_id});
  const url = new URL(mesh.glb_url, location.origin);
  if (url.origin !== location.origin || !url.pathname.startsWith('/assets/')) throw Error('Invalid GLB URL');
  return (await request(url)).blob();
}

export function mountFlito(scene, camera, floor, onEarth) {
  const panel = document.createElement('details');
  panel.open = true;
  panel.style.cssText = 'position:fixed;right:12px;top:15%;z-index:10000;padding:12px;background:#071924ef;color:#e1f5ff;border:1px solid #53889a;border-radius:12px;width:245px;font:14px/1.7 system-ui;pointer-events:auto';
  panel.innerHTML = `<summary style="cursor:pointer">FLiTo · Image to 3D</summary>
    <input type="file" accept="image/png,image/jpeg,image/webp" style="width:100%">
    <label><input type="checkbox" checked> Remove background</label><br>
    <button disabled>Generate</button> <button disabled>Place ahead</button>
    <button disabled>Remove</button><br>
    <a hidden download="astrarium.glb" style="color:#8feaff">Save GLB</a>
    <div role="status">Choose a single object.</div>`;
  document.body.append(panel);
  for (const type of ['pointerdown','click','keydown','wheel']) panel.addEventListener(type, e => e.stopPropagation());
  const [input, background] = panel.querySelectorAll('input');
  const [run, place, remove] = panel.querySelectorAll('button');
  const save = panel.querySelector('a');
  const status = message => panel.lastElementChild.textContent = message;
  let object;
  function detach() {
    if (!object?.parent) return;
    object.removeFromParent();
    remove.disabled = true;
    status('Ready to place again.');
  }
  remove.onclick = detach;
  place.onclick = () => {
    if (!onEarth()) return status('Return to Earth to place the object.');
    const direction = camera.getWorldDirection(new Vector3());
    direction.y = 0;
    const p = direction.normalize().multiplyScalar(5).add(camera.position);
    p.y = floor(p.x, p.z);
    if (!Number.isFinite(p.y)) return status('Move closer to terrain.');
    object.position.copy(p);
    object.rotation.y = Math.atan2(camera.position.x - p.x, camera.position.z - p.z);
    scene.add(object);
    remove.disabled = false;
    status('Placed 5 m ahead on terrain.');
  };
  input.onchange = () => { run.disabled = !input.files.length; };
  run.onclick = async () => {
    run.disabled = input.disabled = background.disabled = true;
    try {
      const blob = await generate(input.files[0], background.checked, status);
      const {scene: model} = await new GLTFLoader().parseAsync(await blob.arrayBuffer(), '');
      const box = new Box3().setFromObject(model);
      const size = box.getSize(new Vector3());
      const span = Math.max(size.x, size.y, size.z);
      if (!Number.isFinite(span) || span <= 0) throw Error('Empty mesh');
      const center = box.getCenter(new Vector3());
      model.position.sub(center.setY(box.min.y));
      detach();
      object?.traverse(node => {
        node.geometry?.dispose();
        for (const material of [node.material].flat()) {
          material?.map?.dispose();
          material?.dispose();
        }
      });
      object = new Group().add(model);
      object.scale.setScalar(2 / span);
      if (!save.hidden) URL.revokeObjectURL(save.href);
      save.href = URL.createObjectURL(blob);
      save.hidden = place.disabled = false;
      status('Ready. Move near the ground and select Place ahead.');
    } catch (error) {
      status(error.message);
    } finally {
      run.disabled = input.disabled = background.disabled = false;
    }
  };
  return {detach};
}
