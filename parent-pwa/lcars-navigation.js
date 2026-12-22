import { artKey, requested } from './mission-links.js?v=2';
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
const searchQuery=document.getElementById('atlasQuery')
const isProjector=()=>document.getElementById('world').classList.contains('projectorScreen')
function isVisible(node){
  if(!node || node.disabled)return false
  // The projector WebView reports nonempty bounds inside collapsed details.
  // Keep the summary reachable, but skip its hidden controls before layout.
  const parent=node.tagName==='SUMMARY' && node.parentElement?.tagName==='DETAILS'
    ? node.parentElement.parentElement : node.parentElement
  return !parent?.closest('details:not([open])') && !!(node.offsetWidth || node.offsetHeight)
}
// Let the D-pad cross editable fields without starting an Android IME
// session. Select or a direct tap enters editing with a fresh focus event.
const remoteFields=new Set()
if(window.NautilusGL){
  for(const field of [searchQuery,document.getElementById('warpYears')]){
    if(!field || field.readOnly)continue
    remoteFields.add(field)
    field.addEventListener('blur',()=>{field.readOnly=false})
    const edit=()=>{
      if(!field.readOnly)return
      field.blur()
      field.focus({preventScroll:true})
    }
    field.addEventListener('click',edit)
    field.addEventListener('keydown',event=>{
      if(!field.readOnly)return
      if(event.key==='Enter'){
        event.preventDefault()
        event.stopImmediatePropagation()
        edit()
      }else if(event.key.length===1 && !event.ctrlKey && !event.metaKey){
        field.readOnly=false
      }
    },true)
  }
}
const focusControl=node=>{
  if(!isVisible(node))return
  // Scroll with the current layout before focus styling invalidates it.
  node.scrollIntoView({block:'nearest',inline:'nearest'})
  if(remoteFields.has(node) && node!==document.activeElement)node.readOnly=true
  node.focus({preventScroll:true})
}
const arrows=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight']
function arrowFrom(event){
  if(event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey
    || document.querySelector('dialog[open]'))return
  const key=event.key||event.code
  if(arrows.includes(key))return key
}
// Pick a card or button in the requested direction using its visible layout.
function controlInDirection(current,controls,key){
  const horizontal=key==='ArrowLeft'||key==='ArrowRight'
  const direction=key==='ArrowLeft'||key==='ArrowUp'?-1:1
  const origin=current.getBoundingClientRect()
  let next,score=Infinity
  for(const control of controls){
    if(control===current)continue
    const rect=control.getBoundingClientRect()
    const x=(rect.left+rect.right-origin.left-origin.right)/2
    const y=(rect.top+rect.bottom-origin.top-origin.bottom)/2
    const along=(horizontal?x:y)*direction
    const across=Math.abs(horizontal?y:x)
    if(along<4)continue
    const distance=along+across*3
    if(distance>=score)continue
    next=control
    score=distance
  }
  return next
}
// Android TV WebView sends D-pad arrows without a physical keyboard code.
// Keep those keys on the visible HUD. Hardware keyboard arrows still steer.
if(window.NautilusGL)window.addEventListener('keydown',event=>{
  if(event.code || !isProjector())return
  // A short D-pad Select on the unfocused viewer opens the destination
  // drawer. Leave focused buttons, scene inspection and dialogs in charge.
  if(event.key==='Enter' && !event.defaultPrevented && !event.repeat &&
     !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey &&
     document.activeElement===document.body &&
     !document.querySelector('dialog[open],.ship-display[open],#pilotBar.expanded')){
    const navigation=document.querySelector('#world>.astrolabeMirror[data-station="navigation"]')
    if(isVisible(navigation)){
      event.preventDefault()
      navigation.click()
    }
    return
  }
  const key=arrowFrom(event)
  if(!key || document.querySelector('.ship-display[open],#pilotBar.expanded'))return
  const world=document.getElementById('world')
  if(world.classList.contains('cockpitDials'))return
  const current=document.activeElement
  const initial=current===document.body || current===document.getElementById('view')
  const dial=current.closest('#world>.astrolabeMirror')
  const row=current.closest('#heritageControls,#sceneDock')
  if(!initial && !dial && !row)return
  const station=name=>world.querySelector(':scope > .astrolabeMirror[data-station="'+name+'"]')
  const horizontal=key==='ArrowLeft'||key==='ArrowRight'
  const right=key==='ArrowRight'
  const down=key==='ArrowDown'
  const buttons=id=>Array.from(world.querySelectorAll('#'+id+' button')).filter(isVisible)
  let next
  if(initial){
    next=down?(buttons('heritageControls')[0] || buttons('sceneDock')[0]):station(right?'navigation':'flight')
  }else if(dial){
    const name=dial.dataset.station
    const top=name==='flight'||name==='navigation'
    const port=name==='flight'||name==='warp'
    if(horizontal)next=station(top?(right?'navigation':'flight'):(right?'science':'warp'))
    else if(!down)next=station(port?'flight':'navigation')
    else if(top)next=station(port?'warp':'science')
    else{
      const dock=buttons('sceneDock')
      next=dock[port?0:dock.length-1]
    }
  }else{
    const tour=row.id==='heritageControls'
    const peers=buttons(row.id)
    const index=peers.indexOf(current)
    if(index<0)return
    if(horizontal)next=peers[index+(right?1:-1)] || station(right?'science':'warp')
    else if(down && tour)next=controlInDirection(current,buttons('sceneDock'),key)
    else if(!down){
      if(!tour)next=controlInDirection(current,buttons('heritageControls'),key)
      if(!next)next=station(index<peers.length/2?'flight':'navigation')
    }
  }
  if(!isVisible(next))return
  event.preventDefault()
  if(next!==current)next.focus({preventScroll:true})
},true)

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
// Preserve focus and scroll when reopening the same list. The native
// catalogue is fixed for the lifetime of this page once it is available.
let tourCount=0, renderedPosition=null
function showTours(){
  const count=tourCount||window.NautilusGL?.heritageCount?.()||0
  const position=count?Number(localStorage.getItem('atlas.heritage.position')):0
  if(count===tourCount && position===renderedPosition && tours.childElementCount)return
  tourCount=count
  renderedPosition=position
  const choices=[]
  const selected=document.activeElement?.dataset.tour
  const add=(label,kind,select,option,start)=>{
    if(!option)return
    const button=make('tourChoice','button')
    button.type='button'
    button.dataset.tour=option.value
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
  if(count){
    const start=(position,text)=>{
      const b=make('tourChoice','button'),label=make('','span'),action=make('','small')
      b.type='button';b.dataset.tour='unesco-'+position
      label.textContent=text;action.textContent='World tour ↗';b.append(label,action)
      b.onclick=()=>document.dispatchEvent(new CustomEvent('heritage-tour',{detail:position}))
      choices.push(b)
    }
    if(position>0 && position<count)start(position,'Resume UNESCO · '+(position+1)+' / '+count)
    if(window.NautilusGL?.heritageDirectory){
      const choose=make('tourChoice','button')
      choose.type='button'
      choose.dataset.tour='directory'
      choose.innerHTML='<span>Choose a UNESCO destination</span><small>By country ↗</small>'
      choose.onclick=()=>document.dispatchEvent(new Event('heritage-directory'))
      choices.push(choose)
    }
    start(0,'UNESCO · All '+count.toLocaleString()+' properties')
  }
  const planets=make('tourChoice','button')
  planets.type='button';planets.dataset.tour='planets'
  planets.innerHTML='<span>The Planets · Gustav Holst</span><small>Orchestral flight ↗</small>'
  planets.onclick=()=>document.dispatchEvent(new Event('planet-tour'))
  choices.unshift(planets)
  if(window.RealityEpisodes?.playLula){
    const lula=make('tourChoice','button')
    lula.type='button'
    lula.dataset.tour='lula'
    lula.innerHTML='<span>Finn &amp; Aleia · Lula in Xibalba</span><small>Live episode ↗</small>'
    lula.onclick=()=>window.RealityEpisodes.playLula()
    choices.splice(1,0,lula)
  }
  tours.replaceChildren(...choices)
  if(selected && navigationDrawer.open)focusControl(choices.find(button=>button.dataset.tour===selected))
  if(!choices.length)tours.textContent='Loading tours…'
}
const tourObserver=new MutationObserver(()=>{
  renderedPosition=null
  if(!tours.hidden)showTours()
})
for(const select of [flyovers,landmarks])tourObserver.observe(select,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['label','value']})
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
  if(!isProjector())flightPanel.focus({preventScroll:true})
}
function activate(name){
  art.hidden=name!=='Art'
  tours.hidden=name!=='Tours'
  body.hidden=!art.hidden || !tours.hidden
  for(const [key,b] of pages)b.setAttribute('aria-pressed',String(key===name))
}
tab('Find',()=>document.getElementById('dockSearch').click())
tab('Orbit',()=>document.getElementById('dockEarth').click())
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
for(const [id,name] of [['dockLayers','Layers'],['dockEarth','Orbit'],['dockSearch','Find']]){
 document.getElementById(id).addEventListener('click',()=>activate(name))
}
navigationDrawer.addEventListener('toggle',()=>{
  if(!navigationDrawer.open)return
  // A running survey advances while this drawer is closed. Refresh the
  // Resume target before the next selection, keeping the current tab.
  if(!tours.hidden && window.NautilusGL)showTours()
  if(tours.hidden && art.hidden && !document.getElementById('atlasPanel').hidden
      && pages.get('Find').getAttribute('aria-pressed')!=='true')activate('Find')
})

