# Transcribed drafts (audio → MIDI)

**Status: machine transcriptions, pending human review. Not for child-facing playback until reviewed against their source recording.**

These MIDIs are derived from the [licensed listening recordings](../recordings/CREDITS.md) that the [listening cards](../../docs/mission-midi.md) already play — the same recordings, no new rights. Each was transcribed with [Basic Pitch](https://github.com/spotify/basic-pitch) 0.4.0 (Apache-2.0), Spotify's open audio-to-MIDI model, on the institute's own machine.

## What a transcription is, honestly

- **Kept:** pitches and rhythm as the model heard them. The pilot (`suite_basic_pitch.mid`, the Badinerie) verified cleanly: B minor, 82.5 s, flute-register highs over continuo lows.
- **Not kept:** orchestration. Basic Pitch writes a single polyphonic track — no instrument assignment. A transcribed file is *the notes of the recording*, not an orchestral score.
- **Risks:** machine transcriptions contain errors — wrong octaves, merged voices, missed ornaments. A wrong note in a listening mission is a factual error ([non-compensable](../../scripts/montessori/REVIEW_STANDARD.md)). Human review against the recording is the gate.

## Policy

1. The recording remains the primary source. These MIDIs exist for analysis, comparison and reconstruction work — and as the bridge toward full orchestral MIDI.
2. Before any transcription enters child-facing playback, a human reviews it against its recording and signs the review in [classical-coverage](../../docs/classical-coverage.md).
3. Provenance per file: recording license (see [recordings/CREDITS](../recordings/CREDITS.md)) + transcription tool and date.

| File | Source recording | License | Target | Verification (automated; human review still owed) |
|---|---|---|---|---|
| `badinerie-transcribed.mid` | `suite.ogg` — Badinerie | CC0 | Playlist #11 | ✓ B minor, 82.7 s, 450 notes |
| `morning-mood-transcribed.mid` | `morning.flac` — Morning Mood | Public domain | #2 | E major, 3:48 — key matches the recording; confirm against score at review |
| `moldau-transcribed.mid` | `moldau.ogg` — Vltava | CC0 | #21 | ✓ E minor, 12:46 |
| `mozart-40-1-transcribed.mid` | `forty.ogg` — Symphony 40 · I | EFF Open Audio | #23 | ✓ G minor, 8:10 |
| `water-music-air-transcribed.mid` | `water.ogg` — Water Music Air | CC BY-SA | #28 | ✓ F major, 4:09 |
| `humoresque-7-transcribed.mid` | `hum.ogg` — Humoresque No. 7 (piano+viola) | CC BY-SA | #18 | G major (arrangement's key), 3:07 |
| `marionette-transcribed.mid` | `march.oga` — Funeral March of a Marionette | CC BY-SA | #19 | D major reading over the whole file — review the coda; 4:42 |
| `hungarian-5-transcribed.mid` | `dance.ogg` — Hungarian Dance No. 5 | EFF Open Audio | #3 | ✓ G minor, 3:45 (recording is slower than typical) |
| `bumblebee-transcribed.mid` | `bee.oga` — Flight of the Bumblebee | Public domain | #10 | ✓ A minor, 1:19 — cross-checks the PDMX wind-ensemble arrangement |
| `ein-maedchen-oder-weibchen-transcribed.mid` | 1928 Rehkemper 78-rpm recording (IA, [PD Mark 1.0](https://archive.org/details/heinrich-rehkemper-wolfgang-amadeus-mozart-die-zauberflote-ein-madchen-oder-weib)) | Public Domain Mark 1.0 | Magic Flute: Ein Mädchen oder Weibchen | 4:08, 1,141 notes — **automated key reads E major; 78-rpm discs run at variable pitch, so verify against the score at review** |

All nine transcriptions passed automated structural checks (key, duration, tessitura) on first pass. "✓" means the automated profile matched the work's known profile; a human reviewer still signs off before any child-facing use.
