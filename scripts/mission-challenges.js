// Each mapping indexes the two existing tabletop branches by sample, not by screen position.
const challenges={
 483:['voice',0,'Shadow controls','Wooden bars move the hand. The sung voice asks the adult to move the lamp.','Which thing stayed still? Try the other sound and compare the shadow.'],
 1689:['phrase',0,'Two-shape lock','The opening phrase closes a circle. The descending phrase closes a square. Close two gaps to open the gate.','Where could a finger escape if you left the last gap open?',true],
 150:['voice',0,'Hidden route','The wooden sound sends the toy through. The singing voice calls it back.','Before lifting the cloth, point to the edge where the nose will appear.'],
 86:['register',0,'Pyramid puzzle','A low sound asks for a wide, low peak. A high sound asks for a tall peak.','Can you change the height without separating your fingertips?'],
 600:['register',0,'Tower controls','Low opens the tower feet wide. High brings them closer.','Predict which way the top will move before changing the base.'],
 307:['register',1,'Landing signal','Guide Lula to the palm that matches the sound, high or low.','Swap the hands. Can Lula still find the right height?'],
 492:['register',1,'Level the steps','High means build up the shorter stack. Low means take down the taller one.','Feel across both tops. Can the other sound also make them level after a reset?'],
 1466:['pace',0,'River crossing','Slow steps climb over the fold. Quick steps take the level path around it.','Move the fold. Which route keeps your fingers on level ground?'],
 438:['pace',1,'Ridge route','Slow steps follow the long way around. Quick steps climb over the tabletop ridge.','Turn the cloth around. Can you find the same route from the other end?'],
 426:['pace',0,'Clock lock','Slow brings the clock hands together. Quick spreads them apart. Set the clock twice to unlock it.','Switch which arm moves. Can the other arm stay still?',true],
 252:['phrase',0,'Mirror code','The opening phrase lifts a palm. The descending phrase slides it outward. Mirror your partner.','Trade leaders. Can you keep the two hands equally far from the center?']
}

function challenge(root,p){
 const config=challenges[p.id]
 if(!config||p.status!=='Hand planned')return
 const [kind,first,title,rule,probe,lock]=config
 const names={voice:['Wooden bars','Sung voice'],register:['Low','High'],pace:['Slow','Quick'],phrase:['Opening phrase','Descending phrase']}[kind]
 const box=add(root,'div','')
 box.className='box'
 add(box,'small',title+' · sound challenge')
 add(box,'p',rule)
 add(box,'p','Practice both sounds. Play the mystery cue, then confirm the child’s gesture or point. Left and right follow the action buttons.')
 const controls=add(box,'div','')
 controls.style.cssText='display:flex;flex-wrap:wrap;gap:6px'
 const status=add(box,'p','')
 status.setAttribute('aria-live','polite')
 const choices=add(box,'div','')
 const feedback=add(box,'div','')
 let target,step,heard,busy,done,attempted
 const practice=names.map((name,i)=>{
   const b=add(controls,'button',name+' · '+p.choices[first^i].label)
   b.onclick=()=>play(i,false)
   return b
 })
 const cue=add(controls,'button','Mystery cue')
 cue.onclick=()=>play(target,true)
 const answers=p.choices.map((c,i)=>{
   const b=add(choices,'button','Try '+c.label)
   b.onclick=()=>answer(i)
   return b
 })
 function update(){
   for(const b of [...practice,cue])b.disabled=busy||done
   for(const b of answers)b.disabled=busy||done||!heard
 }
 function start(){
   quiet()
   step=0;done=busy=heard=attempted=false
   target=Number(Math.random()<.5)
   feedback.replaceChildren()
   status.textContent=lock?'Locked · 0 of 2':'Ready for a cue.'
   update()
 }
 async function play(i,mystery){
   if(busy||done)return
   quiet()
   const ticket=round
   busy=true;heard=false;update()
   status.textContent='Listening…'
   try{
     context??=new AudioContext()
     await context.resume()
     if(ticket!==round)return
     const pcm=new Int16Array(Uint8Array.from(atob(sounds[kind][i]),c=>c.charCodeAt(0)).buffer)
     const buffer=context.createBuffer(1,pcm.length,24000)
     buffer.getChannelData(0).set(Float32Array.from(pcm,v=>v/32768))
     source=context.createBufferSource()
     source.buffer=buffer;source.connect(context.destination)
     source.onended=()=>{
       if(ticket!==round)return
       source=null;input.lockMic(false);busy=false;heard=mystery
       status.textContent=mystery?'Which action fits?':'Try the mystery cue when ready.'
       update()
     }
     input.lockMic(true);source.start()
   }catch{
     if(ticket!==round)return
     quiet();busy=false;update()
     status.textContent='Sound unavailable. Model the action or skip this turn.'
   }
 }
 function answer(i,model=false){
   if(done||busy||(!heard&&!model))return
   feedback.replaceChildren()
   if(i!==(target^first)){
     attempted=true;heard=false
     status.textContent='Try again · '+p.choices[i].label+' goes with '+names[i^first]+'. Replay the mystery cue.'
     update();return
   }
   const c=p.choices[i]
   add(feedback,'strong',c.label+' · '+names[target])
   add(feedback,'p',c.action+' '+c.result)
   if(!model&&!attempted)add(feedback,'small','First choice matched. Check the movement before continuing.')
   else add(feedback,'small',model?'Adult modeled this step.':'Matched with help.')
   step++
   heard=attempted=false
   done=!lock||step===2
   if(done){
     status.textContent=lock?'Unlocked · 2 of 2':'Action revealed'
     add(feedback,'p',probe)
   }else{
     target=Number(Math.random()<.5)
     status.textContent='First latch open · 1 of 2. Play the next mystery cue.'
   }
   update()
 }
 add(box,'button','Model this step').onclick=()=>answer(target^first,true)
 add(box,'button','New challenge').onclick=start
 add(box,'button','Skip challenge').onclick=()=>{
   quiet();done=true;busy=false;update();feedback.replaceChildren();status.textContent='Skipped. Continue with free play.'
 }
 handleInput=e=>{
   if(e.kind==='side'&&heard)answer(e.side)
   else if(['hit','replay','audition'].includes(e.kind))play(target,true)
 }
 start()
}
