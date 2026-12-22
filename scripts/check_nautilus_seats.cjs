const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
;(async () => {
  const browser = await chromium.launch({
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const page = await browser.newPage({
      viewport: { width: 960, height: 540 },
    })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    const base = process.argv[2] ||
      pathToFileURL('artifacts/chichen/Nautilus-Chichen-Itza.html').href
    await page.goto(base + '?view=seats&silent')
    await page.waitForSelector('body[data-ready]', { timeout: 80000 })
    await page.evaluate(async () => { window.cabinCheck = await window.journey })
    await page.waitForFunction(
      () =>
        window.cabinCheck.cast.every((p) =>
          p.printed['left-shin'].rotation.x > 1.36
        ),
      null,
      { timeout: 40000 },
    )
    await page.waitForFunction(
      () => {
        const j = window.cabinCheck
        const chair = j.ship.getObjectByName('Front left seat').getObjectByName(
          'Seat cushion',
        )
        const body = j.world.getObjectByName('lula/body')
        const at = chair.worldToLocal(
          body.getWorldPosition(chair.position.clone()),
        )
        return Math.abs(at.z) < .001 && at.y < .18
      },
      null,
      { timeout: 20000 },
    )
    const check = async () => {
      const result = await page.evaluate(async () => {
        const j = await window.journey
        const chairs = []
        j.ship.traverse((o) => {
          if (o.userData.passenger) chairs.push(o)
        })
        const cabin = j.ship.getObjectByName('Cockpit')
        j.camera.updateMatrixWorld()
        const seats = []
        for (const [row, x] of [['Front', .42], ['Rear', -.43]]) {
          for (const [side, z] of [['left', -.31], ['right', .31]]) {
            const chair = cabin.getObjectByName(row + ' ' + side + ' seat')
            const centre = chair.getObjectByName('Seat cushion')
            const point = centre.getWorldPosition(centre.position.clone())
              .project(j.camera)
            if (
              !chair.visible || chair.position.x !== x ||
              chair.position.z !== z || Math.abs(point.x) > .95 ||
              Math.abs(point.y) > .95
            ) {
              throw Error(
                'Seat missing or misplaced ' + chair.name + ' ' +
                  point.toArray(),
              )
            }
            seats.push(point)
          }
        }
        if (seats[0].y >= seats[2].y || seats[1].y >= seats[3].y) {
          throw Error('Rows overlap')
        }
        const lula = j.world.getObjectByName('lula/body')
        const seat = cabin.getObjectByName('Front left seat').getObjectByName(
          'Seat cushion',
        )
        const perch = seat.worldToLocal(
          lula.getWorldPosition(seat.position.clone()),
        )
        if (
          Math.abs(perch.z) > .125 || Math.abs(perch.x) > .145 || perch.y > .18
        ) throw Error('Lula missed her seat ' + perch.toArray())
        return j.cast.map((p) => {
          const chair = chairs.find((o) => o.userData.passenger === p.root.name)
          const cushion = chair.getObjectByName('Seat cushion')
          const zero = p.root.position.clone().set(0, 0, 0)
          const at = (o) => o.getWorldPosition(zero.clone())
          const head = at(p.printed.head).project(j.camera)
          const hip = cushion.worldToLocal(at(p.printed['left-foot']))
          const knee = cushion.worldToLocal(at(p.printed['left-shin']))
          return {
            name: p.root.name,
            visible: p.root.visible,
            head: head.toArray(),
            knee: knee.x,
            hip: hip.toArray(),
            bend: p.printed['left-shin'].rotation.x,
          }
        })
      })
      assert.equal(new Set(result.map((p) => p.name)).size, 3)
      for (const p of result) {
        assert(
          p.visible && p.bend > 1.36 && p.head.every((v) => Math.abs(v) < 1),
          JSON.stringify(p),
        )
        assert(
          Math.abs(p.hip[0]) < .145 && Math.abs(p.hip[2]) < .125 &&
            p.hip[1] > .042 && p.hip[1] < .08 && p.knee > p.hip[0],
          JSON.stringify(p),
        )
      }
    }
    await check()
    await page.screenshot({ path: 'artifacts/chichen/seats.jpg', quality: 94 })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.waitForTimeout(1100)
    await check()
    await page.mouse.click(175, 440)
    await page.waitForFunction(
      () => window.cabinCheck.camera.position.y > 28,
      null,
      { timeout: 30000 },
    )
    await page.evaluate(async () => {
      const j = await window.journey
      for (const time of [20.75, 21.43]) {
        j.sample(time)
        j.camera.updateMatrixWorld()
        const [pip, mimo, bruno] = j.cast.map((p) => p.printed)
        if (time < 21) {
          if (
            pip.ear.rotation.z > -.15 || bruno['right-upper'].rotation.z < 1
          ) throw Error('Rear gesture lost')
          for (const p of [pip, bruno]) {
            const face = p.head.localToWorld(
              j.camera.position.clone().set(0, 22, 0),
            ).project(j.camera)
            if (Math.abs(face.x) > .9 || Math.abs(face.y) > .8) {
              throw Error('Rear face cropped')
            }
          }
        } else if (mimo['right-upper'].rotation.z < 1) {
          throw Error('Mimo missed Lula')
        }
      }
      const bear = j.cast[2].printed.body.parent
      const dragonfly = j.world.getObjectByName('lula/body')
      for (const time of [8, 11, 13, 14, 14.5, 15, 15.5]) {
        j.sample(time)
        j.camera.updateMatrixWorld()
        const at = o => o.getWorldPosition(j.camera.position.clone()).project(j.camera)
        const fly = at(dragonfly)
        let visible = true
        dragonfly.traverseAncestors(o => { visible &&= o.visible })
        if (!visible || Math.abs(fly.x) > .95 || Math.abs(fly.y) > .95)
          throw Error('Lula left the ramp view at ' + time)
        if (time >= 13 && (bear.scale.x < 0 || fly.x < at(j.cast[2].printed.head).x + .08))
          throw Error('Bruno lost sight of Lula at ' + time)
      }
      j.sample(69)
      if (bear.scale.x >= 0) throw Error('Bruno did not turn after boarding')
      if (!j.cast.every((p) => p.printed['left-shin'].rotation.x === 0)) {
        throw Error('knees did not reset')
      }
    })
    assert.deepEqual(errors, [])
    console.log(
      'Two rows of two, Lula and three seated puppets, phone framing, takeoff and walking reset passed',
    )
  } finally {
    await browser.close()
  }
})()
