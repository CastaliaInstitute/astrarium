// Optional download for direct visitors. Never install the full Atlas
// shell just to save one battlefield. Cache.addAll commits atomically.
const name='gettysburg-visit-v1'
const paths=[
  'ambience.js','atlas.js','bark.jpg','brian-1863.jpg','brian.js',
  'brick.jpg','chronology.js','contact-light.js','crops.js',
  'culps-1863.jpg','depot.js','distance.js','draft.js','duff.js','elevation.u16','earthworks.js',
  'field.css','field.js','foliage.js','garment.js','guidon.js',
  'grass.jpg','heading.js','hopkins-town.jpg','horse.bin','horse.js',
  'index.html','insets.webp','landscape.js','leather-normal.jpg','live.js',
  'leister-elevations.jpg','leister-lot.jpg','leister-plan.jpg','leister-print.jpg',
  'leister.js','mcclean.js','naip.webp','occlusion.bin',
  'parcels.js','pasture.jpg','people.bin','people.js',
  'planks.jpg','posture.js','residents.js','scenery.js','scenes.js','scenes.webp',
  'skylight.js','slate.jpg','stone.jpg','stride.js',
  'summer.hdr','surfaces.js','studio.js','summit.js','survey.js','terrain.js',
  'positions-1.webp','positions-2.webp','positions-3.webp','town.js','visibility.js','walk.js','warren.jpg',
  'woodland.jpg','wool-normal.jpg','../vendor/three.core.js','../vendor/three.module.js',
  '../vendor/HDRLoader.js','../saucer-daylight.js?v=346'
]
const resources=paths.map(path=>new URL(path,self.location.href).href)
const home=new URL('./',self.location.href).href
const index=new URL('index.html',home).href
async function save(){
  const cache=await caches.open(name)
  await cache.addAll(resources.map(url=>new Request(url,{cache:'reload'})))
}
self.addEventListener('install',event=>event.waitUntil(save().then(()=>self.skipWaiting())))
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('message',event=>{
  const port=event.ports[0]
  if(!port)return
  event.waitUntil((async()=>{
    try{
      if(event.data==='refresh')await save()
      const cache=await caches.open(name)
      const stored=new Set((await cache.keys()).map(r=>r.url))
      port.postMessage(resources.every(url=>stored.has(url)))
    }catch{port.postMessage(false)}
  })())
})
self.addEventListener('fetch',event=>{
  const request=event.request
  if(request.method!=='GET')return
  const url=new URL(request.url)
  url.hash=''
  if(request.mode==='navigate')url.search=''
  const key=url.href===home?index:url.href
  if(!resources.includes(key))return
  // Online visits still receive current files. Saved links retain their
  // chapter, camera and date because navigation never redirects.
  event.respondWith(fetch(request).catch(async()=>{
    const cached=await caches.match(key,{cacheName:name})
    return cached || Response.error()
  }))
})
