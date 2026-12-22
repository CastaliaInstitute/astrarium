// Run with node benchmark.cjs <packed-asset-root> <output.csv> after assembleDebug.
// Counts changed camera submissions, not native GPU presentations.
const {chromium}=require('playwright');
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto');
const [root,output]=process.argv.slice(2);
const built=path.join(__dirname,'build/tour');
const manifest=fs.readFileSync(path.join(__dirname,'src/main/assets/tour-files.tsv'),'utf8');
const models=new Set();
for(const line of manifest.trim().split('\n')){
  const [name,size,id]=line.split('\t');
  if(!name.endsWith('.glb'))continue;
  const file=fs.readFileSync(path.join(root,name));
  if(crypto.createHash('sha1').update('blob '+size+'\0').update(file).digest('hex')!==id)
    throw Error('Model differs from packaged manifest '+name);
  models.add(name);
}
(async()=>{
  const browser=await chromium.launch({channel:'chrome',args:['--use-angle=metal']});
  try{
    const page=await browser.newPage({viewport:{width:1920,height:1080},reducedMotion:'no-preference'});
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',msg=>{if(msg.text().includes('Tour model will retry'))errors.push(msg.text())});
    const requested=new Set();
    await page.route('**/*',r=>{
      const name=new URL(r.request().url()).pathname.replace(/^\/isla-nublar\//,'');
      if(models.has(name)){
        requested.add(name);
        return r.fulfill({path:path.join(root,name)});
      }
      if(name==='tour/')return r.fulfill({path:path.join(built,'index.html')});
      if(/^dinosaurs\/tour\.(css|js)$/.test(name))return r.fulfill({path:path.join(built,path.basename(name))});
      if(/^vendor\/draco\/[^/]+$|^dinosaurs\/tour-fossils.json$/.test(name))
        return r.fulfill({path:path.join(__dirname,'../../parent-pwa',name)});
      return r.abort();
    });
    await page.addInitScript(()=>{
      window.samples=[];
      window.NautilusGL={camera(view){
        const canvas=document.querySelector('#view canvas');
        if(canvas)window.samples.push([performance.now(),document.querySelector('#chapter').value,canvas.width,canvas.height,view.length]);
      }};
    });
    await page.goto('https://castaliainstitute.github.io/isla-nublar/tour/?start=0.01');
    await page.locator('.handles').waitFor({timeout:60000});
    const summary=[];
    let last=0,done=false;
    for(let i=0;i<75&&!done;i++){
      await page.waitForTimeout(5000);
      const stats=await page.evaluate(()=>[samples.length,samples.at(-1),document.querySelector('#mode').textContent]);
      console.log(stats[1]?.[1],stats[0]-last,requested.size,stats[2]);
      last=stats[0];
      done=stats[2].includes('Landed');
    }
    const rows=await page.evaluate(()=>samples);
    fs.writeFileSync(output,'time_ms,chapter,width,height,matrix_length\n'+rows.map(a=>a.join(',')).join('\n')+'\n');
    for(const key of new Set(rows.map(a=>a[1]))){
      const subset=rows.filter(a=>a[1]===key);
      const gaps=subset.slice(1).map((a,i)=>a[0]-subset[i][0]).sort((a,b)=>a-b);
      if(!gaps.length)continue;
      summary.push({chapter:key,fps:(1000*gaps.length/(subset.at(-1)[0]-subset[0][0])).toFixed(1),
        p95:gaps[Math.floor(.95*gaps.length)].toFixed(1),max:gaps.at(-1).toFixed(1)});
    }
    console.table(summary);
    if(!done||errors.length||rows.some(a=>a[2]!==1920||a[3]!==1080))
      throw Error(JSON.stringify({done,errors:errors.slice(0,4),resolution:[...new Set(rows.map(a=>a[2]))]}));
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
