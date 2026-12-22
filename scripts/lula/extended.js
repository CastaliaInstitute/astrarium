import {fabric} from '/cloth.js'
import * as T from "/vendor/three.module.js";
import { createNautilus, hullLengthScale } from "/models/aluminum-saucer.js";
import {cenote} from "/cenote.js";
export async function extend({
  day,
  world,
  cast,
  lula,
  wings,
  stage,
  r,
  c,
  ground,
  site,
  sun,
  mouths,
  halo,
  shots,
}) {
  const { sin, cos, PI, abs } = Math,
    S = T.MathUtils.smoothstep;
  const group = (p, x = 0, y = 0, z = 0) => {
    let g = new T.Group();
    p.add(g);
    g.position.set(x, y, z);
    return g;
  };
  const box = new T.BoxGeometry(),
    orb = new T.SphereGeometry(1, 32, 18);
  const mat = (color, options = {}) =>
    new T.MeshStandardMaterial({ color, ...options });
  const flat = (color) =>
    new T.MeshBasicMaterial({ color, side: T.DoubleSide });
  const mesh = (p, g, m, x, y, z, w, h, d) => {
    let o = new T.Mesh(g, m);
    p.add(o);
    o.position.set(x, y, z);
    o.scale.set(w, h, d);
    return o;
  };
  const E = (p, m, ...args) => mesh(p, orb, m, ...args),
    B = (p, m, ...args) => mesh(p, box, m, ...args);
  const ring = (p, m, x, y, z, a, w) =>
    mesh(p, new T.TorusGeometry(a, w, 10, 60), m, x, y, z, 1, 1, 1);
  const brass = mat(0xefad39, { metalness: 0.4, roughness: 0.39 }),
    navy = mat(0x104458),
    cream = mat(0xffdb94),
    jade = mat(0x147870),
    stone = mat(0xb78e65),
    pink = mat(0xee6746);
  const set = group(day),
    rig = group(set),
    sky = group(set),
    pool = group(set),
    court = group(set),
    porch = group(set),
    cavern = group(set);
  const boat = createNautilus();
  boat.setPaint("nautilus");
  boat.updateLandingGear(true);
  boat.boarding.setDeployed(false);
  boat.ship.rotation.y = PI - 0.25;
  boat.ship.scale.x = hullLengthScale;
  const bounds = new T.Box3().setFromObject(boat.ship),
    span = bounds.getSize(new T.Vector3()).x;
  boat.ship.position.sub(bounds.getCenter(new T.Vector3()));
  const vessel = group(set);
  vessel.add(boat.ship);
  vessel.userData.beat=8;
  for(const engine of boat.engines)engine.userData.beat=9;
  const clouds = [];
  B(sky, navy, 0, -0.15, 0, 11, 0.3, 7);
  B(sky, brass, 0, 0.24, -1.2, 10, 0.12, 0.24);
  for (let k of [-1, 1]) {
    B(sky, navy, 2.26 * k, 1.64, -1.2, 0.24, 4, 0.3).rotation.z = k * 0.14;
    for (let i = 0; i < 9; i++)
      E(
        sky,
        brass,
        k * (2.04 + 0.04 * i),
        0.32 + 0.28 * i,
        -1,
        0.045,
        0.045,
        0.045,
      );
  }
  for (let i = 0; i < 9; i++) {
    const g = group(sky);
    clouds.push(g);
    for (let j = -2; j <= 2; j++)
      E(
        g,
        flat(i < 2 ? 0xfff9eb : 0xc7eaff),
        0.35 * j,
        0.12 * cos(j * 1.6),
        0,
        0.46,
        0.41 - 0.07 * abs(j),
        0.38,
      );
  }
  const waterSurface=await cenote(pool);
  const leaf = E(pool, mat(0xe68e16), 0, 0, 0, 0.14, 0.038, 0.077);
  const twin = lula.clone(true),
    links = [];
  function link(a, b) {
    links.push([a, b]);
    a.children.forEach((v, i) => link(v, b.children[i]));
  }
  link(lula, twin);
  pool.add(twin);
  twin.traverse(o=>{
    if (!o.isMesh || !o.material.map) return;
    o.material=o.material.clone();
    o.material.transparent=true;o.material.opacity=.63;o.material.depthWrite=false;
    o.material.color.setHex(0x9fdbce);
  });
  const tile = mat(0xdab989);
  B(court, tile, 0, -0.11, 0, 20, 0.22, 24);
  for (let j = 0; j < 9; j++)
    for (let i = -7; i <= 7; i++)
      B(
        court,
        mat([0x987359, 0x9f7b58, 0xb79a73][(i + j + 9) % 3]),
        i * 0.86 + (j % 2) * 0.43,
        0.21 + 0.42 * j,
        -3.2,
        0.85,
        0.412,
        0.5,
      );
  B(court, jade, 0, 1.42, -2.89, 13, 0.12, 0.08);
  ring(court, brass, 0, 2.14, -2.75, 0.49, 0.092);
  for (let s of [-1, 1]) B(court, cream, s * 1.71, 0.004, 0, 0.029, 0.008, 7);
  const steps = group(porch, 0, 0, -0.97);
  for (let j = 0; j < 3; j++) {
    B(steps, stone, 0, 0.13 + j * 0.26, -j * 0.38, 1.65, 0.26, 0.46);
    B(steps, brass, 0, 0.255 + j * 0.26, 0.19 - j * 0.38, 1.65, 0.03, 0.04);
  }
  // Live score targets, inherited by all meshes in each articulated object.
  clouds.forEach(g=>g.userData.beat=1);
  steps.children.forEach((g,k)=>g.userData.beat=3+Math.floor(k/2));
  const floor = mat(0x484256);
  B(cavern, floor, 0, -0.13, 0, 9, 0.26, 10);
  for (let k of [-1, 1])
    for (let i = 0; i < 9; i++) {
      B(
        cavern,
        mat(i % 2 ? 0x455667 : 0x556776),
        k * (1.93 - 0.2 * Math.max(i - 5, 0)),
        0.21 + i * 0.42,
        -2,
        1,
        0.39,
        1,
      );
      if (i % 2 === 0)
        B(
          cavern,
          flat(0xfbc957),
          k * 1.96,
          0.24 + i * 0.42,
          -1.48,
          0.53,
          0.032,
          0.05,
        );
    }
  B(cavern, floor, 0, 3.46, -2, 6, 0.6, 1);
  const archLight = new T.PointLight(0x49dcfa, 18, 8);
  archLight.position.set(0, 1, -2);
  cavern.add(archLight);
  const screen = group(cavern, 0, 0, -0.87),
    silk = mat(0xffce69, { emissive: 0xff9637, emissiveIntensity: 0.21 });
  B(screen, silk, 0, 1.64, 0, 5.5, 3.25, 0.065);
  for (let y of [0.15, 3.1]) {
    B(screen, brass, 0, y, 0.05, 5.7, 0.083, 0.07);
    for (let j = -9; j <= 9; j++)
      B(
        screen,
        navy,
        j * 0.28,
        y + (y < 1 ? 0.13 : -0.13),
        0.05,
        0.087,
        0.087,
        0.02,
      ).rotation.z = PI / 4;
  }
  const dark = flat(0x46203b),
    shade = lula.clone(true);
  link(lula, shade);
  shade.traverse((o) => {
    if (o.isMesh) o.material = window.paperShadow(o, dark);
    if (o.isLight || o.isSprite) o.visible = false;
  });
  screen.add(shade);
  shade.userData.beat=6;
  lula.userData.beat=7;
  const projection = E(cavern, flat(0xffde7d), 0, 1.77, -1, 0.9, 0.9, 0.02);
  const eclipse = E(cavern, dark, 0, 1.7, -0.94, 0.42, 0.42, 0.01);
  const flashlight = halo(cast[1].head, 0xffef84, 0.58, 0.9);
  flashlight.position.y = 0.42;
  const ball = group(set);
  ball.userData.beat=2;
  E(ball, mat(0xe72c1e), 0, 0, 0, 0.196, 0.196, 0.196);
  ring(ball, cream, 0, 0, 0, 0.195, 0.014);
  ring(ball, brass, 0, 0, 0, 0.195, 0.011).rotation.y = PI / 2;
  const ballShadow = E(
    set,
    mat(0x31182c, { transparent: true, opacity: 0.46 }),
    0,
    0.012,
    0,
    0.21,
    0.008,
    0.14,
  );
  // Project actual articulated meshes onto a sunlit patch of grass.
  const carpet = group(set),
    sunPatch = mat(0xb4cf69);
  E(carpet, sunPatch, 0, -0.42, 0.8, 4.8, 0.457, 4.5);
  const flatShadow = flat(0x465449),
    puppetParts = [];
  for (const { root } of cast)
    root.traverse((child) => {
      if (!child.isMesh || !child.visible) return;
      const copy = new T.Mesh(
        child.geometry,
        window.paperShadow(child, flatShadow),
      );
      copy.matrixAutoUpdate = false;
      copy.frustumCulled = false;
      carpet.add(copy);
      puppetParts.push([child, copy]);
    });
  // The promise needs a visible problem. Cast Lula's own moving paper wings
  // on the same grass as the children, then let her fold them in.
  const wingShadows=[]
  lula.traverseVisible(part=>{
    if(part.name!=="Paper silhouette")return
    const copy=new T.Mesh(part.geometry,window.paperShadow(part,flatShadow))
    copy.matrixAutoUpdate=false
    carpet.add(copy)
    wingShadows.push([part,copy])
  })
  const proj = new T.Matrix4().set(
    1,
    0.52,
    0,
    0,
    0,
    0.001,
    0,
    0.051,
    0,
    1.03,
    1,
    0,
    0,
    0,
    0,
    1,
  );
  const pads = Array.from({length:3},(_,i)=>{
    const dock=group(set,i-1,.15,.19)
    const disk=(radius,height,y,m)=>mesh(dock,new T.CylinderGeometry(radius,radius,height,48),m,0,y,0,1,1,1)
    disk(.32,.195,.02,navy);disk(.336,.024,-.082,brass);disk(.337,.032,.104,brass)
    const skin=disk(.307,.016,.128,flat(0x51d3c3))
    for(const sign of [-1,1])E(dock,flat(0xffcf67),sign*.102,.142,0,.062,.012,.062)
    const lights=[-1,1].map(sign=>E(dock,flat(0x634f48),.084*sign,.013,.314,.044,.043,.018))
    const splash=ring(dock,flat(0xffdd75),0,.14,0,.34,.014);splash.rotation.x=-Math.PI/2
    return {dock,skin,lights,splash}
  })
  const base = new T.Vector3(),
    target = new T.Vector3(),
    tmp = new T.Vector3();
  const get = (g, x, y, z) => g.localToWorld(new T.Vector3(x, y, z));
  // Layered cut-paper scenery. Use the same punched petal on the cloth and courtyard.
  const {textile,bloom,gauze}=fabric()
  mesh(screen, new T.PlaneGeometry(5.5, 3.22), gauze, 0, 1.64, 0.04, 1, 1, 1);
  const garden = textile((g) => {
    const bg = g.createLinearGradient(0, 0, 0, 640);
    bg.addColorStop(0, "#fee6a0");
    bg.addColorStop(0.5, "#8fc99d");
    bg.addColorStop(1, "#11423c");
    g.fillStyle = bg;
    g.fillRect(0, 0, 1024, 640);
    for (let k = 0; k < 5; k++)
      for (let j = -2; j < 29; j++) {
        const x = j * 44 + 24 * sin(j * 17 + k),
          y = 124 + 114 * k + 60 * cos(j * 4 + k);
        g.fillStyle = ["#618f70", "#3c8065", "#266755", "#134d48", "#133939"][
          k
        ];
        g.fillRect(x, y, 11, 660 - y);
        for (let a = 0; a < 11; a++) {
          g.save();
          g.translate(x, y);
          g.rotate(a * 0.61);
          g.beginPath();
          g.moveTo(0, 0);
          g.quadraticCurveTo(-30, -39, 0, -104);
          g.quadraticCurveTo(20, -35, 0, 0);
          g.fill();
          g.restore();
        }
        if (j % 3 === 0) bloom(g, x, y, 14, k % 2 ? "#f0b049" : "#eb794e");
      }
  });

  const decor = textile((g) => {
    g.fillStyle = "#234c49";
    g.fillRect(0, 0, 1024, 640);
    for (let y = 0; y < 700; y += 100)
      for (let x = 0; x < 1100; x += 100) {
        g.save();
        g.translate(x, y);
        g.rotate(PI / 4);
        g.strokeStyle = "#dfac6b";
        g.lineWidth = 6;
        g.strokeRect(-34, -34, 68, 68);
        g.restore();
        bloom(g, x, y, 29, "#dd6b3e");
      }
  });
  for (const side of [-1, 1]) {
    mesh(
      court,
      new T.PlaneGeometry(0.59, 4),
      decor,
      side * 3.36,
      1.9,
      -2.74,
      1,
      1,
      1,
    );
    for (let j = 0; j < 7; j++)
      B(
        cavern,
        brass,
        side * 2.36,
        j * 0.44,
        -1.38,
        0.128,
        0.128,
        0.023,
      ).rotation.z = PI / 4;
  }
  const headdress = group(cavern);
  const folded = B(headdress, brass, 0, 0, 0, 1.3, 0.28, 0.22);
  mesh(headdress, new T.PlaneGeometry(1.27, 0.23), gauze, 0, 0, 0.122, 1, 1, 1);
  for (const x of [-0.71, 0.71]) E(headdress, pink, x, 0, 0, 0.096, 0.17, 0.14);
  const sparkle = flat(0xffdb68),
    stars = Array.from({ length: 32 }, (_, i) => {
      const star = group(set);
      B(star, sparkle, 0, 0, 0, 0.033, 0.126, 0.01);
      B(star, sparkle, 0, 0, 0, 0.105, 0.028, 0.01);
      return star;
    });
  const fingers = group(cavern, 0, 1.76, -0.89);
  for (const s of [-1, 1]) {
    E(fingers, dark, 0.18 * s, 0, 0, 0.23, 0.145, 0.013);
    for (let j = 0; j < 5; j++)
      E(
        fingers,
        dark,
        s * (0.38 + 0.022 * j),
        0.18 - 0.08 * j,
        0,
        0.233 - 0.018 * j,
        0.052,
        0.011,
      ).rotation.z = s * (0.86 - j * 0.34);
  }
  const waves = Array.from({ length: 4 }, () =>
    ring(cavern, flat(0xffcf75), 0, 1.92, -1.08, 1, 0.022),
  );
  return (idx, frame) => {
    const shot = shots[idx],
      { move: m, place: P, cue } = shot,
      // Hold the exact mid-flap pose for the silent bars, camera included.
      real = m==="freeze" && frame>=264 && frame<318 ? 11 : frame / 24,
      start = shot.cueAt,
      answer = shot.answer,
      t =
        real < start
          ? (real * 4) / start
          : real < answer
            ? 4 + ((real - start) * 4.46) / (answer - start)
            : 8.46 + ((real - answer) * 3.54) / (shot.seconds - answer),
      w = idx * 12 + t;
    const yes = (...a) => a.includes(m),
      ramp = (a, b) => S(t, a, b),
      hold = (a, b) => ramp(a, a + 0.53) * (1 - ramp(b - 0.51, b)),
      act = hold(3.32, 8.28);
    const q = ramp(3.4, 7.9),
      phase = ((real - start) * PI) / 0.455,
      beat = sin(phase),
      flutter = sin(w * 27);
    const home = P === "Home" || P === "Yard",
      air = P === "Sky",
      water = P === "Pool",
      plaza = P === "Plaza",
      courtOn = P === "Court",
      night = ["Passage", "Cave", "Screen"].includes(P),
      dance = P === "Screen";
    ground.group.visible = home;
    site.visible = plaza;
    sky.visible = air;
    pool.visible = water;
    porch.visible = plaza;
    court.visible = courtOn;
    cavern.visible = night;
    set.position.set(0, 0, 0);
    set.rotation.y = 0;
    if (home) {
      set.position.set(0, ground.ground(0, 17), 17);
      set.rotation.y = PI / 2;
    }
    if (plaza) {
      set.position.set(-32, 0.05, 78);
      set.rotation.y = -0.39;
    }
    day.background.set(
      night ? 0x17213d : air ? 0x72c0fa : home ? 0xfff3cc : 0xb0e7ff,
    );
    day.fog.color.copy(day.background);
    day.fog.density = plaza ? 0.004 : 0.013;
    sun.intensity = night ? 0.68 : 2.1;
    rig.add(stage);
    stage.position.set(0, 0.025, 0);
    stage.rotation.set(0, 0, 0);
    const guess = yes("guess"),
      guessIndex = { aleia: 2, mimo: 1, finn: 0, lula: 3 }[cue],
      quiet = (yes("still", "listen") && t > 7.6) || (m==="freeze" && real>=13.25);
    const speaker = "pmb".indexOf((t < 7.9 ? shot.first : shot.last)[0]);
    const shadowplay = (home && idx < 6) || (shot.at === 208 && m === "look");
    const drape =
      dance ||
      yes("rollout", "stretch", "spread", "lift", "place") ||
      (shot.title === "Unpacking the theatre" && m === "fly");
    screen.visible = drape;
    screen.scale.set(
      m === "rollout"
        ? 0.16 + 0.32 * q
        : m === "stretch"
          ? 0.48 + 0.23 * q
          : m === "spread"
            ? 0.71 + 0.29 * q
            : 1,
      1,
      1,
    );
    screen.position.y =
      m === "lift"
        ? -0.65 * (1 - q)
        : yes("stretch", "spread", "rollout")
          ? -0.65
          : 0;
    flashlight.visible =
      (dance ||
        yes("torch", "block", "away", "place") ||
        shot.title === "What makes a shadow") &&
      (!yes("torch") || t > 3.5);
    projection.visible =
      shot.title === "What makes a shadow" &&
      m !== "ship" &&
      flashlight.visible;
    eclipse.visible = projection.visible && yes("block", "away");
    eclipse.position.x = m === "block" ? -1.8 * (1 - q) : 1.8 * q;
    vessel.visible = P === "Yard" || yes("rollout");
    headdress.visible = m === "rollout";
    headdress.position.set(0, 1.71 - 0.64 * q, -0.23);
    headdress.scale.x = 1 + 0.8 * q;
    fingers.visible = idx === 69;
    fingers.rotation.z = 0.38 * beat;
    fingers.scale.setScalar(0.5 + 0.56 * act);
    waves.forEach((o, k) => {
      o.visible = m === "echo" && real > start && real < start + 4.33;
      const dist = (real - start - k * 0.18) / 3.65;
      o.scale.setScalar(Math.max(0.01, 1.28 * sin(PI * Math.min(1, dist))));
      o.position.y = 1.8 + 0.15 * k;
    });
    const glimmer = yes("orbit", "fly", "clear", "big", "thank", "seek", "bow");
    stars.forEach((o, k) => {
      const u = (k / 32 + w * 0.19) % 1;
      o.visible = glimmer && act > 0.01;
      o.position.set(
        (u - 0.5) * 4.6,
        1.94 + 0.41 * sin(u * PI * 3 + w * 0.91) + 0.21 * sin(k * 17),
        -0.38,
      );
      o.scale.setScalar(act * (0.45 + 0.33 * sin(u * 9 + k * 1.61)));
      o.rotation.z = u * PI;
    });
    vessel.scale.setScalar((P === "Yard" ? 3.6 : 1.55) / span);
    const hits=shot.hits||[], first=real-hits[0],second=real-hits[1]
    const response=hits.length?S(first,0,.35)+S(second,0,.35):0
    const launch=hits.length?S(second,.16,1.19):0
    const altitude=[0,.035*response,.17*response+.15*launch,.49*(1-q),.28*response+.15*launch,.71+1.95*launch][idx-12]||0
    vessel.position.set(0,P==="Yard"?1.72+altitude+.039*sin(w*2):2.29+q*1.64,-1.14)
    vessel.rotation.z=m==="sleep"?.09*cos(t*2):.035*sin(w*2)+.11*sin(real*9)*response*(1-launch)
    pads.forEach(({dock,skin,lights,splash},j)=>{
     dock.visible=P==='Yard'&&(idx!==12||real>4.7)
     if(!dock.visible)return
     const showing=idx!==13||j===0
     const elapsed=hits.length&&showing?(second>=0?second:first):-2
     dock.scale.setScalar((idx===12?S(real,4.7,5.5):1)*(idx===17?1-S(real,7,9):1))
     dock.rotation.x=.32;dock.position.set(j-1,.182,.21)
     const strike=elapsed>=0?Math.exp(-elapsed*6):0
     skin.position.y=.128-.039*strike
     skin.material.color.setHex(strike>.18?0xffda62:0x51d3c3)
     lights.forEach((o,k)=>o.material.color.setHex(showing&&hits.length&&real>=hits[k]?0xffed89:0x455c6a))
     splash.visible=elapsed>=0&&elapsed<.43;splash.scale.setScalar(1+Math.max(0,elapsed)*1.17)
    })
    clouds.forEach((g, i) => {
      const special = i < 2;
      g.position.set(
        special
          ? (i ? 1 : -1) * (1.23 + 0.16 * sin(w * 0.8))
          : ((i * 3 + w * 0.21) % 14) - 7,
        special
          ? 1.84 +
              0.12 * sin(i + t) +
              (m === "raise" ? q * 0.73 : m === "sink" ? 0.73 * (1 - q) : 0)
          : 0.19 + (i % 4) * 0.61,
        special ? -1.76 : -3 - i * 0.2,
      );
      g.scale.setScalar(
        special
          ? 0.65 +
              (yes("fog") ? q : yes("clear") ? 1 - q : yes("guess") ? 1 : 0)
          : 0.79,
      );
    });
    steps.visible = yes("steps", "one", "three", "lower");
    steps.children.forEach((piece, k) => {
      const level = Math.floor(k / 2);
      const v =
        m === "steps"
          ? ramp(3 + level * 1.16, 3.6 + level * 1.16)
          : m === "one"
            ? level === 0
              ? 1
              : level === 1
                ? ramp(7.6, 8.5)
                : 0
            : m === "three"
              ? level === 2
                ? ramp(0.35, 1)
                : 1
              : 1 - ramp(3 + (2 - level) * 1.25, 4 + (2 - level) * 1.25);
      piece.visible = v > 0.01;
      piece.scale.x = 1.65 * v;
    });
    const ballOn =
      cue === "ball" ||
      yes("float", "toss", "pass", "back", "block", "away") ||
      (courtOn && !yes("lower", "march", "orbit"));
    ball.visible = ballShadow.visible = ballOn;
    const arc = (((real - start) % 1.48) + 1.48) % 1.48;
    const height =
      yes("bounce") && real > start - 1.48 && real < start + 2.96
        ? (4 * arc * (1.48 - arc)) / 2.1904
        : yes("float", "toss")
          ? sin(q * PI) * 1.41
          : 0;
    ball.position.set(
      yes("roll", "back", "block", "away")
        ? 1.29 * (2 * q - 1) * (m === "back" ? -1 : 1)
        : m === "pass"
          ? 1.28 * sin(q * PI * 2)
          : 0,
      0.207 + height + (night ? 1.14 : 0),
      0.65,
    );
    ball.rotation.z = -ball.position.x * 4 - t * 0.38;
    ballShadow.position.x = ball.position.x;
    ballShadow.position.z = 0.65;
    ballShadow.material.opacity = 0.6 - 0.22 * height;
    leaf.visible = water && m === "leaf";
    leaf.position.set(0.26 * sin(t * 3), 0.025 + 2.37 * (1 - ramp(1.8, 6)), 1);
    let lx = 0.49 * sin(w * 1.47),
      ly = 1.69 + 0.093 * cos(w * 2),
      lz = 0.1;
    if (water) {
      lx = 1.15 * sin(w * 0.91);
      ly = 1.05 + 0.2 * cos(w * 1.7);
      lz = 1.35;
    }
    if (yes("orbit", "circle")) {
      lx = 1.08 * cos(q * 2 * PI);
      ly = (water ? 0.78 : 1.37) + 0.48 * sin(q * 2 * PI);
    }
    if (idx===4) {lx=.66+.38*q;ly=1.52-.68*q;lz=.45}
    else if (yes("hide", "seek")) lx = 3.8 * (m === "hide" ? q : 1 - q);
    if (m === "lean") lx = -1.36 * q;
    if (dance) {
      lx = 0.53 + 0.32 * sin(w * 1.6);
      lz = 0;
      ly = 1.84 + 0.078 * cos(w * 2);
      lz = m === "grow" ? 0.49 * q - 0.5 : m === "shrink" ? -0.5 * q : -0.27;
    }
    if (yes("block", "away", "raise", "torch") && night) {
      lx = 1.42;
      ly = 1.83;
    }
    if (quiet) {
      lx = 0;
      ly = water ? 0.8 : 1.76;
    }
    lula.visible =
      !yes("sleep", "solo", "guess") || (guess && cue === "lula" && t >= 7.98);
    lula.position.set(lx, ly, lz);
    lula.scale.setScalar((1.08 + 0.25 * act * (cue === "lula"))*(shadowplay?.57:1));
    lula.rotation.z = 0.17 * sin(w * 3);
    wings.forEach(
      (o, k) =>
        (o.rotation.z =
          (k < 2 ? -1 : 1) *
          (idx===4 ? .36*flutter*(1-q)+.15*q : quiet ? 0.11 : dance ? 0.51 * beat : 0.46 * flutter)),
    );
    twin.visible = water && idx >= 35;
    twin.position.set(lx, 0.055, 1.6);
    twin.scale.set(1.36, -1.6, 1);
    twin.rotation.x = PI / 2 + (m === "ripple" ? 0.32 * beat : 0);
    for (const [a, b] of links) b.quaternion.copy(a.quaternion);
    twin.rotation.x = PI / 2 + (m === "ripple" ? 0.32 * beat : 0);
    shade.visible = dance;
    shade.position.set(
      -1 + 0.32 * sin(w * 1.6),
      2.21 + 0.12 * cos(w * 2),
      0.11,
    );
    let scale =
      m === "grow"
        ? 1 + 1.75 * q
        : m === "shrink"
          ? 2.75 - 1.75 * q
          : m === "tiny"
            ? 1
            : 2.23;
    shade.scale.set(scale, scale, 0.07);
    if (m === "freeze" && real > start + 7.93) {
      for (const wing of wings) wing.rotation.z = 0;
    }
    const by = guess && t > 7.99 ? guessIndex : speaker;
    cast.forEach(
      ({ root, shadow, body, head, arms, elbows, eyes, legs, knees }, j) => {
        let x = j - 1,
          v = shot.faces[frame][j],
          sign = j === 0 ? 1 : -1;
        const lead = by === j,
          gesture = lead ? 1 : 0.3,
          freeze = quiet ? 0 : 1;
        const wing =
          m === "freeze" && real >= start + 7.93
            ? 0
            : yes(
                  "wings",
                  "big",
                  "tiny",
                  "open",
                  "freeze",
                  "sway",
                  "solo",
                  "thank",
                )
              ? act
              : 0;
        const wide = yes("big", "open") ? 1.08 : yes("tiny") ? 0.19 : 0.59;
        const walk = yes("steps", "march", "feet") ? act : 0;
        const bow =
          m === "bow"
            ? hold(6, 9)
            : guess && guessIndex === j
              ? hold(8, 10)
              : 0;
        const sway =
          act *
          (m === "lean"
            ? -0.29
            : m === "sway"
              ? 0.34 * sin(PI * q)
              : m === "circle"
                ? 0.11 * beat
                : 0);
        root.position.set(
          (steps.visible && j === 1 ? -0.5 : x) *
            (steps.visible ? 1.58 : ballOn ? 1.23 : 1.04) +
            0.23 * sway,
          0.014 +
            0.022 * freeze * sin(w * 2.3 + j) +
            walk * 0.064 * abs(beat) +
            wing * 0.048 * abs(beat),
          j === 1 ? -0.13 : 0,
        );
        root.scale.setScalar([1.12, 0.87, 0.95][j]);
        shadow.position.set(root.position.x, 0.012, root.position.z);
        shadow.scale.set(0.34, 0.006, 0.21);
        root.rotation.y = -x * (ballOn ? 0.72 : 0.23);
        body.rotation.z = sway + 0.027 * freeze * cos(w * 3 + j);
        body.rotation.x = 0.72 * bow + (m === "thank" ? 0.56 * act : 0);
        head.rotation.y = lead
          ? -0.16 * sin(2 * t)
          : 0.33 * Math.sign(by - j) + 0.11 * freeze * sin(w * 2 + j);
        head.rotation.x =
          0.12 * v +
          0.08 * freeze * cos(t * 2 + j) +
          (m === "nod" ? 0.28 * act * beat : 0) +
          (ballOn ? 0.24 - 0.32 * height : 0) -
          (m === "look" ? 0.33 : 0);
        head.rotation.z = gesture * 0.09 * sin(t * 2) + 0.12 * sway;
        mouths[j].scale.y =
          0.004 +
          0.043 * v +
          (m === "solo" && lead ? 0.028 * act * abs(beat) : 0);
        for (let k = 0; k < 2; k++) {
          const d = k ? 1 : -1;
          eyes[k].scale.y =
            0.048 *
            (1 - 0.94 * Math.pow(Math.max(0, cos(1.72 * w + j * 2)), 160));
          arms[k].rotation.z =
            d *
            (0.25 +
              v * 0.46 +
              gesture * 0.17 * freeze * sin(t * 3) +
              wing * (m === "solo" && k === 0 ? 0 : 1.13 + wide * beat) +
              (yes(
                "raise",
                "lift",
                "three",
                "one",
                "steps",
                "circle",
                "stretch",
                "spread",
              )
                ? act * (m === "one" && k ? 0 : 1.54 + 0.51 * beat)
                : 0) +
              (guess && lead && t > 8 ? 1.81 + 0.27 * sin(t * 7) : 0));
          arms[k].rotation.x =
            -0.13 -
            walk * beat * d * 0.51 -
            (yes("tap", "pat", "nod", "bounce", "roll", "back")
              ? 0.65 * act * (1 + beat * 0.63)
              : 0);
          elbows[k].rotation.x = 0.23 + 0.26 * gesture * v;
          legs[k].rotation.x = d * walk * beat * 0.56;
          knees[k].rotation.x = Math.max(0, -d * walk * beat) * 0.44;
        }
      },
    );
    if(P==="Yard"&&hits.length){
     cast.forEach(({arms,body,elbows},j)=>{
       if(idx===13&&j!==0)return
       body.rotation.x=.13*(1-launch)
       arms.forEach((arm,k)=>{
        const strike=Math.exp(-(((real-hits[k])/.135)**2)),dir=k?1:-1
        arm.rotation.x=0;elbows[k].rotation.x=.04
        arm.rotation.z=dir*((1-launch)*(1.18-1.05*strike)+launch*(idx===17?1.56:2.24+.13*sin(w*4)))
       })
     })
    }
    drawPaper();
    set.updateMatrixWorld(true);
    carpet.visible = shadowplay;
    if (shadowplay) {
      const local = proj.clone().multiply(set.matrixWorld.clone().invert());
      for(const [part,copy] of wingShadows){
        copy.visible=lula.visible
        copy.matrix.multiplyMatrices(local,part.matrixWorld)
        copy.matrixWorldNeedsUpdate=true
      }
      for (const [part, copy] of puppetParts) {
        copy.matrix.multiplyMatrices(local, part.matrixWorld);
        copy.matrixWorldNeedsUpdate = true;
      }
    }
    const close =
      guess ||
      water ||
      air ||
      plaza ||
      P === "Yard" ||
      dance ||
      ballOn ||
      yes("cloud", "hide", "seek")
        ? 0
        : hold(0.05, 4.45) * 0.75 + hold(8, 12) * 0.68;
    const side = by < 3 ? by - 1 : 0;
    const yaw = 0.14 * sin(idx * 1.9 + 0.16 * t);
    let dist =
      (air ? 5.15 : plaza ? 5.1 : water ? 5.74 : dance ? 4.73 : P === "Yard" ? 5.14 : 4.5) -
      close * 1.72 +
      0.17 * cos(t * 0.45);
    c.position.copy(
      get(
        set,
        side * close + dist * yaw,
        water ? 3.45 : plaza ? 1.46 : 1.42 + 0.25 * cos(idx + 0.24 * t),
        dist,
      ),
    );
    c.lookAt(
      get(
        set,
        side * close,
        plaza ? 1.51 : water ? 0.47 : dance ? 1.37 : P === "Yard" ? 1.39 : 1.1,
        water ? 0.53 : 0,
      ),
    );
    if (shadowplay) {
      const focus = idx === 1 ? 1 : idx === 2 ? -1 : 0;
      c.position.copy(
        get(
          set,
          focus * 0.7 - 1,
          3.94 + 0.48 * sin(t * 0.52),
          4.39 + 0.18 * cos(t * 0.5),
        ),
      );
      c.lookAt(get(set, 0.25 + focus * 0.58, 0.69, 0.65));
    }
    // Follow an object in a single stable shot while the cast asks about it.
    const focus = (cx, cy, cz, dx, dy, dz, amount) => {
      c.position.lerp(get(set, dx, dy, dz), amount);
      const gaze = get(set, cx, cy, cz);
      c.quaternion.slerp(
        new T.Quaternion().setFromRotationMatrix(
          new T.Matrix4().lookAt(c.position, gaze, c.up),
        ),
        amount,
      );
    };
    const detail = hold(2.8, 8.89);
    if (water && [31, 32, 35, 36, 38, 40].includes(idx))
      focus(0.12, 0.36, 1.37, 0.32, 2.72, 4.09, detail * 0.49);
    if (courtOn && [42, 47, 48, 49, 50].includes(idx))
      focus(
        ball.position.x * 0.67,
        0.58,
        0.64,
        0.16,
        1.04,
        3.56,
        detail * 0.55,
      );
    if (idx === 54 || idx === 59)
      focus(0, 2.86, -9, -0.43, 1.51, 3.52, 0.39 * detail);
    if (idx === 67 || idx === 69 || idx === 72)
      focus(0, 1.68, -0.77, 0.08, 1.91, 3.45, 0.49 * detail);
    if (dance && yes("grow", "shrink", "tiny"))
      focus(-0.43, 2.04, -0.58, -0.65, 1.77, 3.92, 0.47 * detail);
    if (guess && guessIndex < 3 && idx !== 28)
      focus(
        guessIndex - 1,
        0.83,
        0,
        guessIndex - 1,
        1.14,
        2.83,
        hold(8.12, 11.98) * 0.9,
      );
    if(P==="Yard"){
       c.position.copy(get(set,idx===13?-1.22:0,2.02,idx===13?3.97:5.28))
       c.lookAt(get(set,idx===13?-.67:0,idx===13?1.07:1.33,0))
    }
    if(water){
      // Fix the camera to the plate so the feet stay planted on limestone.
      c.position.copy(get(set,0,3.45,5.7));
      c.lookAt(get(set,0,.47,.53));
      leaf.position.z=1.34;
      leaf.rotation.y=.4+sin(t*2)*.31;
    }
    if(water) waterSurface(c,w,m==="still"?0:m==="leaf"?ramp(6,6.4):m==="ripple"?1:.45);
    r.render(day, c);
    return r.domElement.toDataURL("image/jpeg", 0.93).split(",")[1];
  };
}
