import { artKey, requested } from './mission-links.js?v=1';
// Retain the existing form nodes and event handlers in both the drawer and kiosk.
const navigationDrawer=document.getElementById('navigationDrawer')
const flightDrawer=document.getElementById('flightDrawer')
const panel=navigationDrawer.querySelector(':scope > .display-panel')
const flightPanel=flightDrawer.querySelector(':scope > .display-panel')
const make=(cls,tag='div')=>Object.assign(document.createElement(tag),{className:cls})
const tabs=make('lcarsTabs','nav'),body=make('lcarsBody'),side=make('lcarsSide'),map=make('lcarsMap')
tabs.setAttribute('aria-label','Navigation stations')
const original=[...panel.children]
const atlas=document.getElementById('atlasDock')
const pages=new Map()
const settings=make('lcarsFlightSettings','details')
const settingsHeading=make('','summary')
settingsHeading.textContent='Flight settings'
settings.append(settingsHeading)
for(const node of [...flightPanel.children]){
  if(!node.classList.contains('pilot-helm'))settings.append(node)
}
const missions=document.getElementById('missionControls')
flightPanel.append(missions,settings)
flightPanel.tabIndex=-1
for(const node of original){
  if(node===atlas)side.append(node)
  else if(['miniMapCanvas','miniMapCaption','openOrbitHelm'].includes(node.id)||node.querySelector('#plottedCourse,#followCourse'))map.append(node)
  else if(node!==missions)settings.append(node)
}
const preview=make('stationScene','canvas')
preview.id='stationScene'
preview.width=768
preview.height=432
preview.hidden=true
map.prepend(preview)
body.append(side,map)
const art=make('artGrid')
const tours=make('lcarsTours')
tours.setAttribute('aria-label','Guided tours')
panel.append(tabs,body,art,tours)
const flyovers=document.getElementById('terrainTourChoice')
const landmarks=document.getElementById('landmarkChoice')
function showTours(){
  const choices=[]
  const add=(label,kind,select,option,start)=>{
    if(!option)return
    const button=make('tourChoice','button')
    button.type='button'
    const title=make('','span'),tag=make('','small')
    title.textContent=label
    tag.textContent=kind+' ↗'
    button.append(title,tag)
    button.onclick=()=>{
      select.value=option.value
      select.dispatchEvent(new Event('change',{bubbles:true}))
      if(start.disabled)return
      for(const drawer of document.querySelectorAll('.ship-display[open]'))drawer.open=false
      start.click()
    }
    choices.push(button)
  }
  add('Chichén Itzá · El Castillo to Xibalba','Guided tour',landmarks,
      [...landmarks.options].find(o=>o.value==='xibalba'),document.getElementById('visitLandmark'))
  for(const stop of flyovers.options)
    add(stop.text,'Flyover',flyovers,stop,document.getElementById('terrainTourStart'))
  tours.replaceChildren(...choices)
  if(!choices.length)tours.textContent='Loading tours…'
}
const tourObserver=new MutationObserver(()=>{if(!tours.hidden)showTours()})
for(const select of [flyovers,landmarks])tourObserver.observe(select,{childList:true})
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
function openFlightControls(){
  for(const drawer of document.querySelectorAll('.ship-display[open]')){
    if(drawer!==flightDrawer)drawer.open=false
  }
  flightDrawer.open=true
  settings.open=false
  missions.open=false
  flightPanel.scrollTop=0
  flightPanel.focus({preventScroll:true})
}
function activate(name){
  art.hidden=name!=='Art'
  tours.hidden=name!=='Tours'
  body.hidden=!art.hidden || !tours.hidden
  for(const [key,b] of pages)b.setAttribute('aria-pressed',String(key===name))
}
tab('Find',()=>document.getElementById('dockSearch').click())
tab('Earth',()=>document.getElementById('dockEarth').click())
tab('Tours',showTours)
tab('Art',showArt)
tab('Layers',()=>document.getElementById('dockLayers').click())
const flightButton=make('lcarsTab','button')
flightButton.type='button'
flightButton.textContent='Controls'
flightButton.setAttribute('aria-controls',flightDrawer.id)
flightButton.onclick=openFlightControls
tabs.append(flightButton)
const heading=make('lcarsHeading','strong')
heading.textContent='LCARS  /  NAV'
tabs.prepend(heading)
activate('Find')
for(const [id,name] of [['dockLayers','Layers'],['dockEarth','Earth'],['dockSearch','Find']]){
 document.getElementById(id).addEventListener('click',()=>activate(name))
}
document.getElementById('navigationDrawer').addEventListener('toggle',e=>{
 if(tours.hidden && art.hidden && e.target.open && !document.getElementById('atlasPanel').hidden)activate('Find')
})

