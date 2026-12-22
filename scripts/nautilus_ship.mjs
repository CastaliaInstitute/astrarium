// Export the flight configuration, including instanced rivets, in metres.
import * as T from '../parent-pwa/vendor/three.module.js'
import { hullLengthScale, hullMetresPerUnit } from '../parent-pwa/models/aluminum-saucer.js'
import { workshopShip } from './nautilus_workshop.mjs'
const { ship, engines, cabin: { cockpit }, geometrySpec } = workshopShip()
const lining = cockpit.getObjectByName('Canopy')
const interior = new Set()
cockpit.traverse(o => interior.add(o))
const objects = []
const vec = new T.Vector3()
ship.traverseVisible((o) => {
  if (!o.isMesh || !o.material.visible) return
  const m = o.material
  for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
    const pose = o.matrixWorld.clone()
    if (o.isInstancedMesh) {
      const local = new T.Matrix4()
      o.getMatrixAt(i, local)
      pose.multiply(local)
    }
    const points = [], g = o.geometry
    for (let j = 0; j < g.attributes.position.count; j++) {
      vec.fromBufferAttribute(g.attributes.position, j).applyMatrix4(pose)
      points.push(vec.toArray())
    }
    objects.push({
      backSide: m.side === T.BackSide,
      parent: o.parent === lining || /ceiling|window rib/i.test(o.name) ? "CabinLining" : interior.has(o) ? "Cockpit" : engines.includes(o.parent) ? o.parent.name : undefined,
      name: o.name || o.parent.name || 'Hull detail',
      color: m.color.getHexString(),
      opacity: m.opacity, rough: m.roughness ?? 1,
      metal: m.metalness ?? 0,
      points,
      faces: g.index ? Array.from(g.index.array) : points.map((_, i) => i),
    })
  }
})
console.log(
  JSON.stringify({
    objects, geometrySpec,
    pivots: Object.fromEntries(engines.map(p => [p.name, p.getWorldPosition(vec).toArray()])),
    unit: hullMetresPerUnit,
    stretch: hullLengthScale,
  }),
)
