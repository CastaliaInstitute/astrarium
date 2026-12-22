import fs from 'node:fs'
import {sounds} from '../mission-samples.mjs'
const base=new URL('./',import.meta.url)
const html=fs.readFileSync(new URL('puppets-xibalba.html',base),'utf8')
const payload=JSON.stringify([sounds.voice[1],sounds.voice[0]])
const page=html.replace(/\/\*sounds\*\/\s*\[\]/,payload)
if(!page.includes(payload))throw Error('Missing sound bank')
fs.writeFileSync(new URL('../../artifacts/videos/puppets-xibalba.html',base),page)
