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
      async ({ faces, phrases }) => {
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
        const lamp = light(ground.group, 0.38);
        lamp.position.set(-6.85, ground.ground(-14.7, 17.6) + 3.9, 17.6);
        window.capture = (i) => {
          const t = i / 24,
            night = t >= 86 && t < 178,
            dawn = t >= 178 && t < 186,
            end = t >= 208;
          const ease = (a, b) => S(t, a, b),
            pulse = (a, b) => ease(a, a + 0.42) * (1 - ease(b - 0.42, b));
          const wave =
            pulse(8.5, 10.5) +
            pulse(16.7, 20.8) +
            pulse(213, 217.8) +
            pulse(124, 127);
          const count = pulse(141, 145),
            hide = pulse(90, 94),
            walk = night ? ease(175.6, 177.8) : 0;
          const small = pulse(148.25, 155.5),
            large = pulse(157, 164.8) + pulse(208, 212.9),
            flap = small + large;
          const beatPhase =
            (PI * (t - (end ? 208.4 : small ? 148.45 : 157.2))) / 0.455;
          function playAlong(name, step) {
            const start = phrases[name].find(
              (at) => t >= at && t < at + 4 * step,
            );
            if (start === undefined) return 0;
            const u = (t - start) / step;
            return (
              sin(PI * (name === "aleia" && u >= 2 ? (u - 2) / 2 : u % 1)) ** 2
            );
          }
          const rootScene = night ? world.scene : day;
          if (stage.parent !== rootScene) rootScene.add(stage);
          stage.rotation.y = 0;
          if (night) stage.position.set(0, 0.1, 4.3 - 3.9 * walk);
          else if (dawn) {
            stage.position.set(-32, 0, 78);
            stage.rotation.y = -0.39;
          } else {
            stage.position.set(0, ground.ground(0, 17), 17);
            stage.rotation.y = PI / 2;
          }
          cast.forEach(
            ({ root, arms, eyes, ears, body, head, legs, shadow }, j) => {
              const x = (j - 1) * 0.99,
                voice = Math.max(
                  faces[i][j],
                  j === 1
                    ? playAlong("mimo", 0.275)
                    : j === 2
                      ? playAlong("aleia", 0.4) * 0.8
                      : 0,
                  j === 0 && t >= 11 && t < 12.82
                    ? 0.74 * Math.sin((PI * (t - 11)) / 0.455) ** 2
                    : 0,
                ),
                bounce = pulse(143, 144.4) * (j === 0 ? 0.22 : 0.05);
              const f = sin(t * 10 + j) * pulse(175.6, 178);
              root.scale.setScalar([1.12, 0.87, 0.95][j]);
              root.position.set(
                x * (1 - 0.19 * pulse(93, 99)),
                0.028 * Math.abs(f) +
                  0.065 * flap * Math.abs(cos(beatPhase)) +
                  bounce +
                  0.012 * sin(t * 3 + j),
                j === 1 ? 0.15 : 0,
              );
              if (!night && !dawn)
                root.position.y +=
                  ground.ground(0, 17 - root.position.x) - ground.ground(0, 17);
              shadow.position.set(
                root.position.x,
                (!night && !dawn
                  ? ground.ground(0, 17 - root.position.x) -
                    ground.ground(0, 17)
                  : 0) + 0.018,
                root.position.z,
              );
              shadow.scale.set(0.36, 0.006, 0.22);
              root.rotation.y =
                -x * (0.25 + 0.45 * hide) +
                (j === 2 ? -1 : 1) * PI * ease(174.9, 176.3) * (night ? 1 : 0);
              const search = hide * sin(2.1 * t + j * 0.5);
              head.rotation.y =
                search * 0.51 + 0.095 * sin(2 * t + j) - x * 0.21 * count;
              head.rotation.z = 0.055 * cos(2 * t + j) + 0.24 * hide * x;
              head.rotation.x =
                -0.09 - 0.21 * count + 0.04 * cos(t * 4 + j) + 0.1 * voice;
              body.rotation.z =
                flap * 0.11 * cos(beatPhase * 0.5) +
                0.034 * sin(t * 2 + j) +
                x * 0.08 * hide +
                0.13 * voice;
              mouths[j].scale.y = 0.004 + 0.038 * voice;
              for (let k = 0; k < 2; k++) {
                const side = k ? 1 : -1;
                eyes[k].scale.y =
                  0.048 *
                  (1 -
                    0.95 * Math.pow(Math.max(0, cos(1.72 * t + j * 2)), 170));
                if (j === 0)
                  ears[k].rotation.z =
                    side * (0.12 + 0.08 * cos(4 * t) + 0.24 * hide);
                arms[k].rotation.z =
                  side *
                  (0.34 +
                    0.13 * sin(t * 2 + j) +
                    (k === (j === 2 ? 1 : 0)
                      ? wave * (1.85 + 0.39 * sin(t * 8 + j))
                      : 0) +
                    count * (k === 1 ? 1.6 : 0) +
                    0.8 * bounce +
                    flap * (1.08 + (0.28 + 0.54 * large) * sin(beatPhase)));
                arms[k].rotation.x = -0.25 + f * side * 0.56;
                legs[k].rotation.x = -f * side * 0.57;
              }
            },
          );
          let lx = 0.43 * sin(t * 1.63),
            ly = 1.75 + 0.12 * sin(t * 2.7);
          if (t < 23) {
            lx = 2.9 - 2.9 * ease(13, 15) + lx * 0.65;
            ly -= 0.19;
          }
          if (night) {
            lx = lx * (1 - count) + 1.38 * count;
            ly -= 0.15 * hide;
          }
          lula.visible = t >= 14;
          lula.position.set(
            lx,
            ly - 1.18 * hide + 0.52 * pulse(121, 124),
            0.21 - hide * 1.1,
          );
          lula.rotation.z = 0.16 * cos(t * 3);
          lula.scale.setScalar(1.12 + 0.21 * pulse(123.9, 126));
          wings.forEach(
            (w, k) =>
              (w.rotation.z =
                (k < 2 ? -1 : 1) *
                (0.52 * sin(t * 25) * (1 - flap) +
                  flap * 0.7 * sin(beatPhase))),
          );
          direct(t);
          drawPaper();
          lula.position.y += 0.083 * playAlong("lula", 0.255);
          if (night) {
            world.go(t - 86);
            world.draw(
              r,
              (t - 86) * 1000,
              16 / 9,
              0,
              0.09,
              t >= 100 && t < 170 ? 0.77 : 0.745 + 0.04 * sin(t * 0.7),
              ship,
            );
          } else {
            site.visible = dawn;
            ground.group.visible = !dawn;
            if (dawn) {
              c.position.set(-34, 1.5, 83);
              c.lookAt(-32, 1.46, 78);
            } else {
              c.position.set(
                3.4 + 0.22 * cos(t * 0.75),
                ground.ground(0, 17) + 1.22,
                17,
              );
              c.lookAt(0, ground.ground(0, 17) + 0.99, 17);
            }
            r.render(day, c);
          }
          return r.domElement.toDataURL("image/jpeg", 0.95).split(",")[1];
        };
      },
      {
        faces: JSON.parse(fs.readFileSync(renderRoot + "/dance/faces.json")),
        phrases: require("./phrases.json"),
      },
    );
    await p.waitForTimeout(400);
    for (const [a, z] of [
      [8, 23],
      [86, 186],
      [208, 218],
    ])
      for (let i = a * 24; i < z * 24; i++) {
        if(process.argv[2]==="cloth"&&(i<100*24||i>=170*24))continue;
        if (
          !process.argv[2] &&
          ![
            9, 12, 15, 17, 21, 88, 94, 99, 105, 108, 112, 119, 124.75, 128, 132,
            135, 138, 141, 143, 149, 152, 158, 166, 175, 180, 210, 216, 162,
          ].includes(i / 24)
        )
          continue;
        const data = await p.evaluate((i) => capture(i), i);
        fs.writeFileSync(
          renderRoot + "/dance/a" + (10000 + i) + ".jpg",
          Buffer.from(data, "base64"),
        );
      }
  } finally {
    await b.close();
  }
})().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
