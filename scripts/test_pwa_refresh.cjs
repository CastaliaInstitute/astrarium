const vm=require('node:vm')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const source=fs.readFileSync(require.resolve('../parent-pwa/pwa-refresh.js'),'utf8')
const dom=build=>({
 querySelector:s=>s.startsWith('meta')?{content:build}:null,
 querySelectorAll:()=>[]
})
let time=0,arrival,refresh,published='510',underway=true
const document={...dom('510'),hidden:false,addEventListener(){},getElementById(){return {dataset:{underway:String(underway)}}}}
const context={document,location:{href:'https://example.org/lcars/saucer-world.html?display=navigation&atlas=earth',replace:url=>arrival=url},
 Date:{now:()=>time},window:{addEventListener(){}},navigator:{onLine:true},URL,AbortSignal,
 setInterval(fn,ms){if(ms===10000)refresh=fn},
 DOMParser:class{parseFromString(){return dom(published)}},
 fetch:async()=>({ok:true,headers:new Map([['content-type','text/html']]),text:async()=>''})}
vm.createContext(context)
;(async()=>{
 await vm.runInContext(source,context)
 time=31000
 refresh()
 assert(!arrival)
 published='511'
 await vm.runInContext('check()',context)
 assert(!arrival)
 underway=false
 refresh()
 assert.equal(arrival.searchParams.get('display'),'navigation')
 assert.equal(arrival.searchParams.get('atlas'),'earth')
 assert.equal(arrival.searchParams.get('release'),'511-')
 console.log('Idle update and preservation of dedicated display verified')
})().catch(e=>{console.error(e);process.exitCode=1})
