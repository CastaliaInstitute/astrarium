# Story kits

[Waldorf storytelling guidelines](../docs/waldorf-storytelling.md#supplanting-the-canned-story) · [Grading ledger](../docs/waldorf-storytelling.md#grading-the-weekly-missions)

A story kit is the reviewed, fixed half of a mission story — everything a reviewer can check — with named seams left open for the live teller. Kits are authoring and review artifacts. A runtime page may consume a kit later; nothing here runs a page.

## What goes in a kit

| Part | Fixed or seam | Rules |
|---|---|---|
| `cast` | Fixed | One recognizable habit per character, played through gesture. |
| `settings` | Fixed | Each setting has a physical anchor in the room. Projection is optional scenery; never required. |
| `lines` | Fixed | One fixed text per line. Machine speech only as a recorded, reviewed phrase attributed to a character or host. Never generated live. |
| `soundtrack` | Fixed | For listening work: live instruments only, no background audio. |
| `interactions` | Fixed | Each interaction states its effect and a seated, nonvisual or nonmotor alternative. Untested proposals are marked. |
| `beats` | Fixed order of moments, open in play | Each beat names its setting, action and sound. The order of visits can change; a beat's content cannot. |
| `seams` | Open | Choices the live teller makes: order, voice, who acts, where the ending rests. |
| `review` | Fixed | Status, record path, open gates. |

## Hard rules (enforced by `scripts/check_story_kits.cjs`)

- No child data, ever: no identifiers, ages, scores, timers, rewards, captions or subtitle tracks anywhere in a kit.
- Every `line` carries an attribution and a status. Lines needing a community speaker stay `needs-speaker-confirmation` until confirmed.
- Every `interaction` carries an accessibility alternative.
- Every `beat` references an existing setting.

Check kits from the repository root:

```
node scripts/check_story_kits.cjs
```

## Exemplar

`rabbit-and-the-drum.json` — the first kit, built from the [puppet scene](../docs/wordless-missions.md#rabbit-and-the-drum), the [pilot](../docs/first-flights-pilots.md#rabbit-and-the-drum) and the [review record](../docs/review-records/rabbit-and-the-drum.md). It demonstrates the format without adding any new claims: every beat, line and interaction already exists in the reviewed docs.
