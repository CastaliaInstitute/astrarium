const width = 960, height = 540;
const range = (value, min, max) => Math.max(min, Math.min(max, value));

function loadArtwork(path) {
  const image = new Image();
  image.src = new URL(path, import.meta.url).href;
  return image.decode().then(() => image, () => null);
}

export async function loadPirateScenery() {
  const [entrance, cavern, ship] = await Promise.all([
    loadArtwork('./pirate-entrance.webp'),
    loadArtwork('./pirate-cavern.webp'),
    loadArtwork('./pirate-sloop.webp')
  ]);
  return { entrance, cavern, ship };
}

export function drawCavern(ink, image, distance, time) {
  if (!image) return false;
  const sway = 10 * Math.sin(distance * .042);
  const push = 1.10 + .045 * Math.sin(distance * .038);
  const expandedWidth = width * push, expandedHeight = height * push;
  ink.drawImage(image, sway + (width-expandedWidth)/2, (height-expandedHeight)*.47,
    expandedWidth, expandedHeight);
  const shade = ink.createRadialGradient(484,275,115,484,275,650);
  shade.addColorStop(0, 'transparent');
  shade.addColorStop(1, '#10091683');
  ink.fillStyle = shade;
  ink.fillRect(0,0,width,height);
  const lantern = ink.createRadialGradient(144,208,5,144,208,185);
  lantern.addColorStop(0, `rgba(255,137,56,${.11+.025*Math.sin(time*9.3)})`);
  lantern.addColorStop(1, 'transparent');
  ink.fillStyle = lantern;
  ink.fillRect(0,0,width,height);
  for (let i = 0; i < 48; i++) {
    const stride = ((i * .61803398 + distance * .01) % 1);
    const depth = stride * stride;
    const waveY = 290 + depth*250;
    const lane = (i*.754877666)%1;
    const bank = 82+depth*325;
    const x = 480+sway+(lane-.5)*bank*2 + Math.sin(time*2+i)*5;
    const glint = 5+depth*(16+i%7);
    ink.strokeStyle = i % 5 === 0 ? '#ffc68431' : '#8ad2bf28';
    ink.lineWidth = .7+depth*.6;
    ink.beginPath();
    ink.moveTo(x-glint,waveY);
    ink.quadraticCurveTo(x,waveY+2.2*depth,x+glint,waveY);
    ink.stroke();
  }
  return true;
}

export function drawEntrance(ink, image, distance, time) {
  if (!image || distance >= 19) return;
  const ratio = range(distance/19,0,1);
  const fade = range((1-ratio)/.47,0,1);
  const zoom = 1 + ratio*2.05;
  const imageWidth = width*zoom, imageHeight = height*zoom;
  ink.save();
  ink.globalAlpha = fade;
  ink.drawImage(image,(width-imageWidth)*.52,(height-imageHeight)*.61,imageWidth,imageHeight);
  // The launch cut moves through the mist at the center of the arch.
  if (ratio > .63) {
    const mist = ink.createRadialGradient(500,280,10,500,280,340);
    mist.addColorStop(0,'#94f2c47d');
    mist.addColorStop(1,'#4dbc9520');
    ink.fillStyle = mist;
    ink.globalAlpha *= Math.sin(time*3.3)*.08+.38;
    ink.fillRect(0,0,width,height);
  }
  ink.restore();
}

export function paintScenicShip(ink, image, x, y, time, flash, moving) {
  if (!image) return false;
  ink.save();
  ink.translate(x,y+17);
  if (moving) {
    for (let i=0;i<8;i++) {
      const phase=(i/8+time*.62)%1;
      ink.strokeStyle=`rgba(177,246,212,${(1-phase)*.35})`;
      ink.lineWidth=1.8;
      ink.beginPath();
      ink.ellipse(-15,8+phase*44,27+phase*26,5+phase*10,-.16,0,Math.PI);
      ink.stroke();
    }
  }
  ink.translate(0,Math.sin(time*3.75)*1.7);
  ink.rotate(Math.sin(time*3.8)*.025+(x-480)*.00015);
  if (flash > 0 && Math.sin(time*34) > 0) ink.globalAlpha = .63;
  const imageWidth = 196;
  const imageHeight = imageWidth*image.naturalHeight/image.naturalWidth;
  ink.drawImage(image,-imageWidth*.52,-imageHeight+18,imageWidth,imageHeight);
  ink.restore();
  return true;
}
