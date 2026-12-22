const renderRoot = process.env.LULA_RENDER_ROOT || "/tmp/lula/paper";
const fs = require("fs"),
  url = require("url").pathToFileURL("artifacts/chichen/nautilus.html").href;
(async () => {
  let b = await require("playwright").chromium.launch({
    channel: "chrome",
    args: ["--use-angle=metal", "--allow-file-access-from-files"],
  });
  try {
    let p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    p.on("pageerror", (e) => console.log(e.message.slice(0, 120)));
    await p.route("https://film.test/**", (r) => {
      let f = new URL(r.request().url()).pathname;
      return f === "/"
        ? r.fulfill({ path: "artifacts/chichen/nautilus.html" })
        : fs.existsSync("parent-pwa" + f)
          ? r.fulfill({ path: "parent-pwa" + f })
          : r.abort();
    });
    await p.goto("https://film.test/?still&style=felt&no-song");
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
    });
    let i = 0;
    for (let [start, end, seconds] of [
      [29, 37, 7],
      [49, 56.2, 6],
      [110, 114.9, 7],
      [147, 156, 8],
      [185, 191, 4],
      [199, 205, 4],
      [250, 266.8, 7],
      [37, 29, 6],
    ]) {
      console.log(i, start);
      for (let k = 0; k < seconds * 24; k++) {
        let t = start + ((end - start) * k) / (seconds * 24);
        if (start === 147)
          t =
            147 +
            Math.min(4.6, k / 24) * 0.81 +
            Math.max(0, k / 24 - 4.6) * 1.55;
        let [a, d] = await p.evaluate((t) => {
          j.sample(t);
          j.rubber.material.color.set(0xd53922);
          j.rubber.scale.setScalar(1.18);
          j.draw();
          return [
            [
              cv.width,
              j.camera.position.toArray().map(Math.round),
              j.cast[0].root.position.toArray().map(Math.round),
            ],
            cv.toDataURL("image/jpeg", 0.92).split(",")[1],
          ];
        }, t);
        fs.writeFileSync(
          renderRoot + "/dance/m" + (10000 + i++) + ".jpg",
          Buffer.from(d, "base64"),
        );
      }
    }
  } finally {
    await b.close();
  }
})();
