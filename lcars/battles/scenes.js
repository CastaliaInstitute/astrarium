import {marchVisits} from './atlas.js'

// Stable day, stop, period, detail and clock values also drive the offline
// preview atlas. Rebuild it with scripts/build_gettysburg_scenes.cjs.
export const scenes=[
  [1,0,'morning','farm',2,'The McClean house'],
  [1,0,'morning','wagon',5,'On the farm road'],
  [1,0,'featured','person',4,'A Union soldier'],
  [1,0,'featured','oakApproach',4,'Approaching Oak Ridge'],
  [1,0,'featured','oakLine',7.6,'At the stone wall'],
  [1,4,'featured','residents',3,'Water in the square'],
  [1,4,'featured','withdrawal',4.3,'Retreat through town'],
  [2,1,'featured','pair',2,'Two soldiers'],
  [2,1,'featured','trench',3,'Inside the earthworks'],
  [2,6,'featured','lowerSlope',5,'The western slope'],
  [2,6,'featured','summit',6,'Among the boulders'],
  [2,6,'featured','climber',5.8,'Climbing the hill'],
  [2,1,'evening','woodedClimb',6,'Through the woods'],
  [2,3,'council','house',2,'The council at night'],
  [3,1,'morning','defense',6,'Defense of the summit'],
  [3,1,'morning','trench',4,'Over the breastworks','slope'],
  [3,5,'morning','brianHome',3,'The Brian house'],
  [3,2,'midday','gunLine',3.7,'Confederate gun line'],
  [3,2,'midday','limber',3.7,'Behind the guns'],
  [3,2,'midday','carriage',3.15,'The bombardment'],
  [3,2,'midday','team',3.7,'The six-horse team'],
  [3,2,'midday','water',11,'Watering the horses'],
  [3,2,'fences','road',5,'Through the fence gaps'],
  [3,2,'fences','roadEast',10.5,'Across Emmitsburg Road'],
  ...marchVisits.map(visit=>[3,2,'fences','formations',visit.at,visit.title,visit]),
  [3,2,'featured','formations',6,'Follow a soldier'],
  [3,2,'featured','crowd',6,'Pickett’s Charge'],
  [3,2,'featured','colors',7,'The color bearer'],
  [3,2,'featured','ridgeVolley',4.55,'Fire at the wall'],
  [3,2,'featured','formations',10,'At eye level','eyes'],
  [3,2,'featured','passage',0,'Wall advance · 24 s'],
  [3,2,'crossing','crossing',4.2,'Over the wall'],
  [3,2,'crossing','crossing',9.55,'After the crossing']
]

// Several locations share the Cemetery Ridge coordinate frame.
export function detailPlace(detail){
  if(['westernBattery','gunLine','limber'].includes(detail))return 'Seminary Ridge'
  if(['road','roadEast'].includes(detail))return 'Emmitsburg Road'
}

export function sceneBrowser(places,open,visit,setupModels){
  const dialog=document.querySelector('#scenes')
  const restoreModel=setupModels(dialog,visit)
  const button=document.querySelector('#browseScenes')
  const grid=dialog.querySelector('.sceneGrid')
  const filters=dialog.querySelectorAll('nav button')
  const place=dialog.querySelector('#scenePlace')
  const count=dialog.querySelector('#sceneCount')
  const rows=Math.ceil(scenes.length/4)
  grid.style.setProperty('--scene-rows',rows)
  for(const [index,scene] of scenes.entries()){
    const [day,site,,detail,,title]=scene
    const card=document.createElement('button')
    card.dataset.day=day
    const image=document.createElement('span')
    image.className='sceneImage'
    image.style.backgroundPosition=(index%4)*100/3+'% '+Math.floor(index/4)*100/Math.max(1,rows-1)+'%'
    const where=document.createElement('small')
    card.dataset.place=scene[6]?.place??detailPlace(detail)??places[site].name
    where.textContent='Jul '+day+' · '+card.dataset.place
    const name=document.createElement('strong')
    name.textContent=title
    card.append(image,where,name)
    card.onclick=()=>{
      dialog.close()
      visit(...scene)
    }
    grid.append(card)
  }
  let day=0
  function applyFilter(){
    let visible=0
    for(const card of grid.children){
      card.hidden=!!((day && Number(card.dataset.day)!==day) ||
        (place.value && card.dataset.place!==place.value))
      if(!card.hidden)visible++
    }
    count.textContent=visible+(visible===1?' scene':' scenes')
    dialog.scrollTop=0
  }
  place.onchange=applyFilter
  filters.forEach((filter,i)=>filter.onclick=()=>{
    filters.forEach(b=>b.setAttribute('aria-pressed',b===filter))
    day=i
    const locations=new Set(Array.from(grid.children).filter(card=>!day || +card.dataset.day===day)
      .map(card=>card.dataset.place))
    place.replaceChildren(new Option('All places',''),...[...locations].sort().map(name=>new Option(name,name)))
    applyFilter()
  })
  filters[0].click()
  button.disabled=false
  button.onclick=()=>{
    open()
    dialog.showModal()
    dialog.scrollTop=0
  }
  return restoreModel
}
