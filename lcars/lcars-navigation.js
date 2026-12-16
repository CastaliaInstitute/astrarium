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
panel.append(tabs,body,controls)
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
  body.hidden=tools
  for(const [key,b] of pages)b.setAttribute('aria-pressed',String(key===name))
}
tab('Find',()=>document.getElementById('dockSearch').click())
tab('Earth',()=>document.getElementById('dockEarth').click())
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
 if(e.target.open && !document.getElementById('atlasPanel').hidden)activate('Find')
})
