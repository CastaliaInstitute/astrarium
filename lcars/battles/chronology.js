// Illustrative seconds, north and east in metres from the ridge scene origin.
// Local field pieces share one cue with the smoke, sound and reactions.
// The east coordinate marks the axle. The casting ends 1.44 m toward the opposite ridge.
// Keep the illustrative supply team clear of the crossing and retreat.
export const ridgeWagonOffset=64
export const limberAxle={north:8.8,east:16}
// Resting stance relative to the axle and angle of the worn path.
export const waterRoute={north:1.08,east:10.92,angle:.43}
export function recoilDistance(seconds){
  const t=Math.min(1,Math.max(0,seconds/.74))
  return .91*(1-(1-t)**3)
}
export const ridgeGuns=[
  {north:8.8,east:1.9,start:3.1},
  {north:15.4,east:2.5,start:8.7},
  {north:-15,east:2.2,start:5.9}
]
// Illustrative battery on open ground near Seminary Ridge, east of the
// modern Virginia monument. No individual gun position is documented here.
export const westernGuns=[
  {north:96,east:-1156,start:1.35,west:true},
  {north:108.6,east:-1158.1,start:4.73,west:true},
  {north:82.4,east:-1154.8,start:7.98,west:true},
  // The southern tree line closes in below this clearing. Extend north
  // in two loose groups, leaving the central crew and shot cues intact.
  {north:69.5,east:-1151.4,start:3.64,west:true},
  {north:124.3,east:-1159.5,start:10.12,west:true},
  {north:138.7,east:-1160.2,start:2.57,west:true},
  {north:152,east:-1157.6,start:6.87,west:true},
  {north:165.6,east:-1155.4,start:9.35,west:true},
  {north:180.8,east:-1152.2,start:.72,west:true}
]
export const ridgeSmoke=[
  [.45,-22,-14],[2.1,-43,-37],[3.8,-6,-24],[5.35,-34,-13],
  [6.6,132,-28],[7.4,-57,-45],[9.6,-12,-16],
  ...ridgeGuns.map(gun=>[gun.start,gun.north,gun.east-1.44,gun]),
  ...westernGuns.map(gun=>[gun.start,gun.north,gun.east+1.44,gun])
]