const flightControls=()=>[...flightPanel.querySelectorAll('button, summary, input, select, a[href]')]
// Let the projector lay out a newly opened drawer before reading its bounds.
// Only the most recent opener may claim focus. A remote key can flush the
// pending request immediately, before the directional handlers run.
let pendingFocus=null
function bindDrawerFocus(drawer,scope,target){
  if(!drawer)return
  drawer.addEventListener('toggle',()=>{
    if(pendingFocus?.drawer===drawer)pendingFocus=null
    if(!drawer.open || !isProjector())return
    pendingFocus=null
    const previous=document.activeElement
    if(scope.contains(previous))return
    const request={drawer,apply(){
      if(pendingFocus!==request)return
      pendingFocus=null
      if(!drawer.open || document.querySelector('dialog[open]'))return
      const current=document.activeElement
      if(scope.contains(current) || (current!==previous && current!==document.body))return
      focusControl(target())
    }}
    pendingFocus=request
    requestAnimationFrame(()=>setTimeout(request.apply,0))
  })
}
bindDrawerFocus(flightDrawer,flightPanel,()=>flightControls().find(isVisible))
bindDrawerFocus(navigationDrawer,navigationDrawer,()=>tabs.querySelector('[aria-pressed="true"]'))
if(window.NautilusGL)for(const station of ['warp','science']){
  const drawer=document.getElementById(station+'Drawer')
  bindDrawerFocus(drawer,drawer,()=>drawer.querySelector('[data-drawer-close]'))
}
window.addEventListener('keydown',event=>{
  if(arrows.includes(event.key)||event.key==='Enter'||event.key===' ')pendingFocus?.apply()
},true)
// On Android vertical arrows adjust focused range inputs indefinitely.
// Traverse the form in reading order, including the size dial's shadow DOM.
// Horizontal arrows still adjust values and move between adjacent buttons.
const warpDrawer=document.getElementById('warpDrawer')
window.addEventListener('keydown',event=>{
  if(!warpDrawer?.open || !isProjector())return
  const key=arrowFrom(event)
  if(!key || !warpDrawer.getClientRects().length)return
  const active=document.activeElement
  if(active?.closest('.ship-display[open]') && !warpDrawer.contains(active))return
  const current=active?.shadowRoot?.activeElement || active
  const horizontal=key==='ArrowLeft'||key==='ArrowRight'
  if(horizontal && current?.matches('input,select,textarea,[role=slider]'))return
  const controls=[]
  for(const node of warpDrawer.querySelectorAll('button,input,select,a[href],#warpSize')){
    if(!isVisible(node))continue
    if(node.shadowRoot){
      for(const child of node.shadowRoot.querySelectorAll('[role=slider],button')){
        if(isVisible(child))controls.push(child)
      }
    }else controls.push(node)
  }
  if(!controls.length)return
  const index=controls.indexOf(current)
  let next
  if(index<0)next=controls[0]
  else if(horizontal)next=controlInDirection(current,controls,key)
  else next=controls[(index+(key==='ArrowDown'?1:-1)+controls.length)%controls.length]
  event.preventDefault()
  event.stopPropagation()
  if(next)focusControl(next)
},true)
window.addEventListener('keydown',event=>{
  if(!isProjector() || !flightDrawer.open || !isVisible(flightPanel))return
  const key=arrowFrom(event)
  if(!key)return
  const current=document.activeElement
  if(current.matches('textarea,select,[contenteditable],input:not([type=range]):not([type=checkbox])'))return
  if(current.matches('input[type=range]') && (key==='ArrowLeft'||key==='ArrowRight'))return
  const controls=flightControls().filter(isVisible)
  const index=controls.indexOf(current)
  const next=index<0 ? controls[0] : controlInDirection(current,controls,key)
  if(next)focusControl(next)
  event.preventDefault()
},true)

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

  // Art and Tours contain one button per grid cell. Read only the first
  // row to account for responsive columns, including full-screen changes.
  function gridNeighbor(grid,current,key){
    const cells=grid.children
    const index=Array.prototype.indexOf.call(cells,current)
    if(index<0)return key==='ArrowDown'?cells[0]:null
    let columns=1
    while(columns<cells.length && cells[columns].offsetTop===cells[0].offsetTop)columns++
    if(key==='ArrowLeft')return index%columns?cells[index-1]:null
    if(key==='ArrowRight')return (index+1)%columns?cells[index+1]:null
    if(key==='ArrowUp')return index<columns?tabs.querySelector('[aria-pressed=true]'):cells[index-columns]
    const rowStart=index-index%columns+columns
    return rowStart<cells.length?cells[Math.min(index+columns,cells.length-1)]:null
  }
  const rows='#atlasHits button, #atlasOptions input, #atlasOptions button, #atlasOptions a[href]'
  // Air mouse hover and D-pad navigation share one selection.
  drawer.addEventListener('pointerover',event=>{
    const button=event.target.closest?.('button')
    if(event.pointerType==='mouse' && !event.buttons && isVisible(button) && document.activeElement!==button
       && !document.activeElement.matches('input,textarea,select'))button.focus({preventScroll:true})
  })
  window.addEventListener('keydown', event => {
    if (!drawer.open || !drawer.getClientRects().length) return;
    const key=arrowFrom(event);
    if(!key || event.target.closest?.('input:not(#atlasQuery):not([type=checkbox]), select, textarea, [contenteditable]'))return
    const active=drawer.querySelector('.lcarsTab[aria-pressed=true]')
    const current=drawer.contains(document.activeElement)?document.activeElement:event.target
    const heldTab=current.closest?.('.lcarsTab')
    const horizontal=key==='ArrowLeft'||key==='ArrowRight'
    const grid=!art.hidden?art:!tours.hidden?tours:null
    if(grid && grid.childElementCount && (current.parentElement===grid || key==='ArrowDown')){
      const card=gridNeighbor(grid,current,key)
      if(card)focusControl(card)
      event.preventDefault()
      return
    }
    const choices=grid || heldTab?[]:[...drawer.querySelectorAll(rows)].filter(isVisible)
    let next
    if(current===searchQuery){
      if(horizontal)return
      next=key==='ArrowDown'?choices[0]:active
    }else if(horizontal && (heldTab||!choices.includes(current))){
      const buttons=[...drawer.querySelectorAll('.lcarsTab')]
      const index=buttons.indexOf(heldTab||active)
      next=buttons[Math.max(0,Math.min(buttons.length-1,index+(key==='ArrowRight'?1:-1)))]
    }else if(choices.includes(current)){
      next=controlInDirection(current,choices,key)
      if(!next && key==='ArrowUp')next=isProjector() && active===pages.get('Find') && isVisible(searchQuery)?searchQuery:active
    }else if(key==='ArrowDown'){
      next=heldTab?Array.from(drawer.querySelectorAll(rows)).find(isVisible):choices[0]
    }else if(key==='ArrowUp' && active===pages.get('Find') && isVisible(searchQuery)){
      next=searchQuery
    }
    if(next){
      focusControl(next)
      event.preventDefault()
      return
    }
    if(choices.includes(current)||horizontal){
      event.preventDefault()
      return
    }
    const list=scrollTarget(current)
    if(!list)return
    list.scrollTop+=(key==='ArrowUp'?-1:1)*Math.max(40,Math.round(list.clientHeight/4))
    event.preventDefault()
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
