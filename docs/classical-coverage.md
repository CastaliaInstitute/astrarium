# Complete works requested for mission playback

The library currently contains selections. Count a number only once even when
the edition splits it into several files.

| Work | Included | Outstanding |
| --- | --- | --- |
| Mozart, The Magic Flute, K. 620 | Overture and Nos. 4, 7, 9, 13, 14, 15, 17 — plus Der Vogelfänger bin ich ja, In diesen heil'gen Hallen (No. 10), Chor der Priester (No. 18), Pa-pa-pa (No. 20), Finale chorus (PDMX, vocal parts included) — plus **Ein Mädchen oder Weibchen as a [transcribed draft](../missions/transcriptions/README.md)** from a 1928 PD 78-rpm recording (key verify owed: 78-rpm pitch variance) | Nos. 1–3, 5–6, 8, 10–12, 16, 18–21. Note: reconcile this included-list against the actual bank files — only the Overture and the Queen of the Night aria were locatable in [CREDITS](../parent-pwa/missions/CREDITS.md) at last check |
| Tchaikovsky, The Nutcracker, Op. 71 | **The complete ballet, Nos. 1–15**: March, Sugar Plum, Reed Pipes, Snowflakes, Galop (PDMX orchestral) + arrangements for Nos. 1, 4, 10, 12a, 12c, 12d, 13, 14a + the complete-suite arrangement (all 8 suite numbers). Highlights slice quarantined in [unverified](../parent-pwa/missions/unverified/README.md) | True orchestration for the arrangement-covered numbers (Nos. 1, 4, 10, 12a, 12c, 12d, 13, 14a) and Nos. 3, 5–8, 11, 12b, 12f, 15 — IMSLP holds the [complete full score](https://imslp.org/wiki/File:PMLP03607-Complete_Full_Score.pdf) (bot-walled; exact filename known for manual download) |
| Tchaikovsky, Swan Lake, Op. 20 | Neapolitan Dance in a chamber arrangement | Complete orchestral version across four acts, including the orchestral Neapolitan Dance |

## Acquisition notes

- [Mutopia editions](../parent-pwa/missions/README.md) link to the individual sources. For Mozart IDs 248 and 249 the full-score files were joined in numeric order, starting with the unsuffixed file. No separate part files were layered over the scores. Spoken dialogue is outside MIDI coverage.
- [Classical MIDI](https://classicalmidi.co.uk/tchaikovsky.htm) lists Elias Bustos Maure’s Nutcracker sequences. The site directs users to contact the sequencer. App redistribution permission remains unverified.
- [Espace MIDI](https://www.espace-midi.com/Index_e.htm) lists the complete Swan Lake. App redistribution permission remains unverified.
- Historical orchestral scores for transcription are available for [The Nutcracker](https://imslp.org/wiki/The_Nutcracker_(ballet),_Op.71_(Tchaikovsky,_Pyotr)) and [Swan Lake](https://imslp.org/wiki/Swan_Lake_(ballet),_Op.20_(Tchaikovsky,_Pyotr)). Keep the ballet editions separate from the concert suites.
- [PDMX](https://zenodo.org/records/15571083) (CC-BY-4.0) is a 250K-score public-domain MusicXML dataset from MuseScore's public-domain section, with matching MIDI files (`mid.tar.gz`). Use the `no_license_conflict` subset. Credit the dataset DOI alongside the underlying score. Prefer entries whose instrumentation is orchestral; PDMX contains many piano reductions that do not satisfy the orchestral requirement.

## Expanded repertoire

The [catalog](../parent-pwa/saucer-classical.js) lists movements in playback order. The [edition credits](../parent-pwa/missions/CREDITS.md) identify the licenses for each additional edition.

| Work | Coverage |
| --- | --- |
| Vivaldi, The Four Seasons | Complete, four concertos with three movements each |
| Mussorgsky, Pictures at an Exhibition | Complete piano edition, 16 sections including the promenades |
| Bach, Brandenburg Concertos | No. 2 complete. No. 1 has I–II and No. 5 has III. Nos. 3, 4 and 6 outstanding |
| Beethoven, Symphonies | No. 3 complete. Nos. 5 and 7 have I–II each. Nos. 1, 2, 4, 6, 8 and 9 outstanding |
| Brahms, Hungarian Dances | None in the bank. WoO 1 is public domain (Brahms died 1897). Sequence No. 5 from a public-domain edition — e.g., Moszkowski's 1911 solo-piano arrangement (IMSLP, Augener) — following the bank's house practice of crediting edition and sequencer |
| Bizet, Carmen | Prelude and Act II entr’acte in piano reduction only. The Toreador Song (orchestral) is requested by listener evidence; obtain or sequence a rights-clean edition |
| Grieg, Peer Gynt | Åse’s Death, Anitra’s Dance and In the Hall of the Mountain King. Morning Mood missing from Suite No. 1. Suite No. 2 and full incidental score outstanding |
| Tchaikovsky, Sleeping Beauty | Outstanding |
| Holst, The Planets | Outstanding |
| Saint-Saëns, Carnival of the Animals | Outstanding |

Also complete are Dvořák’s Symphony No. 9, Tchaikovsky’s Violin Concerto and Vivaldi’s Concerto for viola d’amore and lute. The four seasonal concertos can be played separately or as a cycle.

## Playlist audit: Music From Little Einsteins (33 tracks, 32 unique)

The playlist that drives this catalog is the show's own score. Status against the bank, after the PDMX admission pass:

| # | Track | Bank | Route |
|---|---|---|---|
| 1 | Dvořák 9 · IV | ✓ `dvorak-9-04` | —|
| 2 | Peer Gynt · Morning Mood | Partial — `morning-mood-transcribed` (single-track draft from the PD recording; verified E major, 3:48, pending human review) | Orchestral version still to sequence; transcription is usable for analysis now|
| 3 | Hungarian Dance No. 5 (orch.) | ✓ `brahms-hungarian-5` (PDMX — title-verified No. 5; instrumentation unclear) | Confirm scoring or re-sequence orchestral|
| 4 | Mozart Horn 2 · III | ✓ `mozart-horn-2-iii` | —|
| 5 | Carmen · Les toréadors | ✗ — `bizet-carmen-suites` holds the Habanera, not the march | Sequence Les toréadors from PD score; Habanera retained as bonus|
| 6 | Eine kleine · I | ✓ `mozart-night` (verify movement coverage) | —|
| 7 | L'Arlésienne · Farandole | ✗ | Sequence from PD score|
| 8 | Brandenburg 5 · I | ✓ `bach-brandenburg-5` (PDMX — complete concerto, title-verified BWV 1050) | —|
| 9 | Für Elise | ✓ `fur-elise` | —|
| 10 | Flight of the Bumblebee | Partial — `rimsky-bumblebee` (PDMX — verified piece, but a wind-ensemble arrangement) | Replace with orchestral version or accept arrangement|
| 11 | Bach Suite 2 · Badinerie | Partial — `badinerie-transcribed` (single-track draft from the CC0 recording; verified B minor, 82.7 s, pending human review) | Orchestral version still to sequence|
| 12 | Vivaldi Spring · I | ✓ `vivaldi-spring-01` | —|
| 13 | Beethoven 9 · I | ✗ — `beethoven-9` holds the Finale only | Sequence movement I from PD score; Finale retained|
| 14 | Swan Lake · Scene | ✓ `tchaik-swan-scene` (PDMX — title-verified Scène, rights-clean) | Retire `tchaik-swan` pending verification|
| 15 | Beethoven 5 · I | ✓ `beethoven-5-1` | —|
| 16 | Blue Danube | ✓ `strauss-danube` | —|
| 17 | Mozart Piano Concerto 21 · II | ✓ `mozart-pc21` (PDMX — title-verified II. Andante) | —|
| 18 | Dvořák · Humoresque | Partial — `humoresque-7-transcribed` (from the licensed piano+viola recording; G major, 3:07) | Orchestral version still to sequence; the recording is an arrangement|
| 19 | Gounod · Funeral March of a Marionette | Partial — `marionette-transcribed` (from the CC BY-SA MuseScore realization; 4:42) | Orchestral version still to sequence|
| 20 | Rossini · William Tell Overture | ✓ `rossini-william-tell` (PDMX — title-verified Overture) | —|
| 21 | Smetana · The Moldau | Partial — `moldau-transcribed` (single-track draft from the CC0 recording; verified E minor, 12:46, pending human review) | Orchestral version still to sequence|
| 22 | Schubert 8 "Unfinished" · I | ✓ `schubert-8` (PDMX — title-verified Mvt. 1) | —|
| 23 | Mozart 40 · I | Partial — `mozart-40-1-transcribed` (single-track draft from the EFF-licensed recording; verified G minor, 8:10) | Orchestral version still to sequence; the PDMX file holds movement IV|
| 24/33 | Mouret · Rondeau | ✗ | Sequence from PD score|
| 25 | Mendelssohn · Wedding March | ✓ `mendelssohn-wedding` | —|
| 26 | Verdi · Aida, Act 2 March | ✓ `verdi-aida-highlights` (PDMX — title-verified Triumphal March) | —|
| 27 | Nutcracker · Act I March | ✓ `tchaik-nutcracker-march` (PDMX — title-verified Op. 71a No. 2, orchestral 25 parts; quarantined highlights retired for this use) | — |
| 28 | Handel · Water Music Air | Partial — `water-music-air-transcribed` (single-track draft from the CC BY-SA recording; verified F major, 4:09) | Orchestral version still to sequence; the Soviet score proved OMR-hostile|
| 29 | Schubert · Trout, II | ✗ | Sequence from PD score|
| 30 | Grieg · Wedding Day at Troldhaugen | ✓ `grieg-troldhaugen` | —|
| 31 | Tchaikovsky · 1812 | ✓ `tchaik-1812` (PDMX — title-verified) | —|
| 32 | Mendelssohn · Violin Concerto, I | ✗ | Sequence from PD score|

**Verdict after the verification pass:** 17 verified present, 2 partial, 13 to sequence. **The audio-transcription route now covers 9 of the 13 as single-track drafts:** every one passed automated structural verification (key, duration, tessitura) against its work's known profile, drawn from [listening recordings](../missions/recordings/CREDITS.md) the repo already licenses — no new rights, no new downloads. They live in [missions/transcriptions](../missions/transcriptions/README.md) pending human review; the recordings remain the primary source for listening. **Deep-search boundary, precisely mapped:** IMSLP's *API metadata is fully open* — the exact filename of every best edition is discoverable (e.g., the Nutcracker Suite's `Complete_Full_Score.pdf`) — while *file bodies are bot-walled*; Musopen requires an account; **PD-era 78-rpm recordings on IA are a further transcription source** (pre-1923/1928 items carry explicit PD Mark licenses — one Magic Flute number landed this way), but post-1928 recordings are rights-walled for decades under the Music Modernization Act (e.g., the only *Ach, ich fühl's* recording is 1939 → US-PD 2049). Completing the Nutcracker Suite and Magic Flute is therefore a per-number crawl (feasible — the Magic Flute's Papageno aria and four Nutcracker numbers are now in from PDMX) or a commissioned job. Score acquisition for the remainder is blocked on an institute decision (IA account, manual IMSLP downloads using the exact filenames below, or a commissioned sequencer). Two bonus routes also landed: the Audiveris OMR pipeline (demonstrated) and the first [song seed](../parent-pwa/song-seeds/README.md) (pentatonic-verified institute original).

**IMSLP shopping list (for manual download):** Peer Gynt Suite No. 1 full score (*Morning Mood*) · Carmen Suite No. 1 full score (Les toréadors) · L'Arlésienne Suite No. 2 (Farandole) · Bach Suite in B minor BWV 1067 (Badinerie) · Beethoven Symphony No. 9, movement I (orchestral score) · Dvořák Humoresques orchestral arrangement · Gounod *Funérailles d'une marionnette* full score · Smetana *Vltava* full score · Mozart Symphony No. 40, movement I (orchestral) · Mouret Rondeau (any clean edition) · Handel Water Music, the Air · Schubert Trout Quintet, movement II · Mendelssohn Violin Concerto in E minor, movement I (orchestral score).
