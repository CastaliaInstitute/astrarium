import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const source=fs.readFileSync('player/projectorlauncher/src/main/assets/hy83/saucer-world.js','utf8')
const body=source.slice(source.indexOf('  let inspectionId='),source.indexOf('  function bindLandmarkControls()'))
const noop=()=>{}
for(const action of ['exit','replace','lateSuccess','cancelBeforeDecode']){
  const elements={}, $=id=>elements[id]??={dataset:{}}
  $('world').dataset.loadingSite='true'
  const pending=new Map()
  let wake
  const ctx={glVisible:true,setTimeout:fn=>{wake=fn},$,route:new URLSearchParams(),templeEnd:93,lakeStart:120,passageLength:150,arrivalSeconds:178,
    window:{NautilusGL:{seek:noop}},dimension:{select:noop},landmarks:[{id:'el-castillo'}],
    inspectedLandmark:null,insideCastillo:null,groundsRequest:Promise.resolve(),earthRadius:6371000,radians:.017,
    chooseCamera:noop,activateEarth:noop,configureCourse:noop,sealHatch:noop,visitLake:{},enterCastillo:{},
    navigationDrawer:{classList:{remove:noop}},landmarkLight:{},console,
    startXibalbaFlight(){ctx.insideCastillo={distance:-178}},
    leaveCastillo(){ctx.insideCastillo=null},
    landmarkScenery:{load:site=>new Promise((resolve,reject)=>pending.set(site.id,{resolve,reject})),place:noop}}
  const inspect=vm.runInNewContext(body+'\ninspectLandmark',ctx)
  const first=inspect({id:'xibalba',name:'Xibalba'},-178)
  await new Promise(resolve=>setImmediate(resolve))
  assert(ctx.insideCastillo)
  assert.equal($('world').dataset.loadingSite,undefined)
  assert.equal($('visitLandmark').disabled,false)
  assert.equal(pending.size,0)
  if(action==='cancelBeforeDecode'){
    ctx.leaveCastillo()
    wake()
    await first
    assert.equal(pending.size,0)
    continue
  }
  ctx.insideCastillo.distance=0
  wake()
  await new Promise(resolve=>setImmediate(resolve))
  ctx.leaveCastillo()
  const second=action==='replace'?inspect({id:'other',name:'Other'},0):null
  const status=$('landmarkStatus').textContent
  if(action==='lateSuccess')pending.get('el-castillo').resolve({})
  else pending.get('el-castillo').reject(new Error('Late failure'))
  await first
  assert.equal($('landmarkStatus').textContent,status)
  assert.equal($('visitLandmark').disabled,!!second)
  if(second){
    pending.get('other').resolve({position:{copy:noop}})
    await second
    assert.equal(ctx.inspectedLandmark.id,'other')
    assert.equal($('visitLandmark').disabled,false)
  }
}
console.log('Early exit and destination replacement passed')
