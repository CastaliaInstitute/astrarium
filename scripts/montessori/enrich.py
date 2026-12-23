#!/usr/bin/env python3
"""Expand the complete site registry into reviewable Montessori/Waldorf proposals.

No automatically generated activity is certified, scored or learner-approved.
"""
from __future__ import annotations
import json
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REGISTRY = ROOT / "parent-pwa/heritage/montessori-expeditions.json"
SUMMARY = ROOT / "parent-pwa/heritage/montessori-coverage.json"
REVIEW = ROOT / "scripts/montessori/reviews.json"
RESEARCH = ROOT / "scripts/montessori/site-research.json"
WEIGHTS = {
    "siteAuthenticity": 15, "pedagogicalIntegrity": 15,
    "accuracy": 15, "activeLearning": 10, "developmentalFit": 10,
    "culturalEcologicalRespect": 10, "controlOfError": 7,
    "astrariumIntegration": 7, "accessibility": 6, "documentation": 5
}
GATES = ("sourcesVerified", "factualReview", "culturalEcologicalReview",
         "pedagogicalReview", "prototypeTested", "accessibilityReview", "permissionsVerified")
WALDORF = {
    "architecture": [
        ("Sketch the site's forms", "Draw the documented forms from observation, then explore rhythm and proportion.", "drawing"),
        ("Build a handcraft structure", "Make a small model using locally appropriate materials, without claiming historical authenticity.", "handcraft"),
        ("Tell a sourced place story", "Retell a documented episode, identifying historical evidence and imaginative additions.", "story"),
        ("Move through architectural rhythm", "Explore repetition and spatial patterns through gesture and movement.", "movement")],
    "ecology": [
        ("Paint a habitat's seasons", "Observe sourced seasonal changes and create a four-season watercolor sequence.", "painting"),
        ("Tell an ecological interdependence story", "Create a clearly fictional narrative grounded in documented organisms.", "story"),
        ("Make a habitat textile or model", "Use natural fibers or paper to represent habitat structure without collecting protected materials.", "handcraft"),
        ("Move through an organism's life cycle", "Express documented life-cycle stages through age-appropriate movement.", "movement")],
    "geology": [
        ("Paint a landscape in layers", "Observe and depict sourced landform colors and shapes with layered pigments.", "painting"),
        ("Sculpt a landform", "Model the site's documented landform in clay and compare its profile.", "handcraft"),
        ("Tell the landscape's deep-time story", "Create an imaginative framing around an accurate, sourced geological sequence.", "story"),
        ("Move like erosion", "Use movement to express slow weathering and transport, then distinguish metaphor from mechanism.", "movement")],
    "water": [
        ("Paint the watershed", "Paint documented watercourses from highlands to outlet.", "painting"),
        ("Build a flowing-water model", "Create a small safe tabletop water model with reusable materials.", "handcraft"),
        ("Tell a water-cycle story", "Narrate a fictional droplet's journey consistent with local hydrology.", "story"),
        ("Move through the water cycle", "Express evaporation, condensation and precipitation through group movement.", "movement")],
    "astronomy": [
        ("Paint the changing sky", "Observe or use documented sky views to paint dawn, noon, dusk and night.", "painting"),
        ("Craft a shadow dial", "Construct a safe model sundial and compare shadows at different times.", "handcraft"),
        ("Tell a sky-observation story", "Explore the history of observations with verified attribution, avoiding invented cultural claims.", "story"),
        ("Move the solar cycle", "Use group movement to express Earth rotation and revolution.", "movement")],
    "history": [
        ("Sketch documented artifacts", "Make observational drawings from licensed records and label uncertainties.", "drawing"),
        ("Craft a historical material study", "Practice a general material technique without impersonating a community's sacred practice.", "handcraft"),
        ("Retell a sourced history", "Narrate a verified historical account while clearly distinguishing imaginative framing.", "story"),
        ("Create a historical time ribbon", "Use color and rhythm to represent documented periods and changes.", "movement")]
}

def grade(review):
    """Return no grade unless evidence and all mandatory gates are complete."""
    if not isinstance(review, dict):
        return {"status": "unreviewed", "score": None, "grade": None}
    scores = review.get("scores", {})
    if set(scores) != set(WEIGHTS) or any(type(scores[k]) not in (int, float) or not 0 <= scores[k] <= 5 for k in WEIGHTS):
        return {"status": "incomplete", "score": None, "grade": None}
    value = round(sum(WEIGHTS[k] * scores[k] / 5 for k in WEIGHTS), 2)
    gates = review.get("gates", {})
    if not all(gates.get(k) is True for k in GATES):
        return {"status": "blocked", "score": value, "grade": None}
    if not review.get("reviewer") or not review.get("reviewedAt") or not review.get("evidence"):
        return {"status": "incomplete", "score": value, "grade": None}
    letter = "A+" if value >= 95 else "A" if value >= 90 else "B+" if value >= 85 else "B" if value >= 75 else "C" if value >= 65 else "Revise"
    return {"status": "reviewed", "score": value, "grade": letter}

