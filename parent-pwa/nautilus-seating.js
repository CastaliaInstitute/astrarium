import * as T from './vendor/three.module.js'
const smooth = T.MathUtils.smoothstep

// Round the upholstery while retaining the original external bounds.
function upholstery(box) {
  const { width: w, height: h, depth: d } = box.parameters
  const geo = new T.BoxGeometry(w, h, d, 10, 10, 10)
  const pos = geo.attributes.position, r = Math.min(w, h, d) * .30
  const corner = new T.Vector3(w / 2 - r, h / 2 - r, d / 2 - r)
  const lower = corner.clone().negate(),
    point = new T.Vector3(),
    centre = point.clone()
  for (let i = 0; i < pos.count; i++) {
    point.fromBufferAttribute(pos, i)
    centre.copy(point).clamp(lower, corner)
    point.sub(centre).setLength(r).add(centre)
    pos.setXYZ(i, point.x, point.y, point.z)
  }
  geo.computeVertexNormals()
  return geo
}

// Keep all four original deck anchors. Use matching chairs throughout.
export function passengerSeats(cockpit, cast, stretch) {
  if (!cast.every((p) => p.printed?.['left-shin'])) return null
  const passengers = [
    'Rear right seat',
    'Front right seat',
    'Rear left seat',
    'Front left seat',
  ].map(
    (name, i) => {
      const chair = cockpit.getObjectByName(name)
      const factor = .55
      chair.scale.set(factor * .59 / stretch, factor, factor)
      chair.position.y = .33 * (1 - factor)
      const cushion = chair.getObjectByName('Seat cushion')
      for (const part of chair.children) {
        if (!part.isMesh) continue
        part.geometry = upholstery(part.geometry)
        part.material = part.material.clone()
        part.material.color.set(
          part.name === 'Seat back'
            ? 0x38777a
            : part.name === 'Seat cushion'
            ? 0x28595b
            : part.name === 'Headrest'
            ? 0xd49641
            : 0xd3ab72,
        )
      }
      const pad = new T.Mesh(
        new T.CircleGeometry(1, 48),
        new T.MeshBasicMaterial({
          color: 0x1c1711,
          transparent: true,
          opacity: .23,
          depthWrite: false,
        }),
      )
      pad.rotation.x = -Math.PI / 2
      pad.scale.set(.071, .081, 1)
      pad.position.copy(chair.position)
      pad.position.y = .333
      cockpit.add(pad)
      if (!cast[i]) return null
      const top = cushion.geometry.parameters.height / 2
      const front = cushion.geometry.parameters.width / 2
      const p = cast[i], j = p.printed, mount = j.body.parent
      const rods = mount.children.filter((o) => o.isMesh)
      chair.userData.passenger = p.root.name
      return { cushion, top, front, p, j, mount, rods }
    },
  ).filter(Boolean)
  return (time, inside) => {
    for (
      const [i, { cushion, top, front, p, j, mount, rods }] of passengers
        .entries()
    ) {
      rods.forEach((r) => r.visible = !inside)
      for (const s of ['left', 'right']) {
        j[s + '-foot'].rotation.x = 0
        j[s + '-shin'].rotation.x = 0
        j[s + '-paw'].rotation.x = 0
      }
      if (!inside) continue
      const start = [20.58, 21.26, 20.72][i]
      const phase = smooth(time, start, start + .25)
      const sit = smooth(phase, .24, 1)
      const root = p.root
      root.visible = true
      root.quaternion.copy(cockpit.parent.quaternion)

      mount.rotation.z = 0
      mount.position.y = 0
      const mm = root.scale.y * mount.scale.y
      const thigh = 23 * mm
      // Local +Z points toward the bow. Stand just ahead of the cushion,
      // lower the hips and bring the knee to its front edge.
      mount.rotation.y = Math.PI / 2 +
        .24 * Math.sign(cushion.parent.position.z)
      const angle = sit * 1.49
      const at = cushion.localToWorld(new T.Vector3(front, top, 0))
      const knee = thigh * Math.sin(angle)
      const fore = .066 + (1 - sit) * .024 - knee
      root.position.copy(at).add(
        new T.Vector3(fore, 0, 0).applyQuaternion(root.quaternion),
      )
      const deck = cockpit.localToWorld(new T.Vector3(0, .332, 0))
      const up = new T.Vector3(0, 1, 0).applyQuaternion(root.quaternion)
      const seatHeight = at.clone().sub(deck).dot(up)
      root.position.addScaledVector(
        up,
        T.MathUtils.lerp(-seatHeight, -45 * mm, smooth(phase, 0, .53)) +
          .15 * Math.sin(phase * Math.PI),
      )
      // Pip listens, Bruno answers, then Mimo invites Lula down to her chair.
      const beat = (a, b) => Math.sin(Math.PI * smooth(time, a, b))
      const greet = i === 2
        ? beat(20.55, 20.96)
        : i === 1
        ? beat(21.22, 21.59)
        : 0
      if (j.ear) j.ear.rotation.z = .38 - .72 * beat(20.55, 20.89)
      j.head.rotation.z = .07 * Math.sin(4 * time + i) + .14 * greet
      for (const [n, s] of ['left', 'right'].entries()) {
        const sign = n ? 1 : -1
        j[s + '-foot'].rotation.set(-angle, 0, 0)
        j[s + '-shin'].rotation.set(angle - .12 * sit, 0, 0)
        const wave = n === 1 ? greet : 0
        j[s + '-upper'].rotation.z = sign * (.21 - .08 * sit + 1.18 * wave)
        j[s + '-paw'].rotation.set(
          -1.33 * sit * (1 - wave),
          0,
          sign * (.05 - .62 * sit + wave * (.85 + .18 * Math.sin(time * 45))),
        )
      }
    }
  }
}
