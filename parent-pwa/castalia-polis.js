// An invented civic experiment informed by Republic II–IV and VII.
// Annual grain output is measured in person-years of food. No private rents
// accrue to stewards. Empty granary space and surplus food are public goods.
export const districts=[
  ['Garden quay','Growers cultivate common plots. Every household receives a ration before grain is traded.'],
  ['Agora','Artisans exchange surplus grain for tools. Work is chosen through apprenticeships and can change each spring.'],
  ['Academy','All children study together. Adults may retrain, and teaching time reduces the labour available at harvest.'],
  ['Water court','Public crews repair cisterns and canals. Reliable water protects yields in a dry year.'],
  ['Council','Stewards rotate each year, disclose their accounts and cannot profit from office. Residents vote on allocations.'],
  ['Castalia','Observers keep the calendar, compare harvests and publish the city accounts.']
]
export function accounts({school,works,reserve,drought},years){
  const people=12000
  const growers=100-school-works-20 // 15% crafts and 5% rotating administration
  const education=1+.32*(1-Math.exp(-school/14))
  const irrigation=.65+.48*(1-Math.exp(-works/12))
  const grain=Math.round(people*growers/100*1.6*education*irrigation*(drought?.72:1))
  const capacity=people*reserve/100, initial=people*.15
  const balance=grain-people
  // Annual store recurrence S[n+1] = clamp(.96 S[n] + balance,0,capacity).
  // With a fixed charter the sequence is monotone after the first season.
  const stockAt=n=>{
    if(!n)return initial
    const decay=.96**n
    return Math.max(0,Math.min(capacity,decay*initial+balance*(1-decay)/.04))
  }
  const year=Math.max(1,Math.floor(years))
  const available=.96*stockAt(year-1)+grain
  const stock=stockAt(year)
  return {people,growers,grain,stock:Math.round(stock),ration:Math.min(100,100*available/people),
    trade:Math.round(Math.max(0,available-people-stock)),stewards:(year-1)%6}
}

export function installCouncil(visit){
  const panel=document.querySelector('#polis')
  const controls=panel.querySelectorAll('input')
  function update(){
    const policy=Object.fromEntries([...controls].map(c=>[c.name,c.type==='checkbox'?c.checked:c.valueAsNumber]))
    for(const c of controls)if(c.nextElementSibling)c.nextElementSibling.textContent=c.value+'%'
    const years=Number(document.querySelector('#warpYears').value)
    const result=accounts(policy,years)
    panel.querySelector('#polisReport').textContent=
      'Season '+Math.max(1,years).toLocaleString()+' · '+districts[result.stewards][0]+' stewards\n'+
      result.growers+'% growers · 15% artisans · 5% stewards\n'+
      result.grain.toLocaleString()+' rations harvested · '+result.ration.toFixed(1)+'% of needs met\n'+
      result.stock.toLocaleString()+' stored · '+result.trade.toLocaleString()+' for exchange'
  }
  panel.oninput=update
  panel.querySelector('form').onreset=()=>queueMicrotask(update)
  panel.querySelector('form').onsubmit=e=>e.preventDefault()
  document.addEventListener('warp-time',update)
  panel.querySelector('button[data-close]').onclick=()=>panel.close()
  const list=panel.querySelector('#polisPlaces')
  districts.forEach(([name,info],i)=>{
    const button=document.createElement('button')
    button.type='button'
    button.textContent=name+' ↗'
    button.onclick=()=>{panel.close();visit(i)}
    const note=document.createElement('p')
    note.textContent=info
    list.append(button,note)
  })
  update()
}
