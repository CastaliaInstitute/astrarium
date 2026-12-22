const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
;(async () => {
  const browser = await chromium.launch({
    args: ['--enable-unsafe-swiftshader'],
  })
  const errors = []
  try {
    const page = await browser.newPage({
      viewport: { width: 960, height: 540 },
    })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 120))
    })
    const base = process.argv[2]
    const url = base
      ? base + 'chichen-itza/'
      : pathToFileURL('artifacts/chichen/nautilus.html').href
    await page.goto(url + '?style=shadow&time=130&still')
    await page.waitForSelector('body[data-ready]')
    const ids = await page.evaluate(async () => {
      const j = await window.journey
      j.draw()
      const cast = []
      j.world.traverseVisible((o) => {
        if (!o.userData.cutout) return
        const pieces = []
        o.traverseVisible((m) => {
          if (
            m.name.startsWith(o.userData.cutout + '/') &&
            m.material.transparent && m.renderOrder === 10
          ) pieces.push(m.name)
        })
        if (!pieces.length) throw Error('No shadow artwork')
        cast.push(o.userData.cutout)
      })
      return cast.sort()
    })
    assert.deepEqual(ids, [
      'bruno',
      'lula',
      'mar',
      'mimo',
      'pied',
      'pip',
      'sand',
    ])
    await page.screenshot({
      path: 'artifacts/chichen/shadow-cast.jpg',
      quality: 93,
    })
    await page.goto(
      (base || pathToFileURL('artifacts/nautilus-puppets/live.html').href) +
        '?style=shadow&still&time=0',
    )
    await page.waitForSelector('canvas')
    await page.evaluate(() =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      )
    )
    await page.screenshot({
      path: 'artifacts/nautilus-puppets/shadow.jpg',
      quality: 93,
    })
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})()
