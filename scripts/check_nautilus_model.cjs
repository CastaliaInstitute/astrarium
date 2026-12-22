const { chromium } = require('playwright'),
  assert = require('node:assert/strict')
const folder = 'artifacts/nautilus-model/'
;(async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  try {
    const p = await b.newPage({
      viewport: { width: 860, height: 650 },
      hasTouch: true,
    })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 120))
    })
    await p.goto(require('node:url').pathToFileURL(folder + 'index.html').href)
    await p.waitForSelector('body[data-ready]')
    for (const [i, name] of ['crew', 'flight', 'miniature', 'rig', 'cockpit', 'inside'].entries()) {
      await p.locator('nav > button').nth(i).click()
      if (name === 'flight') {
        const inputs = p.locator('#vector input')
        await inputs.first().fill('18')
        await inputs.nth(1).fill('-12')
        assert.match(await p.locator('output').textContent(), /20\.0°/)
        await p.screenshot({ path: folder + 'gimbals.jpg', quality: 94 })
        await p.locator('#vector button').click()
        const glass = p.locator('#glass')
        await glass.fill('0')
        const opaque = await p.locator('canvas').screenshot()
        await glass.fill('100')
        assert.ok(!opaque.equals(await p.locator('canvas').screenshot()))
        await glass.fill('70')
        assert.match(await p.locator('output').textContent(), / 0\.0°/)
      }
      await p.screenshot({ path: folder + name + '.jpg', quality: 92 })
    }
    for (const [side, value] of [['left', '-1'], ['right', '1']]) {
      await p.locator('#station select').selectOption(value)
      await p.screenshot({ path: folder + 'rear-' + side + '.jpg', quality: 95 })
    }
    await p.setViewportSize({ width: 390, height: 844 })
    await p.locator('nav > button').first().tap()
    await p.mouse.move(200, 420)
    await p.mouse.down()
    await p.mouse.move(40, 480)
    await p.mouse.up()
    await p.screenshot({ path: '/tmp/nautilus-phone.jpg' })
    assert.deepEqual(errors, [])
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
