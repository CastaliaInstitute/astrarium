#!/usr/bin/env python3
"""Build-gating tests for full UNESCO/National Park curriculum coverage."""
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
from build import parks
from enrich import WEIGHTS, GATES, grade

registry = json.loads((ROOT / "parent-pwa/heritage/montessori-expeditions.json").read_text())
summary = json.loads((ROOT / "parent-pwa/heritage/montessori-coverage.json").read_text())
catalog = json.loads((ROOT / "parent-pwa/heritage/catalog.json").read_text())
sites = registry["sites"]
expected = {f"unesco:{s['id']}" for s in catalog} | {f"nps:{s['id']}" for s in parks()}
actual = {s["id"] for s in sites}
assert expected == actual, f"Missing: {expected-actual}; unexpected: {actual-expected}"
assert len(sites) == len(expected)
assert registry["schemaVersion"] == 2
assert sum(WEIGHTS.values()) == 100
assert len(GATES) == len(set(GATES))
all_activities = [a for site in sites for a in site["activities"]]
ids = [a["id"] for a in all_activities]
assert len(ids) == len(set(ids))
for site in sites:
    assert len(site["activities"]) == 8, site["id"]
    assert sum(a["pedagogy"] == "Montessori" for a in site["activities"]) == 4
    assert sum(a["pedagogy"] == "Waldorf" for a in site["activities"]) == 4
    assert site["publicationStatus"] == "draft"
    assert site["reviewStatus"] in ("hold", "needs-site-review")
    if site["reviewStatus"] == "hold":
        assert all(a["review"]["grade"] is None for a in site["activities"])
    for a in site["activities"]:
        assert a["siteEvidenceStatus"] in ("needs-verification", "official-source-linked-needs-review")
        assert a["review"]["grade"] is None or a["review"]["status"] == "reviewed"
assert summary["proposedActivities"] == len(all_activities)
assert summary["totalSites"] == len(sites)
research = json.loads((ROOT / "scripts/montessori/site-research.json").read_text())["sites"]
assert len(research) >= 16
assert all(f"unesco:{sid}" in expected for sid in research)
assert summary["researchedSites"] == len(research)
assert summary["researchedActivities"] == 2 * len(research)
assert all(all(a["review"]["grade"] is None for a in site["activities"]) for site in sites if site.get("research"))
assert grade(None)["grade"] is None
perfect = {"scores": {k: 5 for k in WEIGHTS}, "gates": {k: True for k in GATES},
           "reviewer": "test", "reviewedAt": "2026-01-01", "evidence": ["test-evidence"]}
assert grade(perfect)["grade"] == "A+"
assert grade({**perfect, "gates": {}})["grade"] is None
assert grade({**perfect, "evidence": []})["grade"] is None
print(f"PASS: {len(sites)} sites, {len(all_activities)} candidate activities, no unreviewed A+ awards")