def enrich():
    registry = json.loads(REGISTRY.read_text())
    reviews = json.loads(REVIEW.read_text()) if REVIEW.exists() else {}
    assert sum(WEIGHTS.values()) == 100
    researched = json.loads(RESEARCH.read_text())["sites"] if RESEARCH.exists() else {}
    seen = set()
    for site in registry["sites"]:
        assert site["id"] not in seen
        seen.add(site["id"])
        theme = site["theme"]
        if theme not in WALDORF:
            raise ValueError(f"Unknown theme: {theme}")
        site["themes"] = [theme]
        site["curriculumVersion"] = 2
        site["pedagogies"] = ["Montessori", "Waldorf"]
        site["siteEvidenceStatus"] = "needs-verification"
        site["sourceStatus"] = "catalog-reference-only"
        site["activityCount"] = 8
        feature = site.get("feature") or site["name"]
        for item in site["activities"]:
            item["pedagogy"] = "Montessori"
            item["pedagogicalBasis"] = "Concrete-to-abstract work with observation and independent control of error"
            item["siteObservation"] = f"Observe a documented feature of {feature} before attempting this activity."
            item["review"] = grade(reviews.get(item["id"]))
        for n, (title, task, medium) in enumerate(WALDORF[theme], start=5):
            aid = f"{site['id']}:{n}"
            site["activities"].append({
                "id": aid, "title": title, "pedagogy": "Waldorf",
                "pedagogicalBasis": "Artistic, narrative, rhythmic or handwork-based experiential learning",
                "primitive": medium, "materials": {
                    "painting": "Watercolors, paper and brushes", "drawing": "Pencils and paper",
                    "handcraft": "Clay, paper, natural fibers or reusable model materials",
                    "story": "Story cards, drawing materials and source notes",
                    "movement": "Clear floor space and visual movement cues"
                }[medium],
                "procedure": task,
                "siteObservation": f"Use verified observations of {feature}; do not invent site-specific cultural traditions.",
                "ageProgression": site["activities"][0]["ageProgression"],
                "reflection": "Compare the artistic or narrative representation with observed evidence and label imaginative elements.",
                "siteEvidenceStatus": "needs-verification",
                "simulationStatus": "proposed",
                "culturalReviewRequired": site["origin"] == "unesco" and site["category"] != "Natural",
                "review": grade(reviews.get(aid))
            })
        if site["origin"] == "unesco" and site["siteId"] in researched:
            dossier = researched[site["siteId"]]
            assert dossier["siteName"].casefold() in site["name"].casefold() or site["name"].casefold() in dossier["siteName"].casefold(), site["id"]
            site["research"] = {"status": dossier["status"], "evidence": dossier["evidence"]}
            for proposed in dossier["activities"]:
                target = next(a for a in site["activities"] if a["pedagogy"] == proposed["pedagogy"] and not a.get("researchBacked"))
                target.update({k: v for k, v in proposed.items() if k != "pedagogy"})
                target["researchBacked"] = True
                target["siteEvidenceStatus"] = "official-source-linked-needs-review"
        assert len(site["activities"]) == 8
        if site["reviewStatus"] == "hold":
            for item in site["activities"]:
                item["review"] = {"status": "blocked", "score": None, "grade": None}
        site["approvedActivityCount"] = sum(x["review"].get("grade") == "A+" for x in site["activities"])
    assert all(len(x["activities"]) == 8 for x in registry["sites"])
    registry["schemaVersion"] = 2
    registry["reviewCriteria"] = WEIGHTS
    registry["mandatoryGates"] = list(GATES)
    REGISTRY.write_text(json.dumps(registry, ensure_ascii=False, separators=(",", ":")) + "\n")
    summary = json.loads(SUMMARY.read_text())
    summary.update({
        "schemaVersion": 2, "proposedActivities": len(registry["sites"]) * 8,
        "montessoriCandidates": len(registry["sites"]) * 4,
        "waldorfCandidates": len(registry["sites"]) * 4,
        "approvedAPlusActivities": sum(x["approvedActivityCount"] for x in registry["sites"]),
        "reviewStatusCounts": dict(Counter(a["review"]["status"] for s in registry["sites"] for a in s["activities"])),
        "reviewStandard": "scripts/montessori/REVIEW_STANDARD.md",
        "researchedSites": sum(bool(s.get("research")) for s in registry["sites"]),
        "researchedActivities": sum(a.get("researchBacked", False) for s in registry["sites"] for a in s["activities"])
    })
    SUMMARY.write_text(json.dumps(summary, indent=2) + "\n")
    print(json.dumps(summary, indent=2))

if __name__ == "__main__":
    enrich()
