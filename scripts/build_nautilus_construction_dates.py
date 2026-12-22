#!/usr/bin/env python3
"""Extract explicit construction dates from English UNESCO descriptions."""
import argparse
import html
import json
import re
from pathlib import Path

CENTURY = r"\d{1,2}(?:st|nd|rd|th)(?:\s*[-–]\s*\d{1,2}(?:st|nd|rd|th))?\s+centur(?:y|ies)"
YEAR = r"(?:[1-9]\d{2,3}(?:\s*[-–]\s*[1-9]\d{2,3})?|\d{1,2},\d{3}(?:\s*[-–]\s*\d{1,2},\d{3})?)"
ERA = r"(?:\s+(?:BCE?|CE|AD))?"
CONSTRUCTION = re.compile(
    rf"\b(?P<event>first built|built|construction began|construction started|"
    rf"constructed|erected|founded)\s+(?:in\s+[^,.]{{1,25}}\s+)?"
    rf"(?:between\s+|in\s+|around\s+|about\s+|circa\s+|during\s+|from\s+)?"
    rf"(?:the\s+)?(?P<date>{CENTURY}{ERA}|{YEAR}(?:\s+years ago|{ERA}))(?![\w,]|\s+(?:years? (?:before|after|later)|metres|meters))",
    re.IGNORECASE,
)
# The source text describes these dates with wording outside the extraction pattern.
VERIFIED = {
    "252": {"label": "Approx. built", "date": "1631–1648"},
    "438": {"label": "Fortifications joined", "date": "c. 220 BCE"},
    "1689": {"label": "Approx. built", "date": "2,000–1,600 years ago"},
    "812": {"label": "Approx. founded", "date": "14th century"},
}



def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("unesco_export", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    result = {}
    for row in json.loads(args.unesco_export.read_text()):
        if row.get("date_end"):
            continue
        description = html.unescape(re.sub(r"<[^>]*>", " ", row.get("description_en") or ""))
        match = CONSTRUCTION.search(" ".join(description.split()))
        if match:
            result[str(row["id_no"])] = {
                "label": "Approx. founded" if match["event"].lower() == "founded" else "Approx. built",
                "date": match["date"],
            }
    result.update(VERIFIED)
    args.output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n")
    print(f"{len(result)} explicit construction estimates")


if __name__ == "__main__":
    main()
