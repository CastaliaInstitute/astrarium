const renderRoot = process.env.LULA_RENDER_ROOT || "/tmp/lula/paper";
const fs = require("fs"),
  read = (f) => fs.readFileSync("parent-pwa/" + f, "utf8");
(async () => {
  const b = await require("playwright").chromium.launch({
    channel: "chrome",
    args: ["--use-angle=metal"],
  });
  try {
    const p = await b.newPage();
    await p.route("https://film.test/**", (r) => {
      const file = new URL(r.request().url()).pathname;
      if(file==="/cenote.js"||file==="/limestone.png")return r.fulfill({path:"scripts/lula"+file});
      if (file === "/extended.js")
        return r.fulfill({ path: "scripts/lula/extended.js" });
      if(file==="/cloth.js")return r.fulfill({path:"scripts/lula/cloth.js"});
      if (file === "/")
        return r.fulfill({
          contentType: "text/html",
          body:
            "<body>" +
            ["exit", "step", "title", "line", "next", "back"]
              .map((k) => "<div id=xib-" + k + "></div>")
              .join(""),
        });
      if (file === "/actors.js")
        return r.fulfill({
          contentType: "text/javascript",
          body:
            read("nautilus-puppets.js").split(
              "const wingPose=dressDragonfly",
            )[0] +
            "\nexport {renderer,stage,cast,lula,wings,halo,ball,lulaLight}",
        });
      if (file === "/xibalba/episode.js")
        return r.fulfill({
          contentType: "text/javascript",
          body:
            read("xibalba/night.js")
              .split("const pyramid=model")[0]
              .replace("camera.position.set(.26", "camera.position.set(.08") +
            "return {scene,draw,go(u){if(room!==2){enter(2);props.clear()}solved=u>89;start=solved?89000:-2000}}}",
        });
      return r.fulfill({ path: "parent-pwa" + file });
    });
    await p.goto("https://film.test/?style=felt");
    await p.evaluate(require("./children.cjs"));
    await p.evaluate(require("./paper.cjs"));
    await p.evaluate(require("./theatre.cjs"));
    await p.evaluate(
      async (shots) => {
        const T = await import("/vendor/three.module.js");
        const {
          renderer: r,
          stage,
          cast,
          lula,
          wings,
          halo,
          ball,
          lulaLight,
        } = await import("/actors.js");
        dressChildren(cast);
        installPaper(cast, lula, wings);
        const world = (await import("/xibalba/episode.js")).createXibalba(),
          ship = new T.Group();
        r.setSize(1280, 720);
        world.scene.add(ship, new T.HemisphereLight(0xfff2d9, 0xb69086, 1.38));
        const day = new T.Scene(),
          c = new T.PerspectiveCamera(37, 16 / 9, 0.02, 450);
        day.background = new T.Color(0xffdfaa);
        day.fog = new T.FogExp2(0xffdeba, 0.012);
        const sun = new T.DirectionalLight(0xffdeb1, 2.2);
        sun.position.set(-6, 9, 5);
        day.add(sun, new T.HemisphereLight(0xfffaff, 0xffdec3, 1.85));
        const { loadLandingTerrain, monumentDriveway: m } =
          await import("/saucer-terrain.js");
        const ground = await loadLandingTerrain(m, undefined, m.terrain, true);
        day.add(ground.group);
        const { GLTFLoader } = await import("/vendor/GLTFLoader.js");
        const site = (await new GLTFLoader().loadAsync("/xibalba/compact.glb"))
          .scene;
        day.add(site);
        site.updateMatrixWorld(true);
        for (let x = -6; x <= 6; x++)
          for (let y = 0; y < 7; y++)
            for (let hit of new T.Raycaster(
              new T.Vector3(-34, 1.45, 83),
              new T.Vector3(4 + x, y, -9).normalize(),
              0,
              42,
            ).intersectObject(site))
              hit.object.visible = false;
        const { sin, cos, PI } = Math,
          S = T.MathUtils.smoothstep;
        const gold = new T.MeshBasicMaterial({ color: 0xffe751 });
        function light(parent, radius) {
          const o = new T.Mesh(new T.SphereGeometry(radius, 32, 16), gold);
          parent.add(o);
          halo(o, 0xffbd2b, radius * 5, 0.74);
          return o;
        }
        lula.traverse((o) => {
          if (o.isSprite || o.isLight) o.visible = false;
        });
        const direct = buildTheatre(
          world.scene,
          stage,
          cast,
          lula,
          wings,
          halo,
        );
        const mouths = cast.map(
          ({ head, lips }, i) =>
            lips ||
            ball(
              head,
              0x552539,
              0,
              -0.065,
              i === 1 ? 0.34 : 0.41,
              0.045,
              0.012,
              0.012,
            ),
        );
        const lamp = light(ground.group, 0.073);
        lamp.position.set(-6.54, ground.ground(-14.7, 17.6) + 2.28, 21.6);
        window.ext = await (await import("/extended.js")).extend({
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
        });
      },
      JSON.parse(fs.readFileSync(renderRoot + "/studio/shots.json")),
    );
    await p.waitForTimeout(300);
    const cues = JSON.parse(
      fs.readFileSync(renderRoot + "/studio/shots.json"),
    );
    if (process.argv[2] === "proof") {
      for (const i of [13,31,35,38,77,87]) {
        const data = await p.evaluate((i) => ext(i,139),i);
        fs.writeFileSync(process.argv[3]+"/shot"+i+".jpg",Buffer.from(data,"base64"));
      }
      return;
    }
    for (let i = 0; i < 101; i++) {
      if(process.argv[3]==="pool" && cues[i].place!=="Pool")continue;
      if(process.argv[3]==="drums"&&(i<12||i>17))continue
      if (process.argv[3] === "shadows" && i > 5 && i !== 95) continue;
      if (process.argv[3] !== "shadows" && (i < 6 || i === 95)) continue;
      const dir =
        process.argv[3] === "shadows"
          ? renderRoot + "/studio/shadows/"
          : renderRoot + "/studio/";
      if (process.argv[3]!=="drums" && process.argv[3]!=="pool" && process.argv[2] === "full" && fs.existsSync(dir + i + ".done"))
        continue;
      let frames =
        process.argv[2] === "full"
          ? Array.from({ length: cues[i].seconds * 24 }, (_, n) => n)
          : process.argv[3]==="drums"?[60,85,102,125,142,180]:[139];
      for (const f of frames) {
        const data = await p.evaluate(([i, f]) => ext(i, f), [i, f]);
        fs.writeFileSync(
          dir + "v" + (100000 + i * 600 + f) + ".jpg",
          Buffer.from(data, "base64"),
        );
      }
      if (frames.length === cues[i].seconds * 24)
        fs.writeFileSync(dir + i + ".done", "ok");
    }
  } finally {
    await b.close();
  }
})().then(
  () => process.exit(0),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
