import { rearStationView } from '../parent-pwa/models/nautilus-layout.js'
import { workshopShip } from './nautilus_workshop.mjs'
import { gimbalLimitDegrees, hullLengthScale } from '../parent-pwa/models/aluminum-saucer.js'
import * as T from '../parent-pwa/vendor/three.module.js'
import { GLTFLoader } from '../parent-pwa/vendor/GLTFLoader.js'
async function inspect() {
  const renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(2, devicePixelRatio))
  const canvas = renderer.domElement
  document.body.prepend(canvas)
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(34, 1, .1, 650)
  const bytes = (id) =>
    Uint8Array.from(
      atob(document.getElementById(id).textContent),
      (c) => c.charCodeAt(0),
    )
  const boarding = !!document.getElementById("boarding")
  const model = boarding ? null : workshopShip()
  const digital = model?.ship ?? new T.Group()
  // Frame only the visible meshes, excluding the retracted landing gear.
  const box = new T.Box3()
  digital.traverseVisible(o => { if (o.isMesh) box.expandByObject(o) })
  digital.position.sub(box.getCenter(new T.Vector3()))
  digital.position.y += 1.6
  function stl(id, color) {
    if (boarding) return new T.Group()
    const data = new DataView(bytes(id).buffer)
    const a = new Float32Array(data.getUint32(80, true) * 9)
    for (let i = 0; i < a.length; i++) {
      a[i] = data.getFloat32(96 + Math.floor(i / 9) * 50 + (i % 9) * 4, true)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(a, 3))
    geo.translate(-90, -90, 0).rotateX(-Math.PI / 2)
    geo.computeVertexNormals()
    return new T.Mesh(
      geo,
      new T.MeshStandardMaterial({ color, roughness: .64, side: T.DoubleSide }),
    )
  }
  const printed = stl('plain', 0xe6b874)
  printed.position.y = -20
  const rig = new T.Group(),
    handle = stl('bar', 0xdea26b),
    saucer = stl('flight', 0xe6b874)
  rig.add(handle, saucer)
  saucer.position.y = -64
  handle.position.y = 57
  for (
    const [x, y] of JSON.parse(document.getElementById('holes').textContent)
      .positions_mm
  ) {
    const thread = new T.Mesh(
      new T.CylinderGeometry(.45, .45, 126, 10),
      new T.MeshBasicMaterial({ color: 0x95dfdb }),
    )
    thread.position.set(x, -1.5, -y)
    rig.add(thread)
  }
  const cabin =
    (await new GLTFLoader().parseAsync(bytes('crew').buffer, '')).scene
  cabin.scale.setScalar(1000)
  cabin.position.set(38, -90, 0)
  const bridge = model?.cabin.cockpit.clone()
  if (bridge) {
    bridge.scale.copy(digital.scale)
    bridge.position.set(.65, -2.25, 0)
    bridge.getObjectByName('Canopy').visible = false
    bridge.traverse(o => { if (/ceiling|window rib/i.test(o.name)) o.visible = false })
  }
  const interior = new T.Scene()
  const station = document.querySelector('#station select')
  const seats = []
  let rear = 0
  const rearEye = new T.Vector3()
  if (!boarding) {
    const cockpit = model.cabin.cockpit.clone()
    // Cutaway for inspecting the controls without the seat backs in the way.
    cockpit.traverse(o => { if (o.name.endsWith(' seat')) seats.push(o) })
    cockpit.scale.x = hullLengthScale
    interior.background = new T.Color(0x030711)
    interior.add(cockpit, new T.HemisphereLight(0xffeee2, 0xb399af, 1.12))
    for (const sign of [-1, 1]) {
      const light = new T.PointLight(0xffe1ac, .76, 2.8, 1.5)
      light.position.set(sign * .47, 1.28, 0)
      interior.add(light)
    }
  }
  const models = boarding ? [cabin] : [cabin, digital, printed, rig, bridge]
  scene.add(...models, new T.HemisphereLight(0xfff5e3, 0xb6e2ec, 1.45))
  for (
    const [x, y, z, color, intensity] of [[4, 7, 4, 0xffedce, 2.35], [
      -4,
      2,
      -6,
      0x92eaff,
      3,
    ], [2, -2, -4, 0xffc082, .46]]
  ) {
    const sun = new T.DirectionalLight(color, intensity)
    sun.position.set(x, y, z)
    scene.add(sun)
  }
  let index = 0, yaw = .94, pitch = .44, zoom = 1
  const buttons = [...document.querySelectorAll('nav > button')]
  if (boarding) { yaw = 1.26; pitch = .83; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.65 }
  function render() {
    if (!boarding && index === 5) {
      camera.near = .012
      camera.far = 12
      camera.fov = Math.min(115, 77 * zoom)
      camera.updateProjectionMatrix()
      if (rear) camera.position.copy(rearEye)
      else camera.position.set(-.75, .885, .32)
      camera.lookAt(camera.position.x + Math.cos(yaw) * Math.cos(pitch),
        camera.position.y - Math.sin(pitch), camera.position.z + Math.sin(yaw) * Math.cos(pitch))
      renderer.render(interior, camera)
      return
    }
    camera.near = .1
    camera.fov = 34
    const extent = boarding ? 296 : [303, 17.4, 86, 114, 11.4][index] *
      (camera.aspect > 1.2 && index !== 3 ? .79 : 1)
    const r = extent /
      Math.sin(
        Math.atan(
          Math.tan(camera.fov * Math.PI / 360) * Math.min(camera.aspect, 1),
        ),
      ) * zoom
    camera.far = r + 500
    camera.updateProjectionMatrix()
    camera.position.set(
      r * Math.sin(yaw) * Math.cos(pitch),
      r * Math.sin(pitch),
      r * Math.cos(pitch) * Math.cos(yaw),
    )
    camera.lookAt(0, 0, 0)
    renderer.render(scene, camera)
  }
  const controls = document.getElementById('vector')
  if (controls) {
    const [tilt, turn] = controls.querySelectorAll('input')
    for (const input of [tilt, turn]) {
      input.min = -gimbalLimitDegrees
      input.max = gimbalLimitDegrees
    }
    function aim() {
      const vector = model.updateGimbals(Infinity, -turn.valueAsNumber / gimbalLimitDegrees,
        tilt.valueAsNumber / gimbalLimitDegrees)
      const degrees = vector.length() * gimbalLimitDegrees
      document.querySelector('output').textContent = 'Thrust vector · ' + degrees.toFixed(1) + '°'
      render()
    }
    const glass = document.getElementById('glass')
    glass.oninput = () => {
      model.setGlassTransparency(glass.valueAsNumber / 100)
      render()
    }
    glass.oninput()
    tilt.oninput = turn.oninput = aim
    controls.querySelector('button').onclick = () => {
      tilt.value = turn.value = 0
      aim()
    }
  }
  function select(i) {
    if (boarding) {
      const stages = {sand:0, pied:0, pip:1, bruno:1, mimo:2, perch:3, lula:4}
      cabin.traverse(o => {
        const key = o.name.startsWith("mimo-eye") ? "mimo" : o.name
        if (Object.hasOwn(stages,key)) o.visible = stages[key] <= i
      })
      buttons.forEach((btn,k)=>btn.setAttribute("aria-pressed", i===k))
      document.querySelector("output").textContent = [
        "Fit the dogs along the sides",
        "Bruno and Pip sit in back",
        "Mimo takes the front right",
        "Centre the perch on the front left",
        "Lula faces the bow with wings open",
      ][i]
      render()
      return
    }
    if (i === 5) {
      rear = Number(station.value)
      for (const seat of seats) seat.visible = Boolean(rear)
      yaw = -1.02
      pitch = .025
      if (rear) {
        const [eye, target] = rearStationView(rear)
        rearEye.fromArray(eye)
        rearEye.x *= hullLengthScale
        const look = new T.Vector3(...target)
        look.x *= hullLengthScale
        look.sub(rearEye).normalize()
        yaw = Math.atan2(look.z, look.x)
        pitch = -Math.asin(look.y)
      }
    } else if (i === 4) {
      yaw = -1.18
      pitch = .84
    } else if (i === 1 || index === 1 || index === 4 || index === 5) {
      yaw = i === 1 ? -1.01 : .94
      pitch = i === 1 ? .38 : .44
    }
    station.parentElement.hidden = i !== 5
    controls.hidden = i !== 1
    index = i
    models.forEach((m, k) => m.visible = i === k)
    buttons.forEach((btn, k) => btn.setAttribute('aria-pressed', i === k))
    zoom = 1
    document.querySelector('output').textContent = [
      '562 × 316 mm  ·  Seven passengers',
      'Thrust vector',
      '153 mm  ·  One-piece print',
      'Four lines  ·  Shortened for display',
      'Cockpit  ·  Wraparound console',
      rear ? 'Inside  ·  Rear station' : 'Inside  ·  Seats hidden',
    ][i]
    if (i === 1) controls.querySelector("input").oninput()
    else render()
  }
  if (station) station.onchange = () => select(5)
  buttons.forEach((btn, k) => btn.onclick = () => select(k))
  function resize() {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false)
    camera.aspect = canvas.clientWidth / canvas.clientHeight
    render()
  }
  const pointers = new Map()
  const distance = () => {
    const [a, b] = pointers.values()
    return Math.hypot(a.x - b.x, a.y - b.y)
  }
  const clamp = T.MathUtils.clamp
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, e)
  }
  canvas.onlostpointercapture = (e) => pointers.delete(e.pointerId)
  canvas.onpointermove = (e) => {
    const last = pointers.get(e.pointerId)
    if (!last) return
    const span = pointers.size === 2 ? distance() : 0
    pointers.set(e.pointerId, e)
    if (span) zoom = clamp(zoom * span / Math.max(1, distance()), .55, 1.7)
    else {
      yaw -= (e.x - last.x) * .009
      pitch = clamp(pitch + (e.y - last.y) * .008, -1.56, 1.56)
    }
    render()
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom = clamp(zoom * Math.exp(e.deltaY * .001), .55, 1.7)
    render()
  }
  canvas.ondblclick = () => {
    if (!boarding && index >= 4) return select(index)
    pitch = !boarding && index === 1 ? .38 : .33
    yaw = !boarding && index === 1 ? -1.01 : .74
    zoom = 1
    render()
  }
  addEventListener('resize', resize)
  resize()
  select(boarding ? 4 : 0)
  document.body.dataset.ready = 'true'
}
inspect().catch((e) => {
  document.querySelector('output').textContent = 'Unable to start WebGL'
  console.error(e)
})
