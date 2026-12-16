import {earliest,present,yearLabel,seaLevelDrop,levelLabel} from './coast-time.js'

// Earth’s timeline is independent of the ship's "Reality View" camera.
export function meteorDimension(onChange) {
  const control=document.querySelector('#meteorDimension')
  const buttons=[...control.querySelectorAll('button[value]')]
  const params=new URLSearchParams(location.search)
  const requested=params.get('dimension')
  const atlantis=params.get('site')==='atlantis'||params.get('landmark')==='atlantis'
  let mode=buttons.some(b=>b.value===requested) ? requested : atlantis ? 'fae' : 'reality'
  const slider=control.querySelector('#coastYear'), play=control.querySelector('#coastPlay')
  const label=control.querySelector('#coastDate'), level=control.querySelector('#coastLevel')
  let year=mode==='reality'?present:earliest
  const initial=params.get('year')
  if(slider && initial && Number.isInteger(Number(initial)) && mode!=='fae'){
    year=Math.max(earliest,Math.min(present,Number(initial)))
    mode='past'
  }
  let playing=false,frame,last,elapsed=0
  function reflect(){
    for(const button of buttons){
      const pressed=button.value===mode && (mode!=='past'||year===earliest)
      button.setAttribute('aria-pressed',String(pressed))
    }
    if(!slider)return
    slider.value=year
    document.dispatchEvent(new Event("atlas-epoch"))
    label.textContent=yearLabel(year)
    level.textContent=levelLabel(seaLevelDrop(year))
    slider.setAttribute('aria-valuetext',label.textContent+', sea level '+level.textContent)
    slider.style.setProperty('--elapsed',100*(year-earliest)/(present-earliest)+'%')
    play.textContent=playing?'Ⅱ Pause':'▶ Play'
  }
  function save(){
    const url=new URL(location.href)
    url.searchParams.set('dimension',mode)
    if(mode==='past')url.searchParams.set('year',year)
    else url.searchParams.delete('year')
    history.replaceState(history.state,'',url)
  }
  function pause(){
    playing=false
    cancelAnimationFrame(frame)
    reflect()
    save()
  }
  function seek(next,at){
    if(next===mode && year===at)return
    mode=next
    year=at
    reflect()
    onChange()
  }
  function select(next){
    seek(next,next==='reality'?present:earliest)
    pause()
  }
  for(const button of buttons) button.onclick=()=>select(button.value)
  if(slider){
    slider.min=earliest
    slider.max=present
    slider.oninput=()=>{
      playing=false
      cancelAnimationFrame(frame)
      seek('past',slider.valueAsNumber)
      reflect()
    }
    slider.onchange=save
    slider.onkeydown=event=>event.stopPropagation()
    function tick(now){
      if(!playing)return
      if(control.hidden){pause();return}
      if(!control.hasAttribute('aria-busy')&&!document.hidden){
        elapsed+=Math.min(200,now-last)
        const next=Math.min(present,earliest+Math.round((present-earliest)*elapsed/30000))
        seek('past',next)
      }
      last=now
      if(year===present)pause()
      else frame=requestAnimationFrame(tick)
    }
    play.onclick=()=>{
      if(playing){pause();return}
      if(year===present||mode==='fae')seek('past',earliest)
      playing=true
      elapsed=(year-earliest)/(present-earliest)*30000
      last=performance.now()
      reflect()
      frame=requestAnimationFrame(tick)
    }
  }
  reflect()
  return {control,select,get mode(){return mode},get fae(){return mode==='fae'},
    get year(){return year},get drop(){return seaLevelDrop(year)}}
}
