const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const base = process.argv[2] || 'http://127.0.0.1:8651/'
;(async () => {
  const browser = await chromium.launch({
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    // Mock only the device's voice service. Verify the tour's actual browser events.
    await page.addInitScript(() => {
      window.cues = []
      const voice = {
        speaking: false,
        cancel() {
          this.speaking = false
        },
        speak(line) {
          window.cues.push([line.lang, line.text])
          if (window.cues.length === 1) {
            line.onerror?.()
            return
          }
          this.speaking = true
          line.onstart?.()
        },
      }
      Object.defineProperty(window, 'speechSynthesis', { value: voice })
    })
    for (const lang of ['en', 'es']) {
      await page.goto(base + '?view=guide&lang=' + lang)
      await page.waitForSelector('body[data-ready]', { timeout: 90000 })
      await page.waitForFunction(() => window.cues.length === 1)
      await page.touchscreen.tap(190, 410)
      await page.waitForFunction(() => window.cues.length >= 2)
      const result = await page.evaluate(async () => {
        const j = await window.journey
        const positions = []
        for (const t of [69, 104, 130, 150, 168, 175, 210, 242]) {
          j.go(t)
          j.draw(false)
          if (!j.guide.root.visible) throw Error('Guide missing ' + t)
          positions.push(
            j.guide.root.position.distanceTo(j.cast[1].root.position),
          )
        }
        return [window.cues, positions]
      })
      const [cues, distances] = result

      assert(cues.every(([key]) => key.startsWith(lang)))
      assert(cues[1][1].includes('Mar'))
      assert(cues.some(([, line]) => line.includes('Cenote')))
      assert(cues.some(([, line]) => line.includes('Tzompantli')))
      assert(distances.every((d) => d > .6 && d < 5))
      await page.keyboard.press('v')
      assert.equal(await page.evaluate(() => speechSynthesis.speaking), false)
      console.log(lang, cues.length, 'calls, retry, proximity, mute passed')
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
