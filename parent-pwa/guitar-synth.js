const $ = (s) => document.querySelector(s);
const keys = ["q", "w", "e", "a", "s", "d"],
  names = ["Black 1", "Black 2", "Black 3", "White 1", "White 2", "White 3"];
let audio,
  master,
  midi,
  output,
  events = [],
  origin = performance.now(),
  voices = new Map(),
  held = new Set(),
  strums = new Set(),
  bend = 0;
let learning = -1, rest = null, axisRest = {};
let bindings = ["B1", "B2", "B3", "B0", "B4", "B5", "A0-", "A0+", "A2+"];
try {
  const a = JSON.parse(localStorage.getItem("guitar-synth-map"));
  if (a?.length === 9) {
    bindings = a;
    if (!localStorage.getItem("guitar-synth-black-order-fix") &&
        bindings[0] === "B3" && bindings[1] === "B1" && bindings[2] === "B2" && bindings[3] === "B0") {
      [bindings[0], bindings[1], bindings[2]] = [bindings[1], bindings[2], bindings[0]];
      localStorage.setItem("guitar-synth-map", JSON.stringify(bindings));
      localStorage.setItem("guitar-synth-black-order-fix", "1");
    }
  }
} catch {}
async function enable() {
  if (!audio) {
    audio = new AudioContext();
    master = audio.createGain();
    master.gain.value = 0.3;
    master.connect(audio.destination);
  }
  try {
    await audio.resume();
    $("#audioState").textContent = "Audio " + audio.state;
    audio.onstatechange = () => $("#audioState").textContent = "Audio " + audio.state;
    $("#start").textContent = audio.state === "running" ? "Audio enabled" : "Enable audio";
  } catch (error) {
    $("#status").textContent = "Audio error · " + error.message;
  }
}
function emit(bytes) {
  const t = performance.now() - origin;
  events.push({ t, bytes });
  if (output)
    try {
      output.send(bytes);
    } catch {}
  $("#log").textContent = events
    .slice(-12)
    .map(
      (e) =>
        Math.round(e.t) +
        " ms  " +
        e.bytes.map((v) => v.toString(16).padStart(2, "0")).join(" "),
    )
    .join("\n");
}
function release(note) {
  const v = voices.get(note);
  if (!v) return;
  const t = audio.currentTime;
  v.gain.gain.cancelScheduledValues(t);
  v.gain.gain.setTargetAtTime(0, t, 0.035);
  v.osc.stop(t + 0.2);
  voices.delete(note);
  emit([0x80, note, 0]);
}
function panic() {
  for (const n of [...voices.keys()]) release(n);
}
// Karplus–Strong string synthesis with a short pick excitation.
const strings = new Map();
function pluckedString(note) {
  if (strings.has(note)) return strings.get(note);
  const rate = audio.sampleRate, frequency = 440 * 2 ** ((note-69)/12);
  const delay = Math.max(2, Math.round(rate/frequency - .5));
  const buffer = audio.createBuffer(1, Math.round(rate*3), rate);
  const out = buffer.getChannelData(0), ring = new Float32Array(delay);
  let seed = note * 7919;
  for (let i=0;i<delay;i++) {
    seed = (seed*16807)%2147483647;
    ring[i] = (seed/2147483647*2-1)*.7;
  }
  for (let i=0;i<out.length;i++) {
    const j=i%delay, sample=ring[j];
    ring[j] = .497*(sample + ring[(j+1)%delay]);
    out[i] = sample;
  }
  strings.set(note,buffer);
  return buffer;
}
const noteNames = ["C","C♯","D","E♭","E","F","F♯","G","A♭","A","B♭","B"];
const noteName = n => noteNames[n%12]+(Math.floor(n/12)-1);
let assignedNotes = [40,45,50,55,59,64];
try {
  const saved = JSON.parse(localStorage.getItem("guitar-synth-notes"));
  if (Array.isArray(saved) && saved.length===6 && saved.every(n=>Number.isInteger(n)&&n>=36&&n<=96)) assignedNotes=saved;
} catch {}
names.forEach((name,i)=>{
  const label=document.createElement("label"), select=document.createElement("select");
  for(let n=36;n<=96;n++) select.add(new Option(noteName(n),String(n)));
  select.value=assignedNotes[i];
  select.onchange=()=>{
    assignedNotes[i]=+select.value;
    localStorage.setItem("guitar-synth-notes",JSON.stringify(assignedNotes));
    $("#scale").value="custom";
  };
  label.append(name+" ",select);$("#noteMapping").append(label);
});
$("#scale").onchange=()=>{
  if ($("#scale").value === "guitar") {
    assignedNotes=[40,45,50,55,59,64];
    document.querySelectorAll("#noteMapping select").forEach((s,i)=>s.value=assignedNotes[i]);
    localStorage.setItem("guitar-synth-notes",JSON.stringify(assignedNotes));
  }
};
let amp;
function guitarAmp() {
  if (amp) return amp.input;
  const input=audio.createBiquadFilter(), drive=audio.createWaveShaper();
  const cabinet=audio.createBiquadFilter(), low=audio.createBiquadFilter();
  input.type="highpass";input.frequency.value=95;
  cabinet.type="lowpass";cabinet.Q.value=.7;
  low.type="peaking";low.frequency.value=1100;low.Q.value=.8;low.gain.value=3;
  function update() {
    const amount=+$("#drive").value/100, curve=new Float32Array(2048);
    const k=amount*70;
    for(let i=0;i<curve.length;i++){
      const x=2*i/(curve.length-1)-1;
      curve[i]=k ? Math.tanh(k*x)/Math.tanh(k) : x;
    }
    drive.curve=curve;drive.oversample="2x";
    cabinet.frequency.value=1200+50*(+$("#tone").value);
  }
  $("#drive").oninput=update;$("#tone").oninput=update;
  update();input.connect(drive);drive.connect(low);low.connect(cabinet);cabinet.connect(master);
  amp={input};return input;
}
function strum(single = null) {
  enable();
  panic();
  const preset = $("#scale").value;
  const scale = preset === "guitar" || preset === "custom" ? null : preset.split(",").map(Number);
  const notes = (single === null ? [...held] : [single]).map(i => scale ? 60 + scale[i] : assignedNotes[i]);
  if (!notes.length) notes.push(scale ? 60 : assignedNotes[0]);
  for (const note of new Set(notes)) {
    const voiceType = $("#voice").value;
    const osc = (voiceType === "plucked" || voiceType === "electric") ? audio.createBufferSource() : audio.createOscillator();
    const gain = audio.createGain(), t = audio.currentTime;
    if (voiceType === "plucked" || voiceType === "electric") osc.buffer = pluckedString(note);
    else {
      osc.type = voiceType;
      osc.frequency.value = 440 * 2 ** ((note - 69) / 12);
    }
    osc.detune.value = bend * 200;
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.exponentialRampToValueAtTime(0.22 / notes.length, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.055 / notes.length, t + 0.3);
    osc.connect(gain);
    gain.connect(voiceType === "electric" ? guitarAmp() : master);
    osc.start();
    const voice = { osc, gain };
    voices.set(note, voice);
    emit([0x90, note, 100]);
    setTimeout(() => {
      if (voices.get(note) === voice) release(note);
    }, 1400);
  }
}
function setBend(v) {
  v = Math.max(0, Math.min(1, v));
  if (Math.abs(v - bend) < 0.015) return;
  bend = v;
  $("#bend").value = v * 100;
  for (const { osc } of voices.values())
    osc.detune.setTargetAtTime(v * 200, audio.currentTime, 0.015);
  const n = Math.round(8192 + v * 8191);
  emit([0xe0, n & 127, (n >> 7) & 127]);
}
function playFret(i) { strum(i); }
const sources = new Map();
function fret(i, on, source = "manual") {
  const key = source + ":" + i;
  if (on) sources.set(key, i); else sources.delete(key);
  const active = Array.from(sources.values()).includes(i);
  const wasHeld = held.has(i);
  if (active) held.add(i); else held.delete(i);
  if (active && !wasHeld && $("#autoPlay").checked) {
    if (audio?.state === "running") playFret(i);
    else $("#audioState").textContent = "Click Enable audio to hear frets";
  }
  document.querySelectorAll("#frets button")[i].classList.toggle("active", active);
}
names.forEach((n, i) => {
  const b = document.createElement("button");
  b.textContent = n + " · " + keys[i].toUpperCase();
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId);
    fret(i, true, "pointer");
  };
  b.onlostpointercapture = () => fret(i, false, "pointer");
  $("#frets").append(b);
});
$("#start").onclick = enable;
$("#testSound").onclick = async () => {
  await enable();
  if (audio.state !== "running") {
    $("#status").textContent = "Audio is " + audio.state;
    return;
  }
  const osc = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime;
  osc.frequency.value = 440;
  gain.gain.setValueAtTime(.001,t);
  gain.gain.exponentialRampToValueAtTime(.3,t+.02);
  gain.gain.exponentialRampToValueAtTime(.001,t+.6);
  osc.connect(gain); gain.connect(master); osc.start(t); osc.stop(t+.65);
};
$("#panic").onclick = panic;
$("#up").onclick = $("#down").onclick = () => strum();
$("#bend").oninput = (e) => setBend(+e.target.value / 100);
$("#volume").oninput = () => {
  if (master) master.gain.value = +$("#volume").value / 100;
};
window.addEventListener("keydown", (e) => {
  if (e.target.matches("input,select") || e.repeat || e.ctrlKey || e.metaKey)
    return;
  const i = keys.indexOf(e.key.toLowerCase());
  if (i >= 0) {
    e.preventDefault();
    fret(i, true, "keyboard");
  }
  if (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === " ") {
    e.preventDefault();
    strum();
  }
});
window.addEventListener("keyup", (e) => {
  const i = keys.indexOf(e.key.toLowerCase());
  if (i >= 0) fret(i, false, "keyboard");
});
window.addEventListener("blur", () => {
  for (let i = 0; i < 6; i++) for (const source of ["keyboard","pointer","gamepad"]) fret(i, false, source);
  panic();
  strums.clear();
});
const actionNames = [...names, "Strum up", "Strum down", "Whammy"];
actionNames.forEach((n, i) => {
  const label = document.createElement("label"),
    input = document.createElement("input");
  input.value = bindings[i];
  input.size = 3;
  const learn = document.createElement("button");
  learn.textContent = "Learn";
  learn.onclick = () => {
    learning = i; rest = null;
    $("#learnStatus").textContent = "Move " + n + " from rest, then release.";
  };
  input.setAttribute("aria-label", n + " mapping");
  input.onchange = () => {
    if (/^(B\d+|A\d+[+-])$/.test(input.value)) {
      bindings[i] = input.value;
      localStorage.setItem("guitar-synth-map", JSON.stringify(bindings));
    } else input.value = bindings[i];
  };
  label.append(n, input, learn);
  $("#mapping").append(label);
});
const learnStatus = document.createElement("p");
learnStatus.id = "learnStatus";
learnStatus.setAttribute("role","status");
$("#mapping").before(learnStatus);
function saveBindings() {
  localStorage.setItem("guitar-synth-map", JSON.stringify(bindings));
  localStorage.setItem("guitar-synth-rest", JSON.stringify(axisRest));
}
try { axisRest = JSON.parse(localStorage.getItem("guitar-synth-rest")) || {}; } catch {}
let device = null;
function poll() {
  const pads = Array.from(navigator.getGamepads?.() || []).filter(Boolean);
  const p =
    pads.find((p) => p.id === device) ||
    pads.find((p) => /GHL Gazell Lab/i.test(p.id)) ||
    pads[0];
  if (p?.id !== device) {
    if (device) {
      for (let i = 0; i < 6; i++) fret(i, false, "gamepad");
      panic();
      strums.clear();
      setBend(0);
    }
    device = p?.id || null;
    $("#status").textContent = device
      ? "Connected · " + device
      : "Keyboard ready. Connect the receiver and press a fret.";
  }
  if (p) {
    if (learning >= 0) {
      const current = {};
      p.buttons.forEach((b,i) => current["B"+i] = b.value);
      p.axes.forEach((v,i) => current["A"+i] = v);
      if (!rest) rest = current;
      else {
        const hit = Object.keys(current).find(k => Math.abs(current[k]-rest[k]) > .65);
        if (hit) {
          const direction = current[hit] > rest[hit] ? "+" : "-";
          const binding = hit[0] === "B" ? hit : hit + direction;
          bindings[learning] = binding;
          if (hit[0] === "A") axisRest[learning] = rest[hit];
          else delete axisRest[learning];
          $("#mapping").querySelectorAll("input")[learning].value = binding;
          saveBindings();
          $("#learnStatus").textContent = actionNames[learning] + " → " + binding;
          learning = -1; rest = null;
        }
      }
    }
    const value = (k, index) =>
      k[0] === "B"
        ? p.buttons[+k.slice(1)]?.value || 0
        : (() => {
            const raw = p.axes[parseInt(k.slice(1))] || 0;
            const sign = k.endsWith("-") ? -1 : 1;
            const neutral = axisRest[index] ?? (index === 8 ? -1 : 0);
            return Math.max(0, Math.min(1, (raw-neutral)*sign / (sign > 0 ? 1-neutral || 1 : 1+neutral || 1)));
          })();
    for (let i = 0; i < 6; i++) fret(i, value(bindings[i], i) > 0.6, "gamepad");
    for (let i = 6; i < 8; i++) {
      const on = value(bindings[i], i) > 0.6;
      if (on && !strums.has(i)) {
        strums.add(i);
        strum();
      } else if (!on) strums.delete(i);
    }
    setBend(value(bindings[8], 8));
    const active = names.filter((_,i) => value(bindings[i],i) > .6);
    $("#monitor").textContent = "Frets: " + (active.join(", ") || "none") +
      " · Strum: " + (strums.has(6) ? "up" : strums.has(7) ? "down" : "idle") +
      " · Whammy: " + Math.round(bend*100) + "%";
  }
  requestAnimationFrame(poll);
}
requestAnimationFrame(poll);
$("#enableMidi").onclick = async () => {
  try {
    if (!navigator.requestMIDIAccess)
      throw Error("Web MIDI unavailable in this browser");
    midi = await navigator.requestMIDIAccess();
    const refresh = () => {
      $("#midi").replaceChildren(
        new Option("Local synthesizer", ""),
        ...Array.from(midi.outputs.values(), (o) => new Option(o.name, o.id)),
      );
    };
    refresh();
    midi.onstatechange = refresh;
  } catch (e) {
    $("#status").textContent = e.message;
  }
};
$("#midi").onchange = () => {
  panic();
  output = midi?.outputs.get($("#midi").value);
};
function vlq(n) {
  let a = [n & 127];
  while ((n >>= 7)) a.unshift((n & 127) | 128);
  return a;
}
function midiFile(events) {
  const track = [0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20];
  let prev = 0;
  for (const e of events) {
    const tick = Math.round(e.t * 0.96);
    track.push(...vlq(Math.max(0, tick - prev)), ...e.bytes);
    prev = tick;
  }
  track.push(0, 0xff, 0x2f, 0);
  const u32 = (n) => [
    (n >>> 24) & 255,
    (n >>> 16) & 255,
    (n >>> 8) & 255,
    n & 255,
  ];
  return new Uint8Array([
    77,
    84,
    104,
    100,
    0,
    0,
    0,
    6,
    0,
    0,
    0,
    1,
    1,
    224,
    77,
    84,
    114,
    107,
    ...u32(track.length),
    ...track,
  ]);
}
$("#export").onclick = () => {
  panic();
  const url = URL.createObjectURL(
      new Blob([midiFile(events)], { type: "audio/midi" }),
    ),
    a = document.createElement("a");
  a.href = url;
  a.download = "astrarium-guitar.mid";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
