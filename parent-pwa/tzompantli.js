import * as T from './vendor/three.module.js'

// Local x along the long wall, z toward the plaza. Projected from OSM way
// 49475770 in the same metre frame as build_chichen_grounds.py.
const outline = [
  [55.74, 0],
  [0, 0],
  [.04, 12.37],
  [18.9, 12.37],
  [18.95, 25.97],
  [35.81, 25.97],
  [35.76, 11.56],
  [55.78, 11.56],
]
export function buildPlatform() {
  const platform = new T.Group()
  platform.name = 'Tzompantli'
  platform.position.set(-93.175, 0, -152.231)
  platform.rotation.y = 1.247622678
  const stone = new T.MeshStandardMaterial({ roughness: 1 })
  stone.onBeforeCompile = (shader) => {
    shader.vertexShader = 'varying vec3 rock;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
    rock=(instanceMatrix*vec4(position,1.)).xyz;`,
      )
    shader.fragmentShader = `varying vec3 rock;
    float pore(vec2 q){vec3 p=fract(q.xyx*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
    float wear(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
    return mix(mix(pore(i),pore(i+vec2(1,0)),f.x),mix(pore(i+vec2(0,1)),pore(i+vec2(1)),f.x),f.y)-.5;}
    ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
    vec2 q=rock.xy+rock.z*vec2(.48,.9);
    diffuseColor.rgb*=1.+wear(q*2.)*.31+wear(q*9.)*.26+wear(q*37.)*.31+wear(q*135.)*.36;`,
      )
  }
  const detail = new T.Group()
  platform.add(detail)
  const matrix = new T.Matrix4(),
    turn = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0)
  const blocks = [], profiles = [], teeth = []
  function place(out, x, y, z, w, h, d, angle, shade) {
    turn.setFromAxisAngle(up, angle)
    out.push([
      matrix.compose(new T.Vector3(x, y, z), turn, new T.Vector3(w, h, d))
        .clone(),
      shade,
    ])
  }
  function batch(parent, geo, items, color) {
    const mesh = new T.InstancedMesh(geo, stone, items.length)
    items.forEach(([m, t], i) => {
      mesh.setMatrixAt(i, m)
      mesh.setColorAt(i, new T.Color(color).multiplyScalar(t))
    })
    parent.add(mesh)
  }
  const plan = new T.Shape(outline.map(([x, z]) => new T.Vector2(x, -z)))
  const core = new T.Mesh(
    new T.ExtrudeGeometry(plan, { depth: 2.05, bevelEnabled: false }),
    new T.MeshStandardMaterial({ color: 0x807461 }),
  )
  core.rotation.x = -Math.PI / 2
  platform.add(core)
  for (let i = 0; i < outline.length; i++) {
    const [ax, az] = outline[i], [bx, bz] = outline[(i + 1) % outline.length]
    const length = Math.hypot(bx - ax, bz - az),
      c = (bx - ax) / length,
      s = (bz - az) / length
    const angle = Math.atan2(-s, c)
    function at(out, x, y, z, w, h, d, shade) {
      place(
        out,
        ax + c * x + s * z,
        y,
        az + s * x - c * z,
        w,
        h,
        d,
        angle,
        shade,
      )
    }
    // The outward normal is to the right of this clockwise x/z polygon.
    const n = Math.round(length / .62)
    for (let row = 0; row < 7; row++) {
      const count = row === 0 || row === 4 || row === 6 ? Math.ceil(n / 2) : n
      const size = length / count
      for (let j = 0; j < count; j++) {
        const x = (j + .5) * size
        const weight = .81 + .18 * Math.sin(j * 241 + row * 38)
        const h = [.25, .38, .38, .38, .11, .38, .19][row]
        const y = [.125, .44, .82, 1.2, 1.445, 1.69, 1.975][row]
        const lip = row === 0 || row === 6 ? .29 : row === 4 ? .21 : .105
        at(blocks, x, y, -lip / 2, size - .009, h - .008, lip, weight)
        if ([1, 2, 3, 5].includes(row) && ![3, 4, 5].includes(i)) {
          const tone = .85 + .15 * Math.cos(j * 58 + row * 19)
          at(profiles, x, y, -.118, 1, 1, 1, tone)
          for (let k = 0; k < 5; k++) {
            at(
              teeth,
              x - .162 + k * .043,
              y - .108,
              -.173,
              .038,
              .057,
              .068,
              tone,
            )
          }
        }
      }
    }
  }
  for (let i = 0; i < 8; i++) {
    place(
      blocks,
      27.38,
      .13 * (i + 1),
      26.45 + (7 - i) * .43,
      8,
      .26 * (i + 1),
      .47,
      0,
      .9,
    )
  }
  batch(platform, new T.BoxGeometry(), blocks, 0xc7b99d)
  // Shallow stone profile with a recessed eye and nasal opening.
  const profile = new T.Shape()
  profile.moveTo(-.18, -.07)
  profile.lineTo(-.19, .035)
  profile.bezierCurveTo(-.17, .19, .15, .2, .187, .065)
  profile.bezierCurveTo(.23, -.075, .116, -.11, .045, -.084)
  profile.lineTo(.021, -.133)
  profile.lineTo(-.009, -.133)
  profile.lineTo(-.02, -.074)
  profile.closePath()
  const socket = new T.Path()
  socket.absellipse(-.066, .029, .051, .043, 0, Math.PI * 2, true)
  const nose = new T.Path()
  nose.moveTo(-.16, .008)
  nose.lineTo(-.172, -.047)
  nose.lineTo(-.13, -.041)
  nose.closePath()
  profile.holes.push(socket, nose)
  const relief = new T.ExtrudeGeometry(profile, {
    depth: .066,
    bevelThickness: .009,
    bevelSize: .009,
    bevelSegments: 1,
    curveSegments: 5,
  })
  batch(detail, relief, profiles, 0xe3d1b1)
  batch(detail, new T.BoxGeometry(), teeth, 0xcab99a)
  const point = (x, y, z) =>
    new T.Vector3(x, y, z).applyQuaternion(platform.quaternion).add(
      platform.position,
    )
  function visit(sec, cast, lula, camera) {
    const close = T.MathUtils.smoothstep(sec, 0, 6)
    const track = T.MathUtils.smoothstep(sec, 5, 12)
    const watch = T.MathUtils.smoothstep(sec, 6, 8) *
      (1 - T.MathUtils.smoothstep(sec, 11, 13))
    for (const [i, p] of cast.entries()) {
      p.root.position.copy(
        point(8.6 + (i - 1) * 1.18, .025, 14.33 + .25 * Math.abs(i - 1)),
      )
      p.shadow.position.copy(p.root.position)
      p.root.rotation.y = platform.rotation.y + Math.PI + (i - 1) * .31
      p.head.rotation.y = .27 * Math.sin(sec * 1.2 + i) - .52 * track
      p.head.rotation.x = -.18 + .23 * Math.cos(.9 * sec + i)
      if (i === 2) p.arms[1].rotation.x = -1.78 * watch
      if (i === 1) p.body.rotation.z = .17 * watch
      if (i === 0) p.ears[1].rotation.z += .22 * watch
    }
    lula.position.copy(
      point(8.6 + 2.5 * track, 1.42 + .15 * Math.sin(sec * 2), 13.1),
    )
    lula.scale.setScalar(.46)
    camera.position.copy(
      point(
        30 - 18.4 * close + (camera.aspect < 1 ? 1.75 : .97) * track,
        23 - 21.17 * close - .72 * track,
        58 - 39.9 * close - 4.94 * track,
      ),
    )
    camera.lookAt(point(24 - 15.1 * close, .94, 10 + 3.3 * close + .18 * track))
  }
  return { platform, detail, visit, center: point(10, 1, 12) }
}
