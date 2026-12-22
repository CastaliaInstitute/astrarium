#!/usr/bin/env python3
"""Build Orion angular-only infrared sources and named stellar anchors."""
import csv
import json
import re
from pathlib import Path

import numpy as np
import pyarrow.parquet as pq
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree

from build_roman_orion_3d import PC_TO_LY, direction

ROOT = Path(__file__).resolve().parents[1]
INPUT = ROOT / "data/roman-orion"
ARTIFACT = ROOT / "artifacts/roman-orion"
GAIA = ROOT / "data/roman-orion-images/gaia-dr3-orion.csv"
WIDE_GAIA = ROOT / "player/app/src/main/assets/sky/gaia3d.bin"
BRIGHT_GAIA = ROOT / "data/roman-orion-images/gaia-dr3-bright.csv"
CONTEXT_GAIA = ROOT / "data/roman-orion-images/gaia-dr3-context.csv"
ANCHORS = [
    ("A", 15.8254015008, 14.334699480, 6.73),
    ("B", 16.1339860056, 6.784444248, 7.96),
    ("C", 16.4662967280, 22.921811880, 5.13),
    ("D", 17.2574479992, 16.570738104, 6.70),
]


def chord(arcseconds):
    return 2 * np.sin(np.deg2rad(arcseconds / 3600) / 2)


