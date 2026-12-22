// Local colour tracking for a front-facing stage camera. Only the sampled
// colour, patch area and a short history of centre points survive the current frame.
const W = 640, H = 360, N = W * H
function hue(p, i) {
  const r = p[i],
    g = p[i + 1],
    b = p[i + 2],
    hi = Math.max(r, g, b),
    d = hi - Math.min(r, g, b)
  if (hi < 55 || d < .38 * hi) return -1
  return ((hi === r
    ? (g - b) / d
    : hi === g
    ? 2 + (b - r) / d
    : 4 + (r - g) / d) + 6) % 6
}

function swatch(p) {
  const hi = Math.max(p[0], p[1], p[2])
  const h = hue(p, 0)
  return h < 0 ? null : { h, hi, sat: 1 - Math.min(p[0], p[1], p[2]) / hi }
}
function tracker() {
  const mask = new Uint8Array(N), queue = new Int32Array(N)
  let missed = 0
  return (pixels, target, last) => {
    if (!last?.area) missed = 0
    const returning = missed >= 5
    for (let i = 0; i < N; i++) {
      const k = i * 4
      const r = pixels[k], g = pixels[k + 1], b = pixels[k + 2]
      const hi = Math.max(r, g, b)
      mask[i] = 0
      if (
        !target || hi < target.hi * .58 || hi > target.hi * 1.46 ||
        Math.abs(1 - Math.min(r, g, b) / hi - target.sat) >
          (returning ? .10 : .17)
      ) continue
      const h = hue(pixels, k), delta = Math.abs(h - target.h)
      mask[i] = h >= 0 && Math.min(delta, 6 - delta) < (returning ? .11 : .21)
    }
    let best = null, score = 0
    for (let i = 0; i < N; i++) {
      if (!mask[i]) continue
      let minX = W, maxX = 0, maxY = 0
      let count = 0, head = 0, sx = 0, sy = 0
      function push(k) {
        if (mask[k]) {
          mask[k] = 0
          queue[count++] = k
        }
      }
      push(i)
      while (head < count) {
        const k = queue[head++], x = k % W
        sx += x
        sy += Math.floor(k / W)
        minX = Math.min(minX, x)
        maxX = Math.max(maxX, x)
        maxY = Math.max(maxY, Math.floor(k / W))
        if (x) push(k - 1)
        if (x < W - 1) push(k + 1)
        push(k - W)
        push(k + W)
      }
      if (count < 18 || count > N * .08) continue
      const x = sx / count / W, y = sy / count / H
      const distance = last ? Math.hypot(x - last.x, y - last.y) : 0
      // Reject jumps and components that change apparent size abruptly.
      if (last && !returning && distance > (last.area ? .22 : .09)) continue
      const span = maxX - minX + 1, height = maxY - Math.floor(i / W) + 1
      const fill = count / (span * height)
      if (
        returning &&
        (Math.abs(fill - last.fill) > .22 ||
          Math.abs(Math.log(span / height / last.aspect)) > .5)
      ) continue
      const ratio = last?.area ? count / last.area : 1
      if (
        returning ? (ratio < .7 || ratio > 1.4) : (ratio < .4 || ratio > 2.5)
      ) continue
      const weight = 1 / (1 + distance * 22 + Math.abs(Math.log(ratio)))
      if (weight > score) {
        best = {
          x,
          y,
          area: last?.area || count,
          fill: last?.fill ?? fill,
          aspect: last?.aspect ?? span / height,
        }
        score = weight
      }
    }
    missed = best ? 0 : missed + 1
    return best
  }
}

