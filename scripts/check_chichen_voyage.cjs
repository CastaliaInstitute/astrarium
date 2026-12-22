const { chromium } = require('playwright')
const { pathToFileURL } = require('node:url')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage({
      viewport: { width: 800, height: 500 },
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 160))
    })
    const start = process.argv.slice(2).find((x) => !x.startsWith('--')) ||
      pathToFileURL('artifacts/chichen/nautilus.html').href
    const response = await page.goto(
      start + (process.argv.includes('--stl') ? '?still&style=stl' : process.argv.includes('--shadow') ? '?still&style=shadow' : '?still'),
      { timeout: 90000 },
    )
    await page.waitForSelector('body[data-ready]', { timeout: 60000 })
    const result = await page.evaluate(async () => {
      const j = await window.journey
      function snapshot(t) {
        j.sample(t)
        return {
          dogs: j.dogs.filter((d) => d.root.visible).map((d) =>
            d.root.position.toArray()
          ),
          ball: j.rubber.visible ? j.rubber.position.toArray() : null,
          hull: j.ship.position.toArray(),
          team: j.cast.map((p) => ({
            visible: p.root.visible,
            point: p.root.position.toArray(),
            scale: p.root.scale.x,
          })),
        }
      }
      const moments = [
        0,
        10,
        18,
        33,
        56,
        69,
        75,
        101,
        130,
        196,
        147,
        147.44,
        147.8835,
        148.55,
        168,
        178,
      ].map(snapshot)
      j.ship.getObjectByName('Cockpit').traverse((part) => {
        if (part.isPointLight || part.name === 'Recessed ceiling lights') {
          throw Error('Unexpected overhead light')
        }
      })
      const platform = j.grounds.getObjectByName('Tzompantli')
      if (
        !platform?.visible || !platform.children.some((x) => x.isInstancedMesh)
      ) throw Error('Missing platform')
      const scout = j.world.getObjectByName('lula/body')
      if (scout) {
        for (const [sec, expected] of [[21.63,false],[73,true],[101,true],[151,false],[176,true]]) {
          j.sample(sec)
          for (const p of j.cast) {
            if (p.gear.visible !== expected || p.gear.parent !== p.printed['left-paw'] ||
              p.gear.name !== 'expedition/' + p.root.name.toLowerCase()) {
              throw Error('Misplaced prop ' + p.root.name + ' at ' + sec)
            }
          }
        }
        const path = []
        for (let sec = 210; sec < 239; sec += .5) {
          j.sample(sec)
          j.camera.updateMatrixWorld()
          scout.traverseAncestors(o => {
            if (!o.visible) throw Error('Hidden scout at ' + sec)
          })
          const pos = scout.getWorldPosition(j.camera.position.clone()).project(j.camera)
          if (!(Math.abs(pos.x) < .9 && Math.abs(pos.y) < .9 && Math.abs(pos.z) < 1))
            throw Error('Scout outside the frame at ' + sec)
          path.push(pos)
        }
        if (path[0].y - path[40].y < .4) throw Error('Lula missed the descent')
      }
      if (scout) {
        const [sand,pied] = j.dogs
        j.sample(128)
        const at = sand.root.position.clone()
        if (sand.printed['leg-1'].rotation.z > -.5) throw Error('Missing offered paw')
        j.sample(130.5)
        if (pied.printed.head.rotation.z < .3 || sand.printed['leg-1'].rotation.z !== 0)
          throw Error('Missing sniff or paw return')
        const wag = []
        for(let sec=131; sec<132; sec+=.1) {
          j.sample(sec)
          wag.push(pied.printed.tail.rotation.z)
        }
        if(Math.min(...wag)>-.25 || Math.max(...wag)<.25) throw Error('Missing wag')
        j.sample(133)
        if(at.distanceTo(sand.root.position)>.001 || pied.printed.tail.rotation.z !== 0)
          throw Error('Dogs did not settle')
      }
      const ballAt = sec => {
        j.sample(144 + sec)
        return j.rubber.position.clone()
      }
      for (const sec of [0, 1.4, 2.54, 22.16, 22.54, 22.76, 22.88, 22.94]) {
        if (Math.abs(ballAt(sec).y - .126) > .0001) throw Error('Missed bounce ' + sec)
      }
      const peaks = [22.35, 22.65, 22.82, 22.91].map(s => ballAt(s).y)
      if (!peaks.every((h, i) => h > .126 && (!i || h < peaks[i-1]))) {
        throw Error('Invalid rebound heights')
      }
      if (ballAt(23).distanceTo(ballAt(23.5)) < .04 ||
        ballAt(23.5).distanceTo(ballAt(23.99)) > .0001) throw Error('Roll did not settle')
      const seat = []
      for (const time of [22, 24.999, 25, 33, 40.999, 41, 51, 56]) {
        j.sample(time)
        const point = j.ship.worldToLocal(j.camera.position.clone())
        if (!j.ship.getObjectByName('Cockpit').visible) {
          throw Error('Missing cockpit at ' + time)
        }
        seat.push(point.toArray())
      }
      const heights = j.grounds.children.filter((o) =>
        /Sagrado|Castillo/.test(o.name)
      ).map((o) => {
        o.geometry.computeBoundingBox()
        return [
          o.name,
          o.geometry.boundingBox.min.y,
          o.geometry.boundingBox.max.y,
        ]
      })
      const packed = []
      j.world.traverse((o) => {
        if (o.userData.cutout) {
          const id = o.userData.cutout
          let parts = 0
          o.traverse((m) => {
            if (
              m.name.startsWith(id + '/') && m.isMesh &&
              m.material.alphaTest > 0
            ) parts++
          })
          packed.push({ id, parts })
          return
        }
        if (!o.userData.source) return
        const id = o.name.split(' ')[0]
        let triangles = 0
        o.traverse((m) => {
          if (m.isMesh && m.name.startsWith(id + '/')) {
            triangles += m.geometry.index.count / 3
          }
        })
        packed.push({ id, hash: o.userData.source, triangles })
      })
      return {
        packed,
        seat,
        moments,
        heights,
        route: j.finish,
        flight: j.angle * 6371,
      }
    })
    assert.deepEqual(result.packed.map((p) => p.id).sort(), [
      'bruno',
      'lula',
      'mar',
      'mimo',
      'pied',
      'pip',
      'sand',
    ])
    for (const { id, hash, triangles, parts } of result.packed) {
      if (!process.argv.includes('--stl')) {
        assert.equal(
          parts,
          {
            pip: 11,
            bruno: 10,
            mar: 10,
            mimo: 10,
            lula: 5,
            sand: 7,
            pied: 7,
          }[id],
        )
        continue
      }
      const file = require('node:fs').readFileSync(
        'artifacts/marionettes/print-in-place/' + id + '.stl',
      )
      assert.equal(
        hash,
        require('node:crypto').createHash('sha256').update(file).digest('hex'),
      )
      assert.equal(triangles, file.readUInt32LE(80), id)
    }
    console.log(response.status(), result.heights, result.route, result.flight)
    for (const point of result.seat) {
      assert(
        point.every((x, i) => Math.abs(x - result.seat[0][i]) < .0001),
        'Pilot seat moved',
      )
    }
    const m = result.moments
    assert(m[0].team.every((p) => p.visible))
    assert(m[1].team[0].point[1] > 1)
    assert(m[2].team.every((p) => !p.visible))
    assert(m[3].team.every((p) => p.visible === !process.argv.includes("--stl")))
    assert(Math.hypot(m[4].hull[0] - 190.969, m[4].hull[2] + 773.885) < .01)
    assert(m[5].team.every((p) => p.visible))
    assert(
      m.every((f) => f.team.every((p, i) => p.scale === m[0].team[i].scale)),
    )
    assert(
      Math.hypot(
        m[7].team[1].point[0] - 63.334,
        m[7].team[1].point[2] + 539.05,
      ) < .02,
    )
    assert(m[8].team[1].point[2] > -500 && m[9].team[1].point[2] === -79)
    assert(
      m[8].dogs.length === 2 && m[7].dogs.length === 0 &&
        m[10].dogs.length === 0,
    )
    assert(Math.hypot(...m[8].dogs[0].map((x, i) => x - m[8].dogs[1][i])) > 1)
    assert(m[10].team.every((p) => p.visible))
    assert(
      m[10].ball[0] < -1 && m[11].ball[1] > 1 &&
        Math.abs(m[12].ball[1] - .126) < .001 && m[13].ball[0] > 1,
    )
    assert(!m[14].ball)
    assert(
      m[15].team.every((p) =>
        p.visible && p.point[0] < -70 && p.point[2] < -153
      ),
    )
    assert(result.heights.some(([n, y]) => n.includes('water') && y === -22))
    assert(
      result.heights.some(([n, y, h]) =>
        n.includes('Castillo') && Math.abs(h - 30) < .01
      ),
    )
    for (
      const [t, name] of [
        [33, 'flight'],
        [55, 'approach'],
        [71, 'guide'],
        [110, 'cenote'],
        [130, 'walk'],
        [151, 'ballgame'],
        [
          180,
          'tzompantli',
        ],
        [
          203,
          'castillo',
        ],
        [
          228,
          'equinox',
        ],
        [245, 'sunset'],
      ]
    ) {
      await page.evaluate(async (n) => {
        const j = await window.journey
        j.sample(n)
        j.draw()
      }, t)
      await page.screenshot({
        path: 'artifacts/chichen/' + name + '.jpg',
        quality: 92,
      })
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
