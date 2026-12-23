# Astrarium Heritage Curriculum — A+ review standard

## Goal
Build site-specific Montessori and Waldorf activities for **every UNESCO World Heritage property and every National Park / National Monument in Astrarium's catalog**, with full source and implementation traceability. Catalog completeness and lesson quality are separate measures.

## Pedagogical distinction
Montessori: concrete-to-abstract learning, purposeful independent work, sensorial discrimination, control of error, cosmic education.
Waldorf: developmentally appropriate narrative, art, movement, rhythm, handwork and imagination.
Label each activity as Montessori, Waldorf, or intentional hybrid; cite the particular principles. Do not call all imaginative activities Waldorf or all interactive tasks Montessori.

## Weighted rubric (0–5 for each dimension)
| Dimension | Weight | Evidence for 5/5 |
|---|---:|---|
| Site authenticity | 15 | Unique site-specific observations and documented features; cannot simply swap in another site |
| Pedagogical integrity | 15 | Explicit, faithful Montessori/Waldorf method, with appropriate materials and sequencing |
| Scientific/historical accuracy | 15 | Primary or authoritative sources, dates, measurements, reconstruction uncertainty |
| Active learning | 10 | Observable learner investigation, manipulation, construction or creation |
| Developmental appropriateness | 10 | Differentiated 3–6, 6–9, 9–12, 12–18 paths where suitable; not all sites appropriate to all ages |
| Cultural/ecological respect | 10 | Appropriate community perspective, consent/review, conservation and visitor constraints |
| Control of error/reflection | 7 | Evidence-based feedback, physical control of error or age-appropriate reflective critique |
| Astrarium integration | 7 | Functional route into World Atlas/Nautilus/Body Atlas/simulation/tangible control |
| Accessibility | 6 | Multiple sensory/motor modalities and accessible alternatives |
| Documentation | 5 | Materials, procedure, sources, licenses, learning objectives and validation evidence |

Score = sum(weight * rating / 5), 0–100. A+ >=95; A 90–94.99; B+ 85–89.99; B 75–84.99; C 65–74.99; otherwise revise.

### Non-compensable gates
An A+ requires all of: (1) source verification, (2) no material factual errors, (3) cultural/ecological review where applicable, (4) validated pedagogical method, (5) tested functional interaction or physical prototype, (6) accessibility review, (7) appropriate permissions/licensing. A failed gate caps the grade at **Needs revision**, regardless of score. Auto-generated activity descriptions receive **Unreviewed**, never an earned letter grade.

## Site coverage requirements
- 100% of cataloged UNESCO IDs and curated National Park/Monument IDs must have a record; separate report for missing parks/monuments outside the curated route.
- Each site has a unique contextual overview, 4+ **candidate** activities, at least one Montessori and one Waldorf candidate when appropriate, and at least two distinct learning domains. Four generic auto-assigned activities do **not** meet site-specificity.
- Each approved activity has a stable ID, source URLs, pedagogical designation, age range, prerequisites, materials, independent steps, control of error/reflection, assessment evidence, accessibility alternatives, reviewer and review date.
- Sensitive sites retain existing hold restrictions and must not auto-publish activities.
- Compare related sites through cross-site concept links without erasing their differences.

## Review process
1. **Coverage:** Compare generated site IDs against catalog and route IDs.
2. **Evidence:** Identify official UNESCO/NPS sources and, for cultural sites, appropriate local/descendant-community materials.
3. **Design:** Author site-specific Montessori and Waldorf activity variants with distinct interaction modes.
4. **Pedagogical review:** Check age suitability, autonomy, material fidelity and Waldorf developmental practice.
5. **Domain review:** Check science, history, geography and uncertainty.
6. **Cultural/ecological review:** Apply hold, community consultation and visitor restrictions.
7. **Prototype:** Run the activity on target projector/touch/NFC hardware or with physical materials.
8. **Accessibility and learner test:** Observe use without unnecessary instruction; capture errors and improvements.
9. **Score and revise:** Record 10 dimension ratings, evidence links, gates, reviewer, date and version; iterate until A+.
10. **Publish:** Only approved records appear as ready-to-launch; draft and hold records remain out of child-facing discovery mode.

## Current baseline (not a quality certification)
The current `scripts/montessori/build.py` produces four candidate activities per cataloged site using one keyword-selected theme. All records are marked draft, activities proposed, and site evidence unverified. It does not produce distinct Waldorf activities, source-supported site-specific tasks, real interactions, or individual rubric scores. **Current grade: Unreviewed / not eligible for A+.** Do not fabricate numerical ratings.

## Next implementation
Implement multi-theme site profiling; merge existing Nautilus curriculum's approved lessons and holds; author source-backed Montessori and Waldorf variants; create review records and automated gate checks; build Discovery Mode launcher; verify on target hardware. Prioritize representative natural, cultural and mixed sites before bulk publication.
