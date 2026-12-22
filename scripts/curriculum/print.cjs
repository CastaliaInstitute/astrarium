const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs')
const out=path.resolve(__dirname,'../../artifacts/curriculum')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 const page=await browser.newPage()
 page.on('pageerror',e=>console.error(e))
 await page.context().setOffline(true)
 await page.goto(require('url').pathToFileURL(out+'/Nautilus.html').href)
 await page.emulateMedia({media:'print'})
 for(const mode of (process.argv.length>2?process.argv.slice(2):['main','0','1','2','3','4','5','6'])){
  const info=await page.evaluate(m=>book(m==='main'?m:Number(m)),mode)
  console.log(mode,info)
  if(info.overflow.length)throw Error('Print overflow')
  await page.pdf({path:out+'/'+(mode==='main'?'Teacher-book':mode==='0'?'Adult-review':'Unit-'+mode)+'.pdf',printBackground:true,preferCSSPageSize:true,timeout:120000})
 }
 }catch(e){console.error(e);process.exitCode=1}finally{await browser.close()}
})()
