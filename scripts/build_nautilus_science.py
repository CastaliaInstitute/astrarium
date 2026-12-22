#!/usr/bin/env python3
"""Prepare brief, attributed descriptions for the Nautilus Science drawer."""
import argparse
import html
import json
import re
from pathlib import Path

OVERRIDES = {
    "492": "Taos Pueblo is a living Indigenous community in northern New Mexico. Its adobe homes and ceremonial buildings stand in a valley near the Rio Grande.",
    "310": "Altamira and 17 other caves in northern Spain preserve Paleolithic paintings and engravings. Altamira is especially known for the painted animals on its ceiling.",
    "75": "The Colorado River cut the Grand Canyon through layers of rock that record about two billion years of geological history.",
    "1497": "At Newfoundland’s southeastern tip, Mistaken Point preserves Ediacaran fossils on coastal rock surfaces, including early large, complex organisms from the deep ocean.",
    "27": "Mesa Verde preserves ancestral Pueblo villages on the plateau and stone cliff dwellings tucked into the canyon walls of southwestern Colorado.",
    "71": "Alberta’s badlands preserve remains of dozens of dinosaur species that lived about 75 million years ago.",
    "308": "Glaciers shaped Yosemite’s granite domes, deep valleys, lakes, and waterfalls. Its elevations support a wide variety of plants and animals.",
    "353": "Chaco Canyon was a center of ancestral Pueblo ceremony, trade, and political life from about 850 to 1250. Large masonry buildings still mark the landscape.",
    "686": "The Escuminac Formation at Miguasha preserves Devonian fish from about 370 million years ago, including lobe-finned relatives of the earliest four-legged vertebrates.",
    "698": "Fossil deposits at Riversleigh and Naracoorte preserve different stages in the evolution of Australia’s mammals and other animals.",
    "720": "The Messel Pit preserves Eocene animals in unusual detail. Some mammal fossils retain complete skeletons and even traces of their last meals.",
    "1285": "Nova Scotia’s Joggins cliffs preserve Carboniferous trees, animal tracks, and remains of early land vertebrates in an unusually complete record of ancient terrestrial ecosystems.",
    "1388": "Chengjiang’s early Cambrian fossils preserve soft tissues as well as shells and skeletons, revealing how complex marine communities developed in what is now Yunnan.",
    "1809": "Sebastia, near Nablus, preserves layers of settlement from the Iron Age through the Hellenistic, Roman, Byzantine, medieval, and Ottoman periods.",
}

WHY = {
    "492": "Taos Pueblo’s terraced adobe buildings preserve a form of architecture that predates European contact and remains part of a living Pueblo community.",
    "75": "The canyon’s scale and scenery, exposed geological record, ecological zones, and distinctive native habitats earned it four natural World Heritage criteria.",
    "1497": "The exposed rock surfaces preserve communities of Ediacaran organisms, recording the emergence of large, complex life before the Cambrian.",
    "1285": "The cliffs preserve a long Carboniferous record of life on land, including fossil trees, trackways, and early land vertebrates.",
    "1388": "Exceptional preservation of soft tissues at Chengjiang reveals the anatomy and diversity of an early Cambrian marine ecosystem.",
    "310": "The caves preserve a major body of Paleolithic art. The paintings and engravings show the range and skill of the artists who made them.",
}

CRITERION = re.compile(r"\bCriterion\s*\(([ivx]+)\)\s*:", re.I)
ROMAN = re.compile(r"\(([ivx]+)\)", re.I)


def reasons(record, fallback):
    text = " ".join(html.unescape(re.sub(r"<[^>]*>", " ", record.get("justification_en") or "")).split())
    markers = list(CRITERION.finditer(text))
    criteria = ROMAN.findall(record.get("criteria_txt") or "") or [item[1].lower() for item in markers]
    if markers:
        end = markers[1].start() if len(markers) > 1 else len(text)
        evidence = text[markers[0].end():end].strip()
    else:
        evidence = re.sub(r"^Brief synthesis\s*[:.]?\s*", "", text, flags=re.I)
    return list(dict.fromkeys(criteria)), excerpt(evidence) if evidence else fallback


def excerpt(description):
    text = " ".join(html.unescape(re.sub(r"<[^>]*>", " ", description)).split())
    sentences = re.split(r"(?<=[.!?])\s+(?=[A-Z])", text)
    suitable = [
        sentence for sentence in sentences[:3]
        if 9 <= len(sentence.split()) <= 24
        and not re.match(r"(?:It|They|These|Those)\b|The property (?:was|will be) inscribed", sentence, re.I)
    ]
    if suitable:
        return suitable[0]
    words = text.split()
    return text if len(words) <= 24 else " ".join(words[:24]).rstrip(" ,:;–—") + "…"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("unesco_export", type=Path)
    parser.add_argument("itinerary", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    rows = json.loads(args.unesco_export.read_text())
    stops = json.loads(args.itinerary.read_text())["sites"]
    originals = {
        str(row["id_no"]): row
        for row in rows if not row.get("date_end")
    }
    descriptions = {}
    for stop in stops:
        id = stop["id"]
        row = originals.get(id, {})
        description = OVERRIDES.get(id) or excerpt(row.get("description_en") or "")
        criteria, why = reasons(row, description)
        descriptions[id] = {"description": description, "why": WHY.get(id, why), "criteria": criteria}
    args.output.write_text(json.dumps(descriptions, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"{sum(bool(site['description']) for site in descriptions.values())} of {len(stops)} sites described")


if __name__ == "__main__":
    main()
