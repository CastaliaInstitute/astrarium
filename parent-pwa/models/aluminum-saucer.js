import { rearStationX } from './nautilus-layout.js';
import * as THREE from '../vendor/three.module.js';
import { buildSaucerBoarding, cutBoardingOpening } from './saucer-boarding.js?v=4';
import { defaultSaucerPaint, saucerPaintPresets } from '../saucer-paint.js?v=444';

// Local axes: +X is forward, +Y is up.
const canopyCenter = [-.04, .22, 0];
const canopyRadii = [1.68, 1.28, 1.16];
export const hullLengthScale = 1.30;
const feetPerUnit = 14.35;
export const hullMetresPerUnit = feetPerUnit * .3048;
const deckHeight = .33;
export const wheelClearance = .95;
export const gimbalLimitDegrees = 20;

function buildLandingGear(brass, aluminum, tireMaterial) {
  const gear = new THREE.Group();
  gear.name = 'Retractable landing gear';
  const wheelRadius = .145;
  const tire = new THREE.CylinderGeometry(wheelRadius, wheelRadius, .092, 24);
  const hub = new THREE.CylinderGeometry(.074, .074, .104, 20);
  const strut = new THREE.CylinderGeometry(.032, .046, 1, 12);
  const axle = new THREE.CylinderGeometry(.026, .026, .245, 12);
  const bays = [[1.20, -.44, 0], [-1.16, -.36, -.65], [-1.16, -.36, .65]].map(([x, y, z], index) => {
    const pivot = new THREE.Group();
    pivot.name = ['Nose gear', 'Port main gear', 'Starboard main gear'][index];
    pivot.position.set(x, y, z);
    gear.add(pivot);

    const piston = new THREE.Mesh(strut, aluminum);
    const wheelCarrier = new THREE.Group();
    wheelCarrier.scale.x = 1 / hullLengthScale;
    const wheels = new THREE.Group();
    wheelCarrier.add(wheels);
    pivot.add(piston, wheelCarrier);
    const spindle = new THREE.Mesh(axle, brass);
    spindle.rotation.x = Math.PI / 2;
    wheels.add(spindle);
    for (const side of [-1, 1]) {
      const tyre = new THREE.Mesh(tire, tireMaterial);
      const wheelHub = new THREE.Mesh(hub, brass);
      tyre.rotation.x = wheelHub.rotation.x = Math.PI / 2;
      tyre.position.z = wheelHub.position.z = side * .075;
      wheels.add(tyre, wheelHub);
    }
    return { x, y, z, piston, wheelCarrier, wheels };
  });

  let extension = 1;
  function update(deployed, dt = Infinity, contact = () => -wheelClearance, rollingSpeed = 0) {
    extension = deployed ? Math.min(1, extension + dt / .85) : Math.max(0, extension - dt / .85);
    gear.visible = extension > 0;
    if (!gear.visible) return;
    const travel = THREE.MathUtils.smoothstep(extension, 0, 1);
    for (const { x, y, z, piston, wheelCarrier, wheels } of bays) {
      const extended = Math.min(-.10, contact(x, z) + wheelRadius - y);
      wheelCarrier.position.y = THREE.MathUtils.lerp(0, extended, travel);
      if (rollingSpeed) wheels.rotation.z = (wheels.rotation.z - rollingSpeed * dt / wheelRadius) % (2 * Math.PI);
      piston.scale.y = Math.max(.001, -wheelCarrier.position.y);
      piston.position.y = wheelCarrier.position.y / 2;
    }
  }

  update(true);
  return { gear, update };
}
function buildPropeller(pod, side, housing, metal, bladeMaterial) {
  const assembly = new THREE.Group();
  assembly.name = side < 0 ? 'Port propeller assembly' : 'Starboard propeller assembly';
  assembly.position.x = -.58;
  assembly.visible = false;
  pod.add(assembly);

  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(.088, .109, .74, 18), housing);
  sleeve.rotation.z = Math.PI / 2;
  sleeve.position.x = .36;
  assembly.add(sleeve);

  const guard = new THREE.Mesh(new THREE.TorusGeometry(.277, .026, 9, 44), metal);
  guard.rotation.y = Math.PI / 2;
  assembly.add(guard);
  const spokeGeometry = new THREE.BoxGeometry(.033, .213, .026);
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Group();
    spoke.rotation.x = Math.PI / 3 + i * Math.PI * 2 / 3;
    const support = new THREE.Mesh(spokeGeometry, housing);
    support.position.set(.043, .150, 0);
    spoke.add(support);
    assembly.add(spoke);
  }

  const rotor = new THREE.Group();
  rotor.name = 'Propeller rotor';
  assembly.add(rotor);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(.084, 16, 12), housing);
  hub.scale.x = 1.37;
  rotor.add(hub);
  const blades = new THREE.SphereGeometry(1, 14, 10);
  for (let i = 0; i < 3; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.x = (i / 3) * Math.PI * 2;
    const blade = new THREE.Mesh(blades, bladeMaterial);
    blade.position.y = .146;
    blade.scale.set(.023, .118, .058);
    blade.rotation.set(.27 * side, -.43 * side, .17 * side);
    pivot.add(blade);
    rotor.add(pivot);
  }
  return { assembly, rotor, side };
}

const cockpitLengthFeet = 35;
const cockpitWidthFeet = 20;
const deckLength = cockpitLengthFeet / (feetPerUnit * hullLengthScale);
const deckWidth = cockpitWidthFeet / feetPerUnit;
const windows = [
  { name: 'Starboard window', from: .75, to: 1.81, top: .59, bottom: 1.39 },
  { name: 'Windshield', from: 1.92, to: 4.36, top: .59, bottom: 1.41 },
  { name: 'Port window', from: 4.47, to: 5.53, top: .59, bottom: 1.39 }
];

