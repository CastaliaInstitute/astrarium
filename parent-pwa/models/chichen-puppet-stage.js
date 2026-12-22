import * as T from '../vendor/three.module.js'

// Theatrical interpretation of El Castillo, UNESCO property 483.
// Nine inclined terraces and four stairs per INAH. Dimensions are stage units.
// https://lugares.inah.gob.mx/es/node/4335
export function chichenStage(scene, cloth, node, glow) {
  const set = node(scene)
  set.name = 'Chichén Itzá · 483'
  const town = node(set, 0, 0, -8.6)
  const group = node(town)
  const blocks = []
  const stone = new T.MeshStandardMaterial({ roughness: 1 })
  function block(x, y, z, w, h, d, color, angle = 0) {
    const o = new T.Object3D()
    o.position.set(x, y, z)
    o.scale.set(w, h, d)
    o.rotation.x = angle
    o.updateMatrix()
    blocks.push([o.matrix, color])
  }
  let seed = 483
  function rand() {
    seed = seed * 16807 % 2147483647
    return seed / 2147483647
  }
  const wall = [0xdab887, 0xcba976, 0xd3b78d, 0xe2c69d, 0xcdaf82]
  const limestone = () => wall[Math.floor(rand() * wall.length)]
  const rise = .398
  const pitch = .377
  const top = 9 * rise
  for (let n = 0; n < 9; n++) {
    const half = 4.68 - pitch * n, y = n * rise
    const geo = new T.CylinderGeometry(
      (half - .118) * Math.SQRT2,
      half * Math.SQRT2,
      rise,
      4,
    )
    geo.rotateY(Math.PI / 4)
    node(
      group,
      0,
      y + rise / 2,
      0,
      new T.Mesh(
        geo,
        new T.MeshStandardMaterial({ color: limestone(), flatShading: true }),
      ),
    )
    block(0, y + rise - .072, 0, 2 * half - .14, .068, 2 * half - .14, 0x967c59)
    block(
      0,
      y + rise - .022,
      0,
      2 * half - .115,
      .059,
      2 * half - .115,
      0xe2c99e,
    )
    for (const s of [-1, 1]) {
      const count = Math.ceil((half - .75) / .53)
      const span = (half - .82) / count
      for (let j = 0; j < count; j++) {
        const at = s * (.72 + (j + .5) * span)
        for (const face of [-1, 1]) {
          block(
            at,
            y + .17,
            face * (half - .036),
            span - .031,
            .198,
            .077,
            0xb0956e,
          )
          block(
            face * (half - .036),
            y + .17,
            at,
            .077,
            .198,
            span - .031,
            0xb0956e,
          )
        }
      }
    }
  }
  // Build a single flight in local coordinates, then repeat it on all four faces.
  const start = blocks.length
  const run = 4.13, base = 5.45, steps = 91
  for (let j = 0; j < steps; j++) {
    const h = top * (j + 1) / steps
    block(
      0,
      h / 2,
      base - run * (j + .5) / steps,
      1.08,
      h,
      run / steps + .001,
      limestone(),
    )
  }
  for (const s of [-1, 1]) {
    block(
      s * .62,
      top * .5,
      base - run / 2,
      .16,
      .17,
      Math.hypot(run, top) + .1,
      0xe9d2ab,
      Math.atan2(top, run),
    )
  }
  const flight = blocks.slice(start)
  for (let i = 1; i < 4; i++) {
    const turn = new T.Matrix4().makeRotationY(i * Math.PI * .5)
    for (const [m, c] of flight) blocks.push([turn.clone().multiply(m), c])
  }
  for (const s of [-1, 1]) {
    block(.62 * s, .122, base + .047, .27, .244, .51, 0xdbc197)
    block(.62 * s, .05, base + .215, .285, .082, .27, 0xb59a70)
    block(.62 * s, .151, base + .196, .284, .033, .22, 0x68533a)
  }
  block(0, top + .48, 0, 1.89, .96, 1.53, 0xc7ab83)
  block(0, top + .414, .772, 1.21, .81, .035, 0x392f27)
  for (const s of [-1, 1]) {
    block(s * .211, top + .415, .84, .122, .83, .15, 0xf1ce9c)
    block(s * .951, top + .363, 0, .025, .726, .42, 0x493e33)
  }
  for (let i = 0; i < 4; i++) {
    const width = 2.09 - (i % 2) * .12
    block(
      0,
      top + .9 + .097 * i,
      0,
      width,
      .098,
      width - .33,
      i % 2 ? 0xc4a479 : 0xecd6b0,
    )
  }
  const masonry = new T.InstancedMesh(new T.BoxGeometry(), stone, blocks.length)
  blocks.forEach(([matrix, color], i) => {
    masonry.setMatrixAt(i, matrix)
    masonry.setColorAt(i, new T.Color(color))
  })
  group.add(masonry)

  const sky = document.createElement('canvas')
  sky.width = 8
  sky.height = 512
  const ctx = sky.getContext('2d'),
    gradient = ctx.createLinearGradient(0, 0, 0, 512)
  gradient.addColorStop(0, '#1986be')
  gradient.addColorStop(.34, '#1986be')
  gradient.addColorStop(.52, '#80d5e5')
  gradient.addColorStop(.58, '#ffedbf')
  gradient.addColorStop(1, '#eff3cf')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 8, 512)
  const map = new T.CanvasTexture(sky)
  map.colorSpace = T.SRGBColorSpace
  node(
    set,
    0,
    7,
    -26,
    new T.Mesh(
      new T.PlaneGeometry(180, 110),
      new T.MeshBasicMaterial({ map, fog: false }),
    ),
  )
  // A flat plaza beyond the front row keeps the puppets clear of the structure.
  const turf = node(
    set,
    0,
    -.015,
    -8,
    new T.Mesh(
      new T.PlaneGeometry(70, 46),
      new T.MeshStandardMaterial({ color: 0x71964f, roughness: 1 }),
    ),
  )
  turf.rotation.x = -Math.PI / 2
  turf.receiveShadow = true
  const grass = cloth(set, 0xc1ad73, 0, -.068, .23, 4, .067, 1.32)
  grass.receiveShadow = true
  const canopy = [0x1c5850, 0x367251, 0x5d8a47, 0x548350]
  for (let i = 0; i < 72; i++) {
    const x = rand() * 44 - 22
    const z = -17 - rand() * 7
    const h = 1 + rand() * 2.35
    cloth(set, canopy[i % 4], x, .1, z, 1.6, h, 1.41)
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) {
      const cloud = node(set, s * (8 + j * 1.45), 6.1 + j * .53, -19)
      for (let k = 0; k < 5; k++) {
        cloth(
          cloud,
          glow(0xfffae9),
          k * .86,
          0,
          0,
          1.55,
          .28 + rand() * .55,
          .44,
        )
      }
    }
    for (let j = 0; j < 8; j++) {
      const x = s * (2.48 + rand() * 1.37)
      const leaf = cloth(
        set,
        canopy[j % 4],
        x,
        .08,
        .61 + rand() * .79,
        .087,
        .21 + rand() * .46,
        .042,
      )
      leaf.rotation.z = s * (rand() - .5) * 1.85
      if (j % 2) cloth(set, 0xf29439, x, .34, .89, .068, .087, .055)
    }
  }
  return {
    set,
    town,
    update(seconds) {
      const phase = seconds % 48
      const ramp = (a, b) => T.MathUtils.smoothstep(phase, a, b)
      // Walk around the model from the first staircase to the adjoining one.
      town.rotation.y = -.38 + .38 * ramp(0, 8) + 1.57 * ramp(17, 31) -
        1.95 * ramp(38, 48)
      town.position.z = -8.6 + 1.23 * (ramp(7, 15) - ramp(32, 41))
      return {
        phase,
        watch: ramp(4, 8) - ramp(33, 38),
        climb: ramp(8, 14) - ramp(29, 34),
      }
    },
  }
}
