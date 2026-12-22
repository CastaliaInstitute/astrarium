import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {script} from './episode.mjs'
const shots=JSON.parse(readFileSync((process.env.LULA_RENDER_ROOT||'/tmp/lula/paper')+'/studio/shots.json'))
const score=script(shots)
assert.deepEqual(score.filter(s=>s.wait).map(s=>[s.at+s.seconds,s.wait]),[
 [201.7,'drum'],[226.7,'drum'],[242.4,'drum'],[971.55,'curtain'],[980.65,'curtain']
])
for(const [i,s] of score.entries()){
 assert(s.seconds>0)
 if(i>0)assert(Math.abs(s.at-score[i-1].at-score[i-1].seconds)<.001)
 for(const stem of ['voice','music']){
  assert.equal(statSync('player/projectorlauncher/build/episodeAssets/lula/cues/'+stem+i+'.pcm').size,Math.round(24000*s.seconds)*2)
 }
 if(s.kind==='puppets')assert(Math.floor((s.offset+s.seconds-.00001)*24)<shots[s.index].faces.length)
}
assert.equal(new Set(score.filter(s=>s.kind==='puppets').map(s=>s.index)).size,shots.length)
console.log(score.length,'cues checked, including all',shots.length,'puppet scenes')
