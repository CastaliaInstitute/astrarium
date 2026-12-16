// Check the published entry point without interrupting flight or taking a kiosk
// out of native fullscreen. Older cached builds remain usable when offline.
const page=new URL(location.href)
const current=document.querySelector('meta[name="astrarium-build"]')?.content
const assets=doc=>Array.from(doc.querySelectorAll('script[src],link[rel=stylesheet]'),e=>e.getAttribute('src')||e.getAttribute('href')).join('|')
const initialAssets=assets(document)
let lastActivity=Date.now(),pending='',checking=false
for(const event of ['keydown','pointerdown','wheel','input','touchstart'])window.addEventListener(event,()=>lastActivity=Date.now(),{capture:true,passive:true})
function apply(){
 if(!pending||document.hidden||!navigator.onLine||Date.now()-lastActivity<30000)return
 if(document.querySelector('dialog[open],input:focus,textarea:focus,select:focus,[contenteditable]:focus')||document.fullscreenElement)return
 if(document.getElementById('world')?.dataset.underway==='true')return
 const next=new URL(location.href)
 if(next.searchParams.get('release')===pending)return
 next.searchParams.set('release',pending)
 location.replace(next)
}
async function check(){
 if(!current||checking||document.hidden||!navigator.onLine)return
 checking=true
 try{
  const registration=await navigator.serviceWorker?.getRegistration()
  registration?.update().catch(()=>{})
  const url=new URL(page)
  url.searchParams.set('checkBuild',String(Date.now()))
  const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(12000)})
  if(!response.ok||!response.headers.get('content-type')?.includes('text/html'))return
  const fresh=new DOMParser().parseFromString(await response.text(),'text/html')
  const build=fresh.querySelector('meta[name="astrarium-build"]')?.content
  if(!build)return
  const changed=assets(fresh)!==initialAssets
  pending=build!==current||changed?build+'-'+(response.headers.get('etag')||'').replace(/[^a-z0-9]/gi,''):''
  apply()
 }catch{/* retry on reconnect or the next scheduled check */}
 finally{checking=false}
}
window.addEventListener('online',check)
document.addEventListener('visibilitychange',check)
document.addEventListener('fullscreenchange',apply)
setInterval(check,300000)
setInterval(apply,10000)
check()
