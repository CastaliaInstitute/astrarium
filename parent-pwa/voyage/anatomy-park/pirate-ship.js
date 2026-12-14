function outline(ink, fill, stroke, draw) {
  ink.beginPath();
  draw(ink);
  if (fill) {
    ink.fillStyle = fill;
    ink.fill();
  }
  if (stroke) {
    ink.strokeStyle = stroke;
    ink.stroke();
  }
}

function sail(ink, x, top, width, height, time) {
  const billow = 4 * Math.sin(time * 4 + top);
  const canvas = ink.createLinearGradient(x - width, top, x + width, top + height);
  canvas.addColorStop(0, '#fff0c9');
  canvas.addColorStop(.60, '#d9ae7c');
  canvas.addColorStop(1, '#98614b');
  ink.lineWidth = 1.5;
  outline(ink, canvas, '#824e3c', path => {
    path.moveTo(x-width,top);
    path.quadraticCurveTo(x,top-6,x+width,top);
    path.bezierCurveTo(x+width+billow,top+height*.4,x+width*.87,top+height*.8,x+width+3,top+height);
    path.quadraticCurveTo(x,top+height-9,x-width-3,top+height);
    path.quadraticCurveTo(x-width*.69,top+height*.52,x-width,top);
    path.closePath();
  });
  ink.lineWidth = 1;
  outline(ink, null, '#85584168', path => {
    for (const seam of [-.64,-.31,.31,.64]) {
      path.moveTo(x+width*seam,top+2);
      path.quadraticCurveTo(x+width*seam+billow,top+height*.48,x+width*seam-1,top+height-4);
    }
  });
}

function pennant(ink, x, y, time) {
  const wave = 4 * Math.sin(time * 5);
  outline(ink, '#201621', '#ddb787', path => {
    path.moveTo(x,y);
    path.quadraticCurveTo(x+14,y-7+wave,x+34,y-2);
    path.lineTo(x+27,y+8);
    path.lineTo(x+36,y+17);
    path.quadraticCurveTo(x+17,y+13+wave,x,y+21);
    path.closePath();
  });
  ink.fillStyle = '#f5e6c6';
  ink.beginPath();
  ink.arc(x+15,y+7,4,0,Math.PI*2);
  ink.fill();
  ink.fillRect(x+12,y+10,6,3);
  ink.strokeStyle = '#f5e6c6';
  ink.lineWidth = 1.25;
  ink.beginPath();
  ink.moveTo(x+10,y+12); ink.lineTo(x+20,y+17);
  ink.moveTo(x+20,y+12); ink.lineTo(x+10,y+17);
  ink.stroke();
}

export function drawPirateShip(ink, x, y, time, flash, moving) {
  ink.save();
  ink.translate(x,y+12);
  if (moving) {
    for (let i=0;i<8;i++) {
      const phase = (i/8 + time*.63) % 1;
      ink.strokeStyle = `rgba(185,248,221,${(1-phase)*.32})`;
      ink.lineWidth = 2;
      ink.beginPath();
      ink.ellipse(0,17+phase*45,23+phase*31,5+phase*10,0,0,Math.PI);
      ink.stroke();
    }
  }
  ink.translate(0,2*Math.sin(time*3.3));
  ink.rotate(Math.sin(time*3.8)*.028);
  const hull = ink.createLinearGradient(-70,-45,72,24);
  hull.addColorStop(0,'#1d0c20');
  hull.addColorStop(.48,flash?'#cb5852':'#5c292d');
  hull.addColorStop(.8,'#984c36');
  hull.addColorStop(1,'#381727');
  ink.lineWidth = 2.5;
  outline(ink,hull,'#241426',path=>{
    path.moveTo(-72,-22);
    path.quadraticCurveTo(-68,14,-34,23);
    path.quadraticCurveTo(13,35,48,16);
    path.quadraticCurveTo(72,3,78,-41);
    path.quadraticCurveTo(36,-65,-11,-51);
    path.quadraticCurveTo(-47,-40,-72,-22);
    path.closePath();
  });
  ink.lineWidth = 3;
  outline(ink,null,'#d08a54',path=>{
    path.moveTo(-66,-13);
    path.bezierCurveTo(-36,7,39,1,74,-31);
    path.moveTo(-59,5);
    path.bezierCurveTo(-31,21,41,14,67,-11);
  });
  outline(ink,'#a06447','#f0ab65',path=>{
    path.moveTo(-67,-23);
    path.quadraticCurveTo(-57,-43,-15,-53);
    path.quadraticCurveTo(35,-64,75,-42);
    path.quadraticCurveTo(52,-20,20,-13);
    path.quadraticCurveTo(-31,0,-67,-23);
    path.closePath();
  });
  ink.lineWidth = 1;
  outline(ink,null,'#4a263182',path=>{
    for (let plank=0;plank<6;plank++) {
      path.moveTo(-58+plank*7,-25+plank*2);
      path.quadraticCurveTo(-12+plank*3,-38+plank*2,67-plank*3,-44+plank*4);
    }
  });
  for (let port=0;port<4;port++) {
    ink.fillStyle='#e59f5a';
    ink.fillRect(-30+port*18,2-port*1.5,7,7);
    ink.fillStyle='#30202c';
    ink.fillRect(-28+port*18,4-port*1.5,3,3);
  }
  ink.lineWidth=2;
  outline(ink,null,'#f7c982',path=>{
    path.moveTo(-61,-24);
    path.quadraticCurveTo(-23,-9,28,-25);
    path.quadraticCurveTo(58,-34,75,-42);
    path.moveTo(67,-39); path.lineTo(92,-60);
    for (let rail=0;rail<7;rail++){
      path.moveTo(-59+rail*18,-24-rail*2);
      path.lineTo(-59+rail*18,-18-rail*2);
    }
  });
  ink.lineWidth=1.35;
  outline(ink,null,'#5b3340',path=>{
    path.moveTo(-63,-29); path.lineTo(-16,-135); path.lineTo(29,-30);
    path.moveTo(-5,-26); path.lineTo(39,-119); path.lineTo(72,-42);
    path.moveTo(-16,-135); path.lineTo(39,-119); path.lineTo(91,-59);
  });
  ink.lineWidth=5;
  outline(ink,null,'#623831',path=>{
    path.moveTo(-16,-26);path.lineTo(-16,-140);
    path.moveTo(39,-40);path.lineTo(39,-121);
  });
  sail(ink,39,-110,25,39,time);
  sail(ink,-16,-126,33,52,time);
  sail(ink,-16,-68,29,21,time+.6);
  pennant(ink,-15,-144,time);
  ink.restore();
}
