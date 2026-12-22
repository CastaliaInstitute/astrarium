const $ = (s) => document.querySelector(s),
  canvas = $("canvas"),
  ctx = canvas.getContext("2d"),
  sky = document.createElement("canvas");
const TAU = 2 * Math.PI,
  { cos, sin } = Math;
const scenes = ["Orbit garden", "Trace Orion", "Meteor shower"];
const hints = [
  "Tap a fret to move one planet. Strum to advance or rewind all six. Whammy opens the orbital view.",
  "Choose two stars to draw a path. Strum up adds the middle belt star. Strum down undoes a step. Whammy brightens the trail.",
  "Tap a fret to send a meteor across the sky. Strum to scatter all six in either direction. Whammy lengthens their tails.",
];
const names = [
  ["Mercury", "Venus", "Earth", "Mars", "Jupiter", "Saturn"],
  [
    "Betelgeuse",
    "Alnitak",
    "Saiph",
    "Bellatrix",
    "Mintaka",
    "Rigel",
    "Alnilam",
  ],
  ["Coral", "Amber", "Aqua", "Azure", "Lilac", "Rose"],
];
const ink = [
  "#ff977c",
  "#ffd388",
  "#66ead8",
  "#7fbcff",
  "#b29eff",
  "#ffa4cd",
  "#fff6d2",
];
const keys = ["q", "w", "e", "a", "s", "d", "arrowup", "arrowdown"];
const labels = ["Q", "W", "E", "A", "S", "D", "↑", "↓"];
const $dialog = $("dialog");
let w,
  h,
  scene = 0,
  paused = false,
  depth = 0,
  clock = 0,
  previous = performance.now(),
  points = [];
let reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const initial = [3.6, 5.65, 1.06, 2.48, 3.95, 0.32],
  period = [88, 225, 365, 687, 4333, 10759];
