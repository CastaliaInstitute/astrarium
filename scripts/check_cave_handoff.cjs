const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict')
const root='/tmp/unesco-home-quiet'
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage({viewport:{width:480,height:720}}),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.route('**/*',async r=>{
   const path=new URL(r.request().url()).pathname
   if(path.endsWith('/inspect.js')){
     const code=process.env.LIVE?await(await r.fetch()).text():fs.readFileSync(root+path,'utf8')
     return r.fulfill({contentType:'text/javascript',body:code+`
       window.handoff=async id=>{
         stopMotion();
         let ticks=0;let active=true;
         function tick(){if(active){ticks++;requestAnimationFrame(tick)}}
         requestAnimationFrame(tick);
         const start=performance.now();
         bufferStop([id]);
         const warmed=await preparedCave.prepare(id);
         active=false;
         const built=performance.now();
         if(!warmed||preparedCave.waiting())throw Error('Preload not ready');
         const pending=selectStop(id,undefined,false);
         await new Promise(resolve=>setTimeout(resolve,0));
         const same=warmed===cavern;
         await pending;
         return {id,ticks,buildMs:Math.round(built-start),same,waiting:preparedCave.waiting(),caveSite};
       }
     `})
   }
   if(!process.env.LIVE && (path==='/unesco/'||/\/(mammoth|carlsbad|cave-build)\.js$/.test(path)))return r.fulfill({path:root+path+(path==='/unesco/'?'index.html':'')})
   return r.continue()
 })
 await p.goto('https://astrarium.castalia.institute/unesco/?site=124',{waitUntil:'commit'})
 await p.waitForFunction(()=>window.handoff&&document.querySelector('#stops')?.value==='124'&&!document.querySelector('#tour-startup')?.offsetHeight,null,{timeout:85000})
 for(const id of ['721','150']){
  const info=await p.evaluate(id=>handoff(id),id)
  console.log(info)
  assert(info.ticks>1&&info.same&&!info.waiting&&info.caveSite===id)
 }
 assert.deepEqual(errors,[])
 }finally{await b.close()}
})().then(()=>process.exit(0)).catch(e=>{console.error(e.message.slice(0,400));process.exit(1)})
