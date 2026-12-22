#!/usr/bin/env python3
"""Find target dates near the 6 BCE placeholder that best match Earth velocity.

This is a diagnostic for one necessary condition of a flat spacetime-translation
quotient: because the deck map has identity differential, a smoothly repeating
Earth source must have the same inertial velocity at deck-related events. It
also samples one Bethlehem geodetic observer state, including modeled site
rotation, but does not test the full Earth worldtube or any sourced temporal
drive geometry.
"""
from __future__ import annotations

import argparse
import json
import math
import urllib.parse
import urllib.request
from pathlib import Path

HORIZONS_API = "https://ssd.jpl.nasa.gov/api/horizons.api"
REFERENCE_JD_TDB = 2461330.5
PLACEHOLDER_TARGET_JD_TDB = 1719520.5
SECONDS_PER_DAY = 86400.0
ROUTE_COVERING_DURATION_S = 300.0
REFERENCE_IMAGE_JD_TDB = REFERENCE_JD_TDB + ROUTE_COVERING_DURATION_S / SECONDS_PER_DAY


def horizons_rows(params: dict[str, str]) -> list[dict[str, object]]:
    url = HORIZONS_API + "?" + urllib.parse.urlencode(params)
    with urllib.request.urlopen(url, timeout=90) as response:
        payload = json.load(response)
    if payload.get("error"):
        raise RuntimeError(f"JPL Horizons error: {payload['error']}")
    block = payload.get("result", "")
    if "$$SOE" not in block or "$$EOE" not in block:
        raise RuntimeError("JPL Horizons response did not contain vector rows")
    rows = []
    for line in block.split("$$SOE", 1)[1].split("$$EOE", 1)[0].splitlines():
        cells = [cell.strip() for cell in line.strip().rstrip(",").split(",")]
        if len(cells) < 8:
            continue
        values = [float(value.replace("D", "E")) for value in cells[2:8]]
        rows.append({
            "jd_tdb": float(cells[0]),
            "calendar_tdb": cells[1],
            "earth_sun_position_km": values[:3],
            "earth_sun_velocity_km_s": values[3:],
        })
    if not rows:
        raise RuntimeError("JPL Horizons returned an empty state table")
    return rows


def base_params(*, site_observer: bool = False) -> dict[str, str]:
    params = {
        "format": "json",
        "COMMAND": "'10'" if site_observer else "'399'",
        "OBJ_DATA": "'NO'",
        "MAKE_EPHEM": "'YES'",
        "EPHEM_TYPE": "'VECTORS'",
        "CENTER": "'coord@399'" if site_observer else "'500@10'",
        "TIME_TYPE": "'TDB'",
        "OUT_UNITS": "'KM-S'",
        "VEC_TABLE": "'2'",
        "REF_PLANE": "'FRAME'",
        "REF_SYSTEM": "'ICRF'",
        "VEC_CORR": "'NONE'",
        "CSV_FORMAT": "'YES'",
    }
    if site_observer:
        params.update({
            "COORD_TYPE": "'GEODETIC'",
            "SITE_COORD": "'35.2024000,31.7054000,0.000'",
        })
    return params


def norm(vector: list[float]) -> float:
    return math.sqrt(sum(value * value for value in vector))


