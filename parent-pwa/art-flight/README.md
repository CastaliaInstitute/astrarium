# Astrarium orchestral gallery

The scores are adaptations of public-domain compositions, using CC0 MusicXML transcriptions in [PDMX](https://zenodo.org/records/14648209). The source IDs below identify the individual transcriptions. The downloadable scores follow the written measures of those editions. Repeats are not unfolded.

The stereo performances use recorded orchestral instruments from the [VS Chamber Orchestra Community Edition](https://github.com/sgossner/VSCO-2-CE) by Sam Gossner and Simon Dalzell, CC0. The rendering chooses articulations and velocity layers, seats sections in stereo and adds hall reverberation. FluidSynth and MS Basic supply additional instruments including percussion and keyboards. Some reduced ensemble and wind arrangements redistribute or double existing lines across orchestral sections. The MIDI files preserve the source parts and may sound different on other players.

The Aquarium and Mozart transcriptions include arrangements by Josh Combs and Carson Weichers respectively.

The film uses a 16-second excerpt per scene. Open **Full score** in the Reality View film controls to listen to the corresponding full MIDI performance.

| Artwork | Composer | Score | First bar | PDMX ID |
|---|---|---|---:|---:|
| The Great Wave off Kanagawa | Mendelssohn | The Hebrides | 1 | 5937390 |
| The Lake at Hakone in Sagami Province | Tchaikovsky | Swan Lake · Scène | 1 | 5969235 |
| Fine Wind, Clear Morning | Mozart | Symphony No. 40 | 1 | 3291171 |
| Sudden Shower at Shōno | Vivaldi | Winter | 1 | 4586066 |
| Sudden Shower over Shin-Ōhashi Bridge and Atake | Beethoven | Symphony No. 1 | 13 | 6128854 |
| Sunshower at Nihonbashi | Mozart | The Marriage of Figaro | 1 | 2590306 |
| Along the River During the Qingming Festival | J. S. Bach | Keyboard Concerto, BWV 1052 | 1 | 6362714 |
| Dwelling in the Fuchun Mountains | J. S. Bach | Cello Suite No. 1 · Prelude | 1 | 5883815 |
| Clearing After Rain on Mount Inwang | Beethoven | Eroica · Funeral March | 1 | 6209249 |
| View of Toledo | Rimsky-Korsakov | Capriccio espagnol | 1 | 5802537 |
| View of Delft | Mozart | Clarinet Concerto | 360 | 5611188 |
| Venice, from the Porch of Madonna della Salute | Rossini | The Barber of Seville | 26 | 2540876 |
| Impression, Sunrise | Debussy | The Girl with the Flaxen Hair | 1 | 5874275 |
| The Hay Wain | Handel | Organ Concerto, Op. 4 No. 6 · Larghetto | 1 | 5796546 |
| Golden Summer, Eaglemont | Tchaikovsky | Violin Concerto · Canzonetta | 13 | 5910718 |
| Two Men Contemplating the Moon | Fauré | Pavane | 5 | 5979043 |
| The Oxbow | Dvořák | New World Symphony · Largo | 7 | 4285886 |
| A Gorge in the Mountains (Kauterskill Clove) | Wagner | Forest Murmurs | 12 | 5404338 |
| Niagara | Wagner | Das Rheingold · Prelude | 91 | 5112636 |
| The Heart of the Andes | Rossini | William Tell Overture | 176 | 2522981 |
| The Rocky Mountains, Lander’s Peak | Beethoven | Symphony No. 7 · Poco sostenuto | 1 | 5573500 |
| Nevada Falls, Yosemite | Dvořák | Slavonic Dance, Op. 72 No. 1 | 1 | 6353246 |
| Merced River, Yosemite Valley | Handel | Organ Concerto, Op. 4 No. 6 · Andante allegro | 1 | 5796404 |
| View of Yosemite Valley | Mozart | Jupiter Symphony | 1 | 4861738 |
| Canadian Rockies (Lake Louise) | Grieg | Piano Concerto · Adagio | 1 | 5910402 |
| The Grand Canyon of the Yellowstone | Beethoven | Coriolan Overture | 1 | 5925510 |
| Mountain of the Holy Cross | Wagner | Parsifal · Prelude | 5 | 4882428 |
| Mountains in Colorado | Johann Strauss II | Artists’ Life | 17 | 5604130 |
| Mountain of the Holy Cross, Colorado | Mozart | Masonic Funeral Music | 1 | 5285602 |
| Colorado, Gray’s and Torrey’s Peaks | Tchaikovsky | Waltz of the Snowflakes | 9 | 4982042 |
| Mountain Gorge, Colorado | Tchaikovsky | Pathétique · Finale | 1 | 1578536 |
| The Starry Night | Debussy | Clair de lune | 2 | 5976494 |
| Mont Sainte-Victoire and the Viaduct of the Arc River Valley | Bizet | The Pearl Fishers · Prelude | 1 | 4365656 |
| Wheat Field with Cypresses | Brahms | Symphony No. 1 · Andante sostenuto | 1 | 81435 |
| The Harvesters | Handel | Organ Concerto, Op. 4 No. 6 · Allegro moderato | 1 | 5796555 |
| Ville-d'Avray | Elgar | Enigma Variations · Dorabella | 1 | 5829546 |
| The Seine at Bougival | Saint-Saëns | Aquarium | 1 | 5270247 |
| A Washerwoman at Eragny | Mozart | Oboe Concerto, K. 314 | 1 | 5903197 |
| River Wye (Liber Studiorum, part X, plate 48) | Elgar | Enigma Variations · Nimrod | 1 | 5925819 |

The geometry uses artistic reconstructions and [elevation data](../landscapes/terrain/credits.html).

## Regional scores

The Chinese, Japanese, Korean, Andean, Australian and North American
landscapes use original regional-inspired compositions in the live fly-through.
The regional MIDI files are in `regional/` and the rendered performances are
in `audio/`. The scores use General MIDI approximations of plucked zithers,
bamboo flutes, panpipes, guitars and fiddle. These are synthesized arrangements
with regional influences, and do not purport to be historical performances or
transcriptions of traditional pieces.

The compositions can be regenerated with
`python3 scripts/compose_regional_art_scores.py /path/to/GeneralUser-GS.sf2`
from the repository root. Rendering requires FluidSynth and FFmpeg.
The sound bank is [GeneralUser GS](https://github.com/mrbumpy409/GeneralUser-GS),
whose [license](https://github.com/mrbumpy409/GeneralUser-GS/blob/main/documentation/LICENSE.txt)
permits use in music recordings. The film soundtrack was remixed using
`scripts/remix_regional_art_film.py` with NumPy and FFmpeg.


## Art film

The current film contains 39 chapters of 16 seconds each, rendered from the
Nautilus Reality View flight scenes at 1280 × 720, including the live HUD and controls. It uses the corresponding live-flight
scores, including regional compositions. The video is encoded at 30 fps from
15 sampled frames per second.

Run `node scripts/render_art_film.mjs` followed by
`python3 scripts/assemble_art_film.py` from the repository root to rebuild.
The renderer resumes existing chapter files in `/tmp/astrarium-art-film`.
Set `ART_FILM_TMP` to a fresh directory to render every chapter again.