// Dates are independent of the geographic stop. Entries summarize events
// around each place, not the exact position or appearance of an individual.
export const chronology=[
  [
    'Union forces fought north and west of town before retreating through Gettysburg toward Cemetery Hill. In town, teenage clerk Daniel Skelly saw soldiers shelter in cellars. He later helped his mother care for the wounded.',
    'The main fighting shifted south and east of town. Across the first day’s battlefield, farm buildings became makeshift hospitals. The supplies shown here illustrate that wider relief effort.',
    'While fighting continued at Culp’s Hill and Cemetery Ridge, people were still caring for the wounded. At McPherson Farm, west of town, the family would be unable to live in their home for months.'
  ],[
    'Union soldiers reached the wooded heights east of town as the first day ended. The next morning, more troops arrived and began building breastworks.',
    'Union troops built earthworks among the trees on July 2. George Greene’s men held the upper slope through the evening as fighting spread across Culp’s Hill.',
    'Fighting resumed before sunrise on Culp’s Hill. The earthworks remained in place. Later that day, the fighting shifted to the open fields below Cemetery Ridge.'
  ],[
    'On the evening of July 1, Union forces began gathering on high ground south of town. The open farmland along Cemetery Ridge would become part of a line stretching toward Culp’s Hill.',
    'Union troops occupied Cemetery Ridge as fighting spread across the farms and hills south of Gettysburg. The open fields look much as they did the previous evening, with more people now on the ridge.',
    'Across open farmland, Confederate troops advanced toward Cemetery Ridge. The assault known as Pickett’s Charge failed. The battle left an estimated 51,000 killed, wounded or missing.'
  ],[
    'Lydia Leister and her children left their home on July 1. The small farmhouse stood beside Taneytown Road. The door on the porch opened into the family kitchen.',
    'George Meade established Union headquarters in the Leister farmhouse. That evening he and his generals met in the bedroom. The officers’ gathering took place in a home with only two rooms on the main floor.',
    'The Leister farm remained Union headquarters during the fighting on July 3. When the family returned, they found a damaged property. The exterior here follows the later architectural survey.'
  ],[
    'On July 1, soldiers withdrew through the streets. Daniel Skelly, a young Gettysburg clerk, saw men sheltering in cellars. The square connected the roads leading in and out of town.',
    'During the Confederate occupation, neighbors sheltered in the cellar of David Wills’s home on the square. Wills recalled seeing a store door broken open. The red brick corner house marks the site.',
    'Residents cared for wounded people in homes and churches. Schoolteacher Sallie Myers helped at her father’s house and the Catholic church. The wagon and supplies illustrate the wider relief effort.'
  ],[
    'Abraham and Elizabeth Brian fled Gettysburg with their five children before the battle. Like other Black residents, they faced the danger of enslavement. Their farmhouse stood beside Ziegler’s Grove.',
    'The Brians grew wheat, barley and hay on twelve acres. With the family away, Union general Alexander Hays reportedly used their house as headquarters. Compare the house with the surviving photograph under Field details.',
    'Fighting reached the Brian farm. When the family returned, they found the house and barn damaged and their crops and livestock lost. The gaps in the fence and broken siding illustrate their losses. The exact locations and timing are unknown.'
  ],[
    'Look west over the boulders. On July 1 the main fighting was several miles to the north. The next day this steep slope would guard the Union left.',
    'Union soldiers rushed to defend Little Round Top. Confederate troops climbed the rocky slopes and fought for more than an hour. The Union line held. The firing positions and timing are illustrative. Choose Lower slope or Uphill advance in Field details to see the climb.',
    'Overnight and into the morning, Union soldiers stacked loose stone into breastworks. The low wall here illustrates how defenders used the rocks on the hill. Its course is an estimate.'
  ]
]

export const ridgeRegion=(site,date)=>site===2 || site===5 || (site===3 && date===3)
export function sharedField(from,to,date){
  return ridgeRegion(from,date) && ridgeRegion(to,date)
}

export function sceneOptions(site,day,moment){
  if(site===6)return day===2 && moment?.id==='featured'?['summit','ascent','lowerSlope','climber']:['summit']
  if(site===0 && moment?.count===0) return ['wagon','wheel','horse','farm','redBarn']
  if(moment?.works===false) return ['person','pair','house']
  if(site===2 && moment?.id==='fences')return ['road','roadEast','formations','wall','copse','ridge','defenders','guidon','carriage']
  if(site===2 && moment?.id==='crossing')return ['crossing','passage','roadEast','defenders','formations','colors','breach','wall','road','copse','angle','ridge','guidon','carriage','person','wagon','wheel','horse','house']
  if(site===2 && day===3 && moment && !moment.advance) return ['person','wagon','wheel','horse','wall','road','copse','angle','ridge',...(moment.id==='midday'?['westernBattery','gunLine','limber','team','water']:[]),'defenders','guidon','carriage','house']
  if(site===0) return day===1?['person','oakLine','oakApproach','wagon','wheel','horse','farm','redBarn']:['wagon','wheel','horse','farm','redBarn']
  if(site===1 && moment?.defense)return ['defense',...(day===2?['woodedClimb']:[]),'earth','trench','canteen','person','pair','house']
  if(site===1) return day===1?['person','pair']:['person','pair','earth','trench','canteen','house']
  if(site===2 && day===2) return ['person','wagon','wheel','horse','wall','road','copse','house']
  if(site===2) return day===1?['person','wall','road','copse']:['person','wagon','wheel','horse','wall','road','copse','angle','ridge',...(day===3?['guidon','carriage','breach','defenders','passage','roadEast']:[]),'descent','crowd','formations','colors','ridgeVolley','house']
  if(site===5) return ['brianHome','brianBarn','brianLot','brianGrove','brianPhoto','house']
  if(site===4) return day===1?['residents',...(moment?.withdrawal?['withdrawal']:[]),'wills','depot','platform','street','shops','blocks']:['residents','wills','depot','platform','street','shops','blocks','wagon','wheel','horse']
  return ['house','barn','yard','fields','rows','photo','brian']
}

