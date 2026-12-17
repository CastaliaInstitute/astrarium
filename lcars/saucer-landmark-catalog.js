import { latitude, longitude, cityLevel, uplift, seaDrop } from './models/landmarks/great-meteor.js';
// Geographic coordinates and target height in metres. The assets are display models,
// aligned to the simulated terrain rather than supplied as georeferenced surveys.
export const faeSites = [
  { id:'xibalba', name:'Xibalba · Beneath El Castillo (Fae)', dimension:'fae',
    latitude:20.682989, longitude:-88.568641, height:30, interior:true,
    aliases:['Xibalbá','Chichén Itzá','Chichen Itza','cenote','Popol Vuh','haunted house'],
    credit:'Castalia Institute · imagined journey', source:'./xibalba/art.html',
    visit:'./saucer-world.html?camera=reality&dimension=reality&landmark=xibalba', info:'Descend through the cenote beneath El Castillo into six haunted houses inspired by the Hero Twins of the K’iche’ Maya Popol Vuh.' },
  { id: 'atlantis', name: 'Insula Atlantis (Fae)', dimension: 'fae', latitude, longitude,
    aliases: ['Great Meteor', 'Great Meteor Seamount'], range: 85000,
    height: 162, viewHeight: cityLevel + 45, viewDistance: 810, islandDistance: 85000,
    credit: 'Castalia Institute · NOAA ETOPO 2022', source: 'https://doi.org/10.25921/fd45-gt74',
    info: `Around 9600 BCE, the ocean is about ${seaDrop} m lower. In Fae, Great Meteor Seamount rises another ${uplift} m to form Insula Atlantis around Castalia’s observatory. NOAA ETOPO 2022`, visit: './saucer-world.html?camera=follow&landmark=atlantis' },
  { id: 'isla-nublar', aliases: ['Saurian Island', 'Saurian Safari', 'Isla Nublar'], name: 'Saurian Safari · Isla Nublar (Fae)', dimension: 'fae', latitude: 9.8, longitude: -85.95,
    height: 250, viewHeight: 40, viewDistance: 1450, credit: 'Astrarium · fictional location',
    source: './dinosaurs/island.html', visit: './dinosaurs/island.html',
    info: 'Explore the dinosaur habitats of Saurian Island off the Pacific coast of Costa Rica. Fictional Earth coordinates' }
];
export const landmarks = [
  { id:'el-castillo', name:'Chichén Itzá · El Castillo', aliases:['Kukulkan','Chichen Itza','Kukulkán'],
    latitude:20.682989, longitude:-88.568641, height:30, viewDistance:90, model:'el-castillo.glb?v=plaza1',
    credit:'Castalia Institute · interpretive reconstruction based on Rissolo et al. (2025)',
    source:'https://doi.org/10.5194/isprs-archives-XLVIII-M-9-2025-1303-2025' },
  { id: 'taj-mahal', name: 'Taj Mahal', latitude: 27.17514, longitude: 78.04214, height: 73,
    viewDistance: 190, model: 'taj-mahal.glb', credit: 'Mint · CC0',
    source: 'https://mint.gg/free-3d-models/taj-mahal' },
  { id: 'eiffel-tower', name: 'Eiffel Tower', latitude: 48.85830, longitude: 2.29448, height: 330,
    model: 'eiffel-tower.glb', aerial: 'eiffel-tower-aerial.webp', viewDistance: 720,
    credit: 'Mint · CC0', source: 'https://mint.gg/free-3d-models/eiffel-tower' },
  { id: 'great-wall-mutianyu', name: 'Great Wall of China · Mutianyu', latitude: 40.43550, longitude: 116.56380,
    aerial: 'great-wall-mutianyu-aerial.webp', viewDistance: 750, viewHeight: 155,
    route: 'great-wall-mutianyu-route.json', credit: 'OpenStreetMap contributors · ODbL',
    source: 'https://www.openstreetmap.org/copyright' },
  { id: 'big-ben', name: 'Big Ben (Elizabeth Tower)', latitude: 51.50067, longitude: -.12457, height: 96.3,
    model: 'big-ben-clock-tower.glb', credit: 'Mint · CC0', source: 'https://mint.gg/free-3d-models/big-ben-clock-tower' },
  { id: 'great-pyramid', name: 'Great Pyramid of Giza', latitude: 29.97918, longitude: 31.13420, height: 138.5, viewDistance: 500, terrainColor: 0xb1a185,
    model: 'giza.glb', meshopt: true, credit: 'ianicolo, adapted by George Philippou · CC BY 4.0',
    source: 'https://github.com/GeorgePhilippou/inside-the-pyramids#credits' },
  { id: 'statue-of-liberty', name: 'Statue of Liberty', latitude: 40.68917, longitude: -74.04444, height: 92.99,
    model: 'liberty.glb', credit: 'Innerscene · CC0',
    source: 'https://www.innerscene.com/tools/library/3d-parts/statue-of-liberty-on-its-pedestal-c8a7318f' },
  ...faeSites
].map(landmark => ({ type: 'earth', ...landmark }));
