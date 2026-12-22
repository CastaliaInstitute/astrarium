// Articulated bamboo profiles. The existing skeleton supplies the joint angles.
module.exports = async function paperStage() {
  const T = await import("/vendor/three.module.js");
  const ink = "#191020",
    rim = "#ffda84",
    honey = "#eda341",
    cream = "#ffefbe",
    sea = "#43d4cb",
    sky = "#439bff";
  // One deterministic strip of split bamboo, sampled in each joint’s local space.
  const strip = document.createElement("canvas");
  strip.width = strip.height = 512;
  const grain = strip.getContext("2d");
  let seed = 847;
  const random = () => (seed = (1664525*seed+1013904223) >>> 0) / 4294967296;
  grain.fillStyle = "#dc9951";
  grain.fillRect(0,0,512,512);
  for(let i=0;i<1950;i++){
    const x=random()*512, y=random()*512, len=8+random()*226;
    grain.fillStyle=random()<.55?"rgba(103,48,14,.15)":"rgba(255,229,154,.25)";
    const width = i<90 ? 3+random()*12 : .45+random()*1.7;
    for(const dy of [0,-512]) grain.fillRect(x,y+dy,width,len);
  }
  function card(parent, w, h, y, res = 512) {
    const canvas = document.createElement("canvas");
    canvas.width = res;
    canvas.height = Math.round((h / w) * res);
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = T.LinearFilter;
    const o = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({
        map: tex,
        side: T.DoubleSide,
        alphaTest: 0.39,
        fog: false,
        toneMapped: false,
      }),
    );
    parent.add(o);
    o.position.y = y;
    o.name = "Paper silhouette";
    const c = canvas.getContext("2d");
    function bamboo(tint){
      const tile=document.createElement("canvas");
      tile.width=tile.height=512;
      const ctx=tile.getContext("2d");
      ctx.drawImage(strip,0,0);
      ctx.fillStyle=tint;
      ctx.fillRect(0,0,512,512);
      const pat=c.createPattern(tile,"repeat");
      pat.setTransform(new DOMMatrix().scale(.0032,.0032));
      return pat;
    }
    const natural=bamboo("#ffde831d"), smoked=bamboo("#381a19ab"), burnt=bamboo("#1e1021df");
    function clear() {
      c.resetTransform();
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.translate(res / 2, canvas.height / 2 + (y * res) / w);
      c.scale(res / w, -res / w);
      c.lineJoin = "round";
      c.lineCap = "round";
      tex.needsUpdate = true;
    }
    function paint(p, color, stroke, line = 0.009) {
      if (color) {
        c.fillStyle = color === ink ? smoked : color === "bare" ? natural : color === "char" ? burnt : color;
        c.fill(p);
      }
      if (stroke) {
        c.strokeStyle = stroke === rim ? "#48231b" : stroke;
        c.lineWidth = line;
        c.stroke(p);
      }
    }
    function path(d, ...styles) {
      paint(new Path2D(d), ...styles);
    }
    function dot(x, y, a, b, color, stroke, line, rot = 0) {
      const p = new Path2D();
      p.ellipse(x, y, a, b, rot, 0, Math.PI * 2);
      paint(p, color, stroke, line);
    }
    function pin(x, y) {
      dot(x, y, 0.025, 0.025, ink, honey, 0.006);
      dot(x, y, 0.009, 0.009, cream);
    }
    return { o, c, path, dot, pin, clear };
  }
  function hide(root) {
    root.traverse((o) => {
      if (o.isMesh || o.isSprite || o.isLine || o.isLight) o.visible = false;
    });
  }
  function person(p, j) {
    const girl = j === 2,
      robot = j === 1,
      guide = j === 3,
      accent = girl ? "#fa4147" : guide ? sea : robot ? "#5de5e7" : sky;
    hide(p.root);
    const { o, c, clear, path, dot, pin } = card(p.root, 1.9, 2.05, 0.59);
    const foot = (s, k) => {
      c.save();
      c.translate(0.102 * s, 0.349);
      c.rotate(-0.11 * s + 0.75 * (p.legs?.[k]?.rotation.x || 0));
      path("M-.072 .01 L.07 .01 L.048 -.19 L-.045 -.19Z", "bare", rim);
      c.translate(0, -0.157);
      c.rotate(0.7 * (p.knees?.[k]?.rotation.x || 0));
      path(
        "M-.042 0 L.042 0 L.038 -.127 Q.15 -.13 .133 -.18 L-.056 -.18 Z",
        "bare",
        rim,
      );
      if (!girl) path("M-.049 -.095 L.043 -.095", null, accent, 0.018);
      pin(0, 0);
      c.restore();
    };
    function arm(s, k) {
      c.save();
      c.translate(0.18 * s, 0.611);
      c.rotate(
        (p.arms?.[k]?.rotation.z || s * 0.28) +
          0.63 * (p.arms?.[k]?.rotation.x || 0),
      );
      path(
        girl
          ? "M-.04 .04 Q-.16 -.04 -.054 -.187 L.06 -.187 Q.16 -.01 .04 .04Z"
          : "M-.06 .043 Q0 .095 .06 .043 L.056 -.185 L-.057 -.185Z",
        ink,
        rim,
      );
      pin(0, 0);
      for (let y of [-0.078, -0.116])
        path("M-.044 " + y + " h.088", null, accent, 0.012);
      c.translate(0, -0.175);
      c.rotate(-s * (0.18 + Math.abs(p.elbows?.[k]?.rotation.x || 0)));
      path(
        "M-.053 .01 Q-.076 -.08 -.043 -.17 L.044 -.17 Q.075 -.08 .053 .01Z",
        ink,
        rim,
      );
      path("M-.042 -.14 H.042", null, accent, 0.022);
      pin(0, 0);
      if (robot)
        path(
          "M-.036 -.16 L-.066 -.208 L-.029 -.267 L-.017 -.222 L.021 -.222 L.031 -.267 L.065 -.208 L.036 -.16Z",
          "bare",
          rim,
        );
      else
        path(
          "M-.036 -.16 Q-.074 -.205 -.043 -.255 Q-.02 -.302 .008 -.254 L.025 -.209 Q.07 -.263 .063 -.201 L.035 -.16Z",
          "bare",
          rim,
        );
      const pt = c.getTransform().transformPoint(new DOMPoint(0, -0.16));
      c.restore();
      return c.getTransform().inverse().transformPoint(pt);
    }
    function torso() {
      if (robot) {
        path("M-.19 .64 H.19 L.16 .31 H-.16Z", "bare", rim, 0.014);
        path("M-.124 .545 h.248 v-.145 h-.248Z", null, sea, 0.012);
        for (let k = -1; k <= 1; k++)
          dot(0.072 * k, 0.47, 0.023, 0.023, [honey, cream, sea][k + 1]);
      } else {
        if (!girl)
          path(
            "M-.19 .42 L.184 .42 L.244 .237 L.029 .199 L0 .292 L-.033 .192 L-.24 .226Z",
            ink,
            rim,
          );
        path(
          girl
            ? "M-.22 .64 Q0 .74 .22 .64 L.145 .453 Q.23 .364 .411 .179 Q.343 .093 .284 .142 Q.223 .053 .152 .111 Q0 .006 -.152 .111 Q-.24 .052 -.284 .142 Q-.36 .1 -.411 .179 Q-.26 .326 -.145 .453Z"
            : "M-.21 .65 Q0 .738 .21 .65 L.157 .5 L.235 .327 Q0 .28 -.235 .327 L-.154 .51Z",
          ink,
          rim,
          0.012,
        );
        path("M-.125 .654 L0 .53 L.126 .654", null, accent, 0.032);
        path("M-.107 .66 L0 .56 L.107 .66", null, rim, 0.01);
        if (girl) {
          path(
            "M0 .44 Q-.258 .563 -.17 .391 L0 .44 Q.26 .568 .174 .39 Z",
            accent,
            rim,
          );
          pin(0, 0.44);
          path("M-.375 .18 Q0 .067 .375 .18", null, accent, 0.018);
        }
        for (const x of [-1, 0, 1]) {
          c.save();
          c.translate(
            x * (girl ? 0.211 : 0.112),
            girl ? 0.166 + 0.031 * Math.abs(x) : 0.36 + 0.016 * Math.abs(x),
          );
          for (let n = -1; n < 2; n++)
            dot(
              n * 0.026,
              0.043,
              0.014,
              0.042,
              n === 0 ? accent : honey,
              null,
              0,
              -n * 0.58,
            );
          dot(0, 0, 0.012, 0.012, cream);
          c.restore();
        }
      }
    }
    function head(open, blink) {
      c.save();
      c.translate(0, 0.925);
      c.rotate((p.head?.rotation.z || 0) - 0.7 * (p.head?.rotation.x || 0));
      if (robot) {
        path("M0 .23 V.4", null, rim, 0.023);
        dot(0, 0.405, 0.051, 0.051, honey, ink);
        path(
          "M-.308 .081 H-.375 V-.088 H-.308 M.308 .081 H.375 V-.088 H.308",
          ink,
          sea,
        );
        path(
          "M-.23 .23 H.23 Q.309 .23 .309 .143 V-.138 Q.309 -.22 .225 -.22 H-.225 Q-.309 -.22 -.309 -.138 V.143 Q-.309 .23 -.23 .23Z",
          "bare",
          rim,
          0.016,
        );
        path("M-.224 .142 H.224 V-.137 H-.224Z", "char", sea, 0.009);
        for (const s of [-1, 1])
          dot(s * 0.102, 0.032, 0.036, 0.052 * blink, sea);
        path("M-.068 -.057 Q0 -.12 .068 -.057", null, sea, 0.012);
        dot(0, -0.077, 0.05, 0.04 * open + 0.002, sea);
      } else {
        path(
          "M-.09 -.289 L-.087 -.155 Q-.268 -.106 -.281 .082 Q-.313 .328 -.046 .358 Q.216 .398 .251 .159 L.25 .068 Q.323 .018 .296 -.004 L.253 -.017 Q.259 -.101 .187 -.165 Q.137 -.202 .062 -.197 L.069 -.289Z",
          "bare",
          rim,
          0.01,
        );
        let hair = "char";
        if (!guide) {
          hair = c.createLinearGradient(0, 0.04, 0.07, 0.44);
          hair.addColorStop(0, "#da8f28");
          hair.addColorStop(0.43, "#ffd564");
          hair.addColorStop(0.77, "#ffed99");
          hair.addColorStop(1, "#ffc14b");
        }
        if (girl) {
          dot(-0.126, 0.373, 0.144, 0.125, hair, rim, 0.012);
          path(
            "M-.225 .356 Q-.17 .521 -.065 .399 Q-.155 .462 -.165 .348 M-.233 .286 L-.054 .327",
            null,
            guide ? honey : "#ae6216",
            0.011,
          );
          path(
            "M-.25 .12 Q-.361 -.016 -.248 -.116 Q-.211 -.166 -.294 -.16",
            null,
            "#623412",
            0.043,
          );
          path(
            "M-.25 .12 Q-.361 -.016 -.248 -.116 Q-.211 -.166 -.294 -.16",
            null, "#ffd365", 0.024,
          );
        }
        path(
          "M-.274 .008 Q-.375 .19 -.203 .332 L-.211 .386 L-.12 .356 Q.026 .446 .238 .3 L.31 .272 L.231 .218 L.286 .165 L.143 .174 L.168 .123 L.016 .18 L-.102 .061 L-.162 .132 L-.187 -.027Z",
          hair,
          rim,
          0.009,
        );
        for (let n = 0; n < 4; n++)
          path(
            "M" + (-0.243 + n * 0.072) + " .167 q.045 .134 .157 .121",
            null,
            guide ? honey : "#ae6216",
            0.009,
          );
        dot(-0.113, 0.016, 0.052, 0.061, "bare", rim, 0.009);
        path("M.048 .115 Q.137 .168 .192 .117", null, rim, 0.011);
        dot(0.129, 0.058, 0.061, 0.046 * blink, cream);
        dot(0.145, 0.058, guide ? 0.034 : 0.039, 0.042 * blink, guide ? sea : "#1186ff");
        dot(0.152, 0.059, 0.017, 0.028 * blink, "#181322");
        dot(0.142, 0.071, 0.008, 0.009 * blink, "white");
        if (girl)
          path("M.176 .079 l.032 .018 M.16 .092 l.015 .024", null, rim, 0.006);
        path("M.118 -.049 Q.181 -.112 .248 -.055", null, "#61251e", 0.009);
        dot(0.187, -0.076, 0.05, 0.004 + 0.031 * open, "#61251e");
        if (guide)
          path(
            "M-.38 .155 L-.219 .258 L-.18 .379 H.17 L.214 .251 L.38 .155Z",
            ink,
            sea,
          );
      }
      c.restore();
    }
    return (camera) => {
      clear();
      const sign = j === 2 || guide ? -1 : 1;
      c.scale(sign, 1);
      foot(-1, 0);
      foot(1, 1);
      c.save();
      c.translate(0, 0.36);
      c.rotate(
        (p.body?.rotation.z || 0) * sign - 0.57 * (p.body?.rotation.x || 0),
      );
      c.translate(0, -0.36);
      const a = arm(-1, 0);
      torso();
      const b = arm(1, 1);
      head(
        Math.min(1, (p.lips?.scale.y || 0.005) * 21),
        Math.max(0.1, (p.eyes?.[0]?.scale.y || 0.048) / 0.048),
      );
      for (const point of [a, b]) pin(point.x, point.y);
      c.restore();
      if (camera) {
        const q = p.root.getWorldQuaternion(new T.Quaternion()).invert();
        o.quaternion.copy(
          q.multiply(camera.getWorldQuaternion(new T.Quaternion())),
        );
      } else o.rotation.y = -p.root.rotation.y;
    };
  }
  function insect(lula, wings) {
    if (!lula) return;
    hide(lula);
    const hinges =
      wings || lula.children.filter((o) => o.isGroup && !o.isMesh).slice(0, 4);
    for (let i = 0; i < hinges.length; i++) {
      const { clear, c, path, dot } = card(hinges[i], 0.85, 0.39, 0, 320);
      clear();
      c.scale(i < 2 ? -1 : 1, i % 2 ? -1 : 1);
      path(
        "M0 0 Q.12 .16 .36 .133 Q.43 .09 .34 .051 Q.181 -.009 0 0Z",
        ink,
        rim,
        0.007,
      );
      for (let k = 0; k < 5; k++)
        dot(
          0.113 + 0.049 * k,
          0.037 + 0.013 * k,
          0.019,
          0.024,
          sea,
          null,
          0,
          0.32,
        );
    }
    const { clear, dot, path } = card(lula, 0.24, 0.62, -0.066, 158);
    clear();
    path(
      "M-.041 .085 Q-.021 -.261 0 -.314 Q.026 -.276 .043 .085Z",
      "bare",
      rim,
      0.006,
    );
    for (let i = 0; i < 6; i++)
      dot(0, -0.034 - i * 0.04, 0.022 - i * 0.002, 0.009, sea);
    for (let s of [-1, 1]) {
      dot(0.037 * s, 0.1, 0.048, 0.047, ink, rim, 0.006);
      dot(0.037 * s, 0.108, 0.015, 0.017, sea);
    }
  }
  window.paperShadow = (o, dark) => {
    if (o.name !== "Paper silhouette") return dark;
    const m = dark.clone();
    m.map = o.material.map;
    m.alphaTest = 0.4;
    m.onBeforeCompile = (s) =>
      (s.fragmentShader = s.fragmentShader.replace(
        "#include <map_fragment>",
        "diffuseColor.a *= texture2D(map,vMapUv).a;",
      ));
    return m;
  };
  window.installPaper = (cast, lula, wings) => {
    const draw = cast.filter(Boolean).map(person);
    insect(lula, wings);
    window.drawPaper = (camera) => draw.forEach((fn) => fn(camera));
    drawPaper();
  };
};