// Both sides of the cabin use the same ellipsoid and pane boundaries.
function buildCanopy(panelMaterial, windowMaterial, trimMaterial = panelMaterial) {
  const canopy = new THREE.Group();
  canopy.name = 'Canopy';
  // The canopy meets the main hull above the belly. Its hidden lower cap would cover the hatch.
  const hullJoin = Math.acos((.02 - canopyCenter[1]) / canopyRadii[1]);
  function patch(from, to, top, bottom, material, name) {
    bottom = Math.min(bottom, hullJoin);
    if (top >= bottom) return;
    const geometry = new THREE.SphereGeometry(1, Math.ceil((to - from) * 16), 28,
      from, to - from, top, bottom - top);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.position.set(...canopyCenter);
    mesh.scale.set(...canopyRadii);
    canopy.add(mesh);
  }
  patch(0, windows[0].from, 0, Math.PI, panelMaterial, 'Starboard aft cabin wall');
  let last = windows[0].from;
  for (const { name, from, to, top, bottom } of windows) {
    if (from > last) patch(last, from, 0, Math.PI, trimMaterial, 'Canopy pillar');
    patch(from, to, 0, top, panelMaterial, 'Canopy roof');
    patch(from, to, bottom, bottom + .045, trimMaterial, 'Window sill');
    patch(from, to, bottom + .045, Math.PI, panelMaterial, 'Lower cabin shell');
    patch(from, to, top, bottom, windowMaterial, name);
    last = to;
  }
  patch(last, Math.PI * 2, 0, Math.PI, panelMaterial, 'Aft cabin wall');
  return canopy;
}

