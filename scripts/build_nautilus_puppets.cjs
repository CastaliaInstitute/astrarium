// Run from the project root with Node, esbuild and (for --check) Playwright.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const output = path.resolve(__dirname, '../artifacts/nautilus-puppets')
const app = path.resolve(__dirname, '../parent-pwa')
const bundle = require('esbuild').buildSync({
  entryPoints: [path.join(app, 'nautilus-puppets.js')],
  bundle: true,
  minify: true,
  write: false,
}).outputFiles[0].text
const destination = path.join(output, 'show.html')
fs.mkdirSync(output, { recursive: true })
const page = fs.readFileSync(path.join(app, 'nautilus-puppets.html'), 'utf8')
fs.writeFileSync(
  destination,
  page.replace(
    /<script .*?><\/script>/,
    () => '<script>' + bundle + '</script>',
  ),
)

const liveShow = path.join(output, 'live.html')
fs.writeFileSync(
  liveShow,
  fs.readFileSync(destination, 'utf8').replace('<body>', '<body data-live>'),
)

const expedition = path.join(output, 'chichen-itza.html')
fs.writeFileSync(
  expedition,
  fs.readFileSync(destination, 'utf8').replace('<body>', '<body data-chichen>')
    .replace('Nautilus • Lula the Dragonfly', 'Nautilus • Chichén Itzá'),
)
async function check() {
  const browser = await require('playwright').chromium.launch({
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const p = await browser.newPage({
      viewport: { width: 960, height: 540 },
      hasTouch: true,
    })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await p.goto(pathToFileURL(destination).href + '?still')
    await p.waitForSelector('canvas')
    assert.equal(await p.locator('body').innerText(), '')
    const frames = async () =>
      p.evaluate(() =>
        new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done()))
        )
      )
    let previous = 0
    for (
      const [sec, name] of [[0, 'meadow'], [28, 'pip'], [30, 'glance'], [
        47,
        'bruno',
      ], [
        59,
        'lula',
      ], [
        94,
        'boarding',
      ], [110, 'cabin']]
    ) {
      await p.evaluate((n) => {
        for (let i = 0; i < n; i++) {
          window.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowRight' }),
          )
        }
      }, sec - previous)
      previous = sec
      await frames()
      await p.screenshot({
        path: path.join(output, name + '.jpg'),
        quality: 92,
      })
      console.log(name)
    }
    await p.keyboard.press('3')
    await frames()
    await p.screenshot({ path: path.join(output, 'drum.jpg'), quality: 92 })
    await p.keyboard.press('d')
    await frames()
    await p.goto(pathToFileURL(expedition).href + '?still&time=23')
    await frames()
    await p.screenshot({
      path: path.join(output, 'chichen-itza.jpg'),
      quality: 94,
    })
    await p.setViewportSize({ width: 390, height: 700 })
    await frames()
    await p.screenshot({ path: path.join(output, 'chichen-portrait.jpg') })
    await p.keyboard.press('1')
    await p.touchscreen.tap(1, 1)
    await frames()
    await p.screenshot({ path: path.join(output, 'portrait.jpg') })
    await p.keyboard.press('2')
    await p.mouse.move(193, 330)
    await p.mouse.down()
    await p.mouse.move(389, 699)
    await frames()
    await p.mouse.up()
    await p.keyboard.press('Escape')
    await p.keyboard.press('0')
    await frames()
    await p.setViewportSize({ width: 960, height: 540 })
    // Hold the render clock at the flower reveal for a reproducible photo.
    await p.addInitScript(() => {
      if (!document.URL.endsWith('/live.html')) return
      const raf = window.requestAnimationFrame.bind(window)
      let elapsed = 0
      window.requestAnimationFrame = (fn) => raf(() => fn(elapsed))
      window.advanceStage = async () => {
        for (let i = 0; i < 9; i++) {
          elapsed += 120
          await new Promise((done) => raf(done))
        }
      }
    })
    await p.goto(pathToFileURL(liveShow).href)
    await p.waitForSelector('canvas')
    const opened = p.waitForEvent('popup')
    await p.keyboard.press('c')
    const desk = await opened
    desk.on('pageerror', (e) => errors.push(e.message))
    await desk.locator('[data-cue=meadow]').click()
    await desk.locator('[data-cue=mimo]').click()
    await p.evaluate(() => window.advanceStage())
    await p.screenshot({ path: path.join(output, 'live.jpg'), quality: 94 })
    await desk.locator('[data-cue=bruno]').click()
    await desk.locator('[data-cue=pip]').click()
    await desk.locator('#flight').click()
    await desk.locator('[data-cue=tap]').click()
    await desk.locator('[data-cue=live]').click()
    await desk.close()
    assert.equal(await p.locator('body').innerText(), '')
    console.log('Live desk OK')
    // Exercise the same source at sub-second intervals without drawing thousands of frames.
    const instrumented = require('esbuild').buildSync({
      stdin: {
        contents:
          fs.readFileSync(path.join(app, 'nautilus-puppets.js'), 'utf8') +
          '\nwindow.auditStage = ' + auditStage.toString(),
        resolveDir: app,
      },
      bundle: true,
      write: false,
    }).outputFiles[0].text
    await p.goto('about:blank')
    await p.addScriptTag({ content: instrumented })
    for (const [width, height] of [[960, 540], [390, 700], [1024, 768]]) {
      await p.setViewportSize({ width, height })
      const result = await p.evaluate(() => window.auditStage())
      assert.deepEqual(
        result,
        [],
        width + 'px ' + JSON.stringify(result.slice(0, 5)),
      )
      console.log('Motion checks passed at ' + width + ' × ' + height)
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}
if (process.argv.includes('--check')) {
  check().catch((e) => {
    console.error(e)
    process.exitCode = 1
  })
}
// Bundled with the stage only for testing. All names below refer to its actual rig.
function auditStage() {
  const failures = []
  const expect = (ok, label) => {
    if (!ok) failures.push([t, label])
  }
  paused = false
  pointer = null
  hold = blend = 0
  preset = 0
  resize()
  for(const [i,p] of cast.entries()){
    expect(Object.keys(p.printed).length===[11,10,10][i],'rod puppet part count')
    expect(p.printed.head.parent===p.printed.body,'neck pivot')
    expect(p.printed['right-paw'].parent===p.printed['right-upper'],'elbow pivot')
  }
  expect(lula.getObjectByName('lula/body').parent.children.filter(o=>o.isGroup).length===4,'four hinged wings')
  for (let step = 0; step <= 1200; step++) {
    t = step / 10
    perform(.1)
    expect(camera.position.y > .7, 'camera below stage')
    expect(room.visible === (t >= 99) && field.visible !== room.visible, 'set')
    const point = lula.position.clone().project(camera)
    expect(
      Math.abs(point.x) < 1 && Math.abs(point.y) < 1 && Math.abs(point.z) < 1,
      'lula out of frame',
    )
    if (t === 28 || t === 47) {
      const nose = cast[t === 28 ? 0 : 2].nose.getWorldPosition(vec())
      expect(lula.position.distanceTo(nose) < .1, 'missed landing')
    }
    if (t >= 26 && t <= 31) {
      for (const p of cast.slice(0, 2)) {
        for (const eye of p.eyes) {
          const point = eye.getWorldPosition(vec()).project(camera)
          expect(
            Math.abs(point.x) < .92 && Math.abs(point.y) < .92,
            'glance framing',
          )
        }
      }
    }
    if (t === 30) {
      expect(
        cast[0].head.rotation.y > .6 && cast[1].head.rotation.y < -.6,
        'mutual gaze',
      )
      expect(cast[1].head.rotation.x > .16, 'answering nod')
    }
    if (t === 47) {
      expect(cast[2].eyes[0].scale.y > cast[2].eyes[1].scale.y, 'wink')
    }
    if (t === 120) {
      expect(lula.name === 'Lula' && wings.length === 4, 'Lula and four wings')
      expect(
        wings.every((wing) => Math.abs(wing.rotation.y) === .08),
        'wing rest',
      )
    }
  }
  for (const sec of [0, 28, 47, 72, 91, 97, 110]) {
    t = sec
    for (const x of [0, 1]) {
      for (const y of [0, 1]) {
        window.dispatchEvent(
          new CustomEvent('nautilus-hand', { detail: { x, y } }),
        )
        perform(.35)
        const pos = lula.position.clone().project(camera)
        expect(
          Math.abs(pos.x) < 1 && Math.abs(pos.y) < 1,
          'hand target out of frame',
        )
      }
    }
    window.dispatchEvent(
      new CustomEvent('nautilus-hand', { detail: { tracked: false } }),
    )
    perform(1.1)
    expect(!blend && !hold, 'release')
  }
  preset = 3
  t = 0
  perform(.01)
  scene.updateMatrixWorld(true)
  const drumPoint = drum.localToWorld(vec(0, .2, .27)).project(camera)
  picker.setFromCamera(drumPoint, camera)
  expect(picker.intersectObject(drum, true).length > 0, 'drum hit area')
  expect(drum.visible && room.visible, 'cabin drum')
  for (let i = 0; i < 24; i++) {
    const a = i * Math.PI / 12
    const edge = drum.localToWorld(
      vec(.326 * Math.cos(a), 0, .326 * Math.sin(a)),
    ).project(camera)
    expect(Math.abs(edge.x) < .97 && Math.abs(edge.y) < .97, 'full drum rim')
  }
  const originalCapture = canvas.setPointerCapture
  canvas.setPointerCapture = () => {}
  canvas.dispatchEvent(
    new PointerEvent('pointerdown', {
      pointerId: 7,
      clientX: innerWidth * (1 + drumPoint.x) / 2,
      clientY: innerHeight * (1 - drumPoint.y) / 2,
    }),
  )
  expect(
    drumFinger === 7 && pointer === null && impactAge === 0,
    'direct drum tap',
  )
  canvas.dispatchEvent(new PointerEvent('lostpointercapture', { pointerId: 7 }))
  canvas.setPointerCapture = originalCapture
  impactAge = Infinity
  padHit({ data: [144, 36, 0] })
  expect(impactAge === Infinity, 'note off')
  padHit({ data: [153, 36, 127] })
  perform(.1)
  const raised = cast[0].ears[1].rotation.z
  const hinge=cast[0].printed.ear.rotation.z
  perform(.1)
  expect(tufts[0].position.y > skin.position.y + .08, 'membrane movement')
  drumFinger = 4
  drumHold = 0
  for (let n = 0; n < 10; n++) perform(.05)
  expect(cast[0].ears[1].rotation.z < raised - .7, 'held hand damps motion')
  expect(cast[0].printed.ear.rotation.z < hinge-.65,'printed ear responds to damping')
  drumFinger = null
  impactAge = Infinity
  preset = 1
  for (
    const [puppet, label, gesture] of [
      [cast[0], 'Pip', () => cast[0].ears[0].userData.tip.rotation.x],
      [cast[1], 'Mimo', () => cast[1].flap.rotation.x],
      [cast[2], 'Bruno', () => cast[2].arms[1].rotation.z],
    ]
  ) {
    const poses = []
    for (const height of [.33, 2.02]) {
      const pos = vec(puppet.x, height, .82).project(camera)
      window.dispatchEvent(
        new CustomEvent('nautilus-hand', {
          detail: { x: (1 + pos.x) / 2, y: (1 - pos.y) / 2 },
        }),
      )
      perform(.35)
      poses.push(gesture())
    }
    expect(Math.abs(poses[0] - poses[1]) > .55, label + ' response')
  }
  cue('chichen')
  for (let tick = 0; tick <= 480; tick++) {
    t = tick / 10
    perform(.1)
    expect(mexico.set.visible && !field.visible && !room.visible, 'site set')
    const pos = lula.position.clone().project(camera)
    expect(Math.abs(pos.x) < 1 && Math.abs(pos.y) < 1, 'Lula in plaza')
    for (const p of cast) {
      const eye = p.printed.head.localToWorld(vec(0,23,0)).project(camera)
      expect(
        Math.abs(eye.x) < .94 && Math.abs(eye.y) < .94,
        'explorer in frame',
      )
    }
  }
  cue('live')
  const seen = new Set()
  for (let step = 0; step < 720; step++) {
    direct(.1)
    t += .1
    perform(.1)
    seen.add(preset)
    if (cast[0].root.position.y > .2) seen.add('hop')
    if (cast[1].blossom.visible) seen.add('flower')
    if(cast[2].printed['right-upper'].rotation.z>1.28) seen.add('wave')
    if (preset === 3 && impactAge < .5) seen.add('drum')
  }
  for (const key of [1, 2, 3, 'hop', 'flower', 'wave', 'drum']) {
    expect(seen.has(key), 'missing ' + key)
  }
  cue('story')
  expect(!live && preset === 0 && t === 0, 'story handoff')
  paused = true
  return failures
}
