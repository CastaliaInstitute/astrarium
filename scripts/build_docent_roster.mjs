import fs from 'node:fs'
import {heritageDocent} from '../parent-pwa/destination-docents.mjs'
const rows=JSON.parse(fs.readFileSync('parent-pwa/heritage/catalog.json')).map(site=>{
 const {name,greeting}=heritageDocent(site)
 return [site.id,site.name,site.countries.join(', '),name,greeting]
})
const html=`<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Astrarium · Site guides</title>
<style>
body{margin:0;background:#f6f2e8;color:#193f3c;font:17px/1.45 system-ui}
main{max-width:880px;margin:auto;padding:5vw}
small{font-weight:bold;letter-spacing:2px;color:#995328}
h1{font:normal clamp(34px,6vw,64px) Georgia;margin:.3em 0}
input{padding:15px;width:100%;box-sizing:border-box;border:1px solid #718983;border-radius:9px;font:inherit}
article{padding:24px 0;border-top:1px solid #bbc5bd}
h2{font:normal 27px Georgia;margin:8px 0}
a{color:#23655c} p{max-width:65ch}
button{padding:10px 16px;border:0;border-radius:24px;color:white;background:#215b52;font:inherit;cursor:pointer}
</style><main><small>ASTRARIUM &nbsp; / &nbsp; NAUTILUS</small><h1>Meet the site guides</h1>
<p>Fictional hosts for shared visits. Read the greeting aloud. Each link opens the corresponding Astrarium site online.</p>
<input type=search aria-label="Find a guide" placeholder="Search by site, country, guide or UNESCO ID">
<p id=count aria-live=polite></p><section></section><button id=more>Show more</button></main>
<script>
const data=${JSON.stringify(rows).replaceAll('<','\\u003c')};
const list=document.querySelector('section'),search=document.querySelector('input'),more=document.querySelector('#more')
const fold=s=>s.normalize('NFD').replace(/\\p{Diacritic}/gu,'').toLowerCase()
let matches,start
function append(){
 for(const [id,site,country,name,greeting] of matches.slice(start,start+30)){
  const card=document.createElement('article')
  function add(tag,text){const el=document.createElement(tag);el.textContent=text;card.append(el);return el}
  add('small',country+' · '+id)
  add('h2',site)
  add('strong',name)
  add('p',greeting)
  add('a','Explore in Astrarium').href='https://astrarium.castalia.institute/unesco/?site='+id
  list.append(card)
 }
 start+=30;more.hidden=start>=matches.length
}
function filter(){
 const query=fold(search.value.trim())
 matches=data.filter(r=>/^\\d+$/.test(query)?r[0]===query:fold(r.slice(1,4).join(' ')).includes(query))
 document.querySelector('#count').textContent=matches.length.toLocaleString()+' sites'
 start=0;list.replaceChildren();append()
}
search.oninput=filter;more.onclick=append;filter()
</script></html>`
fs.mkdirSync('artifacts/docents',{recursive:true})
fs.writeFileSync('artifacts/docents/Site-guides.html',html)
