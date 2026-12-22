import * as THREE from '../vendor/three.module.js';
import { hullLengthScale } from '../models/aluminum-saucer.js?v=446';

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

function bowlHeight(x, z) {
  const bowl = Math.hypot(x * .93, z * 1.27);
  const bumps = Math.sin(x * .22 + Math.cos(z * .17) * 1.6) * Math.cos(z * .27);
  return lerp(-2.1, 1.1, smoothstep(bowl + .62 * bumps, 8.8, 13.5)) +
    smoothstep(bowl, 12.8, 20) * (1.6 * bumps + .24 * Math.sin(x * 1.17 + z));
}

const ventZ = -48, channelEnd = -14, channelRun = channelEnd - ventZ;
const streamX = t => -34 + 24 * t + 2.3 * Math.sin(t * 9.3) * Math.sin(t * Math.PI);
const streamWidth = t => 1.15 + 1.02 * Math.sin(t * Math.PI * .87) ** 2;
const streamHeight = t => lerp(20, 1.08, 1 - (1 - t) ** 2.6);

function poolTerrain(clock) {
  const ground = new THREE.PlaneGeometry(250, 250, 248, 248);
  ground.rotateX(-Math.PI / 2);
  const position = ground.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i);
    const flank = Math.hypot(x + 35, z + 49);
    const ridge = Math.hypot(x - 48, z + 66);
    const cone = 25 * Math.max(0, 1 - flank / 33) - 5 * Math.exp(-flank * flank / 28);
    let height = bowlHeight(x, z) + cone + 13 * Math.max(0, 1 - ridge / 42);
    if (z >= ventZ - 2 && z <= channelEnd + 2) {
      const t = THREE.MathUtils.clamp((z - ventZ) / channelRun, 0, 1);
      const f = Math.abs(x - streamX(t)) / streamWidth(t);
      const taper = smoothstep(z, ventZ - 2, ventZ) * (1 - smoothstep(z, channelEnd, channelEnd + 2));
      height = lerp(height, streamHeight(t) - .19 + .34 * smoothstep(f, .73, 1.06),
        taper * (1 - smoothstep(f, 1.03, 1.72)));
    }
    position.setY(i, height);
  }
  ground.computeVertexNormals();
  const basalt = new THREE.MeshStandardMaterial({ color: 0x665b52, roughness: .92 });
  basalt.onBeforeCompile = shader => {
    shader.uniforms.poolClock = clock;
    shader.vertexShader = 'varying vec3 rock;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nrock=position;');
    shader.fragmentShader = 'varying vec3 rock; uniform float poolClock;\n' + noise + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      float grain=fbm(rock.xz*.68+rock.y*.6);
      float cracks=abs(noise2(rock.xz*2.8)-.52);
      vec3 stone=mix(vec3(.048,.043,.041),vec3(.23,.19,.163),smoothstep(.19,.82,grain));
      float shore=(1.-smoothstep(.40,1.25,abs(rock.y)))*(1.-smoothstep(12.,18.,length(rock.xz)));
      stone=mix(stone,mix(vec3(.34,.194,.07),vec3(.72,.49,.156),grain),shore*.60);
      float t=clamp((rock.z+48.)/34.,0.,1.);
      float channel=-34.+24.*t+2.3*sin(t*9.3)*sin(t*3.14159);
      float rim=(1.-smoothstep(1.,6.6,abs(rock.x-channel)))*
        smoothstep(-50.,-47.,rock.z)*(1.-smoothstep(-15.,-11.5,rock.z));
      vec2 wave=rock.xz*2.65+vec2(poolClock*.6,-poolClock*.4);
      float ripple=abs(noise2(wave)-noise2(wave.yx*1.29+4.7));
      float caustic=pow(1.-min(ripple*2.8,1.),8.)*(1.-smoothstep(0.,2.6,-rock.y));
      float poolBowl=length(rock.xz*vec2(.93,1.27));
      float wet=(1.-smoothstep(-.08,.06,rock.y))*(1.-smoothstep(12.4,13.8,poolBowl));
      diffuseColor.rgb=stone*(.84+.16*smoothstep(.015,.11,cracks))*
        mix(vec3(1.),vec3(.55,.75,.61),wet) + vec3(.078,.16,.105)*wet*caustic;
    `).replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(.32,.075,.008)*rim*(.75+.25*sin(poolClock*1.7+rock.z*.6));
    `);
  };
  return new THREE.Mesh(ground, basalt);
}

