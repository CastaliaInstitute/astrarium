// Read the published simulator after registration and tour ordering. No asset
// downloads beyond the initial page, no assumption that a listed mesh renders.
const {chromium}=require('playwright')
const fs=require('node:fs')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
 try{
 const p=await b.newPage()
 await p.route('**/inspect.js*',async r=>{
 const s=await (await r.fetch()).text()
 await r.fulfill({contentType:'text/javascript',body:s+`
 window.inventory=()=>!playlist?.items?null:stops.map(stop=>{
 const id=String(stop.id),site=catalog.get(id),models=availableModels(id),primary=modelForStop(models)
 const place=destination(id)
 return {id,name:stop.name,countries:site?.countries,category:site?.category,lat:place?.lat,lon:place?.lon,
 basis:place?.basis,blocks:place?.blocks??null,regionalGrid:!!place?.elevationGrid,plates:document.querySelectorAll('[data-specimen-site="'+id+'"] figure').length,
 primary:primary?.filename??null,models:models.map(m=>({filename:m.filename,terrain:!!m.terrain,specimen:!!m.specimen,
 scan:!!m.scanSurface,metric:!!m.metricScale,planned:m===primary||playlist.items.some(([sid,file])=>sid===id&&file===m.filename)}))}
 })`})
 })
 await p.goto('https://astrarium.castalia.institute/unesco/?site=517',{waitUntil:'commit'})
 const rows=await(await p.waitForFunction(()=>window.inventory?.(),null,{timeout:60000})).jsonValue()
 fs.mkdirSync('artifacts/heritage-inventory',{recursive:true})
 fs.writeFileSync('artifacts/heritage-inventory/live.json',JSON.stringify(rows,null,2))
 console.log({stops:rows.length,unique:new Set(rows.map(r=>r.id)).size,withModel:rows.filter(r=>r.primary).length,
 townsOnly:rows.filter(r=>!r.primary&&r.blocks).length,gridsOnly:rows.filter(r=>!r.primary&&r.regionalGrid).length,plates:rows.filter(r=>r.plates).length,
 optional:rows.flatMap(r=>r.models.filter(m=>!m.planned)).length})
 }finally{await b.close()}
})().catch(e=>{console.error(e.name);process.exitCode=1})
