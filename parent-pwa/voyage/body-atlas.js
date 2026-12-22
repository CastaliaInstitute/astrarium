import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt-decoder-1.3.0.js';
import { createPancreasTrace } from './pancreas-route.js';
export const bodySites = {
  heart: ['Heart', 'organs', 'VH_F_heart'],
  aorta: ['Aortic arch', 'vessels', 'VH_F_aortic_arch'],
  brain: ['Brain', 'organs', 'Allen_brain'],
  lungs: ['Lungs', 'organs', 'VH_F_lungs'],
  liver: ['Liver', 'organs', 'VH_F_liver'],
  pancreas: ['Pancreas', 'organs', 'VH_F_pancreas', 'VH_F_duodenum'],
  kidneys: ['Kidneys', 'organs', 'VH_F_upper_urinary_tract'],
  intestines: ['Intestines', 'organs', 'VH_F_small_intestine', 'VH_F_colon'],
  pelvis: ['Uterus and ovaries', 'organs', 'VH_F_uterus', 'VH_F_ovary', 'VH_F_fallopian_tube']
};

const organColors = {
  Allen_brain: 0xd1a4b1, VH_F_heart: 0xae4654, VH_F_respiratory_system: 0xc8878b,
  VH_F_liver: 0xa76845, VH_F_pancreas: 0xc79a57, VH_F_small_intestine: 0xc7967b,
  VH_F_colon: 0xb58767, VH_F_gallbladder_: 0x739d56, VH_F_urinary_system: 0xa36c59,
  VH_F_spleen: 0xa06882, VH_F_uterus: 0xb36f80, VH_F_ovary: 0xc18cab, VH_F_fallopian_tube: 0xc07d8a
};
function light(color, intensity, x, y, z) {
  const source = new THREE.DirectionalLight(color, intensity);
  source.position.set(x, y, z);
  return source;
}

const skinSurface = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.FrontSide,
  vertexShader: `
    varying vec3 normalView;
    varying vec3 positionView;
    void main() {
      vec4 point = modelViewMatrix * vec4(position, 1.);
      normalView = normalize(normalMatrix * normal);
      positionView = point.xyz;
      gl_Position = projectionMatrix * point;
    }
  `,
  fragmentShader: `
    varying vec3 normalView;
    varying vec3 positionView;
    void main() {
      float facing = max(0., dot(normalize(normalView),normalize(-positionView)));
      float edge = pow(1. - facing, 2.2);
      gl_FragColor = vec4(vec3(.27,.53,.61),.06 + .38 * edge);
      #include <colorspace_fragment>
    }
  `
});

function paint(mesh, name, root) {
  if (root === 'skin') {
    mesh.material = skinSurface;
    mesh.renderOrder = 3;
    return;
  }
  const readable = mesh.userData.name || mesh.name || mesh.parent.name;
  let color = 0xe4d0a8;
  if (root === 'vessels') {
    const vein = /vein|vena|venous|sinus/i.test(readable);
    color = vein ? 0x5089c1 : 0xc74e59;
  } else if (root === 'organs') {
    color = organColors[name] ?? 0xc3a5a0;
    if (/artery|venous|vein|vena/i.test(readable)) color = /vein|vena|venous|sinus/i.test(readable) ? 0x5089c1 : 0xc74e59;
  }
  const material = new THREE.MeshStandardMaterial({ color, roughness: .59, metalness: .06 });
  if (root === 'organs' && mesh.geometry.attributes.color) {
    material.color.setHex(0xf3dfe0);
    material.vertexColors = true;
  }
  mesh.material = material;
}

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const asset = name => new URL('./assets/' + name, import.meta.url).href;

