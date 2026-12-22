// Explicit curatorial exceptions take precedence over name matching. Keep
// places of persecution and traumatic loss available for an adult-led visit.
const guided=new Set('31 775 1748 1586 1339 761 26 1548 916 34 1750 1306 1676 1259 1227 1008 1555 1680 1484 173'.split(' '))
const quiet=new Set('252 1542 1711 704 1759 1471 441 1504 1567 1593 1319 1091 1135 1736 1004 359 44 1158 332 1200 86 87 1022 232 579 853 1730 1103 1139'.split(' '))
const special={
  483:'steps',791:'dawn',64:'canopy',438:'ridge',1435:'stone',1689:'bridge',
  320:'fountain',274:'ridge',592:'dawn',395:'bells',78:'pages',1290:'meadow'
}
export const terrainMusic={chamonix:'chamonix',yosemite:'yosemite','grand-canyon':'grand-canyon',everest:'summit',
  yucatan:'cave',gliht:'canopy','tulum-coast':'tulum-coast',coba:'reeds',itza:'steps',celestun:'lagoon',stratosphere:'stratosphere'}
const rules=[
  [/yosemite/,'yosemite valley'],[/grand canyon/,'grand-canyon ridge'],[/everest|sagarmatha/,'summit ridge'],
  [/cathedral|abbey|church|chapel|basilica|convent/,'bells arches dawn pages'],
  [/monaster|sanctuary|sacred|pilgrimage|mosque|shrine|stupa|buddh|pagoda|temple/,'dawn stone stars arches pages'],
  [/cave|grotto|underground|karst|rock art|petroglyph/,'cave stone stars bells'],
  [/pyramid|acropolis|megalith|ancient|archaeolog|prehistor|ruins|earthworks/,'steps stone itza dawn pages path'],
  [/railway|railroad|canal|aqueduct|bridge|viaduct/,'bridge wheel path compass workshop'],
  [/industrial|\bmine[s]?\b|mining|factory|\bmill[s]?\b|ironworks|steelworks|dockyard|steel|transport/,'wheel loom bridge path'],
  [/garden|vineyard|terrace|agricultur|orchard|rural|pastoral/,'meadow garden fountain rain reeds'],
  [/palace|royal|residence|kremlin/,'court compass fountain bells plaza'],
  [/castle|fort|tower|citadel/,'chamonix ridge court itza bridge'],
  [/glacier|alps|mountain|mount |peak|volcan|dolomite|highland/,'ridge chamonix summit grand-canyon stars'],
  [/reef|island|marine|ocean|coast|seascape|archipelago|beach/,'sea harbour tulum-coast lagoon celestun'],
  [/lake|lagoon|delta|wetland|swamp|estuary|bird|mangrove/,'reeds lagoon valley rain harbour'],
  [/river|waterfall|falls|bay\b|fjord|valley/,'yosemite valley fountain sea celestun'],
  [/gorge|desert|canyon|cliff|rock|geolog|dune|plateau/,'grand-canyon ridge stone stars summit'],
  [/forest|woodland|jungle|rainforest|biosphere/,'canopy rain meadow gliht reeds'],
  [/fauna|wildlife|animal|reserve|safari|national park/,'meadow reeds rain canopy path'],
  [/observatory|astronom|sky|star\b/,'stratosphere stars compass'],
  [/village|settlement/,'garden path meadow loom valley'],
  [/town|city|cities|urban|village|port\b|settlement|centre|district/,'court plaza garden fountain bells compass harbour path'],
  [/monument|building|architect|wall|university|complex|works of/,'bridge arches stone pages loom compass']
]
export function siteId(site){
  return String(site.id??site.catalogId??'').replace(/^unesco-/,'')
}
export function visitMode(site){
  const id=siteId(site)
  if(guided.has(id)||/genocide|concentration camp|slave trade|extermination camp|nuclear test|forced labour/i.test(site.name))return 'guided'
  if(quiet.has(id)||/burial|memorial|cemetery|necropolis|mausoleum|funerary|\btombs?\b/i.test(site.name))return 'quiet'
  return 'play'
}
export function options(site){
  const id=siteId(site)
  const mode=visitMode(site)
  if(mode==='guided')return ['silence']
  if(mode==='quiet')return ['stone','stars','dawn','valley','harbour']
  if(special[id])return [special[id]]
  const text=[site.name,site.component].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
  const group=rules.find(([test])=>test.test(text))
  return (group?.[1]||(site.category==='Natural'?'canopy valley rain ridge meadow stars':'pages loom dawn path plaza compass arches fountain bridge')).split(' ')
}
