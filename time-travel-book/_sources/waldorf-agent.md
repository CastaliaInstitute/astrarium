# wAldorf — the teller's assistant

[Waldorf storytelling guidelines](waldorf-storytelling.md#supplanting-the-canned-story) · [Story kits](../parent-pwa/story-kits/README.md) · [Feedback and telemetry](feedback-telemetry.md)

wAldorf is an AI agent that assists a live teller during a mission story. It is not an autonomous storyteller. This document is the v0 design; the [guidelines](waldorf-storytelling.md#a-machine-does-not-tell-the-story) define the exception path it operates under.

## What wAldorf is

A **teller's assistant**. The kit is the state machine; the agent fills the seams.

- It selects beat order and pacing from the kit's beats, following operator cues.
- It speaks lines drawn from the kit's fixed, reviewed line table — never composing freeform text addressed to a child.
- It connects beats using a **closed template grammar**: connective sentences whose slots are filled only by kit assets (a character name, a setting, a prop, a habit). The grammar is part of the kit and reviewed with it.
- It varies middles only from a kit's **approved variant pool** — passages drafted upstream (an LLM may draft candidates) and confirmed by a human author before the agent ever uses them.
- It never answers a child's questions directly. A child's question is surfaced to the balcony for the adult to answer.

## Told, not read — what this demands of wAldorf

Waldorf teachers tell stories by heart, never from a page. The telling is carried in breath and gaze; the eyes stay free for the children; and stories model that humans carry them. A machine speaking fixed lines is therefore neither telling nor reading — it is playback. Three consequences:

- **The telling is the teacher's act.** wAldorf's voice budget stays minimal: character lines, variant passages, only when the operator cedes a seam. Connective narration — the actual telling — remains live-human by default.
- **The kit never enters the child's view.** No text, script or reading face on stage, in every script system. The kit lives on the [balcony](#the-balcony-operator-console-adult-side).
- **Rehearsal mode (adult side only).** wAldorf holds the kit and helps a teacher interiorize a story: it offers the beat skeleton, holds the pauses so the teacher practices living inside them, and notes where a rehearsal departed the frame. The teacher never performs with the agent's voice; they leave rehearsal able to tell it by heart. Rehearsal transcripts are the teacher's own — used to build skill, never shown to children, never scored.

## What wAldorf never does

| Rule | Reason |
|---|---|
| No freeform generation addressed to a child | Unreviewable content; the one gate nothing else can replace |
| No memory of any child, across visits or within a room | The privacy design forbids person profiles; wAldorf adapts to operator cues and the room, never to a child |
| No assessment, scores or progress of any child | "Never score a child" |
| No operation without an adult in the room | The operator is the teller's interface and the safety boundary |
| No unlogged telling | Every telling produces a room-level transcript (no child data) for weekly adult review |
| No deployment where provider terms prohibit it | Most LLM providers restrict under-13 use; operator-level consent and age gating are deployment responsibilities |

## Architecture (v0)

```
operator console ──cues──▶ wAldorf agent ──tool calls──▶ kit loader
     │                          │                          (kit JSON, variant pool)
     │                          ▼
     │                    closed template grammar
     │                          ▼
     └────adult voice or──── character TTS (kit voices only)
          recorded phrases            ▼
                                 the room
```

- **Inputs the agent receives:** kit id, stage, room language(s), operator cues ("child tapped", "quieter", "again"), elapsed time within the telling. Nothing about children — no names, no history, no observations.
- **Tools:** `load_kit`, `next_beat`, `speak_line(lineId, language)`, `choose_variant(variantId)`, `hold(pause)`, `hand_over`. Tools are the only way output reaches the room.
- **Output constraint:** every utterance is either a kit line, a variant-pool passage, or a template-grammar sentence with kit-asset slots. The agent's generation layer proposes, a validator disposes: any utterance failing schema validation is dropped and replaced by the kit's next fixed line. The agent additionally refuses any line whose kit status is `needs-speaker-confirmation` or `draft` — those belong to a confirmed human teller only, never to the agent's voice.
- **Voices:** characters speak recorded phrases (human-recorded where confirmed; character TTS with a declared voice profile where not). The teller's own connective narration stays live-human by default; wAldorf may fill only when the operator cedes a seam.

## The balcony (operator console, adult side)

Named for the two old critics who watch the whole show from a box and speak up only when needed. The adults are not inside the story; they sit apart and hold the boundaries.

- Session controls: start/stop telling, cues, pause, **kill switch** (instant stop, kit's fixed ending line plays, projection fades).
- Live transcript view (room-level, no child data).
- Weekly review: transcripts are room-level session notes; they join the [session-notes](../parent-pwa/session-notes.html) evidence stream and the [telemetry](feedback-telemetry.md) aggregates.

## The agent's face: the Professor

wAldorf is not a disembodied voice. It speaks through a puppet character — a Professor in the [recurring cast](first-flights-world.md#the-recurring-cast) tradition, built on the Einstein puppet.

| Friend | A recognizable habit | A change a child might notice later |
|---|---|---|
| The Professor | Holds up one finger before speaking, and asks the question the room is already thinking. | Waits for a child to answer before finishing his own sentence. |

- **Attribution.** The agent's speech is the character's speech. Recorded phrases where confirmed; a declared character voice otherwise. The puppet is the character; the agent is only its voice.
- **Home ground.** The [science missions](instrument-activities.md#astrarium-science-missions), especially *Space and time bend* — the Professor asks for the ribbon, the orbit, the second lamp. He never explains; he asks, then waits.
- **Rights.** Einstein's likeness as a historical figure needs a permissions check before any shipped character (the estate's licensors are active). The attached product photo is rights-unverified and stays out of the repository. Use a purchased physical puppet performed live, or add the Professor to the [printable marionettes](first-flights-marionettes.md) so the institute owns its artwork.

## Gates wAldorf itself must pass

wAldorf is a mission component and matures under the [same review standard](../scripts/montessori/REVIEW_STANDARD.md). Its own review record must additionally show:

1. **Content lock:** every line, variant and template the agent can speak was reviewed before deployment; schema validation demonstrably drops non-conforming output.
2. **No-child-data audit:** inputs, memory and logs contain nothing attributable to a child.
3. **Telling trial:** an observed telling with the operator present, using the [room trial record](first-flights-pilots.md#room-trial-record).
4. **Voice provenance:** recorded voices credited; TTS voices declared.
5. **Human confirmation** of the review record.

## Weighed against passive video

The honest comparison is not wAldorf against the ideal telling. It is wAldorf against what rooms actually do today.

| Concern | Passive video | wAldorf under guardrails |
|---|---|---|
| Agency | Fake contingency: nothing changes when the child acts | Real contingency: a tap or gesture changes the scene, visibly |
| Adult presence | Sold on adult absence | Structurally requires an operator; creep is the risk to police |
| Child data | Adtech profiles, watch histories, engagement optimization | No person profiles, no persisted sessions, aggregates only |
| Content bounds | Algorithmic infinite feed | Reviewed kits and variant pools; no rabbit hole |
| Standardization | Total | Seams stay live: order, voice, pace differ by room and visit |
| Overstimulation | Often engineered for arousal | Pacing belongs to the room |
| Attachment | Engineered parasocial bonds (worse) | Bounded by no-memory and the balcony |
| Evaluation | None | Room trials and transcripts — slow but real |

**The mode argument.** Waldorf's objection to TV is not pixels; it is that finished images do the imagining for the child. The ladder runs: live oral telling → puppet and voice over a still scene → video. wAldorf occupies the middle tier, not the bottom one. The [kit](../parent-pwa/story-kits/README.md) scenery is still; the voice is a character's; the imagery stays with the child.

**What does not improve:** the attribution risk (the puppet seems to listen — new, and the first thing trials must watch), real-time failure modes video never has, and the early state of the evidence curve compared with decades of video research. Guardrails are how wAldorf earns a trial; the trial, not the argument, is what settles it.

## Build order

1. Extend the [kit schema](../parent-pwa/story-kits/README.md) with `connectiveTemplates` and `variants` (each variant: draft → author-confirmed status).
2. Operator console page: cues, kill switch, transcript view.
3. Agent runtime: tool loop over the kit, schema-validated output, transcript log.
4. Trial with Rabbit and the Drum — the kit already exists and its [review record](review-records/rabbit-and-the-drum.md) is drafted; the agent telling becomes the tested-interaction evidence path.
