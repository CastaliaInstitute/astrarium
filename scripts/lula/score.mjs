// Mozart K.265, theme, Breitkopf & Härtel 1878. Existing rehearsal instruments.
import { sounds } from "../mission-samples.mjs";
import { woodenBar } from "../../parent-pwa/nautilus-marimba.js";
import { beat, vocal } from "../../parent-pwa/crew-singing.mjs";
import fs from "node:fs";
const dir = "/tmp/lula/paper/dance/";
for (const [i, name] of ["ship", "finn"].entries())
  fs.writeFileSync(dir + name + ".raw", Buffer.from(sounds.voice[i], "base64"));
const rate = 24000;
for (const [name, keys] of Object.entries({
  a: [0, 0, 4, 4, 5, 5, 4],
  b: [3, 3, 2, 2, 1, 1, 0],
})) {
  const out = new Float32Array(Math.round(rate * (8 * beat + 0.18)));
  keys.forEach((key, i) =>
    woodenBar(rate, key).forEach((v, j) => {
      let k = Math.round(rate * i * beat) + j;
      if (k < out.length) out[k] += v;
    }),
  );
  fs.writeFileSync(dir + name + ".raw", Buffer.from(out.buffer));
}
fs.writeFileSync(dir + "sing.raw", Buffer.from(vocal(rate, "crew", 1).buffer));
// Two-bar excerpts from the same 1878 theme. Literal melody, different colours.
import {melody} from "../../parent-pwa/crew-singing.mjs";
for(const [name,line,half,step,octave] of [
 ["aleia",0,1,.40,1],["mimo",1,0,.275,1],["lula",2,0,.255,2],
 ["ball",2,1,.28,.5],["door",1,1,.328,.5]
]){
 const notes=melody[line].slice(half*4,half*4+4)
 const out=new Float32Array(Math.round(rate*step*4))
 notes.forEach((n,i)=>{
  const freq=261.625565*octave*2**(n/12)
  const duration=step*(i===2&&half?2:1)
  for(let j=0;j<Math.floor(rate*duration);j++){
   const t=j/rate, x=2*Math.PI*freq*t
   const wave=name==='aleia'?Math.sin(x)+.33*Math.sin(2*x)+.16*Math.sin(3*x):
    name==='lula'?Math.sin(x)+.1*Math.sin(2*x):
    name==='mimo'?Math.sin(x)+.29*Math.sin(3*x)+.11*Math.sin(5*x):
    name==='ball'?Math.sin(x)+.66*Math.sin(2*x)+.16*Math.sin(4*x):
    Math.sin(x)+.48*Math.sin(2*x)+.32*Math.sin(3*x)+.2*Math.sin(4*x)
   const decay={aleia:1,lula:7,mimo:4,ball:17,door:6}[name]
   out[Math.round(i*step*rate)+j]=wave*Math.exp(-decay*t)*Math.min(1,t/(name==='aleia'?.055:.009),(duration-t)/.055)
  }
 })
 fs.writeFileSync(dir+name+'.raw',Buffer.from(out.buffer))
}
