const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
 try{
  const p=await browser.newPage({viewport:{width:1040,height:850}});
  p.on('pageerror',e=>console.error(e));
  await p.goto(pathToFileURL(path.resolve(__dirname,'../artifacts/flito/thebes/index.html')).href);
  for(const [key,name] of [['544449','statue'],['544848','lid']]){
   await p.click('[data-key="'+key+'"]');
   for(const view of ['reset','side','back']){
    if(view==='side')await p.click('#swap');
    await p.click('#'+view);
    await p.evaluate(()=>document.querySelector('img').decode());
    await p.waitForTimeout(400);
    await p.locator('section').screenshot({path:'/tmp/'+name+view+'.png'});
   }
  }
 }finally{await browser.close()}
})();
