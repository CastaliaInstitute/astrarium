import {littlePlayer} from './little-player.js'
import {rampSounds} from './ramp-sounds.js'
import {singers} from './crew-singing.mjs'
import {shipVoice} from './nautilus-marimba.js'
import {missions, openDesk} from './expedition-desk.js'
import {advanceBoarding} from './boarding-clock.mjs'
import {passengerSeats} from './nautilus-seating.js'
import {stageCamera} from './puppet-camera.js'
import {expeditionProp, installScreen, theatre} from './shadow-cast.js'
import { dressActor, dressDog } from './printed-puppets.js'
import { languageCredit, prepareMaya, prompts } from './chichen-maya.js'
import {
  blendLandscape,
  loadLocalMap,
  makeLandscape,
} from './chichen-landscape.js'
import {mar as docent} from './destination-docents.mjs'
import { makeGuide, tour } from './chichen-guide.js'
import { buildPlatform } from './tzompantli.js'
import { setWindowCamera } from './saucer-projection.js?v=446'
import { earthRadius } from './saucer-flight-scale.js'
import * as T from './vendor/three.module.js'
import { GLTFLoader } from './vendor/GLTFLoader.js'
import {
  hullLengthScale,
  hullMetresPerUnit as unit,
  wheelClearance,
} from './models/aluminum-saucer.js?v=446'

