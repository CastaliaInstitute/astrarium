// Bake geometry and joint tracks from the live director. No video frames.
const fs=require('node:fs'), path=require('node:path')
const dir='player/projectorlauncher/build/episodeAssets/lula'
const out=dir+'/stage'
fs.mkdirSync(out,{recursive:true})
;(async()=>{
 const b=await require('playwright').chromium.launch({timeout:300000,args:['--disable-gpu']})
 try{
 const p=await b.newPage()
 p.on('pageerror',e=>console.error(e.stack?.slice(0,320)))
 p.on('console',m=>console.log(m.text().slice(0,140)))
 await p.exposeFunction('storeStage',(name,data)=>fs.writeFileSync(out+'/'+name,Buffer.from(data,'base64')))
 await p.route('**/*',r=>{
   let key=new URL(r.request().url()).pathname
   if(key==='/')return r.fulfill({contentType:'text/html',body:'<body>'+['exit','step','title','line','next','back'].map(k=>'<div id=xib-'+k+'></div>').join('')})
   if(key==='/live-director.js'){
     let body=fs.readFileSync(dir+key,'utf8').replace('return {score,draw','return {T,cast,stage,ground,site,lula,wings,day,world,score,draw')
       .replace('res = 160','res = 512')
       .replace('const draw = cast.filter','window.paperCards=[]; const draw = cast.filter')
       .replace('const foot = (s, k) => {','window.paperCards.push({o,c}); const foot = (s, k) => {')
     return r.fulfill({contentType:'text/javascript',body})
   }
   const file=fs.existsSync(dir+key)?dir+key:'parent-pwa'+key
   if(!fs.existsSync(file))return r.abort()
   return r.fulfill({path:file})
 })
 await p.goto('https://lula.test/?style=felt',{timeout:120000})
 await p.evaluate(async()=>{
   window.rr={helm:{turn:0,climb:0},render(scene,camera){this.scene=scene;this.camera=camera}}
   window.stageData=await (await import('/live-director.js')).prepare(rr)
   console.log('Ready',stageData.score.length,paperCards.length)
 })
 await p.evaluate(require('./native-bake.cjs'))
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