def run_scan(repo: Path) -> dict[str, object]:
    worldline = json.loads((repo / "docs/_static/earth-worldline-intercept.json").read_text())
    coordinate = worldline["coordinate_model"]
    solar_velocity = coordinate["solar_velocity_icrf_km_s"]
    solar_acceleration = coordinate["solar_acceleration_icrf_km_s2"]

    common = base_params()
    site_common = base_params(site_observer=True)
    reference_row = horizons_rows({
        **common,
        "TLIST": f"{REFERENCE_IMAGE_JD_TDB:.12f}",
        "TLIST_TYPE": "'JD'",
    })[0]
    earth_reference = reference_row["earth_sun_velocity_km_s"]
    reference_image_solar_velocity = [
        solar_velocity[i] + solar_acceleration[i] * ROUTE_COVERING_DURATION_S
        for i in range(3)
    ]
    reference_velocity = [reference_image_solar_velocity[i] + earth_reference[i] for i in range(3)]
    reference_site_row = horizons_rows({
        **site_common,
        "TLIST": f"{REFERENCE_IMAGE_JD_TDB:.12f}",
        "TLIST_TYPE": "'JD'",
        "TIME_TYPE": "'TDB'",
    })[0]
    sun_from_site_reference = reference_site_row["earth_sun_velocity_km_s"]
    reference_site_velocity = [
        reference_image_solar_velocity[i] - sun_from_site_reference[i] for i in range(3)
    ]

    # A 365-day window spans all orbital phases around the placeholder epoch.
    start_offset_days, stop_offset_days = -182.0, 183.0
    start_jd = PLACEHOLDER_TARGET_JD_TDB + start_offset_days
    stop_jd = PLACEHOLDER_TARGET_JD_TDB + stop_offset_days
    coarse_rows = horizons_rows({
        **common,
        "START_TIME": f"'JD {start_jd:.3f}'",
        "STOP_TIME": f"'JD {stop_jd:.3f}'",
        "STEP_SIZE": "'1 d'",
    })
    coarse_site_rows = horizons_rows({
        **site_common,
        "START_TIME": f"'JD {start_jd:.3f}'",
        "STOP_TIME": f"'JD {stop_jd:.3f}'",
        "STEP_SIZE": "'1 d'",
    })

    def compare(row: dict[str, object], site_row: dict[str, object] | None = None) -> dict[str, object]:
        dt_s = (float(row["jd_tdb"]) - REFERENCE_JD_TDB) * SECONDS_PER_DAY
        earth_velocity = row["earth_sun_velocity_km_s"]
        translated_velocity = [
            solar_velocity[i] + solar_acceleration[i] * dt_s + earth_velocity[i]
            for i in range(3)
        ]
        result = {
            "jd_tdb": row["jd_tdb"],
            "calendar_tdb": row["calendar_tdb"],
            "offset_from_placeholder_days": float(row["jd_tdb"]) - PLACEHOLDER_TARGET_JD_TDB,
            "translated_earth_geocenter_velocity_icrf_km_s": translated_velocity,
            "velocity_mismatch_under_translation_km_s": norm([
                translated_velocity[i] - reference_velocity[i] for i in range(3)
            ]),
        }
        if site_row is not None:
            sun_from_site = site_row["earth_sun_velocity_km_s"]
            translated_site_velocity = [
                solar_velocity[i] + solar_acceleration[i] * dt_s - sun_from_site[i]
                for i in range(3)
            ]
            result["translated_site_velocity_icrf_km_s"] = translated_site_velocity
            result["site_velocity_mismatch_under_translation_km_s"] = norm([
                translated_site_velocity[i] - reference_site_velocity[i] for i in range(3)
            ])
            result["maximum_geocenter_or_site_velocity_mismatch_km_s"] = max(
                result["velocity_mismatch_under_translation_km_s"],
                result["site_velocity_mismatch_under_translation_km_s"],
            )
        return result

    if len(coarse_rows) != len(coarse_site_rows):
        raise RuntimeError("Earth-center and geodetic-site scan grids differ")
    coarse = [compare(row, site_row) for row, site_row in zip(coarse_rows, coarse_site_rows, strict=True)]
    coarse_geo_best = min(coarse, key=lambda row: row["velocity_mismatch_under_translation_km_s"])
    coarse_site_best = min(coarse, key=lambda row: row["site_velocity_mismatch_under_translation_km_s"])
    coarse_joint_best = min(coarse, key=lambda row: row["maximum_geocenter_or_site_velocity_mismatch_km_s"])

    def fine_grid(center_jd: float, *, site_observer: bool) -> list[dict[str, object]]:
        return horizons_rows({
            **(site_common if site_observer else common),
            "START_TIME": f"'JD {center_jd-1:.6f}'",
            "STOP_TIME": f"'JD {center_jd+1:.6f}'",
            "STEP_SIZE": "'10 m'",
        })

    fine_geo_rows = fine_grid(float(coarse_joint_best["jd_tdb"]), site_observer=False)
    fine_site_rows = fine_grid(float(coarse_joint_best["jd_tdb"]), site_observer=True)
    if len(fine_geo_rows) != len(fine_site_rows):
        raise RuntimeError("Fine Earth-center and site scan grids differ")
    fine = [compare(geo_row, site_row) for geo_row, site_row in zip(fine_geo_rows, fine_site_rows, strict=True)]
    best_geo = min(fine, key=lambda row: row["velocity_mismatch_under_translation_km_s"])
    best_site = min(fine, key=lambda row: row["site_velocity_mismatch_under_translation_km_s"])
    best_joint = min(fine, key=lambda row: row["maximum_geocenter_or_site_velocity_mismatch_km_s"])
    placeholder = next(row for row in coarse if abs(row["jd_tdb"] - PLACEHOLDER_TARGET_JD_TDB) < 1e-8)

    return {
        "title": "Earth tangent-periodicity date scan for the flat quotient benchmark",
        "source": {
            "name": "NASA/JPL Horizons DE441 Earth-Sun vectors",
            "url": HORIZONS_API,
            "documentation": "https://ssd.jpl.nasa.gov/horizons/manual.html",
            "frame": "ICRF",
            "time_scale": "TDB",
            "vector_correction": "NONE",
        },
        "model": "Earth heliocentric velocity from Horizons plus the book's constant local solar Galactic velocity and acceleration. The geodetic-site query also includes Earth's modeled rotation at the Bethlehem proxy. The reference state is evaluated 300 seconds after departure, at the route's deck-translated source endpoint. A pure spacetime translation preserves four-velocity; these are necessary endpoint tangent checks only.",
        "reference_jd_tdb": REFERENCE_JD_TDB,
        "reference_deck_image_jd_tdb": REFERENCE_IMAGE_JD_TDB,
        "reference_deck_image_offset_seconds": ROUTE_COVERING_DURATION_S,
        "placeholder_target_jd_tdb": PLACEHOLDER_TARGET_JD_TDB,
        "search_window_days": [start_offset_days, stop_offset_days],
        "coarse_step": "1 day",
        "fine_step": "10 minutes",
        "coarse_sample_count": len(coarse),
        "fine_sample_count": len(fine),
        "reference_earth_geocenter_velocity_icrf_km_s": reference_velocity,
        "reference_site_velocity_icrf_km_s": reference_site_velocity,
        "placeholder_geocenter_mismatch_km_s": placeholder["velocity_mismatch_under_translation_km_s"],
        "placeholder_site_mismatch_km_s": placeholder["site_velocity_mismatch_under_translation_km_s"],
        "best_fine_geocenter_sample": best_geo,
        "best_fine_site_sample": best_site,
        "best_fine_joint_sample": best_joint,
        "coarse_samples": coarse,
        "fine_samples": fine,
        "interpretation": "Changing the candidate date can reduce the nominal endpoint tangent mismatch. The best sampled geocenter and Bethlehem-site velocities need not occur at the same target date. Even exact endpoint velocity agreement would be only a necessary endpoint check, not proof that the complete Earth stress-energy worldtube is deck-periodic. The ancient Earth orientation, other sources, and the full temporal history remain unsolved.",
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--output",
        type=Path,
        default=Path(__file__).resolve().parents[1] / "docs/_static/earth-quotient-tangent-scan.json",
    )
    args = parser.parse_args()
    result = run_scan(Path(__file__).resolve().parents[1])
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "output": str(args.output),
        "placeholder_geocenter_mismatch_km_s": result["placeholder_geocenter_mismatch_km_s"],
        "placeholder_site_mismatch_km_s": result["placeholder_site_mismatch_km_s"],
        "best_fine_geocenter_sample": result["best_fine_geocenter_sample"],
        "best_fine_site_sample": result["best_fine_site_sample"],
        "best_fine_joint_sample": result["best_fine_joint_sample"],
    }, indent=2))


if __name__ == "__main__":
    main()