const v = (...a) => new T.Vector3(...a)
const { clamp, lerp, smoothstep } = T.MathUtils
const up = v(0, 1, 0)
const at = ([x, z], y = 0) => v(x, y, z)
const yaw = (d) => Math.atan2(d.x, d.z)
const offset = (a, x, y, z) => a.clone().add(v(x, y, z))
// Project the actual canopy centres onto the ground for soft shade without
// requiring a kilometre-wide real-time shadow atlas on the projector.
function forestShade(grounds) {
  const bitmap = document.createElement('canvas')
  bitmap.width = bitmap.height = 2048
  const ctx = bitmap.getContext('2d')
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, 2048, 2048)
  ctx.setTransform(2048 / 1300, 0, 0, 2048 / 1500, 1024, 910 * 2048 / 1500)
  const stamp = document.createElement('canvas')
  stamp.width = stamp.height = 48
  const ink = stamp.getContext('2d')
  const g = ink.createRadialGradient(24, 24, 2, 24, 24, 24)
  g.addColorStop(0, '#252923db')
  g.addColorStop(.7, '#262c24a8')
  g.addColorStop(1, '#242e2300')
  ink.fillStyle = g
  ink.fillRect(0, 0, 48, 48)
  grounds.traverse((o) => {
    if (!o.isMesh || !o.name.includes('trunks')) return
    const pos = o.geometry.attributes.position
    // Each hexagonal trunk is emitted with two centre vertices and twelve corners.
    for (let k = 0; k < pos.count; k += 14) {
      const x = pos.getX(k),
        z = pos.getZ(k),
        r = o.name.startsWith('Forest') ? 11 : 6.2
      ctx.drawImage(stamp, x - r + 2, z - r - 1, 2 * r, 2 * r)
    }
  })
  const map = new T.CanvasTexture(bitmap)
  map.flipY = false
  return map
}
function understory(group, trail) {
  // Low shrubs and palm fronds along the causeway, outside the walking surface.
  let seed = 141
  const rand = () => {
    seed = seed * 16807 % 2147483647
    return seed / 2147483647
  }
  const a = trail.at(-6), b = trail.at(-4)
  const axis = b.clone().sub(a).normalize()
  const across = v(axis.z, 0, -axis.x)
  const vertices = [], colors = []
  for (let n = 0; n < 3700; n++) {
    const stem = a.clone().lerp(b, rand()).addScaledVector(
      across,
      (rand() < .5 ? 1 : -1) * (4.1 + rand() * 13),
    )
    const size = .3 + rand() * 1.82
    const c = new T.Color(
      [0x637942, 0x334c27, 0x597036, 0x324f30, 0x3f653d][n % 5],
    )
    for (let j = 0; j < 12; j++) {
      const angle = rand() * Math.PI * 2
      const dir = v(Math.cos(angle), 0, Math.sin(angle))
      const width = v(-dir.z, 0, dir.x).multiplyScalar(
        size * (.045 + .095 * rand()),
      )
      const mid = stem.clone().addScaledVector(dir, .35 * size).addScaledVector(
        up,
        .71 * size,
      )
      const tip = stem.clone().addScaledVector(dir, (.42 + .47 * rand()) * size)
        .addScaledVector(up, (.29 + .63 * rand()) * size)
      const l = mid.clone().sub(width), r = mid.clone().add(width)
      for (const point of [stem, l, r, l, tip, r]) {
        vertices.push(...point.toArray())
        colors.push(
          ...c.clone().multiplyScalar(
            point === stem ? .22 : point === tip ? 1.4 : 1,
          ).toArray(),
        )
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  const understory = new T.Mesh(
    geometry,
    new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide }),
  )
  group.add(understory)
}
function renderSurface(o, shadeMap, dusk, terrain) {
  const pyramid = /Castillo|terrace|Guerreros/.test(o.name)
  const floor = /ground|Clearing|Walk|Paths|MM74/i.test(o.name)
  if (!o.isMesh) return
  const water = o.name.toLowerCase().includes('water')
  const foliage = /Forest|canopy|Understory/i.test(o.name)
  if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals()
  const material = new T.MeshStandardMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    roughness: water ? .37 : .92,
    flatShading: !foliage && !water,
  })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.shadeMap = { value: shadeMap }
    shader.vertexShader = 'varying vec3 locationM;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n locationM=position;',
      )
    shader.fragmentShader = `
      uniform sampler2D shadeMap;
      varying vec3 locationM;
      float hash21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float grain(vec2 p){
        vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1)),f.x),f.y)-.5;
      }
    ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec2 p=locationM.xz+locationM.y*vec2(.44,.73);
      float patina=grain(p*.7)*.45+grain(p*3.)*.41+grain(p*11.)*.34+grain(p*38.)*.21;
      if(${pyramid ? 'true' : 'false'}){
        vec2 axis = mat2(.913545,-.406737,.406737,.913545)*(locationM.xz-vec2(.922,-27.529));
        vec3 worldNormal=normalize(cross(dFdx(locationM),dFdy(locationM)));
        float u=abs(axis.x)>abs(axis.y)?axis.y:axis.x;
        float row=locationM.y*2.75+.044*grain(axis*3.);
        vec2 course=abs(worldNormal.y)>.85?axis*vec2(1.5,2.85):vec2(u*1.53+hash21(vec2(floor(row),7.)),row);
        vec2 joint=abs(fract(course)-.5);
        float mortar=smoothstep(.435,.495,max(joint.x,joint.y));
        float edgeFade=1.-smoothstep(.35,1.5,length(fwidth(course)));
        float weather=grain(axis*.2+row*.03)*.38+grain(axis*.9)*.22;
        diffuseColor.rgb*=clamp(1.+weather+edgeFade*((hash21(floor(course))-.5)*.42-.45*mortar),.25,1.43);
      }
      if(${floor ? 'true' : 'false'}){
        float shade=texture2D(shadeMap,(locationM.xz+vec2(650.,910.))/vec2(1300.,1500.)).r;
        diffuseColor.rgb*=clamp(shade+patina*.21,.115,1.);
      }
      diffuseColor.rgb *= ${
          water
            ? '1.+grain(p*vec2(.91,8.))*.18'
            : foliage
            ? '1.+patina*1.36'
            : '1.+patina*.72'
        };
    `,
      )
    if (terrain && (foliage || (floor && !/MM74/.test(o.name)))) {
      blendLandscape(shader, terrain.uniforms, true, foliage)
    }
    if (/Castillo/.test(o.name)) {
      Object.assign(shader.uniforms, dusk)
      // Local metres along the west face of the northern alfarda.
      shader.fragmentShader = 'uniform float descent,reveal;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
        vec2 delta=locationM.xz-vec2(.922,-27.529);
        float east=dot(delta,vec2(.913545,.406737));
        float north=dot(delta,vec2(.406737,-.913545));
        float depthM=.52+(31.15-north)*24./21.508-locationM.y;
        float span=(north-10.9)/19.6;
        float wave=1.-abs(fract(7.*span)-.5)*2.;
        float rim=.07+wave*min(2.58,1.+span*3.);
        float lit=1.-smoothstep(rim-.055,rim+.055,depthM);
        float front=1.-smoothstep(descent-.045,descent+.045,span);
        if(abs(east+5.143)<.025 && span>=0. && span<=1. && depthM>0.){
          vec3 light=vec3(.14,.145,.19)+vec3(2.25,1.28,.37)*lit*front;
          outgoingLight=mix(outgoingLight,diffuseColor.rgb*light,reveal);
        }
        if(abs(east+4.645)<.86 && north>30.3 && locationM.y<1.7){
          outgoingLight+=diffuseColor.rgb*vec3(1.3,.66,.16)*reveal*smoothstep(.93,1.04,descent);
        }
        #include <opaque_fragment>`,
        )
    }
  }
  material.customProgramCacheKey = () =>
    /Castillo/.test(o.name)
      ? 'equinox'
      : water
      ? 'water'
      : foliage
      ? 'foliage'
      : /MM74/.test(o.name)
      ? 'runway'
      : floor
      ? 'floor'
      : pyramid
      ? 'masonry'
      : 'stone'
  o.material = material
}
function sky(world, dusk) {
  const sky = new T.Mesh(
    new T.SphereGeometry(3700, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      uniforms: dusk,
      fragmentShader:
        `uniform float cloud;uniform vec3 solar;uniform float evening; varying vec3 dir;void main(){vec3 n=normalize(dir);
      vec3 c=mix(vec3(.78,.85,.82),vec3(.105,.36,.67),pow(max(0.,n.y),.42));
      float d=length(n-solar);
      float y=max(0.,n.y);
      vec3 twilight=mix(vec3(.93,.26,.105),vec3(.075,.044,.16),smoothstep(0.,.48,y));
      twilight+=vec3(1.,.49,.09)*exp(-4.*d)+vec3(1.,.86,.52)*(1.-smoothstep(.009,.013,d));
      gl_FragColor=vec4(mix(mix(c,twilight,evening),vec3(.71,.818,.89),cloud),1.);
      #include <colorspace_fragment>
    }`,
    }),
  )
  world.add(sky)
}
// Metres, with +Z toward the nose. Paired diagonal legs share a trot phase.
function trailDog(world, patches) {
  const root = new T.Group(),
    chest = new T.Group(),
    head = new T.Group(),
    tail = new T.Group()
  root.name = patches ? 'Rescue dog • pied' : 'Rescue dog • sand'
  world.add(root)
  root.add(chest)
  chest.add(head, tail)
  root.scale.setScalar(patches ? .79 : 1)
  const fur = patches ? 0x302f34 : 0xc17b40, cream = 0xf3e6ce, dark = 0x231b1a
  const materials = new Map()
  const ellipsoid = new T.SphereGeometry(1, 20, 14)
  function form(parent, c, x, y, z, a, b, d, rx = 0, rz = 0) {
    if (!materials.has(c)) {
      materials.set(c, new T.MeshStandardMaterial({ color: c, roughness: .91 }))
    }
    const mesh = new T.Mesh(ellipsoid, materials.get(c))
    mesh.position.set(x, y, z)
    mesh.scale.set(a, b, d)
    mesh.rotation.set(rx, 0, rz)
    parent.add(mesh)
    return mesh
  }
  const shadow = form(root, 0x312622, 0, .007, 0, .245, .004, .53)
  shadow.material.transparent = true
  shadow.material.opacity = .32
  chest.position.y = .455
  form(chest, fur, 0, 0, 0, .157, .176, .408)
  form(chest, patches ? cream : fur, 0, .002, .235, .169, .21, .20)
  form(chest, cream, 0, -.023, .329, .132, .17, .12)
  form(chest, patches ? cream : fur, 0, .146, .322, .14, .216, .144, .47)
  form(
    chest,
    patches ? 0xe36d33 : 0x16757a,
    0,
    .226,
    .365,
    .153,
    .036,
    .163,
    .47,
  )
  head.position.set(0, .335, .422)
  form(head, fur, 0, 0, 0, .158, .158, .175)
  form(head, cream, 0, -.051, .138, .109, .082, .145)
  form(head, dark, 0, -.043, .263, .059, .038, .036)
  form(head, dark, 0, -.104, .189, .089, .027, .076)
  form(head, 0xe3867e, 0, -.133, .218, .041, .047, .017, -.3)
  if (patches) form(head, cream, 0, .047, .145, .031, .101, .026, .29)
  const ears = []
  for (const s of [-1, 1]) {
    const eye = form(head, dark, s * .079, .025, .145, .025, .029, .022)
    form(eye, cream, -.21, .32, .86, .20, .18, .16)
    if (!patches) {
      form(head, cream, s * .083, .072, .121, .032, .012, .015, 0, s * -.28)
    }
    ears.push(
      form(
        head,
        patches ? fur : 0x804225,
        s * .148,
        patches ? .132 : -.001,
        -.03,
        .056,
        .141,
        .087,
        patches ? .22 : -.23,
        patches ? -s * .45 : s * .22,
      ),
    )
  }
  tail.position.set(0, .042, -.322)
  form(tail, fur, 0, 0, -.163, .042, .046, .207)
  form(tail, cream, 0, .032, -.346, .036, .037, .095, .43)
  const legs = []
  for (const s of [-1, 1]) {
    for (const f of [-1, 1]) {
      const leg = new T.Group(), shin = new T.Group()
      leg.position.set(.101 * s, .428, .232 * f)
      root.add(leg)
      leg.add(shin)
      form(leg, fur, 0, -.077, 0, .067, .157, f > 0 ? .074 : .105)
      shin.position.y = -.213
      form(shin, patches ? cream : fur, 0, -.082, 0, .037, .114, .041)
      form(shin, cream, 0, -.178, .022, .049, .037, .072)
      legs.push({ leg, shin, sign: s * f })
    }
  }
  function pose(t, pace, look) {
    const phase = t * (patches ? 12.1 : 10.3)
    chest.position.y = .455 + .021 * pace * Math.abs(Math.cos(phase))
    head.rotation.y = look
    head.rotation.x = .08 + .065 * Math.sin(phase) * pace
    head.rotation.z = .096 * Math.sin(t * 2)
    tail.rotation.set(.85 + .18 * Math.sin(t * 4), .64 * Math.sin(t * 9), 0)
    ears.forEach((ear, i) =>
      ear.rotation.x = (patches ? .22 : -.23) + .17 * pace * Math.sin(phase + i)
    )
    for (const { leg, shin, sign } of legs) {
      leg.rotation.x = .55 * pace * sign * Math.sin(phase)
      shin.rotation.x = .53 * pace * Math.max(0, -sign * Math.cos(phase))
    }
  }
  return { root, pose, shadow, head, tail, legs }
}
export async function startJourney(
  {
    renderer,
    wingPose,
    recordings,
    workshop,
    boat,
    cast,
    lula,
    lulaLight,
    route,
    modelURL,
    earthURL,
    landscape,
  },
) {
  const canvas = renderer.domElement
  renderer.shadowMap.enabled = false
  const resize = () => renderer.setSize(innerWidth, innerHeight)
  resize()
  addEventListener('resize', resize)
  const params = new URLSearchParams(location.search)
  const world = new T.Scene(),
    camera = new T.PerspectiveCamera(48, 1, .08, 6000)
  const screenCloth=installScreen(world)
  if (theatre) {
    for (const p of cast) {
      p.gear = expeditionProp(p.root.name.toLowerCase(), p.printed['left-paw'])
    }
  }
  const background = new T.Color(0xbcd3d1)
  world.background = background
  const mist = new T.FogExp2(0xbccebc, .00135)
  world.fog = mist
  const skyGroup = new T.Group()
  const dusk = {
    cloud: { value: 0 },
    solar: { value: v(0, 1, 0) },
    evening: { value: 0 },
    descent: { value: 0 },
    reveal: { value: 0 },
  }
  sky(skyGroup, dusk)
  world.add(skyGroup)
  const sun = new T.DirectionalLight(0xfff0d6, 2.24)
  sun.position.set(-35, 61, 19)
  const hemi = new T.HemisphereLight(0xd8ebff, 0x958362, 1.42)
  world.add(sun, hemi)
  const shadeCanvas = document.createElement('canvas')
  shadeCanvas.width = shadeCanvas.height = 128
  const ctx = shadeCanvas.getContext('2d'),
    fade = ctx.createRadialGradient(64, 64, 4, 64, 64, 64)
  fade.addColorStop(0, 'rgba(14,18,17,.73)')
  fade.addColorStop(.66, 'rgba(14,18,17,.45)')
  fade.addColorStop(1, 'rgba(14,18,17,0)')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 128, 128)
  const shade = new T.Mesh(
    new T.PlaneGeometry(27, 20),
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(shadeCanvas),
      transparent: true,
      depthWrite: false,
    }),
  )
  shade.rotation.x = -Math.PI / 2
  world.add(shade)
  const hill = new T.Group()
  world.add(hill)
  const ground = new T.Mesh(
    new T.CircleGeometry(1300, 64),
    new T.MeshStandardMaterial({ color: 0x63774e }),
  )
  ground.rotation.x = -Math.PI / 2
  hill.add(ground)
  for (let i = 0; i < 44; i++) {
    const a = i * 2.4, r = 255 + 50 * Math.sin(i)
    const mountain = new T.Mesh(
      new T.SphereGeometry(1, 14, 10),
      new T.MeshStandardMaterial({ color: 0x526960, flatShading: true }),
    )
    mountain.scale.set(98, 57 + 45 * Math.sin(13 * i), 112)
    mountain.position.set(r * Math.cos(a), -14, r * Math.sin(a))
    hill.add(mountain)
  }
  const grounds = new T.Group()
  let terrain
  const surroundings = makeLandscape(landscape, dusk)
  const shrine = buildPlatform()
  grounds.add(shrine.platform)
  const tiles = []
  let loaded = false
  const status = document.getElementById('status')
  let progress = 'Loading Chichén Itzá…'
  async function loadSite() {
    const controller = new AbortController()
    let timer
    function timeout() {
      clearTimeout(timer)
      timer = setTimeout(() => controller.abort(), 30000)
    }
    timeout()
    let buffer
    try {
      const response = await fetch(modelURL, { signal: controller.signal })
      if (!response.ok) {
        throw new Error('Site request failed (' + response.status + ')')
      }
      if (!response.body) throw new Error('No site data received')
      const total = Number(response.headers.get('content-length'))
      let count = 0
      const stream = response.body.pipeThrough(
        new TransformStream({
          transform(chunk, dest) {
            timeout()
            count += chunk.length
            progress = 'Loading Chichén Itzá… ' +
              (total
                ? Math.min(100, Math.round(100 * count / total)) + '%'
                : (count / 1e6).toFixed(1) + ' MB')
            dest.enqueue(chunk)
          },
        }),
      )
      buffer = await new Response(stream).arrayBuffer()
    } finally {
      clearTimeout(timer)
    }
    progress = 'Preparing the grounds…'
    if (new Uint8Array(buffer)[0] === 31) {
      if (typeof DecompressionStream === 'undefined') {
        throw new Error(
          'This browser cannot decompress the model. Try a current browser.',
        )
      }
      buffer = await new Response(
        new Blob([buffer]).stream().pipeThrough(
          new DecompressionStream('gzip'),
        ),
      ).arrayBuffer()
    }
    const model = (await new GLTFLoader().parseAsync(buffer, '')).scene
    terrain = await surroundings
    const shadeMap = forestShade(model)
    model.traverse((o) => {
      if (/Tzompantli/i.test(o.name)) o.visible = false
      renderSurface(o, shadeMap, dusk, terrain)
      if (o.isMesh && /Forest|canopy|Understory/i.test(o.name)) {
        o.geometry.computeBoundingSphere()
        tiles.push(o)
      }
    })
    // Keep the underlying glTF group intact for inspection and export.
    grounds.add(...model.children.slice(), terrain.mesh)
    loadLocalMap(terrain.uniforms).catch(() => {})
    understory(grounds, trail)
    loaded = true
  }
  world.add(grounds)
  const globe = new T.Mesh(
    new T.SphereGeometry(earthRadius, 384, 192),
    new T.MeshBasicMaterial(),
  )
  globe.material.map = new T.TextureLoader().load(earthURL)
  globe.material.map.colorSpace = T.SRGBColorSpace
  world.add(globe)
  const ship = boat.ship
  const naut = shipVoice(boat)
  const choir=singers(naut.unlock)
  const steps=rampSounds(naut.unlock)
  world.add(ship, lula)
  ship.scale.set(unit * hullLengthScale, unit, unit)
  ship.rotation.set(0, Math.PI, 0)
  lulaLight.intensity = 0
  for (const p of cast) world.add(p.root, p.shadow)
  const airport = at(route.airport, .09),
    cenote = at(route.cenote),
    temple = at(route.temple),
    rim = at(route.rim)
  const trail = route.walk.map((point) => at(point, .095))
  const cumulative = [0]
  for (let i = 1; i < trail.length; i++) {
    cumulative.push(cumulative[i - 1] + trail[i].distanceTo(trail[i - 1]))
  }
  const stop = cumulative[
    route.walk.findIndex((p) => p[0] === route.rim[0] && p[1] === route.rim[1])
  ]
  const finish = cumulative.at(-1)
  function pointAt(distance) {
    const d = clamp(distance, 0, finish)
    let j = 1
    while (j < cumulative.length - 1 && d > cumulative[j]) j++
    return trail[j - 1].clone().lerp(
      trail[j],
      (d - cumulative[j - 1]) / (cumulative[j] - cumulative[j - 1]),
    )
  }
  function direction(d) {
    return pointAt(d + 3).sub(pointAt(d - 3)).normalize()
  }
  const departure = v(0, 0, 0)
  const east = v(1, 0, 0)
  const flightDir = v(-Math.cos(.24435), 0, -Math.sin(.24435))
  const airportYaw = Math.atan2(-flightDir.z, flightDir.x)
  const seaLevel = earthRadius
  function geo(lat, lon) {
    const a = lat * Math.PI / 180, b = lon * Math.PI / 180
    return v(Math.cos(a) * Math.cos(b), Math.sin(a), -Math.cos(a) * Math.sin(b))
  }
  const start = geo(40.3356, -105.585), end = geo(20.689730, -88.566817)
  const axis = start.clone().cross(end).normalize(), angle = start.angleTo(end)
  // Stay in the same level chase frame. Rotate Earth under the ship,
  // so changing from local metres to the globe never rotates the viewer.
  const air = new T.Color(.71, .818, .89)
  const orbitSky = new T.Color(0x06101b)
  globe.material.fog = false
  globe.material.transparent = true
  globe.material.depthWrite = false
  globe.renderOrder = -10
  function airborne(p, cloud) {
    const radial = start.clone().applyAxisAngle(
      axis,
      angle * smoothstep(p, 0, 1),
    )
    const ahead = axis.clone().cross(radial).normalize()
    const basis = new T.Matrix4().makeBasis(
      ahead,
      radial,
      ahead.clone().cross(radial),
    )
    ship.position.set(0, 0, 0)
    globe.quaternion.setFromRotationMatrix(basis).invert().premultiply(
      ship.quaternion,
    )
    globe.position.set(
      0,
      -seaLevel - 120000 - 490000 * Math.sin(p * Math.PI),
      0,
    )
    globe.material.opacity = 1 - cloud
    world.background = orbitSky.clone().lerp(air, cloud)
  }
  const { cockpit, needles, helmDisplays, scienceStation } = boat.cabin
  ship.add(cockpit)
  const seating=passengerSeats(cockpit,cast,hullLengthScale)
  boat.boarding.assembly.traverse((part) => {
    if (part.isPointLight) part.intensity = 1.2
  })
  const ladderBack = new T.Mesh(
    new T.BoxGeometry(.67, .91, .018),
    new T.MeshStandardMaterial({ color: 0x395966, roughness: .72 }),
  )
  ladderBack.position.set(-.54, -.115, -.426)
  cockpit.add(ladderBack)
  cockpit.traverse((part) => {
    if (part.material?.name === 'White cabin wall panels') {
      part.material.color.set(0x65747b)
    }
  })
  const cover = cockpit.getObjectByName('Interior boarding hatch cover')
  // A wordless navigation monitor follows the same ground track as the window.
  const chart = document.createElement('canvas')
  chart.width = 256
  chart.height = 192
  const pen = chart.getContext('2d')
  const map = new T.CanvasTexture(chart)
  map.colorSpace = T.SRGBColorSpace
  const monitor = helmDisplays.navigation.material
  monitor.map = map
  monitor.color.set(0xffffff)
  const horizon = document.createElement('canvas')
  horizon.width = 128
  horizon.height = 80
  const horizonPen = horizon.getContext('2d')
  const horizonTexture = new T.CanvasTexture(horizon)
  horizonTexture.colorSpace = T.SRGBColorSpace
  helmDisplays.flight.material.map = horizonTexture
  helmDisplays.flight.material.color.set(0xffffff)
  scienceStation.panel.material = new T.MeshBasicMaterial({
    map: globe.material.map,
  })
  let pan = 0, tilt = 0
  const flying = () => !manual && t >= 22 && t <= 56
  function pilot(t, toe, returning = false) {
    // Keep the same local approach to the hatch at both runway headings.
    const beside = (x,y,z) => returning
      ? toe.clone().add(v(-x,y,-z).applyQuaternion(ship.quaternion))
      : offset(toe,x,y,z)
    const enter = smoothstep(t, 16, 22), leave = smoothstep(t, 56, 61)
    const local = (x, y, z) => ship.localToWorld(v(x, y, z))
    const eye = beside(4.3, 1.19, 2.5)
    const aim = beside(0, .88, -1.95)
    const forward = aim.clone().sub(eye).normalize()
    const climb = t < 40 ? t : 22 - (t - 56) * 1.2
    const withdrawal = smoothstep(t, 59, 61)
    eye.addScaledVector(v(.7, .74, 3.5), withdrawal)
    camera.near += 3.1 * smoothstep(climb, 17.18, 17.65) *
        (1 - smoothstep(climb, 17.68, 18.08)) +
      .54 * smoothstep(climb, 17.6, 18.03) *
        (1 - smoothstep(climb, 18.1, 18.59))
    const ladder = smoothstep(climb, 18.6, 20.5)
    const cross = smoothstep(climb, 20.5, 22)
    const board = smoothstep(t, 4, 9)
    eye.lerp(beside(5.1, 1.67, 8.2), 1 - board)
    forward.lerp(beside(-.4, 1.02, 3.3).sub(eye).normalize(), 1 - board)
    if(returning && t<5){
      const parting=1-smoothstep(t,.75,5)
      eye.lerp(beside(4.6,1.72,9.2),parting)
      forward.lerp(beside(-.44,.92,3.7).sub(eye).normalize(),parting)
    }
    // Align with the stairs before entering the narrow ventral opening.
    eye.lerp(local(-.54, -.695, -2.18), smoothstep(climb, 16, 17.1))
    eye.lerp(local(-.54, -.535, -.70), smoothstep(climb, 17, 18.34))
    eye.lerp(local(-.54, -.395, -.70), smoothstep(climb, 18.11, 18.6)).lerp(
      local(-.54, .91, -.69),
      ladder,
    )
    eye.y += .48 * Math.exp(-(((climb - 17.68) / .26) ** 2))
    forward.lerp(
      v(0, .13, 1).applyQuaternion(ship.quaternion),
      smoothstep(climb, 16, 17.12),
    )
    forward.lerp(
      v(0, .975, .23).applyQuaternion(ship.quaternion),
      smoothstep(climb, 17.94, 18.61),
    )
    forward.lerp(
      v(1, -.04, .18).applyQuaternion(ship.quaternion),
      smoothstep(climb, 19.54, 20.64),
    )
    const target = v()
    setWindowCamera(camera, cockpit, 'cockpit', target)
    camera.up.copy(up).applyQuaternion(ship.quaternion)
    if (camera.aspect < .85) {
      camera.position.copy(local(.34, .9, 0))
      target.copy(local(.97, .70, 0))
    }
    // Raise the sight line above the instruments for a clear view of the runway.
    camera.position.addScaledVector(camera.up, .74)
    target.addScaledVector(camera.up, 1.15)
    eye.lerp(camera.position, cross)
    forward.lerp(target.sub(camera.position).normalize(), cross)
    // The camera moves up the centre aisle. Hold the aft pair in frame
    // before bringing the front two chairs into the foreground.
    const inCabin=seating?smoothstep(t,20,20.55)*(1-smoothstep(t,21.67,22)):0
    const pullBack=smoothstep(t,20.94,21.31)
    if(inCabin){
      const vantage=local(lerp(.13,1.02,pullBack),lerp(.63,.89,pullBack),0)
      const aim=local(lerp(-.43,.19,pullBack),.476,0)
      const turn=v(0,0,1).applyQuaternion(ship.quaternion)
      const look=aim.sub(vantage).normalize()
      eye.lerp(vantage,inCabin)
      forward.lerp(look,inCabin).addScaledVector(turn,Math.sin(inCabin*Math.PI)*.93).normalize()
    }
    if (t >= 61) {
      eye.copy(offset(toe, 5, 1.93, 6))
      forward.copy(offset(toe, 0, .9, -.4)).sub(eye).normalize()
    } else if (t > 56) {
      forward.lerp(offset(toe, 0, .9, -.4).sub(eye).normalize(), withdrawal)
    }
    camera.fov = lerp(
      camera.fov,
      camera.aspect < .85 ? 74 : 70,
      enter * (1 - leave),
    )
    if(inCabin){
      const angle=2*Math.atan(lerp(.635,.58,pullBack)/Math.max(.25,camera.aspect))*180/Math.PI
      camera.fov=lerp(camera.fov,Math.max(lerp(38,47,pullBack),angle),inCabin)
    }
    camera.updateProjectionMatrix()
    face(eye, eye.clone().add(forward))
    if (flying()) {
      const settle = 1 - smoothstep(t, 54, 56)
      camera.rotateY(pan * settle)
      camera.rotateX(tilt * settle)
    }
    const p = clamp((t - 25) / 16, 0, 1)
    const pitch = Math.asin(v(1, 0, 0).applyQuaternion(ship.quaternion).y)
    horizonPen.fillStyle = '#509bc4'
    horizonPen.fillRect(0, 0, 128, 80)
    horizonPen.fillStyle = '#ab7650'
    horizonPen.fillRect(0, 40 + pitch * 55, 128, 80)
    horizonPen.fillStyle = '#fff4cd'
    horizonPen.fillRect(0, 39 + pitch * 55, 128, 2)
    if (naut.active==='approach') {
      horizonPen.fillStyle='#ffcb68'
      horizonPen.beginPath()
      horizonPen.arc(64,40+pitch*55,3+7*naut.listening,0,2*Math.PI)
      horizonPen.fill()
    }
    horizonTexture.needsUpdate = true
    needles.speed.rotation.z = 2.35 -
      4.7 *
        (.18 * (smoothstep(t, 20, 25) - smoothstep(t, 43, 56)) +
          .82 * 4 * p * (1 - p))
    needles.throttle.rotation.z = 2.35 -
      4.4 * (smoothstep(t, 19, 24) - smoothstep(t, 34, 55))
    const ground = start.clone().applyAxisAngle(
      axis,
      angle * smoothstep(p, 0, 1),
    )
    const img = globe.material.map.image
    if (img && img.width) {
      const x = .5 - Math.atan2(ground.z, ground.x) / (2 * Math.PI)
      const y = .5 - Math.asin(ground.y) / Math.PI
      pen.drawImage(
        img,
        (x - .08) * img.width,
        (y - .12) * img.height,
        .16 * img.width,
        .24 * img.height,
        0,
        0,
        256,
        192,
      )
      map.needsUpdate = true
    }
  }
  const credits = document.querySelector('footer')
  let showCredits = false
  const dogs = [trailDog(world, false), trailDog(world, true)]
  const guide = makeGuide(workshop)
  dressActor(guide, docent.puppet)
  if (guide.printPose) guide.root.add(guide.shadow)
  dogs.forEach((dog, i) => dressDog(dog, i ? 'pied' : 'sand'))
  world.add(guide.root)
  const moments = {
    seats: 20.55,
    return: 250,
    guide: 69,
    dogs: 126,
    boarding: 0,
    flight: 22,
    landing: 41,
    walk: 70,
    cenote: 105,
    ballgame: 144,
    tzompantli: 168,
    temple: 193,
    equinox: 202,
  }
  const little=document.body.hasAttribute('data-little')
  const tv = !little && params.has('stage')
  const initial = tv ? null : params.get('view')
  const demo = document.body.hasAttribute('data-demo') && !tv && (!initial || initial==='return') && !params.has('still') && !params.has('studio')
  const session = document.body.hasAttribute('data-missions') && !tv
  let waitingToBoard = demo || session
  let liveReader=false
  const lastFrame = 284
  let returnAfter=Infinity
  let focus, selectedVoice, reopen, endTime = lastFrame, sceneStart = 0, stopAt = Infinity
  const pauses = {light:227, water:112.9, dogs:129, ball:161.8}
  let finished = false, invitation = false, longPress, exploring = false
  function returnToDesk(){
    if (!reopen || waitingToBoard) return
    clearTimeout(longPress)
    tap = null
    fingers.clear()
    last = null
    waitingToBoard = paused = true
    quiet()
    choir.stop()
    naut.hush()
    reopen()
  }
  let t = clamp(Number(params.get('time') ?? moments[initial] ?? 0), 0, lastFrame)
  let holdSeats = initial==='seats' && !!seating
  let paused = waitingToBoard || params.has('still'), manual = false, prior = null
  let center = cenote.clone(), orbit = 0, elevation = 1, distance = 80
  function view(target, az, el, r) {
    manual = true
    paused = true
    center.copy(target)
    orbit = az
    elevation = el
    distance = r
  }
  function aerial() {
    view(v(0, 0, -212), 1.2, 1.51, Math.max(1230, 830 / camera.aspect))
  }
  function frame() {
    camera.aspect = innerWidth / innerHeight
    camera.fov = camera.aspect < 1
      ? Math.min(105, 2 * Math.atan(.59 / camera.aspect) * 180 / Math.PI)
      : 48
    camera.updateProjectionMatrix()
  }
  frame()
  if (initial === 'map') aerial()
  if (initial === 'temple') view(at(route.temple, 11), Math.PI + .68, .43, 117)
  if (initial === 'airport') view(airport, 1.7, .69, 227)
  if (initial === 'cenote') view(at(route.cenote, -7), Math.PI, 1.02, 88)
  // Physical puppet stage. A cue may animate inside one setting, never
  // advance the story. The final cue uses the journey's equinox shader.
  const settings = [[64, 68], [103, 114], [147, 167.8], [197, 205], [206, 232]]
  let setting = 0
  function selectStage(index) {
    setting = clamp(index, 0, settings.length - 1)
    t = settings[setting][0]
    paused = true
    prior = null
  }
  function stageAction() {
    if (t >= settings[setting][1]) selectStage(setting)
    paused = !paused
  }
  if (tv) {
    selectStage(Number.parseInt(params.get('stage'), 10) - 1 || 0)
    canvas.style.cursor = 'none'
    let lastCue=-Infinity
    const setup=stageCamera(point=>{
      if(!loaded||performance.now()-lastCue<1400||document.querySelector('dialog[open]'))return
      lastCue=performance.now()
      if(setting===1){
        const ring=document.createElement('div')
        const x=canvas.style.transform?1-point.x:point.x
        ring.style.cssText='position:fixed;pointer-events:none;border:2px solid #d3ffff;border-radius:50%;width:12vw;height:4vw;left:'+(36+x*16)+'%;top:'+(47+point.y*12)+'%'
        document.body.append(ring)
        const wave=ring.animate([{transform:'scale(.1)',opacity:.98},{transform:'scale(1.6)',opacity:0}],{duration:1350,easing:'ease-out'})
        wave.onfinish=()=>ring.remove()
      }else if(paused)stageAction()
    })
    if(params.has('camera'))setup()
    if (params.has('mirror')) canvas.style.transform = 'scaleX(-1)'
  }
  if (tv && params.has('linen')) {
    const light = document.createElement('div')
    light.style.cssText =
      'position:fixed;inset:0;pointer-events:none;background:linear-gradient(transparent 42%,rgba(255,225,171,.18) 61%,rgba(255,227,179,.74) 85%,#ffe7bd 100%)'
    document.body.insertBefore(light, credits)
  }
  const speech = window.speechSynthesis
  let mayaMode = params.has('studio') || params.get('lang') === 'yua'
  let lang = mayaMode
    ? 'yua-MX'
    : params.get('lang') === 'es'
    ? 'es-MX'
    : 'en-US'
  const maya = prepareMaya(params, recordings)
  document.getElementById('language-credit').insertAdjacentHTML('beforebegin','<p>Nautilus speaks in marimba. The crew sings wordless replies. Both adapt excerpts from the theme of Mozart’s Twelve Variations, K. 265, Breitkopf &amp; Härtel, 1878. Synthesized wooden bars.</p>')
  const fullCues = [...tour,
    [5,'Lula busca una serpiente hecha de luz. ¿Nos ayudan a encontrarla?', 'Lula is looking for a serpent made of light. Will you help her find it?'],
    [15,'Suban conmigo. Vamos a mirar por la ventana.', 'Climb aboard with me. Let’s look out the window.'],
    [20.65,'¡A sus asientos! Pip y Bruno atrás. Mimo y Lula delante.', 'Pip and Bruno in the back. Mimo and Lula up front.'],
    [32,'Sigan la curva de la Tierra con la mano.', 'Trace the curve of the Earth with your hand.'],
    [54,`Ya estamos en tierra. Vamos a conocer a ${docent.name}.`, `We’ve landed. Let’s go meet ${docent.name}.`],
    [162,'¿Pueden seguir la pelota con la mirada?', 'Can your eyes follow the bouncing ball?'],
    [237,'¡Lula encontró su serpiente de luz!', 'Lula found her serpent of light!']
  ].sort((a,b)=>a[0]-b[0])
  let cues = mayaMode ? prompts : demo ? fullCues : tour
  function launchMission(id,language,voice,travel) {
    exploring=false
    focus=id
    mayaMode=language==='yua'
    lang=mayaMode?'yua-MX':language==='es'?'es-MX':'en-US'
    liveReader=language==='live'||language==='sing'
    selectedVoice=voice
    spoken=language!=='silent'
    choir.configure(spoken && language!=='live' && document.getElementById('crew-song').checked,language==='sing')
    naut.enable(spoken && document.getElementById('ship-talk').checked && (travel || id==='all'))
    blocked=retried=finished=invitation=waitingToBoard=showCredits=false
    sceneStart=missions[id][1]
    returnAfter=travel && id!=='all' ? missions[id][2] : Infinity
    endTime=travel ? lastFrame : missions[id][2]
    const questions = {
      light:[5,'¿Puede cambiar de forma una sombra?', 'Can a shadow change shape?'],
      water:[5,'¿Qué vemos cuando el agua está quieta?', 'What can we see when the water is still?'],
      dogs:[5,'¿Cómo nos saluda un perro?', 'How does a dog say hello?'],
      ball:[5,'¿Adónde irá la pelota?', 'Where will the ball go?']
    }
    cues=mayaMode?prompts:fullCues.map(c=>c[0]===5 && questions[id]?questions[id]:c)
    if(id!=='all'){
      cues=cues.filter(c=>c[0]<94 || (c[0]>=sceneStart && c[0]<missions[id][2]) || (travel && c[0]>=250))
      if(!mayaMode && id==='dogs')cues=cues.map(c=>c[0]===126?
        [126,'Una patita. ¿Cómo saludas tú?', 'A paw! How do you say hello?']:c)
      if(!mayaMode && id==='water')cues=cues.map(c=>c[0]===111?
        [109,'¿Qué colores ves en el agua?', 'What colors can you see in the water?']:c)
      if(!mayaMode && !travel && id==='light')cues=cues.map(c=>c[0]===242?
        [242,'Volvamos a los bloques. ¿Dónde pondrías la luz?', 'Back to the blocks. Where would you put the light?']:c)
    }
    stopAt=pauses[id] ?? Infinity
    quiet()
    go(travel?0:sceneStart)
  }
  function resumeMission(){
    if (finished) {
      finished=false
      stopAt=pauses[focus] ?? Infinity
      quiet()
      go(sceneStart)
    } else if(invitation){
      invitation=false
      paused=false
      prior=null
    } else paused=!paused
  }
  const player = new Audio()
  let spoken = !tv && !params.has('silent'), lastLine = -1, blocked = false
  let pending = null, retried = false
  function quiet() {
    lastLine = -1
    if (pending) {
      const clip = pending === player
      pending = null
      if (clip) player.pause()
      else speech?.cancel()
    }
  }
  function narrate() {
    if (
      liveReader || !spoken || (blocked && !retried) || manual || paused || document.hidden ||
      t >= lastFrame ||
      maya.panel.open
    ) return
    if(session && sceneStart > 0 && t >= sceneStart && !cues.some(c=>c[0]>=sceneStart && c[0]<=t))return
    const i = cues.findLastIndex(([when]) => t >= when)
    if (i === lastLine || i < 0) return
    quiet()
    lastLine = i
    const [when, local, english, , key] = cues[i]
    if (t - when > 5 && (t>=250 || cues[i + 1]?.[0] - t < 4)) return
    const src = (mayaMode && maya.takes.get(when)) || recordings[key]
    if (src) {
      player.src = src
      pending = player
      player.onended = () => {
        if (pending === player) pending = null
      }
      player.play().then(() => {
        if (pending === player) blocked = false
      }).catch((error) => {
        if (pending === player && error.name !== 'AbortError') {
          pending = null
          blocked = true
        }
      })
      return
    }
    if (!speech || !window.SpeechSynthesisUtterance) return
    const voice = session ? selectedVoice : mayaMode ? maya.voices()[0] : null
    if ((session || mayaMode) && !voice) return
    const line = new SpeechSynthesisUtterance(
      mayaMode || lang === 'es-MX' ? local : english,
    )
    if (voice) line.voice = voice
    pending = line
    line.lang = voice?.lang || lang
    line.rate = .91
    line.onstart = () => {
      if (line === pending) blocked = false
    }
    line.onerror = (error) => {
      if (line === pending) {
        blocked = !error || error.error === 'not-allowed'
        pending = null
      }
    }
    line.onend = () => {
      if (line === pending) pending = null
    }
    try {
      speech.speak(line)
    } catch {
      pending = null
      blocked = true
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) quiet()
  })
  function toggleVoice() {
    blocked = false
    spoken = !spoken
    quiet()
    if (spoken) narrate()
  }
  function go(n) {
    manual = false
    paused = false
    t = n
    prior = null
    choir.stop()
    naut.hush()
    if (loaded) narrate()
  }
  addEventListener('keydown', (e) => {
    if (little || waitingToBoard || e.repeat || maya.panel.open || document.querySelector('dialog[open]')) {
      return
    }
    if(session){
      if(e.code==='Escape') returnToDesk()
      if(e.code==='Space'){e.preventDefault();resumeMission()}
      if(e.code==='KeyH')showCredits=!showCredits
      if(e.code==='KeyV')toggleVoice()
      return
    }
    if (tv) {
      if (e.code === 'KeyH') showCredits = !showCredits
      else if (e.code === 'ArrowLeft') selectStage(setting - 1)
      else if (e.code === 'ArrowRight') selectStage(setting + 1)
      else if (/^Digit[1-5]$/.test(e.code)) {
        selectStage(Number(e.code.slice(-1)) - 1)
      } else if (e.code === 'Space') stageAction()
      else if (e.code === 'KeyM') {
        canvas.style.transform = canvas.style.transform ? '' : 'scaleX(-1)'
      } else if (e.code === 'KeyF') {
        if (document.fullscreenElement) document.exitFullscreen()
        else document.documentElement.requestFullscreen?.().catch(() => {})
      } else return
      e.preventDefault()
      return
    }
    const chapters = {
      Digit0: 0,
      Digit1: 22,
      Digit2: 41,
      Digit3: 70,
      Digit4: 98,
      Digit5: 137,
      Digit6: moments.equinox,
      Digit8: moments.dogs,
      Digit9: moments.tzompantli,
      Digit7: moments.ballgame,
    }
    if (e.code in chapters) go(chapters[e.code])
    if (e.code === 'KeyV') toggleVoice()
    if (e.code === 'KeyG') go(moments.guide)
    if (e.code === 'KeyA') aerial()
    if (e.code === 'KeyC') view(at(route.cenote, -7), Math.PI, 1.02, 88)
    if (e.code === 'KeyT') view(at(route.temple, 11), Math.PI + .68, .43, 117)
    if (e.code === 'KeyR') view(airport, 1.7, .69, 227)
    if (e.code === 'KeyH') showCredits = !showCredits
    if (e.code === 'Space') {
      if (manual) {
        manual = false
        paused = false
      } else paused = !paused
    }
    if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
      t = clamp(t + (e.code === 'ArrowRight' ? 5 : -5), 0, lastFrame)
      manual = false
    }
  })
  let last = null
  const fingers = new Map()
  let pinch = 0
  let tap = null
  canvas.onpointerup = (e) => {
    if(tap && !tv && !manual && !paused && spoken && (t<16 || (t>60 && t<69) || (t>250 && t<266)) &&
      Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<12 && naut.answer(e,camera)){
      clearTimeout(longPress)
      tap=null
      return
    }
    if(session){
      clearTimeout(longPress)
      if(!exploring && !waitingToBoard && tap && Math.hypot(e.clientX-tap.x,e.clientY-tap.y)<12)resumeMission()
      exploring=false
      tap=null
      return
    }
    if (tv) {
      if(document.querySelector("dialog[open]")){tap=null;return}
      if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 12) {
        const fraction = e.clientX / innerWidth
        if (fraction < .25) selectStage(setting - 1)
        else if (fraction > .75) selectStage(setting + 1)
        else stageAction()
      }
      tap = null
      return
    }
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 5) {
      if (
        spoken && !retried && !manual && !paused && t < lastFrame &&
        (blocked || pending && pending !== player && !speech?.speaking)
      ) {
        quiet()
        if (initial === 'guide' && t >= 69 && t < 83) t = 69
        retried = true
        blocked = false
        narrate()
      } else if (manual) {
        manual = false
        paused = false
      } else if (t >= lastFrame) {
        go(
          ['guide', 'ballgame', 'equinox', 'dogs', 'tzompantli', 'return'].includes(
              initial,
            )
            ? moments[initial]
            : 0,
        )
      } else paused = !paused
    }
    if (!paused && loaded) narrate()
    tap = null
  }
  function unlock() {
    if (!manual) {
      view(
        t >= 168 && t < 182
          ? shrine.center
          : t >= 144 && t < 168
          ? court.position
          : t < 85
          ? airport
          : t < 137
          ? at(route.cenote, -7)
          : at(route.temple, 11),
        Math.PI,
        .86,
        99,
      )
    }
  }
  canvas.onpointerdown = (e) => {
    if(waitingToBoard)return
    if(session){
      clearTimeout(longPress)
      if(!e.isPrimary){tap=null;return}
      longPress=setTimeout(returnToDesk,1000)
    }
    tap = fingers.size ? null : { x: e.clientX, y: e.clientY }
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId, [e.clientX, e.clientY])
    last = [e.clientX, e.clientY, e.button]
    if (fingers.size === 2) {
      const [a, b] = Array.from(fingers.values())
      pinch = Math.hypot(a[0] - b[0], a[1] - b[1])
    }
  }
  canvas.onpointermove = (e) => {
    if(session && tap && e.isPrimary && (exploring || Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>12)){
      clearTimeout(longPress)
      if(focus==='light' && t>=206 && !waitingToBoard){
        if(!exploring)quiet()
        exploring=true
        paused=invitation=true
        finished=false
        stopAt=Infinity
        t=206+32.8*clamp(e.clientX/innerWidth,0,1)
        lastLine=cues.findLastIndex(([when])=>when<=t)
      }
    }
    if (session || tv || !last || !fingers.has(e.pointerId)) return
    fingers.set(e.pointerId, [e.clientX, e.clientY])
    if (flying()) {
      const dx = e.clientX - last[0], dy = e.clientY - last[1]
      if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 5) return
      tap = null
      pan = clamp(pan + dx * .005, -1.5, 1.5)
      tilt = clamp(tilt + dy * .004, -.54, .54)
      last = [e.clientX, e.clientY, e.button]
      return
    }
    if (fingers.size === 2) {
      unlock()
      const [a, b] = Array.from(fingers.values())
      const next = Math.hypot(a[0] - b[0], a[1] - b[1])
      if (next > 0 && pinch > 0) {
        distance = clamp(distance * pinch / next, 35, 2500)
      }
      pinch = next
      return
    }
    const dx = e.clientX - last[0], dy = e.clientY - last[1]
    if (
      !dx && !dy || tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 5
    ) return
    tap = null
    unlock()
    if (e.shiftKey || last[2] === 2) {
      const rate = distance / innerHeight
      center.x += rate * (-dx * Math.cos(orbit) + dy * Math.sin(orbit))
      center.z += rate * (dx * Math.sin(orbit) + dy * Math.cos(orbit))
      center.x = clamp(center.x, -2400, 2400)
      center.z = clamp(center.z, -2400, 2400)
    } else {
      orbit -= dx * .006
      elevation = clamp(elevation + dy * .005, .12, 1.555)
    }
    last = [e.clientX, e.clientY, last[2]]
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onlostpointercapture = (e) => {
    clearTimeout(longPress)
    exploring=false
    fingers.delete(e.pointerId)
    const remaining = Array.from(fingers.values())[0]
    last = remaining ? [...remaining, 0] : null
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    if(session)return
    if (tv) return
    unlock()
    distance = clamp(distance * Math.exp(e.deltaY * .001), 35, 2500)
  }
  function face(eye, target) {
    camera.position.copy(eye)
    camera.lookAt(target)
  }
  function tripod(target, az, el, r) {
    face(
      offset(
        target,
        r * Math.cos(el) * Math.sin(az),
        r * Math.sin(el),
        r * Math.cos(el) * Math.cos(az),
      ),
      target,
    )
  }
  function stair(e, h, n) {
    return offset(
      temple,
      .913545 * e + .406737 * n,
      h,
      .406737 * e - .913545 * n,
    )
  }
  // Zero declination, with compressed afternoon and sunset hour angles.
  function sunlight(t) {
    const approach = smoothstep(t, 120, 167)
    const lat = 20.68 * Math.PI / 180
    const hour =
      (45 + 25 * smoothstep(t, 168, 195) + 47 * smoothstep(t, 195, 226)) *
      Math.PI / 180
    const direction = dusk.solar.value.set(
      -Math.sin(hour),
      Math.cos(lat) * Math.cos(hour),
      Math.sin(lat) * Math.cos(hour),
    )
    const evening = dusk.evening.value = .36 * approach +
      .64 * smoothstep(t, 182, 209)
    dusk.descent.value = 1.08 * smoothstep(t, 168, 192)
    dusk.reveal.value = smoothstep(t, 159, 168) * (1 - smoothstep(t, 196, 204))
    sun.position.set(-35, 61, 19).lerp(
      direction.clone().multiplyScalar(80),
      approach,
    )
    sun.color.set(0xfff0d6).lerp(new T.Color(0xff752c), evening)
    sun.intensity = (2.24 + .55 * approach) * (1 - smoothstep(t, 202, 211))
    hemi.intensity = 1.42 - .91 * evening
    mist.color.set(0xbccebc).lerp(new T.Color(0xe39177), evening)
  }
  // Court centre and bearing match Gran Juego de Pelota in build_chichen_grounds.py.
  const court = new T.Group()
  court.position.set(-146.164, .118, -195.895)
  court.rotation.y = -(90 + 16) * Math.PI / 180
  grounds.add(court)
  const courtPoint = (x, y, z) =>
    v(x, y, z).applyQuaternion(court.quaternion).add(court.position)
  function prop(geometry, color, x, y, z) {
    const mesh = new T.Mesh(
      geometry,
      new T.MeshStandardMaterial({ color, roughness: .94 }),
    )
    mesh.position.set(x, y, z)
    court.add(mesh)
    return mesh
  }
  const sand = prop(new T.BoxGeometry(136, .16, 28.98), 0xb9a47b, 0, -.08, 0)
  const colors = new T.BufferAttribute(
    new Float32Array(sand.geometry.attributes.position.count * 3),
    3,
  )
  for (let i = 0; i < colors.count; i++) {
    colors.setXYZ(i, ...sand.material.color.toArray())
  }
  sand.geometry.setAttribute('color', colors)
  renderSurface(sand, null, dusk)
  for (const side of [-1, 1]) {
    const ring = prop(
      new T.TorusGeometry(.52, .21, 12, 40),
      0xa7977e,
      0,
      6.2,
      side * 13.94,
    )
    ring.rotation.y = Math.PI / 2
    for (let i = -22; i <= 22; i++) {
      prop(
        new T.BoxGeometry(2.98, .72, 1.42),
        i % 2 ? 0xa4957d : 0x988974,
        i * 3,
        .36,
        side * 13.84,
      )
    }
  }
  const rubber = prop(new T.SphereGeometry(.126, 28, 18), 0x302526, 0, 0, 0)
  const ballShade = prop(new T.SphereGeometry(1, 20, 10), 0x503f31, 0, 0, 0)
  ballShade.material.transparent = true
  const players = [[-1.68, .48], [0, -1.36], [1.68, .48]]
  function rally(second) {
    const clock = clamp((second - 3) / 1.55, 0, 12)
    const pass = Math.min(11, Math.floor(clock)), u = clock - pass
    const order = [0, 2, 1, 0, 1, 2]
    const from = order[pass % 6], to = order[(pass + 1) % 6]
    const contact = (i) =>
      v(i === 1 ? .21 : players[i][0] * .806, .46 * cast[i].size, players[i][1] * .79)
    // Slow motion. The second arc loses height after the rubber ball bounces.
    const arc = u < .57 ? u / .57 : (u - .57) / .43
    const height = u < .57
      ? lerp(contact(from).y, .126, arc)
      : lerp(.126, contact(to).y, arc)
    const ball = rubber.position.copy(contact(from)).lerp(contact(to), u)
    ball.y = height + (u < .57 ? 3.98 : 2.26) * arc * (1 - arc)
    const rest = smoothstep(second, 21.6, 23.5)
    // Enter on a bouncing feed toward Pip. The final return loses energy
    // through successively shorter flights before rolling to a stop.
    if (second < 3) {
      const feed = second / 3
      ball.x = lerp(2.9, contact(0).x, feed)
      const sinceBounce = second - 2.54
      ball.y = second < 1.4
        ? .126 + 5.1 * second * (1.4 - second)
        : sinceBounce < 0
        ? .126 + 5.1 * (second - 1.4) * -sinceBounce
        : lerp(.126, contact(0).y, sinceBounce / .46) +
          5.1 * sinceBounce * (.46 - sinceBounce)
    } else if (second > 21.6) {
      const elapsed = second - 21.6
      const roll = 1 - (1 - clamp(elapsed / 1.9, 0, 1)) ** 2
      ball.lerp(v(-.26, .126, .7), roll)
      if (elapsed < .56) {
        ball.y = lerp(contact(0).y, .126, elapsed / .56) +
          5.1 * elapsed * (.56 - elapsed)
      } else {
        let dt = elapsed - .56
        ball.y = .126
        for (const span of [.38, .22, .12, .06]) {
          if (dt <= span) {
            ball.y += 5.1 * dt * (span - dt)
            break
          }
          dt -= span
        }
      }
    }
    ballShade.position.set(ball.x, .006, ball.z)
    ballShade.scale.setScalar(.13 + .05 * ball.y)
    ballShade.scale.y = .005
    ballShade.material.opacity = .64 - .29 * ball.y
    const target = courtPoint(ball.x, ball.y, ball.z)
    for (const [i, p] of cast.entries()) {
      const [x, z] = players[i]
      const hit = Math.exp(-55 * (i === from ? u : i === to ? 1 - u : 1) ** 2) *
        smoothstep(second, 2.64, 3) * (1 - smoothstep(second, 21.6, 21.96))
      const sway = .085 * Math.sin(second * 4 + i) * (1 - hit)
      const foot = courtPoint(
        x * (1 - .065 * hit) + sway,
        .01,
        z * (1 - .10 * hit),
      )
      p.shadow.position.copy(foot)
      p.root.position.copy(foot)
      p.root.position.y += .065 * hit +
        .025 * Math.abs(Math.sin(second * 4 + i)) +
        .19 * rest * Math.abs(Math.sin(second * 7))
      const bearing = target.clone().sub(foot)
      const turn = i === 2 ? -1 : 1
      p.root.rotation.y = yaw(courtPoint(-x, 0, .9 - z).sub(court.position)) +
        turn * -.82 * hit
      p.body.rotation.z = turn * .28 * hit + sway
      const look = yaw(bearing) - p.root.rotation.y
      p.head.rotation.y = clamp(
        Math.atan2(Math.sin(look), Math.cos(look)),
        -.78,
        .78,
      )
      p.head.rotation.x = clamp((.78 - ball.y) * .53, -.37, .41)
      for (const k of [0, 1]) {
        const sign = k ? 1 : -1
        p.arms[k].rotation.z = sign * (.59 + .65 * hit + 1.63 * rest)
        p.arms[k].rotation.x = sign * sway * 3
        p.legs[k].rotation.x = sign * (sway * 3 + hit * .46)
        p.knees[k].rotation.x = .27 * hit
      }
    }
    lula.scale.setScalar(.46)
    lula.position.copy(
      courtPoint(.55 * ball.x, 1.67 + .12 * Math.sin(second * 5), -.64),
    )
    const wide = 1 - smoothstep(second, 0, 3)
    const range = Math.max(
      4.7,
      5.8 / (2 * camera.aspect * Math.tan(camera.fov * Math.PI / 360)),
    )
    face(
      courtPoint(
        .83 * Math.sin(second * .37) + wide * 16,
        1.32 + wide * 12,
        range + wide * 7,
      ),
      courtPoint(.16 * ball.x, .78 + wide * 1.6, .06),
    )
  }
  function draw(render = true) {
    drawScene(
      render,
      t - clamp(t - 144, 0, 38),
      t >= 144 && t < 168 ? t - 144 : null,
      t >= 168 && t < 182 ? t - 168 : null,
    )
  }
  function drawScene(render, t, play, visit) {
    // The ball court and platform add 38 seconds to the outer story clock.
    // Return to the same MM74 position at dusk, with the engines parked.
    const returning = !manual && t >= 250 - 38
    const elapsed = t - (250 - 38)
    sunlight(t)
    if (returning) {
      t = elapsed < 20 ? elapsed : Math.min(21.64,20+(elapsed-20)*.2)
      hemi.intensity = .96 + .38*smoothstep(t,16,20)
    }
    rubber.visible = ballShade.visible = play !== null && !manual
    frame()
    const home = t < 25 && !manual, space = t >= 25 && t < 41 && !manual
    hill.visible = home && !returning
    globe.visible = space
    grounds.visible = returning || !(home || space)
    skyGroup.visible = !space
    world.fog = mist
    world.background = space ? new T.Color(0x06101b) : background
    mist.density = manual
      ? .00018
      : home
      ? .003
      : t >= 41 && t < 56
      ? .0018
      : .0036
    const cloud = dusk.cloud.value = manual ? 0 : Math.max(
      1 - smoothstep(Math.abs(t - 25), .15, 2.8),
      1 - smoothstep(Math.abs(t - 41), .15, 2.8),
    )
    if (space) mist.density = 0
    if (cloud) {
      mist.color.lerp(air, cloud)
      mist.density = lerp(mist.density, .034, cloud)
    }
    cockpit.visible = !manual && t >= 16 && t < 61
    cover.visible = t >= 21 && t < 56.5
    boat.setCockpitHull(!manual && t >= 18.6 && t < 58.84)
    if (!flying()) {
      pan = 0
      tilt = 0
    }
    camera.near = cockpit.visible
      ? .035
      : manual
      ? clamp(distance * .002, .095, 4)
      : .095
    camera.far = space ? 15000000 : manual ? 14000 : 5500
    camera.up.copy(up)
    camera.updateProjectionMatrix()
    const underway = !manual && !returning && t >= 19 && t < 55
    boat.setUnderway(underway)
    // Evaluate the mechanisms from chapter time, including after seeking.
    if(returning && elapsed>=19){
      boat.boarding.setDeployed(true)
      boat.boarding.update(Infinity)
      boat.boarding.setDeployed(false)
      boat.boarding.update(elapsed-19)
    } else if (underway) {
      boat.boarding.setDeployed(true)
      boat.boarding.update(Infinity)
      boat.boarding.setDeployed(false)
      boat.boarding.update(t - 19)
    } else if (!home && !manual && t < 56.3) {
      boat.boarding.setDeployed(false)
      boat.boarding.update(Infinity)
      boat.boarding.setDeployed(true)
      boat.boarding.update(t - 55)
    } else boat.boarding.update(Infinity)
    boat.updateLandingGear(true)
    if (!manual && !returning) {
      boat.updateLandingGear(false, clamp(Math.min(t - 21, 55 - t), 0, .85))
    }
    ship.visible = home || space || manual || t < 81
    ship.rotation.set(
      0,
      manual || returning ? airportYaw : lerp(Math.PI, airportYaw, smoothstep(t, 25, 41)),
      0,
    )
    const groundY = wheelClearance * unit
    ship.position.copy(home && !returning ? departure : airport)
    ship.position.y += groundY
    if (home && !returning) ship.position.y += 66 * Math.pow(smoothstep(t, seating?21.65:19, 25), 2)
    if (!home && !space && !manual && t < 56) {
      const left = 1 - smoothstep(t, 41, 56)
      ship.position.addScaledVector(flightDir, -265 * left)
      ship.position.y += 66 * left
    }
    if (space) {
      airborne((t - 25) / 16, cloud)
      ship.rotateZ((little?0:-.55) * Math.sin(Math.PI * (t - 25) / 16))
    }
    shade.visible = ship.visible && !space
    shade.position.set(
      ship.position.x + (ship.position.y - groundY) * .53,
      home && !returning ? .018 : .127,
      ship.position.z,
    )
    shade.material.opacity = clamp(
      1 - (ship.position.y - groundY) / 70,
      .12,
      .94,
    )
    ship.updateMatrixWorld(true)
    const toe = ship.localToWorld(boat.boarding.toe.clone())
    const sill = ship.localToWorld(boat.boarding.sill.clone())
    const forward = direction(8)
    const exit = pointAt(19)
    const rampSide = returning ? v(-1,0,0).applyQuaternion(ship.quaternion) : east
    const approach = toe.clone().sub(sill).setY(0).normalize()
    // Only the high tracking shots compress distance. At ground level the
    // group walks about 1.3 metres per second, including the last steps to the rim.
    const segments = [
      [70, 19],
      [74, 19],
      [79, 25.5],
      [96, stop - 6.5],
      [101, stop],
      [115, stop],
      [120, stop + 83],
      [126, stop + 96],
      [134, stop + 96],
      [139, stop + 107.7],
      [144, finish - 18.2],
      [158, finish],
    ]
    let d = 19
    for (let j = 1; j < segments.length; j++) {
      const [a, x] = segments[j - 1], [b, y] = segments[j]
      if (t >= a) d = lerp(x, y, clamp((t - a) / (b - a), 0, 1))
    }
    const pos = pointAt(d)
    const walkDir = direction(d)
    const front = t >= 99 && t <= 115
      ? cenote.clone().sub(pos).normalize()
      : walkDir
    const lateral = v(-front.z, 0, front.x)
    const dogPause = smoothstep(t, 125, 126) * (1 - smoothstep(t, 134, 135))
    for (const [i, dog] of dogs.entries()) {
      const side = i ? 1 : -1
      const { root, pose } = dog
      root.visible = !manual && t >= 115 && t < 144 && play === null
      if (!root.visible) continue
      const join = smoothstep(t, 120 + i, 126)
      const ahead = lerp(4.2, .92 + i * .25, join) + .17 * (1 - dogPause) * Math.sin(t * 1.7 + i)
      const lane = side * (lerp(2.45, .76, join) + .08 * (1 - dogPause) * Math.cos(t * 2 + i))
      root.position.copy(pos).addScaledVector(front, ahead).addScaledVector(
        lateral,
        lane,
      )
      root.position.y = .063
      root.rotation.y = yaw(front) + side * .14 * (1 - dogPause) * Math.sin(2 * t + i)
      // Sandy offers a paw, then the pied dog sniffs and answers with a wag.
      const gesture = (a,b,c,d) => smoothstep(t,a,b) * (1 - smoothstep(t,c,d))
      dog.offer = i ? 0 : gesture(126.6,127.5,128.8,129.6)
      const sniff = i ? gesture(129,130.2,130.7,131.6) : 0
      const wag = i ? gesture(130.6,131,132,132.7) : 0
      pose(t, 1 - dogPause, side * .14)
      dog.head.rotation.x += sniff * (.31 + .04 * Math.sin(12*t)) - .12 * dog.offer
      dog.tail.rotation.y *= 1 - dogPause + wag
      dog.legs[1].leg.rotation.x -= .95 * dog.offer
      dog.legs[1].shin.rotation.x += .65 * dog.offer
    }
    let groupCenter = v()
    const allVisible = !manual && !space && (t < 18 || t >= 60)
    for (const [i, p] of cast.entries()) {
      p.gear.visible = play === null && (!theatre || t >= 60)
      const spread = i - 1
      const root = p.root
      root.rotation.set(0,0,0)
      let visible = allVisible, bounce = 0
      const size = p.size * .79
      root.scale.setScalar(size)
      if (home || t < 70) {
        const clock = home ? t - i * 3.1 : 12 - (t - 60 - i * 1.6) * 1.8
        const level = clamp(clock / 7.3, 0, 1),
          stairs = clamp((clock - 7.3) / 3.95, 0, 1)
        visible = visible && clock < 11.24
        const outside = home
          ? toe.clone().addScaledVector(approach, 5.1)
          : exit.clone()
        outside.addScaledVector(
          home ? rampSide : v(-forward.z, 0, forward.x),
          spread * 1.3,
        )
        outside.y = home && !returning ? .02 : .105
        root.position.copy(outside).lerp(toe, level).lerp(sill, stairs)
        // Feet follow the tread tops, then disappear through the boarding hatch.
        root.position.y += .16 * Math.sin(Math.PI * stairs)
        const heading = toe.clone().sub(outside).normalize().lerp(
          sill.clone().sub(toe).normalize(),
          level,
        )
        root.rotation.y = yaw(heading) + (home ? 0 : Math.PI)
        bounce = Math.sin(Math.PI * 2 * clock * 1.23) * Number(clock > 0)
      } else {
        root.position.copy(pos).addScaledVector(lateral, spread * (1.25 + .52 * dogPause))
        root.rotation.y = yaw(front)
        if (t >= 99 && t <= 115) root.rotation.y += spread * .19
        if (t > 154) root.rotation.y = yaw(temple.clone().sub(root.position))
        const walking = dogPause < 1 && (t < 70 || t >= 74 && t < 101 || t > 115 && t < 158)
        bounce = walking ? Math.sin(t * 8.9 + i * 1.22) : 0
      }
      groupCenter.addScaledVector(root.position, 1 / 3)
      root.visible = p.shadow.visible = visible
      p.shadow.position.copy(root.position)
      p.shadow.position.y += .012
      p.shadow.scale.set(.31, .005, .21)
      root.position.y += .053 * Math.abs(bounce)
      p.body.rotation.z = bounce * .057
      p.head.rotation.x = t >= 99 && t <= 115 ? .32 : t >= 155 ? -.33 : -.04
      p.head.rotation.y = .16 * Math.sin(t * 1.37 + i)
      for (const k of [0, 1]) {
        const swing = (k ? 1 : -1) * bounce
        p.legs[k].rotation.x = swing * .58
        p.knees[k].rotation.x = Math.max(0, -swing) * .43
        p.arms[k].rotation.x = -swing * .39
        p.arms[k].rotation.z = (k ? 1 : -1) * .23
        p.elbows[k].rotation.x = .3
        p.ears[k].rotation.z = (k ? 1 : -1) * (i === 1 ? -.57 : -.24)
      }
      if (i === 0) p.ears[0].userData.tip.rotation.x = 1.28 + .22 * bounce + .91 * naut.listening
      // Let Mar finish her wave before the crew answers in turn.
      if (!manual && t >= 71 && t <= 74) {
        const reply = Math.sin(Math.PI * smoothstep(t, 71 + i * .72, 72.23 + i * .72))
        if (i === 0) p.ears[0].userData.tip.rotation.x += .94 * reply
        if (i === 1) p.body.rotation.z += .135 * reply
        if (i === 2) {
          p.arms[1].rotation.z += 1.72 * reply
          p.elbows[1].rotation.x += .87 * reply
        }
      }
      if (theatre && play === null && visit === null) {
        // Offer a look at Pip's tambourine, then let Mimo inspect the bank.
        const offer = i === 0 ? smoothstep(t, 71.4, 72.1) * (1 - smoothstep(t, 73, 73.9))
          : i === 1 ? smoothstep(t, 99, 100.4) * (1 - smoothstep(t, 101.6, 102.8)) : 0
        p.arms[0].rotation.z -= offer * (i === 0 ? 1.7 : 1.25)
      }
      if (p.blossom) p.blossom.visible = false
    }
    // Bruno faces the same way as Pip on the ramp, then turns in the cabin.
    if (theatre && cast[2].printed) {
      const mount = cast[2].printed.body.parent
      mount.scale.x = Math.abs(mount.scale.x) * (home && t < 18 ? 1 : -1)
    }
    lula.visible = allVisible && (!home || t < 17.45)
    lula.scale.setScalar(.23)
    lula.position.copy(groupCenter).add(
      v(.68 * Math.sin(t * 1.49), 1.69 + .21 * Math.sin(2 * t), .3),
    )
    lula.rotation.y = 0
    lula.rotation.x = -.84
    lula.rotation.z = .2 * Math.sin(t * 14)
    if (home) {
      // Wait beside the ramp until Bruno arrives, then lead him to the hatch.
      const wait = smoothstep(t, 4, 8)
      const lead = smoothstep(t, 13.05, 16.85)
      const perch = toe.clone().lerp(sill, lead)
      perch.y += .53 * (1 - smoothstep(t, 11.7, 13)) + 1.06 - .42 * lead + .06 * Math.sin(4 * t)
      perch.addScaledVector(rampSide,.88 * (1 - smoothstep(t, 15.3, 16.96)))
      if(returning){
        lula.position.copy(toe).addScaledVector(rampSide,-3.15).addScaledVector(approach,1.8)
        lula.position.y+=1.42+.07*Math.sin(t*4)
      }
      lula.position.lerp(perch, wait)
      lula.scale.setScalar(returning?.42-.06*wait:.23+.13*wait)
    }
    const mar = guide.root
    mar.visible = !manual && (t >= 56 || (returning && t<16))
    if (mar.visible && returning) {
      mar.position.copy(toe).addScaledVector(rampSide,-2.35).addScaledVector(approach,1.6)
      mar.position.y=.105
      mar.rotation.y=yaw(approach)
      guide.pose(elapsed,false,smoothstep(t,.3,1.1)*(1-smoothstep(t,4.4,5.4)),0,!!pending)
    } else if (mar.visible) {
      const greeting = 1 - smoothstep(t, 73, 75)
      const side = (t < 120 ? 2.21 : 1.88 - .92 * dogPause) * (1 - greeting)
      mar.position.copy(pos).addScaledVector(walkDir, 1.25 + greeting * 1.25 - 2.5 * dogPause)
        .addScaledVector(v(-walkDir.z, 0, walkDir.x), side)
      mar.rotation.y = yaw(walkDir) + Math.PI * greeting
      if (t < 76) {
        const hover = smoothstep(t, 67, 69) * (1 - smoothstep(t, 73, 76))
        mar.position.addScaledVector(lateral, .73 * smoothstep(t, 70, 72) * (1 - smoothstep(t, 73, 75)))
        const beside = offset(mar.position, 0, 1.78 + .045 * Math.sin(t*5), 0)
          .addScaledVector(lateral, -.87)
        // Follow the retreating camera toward the crew, above Pip's ears.
        const returnFlight = smoothstep(t, 70, 72.5)
        beside.addScaledVector(walkDir, -3.6 * returnFlight)
        beside.addScaledVector(lateral, -.72 * returnFlight)
        lula.position.lerp(beside, hover)
        lula.scale.setScalar(.23 + .19 * hover)
      }
      let point = 0
      if (t >= 99 && t <= 115) {
        mar.position.copy(pos).addScaledVector(lateral, 2.15).addScaledVector(
          front,
          -.66,
        )
        mar.rotation.y = yaw(front) + 1.05
        point = smoothstep(t, 99, 100) * (1 - smoothstep(t, 104, 106))
      }
      if (t >= 154) {
        mar.rotation.y = yaw(temple.clone().sub(mar.position))
        point = smoothstep(t, 154, 156) * (1 - smoothstep(t, 160, 163))
      }
      if (play !== null) {
        mar.position.copy(courtPoint(-2.21, .01, -2.6))
        mar.rotation.y = court.rotation.y + .53
        point = 1 - smoothstep(play, 4, 6)
      }
      if (visit !== null) {
        mar.position.copy(shrine.platform.localToWorld(v(6.0, .025, 14.1)))
        mar.rotation.y = shrine.platform.rotation.y + 2.16
        point = smoothstep(visit, 2, 5) * (1 - smoothstep(visit, 9, 12))
      }
      guide.pose(
        t + (play ?? visit ?? 0),
        dogPause < 1 && play === null && visit === null && t >= 74 && t < 158 &&
          (t < 99 || t > 115),
        smoothstep(t, 67, 69) * (1 - smoothstep(t, 72, 74)),
        point,
        pending === player ? !player.paused : !!pending && speech?.speaking,
      )
    }
    if (manual) tripod(center, orbit, elevation, distance)
    else if (visit !== null) shrine.visit(visit, cast, lula, camera)
    else if (play !== null) rally(play)
    else if (t < 69) pilot(t, toe, returning)
    else if (t < 76) {
      const pull = smoothstep(t, 69.6, 72.35)
      const eye = offset(pos, 0, 1.46, 0).addScaledVector(walkDir, -1.12)
        .addScaledVector(lateral, .64)
      const far = offset(pos, 0, 1.95, 0).addScaledVector(walkDir, -5.4)
      const look = offset(pos, 0, 1.04, 0).addScaledVector(walkDir, 2.5)
      face(eye.lerp(far, pull), look.lerp(offset(pos, 0, .92, 0), pull))
    } else {
      if (t < 79) {
        face(
          offset(pos, 0, 1.95, 0).addScaledVector(walkDir, -5.4),
          offset(pos, 0, .92, 0),
        )
      } else if (t < 96) tripod(pos, Math.PI + .33, 1.32, 88)
      else if (t < 99) tripod(pos, Math.PI + .33, 1.34, 59)
      else if (t < 103) {
        face(
          offset(pos, 0, 2.68, 0).addScaledVector(front, -5.5),
          offset(pos, 0, .79, 0),
        )
      } else if (t < 115) {
        tripod(
          at(route.cenote, -7),
          Math.PI + .3 * Math.sin((t - 103) * .42),
          1.01,
          91 - 12 * smoothstep(t, 103, 115),
        )
      } else if (t < 120) tripod(pos, Math.PI + .18, 1.31, 75)
      else if (t >= 126 && t < 134) {
        face(
          offset(pos, 0, .89, 0).addScaledVector(front, camera.aspect < 1 ? 4.85 : 3.95),
          offset(pos, 0, .58, 0),
        )
      } else if (t < 139) {
        face(
          offset(pos, 0, 2.15, 0).addScaledVector(front, -5.25),
          offset(pos, 0, 1.23, 0).addScaledVector(front, 1.2),
        )
      } else if (t < 144) tripod(pos, Math.PI + .19, 1.17, 121)
      else if (t < 158) {
        face(
          offset(pos, 0, 2.15, 0).addScaledVector(front, -8),
          offset(pos, 0, 2 + 1.76 * smoothstep(t, 149, 158), 0).addScaledVector(
            front,
            8,
          ),
        )
      } else if (t < 168) {
        tripod(
          offset(temple, 0, 10, 0),
          Math.PI + .42 + .41 * smoothstep(t, 158, 168),
          .35,
          104,
        )
      } else if (t < 201) {
        const follow = smoothstep(t, 190, 201)
        const slide = smoothstep(t, 168, 190)
        face(
          stair(
            -35 + 6 * slide + 17 * follow,
            15 - 4 * slide - 8 * follow,
            45 - 3 * slide - 5 * follow,
          ),
          stair(-5, 12 - 2 * slide - 8 * follow, 21 + 2 * slide + 7 * follow),
        )
      } else {
        const rise = smoothstep(t, 201, 212)
        face(offset(temple, 75, 8 + 10 * rise, -36), offset(temple, 0, 12, -18))
      }
    }
    if(little){
      if(t>=69&&t<76){
        for(const p of cast)p.root.visible=p.shadow.visible=false
        face(offset(pos,0,1.1,0).addScaledVector(walkDir,-.95),offset(mar.position,0,.87,0))
        camera.fov=camera.aspect<1?86:42
        camera.updateProjectionMatrix()
      }else if(t>=126&&t<134){
        for(const p of [...cast,guide])p.root.visible=p.shadow.visible=false
        lula.visible=false
        face(offset(pos,0,.8,0).addScaledVector(front,camera.aspect<1?4.7:3.45),offset(pos,0,.44,0))
      }else if(play!==null){
        guide.root.visible=cast[1].root.visible=cast[1].shadow.visible=lula.visible=false
        face(courtPoint(0,1.01,Math.max(4.45,2.5/(camera.aspect*Math.tan(camera.fov*Math.PI/360)))),courtPoint(0,.69,0))
      }else if(t>=103&&t<=115){
        for(const p of [...cast,guide])p.root.visible=p.shadow.visible=false
        lula.visible=false
      }
    }
    if (tv) {
      for (const p of [...cast, guide, ...dogs]) {
        p.root.visible = false
        p.shadow.visible = false
      }
      lula.visible = false
      if (setting === 2) face(courtPoint(-4, 1.5, 4), courtPoint(.7, 1.1, -.7))
      if (setting === 3) tripod(offset(temple, 0, 6, 0), Math.PI + .52, .13, 94)
      if (setting === 4) face(stair(-34, 10, 60), stair(-4, 8, 18))
    }
    shrine.detail.visible = grounds.visible &&
      camera.position.distanceTo(shrine.center) < 85
    skyGroup.position.copy(camera.position)
    for (const o of tiles) {
      const b = o.geometry.boundingSphere
      const d = camera.position.distanceTo(b.center) - b.radius
      o.visible = d < Math.max(330, 2.4 * camera.position.y) &&
        (!/Understory|trunks/.test(o.name) || d < 175)
    }
    for (const actor of [...cast, guide, ...dogs]) {
      if (actor.root.visible || (seating && t>=19 && t<57 && cast.includes(actor))) {
        actor.singing=choir.mouth(actor.root.name.toLowerCase())
        if(actor===guide && pending && (t>=69 || returning) && Math.sin((returning?elapsed:t)*17)>.05)actor.singing=1
        if(actor.singing)actor.head.rotation.x-=.14
        actor.printPose?.(camera)
      }
    }
    if (!manual && t >= 67 && t < 76) {
      const faceOn = smoothstep(t, 67, 69) * (1 - smoothstep(t, 73, 76))
      lula.quaternion.slerp(camera.quaternion, faceOn)
    }
    if (home && t < 18) {
      lula.quaternion.slerp(camera.quaternion, returning?1:smoothstep(t, 3, 7))
      lula.rotateZ(-.42 * smoothstep(t, 13.35, 15))
    }
    // Keep Lula in the near field, following the light down the west
    // balustrade. The viewing ray follows the same metres as the shader.
    if (!manual && !tv && t >= 168 && t < 201) {
      const span = Math.min(1, dusk.descent.value)
      const north = 10.9 + 19.6 * span
      const height = .52 + (31.15 - north) * 24 / 21.508
      const discovery = smoothstep(t, 190, 199)
      const target = stair(-5.143, height, north).lerp(stair(-4.65, 1.2, 33), discovery)
      const ray = target.sub(camera.position).applyQuaternion(camera.quaternion.clone().invert())
      const half = Math.tan(camera.fov * Math.PI / 360)
      const side = half * camera.aspect
      const x = clamp(ray.x / -ray.z - .19 * Math.min(side, half), -.72 * side, .72 * side)
      const y = clamp(ray.y / -ray.z + .16 * Math.min(side, half), -.69 * half, .74 * half)
      const enter = smoothstep(t, 168, 172)
      const reach = lerp(5.6, 3.5, discovery)
      const local = v(lerp(-1.35 * side, x, enter), y + .012 * Math.sin(t * 4), -1)
      lula.position.copy(local.multiplyScalar(reach).applyQuaternion(camera.quaternion)).add(camera.position)
      lula.scale.setScalar(.43)
      lula.quaternion.copy(camera.quaternion)
      lula.rotateZ(-.42 + .13 * Math.sin(t * 1.4))
    }
    wingPose?.(t + (play ?? visit ?? 0))
    seating?.(t,!manual && t>=19 && t<57)
    if(seating && !manual && t>=20 && t<57){
      lula.visible=true
      lula.scale.setScalar(.72)
      const perch=smoothstep(t,21.30,21.60)
      const cushion=cockpit.getObjectByName('Front left seat').getObjectByName('Seat cushion')
      const pad=cushion.localToWorld(v(.05,cushion.geometry.parameters.height/2,0))
      lula.position.copy(pad).addScaledVector(up.clone().applyQuaternion(ship.quaternion),.28+.83*(1-perch))
      lula.position.addScaledVector(v(0,0,1).applyQuaternion(ship.quaternion),.24*(1-perch))
      lula.quaternion.copy(ship.quaternion)
      lula.rotateY(Math.PI/2-.35)
      lula.rotateX(-.36)
      lula.rotateZ(.2)
    }
    // Acknowledge the ship's last call without lifting anyone out of a seat.
    if(returning && seating && elapsed>27){
      const settle=smoothstep(elapsed,27,28.1)
      const listen=smoothstep(elapsed,31.55,32.1)*(1-smoothstep(elapsed,33,33.9))
      for(const [i,p] of cast.entries()){
        p.printed.head.rotation.z+=settle*.08*Math.sin((elapsed-27)*2.6+i*.55)+listen*(i===2?-.16:.16)
      }
      if(cast[0].printed.ear)cast[0].printed.ear.rotation.z-=.56*listen
      lula.rotateZ(-.21*listen)
      camera.fov*=1-.07*smoothstep(elapsed,28,33.9)
      camera.updateProjectionMatrix()
    }
    if(little){
      for(const actor of [...cast,guide,...dogs]){
        const mount=actor.printed?.body.parent
        if(mount)for(const piece of mount.children)if(piece.isMesh)piece.visible=false
      }
      if(t>=168&&t<201)lula.scale.setScalar(.65)
      if(t>=69&&t<76)lula.scale.setScalar(.59)
    }
    if(screenCloth)screenCloth.visible=!manual && !cockpit.visible && !space
    if (render) renderer.render(world, camera)
  }
  let previous = ''
  function tick(now) {
    if (document.body.dataset.failed) return
    if (maya.panel.open) {
      prior = now
      return
    }
    const waiting = !loaded && (manual || t >= 41)
    status.hidden = !waiting
    if (waiting) {
      if (status.textContent !== progress) status.textContent = progress
      prior = now
      return
    }
    const dt = prior === null ? 0 : Math.min((now - prior) * .001, .6)
    prior = now
    if ((paused && !invitation && !finished) || manual || document.hidden) quiet()
    if (!paused && !document.hidden && (!tv || loaded)) {
      const limit = tv ? settings[setting][1] : endTime
      t = Math.min(limit, seating && !tv ? advanceBoarding(t, dt) : t + dt)
      if(session){
        if(t>=94 && t<sceneStart){quiet();t=sceneStart}
        if(t>=returnAfter && t<250){quiet();choir.stop();t=250}
        if(t>=stopAt){
          t=stopAt
          stopAt=Infinity
          invitation=paused=true
        }
        if(t>=endTime)finished=paused=true
      }
      if (holdSeats && t>=21.63){
        holdSeats=false
        if(t<22){t=21.63;paused=true}
      }
      if (tv && t >= settings[setting][1]) paused = true
      if (spoken) narrate()
      if (!session && !tv && t >= lastFrame) paused=true
    }
    credits.hidden = !(manual || showCredits)
    const key = [
      t,
      manual,
      orbit,
      elevation,
      distance,
      pan,
      tilt,
      terrain?.uniforms.detailWeight.value,
      ...center.toArray(),
      innerWidth,
      innerHeight,
    ].join('/')
    if (!waitingToBoard) naut.frame(t, !paused && !manual && !document.hidden && !tv,
      !spoken || (session && !document.getElementById('ship-talk').checked))
    steps(t, !waitingToBoard && !tv && !manual && !paused && !document.hidden && spoken && !liveReader && (session || demo))
    if(!waitingToBoard)choir.frame(t,spoken && !paused && !manual && !document.hidden && !tv,!!pending || !!naut.active)
    if (previous !== key) draw()
    previous = key
  }
  if (!manual && t < 41) {
    draw()
    status.hidden = true
    document.body.dataset.boarding = 'true'
  }
  for (const id of ['maya-credit', 'language-credit']) {
    document.getElementById(id).innerHTML = languageCredit
  }
  if(little){
    const show=second=>{t=second;draw(true)}
    const stage=littlePlayer({renderer,lula,naut,choir,show,camera,credits:languageCredit,recordings})
    renderer.setAnimationLoop(stage.tick)
    await loadSite()
    stage.ready()
    return {stage,ship,world,camera,cast,guide,dogs,rubber}
  }
  renderer.setAnimationLoop(tick)
  await loadSite()
  if(session){
    document.getElementById('mission-credit').innerHTML=languageCredit
    reopen=openDesk(launchMission,recordings,naut,choir)
  }
  if(demo){
    const start=document.createElement('button')
    start.id='board-nautilus'
    start.style.cssText='position:fixed;bottom:max(5vh,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);font:600 17px system-ui;white-space:nowrap;color:#143b39;background:#ffdfa1;padding:13px 26px;border-radius:32px;border:1px solid #fff6d5;box-shadow:0 4px 20px #13282866'
    start.textContent=initial==='return'
      ? (lang==='es-MX'?'Volver al Nautilus':'Return to Nautilus')
      : (lang==='es-MX'?'Subir al Nautilus':'Board Nautilus')
    document.body.append(start)
    start.onclick=()=>{
      start.remove()
      naut.enable(spoken)
      choir.configure(spoken && !params.has("no-song"),false)
      waitingToBoard=false
      go(initial==='return'?moments.return:0)
    }
  }
  if (!session && !demo && !tv && spoken) {
    canvas.addEventListener('pointerdown',()=>{naut.enable(spoken);choir.configure(spoken && !params.has('no-song'),false)},{once:true})
  }
  const full = document.getElementById('full-maya')
  full.disabled = false
  full.onclick = () => {
    maya.panel.close()
    go(0)
  }
  const launch = document.getElementById('start-maya')
  launch.disabled = false
  launch.onclick = () => {
    maya.panel.close()
    go(moments.guide)
  }
  return {
    get playback(){return {time:t, paused, finished, invitation, focus, shipCall:naut.active,singer:choir.voice}},
    sample(second) {
      manual = false
      paused = true
      t = second
      draw(false)
    },
    draw,
    go,
    view,
    world,
    camera,
    stop,
    finish,
    angle,
    ship,
    cast,
    rubber,
    guide,
    dogs,
    grounds,
    trail,
  }
}
