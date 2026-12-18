// Keep the plotted course, modern arrival and reconstructed ridge on one
// anchor. This catalog must load without importing the battlefield renderer.
export const angle={lat:39.813,lon:-77.23636}
export const gettysburgCourse={
  id:'gettysburg',type:'earth',name:'Gettysburg · Military Battles',
  latitude:angle.lat,longitude:angle.lon,
  aliases:['Gettysberg','Battle of Gettysburg','Battle of Gettysberg','Gettysburg battlefield']
}

// Order matches the place picker. Days choose the featured account at each
// location. Open above the modern photograph before descending into 1863.
export const battlefieldStops=[
  ['oak-ridge','Oak Ridge',1,'McClean farm Iverson Baxter'],
  ['culps-hill','Culp’s Hill',2,"Culp's Hill Culps Hill breastworks trench earthworks"],
  ['cemetery-ridge','Cemetery Ridge',3,"Pickett’s Charge Pickett's Charge Picketts Charge The Angle artillery"],
  ['leister-house','Leister House',2,'Lydia Leister Meade headquarters'],
  ['town-square','Town Square',1,'David Wills House withdrawal railroad station depot hospital platform'],
  ['brian-farm','Brian Farm',3,'Abraham Brian Bryan farm'],
  ['little-round-top','Little Round Top',2,'summit']
].map(([slug,name,day,aliases])=>({slug,name,day,aliases}))

// Short search terms let visitors open an object directly from the globe.
export const battlefieldModels=[
  ['soldier','Union infantryman','soldier soldiers uniform pack'],
  ['rifle','Infantry rifle','rifle musket weapons'],
  ['carriage','Field artillery','cannon guns weapons'],
  ['limber','Artillery limber','ammunition vehicles'],
  ['team','Artillery horse team','horses harness'],
  ['wagon','Covered wagon','wagon vehicles'],
  ['horse','Horse and wagon','horse stride'],
  ['canteen','Model 1858 canteen','canteen water flask'],
  ['trench','Culp’s Hill earthworks','trench trenches breastworks']
]

// The gallery and globe open the same paused instants. The last two
// views deliberately share a marcher and clock for direct comparison.
export const marchVisits=[
  {title:'March to Cemetery Ridge',figure:4,at:5.5,view:'eyes',place:'Emmitsburg Road',tags:'Gettysburg march road ranks July 3'},
  {title:'Moving formation map',figure:305,at:63,view:'ranks',tags:'Gettysburg ranks formations advance overhead'},
  {title:'Approaching the Union line',figure:4,at:154,view:'eyes',tags:'Gettysburg Confederate march approach'},
  {title:'Behind the Union line',figure:4,at:154,view:'line',tags:'Gettysburg Union defenders stone wall'}
]

export function battlefieldEntries(){
  const tags=['Gettysburg','American Civil War','Pennsylvania','1863',...gettysburgCourse.aliases].join(' ')
  return [
    {name:'Gettysburg',kind:'Military Battles',info:'July 1–3, 1863',tags,
      battleURL:'./battles/?arrival=nautilus'},
    ...battlefieldStops.map(({slug,name,day,aliases})=>({
      name:name+' · July '+day+', 1863',kind:'Gettysburg',tags:aliases,
      battleURL:'./battles/?place='+slug+'&day='+day+'&view=aerial'
    })),
    {name:'Emmitsburg Road',kind:'Gettysburg',tags:'Gettysburg fences fence gaps road crossing Emmitsburg Road',
      battleURL:'./battles/?place=cemetery-ridge&day=3&moment=fences&detail=road&at=5'},
    {name:'Wall advance',kind:'Gettysburg',tags:'Cemetery Ridge assault wall crossing',
      battleURL:'./battles/?place=cemetery-ridge&day=3&detail=passage&at=0'},
    ...marchVisits.map(({title,figure,at,view,tags})=>({
      name:title,kind:'Gettysburg',tags,
      battleURL:'./battles/?place=cemetery-ridge&day=3&moment=fences&detail=formations&march=1&figure='+figure+'&at='+at+
        (view==='ranks'?'&ranks=1':'&eyes=0,-0.07,1'+(view==='line'?'&line=0,0,1':''))
    })),
    ...battlefieldModels.map(([id,name,terms])=>({
      name,kind:'Gettysburg 3D',tags:terms.split(' ').map(term=>'Gettysburg '+term).join(' '),
      battleURL:'./battles/?model='+id
    }))
  ]
}
