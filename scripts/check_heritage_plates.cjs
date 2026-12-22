const {chromium}=require('playwright'), fs=require('fs'), assert=require('node:assert/strict')
const folder='artifacts/heritage-plates'
fs.mkdirSync(folder,{recursive:true})
;(async()=>{
const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
for(const id of process.argv.length>2?process.argv.slice(2):[278,114,1455,517,1186,1527,1405,1014,1632,1723,966,1285,698]){
 const p=await b.newPage({viewport:{width:process.env.WIDE?1280:390,height:800}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.name))
 if(process.env.PREVIEW)await p.route('**/*',r=>{
 const url=new URL(r.request().url()),path=url.pathname
 if(path.endsWith('/whales.js')||path.includes('/surfaces/landform')||path.endsWith('/brodgar.js')||/blocks-2[35][15]\.json$/.test(path)||path.endsWith('/mughal.js')||path.endsWith('/blocks-232.json')||path.endsWith('/blocks-252.json')||path.endsWith('/angkor.js')||path.endsWith('/blocks-668.json')||path.endsWith('/piazza-blocks.js')||path.endsWith('/blocks-87.json')||path==='/unesco/'||path.endsWith('/inspect.js')||path.endsWith('/fossils.js')||path.endsWith('/parks.js')||path.includes('/park-')||path.endsWith('/earth-approach.js')||path.includes('/specimens/'))return r.fulfill({path:'/tmp/unesco-home-quiet'+path+(path==='/unesco/'?'index.html':'')})
 return r.continue()})
 await p.goto('https://astrarium.castalia.institute/unesco/?site='+id,{waitUntil:'commit'})
 const item=p.locator('[data-specimen-site="'+id+'"]:not([hidden])')
 await item.waitFor({state:'attached',timeout:50000})
 if(process.env.AUTO){
   const dialog=p.locator('#fossil-viewer')
   await dialog.waitFor({state:'visible',timeout:String(id)==='150'?420000:90000})
   for(const alt of await item.locator('img').evaluateAll(images=>images.map(i=>i.alt))){
     await p.waitForFunction(alt=>document.querySelector('#fossil-viewer img')?.alt===alt,alt,{timeout:16000})
     console.log('Auto',alt)
   }
   await dialog.waitFor({state:'hidden',timeout:16000})
   await item.waitFor({state:'detached',timeout:30000})
   assert.deepEqual(errors,[])
   console.log('Resumed route',id)
   await p.close()
   continue
 }
 await p.locator('#scienceDrawer > summary').click()
 await item.locator('summary').click()
 for(const i of await item.locator('img').all())await i.evaluate(img=>{img.loading='eager';return img.decode()})
 await item.locator('figure > a').first().click()
 const img=p.locator('#fossil-viewer img')
 await img.waitFor({timeout:5000})
 for(let j=0;j<await item.locator('figure').count();j++){
 if(j)await p.locator('#fossil-viewer [data-next]').click()
 assert.equal(await img.getAttribute('alt'),await item.locator('img').nth(j).getAttribute('alt'))
 if(String(id)==='150' && [1,3].includes(j)){
   const src=await img.evaluate(i=>i.currentSrc)
   assert(src.endsWith(process.env.WIDE?'-3200.webp':'-1600.webp'),src)
 }
 if(String(id)==='1090'){
   const source=await img.evaluate(i=>i.currentSrc)
   assert.equal(source.endsWith('-1920.jpg'),!process.env.WIDE)
   const pixels=await img.evaluate(async i=>{const copy=new Image();copy.src=i.currentSrc;await copy.decode();return copy.naturalWidth})
   assert.equal(pixels,process.env.WIDE?3840:1920)
 }
 const w=await img.evaluate(i=>i.width)
 await p.screenshot({path:folder+'/'+(process.env.WIDE?'desktop-':'')+id+(j?'-'+j:'')+'.jpg'})
 await p.locator('#fossil-viewer [data-in]').click()
 assert(await img.evaluate(i=>i.width)>w)
 console.log(id,await img.evaluate(i=>[i.naturalWidth,i.naturalHeight]),errors)
 }
 if(await item.locator('figure').count()>1){
   await p.locator('#fossil-viewer [data-prev]').click()
   assert.equal(await img.getAttribute('alt'),await item.locator('img').nth(-2).getAttribute('alt'))
 }
 assert.deepEqual(errors,[])
 await p.close()
}
} finally{await Promise.race([b.close(),new Promise(resolve=>b.once('disconnected',resolve))])}
})().then(()=>process.exit(0)).catch(e=>{console.error(e.message.slice(0,400));process.exit(1)})