// Named intervals are historical summaries. UTC minutes only drive the sky.
// Each featured entry retains the original date tour's chapter.
export const moments={
  '0-1':[
    {id:'morning',label:'Morning',minute:13*60,mist:0,count:0,
      story:'The first day’s fighting began west of Gettysburg near McPherson Ridge. The struggle for Oak Ridge, north of town, would come later in the day.'},
    {id:'featured',label:'Afternoon',minute:18*60+15,story:chronology[0][0]},
    {id:'evening',label:'Evening',minute:23*60+30,mist:9,count:0,
      story:'By late afternoon, Union soldiers had withdrawn through town toward Cemetery Hill. The farm scene shows the landscape after their departure and omits the casualties left behind.'}
  ],
  '4-1':[
    {id:'morning',label:'Morning',minute:13*60+30,residents:8,
      story:'Fighting began west of Gettysburg this morning. Roads from the surrounding farms converged on the square. The people crossing here represent townspeople, whose individual movements are unknown.'},
    {id:'featured',label:'Late afternoon',minute:21*60,residents:14,withdrawal:true,story:chronology[4][0]},
    {id:'evening',label:'Evening',minute:23*60+35,residents:4,
      story:'Confederate forces occupied Gettysburg after Union troops withdrew. Some residents sheltered in cellars. The few people still outside illustrate the change in the streets.'}
  ],
  '1-2':[
    {id:'morning',label:'Early morning',minute:12*60,works:false,count:8,mist:0,
      story:'Union soldiers already occupied Culp’s Hill. The reinforcements who would build the earthworks had yet to arrive. Compare this wooded slope with the afternoon view.'},
    {id:'featured',label:'Afternoon',minute:21*60+45,mist:0,story:chronology[1][1]},
    {id:'evening',label:'Evening',minute:23*60+32,mist:35,defense:true,
      story:'As daylight faded, fighting reached the wooded hillside. George Greene’s New Yorkers held the upper summit through the night. Choose Wooded slope to see the approach.'}
  ],
  '1-3':[
    {id:'predawn',label:'Before sunrise',minute:9*60+25,mist:42,defense:true,count:24,
      story:'Fighting resumed before sunrise. Smoke and dim light obscure the trees in this interpretation. The struggle for Culp’s Hill would continue for about six hours.'},
    {id:'morning',label:'Morning',minute:13*60,mist:32,defense:true,count:24,
      story:'Fighting continued through the morning. Soldiers on the upper slope were still using the earthworks built the previous day.'},
    {id:'featured',label:'Afternoon',minute:20*60+15,mist:0,story:chronology[1][2]}
  ],
  '6-2':[
    {id:'morning',label:'Morning',minute:13*60,story:'Before the afternoon fighting, look down the western slope. Boulders offered cover but made it hard for troops to climb together.'},
    {id:'featured',label:'Late afternoon',minute:21*60+55,mist:46,story:chronology[6][1]},
    {id:'evening',label:'Evening',minute:23*60+45,mist:8,story:'Union troops held the hill. Through the night they would gather stone to shelter behind. Select July 3 to see an example of the breastworks.'}
  ],
  '3-2':[
    {id:'featured',label:'Afternoon',minute:21*60+45,story:chronology[3][1]},
    {id:'council',label:'Late evening',minute:26*60,mist:0,
      story:'Inside Lydia Leister’s farmhouse, George Meade asked his generals whether the Union army should stay at Gettysburg or withdraw. They decided to stay. The light in the windows is illustrative.'}
  ],
  '2-3':[
    {id:'morning',label:'Morning',minute:13*60,mist:0,
      story:'Union troops held Cemetery Ridge. The fields to the west were still quiet compared with Culp’s Hill, where fighting had resumed before dawn.'},
    {id:'midday',label:'Early afternoon',minute:18*60+45,mist:112,
      story:'An artillery bombardment lasting nearly two hours preceded the infantry advance. Choose Seminary Ridge in Field details to look back from the Confederate guns. Positions and firing times are approximate.'},
    {id:'featured',label:'Late afternoon',minute:20*60+15,advance:true,story:chronology[2][2]},
    {id:'crossing',label:'Wall crossing',minute:20*60+25,mist:74,
      story:'After men of the 71st Pennsylvania fell back, about 200 Confederates followed Lewis Armistead over the wall. This small group illustrates the crossing. Individual paths and timing are estimates.'},
    {id:'evening',label:'Evening',minute:23*60+30,mist:16,count:16,
      story:'The advance had ended. The Union line held, and the work of caring for the wounded continued. The people shown here are illustrative. The scene omits casualties.'}
  ]
}

