import assert from 'node:assert/strict'
import { createNautilus, createAluminumSaucer, hullLengthScale, hullMetresPerUnit } from '../parent-pwa/models/aluminum-saucer.js'
import { saucerPaintPresets } from '../parent-pwa/saucer-paint.js'
import { workshopShip } from './nautilus_workshop.mjs'

assert.equal(createAluminumSaucer, createNautilus)
const flight = createNautilus({ animateBoarding: true })
const workshop = workshopShip()
assert.equal(flight.cabin, flight.cabin)
assert.notEqual(flight.cabin.cockpit, workshop.cabin.cockpit)
assert.equal(workshop.cabin.cockpit.parent, workshop.ship)
assert.deepEqual(workshop.geometrySpec, flight.geometrySpec)
assert.deepEqual(workshop.ship.scale.toArray(), [hullLengthScale, 1, 1].map(n => n * hullMetresPerUnit))

// The boarding cut bakes the transform into the vertices. The print adapter
// must still get the original hull ellipsoid in local coordinates.
const { hull, windows } = flight.geometrySpec
const points = flight.ship.getObjectByName('Upper hull').geometry.attributes.position
assert.ok(hull.radii[0] > hull.radii[2])
assert.ok(Math.abs(points.getX(0) - hull.center[0]) <= hull.radii[0])
let nose = -Infinity
for (let i = 0; i < points.count; i++) nose = Math.max(nose, points.getX(i))
assert.ok(Math.abs(nose - hull.center[0] - hull.radii[0]) < .01)
for (const pane of windows) {
  const shape = flight.ship.getObjectByName(pane.name).geometry.parameters
  assert.equal(shape.thetaStart, pane.top)
  assert.equal(shape.phiStart, pane.from)
}
for (const model of [flight, workshop]) {
  for (const side of ['left', 'right']) {
    assert.ok(model.cabin.cockpit.getObjectByName('Rear ' + side + ' dashboard'))
  }
}
const seat = model => model.cabin.cockpit.getObjectByName('Seat cushion').material.color.getHex()
flight.setPaint('yellow')
assert.equal(seat(flight), saucerPaintPresets.yellow.cabin.seats)
assert.equal(seat(workshop), saucerPaintPresets.nautilus.cabin.seats)
