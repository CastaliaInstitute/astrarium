import * as THREE from '../vendor/three.module.js';
import { hullLengthScale } from '../models/aluminum-saucer.js?v=332';

export const poolSource = 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7133448/';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { lerp, smoothstep } = THREE.MathUtils;
const noise = `
  float hash(vec2 p) { return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float noise2(vec2 p) {
    vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  float fbm(vec2 p) { return .55*noise2(p)+.27*noise2(p*2.04)+.12*noise2(p*4.12)+.06*noise2(p*8.23); }
`;

function atmosphere() {
  return new THREE.Mesh(new THREE.SphereGeometry(146, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
      varying vec3 p;
      ${noise}
      void main(){
        vec3 d=normalize(p);
        float sun=max(dot(d,normalize(vec3(-.55,.19,-.81))),0.);
        vec3 sky=mix(vec3(.63,.27,.11),vec3(.11,.24,.32),smoothstep(-.07,.64,d.y));
        float cloud=fbm(d.xz*5./(max(d.y,0.)+.29));
        sky=mix(sky,vec3(.40,.29,.24),smoothstep(.47,.73,cloud)*.51);
        sky+=vec3(.38,.15,.04)*pow(sun,27.) + vec3(1.4,.91,.46)*smoothstep(.99918,.99955,sun);
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
  }));
}

