const renderRoot = process.env.LULA_RENDER_ROOT || "/tmp/lula/paper";
const fs = require("fs");
(async () => {
  let b = await require("playwright").chromium.launch({
    channel: "chrome",
    args: ["--use-angle=metal"],
  });
  try {
    let p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    p.on("pageerror", (e) => console.log(e.message.slice(0, 120)));
    await p.route("https://terrain.test/**", (r) => {
      let path = new URL(r.request().url()).pathname;
      return path === "/"
        ? r.fulfill({
            contentType: "text/html",
            body: fs
              .readFileSync("artifacts/chichen/nautilus.html", "utf8")
              .replace(
                "H&&t.render(k,C)",
                "H&&(window.shot?.(C,p,I,MA),t.render(k,C))",
              ),
          })
        : !fs.existsSync("parent-pwa" + path)
          ? r.abort()
          : r.fulfill({ path: "parent-pwa" + path });
    });
    await p.goto("https://terrain.test/?still&style=felt&no-song");
    await p.waitForSelector("body[data-ready]");
    await p.evaluate(require("./children.cjs"));
    await p.evaluate(require("./paper.cjs"));
    await p.evaluate(async () => {
      window.j = await journey;
      dressChildren(j.cast);
      installPaper([...j.cast, j.guide], j.world.getObjectByName("Lula"));
      j.world.onBeforeRender = () => {
        drawPaper(j.camera);
        j.world.updateMatrixWorld(true);
      };
      j.world.getObjectByName("Lula")?.traverse((o) => {
        if (o.isSprite || o.isLight) o.visible = false;
      });
      window.cv = [...document.querySelectorAll("canvas")].sort(
        (a, b) => b.width - a.width,
      )[0];
      const { loadLandingTerrain, monumentDriveway: m } =
          await import("/saucer-terrain.js"),
        land = await loadLandingTerrain(m, undefined, m.terrain, true);
      j.world.add(land.group);
      land.group.position.set(-4, -land.ground(4, 0), 0);
      console.log(land.ground(4, 0));
      land.group.traverse((o) => {
        if (o.isInstancedMesh)
          for (let i = 0; i < o.count; i++) {
            let a = o.instanceMatrix.array,
              x = a[i * 16 + 12],
              z = a[i * 16 + 14];
            if (x > -3 && x < 34 && z > -10 && z < 39) a[i * 16 + 13] = -90;
          }
      });
      const T = await import("/vendor/three.module.js");
      const lamp = new T.Mesh(
        new T.SphereGeometry(0.42, 32, 16),
        new T.MeshBasicMaterial({ color: 0xffee62 }),
      );
      lamp.position.set(-6.85, land.ground(-14.7, 17.6) + 3.9, 17.6);
      land.group.add(lamp);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 256;
      const ink = canvas.getContext("2d"),
        grad = ink.createRadialGradient(128, 128, 0, 128, 128, 128);
      grad.addColorStop(0, "#fff8a6");
      grad.addColorStop(0.26, "#ffce28cc");
      grad.addColorStop(1, "#ffb80000");
      ink.fillStyle = grad;
      ink.fillRect(0, 0, 256, 256);
      const aura = new T.Sprite(
        new T.SpriteMaterial({
          map: new T.CanvasTexture(canvas),
          transparent: true,
          depthWrite: false,
        }),
      );
      lamp.add(aura);
      aura.position.x = 0.6;
      const bulb = new T.PointLight(0xffb428, 14, 6);
      lamp.add(bulb);
      bulb.position.x = 1;
      window.shot = (c, h, ship, cabin) => {
        // These are exterior shots, even when the voyage camera would be inside.
        ship.setCockpitHull(false);
        cabin.visible = false;
        if (window.q < 42) {
          ship.boarding.setDeployed(false);
          ship.boarding.update(Infinity);
        }
        h.visible = false;
        let q = window.q;
        aura.scale.setScalar(2);
        if (q < 8) {
          const phase = q - 3.2;
          const lift =
            phase >= 0 && phase < 1.82
              ? Math.sin((Math.PI * (phase % 0.455)) / 0.455)
              : 0;
          j.ship.position.y += lift * 0.24;
        }
        function look(x, y, z, a, b, d) {
          c.position.set(x, y, z);
          c.lookAt(a, b, d);
          c.fov = 52;
          c.updateProjectionMatrix();
        }
        if (q < 8)
          look(
            16 - q * 0.77,
            10 - 0.38 * q,
            35 - 1.34 * q,
            -6 + 0.64 * q,
            3.6,
            9 - q * 0.8,
          );
        else if (q < 28) look(18 - (q - 23) * 2, 5, 22, -6, 2, 10);
        else if (q < 32) look(9, 2, 18, 1, 1.5, 9);
        else if (q < 35) look(8, 2, 13, 2, 2, 5);
        else if (q < 42) {
          let u = (q - 35) / 7;
          look(22, 9 + u * 15, 32, -4, 4 + u * u * 67, 0);
        } else {
          let u = Math.min(1, (q - 151) / 6);
          j.ship.position.y = 31 * (1 - u) ** 2;
          look(
            25 - (q - 151) * 2.2,
            24 - (q - 151) * 1.9,
            39 - (q - 151) * 1.2,
            -8,
            3 + 21 * (1 - u) ** 2,
            12,
          );
        }
      };
    });
    for (let i = 0; i < 160 * 24; i++) {
      let q = i / 24;
      if ((q >= 8 && q < 23) || (q >= 42 && q < 151)) continue;
      if (!process.argv[2] && i % 48) continue;
      let d = await p.evaluate((q) => {
        window.q = q;
        j.sample(
          q < 8
            ? 0
            : q < 35
              ? (q - 23) * 1.39
              : q < 42
                ? 18 + (q - 35) * 0.985
                : 18,
        );
        j.draw();
        return cv.toDataURL("image/jpeg", 0.95).split(",")[1];
      }, q);
      fs.writeFileSync(
        renderRoot + "/dance/h" + (10000 + i) + ".jpg",
        Buffer.from(d, "base64"),
      );
    }
  } finally {
    await b.close();
  }
})();