function buildCockpitFurniture(includeScience) {
  const furniture = new THREE.Group();
  furniture.name = 'Four-seat cockpit furniture';
  const base = new THREE.MeshStandardMaterial({ color: 0x29313a, roughness: .64 });
  const upholstery = new THREE.MeshStandardMaterial({ name: 'Seat upholstery', color: 0xf3f5f6, roughness: .85 });
  const silver = new THREE.MeshStandardMaterial({ color: 0xc5ced5, metalness: .28, roughness: .47 });
  const screen = new THREE.MeshBasicMaterial({ color: 0x102433 });
  function box(parent, name, material, size, position) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.name = name;
    mesh.position.set(...position);
    parent.add(mesh);
    return mesh;
  }

  for (const [row, x] of [['Front', .42], ['Rear', -.43]]) {
    for (const [side, z] of [['left', -.31], ['right', .31]]) {
      const seat = new THREE.Group();
      seat.name = `${row} ${side} seat`;
      seat.position.set(x, 0, z);
      furniture.add(seat);
      box(seat, 'Seat pedestal', silver, [.23, .105, .19], [0, .38, 0]);
      box(seat, 'Seat cushion', upholstery, [.29, .085, .25], [.02, .465, 0]);
      box(seat, 'Seat back', upholstery, [.065, .245, .25], [-.136, .57, 0]).rotation.z = .11;
      box(seat, 'Headrest', upholstery, [.075, .065, .155], [-.15, .715, 0]);
      for (const arm of [-1, 1]) {
        box(seat, 'Armrest', upholstery, [.18, .045, .038], [-.03, .54, arm * .142]);
      }
    }
  }

  const dashboard = new THREE.Group();
  dashboard.name = 'Flight dashboard';
  furniture.add(dashboard);
  const halfSpan = .89;
  const scienceSweep = z => includeScience ? THREE.MathUtils.smoothstep(Math.abs(z), .456, .88) : 0;
  const consoleFront = z => 1.015 - .55 * z * z - scienceSweep(z) * .069;
  const consoleAngle = z => Math.atan(-1.10 * z);
  const shellEdge = (y, z) => canopyCenter[0] + canopyRadii[0] * Math.sqrt(Math.max(0,
    1 - ((y - canopyCenter[1]) / canopyRadii[1]) ** 2 - (z / canopyRadii[2]) ** 2)) - .045;

  // Sweep each console surface from port to starboard. The rear edge follows
  // the canopy section at its own height, leaving a gap below the glazing.
  function consoleSurface(name, material, span, firstEdge, secondEdge, center = 0) {
    const geometry = new THREE.BufferGeometry();
    const positions = [], uv = [], indices = [];
    const segments = 36;
    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      const z = center + (2 * u - 1) * span;
      positions.push(...firstEdge(z), ...secondEdge(z));
      uv.push(u, 0, u, 1);
      if (i < segments) {
        const v = i * 2;
        indices.push(v, v + 2, v + 1, v + 2, v + 3, v + 1);
      }
    }
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const surface = new THREE.Mesh(geometry, material);
    surface.name = name;
    dashboard.add(surface);
    return surface;
  }
  const panelTop = z => {
    const height = .642 + .185 * (1 - THREE.MathUtils.smoothstep(Math.abs(z), .44, .85));
    const shoulder = includeScience ? THREE.MathUtils.smoothstep(Math.abs(z), .435, .57) : 0;
    return THREE.MathUtils.lerp(height, .815, shoulder);
  };
  const lowerLip = z => [consoleFront(z) + .035, .37, z];
  const upperLip = z => [consoleFront(z), panelTop(z), z];
  const instrumentEdge = (y, offset) => z => {
    const top = panelTop(z);
    const x = consoleFront(z) + .035 * (top - y) / (top - .37);
    return [x - offset, y, z];
  };
  const sill = canopyCenter[1] + canopyRadii[1] * Math.cos(windows[1].bottom) - .02;
  const shellTop = z => [shellEdge(sill, z), sill, z];
  const shellBottom = z => [shellEdge(.37, z), .37, z];
  consoleSurface('Curved dashboard fascia', silver, halfSpan, lowerLip, upperLip);
  consoleSurface('Dashboard below the windshield', base, halfSpan, upperLip, shellTop);
  consoleSurface('Dashboard underside', base, halfSpan, shellBottom, lowerLip);
  for (const side of [-1, 1]) {
    const z = side * halfSpan;
    const cap = new THREE.BufferGeometry();
    cap.setAttribute('position', new THREE.Float32BufferAttribute([
      ...lowerLip(z), ...upperLip(z), ...shellTop(z), ...shellBottom(z)
    ], 3));
    cap.setIndex(side < 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
    cap.computeVertexNormals();
    dashboard.add(new THREE.Mesh(cap, base));
  }

  // Trace one side from the bow to the aft tip and mirror it across the keel.
  // The outer rail follows the canopy section at desk height.
  const section = Math.sqrt(1 - ((.55 - canopyCenter[1]) / canopyRadii[1]) ** 2);
  const rail = x => (canopyRadii[2] * section - .034) *
    Math.sqrt(1 - ((x - canopyCenter[0]) / (canopyRadii[0] * section)) ** 2);
  const outline = new THREE.Path();
  outline.moveTo(consoleFront(0) + .035, 0);
  for (let i = 1; i <= 32; i++) {
    const z = halfSpan * i / 32;
    outline.lineTo(consoleFront(z) + .035, z);
  }
  outline.bezierCurveTo(.55, .976, .462, rail(.40) - .012, .40, rail(.40));
  for (let i = 1; i <= 48; i++) {
    const x = .40 - 1.10 * i / 48;
    outline.lineTo(x, rail(x));
  }
  // Keep both returns outside the hatch footprint (|z| <= .86 at x <= -.20).
  outline.bezierCurveTo(-.79, .967, -.79, .881, -.70, .881);
  outline.bezierCurveTo(-.53, .881, -.36, .926, -.20, .888);
  const innerStart = outline.curves.length;
  outline.bezierCurveTo(.065, .825, .29, .655, .47, .59);
  outline.bezierCurveTo(.695, .509, .727, .30, .727, 0);
  const profile = outline.getPoints(20);
  const desk = new THREE.Shape([...profile,
    ...profile.slice(1, -1).reverse().map(p => new THREE.Vector2(p.x, -p.y))]);
  desk.closePath();
  const enamel = new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: .42 });
  const edging = new THREE.MeshStandardMaterial({ color: 0x52627a, metalness: .55, roughness: .32 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x205198, roughness: .38 });
  const jewels = [0x26bd8a, 0x3388d1, 0x944db6, 0xec5076, 0xf4a234].map(color =>
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .16, roughness: .29 }));
  const lensMaterial = new THREE.MeshStandardMaterial({ color: 0x137291, metalness: .38, roughness: .16 });
  const socketGeometry = new THREE.CylinderGeometry(.029, .034, .012, 16);
  const keyGeometry = new THREE.CylinderGeometry(.021, .026, .019, 16);
  function deskLayer(name, material, height, depth, bevel) {
    const geometry = new THREE.ExtrudeGeometry(desk, {
      depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2
    });
    geometry.rotateX(Math.PI / 2);
    const layer = new THREE.Mesh(geometry, material);
    layer.name = name;
    layer.position.y = height;
    dashboard.add(layer);
  }
  deskLayer('Curved console plinth', base, .50, .158, .004);
  deskLayer('Wraparound ivory console', enamel, .543, .033, .005);
  deskLayer('Slate console trim', edging, .522, .005, .006);
  for (const side of [-1, 1]) {
    // A bank of jewel switches follows each side of the console.
    for (let i = -8; i < 7; i++) {
      const x = -.065 + .077 * i;
      if (x > -.64 && x < -.15) continue; // Space for the rear station.
      const z = side * (rail(x) - .057);
      const socket = new THREE.Mesh(socketGeometry, edging);
      socket.name = 'Switch collar';
      socket.position.set(x, .553, z);
      dashboard.add(socket);
      const key = new THREE.Mesh(keyGeometry, jewels[(i + 10) % jewels.length]);
      key.name = 'Console indicator';
      key.position.set(x, .565, z);
      dashboard.add(key);
    }
    // Follow the inboard edge with a small inset from the rounded bevel.
    const strip = new THREE.CatmullRomCurve3(outline.curves[innerStart].getPoints(20).slice(0, 19)
      .map(p => new THREE.Vector3(p.x, .551, side * (p.y + .044))));
    for (let i = 0; i < 10; i++) {
      const a = strip.getPointAt(i / 10), b = strip.getPointAt((i + 1) / 10);
      const center = a.clone().lerp(b, .5);
      box(dashboard, 'Color strip', jewels[i % jewels.length],
        [a.distanceTo(b) - .003, .006, .025], center.toArray()).rotation.y =
          -Math.atan2(b.z - a.z, b.x - a.x);
    }
    const globe = new THREE.Group();
    globe.name = 'Navigation dome';
    globe.position.set(.268, .549, side * .839);
    dashboard.add(globe);
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(.066, .091, .028, 32), blue);
    plinth.position.y = .014;
    globe.add(plinth);
    for (let i = 0; i < 12; i++) {
      const arc = new THREE.Mesh(new THREE.CylinderGeometry(.069, .093, .021, 6, 1, true,
        i * Math.PI / 6, .49), jewels[i % jewels.length]);
      arc.position.y = .014;
      globe.add(arc);
    }
    const lens = new THREE.Mesh(new THREE.SphereGeometry(.058, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), lensMaterial);
    lens.position.y = .028;
    lens.scale.y = 1.23;
    globe.add(lens);
  }
  if (includeScience) {
    const tile = new THREE.MeshStandardMaterial({ color: 0xa2efd7, emissive: 0x579c85 });
    consoleSurface('Port status bezel', blue, .188,
      instrumentEdge(.583, .005), instrumentEdge(.805, .005), -.682);
    for (let i = -2; i <= 2; i++) {
      consoleSurface('Port status tile', tile, .029,
        instrumentEdge(.615, .012), instrumentEdge(.782, .012), -.682 + .068 * i);
    }
  }
  consoleSurface('Curved instrument bezel', base, .322,
    instrumentEdge(.55, .005), instrumentEdge(.637, .005));
  const display = consoleSurface('Flight readout', screen.clone(), .302,
    instrumentEdge(.558, .009), instrumentEdge(.628, .009));

  const helmDisplays = {};
  for (const [name, z] of [['flight', -.225], ['navigation', .225]]) {
    consoleSurface(`${name} monitor bezel`, blue, .207,
      instrumentEdge(.638, .005), instrumentEdge(.813, .005), z);
    const monitor = consoleSurface(`${name} monitor`,
      new THREE.MeshBasicMaterial({ color: 0x64c7c8, toneMapped: false }), .194,
      instrumentEdge(.642, .009), instrumentEdge(.801, .009), z);
    monitor.userData.dashboardAction = 'openHelm';
    helmDisplays[name] = monitor;
  }

  let scienceStation;
  if (includeScience) {
    const z = .682, span = .162;
    const lower = .615, upper = .782;
    const middle = (lower + upper) / 2;
    consoleSurface('Starboard science console surround', base, .188,
      instrumentEdge(.583, .004), instrumentEdge(.805, .004), z);
    consoleSurface('Starboard science display bezel', screen, .174,
      instrumentEdge(.601, .010), instrumentEdge(.793, .010), z);
    const panel = consoleSurface('Starboard science display', screen.clone(), span,
      instrumentEdge(lower, .015), instrumentEdge(upper, .015), z);

    const center = new THREE.Vector3(...instrumentEdge(middle, .015)(z));
    panel.geometry.translate(-center.x, -center.y, -center.z);
    panel.position.copy(center);
    // Frame the starboard display from its seating side using the console's local tangent.
    const left = instrumentEdge(middle, .015)(z - .01);
    const right = instrumentEdge(middle, .015)(z + .01);
    const facing = new THREE.Vector3(-1, .20, (right[0] - left[0]) / .02).normalize();
    const eye = center.clone().addScaledVector(facing, .68).add(new THREE.Vector3(0, .10, 0));
    const corners = [-span, span].flatMap(offset => [lower, upper].map(y =>
      new THREE.Vector3(...instrumentEdge(y, .015)(z + offset))));
    scienceStation = { panel, eye, corners };
  }

  const needles = {};
  const needleColor = new THREE.MeshBasicMaterial({ color: 0xffc66a });
  const marks = new THREE.MeshBasicMaterial({ color: 0xe8f3f4 });
  for (const [name, side] of [['speed', -1], ['throttle', 1]]) {
    const wing = new THREE.Group();
    wing.name = `${name} instrument pod`;
    const z = side * .585;
    wing.position.set(.682, .615, z);
    wing.rotation.y = consoleAngle(z);
    dashboard.add(wing);
    const dial = new THREE.Group();
    dial.name = `${name} analog gauge`;
    dial.position.x = -.031;
    dial.rotation.set(-.91, -Math.PI / 2, 0, "YXZ");
    wing.add(dial);
    const casing = new THREE.Mesh(new THREE.CylinderGeometry(.085, .086, .093, 36), base);
    casing.name = 'Recessed gauge housing';
    casing.rotation.x = Math.PI / 2;
    casing.position.z = -.047;
    dial.add(casing);
    const face = new THREE.Mesh(new THREE.CircleGeometry(.084, 32), screen);
    dial.add(face);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.085, .005, 6, 36), edging);
    rim.position.z = .004;
    dial.add(rim);
    for (let mark = 0; mark <= 8; mark++) {
      const angle = -Math.PI * .75 + mark * Math.PI * 1.5 / 8;
      box(dial, 'Gauge tick', marks, [.003, .011, .002],
        [.068 * Math.sin(angle), .068 * Math.cos(angle), .004]).rotation.z = -angle;
    }
    const needle = new THREE.Group();
    needle.position.z = .009;
    dial.add(needle);
    box(needle, 'Gauge needle', needleColor, [.004, .064, .003], [0, .025, 0]);
    needles[name] = needle;
  }

  const controls = new THREE.Group();
  controls.name = 'Dashboard controls';
  dashboard.add(controls);
  for (const [index, action, label, color] of [
    [0, 'blastoff', 'BLASTOFF', 0x64dcad], [1, 'lowerThrust', '−', 0x74baff],
    [2, 'raiseThrust', '+', 0x74baff], [3, 'brake', 'BRAKE', 0xffbf66],
    [4, 'return', 'HOME', 0xc4a7f4]
  ]) {
    const z = (index - 2) * .114;
    const x = consoleFront(z) - .125;
    const housing = box(controls, 'Control housing', base, [.034, .067, .100], [x, .554, z]);
    const button = box(controls, label, new THREE.MeshStandardMaterial({ color, roughness: .54 }),
      [.018, .050, .084], [x - .008, .576, z]);
    housing.rotation.set(0, consoleAngle(z), -1.22, "YXZ");
    button.rotation.copy(housing.rotation);
    button.userData.dashboardAction = action;
  }
  // Mount each station along the side rail, outside the boarding opening.
  const frontButtons = controls.children.filter(part => part.userData.dashboardAction);
  for (const side of [-1, 1]) {
    const station = new THREE.Group();
    station.name = side < 0 ? 'Rear left dashboard' : 'Rear right dashboard';
    station.position.set(rearStationX, .548, side * .922);
    station.rotation.y = -side * Math.PI / 2;
    station.scale.z = 1 / hullLengthScale;
    station.updateMatrix();
    furniture.add(station);
    box(station, 'Rear console foot', edging, [.048, .031, .45], [.020, .015, 0]);
    const bezel = new THREE.Group();
    bezel.position.set(.023, .121, 0);
    bezel.rotation.z = -.075;
    station.add(bezel);
    box(bezel, 'Rear screen surround', blue, [.043, .205, .45], [0, 0, 0]);
    // Share the live textures without rendering extra camera feeds.
    for (const [source, offset, height, width, size] of [
      [helmDisplays.flight, -.108, .031, .202, .119],
      [helmDisplays.navigation, .108, .031, .202, .119],
      [display, 0, -.061, .418, .047]
    ]) {
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(width, size), source.material);
      panel.name = station.name + ' ' + source.name;
      panel.rotation.y = -Math.PI / 2;
      panel.position.set(-.022, height, offset);
      panel.userData.dashboardAction = source.userData.dashboardAction;
      bezel.add(panel);
    }
    frontButtons.forEach((source, i) => {
      const button = source.clone();
      button.scale.setScalar(.78);
      // Keep the buttons in the shared picking group, in cockpit coordinates.
      const offset = (i - 2) * .084;
      button.position.set(-.028, .036, offset).applyMatrix4(station.matrix);
      button.rotation.set(0, station.rotation.y, -1.22, 'YXZ');
      button.scale.z /= hullLengthScale;
      button.material = source.material.clone();
      box(station, 'Rear control housing', base, [.028, .056, .079],
        [-.022, .015, offset]).rotation.z = -1.22;
      controls.add(button);
    });
  }
  const yokes = [-.31, .31].map(z => {
    const yoke = new THREE.Mesh(new THREE.TorusGeometry(.052, .012, 8, 24), base);
    yoke.name = 'Steering yoke';
    box(dashboard, 'Yoke column', silver, [.04, .071, .035], [.784, .581, z]);
    yoke.position.set(.765, .616, z);
    yoke.rotation.y = Math.PI / 2;
    dashboard.add(yoke);
    return yoke;
  });
  return { furniture, finishes: { base, silver, upholstery }, display, controls, needles, helmDisplays, yokes, scienceStation };
}