let angles, targets, path, meteors, pulses;
function reset() {
  angles = [...initial];
  targets = [...initial];
  path = [];
  meteors = [];
  pulses = [];
  points = [];
  $("#readout").textContent = "";
}
function select(i) {
  scene = i;
  reset();
  document
    .querySelectorAll("nav button")
    .forEach((b, j) => b.setAttribute("aria-pressed", j === i));
  $("#cue").textContent = hints[i];
  buttons.forEach(
    (b, j) =>
      (b.lastChild.textContent =
        j < 6
          ? names[i][j]
          : i === 1
            ? ["Alnilam", "Undo"][j - 6]
            : ["Strum up", "Strum down"][j - 6]),
  );
}
function action(i) {
  if (i === 9) {
    select((scene + 1) % 3);
    return;
  }
  if (i === 10) {
    $("#pause").click();
    return;
  }
  if (i === 11) {
    reset();
    return;
  }
  if (i === 8) return;
  const dir = i === 7 ? -1 : 1;
  if (scene === 1) {
    if (i === 7) path.pop();
    else if (path.at(-1) !== i) {
      path.push(i);
      if (path.length > 128) path.shift();
    }
  } else
    for (let j = 0; j < 6; j++)
      if (i === j || i >= 6) {
        if (scene === 0) {
          targets[j] += i < 6 ? Math.PI / 4 : (dir * TAU * 16) / period[j];
          if (reduced || paused) angles[j] = targets[j];
        } else {
          meteors.push({ j, dir, born: clock, offset: Math.random() * 0.09 });
          if (meteors.length > 60) meteors.shift();
        }
      }
  if (i < 6 || (scene === 1 && i === 6)) pulses.push({ i, born: clock });
  pulses = pulses.slice(-12);
  $("#readout").textContent =
    scene === 1
      ? path
          .map((n) => names[1][n])
          .slice(-3)
          .join(" · ")
      : i < 6
        ? names[scene][i]
        : scene === 0
          ? dir > 0
            ? "+16 days"
            : "−16 days"
          : "Meteor shower";
}
function dot(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}
function halo(c, x, y, r, color) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  dot(c, x, y, r, g);
}
function resize() {
  w = canvas.clientWidth;
  h = canvas.clientHeight;
  const d = Math.min(devicePixelRatio, 2);
  for (const c of [canvas, sky]) {
    c.width = w * d;
    c.height = h * d;
    c.getContext("2d").setTransform(d, 0, 0, d, 0, 0);
  }
  const c = sky.getContext("2d");
  c.fillStyle = "#040917";
  c.fillRect(0, 0, w, h);
  let seed = 71;
  function rnd() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  for (let i = 0; i < 130; i++) {
    const x = rnd() * w,
      y = h * (0.85 - (0.8 * x) / w + (rnd() + rnd() - 1) * 0.65);
    halo(
      c,
      x,
      y,
      h * (0.08 + rnd() * 0.6),
      ["#174c7b24", "#6b4b9622", "#33889917"][i % 3],
    );
  }
  for (let i = 0; i < (w * h) / 220; i++) {
    const x = rnd() * w,
      y = rnd() * h,
      r = rnd() ** 6;
    c.globalAlpha = 0.28 + 0.71 * rnd();
    if (r > 0.94) halo(c, x, y, 5, "#71b9fe85");
    dot(c, x, y, 0.28 + r, "#d2e5ff");
  }
  c.globalAlpha = 1;
}
function line(points, color, width = 1) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}
function sphere(x, y, r, color, ring = false) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.32);
  function band(start) {
    ctx.beginPath();
    ctx.ellipse(0, 0, 1.9 * r, 0.42 * r, 0, start, start + Math.PI);
    ctx.strokeStyle = "#ffdfbada";
    ctx.lineWidth = 0.21 * r;
    ctx.stroke();
  }
  if (ring) band(Math.PI);
  const g = ctx.createRadialGradient(-r * 0.38, -r * 0.42, 0, 0, 0, r * 1.15);
  g.addColorStop(0, "#fff7df");
  g.addColorStop(0.42, color);
  g.addColorStop(0.85, "#202845");
  g.addColorStop(1, color);
  dot(ctx, 0, 0, r, g);
  if (ring) band(0);
  ctx.restore();
}
function orbits(dt) {
  const x = w / 2,
    y = h / 2,
    a = Math.min(w * 0.435, h * 0.98),
    b = Math.min(a * (0.42 + 0.43 * depth), h * 0.43);
  const r = Math.min(a * 0.077, 32);
  halo(ctx, x, y, r * 5, "#f8893088");
  halo(ctx, x, y, r * 2, "#ffe887dd");
  dot(ctx, x, y, r, "#ffe9a3");
  dot(ctx, x, y, r * 0.86, "#fff8d5");
  points = angles.map((v, i) => {
    const f = 0.21 + i * 0.153;
    ctx.beginPath();
    ctx.ellipse(x, y, a * f, b * f, -0.08, 0, TAU);
    ctx.strokeStyle = ink[i] + "64";
    ctx.lineWidth = 1.2;
    ctx.stroke();
    const t = (angles[i] = v + (targets[i] - v) * (1 - Math.exp(-5 * dt)));
    const u = a * f * cos(t),
      z = b * f * sin(t);
    return [
      x + u * cos(0.08) + z * sin(0.08),
      y + z * cos(0.08) - u * sin(0.08),
    ];
  });
  points.forEach(([x, y], i) => {
    const s = r * [0.27, 0.4, 0.44, 0.34, 0.82, 0.65][i];
    halo(ctx, x, y, s * 2.3, ink[i] + "52");
    sphere(x, y, s, ink[i], i === 5);
  });
}
// RA and declination rounded from Astrarium's named-stars.json, east on the left.
const stars = [
  [88.79, 7.41],
  [85.19, -1.94],
  [86.94, -9.67],
  [81.28, 6.35],
  [83, -0.3],
  [78.63, -8.2],
  [84.05, -1.2],
];
function orion() {
  const scale = Math.min(h / 22, w / 15);
  points = stars.map(([ra, dec]) => [
    w / 2 + (84 - ra) * scale,
    h / 2 - (dec + 1) * scale,
  ]);
  const trail = path.map((i) => points[i]);
  if (trail.length > 1) {
    line(trail, "#82cfff38", 8 + depth * 12);
    line(trail, "#d2faff", 1.6 + depth * 3);
  }
  points.forEach(([x, y], i) => {
    const r = path.includes(i) ? 7 : 4;
    halo(ctx, x, y, r * 5, ink[i] + "a0");
    dot(ctx, x, y, r, ink[i]);
    dot(ctx, x, y, r * 0.55, "#fff");
    if (path.at(-1) === i) {
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, TAU);
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  });
}
function shower() {
  points = ink
    .slice(0, 6)
    .map((color, i) => [w * (0.12 + 0.15 * i), h * (0.18 + 0.05 * (i % 2))]);
  points.forEach(([x, y], i) => {
    halo(ctx, x, y, 22, ink[i] + "88");
    dot(ctx, x, y, 3, ink[i]);
  });
  meteors = meteors.filter((m) => clock - m.born < 1.9);
  for (const { j, dir, born, offset } of meteors) {
    const t = (clock - born) / 1.9,
      [u, v] = points[j],
      f = reduced ? 0.55 : 0.08 + t * t;
    const dx = dir * w * 0.19,
      dy = h * (0.65 + offset);
    const x = u + dx * f,
      y = v + dy * f,
      k = Math.min(f, 0.18 + 0.52 * depth);
    const g = ctx.createLinearGradient(x, y, x - k * dx, y - k * dy);
    g.addColorStop(0, ink[j]);
    g.addColorStop(1, ink[j] + "00");
    ctx.globalAlpha = Math.min(1, (1 - t) * 5);
    line(
      [
        [x, y],
        [x - k * dx, y - k * dy],
      ],
      g,
      4,
    );
    halo(ctx, x, y, 26, ink[j]);
    dot(ctx, x, y, 3.5, "#ffffff");
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (let x = 0; x <= w + 5; x += 5)
      ctx.lineTo(
        x,
        h *
          (0.8 +
            0.067 * i +
            0.042 * sin(x * 0.018 + i * 7) +
            0.02 * cos(x * 0.046) +
            0.009 * sin(x * 0.16 + i)),
      );
    ctx.lineTo(w, h);
    ctx.fillStyle = ["#233250", "#111d35", "#070e20"][i];
    ctx.fill();
  }
}
const held = new Map();
function press(source, i) {
  if (held.has(source)) return;
  held.set(source, i);
  buttons[i]?.classList.add("down");
  action(i);
}
function release(source) {
  const i = held.get(source);
  held.delete(source);
  if (![...held.values()].includes(i)) buttons[i]?.classList.remove("down");
}
const buttons = labels.map((key, i) => {
  const b = document.createElement("button");
  b.innerHTML = "<kbd>" + key + "</kbd><span></span>";
  b.style.setProperty("--ink", ink[i] || "#a4e8d9");
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    press(e.pointerId, i);
  };
  b.onlostpointercapture = (e) => release(e.pointerId);
  b.onclick = (e) => {
    if (!e.detail) action(i);
  };
  $(i < 6 ? "#pads" : "#strum").append(b);
  return b;
});
scenes.forEach((title, i) => {
  const b = document.createElement("button");
  b.textContent = title;
  b.onclick = () => select(i);
  $("nav").append(b);
});
$("#pause").onclick = () => {
  paused = !paused;
  $("#pause").textContent = paused ? "Resume" : "Pause";
};
$("#clear").onclick = reset;
$("#depth").oninput = (e) => (depth = e.target.value / 100);
function leave() {
  document.body.classList.remove("show");
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
$("#project").onclick = () => {
  document.body.classList.add("show");
  document.documentElement.requestFullscreen?.().catch(() => {});
};
document.onfullscreenchange = () => {
  if (!document.fullscreenElement) leave();
};
let projector = null,
  mirror = null;
$("#window").onclick = () => {
  if (projector && !projector.closed) {
    projector.focus();
    return;
  }
  projector = window.open("", "_blank", "popup,width=1024,height=640");
  if (!projector) {
    $("#readout").textContent = "Allow pop-ups to open the projector window.";
    return;
  }
  const doc = projector.document;
  doc.title = "Astrarium · Projection";
  doc.body.style.cssText =
    "margin:0;background:black;display:grid;place-items:center;height:100vh;overflow:hidden;cursor:none";
  const screen = doc.createElement("canvas");
  screen.style.cssText =
    "width:100%;height:100%;object-fit:contain;min-width:0;min-height:0";
  doc.body.append(screen);
  mirror = screen.getContext("2d");
  screen.ondblclick = () =>
    doc.fullscreenElement ? doc.exitFullscreen() : screen.requestFullscreen?.();
  $("#window").textContent =
    "Focus projector · Double-click sky for full screen";
};
window.addEventListener("pagehide", () => {
  if (projector && !projector.closed) projector.close();
});
let tap = -1000;
canvas.onpointerdown = (e) => {
  const now = performance.now();
  if (document.body.classList.contains("show") && now - tap < 320) {
    leave();
    return;
  }
  tap = now;
  let best = Infinity,
    idx = -1;
  points.forEach(([x, y], i) => {
    const d = Math.hypot(e.offsetX - x, e.offsetY - y);
    if (d < best) {
      best = d;
      idx = i;
    }
  });
  if (idx >= 0) action(idx);
};
let tabbing = false;
window.addEventListener("pointerdown", () => (tabbing = false), true);
window.addEventListener("keydown", (e) => {
  if (e.key === "Tab") tabbing = true;
  if (e.key === " " && tabbing && e.target.matches("button")) return;
  if (e.ctrlKey || e.metaKey || e.altKey || $dialog.open) return;
  if (e.key === "Escape") {
    leave();
    return;
  }
  const key = e.key.toLowerCase(),
    i = keys.indexOf(key);
  if (
    e.target.matches("input") &&
    key.startsWith("arrow") &&
    !document.body.classList.contains("show")
  )
    return;
  if (i >= 0 || key === " ") e.preventDefault();
  if (e.repeat) return;
  if (i >= 0) press(key, i);
  else if (key === " ") $("#pause").click();
  else if (["1", "2", "3"].includes(key)) select(+key - 1);
});
window.onkeyup = (e) => release(e.key.toLowerCase());
window.onblur = () => {
  for (const k of held.keys()) release(k);
};
const actions = [
  "Black 1",
  "Black 2",
  "Black 3",
  "White 1",
  "White 2",
  "White 3",
  "Strum up",
  "Strum down",
  "Whammy",
  "Next scene",
  "Pause",
  "Reset",
];
const defaults = () => [
  "B0",
  "B1",
  "B2",
  "B3",
  "B4",
  "B5",
  "A0-",
  "A0+",
  "A2+",
  "B8",
  "B9",
  "B10",
];
let chosen = "",
  signature = "",
  mapping = defaults(),
  learning = -1,
  baseline = {},
  lastDepth = 0,
  initialized = false;
function store(k, v) {
  try {
    localStorage.setItem("sky:" + k, JSON.stringify(v));
  } catch {}
}
function read(k) {
  try {
    return JSON.parse(localStorage.getItem("sky:" + k));
  } catch {
    return null;
  }
}
chosen = read("controller") || "";
function bindButtons() {
  $("#bindings").replaceChildren();
  actions.forEach((name, i) => {
    const b = document.createElement("button");
    b.textContent =
      name + " · " + (learning === i ? "…" : mapping[i] || "unassigned");
    b.disabled = !chosen;
    b.onclick = () => {
      learning = learning === i ? -1 : i;
      baseline = {};
      bindButtons();
    };
    $("#bindings").append(b);
  });
  $("#learn").textContent =
    learning < 0
      ? "B means button. A means axis and direction."
      : "Move " + actions[learning] + " now.";
}
function clearPad() {
  actions.forEach((_, i) => release("pad" + i));
  if (lastDepth > 0) {
    depth = 0;
    $("#depth").value = 0;
  }
  lastDepth = 0;
  initialized = false;
  learning = -1;
}
function change(id) {
  clearPad();
  chosen = id;
  store("controller", id);
  const saved = read("map:" + id);
  mapping =
    Array.isArray(saved) && saved.length === actions.length
      ? saved
      : defaults();
  $("#devices").value = id;
  bindButtons();
}
$("#setup").onclick = () => {
  bindButtons();
  $dialog.showModal();
};
$dialog.onclose = () => {
  learning = -1;
  initialized = false;
};
$("#devices").onchange = (e) => change(e.target.value);
$("#defaults").onclick = () => {
  store("map:" + chosen, null);
  change(chosen);
};
function gamepad() {
  let list = [];
  try {
    list = Array.from(navigator.getGamepads?.() || []).filter(Boolean);
  } catch {}
  const ids = JSON.stringify(list.map((p) => [p.index, p.id]));
  if (ids !== signature) {
    signature = ids;
    clearPad();
    $("#devices").replaceChildren(
      new Option("Keyboard and touch", ""),
      ...list.map((p) => new Option(p.id, p.id)),
    );
    const known = list.find((p) =>
      /GHL Gazell Lab|Guitar Hero Live|cafe.*4005/i.test(p.id),
    );
    if (!chosen && known && read("controller") === null) change(known.id);
    $("#devices").value = list.some((p) => p.id === chosen) ? chosen : "";
    bindButtons();
  }
  const pad = list.find((p) => p.id === chosen);
  const text = pad
    ? "USB gamepad · " + pad.id
    : "Keyboard & touch · Press a guitar button to connect";
  if ($("#status").textContent !== text) $("#status").textContent = text;
  if (!pad) return;
  const values = {};
  pad.buttons.forEach((b, i) => (values["B" + i] = b.pressed ? 1 : b.value));
  pad.axes.forEach((v, i) => {
    values["A" + i + "+"] = Math.max(0, v);
    values["A" + i + "-"] = Math.max(0, -v);
  });
  if ($dialog.open) {
    if (learning >= 0) {
      if (!Object.keys(baseline).length) {
        baseline = values;
        return;
      }
      const hit = Object.keys(values).find(
        (k) => values[k] > 0.62 && baseline[k] < 0.35,
      );
      if (hit) {
        mapping = mapping.map((k, i) =>
          i === learning ? hit : k === hit ? "" : k,
        );
        store("map:" + chosen, mapping);
        learning = -1;
        bindButtons();
      }
    }
    return;
  }
  mapping.forEach((k, i) => {
    const v = values[k] || 0,
      id = "pad" + i;
    if (i === 8) {
      const val = v < 0.08 ? 0 : v;
      if (val !== lastDepth) {
        depth = lastDepth = val;
        $("#depth").value = 100 * depth;
      }
    } else if (v > 0.6) {
      if (initialized) press(id, i);
      else held.set(id, i);
    } else if (v < 0.35) release(id);
  });
  initialized = true;
}
function frame(now) {
  const dt = paused ? 0 : Math.min(0.05, (now - previous) / 1000);
  previous = now;
  clock += dt;
  gamepad();
  ctx.drawImage(sky, 0, 0, w, h);
  [orbits, orion, shower][scene](dt);
  pulses = pulses.filter((p) => clock - p.born < 0.7);
  if (!reduced)
    for (const { i, born } of pulses) {
      const [x, y] = points[i],
        t = (clock - born) / 0.7;
      ctx.globalAlpha = 1 - t;
      ctx.beginPath();
      ctx.arc(x, y, 12 + t * 40, 0, TAU);
      ctx.strokeStyle = ink[i];
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  if (projector) {
    if (projector.closed) {
      projector = mirror = null;
      $("#window").textContent = "Open projector window ↗";
    } else if (mirror) {
      if (
        mirror.canvas.width !== canvas.width ||
        mirror.canvas.height !== canvas.height
      ) {
        mirror.canvas.width = canvas.width;
        mirror.canvas.height = canvas.height;
      }
      mirror.drawImage(canvas, 0, 0);
    }
  }
  requestAnimationFrame(frame);
}
select(0);
resize();
new ResizeObserver(resize).observe(canvas);
requestAnimationFrame(frame);
