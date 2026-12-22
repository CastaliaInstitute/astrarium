// Each prompt is followed by a response students can compare with their own.
export const fieldNotes={
  approach:[
    ['This island is fictional. Could all these animals have lived together?',
     'The park mixes places and times. Compare fossil locations and rock ages to test that idea.'],
    ['What could survive after an animal walks across a muddy shore?',
     'A buried footprint can become a trace fossil. It records an action. A bone records part of a body.']
  ],
  canopy:[['Look at the long necks. Which leaves might be within reach?',
    'Long front legs raised the shoulders of Brachiosaurus. Open Science to explore its reach in the Field Lab.']],
  plains:[['Choose one animal. Which feature could a fossil bone help you check?',
    'Compare the shape of a leg or skull. The colors in this park are artistic choices.']],
  ridge:[['How could you tell whether two animals moved in the same direction?',
    'Compare the directions of their trackways. Parallel tracks alone cannot prove they traveled together.']],
  bluff:[['What can a rock layer tell us about a fossil found inside it?',
    'The layer helps estimate when the animal lived. A single find cannot tell us how long its entire group survived.']],
  river:[['Would a skeleton found in river sediment prove the animal could swim?',
    'Water can carry bones. Scientists also look at limb shape and the surrounding rock.']],
  lagoon:[['Look for flippers. Were all these swimmers dinosaurs?',
    'Plesiosaurs and mosasaurs belonged to other groups of marine reptiles. Living at the same time does not make animals close relatives.']],
  volcano:[['Can you spot as many animals from up here? What changed?',
    'Distance and trees can hide animals. A low count might tell you more about your view than the size of a population.']],
  gate:[
    ['Think back to one animal. What did you see, and what did you infer?',
     'A long neck is a feature. Using it to reach high leaves is an inference about behavior.'],
    ['Where could you check a fossil find from this tour?',
     'Open Science and select a nearby animal. Look for a real collection name and location beside the park zone.'],
    ['What evidence would help you test one claim from the flight?',
     'At the gate, share a claim, the evidence behind it and one thing you still want to find out.']
  ]
};

export function noteAt(chapters,index,time,duration){
  const chapter=chapters[index];
  const pairs=fieldNotes[chapter.id??'approach'];
  if(!pairs)return null;
  const length=(chapters[index+1]?.start??duration)-chapter.start;
  const phase=Math.min(2*pairs.length-1,Math.floor((time-chapter.start)/length*2*pairs.length));
  return {title:chapter.name,action:phase%2?'Compare':'Observe',text:pairs[Math.floor(phase/2)][phase%2]};
}
