#!/usr/bin/env python3
"""Generate Astrarium site-linked Montessori-inspired expedition manifests.

Uses only repository-owned catalog data. This is a planning registry, not a
claim that simulations, cultural interpretations, or source reviews are complete.
"""
from __future__ import annotations
import ast
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CATALOG = ROOT / "parent-pwa/heritage/catalog.json"
PARK_SOURCE = ROOT / "scripts/national_parks_relief.py"
OUTPUT = ROOT / "parent-pwa/heritage/montessori-expeditions.json"
SUMMARY = ROOT / "parent-pwa/heritage/montessori-coverage.json"

# Theme-specific activities reuse a small set of interaction primitives.
# Descriptions are proposed tasks; they do not imply implemented simulations.
THEMES = {
    "architecture": [
        ("Construct a geometric model", "construct", "Constructive triangles and geometric solids", "Compare dimensions and stability with the reference model."),
        ("Investigate symmetry and proportion", "measure", "Geometric insets and measuring rods", "Compare mirrored measurements and repeated ratios."),
        ("Sequence construction stages", "order", "Sequence cards", "Check ordering against documented chronology."),
        ("Compare local building materials", "classify", "Texture tablets and material samples", "Sort by observable physical properties.")
    ],
    "ecology": [
        ("Classify habitats", "classify", "Botany and zoology nomenclature cards", "Match organisms only to documented habitats."),
        ("Construct a food web", "construct", "Animal and plant classification cards", "Trace each dependency and compare with documented ecology."),
        ("Compare environmental gradients", "measure", "Thermic tablets and measuring tools", "Compare measured or sourced conditions."),
        ("Observe seasonal change", "order", "Seasonal sequence cards", "Compare sequences with recorded seasonal patterns.")
    ],
    "geology": [
        ("Sequence rock layers", "order", "Rock specimens and grading tablets", "Compare the order with documented strata."),
        ("Model erosion", "experiment", "Sand, water and measuring vessels", "Observe erosion in the physical model and compare mechanisms."),
        ("Compare landform profiles", "measure", "Contour maps and measuring rods", "Compare profiles with sourced elevation data."),
        ("Sort geological materials", "classify", "Rock and mineral samples", "Use observable characteristics to check classifications.")
    ],
    "water": [
        ("Trace a watershed", "navigate", "Land and water forms", "Check flow directions against terrain."),
        ("Investigate water storage", "experiment", "Pouring vessels and graduated cylinders", "Compare capacity and volume."),
        ("Map water and settlement", "match", "Land and water form cards", "Compare placements with documented geography."),
        ("Compare changing water levels", "measure", "Measuring rods and level markers", "Use sourced elevations to test predictions.")
    ],
    "astronomy": [
        ("Track sunlight and shadow", "measure", "Globe, lamp and shadow markers", "Compare predicted and observed shadow direction."),
        ("Investigate the calendar", "order", "Calendar and timeline cards", "Check dates against documented astronomical relationships."),
        ("Construct a horizon model", "construct", "Geometric solids and compass", "Compare bearings with the site's location."),
        ("Observe day and night", "manipulate", "Rotating globe and lamp", "Self-correct with illumination geometry.")
    ],
    "history": [
        ("Construct a site timeline", "order", "Historical sequence cards", "Compare with documented dates and uncertainties."),
        ("Map routes and connections", "navigate", "Puzzle maps and measuring rods", "Check distances and documented routes."),
        ("Classify evidence and interpretation", "classify", "Evidence cards", "Distinguish artifacts, scholarly interpretation and conjecture."),
        ("Compare change over time", "match", "Then-and-now nomenclature cards", "Check captions and provenance against sources.")
    ]
}
RULES = [
    ("geology", r"canyon|volcan|geolog|fossil|karst|cave|mountain|cliff|dune|crater|glacier|geopark|fjord"),
    ("water", r"river|lake|wetland|marsh|delta|aqueduct|canal|irrigat|water|oasis|reef|coast|marine"),
    ("astronomy", r"observator|astronom|solar|stonehenge|calendar"),
    ("ecology", r"forest|national park|wildlife|reserve|sanctuary|biodivers|island|reef|rainforest|botanical"),
    ("architecture", r"cathedral|palace|temple|monument|city|historic centre|castle|fort|mosque|church|bridge|architecture|archaeolog|pyramid|monastery"),
]
AGES = [
    {"ages": [3, 6], "mode": "concrete", "goal": "Observe, name, sort or sequence with real materials; adult-supported site context."},
    {"ages": [6, 9], "mode": "explore", "goal": "Map, classify, construct and compare visible relationships."},
    {"ages": [9, 12], "mode": "investigate", "goal": "Measure, predict, document evidence and test a model."},
    {"ages": [12, 18], "mode": "research", "goal": "Analyze source limitations, uncertainty, systems and competing explanations."}
]

