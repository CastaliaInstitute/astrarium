import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from '../parent-pwa/vendor/three.module.js'
import {HDRLoader} from '../parent-pwa/vendor/HDRLoader.js'
import {skyProbe,cloudMap} from '../parent-pwa/battles/skylight.js'
import {moments} from '../parent-pwa/battles/chronology.js'
import {solarPosition} from '../parent-pwa/saucer-daylight.js'

const clouds=cloudMap()
assert.equal(clouds.wrapS,T.RepeatWrapping)
assert.equal(clouds.wrapT,T.RepeatWrapping)
assert.deepEqual(clouds.image.data,cloudMap().image.data)
assert(clouds.image.data.some(n=>n>175) && clouds.image.data.some(n=>n<95))

const bytes=await readFile(new URL('../parent-pwa/battles/summer.hdr',import.meta.url))
const hdr=new HDRLoader().parse(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length))
const {probe,update}=skyProbe({...hdr,image:hdr})
const light=normal=>probe.sh.getIrradianceAt(normal,new T.Vector3()).multiplyScalar(probe.intensity)
const up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0)
for(const [key,periods] of Object.entries(moments)){
  const day=Number(key.split('-')[1])
  for(const p of periods){
    const {direction}=solarPosition(new Date(Date.UTC(1863,6,day,0,p.minute)),39.82,-77.24)
    const strength=T.MathUtils.smoothstep(direction.y,-.05,.32)
    update(direction,strength)
    if(!strength){
      assert.equal(light(up).length(),0)
      continue
    }
    assert(light(up).z>light(up).x)
    assert(light(down).x>light(down).z)
    for(let i=0;i<200;i++){
      const irradiance=light(new T.Vector3().setFromSphericalCoords(1,Math.acos(i/100-1),i*2.4))
      assert(irradiance.toArray().every(v=>v>=0 && v<3))
    }
  }
}
const east=new T.Vector3(1,0,0),west=east.clone().negate()
update(east,1)
const forward=light(east)
assert(forward.x>light(west).x)
update(west,1)
assert(forward.distanceTo(light(west))<.001)
update(west,0)
assert.equal(light(west).length(),0)
console.log('Sky rotation, soil reflection, finite irradiance and zero-weight isolation passed')

const {illuminateSun}=await import('../parent-pwa/battles/skylight.js')
const beam=new T.DirectionalLight()
let prior=new T.Vector3()
for(let i=-100;i<=1000;i++){
  const y=i/1000
  illuminateSun(beam,y,1)
  const rgb=new T.Vector3().fromArray(beam.color.toArray()).multiplyScalar(beam.intensity)
  assert(rgb.toArray().every((c,k)=>c>=prior.getComponent(k) && c<=2.55))
  assert.equal(rgb.length()===0,y<=0)
  assert(rgb.x>=rgb.y && rgb.y>=rgb.z)
  prior=rgb
  illuminateSun(beam,y,0)
  assert.equal(beam.intensity,1.52)
  assert.equal(beam.color.getHex(),0xffffff)
}
console.log('Sunset cutoff, daylight progression and neutral survey light passed')
