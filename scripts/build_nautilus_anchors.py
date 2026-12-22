#!/usr/bin/env python3
"""Locate Nautilus models using survey grids or official UNESCO reference points."""
import argparse
from functools import lru_cache
import json
from pathlib import Path
import struct

from pyproj import Geod, Transformer
from pyproj.exceptions import ProjError

ROOT = Path(__file__).resolve().parents[1]
EARTH = Geod(ellps="WGS84")

@lru_cache(maxsize=None)
def wgs84_transform(crs):
    return Transformer.from_crs(crs, 4326, always_xy=True)


def survey_anchor(path, geometry_kind=None):
    with path.open("rb") as stream:
        magic, version, _, size, tag = struct.unpack("<4sIII4s", stream.read(20))
        if (magic, version, tag) != (b"glTF", 2, b"JSON"):
            return None
        document = json.loads(stream.read(size))
    for node in document.get("nodes", []):
        extras = node.get("extras", {})
        if {"originAtFirstSample", "sourceCrs"} <= extras.keys():
            origin, crs = extras["originAtFirstSample"], extras["sourceCrs"]
        elif geometry_kind in {"surveyLidar", "surveyPointCloud", "objArchive"} and {"origin", "sourceCrs"} <= extras.keys():
            origin, crs = extras["origin"], extras["sourceCrs"]
        elif geometry_kind == "photogrammetryGrid" and {"originAtFirstCell", "epsg"} <= extras.keys():
            origin, crs = extras["originAtFirstCell"], extras["epsg"]
        else:
            continue
        mesh = document["meshes"][node["mesh"]]
        positions = [document["accessors"][p["attributes"]["POSITION"]] for p in mesh["primitives"]]
        x = origin[0] + (min(a["min"][0] for a in positions) + max(a["max"][0] for a in positions)) / 2
        y = origin[1] - (min(a["min"][2] for a in positions) + max(a["max"][2] for a in positions)) / 2
        elevation = origin[2] + (min(a["min"][1] for a in positions) + max(a["max"][1] for a in positions)) / 2
        try:
            project = wgs84_transform(crs)
            lon, lat = project.transform(x, y, errcheck=True)
            north_lon, north_lat = project.transform(x, y + 100, errcheck=True)
        except ProjError:
            continue
        bearing, _, _ = EARTH.inv(lon, lat, north_lon, north_lat)
        if -90 <= lat <= 90 and -180 <= lon <= 180 and abs(bearing) < 180:
            return dict(lat=round(lat, 7), lon=round(lon, 7), bearing=round(bearing, 4),
                        elevationMetres=round(elevation, 3), basis="Survey grid")
    return None


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("unesco_export", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    components = {}
    for row in json.loads(args.unesco_export.read_text()):
        for component in json.loads(row.get("components_list") or "[]"):
            if component.get("latitude") is not None and component.get("longitude") is not None:
                components.setdefault(component["ref"], []).append(component)
    catalog = json.loads((ROOT / "parent-pwa/heritage/catalog.json").read_text())
    anchors = {}
    for site in catalog:
        for model in site["models"]:
            path = ROOT / "data/heritage" / model["filename"]
            geometry_kind = model.get("geometry", {}).get("kind")
            has_grid = model.get("terrain") or geometry_kind in {
                "surveyLidar", "surveyPointCloud", "objArchive", "photogrammetryGrid"
            }
            anchor = survey_anchor(path, geometry_kind) if has_grid and path.is_file() else None
            references = components.get(model.get("componentRef"), [])
            if not anchor and len(references) == 1:
                reference, = references
                anchor = dict(lat=reference["latitude"], lon=reference["longitude"], basis="UNESCO component reference")
            if not anchor and site["location"]:
                lat, lon = site["location"]
                anchor = dict(lat=lat, lon=lon, basis="UNESCO property reference")
            if anchor:
                anchors[model["filename"]] = anchor
    args.output.write_text(json.dumps(anchors, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(f"{len(anchors)} model anchors, {sum(x['basis'] == 'Survey grid' for x in anchors.values())} positioned from survey grids")


if __name__ == "__main__":
    main()
