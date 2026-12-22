import * as T from "/vendor/three.module.js"
export function fabric(){const {sin,PI}=Math
  function textile(draw) {
    const tile = document.createElement("canvas");
    tile.width = 1024;
    tile.height = 640;
    const ctx = tile.getContext("2d");
    draw(ctx);
    const pixels = ctx.getImageData(0, 0, 1024, 640);
    let seed = 378;
    for (let i = 0; i < pixels.data.length; i += 4) {
      seed = (seed * 16807) % 2147483647;
      const k = i / 4,
        f =
          (seed / 2147483647 - 0.5) * 11 +
          1.8 * sin(k * 1.57) +
          1.5 * sin(Math.floor(k / 1024) * 2.1);
      for (let j = 0; j < 3; j++) pixels.data[i + j] += f;
    }
    ctx.putImageData(pixels, 0, 0);
    const texture = new T.CanvasTexture(tile);
    texture.colorSpace = T.SRGBColorSpace;
    return new T.MeshBasicMaterial({
      map: texture,
      transparent: true,
      side: T.DoubleSide,
      alphaTest: 0.25,
    });
  }
  function bloom(ctx, x, y, r, tint) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = tint;
    for (let j = 0; j < 8; j++) {
      ctx.rotate(PI / 4);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-r * 0.39, -r * 0.41, 0, -r * 0.9, 0, -r);
      ctx.bezierCurveTo(r * 0.39, -r * 0.45, r * 0.18, -r * 0.35, 0, 0);
      ctx.fill();
    }
    ctx.fillStyle = "#ffdf88";
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.21, 0, 7);
    ctx.fill();
    ctx.restore();
  }
  const gauze = textile((g) => {
    const f = g.createRadialGradient(510, 280, 30, 510, 280, 580);
    f.addColorStop(0, "#fff1b4");
    f.addColorStop(0.6, "#f9c469");
    f.addColorStop(1, "#b0542e");
    g.fillStyle = f;
    g.fillRect(0, 0, 1024, 640);
    for (let side of [0, 1]) {
      g.save();
      if (side) {
        g.translate(1024, 0);
        g.scale(-1, 1);
      }
      for (let i = 0; i < 3; i++) {
        g.strokeStyle = ["#812937", "#ffdc86", "#a0472a"][i];
        g.lineWidth = [12, 5, 3][i];
        g.strokeRect(12 + 11 * i, 15 + 11 * i, 1000 - 22 * i, 610 - 22 * i);
      }
      g.strokeStyle = "#96362b";
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(48, 598);
      g.bezierCurveTo(210, 362, -100, 119, 232, 72);
      g.stroke();
      for (let j = 0; j < 8; j++)
        bloom(
          g,
          67 + 21 * sin(j * 1.05),
          110 + j * 66,
          26 + (j % 3) * 6,
          "#893934",
        );
      for (let j = 0; j < 4; j++) bloom(g, 119 + j * 63, 59, 28, "#ae5336");
      g.restore();
    }
  });
return {textile,bloom,gauze}}