function poolTerrain() {
  const ground = new THREE.PlaneGeometry(250, 250, 248, 248);
  ground.rotateX(-Math.PI / 2);
  const position = ground.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i);
    const bowl = Math.hypot(x * .93, z * 1.27);
    const flank = Math.hypot(x + 35, z + 49);
    const ridge = Math.hypot(x - 48, z + 66);
    const bumps = Math.sin(x * .22 + Math.cos(z * .17) * 1.6) * Math.cos(z * .27);
    const coast = smoothstep(bowl, 12.8, 20);
    const relief = coast * (1.6 * bumps + .24 * Math.sin(x * 1.17 + z));
    const cone = 25 * Math.max(0, 1 - flank / 33) - 5 * Math.exp(-flank * flank / 28);
    const height = lerp(-2.1, 1.1, smoothstep(bowl + .62 * bumps, 8.8, 13.5)) + relief + cone +
      13 * Math.max(0, 1 - ridge / 42);
    position.setY(i, height);
  }
  ground.computeVertexNormals();
  const basalt = new THREE.MeshStandardMaterial({ color: 0x665b52, roughness: .92 });
  basalt.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 rock;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nrock=position;');
    shader.fragmentShader = 'varying vec3 rock;\n' + noise + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float grain=fbm(rock.xz*.68+rock.y*.6);
      float cracks=abs(noise2(rock.xz*2.8)-.52);
      vec3 stone=mix(vec3(.048,.043,.041),vec3(.23,.19,.163),smoothstep(.19,.82,grain));
      float shore=(1.-smoothstep(.40,1.25,abs(rock.y)))*(1.-smoothstep(12.,18.,length(rock.xz)));
      stone=mix(stone,mix(vec3(.34,.194,.07),vec3(.72,.49,.156),grain),shore*.83);
      diffuseColor.rgb=stone*(.84+.16*smoothstep(.015,.11,cracks));
    `);
  };
  return new THREE.Mesh(ground, basalt);
}

function waterSurface(clock) {
  const geometry = new THREE.CircleGeometry(13, 128);
  geometry.rotateX(-Math.PI / 2);
  const surface = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { clock }, side: THREE.DoubleSide,
    vertexShader: `
      varying vec3 p;
      uniform float clock;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main() {
        p=position;
        p.y=.036*sin(p.x*1.7+clock*2.7)*cos(p.z*1.4-clock*1.9);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      varying vec3 p; uniform float clock;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      ${noise}
      void main() {
        #include <logdepthbuf_fragment>
        vec3 view=normalize(cameraPosition-p);
        bool submerged=view.y<0.;
        float chop=fbm(p.xz*2.5+vec2(clock*.16,-clock*.19));
        vec3 n=normalize(vec3(.14*sin(p.x*2.1+p.z-clock*1.8),1.,.13*cos(p.z*1.9+clock*2.2)));
        vec3 sun=normalize(vec3(-.55,.19,-.81));
        float glint=pow(max(0.,dot(reflect(-sun,n),view)),56.)*(chop+.35);
        float fresnel=pow(1.-abs(dot(view,n)),4.);
        vec3 lake=mix(vec3(.016,.108,.117),vec3(.045,.42,.39),chop);
        lake=mix(lake,vec3(.46,.55,.52),fresnel*.5)+vec3(.83,.44,.17)*glint;
        if(submerged) lake=mix(lake,vec3(.12,.59,.54),smoothstep(.37,.73,chop));
        gl_FragColor=vec4(lake,1.);
        #include <colorspace_fragment>
      }`
  }));
  return surface;
}

function makeSteam() {
  const paper = document.createElement('canvas');
  paper.width = paper.height = 64;
  const ink = paper.getContext('2d');
  const alpha = ink.createRadialGradient(32, 32, 3, 32, 32, 30);
  alpha.addColorStop(0, '#fff9ecb8');
  alpha.addColorStop(.58, '#fff9ec40');
  alpha.addColorStop(1, '#fff9ec00');
  ink.fillStyle = alpha;
  ink.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(paper);
  return Array.from({ length: 25 }, (_, i) => {
    const plume = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
    plume.userData.vent = i % 3 === 0 ? V(-35, 18, -49) : i % 3 === 1 ? V(-9, .54, -4) : V(10, .88, -2);
    return plume;
  });
}

export function createPrimordialPool(scene, ship) {
  const environment = new THREE.Group();
  const clock = { value: 0 };
  const steam = makeSteam();
  const fill = new THREE.DirectionalLight(0xffbb80, 2.1);
  fill.position.set(-52, 38, -61);
  const sky = atmosphere();
  sky.renderOrder = -10;
  environment.add(sky, poolTerrain(), waterSurface(clock), fill, ...steam);
  environment.visible = false;
  scene.add(environment);
  const waterFog = new THREE.FogExp2(0x27756c, .29);
  const route = new THREE.CatmullRomCurve3([
    V(26, 27, 56), V(17, 13, 33), V(8, 6.8, 14), V(3, 2.1, 6), V(.8, .52, 1.6), V(-.15, -1.35, -2.4)
  ]);
  const tangent = V(), target = V(), side = V(), up = V(0, 1, 0), orientation = new THREE.Matrix4();
  function show(camera, progress, time, look) {
    environment.visible = true;
    clock.value = time;
    const along = progress * progress * (2 - progress);
    route.getPointAt(along, ship.position);
    route.getTangentAt(along, tangent);
    side.crossVectors(tangent, up).normalize();
    const shipUp = V().crossVectors(side, tangent);
    ship.quaternion.setFromRotationMatrix(orientation.makeBasis(tangent, shipUp, side));
    if (ship.parent !== scene) scene.add(ship);
    ship.visible = true;
    const scale = lerp(.69, .23, smoothstep(progress, .52, .97));
    ship.scale.set(scale * hullLengthScale, scale, scale);
    camera.position.copy(ship.position).addScaledVector(tangent, -lerp(8.4, 1.3, progress))
      .addScaledVector(up, lerp(3.1, .58, progress)).addScaledVector(side, lerp(2.1, .47, progress));
    target.copy(ship.position).addScaledVector(tangent, lerp(12, 1.15, progress));
    target.y += 3.1 * (1 - smoothstep(progress, .17, .71));
    target.addScaledVector(side, look.x * 4.2).addScaledVector(up, look.y * 3.3);
    camera.up.copy(up);
    camera.lookAt(target);
    sky.position.copy(camera.position);
    scene.fog = camera.position.y < -.025 ? waterFog : null;
    for (const [i, plume] of steam.entries()) {
      const rise = (i * .372 + time * (i % 3 === 0 ? .12 : .30)) % 1;
      plume.position.copy(plume.userData.vent).add(V(rise * (5 + i % 4), rise * (i % 3 === 0 ? 15 : 3.3), -.6 * (i % 4)));
      plume.scale.setScalar(.75 + rise * (i % 3 === 0 ? 8 : 2.6));
      plume.material.opacity = Math.sin(rise * Math.PI) * .40;
    }
  }
  return { show, hide() { environment.visible = false; if (scene.fog === waterFog) scene.fog = null; } };
}
