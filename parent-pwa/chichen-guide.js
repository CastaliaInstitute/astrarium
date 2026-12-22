import {mar as docent} from './destination-docents.mjs'
import * as T from './vendor/three.module.js'

// Each cue leaves a listening interval before the next question.
export const tour = [
  [0, '¡Vamos a bordo del Nautilus!', 'All aboard Nautilus!'],
  [25, 'Volamos hacia México.', 'We’re flying to Mexico.'],
  [
    41,
    'Abajo está la antigua pista de Chichén Itzá.',
    'Look ahead for the old runway at Chichén Itzá.',
  ],
  [
    69,
    docent.spanish.slice(0,-1) + ', su guía. ¡Bienvenidos a Yucatán!',
    docent.greeting.slice(0,-1) + ', your guide. Welcome to Yucatán!',
  ],
  [76, 'Escuchen el nombre del lugar.', 'Listen to the name of this place.'],
  [79, '', '', '', 'chichen'],
  [
    83,
    'Muchas familias de Yucatán hablan maya. Escuchen cómo se llama la lengua.',
    'Many families in Yucatán speak Maya. Listen to the name of the language.',
  ],
  [91, '', '', '', 'maaya'],
  [
    96,
    'Vamos a mirar desde aquí. ¿Ven el agua entre los árboles?',
    'Let’s look from here. Can you see the water between the trees?',
  ],
  [
    104,
    'Es el Cenote Sagrado. Los mayas traían ofrendas a este lugar.',
    'This is the Sacred Cenote. Maya people brought offerings here.',
  ],
  [
    111,
    '¿Qué colores ven en el agua?',
    'What colors can you see in the water?',
  ],
  [115, 'Vengan conmigo. El camino blanco nos lleva a la plaza.', 'Come with me. The white road leads to the plaza.'],
  [
    120,
    '¿Ven las piedras claras bajo nuestros pies?',
    'See the pale stones under our feet?',
  ],
  [
    126,
    'Aquí cuidan a perros rescatados. Algunos acompañan a los vigilantes.',
    'People here care for rescued dogs. Some walk with the guards.',
  ],
  [
    136,
    'Miren cómo se abre el camino. Ya llegamos a la plaza.',
    'See how the path opens up? We’ve reached the plaza.',
  ],
  [
    144,
    '¡El Gran Juego de Pelota! Miren los muros.',
    'Here’s the Great Ball Court. Look at those walls.',
  ],
  [
    150,
    'En una forma del juego, se golpeaba la pelota de hule con la cadera.',
    'In one version of the game, players hit a rubber ball with their hips.',
  ],
  [159, '¿A quién le toca ahora?', 'Whose turn is it now?'],
  [
    168,
    'Este es el Tzompantli, la Plataforma de los Cráneos.',
    'This is the Tzompantli, the Platform of Skulls.',
  ],
  [
    175,
    'Tallaron estos perfiles en piedra. ¿Cuál se repite?',
    'These shapes were carved in stone. Can you find two that match?',
  ],
  [182, 'Lula ya vio la escalera. ¿La ven ustedes?', 'Lula spotted the steps. Can you find them too?'],
  [
    188,
    'El templo de Kukulkán se llama también El Castillo.',
    'The Temple of Kukulkán is also called El Castillo.',
  ],
  [
    199,
    'Es el equinoccio de primavera. Miren un lado de la escalera.',
    'It’s the spring equinox. Watch the side of the stairs.',
  ],
  [205, 'El sol baja. La piedra no se mueve.', 'The sun moves lower. The stones stay still.'],
  [
    210,
    'Las terrazas dan sombra. Entre las sombras quedan triángulos de luz.',
    'The terraces cast shadows. Look for the triangles of light between them.',
  ],
  [
    222,
    '¿Pueden seguir la luz con un dedo?',
    'Can you follow the light with your finger?',
  ],
  [
    231,
    '¡Llega a la cabeza de piedra! Parece que baja una serpiente.',
    'It reaches the stone head! It looks like a serpent coming down.',
  ],
  [
    242,
    'Ya se pone el sol. Volvamos a la pista.',
    'The sun is setting. Let’s walk back to the airstrip.',
  ],
  [250, 'Gracias por caminar conmigo. ¡Hasta pronto!', 'Thank you for walking with me. ¡Hasta pronto!'],
  [257, '¿Oyen al Nautilus? Los está llamando.', 'Can you hear Nautilus calling you aboard?'],
  [264, '¡Adiós, Bruno! ¡Buen viaje, amigos!', 'Goodbye, Bruno! Safe travels, friends.'],
]

