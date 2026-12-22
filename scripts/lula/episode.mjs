// Each scene owns its action, dialogue and music. A wait ends a cue and
// blocks the next one until the audience answers, even with audio disabled.
export function script(shots) {
  const score=[]
  let at=0
  function scene(action,seconds,wait=null){
    score.push({...action,at,seconds,wait})
    at=Math.round((at+seconds)*100)/100
  }
  const waits=new Map([[14,4.7],[16,4.7],[17,4.4]])
  const transitions=[
    [0,8,'travel','House'],[8,23,'cast','Meet Finn and Aleia'],
    [23,26,'travel','Yard'],[26,35,'travel','Sleeping Nautilus'],
    [35,42,'travel','Lift off'],[42,49,'travel','Flight'],
    [49,55,'travel','Approach'],[55,62,'travel','Chichén Itzá'],
    [62,70,'travel','To the court'],[70,78,'travel','To El Castillo'],
    [78,86,'travel','Entrance'],[86,100,'cast','Through the doorway'],
    [100,137,'cast','The cave'],[137,145,'cast','Curtains'],
    [145,165,'cast','Shadow dance'],[165,186,'cast','Daybreak'],
    [186,193,'travel','Leaving the plaza'],[193,199,'travel','Flight home'],
    [199,208,'travel','Landing'],[208,218,'cast','Goodnight']
  ]
  for(const [from,to,kind,title] of transitions){
    shots.forEach((s,index)=>{
      if(s.at!==from)return
      const action={kind:'puppets',index,title:s.title,place:s.place,move:s.move,music:s.cue,offset:0}
      const split=waits.get(index)
      if(split){
        scene(action,split,'drum')
        scene({...action,offset:split},s.seconds-split)
      }else scene(action,s.seconds)
    })
    let offset=from
    for(const cue of [971.55,980.65]){
      if(cue<=at||cue>=at+to-offset)continue
      const delta=cue-at
      scene({kind,title,offset},delta,'curtain')
      offset+=delta
    }
    scene({kind,title,offset},to-offset)
  }
  if(at!==1430)throw Error('Missing scene at '+at)
  return score
}
