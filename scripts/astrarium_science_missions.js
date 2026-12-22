const groups = [
  {
    name: 'Physics, space, and chemistry',
    topics: [
      ['Astrophysics', 'Stars have stories', 'Light from a star gives us clues about what it is made of.', 'Look out the viewport and find two stars. Which looks brighter? What else might change how bright a star looks from here?'],
      ['Electromagnetism', 'A magnet pulls', 'Electricity and magnetism are linked. A moving electric charge can help make a magnetic field.', 'Hold a large magnet near a steel spoon. Can you make the spoon wiggle?'],
      ['General Relativity', 'Space and time bend', 'The Sun changes the shape of space and time nearby. Earth follows a path through that curved spacetime.', 'Look toward Earth from the bridge. Trace a loop around it with your finger to show a path an orbiting spacecraft might follow.'],
      ['Newtonian Physics', 'Give it a push', 'A push can make something speed up, slow down, or turn.', 'In manual flight, press W briefly and watch the speed readout. Release W and compare what happens next.'],
      ['Nuclear Physics', 'Inside an atom', 'An atom has a tiny center called a nucleus. Some nuclei can join together, releasing energy in stars like our Sun.', 'Look for the Sun from the bridge. The light reaching us began with energy released inside the Sun.'],
      ['Optical Physics', 'Light can bounce', 'A mirror sends light back toward us. That is how we see a reflection.', 'Find the bright side and dark side of Earth in the viewport. Where would you place the Sun to light that side?'],
      ['Organic Chemistry', 'Carbon makes connections', 'Carbon atoms can connect in chains and rings. Living things are full of molecules built with carbon.', 'Use your arms to make a line, then a circle. Carbon can help build both shapes.'],
      ['Quantum Entanglement', 'A pair shares a state', 'Some tiny objects can share a quantum state. Measurements of the pair can show linked results, even far apart.', 'Hold your hands close, then far apart. Imagine checking one half of a pair here and the other half far away.'],
      ['Quantum Information', 'A quantum clue', 'A qubit can hold quantum information. When we measure it in a particular way, we get one of two answers.', 'Hold up one hand for zero and the other for one. Pick a hand each time I say “measure.”'],
      ['Quantum Physics', 'Tiny things have chances', 'Quantum physics helps us guess how often different results will show up when we measure tiny things.', 'Hide a big soft ball behind your back. Guess which side it will come out on, then look.'],
      ['Rocket Science', 'Push down to go up', 'A rocket sends hot gas one way. The gas pushes the rocket the other way.', 'During launch, watch the exterior view. Point one way for the exhaust and the other way for the rocket.'],
      ['Statistical Physics', 'Many wiggles make warmth', 'In a warmer gas, the particles move faster on average.', 'Wiggle your fingers slowly, then quickly. Imagine a whole room full of those little wiggles.'],
    ],
  },
  {
    name: 'Biology, health, and climate',
    topics: [
      ['Climate Change', 'Earth is warming', 'Burning fuels like coal and oil adds gases to the air that make it harder for Earth to lose heat.', 'Open the Earth camera from the bridge. Find clouds, land, and ocean. One view shows weather and geography. Imagine collecting views over many years.'],
      ['Evolution', 'Families change over time', 'Living things inherit traits. Over many generations, some traits can become more common in a group.', 'Look at pictures of a puppy and its parents. What looks alike? What looks different?'],
      ['Germ Theory', 'Tiny things can make us sick', 'Some germs can cause illness. Washing with soap and water helps remove germs from our hands.', 'Pretend to wash your palms, the backs of your hands, and between your fingers.'],
      ['Pandemics', 'Illness can travel far', 'When a new disease spreads widely across countries or continents, we call it a pandemic.', 'Open the Earth camera and point to two places. Trace a route between them and imagine how travelers could connect communities.'],
    ],
  },
  {
    name: 'Computing, engineering, and math',
    topics: [
      ['Bayesian Probability', 'A clue changes our guess', 'A new clue can make a guess more likely or less likely.', 'Guess which way Earth is. Check the Earth camera, then use what you saw to revise your guess.'],
      ['Blockchain', 'Records link together', 'A blockchain keeps records in groups. Each new group carries a fingerprint of the group before it.', 'Lay out three big cards in a row. Point from the last card back to the one just before it.'],
      ['Neural Networks', 'Practice changes the answers', 'A neural network can learn patterns from examples. Training adjusts how its parts work together.', 'Show a few pictures of cats and dogs. Then try a new picture. What clues help you decide?'],
      ['Pythagorean Theorem', 'Three squares fit a corner', 'On a right triangle, the squares on the two short sides have the same total area as the square on the longest side.', 'Imagine a square grid in the viewport. Trace three squares across and four up, then point straight back to the start. That diagonal is five squares long.'],
      ['Quantum Computing', 'Quantum paths can combine', 'A quantum computer can arrange quantum states so some results become more likely and others less likely.', 'Move both hands up together. Then move one up while the other goes down. Watch how their motions combine.'],
      ['Robotics', 'A robot can sense and act', 'Some robots use sensors to notice what is nearby and motors to move.', 'Watch the automated flight. Pretend you are its controller and call out a rule, such as “if we reach this speed, ease off the thrust.”'],
    ],
  },
];

const panel = document.getElementById('science-missions');
const topicSelect = document.getElementById('science-mission-topic');
const phase = document.getElementById('science-mission-phase');
const cue = document.getElementById('science-mission-cue');
const previous = document.getElementById('science-mission-previous');
const next = document.getElementById('science-mission-next');
const topics = groups.flatMap(group => group.topics);
let step = 0;

for (const group of groups) {
  const options = document.createElement('optgroup');
  options.label = group.name;
  for (const [name] of group.topics) options.append(new Option(name));
  topicSelect.append(options);
}

function showBriefing() {
  const [name, title, explanation, activity] = topics[topicSelect.selectedIndex];
  const briefings = [
    ['Briefing', `${title}. Open ${name} for Babies and read together.`],
    ['Science briefing', explanation],
    ['Crew activity', activity],
  ];
  const [label, text] = briefings[step];
  phase.textContent = `${label} · ${step + 1} of ${briefings.length}`;
  cue.textContent = text;
  previous.disabled = step === 0;
  next.disabled = step === briefings.length - 1;
}

topicSelect.addEventListener('change', () => {
  step = 0;
  showBriefing();
});
previous.addEventListener('click', () => {
  step -= 1;
  showBriefing();
});
next.addEventListener('click', () => {
  step += 1;
  showBriefing();
});
panel.addEventListener('keydown', event => event.stopPropagation());
showBriefing();
