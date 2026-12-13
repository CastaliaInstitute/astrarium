import { MathUtils } from './vendor/three.module.js';

export function createDiveNavigation(canvas) {
  const ink = canvas.getContext('2d');
  const map = new Image();
  map.src = new URL('./observations/earth-blue-marble.webp', import.meta.url).href;
  const charts = new Map();
  const longitude = value => MathUtils.euclideanModulo(value, 360);
  const number = new Intl.NumberFormat('en-US');

  function prepare(course) {
    const width = 512, height = 248;
    const plate = document.createElement('canvas');
    plate.width = width;
    plate.height = height;
    const ctx = plate.getContext('2d');
    const [west, east, south, north] = course.bounds;
    const mapWidth = 322, mapHeight = 173, left = 9, top = 49;
    const place = ([lat, lon]) => [
      left + (longitude(lon) - west) / (east - west) * mapWidth,
      top + (north - lat) / (north - south) * mapHeight
    ];
    ctx.fillStyle = '#071628';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#102e48';
    ctx.fillRect(left, top, mapWidth, mapHeight);
    if (map.naturalWidth) {
      const pixels = map.naturalWidth, rows = map.naturalHeight;
      for (const [a, b, offset] of [[west, Math.min(east, 180), 180], [Math.max(west, 180), east, -180]]) {
        if (a >= b) continue;
        ctx.drawImage(map, (a + offset) / 360 * pixels, (90 - north) / 180 * rows,
          (b - a) / 360 * pixels, (north - south) / 180 * rows,
          left + (a - west) / (east - west) * mapWidth, top, (b - a) / (east - west) * mapWidth, mapHeight);
      }
      ctx.fillStyle = '#0a20378c';
      ctx.fillRect(left, top, mapWidth, mapHeight);
    }
    ctx.strokeStyle = '#9acee330';
    ctx.strokeRect(left, top, mapWidth, mapHeight);
    for (let lon = Math.ceil(west / 10) * 10; lon < east; lon += 10) {
      ctx.beginPath();
      ctx.moveTo(...place([south, lon]));
      ctx.lineTo(...place([north, lon]));
      ctx.stroke();
    }
    for (let lat = Math.ceil(south / 10) * 10; lat < north; lat += 10) {
      ctx.beginPath();
      ctx.moveTo(...place([lat, west]));
      ctx.lineTo(...place([lat, east]));
      ctx.stroke();
    }
    ctx.fillStyle = '#d7f3fd';
    ctx.font = 'bold 24px system-ui';
    ctx.fillText(course.title, 13, 32);
    ctx.fillStyle = '#83b6cb';
    ctx.font = '12px system-ui';
    ctx.fillText('PACIFIC-CENTERED CHART', 10, 239);
    const chart = { plate, place, path: course.samples.map(place), hasMap: Boolean(map.naturalWidth) };
    charts.set(course.id, chart);
    return chart;
  }

  return ({ course, progress, latitude, longitude: lon, altitude, phase }) => {
    let chart = charts.get(course.id);
    if (!chart || !chart.hasMap && map.naturalWidth) chart = prepare(course);
    const { plate, place, path } = chart;
    ink.save();
    ink.scale(canvas.width / plate.width, canvas.height / plate.height);
    ink.drawImage(plate, 0, 0);
    const strokePath = (end, color, width) => {
      ink.beginPath();
      ink.moveTo(...path[0]);
      for (let index = 1; index <= end; index++) ink.lineTo(...path[index]);
      ink.strokeStyle = color;
      ink.lineWidth = width;
      ink.stroke();
    };
    strokePath(path.length - 1, '#8ac6dc9e', 2);
    strokePath(Math.floor(progress * (path.length - 1)), '#55efd2', 4);
    const pin = (x, y, radius, color) => {
      ink.beginPath();
      ink.arc(x, y, radius, 0, Math.PI * 2);
      ink.fillStyle = color;
      ink.fill();
    };
    for (const [label, point, align, dy] of course.labels) {
      const [x, y] = place(point);
      pin(x, y, 3, '#ecf9ff');
      ink.textAlign = align;
      ink.font = 'bold 13px system-ui';
      ink.lineWidth = 3;
      ink.strokeStyle = '#0b1826';
      ink.strokeText(label, x, y + dy);
      ink.fillStyle = '#f2f9ff';
      ink.fillText(label, x, y + dy);
    }
    const [x, y] = place([latitude, lon]);
    if (x >= 10 && x <= 330 && y >= 49 && y <= 222) {
      pin(x, y, 7, '#102738');
      pin(x, y, 5, '#ffdb82');
    }
    ink.textAlign = 'left';
    ink.fillStyle = '#8ec8de';
    ink.font = 'bold 13px system-ui';
    ink.fillText('BELOW SEA LEVEL', 345, 71);
    ink.fillText('ROUTE COMPLETE', 345, 140);
    ink.fillStyle = '#f0faff';
    ink.font = 'bold 25px system-ui';
    ink.fillText(number.format(Math.max(0, Math.round(-altitude))) + ' m', 345, 101);
    ink.fillText(Math.round(progress * 100) + '%', 345, 169);
    ink.fillStyle = '#102e48';
    ink.fillRect(345, 181, 151, 4);
    ink.fillStyle = '#55efd2';
    ink.fillRect(345, 181, 151 * progress, 4);
    ink.font = 'bold 13px system-ui';
    ink.fillText(phase.toUpperCase(), 345, 218, 151);
    ink.restore();
  };
}
