import {vocal} from '../parent-pwa/crew-singing.mjs'
import fs from 'node:fs'
const rate=24000
const data=new Float32Array(rate*27)
for(const [i,name] of ['pip','bruno','mimo','pip','crew','crew'].entries()){
  const sound=vocal(rate,name,i)
  data.set(sound,Math.round(rate*(.14+i*4.5)))
}
const wav=Buffer.alloc(44+data.length*2)
wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8)
wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22)
wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32)
wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(data.length*2,40)
data.forEach((s,i)=>wav.writeInt16LE(Math.round(s*32767),44+i*2))
fs.writeFileSync('artifacts/chichen/missions/Crew-K265.wav',wav)
