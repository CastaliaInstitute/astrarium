// Yucatec Maya listening prompts. These are short, context-specific cues,
// not sentence translations of the longer English and Spanish commentary.
export const prompts = [
  [0, 'Xtulix', 'Libélula', 'Dragonfly'],
  [25, 'Múuyal', 'Nube', 'Cloud'],
  [41, 'Chichén Itzá', 'Chichén Itzá', 'Chichén Itzá', 'chichen'],
  [69, 'Chichén Itzá', 'Chichén Itzá', 'Chichén Itzá', 'chichen'],
  [76, 'Bix a beel?', '¿Cómo estás?', 'How are you?'],
  [83, 'Maaya t’aan', 'Lengua maya', 'Yucatec Maya', 'maaya'],
  [
    90,
    'Tin kaajale’ ku t’a’anal maaya.',
    'En mi pueblo se habla maya.',
    'In my town people speak Maya.',
  ],
  [
    96,
    'Tu’ux yaan le ts’ono’oto’?',
    '¿Dónde está el cenote?',
    'Where is the cenote?',
  ],
  [104, 'Waay ts’ono’ota’.', 'Aquí en el cenote.', 'Here at the cenote.'],
  [111, 'Ja’', 'Agua', 'Water'],
  [120, 'Sak bej', 'Camino blanco', 'White road'],
  [126, 'Ka’atúul peek’o’ob', 'Dos perros', 'Two dogs'],
  [136, 'Tu’ux kek bin?', '¿Dónde vamos?', 'Where are we going?'],
  [144, 'Báaxal', 'Juego', 'Game'],
  [150, 'Kin báaxal ich ekiipo.', 'Juego en equipo.', 'I play on a team.'],
  [159, 'Tu’ux ku bin?', '¿Dónde va?', 'Where is it going?'],
  [168, 'Tuunich', 'Piedra', 'Stone'],
  [175, 'K’ab', 'Mano', 'Hand'],
  [188, 'Chichén Itzá', 'Chichén Itzá', 'Chichén Itzá', 'chichen'],
  [199, 'Eeb', 'Escalera', 'Stairs'],
  [210, 'Bo’oy', 'Sombra', 'Shadow'],
  [222, 'K’ab', 'Mano', 'Hand'],
  [231, 'Kaan', 'Serpiente', 'Snake'],
  [242, 'K’iin', 'Sol', 'Sun'],
]
export const languageCredit =
  `<p>Yucatec Maya · <a href="https://commons.wikimedia.org/wiki/File:Chichen-itza_pronunciaci%C3%B3n.ogg">Chichén Itzá</a> and <a href="https://commons.wikimedia.org/wiki/File:Maaya-t_aan.ogg">Maaya t’aan</a> by Aaron Tamay, via Wikimedia Commons. Converted to mono WAV. Audio licensed under <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>.</p>
<p>Selected and shortened language prompts from <a href="https://doi.org/10.5281/zenodo.20631792">Molina-Villegas et al., YUA-ES Communicative Contexts Corpus</a>, CentroGeo and SEDECULTA, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Spelling punctuation adapted and English glosses added. Vocabulary checked against <a href="https://www.uqroo.mx/libros/maya/diccionario.pdf">Gómez Navarrete, Diccionario introductorio español-maya, maya-español</a>.</p>`

// The adult can load a speaker's takes in the same tab as the tour.
// Blob URLs last only for this page. No uploads or remote voice services.
export function prepareMaya(params, audio) {
  const takes = new Map()
  const voices = () =>
    window.speechSynthesis?.getVoices?.().filter((v) =>
      /^yua(?:-|$)/i.test(v.lang)
    ) || []
  const panel = document.getElementById('maya')
  if (params.has('studio')) {
    const list = panel.querySelector('tbody')
    const player = panel.querySelector('audio')
    for (const [index, [sec, yua, es, en, key]] of prompts.entries()) {
      const row = list.insertRow()
      const time = String(Math.floor(sec / 60)) + ':' +
        String(sec % 60).padStart(2, '0')
      row.insertCell().textContent = time
      const phrase = row.insertCell()
      phrase.lang = 'yua'
      phrase.textContent = yua
      row.insertCell().textContent = es + ' · ' + en
      const action = row.insertCell()
      const play = document.createElement('button')
      play.textContent = 'Escuchar'
      play.disabled = !key
      play.onclick = async () => {
        player.src = takes.get(sec) || audio[key]
        try {
          await player.play()
        } catch {
          status.textContent = 'No se pudo reproducir el audio.'
        }
      }
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = 'audio/*'
      input.setAttribute('aria-label', time + ' ' + yua)
      const status = document.createElement('div')
      status.textContent = key ? 'Aaron Tamay' : ''
      const max = (prompts[index + 1]?.[0] ?? 250) - sec - .3
      input.onchange = () => {
        const file = input.files[0]
        if (!file) return
        const test = new Audio()
        const url = URL.createObjectURL(file)
        const reject = () => {
          URL.revokeObjectURL(url)
          status.textContent = 'Usa un audio compatible de menos de ' + max +
            ' s.'
          input.value = ''
        }
        test.onerror = reject
        test.onloadedmetadata = () => {
          if (!(test.duration > 0 && test.duration <= max)) return reject()
          if (takes.has(sec)) URL.revokeObjectURL(takes.get(sec))
          takes.set(sec, url)
          status.textContent = 'Listo · ' + test.duration.toFixed(1) + ' s'
          play.disabled = false
        }
        test.src = url
      }
      action.append(play, input, status)
    }
    document.getElementById('print-maya').onclick = () => window.print()
    panel.showModal()
    panel.onclose = () => player.pause()
  }
  return { voices, takes, panel }
}
