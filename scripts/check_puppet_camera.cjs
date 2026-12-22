const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
  try {
    const p = await b.newPage({ viewport: { width: 960, height: 760 } })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    if (process.argv.includes('--timer')) {
      await p.addInitScript(() => {
        delete HTMLVideoElement.prototype.requestVideoFrameCallback
      })
    }
    await p.addInitScript(() => {
      window.moves = 0
      // Substitute one displaced frame at the tracker input.
      const draw = CanvasRenderingContext2D.prototype.drawImage
      CanvasRenderingContext2D.prototype.drawImage = function (...args) {
        draw.apply(this, args)
        if (!(args[0] instanceof HTMLVideoElement)) return
        window.reads = (window.reads || 0) + 1
        if (window.glitch) {
          window.glitch = false
          this.fillStyle = '#333'
          this.fillRect(0, 0, 640, 360)
          this.fillStyle = '#ee1858'
          this.fillRect(396, 160, 40, 40)
        }
      }
      const original = Element.prototype.animate
      Element.prototype.animate = function (...args) {
        if (
          this.style.pointerEvents === 'none' &&
          this.style.borderRadius === '50%'
        ) window.moves++
        return original.apply(this, args)
      }
      const cam = document.createElement('canvas')
      cam.width = 640
      cam.height = 360
      const c = cam.getContext('2d')
      window.place = (x) => {
        c.fillStyle = '#333'
        c.fillRect(0, 0, 640, 360)
        c.fillStyle = '#ee1858'
        c.fillRect(x - 20, 160, 40, 40)
      }
      window.place(320)
      window.calls = 0
      Object.defineProperty(navigator, 'mediaDevices', {
        value: {
          getUserMedia: async (opts) => {
            window.calls++
            if (opts.audio !== false) throw Error('audio enabled')
            if (window.deny) {
              throw Error('denied')
            }
            window.stream = cam.captureStream(15)
            setInterval(() => c.fillRect(1, 1, 1, 1), 60)
            return window.stream
          },
        },
      })
    })
    await p.goto(
      (process.argv.slice(2).find(arg => !arg.startsWith("--")) ||
        require('node:url').pathToFileURL('artifacts/chichen/nautilus.html')
          .href) + '?stage=2&camera',
    )
    await p.waitForSelector('body[data-ready]')
    assert.equal(await p.evaluate(() => calls), 0)
    await p.getByText('Start camera', { exact: true }).click()
    const v = p.locator('#puppet-camera canvas')
    await v.waitFor({ state: 'visible' })
    await v.click()
    await p.evaluate(() => document.addEventListener('click', () => {
      window.glitch = true
    }, { once: true, capture: true }))
    await p.getByText('Perform', { exact: true }).click({ timeout: 18000 })
    const frames = async (n) => {
      const start = await p.evaluate(() => window.reads)
      await p.waitForFunction(end => window.reads >= end, start + n, { timeout: 8000 })
    }
    await frames(6)
    assert.equal(await p.evaluate(() => moves), 0)
    await p.evaluate(() => window.glitch = true)
    await frames(5)
    assert.equal(await p.evaluate(() => moves), 0)
    await p.evaluate(() => place(396))
    await p.waitForFunction(() => moves === 1, null, { timeout: 5000 })
    await p.waitForTimeout(1500)
    assert.equal(await p.evaluate(() => moves), 1)
    await p.evaluate(() => place(-80))
    await frames(7)
    await p.evaluate(() => place(320))
    await frames(7)
    assert.equal(await p.evaluate(() => moves), 1)
    await p.evaluate(() => place(396))
    await p.waitForFunction(() => moves === 2, null, {timeout: 5000})
    await p.keyboard.press('Digit3')
    await p.waitForTimeout(1800)
    const ball = () =>
      p.evaluate(async () => (await window.journey).rubber.position.x)
    const x = await ball()
    await p.evaluate(() => place(320))
    await p.waitForFunction(
      async (x) => (await window.journey).rubber.position.x !== x,
      x,
      { timeout: 7000 },
    )
    await p.mouse.move(300, 300)
    await p.mouse.down()
    await p.waitForSelector('#puppet-camera[open]', { timeout: 5000 })
    await p.mouse.up()
    await p.evaluate(() => {
      Object.defineProperty(document, 'hidden', {
        value: true,
        configurable: true,
      })
      document.dispatchEvent(new Event('visibilitychange'))
      delete document.hidden
    })
    assert.equal(
      await p.evaluate(() => stream.getVideoTracks()[0].readyState),
      'ended',
    )
    await p.keyboard.press('k')
    await p.evaluate(() => window.deny = true)
    await p.getByText('Start camera', { exact: true }).click()
    await p.getByText(/Camera unavailable/).waitFor()
    await p.getByText('Stop and close').click()
    assert.deepEqual(errors, [])
    console.log(
      'Opt-in, stationary patch, flicker, return, repeat ripple, rally, hidden tab and denied access passed',
    )
  } finally {
    await b.close()
  }
})()
