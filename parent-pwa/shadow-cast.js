// Original cut-paper figures inspired by Southern Thai rod-and-screen performance.
// All drawing coordinates are local to the moving pin, positive y upwards.
import * as T from './vendor/three.module.js'
const style = new URLSearchParams(location.search).get('style')
export const theatre = style !== 'stl' && style !== 'felt'
const shade = style === 'shadow'
const edge = '#4b281c',
  ink = '#281c21',
  gold = '#efb04b',
  cream = '#ffe8bc',
  red = '#b63b26',
  jade = '#176b61',
  blue = '#244d61'
const skin = {
  pip: cream,
  bruno: '#b96b38',
  mimo: '#ec9c37',
  mar: '#b9673e',
  sand: '#dc9149',
  pied: cream,
  lula: jade,
}
const coat = { pip: blue, bruno: '#455f3a', mar: '#fff0c2', mimo: '#b64826' }

const papers = new Map()
function fibre(size) {
  if (papers.has(size)) return papers.get(size)
  const paper = document.createElement('canvas')
  paper.width = paper.height = 4 * size
  const c = paper.getContext('2d')
  c.setTransform(4, 0, 0, 4, size * 2, size * 2)
  // Identical fibres on every blink keep the surface still.
  let seed = 183
  const rand = () =>
    (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296
  for (let i = 0; i < size * size * .62; i++) {
    c.fillStyle = i % 2 ? '#53240f32' : '#fff7c429'
    c.fillRect(
      rand() * size - size / 2,
      rand() * size - size / 2,
      .4 + rand() * 2,
      .28,
    )
  }
  const wash = c.createLinearGradient(-25, 44, 20, -40)
  wash.addColorStop(0, '#fff09b44')
  wash.addColorStop(.58, '#ffc47606')
  wash.addColorStop(1, '#3b120e44')
  c.fillStyle = wash
  c.fillRect(-64, -64, 128, 128)

  papers.set(size, paper)
  return paper
}

// Adjust the scenery before the silhouettes and rods are drawn. Keep
// the depth buffer so solid stage scenery can still occlude the puppets.
export function installScreen(scene) {
  const params = new URLSearchParams(location.search)
  const stage = params.has('stage')
  const linen = params.has('linen')
  if ((!stage && !theatre) || (stage && linen)) return
  const value = Number(params.get('brightness') ?? 1.45)
  const lift = Number.isFinite(value) ? T.MathUtils.clamp(value, 1, 2.5) : 1.45
  if (!linen && lift === 1) return
  const backdrop = { value: null }
  const screen = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      vertexShader: `varying vec2 atScreen;
     void main(){atScreen=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      uniforms: { backdrop, lift: { value: lift } },
      fragmentShader: !linen
        ? `uniform sampler2D backdrop;
     uniform float lift;
     varying vec2 atScreen;
     void main(){
       vec3 sceneColor=texture2D(backdrop,atScreen).rgb;
       // Lift shadows preferentially while keeping black and white fixed.
       vec3 bright=pow(sceneColor,vec3(1./lift));
       gl_FragColor=vec4(mix(bright,sceneColor,smoothstep(.55,1.,max(max(sceneColor.r,sceneColor.g),sceneColor.b))*.42),1.);
     }`
        : `varying vec2 atScreen;
     void main(){
       vec2 p=gl_FragCoord.xy;
       float weave=sin(p.x*2.1)*.018+sin(p.y*1.63)*.026;
       float speckle=fract(sin(dot(floor(p),vec2(12.9898,78.233)))*43758.5453);
       float glow=1.-smoothstep(.12,.78,length((atScreen-.5)*vec2(1.12,1.)));
       vec3 paper=mix(vec3(.86,.51,.23),vec3(1.,.92,.69),glow);
       gl_FragColor=vec4(paper+weave+.042*(speckle-.5),.79);
     }`,
    }),
  )
  if (!linen) {
    const size = new T.Vector2()
    screen.onBeforeRender = (renderer) => {
      renderer.getDrawingBufferSize(size)
      const old = backdrop.value
      if (old?.image.width !== size.x || old?.image.height !== size.y) {
        old?.dispose()
        backdrop.value = new T.FramebufferTexture(size.x, size.y)
      }
      renderer.copyFramebufferToTexture(backdrop.value)
    }
  }
  screen.frustumCulled = false
  screen.renderOrder = 6
  scene.add(screen)
  return screen
}

function artwork(id, part, draw, density) {
  const size = part === 'body' ? 136 : part === 'head' ? 132 : 88
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size * density
  const c = canvas.getContext('2d')
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const mat = new T.MeshBasicMaterial({
    map,
    side: T.DoubleSide,
    alphaTest: .44,
    transparent: true,
    fog: !shade,
    toneMapped: false,
    color: shade ? 0x211008 : 0xffffff,
  })
  // Keep a narrow reflected edge at screen scale against dark foliage.
  // Test inside the cutout so the holes still show the original scenery.
  if (shade && !new URLSearchParams(location.search).has('linen')) {
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec2 dx = dFdx(vMapUv)*.92;
        vec2 dy = dFdy(vMapUv)*.92;
        float outside = min(min(texture2D(map,vMapUv+dx).a,texture2D(map,vMapUv-dx).a),
                            min(texture2D(map,vMapUv+dy).a,texture2D(map,vMapUv-dy).a));
        float rim = 1.-smoothstep(.08,.68,outside);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.55,.33,.13),rim*.65);
      `,
      )
    }
  }
  // The pierced membranes average into the scenery at small projected sizes.
  // Restore the painted edge as individual holes become subpixel.
  if (id === 'lula' && !shade) {
    mat.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        vec2 dx = dFdx(vMapUv);
        vec2 dy = dFdy(vMapUv);
        float small = smoothstep(.019,.057,max(length(dx),length(dy)));
        float a = sampledDiffuseColor.a;
        diffuseColor.rgb *= ${part === "body" ? "1.0" : "vec3(1.58,1.82,1.15)"};
        float border = min(min(texture2D(map,vMapUv+dx).a,texture2D(map,vMapUv-dx).a),
                           min(texture2D(map,vMapUv+dy).a,texture2D(map,vMapUv-dy).a));
        float inkEdge = 1.-smoothstep(.08,.38,border);
        diffuseColor.a = mix(a,smoothstep(.075,.43,a),small);
        diffuseColor.rgb = mix(diffuseColor.rgb,
          mix(${part === 'body' ? 'vec3(.01,.30,.23)' : 'vec3(1.,.61,.095)'},vec3(.032,.012,.008),inkEdge*.86),small);
        `,
      )
    }
    mat.customProgramCacheKey = () => part === 'body' ? 'lula-body' : 'lula-wing'
  }
  const plane = new T.Mesh(new T.PlaneGeometry(size, size), mat)
  plane.renderOrder = 10
  plane.name = id + '/' + part
  const paint = (fill, stroke = edge, width = .8) => {
    c.globalCompositeOperation = fill ? 'source-over' : 'destination-out'
    c.fillStyle = fill || ink
    c.fill()
    if (fill && stroke) {
      c.lineWidth = width
      c.strokeStyle = stroke
      c.stroke()
    }
    c.globalCompositeOperation = 'source-over'
  }
  const oval = (x, y, w, h, color, rotation = 0, border = edge) => {
    c.beginPath()
    c.ellipse(x, y, w, h, rotation, 0, Math.PI * 2)
    paint(color, border)
  }
  const path = (d, color, border = edge) => {
    const shape = new Path2D(d)
    c.fillStyle = color
    c.fill(shape)
    if (border) {
      c.strokeStyle = border
      c.lineWidth = .85
      c.stroke(shape)
    }
  }
  const line = (color, width, ...points) => {
    c.beginPath()
    for (const p of points) c.lineTo(...p)
    c.strokeStyle = color || ink
    c.lineWidth = width
    if (!color) c.globalCompositeOperation = 'destination-out'
    c.stroke()
    c.globalCompositeOperation = 'source-over'
  }
  const pin = (x = 0, y = 0) => {
    oval(x, y, 3, 3, '#b8722d')
    oval(x - .5, y + .45, 1.65, 1.65, shade ? null : '#ffdc83', 0, null)
  }
  const flower = (x, y, r) => {
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3
      oval(
        x + r * Math.cos(a),
        y + r * Math.sin(a),
        r * .8,
        r * .38,
        shade ? null : i % 2 ? red : '#e17e29',
        a,
        null,
      )
    }
    oval(x, y, r * .47, r * .47, gold, 0, null)
  }
  let previous
  function redraw(mask = 0, look = 0, sing = 0) {
    const state = mask + '/' + look + '/' + sing
    if (previous === state) return
    previous = state
    c.setTransform(density, 0, 0, -density, canvas.width / 2, canvas.height / 2)
    c.clearRect(-size / 2, -size / 2, size, size)
    c.lineCap = c.lineJoin = 'round'
    c.save()
    draw({ c, oval, path, line, pin, flower, mask, look, sing })
    c.restore()
    if (!shade) {
      c.globalCompositeOperation = 'source-atop'
      c.drawImage(fibre(size), -size / 2, -size / 2, size, size)
      c.globalCompositeOperation = 'source-over'
    }
    map.needsUpdate = true
  }
  redraw()
  return { plane, redraw }
}

export function cutCast(root, id, scale, density = 4) {
  const mount = new T.Group(), joints = {}, faces = {}
  mount.name = id + ' • rod puppet'
  mount.userData.cutout = id
  root.add(mount)
  mount.scale.setScalar(scale)
  const color = skin[id],
    fabric = coat[id],
    pip = id === 'pip',
    bear = id === 'bruno',
    robot = id === 'mimo',
    mar = id === 'mar'
  function part(name, parent, x, y, z, cx, cy, draw) {
    const hinge = new T.Group()
    hinge.position.set(x, y, z)
    ;(joints[parent] || mount).add(hinge)
    const { plane, redraw } = artwork(id, name, ({ c, ...tools }) => {
      c.translate(-cx, -cy)
      draw({ c, ...tools })
    }, density)
    plane.position.set(cx, cy, 0)
    hinge.add(plane)
    joints[name] = hinge
    faces[name] = redraw
  }
  const luminous = shade ? null : cream
  if (id === 'lula') {
    part('body', null, 0, 0, 0, 0, 0, ({ oval, line }) => {
      line(ink, 7, [0, 37], [0, -59])
      for (let y = -56; y < 4; y += 7) oval(0, y, 3.7, 3.4, y % 2 ? gold : jade)
      oval(0, 17, 9, 21, jade)
      oval(0, 40, 13, 10, '#235849')
      for (const s of [-1, 1]) oval(s * 7, 42, 4, 5, luminous)
    })
    for (const s of [-1, 1]) {
      for (const fore of [true, false]) {
        part(
          (s < 0 ? 'left' : 'right') + (fore ? '-fore' : '-hind'),
          'body',
          s * 7,
          fore ? 24 : 9,
          -1,
          s * 35,
          0,
          ({ c, path, oval, pin }) => {
            c.scale(s, 1)
            c.rotate(fore ? .22 : -.29)
            if (!fore) c.scale(.88, 1)
            path('M0 -4 Q45 -17 68 -7 Q80 3 64 9 Q43 15 0 4Z', '#e5ab4b')
            for (let i = 0; i < 7; i++) {
              for (const j of [-1, 1]) {
                const r = [2, 2.8, 3.1, 3.5, 3.7, 3.5, 2.6][i]
                oval(11 + i * 8.5, j * (r + 1), 3.7, r, null, j * .21)
              }
            }
            pin()
          },
        )
      }
    }
    return { mount, joints, faces }
  }
  if (!fabric) {
    const patch = id === 'pied'
    part('body', null, 0, 52, 0, 0, 0, ({ oval, path, line }) => {
      path(
        'M-43 19 Q-21 10 24 15 Q49 19 43 -10 Q39 -24 20 -18 Q2 -12 -24 -21 Q-47 -26 -43 19Z',
        color,
      )
      if (patch) path('M-35 17 Q-22 11 18 15 Q21 -7 8 -6 Q-17 -2 -35 17Z', ink)
      line(patch ? red : jade, 6, [-41, 16], [-34, -9])
      for (let x = -24; x < 24; x += 8) oval(x, -10, 2, 1.4, null)
    })
    part('head', 'body', -36, 9, 2, -17, 12, ({ path, oval, pin, line }) => {
      path(
        'M0 -6 Q-22 -9 -43 13 L-51 24 Q-30 18 -28 27 Q-11 46 4 27 Q10 15 0 -6Z',
        color,
      )
      path('M-8 30 Q20 35 14 4 Q-2 5 -8 30Z', patch ? ink : '#984928')
      oval(-48, 24, 4, 3, ink)
      oval(-22, 22, 2.7, 4, shade ? null : ink)
      line(shade ? null : edge, 1.6, [-41, 16], [-34, 14], [-29, 15])
      pin()
    })
    part('tail', 'body', 37, 5, -1, 18, 15, ({ path, pin, oval }) => {
      path(
        'M-3 -4 Q23 12 10 26 C-1 51 45 52 35 25 Q25 15 24 30 Q29 38 19 35 Q17 32 23 23 Q32 3 1 -5Z',
        patch ? ink : color,
      )
      for (let i = 0; i < 4; i++) oval(6 + i * 3, 3 + i * 3, 1.5, 1.6, null)
      pin()
    })
    for (let i = 0; i < 4; i++) {
      part(
        'leg-' + (i + 1),
        'body',
        [-34, -21, 23, 34][i],
        -10,
        i % 2 ? 1 : -2,
        0,
        -17,
        ({ c, path, pin }) => {
          c.rotate([-.17, .19, -.22, .19][i])
          path(
            'M-6 0 Q0 11 6 0 L3 -38 Q2 -42 -13 -40 Q-14 -34 -5 -33Z',
            i % 2 ? color : '#9a592f',
          )
          pin()
        },
      )
    }
  } else {
    const w = bear ? 24 : 19
    part('body', null, 0, 70, 0, 0, 0, ({ c, path, oval, line, flower }) => {
      line(color, 10, [0, 15], [0, 39])
      c.save()
      c.scale(w / 19, 1)
      path('M-17 19 Q0 25 17 19 L21 -23 Q0 -29 -21 -23Z', fabric)
      line(gold, 1.5, [-18, 15], [-19, -20], [19, -20], [18, 15])
      if (mar) {
        for (const x of [-11, 0, 11]) flower(x, x ? 6 : 12, 3.3)
        flower(0, -7, 4)
        for (let i = -16; i <= 16; i += 8) flower(i, -19, 2.2)
      } else {
        for (let x = -15; x <= 15; x += 6) oval(x, -21, 1.5, 1.5, null)
        if (robot || bear) {
          line(edge, 4, [-13, 18], [11, -9])
          path('M0 0 L20 1 L21 -16 L1 -17Z', '#8c4827')
          path('M0 0 L20 1 L18 -7 L3 -8Z', '#c17c3c')
          oval(10, -7, 1.9, 1.9, luminous)
        }
        if (bear || pip) {
          path('M-15 19 L-2 12 L-6 6 L-18 14Z', gold)
          path('M15 19 L2 12 L6 6 L18 14Z', gold)
          for (const y of [5, -2, -9]) oval(-4, y, 1.7, 1.7, luminous)
        }
      }
      c.restore()
      if (pip) {
        line('#6b3823', 2.6, [-12, 18], [16, -13])
        oval(14, -11, 13, 13, '#965031')
        oval(14, -11, 11, 11, cream)
        for (let i = 0; i < 12; i++) {
          const a = i * Math.PI / 6
          oval(
            14 + 12 * Math.cos(a),
            -11 + 12 * Math.sin(a),
            1.5,
            .8,
            luminous,
            a,
            null,
          )
        }
      }
    })
    part(
      'head',
      'body',
      0,
      35,
      2,
      0,
      19,
      ({ c, path, oval, line, pin, flower, mask, look, sing }) => {
        if (robot) {
          line(jade, 4, [0, 36], [-4, 51])
          oval(-4, 52, 4, 4, red)
          path(
            'M-29 10 Q-34 41 -17 42 L15 43 Q29 43 30 25 Q33 3 19 2 L-15 0 Q-27 0 -29 10Z',
            color,
          )
          path(
            'M-10 24 Q-11 36 2 37 L18 37 Q28 37 28 24 Q30 9 16 8 L2 8 Q-11 8 -10 24Z',
            '#103f43',
          )
          oval(-23, 21, 12, 13, jade)
          for (let i = 0; i < 3; i++) oval(-24, 15 + 6 * i, 4, 1.6, null, .32)
          for (const s of [-1, 1]) {
            oval(9 + s * 9 + look, 24, 2.9, mask ? 1 : 5.7, luminous, 0, null)
          }
          if(sing) oval(10,15,3,3,luminous)
          else line(luminous, 1.9, [6, 16], [10, 14], [14, 16])
        } else {
          if (pip) {
            oval(-28, 27, 24, 6, cream, .3)
            for (let x = -44; x < -21; x += 6) {
              oval(x, 27 + (x + 28) * .3, 2, 2.3, null)
            }
          }
          if (mar) {
            for (let i = 0; i < 8; i++) {
              oval(-22 - i * 1.6, 23 - i * 7, 5, 7, ink, i % 2 ? .5 : -.5)
            }
          }
          oval(0, 21, bear ? 30 : 24, 22, color)
          if (!mar) {
            oval(19, 17, 12, 10, cream)
            oval(28, 21, 3.7, 2.7, ink)
          } else {
            path('M20 31 L29 20 L21 18Z', color, null)
            path('M-19 5 Q-41 50 3 45 Q18 45 22 36 Q5 28 -19 5Z', ink)
            flower(-20, 36, 5)
            oval(-13, 13, 3.5, 4.5, gold)
          }
          if (bear) {
            oval(-22, 31, 9, 10, '#864321')
            c.save()
            c.rotate(.15)
            path('M-28 36 L-20 52 Q-3 57 18 51 L25 36Z', '#c78732')
            line('#405642', 5, [-23, 40], [20, 40])
            oval(0, 35, 38, 4, gold)
            c.restore()
          }
          if (pip) {
            oval(-9, 40, 17, 5.4, red, .23)
            oval(-10, 46, 3, 3, red)
            for (let y = 11; y <= 19; y += 4) {
              line(shade ? null : edge, 1.3, [-10, y], [-3, y + 1])
            }
          }
          oval(
            10 + look,
            25,
            3.1,
            mask ? 1 : 5.1,
            shade ? null : ink,
            .09,
            null,
          )
          if (!mask && !shade) {
            oval(9 + look, 27, 1, 1, cream, 0, null)
          }
          if(sing) oval(mar?16:20,14,mar?2.9:3.8,mar?2.7:4.1,shade?null:ink)
          else line(shade ? null : edge, 1.6, [mar ? 11 : 16, 16], [
            mar ? 15 : 20,
            13,
          ], [mar ? 20 : 25, 15])
        }
        pin()
      },
    )
    if (pip) {
      part('ear', 'head', -14, 32, -1, -10, 15, ({ c, oval, pin }) => {
        c.rotate(.33)
        oval(0, 18, 7, 24, cream)
        for (let y = 8; y < 36; y += 6) {
          oval(0, y, 3, 2, null)
        }
        pin()
      })
    }
    for (const s of [-1, 1]) {
      const side = s < 0 ? 'left' : 'right'
      part(side + '-upper', 'body', s * w, 15, 3, 0, -12, ({ line, pin }) => {
        line(edge, 10, [0, 0], [0, -27])
        line(color, 8, [0, 0], [0, -27])
        line(fabric, 10, [0, -3], [0, -11])
        line(gold, 2, [-4, -11], [4, -11])
        pin()
      })
      part(
        side + '-paw',
        side + '-upper',
        0,
        -27,
        1,
        0,
        -14,
        ({ line, pin, oval }) => {
          line(edge, 8, [0, 0], [0, -21])
          line(color, 6.5, [0, 0], [0, -21])
          oval(0, -23, 5, 6, color)
          for (let i = -1; i <= 1; i++) {
            line(color, 3, [i * 2, -24], [
              i * 5,
              -31 + Math.abs(i) * 2,
            ])
          }
          pin()
        },
      )
      part(side + '-foot', 'body', s * 11, -18, -2, 0, -23, ({ line }) => {
        line(edge, 11, [0, 0], [0, -23])
        line(color, 9, [0, 0], [0, -23])
      })
      part(
        side + '-shin',
        side + '-foot',
        0,
        -23,
        .5,
        0,
        -13,
        ({ path, line, pin }) => {
          line(edge, 10, [0, 0], [0, -22])
          line(color, 8, [0, 0], [0, -22])
          pin()
          path(
            'M-6 -16 L6 -16 L7 -21 Q15 -22 12 -28 L-6 -28Z',
            robot ? jade : bear ? '#804026' : color,
          )
          line(gold, 1.5, [-5, -18], [5, -18])
        },
      )
    }
  }
  const rods = []
  for (const hand of [false, true]) {
    if (hand && !fabric) continue
    const rod = new T.Mesh(
      new T.CylinderGeometry(hand ? .78 : 1.35, hand ? .9 : 1.6, 1, 6),
      new T.MeshBasicMaterial({ color: shade ? 0x291808 : 0x95612e }),
    )
    rod.material.transparent = true
    rod.renderOrder = 9
    if (shade) {
      rod.renderOrder = 9
      rod.material.depthTest = false
      rod.material.depthWrite = false
    }
    mount.add(rod)
    rods.push(rod)
  }
  const up = new T.Vector3(0, 1, 0)
  mount.userData.poseRods = () => {
    for (const [i, rod] of rods.entries()) {
      const top = i
        ? mount.worldToLocal(
          joints['right-paw'].localToWorld(new T.Vector3(0, -22, 0)),
        )
        : joints.body.position.clone()
      top.z = -5
      const base = new T.Vector3(
        i ? top.x + (shade ? 85 : 14) : 0,
        shade ? -1500 : -4,
        -5,
      )
      rod.position.lerpVectors(top, base, .5)
      const axis = top.sub(base)
      rod.scale.y = axis.length()
      rod.quaternion.setFromUnitVectors(up, axis.normalize())
    }
  }
  return { mount, joints, faces }
}

// Removable expedition props share the free paw pivot, opposite the control rod.
export function expeditionProp(id, paw) {
  const { plane } = artwork('expedition', id, ({ oval, line, path }) => {
    if (id === 'pip') {
      oval(-16, 0, 16, 16, red)
      oval(-16, 0, 13, 13, shade ? null : cream)
      for (let i = 0; i < 8; i++) {
        const angle = Math.PI * i / 4
        oval(-16 + 16 * Math.cos(angle), 16 * Math.sin(angle), 2.6, 2.6, gold)
      }
    } else if (id === 'mimo') {
      line(ink, 6, [2,-3], [-10,10])
      line(gold, 3, [2,-3], [-10,10])
      oval(-17, 17, 12, 12, jade)
      oval(-17, 17, 9, 9, null)
      line(cream, 1.7, [-23,18], [-21,21], [-18,23])
    } else {
      line(ink, 5, [3,-5], [-12,18])
      line(red, 3, [3,-5], [-12,18])
      path('M-15 13 L-7 18 L-12 32 Q-21 31 -26 22 Z', cream)
      path('M-14 12 L-6 17 L-10 23 L-18 18 Z', gold)
      line('#915731', 1, [-17,22], [-21,26])
      line('#915731', 1, [-14,24], [-17,29])
    }
  }, 4)
  plane.position.set(0, -23, -.5)
  paw.add(plane)
  return plane
}
