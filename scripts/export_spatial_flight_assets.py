#!/usr/bin/env python3
"""Export observed stars and modeled volumes to the shared Astrarium flight scene."""
import argparse
import gzip
import json
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
FLIGHTS = ROOT / "artifacts/flythroughs"
ORION = ROOT / "artifacts/roman-orion"
PC_TO_LY = 3.261563777


def read(path):
    return json.loads(path.read_text())


def save_stars(path, xyz, rgb):
    rgb = np.rint(np.clip(rgb, 0, 1)*255).astype(np.uint32)
    packed = rgb @ np.array([65536, 256, 1], dtype=np.uint32)
    data = np.column_stack((xyz, packed)).astype("<f4")
    path.write_bytes(gzip.compress(data.tobytes(), mtime=0))


def field_stars(rows):
    if not rows:
        return np.empty((0, 3)), np.empty((0, 3))
    xyz = np.array([row["positionLy"] for row in rows])
    magnitude = np.array([row["gMag"] for row in rows])
    flux = np.clip(.68-.055*(magnitude-8), .19, .95)
    return xyz, flux[:, None] * np.array([.86, .92, 1])


def roman_stars(rows):
    if not rows:
        return np.empty((0, 3)), np.empty((0, 3))
    ra, dec = np.deg2rad([(row["ra"],row["dec"]) for row in rows]).T
    xyz = np.column_stack((np.cos(dec)*np.cos(ra), np.cos(dec)*np.sin(ra), np.sin(dec)))
    xyz *= np.array([row["distanceLy"] for row in rows])[:,None]
    short = np.array([.5 if row["shortFraction"] is None else row["shortFraction"] for row in rows])
    gain = np.array([.11+.58*row["brightness"] for row in rows])
    colors = np.column_stack((1-.61*short, .56+.37*short, .43+.57*short))
    return xyz, colors*gain[:,None]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("volume_directory", type=Path)
    out = parser.parse_args().volume_directory
    manifest_path = out/"manifest.json"
    manifest = read(manifest_path)
    wide_metadata = read(ORION/"orion-sky-sources.json")["wideGaia"]
    wide = np.fromfile(ORION/"orion-wide-gaia.bin", dtype="<f4").reshape(-1,4)
    wide = wide[:-wide_metadata["orionContextCount"]]
    mag = wide[:,3] + 5*np.log10(np.linalg.norm(wide[:,:3],axis=1)/10)
    gain = np.clip(.72-.085*(mag-6),.17,1)
    save_stars(out/"gaia-all-sky.bin.gz",wide[:,:3]*PC_TO_LY,gain[:,None]*[.8,.88,1])
    manifest["allSkyStars"] = "gaia-all-sky.bin.gz"
    for slug, name, description in [
        ("carina","Carina Cosmic Cliffs","Roman F146 and F213 constrain the projected emission. Cloud depth is modeled."),
        ("m13","Hercules Globular Cluster","Roman stellar directions and brightness with modeled individual depths. Gaia provides the wider field."),
        ("pleiades","Pleiades","Cluster members and field stars use Gaia distance estimates."),
    ]:
        path = FLIGHTS/slug
        config, rows = read(path/"flight.json"), read(path/"stars.json")
        if slug == "pleiades":
            local = rows["gaiaOnly"]
        else:
            local = [row for row in rows["gaiaOnly"] if row["gMag"] > 10.01]
        xyz, color = field_stars(local)
        roman_xyz, roman_color = roman_stars(rows.get("romanPoints", []))
        save_stars(out/f"{slug}-gaia.bin.gz",xyz,color)
        layers = []
        if slug == "carina":
            raw = np.frombuffer(gzip.decompress((path/"density.gz").read_bytes()), dtype=np.uint8).reshape(-1,2)
            alpha = raw.max(axis=1)
            light = raw.astype(np.float32) @ np.asarray(config["palette"], dtype=np.float32)
            rgb = np.divide(light,alpha[:,None],out=np.zeros_like(light),where=alpha[:,None]>0)
            rgba = np.column_stack((np.rint(np.clip(rgb,0,1)*255),alpha)).astype(np.uint8)
            (out/"carina-roman.rgba.gz").write_bytes(gzip.compress(rgba.tobytes(),mtime=0))
            layers = [{"name":"Roman F146 / F213","file":"carina-roman.rgba.gz"}]
        target = {
            "name": name, "distanceLy":config["nominalDistanceLy"], "center":config["center"],
            "fieldArcsec":config["fieldArcsec"], "depthWidthRatio":config["depthWidthRatio"],
            "grid":config["grid"], "geometry":description, "layers":layers,
            "packedGaia":f"{slug}-gaia.bin.gz",
        }
        if len(roman_xyz):
            save_stars(out/f"{slug}-roman.bin.gz",roman_xyz,roman_color)
            target["packedRoman"] = f"{slug}-roman.bin.gz"
        manifest["targets"][slug] = target
    manifest_path.write_text(json.dumps(manifest,indent=2)+"\n")


if __name__ == "__main__":
    main()