// The farm overlooks the same landscape. Use the same clock and visual
// reconstruction while keeping the interpretation specific to the farm.
moments['5-3']=moments['2-3'].map(period=>({
  ...period,story:{
    morning:'The Brian family had left the farm. Look south toward Cemetery Ridge to see the fields before the afternoon assault. The intact buildings are an estimate.',
    midday:'Haze gathers over Cemetery Ridge south of the farm. The model still shows the house and barn intact. The exact timing of the damage is unknown.',
    featured:chronology[5][2],
    crossing:'South of the Brian farm, a group of Confederates crossed the stone wall. Choose Cemetery Ridge to see an illustration of the crossing.',
    evening:'The advance had ended. The family later returned to damaged buildings and lost crops and livestock. The visible damage is illustrative.'
  }[period.id]
}))

moments['3-3']=moments['2-3'].map(period=>({
  ...period,story:{
    morning:'The Leister farm remained Union headquarters. The fields on Cemetery Ridge to the west are still quiet in this morning view.',
    midday:'Haze spreads over the fields west of the headquarters during the bombardment. The parked wagon and horse are illustrative.',
    featured:chronology[3][2],
    crossing:'West of the Leister house, Confederate soldiers briefly crossed the Union line. Choose Cemetery Ridge to see the crossing.',
    evening:'The advance on Cemetery Ridge had ended. The Leister family would return to a damaged farm. The house shown here follows a later survey.'
  }[period.id]
}))

// This close view is specific to Cemetery Ridge.
moments['2-3'].splice(2,0,{id:'fences',label:'Road crossing',minute:20*60+5,mist:35,
  story:'Post-and-rail and plank fences slowed the Confederate advance on Emmitsburg Road. These figures pass through openings on their way toward Cemetery Ridge. The routes, gaps, numbers and timing are illustrative.'})

