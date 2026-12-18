import {seaDrop} from './earth-coasts.js'

// Astronomical year numbering internally: 0 is 1 BCE, -9599 is 9600 BCE.
export const earliest=-9599
export const present=new Date().getFullYear()
export const yearLabel=year=>year===present?'Today':year<=0?(1-year)+' BCE':year+' CE'

// Approximate metres below today. Table 3A, Western Oregon University:
// https://people.wou.edu/~taylors/g322/coastlab.pdf#page=18
// BP uses 1950. Retain the atlas's rounded 55 m starting estimate.
const curve=[
  [earliest,seaDrop],
  ...[[11000,48.90],[10500,43.03],[10100,39.79],[9500,29.89],[9000,22.71],
    [8200,15.46],[7800,11.43],[7300,6.90],[6800,4.19],[5800,.60],[3000,.07]]
    .map(([bp,depth])=>[1950-bp,depth]),
  [present,0]
]
export function seaLevelDrop(year){
  if(year<=earliest)return seaDrop
  for(let i=1;i<curve.length;i++){
    const [end,b]=curve[i]
    if(year>end)continue
    const [start,a]=curve[i-1]
    return a+(b-a)*(year-start)/(end-start)
  }
  return 0
}
export function levelLabel(drop){
  return drop>0?'−'+(drop<1?drop.toFixed(2):drop.toFixed(1))+' m':'0 m'
}
