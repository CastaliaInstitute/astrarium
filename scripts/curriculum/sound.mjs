// Same Mozart K.265 opening as the existing player, with shorter releases for articulation.
import {sounds} from '../mission-samples.mjs'
import {beat} from '../../parent-pwa/crew-singing.mjs'
const bytes=Buffer.from(sounds.voice[0],'base64')
for(let i=0;i<bytes.length/2;i++){
 const t=i/24000
 const factor=t>=4*beat?0:Math.min(1,Math.max(0,(.15-t%beat)/.03))
 bytes.writeInt16LE(Math.round(bytes.readInt16LE(2*i)*factor),2*i)
}
process.stdout.write(JSON.stringify([[bytes.toString('base64'),sounds.voice[0]],sounds.pace,sounds.strength,sounds.register,sounds.voice,sounds.phrase]))
