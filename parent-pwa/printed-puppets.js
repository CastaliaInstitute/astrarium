import { cutCast, theatre } from './shadow-cast.js'
import * as T from './vendor/three.module.js'
import plates from './printed-parts.js'

const clamp = T.MathUtils.clamp
export const usePrints =
  new URLSearchParams(location.search).get('style') !== 'felt'
const fur = {
  pip: '#ffe3bd',
  bruno: '#ae5731',
  mimo: '#ffbf56',
  mar: '#c57649',
  sand: '#da9151',
  pied: '#39363b',
  lula: '#167b77',
}
const jackets = {
  pip: '#236880',
  mimo: '#c6532f',
  bruno: '#206864',
  mar: '#157674',
}
const cream = '#ffeec9', ink = '#2a1923', gold = '#edac43', leather = '#713923'
const unpack = (text, Type) =>
  new Type(Uint8Array.from(atob(text), (ch) => ch.charCodeAt(0)).buffer)

// A repeating 64 mm sample of bamboo-filled filament. Fine flecks and
// uneven paint coverage stay locked to the part as it swings.
function bambooSample() {
  let seed = 271
  const random = () =>
    (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
  const n = 512, bytes = new Uint8Array(n * n * 4)
  for (let i = 0; i < bytes.length; i += 4) {
    const tone = 135 + 95 * (random() - .5) + (random() < .035 ? -75 : 0)
    bytes.fill(tone, i, i + 3)
    bytes[i + 3] = 255
  }
  for (let k = 0; k < 3400; k++) {
    const x = random() * n, y = random() * n, len = 5 + random() * 68
    const stripe = (random() - .5) * 66
    const w = 1 + Math.floor(random() * 4)
    for (let dx = 0; dx < len; dx++) {
      const row = Math.floor(
        y + .13 * dx + .7 * Math.sin((x + dx) * Math.PI / 32),
      )
      const shift = stripe * Math.sin(Math.PI * dx / len)
      for (let dy = 0; dy < w; dy++) {
        const i = 4 * (((row + dy + n) % n) * n + (Math.floor(x + dx) % n))
        const value = clamp(bytes[i] + shift, 0, 255)
        bytes.fill(value, i, i + 3)
      }
    }
  }
  const texture = new T.DataTexture(bytes, n, n)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}
const bamboo = usePrints && bambooSample()

// The paint is a surface finish. Positions and triangle indices are from the STL.
function finish(actor, name, geo, base) {
  const dog = actor === 'sand' || actor === 'pied',
    wing = actor === 'lula' && name !== 'body'
  const coat = jackets[actor], skin = fur[actor]
  const color = wing
    ? '#8ddbd6'
    : name === 'body' && coat || name.endsWith('upper') && coat || skin
  const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')
  const pos = geo.getAttribute('position')
  geo.computeBoundingBox()
  const { min, max } = geo.boundingBox
  const width = max.x - min.x + 2, height = max.y - min.y + 2
  canvas.width = Math.ceil(width * 4)
  canvas.height = Math.ceil(height * 4)
  const uv = new Float32Array(pos.count * 2)
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) - min.x + 1) / width
    uv[i * 2 + 1] = (pos.getY(i) - min.y + 1) / height
  }
  geo.setAttribute('uv', new T.BufferAttribute(uv, 2))
  ctx.setTransform(
    canvas.width / width,
    0,
    0,
    -canvas.height / height,
    (base[0] - min.x + 1) * canvas.width / width,
    (max.y - base[1] + 1) * canvas.height / height,
  )
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const paint = new T.MeshStandardMaterial({
    map,
    flatShading: true,
    roughness: .94,
  })
  paint.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 plateMM;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nplateMM=position;',
      )
    shader.uniforms.fibre = { value: bamboo }
    shader.fragmentShader = 'varying vec3 plateMM; uniform sampler2D fibre;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec3 plane = normalize(cross(dFdx(plateMM),dFdy(plateMM)));
        vec2 sampleMM = plateMM.xy + plateMM.z * vec2(.37,.81);
        float fleck = texture2D(fibre,sampleMM/64.).r - .52;
        float wash = texture2D(fibre,sampleMM/192.).r - .52;
        vec3 bambooTone = vec3(.69,.392,.166) * (1. + .68*fleck + .34*wash);
        vec3 pigment = mix(diffuseColor.rgb, bambooTone, .053 + .09*wash);
        float facePaint = step(.85,plane.z) * step(-3.15,plateMM.z) * (1.-step(3.17,plateMM.z));
        diffuseColor.rgb = mix(bambooTone,pigment*(1.+.38*fleck+.42*wash),facePaint);`,
      )
  }
  function oval(x, y, w, h, c, angle = 0) {
    ctx.beginPath()
    ctx.ellipse(x, y, w, h, angle, 0, 2 * Math.PI)
    ctx.fillStyle = c
    ctx.fill()
  }
  function line(c, r, ...p) {
    ctx.strokeStyle = c
    ctx.lineWidth = r
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    for (const [x, y] of p) ctx.lineTo(x, y)
    ctx.stroke()
  }
  let gaze = 0
  const eye = (x, y, closed = false) => {
    if (closed) {
      line(ink, 1.4, [x - 3, y], [x, y - 1], [x + 3, y])
      return
    }
    oval(x + gaze, y, 2.75, 3.5, ink)
    oval(x + gaze - .88, y + 1.32, .88, .94, '#fffceb')
  }
  let blink = -1
  function draw(mask = 0, look = 0) {
    if (blink === mask && gaze === look) return
    blink = mask
    gaze = look
    ctx.fillStyle = color
    ctx.fillRect(-200, -200, 400, 400)
    if (name === 'head' && !dog) {
      ctx.save()
      ctx.translate(0, 56)
      if (actor === 'mar') {
        oval(0, 18, 32, 9, ink)
        line(ink, 5, [-25, 9], [-13, 12], [0, 18], [13, 12], [25, 9])
        ctx.fillStyle = '#f3be66'
        ctx.fillRect(-42, 14, 84, 25)
        line('#126c6b', 4, [-24, 24], [24, 24])
      } else if (actor === 'pip') {
        line('#e68a81', 5, [-12, 21], [-16, 38])
        oval(-13, 19, 16, 4, '#be4127', .08)
      } else if (actor === 'bruno') {
        for (const s of [-1, 1]) oval(24 * s, 17, 6, 6, '#e99a64')
        oval(0, 17, 24, 3.6, '#613326')
        oval(0, 22, 18, 4, '#bf8040')
      } else if (actor === 'mimo') {
        const enamel = '#155557', glass = '#102e38'
        line(enamel, 6, [0, 19], [0, 31])
        oval(0, 31, 5, 5, '#df5b37')
        oval(-1.3, 32.6, 1.3, 1.1, cream)
        line(enamel, 24, [-11, 1], [11, 1])
        line(glass, 20, [-11, 1], [11, 1])
        for (const s of [-1, 1]) {
          line(enamel, 8, [s * 30, -5], [s * 30, 4])
          line('#79c4b6', 2, [s * 30, -4], [s * 30, 3])
          const x = s * 11 + gaze
          if (mask & (s < 0 ? 1 : 2)) {
            line(cream, 1.8, [x - 3, 2], [x, 3], [x + 3, 2])
          } else line('#fff6cd', 6, [x, 1], [x, 5])
          oval(s * 15, -3, 2.4, 1.1, '#ed9873')
        }
        line('#8edac4', 1.45, [-4, -3], [0, -5], [4, -3])
      }
      if (actor !== 'mimo') {
        for (const s of [-1, 1]) {
          oval(18 * s, -3, 3.7, 1.86, actor === 'bruno' ? '#843923' : '#df795e')
          eye(11 * s, 3, mask & (s < 0 ? 1 : 2))
        }
        if (actor === 'bruno' || actor === 'pip') {
          oval(0, -7, actor === 'bruno' ? 12 : 9, 7, cream)
          oval(0, -5, 3.72, 2.23, actor === 'bruno' ? ink : '#a74844')
          line(leather, .8, [0, -7], [0, -9], [2, -10], [3, -9.5])
        } else line(leather, 1.35, [-5, -8], [0, -10], [5, -8])
      }
      ctx.restore()
    } else if (name === 'body' && coat) {
      if (actor === 'bruno') {
        oval(0, -2, 12, 21, '#c17443')
        for (const s of [-1, 1]) line(gold, 1.4, [s * 12, 9], [s * 9, -16])
      }
      if (actor === 'mimo' || actor === 'mar') {
        line(leather, 3.8, [-10, 14], [12, -8])
        oval(11, -10, 11, 9, leather)
        oval(11, -6, 11, 5, '#ba6232')
        oval(11, -9, 1.9, 1.9, gold)
      } else for (const y of [4, -6, -16]) oval(0, y, 2, 2, gold)
      if (actor !== 'mimo') {
        line(actor === 'bruno' ? gold : '#df462d', 6, [-10, 15], [10, 15])
      }
      if (actor === 'pip') line('#df462d', 6, [6, 14], [13, -4])
    } else if (name === 'ear') {
      line('#e98d85', 7, [18, 87], [40, 92])
    } else if (actor === 'mimo' && !dog) {
      const x = (name.startsWith('left') ? -1 : 1) * 41
      if (name.endsWith('foot')) {
        ctx.fillStyle = '#175556'
        ctx.fillRect(-80, -72, 160, 13)
        ctx.fillStyle = '#7abca9'
        ctx.fillRect(-80, -68, 160, 2)
      } else {
        const y = name.endsWith('upper') ? 3 : -35
        for (const d of [0, -4]) {
          line('#154a51', 2, [x - 5, y + d], [x + 5, y + d])
        }
      }
    } else if (name.endsWith('foot') || name.endsWith('paw')) {
      ctx.fillStyle = actor === 'mar' ? '#78472b' : '#da9162'
      ctx.fillRect(-80, name.endsWith('foot') ? -72 : -47, 160, 7)
    } else if (dog) {
      if (name === 'head') {
        oval(-73, 13, 14, 7, cream)
        oval(-89, 15, 4.4, 3.5, ink)
        if (actor === 'sand') line('#874328', 11, [-54, 26], [-51, 12])
        else oval(-70, 21, 6, 7, cream)
        eye(-70, 21)
        line(leather, 1.4, [-83, 9], [-74, 9])
      }
      if (name === 'body') {
        if (actor === 'pied') {
          oval(-8, -2, 17, 22, cream)
          oval(16, -8, 9, 7, cream)
        }
        line(actor === 'pied' ? '#e76b36' : '#197c72', 4, [-28, 11], [-32, -7])
      }
      if (name.startsWith('leg')) {
        ctx.fillStyle = cream
        ctx.fillRect(-45, -58, 90, 10)
      }
      if (name === 'tail') oval(70, 20, 6, 7, cream)
    } else if (actor === 'lula') {
      if (wing) {
        const s = name.startsWith('left') ? -1 : 1,
          y = name.endsWith('fore') ? 24.5 : .5
        line('#338581', 1.4, [s * 25, y], [s * 73, y])
        for (const dx of [31, 40, 49]) {
          for (const side of [-1, 1]) {
            line('#5dada6', 1, [s * dx, y], [s * (dx + 9), y + 5 * side])
          }
        }
      } else {
        for (const s of [-1, 1]) {
          oval(s * 7, 43, 5, 6, ink)
          oval(s * 7 - 1, 45, 1.8, 1.8, cream)
        }
        for (let y = -50; y < -14; y += 7) line(gold, 1.8, [-3, y], [3, y])
      }
    }
    map.needsUpdate = true
  }
  draw()
  return { paint, draw }
}

function printed(root, actor, scale) {
  if (theatre) return cutCast(root, actor, scale)
  const def = plates[actor], joints = {}, faces = {}
  const mount = new T.Group()
  mount.name = actor + ' • STL'
  mount.userData.source = def.sha256
  root.add(mount)
  mount.scale.setScalar(scale)
  for (const [name, part] of Object.entries(def.parts)) {
    const geo = new T.BufferGeometry()
    geo.setAttribute(
      'position',
      new T.BufferAttribute(unpack(part.xyz, Float32Array), 3),
    )
    geo.setIndex(new T.BufferAttribute(unpack(part.index, Uint16Array), 1))
    const { paint, draw } = finish(actor, name, geo, def.origin)
    geo.translate(...part.axis.map((v) => -v))
    const piece = new T.Mesh(geo, paint)
    piece.name = actor + '/' + name
    piece.castShadow = true
    joints[name] = piece
    faces[name] = draw
  }
  for (const [name, piece] of Object.entries(joints)) {
    const parent = name === 'ear'
      ? 'head'
      : name.endsWith('paw')
      ? name.replace('paw', 'upper')
      : name === 'body'
      ? null
      : 'body'
    ;(joints[parent] || mount).add(piece)
    const axis = def.parts[name].axis
    const reference = parent ? def.parts[parent].axis : [
      def.origin[0],
      actor === 'lula' ? def.origin[1] : def.base,
      def.origin[2],
    ]
    piece.position.set(...axis.map((v, k) => v - reference[k]))
  }
  return { mount, joints, faces }
}

// Keep a flat figure legible in profile, like a puppeteer turning its face
// partway toward the audience. Preserve the direction of travel.
function cheat(root, mount, camera, bias = 0) {
  const eye = root.worldToLocal(camera.position.clone())
  const view = Math.atan2(eye.x, eye.z)
  const delta = Math.atan2(Math.sin(view - bias), Math.cos(view - bias))
  mount.rotation.y = theatre ? view : bias + .55 * Math.sin(delta)
}
export function dressActor(p, key) {
  if (!usePrints) return
  // Both rigs follow the same gesture controls and prop cues.
  const root = p.root
  root.clear()
  const { mount, joints: j, faces } = printed(
    root,
    key,
    key === 'mar' ? .0102 : key === 'bruno' ? .0084 : .00765,
  )
  p.printed = j
  if (theatre && (key === 'bruno' || key === 'mar')) mount.scale.x *= -1
  if (p.eyes) {
    for (const [i, eye] of p.eyes.entries()) {
      j.head.add(eye)
      eye.position.set(i ? 11 : -11, 23, 2)
      eye.visible = false
    }
  }
  if (p.nose) {
    const point = new T.Group()
    point.position.set(theatre ? 27 : 0, theatre ? 21 : 15, 3)
    j.head.add(point)
    p.nose = point
  }
  if (p.blossom) {
    const sprig = new T.Group()
    j.body.add(sprig)
    sprig.position.set(9, -5, 4)
    sprig.scale.setScalar(106)
    sprig.add(p.blossom)
    p.blossom.position.set(0, 0, 0)
  }
  p.printPose = (camera) => {
    cheat(root, mount, camera)
    const head = p.head.rotation
    j.head.rotation.z = clamp(head.z - .18 * head.y - .15 * head.x, -.17, .17)
    const roll = clamp(p.body.rotation.z, -.14, .14)
    mount.rotation.z = roll
    mount.position.y = Math.abs(roll) * .11
    if (theatre && key === "mar") faces.head(0,0,p.singing || 0)
    if (p.eyes) {
      faces.head(
        (p.eyes[0].scale.y < .02 ? 1 : 0) | (p.eyes[1].scale.y < .02 ? 2 : 0),
        Math.round(clamp(head.y * 3, -2, 2)) * .49,
        p.singing || 0,
      )
    }
    if (j.ear) {
      const fold = p.ears[0].userData.tip.rotation.x
      j.ear.rotation.z = 1.36 - clamp(.77 * fold, .05, 1.36)
    }
    for (const [i, side] of ['left', 'right'].entries()) {
      const sign = i ? 1 : -1, arm = p.arms[i].rotation
      const lift = Math.abs(arm.z) * .68 + Math.abs(arm.x) * .58
      j[side + '-upper'].rotation.z = sign * clamp(lift, .08, 1.6)
      j[side + '-paw'].rotation.z = sign *
        clamp(
          (p.elbows?.[i].rotation.x || 0) * .48 + Math.max(0, lift - .62) * .92,
          0,
          1.52,
        )
      j[side + '-foot'].rotation.z = sign *
        clamp(p.legs[i].rotation.x * .36, -.035, .18)
      if (theatre) {
        j[side + '-shin'].rotation.z = -.85 *
          Math.abs(j[side + '-foot'].rotation.z)
      }
    }
    if (p.blossom) {
      p.blossom.rotation.z = -.3 * p.flap.rotation.x
      j['right-paw'].rotation.z = clamp(
        j['right-paw'].rotation.z - .36 * p.flap.rotation.x,
        0,
        1.52,
      )
    }
    mount.userData.poseRods?.()
  }
}
export function dressDragonfly(lula, light, wings) {
  if (!usePrints) return
  lula.clear()
  lula.add(light)
  const { mount, joints } = printed(lula, 'lula', theatre ? .0062 : .00455)
  return (time) => {
    if (theatre) mount.rotation.y = -.62 * lula.rotation.y
    for (
      const [i, part] of ['left-fore', 'left-hind', 'right-fore', 'right-hind']
        .entries()
    ) {
      joints[part].rotation.y = time === undefined
        ? wings[i].rotation.y
        : (i < 2 ? -1 : 1) * .46 * Math.sin(time * 22 + i % 2 * 1.33)
    }
  }
}
export function dressDog(p, key) {
  if (!usePrints) return
  const root = p.root
  root.clear()
  root.add(p.shadow)
  const { mount, joints: j } = printed(root, key, .0075)
  p.printed = j
  if (key === 'pied') mount.scale.x *= -1
  p.printPose = (camera) => {
    cheat(root, mount, camera, key === 'sand' ? .95 : -.95)
    j.head.rotation.z = clamp(
      p.head.rotation.x + .18 * p.head.rotation.y,
      -.08,
      .35,
    )
    j.tail.rotation.z = p.tail.rotation.y * .55
    mount.userData.poseRods?.()
    for (let i = 0; i < 4; i++) {
      j['leg-' + (i + 1)].rotation.z = i === 0 && p.offer ? -.56 * p.offer : clamp(
        p.legs[i].leg.rotation.x * .1,
        -.05,
        .05,
      )
    }
  }
}
