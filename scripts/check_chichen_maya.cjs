const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const base = process.argv[2] || 'http://127.0.0.1:8651/'
;(async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    await p.addInitScript(() => {
      window.calls = []
      window.clips = []
      window.available = [{ lang: 'es-MX' }]
      Object.defineProperty(window, 'speechSynthesis', {
        value: {
          speaking: false,
          getVoices() {
            return window.available
          },
          speak(utterance) {
            window.calls.push([utterance.lang, utterance.text])
          },
          cancel() {},
        },
      })
      Object.defineProperty(window, 'SpeechSynthesisUtterance', {
        value: class {
          constructor(text) {
            this.text = text
          }
        },
      })
      document.addEventListener('playing', () => {}, true)
      const original = HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play = function () {
        return original.call(this).then(() =>
          window.clips.push([this.duration, this.src.startsWith('blob:')])
        )
      }
    })
    await p.goto(base + '?studio=yua&view=guide')
    await p.waitForSelector('body[data-ready]', { timeout: 90000 })
    assert.equal(await p.locator('#maya tbody tr').count(), 24)
    assert(
      await p.evaluate(() =>
        document.querySelector('#maya').scrollWidth <=
          document.querySelector('#maya').clientWidth
      ),
    )
    const local = p.locator('#maya tbody tr').nth(3)
    await local.locator('input').setInputFiles(
      'parent-pwa/voices/yua/chichen.wav',
    )
    await local.getByText(/Listo/).waitFor()
    await p.screenshot({ path: '/tmp/maaya-desk.png' })
    await p.locator('#start-maya').click()
    await p.waitForFunction(() =>
      window.clips.some(([s, isFile]) => s > 2 && isFile)
    )
    await p.evaluate(async () => {
      const j = await window.journey
      j.go(96)
      j.go(126)
      j.go(83)
    })
    await p.waitForFunction(() =>
      window.clips.some(([s, isFile]) => s > 1.8 && s < 2 && !isFile)
    )
    assert.deepEqual(await p.evaluate(() => window.calls), [])
    const lines = await p.evaluate(async () => {
      window.available.push({ lang: 'yua-MX' })
      const j = await window.journey
      for (const t of [96, 111, 144, 231]) j.go(t)
      return calls
    })
    assert.equal(lines.length, 4)
    assert(lines.every(([lang]) => lang === 'yua-MX'))
    assert.equal(lines[3][1], 'Kaan')
    assert.deepEqual(errors, [])
    console.log(
      '24 cues, local file and embedded speech playback, language matching and fallback passed.',
    )
  } finally {
    await b.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