// A shot list for the extended visit. The clock within each illustration
// runs for 12 seconds. The cuts between places do not represent travel time.
export const chapters=[
  [1,0,'morning','farm','Morning on the farms','farm-morning'],
  [1,0,'morning','wagon','On the farm road','farm-road',
    'A horse draws a covered wagon along a farm road below Oak Ridge. This scene imagines ordinary travel on the morning of July 1. No record places this particular wagon here.'],
  [1,0,'featured','oakLine','Oak Ridge','oak-ridge',
    'At the wall on Oak Ridge, Henry Baxter’s Union brigade confronted Alfred Iverson’s North Carolinians. Watch the defenders rise and smoke spread over the field. The wall, positions and timing are estimates.'],
  [1,5,null,'brianHome','The Brian family','brian-family'],
  [1,4,'featured','withdrawal','Through Gettysburg','through-town'],
  [1,0,'evening','redBarn','Fields at dusk','farm-dusk'],
  [2,1,'morning','overview','The wooded heights','wooded-heights'],
  [2,4,null,'wills','The town square','town-square'],
  [2,3,'featured','house','Leister headquarters','headquarters'],
  [2,1,'featured','earth','The earthworks','earthworks'],
  [2,6,'featured','summit','Little Round Top','little-round-top',
    'Union soldiers held the summit as Confederate troops climbed the western slope. Look between the boulders below the defenders. The group sizes, routes and rifle fire are illustrative.'],
  [2,1,'evening','defense','Evening in the woods','woods-evening'],
  [2,3,'council','house','Council at the farmhouse','council'],
  [3,1,'predawn','overview','Before sunrise','before-sunrise'],
  [3,1,'morning','defense','Morning on the hill','morning-hill'],
  [3,2,'morning','wall','The open fields','open-fields'],
  [3,2,'midday','ridge','Haze over the ridge','haze'],
  [3,1,'featured','overview','The fighting shifts','fighting-shifts'],
  [3,2,'fences','road','Emmitsburg Road','emmitsburg-road'],
  [3,2,'featured','crowd','Across the fields','across-fields'],
  [3,2,'featured','angle','At the stone wall','at-the-wall',
    'Confederate soldiers reached the stone wall near the present-day 71st Pennsylvania monument, south of this bend. The figures illustrate the approach. Their numbers and paths are estimates.'],
  [3,2,'featured','ridgeVolley','Fire at the wall','wall-fire',
    'Farther south along the wall, look past the Union line toward the approaching Confederate troops. Watch the smoke drift across their path. These shots, positions and movements are illustrative.'],
  [3,2,'crossing','crossing','Over the wall','over-the-wall'],
  [3,5,null,'brianHome','Damage at Brian Farm','brian-losses'],
  [3,4,null,'residents','Care in town','care-in-town'],
  [3,2,'evening','wall','Evening on the ridge','ridge-evening']
]
// Freeze the numeric links in circulation when named links were added.
// Menu order can now change independently of shared URLs.
const numbered=['farm-morning','oak-ridge','through-town','farm-dusk','wooded-heights',
  'town-square','headquarters','earthworks','woods-evening','council','before-sunrise',
  'morning-hill','open-fields','haze','fighting-shifts','across-fields','care-in-town','ridge-evening']
export function chapterIndex(value){
  const key=/^[1-9][0-9]*$/.test(value)?numbered[Number(value)-1]:value
  return key?chapters.findIndex(row=>row[5]===key):-1
}

// Each key points to the corresponding source paragraph in the field guide.
// The active camera can show a different subject from the selected stop.
export function evidenceTopic(site,day,period,detail,layer){
  if(layer==='modern' || layer==='survey')return layer
  if(site===0)return ['farm','redBarn','wagon','horse','wheel'].includes(detail) || period==='morning'?'farm':day===1?'oak':'overview'
  if(site===1)return detail==='canteen'?'canteen':'hill'
  if(site===3)return 'leister'
  if(site===4)return ['depot','platform'].includes(detail)?'depot':
    ['withdrawal','residents'].includes(detail)?'residents':'town'
  if(site===5)return 'brian'
  if(site===6)return 'summit'
  if(['road','roadEast'].includes(detail) || period==='fences' && (!detail || detail==='formations'))return 'road'
  if(['westernBattery','gunLine'].includes(detail))return 'west'
  if(['water','team'].includes(detail))return 'team'
  if(['limber','copse','angle','guidon','colors'].includes(detail))return detail
  if(['breach','crossing','passage'].includes(detail))return 'cross'
  if(['defenders','ridgeVolley'].includes(detail))return 'line'
  if(detail==='carriage' || period==='midday')return 'guns'
  if(period==='crossing')return 'cross'
  if(day===3 && period==='featured')return 'charge'
  return 'overview'
}

