export const scenes = [
  { distance: 80, shore: -1, name: 'Enzyme Cove',
    description: 'The pancreas makes enzymes that help digest starch, fats, and proteins in the small intestine.' },
  { distance: 161, shore: 1, name: 'Bicarbonate Locks',
    description: 'Pancreatic ducts add bicarbonate to help neutralize stomach acid in the duodenum.' },
  { distance: 232, shore: -1, name: 'Beta-cell Islet', hormone: 'Insulin',
    description: 'After a meal, beta cells release insulin into the blood, helping lower blood glucose.' },
  { distance: 257, shore: 1, name: 'Alpha-cell Islet', hormone: 'Glucagon',
    description: 'Between meals, alpha cells release glucagon into the blood, signaling the liver to release glucose.' }
];

export function sceneAlongRide(distance) {
  return scenes.find(scene => distance >= scene.distance - 19 && distance < scene.distance + 6);
}
