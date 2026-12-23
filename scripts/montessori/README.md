# Astrarium Montessori heritage expedition registry

Run from the repository root:

```bash
python3 scripts/montessori/build.py
```

The builder reads **all** UNESCO properties in `parent-pwa/heritage/catalog.json` and all curated US National Park / National Monument stops in `scripts/national_parks_relief.py`. It writes:

- `parent-pwa/heritage/montessori-expeditions.json`: one record per destination and four proposed activities per destination.
- `parent-pwa/heritage/montessori-coverage.json`: generated counts and theme distribution.

The Pages build generates these records into the published `/lcars/heritage/` directory. IDs use `unesco:<property-id>` or `nps:<reserved-id>`, avoiding collisions.

## Pedagogical design

Each destination receives a theme selected from geology, water, astronomy, ecology, architecture, or history. Every activity specifies an interaction primitive, concrete Montessori-style materials, control of error, and four age progressions. Activities are designed as *site-linked proposals* rather than generic narrated tours. They are not yet implemented simulations.

## Review safeguards

The builder carries forward explicit hold IDs from the existing curriculum's `quiet.txt` and `extra-review.txt`. **Every generated site and activity is a draft**, even when not on hold. Cultural content, site-specific scientific claims, sources, permissions, community perspectives, accessibility and child-safety require review before public learner presentation. A UNESCO designation alone does not authorize reproducing images or reconstructions.

The UNESCO catalog and National Parks route are the source of truth. Adding a destination there causes the registry to expand automatically at the next build. This does not imply that all US National Park Service units are present in the current curated route.

## Next development steps

Build a Discovery Mode launcher that reads this registry, supports search and filters, and routes activities into Nautilus and World Atlas. Add verified site-specific questions and curated evidence for each destination. Then implement reusable Match, Order, Construct, Measure, Navigate and Experiment primitives. The current registry is curriculum infrastructure, not a substitute for those interactions.
