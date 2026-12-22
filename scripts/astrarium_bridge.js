export function createStarshipBridge(THREE, canvas, hullParts, shipLengthMeters, exteriorCanvas, routeCanvas, dashboardCanvas) {
  const renderer = new THREE.WebGLRenderer({canvas, alpha: true, antialias: true});
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const ship = new THREE.Group();
  ship.name = "Starship";
  scene.add(ship);

  const hull = new THREE.Group();
  hull.name = "Exterior hull";
  ship.add(hull);
  for (const part of hullParts) {
    if (part.plume || part.vacuumPlume || part.brakePlume || part.key) continue;
    const geometry = new THREE.BufferGeometry();
    const coordinates = Float32Array.from(part.mesh.vertices, value => value * shipLengthMeters);
    geometry.setAttribute("position", new THREE.BufferAttribute(coordinates, 3));
    geometry.computeVertexNormals();
    const color = new THREE.Color(...part.color);
    hull.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({color, metalness: 0.7, roughness: 0.4})));
  }
  // Exterior uses the same source geometry in the flight renderer. Hide it for the interior camera.
  hull.visible = false;

  const bridge = new THREE.Group();
  bridge.name = "Command bridge";
  bridge.position.set(0, 0, -5.5);
  ship.add(bridge);
  const finish = (color, roughness = 0.58, metalness = 0.25) =>
    new THREE.MeshStandardMaterial({color, roughness, metalness});
  const wall = new THREE.MeshStandardMaterial({color: 0xf1f2ef, roughness: 0.65, side: THREE.DoubleSide});
  const floor = finish(0x293440, 0.84, 0.08);
  const upholstery = finish(0xf1f2ef, 0.86, 0.02);
  const furniture = finish(0xe4e9eb, 0.52, 0.08);
  const trim = finish(0x7898a8, 0.35, 0.65);
  const blue = new THREE.MeshBasicMaterial({color: 0x73d6ef});
  const dimBlue = new THREE.MeshBasicMaterial({color: 0x2483a8});
  const panel = new THREE.MeshStandardMaterial({color: 0x102b45, emissive: 0x0a354c, emissiveIntensity: 0.8});
  const amber = new THREE.MeshBasicMaterial({color: 0xf0a456});

  const grainCanvas = document.createElement("canvas");
  grainCanvas.width = 256;
  grainCanvas.height = 128;
  const grainContext = grainCanvas.getContext("2d");
  const grainPixels = grainContext.createImageData(256, 128);
  let seed = 4517;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let y = 0; y < 128; y++) {
    const streak = 174 + 38 * random();
    for (let x = 0; x < 256; x++) {
      const offset = (y * 256 + x) * 4;
      const tone = streak + (random() - 0.5) * 12 + 4 * Math.cos(x / 36 + y);
      grainPixels.data.set([tone, tone + 2, tone + 4, 255], offset);
    }
  }
  grainContext.putImageData(grainPixels, 0, 0);
  function microtexture(sample, repeatX, repeatY, colorTexture = false) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const context = canvas.getContext("2d");
    const pixels = context.createImageData(canvas.width, canvas.height);
    for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) {
      const i = (y * canvas.width + x) * 4;
      const value = sample(x, y, random());
      pixels.data.set([value, value, value, 255], i);
    }
    context.putImageData(pixels, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    if (colorTexture) texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX, repeatY);
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return texture;
  }
  const wallTexture = microtexture((x, y, noise) => 228 + noise * 25, 12, 18);
  const fabric = microtexture((x, y, noise) => {
    const yarn = ((x >> 2) + (y >> 2)) % 2 ? x : y;
    return 176 + 19 * (yarn % 4) + 15 * noise;
  }, 3, 3);
  const deck = microtexture((x, y, noise) => noise > 0.97 ? 142 : 192 + 43 * noise, 15, 26, true);
  wall.bumpMap = wallTexture;
  wall.bumpScale = 0.015;
  upholstery.bumpMap = fabric;
  upholstery.bumpScale = 0.016;
  floor.map = deck;
  floor.bumpMap = deck;
  floor.bumpScale = 0.028;

  const grain = new THREE.CanvasTexture(grainCanvas);
  grain.colorSpace = THREE.SRGBColorSpace;
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.repeat.set(4, 8);
  grain.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const aluminum = new THREE.MeshPhysicalMaterial({color: 0xbfc6cb, map: grain,
    metalness: 0.78, roughness: 0.44, anisotropy: 0.42, side: THREE.DoubleSide});
  const aluminumRibs = new THREE.MeshPhysicalMaterial({color: 0x8fa4ad, metalness: 0.66, roughness: 0.39,
    side: THREE.DoubleSide});

  const reflectionCanvas = document.createElement("canvas");
  reflectionCanvas.width = 256;
  reflectionCanvas.height = 128;
  const lighting = reflectionCanvas.getContext("2d");
  const wash = lighting.createLinearGradient(0, 0, 0, 128);
  wash.addColorStop(0, "#9bacbc");
  wash.addColorStop(0.56, "#4c6370");
  wash.addColorStop(1, "#25303e");
  lighting.fillStyle = wash;
  lighting.fillRect(0, 0, 256, 128);
  lighting.fillStyle = "#f0faff";
  lighting.fillRect(24, 23, 78, 10);
  lighting.fillRect(146, 24, 68, 12);
  lighting.fillStyle = "#b2d2e3";
  lighting.fillRect(119, 66, 95, 7);
  const reflection = new THREE.CanvasTexture(reflectionCanvas);
  reflection.colorSpace = THREE.SRGBColorSpace;
  reflection.mapping = THREE.EquirectangularReflectionMapping;
  scene.environment = reflection;
  scene.environmentIntensity = 0.8;

  function box(parent, material, size, position) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...position);
    mesh.castShadow = material === upholstery || material === furniture;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }

  function rail(parent, material, first, last, width, depth) {
    const a = new THREE.Vector3(...first);
    const b = new THREE.Vector3(...last);
    const direction = b.clone().sub(a);
    const beam = box(parent, material, [width, direction.length(), depth], a.clone().lerp(b, 0.5).toArray());
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
    return beam;
  }

  const screenZ = -5.0, aft = 3.55, radius = 4.5;
  const displayAspect = 16 / 9;
  const screenHalfWidth = 11 * 0.3048 / 2, screenBottom = 1.38;
  const screenTop = screenBottom + 2 * screenHalfWidth / displayAspect;
  const screenCorners = [
    [-screenHalfWidth, screenBottom, screenZ], [screenHalfWidth, screenBottom, screenZ],
    [screenHalfWidth, screenTop, screenZ], [-screenHalfWidth, screenTop, screenZ],
  ];
  function linerPoint(z, angle, inset = 0) {
    return [(radius - inset) * Math.cos(angle), (radius - inset) * Math.sin(angle), z];
  }
  function surface(name, material, rows, columns, point) {
    const coordinates = [], uv = [], indices = [];
    for (let row = 0; row <= rows; row++) for (let column = 0; column <= columns; column++) {
      const v = row / rows, u = column / columns;
      coordinates.push(...point(u, v));
      uv.push(u, v);
      if (row < rows && column < columns) {
        const a = row * (columns + 1) + column, b = a + columns + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(coordinates, 3));
    geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.receiveShadow = true;
    bridge.add(mesh);
  }
  const lerp = THREE.MathUtils.lerp;
  const constant = value => () => value;
  const starboardFloor = constant(0), portFloor = constant(Math.PI);
  function section(name, material, start, end, low, high, inset = 0, rows = 24) {
    surface(name, material, rows, 72, (u, v) => {
      const z = lerp(start, end, v);
      return linerPoint(z, lerp(low(z), high(z), u), inset);
    });
  }
  const ceilingEdge = 0.68;
  section("Brushed aluminum ceiling", aluminum, screenZ, aft,
    constant(ceilingEdge), constant(Math.PI - ceilingEdge));
  section("White starboard wall", wall, screenZ, aft, starboardFloor, constant(ceilingEdge));
  section("White port wall", wall, screenZ, aft, constant(Math.PI - ceilingEdge), portFloor);
  for (const z of [-2.7, -0.65, 1.4, 3.0]) {
    section("Ceiling hoop", aluminumRibs, z - 0.05, z + 0.05,
      constant(ceilingEdge), constant(Math.PI - ceilingEdge), 0.044, 4);
  }

  function bulkheadOutline(z) {
    const shape = new THREE.Shape();
    for (let i = 0; i <= 72; i++) {
      const [x, y] = linerPoint(z, Math.PI * i / 72);
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    return shape;
  }
  const forwardWall = bulkheadOutline(screenZ);
  const opening = new THREE.Path(screenCorners.map(([x, y]) => new THREE.Vector2(x, y)));
  opening.closePath();
  forwardWall.holes.push(opening);
  for (const [name, outline, z] of [
    ["Forward bulkhead", forwardWall, screenZ], ["Aft bulkhead", bulkheadOutline(aft), aft],
  ]) {
    const bulkhead = new THREE.Mesh(new THREE.ShapeGeometry(outline), wall);
    bulkhead.name = name;
    bulkhead.position.z = z;
    bulkhead.receiveShadow = true;
    bridge.add(bulkhead);
  }

  const feedCanvas = document.createElement("canvas");
  feedCanvas.width = 768;
  feedCanvas.height = Math.round(feedCanvas.width * (screenTop - screenBottom) / (2 * screenHalfWidth));
  const feed = feedCanvas.getContext("2d", {alpha: false});
  const feedTexture = new THREE.CanvasTexture(feedCanvas);
  feedTexture.colorSpace = THREE.SRGBColorSpace;
  const displaySurface = new THREE.MeshBasicMaterial({map: feedTexture, toneMapped: false});
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2 * screenHalfWidth, screenTop - screenBottom),
    displaySurface);
  screen.name = "Flat digital viewport";
  screen.userData.display = "viewport";
  screen.position.set(0, (screenTop + screenBottom) / 2, screenZ);
  bridge.add(screen);
  for (let i = 0; i < screenCorners.length; i++) {
    rail(bridge, panel, screenCorners[i], screenCorners[(i + 1) % screenCorners.length], 0.055, 0.08);
  }
  function monitorAt(name, displayId, x, y, width, source, z = screenZ + 0.046, parent = bridge) {
    const height = width / displayAspect;
    const monitor = new THREE.Group();
    monitor.name = name;
    monitor.userData.display = displayId;
    monitor.position.set(x, y, z);
    parent.add(monitor);
    box(monitor, panel, [width + 0.12, height + 0.11, 0.08], [0, 0, 0]);
    const texture = new THREE.CanvasTexture(source);
    texture.colorSpace = THREE.SRGBColorSpace;
    const display = new THREE.Mesh(new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({map: texture, toneMapped: false}));
    display.position.z = 0.045;
    monitor.add(display);
    return {monitor, texture};
  }
  const dashboard = monitorAt("Dashboard display above viewport", "dashboard", 0, 3.84, 1.72, dashboardCanvas);
  surface("Tapered bridge deck", floor, 14, 20, (u, v) => {
    const z = lerp(screenZ, aft, v);
    return [lerp(-radius, radius, u), 0, z];
  });
  for (const sign of [-1, 1]) {
    rail(bridge, trim, [sign * 2.8, 1.08, 1.7], [sign * 2.8, 1.08, -1.6], 0.06, 0.06);
  }

  function chair(name, x, z) {
    const seat = new THREE.Group();
    seat.name = name;
    seat.position.set(x, 0, z);
    bridge.add(seat);
    box(seat, furniture, [0.40, 0.32, 0.43], [0, 0.18, 0.08]);
    box(seat, upholstery, [0.62, 0.16, 0.62], [0, 0.40, -0.025]);
    box(seat, upholstery, [0.62, 0.70, 0.14], [0, 0.76, 0.27]).rotation.x = -0.12;
    for (const sign of [-1, 1]) {
      box(seat, furniture, [0.11, 0.105, 0.54], [sign * 0.365, 0.64, -0.04]);
      box(seat, dimBlue, [0.018, 0.024, 0.19], [sign * 0.365, 0.697, -0.11]);
    }
    return seat;
  }
  const captain = chair("Captain’s chair", 0, 0.60);
  chair("Helm chair", -1.22, -0.64);
  chair("Navigation chair", 1.15, -0.70);

  function console(x, z, name, displayId, source) {
    box(bridge, furniture, [0.75, 0.88, 0.43], [x, 0.46, z]);
    const desk = new THREE.Group();
    desk.position.set(x, 1.0, z - 0.05);
    desk.rotation.x = -0.22;
    bridge.add(desk);
    box(desk, furniture, [1.03, 0.11, 0.56], [0, 0, 0]);
    box(desk, panel, [0.82, 0.015, 0.31], [0, 0.061, -0.05]);
    for (let i = 0; i < 7; i++) box(desk, i === 6 ? amber : blue,
      [0.055, 0.014, 0.018], [-0.30 + i * 0.10, 0.069, 0.15]);
    return monitorAt(name, displayId, 0, 0.355, 0.85, source, -0.16, desk);
  }
  const exterior = console(-1.22, -1.48, "Exterior monitor below viewport", "exterior", exteriorCanvas);
  const routeMap = console(1.15, -1.48, "Flight path monitor below viewport", "route", routeCanvas);
  box(bridge, furniture, [1.03, 0.09, 0.36], [0, 1.075, 0.66]);
  box(bridge, panel, [0.94, 0.07, 0.30], [0, 1.12, 0.66]);

  const diffuser = new THREE.MeshStandardMaterial({color: 0xfff5e5, emissive: 0xffebcf,
    emissiveIntensity: 2.5, roughness: 0.32});
  for (const angle of [0.92, Math.PI - 0.92]) {
    for (const [start, end] of [[-4.82, -2.82], [-2.55, -0.80], [-0.50, 1.27], [1.55, 2.83]]) {
      rail(bridge, aluminumRibs, linerPoint(start, angle, 0.08), linerPoint(end, angle, 0.08), 0.16, 0.13);
      rail(bridge, diffuser, linerPoint(start + 0.04, angle, 0.16),
        linerPoint(end - 0.04, angle, 0.16), 0.09, 0.066);
    }
  }
  scene.add(new THREE.HemisphereLight(0xdbeaff, 0x8b8078, 1.15));
  const overhead = new THREE.DirectionalLight(0xffeed6, 2.1);
  overhead.position.set(-2.3, 3.85, -5.1);
  overhead.target.position.set(0, 0, -6.2);
  overhead.castShadow = true;
  overhead.shadow.mapSize.set(1024, 1024);
  Object.assign(overhead.shadow.camera, {left: -4.5, right: 4.5, bottom: -5, top: 5, near: 0.2, far: 13});
  overhead.shadow.camera.updateProjectionMatrix();
  overhead.shadow.normalBias = 0.025;
  overhead.shadow.intensity = 0.7;
  const screenFill = new THREE.PointLight(0x9bcfff, 15, 9);
  screenFill.position.set(0, 2.45, -10.15);
  scene.add(overhead, overhead.target, screenFill);
  const camera = new THREE.PerspectiveCamera(60, 1, 0.027, 50);
  const helmEye = new THREE.Vector3(-1.22, 1.52, -0.83);
  const captainEye = captain.position.clone().add(new THREE.Vector3(0, 1.58, -0.26));
  const eye = new THREE.Vector3();
  const aim = new THREE.Vector3();
  const probe = new THREE.Vector3();
  let width, height, ratio, nextFeedFrame = 0;
  const viewOrigin = new THREE.Vector3();
  const viewDirection = new THREE.Vector3();
  const displayOrder = [3, 2, 1, 0];
  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  return {
    ship, bridge, camera, viewportDisplay: feedCanvas,
    displayAt(x, y) {
      pointer.set(x / width * 2 - 1, 1 - y / height * 2);
      ray.setFromCamera(pointer, camera);
      for (const hit of ray.intersectObject(bridge, true)) {
        let node = hit.object, id;
        while (node !== bridge && node.visible) {
          id ??= node.userData.display;
          node = node.parent;
        }
        if (node === bridge) return id;
      }
      return undefined;
    },
    updateDashboard() {
      dashboard.texture.needsUpdate = true;
    },
    updateMonitors(exteriorVisible, exteriorRefreshed, routeRefreshed) {
      exterior.monitor.visible = exteriorVisible;
      if (exteriorRefreshed) exterior.texture.needsUpdate = true;
      if (routeRefreshed) routeMap.texture.needsUpdate = true;
    },
    updateViewport(source, now) {
      if (now >= nextFeedFrame) {
        nextFeedFrame = now + 40;
        const crop = Math.min(source.width / feedCanvas.width, source.height / feedCanvas.height);
        const w = feedCanvas.width * crop, h = feedCanvas.height * crop;
        feed.drawImage(source, (source.width - w) / 2, (source.height - h) / 2,
          w, h, 0, 0, feedCanvas.width, feedCanvas.height);
        feedTexture.needsUpdate = true;
      }
    },
    render(seat, yaw, pitch, viewportWidth, viewportHeight, pixelRatio) {
      if (width !== viewportWidth || height !== viewportHeight || ratio !== pixelRatio) {
        width = viewportWidth;
        height = viewportHeight;
        ratio = pixelRatio;
        renderer.setPixelRatio(ratio);
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(height / (1.22 * Math.min(width, height))));
        camera.updateProjectionMatrix();
      }
      eye.copy(helmEye).lerp(captainEye, seat);
      bridge.localToWorld(camera.position.copy(eye));
      aim.set(eye.x + Math.sin(yaw) * Math.cos(pitch), eye.y + Math.sin(pitch),
        eye.z - Math.cos(yaw) * Math.cos(pitch));
      camera.lookAt(bridge.localToWorld(aim));
      renderer.render(scene, camera);
      camera.getWorldDirection(viewDirection);
      const corners = [];
      for (const index of displayOrder) {
        probe.fromArray(screenCorners[index]);
        bridge.localToWorld(probe);
        if (viewOrigin.copy(probe).sub(camera.position).dot(viewDirection) <= camera.near) return null;
        probe.project(camera);
        corners.push([(probe.x + 1) * width / 2, (1 - probe.y) * height / 2]);
      }
      return corners;
    },
  };
}
