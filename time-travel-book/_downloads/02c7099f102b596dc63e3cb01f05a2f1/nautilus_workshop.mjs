// Both the interactive workshop and GLB use the same flight pose, in metres.
import { createNautilus, hullLengthScale, hullMetresPerUnit } from '../parent-pwa/models/aluminum-saucer.js'

export function workshopShip() {
  const model = createNautilus()
  model.setPaint('nautilus')
  model.setGlassTransparency(.7)
  model.setUnderway(true)
  model.updateLandingGear(false)
  const { cockpit } = model.cabin
  cockpit.getObjectByName('Canopy').scale.setScalar(.988)
  model.ship.add(cockpit)
  model.ship.scale.set(hullLengthScale, 1, 1).multiplyScalar(hullMetresPerUnit)
  model.ship.updateMatrixWorld(true)
  return model
}
