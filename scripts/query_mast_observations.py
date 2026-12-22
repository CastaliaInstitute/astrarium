#!/usr/bin/env python3
"""Discover public calibrated HST/JWST image products around any sky position.

This is the discovery half of Astrarium's real-observation workflow. It queries
MAST by resolved target name or ICRS coordinates, keeps image observations with
calibration-level FITS products, and writes a small manifest for the renderer.
It never substitutes a generated image or a MAST display preview for science data.
"""
import argparse
import json
import math
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

API = "https://mast.stsci.edu/api/v0/invoke"
DOWNLOAD = "https://mast.stsci.edu/api/v0.1/Download/file?"
MISSIONS = {"all": None, "hubble": "HST", "jwst": "JWST"}


def invoke(service, params, pagesize=5000):
    request = {"service": service, "params": params, "format": "json", "pagesize": pagesize}
    body = urllib.parse.urlencode({"request": json.dumps(request), "format": "json"}).encode()
    req = urllib.request.Request(API, data=body, headers={
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "Astrarium calibrated observation discovery",
    })
    with urllib.request.urlopen(req, timeout=90) as response:
        payload = response.read()
    try:
        result = json.loads(payload)
    except json.JSONDecodeError:
        # MAST's name resolver currently returns XML despite the JSON request
        # format, while the cone-search service returns JSON.
        if service != "Mast.Name.Lookup":
            raise
        xml_root = ET.fromstring(payload)
        coords = xml_root.find(".//resolvedCoordinate")
        if coords is None:
            raise ValueError("MAST returned no resolved coordinate")
        row = {element.tag.rsplit("}", 1)[-1]: element.text for element in coords}
        result = {"status": "COMPLETE", "data": [row]}
    if result.get("status") != "COMPLETE":
        raise RuntimeError(f"MAST {service} query failed: {result.get('msg', result.get('status'))}")
    return result


def resolve_name(name):
    result = invoke("Mast.Name.Lookup", {"input": name}, pagesize=10)
    rows = result.get("data") or []
    if not rows:
        raise ValueError(f"MAST could not resolve target name: {name}")
    row = rows[0]
    return float(row["ra"]), float(row["dec"]), row.get("canonicalName", name)


def product_is_image(row):
    if row.get("dataproduct_type") != "image" or not row.get("dataURL"):
        return False
    mission = row.get("obs_collection")
    if mission not in ("HST", "JWST"):
        return False
    if str(row.get("dataRights", "")).upper() != "PUBLIC":
        return False
    try:
        if int(row.get("calib_level") or 0) < 2:
            return False
    except (TypeError, ValueError):
        return False
    uri = row["dataURL"].lower()
    if not uri.endswith(".fits"):
        return False
    filename = uri.rsplit("/", 1)[-1]
    # HST calibrated mosaics and JWST level-3 mosaics are the reproducible inputs.
    return (mission == "JWST" and filename.endswith("_i2d.fits")) or (
        mission == "HST" and filename.endswith(("_drz.fits", "_drc.fits", "_mos.fits"))
    )


def query(ra_deg, dec_deg, radius_arcsec, mission):
    params = {"ra": ra_deg % 360, "dec": dec_deg, "radius": radius_arcsec / 3600}
    result = invoke("Mast.Caom.Cone", params)
    seen, candidates = set(), []
    for row in result.get("data", []):
        collection = row.get("obs_collection")
        if mission and collection != mission:
            continue
        if not product_is_image(row):
            continue
        uri = row["dataURL"]
        if uri in seen:
            continue
        seen.add(uri)
        product = {
            "mission": collection,
            "instrument": row.get("instrument_name"),
            "filter": row.get("filters"),
            "target_name": row.get("target_name"),
            "observation_id": row.get("obs_id"),
            "product_group_id": row.get("obsid"),
            "proposal_id": row.get("proposal_id"),
            "calibration_level": row.get("calib_level"),
            "exposure_seconds": row.get("t_exptime"),
            "product_uri": uri,
            "product_url": DOWNLOAD + urllib.parse.urlencode({"uri": uri}),
            "product_filename": uri.rsplit("/", 1)[-1],
            "archive_center_icrs_deg": [row.get("s_ra"), row.get("s_dec")],
            "target_separation_arcsec": row.get("distance"),
            "release_mjd": row.get("t_obs_release"),
            "data_rights": row.get("dataRights"),
        }
        candidates.append(product)
    candidates.sort(key=lambda p: (
        p["calibration_level"] or 0,
        p["exposure_seconds"] or 0,
        p["mission"] == "JWST",
    ), reverse=True)
    return candidates, result.get("paging", {})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    selection = parser.add_mutually_exclusive_group(required=True)
    selection.add_argument("--target", help="MAST-resolvable object name, such as M16 or HUDF")
    selection.add_argument("--ra", type=float, help="ICRS right ascension in decimal degrees")
    parser.add_argument("--dec", type=float, help="ICRS declination in decimal degrees")
    parser.add_argument("--radius-arcsec", type=float, default=120, help="Search radius (default: 120 arcsec)")
    parser.add_argument("--mission", choices=MISSIONS, default="all", help="Limit discovery to Hubble or JWST")
    parser.add_argument("--limit", type=int, default=100, help="Maximum FITS products saved to the manifest")
    parser.add_argument("--output", type=Path, default=Path("data/mast-observation-candidates.json"))
    args = parser.parse_args()
    if args.radius_arcsec <= 0 or args.radius_arcsec > 3600:
        parser.error("--radius-arcsec must be greater than 0 and at most 3600")
    if args.limit < 1 or args.limit > 1000:
        parser.error("--limit must be between 1 and 1000")
    if args.target:
        ra, dec, canonical_name = resolve_name(args.target)
    else:
        if args.dec is None:
            parser.error("--dec is required with --ra")
        ra, dec = args.ra, args.dec
        if not math.isfinite(ra) or not math.isfinite(dec) or not 0 <= ra < 360 or not -90 <= dec <= 90:
            parser.error("RA must be in [0, 360) degrees and Dec must be in [-90, +90] degrees")
        canonical_name = f"ICRS {ra:.6f}, {dec:.6f}"
    candidates, paging = query(ra, dec, args.radius_arcsec, MISSIONS[args.mission])
    manifest = {
        "schema": "astrarium-mast-observation-candidates-v1",
        "target": canonical_name,
        "center_icrs_deg": [ra % 360, dec],
        "search_radius_arcsec": args.radius_arcsec,
        "mission_filter": args.mission,
        "source": "MAST CAOM cone search; public calibrated HST/JWST FITS image products",
        "candidate_count": len(candidates),
        "returned_observation_rows": paging.get("rows", None),
        "products": candidates[:args.limit],
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(manifest, indent=2) + "\n")
    print(f"{canonical_name}: {len(candidates)} public calibrated MAST FITS image products; wrote {min(len(candidates), args.limit)} to {args.output}")
    for product in candidates[:min(args.limit, 12)]:
        exposure = product["exposure_seconds"]
        exp = f"{exposure:.0f}s" if isinstance(exposure, (int, float)) else "exposure unknown"
        print(f"  {product['mission']:4} {product['instrument'] or '?':14} {product['filter'] or '?':12} L{product['calibration_level']} {exp:>8}  {product['product_filename']}")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, RuntimeError) as error:
        print(f"MAST discovery error: {error}", file=sys.stderr)
        sys.exit(2)
