import assert from 'node:assert/strict'
import { advanceBoarding } from '../parent-pwa/boarding-clock.mjs'
for (const fps of [2, 10, 24, 30, 60, 120]) {
  let time = 19.8, together = 0
  for (let frame = 1; frame <= 15 * fps; frame++) {
    const next = advanceBoarding(time, 1 / fps)
    assert(next > time)
    if (next >= 21.60 && next < 21.67) together++
    time = next
  }
  assert(Math.abs(together / fps - 2.16) <= 1 / fps)
  assert(Math.abs(time - (19.8 + 15 - 2 / .155 + 2)) < 1e-8)
}
assert.equal(advanceBoarding(21.63, 0), 21.63)
assert.equal(advanceBoarding(22, .5), 22.5)
