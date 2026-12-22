const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  try {
    const page = await b.newPage({ viewport: { width: 640, height: 360 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(
      (process.argv[2] ||
        require('url').pathToFileURL('artifacts/chichen/nautilus.html').href) +
        '?stage=1',
    )
    await page.waitForSelector('body[data-ready]')
    const pose = () =>
      page.evaluate(async () => {
        const j = await window.journey
        return [
          ...j.camera.position.toArray(),
          ...j.camera.quaternion.toArray(),
        ]
      })
    const poses = []
    async function verify() {
      await page.evaluate(async () => {
        const j = await window.journey
        await new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(r))
        )
        for (const p of [...j.cast, j.guide, ...j.dogs]) {
          if (p.root.visible || p.shadow.visible) throw Error('cast on stage')
        }
        j.world.traverseVisible((n) => {
          if (n.userData.source || n.userData.cutout) throw Error('visible print')
        })
        if (document.body.innerText.trim()) throw Error('labels on stage')
      })
    }
    for (let i = 1; i <= 5; i++) {
      await page.keyboard.press('Digit' + i)
      await verify()
      poses.push(await pose())
      await page.screenshot({ path: 'artifacts/chichen/stage' + i + '.jpg' })
    }
    await page.mouse.click(20, 180)
    await verify()
    assert.deepEqual(await pose(), poses[3])
    await page.keyboard.press('ArrowRight')
    await verify()
    assert.deepEqual(await pose(), poses[4])
    await page.keyboard.press('Digit3')
    await verify()
    const ball = () =>
      page.evaluate(async () => {
        const j = await window.journey
        return j.rubber.visible && j.rubber.position.toArray()
      })
    const first = await ball()
    assert.ok(first)
    await verify()
    assert.deepEqual(await ball(), first)
    await page.keyboard.press('Space')
    await verify()
    await page.keyboard.press('Space')
    await verify()
    const still = await ball()
    assert.notDeepEqual(still, first)
    await verify()
    assert.deepEqual(await ball(), still)
    for (const value of ['scaleX(-1)', '']) {
      await page.keyboard.press('KeyM')
      assert.equal(await page.locator('canvas').first().evaluate(c=>c.style.transform), value)
    }
    assert.deepEqual(errors, [])
  } finally {
    await b.close()
  }
})()
