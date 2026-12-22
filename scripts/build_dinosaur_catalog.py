#!/usr/bin/env python3
"""Build the Dinosaur Atlas snapshot from the public PBDB occurrence API."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
from datetime import datetime, timezone
from urllib.request import urlopen

TAXA = {"dinosaur": "Dinosauria%5EAves", "mosasaur": "Mosasauroidea,Mosasauridae",
        "plesiosaur": "Plesiosauria", "ichthyosaur": "Ichthyosauria"}
SOURCES = {group: ("https://paleobiodb.org/data1.2/occs/list.json?"
                   f"base_name={taxon}&show=coll,coords,loc,strat,class&rowcount=yes&limit=all")
           for group, taxon in TAXA.items()}
OUTPUT = Path(__file__).resolve().parents[1] / "parent-pwa/dinosaurs/collections.json"
TRACE_STUDIES = Path(__file__).with_name("dinosaur_trace_studies.json")
FIELDS = {"name": "cnm", "alias": "aka", "country": "cc2", "region": "stp",
          "formation": "sfm", "member": "smb", "precision": "prc",
          "earlyInterval": "oei", "lateInterval": "oli", "olderMa": "eag", "youngerMa": "lag"}


def records(response):
    rows = response["records"]
    if response.get("warnings") or len(rows) != response["records_found"] or not rows:
        raise ValueError("PBDB returned an incomplete or empty export")
    return rows


def tag_evidence(occurrence, raw):
    if "I" in (raw.get("flg") or ""):
        occurrence["evidence"] = "trace"


def attach_trace_studies(collections, studies):
    by_id = {site["id"]: site for site in collections}
    occurrence_ids = {record["id"] for site in collections for record in site["occurrences"]}
    for study in studies:
        if "site" in study:
            site = dict(study["site"], occurrences=[])
            if site["id"] in by_id:
                raise ValueError(f"Duplicate collection {site['id']}")
            collections.append(site)
            by_id[site["id"]] = site
        else:
            site = by_id[study["collectionId"]]
        site.update(publication=study["publication"], studyNote=study["note"])
        for occurrence in study["occurrences"]:
            if occurrence["id"] in occurrence_ids:
                raise ValueError(f"Duplicate occurrence {occurrence['id']}")
            occurrence_ids.add(occurrence["id"])
            site["occurrences"].append(occurrence)
    return len(occurrence_ids)


def build(responses):
    collections = {}
    seen = set()
    for group, row in sorted(
        ((group, row) for group, response in responses.items() for row in records(response)),
        key=lambda entry: int(entry[1]["oid"].removeprefix("occ:")),
    ):
        occurrence_id = row["oid"]
        if occurrence_id in seen:
            raise ValueError(f"Duplicate occurrence {occurrence_id}")
        seen.add(occurrence_id)
        key = row["cid"].removeprefix("col:")
        if key not in collections:
            site = {name: row[field] for name, field in FIELDS.items() if field in row}
            try:
                lat, lon = float(row["lat"]), float(row["lng"])
                if -90 <= lat <= 90 and -180 <= lon <= 180:
                    site.update(lat=lat, lon=lon)
            except (KeyError, TypeError, ValueError):
                pass
            collections[key] = dict(site, id=int(key), occurrences=[])
        occurrence = {"id": int(occurrence_id.removeprefix("occ:")), "taxon": row["tna"]}
        genus = row.get("gnl")
        if genus and genus != "NO_GENUS_SPECIFIED":
            occurrence["genus"] = genus
        occurrence["group"] = group
        tag_evidence(occurrence, row)
        if row.get("rid"):
            occurrence["reference"] = int(row["rid"].removeprefix("ref:"))
        collections[key]["occurrences"].append(occurrence)
    sites = sorted(collections.values(), key=lambda site: site["id"])
    studies = json.loads(TRACE_STUDIES.read_text(encoding="utf-8"))
    count = attach_trace_studies(sites, studies)
    return {
        "sources": SOURCES,
        "license": "CC BY 4.0",
        "snapshotDate": datetime.now(timezone.utc).date().isoformat(),
        "occurrenceCount": count,
        "collections": sites,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, help="Use a saved PBDB response for the non-avian dinosaur query")
    args = parser.parse_args()
    def fetch(group):
        stream = args.input.open() if group == "dinosaur" and args.input else urlopen(SOURCES[group], timeout=120)
        with stream:
            return group, json.load(stream)

    with ThreadPoolExecutor(max_workers=len(SOURCES)) as pool:
        snapshot = build(dict(pool.map(fetch, SOURCES)))
    temporary = OUTPUT.with_suffix(".tmp")
    temporary.write_text(json.dumps(snapshot, ensure_ascii=False, separators=(",", ":")) + "\n",
                         encoding="utf-8")
    temporary.replace(OUTPUT)
    print(f"{len(snapshot['collections']):,} collections, {snapshot['occurrenceCount']:,} occurrences")


if __name__ == "__main__":
    main()
