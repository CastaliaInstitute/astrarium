import * as T from '../vendor/three.module.js'

// Independent seed keeps the garden layout stable as the number of threads changes.
let seed = 241
function noise() {
  seed = seed * 16807 % 2147483647
  return seed / 2147483647
}
function tile(size, background, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const c = canvas.getContext('2d')
  c.fillStyle = background
  c.fillRect(0, 0, size, size)
  c.lineCap = 'round'
  paint(c, size)
  const map = new T.CanvasTexture(canvas)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  return map
}
const stitches = tile(256, '#777777', (c, size) => {
  for (let y = -32; y <= size; y += 32) {
    for (let x = -16; x <= size; x += 32) {
      for (const s of [-1, 1]) {
        const offset = noise() * 2
        for (
          const [width, color] of [
            [14, '#626262'],
            [12, '#aaaaaa'],
            [9, '#d0d0d0'],
            [5, '#eeeeee'],
            [1, '#ffffff'],
          ]
        ) {
          c.strokeStyle = color
          c.lineWidth = width
          c.beginPath()
          c.moveTo(x + s * 11, y - 3)
          c.bezierCurveTo(
            x + s * 16,
            y + 8,
            x + s * 3,
            y + 20 + offset,
            x + s * 3,
            y + 30,
          )
          c.stroke()
        }
      }
    }
  }
})
const nap = tile(512, '#cecece', (c, size) => {
  for (let i = 0; i < 38000; i++) {
    const x = noise() * size, y = noise() * size
    const angle = noise() * 6.28, length = 3 + noise() * 11
    c.strokeStyle = noise() > .45
      ? 'rgba(255,255,255,.35)'
      : 'rgba(90,90,90,.19)'
    c.lineWidth = .5 + noise()
    c.beginPath()
    c.moveTo(x, y)
    c.quadraticCurveTo(
      x + 2,
      y + 1,
      x + length * Math.sin(angle),
      y + length * Math.cos(angle),
    )
    c.stroke()
  }
})
const maple = tile(256, '#eacfae', (c, size) => {
  for (let i = -32; i < 300; i += 1 + noise() * 5) {
    c.beginPath()
    c.lineWidth = noise() * 2
    c.strokeStyle = noise() > .42
      ? 'rgba(119,58,23,.26)'
      : 'rgba(255,242,203,.64)'
    for (let x = 0; x <= size; x += 2) {
      const phase = x * Math.PI * 2 / size
      c.lineTo(
        x,
        i + 8 * Math.sin(phase + i * .023) + 3 * Math.cos(phase * 3 + i * .05),
      )
    }
    c.stroke()
  }
})
export const wood = new T.MeshStandardMaterial({
  color: 0xd79958,
  map: maple,
  roughness: .49,
  bumpMap: maple,
  bumpScale: .0006,
})

export function knit(mesh, columns, rows) {
  const yarn = stitches.clone()
  yarn.repeat.set(columns / 8, rows / 8)
  yarn.needsUpdate = true
  Object.assign(mesh.material, {
    map: yarn,
    bumpMap: yarn,
    bumpScale: .0025,
    roughness: .95,
  })
  return mesh
}

// Geometry along the silhouette gives the heads a soft edge even in profile.
// Use the same taper as the underlying face, with the roots buried in the wool.
export function feltHead(face, taper) {
  face.material.map = nap
  face.material.bumpMap = nap
  face.material.bumpScale = .002
  const strands = [], colors = []
  const color = face.material.color
  for (let i = 0; i < 8900; i++) {
    const y = noise() * 2 - 1, a = noise() * Math.PI * 2
    const r = Math.sqrt(1 - y * y) * (1 - taper * y)
    const x = r * Math.cos(a), z = r * Math.sin(a)
    const length = 1.003 + .024 * Math.pow(noise(), 2)
    strands.push(
      x * .986,
      y * .986,
      z * .986,
      x * length + .038 * (noise() - .5),
      y * length - .009,
      z * length + .03 * (noise() - .5),
    )
    const light = .48 + .34 * y + .32 * noise()
    colors.push(
      color.r * light,
      color.g * light,
      color.b * light,
      color.r * (light + .29),
      color.g * (light + .22),
      color.b * (light + .17),
    )
  }
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.Float32BufferAttribute(strands, 3))
  geom.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  face.add(
    new T.LineSegments(
      geom,
      new T.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        opacity: .24,
      }),
    ),
  )
}

export function seam(parent, points, color) {
  const stitches = new T.InstancedMesh(
    new T.SphereGeometry(1, 8, 6),
    new T.MeshStandardMaterial({ color, roughness: 1 }),
    points.length - 1,
  )
  const transform = new T.Object3D(), up = new T.Vector3(0, 1, 0)
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i]
    transform.position.lerpVectors(a, b, .5)
    transform.scale.set(.0045, a.distanceTo(b) * .33, .0045)
    transform.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize())
    transform.updateMatrix()
    stitches.setMatrixAt(i - 1, transform.matrix)
  }
  parent.add(stitches)
}
