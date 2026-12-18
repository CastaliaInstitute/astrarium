import { artKey, requested } from './mission-links.js?v=1';
// Retain the existing form nodes and event handlers in both the drawer and kiosk.
const panel=document.querySelector('#navigationDrawer>.display-panel')
const make=(cls,tag='div')=>Object.assign(document.createElement(tag),{className:cls})
const tabs=make('lcarsTabs','nav'),body=make('lcarsBody'),side=make('lcarsSide'),map=make('lcarsMap')
tabs.setAttribute('aria-label','Navigation stations')
const original=[...panel.children]
const atlas=document.getElementById('atlasDock')
const pages=new Map()
const controls=make('lcarsControls')
for(const node of original){
  if(node===atlas)side.append(node)
  else if(['miniMapCanvas','miniMapCaption','openOrbitHelm'].includes(node.id)||node.querySelector('#plottedCourse,#followCourse'))map.append(node)
  else controls.append(node)
}
const preview=make('stationScene','canvas')
preview.id='stationScene'
preview.width=768
preview.height=432
preview.hidden=true
map.prepend(preview)
body.append(side,map)
const art=make('artGrid')
panel.append(tabs,body,controls,art)
async function showArt(){
  if(art.childElementCount) return
  art.textContent='Loading paintings…'
  try {
    const {default:works}=await import('./landscapes/works.js')
    art.replaceChildren()
    let linked
    works.forEach(({properties:p})=>{
      const button=make('','button'),image=make('','img'),text=make('','span'),info=make('','small')
      button.type='button'
      image.src='./landscapes/'+p.image
      image.alt=''
      image.loading='lazy'
      text.textContent=p.title
      info.textContent=p.artist+' · '+p.date+' · '+p.place
      text.append(info)
      button.append(image,text)
      button.title='Fly into '+p.title
      button.onclick=()=>{
        const launch=()=>button.dispatchEvent(new CustomEvent('painting-flight',{bubbles:true,detail:{button,work:p}}))
        if (document.getElementById('paintingHelm')) launch()
        else {
          button.disabled=true
          const title=text.firstChild
          title.data='Starting Astrarium…'
          window.addEventListener('painting-ready',()=>{
            button.disabled=false
            title.data=p.title
            if(!art.hidden && document.getElementById('navigationDrawer').open) launch()
          },{once:true})
        }
      }
      if (artKey(p)===requested) linked=button
      art.append(button)
    })
    if(requested.startsWith('art-') && !art.hidden) {
      if(linked) linked.click()
      else {
        const note=make('','p')
        note.textContent='Painting unavailable. Choose another work.'
        art.prepend(note)
      }
    }
  } catch {
    art.textContent='Could not load paintings. Select Art to retry.'
  }
}
function tab(name,action){
  const b=make('lcarsTab','button')
  b.type='button'
  b.textContent=name
  b.onclick=()=>{activate(name);action()}
  tabs.append(b)
  pages.set(name,b)
}
function activate(name){
  const tools=name==='Controls'
  controls.hidden=!tools
  art.hidden=name!=='Art'
  body.hidden=tools || !art.hidden
  for(const [key,b] of pages)b.setAttribute('aria-pressed',String(key===name))
}
tab('Find',()=>document.getElementById('dockSearch').click())
tab('Earth',()=>document.getElementById('dockEarth').click())
tab('Art',showArt)
tab('Layers',()=>document.getElementById('dockLayers').click())
tab('Controls',()=>{})
const heading=make('lcarsHeading','strong')
heading.textContent='LCARS  /  NAV'
tabs.prepend(heading)
activate('Find')
for(const [id,name] of [['dockLayers','Layers'],['dockEarth','Earth'],['dockSearch','Find']]){
 document.getElementById(id).addEventListener('click',()=>activate(name))
}
document.getElementById('navigationDrawer').addEventListener('toggle',e=>{
 if(controls.hidden && art.hidden && e.target.open && !document.getElementById('atlasPanel').hidden)activate('Find')
})

window.addEventListener('open-missions',()=>{
  const drawer=document.getElementById('navigationDrawer')
  drawer.open=true
  activate('Controls')
  document.getElementById('missionControls').open=true
  requestAnimationFrame(()=>document.getElementById('missionControls').scrollIntoView({block:'nearest'}))
})
if(requested.startsWith('art-') || new URLSearchParams(location.search).get('atlas')==='art'){
  document.getElementById('navigationDrawer').open=true
  pages.get('Art').click()
}