export function createSaucerCockpit({ science = false, boardingAccess = false } = {}) {
  const cockpit = new THREE.Group();
  cockpit.name = 'Cockpit';
  const panels = new THREE.MeshStandardMaterial({ name: 'Cabin walls', color: 0x992d3c, roughness: .66, side: THREE.BackSide });
  // Preserve the pane boundaries, but leave the pilot's view completely clear.
  // Only the exterior view draws the tinted glass.
  const glazing = new THREE.MeshBasicMaterial({ visible: false });
  const trim = new THREE.MeshStandardMaterial({ color: 0xc53c46, metalness: .08, roughness: .49, side: THREE.BackSide });
  const canopy = buildCanopy(panels, glazing, trim);
  cockpit.add(canopy);
  const lampRim = new THREE.MeshStandardMaterial({ color: 0xb33842, roughness: .47 });
  const diffuser = new THREE.MeshBasicMaterial({ color: 0xffdf88 });
  for (const x of [-.57, .04, .59]) {
    for (const z of [-.35, .35]) {
      const y = canopyCenter[1] + canopyRadii[1] * Math.sqrt(1 -
        ((x - canopyCenter[0]) / canopyRadii[0]) ** 2 - (z / canopyRadii[2]) ** 2);
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(.098, .091, .054, 32), lampRim);
      bezel.name = 'Ceiling light surround';
      const normal = new THREE.Vector3((x - canopyCenter[0]) / canopyRadii[0] ** 2,
        (y - canopyCenter[1]) / canopyRadii[1] ** 2, z / canopyRadii[2] ** 2).normalize();
      bezel.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal);
      bezel.position.set(x, y, z).addScaledVector(normal, -.037);
      const light = new THREE.Mesh(new THREE.CylinderGeometry(.076, .076, .008, 32), diffuser);
      light.name = 'Warm ceiling light';
      light.quaternion.copy(bezel.quaternion);
      light.position.copy(bezel.position).addScaledVector(normal, -.028);
      cockpit.add(bezel, light);
    }
  }

  const cornice = new THREE.Mesh(new THREE.TorusGeometry(1, .036, 12, 96), lampRim);
  cornice.name = 'Cabin ceiling rim';
  cornice.rotation.x = Math.PI / 2;
  cornice.scale.set(.865, .593, .85);
  cornice.position.set(canopyCenter[0], 1.275, 0);
  cockpit.add(cornice);
  // Reinforce the window posts on the cabin side, following the dome.
  for (const azimuth of [.75, 1.865, 4.415, 5.53]) {
    const path = new THREE.CatmullRomCurve3(Array.from({ length: 17 }, (_, i) => {
      const t = .42 + i * .064;
      return new THREE.Vector3(canopyCenter[0] - 1.63 * Math.cos(azimuth) * Math.sin(t),
        canopyCenter[1] + 1.24 * Math.cos(t), 1.12 * Math.sin(azimuth) * Math.sin(t));
    }));
    const rib = new THREE.Mesh(new THREE.TubeGeometry(path, 24, .031, 8, false), lampRim);
    rib.name = 'Cabin window rib';
    cockpit.add(rib);
  }
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, .05, 80),
    new THREE.MeshStandardMaterial({ color: 0x317449, roughness: .92 }));
  const deckRadius = Math.sqrt(1 - ((deckHeight - canopyCenter[1]) / canopyRadii[1]) ** 2);
  deck.position.set(canopyCenter[0], deckHeight - .025, 0);
  deck.scale.set(canopyRadii[0] * deckRadius, 1, canopyRadii[2] * deckRadius);
  cockpit.add(deck);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(deckLength, deckWidth),
    new THREE.MeshStandardMaterial({ color: 0x448953, roughness: .85 }));
  floor.name = '35 × 20 ft cockpit floor';
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(canopyCenter[0], deckHeight + .0015, 0);
  cockpit.add(floor);
  if(boardingAccess){
    const covers=new THREE.Group();
    covers.name='Interior boarding hatch cover';
    for(const segment of [deck,floor]){
      const fill=cutBoardingOpening(segment,{deck:true});
      if(fill)covers.add(new THREE.Mesh(fill,segment.material));
    }
    cockpit.add(covers);
  }
  const { furniture, finishes, display, controls, needles, helmDisplays, yokes, scienceStation } = buildCockpitFurniture(science);
  cockpit.add(furniture);
  function setCabinPaint(preset) {
    const palette = saucerPaintPresets[preset]?.cabin ?? saucerPaintPresets[defaultSaucerPaint].cabin;
    panels.color.setHex(palette.walls);
    trim.color.setHex(palette.frame);
    lampRim.color.setHex(palette.rim);
    finishes.upholstery.color.setHex(palette.seats);
    finishes.base.color.setHex(palette.base);
    finishes.silver.color.setHex(palette.console);
    // Keep the cabin legible after sunset without illuminating the landscape.
    for (const material of [panels, trim, lampRim, finishes.base, finishes.silver,
        finishes.upholstery, deck.material, floor.material]) {
      material.emissive.copy(material.color);
      material.emissiveIntensity = .24;
    }
  }
  setCabinPaint(defaultSaucerPaint);
  return { cockpit, setCabinPaint, display, controls, needles, helmDisplays, yokes, scienceStation };
}

