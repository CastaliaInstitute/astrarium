export const docks = [
  {
    distance: 80, shore: -1, kind: 'enzymes', name: 'Enzyme cove',
    rounds: [
      { subject: 'Starch', prompt: 'Starch just arrived. Which enzyme starts breaking it down?', choices: ['Lipase','Amylase','Proteases'], correct: 1,
        result: 'Amylase breaks starch into smaller sugars.' },
      { subject: 'Fat', prompt: 'Which enzyme helps break down fats?', choices: ['Lipase','Amylase','Proteases'], correct: 0,
        result: 'Lipase breaks fats into smaller components the intestine can absorb.' },
      { subject: 'Protein', prompt: 'Which enzymes cut proteins into smaller pieces?', choices: ['Lipase','Amylase','Proteases'], correct: 2,
        result: 'Proteases digest proteins. The pancreas sends several of them out as inactive precursors.' }
    ],
    film: 'Amylase breaks down starch. Lipase breaks down fat.'
  },
  {
    distance: 161, shore: 1, kind: 'buffer', name: 'Bicarbonate locks',
    rounds: [
      { prompt: 'Acidic contents from the stomach reach the duodenum. What do the pancreatic ducts add?', choices: ['More acid','Bicarbonate'], correct: 1,
        result: 'Bicarbonate neutralizes acid, helping protect the intestine and giving digestive enzymes a place to work.' }
    ],
    film: 'Bicarbonate neutralizes stomach acid in the duodenum.'
  },
  {
    distance: 246, shore: -1, kind: 'islets', name: 'Islet harbor',
    rounds: [
      { prompt: 'Blood glucose rises after a meal. Which hormone helps it come down?', choices: ['Glucagon','Insulin'], correct: 1,
        result: 'Beta cells release insulin into blood. Insulin helps cells take up glucose and encourages storage.' },
      { prompt: 'Blood glucose is falling between meals. Which hormone signals the liver to release glucose?', choices: ['Glucagon','Insulin'], correct: 0,
        result: 'Alpha cells release glucagon into blood. It signals the liver to release glucose.' }
    ],
    film: 'Pancreatic islets release insulin and glucagon into nearby blood vessels.'
  }
];
