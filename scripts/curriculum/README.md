# Nautilus curriculum

Source for the offline teacher edition in artifacts/curriculum. The ID key is the UNESCO property ID from parent-pwa/heritage/catalog.json. The build reads existing Mission-plans.json and Episode-missions.json from artifacts/docents, plus the room activities in docs/instrument-activities.md. It preserves earlier review holds.

Run from the repository root with Node, Python 3, Playwright with Chrome, and Poppler installed.

    python3 scripts/curriculum/build.py
    node scripts/curriculum/check.cjs
    node scripts/curriculum/print.cjs
    python3 scripts/curriculum/verify.py

Update places.txt for new properties. Use one unique tabletop cue and one teaching pattern per property. Review sensitive content separately. Keep the 11 authored stories, initial desk ratings and revisions aligned by ID. Changes to catalog size require checking and updating the explicit coverage assertions and printed front matter. The offline teacher edition contains an embedded local adaptation of the same Mozart edition as the puppet theatre. It does not fetch recordings.

To distribute after verification, zip the HTML, PDFs, CSVs, JSON and Start-here.txt together. No individual review records belong in the distribution.
