const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
;(async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  try {
    const page = await b.newPage({ viewport: { width: 960, height: 540 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    const live = process.argv[2]
    if (!live) await page.context().setOffline(true)
    await page.addInitScript(() => {
      window.lines = []
      speechSynthesis.speak = (line) => {
        window.lines.push(line.text)
        line.onstart?.()
        line.onend?.()
      }
    })
    await page.goto(
      live ||
        pathToFileURL('artifacts/chichen/Nautilus-Chichen-Itza.html').href,
      { timeout: 90000 },
    )
    const launch = page.locator('#board-nautilus')
    await launch.waitFor({ timeout: 60000 })
    const es = (live || '').includes('lang=es')
    assert.deepEqual(await page.evaluate(() => window.lines), [])
    await page.screenshot({
      path: 'artifacts/chichen/board-demo.jpg',
      quality: 93,
    })
    await launch.click()
    assert.equal(await page.locator('body').innerText(), '')
    await page.waitForFunction(() => window.lines.length >= 2, null, {
      timeout: 25000,
    })
    const lines = await page.evaluate(() => window.lines)
    assert.match(lines[0], /Nautilus/)
    assert.match(lines[1], es ? /serpiente/ : /serpent/)
    await page.keyboard.press('Space')
    for (
      const [sec, name] of [
        [32, 'pilot'],
        [71, 'greeting'],
        [106, 'water'],
        [130, 'dogs'],
        [151, 'rally'],
        [176, 'carvings'],
        [231, 'serpent'],
      ]
    ) {
      await page.evaluate(async (s) => {
        const j = await window.journey
        j.sample(s)
        j.draw()
        if (!j.camera.matrixWorld.elements.every(Number.isFinite)) {
          throw Error('invalid camera')
        }
      }, sec)
      await page.screenshot({
        path: 'artifacts/chichen/demo-' + name + '.jpg',
        quality: 90,
      })
    }
    assert.deepEqual(errors, [])
    console.log(
      'Boarding, narration cues and all seven scene checkpoints passed',
      lines,
    )
  } finally {
    await b.close()
  }
})()
