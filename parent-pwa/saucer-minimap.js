import { orbitalPosition, solarPlanets, sunPosition, auLightYears } from './saucer-flight-scale.js?v=283';

const TAU = Math.PI * 2;

export function createMiniMap({ panel, canvas, toggle, close, caption }) {
  const draw = createMapPainter(canvas);
  function open(show) {
    panel.hidden = !show;
    toggle.setAttribute('aria-expanded', String(show));
    toggle.textContent = show ? 'Hide mini map' : 'Show mini map';
  }

  toggle.onclick = () => open(panel.hidden);
  close.onclick = () => {
    open(false);
    if (!toggle.closest('details[open]')) toggle.closest('details').querySelector('summary').focus();
    else toggle.focus();
  };

  return {
    get visible() { return !panel.hidden; },
    draw(state) {
      const label = draw(state);
      if (caption.textContent !== label) caption.textContent = label;
    }
  };
}

export function createMapPainter(canvas) {
  const ctx = canvas.getContext('2d');
  const width = canvas.width, height = canvas.height;
  const earth = new Image();
  const planets = solarPlanets.map(planet => ({ ...planet, position: orbitalPosition(planet) }));

  function circle(x, y, radius, color) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function ship(x, y, heading) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(9, 9);
    ctx.lineTo(0, 5);
    ctx.lineTo(-9, 9);
    ctx.closePath();
    ctx.fillStyle = '#80f4ff';
    ctx.strokeStyle = '#071522';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  function pin(x, y, target) {
    if (target && x >= 0 && x <= width && y >= 0 && y <= height) {
      circle(x, y, 9, '#101925');
      circle(x, y, 5, '#ffcc8c');
    }
  }

  function earthView({ latitude, longitude, altitude, heading, earthTarget, aerialMap }) {
    const wrap = value => ((value + 180) % 360 + 360) % 360 - 180;
    const local = aerialMap && altitude < 6000 && latitude >= aerialMap.south && latitude <= aerialMap.north &&
      longitude >= aerialMap.west && longitude <= aerialMap.east;
    const span = local ? Math.max(.018, aerialMap.north - aerialMap.south) : Math.min(180, Math.max(12, altitude / 2000));
    const horizontal = Math.min(360, span * width / height / Math.max(.25, Math.cos(latitude * Math.PI / 180)));
    const north = Math.max(-90 + span, Math.min(90, latitude + span / 2));
    const west = longitude - horizontal / 2;
    if (earth.complete && earth.naturalWidth) {
      const w = earth.naturalWidth, h = earth.naturalHeight;
      const sourceX = (wrap(west) + 180) / 360 * w;
      const sourceWidth = horizontal / 360 * w;
      const sourceY = (90 - north) / 180 * h;
      const sourceHeight = span / 180 * h;
      const first = Math.min(sourceWidth, w - sourceX);
      const split = first / sourceWidth * width;
      ctx.drawImage(earth, sourceX, sourceY, first, sourceHeight, 0, 0, split, height);
      if (first < sourceWidth) {
        ctx.drawImage(earth, 0, sourceY, sourceWidth - first, sourceHeight, split, 0, width - split, height);
      }
    }
    if (local) {
      ctx.drawImage(aerialMap.image, (aerialMap.west - west) / horizontal * width,
        (north - aerialMap.north) / span * height, (aerialMap.east - aerialMap.west) / horizontal * width,
        (aerialMap.north - aerialMap.south) / span * height);
    }
    ctx.strokeStyle = '#b4d5ee40';
    ctx.beginPath();
    for (let i = 1; i < 4; i++) {
      ctx.moveTo(width * i / 4, 0);
      ctx.lineTo(width * i / 4, height);
      ctx.moveTo(0, height * i / 4);
      ctx.lineTo(width, height * i / 4);
    }
    ctx.stroke();
    if (earthTarget) {
      const x = (wrap(earthTarget.longitude - longitude) / horizontal + .5) * width;
      pin(x, (north - earthTarget.latitude) / span * height, earthTarget);
    }
    ship(width / 2, (north - latitude) / span * height, heading);
    return `Earth · ${latitude.toFixed(3)}°, ${longitude.toFixed(3)}°`;
  }

  function spaceView({ layer, position, yaw, spaceTarget }) {
    const solar = layer === 'solar';
    const center = solar ? sunPosition : { x: 0, z: 0 };
    const divisor = solar ? auLightYears : 1;
    const x = (position.x - center.x) / divisor;
    const z = (position.z - center.z) / divisor;
    const radius = solar ? Math.max(2, Math.hypot(x, z) * 1.35) : Math.max(65000, Math.hypot(x, z) * 1.35);
    const scale = height * .46 / radius;
    const point = (x, z) => [width / 2 + x * scale, height / 2 + z * scale];

    ctx.strokeStyle = '#6389ad55';
    for (const distance of solar ? planets.map(planet => planet.orbit) : [20000, 40000, 60000]) {
      if (distance > radius * 1.1) continue;
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, distance * scale, 0, TAU);
      ctx.stroke();
    }
    circle(width / 2, height / 2, 5, '#ffdb8d');
    if (solar) {
      for (const planet of planets) {
        circle(...point(planet.position.x, planet.position.z), 3, `#${planet.color.toString(16).padStart(6, '0')}`);
      }
    }
    if (spaceTarget) {
      pin(...point((spaceTarget.x - center.x) / divisor, (spaceTarget.z - center.z) / divisor), spaceTarget);
    }
    ship(...point(x, z), yaw + Math.PI / 2);
    return solar ? 'Solar system · orbital plane' : layer === 'galaxy' ? 'Milky Way · top view' : 'Deep space · top view';
  }

  return state => {
    ctx.fillStyle = '#071522';
    ctx.fillRect(0, 0, width, height);
    if (state.layer === 'earth' && !earth.src) earth.src = './sky/planets/earth.jpg';
    return state.layer === 'earth' ? earthView(state) : spaceView(state);
  };
}
