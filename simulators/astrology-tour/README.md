# Personal astrology tour script

The tour page accepts an LLM-produced JSON object with private individual chart facts and narrated scenes. It always uses Astrarium’s live Earth-facing planetarium view, never a zodiac dial. For each focused planet, the scene names its actual constellation at the supplied epoch. Astrarium first shows the constellation in the real star field, then aims at the planet and zooms in. House and sign placements can inform narration, but do not set the visual positions.

`tour-script.schema.json` is the shared contract for the LLM prompt and the tour player. The UI's **Download prompt template** gives the model the contract and asks it to ground its output only in supplied chart/transit facts. Paste the model's JSON response into the script box and choose **Load personal tour**.

## Data flow

1. An Astrolabe/LunaSay profile adapter should provide the selected person's chart and the ephemeris-backed transit facts, including provenance and uncertainty.
2. The LLM turns those facts into `scenes[]`; it should not calculate missing positions or invent aspects.
3. Astrarium validates the script and sends bounded target, epoch, and zoom values to the projector camera API. A planet scene must identify its constellation; the LLM should omit a scene if that membership cannot be verified. The LLM supplies target names and narration, never RA/Dec, ephemerides, or executable code. The projector uses its own Earth-centered ephemeris for the selected epoch.

The page currently accepts pasted model output; it does not make a live LLM request. Serve it from the projector at `/astrology-tour/` after building the Android app, or host it on a same-origin setup that can reach the projector API. Chart placements remain private reading context for narration; they do not position objects in the sky. Provide a trusted ephemeris epoch in `skyEpochMs` when the tour should show a natal or transit sky. If the timestamp is missing, Astrarium keeps its current sky epoch.

## Rebuild a personal script

`scripts/prepare_personal_astrology_tour.py` reads one selected profile from the private `castalia-family-mcshan` repository with `gh`, calculates date-based tropical placements and transit aspects, and resolves current planet-to-constellation pairs for the projector's actual epoch and location. It writes a facts JSON and an LLM prompt without copying the raw birth date, time, or coordinates. With GitHub CLI access and the projector online, run:

```sh
python3 -m pip install -r requirements-astrology-tour.txt
python3 scripts/prepare_personal_astrology_tour.py \
  --profile dcmcshan \
  --out /private/path/daniel-tour-input
```

Give `llm-prompt.md` to the LLM, save its JSON response as `tour.json`, and load it in Astrarium or pass it to the live capture script. The prompt restricts planet scenes to computed IAU constellation targets. `--family-json` accepts a local profile export; `--sky-epoch-ms`, `--latitude`, `--longitude`, and `--altitude-m` allow an explicit sky snapshot.

After capture, publish the complete bundle in one commit to a private GitHub repository:

```sh
python3 scripts/publish_astrology_tour.py \
  --bundle /path/to/tour-output \
  --repo CastaliaInstitute/castalia-DanielCMcShan
```

The publisher validates the manifest, checks that the destination repository is private, then writes the video renditions, script, captions, and Orb assets atomically. Use `--dry-run` to inspect the destination and file list first.

## Live-sky video capture

`scripts/capture_live_astrology_tour.py` records the projector’s actual Earth-sky frames and calls `/api/tts/render` for WAV narration from the selected Android TTS engine. It verifies that SherpaTTS and Picard are active, and checks every planet’s IAU constellation against its apparent position at the script’s epoch and the projector’s observing location. If an epoch is omitted, it records the projector’s current sky epoch into the tour script. Install host capture dependencies with `python3 -m pip install -r requirements-astrology-tour.txt`, then run:

```sh
python3 scripts/capture_live_astrology_tour.py \
  --script /path/to/tour.json \
  --out /path/to/repo/artifacts/astrology-tour
```

The output includes circular MP4s at 360, 480, and 720 pixels, SRT captions, the scene script, a schema-valid manifest, and silent 180-pixel Orb companions. Planet scenes show constellation context, a centered planet with its surrounding sky, then the zoomed planet.

The projector must run the updated Astrarium app and be reachable from the capture computer. Use **Import Picard on projector** on the tour page to select SherpaTTS and open its model manager; import the staged ONNX/token files, return to Astrarium, and refresh voice status. The loaded English model must be named Picard. The `--allow-other-voice` option is for preview use only; omit it for Picard deliverables. The output manifest records voice and engine without raw birth data.

`scripts/narrate_personal_astrology_tour.py` turns the tour JSON into an authored-graphics bundle. Install Piper and Pillow, make `ffmpeg` available on `PATH`, and point the command at the Picard `.onnx` model and its matching `.onnx.json` config (the config is auto-detected by Piper when adjacent to the model):

```sh
python3 -m pip install piper-tts Pillow
python3 scripts/narrate_personal_astrology_tour.py \
  --script /path/to/tour.json \
  --model /path/to/en_US-picard_7399-medium.onnx \
  --out /path/to/tour-bundle
```

The authored renderer synthesizes narration with Picard and creates circular MP4s with Orb companions. Use `capture_live_astrology_tour.py` for the real projector sky. `scripts/render_personal_astrology_tour.py` remains available when per-scene WAV files already exist.

The offline renderer and archived Daniel bundle predate live-sky camera control; they still contain the earlier authored chart visualization. Do not present those files as output from this Earth-sky tour. `tour-manifest.schema.json` defines the existing media bundle. Never include raw birth date, time, or coordinates in the asset manifest. Keep source pointers and profile data private and access controlled.

For the private Daniel prototype, the chart facts came from `CastaliaInstitute/castalia-family-mcshan` and were saved to the personal face-data repository `CastaliaInstitute/castalia-DanielCMcShan`. The archived birth time is marked placeholder, so the artifact uses zodiac longitudes and explicitly omits houses and the Ascendant. The Picard Piper voice model was used locally; its model files are not bundled with the video.

The Daniel prototype bundle is historical and currently uses the earlier authored chart visualization. The Picard ONNX/token files are staged in the projector's Download folder; import Picard into SherpaTTS and select it before producing a Picard-narrated live-sky MP4. In SherpaTTS, use **Manage Languages → Install from SD Card**, enter language code `eng` and model name `Picard`, then select `Picard-model.onnx` and `Picard-tokens.txt`; the [SherpaTTS guide](https://github.com/woheller69/ttsEngine#installing-voice-models) documents this flow. Finally select SherpaTTS as Astrarium's projector reply voice.
