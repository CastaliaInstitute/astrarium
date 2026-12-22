const {chromium}=require('playwright')
const origin=process.argv[2]||'http://192.168.1.53:8932'
;(async()=>{
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
try{
for(const route of ['/', '/heritage/', '/saucer-world.html?camera=reality&episode=lula','/saucer-world.html?camera=reality&atlas=earth&dimension=reality','/saucer-world.html?camera=reality&atlas=art&mission=art-the-great-wave-off-kanagawa']){
const page=await browser.newPage({viewport:{width:1024,height:640}})
await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort())
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
page.on('console',e=>{if(e.type()==='error'&&!e.text().includes('Content Security Policy'))errors.push(e.text().slice(0,150))})
const response=await page.goto(origin+route,{waitUntil:'domcontentloaded',timeout:45000})
await page.waitForTimeout(route.includes('saucer')?5500:700)
console.log(route,await page.evaluate(()=>[document.title,document.getElementById('status')?.textContent,document.body.innerText.slice(-120)]),[...new Set(errors)].slice(0,8))
if (!response.ok() || errors.length || !(await page.title())) process.exitCode=1
await page.close()
}
}finally{await browser.close()}
})()