window.addEventListener('open-missions',()=>{
  openFlightControls()
  missions.open=true
  requestAnimationFrame(()=>missions.scrollIntoView({block:'nearest'}))
})
if(requested.startsWith('art-') || new URLSearchParams(location.search).get('atlas')==='art'){
  document.getElementById('navigationDrawer').open=true
  pages.get('Art').click()
}

// Air mouse direction keys can arrive with focus outside the drawer.
function installNavigationScrolling(drawer) {
  if (!drawer) return;
  const innerLists = '#atlasHits, #atlasOptions';
  const outerLists = '.lcarsSide, .lcarsTours, .artGrid, .lcarsControls, .lcarsMap';
  const lists = innerLists + ', ' + outerLists;
  const canScroll = node => node.clientHeight > 0
    && node.scrollHeight > node.clientHeight
    && /auto|scroll/.test(getComputedStyle(node).overflowY);

  function scrollTarget(target) {
    for (let node = target; node && node !== drawer && drawer.contains(node); node = node.parentElement) {
      if (node.matches(lists) && canScroll(node)) return node;
    }
    return [...drawer.querySelectorAll(innerLists)].find(canScroll)
      || [...drawer.querySelectorAll(outerLists)].find(canScroll);
  }

  const rows='.lcarsTours button, .artGrid button, #atlasHits button'
  const visible=node=>node.getClientRects().length && !node.disabled
  function focusItem(node){
    node.focus({preventScroll:true})
    node.scrollIntoView({block:'nearest',inline:'nearest'})
  }
  // Air mouse hover and D-pad navigation share one selection.
  drawer.addEventListener('pointermove',event=>{
    const button=event.target.closest?.('button')
    if(event.pointerType==='mouse' && button && visible(button) && document.activeElement!==button
       && !document.activeElement.matches('input,textarea,select'))button.focus({preventScroll:true})
  })
  window.addEventListener('keydown', event => {
    if (!drawer.open || !drawer.getClientRects().length || event.defaultPrevented
      || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
      || document.querySelector('dialog[open]')) return;
    const key = event.key || event.code;
    if (!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(key)) return;
    if (event.target.closest?.('input:not(#atlasQuery):not([type=checkbox]), select, textarea, [contenteditable]')) return;
    const active=drawer.querySelector('.lcarsTab[aria-pressed=true]')
    if(key==='ArrowLeft'||key==='ArrowRight'){
      if(event.target.matches?.('input,textarea,select'))return
      const buttons=[...drawer.querySelectorAll('.lcarsTab')]
      const index=buttons.indexOf(event.target.closest?.('.lcarsTab')||active)
      focusItem(buttons[(index+(key==='ArrowRight'?1:-1)+buttons.length)%buttons.length])
      event.preventDefault()
      return
    }
    const choices=[...drawer.querySelectorAll(rows)].filter(visible)
    if(choices.length){
      const index=choices.indexOf(event.target.closest?.(rows))
      const next=index<0 ? 0 : index+(key==='ArrowUp'?-1:1)
      focusItem(next<0 && active ? active : choices[Math.max(0,Math.min(choices.length-1,next))])
      event.preventDefault()
      return
    }
    const list = scrollTarget(event.target);
    if (!list) return;

    const step = Math.max(40, Math.round(list.clientHeight / 4));
    list.scrollTop += key === 'ArrowUp' ? -step : step;
    event.preventDefault();
  }, true);

  drawer.addEventListener('wheel', event => {
    if (!drawer.open || event.defaultPrevented || event.ctrlKey || !event.deltaY
      || event.target.closest?.('select, textarea, [contenteditable]')) return;
    const list = scrollTarget(event.target);
    if (!list) return;
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? list.clientHeight : 1;
    list.scrollTop += event.deltaY * unit;
    event.preventDefault();
  }, { passive: false });
}

installNavigationScrolling(document.getElementById('navigationDrawer'));
