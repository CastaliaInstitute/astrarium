# Mission feedback and telemetry

[Waldorf storytelling guidelines](waldorf-storytelling.md) · [Grading ledger](waldorf-storytelling.md#grading-the-weekly-missions) · [Room trial record](first-flights-pilots.md#room-trial-record)

Feedback answers two different questions. **Which missions did rooms actually open?** is a product question; anonymous event counts answer it. **How did children actually interact?** is a pedagogical question; only an adult in the room can answer it, in narrative, anonymously. The system below keeps those loops separate and enforces the project rule: **track the missions, never the children.**

## What is never collected

No names, ages, photos, video, audio, microphone data, body-tracking frames, device identifiers, IP-tracked profiles, free text from a child, or per-child scores. No person profiles exist in any store. The session ID is random per visit and never persisted, so no two visits can be linked to one child, one family or one room.

## The two feedback loops

| Loop | Question | Mechanism | Who sees it |
|---|---|---|---|
| Mission telemetry | Which missions opened, how long rooms kept them, which controls were used | `parent-pwa/telemetry.js` — allowlisted events only | Deployment operator, aggregate only |
| Session notes | How the interaction actually went | `parent-pwa/session-notes.html` — adult-entered, anonymous, room-trial lenses | Educators; shared with parents as narrative by choice |

### Loop 1 — mission telemetry (`telemetry.js`)

- **Consent is operator-level.** An adult enables telemetry for the room or deployment with `localStorage.astrarium-telemetry = {"enabled":true,"endpoint":"https://…"}`. Children are never prompted, tracked or told apart.
- **Allowlisted events only.** `mission_open`, `activity_open`, `control_use`, `observation_saved`, `error`, `session_end` (duration reported only in coarse buckets: under 2m, 10m, 30m, longer). Properties are reduced to coarse keys (`mission`, `site`, `control` …), truncated to 64 characters.
- **Local-first.** With no endpoint and no PostHog, events stay in an in-memory buffer for the visit and vanish on reload. `telemetry.dumpLocal()` lets an adult copy the buffer before leaving.
- **PostHog, if used, is configured profile-free.** Self-hosted PostHog (or an EU-hosted cloud project) with:

```js
posthog.init(KEY, {api_host: HOST,
  autocapture: false,          // no automatic element tracking
  capture_pageview: false,     // no page-view profiling
  persistence: 'memory',       // nothing survives the visit
  person_profiles: 'never',    // no person identity is created
  session_recording: false});  // no screen recording
```

- **Retention.** Raw events are deleted after 90 days; only aggregates persist. Delete is enforced at the ingest service, not by convention.

### Loop 2 — session notes (`session-notes.html`)

The adult side of the [room trial record](first-flights-pilots.md#room-trial-record). One form mirrors the seven observation lenses (Understanding, Agency, Concentration, Transfer, Imagination, Access and comfort, Decision). Notes are stored locally on the educator's device (capped, deletable) and exported manually as JSON or Markdown that can be attached to a [review record](review-records/rabbit-and-the-drum.md) as learner-observation evidence. Saving a note emits only the allowlisted `observation_saved {mission}` event.

**A designed trial is not a recorded one.** This form is how a trial becomes recorded evidence, which is the open gate on every review record.

## Parents

**Parents may not track children through this system, and the system cannot enable it.** There is no per-child identity anywhere in the pipeline: telemetry has no person profiles, session IDs never persist, and session notes are anonymous narratives by design. If a parent asks to see their child's data, the honest answer is that none exists.

Parents receive visibility through the legitimate channels instead:

- **Presence.** The projector sits in the room; watching a session live is the primary feedback channel and always has been.
- **Narrative observations.** Educators may share anonymous room narratives with families, in the spirit of early-childhood observation notes — descriptions of the room's play, never a child's report card.
- **Aggregate usage.** Room-level facts (which missions opened most, average session length) are available to any adult on request; they contain nothing attributable.

Why this is firm: per-child parent tracking would contradict the adopted [pedagogy](wordless-missions.md#what-the-child-experiences) ("No performance tracking or hidden scores", "Never score a child"), change how children play, create perpetual data-protection obligations under COPPA/GDPR-K, and substitute a dashboard for the adult attention the method depends on. A parent's wish to know how their child is doing is legitimate — and is answered by narrative, not surveillance.

## Wiring status

| Page | Wired | Events |
|---|---|---|
| `heritage/discovery.html` | Yes | `mission_open` on load, `activity_open` when a card is expanded |
| Other mission pages | Not yet | Add the script include and `telemetry.event(…)` calls per page |

## Where the numbers land

When a deployment sets an endpoint, events go to the existing catalog worker — no new infrastructure:

```json
{ "enabled": true, "endpoint": "https://astrarium.castalia.institute/api/v1/telemetry" }
```

- **Ingest** — `POST /api/v1/telemetry` accepts batches of 1–100 records. The server re-validates every record against the same allowlist (`cloudflare/catalog-worker/src/index.ts`, `telemetryRules` export) and stores only coarse fields into a D1 table; unknown keys are dropped server-side, never stored.
- **Summary** — `GET /api/v1/telemetry/summary` returns aggregates only: events, missions opened, activities opened, controls used, session-length buckets, error kinds. No sessions, no timestamps, nothing attributable.
- **Metrics page** — `parent-pwa/mission-metrics.html` renders the summary for the operator: which missions rooms open, which controls they use, where errors cluster.
- **Retention** — a scheduled worker deletes raw events older than 90 days; aggregates persist.
- **Enable** — apply the D1 migration `0003_mission_telemetry`, then `wrangler deploy`.

## Not adopted: PostHog

PostHog's value depends on person-level analysis over time, which this system forbids. Under the profile-free constraint, what remains is counts of anonymous events — a SQL query, not an analytics platform. Self-hosting an analytics stack to count anonymous events, or sending children's-adjacent data to a third-party processor, buys dashboard capability the privacy design cannot use. Revisit only if the institute someday runs many deployments and wants cross-deployment experiments; the client's `sendBeacon`-to-any-endpoint design makes that a config change, not a rewrite.
