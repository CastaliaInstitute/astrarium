// Preserve the source snapshot and attribution alongside the navigation fields.
// The complete PBDB occurrence records remain in the public collection file.
import {readFileSync,writeFileSync} from 'node:fs'
const source=new URL('../parent-pwa/dinosaurs/collections.json',import.meta.url)
const {collections,...metadata}=JSON.parse(readFileSync(source,'utf8'))
const rows=collections.map(({id,lat,lon,name,country,earlyInterval,occurrences})=>{
  const taxa=[...new Set(occurrences.map(o=>o.taxon))]
  const dinosaur=occurrences.some(o=>o.group==='dinosaur')
  return {id,lat,lon,name,country,earlyInterval,taxa,dinosaur}
})
writeFileSync(process.argv[2],JSON.stringify({...metadata,navigation:rows}))
