import assert from 'node:assert/strict'
import {streetHeight,rings} from '../parent-pwa/models/landmarks/castalia-streets.js'
import {yearsAt,fractionAt,maxYears} from '../parent-pwa/warp-horizon.js'
import {accounts} from '../parent-pwa/castalia-polis.js'
for(let i=0;i<6;i++){
  const angle=i*Math.PI/3
  let old=8
  for(let j=3130;j>=90;j--){
    const y=streetHeight(j/10*Math.sin(angle),j/10*Math.cos(angle))
    assert.ok(y!==null && Math.abs(y-old)<.05,JSON.stringify({i,j,y,old}))
    old=y
  }
}
for(const [radius,count,h] of rings){
  for(const sign of [-1,1])for(let i=0;i<720;i++){
    const angle=i*Math.PI/360,r=radius+sign*19
    assert.equal(streetHeight(r*Math.sin(angle),r*Math.cos(angle)),h)
  }
  assert.equal(streetHeight(radius*Math.sin(2*Math.PI/count),radius*Math.cos(2*Math.PI/count)),null)
}
for(const years of [0,1,2,100,1000,100000,maxYears])assert.equal(yearsAt(fractionAt(years)),years)
const p={school:12,works:12,reserve:35,drought:false}
for(const n of [1,2,20,1000000]){
  const a=accounts(p,n)
  assert.ok(a.ration<=100 && a.stock<=4200 && a.stock>=0)
  console.log(n,a)
}
assert.ok(accounts({...p,drought:true},6).ration<accounts(p,6).ration)
console.log('Six bridges, six circular promenades, time mapping and grain accounts passed.')
