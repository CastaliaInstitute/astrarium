// Geographic coordinates and target height in metres. The assets are display models,
// aligned to the simulated terrain rather than supplied as georeferenced surveys.
export const landmarks = [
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
    source: 'https://www.innerscene.com/tools/library/3d-parts/statue-of-liberty-on-its-pedestal-c8a7318f' }
].map(landmark => ({ type: 'earth', ...landmark }));
