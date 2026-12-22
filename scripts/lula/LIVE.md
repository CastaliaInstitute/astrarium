# Lula in Astrarium Reality View

In the installed projector launcher, open Navigation → Tours → Finn & Aleia · Lula in Xibalba. Back returns to the saved Reality View.

The projector launcher accepts the string extra `episode=lula`. Normal launches still open the saved Reality View. The optional integer extra `start` chooses an episode second for rehearsals. With an already selected projector, start the episode with

```sh
adb shell am start -S -n institute.castalia.astrarium.projector/.ProjectorActivity --es episode lula
```

The projector draws the episode on RealitySurface with OpenGL ES 3. The WebView runs the cue scheduler, sound and controls without requesting a WebGL context. The stage exporter uses Playwright to sample the director’s camera and mesh transforms at four keys per second. The renderer interpolates them on the existing 30 Hz display clock. Materials use vertex lighting and the bamboo figures use separate painted layers for the body, head, arms and legs. It loads a cue at a time, with a separate PCM voice and music pair. At each drum turn, two presses of OK, Space, or the onscreen pad continue the scene. The Android launcher and Web MIDI both accept MIDI Note On events. Use left or right for the curtain game. OK pauses and resumes during ordinary scenes. When a musical pad appears, OK plays it. Use the pause button, P or the remote media play/pause key to pause during those scenes.

## The Shadow Festival

Aleia promises Lula that everyone will see her dance. The four-note phrase G G F F returns at the invitation, the enlarged shadow, the bow and bedtime. The cenote offers a reflection, the ball court shows a shadow, and the stage lets the audience conduct. The festival is fictional.

Three launch prompts, two listening choices, the dance entrance and the bedtime pair stop the score. Find Finn on the left first, then Nautilus on the right. A different choice plays its sound and leaves both curtains available. OK or a drum stroke follows the requested sound for children who want help. The dance waits at 19:20.2 and bedtime at 23:33.4, measured without audience pauses.

| Section | What a tap changes |
| --- | --- |
| Clouds | Cloud movement and a pitched pulse |
| Cenote | A spreading ripple and a high bell response |
| Ball court | The ball rises on each hit |
| Steps | Three ascending notes light successive steps |
| Passage | A note and two softer echoes |
| Stage | Lula's shadow grows with note velocity and the beat interval |
| Conducting | Each hit plays the next melody note. Spacing shapes the motion and note length |
| Home | The dance melody returns and two quiet notes close the show |

During flight, tap a connected MIDI pad to boost engine thrust. Stronger strikes add more thrust and repeated beats sustain it. Stop playing for 1.7 seconds or disconnect the pad to return to the manual throttle setting. In the episode, Nautilus surges ahead and settles back onto the scored route without changing the music or dialogue timing.

The background score keeps its tempo. The audience plays a live instrumental part over it. MIDI velocity is used when available. The remote and on-screen pad supply a fixed strength.

## Prepare a local build

Start with the generated studio shots and bed from long_audio.py, the original Finn and ship calls, and the Children's dialogue stem from android/piper/sibling_mix.py. Set LULA_RENDER_ROOT to the directory containing studio and dance if it is outside /tmp/lula/paper. Run from the repository root.

```sh
# Use the local US LibriTTS-R Piper model with its adjacent JSON config.
uv run --python 3.11 --with piper-tts --with praat-parselmouth python scripts/lula/android/piper/festival.py /tmp/lula/us/voice.onnx
python3 scripts/lula/pack-sound.py
node scripts/lula/live.cjs
node scripts/lula/check-beat-engine.mjs
node scripts/lula/check-live.mjs
node scripts/lula/native-stage.cjs
node scripts/lula/check-stage.mjs
node scripts/lula/check-festival.mjs
node scripts/lula/check-curtains.cjs
node scripts/lula/check-remote.mjs
python3 scripts/lula/festival-script.py
cd player
gradle :projectorlauncher:assembleProjectorLocalOptimized
```

The staging directory lives under the launcher's build directory. Re-stage after a clean. No video file or laptop connection is needed during playback. Use the AstrariumLula log tag to check scene changes and drum input. RealityGL reports buffer resolution and submitted frames. Waits hold the last pose. After two minutes without input or active playback the launcher hides the render surface and blanks its window. Firmware may keep the projector lamp on.

## Remote flight

During liftoff, flight, approach and landing, hold left or right to bank and up or down to climb or descend within the route. In the cabin, the clouds move and the horizon banks while the puppets remain in view. In the native player these controls remain active on the ground, moving the camera and flight path within the scene. The score continues as the view returns to the story.

In mouse mode, move the air mouse to glance. Hold the primary button and move away from the press point to steer. The HY320F delivers motion through Android mouse coordinates. An independent orientation stream is unnecessary. Release to center. OK advances the drum game while steering stays available. The curtain game reserves left and right for choosing a curtain.

Run `node scripts/lula/check-remote.mjs` to check input priority, recentering and interrupted gestures.

During playback run `python3 scripts/lula/measure-projector.py` with optional adb port and serial flags `-P` and `-s`. SurfaceFlinger reports recently presented frames when the firmware exposes timestamps. RealityGL lines count application submissions. Look for camera input in AstrariumLula and advancing cues before interpreting a steady rate as animation. Useful rehearsal offsets include 242 for the final drum prompt and liftoff, 418 for the plaza approach, 570 for the court, 890 for the cave and 1243 for daybreak.
