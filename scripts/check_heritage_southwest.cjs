// Verify actual provider traffic and capture each stop during its geographic inspection.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const targets={492:'plaza buildings',27:'UTM zone'}
const folder='artifacts/heritage-southwest'
fs.mkdirSync(folder,{recursive:true})
async function capture(b,id){
  const page=await b.newPage({viewport:{width:1100,height:720}})
  const errors=[]
  const tiles=new Set()
  page.on('pageerror',e=>errors.push(e.name))
  page.on('console',m=>{if(m.type()==='error'&&/shader error/i.test(m.text()))errors.push('shader')})
  page.on('response',r=>{
    const m=new URL(r.url()).pathname.match(/World_Imagery\/MapServer\/tile\/(\d+)\/(\d+)\/(\d+)/)
    if(m&&r.ok()&&Number(m[1])>=18&&r.headers()['content-length']!=='2521')tiles.add(m[0])
  })
  try{
    await page.goto('https://astrarium.castalia.institute/unesco/?site='+id,{waitUntil:'commit'})
    await page.waitForFunction(label=>document.getElementById('position')?.textContent.includes(label),targets[id],{timeout:90000})
    await page.waitForFunction(()=>document.getElementById('local-imagery')?.textContent.includes('World Imagery'),null,{timeout:90000})
    if(await page.locator('#street-panel').isVisible()) await page.locator('#street-close').click();await page.waitForTimeout(5500)
    await page.screenshot({path:folder+'/'+id+'.jpg',quality:92})
    assert.ok((await page.locator('#position').textContent()).includes(targets[id]))
    assert.deepEqual(errors,[])
    console.log(id,targets[id],tiles.size,'detailed tile responses')
  }finally{await page.close()}
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{for(const id of process.argv.length>2?process.argv.slice(2):Object.keys(targets))await capture(b,id)}
 finally{await b.close()}
})().catch(e=>{console.error(e.name,e.message.split('\n')[0].split('?')[0]);process.exitCode=1})
