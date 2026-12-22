// Listen to the four separated K.265 theme excerpts as rendered by the ship.
const fs=require('node:fs')
const src=require('esbuild').buildSync({entryPoints:['parent-pwa/nautilus-marimba.js'],platform:'node',bundle:true,format:'cjs',write:false}).outputFiles[0].text
const mod={exports:{}}
Function('module','exports',src)(mod,mod.exports)
const {calls,woodenBar}=mod.exports
const rate=44100
const samples=new Float32Array(rate*12)
calls.forEach((c,k)=>c.keys.forEach((bar,i)=>{
 const data=woodenBar(rate,bar), start=Math.round((.1+3*k+c.beat*i)*rate)
 for(let n=0;n<data.length;n++)samples[start+n]+=data[n]*c.strength*(i%2?.85:1)
}))
const wav=Buffer.alloc(44+2*samples.length)
wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8)
wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22)
wav.writeUInt32LE(rate,24);wav.writeUInt32LE(2*rate,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34)
wav.write('data',36);wav.writeUInt32LE(wav.length-44,40)
samples.forEach((x,i)=>wav.writeInt16LE(Math.round(32767*x),44+i*2))
fs.writeFileSync('artifacts/chichen/missions/Nautilus-K265.wav',wav)
