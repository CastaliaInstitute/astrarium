# Critical review of the Astrarium system as a whole

*2026-12-26 · Reviewer: OpenCode agent (automated draft) · Scope: the whole post-session system — deployed site, music bank, pedagogy corpus, review apparatus, agent design, operations*

## 1. What the system is now

One private repository deploying one public site (astrarium.castalia.institute via GitHub Pages from `main`), containing:

- **The flight/missions app** (`lcars/`): saucer-world, Reality View, puppet stages, episode listening cards, heritage discovery — the child-facing projection layer.
- **A 110-file MIDI bank** (was 74): the Nutcracker complete (Nos. 1–15, mix of true orchestrations and labeled arrangements), 14/21 Magic Flute numbers, 19/32 playlist tracks verified orchestral, 10 transcription drafts, 2 quarantined files — every file carrying source, license, tool and verification status.
- **A pedagogy corpus** (~15 documents): storytelling guidelines and foundations, music foundations, evidence audit, canonical policies, seasonal plan with a weekly age matrix, six pilot review records, the wAldorf agent design, telemetry policy, two public dispatches.
- **An apparatus**: story kits + validator, orchestration script, transcription pipeline (Basic Pitch), OMR pipeline (Audiveris, built from source), telemetry (no person profiles), session-notes form, accounts in progress.

## 2. System-level findings

### 2.1 The maturity inversion is the defining condition
The documentation-to-capability ratio is the system's central imbalance. Roughly fifteen documents now describe missions, stages, weeks, agent behavior and policies; meanwhile zero learner observations exist, all six pilot records cap at Needs revision, and the weekly age matrix is ~80% unbuilt rows. The system **cannot self-mature**: every remaining gate that matters (learner trials, listening review, cultural confirmation) requires a human. This is not a flaw in the work — the statuses are honest — but it means the marginal value of another document is near zero, and the marginal value of one afternoon with children is enormous. **The next session should be a room session, not a build session.**

### 2.2 A labeling regime that works — and its debt
The session's best engineering habit: nothing unverified enters child-facing reach silently. The catches prove it (four wrong PDMX files retired; two more quarantined; a wind-band medley unmasked as "Peer Gynt"; a pop arrangement unmasked as Gounod). But the debt is real: **27 music files carry open verification flags** (16 PDMX admissions with movement-level checks owed, 9 transcription drafts, 2 quarantined). The main bank and the quarantine now enforce different strictness for the same risk class — the December fix was partial. One rule should govern: *nothing plays to a child until a named human has listened to it against its source.*

### 2.3 The hybrid's unresolved center
The system is simultaneously Waldorf (imitation, rhythm, tell-by-heart, mood of the fifth), Montessori (prepared environment, hand-over), and Little-Einsteins-grammar (wish, journey, agency) — delivered through a projector the tradition distrusts. The [evidence audit](waldorf-evidence.md) is honest about the support base, but its consequences were drawn in only one place (reading). Three consequences remain undrawn:
- **No cumulative mediation rule** (policies §6 is a placeholder awaiting sign-off): the evidence supports contingency-over-passive *per scene*; nothing bounds total projected exposure per week.
- **The mood-of-the-fifth spec and the listening shelf point different directions** (reconciled in prose, not in the catalog: the under-seven shelf serves firmly tonal repertoire).
- **The grading apparatus measures craft, not learning** — and cannot measure learning by privacy design. This is stated in passing in several docs; it should be a banner on the review standard and on any published grade.

### 2.4 Governance exists as documents, not as people
The reviewer-of-record rota is now canonical (policies §9), but the rota has one named seat — the project lead — and no deputies, no schedule, no backlog tool. Every gate that says "human review" currently queues on one person who is also the only person who can run room trials, confirm arias, verify borrowings, and approve the mediation rule. **The system has a bus factor of one.** The cultural holds (Chichén Itzá, Serengeti, Uluru…) are correctly enforced but have no consultation pathway, budget, or timeline attached.

### 2.5 Operations are single-threaded and untested
- **Deploy = push to main.** There is no staging environment, no preview deployment, and the HUD fixes were verified by hand on a desktop emulation of a phone state — no automated layout regression test exists, so the next HUD change can silently re-collide the same elements.
- The working tree carried **208 dirty entries including unrelated deletions** (old artifact screenshots) of unexplained provenance; this session deployed by explicit path-staging, which is correct but fragile — the tree should be reconciled.
- The **telemetry ingest endpoint is open**: no auth, no rate limit (it does validate allowlists). Aggregate-only data makes abuse low-stakes, but a spam flood costs D1 writes; add rate limiting before public launch.
- **Credentials hygiene**: the two generated account passwords appeared once in a chat transcript. They should be moved into a password manager and the transcript treated as exposed. The IA account's email verification is still pending — the lending unblock (Vltava, Trout) is dormant until that happens.

### 2.6 The largest promised component does not exist
wAldorf — the teller's assistant — is designed in detail (policy exception, architecture, gates, balcony, rehearsal mode) and **built not at all**. The kit format that would make it safe exists; the runtime, console, and transcript review loop do not. Until built, the honest status of that document is "specification," and it should not be presented otherwise.

### 2.7 Small debts, listed for honesty
- The Magic Flute included-numbers list needs reconciliation against actual bank files (flagged in the coverage doc).
- 14 bank files are unwired — present but unreachable from the UI until a mission catalog references them.
- The pedagogy corpus has no table of contents; discovery is by cross-link.
- The FPS/resolution overlay and dev readouts ship to children's view on the deployed site.
- The complete-suite arrangement file is one register-voiced file for 8 numbers — usable, but its inner-voice balance is synthetic and it is the single most review-hungry file in the bank.

## 3. What is genuinely strong
- **Provenance end-to-end**: every file traces to source, license, tool, date; the credit ledger is current.
- **Privacy by architecture, not policy**: telemetry with no person profiles, session IDs never persisted, kits structurally unable to hold child data, the parents policy with real teeth.
- **Honesty infrastructure**: statuses that don't lie, non-fabricated grades, failure records (OMR-hostile scan, wrong-file catches, rights walls with dates).
- **The pedagogy core survived the AI question intact**: the machine holds the frame; the human holds the relationship; the room session run-sheet exists and is the system's actual critical path.

## 4. Priorities for the next phase
1. **Room sessions** — the only path to earned grades. Target: six pilots, Rabbit first, session-notes recorded.
2. **Listening review rota** — clear the 27-file verification debt (start with the quarantined two and the marionette/morning key checks).
3. **Mediation-cap decision** (policies §6) — the one open pedagogical signature.
4. **Wiring** — a mission catalog referencing the unwired files, or an explicit "bench" label.
5. **Ops hardening** — ingest rate limit, password-manager move, IA verification completion, tree reconciliation, and a staging or preview step before main.
6. **Then, and only then:** build wAldorf v0 on the kit format it was designed around.

## 5. The one-sentence review

**Astrarium has become an honest, provenance-tight, privacy-clean mission system that is one room full of children away from being a pedagogy — and every remaining mile is human, not technical.**
