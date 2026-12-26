# Mission MIDI playback

Astrarium always synthesizes music with the high-fidelity MuseScore General
bank; the bank follows the MIDI file's program changes and drum channel with
recorded orchestral samples. The old Basic triangle-wave mode remains only as
an automatic fallback when the bank cannot load, and the status line
shows the active playback mode and the instruments requested by the MIDI file.

The Music drawer and its astrolabe dial mirror the active soundtrack: a dynamic
grand staff scrolls with the audio clock, colored by instrument family, with
play/pause, next movement and volume controls. MIDI sources publish their
notes to the staff through the `astrolabe-music` window event; the planet tour,
art cues and site themes publish through the same channel
(`parent-pwa/music-dial.js`), so the dial follows whatever the ship is playing.

The browser needs HTTPS or localhost for AudioWorklet. The service worker caches
the bank on first use. The projectorlauncher APK packages it under assets/pwa.
A missing bank or unsupported worklet triggers Basic playback.

## Vendor files

The six bank parts under parent-pwa/vendor/orchestra are consecutive 16 MiB chunks
of MuseScore_General_Full.sf3 (MuseScore General SoundFont 0.2.1, Debian package
musescore-general-soundfont 0.2.1-1). See ATTRIBUTION.txt for the license and
sample provenance list. The bank carries all 128 GM programs and 38 drum kits;
scripts/check_mission_bank.py verifies the checksum and coverage. Increment the
directory version and service worker cache version when replacing these assets.

The browser engine uses spessasynth_lib@4.4.13 with spessasynth_core@4.4.16,
fflate@0.8.3 and stb-vorbis@0.0.8. Bundle the following entry with esbuild
using --bundle --format=esm --minify --outfile=engine.js and copy the library's
dist/spessasynth_processor.min.js to processor.js. Keep the accompanying licenses.

```js
export { Sequencer, WorkletSynthesizer } from 'spessasynth_lib';
```

Run `python3 scripts/check_mission_bank.py` from the repository root. Pass an
APK path to compare the packaged files with the source files.

## Episode listening guide

Start the projector host on the same computer as the browser from the repository root.

```sh
python3 scripts/projector_host.py --catalog astrarium-stars --bind 127.0.0.1 --port 8900
```

Open [the local listening cards](http://127.0.0.1:8900/episode-missions.html#S1E04) in Chrome. Choose an entry, check the named performance, then press Play. Use Full screen to put the choice pictures on the projection. Tap, swipe toward a picture, use the arrow keys or connect MIDI pads. The listening goal appears for four seconds and the demonstration follows for five seconds. A response can be given immediately. Choices stay visible after playback. Route waypoints advance every twelve seconds, with the last held until the end. These are facilitation timings independent of the episode soundtrack. The four site previews are for Pisa, Machu Picchu, the Grand Canyon and the Yucatán. Other stops use reference maps, planet views or the studio.

Listening cards can also be opened directly at [Episode-missions.html](../artifacts/docents/Episode-missions.html) inside this checkout. The file includes Basic MIDI synthesis. Audio recordings and map imagery load from the adjacent project tree. Use the local server for the MuseScore General bank. If the browser denies native full screen the stage fills its tab. To connect an Atlas 175C from the input menu, first release the serial port in any other program. Web Serial and the standalone Python USB tour cannot share that port.

In Saucer World, open Missions and pick an episode. Load mission sets its first plotted stop and begins playback. Five studio missions keep the current course. The original four starter routes retain their specific targets. Open listening card offers the longer route and gesture instructions in a separate tab. Stop one player before starting another.

### Source and maintenance notes

The MIDI files use the [original library](../parent-pwa/missions/README.md) and [additional edition credits](../parent-pwa/missions/CREDITS.md). See [recording credits](../parent-pwa/missions/recordings/CREDITS.md) for rights and performers. The recorded performances have been kept intact. A featured work may be a concert version or a different transcription. Related selections share source repertoire but may use a different movement. An alternate listening study names a different work. The latter two remain open catalog gaps.

The builder checks local recording hashes and uses only files with a recorded hash. The recording source list also holds candidate metadata. After updating the library run the following from the repository root.

```sh
python3 scripts/build_episode_missions.py
node scripts/check_classical.mjs
python3 scripts/check_mission_bank.py
node scripts/check_episode_missions.cjs
node scripts/check_episode_playback.cjs
node scripts/check_episode_host.cjs
```

The final check expects the local host running. Playback checks use muted Chrome, check advancing playback clocks and exercise control responses. They do not replace a listening session on the venue speakers.

## Metronome sensor

Open **Metronome sensor** on the listening stage or in the mission planner. Tap the beat three or more times. Each dot marks one input in a group of four. **Keep pulse** repeats the measured pace visually until stopped. Reset clears the measurement. The metronome does not generate audio or alter the soundtrack.

Use the tap button, T, gamepad A, MIDI pad note onsets, sustain pedal, CC81 or baton downstrokes (CC84). For claps, choose Percussion tap and enable the microphone in Instruments and movement. The microphone stays in the browser and can pick up nearby speakers. For the 175C, connect Atlas USB and tap and release on Fly. A continuous hold counts once. Enable MIDI clock for 24 pulses per quarter note from a connected device. Close the sensor to return the pads and wand to ordinary mission actions.

The display estimates tempo over up to seven intervals. Hits under 240 ms apart are ignored. A new source or gap over 2.1 seconds starts a fresh measurement. Without Keep pulse the display clears after 2.6 seconds of silence. Verify with `node scripts/check_mission_tempo.cjs`.
