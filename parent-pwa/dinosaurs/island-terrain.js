import { aviaryRoad, clamp, eastRoad, ellipse, frontGateSite, gateDriveway, lagoon, landscape, mix, noise,
  riverPath, parkLandmarks, parkRoad, crossingEnds } from './island-geography.js';

const bounds = { x: -760, z: -560, width: 1480, depth: 1017.5 };

export function projectIsland(x, z) {
  return [(x - bounds.x) / bounds.width, (z - bounds.z) / bounds.depth];
}

function line(ctx, points, width, color, dashes = []) {
  ctx.save();
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.setLineDash(dashes);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach(([x, z], i) => {
    const [u, v] = projectIsland(x, z);
    ctx[i ? 'lineTo' : 'moveTo'](u * ctx.canvas.width, v * ctx.canvas.height);
  });
  ctx.stroke();
  ctx.restore();
}

function caption(ctx, caption, worldX, worldZ, color) {
  const [x, z] = projectIsland(worldX, worldZ);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 19px Georgia, serif';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#102824bd';
  ctx.strokeText(caption, x * ctx.canvas.width, z * ctx.canvas.height);
  ctx.fillStyle = color;
  ctx.fillText(caption, x * ctx.canvas.width, z * ctx.canvas.height);
  ctx.restore();
}

export function paintIsland(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const { width, height } = canvas;
  const raster = document.createElement('canvas');
  const cols = raster.width = Math.ceil(width / 2);
  const rows = raster.height = Math.ceil(height / 2);
  const ground = new Float32Array(cols * rows);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      ground[x + cols * y] = landscape(bounds.x + bounds.width * x / cols, bounds.z + bounds.depth * y / rows);
    }
  }

  const rasterCtx = raster.getContext('2d');
  const image = rasterCtx.createImageData(cols, rows);
  for (let y = 0; y < rows; y++) {
    const z = bounds.z + bounds.depth * y / rows;
    for (let x = 0; x < cols; x++) {
      const worldX = bounds.x + bounds.width * x / cols;
      const i = x + cols * y;
      const elevation = ground[i];
      const isLagoon = elevation < lagoon.y && ellipse(worldX,z,lagoon.x,lagoon.z,lagoon.rx,lagoon.rz) < 1.14;
      const detail = noise(worldX * .075, z * .075);
      let color;
      let shade = (detail - .5) * 9;
      if (elevation < 0 || isLagoon) {
        const depth = (isLagoon ? lagoon.y : 0) - elevation;
        const shelf = Math.exp(-depth / 11);
        color = [mix(18, 75, shelf), mix(48, 132, shelf), mix(56, 115, shelf)];
        if (Math.abs(Math.sin(depth * .28)) < .075 && depth < 38) shade += 7;
      } else if (elevation < 5) {
        color = [153, 150, 102];
      } else {
        const northwest = ground[Math.max(0,x-1) + cols * Math.max(0,y-1)];
        const relief = clamp((elevation - northwest) * 11, -37, 37);
        const rock = clamp((elevation - 47) / 132, 0, 1);
        color = [mix(55 + 34 * detail, 153, rock), mix(96 + 39 * detail, 134, rock),
          mix(60 + 16 * detail, 99, rock)];
        shade += relief;
        if (Math.abs(Math.sin(elevation * .23)) < .07) shade -= 12;
      }
      color.forEach((channel, index) => { image.data[4*i + index] = channel + shade; });
      image.data[4*i + 3] = 255;
    }
  }
  rasterCtx.putImageData(image, 0, 0);
  ctx.drawImage(raster, 0, 0, width, height);
  const stream = riverPath.getSpacedPoints(54).map(({x,z}) => [x,z]);
  line(ctx, stream, 6, '#27574f');
  line(ctx, stream, 2.6, '#a4d1c0');
  caption(ctx, 'Northern volcano', -75, -357, '#eee1b9');
  for(const road of [parkRoad,eastRoad,aviaryRoad,[...gateDriveway].reverse().concat([[frontGateSite.x,frontGateSite.z]])]){
    line(ctx,road,4.2,'#2b3125b3');
    line(ctx,road,1.6,'#e5c688');
  }
  line(ctx,crossingEnds,3.4,'#b1b9a1');
  line(ctx,[[-279,218],[-231,210]],3.1,'#d7be8e');
  const offsets = { pier: [-52,18], station: [13,15], bridge: [61,-7] };
  for (const [id,entry] of Object.entries(parkLandmarks)) {
    const [dx,dz]=offsets[id];
    caption(ctx,entry.name,entry.x+dx,entry.z+dz,'#fad8a1');
  }
  caption(ctx, 'Central Lagoon', lagoon.x, lagoon.z, '#ddf0d7');
  caption(ctx, 'Pacific Ocean', -552, 143, '#accbcc');
}
