const origin='http://127.0.0.1:8951'
const local=location.hostname==='127.0.0.1'
const button=document.getElementById('connectBoards')
const info=document.getElementById('boardStatus')
let popup=null,lastSeen=0
function state(boards){
  const labels=boards.map(row=>row.id+' · '+row.page)
  window.dispatchEvent(new CustomEvent('astrolabe-state',{detail:boards}))
  lastSeen=Date.now()
  button.textContent=labels.length+' online'
  info.textContent=labels.length?'Astrolabe '+labels.join(' · '):'Waiting for USB boards'
}
if(button&&!new URLSearchParams(location.search).has('projection')){
  if(local){
    const poll=async()=>{
      try{
        const r=await fetch('/api/crew-state',{method:'POST',body:'state',signal:AbortSignal.timeout(3500)})
        const {boards}=await r.json()
        state(boards)
      }catch{info.textContent='Start the local USB bridge';button.textContent='Check USB'}
    }
    button.onclick=poll
    poll()
    setInterval(poll,1600)
  }else{
    button.onclick=()=>{
      if(popup&&!popup.closed){popup.close();state([]);popup=null;button.textContent='Connect';info.textContent='Disconnected';return}
      popup=window.open(origin+'/astrolabe-link.html','_blank','popup,width=450,height=360')
      info.textContent=popup?'Allow sharing in the USB window':'Allow the local USB window to connect'
      if(popup){lastSeen=Date.now();button.textContent='Cancel'}
    }
    window.addEventListener('message',e=>{
      if(e.origin!==origin||!popup||e.source!==popup||popup.closed)return
      const msg=e.data
      if(msg?.kind==='ready')popup.postMessage('nautilus-link',origin)
      if(msg?.kind==='devices'&&Array.isArray(msg.boards)){
        state(msg.boards)
        button.textContent+=' · Disconnect'
      }
    })
    setInterval(()=>{
      if(!popup)return
      if(popup.closed){state([]);popup=null;info.textContent='USB disconnected';button.textContent='Connect'}
      else if(Date.now()-lastSeen>10000)info.textContent='Check the local USB window and bridge on port 8951.'
    },2000)
    window.addEventListener('pagehide',()=>popup?.close())
  }
}
