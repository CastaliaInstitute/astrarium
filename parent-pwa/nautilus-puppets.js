import {installScreen} from './shadow-cast.js'
import {dressActor,dressDragonfly} from './printed-puppets.js'
import { chichenStage } from './models/chichen-puppet-stage.js'
import { openDesk } from './puppet-desk.js'
import * as T from './vendor/three.module.js'
import { feltHead, knit, seam, wood } from './models/puppet-textiles.js'
import {
  createNautilus,
  hullLengthScale,
} from './models/aluminum-saucer.js?v=446'

const renderer = new T.WebGLRenderer({ antialias: true })
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6))
document.body.append(renderer.domElement)
const scene = new T.Scene(), camera = new T.PerspectiveCamera(36, 1, .01, 140)
let seed = 17
function rand() {
  seed = seed * 16807 % 2147483647
  return seed / 2147483647
}
const grain = new T.DataTexture(
  Uint8Array.from({ length: 128 * 128 }, () => rand() * 255),
  128,
  128,
  T.RedFormat,
)
grain.wrapS = grain.wrapT = T.RepeatWrapping
grain.repeat.set(3, 2)
grain.needsUpdate = true

const pixels = new Uint8Array(128 * 128 * 4)
grain.image.data.forEach((v, i) =>
  pixels.set([178 + v * .3, 178 + v * .3, 178 + v * .3, 255], i * 4)
)
const fibers = new T.DataTexture(pixels, 128, 128)
fibers.wrapS = fibers.wrapT = T.RepeatWrapping
fibers.repeat.set(1.8, 1)
fibers.needsUpdate = true
const sphere = new T.SphereGeometry(1, 40, 28)
const bead = new T.SphereGeometry(1, 12, 9)
function node(parent, x = 0, y = 0, z = 0, object = new T.Group()) {
  parent.add(object)
  object.position.set(x, y, z)
  return object
}
function ball(parent, color, x, y, z, w, h = w, d = w, felt = false) {
  const mat = color.isMaterial ? color : new T.MeshStandardMaterial({
    color,
    roughness: felt ? .96 : .47,
    ...(felt ? { map: fibers, bumpMap: grain, bumpScale: .0016 } : {}),
  })
  const obj = node(
    parent,
    x,
    y,
    z,
    new T.Mesh(Math.max(w, h, d) < .077 ? bead : sphere, mat),
  )
  obj.scale.set(w, h, d)
  return obj
}
const cloth = (...a) => ball(...a, true)
const glow = (color) => new T.MeshBasicMaterial({ color })
const ink = 0x251927, honey = wood
const glint = glow(0xfff4ce)
const stage = node(scene)
// Rounded seams and tiny pieces of visible hardware give scale to the cloth.
function cord(parent, color, r, ...points) {
  const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
  const mat = color.isMaterial ? color : new T.MeshStandardMaterial({ color })
  return node(
    parent,
    0,
    0,
    0,
    new T.Mesh(new T.TubeGeometry(path, 18, r, 6, false), mat),
  )
}
function halo(parent, color, size, opacity) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d'),
    fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  fade.addColorStop(0, 'white')
  fade.addColorStop(.45, 'rgba(255,255,255,.33)')
  fade.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 128, 128)
  const sprite = node(
    parent,
    0,
    0,
    0,
    new T.Sprite(
      new T.SpriteMaterial({
        map: new T.CanvasTexture(canvas),
        color,
        opacity,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    ),
  )
  sprite.scale.setScalar(size)
  return sprite
}
const brass = new T.MeshStandardMaterial({
  color: 0xffb450,
  metalness: .34,
  roughness: .34,
})
const leather = 0x713b29
const thread = 0xffcd86
// Removable costume pieces follow the existing head and torso pivots.
function outfit(head, body, bear, pip) {
  const gear = node(body)
  const role = bear
    ? 'Field archaeologist'
    : pip
    ? 'Percussionist'
    : 'Natural scientist'
  gear.name = role
  function rim(parent, x, y, z, r, t, color) {
    return node(
      parent,
      x,
      y,
      z,
      new T.Mesh(
        new T.TorusGeometry(r, t, 9, 44),
        color.isMaterial ? color : new T.MeshStandardMaterial({ color }),
      ),
    )
  }
  if (bear) {
    const hat = node(head, 0, .286, -.026)
    hat.rotation.z = -.045
    cloth(hat, 0x986035, 0, 0, 0, .632, .043, .507)
    cloth(hat, 0xb47a46, 0, .108, 0, .389, .181, .36)
    cloth(hat, 0x563425, 0, .067, 0, .404, .059, .37)
    // A short soft dusting brush tucked into the vest.
    const brush = node(gear, -.265, .326, .423)
    brush.rotation.z = .34
    ball(brush, wood, 0, 0, 0, .024, .139, .024)
    ball(brush, brass, 0, .104, 0, .044, .05, .033)
    cloth(brush, 0xffdc99, 0, .164, 0, .06, .063, .033)
    cloth(gear, 0x1b4543, -.239, .217, .414, .12, .111, .045)
    cord(gear, thread, .009, [-.346, .272, .439], [-.238, .26, .46], [
      -.14,
      .272,
      .433,
    ])
  } else if (pip) {
    // Twin ear openings in the silhouette of a tilted wool cap.
    const cap = node(head, .016, .329, -.033)
    cap.rotation.z = .17
    cloth(cap, 0x8d2e26, 0, -.035, 0, .323, .057, .295)
    cloth(cap, 0xc54a33, .024, .017, 0, .391, .092, .346)
    cloth(cap, 0xe6a243, .024, .111, 0, .038, .035, .038)
    const tamb = node(gear, 0, .279, -.288)
    tamb.rotation.y = Math.PI
    ball(tamb, 0xe7bc80, 0, 0, 0, .219, .219, .028)
    rim(tamb, 0, 0, 0, .214, .033, leather)
    rim(tamb, 0, 0, .025, .198, .008, thread)
    for (let j = 0; j < 8; j++) {
      const a = j * Math.PI / 4
      ball(
        tamb,
        brass,
        .234 * Math.cos(a),
        .234 * Math.sin(a),
        .022,
        .043,
        .043,
        .016,
      )
    }
  } else {
    const jade = 0x124746
    for (const s of [-1, 1]) {
      rim(head, .151 * s, .096, .359, .112, .015, jade)
      cord(head, jade, .012, [s * .26, .113, .359], [s * .37, .13, .203], [
        s * .39,
        .14,
        .036,
      ])
    }
    cord(head, jade, .014, [-.042, .105, .36], [0, .12, .365], [
      .042,
      .105,
      .36,
    ])
    const lens = node(gear, -.153, .284, .296)
    lens.rotation.z = -.42
    ball(lens, wood, 0, -.153, 0, .026, .091, .026)
    rim(lens, 0, 0, 0, .102, .016, brass)
    ball(
      lens,
      new T.MeshStandardMaterial({
        color: 0x92e6ec,
        transparent: true,
        opacity: .36,
        roughness: .18,
      }),
      0,
      0,
      0,
      .1,
      .1,
      .018,
    )
    cord(lens, glint, .006, [-.076, .01, .018], [-.063, .044, .018], [
      -.04,
      .063,
      .018,
    ])
  }
  return gear
}
function puppet(name, x, z, size, fur, coat) {
  const root = node(stage, x, 0, z)
  root.name = name
  root.scale.setScalar(size)
  const pip = name === 'Pip', bear = name === 'Bruno', seed = !pip && !bear
  const body = node(root, 0, .19),
    head = node(body, 0, bear ? .705 : .64, pip ? .06 : 0)
  const w = bear ? .475 : pip ? .286 : .294
  const depth = bear ? .401 : pip ? .24 : .27
  const chest = cloth(body, coat, 0, .26, 0, w, bear ? .387 : .38, depth)
  const shape = sphere.clone(), pos = shape.attributes.position
  for (let j = 0; j < pos.count; j++) {
    const taper = 1 - pos.getY(j) * (seed ? .36 : bear ? .16 : .1)
    pos.setX(j, pos.getX(j) * taper)
    pos.setZ(j, pos.getZ(j) * taper)
  }
  shape.computeVertexNormals()
  chest.geometry = shape
  const face = cloth(
    head,
    fur,
    0,
    .08,
    0,
    bear ? .46 : pip ? .352 : .424,
    bear ? .348 : .34,
    .35,
  )
  if (!seed) face.geometry = shape
  feltHead(face, seed ? 0 : bear ? .16 : .1)
  if (!seed) knit(chest, bear ? 68 : 54, 26)
  const dart = []
  for (let i = 0; i <= 38; i++) {
    const angle = i * Math.PI / 38
    const y = Math.cos(angle),
      r = Math.sin(angle) * (1 - y * (seed ? 0 : bear ? .16 : .1))
    dart.push(
      new T.Vector3(
        face.scale.x * r * .938,
        .08 + face.scale.y * y,
        face.scale.z * r * .368,
      ),
    )
  }
  seam(head, dart, bear ? 0x773923 : seed ? 0xe3923d : 0xdba77a)
  const eyes = [], ears = [], arms = [], elbows = [], legs = [], knees = []
  const stride = bear ? .21 : pip ? .144 : .117
  for (const s of [-1, 1]) {
    const leg = node(root, s * stride, .236, 0)
    const knee = node(leg, 0, -.085, .024)
    legs.push(leg)
    knees.push(knee)
    cloth(leg, fur, 0, -.043, 0, stride * .72, .107, .118)
    const foot = ball(
      knee,
      seed ? honey : fur,
      0,
      -.068,
      pip ? .118 : bear ? .136 : .064,
      stride * .89,
      .088,
      pip ? .224 : bear ? .238 : .128,
      !seed,
    )
    foot.rotation.y = s * .16
    const arm = node(body, s * w * .91, bear ? .449 : .413, .026)
    const length = seed ? .23 : bear ? .192 : .147
    const elbow = node(arm, 0, -length, 0)
    arms.push(arm)
    elbows.push(elbow)
    knit(
      cloth(
        arm,
        coat,
        0,
        -length * .45,
        0,
        bear ? .125 : .083,
        length * .74,
        bear ? .134 : .091,
      ),
      22,
      12,
    )
    ball(elbow, seed ? honey : fur, 0, 0, 0, bear ? .095 : .071)
    if (seed) ball(elbow, brass, s * .063, 0, 0, .018)
    cloth(
      elbow,
      fur,
      0,
      -length * .56,
      0,
      bear ? .12 : .067,
      length * .72,
      bear ? .118 : .076,
    )
    ball(
      elbow,
      seed || bear ? honey : fur,
      0,
      -length,
      .008,
      bear ? .127 : .077,
      bear ? .134 : .103,
      bear ? .112 : .078,
      pip,
    )
    const eye = ball(
      head,
      ink,
      s * (pip ? .128 : .151),
      .092,
      .325,
      .037,
      .048,
      .031,
    )
    eye.material.roughness = .21
    eyes.push(eye)
    ball(eye, glint, -.23, .31, .88, .21)
    ball(
      head,
      bear ? 0xad5033 : 0xf59576,
      s * (pip ? .18 : .208),
      .014,
      .297,
      .052,
      .026,
      .014,
    )
    const ear = node(head, s * (bear ? .298 : .116), .32)
    ears.push(ear)
    if (pip) {
      cloth(ear, fur, 0, .214, 0, .104, .319, .082)
      cloth(ear, 0xe29088, 0, .246, .059, .058, .223, .025)
      const tip = node(ear, 0, .438)
      ear.userData.tip = tip
      cloth(tip, fur, 0, .084, 0, .089, .154, .068)
      cloth(tip, 0xe29088, 0, .064, .056, .045, .108, .016)
      for (let i = 0; i < 6; i++) {
        ball(ear, 0xbc7559, s * .075, .095 + i * .052, .051, .006, .014, .005)
      }
    } else if (bear) {
      cloth(ear, fur, 0, 0, 0, .15, .146, .095)
      cloth(ear, 0xe8a369, 0, 0, .076, .089, .092, .03)
    } else {
      const h = s < 0 ? .198 : .126
      cloth(ear, s < 0 ? 0x247761 : 0x76ad5a, 0, h * .72, 0, .093, h, .05)
      cord(ear, 0xb5c572, .006, [0, 0, .045], [0, h, .052], [0, h * 1.53, .033])
    }
  }
  let nose, flap, blossom
  if (!seed) {
    cloth(
      head,
      bear ? 0xf0c18e : 0xffebcf,
      0,
      -.034,
      .335,
      bear ? .172 : .118,
      .109,
      .08,
    )
    nose = ball(
      head,
      bear ? ink : 0xb75950,
      0,
      .014,
      .409,
      bear ? .068 : .042,
      .036,
      .029,
    )
    cord(head, leather, .006, [0, -.012, .416], [0, -.045, .415], [
      .027,
      -.058,
      .41,
    ])
  }
  if (pip) {
    cloth(body, fur, -.24, .115, -.165, .118, .13, .12)
    knit(cloth(body, 0xd53929, 0, .512, 0, .31, .084, .28), 40, 8)
    const scarf = knit(
      cloth(body, 0xe4432c, .164, .365, .237, .073, .194, .044),
      16,
      15,
    )
    scarf.rotation.z = .39
    for (let j = -2; j <= 2; j++) {
      cord(body, 0xf19b58, .006, [.211 + j * .014, .208, .24], [
        .227 + j * .014,
        .185,
        .245,
      ], [.235 + j * .016, .14 + .013 * Math.abs(j), .26])
    }
    for (const s of [-1, 1]) {
      for (let j = 0; j < 2; j++) {
        cord(head, 0xffe0b0, .003, [s * .08, -.04, .388], [
          s * .18,
          -.052 + j * .03,
          .362,
        ], [s * .264, -.085 + j * .057, .321])
      }
    }
  } else if (bear) {
    cloth(body, fur, 0, .21, .24, .269, .327, .176)
    for (const s of [-1, 1]) {
      const vest = knit(
        cloth(body, coat, s * .251, .27, .255, .175, .32, .17),
        30,
        22,
      )
      vest.rotation.z = -s * .18
      cord(body, thread, .013, [s * .16, .56, .321], [s * .111, .28, .389], [
        s * .178,
        .035,
        .343,
      ])
    }
    for (let j = 0; j < 3; j++) {
      ball(body, brass, .158, .132 + j * .122, .408, .034, .034, .021)
    }
    knit(cloth(body, 0xe5a22c, 0, .577, 0, .414, .083, .34), 62, 8)
  } else {
    cord(body, leather, .034, [-.19, .54, .136], [-.086, .379, .247], [
      .223,
      .15,
      .206,
    ])
    const bag = node(body, .162, .146, .223)
    bag.rotation.z = -.135
    const pouch = node(
      bag,
      0,
      0,
      0,
      new T.Mesh(
        new T.BoxGeometry(.33, .223, .117),
        new T.MeshStandardMaterial({ color: leather }),
      ),
    )
    seam(
      bag,
      Array.from(
        { length: 6 },
        (_, i) => new T.Vector3(.151, .081 - i * .033, .06),
      ),
      thread,
    )
    seam(
      bag,
      Array.from(
        { length: 6 },
        (_, i) => new T.Vector3(-.151, .081 - i * .033, .06),
      ),
      thread,
    )
    blossom = node(bag, 0, .083, .046)
    cord(blossom, 0x618349, .012, [0, 0, 0], [.06, .15, .055], [.175, .32, .08])
    cloth(blossom, 0x559652, .153, .184, .075, .102, .039, .018).rotation.z =
      .54
    for (let j = 0; j < 8; j++) {
      const a = j * Math.PI / 4
      cloth(
        blossom,
        0xffcb67,
        .175 + .084 * Math.cos(a),
        .32 + .084 * Math.sin(a),
        .08,
        .068,
        .04,
        .032,
      ).rotation.z = a
    }
    ball(blossom, 0xdc5933, .175, .32, .114, .064)
    flap = node(bag, 0, .107, .057)
    ball(flap, 0xaa5930, 0, -.056, .014, .171, .092, .032)
    ball(flap, brass, 0, -.097, .052, .041, .042, .018)
    ball(flap, glow(0xffc655), 0, -.097, .07, .022)
    for (let j = 0; j < 7; j++) {
      ball(pouch, thread, -.135 + j * .044, -.085, .06, .011, .005, .004)
    }
  }
  const gear = outfit(head, body, bear, pip)
  root.userData.role = gear.name
  const shadow = ball(
    stage,
    new T.MeshBasicMaterial({
      color: 0x161325,
      transparent: true,
      opacity: .35,
      depthWrite: false,
    }),
    x,
    .008,
    z,
    w + .065,
    .006,
    depth,
  )
  shadow.scale.multiplyScalar(size)
  return {
    root,
    gear,
    body,
    head,
    arms,
    elbows,
    eyes,
    ears,
    legs,
    knees,
    flap,
    blossom,
    nose,
    shadow,
    x,
    z,
    size,
  }
}
const cast = [
  puppet('Pip', -1.14, .09, .949, 0xffe5bc, 0x25647b),
  puppet('Mimo', 0, .37, .875, 0xffbf5b, 0xc95b2e),
  puppet('Bruno', 1.14, 0, 1.13, 0xa65631, 0x235958),
]
// Lula's two pairs of silk wings pivot separately on a short thorax.
const lula = node(stage)
lula.name = 'Lula'
lula.userData.role = 'Aerial scout'
const wings = []
const enamel = new T.MeshStandardMaterial({
  color: 0x117c80,
  emissive: 0x073638,
  roughness: .27,
  metalness: .18,
})
const edge = glow(0xffdfa1)
for (const s of [-1, 1]) {
  for (const fore of [true, false]) {
    const hinge = node(lula, .017 * s, fore ? .035 : -.007, 0)
    wings.push(hinge)
    const spar = node(hinge)
    spar.rotation.z = s * (fore ? .235 : -.176)
    const span = fore ? .324 : .302
    const width = fore ? .04 : .049
    const silk = new T.MeshPhysicalMaterial({
      color: fore ? 0xc7fbfa : 0x6be4dc,
      emissive: 0x387f89,
      iridescence: .7,
      transparent: true,
      opacity: .69,
      depthWrite: false,
      side: T.DoubleSide,
    })
    const membrane = new T.Shape()
    membrane.moveTo(0, 0)
    membrane.bezierCurveTo(
      s * span * .31,
      width * .75,
      s * span * 1.03,
      width * 1.46,
      s * span,
      0,
    )
    membrane.bezierCurveTo(
      s * span * .96,
      -width * 1.36,
      s * span * .53,
      -width * .66,
      0,
      0,
    )
    node(spar, 0, 0, 0, new T.Mesh(new T.ShapeGeometry(membrane), silk))
    cord(spar, edge, .0035, [0, 0, .002], [s * span * .5, width * .74, .002], [
      s * span * .89,
      width * .67,
      .002,
    ], [s * span, 0, .002])
    cord(spar, glint, .0019, [0, 0, .002], [s * span * .55, .004, .002], [
      s * span * .94,
      -.009,
      .002,
    ])
    for (const n of [.42, .62, .78]) {
      cord(spar, glint, .0014, [span * s * n, .003, .003], [
        span * s * (n + .12),
        -.024,
        .003,
      ])
    }
    ball(spar, 0xd1762b, s * span * .84, width * .68, .004, .019, .006, .004)
  }
  ball(lula, enamel, s * .031, .107, .018, .043, .041, .036)
  ball(lula, ink, s * .035, .111, .047, .023, .024, .014)
  ball(lula, glint, s * .035 - .005, .12, .059, .007)
  for (let n = 0; n < 3; n++) {
    cord(lula, leather, .003, [s * .017, .039 - n * .022, 0], [
      s * .048,
      .034 - n * .025,
      .01,
    ], [s * .061, .017 - n * .025, .03])
  }
}
ball(lula, brass, 0, .022, 0, .037, .061, .031)
for (let n = 0; n < 9; n++) {
  const radius = .019 - n * .00092
  ball(
    lula,
    n === 8 ? glint : enamel,
    0,
    -.046 - n * .03,
    -n * .004,
    radius,
    .018,
    radius,
  )
  ball(lula, edge, 0, -.057 - n * .03, -n * .004, radius, .004, radius)
}
const lantern = halo(lula, 0xffb850, .22, .72)
lantern.position.y = -.287
const lulaLight = node(
  lula,
  0,
  -.085,
  .073,
  new T.PointLight(0xffc266, .45, 2.1),
)
cast.forEach(p=>dressActor(p,p.root.name.toLowerCase()))
const wingPose=dressDragonfly(lula,lulaLight,wings)
const field = node(scene)
const room = node(scene)
installScreen(scene)
const mexico = chichenStage(scene, cloth, node, glow)
mexico.set.visible = false
const boat = createNautilus()
boat.setPaint('nautilus')
boat.updateLandingGear(true)
boat.ship.scale.x = hullLengthScale
boat.ship.rotation.y = Math.PI + .24
boat.setUnderway(false)
node(field, -.6, .95, -5.9, boat.ship)
const { cockpit } = boat.cabin
// Leave the center aisle open for the puppet stage.
const cushion = new T.SphereGeometry(.5, 32, 20)
const verts = cushion.attributes.position
for (let v = 0; v < verts.count; v++) {
  const round = (n) => Math.sign(n) * Math.pow(2 * Math.abs(n), .26) * .5
  verts.setXYZ(
    v,
    round(verts.getX(v)),
    round(verts.getY(v)),
    round(verts.getZ(v)),
  )
}
cushion.computeVertexNormals()
const furniture = cockpit.getObjectByName('Four-seat cockpit furniture')
for (const seat of furniture.children) {
  if (seat.name.endsWith('seat')) {
    seat.position.x *= 1.14
    seat.scale.setScalar(.74)
    seat.position.y = .086
    seat.traverse((part) => {
      if (part.material?.name === 'White seat upholstery') {
        const { width, height, depth } = part.geometry.parameters
        part.geometry = cushion
        part.scale.set(width, height, depth)
        part.material.color.setHex(0x4e8486)
        part.material.map = fibers
      }
    })
    seat.position.z = -Math.abs(seat.position.z) *
      (seat.position.z > 0 ? 1.76 : .6)
    seat.rotation.y = -Math.PI / 2 - Math.sign(seat.position.x) * .47
  }
}
furniture.getObjectByName('Flight dashboard').position.z = -.16
node(room, 0, -1.995, 0, cockpit).scale.setScalar(6)
for (
  const [radius, height, color] of [
    [2.65, 0, 0xb65b36],
    [2.55, .001, 0xe6af72],
    [2.49, .002, 0x245769],
  ]
) {
  const rug = node(
    room,
    0,
    height,
    0,
    new T.Mesh(
      new T.CircleGeometry(radius, 96),
      new T.MeshStandardMaterial({ color, roughness: 1, map: fibers }),
    ),
  )
  rug.rotation.x = -Math.PI / 2
  rug.scale.y = .52
}
for (const side of [-1, 1]) {
  const lantern = node(room, side * 1.96, 0, -.69)
  for (const h of [.09, .68]) ball(lantern, 0xba7336, 0, h, 0, .26, .09, .26)
  ball(lantern, glow(0xffd486), 0, .38, 0, .165, .32, .165)
  halo(lantern, 0xff972d, 1.32, .58).position.set(0, .4, .17)
  node(lantern, 0, .39, 0, new T.PointLight(0xffad58, 1.1, 2))
}
const sky = document.createElement('canvas')
sky.width = 2
sky.height = 512
const ctx = sky.getContext('2d'),
  gradient = ctx.createLinearGradient(0, 0, 0, 512)
for (
  const [pos, c] of [[0, '#101638'], [.51, '#23436c'], [.64, '#c47876'], [
    .77,
    '#ffbd76',
  ], [1, '#e07452']]
) gradient.addColorStop(pos, c)
ctx.fillStyle = gradient
ctx.fillRect(0, 0, 2, 512)
const texture = new T.CanvasTexture(sky)
texture.colorSpace = T.SRGBColorSpace
node(
  scene,
  0,
  8,
  -32,
  new T.Mesh(
    new T.PlaneGeometry(155, 62),
    new T.MeshBasicMaterial({ map: texture, fog: false }),
  ),
)
const stars = []
for (let i = 0; i < 650; i++) stars.push(rand() * 80 - 40, rand() * 24 - 4, -31)
scene.add(
  new T.Points(
    new T.BufferGeometry().setAttribute(
      'position',
      new T.Float32BufferAttribute(stars, 3),
    ),
    new T.PointsMaterial({ size: .056, color: 0xffebdb }),
  ),
)
ball(scene, glow(0xffedc2), 11, 8, -28, 1.54)
const lawn = fibers.clone()
lawn.repeat.set(24, 16)
lawn.needsUpdate = true
const ground = cloth(field, 0x23504a, 0, -.18, -3, 22, .18, 21)
ground.material.map = lawn
ground.material.bumpMap = null
for (let i = 0; i < 23; i++) {
  cloth(
    field,
    0x29485b,
    rand() * 42 - 21,
    -1,
    -17 - rand() * 6,
    4,
    rand() * 4 + 1,
    4,
  )
}
for (let i = 0; i < 120; i++) {
  const x = rand() * 10 - 5, z = rand() * 6 - 4
  if (Math.abs(x) < 1.87 && z > -.7 || Math.abs(x - .11) < .84 && z < -.7) {
    continue
  }
  const h = .07 + rand() * .25
  cloth(field, 0x39705b, x, h * .41, z, .045, h * .64, .04).rotation.z =
    rand() - .5
  if (i % 3 === 0) {
    cloth(field, i % 2 ? 0xffaf59 : 0xffd6a3, x, h, z, .048, .05, .046)
  }
}
scene.add(new T.HemisphereLight(0xfff4ea, 0xe8b3a0, .92))
node(scene, -3, 6, 4, new T.DirectionalLight(0xffe0ae, 1.87))
node(scene, 3, 3, -4, new T.DirectionalLight(0xffb771, 3.1))
scene.background = new T.Color(0x101638)
scene.fog = new T.FogExp2(0xc88a87, .033)
const flower = node(field, -1.78, 0, .49)
cord(flower, 0x386846, .017, [0, 0, 0], [.04, .24, .01], [0, .44, 0])
for (let i = 0; i < 7; i++) {
  const a = i * 2 * Math.PI / 7
  cloth(
    flower,
    0xffc073,
    .098 * Math.sin(a),
    .44 + .098 * Math.cos(a),
    0,
    .054,
    .091,
    .045,
  ).rotation.z = -a
}
ball(flower, 0xc45d29, 0, .44, .039, .074)
for (let i = 0; i < 42; i++) {
  const x = (rand() > .5 ? 1 : -1) * (1.98 + rand() * 1.5)
  const leaf = cloth(
    field,
    rand() > .5 ? 0x1f5652 : 0x48785b,
    x,
    .055,
    rand() * 2.4 - .89,
    .052,
    .13 + rand() * .174,
    .033,
  )
  leaf.rotation.z = rand() * 1.7 - .85
}
// Embroidered seed heads in the foreground make the flower a place to return to.
for (
  const [x, z, h] of [[-2.02, .3, .72], [1.93, .42, .4], [2.2, .28, .49], [
    -2.46,
    -.2,
    .38,
  ]]
) {
  const stem = node(field, x, 0, z)
  cord(stem, 0x719059, .011, [0, 0, 0], [.032, h * .62, .019], [0, h, 0])
  for (let j = 0; j < 5; j++) {
    const a = j * 2 * Math.PI / 5
    cloth(
      stem,
      0xffe2a9,
      .059 * Math.cos(a),
      h + .059 * Math.sin(a),
      0,
      .052,
      .03,
      .027,
    ).rotation.z = a
  }
  ball(stem, 0xe18724, 0, h, .031, .041)
}
const rim = node(scene, 3, 3, -2, new T.DirectionalLight(0xffbf6b, 1.1))
stage.traverse((o) => {
  if (o.isMesh && !o.material.transparent) o.castShadow = true
})
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
rim.castShadow = true
Object.assign(rim.shadow.camera, {
  left: -3,
  right: 3,
  bottom: -3,
  top: 3,
  near: .1,
  far: 11,
})
rim.shadow.mapSize.set(1024, 1024)
rim.shadow.normalBias = .007
for (const env of [field, room]) {
  env.traverse((o) => {
    if (o.isMesh && (o.geometry.type === 'CircleGeometry' || o.scale.x > 20)) {
      o.receiveShadow = true
    }
  })
}
const { clamp, lerp, smoothstep } = T.MathUtils
const vec = (...a) => new T.Vector3(...a)
const track = new T.CatmullRomCurve3([
  vec(-1.8, .52, .73),
  vec(-1.95, 1.49, .4),
  vec(-1.32, 2.03, .14),
  vec(-.46, 1.73, .91),
  vec(-.88, 1.36, .83),
])
const toe = boat.ship.localToWorld(boat.boarding.toe.clone())
const sill = boat.ship.localToWorld(boat.boarding.sill.clone())
const params = new URLSearchParams(location.search)
let t = clamp(Number(params.get('time')) || 0, 0, 120)
let paused = params.has('still'), preset = location.hash === '#cabin' ? 2 : 0
let pointer = null, hold = 0, blend = 0, playTime = 0
const drag = vec(), dragTarget = vec()
const touch = vec()
function resize() {
  renderer.setSize(innerWidth, innerHeight)
  camera.aspect = innerWidth / innerHeight
  camera.fov = 2 * Math.atan(.32 * Math.max(1, 1.6 / camera.aspect)) * 180 /
    Math.PI
  camera.updateProjectionMatrix()
}
resize()
addEventListener('resize', resize)
// Host adapters supply normalized positions only. Camera frames never enter the stage.
addEventListener('nautilus-hand', ({ detail }) => {
  if (paused || pointer !== null) return
  if (!detail || detail.tracked === false) {
    hold = 0
    return
  }
  if (!Number.isFinite(detail.x) || !Number.isFinite(detail.y)) return
  touch.set(clamp(detail.x, 0, 1) * 2 - 1, 1 - clamp(detail.y, 0, 1) * 2, 0)
  hold = .46
})
// The real drum provides the sound. Exaggerate membrane travel for projection.
const drum = node(room, -.585, .025, .835)
drum.name = 'Pip’s hand drum'
function shell(radius, height, y, color) {
  return node(
    drum,
    0,
    y,
    0,
    new T.Mesh(
      new T.CylinderGeometry(radius, radius, height, 56),
      new T.MeshStandardMaterial({ color, roughness: .76 }),
    ),
  )
}
shell(.302, .31, .174, 0xa34430)
for (const y of [.033, .318]) shell(.326, .048, y, 0x733b23)
for (let i = 0; i < 18; i++) {
  const point = (
    angle,
    h,
  ) => [.308 * Math.cos(angle), h, .308 * Math.sin(angle)]
  const angle = i * Math.PI / 9
  const start = i % 2 ? .06 : .29
  cord(
    drum,
    thread,
    .008,
    point(angle, start),
    point(angle + Math.PI / 18, .175),
    point(angle + Math.PI / 9, .35 - start),
  )
}
const skin = node(
  drum,
  0,
  .35,
  0,
  new T.Mesh(
    new T.CircleGeometry(.303, 56),
    new T.MeshStandardMaterial({ color: 0xffd9a3 }),
  ),
)
skin.rotation.x = -Math.PI / 2
const tufts = []
for (let i = 0; i < 7; i++) {
  const a = i * 2.4, r = .07 * Math.sqrt(i)
  tufts.push(
    cloth(
      drum,
      i % 2 ? 0xeaa625 : 0x308787,
      r * Math.cos(a),
      .381,
      r * Math.sin(a),
      .036,
      .031,
      .036,
    ),
  )
}
const picker = new T.Raycaster()
let impactAge = Infinity, force = 0, drumFinger = null, drumHold = 0
function tapDrum(amount = 1) {
  if (paused || preset !== 3 || document.hidden) return
  impactAge = 0
  force = clamp(amount, .28, 1)
}
function drumResponse(dt) {
  if (preset !== 3) return 0
  if (drumFinger !== null) drumHold += dt
  const ring = force * Math.exp(-impactAge * 1.62)
  const wave = Number.isFinite(impactAge) ? Math.sin(impactAge * 26) : 0
  skin.position.y = .35 + .026 * wave * ring
  tufts.forEach((tuft, i) => {
    const bounce = Number.isFinite(impactAge)
      ? Math.abs(Math.sin(impactAge * (10 + i * .56)))
      : 0
    tuft.position.y = skin.position.y + .031 +
      ring * bounce * (.13 + .028 * (i % 4))
  })
  impactAge += dt * (drumFinger !== null && drumHold > .25 ? 12 : 1)
  return ring
}
// An adult can opt in to one connected drum pad. No MIDI output or storage.
let midiInput = null
function detachPad() {
  if (midiInput) midiInput.onmidimessage = null
  midiInput = null
}
function padHit({ data }) {
  if ((data[0] & 240) === 144 && data[2] > 0) tapDrum(data[2] / 127)
}
async function attachPad() {
  if (midiInput) {
    detachPad()
    return
  }
  try {
    const access = await navigator.requestMIDIAccess()
    if (preset !== 3) return
    const inputs = Array.from(access.inputs.values()).filter((input) =>
      input.state === 'connected'
    )
    if (inputs.length !== 1) {
      console.warn('Connect one MIDI pad to enable drum play.')
      return
    }
    midiInput = inputs[0]
    midiInput.onmidimessage = padHit
  } catch {
    console.warn('MIDI unavailable. Touch and keyboard play remain available.')
  }
}

// Live direction shares the same rigs and poses as the scripted performance.
let live = params.has('live') || document.body.hasAttribute('data-live')
const gestures = { pip: Infinity, mimo: Infinity, bruno: Infinity }
const players = Object.keys(gestures)
let nextAction = 1, nextRoom = 20, turn = 0
let spanish = false, lastPhrase = ''
function narrate(phase) {
  const phrase = phase < 6
    ? '¡Hola! Estamos en Chichén Itzá, en México.'
    : phase < 14
    ? 'Mira la escalera. ¿Adónde va Lula?'
    : phase < 22
    ? '¡Hasta arriba!'
    : phase < 32
    ? 'Vamos a mirar desde el otro lado.'
    : phase < 40
    ? '¡Otra escalera!'
    : 'Lula, ¿volvemos juntos?'
  if (phrase === lastPhrase || !spanish || paused) return
  const speech = new SpeechSynthesisUtterance(phrase)
  speech.lang = 'es-MX'
  speech.rate = .88
  lastPhrase = phrase
  speechSynthesis.speak(speech)
}
function selectRoom(n) {
  if (spanish) window.speechSynthesis.cancel()
  spanish = false
  lastPhrase = ''
  detachPad()
  impactAge = Infinity
  force = 0
  pointer = drumFinger = null
  preset = n
  t = 0
  paused = false
  hold = blend = 0
  for (const name of players) gestures[name] = Infinity
}
function cue(action) {
  if (action === 'spanish') {
    if (preset !== 4) cue('chichen')
    if (!window.speechSynthesis) return
    spanish = !spanish
    lastPhrase = ''
    if (spanish) narrate(t % 48)
    else speechSynthesis.cancel()
    return
  }
  if (action === 'pause') {
    paused = !paused
    if (paused && spanish) speechSynthesis.cancel()
    return
  }
  if (action === 'live') {
    live = true
    selectRoom(1)
    turn = 0
    nextAction = .65
    nextRoom = 20
    return
  }
  const rooms = ['story', 'meadow', 'cabin', 'drum', 'chichen']
  if (rooms.includes(action)) {
    live = false
    selectRoom(rooms.indexOf(action))
  } else if (action === 'tap') {
    if (preset !== 3) {
      live = false
      selectRoom(3)
    }
    tapDrum()
  } else if (players.includes(action)) {
    if (!preset) {
      const room = t >= 99 ? 2 : 1
      selectRoom(room)
    }
    paused = false
    gestures[action] = 0
    nextAction = 4
    nextRoom = Math.max(nextRoom, 4)
  }
}
function guide(x, y) {
  if (paused || pointer !== null) return
  touch.set(2 * clamp(x, 0, 1) - 1, 1 - 2 * clamp(y, 0, 1), 0)
  hold = 2.6
}
function direct(dt) {
  // Preserve the anticipation and landing even on a slow projector.
  for (const name of players) gestures[name] += Math.min(dt, .16)
  if (
    !live || pointer !== null || drumFinger !== null || hold > 0 || blend > 0
  ) return
  nextRoom -= dt
  nextAction -= dt
  if (nextRoom <= 0) {
    selectRoom(preset === 3 ? 1 : preset + 1)
    canvas.animate([{ opacity: .2 }, { opacity: 1 }], {
      duration: 680,
      easing: 'ease-out',
    })
    nextRoom = preset === 3 ? 14 : 19 + Math.random() * 4
    nextAction = 1
  } else if (nextAction <= 0 && nextRoom > 3.5) {
    if (preset === 3) tapDrum(.55 + Math.random() * .45)
    else {
      const who = turn % 3
      gestures[players[who]] = 0
      turn += 1 + (turn > 2 && Math.random() < .45 ? 1 : 0)
    }
    nextAction = preset === 3 ? 3 + Math.random() : 4 + Math.random() * 1.6
  }
}
function gesture(name, up, stay, down) {
  const age = gestures[name]
  return smoothstep(age, 0, up) * (1 - smoothstep(age, stay, down))
}
if (
  params.get('site') === '483' || location.hash === '#chichen-itza' ||
  document.body.hasAttribute('data-chichen')
) {
  cue('chichen')
  t = Number(params.get('time')) || 0
  paused = params.has('still')
} else if (live) cue('live')

const canvas = renderer.domElement
function steer(e) {
  touch.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2, 0)
  hold = 2.6
}
canvas.onpointerdown = (e) => {
  if (paused) return
  if (preset === 3 && drumFinger === null) {
    picker.setFromCamera({
      x: e.clientX / innerWidth * 2 - 1,
      y: 1 - e.clientY / innerHeight * 2,
    }, camera)
    if (picker.intersectObject(drum, true).length) {
      canvas.setPointerCapture(e.pointerId)
      drumFinger = e.pointerId
      drumHold = 0
      tapDrum()
      return
    }
  }
  if (pointer !== null) return
  if (live || preset === 4) {
    picker.setFromCamera({
      x: e.clientX / innerWidth * 2 - 1,
      y: 1 - e.clientY / innerHeight * 2,
    }, camera)
    for (const [i, p] of cast.entries()) {
      if (picker.intersectObject(p.root, true).length) {
        cue(players[i])
        break
      }
    }
  }
  canvas.setPointerCapture(e.pointerId)
  pointer = e.pointerId
  steer(e)
}
canvas.onpointermove = (e) => {
  if (pointer === e.pointerId) steer(e)
}
canvas.onlostpointercapture = (e) => {
  if (pointer === e.pointerId) pointer = null
  if (drumFinger === e.pointerId) drumFinger = null
}
addEventListener('blur', () => {
  drumFinger = null
  pointer = null
  hold = 0
})
addEventListener('keydown', (e) => {
  if (e.repeat) return
  if (preset === 3 && e.code === 'KeyD') tapDrum()
  if (preset === 3 && e.code === 'KeyM') attachPad()
  const action = {
    Digit0: 'story',
    Digit1: 'meadow',
    Digit2: 'cabin',
    Digit3: 'drum',
    Digit4: 'chichen',
    KeyV: 'spanish',
    KeyL: 'live',
    KeyP: 'pip',
    KeyB: 'bruno',
    KeyF: 'mimo',
    Space: 'pause',
  }[e.code]
  if (action) cue(action)
  if (e.code === 'KeyC') openDesk(cue, guide)
  if (e.key === 'Escape') hold = 0
})
// A fixed storyboard clock allows repeatable stills, previews and pauses.
const fade = (a, b) => smoothstep(t, a, b)
const beat = (a, b, c, d) => fade(a, b) * (1 - fade(c, d))
function perform(dt) {
  const story = !preset
  const exploring = preset === 4
  mexico.set.visible = exploring
  const { phase, watch, climb: ascent } = mexico.update(exploring ? t : 0)
  if (exploring && spanish) narrate(phase)
  const plazaStep = smoothstep(phase, 3, 8) - smoothstep(phase, 33, 39)
  const footfall = Math.sin(Math.PI * plazaStep * 6)
  const inside = preset === 2 || preset === 3 || story && t >= 99
  drum.visible = preset === 3
  const ring = drumResponse(dt)
  const board = story && !inside ? fade(78, 85) : 0
  // Let the audience see each landing. Pull back for the sneeze and flight.
  const pipShot = story ? beat(19, 26, 30, 34) : 0
  const bearShot = story ? beat(40, 45, 49.5, 54) : 0
  const close = pipShot + bearShot
  camera.zoom = 1 + pipShot * .81 + bearShot * (camera.aspect < 1 ? 1.32 : 1.01)
  camera.updateProjectionMatrix()
  room.visible = inside
  field.visible = !inside && !exploring
  scene.fog.density = exploring ? .012 : inside ? .011 : .027
  scene.fog.color.setHex(exploring ? 0xf7e9bf : 0xc88a87)
  const focusX = -.57 * pipShot + 1.29 * bearShot + .18 * board
  // After the cast clear the foreground, move to the ramp for the final ascent.
  const ramp = story && !inside ? fade(86, 93) : 0
  camera.position.set(
    focusX,
    1.28 + board * .68 - 1.12 * ramp + (preset === 3 ? .24 : 0),
    4.7 - .12 * close + .35 * board - 5.88 * ramp + (preset === 3 ? .27 : 0),
  )
  camera.lookAt(
    focusX,
    1.16 - .106 * pipShot - .094 * bearShot - .19 * board - .61 * ramp -
      (preset === 3 ? .065 : 0),
    -1.5 * board - 2.8 * ramp,
  )
  if (exploring) {
    camera.position.set(0, 1.32 + watch * .48, 6.35 + watch * .43)
    camera.lookAt(0, 1.59 + .12 * watch, 0)
  }
  camera.updateMatrixWorld()
  const land = story ? beat(23, 27, 33, 34) : 0
  const bearLand = story ? beat(42, 45, 51, 54) : 0
  const nap = story ? 1 - fade(46, 49) : 0
  const sneeze = story ? beat(33.4, 33.8, 33.86, 34.68) : 0
  const end = story ? fade(110, 117) : 0
  playTime = (pointer !== null || hold > 0 || blend > 0) ? playTime + dt : 0
  const time = t
  // Follow a quick flight with a long, nearly still hover.
  const stops = [[-1.38, 1.65], [-.48, 1.94], [.78, 1.76], [1.43, 1.91], [
    .16,
    1.58,
  ]]
  const cycle = exploring ? (time % 48) / 3.2 : time / 3.6
  const from = stops[Math.floor(cycle) % stops.length]
  const to = stops[(Math.floor(cycle) + 1) % stops.length]
  const dart = smoothstep(cycle % 1, .63, .94)
  const flight = vec(
    lerp(from[0], to[0], dart),
    lerp(from[1], to[1], dart) + .11 * Math.sin(Math.PI * dart),
    .82,
  )
  if (story) {
    if (t < 34) track.getPoint(clamp((t - 6) / 18, 0, 1), flight)
    else if (t < 54) {
      flight.set(
        lerp(-.88, 1.14, fade(34, 42)),
        1.35 + .78 * Math.sin(Math.PI * fade(34, 44)),
        .87,
      )
      flight.lerp(vec(1.12, 1.93, .82), fade(51, 54))
    } else if (t < 60) flight.lerp(vec(1.12, 1.93, .82), 1 - fade(54, 60))
    if (t < 99) {
      flight.lerp(toe.clone().add(vec(0, .73, 0)), fade(76, 84))
      flight.lerp(sill.clone().add(vec(0, .17, 0)), fade(84, 91))
    } else flight.lerp(vec(0, 1.68, .64), end)
  }
  if (preset === 3) flight.set(-.38 + .14 * ring, 1.78 + .34 * ring, .83)
  const hopCue = gesture('pip', .29, .34, .69)
  const showFlower = gesture('mimo', .88, 2.17, 2.98)
  const wave = gesture('bruno', .67, 2.19, 2.96)
  const bloom = gesture('mimo', .48, 2.52, 3.13)
  if (preset === 1 || preset === 2) {
    flight.lerp(vec(-1.55, 1.97, .53), gesture('pip', .39, 1.02, 1.85))
    flight.lerp(vec(.33, 1.27, .94), showFlower)
    flight.lerp(vec(1.63, 1.68, .71), wave)
  }
  if (exploring) {
    // Round the near corner outside the sanctuary and descend the adjacent stairs.
    const turn = smoothstep(phase, 17, 31)
    const bearing = -Math.PI * .5 * turn
    const radius = 5.55 - 4.21 * ascent + .87 * Math.sin(Math.PI * turn)
    const stairPoint = vec(
      Math.sin(bearing) * radius,
      .23 + ascent * 3.87 + .58 * Math.sin(Math.PI * turn),
      Math.cos(bearing) * radius,
    )
    mexico.town.localToWorld(stairPoint)
    flight.lerp(stairPoint, watch)
  }
  const active = pointer !== null || hold > 0
  // Work in camera coordinates so the frame margin survives tilting at the ramp.
  if (active || blend > 0) {
    const reachDepth = exploring
      ? camera.position.z - .82
      : preset === 3
      ? 4.15
      : 3.88 - .12 * close
    const h = reachDepth * Math.tan(camera.fov * Math.PI / 360) / camera.zoom
    const w = h * camera.aspect
    dragTarget.set(
      clamp(touch.x * w, .36 - w, w - .36),
      clamp(touch.y * h, .34 - h, h - .27),
      -reachDepth,
    )
    camera.localToWorld(dragTarget)
    dragTarget.y = Math.max(.29, dragTarget.y)
    // Glide above or below a face without changing sides on a few pixels of jitter.
    for (const p of cast) {
      if (board > .05) break
      const eye = p.size * (p.root.name === 'Bruno' ? 1.03 : .91)
      if (
        Math.abs(
            dragTarget.x - p.x -
              (exploring ? [-.94, -1.02, .78][cast.indexOf(p)] * plazaStep : 0),
          ) < .48 && Math.abs(dragTarget.y - eye) < .39
      ) {
        const below = dragTarget.y < eye - .09 ||
          dragTarget.y < eye + .09 && drag.y < eye
        dragTarget.y = eye + (below ? -.43 : .43)
        // At close range there may only be clearance on one side of a face.
        if (close > .2) {
          const low = eye - .43, high = eye + .43
          const lowPoint = vec(dragTarget.x, low, dragTarget.z).project(camera)
          const highPoint = vec(dragTarget.x, high, dragTarget.z).project(
            camera,
          )
          if (lowPoint.y < -.64 && highPoint.y > .64) {
            dragTarget.x = focusX +
              (dragTarget.x > focusX ? 1 : -1) * Math.min(.58, w - .34)
            dragTarget.y = eye
          } else if (lowPoint.y < -.64) dragTarget.y = high
          else if (highPoint.y > .64) dragTarget.y = low
        }
      }
    }
    drag.lerp(dragTarget, blend === 0 ? 1 : 1 - Math.exp(-14 * dt))
  }
  if (pointer === null) hold = Math.max(0, hold - dt)
  blend = clamp(blend + (active ? 4 : -1.1) * dt, 0, 1)
  const free = blend > 0
  for (const [i, p] of cast.entries()) {
    const {
      root,
      body,
      head,
      arms,
      elbows,
      legs,
      knees,
      eyes,
      ears,
      shadow,
      x,
      z,
      size,
    } = p
    const pip = i === 0, bear = i === 2
    const walk = story && !inside ? fade(78 + i * 3.8, 87 + i * 3.8) : 0
    const climb = story && !inside ? fade(87 + i * 3.8, 91 + i * 3.8) : 0
    const stride = exploring
      ? footfall
      : Math.sin(Math.PI * (14 * walk + 8 * climb))
    root.visible = shadow.visible = climb < 1
    root.position.set(x, 0, z).lerp(toe, walk).lerp(sill, climb)
    root.position.x += (pip ? -.83 : bear ? .75 : -.09) *
      Math.sin(Math.PI * walk)
    root.position.y += .026 * Math.abs(stride)
    root.rotation.y = story && !inside
      ? (Math.PI + Math.atan2(x - toe.x, z - toe.z)) *
        fade(77 + i * 3.8, 79 + i * 3.8)
      : 0
    if (exploring) {
      const angle = watch * (1 - blend)
      const side = i === 2 ? 1 : -1
      const step = plazaStep
      const steps = footfall
      root.position.x += side * [.94, 1.02, .78][i] * step
      root.position.z -= .47 * step
      root.position.y += .019 * Math.abs(steps)
      root.rotation.y = -side * 2.38 * angle
    }
    root.scale.setScalar(size * (1 - .74 * walk))
    shadow.position.set(
      root.position.x,
      lerp(0, sill.y, climb) + .009,
      root.position.z,
    )
    shadow.material.opacity = .34 * (1 - .5 * climb)
    shadow.scale.set(bear ? .54 : .33, .005, .267).multiplyScalar(root.scale.x)
    const hop = pip && story
      ? beat(12, 12.38, 12.4, 12.85) + beat(34, 34.33, 34.35, 34.77)
      : 0
    root.position.y += hop * .124
    if (pip) {
      const bounce = gesture('pip', .38, .4, .81)
      root.position.y += .305 * bounce
      shadow.material.opacity *= 1 - .64 * bounce
    }
    const distance = flight.distanceTo(vec(x, size * .97, z + .33))
    const rest = bear ? nap * (1 - blend) : 0
    // Anticipation, release and weight settling back onto both feet.
    const gather = pip && story
      ? Math.max(beat(11.58, 11.92, 12, 12.23), beat(32.35, 33.2, 33.34, 33.68))
      : 0
    const wake = bear && story ? beat(47.4, 49.5, 50.3, 52.3) : 0
    const attention = story
      ? lerp(pip ? fade(7, 10) : bear ? 1 - nap : fade(13, 16), 1, blend)
      : 1
    const other = story
      ? (pip
        ? beat(28, 29, 31, 32)
        : bear
        ? beat(54, 55, 58, 59)
        : Math.max(beat(28.8, 29.7, 31.6, 32.4), beat(34, 35, 38, 40)))
      : 0
    const look = flight.clone().lerp(
      vec(pip ? -1.78 : .16, pip ? .42 : .37, .66),
      1 - attention,
    )
    look.lerp(vec(pip ? 0 : -1.14, 1, .45), other)
    if (end) look.lerp(vec(0, 1.85, .77), end)
    if (free) look.lerp(drag, blend)
    if (exploring) look.x -= root.position.x - x
    const near = (1 -
      smoothstep(
        free ? look.distanceTo(vec(x, size * .97, z + .33)) : distance,
        .55,
        1.17,
      )) * (1 - rest)
    // Translate vertical travel into a different invitation for each puppet.
    const visit = blend *
      (1 - smoothstep(Math.abs(drag.x - root.position.x), .23, .81)) *
      (1 - walk)
    const lift = visit * smoothstep(drag.y, .42, 1.95)
    const still = story ? Math.max(land, bearLand, end) * (1 - blend) : 0
    const shared = story ? beat(28.8, 29.65, 31.1, 32.2) * (1 - blend) : 0
    const nod = i === 1 && story
      ? beat(29.6, 30, 30.12, 30.61) * (1 - blend)
      : 0
    const breath = (1 - still) *
      Math.sin(time * (bear ? 1.37 : pip ? 2.41 : 1.87) + i)
    body.position.y = (bear ? .247 : .19) + breath * (bear ? .018 : .009) -
      rest * .033 - gather * .047 + wake * .037
    body.rotation.x = (pip ? .109 : bear ? .029 : 0) + rest * .237 +
      (pip ? sneeze * .38 - gather * .155 : -wake * .09)
    body.rotation.z = (bear ? -.061 : pip ? .032 : -.04) * near + stride * .076
    head.rotation.set(
      -.49 * Math.atan2(look.y - size * .96, 1 + Math.abs(look.x - x)) +
        .22 * rest,
      .53 * Math.atan2(look.x - x, .79) * (1 - walk),
      rest * -.23 + (pip ? .102 : -.118) * near,
    )
    if (exploring) {
      const attention = watch * (1 - blend)
      head.rotation.y *= 1 - attention
      head.rotation.x = lerp(head.rotation.x, -.4 * ascent, attention)
      head.rotation.z += .13 * attention * Math.sin(phase * .63)
    }
    if (pip || i === 1) {
      // A curious glance, an answering nod, then both return their attention to Lula.
      const sign = pip ? 1 : -1
      head.rotation.y += sign * shared * .296
      head.rotation.z += sign * .104 * shared
      head.rotation.x += nod * .29
      body.rotation.z -= sign * shared * .082
    }
    if (!bear && showFlower) {
      head.rotation.y = lerp(head.rotation.y, pip ? .73 : .34, showFlower)
      head.rotation.x = lerp(head.rotation.x, .32, showFlower)
    }
    if (pip) body.rotation.x -= hopCue * .18
    if (preset === 3) {
      const listening = 1 - blend
      head.rotation.x = lerp(head.rotation.x, .22 - .38 * ring, listening)
      head.rotation.y = lerp(
        head.rotation.y,
        .47 * Math.sign(-.585 - x),
        listening,
      )
    }
    if (bear) {
      body.rotation.z += visit * .15 * (drag.x - x)
      head.rotation.z -= lift * .14
    }
    if (pip) {
      ears[0].rotation.z = .39 - .31 * attention
      ears[1].rotation.z = -.27 - .23 * near
      ears[0].userData.tip.rotation.x = 1.79 - .88 * near
      ears[1].userData.tip.rotation.x = .11 + sneeze * .74 + gather * .54
      const listen = preset === 3 ? Math.min(1, ring * 1.85) : lift
      ears[0].userData.tip.rotation.x = lerp(
        ears[0].userData.tip.rotation.x,
        .04,
        listen,
      )
      ears[1].rotation.z = preset === 3
        ? -.94 + .89 * listen
        : ears[1].rotation.z - .55 * lift
      if (preset === 3) ears[0].rotation.z = .58 - .49 * listen
      if (!p.printed) p.nose.position.y = .014 +
        .009 * (1 - still) * Math.pow(Math.max(0, Math.sin(time * 5)), 8)
    }
    if (p.flap) {
      p.blossom.visible = showFlower > .002
      p.blossom.scale.setScalar(Math.max(.001, showFlower))
      const closeToBag = 1 -
        smoothstep(drag.distanceTo(vec(.15, .34, .82)), .2, .62)
      p.flap.rotation.x = -1.42 *
        ((1 - attention) * Math.pow(Math.sin(time * 1.48), 2) +
          blend * closeToBag + bloom)
      p.flap.rotation.x = Math.max(-2.43, p.flap.rotation.x - .85 * bloom)
    }
    for (const k of [0, 1]) {
      const s = k ? 1 : -1
      if (i === 1) ears[k].rotation.z = -s * (.62 + .21 * near)
      const reach = near *
        (.26 + .74 * smoothstep(s * (look.x - x), -.13, .13)) * (1 - walk)
      arms[k].rotation.z = s *
        ((bear ? .36 : .27) + reach * (bear ? .59 : 1.19))
      arms[k].rotation.x = reach * .64 + s * stride * .48
      elbows[k].rotation.x = .22 + reach * .61 +
        (i === 1 ? .91 * (1 - attention) : rest * .63)
      if (bear) {
        arms[k].rotation.z = lerp(
          arms[k].rotation.z,
          s * (.36 + 1.77 * smoothstep(drag.y, .42, 1.95)),
          visit,
        )
        elbows[k].rotation.x += lift * .65
        arms[k].rotation.z += s * wake * 1.3
      }
      if (exploring && i === 1 && k === 0) {
        arms[k].rotation.z = lerp(
          arms[k].rotation.z,
          -1.08 - ascent * 1.07,
          watch * (1 - blend),
        )
      }
      if (bear && k === 1 && wave > 0) {
        arms[k].rotation.z = lerp(
          arms[k].rotation.z,
          2.26 + .32 * Math.sin(gestures.bruno * 9),
          wave,
        )
        elbows[k].rotation.x = lerp(elbows[k].rotation.x, .2, wave)
      }
      if (pip) arms[k].rotation.z += s * hopCue * .7
      legs[k].rotation.x = s * stride * .63 + (pip ? hopCue * .43 : 0)
      knees[k].rotation.x = Math.max(0, -s * stride) * .41
      const blink = Math.pow(
        Math.max(0, Math.cos(time * (1.09 + i * .117) + i * 2.45 + 1.2)),
        155,
      )
      const shut = bear && story
        ? (1 - fade(46 + k * 2, 46.6 + k * 2)) * (1 - blend)
        : 0
      eyes[k].scale.y = .048 *
        (1 - .94 * Math.max(shut, pip ? sneeze : 0, blink * (1 - still)))
    }
    p.printPose?.(camera)
    if (p.nose) {
      const landing = (pip ? land : bearLand) * (1 - blend)
      if (landing) {
        flight.lerp(
          p.nose.getWorldPosition(vec()).add(vec(.01, .041, .074)),
          landing,
        )
      }
    }
  }
  if (free) flight.lerp(drag, blend)
  const flowerDistance = flight.distanceTo(vec(-1.78, .44, .61))
  flower.rotation.z = .13 * (1 - smoothstep(flowerDistance, .13, .55))
  const perched = Math.max(land, bearLand, end, story ? 1 - fade(5, 7) : 0) *
    (1 - blend)
  lula.position.copy(flight)
  lula.scale.setScalar(
    (1 - .59 * perched - .63 * board) * (1 - blend) + blend * .81,
  )
  if (exploring) lula.scale.multiplyScalar(1 + .49 * watch * (1 - blend))
  lulaLight.intensity = lerp(.53, .019, perched)
  const clock = time + playTime
  lula.rotation.z =
    .11 * lerp(Math.sin(time * 1.9), Math.sin(clock * 1.9), blend) *
      (1 - perched) + perched * .36
  lula.rotation.x = -.27 - perched * .62
  // Fold the wings away from the eyes when feet touch a muzzle.
  const onNose = Math.max(land, bearLand) * (1 - blend)
  lula.rotation.y = -.99 * onNose
  lula.rotation.z -= 1.36 * onNose
  wings.forEach((wing, i) => {
    const side = i < 2 ? -1 : 1
    const phase = (i % 2) * 1.33
    const flutter = lerp(
      Math.sin(time * 29 + phase),
      Math.sin(clock * 29 + phase),
      blend,
    )
    wing.rotation.y = side * (.08 + .35 * flutter * (1 - perched))
  })
  wingPose?.()
}
// An adult can rehearse a moment by opening ?still&time=27, then stepping with the arrows.
addEventListener('keydown', (e) => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
  t = clamp(t + (e.key === 'ArrowRight' ? 1 : -1), 0, 120)
  hold = blend = 0
})
let last = null
document.addEventListener('visibilitychange', () => {
  last = null
})
// Do not redraw a motionless final tableau or a paused rehearsal.
let lastFrame = ''
renderer.setAnimationLoop((now) => {
  const dt = last === null ? 0 : Math.max(0, (now - last) / 1000)
  last = now
  if (!paused && !document.hidden) direct(dt)
  if (
    !paused && !document.hidden && pointer === null && hold <= 0 && blend === 0
  ) {
    t = preset ? t + dt : Math.min(120, t + dt)
  }
  const frame = [t, preset, impactAge, innerWidth, innerHeight].join('/')
  if (
    frame === lastFrame && (paused || (pointer === null && !hold && !blend))
  ) return
  lastFrame = frame
  perform(paused ? 0 : dt)
  renderer.render(scene, camera)
})