def main():
    field = json.loads((ARTIFACT / "roman-f213-flight.json").read_text())
    catalog = json.loads((ARTIFACT / "roman-orion-3d.json").read_text())
    manifest = json.loads((INPUT / "manifest.json").read_text())
    anchors = [{
        "name": f"Theta1 Orionis {name}",
        "ra": (5 + 35/60 + ra/3600)*15,
        "dec": -(5 + 23/60 + dec/3600),
        "visualMagnitude": mag,
        "adoptedDistanceLy": field["nominalDistanceLy"],
    } for name, ra, dec, mag in ANCHORS]
    rows, visits = [], []
    for product in manifest["products"]:
        match = re.search(r"083m06x(\d+)y(\d+)_f213_", product["product"])
        if not match or not (39 <= int(match[1]) <= 41 and 56 <= int(match[2]) <= 58):
            continue
        table = pq.read_table(INPUT / product["product"], columns=["ra", "dec", "psf_flux"])
        values = np.column_stack([table[key].to_numpy() for key in table.column_names])
        rows.append(values)
        visits.extend([product["visit_id"]] * len(values))
    data = np.concatenate(rows)
    visits = np.asarray(visits)
    vectors = direction(data[:, 0], data[:, 1])
    center = direction(*field["center"])
    in_field = np.linalg.norm(vectors-center, axis=1) <= chord(field["fieldArcsec"]/2)
    data, visits, vectors = data[in_field], visits[in_field], vectors[in_field]
    rendered_ids = {star["gaia"] for star in field["stars"]}
    known = [star for star in catalog["stars"] if star["gaia"] in rendered_ids] + anchors
    known_vectors = direction([star["ra"] for star in known], [star["dec"] for star in known])
    anchor_vectors = known_vectors[-len(anchors):]
    anchor_tree = cKDTree(anchor_vectors)
    gaia_only = []
    with GAIA.open() as file:
        for star in csv.DictReader(file):
            if star["source_id"] in rendered_ids or not star["phot_g_mean_mag"]:
                continue
            parallax, error, ruwe = map(float, (star["parallax"], star["parallax_error"], star["ruwe"]))
            if parallax <= 0 or error <= 0 or parallax / error < 10 or ruwe >= 1.4:
                continue
            ra, dec = map(float, (star["ra"], star["dec"]))
            years = float(field["astrometricEpoch"]) - 2016
            ra += float(star["pmra"] or 0)*years/(3.6e6*np.cos(np.deg2rad(dec)))
            dec += float(star["pmdec"] or 0)*years/3.6e6
            vector = direction(ra, dec)
            if anchor_tree.query(vector)[0] <= chord(.75):
                continue
            distance = 1000*PC_TO_LY/parallax
            gaia_only.append({
                "gaia": star["source_id"], "positionLy": (vector*distance).round(6).tolist(),
                "distanceErrorLy": round(distance*error/parallax, 3),
                "gMag": float(star["phot_g_mean_mag"]),
            })
            known.append({"ra": ra, "dec": dec})
    known_vectors = direction([star["ra"] for star in known], [star["dec"] for star in known])
    distance, _ = cKDTree(known_vectors).query(vectors)
    missing = distance > chord(.45)
    data, visits, vectors = data[missing], visits[missing], vectors[missing]
    tree = cKDTree(vectors)
    neighbors = tree.sparse_distance_matrix(tree, chord(.30), output_type="coo_matrix")
    count, groups = connected_components(neighbors, directed=False)
    sources = []
    for indices in np.split(np.argsort(groups), np.cumsum(np.bincount(groups, minlength=count))[:-1]):
        if len(set(visits[indices])) < 2:
            continue
        group = data[indices]
        ra, dec = np.median(group[:, :2], axis=0)
        if np.max(np.linalg.norm(vectors[indices]-direction(ra,dec), axis=1)) > chord(.30):
            continue
        flux = np.median([np.median(group[visits[indices] == visit, 2]) for visit in set(visits[indices])])
        sources.append([round(float(ra),8),round(float(dec),8),float(flux)])
    magnitudes = {star["gaia"]: star["gMag"] for star in catalog["stars"]}
    payload = {
        "anchors": anchors,
        "anchorPositionSource": "SIMBAD ICRS coordinates and V magnitudes for Theta1 Orionis A–D",
        "anchorDistance": "Common Orion Nebula Cluster distance adopted for display. Relative depths unresolved.",
        "sourceBand": "F213",
        "gaiaOnly": gaia_only,
        "gaiaOnlySelection": "Gaia DR3 sources in the local Orion query, with G magnitude, parallax S/N >= 10 and RUWE < 1.4; excludes stars in the Roman–Gaia flight list and adopted Trapezium anchors.",
        "skyOnlySelection": "Quality-selected Roman detections from two distinct visits within 0.30 arcsec; excludes matches to rendered 3D points within 0.45 arcsec. Entries have no displayed depth and may have Gaia counterparts.",
        "skyOnly": sources,
        "matchedGaiaMagnitudes": [magnitudes[star["gaia"]] for star in field["stars"]],
    }
    wide = np.fromfile(WIDE_GAIA, dtype="<f4").reshape(-1, 5)[:, :4]
    bright = np.genfromtxt(BRIGHT_GAIA, names=True, delimiter=",", usecols=(
        "ra", "dec", "parallax", "parallax_error", "pmra", "pmdec", "phot_g_mean_mag", "ruwe",
    ))
    if bright.size < 10_000:
        raise ValueError("The bright all-sky Gaia query appears incomplete")
    bright = bright[
        (bright["parallax"] >= .05) & (bright["parallax_error"] > 0)
        & (bright["parallax"] >= 5*bright["parallax_error"])
        & (bright["ruwe"] < 1.4) & np.isfinite(bright["phot_g_mean_mag"])
        & (bright["phot_g_mean_mag"] < 9)
    ]
    years = float(field["astrometricEpoch"]) - 2016
    ra = bright["ra"] + np.nan_to_num(bright["pmra"])*years/(3.6e6*np.cos(np.deg2rad(bright["dec"])))
    dec = bright["dec"] + np.nan_to_num(bright["pmdec"])*years/3.6e6
    distance_pc = 1000 / bright["parallax"]
    bright_positions = direction(ra, dec)*distance_pc[:, None]
    absolute_magnitude = bright["phot_g_mean_mag"]-5*np.log10(distance_pc/10)
    wide = np.concatenate((wide, np.column_stack((bright_positions, absolute_magnitude)))).astype("<f4")
    wide_distance = np.linalg.norm(wide[:, :3], axis=1)
    valid = np.isfinite(wide).all(axis=1) & (wide_distance > 0)
    wide, wide_distance = wide[valid], wide_distance[valid]
    wide_direction = wide[:, :3] / wide_distance[:, None]
    # The all-sky binary lacks source IDs. Remove matches to the local
    # field and named anchors by direction, allowing for epoch differences.
    separation, _ = cKDTree(known_vectors).query(wide_direction)
    wide = wide[separation > chord(2)]
    represented = rendered_ids | {star["gaia"] for star in gaia_only}
    context = []
    with CONTEXT_GAIA.open() as file:
        for star in csv.DictReader(file):
            if star["source_id"] in represented:
                continue
            ra, dec, plx, g = map(float, (star["ra"], star["dec"], star["parallax"], star["phot_g_mean_mag"]))
            ra += float(star["pmra"] or 0)*years/(3.6e6*np.cos(np.deg2rad(dec)))
            dec += float(star["pmdec"] or 0)*years/3.6e6
            vector = direction(ra, dec)
            if np.linalg.norm(vector-center) >= chord(7*3600):
                continue
            distance = 1000/plx
            context.append([*(vector*distance), g-5*np.log10(distance/10)])
    wide = np.concatenate((wide, np.asarray(context,dtype="<f4")))
    wide.astype("<f4").tofile(ARTIFACT / "orion-wide-gaia.bin")
    payload["wideGaia"] = {
        "count": len(wide),
        "selection": "Gaia DR3 G up to 10 and positive parallax with S/N at least 5. G < 9 additionally requires RUWE < 1.4.",
        "orionContextCount": len(context),
        "orionContextSelection": "Gaia DR3 sources within seven degrees of Orion with 10 < G < 16, parallax S/N at least 5, and RUWE < 1.4. Sources already rendered in the local catalog are excluded by Gaia ID.",
        "source": "https://gea.esac.esa.int/archive/",
        "layout": "little-endian float32 ICRS XYZ in parsecs and absolute G magnitude",
    }
    (ARTIFACT / "orion-sky-sources.json").write_text(json.dumps(payload, separators=(",", ":")) + "\n")
    print(f"{len(anchors)} Trapezium anchors, {len(gaia_only):,} Gaia-only stars, and {len(sources):,} Roman sky-only sources")
    print(f"{len(wide):,} wide-field Gaia stars including {len(context):,} deeper Orion context sources")


if __name__ == "__main__":
    main()