export function createBodyAtlas(limbs = false) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x10232e);
  scene.add(light(0xf9efe7, 2.25, -.6, 1.7, 2.7), light(0x7cc8eb, 1.35, 1, .35, -.7),
    new THREE.HemisphereLight(0xd1e6e9, 0x415666, 1.4));
  const reference = new THREE.Group();
  scene.add(reference);
  const layers = new Map();
  const suppressed = [];
  const target = new THREE.Vector3(0, .015, 0);
  const offset = new THREE.Vector3();
  const orbit = new THREE.Spherical();
  const bounds = new THREE.Box3();
  let extent = null, pancreasTrace, pancreasFocused = false;

  function layer(name, visible) {
    let item = layers.get(name);
    if (!item) {
      const group = new THREE.Group();
      reference.add(group);
      const file = limbs ? (name === 'skeleton' ? 'limb-bones' : 'limb-vessels') : name;
      const load = loader.loadAsync(asset(file + (limbs ? '.glb' : '.glb?v=338'))).then(({ scene: model }) => {
        for (const root of model.children)
          root.traverse(mesh => { if (mesh.isMesh) paint(mesh, root.name, name); });
        group.add(model);
        return group;
      }).catch(error => {
        group.removeFromParent();
        layers.delete(name);
        throw error;
      });
      item = { group, load };
      layers.set(name, item);
    }
    item.group.visible = visible;
    if (name === 'organs' && pancreasTrace) pancreasTrace.visible = visible && pancreasFocused;
    return item.load;
  }

  const initialLayers = limbs ? ['skeleton', 'vessels'] : ['skin', 'organs', 'vessels'];
  const ready = Promise.allSettled(initialLayers.map(name => layer(name, true))).then(results => {
    if (limbs) {
      const bones = layers.get('skeleton')?.group ?? layers.get('vessels')?.group;
      if (bones) {
        bounds.setFromObject(bones);
        const scale = 1.75 / bounds.getSize(new THREE.Vector3()).y;
        reference.scale.setScalar(scale);
        bounds.getCenter(reference.position).multiplyScalar(-scale);
      }
    }
    return results;
  });

  let parkSign;
  function anatomyPark(enabled) {
    if (enabled && !parkSign) {
      const pancreas = layers.get('organs')?.group.getObjectByName('VH_F_pancreas');
      if (!pancreas) return;
      const art = document.createElement('canvas');
      art.width = 512;
      art.height = 144;
      const ctx = art.getContext('2d');
      ctx.fillStyle = '#2e1d2a';
      ctx.fillRect(0, 0, 512, 144);
      ctx.strokeStyle = '#e4ad6d';
      ctx.lineWidth = 9;
      ctx.strokeRect(8, 8, 496, 128);
      ctx.fillStyle = '#ffdf9a';
      ctx.font = 'bold 31px Georgia';
      ctx.textAlign = 'center';
      ctx.fillText('←  PIRATES OF THE', 256, 61);
      ctx.fillText('PANCREAS', 256, 106);
      const map = new THREE.CanvasTexture(art);
      map.colorSpace = THREE.SRGBColorSpace;
      parkSign = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false, toneMapped: false }));
      parkSign.renderOrder = 8;
      bounds.setFromObject(pancreas).getCenter(parkSign.position);
      parkSign.position.x += .065;
      parkSign.position.z += .16;
      scene.add(parkSign);
    }
    if (parkSign) parkSign.visible = enabled;
  }

  function pickParkSign(ray) {
    return parkSign?.visible ? ray.intersectObject(parkSign)[0] : null;
  }

  function source(node) {
    for (let item = node; item; item = item.parent)
      if (/^(VH_F_|Allen_|ZA)/.test(item.name)) return item;
    return node;
  }

  function pick(ray) {
    const groups = ['vessels', 'organs', 'skeleton'].map(name => layers.get(name)?.group).filter(group => group?.visible);
    const hit = ray.intersectObjects(groups, true).find(result => result.object.visible);
    if (!hit) return null;
    const node = source(hit.object);
    let isPancreas = false;
    for (let part = node; part; part = part.parent) {
      if (part.name === 'VH_F_pancreas') {
        isPancreas = true;
        break;
      }
    }
    const name = (node.userData.name || node.name).replace(/^(VH_F_|Allen_|ZA[ _]?)/, '')
      .replace(/\.l$/i, ' (left)').replace(/\.r$/i, ' (right)').replace(/_([ab]|\d+)$/, '')
      .replace(/_L$/, '_left').replace(/_R$/, '_right').replaceAll('_', ' ').trim();
    if (!name) return null;
    return { title: name.charAt(0).toUpperCase() + name.slice(1), point: hit.point, isPancreas };
  }

  function focus(id) {
    pancreasFocused = id === 'pancreas';
    for (const item of suppressed) item.visible = true;
    suppressed.length = 0;
    if (pancreasTrace) pancreasTrace.visible = false;
    if (!bodySites[id]) {
      target.set(0, .015, 0);
      extent = null;
      return true;
    }
    const [, name, ...names] = bodySites[id];
    const group = layers.get(name)?.group;
    const objects = names.map(path => group?.getObjectByName(path)).filter(Boolean);
    if (!objects.length) return false;
    group.visible = true;
    bounds.makeEmpty();
    const visible = new Set();
    for (const object of objects) {
      bounds.expandByObject(object);
      object.traverse(part => visible.add(part));
    }
    layers.get('organs')?.group.traverse(part => {
      if (part.isMesh && !visible.has(part)) {
        suppressed.push(part);
        part.visible = false;
      }
    });
    bounds.getCenter(target);
    extent = bounds.getSize(new THREE.Vector3());
    if (id === 'pancreas') {
      if (!pancreasTrace) {
        pancreasTrace = createPancreasTrace();
        scene.add(pancreasTrace);
      }
      pancreasTrace.visible = true;
    }
    return true;
  }

  function view(camera, yaw, pitch, zoom) {
    const distance = extent ? Math.max(.14, Math.max(extent.y, extent.x / camera.aspect, extent.z) * 2.42)
      : Math.max(3.05, 1.85 / camera.aspect);
    orbit.set(distance * zoom, THREE.MathUtils.clamp(1.51 + pitch, .14, Math.PI - .14), yaw + .12);
    camera.position.copy(offset.setFromSpherical(orbit)).add(target);
    camera.up.set(0, 1, 0);
    camera.lookAt(target);
    if (parkSign?.visible) {
      const size = camera.position.distanceTo(parkSign.position) * .18;
      parkSign.scale.set(size, size * 144 / 512, 1);
    }
  }

  return { scene, reference, ready, layer, focus, view, pick, anatomyPark, pickParkSign };
}
