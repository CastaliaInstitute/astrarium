import {woodenBar,calls} from '../parent-pwa/nautilus-marimba.js'
import {vocal,beat} from '../parent-pwa/crew-singing.mjs'
const rate=24000
function bars(keys=calls[0].keys,interval=beat,octave=1){
 const out=new Float32Array(Math.ceil(rate*(4*interval+.19)))
 for(const [i,key] of keys.entries()){
  const tone=woodenBar(rate/octave,key)
  const offset=Math.round(rate*i*interval)
  for(let j=0;j<tone.length&&j+offset<out.length;j++)out[j+offset]+=tone[j]
 }
 return out
}
function encode(data,gain=.16){
 let peak=0
 for(const v of data)peak=Math.max(peak,Math.abs(v))
 const pcm=Buffer.alloc(data.length*2)
 data.forEach((v,i)=>pcm.writeInt16LE(Math.round(v*gain*32767/peak*Math.min(1,(data.length-i)/400)),2*i))
 return pcm.toString('base64')
}
const main=encode(bars())
export const sounds={
 voice:[main,encode(vocal(rate,'pip',0,1))],
 pace:[encode(bars(undefined,.64)),encode(bars(undefined,.32))],
 strength:[encode(bars(),.055),main],
 register:[main,encode(bars(undefined,beat,2))],
 phrase:[main,encode(bars(calls[2].keys))]
}
