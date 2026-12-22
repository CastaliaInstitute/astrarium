const fs = require('node:fs')
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
;(async () => {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    const full = process.argv.includes('--full')
    const costumes = ['pip', 'bruno', 'mimo', 'mar'].map(
      (id) => [
        id,
        fs.readFileSync(
          'artifacts/marionettes/' + (full ? 'wardrobe' : 'cloth') + '/' + id +
            '.svg',
          'utf8',
        ),
      ],
    )
    const images = Array.from(
      { length: 5 },
      (_, i) =>
        'data:image/jpeg;base64,' +
        fs.readFileSync('artifacts/chichen/stage' + (i + 1) + '.jpg').toString(
          'base64',
        ),
    )
    const source = fs.readFileSync('parent-pwa/puppet-camera.js', 'utf8').split(
      'export function stageCamera',
    )[0]
    const results = await page.evaluate(
      async ({ source, images, costumes, full }) => {
        const { W, H, tracker, swatch } = Function(
          source + ';return {W,H,tracker,swatch}',
        )()
        const backgrounds = await Promise.all(images.map(async (src) => {
          const image = new Image()
          image.src = src
          await image.decode()
          return image
        }))
        const canvas = document.createElement('canvas')
        canvas.width = W
        canvas.height = H
        const ctx = canvas.getContext('2d', { willReadFrequently: true })
        const rows = []
        for (const [id, svg] of costumes) {
          const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
          const path = new Path2D(doc.querySelector('path').getAttribute('d'))
          const w = parseFloat(doc.documentElement.getAttribute('width'))
          const height = parseFloat(doc.documentElement.getAttribute('height'))
          const color = doc.querySelector('path').getAttribute('fill')
          for (const width of [1800, 2260]) {
            const ratio = W / width
            let hits = 0, attempts = 0, ghosts = 0, returns = 0
            for (const image of backgrounds) {
              const find = tracker()
              let last, target
              for (let step = 0; step < 21; step++) {
                const x = .15 + step * .035,
                  y = .60 + .13 * Math.sin(step * .38)
                ctx.drawImage(image, 0, 0, W, H)
                ctx.save()
                ctx.translate(x * W, y * H)
                ctx.rotate(.3 * Math.sin(step * .47))
                ctx.scale(ratio, ratio)
                ctx.translate(-w / 2, -height / 2)
                ctx.filter = 'brightness(' + (1 + .2 * Math.sin(step * .51)) +
                  ')'
                ctx.fillStyle = color
                ctx.fill(path)
                ctx.restore()
                if (step === 0) {
                  // Sample the left textile panel. The centre is open for the rod ties.
                  const tap = full ? x * W - (w / 2 + 8) * .5 * ratio : x * W
                  last = { x: tap / W, y }
                  target = swatch(
                    ctx.getImageData(Math.floor(tap), Math.floor(y * H), 1, 1)
                      .data,
                  )
                }
                const p = find(ctx.getImageData(0, 0, W, H).data, target, last)
                if (p && Math.hypot(x - p.x, y - p.y) < .02) hits++
                attempts++
                if (p) last = p
              }
              ctx.drawImage(image, 0, 0, W, H)
              for (let frame = 0; frame < 7; frame++) {
                if (
                  find(ctx.getImageData(0, 0, W, H).data, target, last)
                ) ghosts++
              }
              ctx.save()
              ctx.translate(W * .14, H * .6)
              ctx.scale(ratio, ratio)
              ctx.translate(-w / 2, -height / 2)
              ctx.fillStyle = color
              ctx.fill(path)
              ctx.restore()
              const reacquired = find(
                ctx.getImageData(0, 0, W, H).data,
                target,
                last,
              )
              if (
                reacquired &&
                Math.hypot(reacquired.x - .14, reacquired.y - .6) < .02
              ) returns++
            }
            rows.push({ id, width, hits, attempts, ghosts, returns })
          }
        }
        return rows
      },
      { source, images, costumes, full },
    )
    console.table(results)
    for (const r of results) {
      assert.ok(r.hits >= r.attempts * .95, r.id + ' missed too many frames')
      assert.equal(r.ghosts, 0, r.id + ' background lock')
      assert.equal(r.returns, 5, r.id + ' re-entry')
    }
  } finally {
    await browser.close()
  }
})()