def parks():
    tree = ast.parse(PARK_SOURCE.read_text())
    node = next(n for n in tree.body if isinstance(n, ast.Assign) and any(isinstance(t, ast.Name) and t.id == "PARKS" for t in n.targets))
    result = []
    for item in node.value.elts:
        values = {kw.arg: ast.literal_eval(kw.value) for kw in item.keywords}
        result.append(values)
    return result

def choose_theme(site):
    name = site["name"].lower()
    for theme, pattern in RULES:
        if re.search(pattern, name):
            return theme
    if site.get("category") == "Natural":
        return "ecology"
    if site.get("category") == "Mixed":
        return "geology"
    return "history"

def generate(site, origin, held):
    theme = choose_theme(site)
    sid = str(site["id"])
    review = sid in held if origin == "unesco" else False
    return {
        "id": f"{origin}:{sid}",
        "siteId": sid,
        "name": site["name"],
        "origin": origin,
        "category": site.get("category", site.get("designation", "Unknown")),
        "countries": site.get("countries", [site.get("country", "")]),
        "location": site.get("location", [site.get("latitude"), site.get("longitude")]),
        "feature": site.get("feature"),
        "theme": theme,
        "reviewStatus": "hold" if review else "needs-site-review",
        "publicationStatus": "draft",
        "source": ("https://whc.unesco.org/en/list/" + sid + "/") if origin == "unesco" else None,
        "activities": [
            {
                "id": f"{origin}:{sid}:{n+1}",
                "title": title,
                "primitive": primitive,
                "materials": materials,
                "controlOfError": correction,
                "ageProgression": AGES,
                "simulationStatus": "proposed",
                "siteEvidenceStatus": "needs-verification",
                "siteSpecificQuestion": f"How can we investigate {title.lower()} at {site['name']}?",
                "culturalReviewRequired": site.get("category") != "Natural" if origin == "unesco" else False
            }
            for n, (title, primitive, materials, correction) in enumerate(THEMES[theme])
        ]
    }

def review_holds():
    # Existing curriculum builder uses explicit holds. Preserve them if present.
    path = ROOT / "scripts/curriculum/quiet.txt"
    extra = ROOT / "scripts/curriculum/extra-review.txt"
    ids = set()
    for p in (path, extra):
        if p.exists():
            for line in p.read_text().splitlines():
                if line.strip() and not line.lstrip().startswith("#"):
                    ids.add(line.split()[0])
    return ids

def main():
    heritage = json.loads(CATALOG.read_text())
    park_sites = parks()
    ids = [str(s["id"]) for s in heritage]
    assert len(ids) == len(set(ids)), "Duplicate UNESCO site IDs"
    assert len({p["id"] for p in park_sites}) == len(park_sites), "Duplicate park IDs"
    held = review_holds()
    entries = [generate(s, "unesco", held) for s in heritage]
    entries += [generate(s, "nps", held) for s in park_sites]
    assert len(entries) == len(heritage) + len(park_sites)
    assert all(len(e["activities"]) == 4 for e in entries)
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps({"schemaVersion": 1, "status": "draft", "sites": entries}, ensure_ascii=False, separators=(",", ":")) + "\n")
    from collections import Counter
    summary = {
        "schemaVersion": 1,
        "status": "draft",
        "unescoSites": len(heritage),
        "nationalParkAndMonumentStops": len(park_sites),
        "totalSites": len(entries),
        "proposedActivities": sum(len(e["activities"]) for e in entries),
        "reviewHolds": sum(e["reviewStatus"] == "hold" for e in entries),
        "themeCounts": dict(Counter(e["theme"] for e in entries)),
        "note": "Auto-assigned themes are candidate lessons. All site-specific claims, cultural interpretations, licensing and age appropriateness require review before publication."
    }
    SUMMARY.write_text(json.dumps(summary, indent=2) + "\n")
    print(json.dumps(summary, indent=2))

if __name__ == "__main__":
    main()