export function stageCamera(onMove, shortcuts=true) {
  const panel = document.createElement('dialog')
  panel.id = 'puppet-camera'
  panel.style.cssText =
    'width:min(90vw,530px);max-height:90vh;box-sizing:border-box;border:0;border-radius:18px;background:#17302f;color:ivory;padding:20px;font:16px/1.4 system-ui'
  panel.innerHTML = `<strong>Stage camera · Adult setup</strong>
 <p>Point the camera at the puppet area. Choose a bright, solid patch that stands out from the scenery. Camera only, no microphone. Frames stay in this tab.</p>
 <canvas width="${W}" height="${H}" hidden style="width:100%;cursor:crosshair"></canvas>
 <p role="status">Start the camera, then tap the patch in the preview.</p>
 <button>Start camera</button> <button disabled>Perform</button> <button>Stop and close</button>`
  document.body.append(panel)
  const [start, play, stop] = panel.querySelectorAll('button')
  const note = panel.querySelector('p[role]')
  const preview = panel.querySelector('canvas')
  const ctx = preview.getContext('2d', { willReadFrequently: true })
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  const find = tracker()
  let generation = 0,
    target = null,
    last = null,
    origin = null,
    candidate = null,
    videoFrame,
    lastRead = -Infinity,
    frames = 0,
    timer,
    playing = false
  function reset() {
    release()
    generation++
    clearTimeout(timer)
    if (videoFrame != null) video.cancelVideoFrameCallback(videoFrame)
    videoFrame = null
    lastRead = -Infinity
    playing = false
    video.srcObject?.getTracks().forEach((track) => track.stop())
    video.srcObject = null
    preview.hidden = true
    preview.style.display = 'none'
    ctx.clearRect(0, 0, W, H)
    start.disabled = false
    play.disabled = true
    target = null
    candidate = origin = last = null
    frames = 0
    delete document.body.dataset.tracking
    note.textContent = 'Start the camera, then tap the patch in the preview.'
  }
  // Keep a touch-only route to the adult controls without a permanent overlay.
  let hold
  function release() {
    clearTimeout(hold)
  }
  window.addEventListener('pointerdown', (e) => {
    if (!playing || !e.isPrimary) return
    release()
    hold = setTimeout(open, 900)
  })
  for (
    const type of ['pointerup', 'pointercancel', 'pointermove', 'pagehide']
  ) window.addEventListener(type, release)
  function open() {
    if (panel.open) return
    playing = false
    candidate = origin = null
    panel.showModal()
  }
  function drawVideo() {
    const scale = Math.max(W / video.videoWidth, H / video.videoHeight)
    const w = video.videoWidth * scale, h = video.videoHeight * scale
    ctx.drawImage(video, (W - w) / 2, (H - h) / 2, w, h)
  }
  function frame() {
    if (!video.srcObject) return
    // Never count the same camera image twice on a slow video stream.
    if (video.requestVideoFrameCallback) {
      videoFrame = video.requestVideoFrameCallback(frame)
      const now = performance.now()
      if (now - lastRead < 60) return
      lastRead = now
    } else {
      timer = setTimeout(frame, 80)
      if (video.currentTime === lastRead) return
      lastRead = video.currentTime
    }
    if (video.readyState < 2 || document.hidden) return
    drawVideo()
    if (!target) return
    const p = find(ctx.getImageData(0, 0, W, H).data, target, last)
    if (!p) {
      candidate = origin = null
      frames = 0
      play.disabled = true
      note.textContent =
        'Patch lost. Bring it back into view or choose another colour.'
      return
    }
    last = p
    if (++frames < 3) return
    if (!playing) {
      play.disabled = false
      note.textContent =
        'Move the puppet to check that the ring follows it, then choose Perform.'
      ctx.lineWidth = 3
      ctx.strokeStyle = 'white'
      ctx.beginPath()
      ctx.arc(p.x * W, p.y * H, 16, 0, Math.PI * 2)
      ctx.stroke()
      return
    }
    if (!origin) origin = p
    const dx = p.x - origin.x, dy = p.y - origin.y
    if (Math.hypot(dx, dy) <= .075) {
      candidate = null
    } else if (candidate && dx * candidate.dx + dy * candidate.dy > 0) {
      // Accept a held displacement or continued travel in the same direction.
      onMove(p)
      origin = p
      candidate = null
    } else {
      candidate = { dx, dy }
    }
  }
  preview.onclick = (e) => {
    if (video.readyState < 2) return
    const rect = preview.getBoundingClientRect()
    drawVideo()
    const x = Math.floor(W * (e.clientX - rect.left) / rect.width),
      y = Math.floor(H * (e.clientY - rect.top) / rect.height)
    target = swatch(ctx.getImageData(x, y, 1, 1).data)
    last = { x: x / W, y: y / H }
    frames = 0
    play.disabled = true
    note.textContent = !target
      ? 'Choose a brighter, more saturated colour.'
      : 'Checking movement…'
  }
  start.onclick = async () => {
    start.disabled = true
    const run = ++generation
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { width: { ideal: 640 }, height: { ideal: 360 } },
      })
      if (run !== generation) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      video.srcObject = stream
      stream.getVideoTracks()[0].onended = () => {
        if (run === generation) reset()
      }
      await video.play()
      if (run !== generation) return
      preview.hidden = false
      preview.style.display = 'block'
      note.textContent = 'Tap the puppet colour in the preview.'
      frame()
    } catch {
      if (run !== generation) return
      reset()
      note.textContent =
        'Camera unavailable. Check browser permissions or close and use Space for manual cues.'
    }
  }
  play.onclick = () => {
    playing = true
    candidate = null
    origin = last
    document.body.dataset.tracking = 'active'
    panel.close()
  }
  function close() {
    reset()
    panel.close()
  }
  stop.onclick = close
  panel.oncancel = reset
  window.addEventListener('pagehide', close)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) close()
  })
  window.addEventListener('keydown', (e) => {
    if (e.repeat) return
    if (shortcuts && e.code === 'KeyK') open()
    if (e.code === 'Escape' && !panel.open) reset()
  })
  reset()
  open.stop = close
  return open
}
