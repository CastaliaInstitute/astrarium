import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const source=readFileSync('parent-pwa/saucer-reality.js','utf8')
const select=vm.runInNewContext(source.slice(source.indexOf('export function selectDestinationDimension')).replace('export ','')+'\nselectDestinationDimension')
const state={mode:'reality',get fae(){return this.mode==='fae'},select(mode){this.mode=mode}}
const visit=item=>select(state,{type:'earth',...item})
visit({id:'isla-nublar',dimension:'fae'})
assert.equal(state.mode,'fae')
visit({id:'atlantis',dimension:'reality'})
assert.equal(state.mode,'reality')
visit({id:'atlantis',dimension:'fae'})
assert.equal(state.mode,'fae')
visit({id:'el-castillo'})
assert.equal(state.mode,'reality')
for(const id of ['xibalba','qin-estate']){
 visit({id,dimension:'fae',interior:true})
 assert.equal(state.mode,'reality','Keep the surface visible before crossing')
}
state.mode='past'
visit({id:'coast',coast:true})
assert.equal(state.mode,'past')
for(const path of ['parent-pwa/saucer-world.js','player/projectorlauncher/src/main/assets/hy83/saucer-world.js']){
 const world=readFileSync(path,'utf8')
 const start=world.indexOf('if(pass.autoEnter')
 assert(start>0)
 const cross=vm.runInNewContext('(pass,beginFae)=>{'+world.slice(start,world.indexOf('\n    }',start)+6)+'}')
 const pass={autoEnter:true,held:false,submerged:false},calls=[]
 const tick=()=>cross(pass,name=>calls.push(name))
 tick();pass.held=true;pass.submerged=true;tick()
 assert.equal(calls.length,0)
 pass.held=false;tick();tick()
 assert.deepEqual(calls,['Xibalba'])
}
console.log('Fae destination, reality counterpart, coast and crossing checks passed')
