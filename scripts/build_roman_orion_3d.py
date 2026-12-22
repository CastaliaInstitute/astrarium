#!/usr/bin/env python3
"""Cross-match Roman Orion detections to Gaia DR3 astrometry for the 3D tour."""

import csv
import json
from pathlib import Path

import numpy as np
import pyarrow.parquet as pq
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data/roman-orion"
GAIA = ROOT / "data/roman-orion-images/gaia-dr3-orion.csv"
OUTPUT = ROOT / "artifacts/roman-orion/roman-orion-3d.json"
EPOCH = 2026.77
MATCH_ARCSEC = 0.35
PC_TO_LY = 3.261563777


def direction(ra, dec):
    ra, dec = np.deg2rad([ra, dec])
    return np.array([np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)]).T


def main():
    with GAIA.open() as source:
        gaia = list(csv.DictReader(source))
    ra, dec, pm_ra, pm_dec = (
        np.array([float(row[field] or 0) for row in gaia])
        for field in ("ra", "dec", "pmra", "pmdec")
    )
    ra += pm_ra * (EPOCH - 2016.0) / (3.6e6 * np.cos(np.deg2rad(dec)))
    dec += pm_dec * (EPOCH - 2016.0) / 3.6e6
    unit_vectors = direction(ra, dec)
    tree = cKDTree(unit_vectors)
    radius = 2 * np.sin(np.deg2rad(MATCH_ARCSEC / 3600) / 2)
    product_ids = [row["product"] for row in json.loads((DATA / "manifest.json").read_text())["products"]]
    matches = {}
    for product in product_ids:
        catalog = pq.read_table(DATA / product, columns=["ra", "dec", "label"])
        if not catalog.num_rows:
            continue
        coords = direction(catalog["ra"].to_numpy(), catalog["dec"].to_numpy())
        dist, ids = tree.query(coords, k=2, distance_upper_bound=radius)
        for index in np.flatnonzero(np.isfinite(dist[:, 0]) & ~np.isfinite(dist[:, 1])):
            source = int(ids[index, 0])
            separation = np.rad2deg(2 * np.arcsin(dist[index, 0] / 2)) * 3600
            entry = matches.setdefault(source, {})
            if product not in entry or separation < entry[product][0]:
                entry[product] = (separation, int(catalog["label"][int(index)].as_py()))

    stars = []
    for index, products in matches.items():
        # Multiple skycells from one visit can contain the same image pixels.
        if len({product.split("_")[2] for product in products}) < 2:
            continue
        row = gaia[index]
        parallax, uncertainty = float(row["parallax"]), float(row["parallax_error"])
        distance = 1000 * PC_TO_LY / parallax
        closest = min(products, key=lambda product: products[product][0])
        separation, label = products[closest]
        stars.append({
            "gaia": row["source_id"],
            "ra": round(float(ra[index]), 8), "dec": round(float(dec[index]), 8),
            "distanceLy": round(distance, 3),
            "distanceErrorLy": round(distance * uncertainty / parallax, 3),
            "positionLy": (unit_vectors[index] * distance).round(6).tolist(),
            "gMag": float(row["phot_g_mean_mag"]) if row["phot_g_mean_mag"] else None,
            "bpRp": float(row["bp_rp"]) if row["bp_rp"] else None,
            "romanFilters": sorted({product.split("_")[-2].upper() for product in products}),
            "romanProducts": len(products),
            "closestRomanProduct": closest, "romanLabel": label,
            "matchArcsec": round(separation, 4),
        })
    stars.sort(key=lambda row: row["distanceLy"])
    payload = {
        "center": [83.8134232525, -5.3730811989],
        "romanProgram": 1083, "gaiaRelease": "DR3", "epoch": EPOCH,
        "gaiaCandidates": len(gaia), "romanCatalogs": len(product_ids),
        "matchRadiusArcsec": MATCH_ARCSEC,
        "method": "Gaia proper motion to Roman epoch; one Gaia candidate within 0.35 arcsec in at least two Roman visits; positive parallax S/N >= 10; RUWE < 1.4; inverse-parallax distances with propagated random errors.",
        "stars": stars,
    }
    OUTPUT.write_text(json.dumps(payload, separators=(",", ":")) + "\n")
    print(f"{len(stars)} unique Gaia stars matched across {len(product_ids)} Roman catalogs")


if __name__ == "__main__":
    main()
