import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'

const src=fs.readFileSync('player/projectorlauncher/src/main/assets/hy83/xibalba/satellite.js','utf8')
const body=src.slice(src.indexOf('const layers'),src.indexOf('export {')).replace('import.meta.url',"'https://example.org/lcars/xibalba/satellite.js'")
for(const [online,saveData] of [[true,false],[false,false],[true,true]]){
  let loads=0,details=0
  class TextureLoader { async loadAsync(){loads++;return {}} }
  const api=vm.runInNewContext(body+'\nstream=async()=>count();({satelliteLayers,drape})',{
    T:{TextureLoader},URL,navigator:{onLine:online,connection:{saveData}},count:()=>details++
  })
  await Promise.all([api.satelliteLayers(),api.satelliteLayers()])
  assert.equal(loads,1)
  assert.equal(details,0)
  for(let i=0;i<2;i++){
    const material=api.drape({onBeforeCompile(){},customProgramCacheKey(){return 'test'}},'position.xz','1.')
    const shader={uniforms:{},fragmentShader:'void main() {}'}
    material.onBeforeCompile(shader,{})
    assert.ok(shader.uniforms.sentinel.value)
  }
  assert.equal(details,online&&!saveData?1:0)
}
console.log('Single base texture and deferred detail confirmed for online, offline and data saver')
