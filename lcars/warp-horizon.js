// Elapsed years after the chosen atlas epoch. A logarithmic control provides
// single-year precision near zero and progressively larger steps farther out.
export const maxYears=1000000
export const yearsAt=t=>Math.round(Math.expm1(Math.log1p(maxYears)*Math.max(0,Math.min(1,t))))
export const fractionAt=y=>Math.log1p(y)/Math.log1p(maxYears)
export function installHorizon(){
  const range=document.querySelector('#warpHorizon')
  const amount=document.querySelector('#warpYears')
  const date=document.querySelector('#warpDate')
  const base=document.querySelector('#coastYear')
  function render(){
    const y=Number(base.value)+Number(amount.value)
    date.textContent=(y<=0?1-y:y).toLocaleString('en-US')+(y<=0?' BCE':' CE')
    range.setAttribute('aria-valuetext',amount.value+' years ahead, '+date.textContent)
  }
  function setYears(n){
    amount.value=Math.max(0,Math.min(maxYears,Math.round(n||0)))
    range.value=fractionAt(+amount.value)*10000
    render()
    document.dispatchEvent(new CustomEvent('warp-time',{detail:+amount.value}))
  }
  range.oninput=()=>setYears(yearsAt(range.valueAsNumber/10000))
  // A native tick close to zero rounds back to the same whole year.
  // Keep logarithmic steps farther out and always advance near the origin.
  range.addEventListener('keydown',event=>{
    if(event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey)return
    const direction=event.key==='ArrowRight'?1:event.key==='ArrowLeft'?-1:0
    if(!direction)return
    event.preventDefault()
    const current=Number(amount.value)
    const next=yearsAt((range.valueAsNumber+direction)/10000)
    setYears(direction*(next-current)>0?next:current+direction)
  })
  amount.onchange=()=>setYears(amount.valueAsNumber)
  document.querySelector('#warpReset').onclick=()=>setYears(0)
  document.addEventListener('warp-scrub',e=>setYears(yearsAt(e.detail)))
  document.addEventListener('atlas-epoch',render)
  setYears(0)
}
