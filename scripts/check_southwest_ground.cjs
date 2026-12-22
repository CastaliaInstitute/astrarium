const {chromium}=require(require.resolve('playwright',{paths:[process.cwd()]})),fs=require('fs')
const folder='artifacts/heritage-southwest/'
fs.mkdirSync(folder,{recursive:true})
;(async()=>{const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{const root='/tmp/unesco-home-quiet'
for(const id of process.argv.slice(2)){
 const p=await b.newPage({viewport:{width:process.env.MOBILE?390:960,height:process.env.MOBILE?780:600}})
 const errors=[],tiles={}
 p.on('pageerror',e=>errors.push(e.name))
 p.on('console',m=>{if(m.type()==='error'&&m.text().includes('Shader'))errors.push(m.text().slice(0,350))})
 p.on('response',r=>{const a=r.url().match(/World_Imagery\/MapServer\/tile\/(\d+)\//);if(a)tiles[a[1]]=(tiles[a[1]]||0)+1})
 await p.route('**/*',async r=>{
 const path=new URL(r.request().url()).pathname
 if(path.endsWith('/inspect.js')){
 let s=process.env.LIVE?await (await r.fetch()).text():fs.readFileSync(root+path,'utf8')
 return r.fulfill({contentType:'text/javascript',body:s+'\nwindow.testEarth=earth;'})
 }
 if(!process.env.LIVE){
 if(path==='/unesco/')return r.fulfill({path:root+'/unesco/index.html'})
 if(path.endsWith('/earth-approach.js')||path.endsWith('/earth-imagery.js')||path.includes('/surfaces/')&&fs.existsSync(root+path))return r.fulfill({path:root+path})
 }
 return r.continue()})
 await p.goto('https://astrarium.castalia.institute/unesco/?site='+id,{waitUntil:'commit'})
 await p.waitForFunction(()=>window.testEarth?.ground.userData.hasRegionalElevation && window.testEarth.localTerrainReady(),null,{timeout:80000})
 const data=await p.evaluate(()=>{const u=testEarth.ground.userData;return [u.imagery,u.hasRegionalImagery,u.focusLevel,document.querySelector('#models').value]})
 if(await p.locator('#street-panel').isVisible())await p.locator('#street-close').click()
 for(const n of [1,2,3,4,5]){await p.waitForTimeout(3100);await p.screenshot({path:folder+id+(process.env.MOBILE?'-phone-':'-')+n+'.jpg'})}
 console.log(id,data,tiles,errors)
 if(errors.length||!data[1]||!data[3])throw Error('Missing surface at '+id)
 await p.close()
}
}finally{await b.close()}})().catch(e=>{console.error(e.name,e.message.slice(0,100));process.exitCode=1})