function cockpitHullGeometry(position, scale) {
  const geometry = new THREE.SphereGeometry(1, 112, 56);
  const vertices = geometry.attributes.position;
  const indices = geometry.index.array;
  const outside = [];
  // Remove the portion of the hull that would overlap the fitted cabin.
  for (let i = 0; i < indices.length; i += 3) {
    const point = [0, 0, 0];
    for (let corner = 0; corner < 3; corner++) {
      const j = indices[i + corner];
      point[0] += vertices.getX(j) / 3;
      point[1] += vertices.getY(j) / 3;
      point[2] += vertices.getZ(j) / 3;
    }
    const radius = point.reduce((sum, value, axis) =>
      sum + ((position[axis] + value * scale[axis] - canopyCenter[axis]) / canopyRadii[axis]) ** 2, 0);
    if (radius >= 1.002) outside.push(indices[i], indices[i + 1], indices[i + 2]);
  }
  geometry.setIndex(outside);
  return geometry;
}

// Each scene owns its transforms and controls. Exterior-only scenes never allocate the cabin.
export function createNautilus({ animateBoarding = false, boardingAccess = animateBoarding,
    science = true, reelDetail = null } = {}) {
  let cabin, finish = defaultSaucerPaint;
  function getCabin() {
    if (!cabin) {
      cabin = createSaucerCockpit({ science, boardingAccess });
      cabin.setCabinPaint(finish);
    }
    return cabin;
  }
  const ship = new THREE.Group();
  ship.name = 'Nautilus saucer';
  const defaultPaint = saucerPaintPresets[defaultSaucerPaint];

  const aluminum = new THREE.MeshStandardMaterial({ color: 0xced5dc, metalness: .83, roughness: .31 });
  const yellowBrass = new THREE.MeshPhysicalMaterial({
    name: 'Golden yellow brass', color: defaultPaint.hull, metalness: defaultPaint.metalness,
    roughness: defaultPaint.roughness, clearcoat: .32
  });
  const upperPaint = yellowBrass.clone();
  const stripeColor = { value: new THREE.Color() };
  const stripeEnabled = { value: 0 };
  upperPaint.onBeforeCompile = shader => {
    shader.uniforms.stripeColor = stripeColor;
    shader.uniforms.stripeEnabled = stripeEnabled;
    shader.vertexShader = 'varying vec3 hullPosition;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nhullPosition = position;');
    shader.fragmentShader = 'varying vec3 hullPosition;\nuniform vec3 stripeColor;\nuniform float stripeEnabled;\n'
      + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float stripeDistance = abs(hullPosition.y - .32 * hullPosition.x - .13);
        float stripe = 1.0 - smoothstep(.125, .14, stripeDistance);
        diffuseColor.rgb = mix(diffuseColor.rgb, stripeColor, stripe * stripeEnabled);
      `);
  };
  const darkIron = new THREE.MeshStandardMaterial({
    name: 'Dark bronze', color: defaultPaint.underside, metalness: .54, roughness: .48
  });
  const brass = new THREE.MeshStandardMaterial({
    name: 'Brass trim', color: defaultPaint.trim, metalness: .55, roughness: .35
  });
  const copper = new THREE.MeshStandardMaterial({
    name: 'Copper fittings', color: defaultPaint.fittings, metalness: .57, roughness: .39
  });
  const belly = new THREE.MeshStandardMaterial({ color: 0x313c50, metalness: .63, roughness: .45 });
  const gasket = new THREE.MeshStandardMaterial({ color: 0x293c47, roughness: .72 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x128f96, metalness: .19, roughness: .22, clearcoat: .9, emissive: 0x104449, emissiveIntensity: .38
  });
  const lamp = new THREE.MeshStandardMaterial({ color: 0xffcd75, emissive: 0xffa334, emissiveIntensity: 1.25 });
  const turbine = new THREE.MeshStandardMaterial({ color: 0x327489, emissive: 0x46cfff, emissiveIntensity: .2 });
  const sphere = new THREE.SphereGeometry(1, 48, 24);

  function add(geometry, material, position, scale) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...position);
    if (scale) mesh.scale.set(...scale);
    ship.add(mesh);
    return mesh;
  }

  const lowerHull = new THREE.SphereGeometry(1,48,24,0,Math.PI*2,.61,Math.PI-.61);
  const underside=add(lowerHull,darkIron,[.16,-.17,0],[2.03,.56,1.20]);
  underside.name='Ventral hull';
  const boarding = buildSaucerBoarding(darkIron,aluminum,brass,gasket,wheelClearance,animateBoarding);
  ship.add(boarding.assembly);
  const upperPosition = [.18, .03, 0], upperScale = [2.23, .54, 1.33];
  const fullHull = add(sphere, upperPaint, upperPosition, upperScale);
  let inside = false;
  const exposedHull = add(cockpitHullGeometry(upperPosition, upperScale), upperPaint, upperPosition, upperScale);
  boarding.fitDoor(underside);
  cutBoardingOpening(fullHull);
  cutBoardingOpening(exposedHull);
  fullHull.name = 'Upper hull';
  exposedHull.name = 'Exposed cockpit hull';
  exposedHull.visible = false;
  const seam = add(new THREE.TorusGeometry(1, .013, 8, 96), brass, [.18, -.09, 0], [2.17, 1.29, 1]);
  seam.rotation.x = Math.PI / 2;

  const canopy = buildCanopy(yellowBrass, glass, brass);
  ship.add(canopy);

  const hullRivets = new THREE.InstancedMesh(new THREE.SphereGeometry(.022, 8, 6), copper, 56);
  hullRivets.name = 'Hull seam rivets';
  const rivetPose = new THREE.Matrix4();
  for (let index = 0; index < hullRivets.count; index++) {
    const angle = index * 2 * Math.PI / hullRivets.count;
    rivetPose.makeTranslation(.18 + 2.19 * Math.cos(angle), -.10, 1.31 * Math.sin(angle));
    hullRivets.setMatrixAt(index, rivetPose);
  }
  ship.add(hullRivets);

  const ridge = new THREE.CatmullRomCurve3([-1.30, -.95, -.45, .15, .7, 1.23].map(x => {
    const height = canopyCenter[1] + canopyRadii[1] *
      Math.sqrt(1 - ((x - canopyCenter[0]) / canopyRadii[0]) ** 2);
    return new THREE.Vector3(x, height + .016, 0);
  }));
  const spine = new THREE.Mesh(new THREE.TubeGeometry(ridge, 40, .034, 8, false), copper);
  spine.name = 'Copper canopy ridge';
  ship.add(spine);

  const headlights = [], lampHousings = [];
  for (const side of [-1, 1]) {
    const z = side * .65;
    const bezel = add(sphere, belly, [1.97, .25, z], [.12, .214, .238]);
    const light = add(sphere, lamp, [2.045, .284, z + side * .028], [.085, .165, .18]);
    bezel.rotation.set(0, -side * .38, .50);
    light.rotation.copy(bezel.rotation);
    light.name = side < 0 ? 'Port headlight' : 'Starboard headlight';
    lampHousings.push(bezel);
    headlights.push(light);
  }

  const intakeRim = new THREE.TorusGeometry(.277, .030, 10, 40);
  const blade = new THREE.BoxGeometry(.024, .102, .025);
  const propellers = [];
  const engines = [], motorParts = [];
  const vector = new THREE.Vector2();
  const axis = new THREE.Vector3();
  const stretch = new THREE.Matrix4().makeScale(hullLengthScale, 1, 1);
  const unstretch = stretch.clone().invert();
  // Positive commands turn the nose left and up. Aft thrust tilts oppositely.
  const exhausts=[];
  let burn=0;
  function updateGimbals(dt, left = 0, up = 0, thrust=0) {
    burn=THREE.MathUtils.damp(burn,THREE.MathUtils.clamp(thrust,0,1),10,dt);
    for(const jet of exhausts){
      jet.visible=burn>.005;
      jet.scale.set(.18+1.02*burn,.68+.32*burn,.68+.32*burn);
      jet.material.opacity=.18+.45*burn;
    }
    const limit = Math.max(1, Math.hypot(left, up));
    vector.x = THREE.MathUtils.damp(vector.x, left / limit, 9, dt);
    vector.y = THREE.MathUtils.damp(vector.y, up / limit, 9, dt);
    if (vector.lengthSq() < 1e-10) vector.set(0, 0);
    axis.set(0, -vector.x, -vector.y).normalize();
    const angle = vector.length() * THREE.MathUtils.degToRad(gimbalLimitDegrees);
    for (const pod of engines) {
      // Cancel the hull's longitudinal stretch while rotating the rigid pod.
      pod.quaternion.setFromAxisAngle(axis, angle);
      pod.matrix.makeRotationFromQuaternion(pod.quaternion)
        .premultiply(unstretch).multiply(stretch).setPosition(pod.position);
      pod.matrixWorldNeedsUpdate = true;
    }
    return vector;
  }
  let propellerExtension = 0;
  let propellerSpeed = 0;
  function updatePropellers(deployed, dt, thrust = 0) {
    propellerExtension = THREE.MathUtils.clamp(propellerExtension + (deployed ? dt : -dt) / .68, 0, 1);
    const travel = THREE.MathUtils.smoothstep(propellerExtension, 0, 1);
    propellerSpeed = THREE.MathUtils.damp(propellerSpeed, deployed ? 29 * THREE.MathUtils.clamp(thrust, 0, 1) : 0, 5.5, dt);
    for (const { assembly, rotor, side } of propellers) {
      assembly.visible = travel > 0;
      assembly.position.x = -.25 - .83 * travel;
      rotor.rotation.x = (rotor.rotation.x + side * propellerSpeed * travel * dt) % (Math.PI * 2);
    }
  }
  for (const side of [-1, 1]) {
    const z = side * 1.26;
    const pod = new THREE.Group();
    pod.name = side === -1 ? 'Port engine' : 'Starboard engine';
    pod.position.set(-2.30, .19, z);
    pod.updateMatrix();
    pod.matrixAutoUpdate = false;
    engines.push(pod);
    ship.add(pod);
    propellers.push(buildPropeller(pod, side, belly, aluminum, brass));

    function podPart(geometry, material, position, scale) {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(...position);
      if (scale) mesh.scale.set(...scale);
      pod.add(mesh);
      return mesh;
    }

    const mount = add(sphere, yellowBrass, [-1.82, .09, side * .73], [.54, .21, .70]);
    mount.rotation.y = side * .28;
    const casing = podPart(sphere, yellowBrass, [0, 0, 0], [.65, .39, .40]);
    const fin = podPart(sphere, copper, [-.22, .54, 0], [.17, .57, .12]);
    fin.rotation.z = .40;
    motorParts.push({ pod, mount, casing, fin });
    // Aft is local -X. The nozzle and both plume layers inherit the
    // compensated pod pivot so longitudinal hull scaling cannot bend them.
    const nozzle=new THREE.CylinderGeometry(.245,.31,.22,24,1,true);
    nozzle.rotateZ(Math.PI/2);
    podPart(nozzle,darkIron,[-.62,0,0]);
    podPart(new THREE.TorusGeometry(.244,.026,8,24),brass,[-.73,0,0]).rotation.y=Math.PI/2;
    for(const [radius,length,color] of [[.214,1.23,0x37bcff],[.144,.73,0xfff5cd]]){
      const geo=new THREE.ConeGeometry(radius,length,20,1,true);
      geo.rotateZ(Math.PI/2);geo.translate(-length/2,0,0);
      const plume=podPart(geo,new THREE.MeshBasicMaterial({color,transparent:true,
        depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}),[-.735,0,0]);
      plume.name='Vectored exhaust';plume.visible=false;exhausts.push(plume);
    }
    podPart(sphere, belly, [.505, 0, 0], [.135, .301, .301]);
    podPart(intakeRim, brass, [.596, 0, 0]).rotation.y = Math.PI / 2;
    podPart(sphere, turbine, [.585, 0, 0], [.058, .247, .247]).name = 'Turbine';
    podPart(sphere, copper, [.639, 0, 0], [.046, .081, .081]);
    for (let index = 0; index < 12; index++) {
      const angle = index * Math.PI / 6;
      podPart(blade, aluminum, [.632, .169 * Math.cos(angle), .169 * Math.sin(angle)]).rotation.x = angle + .44;
    }
  }

  const mastBase = add(sphere, yellowBrass, [-.40, 1.44, 0], [.29, .19, .21]);
  const mast = add(sphere, brass, [-.52, 1.67, 0], [.07, .29, .065]); mast.rotation.z = .34;
  const mastTip = add(sphere, copper, [-.61, 1.93, 0], [.105, .105, .105]);

  const landingGear = buildLandingGear(brass, aluminum, gasket);
  ship.add(landingGear.gear);
  const setRotorExposure=reelDetail?.(ship,{canopyCenter,canopyRadii,windows,propellers})??null;
  if(reelDetail){
    const fixtures=getCabin().cockpit.getObjectByName('Four-seat cockpit furniture');
    if(fixtures){
      fixtures.userData.interiorOnly=true;
      ship.add(fixtures);
    }
  }

  return {
    ship,
    get cabin() { return getCabin(); },
    // Export local design dimensions before scene scaling or animation.
    get geometrySpec() {
      const ellipsoid = mesh => ({
        center: mesh.position.toArray(), radii: mesh.scale.toArray(),
        rotation: mesh.rotation.toArray().slice(0, 3)
      });
      return {
        hull: { center: upperPosition, radii: upperScale }, canopyCenter, canopyRadii, windows,
        ridgeEnds: [ridge.points[0].x, ridge.points[ridge.points.length - 1].x],
        mastBase: ellipsoid(mastBase), mastTip: ellipsoid(mastTip),
        rivets: hullRivets.count,
        lamps: [...lampHousings, ...headlights].map(ellipsoid),
        motors: motorParts.map(({ pod, mount, casing, fin }) => ({
          pivot: pod.position.toArray(), mount: ellipsoid(mount),
          casing: ellipsoid(casing), fin: ellipsoid(fin)
        }))
      };
    },
    boarding,
    updateLandingGear: landingGear.update,
    updatePropellers,
    engines, updateGimbals,
    transformationParts: {
      face: [canopy, spine, mastBase, mast, mastTip, ...lampHousings, ...headlights],
      shell: [fullHull, underside, seam, hullRivets], motorParts,
      paint: yellowBrass, metal: aluminum, trim: brass, joint: gasket
    },
    setRotorExposure,
    headlights,
    setGlassTransparency(fraction) {
      glass.opacity = 1 - THREE.MathUtils.clamp(fraction, 0, 1);
      glass.transparent = glass.opacity < 1;
      glass.depthWrite = !glass.transparent;
      glass.needsUpdate = true;
      fullHull.visible = !inside && !glass.transparent;
      exposedHull.visible = !fullHull.visible;
    },
    setCockpitHull(viewInside) {
      inside = viewInside;
      canopy.visible = spine.visible = !inside;
      fullHull.visible = !inside && !glass.transparent;
      exposedHull.visible = !fullHull.visible;
    },
    setPaint(preset) {
      const paint = typeof preset === 'string' ? saucerPaintPresets[preset] : preset;
      if (!paint || !Number.isInteger(paint.hull)) return;
      finish = preset;
      cabin?.setCabinPaint(finish);
      yellowBrass.color.setHex(paint.hull);
      yellowBrass.metalness = paint.metalness;
      yellowBrass.roughness = paint.roughness;
      upperPaint.color.copy(yellowBrass.color);
      upperPaint.metalness = paint.metalness;
      upperPaint.roughness = paint.roughness;
      stripeEnabled.value = paint.stripe === undefined ? 0 : 1;
      if (paint.stripe !== undefined) stripeColor.value.setHex(paint.stripe);
      darkIron.color.setHex(paint.underside);
      brass.color.setHex(paint.trim);
      copper.color.setHex(paint.fittings);
      glass.color.setHex(paint.glass ?? 0x128f96);
      glass.emissive.setHex(paint.glassGlow ?? 0x104449);
      lamp.color.setHex(paint.lamp ?? 0xffcd75);
      lamp.emissive.setHex(paint.lampGlow ?? 0xffa334);
    },
    setUnderway(underway) {
      if(!underway){burn=0;for(const jet of exhausts)jet.visible=false;}
      turbine.emissiveIntensity = underway ? 1.7 : .2;
      boarding.setDeployed(!underway);
    }
  };
}

// Older hosted tours import this name.
export { createNautilus as createAluminumSaucer };

// Show the same fitted cabin in feet, with the canopy cut away above the seats.
export function createSaucerInterior({ cockpit } = createNautilus().cabin) {
  cockpit.name = 'Saucer cabin cutaway';
  cockpit.scale.set(feetPerUnit * hullLengthScale, feetPerUnit, feetPerUnit);
  cockpit.position.y = -deckHeight * feetPerUnit;
  const cut = new THREE.Plane(new THREE.Vector3(0, -1, 0), 5.5);
  cockpit.getObjectByName('Canopy').traverse(part => {
    if (part.isMesh) {
      part.material.side = THREE.DoubleSide;
      part.material.clippingPlanes = [cut];
    }
  });
  return cockpit;
}
