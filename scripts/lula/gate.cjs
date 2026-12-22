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
        ? r.fulfill({ contentType: "text/html", body: "<body>" })
        : !fs.existsSync("parent-pwa" + path)
          ? r.abort()
          : r.fulfill({ path: "parent-pwa" + path });
    });
    await p.goto("https://terrain.test/");
    await p.evaluate(async () => {
      const T = await import("/vendor/three.module.js"),
        { GLTFLoader } = await import("/vendor/GLTFLoader.js"),
        { castilloPose, templeEnd, castilloSpeed } =
          await import("/castillo-path.js");
      let s = new T.Scene(),
        r = new T.WebGLRenderer({ antialias: true }),
        c = new T.PerspectiveCamera(65, 16 / 9, 0.025, 500),
        model = (
          await new GLTFLoader().loadAsync("/models/landmarks/el-castillo.glb")
        ).scene;
      r.setSize(1280, 720);
      model.position.set(-0.922, 0, 27.529);
      let base = new T.Mesh(
        new T.PlaneGeometry(400, 400),
        new T.MeshStandardMaterial({ color: 0x89875a }),
      );
      base.rotation.x = -Math.PI / 2;
      s.add(base);
      (await import("/xibalba/sculptures.js")).restoreSculptures(model);
      (await import("/xibalba/surfaces.js")).weatherTemple(model);
      let l = new T.PointLight(0xffdfac, 6, 8),
        sun = new T.DirectionalLight(0xffdb99, 2);
      sun.position.set(20, 35, 20);
      s.add(model, l, sun, new T.HemisphereLight(0xffe9dc, 0x766373, 1.45));
      s.background = new T.Color(0xe6bbb0);
      let distances = [];
      for (let d = 22; d < templeEnd; d += castilloSpeed(d) / 60)
        distances.push(d);
      window.take = (i) => {
        let { eye, target } = castilloPose(
          distances[Math.floor((i / 192) * 0.26 * distances.length)],
        );
        for (let v of [eye, target])
          v.applyAxisAngle(new T.Vector3(0, 1, 0), (156 * Math.PI) / 180);
        c.position.copy(eye);
        c.lookAt(target);
        l.position.copy(eye);
        r.render(s, c);
        return r.domElement.toDataURL("image/jpeg", 0.94).split(",")[1];
      };
    });
    for (let i = 0; i < 192; i++)
      fs.writeFileSync(
        (process.env.LULA_RENDER_ROOT || "/tmp/lula/paper") + "/g" + (10000 + i) + ".jpg",
        Buffer.from(await p.evaluate((i) => take(i), i), "base64"),
      );
  } finally {
    await b.close();
  }
})();
