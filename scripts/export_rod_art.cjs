const { chromium } = require('playwright')
const fs = require('node:fs')
const path = require('node:path')
const output = 'artifacts/marionettes/rod-art'
fs.mkdirSync(output, { recursive: true })
;(async () => {
  const browser = await chromium.launch()
  try {
    const page = await browser.newPage()
    const bundle = require('esbuild').buildSync({
      stdin: {
        contents:
          `import {cutCast} from './shadow-cast.js';import {Group} from './vendor/three.module.js'; window.make=id=>cutCast(new Group(),id,1,12)`,
        resolveDir: path.resolve('parent-pwa'),
      },
      bundle: true,
      write: false,
    }).outputFiles[0].text
    await page.addScriptTag({ content: bundle })
    const cast = {}
    for (const id of ['pip', 'bruno', 'mimo', 'mar', 'lula', 'sand', 'pied']) {
      const parts = await page.evaluate((id) => {
        const { joints } = window.make(id)
        const names = Object.keys(joints)
        return names.map((name) => {
          const node = joints[name],
            parent = names.find((p) => joints[p] === node.parent) || null
          const art = node.children.find((m) => m.isMesh)
          const [x, y, z] = node.position.toArray()
          return {
            name,
            parent,
            x,
            y,
            z,
            cx: art.position.x,
            cy: art.position.y,
            png: art.material.map.image.toDataURL().split(',')[1],
          }
        })
      }, id)
      for (const part of parts) {
        fs.writeFileSync(
          output + '/' + id + '-' + part.name + '.png',
          Buffer.from(part.png, 'base64'),
        )
        delete part.png
      }
      cast[id] = parts
    }
    fs.writeFileSync(output + '/joints.json', JSON.stringify(cast, null, 2))
  } finally {
    await browser.close()
  }
})()
