#!/usr/bin/env python3
"""Refresh the World Heritage property and 3D survey catalog."""
import argparse
from hashlib import sha256
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from shutil import copyfileobj
from tempfile import NamedTemporaryFile
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
UNESCO = "https://data.unesco.org/api/explore/v2.1/catalog/datasets/whc001/exports/json?lang=en"
ARCHIVE = "https://www.openheritage3d.org/data"

# Existing Atlas Projector display meshes, keyed by UNESCO property ID.
LANDMARKS = {"86": "great-pyramid", "252": "taj-mahal", "426": "big-ben",
             "600": "eiffel-tower", "307": "statue-of-liberty"}


# UNESCO's DataHub export omits the serial component rows for property 1567.
# The inscribed component count and the two modeled entries are in UNESCO's
# nomination evaluation: https://whc.unesco.org/document/199664#page=162
COMPONENT_SUPPLEMENTS = {
    "1567": {"count": 139, "refs": {"1567rev-024", "1567rev-033"}},
}

# The archive links these Ushaiqer surveys to Al-Ahsa (1563).
# Ushaiqer is in the Riyadh region, outside the inscribed Al-Ahsa components.
SURVEY_PROPERTY_EXCLUSIONS = {
    "1563": {"10.26301/00cc-vk33", "10.26301/9a4q-vf33", "10.26301/a8y8-k745",
             "10.26301/dpmy-g187", "10.26301/gbpn-r037", "10.26301/yzks-qm54"},
}


MODELS = json.loads(Path(__file__).with_name("heritage-models.json").read_text(encoding="utf-8"))


class ArchiveTable(HTMLParser):
    def __init__(self):
        super().__init__()
        self.rows = []
        self.cells = None
        self.cell = None

    def handle_starttag(self, tag, attrs):
        if tag == "tr":
            self.cells = []
            self.property_id = None
        elif tag in ("th", "td") and self.cells is not None and self.cell is None:
            self.cell = []
        elif tag == "a" and self.cells is not None and len(self.cells) == 5:
            href = dict(attrs).get("href") or ""
            match = re.fullmatch(r"https://whc\.unesco\.org/en/list/(\d+)/?", href)
            if match:
                self.property_id = match[1]

    def handle_data(self, data):
        if self.cell is not None:
            self.cell.append(data)

    def handle_endtag(self, tag):
        if tag in ("th", "td") and self.cells is not None and self.cell is not None:
            self.cells.append(" ".join("".join(self.cell).split()))
            self.cell = None
        elif tag == "tr" and self.cells is not None:
            self.rows.append((self.property_id, self.cells))
            self.cells = None
            self.cell = None


