// Original miniature scores. Each pair of bars is a call and an answer.
// Names describe the story action, never a claim of traditional repertoire.
// [title, tempo, meter, instruments, tonic, call, answer, conducting gesture]
const pieces={
 steps:['Steps and Echoes',88,2,[12,42,75],62,'0024','4200','Step twice, then listen'],
 cave:['A Drop Answers',76,3,[11,42,46],60,'04-2--','20-0--','Tap softly, then listen'],
 reeds:['Bird in the Reeds',94,3,[73,45,46],65,'420-24','532-00','Trace the bird’s wings'],
 lagoon:['Pink Wings',84,3,[71,42,46],60,'024-43','21-0--','Sweep in three'],
 summit:['Above the Clouds',86,4,[60,42,48],60,'0-24-5-4','2-35-7--','Grow taller with each beat'],
 canopy:['Leaf by Leaf',96,2,[45,42,73],62,'012-','420-','Short, springy taps'],
 sea:['The Returning Wave',76,3,[46,42,73],62,'024542','320-0-','One long sweep'],
 stone:['Stone and Shadow',72,4,[75,42,46],62,'0--2-4--','3-2--0--','Stretch out each sound'],
 plaza:['Cross the Square',100,2,[71,45,24],60,'0424','5310','Two walking beats'],
 compass:['The Compass Turns',90,3,[68,42,45],65,'241-24','34-20-','Round in three'],
 bridge:['Across the Arch',84,4,[40,42,46],60,'0124-532','4210--0-','Rise and fall'],
 wheel:['Turning Wheels',104,2,[12,32,45],60,'0242','0120','Two even taps'],
 fountain:['Little Fountain',94,3,[46,42,11],60,'024-54','21-20-','Make a little splash'],
 harbour:['Lanterns in the Bay',80,3,[71,42,46],65,'4-23-1','2-10--','Sway in three'],
 valley:['River Bend',78,4,[69,42,46],60,'2-43-21-','0-12-0--','Follow the river'],
 stars:['The First Star',72,4,[11,48,46],62,'0-4--5--','4--20---','Keep the star shining'],
 bells:['Two Bells',88,2,[11,42,45],65,'40-4','20-0','Answer the bell'],
 path:['Along the Path',96,4,[24,42,73],60,'012-124-','423-210-','Take four steps'],
 ridge:['Across the Ridge',84,3,[60,43,40],62,'0-24-5','4-21-0','Lift on three'],
 meadow:['The Meadow Wakes',90,3,[73,45,24],60,'032-12','40-20-','Three gentle beats'],
 rain:['First Rain',92,4,[12,42,46],65,'4-320-24','543-20--','Start small, grow louder'],
 pages:['Turning Pages',82,4,[0,42,71],62,'0-124-32','3-210---','Turn a page slowly'],
 loom:['Over and Under',102,2,[24,45,12],60,'4021','3020','Alternate high and low'],
 dawn:['Dawn at the Gate',76,3,[68,42,48],62,'02-4--','5-42-0','Open your arms'],
 drum:['Footprints',90,2,[12,42,71],65,'00-4','22-0','Two taps and a pause']
}
export function flightPhrase(key){
  const piece=pieces[key]
  if(!piece)return
  const [name,bpm,meter,programs,root,call,answer,gesture]=piece
  const beat=60/bpm,events=[],scale=[0,2,4,5,7,9,11,12]
  const pitch=d=>root+scale[d%7]+12*Math.floor(d/7)
  const add=(channel,n,at,beats,velocity)=>events.push({channel,n,at:at*beat,duration:beats*beat,velocity})
  // Four, six or eight two-bar phrases give each flight time to breathe.
  const pairs=meter===2?8:meter===3?6:4
  for(let i=0;i<pairs;i++){
    const line=i%2?answer:call
    const offset=i*meter*2,final=i===pairs-1
    const swell=Math.sin(Math.PI*i/(pairs-1))
    for(let bar=0;bar<2;bar++){
      const chord=final&&bar?0:[0,3,4,0][(i*2+bar)%4]
      add(1,pitch(chord)-24,offset+bar*meter,meter*.86,55+Math.round(swell*10))
      add(2,pitch(chord+2)-12,offset+bar*meter+.5,meter-.68,42)
    }
    for(let j=0;j<line.length;j++){
      if(final&&j===meter){add(0,root,offset+meter,meter-.16,73);break}
      if(line[j]==='-')continue
      let k=j+1
      while(line[k]==='-')k++
      const degree=+line[j]+(i===2&&j<meter?2:0)
      add(0,pitch(degree),offset+j,(k-j)*(meter===2?.68:.91),Math.round(72+14*swell+(j%meter===0?9:0)))
    }
    // The answering instrument echoes the first two notes in the middle section.
    if(i>0&&!final && i%2)for(let j=0;j<2;j++)add(2,pitch(+call[j]||0),offset+meter+j+.5,.36,60)
  }
  return {name:'Astrarium · '+name,category:'original',bpm,meter,gesture,programs,events,duration:pairs*2*meter*beat,source:'astrarium-'+key}
}
