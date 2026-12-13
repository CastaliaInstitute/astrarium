export function drawBodyMap(canvas, data, title, telemetry) {
  const ink = canvas.getContext('2d');
  const { width, height } = canvas;
  ink.fillStyle = '#071a27';
  ink.fillRect(0, 0, width, height);
  ink.fillStyle = '#79dcee';
  ink.font = 'bold 23px system-ui';
  ink.fillText('ANATOMY NAV', 18, 31);
  ink.fillStyle = '#e0faff';
  ink.font = 'bold 29px system-ui';
  ink.fillText(title, 18, 75, 255);
  ink.fillStyle = '#9cc2cf';
  ink.font = '20px system-ui';
  ink.fillText(telemetry, 18, 109, 255);

  const area = { x: 286, y: 22, width: width - 307, height: height - 43 };
  ink.strokeStyle = '#264e5a';
  ink.lineWidth = 2;
  ink.strokeRect(area.x, area.y, area.width, area.height);
  const anchor = (x, y) => [area.x + 10 + x * (area.width - 20), area.y + 10 + y * (area.height - 20)];
  if (data?.path) {
    const horizontal = data.path.map(point => point[0]), vertical = data.path.map(point => point[1]);
    const x = Math.min(...horizontal), y = Math.min(...vertical);
    const w = Math.max(.001, Math.max(...horizontal) - x), h = Math.max(.001, Math.max(...vertical) - y);
    const aspect = Math.min((area.width - 20) / w, (area.height - 20) / h);
    const project = ([px, py]) => [
      area.x + area.width / 2 + (px - x - w / 2) * aspect,
      area.y + area.height / 2 + (py - y - h / 2) * aspect
    ];
    ink.beginPath();
    data.path.forEach((point, i) => i ? ink.lineTo(...project(point)) : ink.moveTo(...project(point)));
    ink.strokeStyle = '#66cad7';
    ink.lineWidth = 4;
    ink.stroke();
    drawMarker(ink, project(data.position));
  } else if (data?.position) {
    const [cx, cy] = anchor(.5, .5);
    ink.strokeStyle = '#4b8997';
    ink.beginPath();
    ink.ellipse(cx, cy, (area.width - 20) / 2, (area.height - 20) / 2, 0, 0, Math.PI * 2);
    ink.stroke();
    drawMarker(ink, anchor((data.position.x + 1) / 2, (data.position.y + 1) / 2));
  }
}
function drawMarker(ink, [x, y]) {
  ink.save();
  ink.shadowColor = '#ffd17e';
  ink.shadowBlur = 12;
  ink.fillStyle = '#ffdc96';
  ink.beginPath();
  ink.arc(x, y, 7, 0, Math.PI * 2);
  ink.fill();
  ink.restore();
}

export function drawScienceReadout(canvas, record, location) {
  const ink = canvas.getContext('2d');
  ink.fillStyle = '#0a1a2b';
  ink.fillRect(0, 0, canvas.width, canvas.height);
  ink.font = 'bold 24px system-ui';
  ink.fillStyle = '#8ce8d3';
  ink.fillText('SCIENCE', 18, 31);
  ink.fillStyle = '#f1ffff';
  ink.font = 'bold 33px system-ui';
  ink.fillText(record?.title ?? location, 18, 73, canvas.width - 36);
  ink.font = '22px system-ui';
  ink.fillStyle = '#a7cdd3';
  const rows = record?.facts?.slice(0, 3).map(([key, value]) => key + ' · ' + value) ??
    ['Select a specimen to inspect it.'];
  for (const [i, line] of rows.entries()) ink.fillText(line, 18, 109 + i * 32, canvas.width - 36);
}
