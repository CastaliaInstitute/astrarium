// Two matching curtain bays and a larger cloth for Lula's shadow.
module.exports = async function installTheatre() {
  const T = await import("/vendor/three.module.js");
  const { createNautilus, hullLengthScale } =
    await import("/models/aluminum-saucer.js");
  const {fabric}=await import("/cloth.js");window.buildTheatre = (scene, stage, cast, lula, wings, halo) => {
    const S = T.MathUtils.smoothstep,
      { sin, cos, PI } = Math;
    const group = (p, x = 0, y = 0, z = 0) => {
      const g = new T.Group();
      p.add(g);
      g.position.set(x, y, z);
      return g;
    };
    const material = (color, metalness = 0) =>
      new T.MeshStandardMaterial({
        color,
        metalness,
        roughness: 0.58,
        side: T.DoubleSide,
      });
    const gold = material(0xf6ba51, 0.48),
      bark = material(0x672d35),
      velvet = material(0x9a1639),
      blue = material(0x123650);
    const box = new T.BoxGeometry(),
      sphere = new T.SphereGeometry(1, 20, 12);
    function form(p, g, m, x, y, z, w, h, d) {
      const o = new T.Mesh(g, m);
      p.add(o);
      o.position.set(x, y, z);
      o.scale.set(w, h, d);
      return o;
    }
    const proscenium = group(scene, 0, 0, 3.6);
    const bays = [];
    for (const side of [-1, 1]) {
      const bay = group(proscenium, side * 1.38, 0, 0);
      form(bay, box, blue, 0, 1.32, -0.37, 2.48, 2.21, 0.08);
      form(bay, box, bark, 0, 0.19, 0, 2.59, 0.29, 0.94);
      form(bay, box, gold, 0, 0.28, 0.481, 2.6, 0.038, 0.02);
      form(bay, box, bark, 0, 2.44, 0, 2.6, 0.19, 0.5);
      const doors = [];
      for (const sign of [-1, 1]) {
        const drape = group(bay, sign * 1.15, 0, 0.35);
        const cloth = new T.PlaneGeometry(1.16, 2.06, 64, 14),
          v = cloth.attributes.position;
        for (let n = 0; n < v.count; n++) {
          const x = v.getX(n) + 0.58,
            y = v.getY(n);
          v.setXYZ(
            n,
            -sign * x,
            y + 0.023 * cos(25 * x),
            0.046 * cos(25 * x) + 0.022 * sin(15 * x + y),
          );
        }
        cloth.computeVertexNormals();
        form(drape, cloth, velvet, 0, 1.35, 0, 1, 1, 1);
        form(drape, box, gold, -sign * 1.15, 1.35, 0.052, 0.025, 2.05, 0.022);
        form(drape, box, gold, -sign * 0.58, 0.41, 0.079, 1.16, 0.035, 0.019);
        doors.push(drape);
        form(bay, box, bark, sign * 1.19, 1.28, 0.3, 0.12, 2.28, 0.16);
        for (let y of [0.38, 0.48, 2.24, 2.33])
          form(bay, box, gold, sign * 1.19, y, 0.3, 0.17, 0.052, 0.2);
        for (let n = 0; n < 3; n++)
          form(
            bay,
            sphere,
            velvet,
            sign * (0.21 + n * 0.395),
            2.38,
            0.41,
            0.32,
            0.185,
            0.1,
          );
      }
      const button = form(bay, box, gold, 0, 2.41, 0.55, 0.21, 0.21, 0.041);
      button.rotation.z = PI / 4;
      bays.push({ bay, doors, button });
    }
    const boat = createNautilus();
    boat.setPaint("nautilus");
    boat.setUnderway(false);
    boat.updateLandingGear(false);
    boat.ship.scale.x = hullLengthScale;
    boat.ship.rotation.y = PI - 0.26;
    const bounds = new T.Box3().setFromObject(boat.ship),
      size = bounds.getSize(new T.Vector3()),
      center = bounds.getCenter(new T.Vector3());
    const tiny = group(proscenium, 1.38, 1.3, 0);
    boat.ship.position.sub(center);
    tiny.add(boat.ship);
    tiny.scale.setScalar(1.99 / size.x);
    const spot = new T.PointLight(0xffdfad, 4, 5);
    spot.position.set(0, 3, 2.4);
    proscenium.add(spot);
    const screen = group(scene, 0, 0, 2.43);
    const cloth = new T.PlaneGeometry(6.95, 3.56, 100, 30),
      p = cloth.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, 0.022 * sin(17 * p.getX(i)));
    cloth.computeVertexNormals();
    const {gauze}=fabric()
    const spool=group(proscenium,1.38,.81,.22)
    form(spool,box,gold,0,0,0,1.39,.24,.12)
    form(spool,new T.PlaneGeometry(1.32,.22),gauze,0,0,.072,1,1,1)
    for(let dx of [-.71,.71])form(spool,sphere,velvet,dx,0,0,.087,.142,.09)
    const silk = material(0xffc36c);
    silk.emissive.set(0xffb435);
    form(screen, cloth, gauze, 0, 1.88, 0, 1, 1, 1);
    for (const x of [-3.45, 3.45])
      form(screen, box, bark, x, 1.82, 0, 0.14, 3.65, 0.12);
    for (const y of [0.21, 3.54]) {
      form(screen, box, bark, 0, y, 0.055, 6.9, 0.04, 0.04);
      for (let x = -3.25; x < 3.4; x += 0.26)
        form(
          screen,
          box,
          gold,
          x,
          y + (y < 1 ? 0.11 : -0.11),
          0.066,
          0.088,
          0.088,
          0.02,
        ).rotation.z = PI / 4;
    }
    const silhouette = lula.clone(true),
      dark = new T.MeshBasicMaterial({ color: 0x3d1834, side: T.DoubleSide });
    const pairs = [];
    function pair(a, b) {
      pairs.push([a, b]);
      a.children.forEach((child, i) => pair(child, b.children[i]));
    }
    pair(lula, silhouette);
    silhouette.traverse((o) => {
      if (o.isMesh) o.material = window.paperShadow(o, dark);
      else if (o.isLight || o.isSprite) o.visible = false;
    });
    const projection = group(screen, 0, 0, 0.1);
    projection.add(silhouette);
    const torch = group(cast[1].head, 0, 0.42, 0.026);
    form(
      torch,
      sphere,
      new T.MeshBasicMaterial({ color: 0xfffbb1 }),
      0,
      0,
      0,
      0.058,
      0.058,
      0.058,
    );
    halo(torch, 0xffff9d, 0.46, 0.94);
    const beam = new T.Mesh(
      new T.ConeGeometry(1, 1, 44, 1, true),
      new T.MeshBasicMaterial({
        color: 0xfff5aa,
        transparent: true,
        opacity: 0.115,
        depthWrite: false,
        side: T.DoubleSide,
        blending: T.AdditiveBlending,
      }),
    );
    scene.add(beam);
    const up = new T.Vector3(0, 1, 0);
    return (t) => {
      const show = t >= 100 && t < 137,
        dance = t >= 137 && t < 170;
      proscenium.visible = show;
      screen.visible = dance;
      torch.visible = beam.visible = dance && t >= 140.6;
      if (show) {
        stage.position.set(0, 0, 3.6);
        lula.visible = false;
        cast.forEach(({ root, shadow }, j) => {
          root.visible = j === 0 && t >= 123.4;
          shadow.visible = false;
        });
        const finn = cast[0].root;
        finn.position.set(-1.38, 0.35, 0.02);
        finn.rotation.y = 0.12;
        finn.scale.setScalar(1.28);
        const open = [S(t, 123.4, 124.7), S(t, 130.3, 131.8)];
        bays.forEach(({ bay, doors, button }, i) => {
          const dt = t - [108.65, 113.35][i];
          const tap =
            dt >= 0 && dt < 1.82 ? sin((PI * (dt % 0.455)) / 0.455) : 0;
          doors.forEach((o) => (o.scale.x = 1 - 0.91 * open[i] - 0.12 * tap));
          button.scale.setScalar(0.21 + 0.125 * tap);
          bay.position.y = 0.105 * tap;
        });
        tiny.position.y = 1.36 + 0.066 * sin(3 * t);
        tiny.visible = t > 130.25;spool.visible=t>130.25;spool.position.y=.82+.066*sin(3*t);
        proscenium.position.y = -3.7 * S(t, 135.8, 137);
      } else
        cast.forEach(({ root, shadow }) => {
          root.visible = shadow.visible = true;
        });
      if (dance) {
        const lit = S(t, 140.6, 141.5),
          amount = S(t, 156, 157);
        gauze.color.setScalar(.52+.48*lit);
        screen.position.y =
          3.7 * (1 - S(t, 136.9, 138.8)) + 3.7 * S(t, 168.7, 170);
        const phase = ((t - (t < 156 ? 148.45 : 157.2)) * PI) / 0.455;
        const x = -0.62 + 0.21 * sin(phase * 0.25),
          y = 1.74 + 0.064 * sin(phase * 0.5);
        lula.position.set(x, y, -0.73);
        lula.rotation.z = 0.29 * cos(phase * 0.5);
        lula.scale.setScalar(1.02 + 0.18 * amount);
        wings.forEach(
          (w, k) =>
            (w.rotation.z =
              (k < 2 ? -1 : 1) * (0.24 + 0.36 * amount) * sin(phase)),
        );
        for (const [a, b] of pairs.slice(1)) b.quaternion.copy(a.quaternion);
        silhouette.quaternion.copy(lula.quaternion);
        const source = torch.getWorldPosition(new T.Vector3()),
          insect = lula.getWorldPosition(new T.Vector3());
        const magnification = (source.z - 2.56) / (source.z - insect.z);
        const projected = source.clone().lerp(insect, magnification);
        projection.position.set(projected.x, projected.y, 0.13);
        const radius = lula.scale.x * magnification;
        projection.scale.set(radius, radius, 0.08);
        projection.visible = lit > 0.05;
        const apex = torch.getWorldPosition(new T.Vector3()),
          end = projection.getWorldPosition(new T.Vector3());
        beam.position.lerpVectors(apex, end, 0.5);
        beam.scale.set(1.26, apex.distanceTo(end), 1.26);
        beam.quaternion.setFromUnitVectors(up, apex.sub(end).normalize());
        beam.material.opacity = 0.091 * lit;
      }
    };
  };
};
