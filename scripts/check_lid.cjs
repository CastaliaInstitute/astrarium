const {chromium}=require('playwright');
const path=require('node:path');
(async()=>{
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']});
try{
const page=await browser.newPage({viewport:{width:1200,height:950}});
page.on('pageerror',console.error);
const dir=path.resolve(__dirname,process.argv[2] || '../artifacts/flito/lid-study');
await page.goto('file://'+dir+'/index.html');
await page.waitForSelector('body[data-ready=yes]');
for(const view of ['Profile','Front','Back']){
 await page.getByText(view,{exact:true}).click();
 await page.evaluate(()=>document.querySelector('img').decode());
 await page.waitForTimeout(350);
 await page.locator('section').screenshot({path:dir+'/'+view+'.png'});
}
}finally{await browser.close()}
})();