export const evidenceNotes={
  modern:['Modern terrain','The 2024 NAIP photograph is draped over a USGS elevation grid.','The grid smooths small changes in elevation. The photograph shows the modern landscape.'],
  survey:['Postwar survey','The Warren survey records the battlefield in the 1870s.','The map alignment is approximate. Features may have changed since 1863.'],
  oak:['Oak Ridge wall','The Army history describes the encounter between Baxter’s and Iverson’s brigades.','Wall position and length, troop spacing and individual movements.'],
  farm:['McClean farm','The park report describes the farmhouse, red barn and later additions.','Building footprints, finishes and the horse and wagon journey.'],
  hill:['Culp’s Hill','The park account describes fighting on the upper hill. The battle map shows the direction of the Confederate advance.','The shape and depth of the trench, log placement and individual positions.'],
  summit:['Little Round Top','Landscape records describe the open western slope. Battle accounts describe the climb and the defense of the summit.','Boulder shapes, routes between rocks and numbers of figures.'],
  road:['Emmitsburg Road','The landscape study describes rail and plank fences that slowed the advance.','Which panels fell, where troops passed through and when each group arrived.'],
  copse:['Copse of Trees','The park describes small trees and scrub growing over shallow granite.','Tree locations, canopy heights and exposed rock.'],
  angle:['The Angle','The surviving wall and the 71st Pennsylvania monument locate the bend.','The alignment follows modern imagery. Individual stones and gaps are reconstructed.'],
  west:['Seminary Ridge','The landscape report describes the Confederate cannonade from the ridge.','Gun positions, crew sizes, shot intervals, smoke and recoil.'],
  team:['Water for the horses','The account of Cushing’s battery describes drivers fetching water for hitched horses.','The team, equipment and route of the water carrier.'],
  limber:['Artillery limber','The park guide explains the limber’s role. An artillery manual illustrates its fittings.','Dimensions, materials and position behind the guns.'],
  guns:['Union artillery','The battle account describes batteries on Cemetery Ridge returning fire.','The three shots and crew movements compress the action. Reloading is omitted.'],
  line:['Union line','The park study describes the shelter provided by the ridge and stone walls.','The number and spacing of defenders, firing sequence and reactions.'],
  charge:['Pickett’s Charge','The battle map shows a leftward shift during the advance.','Arrows follow the simulated groups. The paths and head counts are illustrative.'],
  colors:['Regimental colors','The Minnesota Historical Society records the flag’s dimensions and capture.','Bearer, route and cloth movement. The capture is outside the scene.'],
  guidon:['Union guidon','The museum record gives the size and star count of a silk marker carried at Gettysburg.','The layout, bearer, placement and movement in the wind.'],
  cross:['Crossing the wall','The park describes the withdrawal of men of the 71st Pennsylvania and the crossing led by Armistead.','The eight routes, footsteps and gestures. No figure represents an identified soldier.'],
  canteen:['Model 1858 canteen','The Smithsonian describes a tin body, pewter spout, folded seam and three sling brackets.','Dimensions, wear and placement in the trench.'],
  residents:['Civilian experience','Accounts describe the withdrawal through town and civilians carrying water. Tillie Pierce’s account places her outside town.','The people in the square and their actions are illustrative.'],
  town:['Town square','The 1858 county map shows the streets and building groups. The restored Wills House reflects a later exterior.','Façades, building divisions and street activity.'],
  depot:['Railroad station','The Gettysburg Foundation describes the station’s use as a hospital.','Building dimensions, colors, platform and track alignment.'],
  brian:['Abraham Brian Farm','The park records the family’s experience and the danger Black residents faced as the armies approached.','The extent of exterior damage, tree positions and undergrowth.'],
  leister:['Leister headquarters','The park describes the July 2 council. Architectural drawings record the farmhouse and outbuildings.','Lighting and the appearance of the surrounding yard in 1863.'],
  overview:['The battlefield','Park accounts describe events across the three days of fighting.','Individual figures and paths are illustrative. Modern elevation data underlies the reconstruction.']
}
