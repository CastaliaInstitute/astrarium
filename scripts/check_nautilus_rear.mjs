import assert from 'node:assert/strict'
import * as T from '../parent-pwa/vendor/three.module.js'
import {createNautilus, hullLengthScale} from '../parent-pwa/models/aluminum-saucer.js'
globalThis.location = {pathname: '/'}
const {setWindowCamera} = await import('../parent-pwa/saucer-projection.js')
for (const science of [false, true]) {
  const {cockpit, controls, helmDisplays, display} = createNautilus({science, boardingAccess:true}).cabin
  cockpit.scale.x = hullLengthScale
  cockpit.updateMatrixWorld()
  for (const side of [-1, 1]) {
    const camera = new T.PerspectiveCamera(74, .46, .01, 100)
    const aim = new T.Vector3()
    setWindowCamera(camera, cockpit, side < 0 ? 'rearLeft' : 'rearRight', aim)
    camera.lookAt(aim)
    camera.updateMatrixWorld()
    const station = cockpit.getObjectByName(side < 0 ? 'Rear left dashboard' : 'Rear right dashboard')
    const targets = controls.children.filter(o => o.userData.dashboardAction && o.position.x < 0 && o.position.z * side > 0)
    assert.equal(targets.length, 5)
    // Both stations must face inboard and stay beyond the edge of the hatch.
    for (const part of [station, ...targets]) {
      const bounds = new T.Box3().setFromObject(part, true)
      assert.ok(side < 0 ? bounds.max.z < -.86 : bounds.min.z > .86)
    }
    station.traverse(mesh => {
      if (!mesh.isMesh) return
      const point = new T.Vector3()
      const positions = mesh.geometry.attributes.position
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld)
        const radius = Math.hypot((point.x / hullLengthScale + .04) / 1.68,
          (point.y - .22) / 1.28, point.z / 1.16)
        assert.ok(radius < 1, mesh.name + ' intersects canopy')
      }
    })
    assert.ok(Math.abs(aim.x - camera.position.x) < 1e-6)
    assert.ok((aim.z - camera.position.z) * side > 0)
    for (const source of [...Object.values(helmDisplays), display]) {
      const panel = station.getObjectByName(station.name + ' ' + source.name)
      assert.equal(panel.material, source.material)
      targets.push(panel)
    }
    for (const target of targets) {
      const point = target.getWorldPosition(new T.Vector3()).project(camera)
      assert.ok(Math.abs(point.x) < 1 && Math.abs(point.y) < 1, target.name)
      const ray = new T.Raycaster()
      ray.setFromCamera(point, camera)
      const first = ray.intersectObject(cockpit).find(hit => hit.object.material.visible)
      assert.equal(first.object.name, target.name)
    }
  }
}
