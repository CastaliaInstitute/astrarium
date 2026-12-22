// Mount Finn and Aleia on the production armatures, including the walking and boarding rigs.
async function dressChildren() {
  const T = await import("/vendor/three.module.js");
  window.dressChildren = (cast) => {
    const geom = new T.SphereGeometry(1, 24, 16),
      cache = new Map();
    const gold = 0xf6b844,
      skin = 0xffba86,
      hair = 0xb75a16,
      lock = 0xf2992e,
      ink = 0x361915,
      red = 0xb81428,
      cream = 0xffefd2,
      blue = 0x19488a;
    function mesh(g, geo, col) {
      if (!cache.has(col))
        cache.set(
          col,
          new T.MeshStandardMaterial({
            color: col,
            roughness: col === gold ? 0.3 : 0.7,
            metalness: col === gold ? 0.36 : 0,
            side: T.DoubleSide,
          }),
        );
      const o = new T.Mesh(geo, cache.get(col));
      g.add(o);
      return o;
    }
    function oval(g, col, x, y, z, a, b = a, d = a, angle = 0) {
      const o = mesh(g, geom, col);
      o.position.set(x, y, z);
      o.scale.set(a, b, d);
      o.rotation.z = angle;
      return o;
    }
    function trim(g, col, r, ...points) {
      const path = new T.CatmullRomCurve3(
        points.map((v) => new T.Vector3(...v)),
      );
      return mesh(g, new T.TubeGeometry(path, 16, r, 6, false), col);
    }
    function ring(g, y, r, w, col, depth = 1) {
      const m = mesh(g, new T.TorusGeometry(r, w, 6, 48), col);
      m.rotation.x = Math.PI / 2;
      m.position.y = y;
      m.scale.y = depth;
    }
    // Mimo's metal chassis shares the same joints as the walker in the voyage.
    function panel(parent, x, y, z, w, h, d, r, col) {
      const a = w / 2 - r,
        b = h / 2 - r,
        shape = new T.Shape();
      shape.moveTo(-a, -b - r);
      shape.lineTo(a, -b - r);
      shape.quadraticCurveTo(a + r, -b - r, a + r, -b);
      shape.lineTo(a + r, b);
      shape.quadraticCurveTo(a + r, b + r, a, b + r);
      shape.lineTo(-a, b + r);
      shape.quadraticCurveTo(-a - r, b + r, -a - r, b);
      shape.lineTo(-a - r, -b);
      shape.quadraticCurveTo(-a - r, -b - r, -a, -b - r);
      const o = mesh(
        parent,
        new T.ExtrudeGeometry(shape, {
          depth: d,
          bevelSize: 0.012,
          bevelThickness: 0.012,
          bevelSegments: 3,
          curveSegments: 6,
        }),
        col,
      );
      o.position.set(x, y, z - d / 2);
      return o;
    }
    const robot = cast[1],
      steel = 0x94c6d9,
      teal = 0x107e90,
      dark = 0x0b243d;
    robot.root.traverse((o) => {
      if (o.isMesh || o.isSprite || o.isLine) o.visible = false;
    });
    robot.root.name = "Mimo";
    robot.size = 0.87;
    const face = robot.head;
    face.position.set(0, 0.64, 0);
    panel(face, 0, 0.015, 0, 0.638, 0.457, 0.369, 0.123, steel);
    panel(face, 0, 0.018, 0.19, 0.546, 0.323, 0.042, 0.092, dark);
    const led = new T.MeshBasicMaterial({ color: 0x77ffff });
    trim(face, teal, 0.017, [0, 0.244, 0], [0, 0.33, 0], [0, 0.41, 0]);
    oval(face, 0xff5932, 0, 0.421, 0, 0.064);
    oval(face, cream, -0.019, 0.442, 0.055, 0.014);
    panel(robot.body, 0, 0.193, 0, 0.389, 0.333, 0.234, 0.058, teal);
    panel(robot.body, 0, 0.193, 0.124, 0.29, 0.21, 0.021, 0.034, steel);
    for (let k = 0; k < 3; k++)
      oval(
        robot.body,
        [0xff5434, gold, 0x11ab7c][k],
        (k - 1) * 0.077,
        0.196,
        0.158,
        0.024,
      );
    robot.lips = oval(face, dark, 0, -0.069, 0.231, 0.061, 0.009, 0.008);
    robot.lips.material = led;
    trim(
      face,
      0x62ffff,
      0.009,
      [-0.059, -0.046, 0.234],
      [0, -0.071, 0.234],
      [0.059, -0.046, 0.234],
    );
    for (let k = 0; k < 2; k++) {
      const s = k ? 1 : -1;
      const eye = oval(
        face,
        dark,
        s * 0.122,
        0.052,
        0.235,
        0.035,
        0.048,
        0.017,
      );
      eye.material = led;
      robot.eyes[k] = eye;
      oval(face, teal, s * 0.341, 0.013, 0, 0.056, 0.115, 0.104);
      oval(face, gold, s * 0.37, 0.015, 0, 0.041, 0.064, 0.067);
      robot.arms[k].position.set(s * 0.23, 0.286, 0);
      oval(robot.arms[k], steel, 0, -0.058, 0, 0.073, 0.123, 0.073);
      robot.elbows[k].position.set(0, -0.153, 0);
      oval(robot.elbows[k], teal, 0, -0.034, 0, 0.051, 0.111, 0.061);
      for (let y of [0, -0.038, -0.076])
        ring(robot.elbows[k], y, 0.053, 0.009, dark);
      oval(robot.elbows[k], gold, 0, -0.154, 0, 0.077, 0.084, 0.074);
      oval(robot.legs[k], teal, 0, -0.049, 0, 0.078, 0.092, 0.075);
      oval(robot.knees[k], steel, 0, -0.041, 0, 0.071, 0.084, 0.07);
      oval(robot.knees[k], dark, 0, -0.096, 0.036, 0.104, 0.06, 0.124);
    }
    for (const j of [0, 2]) {
      const p = cast[j],
        girl = j === 2,
        { root, body, head, legs, knees, elbows, arms } = p;
      root.traverse((o) => {
        if (o.isMesh || o.isSprite || o.isLine) o.visible = false;
      });
      p.size = girl ? 0.95 : 1.11;
      root.name = girl ? "Aleia" : "Finn";
      const fabric = girl ? red : blue;
      body.position.y = 0.23;
      head.position.set(0, 0.678, 0.01);
      oval(head, skin, 0, 0.028, 0, 0.291, 0.299, 0.262);
      oval(head, skin, 0, -0.036, 0.025, 0.275, 0.221, 0.249);
      oval(head, skin, 0, -0.013, 0.276, 0.036, 0.026, 0.031);
      oval(head, hair, 0, 0.113, -0.05, 0.308, 0.293, 0.268);
      const cap = mesh(
        head,
        new T.SphereGeometry(1, 44, 22, 0, Math.PI * 2, 0, 1.36),
        lock,
      );
      cap.position.set(0, 0.092, 0);
      cap.scale.set(0.307, 0.312, 0.28);
      for (let n = -3; n <= 3; n++) {
        const angle = n * 0.39;
        trim(
          head,
          0xffb434,
          0.004,
          [0, 0.403, -0.03],
          [0.2 * Math.sin(angle), 0.332, 0.176 * Math.cos(angle)],
          [0.296 * Math.sin(angle), 0.183, 0.268 * Math.cos(angle)],
        );
      }
      for (let n = -6; n <= 6; n++) {
        const x = n * 0.039;
        oval(
          head,
          n % 3 ? 0xe88a20 : lock,
          x,
          0.242 + 0.029 * Math.cos(n * 0.89) + 0.003 * n,
          0.195 - 0.099 * (n / 6) ** 2,
          0.055,
          0.097 + 0.016 * Math.cos(n),
          0.05,
          girl ? 0.56 + n * 0.054 : -0.62 + n * 0.045,
        );
      }
      if (girl) {
        oval(head, hair, 0.057, 0.439, -0.068, 0.153, 0.13, 0.145);
        for (let n = 0; n < 9; n++)
          oval(
            head,
            n % 2 ? lock : 0xe68318,
            0.055 + 0.085 * Math.cos(n * 0.7),
            0.457,
            -0.064 + 0.09 * Math.sin(n * 0.7),
            0.062,
            0.12,
            0.06,
            n * 0.13,
          );
        const ribbon = oval(
          head,
          red,
          0.05,
          0.379,
          -0.064,
          0.155,
          0.038,
          0.147,
        );
        oval(head, gold, 0.05, 0.385, 0.079, 0.026);
      }
      for (const k of [0, 1]) {
        const s = k ? 1 : -1;
        oval(head, skin, s * 0.282, 0.005, -0.01, 0.054, 0.075, 0.052);
        oval(head, 0xe88961, s * 0.307, 0, 0.025, 0.022, 0.037, 0.017);
        oval(head, 0xf59072, s * 0.164, -0.046, 0.219, 0.054, 0.027, 0.013);
        const eye = oval(
          head,
          0x102e65,
          s * 0.112,
          0.038,
          0.253,
          0.043,
          0.048,
          0.023,
        );
        p.eyes[k] = eye;
        oval(eye, 0x219aff, 0, 0, 0.54, 0.88, 0.88, 0.56);
        oval(eye, 0x071f43, 0, 0.05, 1, 0.45, 0.52, 0.31);
        oval(eye, 0xffffff, -0.26, 0.34, 1.3, 0.21, 0.2, 0.19);
        trim(
          head,
          hair,
          0.009,
          [s * 0.074, 0.113, 0.246],
          [s * 0.111, 0.123, 0.233],
          [s * 0.151, 0.105, 0.212],
        );
        if (girl)
          trim(
            head,
            ink,
            0.005,
            [s * 0.13, 0.056, 0.26],
            [s * 0.15, 0.065, 0.25],
            [s * 0.158, 0.075, 0.245],
          );
        oval(head, lock, s * 0.258, 0.118, 0.1, 0.038, 0.119, 0.049, s * 0.25);
        if (girl)
          trim(
            head,
            lock,
            0.012,
            [s * 0.255, 0.18, 0.129],
            [s * 0.276, 0.064, 0.113],
            [s * 0.251, -0.03, 0.133],
            [s * 0.283, -0.117, 0.068],
          );
        legs[k].position.set(s * 0.112, 0.312, 0);
        knees[k].position.set(0, -0.13, 0.002);
        oval(legs[k], skin, 0, -0.058, 0, 0.062, 0.115, 0.064);
        oval(knees[k], skin, 0, -0.054, 0, 0.061, 0.114, 0.062);
        oval(knees[k], skin, 0, -0.14, 0.045, 0.074, 0.045, 0.108);
        if (!girl) {
          oval(legs[k], blue, 0, -0.013, 0, 0.115, 0.142, 0.125);
          ring(legs[k], -0.104, 0.088, 0.009, gold);
        }
        arms[k].position.set(s * 0.178, 0.345, 0);
        elbows[k].position.set(0, -0.17, 0);
        const sleeve = girl ? red : cream;
        oval(
          arms[k],
          sleeve,
          0,
          -0.067,
          0,
          girl ? 0.102 : 0.078,
          0.136,
          girl ? 0.108 : 0.077,
        );
        oval(
          elbows[k],
          sleeve,
          0,
          -0.068,
          0,
          girl ? 0.082 : 0.06,
          0.107,
          0.071,
        );
        ring(elbows[k], -0.129, girl ? 0.065 : 0.049, 0.009, gold);
        oval(elbows[k], skin, 0, -0.193, 0.01, 0.061, 0.078, 0.055);
        oval(elbows[k], skin, -s * 0.042, -0.173, 0.047, 0.029, 0.041, 0.024);
        oval(elbows[k], gold, 0, 0, 0.071, 0.023);
        if (girl) {
          oval(
            body,
            0xd81d32,
            s * 0.101,
            0.151,
            0.184,
            0.116,
            0.074,
            0.042,
            s * 0.35,
          );
          oval(
            body,
            0xee2736,
            s * 0.175,
            0.356,
            0.03,
            0.066,
            0.107,
            0.116,
            s * 0.36,
          );
        } else {
          trim(
            body,
            cream,
            0.029,
            [s * 0.094, 0.435, 0.078],
            [s * 0.078, 0.387, 0.121],
            [0, 0.313, 0.156],
          );
          trim(
            body,
            gold,
            0.008,
            [s * 0.103, 0.431, 0.068],
            [s * 0.112, 0.35, 0.13],
            [s * 0.012, 0.208, 0.174],
          );
        }
      }
      trim(
        head,
        0x833d2b,
        0.008,
        [-0.073, -0.052, 0.248],
        [0, -0.085, 0.266],
        [0.073, -0.052, 0.248],
      );
      p.lips = oval(head, 0x772320, 0, -0.078, 0.264, 0.057, 0.009, 0.012);
      oval(body, skin, 0, 0.461, 0, 0.088, 0.118, 0.077);
      oval(body, fabric, 0, 0.246, 0, 0.208, 0.218, 0.168);
      if (girl) {
        for (let k = -2; k <= 2; k++)
          trim(
            body,
            0xe33a34,
            0.005,
            [k * 0.038, 0.392, 0.096],
            [k * 0.045, 0.32, 0.157 - 0.007 * k * k],
            [k * 0.047, 0.206, 0.167 - 0.006 * k * k],
          );
        const skirt = mesh(
          body,
          new T.LatheGeometry(
            [
              [0.19, 0.195],
              [0.198, 0.155],
              [0.262, 0.079],
              [0.331, -0.038],
              [0.388, -0.105],
              [0.39, -0.13],
              [0.06, -0.12],
            ].map(([x, y]) => new T.Vector2(x, y)),
            56,
          ),
          red,
        );
        skirt.scale.z = 0.79;
        ring(body, -0.105, 0.389, 0.01, gold, 0.79);
        ring(body, -0.076, 0.366, 0.006, gold, 0.79);
        oval(body, gold, 0, 0.155, 0.229, 0.038);
        for (let i = 0; i < 14; i++) {
          const a = (2 * Math.PI * i) / 14;
          const petal = new T.Group();
          body.add(petal);
          petal.position.set(0.339 * Math.sin(a), -0.036, 0.27 * Math.cos(a));
          petal.rotation.y = a;
          petal.rotation.x = -0.47;
          for (let n = -1; n <= 1; n++)
            oval(
              petal,
              gold,
              n * 0.029,
              0,
              0.008,
              0.013,
              0.036,
              0.007,
              -n * 0.6,
            );
        }
      } else {
        oval(body, blue, 0, 0.121, 0, 0.217, 0.117, 0.157);
        ring(body, 0.082, 0.209, 0.009, gold, 0.735);
        for (let y of [0.15, 0.226, 0.28]) oval(body, gold, 0, y, 0.17, 0.014);
        for (let s of [-1, 1])
          for (let n = -1; n <= 1; n++)
            oval(
              body,
              gold,
              s * 0.123 + n * 0.024,
              0.148,
              0.13,
              0.011,
              0.037,
              0.008,
              -n * 0.57,
            );
      }
    }
  };
}
module.exports = dressChildren;
