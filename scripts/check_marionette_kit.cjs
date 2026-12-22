// Exercise the extracted kit in isolation, including its adult print layout.
const { chromium } = require('playwright')
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
const kit = path.resolve('artifacts/marionettes/first-flights.zip')
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'first-flights-'))
const actors = ['pip', 'mimo', 'bruno', 'lula', 'mar', 'sand', 'pied']
;(async () => {
  const browser = await chromium.launch()
  try {
    execFileSync('unzip', ['-q', kit, '-d', scratch])
    const local = (name) => path.join(scratch, name)
    const geometry = JSON.parse(fs.readFileSync(local('geometry.json')))
    for (const actor of [...actors, 'handle', 'cord-test']) {
      const plate = 'plates/' + actor + '.stl'
      assert.deepEqual(
        fs.readFileSync(local(plate)),
        fs.readFileSync(path.join(path.dirname(kit), 'first-flights', plate)),
      )
      if (!actors.includes(actor)) continue
      assert.equal(geometry[actor].controls, 4)
      assert.equal(
        fs.readdirSync(local('spares/' + actor)).length,
        geometry[actor].components,
      )
      assert.equal(
        geometry[actor].components,
        geometry[actor].joints + 1 + (actor === 'lula' ? -4 : 0),
      )
      for (const type of ['rig', 'layout']) {
        assert(fs.statSync(local(actor + '-' + type + '.svg')).size > 100)
      }
    }
    const p = await browser.newPage()
    await p.goto(pathToFileURL(local('START-HERE.html')).href)
    assert.equal(await p.locator('section').count(), actors.length + 2)
    assert.equal(await p.locator('figure svg').count(), actors.length * 2)
    for (const width of [390, 1000]) {
      await p.setViewportSize({ width, height: 844 })
      assert(
        await p.evaluate(() =>
          document.documentElement.scrollWidth <= innerWidth
        ),
        'Guide too wide at ' + width,
      )
    }
    const pdf = local('guide.pdf')
    await p.pdf({ path: pdf, preferCSSPageSize: true, printBackground: true })
    const info = execFileSync('pdfinfo', [pdf], { encoding: 'utf8' })
    const count = Number(info.match(/Pages:\s+(\d+)/)[1])
    assert.equal(count, actors.length + 2, 'Print guide overflows')
    for (let i = 3; i <= count; i++) {
      const txt = execFileSync('pdftotext', [
        '-f',
        String(i),
        '-l',
        String(i),
        pdf,
        '-',
      ], { encoding: 'utf8' })
      assert(
        txt.includes('Bench record') && txt.includes('4 CONTROLS'),
        'Incomplete page ' + i,
      )
    }
    await p.locator('a[href$="expedition-costumes.svg"]').click()
    await p.waitForSelector('svg #bruno')
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    for (const actor of actors) {
      await p.goto(pathToFileURL(local(actor + '-mat.html')).href)
      const bounds = await p.evaluate(() => {
        const box = document.querySelector('svg > g > g')
          .getBoundingClientRect()
        const parent = document.querySelector('svg').getBoundingClientRect()
        return [
          box.left >= parent.left,
          box.right <= parent.right,
          box.top > parent.top + parent.height * .09,
          box.bottom < parent.top + parent.height * .955,
        ]
      })
      assert(bounds.every(Boolean), actor + ' mat clipped')
      for (const format of ['Letter', 'A4']) {
        const mat = local('mat.pdf')
        await p.pdf({ path: mat, format, printBackground: true })
        const size = execFileSync('pdfinfo', [mat], { encoding: 'utf8' })
        assert(/Pages:\s+1\s/.test(size))
        // 254 dpi gives 10 pixels per mm. Measure the printed horizontal bar.
        const pgm = execFileSync('pdftoppm', [
          '-gray',
          '-r',
          '254',
          '-x',
          '1300',
          '-y',
          '90',
          '-W',
          '800',
          '-H',
          '190',
          '-singlefile',
          mat,
        ])
        const pixels = pgm.subarray(-800 * 190)
        let span = 0
        for (let row = 0; row < 190; row++) {
          let run = 0
          for (const px of pixels.subarray(row * 800, (row + 1) * 800)) {
            run = px < 160 ? run + 1 : 0
            span = Math.max(span, run)
          }
        }
        assert(
          Math.abs(span - 504) <= 4,
          actor + ' ' + format + ' bar measured ' + span + 'px',
        )
      }
    }
    await p.goto(pathToFileURL(local('rehearse.html')).href + '#mar')
    assert.equal(
      await p.locator('button[aria-pressed=true]').innerText(),
      'Mar',
    )
    for (const width of [390, 1024]) {
      await p.setViewportSize({ width, height: 844 })
      for (const [i, actor] of actors.entries()) {
        await p.locator('nav button').nth(i).click()
        assert.equal(
          await p.locator('[data-part]').count(),
          geometry[actor].components,
        )
        const check = await p.evaluate(() => {
          const slider = document.querySelector('input')
          const svg = document.querySelector('svg')
          const b = svg.viewBox.baseVal
          const snapshots = [], lines = new Set()
          for (let step = 0; step <= 120; step++) {
            slider.value = step
            slider.dispatchEvent(new Event('input'))
            const active = document.querySelectorAll('.line.active b')
            if ((step === 0 || step === 120) && active.length) throw Error('Line active at rest')
            for (const label of active) lines.add(label.textContent)
            const bb = svg.getBBox()
            if (
              bb.x < b.x || bb.y < b.y || bb.x + bb.width > b.x + b.width ||
              bb.y + bb.height > b.y + b.height
            ) throw Error('pose outside view at ' + step)
            snapshots.push(
              [...document.querySelectorAll('[data-part]')].map((g) =>
                g.getAttribute('transform')
              ).join('/'),
            )
          }
          return [
            snapshots[0] === snapshots.at(-1),
            new Set(snapshots).size,
            document.documentElement.scrollWidth <= innerWidth,
            [...lines].sort().join(''),
          ]
        })
        assert.equal(check[3], ['FLR','FLR','FLR','LR','LR','F','LR'][i],actor)
        assert(check[0] && check[1] > 20 && check[2], actor + ' ' + check)
      }
    }
    await p.locator('#play').click()
    await p.waitForFunction(() =>
      document.querySelector('input').valueAsNumber > 2
    )
    await p.locator('#play').click()
    await p.locator('#home').click()
    assert.equal(await p.locator('input').inputValue(), '0')
    assert.deepEqual(errors, [])
    console.log(
      'Extracted kit passed. Seven rigs, nine plates, nine printable pages with costume sheet, A4 and Letter templates and motion previews.',
    )
  } finally {
    await browser.close()
    fs.rmSync(scratch, { recursive: true, force: true })
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
