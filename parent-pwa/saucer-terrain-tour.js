// Original Nautilus flyovers at the locations shown in OpenSkyFlight's terrain demo.
export const terrainTour = [
  { id: 'chamonix', name: 'Chamonix · French Alps', latitude: 45.9353, longitude: 6.9136,
    altitude: 3000, heading: 235, throttle: 49, time: '2026-09-16T09:40', yaw: .19 },
  { id: 'yosemite', name: 'Yosemite Valley · California', latitude: 37.7390, longitude: -119.5628,
    altitude: 2250, heading: 255, throttle: 47, time: '2026-09-16T18:10', yaw: -.22 },
  { id: 'grand-canyon', name: 'Grand Canyon · Arizona', latitude: 36.0954, longitude: -112.0297,
    altitude: 2270, heading: 274, throttle: 48, time: '2026-09-16T17:20', yaw: .17 },
  { id: 'everest', name: 'Mount Everest · Himalayas', latitude: 27.9570, longitude: 86.9125,
    altitude: 9450, heading: 302, throttle: 56, time: '2026-10-14T04:25', yaw: -.19 },
  ...[
    ['yucatan','Chan Hol · regional elevation',20.158,-87.5693,140,89,15],
    ['gliht','Tulum south · NASA G-LiHT 1 m',20.1588161,-87.5061728,48,0,24],
    ['tulum-coast','Tulum · Caribbean coast',20.214,-87.425,360,30,27],
    ['coba','Cobá · lakes',20.492,-87.737,260,55,20],
    ['itza','Chichén Itzá · El Castillo',20.676,-88.5686,240,0,14],
    ['celestun','Celestún · Gulf coast',20.86,-90.397,420,10,30]
  ].map(([id,name,latitude,longitude,altitude,heading,throttle])=>({
    id,name,latitude,longitude,altitude,heading,throttle,yucatan:true,time:'2026-09-16T16:30'
  })),
  { id: 'stratosphere', name: 'Stratosphere · 17 km', latitude: 45.835, longitude: 7.11,
    altitude: 17000, heading: 241, throttle: 60, time: '2026-09-16T10:30', yaw: .47 }
];