function waterSurface(clock) {
  const geometry = new THREE.PlaneGeometry(31, 25, 112, 96).rotateX(-Math.PI / 2);
  const surface = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { clock }, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    vertexShader: `
      varying vec3 p;
      uniform float clock;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main() {
        p=position;
        p.y=.028*sin(dot(p.xz,vec2(2.1,1.1))-clock*2.1)+
             .018*sin(dot(p.xz,vec2(-1.6,3.1))+clock*2.75)+
             .012*sin(dot(p.xz,vec2(4.8,.7))-clock*3.65);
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
        float bumps=sin(p.x*.22+cos(p.z*.17)*1.6)*cos(p.z*.27);
        float bowl=length(p.xz*vec2(.93,1.27));
        float bed=mix(-2.1,1.1,smoothstep(8.8,13.5,bowl+.62*bumps));
        float depth=p.y-bed;
        if(depth<-.018) discard;
        vec2 wind=vec2(clock*.14,-clock*.19);
        float gust=fbm(p.xz*.59+wind);
        float curl=2.5*fbm(p.xz*.53-wind.yx);
        vec2 slope=.059*vec2(1.,.52)*cos(dot(p.xz,vec2(2.1,1.1))-clock*2.1+curl);
        slope+=.056*vec2(-.51,1.)*cos(dot(p.xz,vec2(-1.6,3.1))+clock*2.75-1.4*gust);
        slope+=mix(.02,.09,gust)*vec2(1.,.14)*cos(dot(p.xz,vec2(4.8,.7))-clock*3.65+curl*2.);
        slope+=.024*vec2(.6,-1.)*cos(dot(p.xz,vec2(8.6,-13.7))+clock*4.2);
        vec3 view=normalize(cameraPosition-p);
        bool below=view.y<0.;
        vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
        vec3 mirror=reflect(-view,normal);
        vec3 sun=normalize(vec3(-.55,.19,-.81));
        float facing=abs(dot(view,normal));
        float fresnel=.020+.98*pow(1.-facing,5.);
        float sunAngle=max(0.,dot(mirror,sun));
        float glow=pow(sunAngle,16.);
        float glint=pow(sunAngle,126.);
        float clouds=smoothstep(.45,.71,fbm(mirror.xz*5./(max(mirror.y,0.)+.32)));
        vec3 sky=mix(vec3(.58,.25,.097),vec3(.10,.23,.34),smoothstep(.02,.69,mirror.y));
        sky=mix(sky,vec3(.49,.36,.29),clouds*.46)+vec3(.31,.117,.023)*glow;
        vec3 absorption=exp(-max(depth,0.)/max(.28,facing)*vec3(1.12,.43,.27));
        vec3 water=mix(vec3(.013,.19,.168),vec3(.10,.39,.31),absorption.g*.54);
        float foamEdge=(1.-smoothstep(.05,.29,depth))*smoothstep(.013,.064,depth);
        float foamNoise=fbm(p.xz*12.7+wind*2.);
        float foam=smoothstep(.53,.77,foamNoise+gust*.13)*foamEdge;
        vec3 tint=mix(water,sky,fresnel)+vec3(.88,.48,.20)*glint;
        float alpha=clamp(.21+.73*(1.-absorption.r)*(.55+.45*(1.-absorption.b))+.83*fresnel,.18,.98);
        tint=mix(tint,vec3(.66,.70,.60),foam*.85);
        alpha=max(alpha,foam*.88);
        if(below) {
          float transmitting=smoothstep(.50,.70,facing);
          vec3 silver=vec3(.07,.25,.21)+vec3(.25,.26,.17)*gust;
          tint=mix(silver,sky*.70,transmitting)+vec3(.7,.49,.24)*glint*.42;
          alpha=mix(.90,.48,transmitting);
        }
        gl_FragColor=vec4(tint,alpha*smoothstep(-.015,.037,depth));
        #include <colorspace_fragment>
      }`
  }));
  surface.name = 'Tide pool surface';
  return surface;
}

function lavaChannel(clock) {
  const rows = 144, lanes = 8;
  const channel = new THREE.PlaneGeometry(1, 1, lanes, rows);
  const positions = channel.attributes.position, uvs = channel.attributes.uv;
  for (let row = 0; row <= rows; row++) {
    const t = row / rows;
    const width = streamWidth(t) * (1 - .74 * smoothstep(t, .91, 1));
    for (let lane = 0; lane <= lanes; lane++) {
      const u = lane / lanes, i = row * (lanes + 1) + lane;
      const across = 2 * u - 1;
      positions.setXYZ(i, streamX(t) + width * across, streamHeight(t) + .036 * (1 - across * across),
        ventZ + t * channelRun);
      uvs.setXY(i, u, t);
    }
  }
  const channelMaterial = new THREE.ShaderMaterial({
    uniforms: { clock }, side: THREE.DoubleSide,
    vertexShader: `
      varying vec2 flowUV;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main() {
        flowUV=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      varying vec2 flowUV; uniform float clock;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      ${noise}
      void main() {
        #include <logdepthbuf_fragment>
        float edge=abs(flowUV.x*2.-1.);
        float speed=mix(.071,.144,1.-edge*edge);
        vec2 field=vec2(flowUV.x*7.,(flowUV.y-clock*speed)*63.);
        float drift=fbm(field*vec2(.51,.36)+vec2(5.,.7));
        float plates=fbm(field+vec2(2.7*drift,2.));
        float opening=(1.-smoothstep(.013,.067,abs(plates-.46)));
        float fresh=smoothstep(.41,.77,drift)*(1.-smoothstep(.46,1.,edge));
        float heat=max(opening*.84,fresh*.74);
        heat*=1.-.73*smoothstep(.67,1.,edge);
        heat*=1.-.70*smoothstep(.84,1.,flowUV.y);
        vec3 crust=mix(vec3(.038,.016,.010),vec3(.23,.045,.009),smoothstep(.24,.62,plates));
        vec3 melt=mix(vec3(.71,.045,.004),vec3(1.55,.48,.024),smoothstep(.24,.8,heat));
        vec3 color=mix(crust,melt,smoothstep(.10,.70,heat));
        color+=vec3(1.,.57,.14)*smoothstep(.66,.86,heat);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const lava = new THREE.Mesh(channel, channelMaterial);
  lava.name = 'Flowing lava channel';
  return lava;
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
  const water = waterSurface(clock);
  water.renderOrder = 1;
  for (const plume of steam) plume.renderOrder = 2;
  environment.add(sky, poolTerrain(clock), water, lavaChannel(clock), fill, ...steam);
  environment.visible = false;
  scene.add(environment);
  const waterFog = new THREE.FogExp2(0x2c7a73, .20);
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
