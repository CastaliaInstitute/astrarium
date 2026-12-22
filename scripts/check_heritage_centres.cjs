// Verify actual provider traffic and capture each stop during its geographic inspection.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const targets={"192": "Shibam · walled city", "1437": "Erbil · citadel", "1346": "Tabriz · bazaar district", "689": "As-Salt · hillside quarter", "1042": "Acre · old city", "1096": "Tel Aviv · White City", "1361": "Jeddah · Al-Balad", "973": "Bardejov · market square","948": "Hội An · riverside quarter", "1223": "George Town · shophouses", "479": "Luang Prabang · peninsula", "502": "Vigan · historic centre", "1541": "Kulangsu · harbour quarter", "1671": "Yogyakarta · northern square", "1324": "Hahoe · village", "450": "Kandy · lakeside quarter", "1605": "Jaipur · bazaar streets", "1551": "Ahmadabad · old city","498": "Sousse · medina", "1769": "Sidi Bou Saïd · hilltop", "565": "Algiers · Kasbah", "331": "Marrakesh · medina", "1058": "Mazagan · El Jadida", "1401": "Rabat · Kasbah of the Udayas", "188": "M’Zab · Ghardaïa","95": "Dubrovnik · Stradun", "97": "Split · palace district", "217": "Nessebar · peninsula", "125": "Ohrid · lakeside quarter", "733": "Ferrara · cathedral district", "401": "Hollókő · village", "618": "Banská Štiavnica · centre", "942": "Patmos · Chora", "569": "Berat · Mangalem", "1245": "San Marino · ridge","819": "Punda · Willemstad", "940": "Paramaribo city centre", "1376": "Bridgetown centre", "983": "St George · Bermuda", "451": "Galle Fort", "1055": "Lamu waterfront", "1189": "Harar Jugol",500:'Plaza Mayor',755:'Luiz I',1110:'St. Paul',309:'Terreiro de Jesus',863:'Parque Calderón'}
const folder='artifacts/heritage-centres'
fs.mkdirSync(folder,{recursive:true})
async function capture(b,id){
  const page=await b.newPage({viewport:{width:1100,height:720}})
  if(process.env.PREVIEW)await page.route(/\/(inspect\.js|earth-approach\.js|earth-elevation\.js|piazza-blocks\.js|blocks-\d+\.json)(\?|$)/,r=>r.fulfill({path:'/tmp/unesco-home-quiet'+new URL(r.request().url()).pathname}))
  if(process.env.PROBE)await page.route('**/inspect.js*',async r=>r.fulfill({contentType:'text/javascript',body:(process.env.PREVIEW?fs.readFileSync('/tmp/unesco-home-quiet'+new URL(r.request().url()).pathname,'utf8'):await (await r.fetch()).text())+'\nwindow.groundProbe=earth;'}))
  const errors=[]
  const expectedBlocks={192:493,1437:208,1346:126,689:186,1042:57,1096:255,1361:98,973:288,948:1163,1223:486,479:226,502:350,1541:220,1671:368,1324:252,450:81,1605:89,1551:283,498:677,1769:162,565:794,331:438,1058:332,1401:289,188:275,95:450,97:245,217:344,125:496,733:168,401:112,618:265,942:887,569:154,1245:168,819:251,940:239,1376:120,983:203,451:352,1055:506,1189:398}
  const blocks=expectedBlocks[id] && page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/blocks-'+id+'.json'),{timeout:90000})
  const tiles=new Set()
  page.on('pageerror',e=>errors.push(e.name))
  page.on('console',m=>{if(m.type()==='error'&&/shader error/i.test(m.text()))errors.push('shader')})
  page.on('response',r=>{
    const m=new URL(r.url()).pathname.match(/World_Imagery\/MapServer\/tile\/(\d+)\/(\d+)\/(\d+)/)
    if(m&&r.ok()&&Number(m[1])>=(id==='188'?17:18)&&r.headers()['content-length']!=='2521')tiles.add(m[0])
  })
  try{
    await page.goto('https://astrarium.castalia.institute/unesco/?site='+id,{waitUntil:'commit'})
    await page.waitForFunction(label=>document.getElementById('position')?.textContent.includes(label),targets[id],{timeout:90000})
    await page.waitForFunction(()=>document.getElementById('local-imagery')?.textContent.includes('World Imagery'),null,{timeout:90000})
    await page.waitForTimeout(3050)
    if(process.env.PROBE){const stats=await page.evaluate(()=>{
      const a=groundProbe.ground.geometry.attributes.position
      let min=Infinity,max=-Infinity,delta=0
      for(let j=1;j<a.count;j++){
        const y=a.getY(j)
        min=Math.min(min,y);max=Math.max(max,y)
        if(j>=513)delta=Math.max(delta,Math.abs(y-a.getY(j-513)))
        if(j%513)delta=Math.max(delta,Math.abs(y-a.getY(j-1)))
      }
      return {min:min*145,max:max*145,delta:delta*145,datum:groundProbe.ground.geometry.userData.zeroMetres}
    });console.log(id,stats);assert(stats.delta<100 && stats.max-stats.min<2000);}
    await page.screenshot({path:folder+'/'+id+'.jpg',quality:92})
    assert.ok((await page.locator('#position').textContent()).includes(targets[id]))
    if(blocks){
      assert.equal((await (await blocks).json()).length,expectedBlocks[id])
      assert.ok(tiles.size>0)
    }
    assert.deepEqual(errors,[])
    console.log(id,targets[id],tiles.size,'detailed tile responses, max zoom',Math.max(...[...tiles].map(t=>Number(t.split('/')[3]))))
  }finally{await page.close()}
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{for(const id of process.argv.length>2?process.argv.slice(2):Object.keys(targets))await capture(b,id)}
 finally{await b.close()}
})().catch(e=>{console.error(e.name,e.message.split('\n')[0].split('?')[0]);process.exitCode=1})
