import {missionMidi} from './mission-midi.mjs'
import {listeningTurn} from './listening-turn.mjs'
import {mar as docent} from './destination-docents.mjs'
import {shadowPlay} from './little-shadow.js'
import {localVoices} from './expedition-desk.js'
import {calls} from './nautilus-marimba.js'

const minmax=(x,a=0,b=1)=>Math.max(a,Math.min(x,b))
const map=(x,a,b,c,d)=>c+(d-c)*minmax((x-a)/(b-a))
const stories={
  shadow:{
    action:'Drag Lula across the golden cloth. Watch her shadow follow. Slide right to move the light down the steps. Tap to continue.',
    off:'Stack three large blocks on a cloth. An adult moves a lamp to one side, away from eyes. Flutter a hand above the cloth. Wait. Where did the shadow go?',
    words:[[71,'Lula.','Lula.'],[78,'A shadow!','¡Una sombra!'],[89,'It follows you.','Te sigue.'],[101,'Look. Steps.','Mira. Escalones.'],[114,'Down, down.','Baja, baja.']],
    songs:[[74,'pip',0],[84,'mimo',1],[106,'crew',0]],
    wait:82,
  },
  dogs:{
    action:'Offer a hand when Sandy lifts a paw. Tap either dog to repeat the greeting. Let the child choose which friend goes next.',
    off:'Offer the paw of a soft toy. Wait for a look, a gesture or stillness. Let the child lead the next greeting.',
    words:[[71,'Two dogs.','Dos perros.'],[78,'A paw!','¡Una patita!'],[89,'Wag, wag.','¡Mira la cola!']],
    songs:[[74,'bruno',0],[84,'bruno',1]],wait:82,
  },
  water:{
    action:'Tap the water and watch the circles fade. Wait for stillness before touching again.',
    off:'Sit together beside a shallow tray of water. Stay within reach and supervise continuously. Touch the water once, watch the reflection return and empty the tray at the end.',
    words:[[71,'Water.','Agua.'],[78,'Little circles.','Circulitos.'],[89,'Still again.','Otra vez quieta.']],
    songs:[[74,'mimo',0],[84,'mimo',1]],wait:82,
  },
  ball:{
    action:'Watch one bounce. Tap to send the ball back. Try rolling a soft ball to each other after the screen goes quiet.',
    off:'Sit facing each other. Slowly roll a large soft ball. Wait for a return, a stop or a change of direction. The puppet game is a playful interpretation.',
    words:[[71,'A ball.','Una pelota.'],[78,'Bounce!','¡Rebota!'],[89,'Back again.','Vuelve.']],
    songs:[[74,'pip',0],[84,'pip',1]],wait:82,
  }
}
export function littlePlayer({renderer,lula,naut,choir,show,camera,credits,recordings}){
  const canvas=renderer.domElement, playShadow=shadowPlay(lula)
  const get=id=>document.getElementById(id)
  const panel=get('little-menu'), selector=get('little-story'), audio=get('little-sound')
  const params=new URLSearchParams(location.search)
  if(Object.hasOwn(stories,params.get('story')))selector.value=params.get('story')
  if(['en','es','songs','silent'].includes(params.get('lang')))audio.value=params.get('lang')
  const trip=get('little-trip')
  if(params.has('short'))trip.checked=false
  const synth=window.speechSynthesis
  let time=0,mode,story,end,back,voice,utterance,prior,hold,touch,paused=true,finished=false
  let target=null,holdAt,wordList,action=null,muted=false,ready=false,dirty=true
  let direction=0
  const player=new Audio()
  const controls=get('little-credits')
  controls.innerHTML=credits
  for(const link of document.querySelectorAll('footer a'))controls.append(' · ',link.cloneNode(true))
  function details(){
    mode=selector.value;story=stories[mode]
    get('little-menu').querySelector('h1').textContent=selector.selectedOptions[0].text
    get('little-action').textContent=story.action
    get('little-off').textContent=story.off
    voice=localVoices(audio.value==='es'?'es-MX':'en-US')[0]
    get('little-note').textContent=(trip.checked?(mode==='shadow'?'2 min 46 sec':'2 min 18 sec'):(mode==='shadow'?'64 sec':'36 sec'))+' · '+
      (['songs','silent'].includes(audio.value)?audio.selectedOptions[0].text:voice?voice.name:'No local voice. Use a live reader.')
  }
  for(const input of [selector,audio,trip])input.onchange=details
  synth?.addEventListener?.('voiceschanged',()=>{if(panel.open)details()})
  function hush(){
    if(utterance){utterance=null;synth.cancel()}
    player.pause();naut.hush();choir.stop()
  }
  const finger={x:.5,y:.5}
  const input=missionMidi(get('little-devices'),e=>{
    if(panel.open||finished||turn.accept(e)||time<70||time>=back)return
    if(e.kind==='conduct'){
      if(e.restart||time>=96)return
      if(mode==='shadow'){
        target={x:target?.x??.5,y:.78-.56*e.velocity/127,expression:e.velocity/127}
        dirty=true
      }else if(mode==='water')ripple(.5,.54)
      else playAt({x:e.velocity>80 ? .7 : .3,y:.5})
      return
    }
    const p=target||{x:.5,y:.5}
    if(e.kind==='axis'){
      if(e.origin==='Touch')finger[e.axis]=e.value
      if(mode==='shadow'&&time>=96&&e.axis==='x'){
        time=97+e.value*26;paused=true;hush();dirty=true
      }
      if(mode==='shadow'&&time<96){target={...p,[e.axis]:e.value};dirty=true}
      return
    }
    if(time>=96){
      if(e.kind==='side'){time=minmax(time+(e.side?3:-3),97,123);dirty=true}
      if(paused)toggle()
      return
    }
    if(e.kind==='hit'||e.kind==='side'){
      if(e.origin==='Touch')playAt({...finger})
      else if(e.kind==='hit')playAt({x:.5,y:.5})
      else playAt({x:e.side ? .78 : .22,y:e.height??(e.side ? .3 : .7),expression:e.expression})
    }
  })
  const turn=listeningTurn(input,()=>{if(paused&&!panel.open)toggle()})
  let listenAt=Infinity
  function playAt(p){
    if(mode==='water')ripple(.39+p.x*.22,.48+p.y*.12)
    if(mode==='dogs')action={left:p.x<.5,age:0}
    if(mode==='ball'&&(!action||action.age>=4.7)){
      direction=action?1-direction:Number(time>76.5)
      action={age:0}
    }
    if(mode==='shadow')target=p
    if(paused)toggle()
    dirty=true
  }
  function menu(){
    turn.stop()
    clearTimeout(hold);touch=null;hush();paused=true
    canvas.style.opacity='1'
    if(!panel.open)panel.showModal()
    panel.scrollTop=0
    details()
  }
  panel.oncancel=e=>e.preventDefault()
  function start(){
    if(!ready)return
    details();hush();panel.close()
    muted=audio.value==='silent'
    back=mode==='shadow'?124:96
    end=trip.checked?back+42:back
    time=trip.checked?0:60
    action=target=null;direction=0
    holdAt=get('little-wait').checked?story.wait:Infinity
    listenAt=turn.enable(muted?'':get('little-game').value)?story.wait:Infinity
    prior=null;paused=finished=false;dirty=true
    wordList=[[.5,'Listen.','Escucha.'],[12,'Up we go.','Subimos.'],[35,'All aboard.','Ya estamos.'],[61,docent.greeting,docent.spanish],[65,'',''],...story.words,
      [back+.6,'Bye-bye!','¡Adiós!'],[back+14,'Come on, Bruno.','Vamos, Bruno.'],[back+32,'Together.','Juntos.']]
    naut.enable(!muted&&trip.checked)
    choir.configure(!muted,false,[[5,'pip',0],[17,'bruno',1],[28,'mimo',0],[38,'crew',1],[51,'crew',0],...story.songs,[back+7,'pip',0],[back+19,'bruno',1],[back+35,'crew',1]])
    // Unlock recorded audio within the adult's start gesture on mobile.
    if(!muted&&audio.value!=='songs'){
      player.src=recordings.chichen
      player.load()
    }
  }
  function word([at,en,es]){
    if(muted||audio.value==='songs')return
    if(at===65){if(!utterance)player.play().catch(()=>{});return}
    if(!voice||!window.SpeechSynthesisUtterance||utterance)return
    const line=utterance=new SpeechSynthesisUtterance(audio.value==='es'?es:en)
    line.lang=voice.lang;line.voice=voice;line.rate=.84
    line.onend=line.onerror=()=>{if(utterance===line)utterance=null}
    synth.speak(line)
  }
  const overlay=document.createElement('div')
  overlay.style.cssText='position:fixed;inset:0;pointer-events:none;overflow:hidden'
  document.body.append(overlay)
  function ripple(x,y){
    const ring=document.createElement('div')
    ring.style.cssText='position:absolute;left:'+x*100+'%;top:'+y*100+'%;width:24vmin;height:12vmin;border:3px solid #e0fff2;border-radius:50%;box-shadow:0 0 8px #abdedd'
    overlay.appendChild(ring)
    ring.animate([{transform:'translate(-50%,-50%) scale(.1)',opacity:1},{transform:'translate(-50%,-50%) scale(1.6)',opacity:0}],{duration:2400,easing:'ease-out'}).onfinish=()=>ring.remove()
  }
  function paint(){
    const s=trip.checked?time:Math.min(time,back-.01)
    const cuts=trip.checked?[26,44,60,70,back,back+25]:[70]
    if(mode==='shadow')cuts.push(96)
    canvas.style.opacity=String(minmax(Math.min(...cuts.map(t=>Math.abs(s-t)))/.62))
    if(time===end)canvas.style.opacity='1'
    if(s<26)show(map(s,0,26,0,16.6))
    else if(s<44)show(map(s,26,35,20.56,21.63))
    else if(s<60)show(map(s,44,60,26.7,39.4))
    else if(s<70)show(map(s,60,70,69,71.4))
    else if(s>=back)show(s<back+25?map(s,back,back+25,250,266.6):map(s,back+25,end,272.9,284))
    else if(s<96 && mode==='shadow')playShadow(renderer,s-70,target)
    else if(mode==='shadow')show(map(s,96,124,206,238.8))
    else if(mode==='water')show(107)
    else if(mode==='dogs'){
      const a=action?.age
      show(action?map(a,0,4,action.left?129:126.2,action.left?133:129.8):map(s,70,94,126,133.8))
    }else {
      const u=action?minmax(action.age/4.7):minmax((s-73)/7)
      show(147+1.55*(direction?1-u:u))
    }
  }
  function toggle(){
    if(panel.open)return
    if(finished){start();return}
    paused=!paused
    if(paused)hush()
    prior=null;dirty=true
  }
  function point(e){return {x:minmax(e.clientX/innerWidth),y:minmax(e.clientY/innerHeight)}}
  canvas.onpointerdown=e=>{
    if(panel.open||!e.isPrimary)return
    canvas.setPointerCapture(e.pointerId)
    touch={...point(e),moved:false}
    hold=setTimeout(menu,1100)
  }
  canvas.onpointermove=e=>{
    if(!touch||!e.isPrimary||turn.active)return
    const p=point(e)
    if(Math.hypot(p.x-touch.x,p.y-touch.y)<.018&&!touch.moved)return
    touch.moved=true;clearTimeout(hold)
    if(mode==='shadow'&&time>=70&&time<back)input.move(p.x,p.y)
  }
  canvas.onpointerup=e=>{
    if(!touch||!e.isPrimary)return
    clearTimeout(hold)
    const p=point(e), moved=touch.moved
    touch=null
    if(moved)return
    if(!finished && time>=70 && time<96){
      if(!turn.active)input.move(p.x,p.y)
      input.tap(p.x>=.5)
      return
    }
    if(time<26 && !muted && !paused && naut.answer(e,camera))return
    toggle()
  }
  canvas.onpointercancel=()=>{touch=null;clearTimeout(hold)}
  canvas.onwheel=e=>e.preventDefault()
  addEventListener('keydown',e=>{
    if(panel.open||e.repeat)return
    if(e.code==='Escape')menu()
    if(e.code==='Space'){e.preventDefault();if(turn.active)turn.leave();else toggle()}
  })
  document.addEventListener('visibilitychange',()=>{if(document.hidden){turn.stop();paused=true;hush();prior=null}})
  addEventListener('resize',()=>{dirty=true})
  function tick(now){
    if(panel.open||!ready||document.hidden)return
    const dt=prior===null?0:Math.min((now-prior)/1000,.3)
    prior=now
    if(!paused){
      const before=time
      time=Math.min(holdAt,end,time+dt)
      if(action)action.age+=dt
      if(mode==='water'&&before<75&&time>=75)ripple(.5,.54)
      const cue=wordList.find(([at])=>before<at&&time>=at)
      if(cue)word(cue)
      const hit=[2.35,21,47,back+4,back+39.55].findIndex(at=>before<at&&time>=at)
      if(hit>=0&&!muted&&trip.checked&&!utterance)naut.call(calls[[0,1,2,0,3][hit]])
      naut.frame(time,true,muted||!trip.checked,false)
      choir.frame(time,!muted,!!utterance||!player.paused||!!naut.active)
      if(time>=listenAt){
        listenAt=Infinity
        hush()
        if(turn.start(get('little-wait').checked)){paused=true;holdAt=Infinity}
      }
      if(time>=holdAt){paused=true;holdAt=Infinity}
      if(time>=end){finished=paused=true;hush()}
      dirty=true
    }
    if(dirty){paint();dirty=false}
  }
  get('little-start').onclick=start
  menu()
  return {tick,ready(){ready=true;get('little-start').disabled=false;get('little-start').textContent='Begin together'},
    sample(s){turn.stop();time=s;hush();paused=true;paint()},
    get state(){return {time,paused,finished,mode,end,back,target,action,listening:turn.active,choosing:turn.waiting}}}
}