export function makeGuide({ node, cloth, ball, cord }) {
  const root = new T.Group(),
    body = node(root, 0, .56, 0),
    head = node(body, 0, .66, 0)
  root.name = docent.name
  const hair = 0x302022,
    skin = 0xb46b45,
    jade = 0x147b79,
    coral = 0xdb5d3d,
    white = 0xffefce
  const shadow = ball(
    root,
    new T.MeshBasicMaterial({
      color: 0x251b18,
      transparent: true,
      opacity: .32,
    }),
    0,
    .012,
    0,
    .31,
    .005,
    .21,
  )
  const arms = [], legs = []
  cloth(body, jade, 0, .264, 0, .258, .344, .174)
  cloth(body, white, 0, .444, 0, .234, .142, .175)
  cloth(body, coral, 0, .422, .012, .241, .064, .18)
  cloth(body, white, 0, .46, 0, .236, .07, .19)
  cloth(head, hair, 0, .079, -.06, .308, .329, .272)
  cloth(head, skin, 0, .032, .041, .285, .283, .254)
  for (const s of [-1, 1]) {
    cloth(head, skin, .274 * s, .03, 0, .054, .074, .052)
    cloth(head, hair, s * .135, .252, .084, .173, .094, .176).rotation.z = -s *
      .46
    const eye = ball(head, 0x25151b, .104 * s, .045, .279, .026, .033, .024)
    ball(eye, white, -.19, .33, .91, .21)
    cloth(head, 0xc56952, .165 * s, -.021, .24, .048, .021, .013)
    const arm = node(body, s * .221, .43, 0)
    arms.push(arm)
    cloth(arm, skin, 0, -.193, 0, .064, .214, .064)
    cloth(arm, white, 0, -.08, 0, .087, .119, .083)
    cloth(arm, coral, 0, -.152, 0, .082, .028, .081)
    cloth(arm, skin, 0, -.416, .028, .078, .097, .071)
    cloth(arm, skin, -s * .06, -.39, .055, .035, .052, .036)
    const leg = node(root, .114 * s, .594, 0)
    legs.push(leg)
    cloth(leg, 0x244156, 0, -.225, 0, .098, .292, .105)
    cloth(leg, 0x683e2d, 0, -.518, .047, .11, .076, .154)
  }
  cord(head, 0x632e2a, .009, [-.062, -.067, .271], [0, -.086, .267], [
    .062,
    -.067,
    .271,
  ])
  cloth(head, skin, 0, -.008, .288, .036, .029, .028)
  for (let j = 0; j < 6; j++) {
    cloth(
      head,
      hair,
      .042 * (j % 2 ? 1 : -1),
      .05 - .081 * j,
      -.269,
      .105 - j * .008,
      .094,
      .084,
    )
  }
  cloth(head, coral, 0, -.39, -.269, .084, .04, .068)
  cloth(head, 0xe6bc71, 0, .325, 0, .414, .04, .357)
  cloth(head, 0xecc982, 0, .372, 0, .258, .129, .234)
  cloth(head, jade, 0, .363, 0, .265, .046, .24)
  cord(body, 0x643720, .019, [-.18, .51, .086], [.02, .296, .185], [
    .213,
    .068,
    .126,
  ])
  cloth(body, 0xbe6d28, .203, .061, .124, .13, .135, .079)
  cloth(body, 0xffbf5f, .203, .11, .166, .123, .064, .044)
  const mouth = ball(head, 0x632e2a, 0, -.082, .268, .043, .016, .008)
  root.traverse((o) => {
    if (o.material?.color?.getHex() === skin) o.material.emissive.set(0x38190c)
  })
  function pose(time, walking, wave, point, speaking) {
    mouth.visible = speaking
    mouth.scale.y = .006 + .017 * Math.abs(Math.sin(time * 13))
    const step = walking ? Math.sin(time * 7.7) : 0
    body.position.y = .56 + .045 * Math.abs(step) + .005 * Math.sin(time * 3)
    head.rotation.y = .16 * Math.sin(time * 1.63) - point * .34
    head.rotation.x = .13 + .068 * Math.sin(time * 3.6)
    for (const [i, s] of [-1, 1].entries()) {
      legs[i].rotation.x = s * .48 * step
      arms[i].rotation.x = -s * .36 * step - (i ? 1.54 * point : 0)
      arms[i].rotation.z = s *
        (.19 + (i ? .52 * point : wave * (2.08 + .28 * Math.sin(time * 7))))
    }
    shadow.visible = true
  }
  return { root, pose,body,head,arms,legs,shadow }
}