def build(properties, archive_html):
    properties = [row for row in properties if row.get("date_end") is None]
    sites = {}
    for row in properties:
        site_id = str(row["id_no"])
        point = row.get("geo_point_2d")
        assets = MODELS.get(site_id, [])
        modeled_components = {model["componentRef"] for model in assets if model.get("componentRef")}
        supplement = COMPONENT_SUPPLEMENTS.get(site_id)
        if modeled_components:
            official_components = json.loads(row.get("components_list") or "[]")
            official_refs = {component["ref"] for component in official_components}
            if supplement:
                official_refs.update(supplement["refs"])
            unknown = modeled_components - official_refs
            if unknown:
                raise ValueError(f"Unrecognized UNESCO component references for {site_id}: {sorted(unknown)}")
        if site_id in sites:
            raise ValueError(f"Duplicate UNESCO property ID {site_id}")
        sites[site_id] = {
            "id": site_id, "name": row["name_en"], "category": row["category"],
            "countries": row["states_names"], "region": row["region"],
            "year": row["date_inscribed"], "inDanger": row["danger"] == "true",
            "criteria": row["criteria_txt"],
            "location": [point["lat"], point["lon"]] if point else None,
            "componentCount": row.get("components_count") or (supplement["count"] if supplement else None),
            "landmark": LANDMARKS.get(site_id), "models": assets, "surveys": [],
        }

    archive = ArchiveTable()
    archive.feed(archive_html)
    unmatched = set()
    seen = set()
    for site_id, cells in archive.rows:
        if len(cells) < 6:
            continue
        title, _, doi, status, _, property_name = cells[:6]
        if status != "Published" or not property_name or not re.fullmatch(r"10\.\d+/[\w.-]+", doi):
            continue
        if doi.lower() in SURVEY_PROPERTY_EXCLUSIONS.get(site_id, ()):
            continue
        if site_id not in sites:
            unmatched.add(property_name)
            continue
        key = (site_id, doi.lower())
        if key not in seen:
            sites[site_id]["surveys"].append({"name": title, "doi": doi})
            seen.add(key)

    if not (LANDMARKS.keys() | MODELS.keys()) <= sites.keys() or not seen:
        raise ValueError("The source exports are missing expected properties or surveys")
    print(f"{len(sites)} properties, {len(seen)} surveys across "
          f"{sum(bool(site['surveys']) for site in sites.values())} properties")
    if unmatched:
        print("Unmatched archive labels for review:", ", ".join(sorted(unmatched)))
    return sorted(sites.values(), key=lambda site: (site["name"].casefold(), site["id"]))


def read_source(path, url):
    if path:
        return path.read_text(encoding="utf-8")
    with urlopen(url, timeout=60) as response:
        return response.read().decode("utf-8")


def valid_model(path, model):
    if not path.is_file() or path.stat().st_size != model["bytes"]:
        return False
    with path.open("rb") as file:
        digest = sha256()
        for block in iter(lambda: file.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest() == model["sha256"]


def download_models():
    directory = ROOT / "data/heritage"
    directory.mkdir(parents=True, exist_ok=True)
    for model in (asset for assets in MODELS.values() for asset in assets):
        target = directory / model["filename"]
        if not valid_model(target, model):
            if "terrain" in model:
                print(f"To rebuild {target.relative_to(ROOT)}, run scripts/build_heritage_terrain.py")
                continue
            if "plateau" in model:
                print(f"To rebuild {target.relative_to(ROOT)}, extract the pinned PLATEAU tile with scripts/extract_plateau_building.cjs")
                continue
            if "geometry" in model:
                print(f"To rebuild {target.relative_to(ROOT)}, run scripts/build_heritage_geometry.py")
                continue
            with NamedTemporaryFile(dir=directory, delete=False) as output:
                temporary = Path(output.name)
                try:
                    request = Request(model["download"], headers={"User-Agent": "Atlas Projector/1.0"})
                    with urlopen(request, timeout=120) as response:
                        copyfileobj(response, output)
                    output.flush()
                    if not valid_model(temporary, model):
                        raise ValueError(f"Checksum or size mismatch for {target.name}")
                    temporary.replace(target)
                finally:
                    temporary.unlink(missing_ok=True)
        print(f"Verified {target.relative_to(ROOT)}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--unesco", type=Path, help="Use a local UNESCO DataHub JSON export")
    parser.add_argument("--archive", type=Path, help="Use a local Open Heritage 3D data table")
    parser.add_argument("--download-models", action="store_true",
                        help="Verify or download cataloged models to data/heritage")
    args = parser.parse_args()
    if args.download_models:
        download_models()
        return
    sites = build(json.loads(read_source(args.unesco, UNESCO)), read_source(args.archive, ARCHIVE))
    target = ROOT / "parent-pwa/heritage/catalog.json"
    temporary = target.with_suffix(".tmp")
    rows = (json.dumps(site, ensure_ascii=False, separators=(",", ":")) for site in sites)
    temporary.write_text("[\n" + ",\n".join(rows) + "\n]\n", encoding="utf-8")
    temporary.replace(target)


if __name__ == "__main__":
    main()
