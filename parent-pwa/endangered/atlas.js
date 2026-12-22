// Coordinates are generalized habitat examples in degrees east and north.
const species = [
  ['Tiger','Panthera tigris','EN',79,22,'Central India','A tiger’s stripes help it disappear among tall grasses and patches of shade. Each tiger has its own pattern.','Roads can split a forest in two. Wildlife crossings give tigers a safer way to find mates.','tiger'],
  ['Sumatran orangutan','Pongo abelii','CR',97,4,'Sumatra, Indonesia','High in the rainforest, an orangutan bends leafy branches together to make a bed for the night.','Clearing trees for farms leaves gaps in the canopy. Keeping forests connected lets orangutans travel between fruit trees.','orangutan/sumatran-orangutan'],
  ['Whale shark','Rhincodon typus','EN',113,-22,'Ningaloo Reef, Australia','The biggest fish in the sea eats some of its smallest creatures. It strains tiny animals from the water.','These sharks often feed near the surface. Slower boats can help prevent collisions.','shark/whale-shark'],
  ['Hector’s dolphin','Cephalorhynchus hectori','EN',172,-44,'South Island, New Zealand','Look for a round fin like a little mouse ear. These small dolphins swim in shallow coastal waters.','Dolphins need air. Keeping fishing nets out of their habitat helps them reach the surface safely.','dolphin-and-porpoise/hectors-dolphin'],
  ['Vaquita','Phocoena sinus','CR',-114,31,'Upper Gulf of California, Mexico','Dark rings surround the eyes of this tiny porpoise. Its entire wild population lives in one small part of the gulf.','Gillnets can trap vaquitas underwater. Fishers can use gear designed to catch shrimp without these nets.','dolphin-and-porpoise/vaquita'],
  ['Black-footed ferret','Mustela nigripes','EN',-102,44,'Great Plains, United States','A prairie dog town gives a ferret both food and shelter. By day the ferret sleeps in a borrowed burrow.','Disease can wipe out whole prairie dog towns. Vaccination helps protect ferrets from plague.','black-footed-ferret'],
  ['Hawksbill turtle','Eretmochelys imbricata','CR',-69,15,'Caribbean Sea','A narrow, curved beak helps this sea turtle pluck sponges from tight spaces on coral reefs.','People hunt hawksbills for their patterned shells. Leaving real tortoiseshell souvenirs on the shelf reduces demand.','sea-turtle/hawksbill-turtle'],
  ['Amazon river dolphin','Inia geoffrensis','EN',-60,-3,'Amazon Basin, Brazil','When rivers rise, these dolphins swim among flooded trees. A flexible neck helps them turn to find fish.','Dams can separate groups of dolphins. Keeping rivers connected gives them room to move.','dolphin-and-porpoise/amazon-river-dolphin'],
  ['African forest elephant','Loxodonta cyclotis','CR',15,1,'Congo Basin, Central Africa','After an elephant eats fruit, seeds travel in its belly. They can sprout far from the parent tree.','Poachers seek ivory from elephant tusks. Protecting elephants also helps the forest spread its seeds.','elephant/african-elephant/african-forest-elephant'],
  ['Black rhino','Diceros bicornis','CR',17,-20,'Namibia','A pointed upper lip works like a small finger. It grips leaves and twigs on thorny bushes.','Illegal hunting for horn threatens rhinos. Community rangers watch over them and track how families grow.','rhino/black-rhino'],
  ['Red panda','Ailurus fulgens','EN',99,28,'Southwest China','A red panda wraps its bushy tail around its body like a scarf on cold mountain nights.','When forests shrink, bamboo patches become isolated. Restoring trees between patches helps pandas reach food.','red-panda']
]
const get = id => document.getElementById(id)
const filter = get('filter')
let visible, current
function select(index) {
  current = (index + visible.length) % visible.length
  const [name, latin, status, lon, lat, place, story, action, slug] = visible[current]
  const label = status === 'EN' ? 'Endangered' : 'Critically endangered'
  get('count').textContent = (current + 1) + ' of ' + visible.length
  for (const group of [get('map'), get('list')]) {
    Array.from(group.children).forEach((button, i) => button.setAttribute('aria-pressed', i === current))
  }
  const viewport = get('viewport')
  viewport.scrollLeft = get('map').children[current].offsetLeft - viewport.clientWidth / 2
  document.body.dataset.species = species.indexOf(visible[current])
  get('profile').innerHTML = `
    <small style="color:${tone(status)}">${status} · ${label}</small>
    <h2>${name}</h2><i>${latin}</i>
    <h3>${place}</h3><p>${story}</p>
    <h3>What helps</h3><p>${action}</p>
    <a href="https://www.worldwildlife.org/species/${slug}/" target="_blank" rel="noopener">WWF species profile ↗</a>`
}
function tone(status) {
  return status === 'EN' ? '#ffd18b' : '#ff9986'
}
function populate() {
  visible = species.filter(row => !filter.value || row[2] === filter.value)
  get('map').replaceChildren()
  get('list').replaceChildren()
  visible.forEach(([name, , status, lon, lat], index) => {
    const number = String(species.indexOf(visible[index]) + 1).padStart(2,'0')
    const pin = document.createElement('button')
    pin.style.setProperty('--tone', tone(status))
    pin.onclick = () => select(index)
    pin.title = name
    pin.setAttribute('aria-label', name)
    pin.textContent = number
    pin.style.left = (180 + lon) / 3.6 + '%'
    pin.style.top = (85 - lat) / 1.5 + '%'
    get('map').append(pin)
    const entry = document.createElement('button')
    entry.style.setProperty('--tone', tone(status))
    entry.onclick = () => {
      select(index)
      if (matchMedia("(max-width:980px)").matches) get("viewport").scrollIntoView()
    }
    entry.innerHTML = `<b>${number}</b> ${name}`
    get('list').append(entry)
  })
  select(0)
}
filter.onchange = populate
get('prev').onclick = () => select(current - 1)
get('next').onclick = () => select(current + 1)
populate()
