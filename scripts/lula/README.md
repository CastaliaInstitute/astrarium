# Lula’s Shadow Dance

A 218-second musical adventure for ages two and three. Finn, Aleia, Mimo and Lula fly from Monument to Chichén Itzá. Mimo projects Lula’s shadow in an imaginary Xibalba theatre.

The Chichén playtest in artifacts/docents/Episode-review.md and the feedback in Mission-grades.md guided the listening game. The Whale Tale and Dragon Kite studies suggest teaching a sound before asking the viewer to find its source. The Puppet Princess study informs the movement invitation. The episode uses original staging and dialogue.

The ship plays wooden bars at 0:03.2. Finn sings the same notes at 0:11. The matching curtains move in turn at 1:48.65 and 1:53.35. A quiet pointing interval precedes the two reveals. Try small wings at 2:28 and large wings at 2:37. The ship calls again at 3:08.85. The MP4 allows time to respond and follows a fixed timeline.

The music adapts the opening of Mozart’s K. 265 theme from the 1878 Breitkopf & Härtel edition with local bar and vowel synthesis. Dialogue uses the macOS Daniel voice with pitch and rate changes.

Run in order from the repository root on macOS with Chrome, Node, Playwright, Python, NumPy, Pillow, SoX, FFmpeg and the Chichén voyage bundle at artifacts/chichen/nautilus.html.

```sh
mkdir -p /tmp/lula/paper/dance artifacts/videos
python3 scripts/lula/voices.py
node scripts/lula/home.cjs full
node scripts/lula/travel.cjs
node scripts/lula/gate.cjs
node scripts/lula/actors.cjs full
python3 scripts/lula/finish.py
```

Output is artifacts/videos/puppets-xibalba.mp4 with optional English captions. The renderers use the project’s voyage rigs and Reality View temple path and cave. They depend on the bundled scene structure.

## Musical cast

All the short calls use phrases from the public-domain Mozart K. 265 theme, Breitkopf & Härtel, Leipzig 1878. The instruments, registers and tempos vary. The project synthesizes every sound locally. No television audio is used.

| Source | Melody | Sound | Listening cue |
|---|---|---|---|
| Nautilus | C C G G | Wooden bars | 0:03, takeoff, 1:43 reminder, right curtain and homeward call |
| Finn | C C G G | Sung vowel | 0:11, entrance, left curtain |
| Aleia | A A G | Soft reed | 0:15, boarding, landing and return |
| Mimo | F F E E | Electronic pulse | 0:18, boarding and torch |
| Lula | G G F F | High, light notes | 0:22, cave, shadow and sunshine |
| Ball | E E D | Low plucked sound | Ballcourt |
| Door | D D C | Low resonant notes | Entrance and passage |

The start times in phrases.json are shared by the mixer and the puppet renderer. The stereo curtain answers use separate fixed times in finish.py. The mixer checks every musical excerpt against the dialogue waveform. The child gets the same quiet response interval as in the first shadow dance cut.

## Full-length edition

The 23:50 version keeps the 3:38 short as a sequence of linking scenes. Two local single-episode reference files, Dragon Kite (1430.233 s) and Whale Tale (1431.742 s), informed the runtime. No video or soundtrack from those files enters the render.

After the short build above, keep its scratch assets and run the following from the same root. The Python build uses a separate folder for the projected grass shadows. Use a fresh long scratch directory for a new version because completion markers allow a stopped render to resume.

```sh
cp artifacts/videos/puppets-xibalba.mp4 artifacts/videos/Lula-Short.mp4
mkdir -p /tmp/lula/paper/studio/shadows
python3 scripts/lula/long_audio.py
node scripts/lula/feature.cjs full shadows
node scripts/lula/feature.cjs full
python3 scripts/lula/assemble.py
python3 scripts/lula/check_feature.py artifacts/videos/puppets-xibalba.mp4
```

Edit story.txt to change the chapter order, movement, cue and two lines in a shot. The number after a chapter heading gives its insertion time in the short. Each row adds 9–16 seconds according to the action and musical phrase. The editor balances those durations to preserve 23:50. Adjust the final duration and frame count assertions if the number of rows changes. The output files are Lula-Drum-Launch-HD.mp4 and puppets-xibalba.mp4. The latter is the size-limited web copy.

### Family viewing guide

| Start | Invitation |
|---|---|
| 0:26 | Raise a hand and watch the shadows on the lawn. |
| 1:33 | Match each sound to its player. |
| 2:59 | Help wake the Nautilus by tapping twice and raising your hands. |
| 4:24 | Sway along with the clouds. |
| 7:11 | Trace a ripple. Follow the reflection. |
| 9:38 | Watch the ball and its shadow move apart. |
| 11:59 | Make a staircase with your hands. |
| 13:19 | Listen for the echo. |
| 14:50 | Watch the torch and the ball make a shadow. |
| 17:42 | Change the size of the dancing wings. |
| 19:16 | Conduct with one hand. |
| 21:04 | Guess who is taking a bow. |
| 22:35 | Come home and choose a favourite movement. |

Watching is a valid response. The film plays on a fixed timeline. Pause as needed.

## Shadow puppet edition

The picture uses articulated paper profiles for Finn, Aleia, Mimo and Mar. The cutouts are drawn in paper.cjs, with separate elbow, shoulder, hip and knee rotations driven by the expedition rigs. Lula uses flat perforated wings. The masks in extended.js and theatre.cjs carry the perforations through to the grass and screen. During vehicle shots the cards face the camera so the puppets remain legible. The environment, ship and props retain their existing depth.

The theatre cut uses the same 23:50 running time and has its own dialogue, music placements, chapter times and captions. The renderer uses a separate scratch directory to avoid mixing picture versions.

## Interactive launch and curtain game

Run `node scripts/lula/build-player.mjs` to embed the rehearsal sounds in the companion player. Run `node scripts/lula/test-player.cjs` to test with the local web MP4 in Chrome. A URL argument runs the same checks against the deployed page. The MIDI device in the test is simulated. Only the two files named puppets-xibalba.html and puppets-xibalba.mp4 are served.

Choose **Drum launch** to jump to 2:59. Finn demonstrates the taps at 3:11.55 and 3:12.25. The three opportunities begin at 3:21.70, 3:46.70 and 4:02.40. Tap twice on the turquoise surface or press Space twice. For a MIDI drum pad, connect it before starting, use a Web MIDI capable browser and select Connect MIDI pad. Each positive-velocity Note On counts as a tap. No outgoing MIDI or microphone access is used.

Choose **Curtains** to jump to 15:51. Tap either side to hear that performer's phrase. Children can use the arrow keys for the same sounds. Both characters appear in the film. Watch only, Keep watching and automatic continuation are available. The built-in full screen button keeps the play-along controls visible.
