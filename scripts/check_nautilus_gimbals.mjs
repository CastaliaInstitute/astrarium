import assert from 'node:assert/strict'
import { Vector3 } from '../parent-pwa/vendor/three.module.js'
import { createNautilus, hullLengthScale } from '../parent-pwa/models/aluminum-saucer.js'

const { ship, engines, updateGimbals, updatePropellers } = createNautilus()
ship.scale.x = hullLengthScale
assert.equal(engines.length, 2)
const centers = engines.map(pod => pod.getWorldPosition(new Vector3()))
const forward = new Vector3(1, 0, 0)
updatePropellers(true, 1, 1)
for (const [left, up] of [[1, 0], [0, -1], [-1, 1], [0, 0]]) {
  updateGimbals(2, left, up)
  ship.updateMatrixWorld(true)
  engines.forEach((pod, i) => {
    assert.ok(pod.getWorldPosition(new Vector3()).distanceTo(centers[i]) < 1e-8)
    const thrust = forward.clone().transformDirection(pod.matrixWorld)
    const angle = thrust.angleTo(forward)
    assert.ok(Math.abs(angle - (left || up ? Math.PI / 9 : 0)) < 1e-6)
    if (left) assert.ok(thrust.z * left > 0)
    if (up) assert.ok(thrust.y * up < 0)
    const prop = pod.children.find(o => o.name.endsWith('propeller assembly'))
    assert.ok(prop.visible)
    assert.ok(forward.clone().transformDirection(prop.matrixWorld).distanceTo(thrust) < 1e-8)
  })
}
