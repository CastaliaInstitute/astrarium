// Run with the localOptimized APK path. Test the packaged picker in isolation.
const {chromium}=require('playwright')
const {execFileSync}=require('node:child_process')
const assert=require('node:assert/strict')
const apk=process.argv[2]
const asset=name=>execFileSync('unzip',['-p',apk,'assets/'+name],{encoding:'utf8',maxBuffer:4*1024*1024})
const sites=JSON.parse(asset('scene/unesco/directory.json'))
const world=asset('hy83/saucer-world.js')
const picker=world.slice(world.indexOf('document.addEventListener("heritage-directory"'),world.indexOf('document.addEventListener("heritage-tour"'))
const policy=asset('pwa/saucer-tour-library.js')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true})
  try{
    const page=await browser.newPage()
    await page.evaluate(async ({sites,policy,picker})=>{
      const {visitMode}=await import(URL.createObjectURL(new Blob([policy],{type:'text/javascript'})))
      const bridge={heritageDirectory:()=>JSON.stringify(sites)}
      new Function('leg','transit','propertyCount','glLayer','propertyAt','visitMode',picker)(
        null,{active:false},sites.length,bridge,index=>window.selected=index,visitMode)
    },{sites,policy,picker})
    const result=await page.evaluate(()=>{
      const open=()=>document.dispatchEvent(new Event('heritage-directory'))
      open()
      const [countries,stops]=document.querySelectorAll('dialog select')
      const go=document.querySelector('dialog button')
      const rows=[]
      for(const country of countries.options){
        countries.value=country.value
        countries.onchange()
        for(const site of stops.options){
          stops.value=site.value
          stops.onchange()
          rows.push([Number(site.value),country.text,site.text,go.textContent])
        }
      }
      go.click()
      return {rows,selected:window.selected}
    })
    assert.equal(result.selected,result.rows.at(-1)[0])
    assert.equal(result.rows.length,sites.length)
    result.rows.sort((a,b)=>a[0]-b[0]).forEach(([index,country,name],i)=>{
      assert.deepEqual([index,country,name],[i,sites[i].country,sites[i].name])
    })
    console.log(sites.length,'destinations;',result.rows.filter(r=>r[3]==='Start adult-led visit').length,'adult-led')
  }finally{await browser.close()}
})().catch(error=>{console.error(error);process.exitCode=1})
