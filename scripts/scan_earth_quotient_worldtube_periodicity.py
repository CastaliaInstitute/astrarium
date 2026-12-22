#!/usr/bin/env python3
"""Test Earth-geocenter periodicity over a year for the selected quotient shift.

For a constant spacetime translation, a deck-periodic Earth worldline must obey
x(t+Delta)-x(t)=L and v(t+Delta)=v(t) throughout the interval. This script
chooses L to match the selected central event exactly, then tests whether that
same translation maps a full one-year Earth-geocenter segment onto itself.
"""
from __future__ import annotations

import argparse
import json
import math
import urllib.parse
import urllib.request
from pathlib import Path

HORIZONS_API = "https://ssd.jpl.nasa.gov/api/horizons.api"
SECONDS_PER_DAY = 86_400.0


def vec_norm(vector: list[float]) -> float:
    return math.sqrt(sum(component * component for component in vector))


def horizons_earth_rows(start_jd: float, stop_jd: float) -> list[dict[str, object]]:
    params = {
        "format": "json",
        "COMMAND": "'399'",
        "OBJ_DATA": "'NO'",
        "MAKE_EPHEM": "'YES'",
        "EPHEM_TYPE": "'VECTORS'",
        "CENTER": "'500@10'",
        "TIME_TYPE": "'TDB'",
        "START_TIME": f"'JD {start_jd:.12f}'",
        "STOP_TIME": f"'JD {stop_jd:.12f}'",
        "STEP_SIZE": "'1 d'",
        "OUT_UNITS": "'KM-S'",
        "VEC_TABLE": "'2'",
        "REF_PLANE": "'FRAME'",
        "REF_SYSTEM": "'ICRF'",
        "VEC_CORR": "'NONE'",
        "CSV_FORMAT": "'YES'",
    }
    url = HORIZONS_API + "?" + urllib.parse.urlencode(params)
    with urllib.request.urlopen(url, timeout=90) as response:
        payload = json.load(response)
    if payload.get("error"):
        raise RuntimeError(f"JPL Horizons error: {payload['error']}")
    result = payload.get("result", "")
    if "$$SOE" not in result or "$$EOE" not in result:
        raise RuntimeError("JPL Horizons response did not contain vector rows")
    rows = []
    for line in result.split("$$SOE", 1)[1].split("$$EOE", 1)[0].splitlines():
        cells = [cell.strip() for cell in line.strip().rstrip(",").split(",")]
        if len(cells) < 8:
            continue
        values = [float(value.replace("D", "E")) for value in cells[2:8]]
        rows.append({
            "jd_tdb": float(cells[0]),
            "calendar_tdb": cells[1],
            "position_earth_sun_km": values[:3],
            "velocity_earth_sun_km_s": values[3:],
        })
    return rows


def run_scan(repo: Path) -> dict[str, object]:
    tangent = json.loads((repo / "docs/_static/earth-quotient-tangent-scan.json").read_text())
    worldline = json.loads((repo / "docs/_static/earth-worldline-intercept.json").read_text())
    mission = json.loads((repo / "docs/_static/bethlehem-quotient-ship-mission.json").read_text())
    best = tangent["best_fine_joint_sample"]
    target_witness_jd = float(best["jd_tdb"])
    photon_delay_s = float(mission["target"]["source_event_is_before_witness_by_seconds"])
    target_source_jd = target_witness_jd - photon_delay_s / SECONDS_PER_DAY
    reference_image_jd = float(tangent["reference_deck_image_jd_tdb"])
    time_shift_days = reference_image_jd - target_source_jd
    solar_velocity = worldline["coordinate_model"]["solar_velocity_icrf_km_s"]
    solar_acceleration = worldline["coordinate_model"]["solar_acceleration_icrf_km_s2"]
    reference_jd = float(tangent["reference_jd_tdb"])

    start_target_jd = target_source_jd - 182.0
    stop_target_jd = target_source_jd + 183.0
    target_rows = horizons_earth_rows(start_target_jd, stop_target_jd)
    image_rows = horizons_earth_rows(start_target_jd + time_shift_days,
                                     stop_target_jd + time_shift_days)
    if len(target_rows) != len(image_rows) or len(target_rows) < 360:
        raise RuntimeError("Paired Horizons windows do not contain matching annual samples")

    def global_state(row: dict[str, object]) -> tuple[list[float], list[float]]:
        dt_s = (float(row["jd_tdb"]) - reference_jd) * SECONDS_PER_DAY
        earth_position = row["position_earth_sun_km"]
        earth_velocity = row["velocity_earth_sun_km_s"]
        position = [
            solar_velocity[i] * dt_s
            + 0.5 * solar_acceleration[i] * dt_s * dt_s
            + earth_position[i]
            for i in range(3)
        ]
        velocity = [
            solar_velocity[i] + solar_acceleration[i] * dt_s + earth_velocity[i]
            for i in range(3)
        ]
        return position, velocity

    target_states = [global_state(row) for row in target_rows]
    image_states = [global_state(row) for row in image_rows]
    center_index = min(range(len(target_rows)), key=lambda i: abs(float(target_rows[i]["jd_tdb"]) - target_source_jd))
    center_translation = [
        image_states[center_index][0][axis] - target_states[center_index][0][axis]
        for axis in range(3)
    ]

    samples = []
    for target_row, image_row, (target_pos, target_vel), (image_pos, image_vel) in zip(
        target_rows, image_rows, target_states, image_states, strict=True
    ):
        position_shift = [image_pos[i] - target_pos[i] for i in range(3)]
        position_residual = [position_shift[i] - center_translation[i] for i in range(3)]
        velocity_residual = [image_vel[i] - target_vel[i] for i in range(3)]
        samples.append({
            "target_jd_tdb": target_row["jd_tdb"],
            "target_calendar_tdb": target_row["calendar_tdb"],
            "offset_from_selected_event_days": float(target_row["jd_tdb"]) - target_source_jd,
            "target_geocenter_position_icrf_km": target_pos,
            "target_geocenter_velocity_icrf_km_s": target_vel,
            "reference_image_position_icrf_km": image_pos,
            "reference_image_velocity_icrf_km_s": image_vel,
            "deck_position_shift_km": position_shift,
            "position_residual_from_center_translation_km": vec_norm(position_residual),
            "velocity_mismatch_under_same_translation_km_s": vec_norm(velocity_residual),
        })

    position_residuals = [row["position_residual_from_center_translation_km"] for row in samples]
    velocity_mismatches = [row["velocity_mismatch_under_same_translation_km_s"] for row in samples]
    one_day_before = min(samples, key=lambda row: abs(row["offset_from_selected_event_days"] + 1.0))
    one_day_after = min(samples, key=lambda row: abs(row["offset_from_selected_event_days"] - 1.0))
    center_target_position, center_target_velocity = target_states[center_index]
    center_image_position, center_image_velocity = image_states[center_index]
    center_velocity_mismatch = vec_norm([
        center_image_velocity[i] - center_target_velocity[i] for i in range(3)
    ])
    return {
        "title": "One-year Earth-geocenter worldline periodicity screen",
        "source": tangent["source"],
        "model": "JPL Horizons Earth-Sun state vectors plus the book's local constant-acceleration solar Galactic approximation. The deck time shift is fixed from the selected candidate event to the reference image 300 seconds after departure. The spatial shift is set to match Earth centers at that one event, then held fixed across the annual interval.",
        "deck_time_shift_days": time_shift_days,
        "deck_time_shift_julian_years": time_shift_days / 365.25,
        "selected_target_event": best,
        "source_event_jd_tdb": target_source_jd,
        "witness_event_jd_tdb": target_witness_jd,
        "ordinary_source_to_witness_photon_delay_s": photon_delay_s,
        "selected_reference_image_jd_tdb": reference_image_jd,
        "annual_source_event_window_jd_tdb": [start_target_jd, stop_target_jd],
        "daily_sample_count": len(samples),
        "deck_spatial_translation_km_fixed_at_center_event": center_translation,
        "center_event_geocenter_velocity_mismatch_km_s": center_velocity_mismatch,
        "one_day_before_position_residual_km": one_day_before["position_residual_from_center_translation_km"],
        "one_day_after_position_residual_km": one_day_after["position_residual_from_center_translation_km"],
        "position_residual_max_km": max(position_residuals),
        "position_residual_rms_km": math.sqrt(sum(value * value for value in position_residuals) / len(position_residuals)),
        "velocity_mismatch_max_km_s": max(velocity_mismatches),
        "velocity_mismatch_rms_km_s": math.sqrt(sum(value * value for value in velocity_mismatches) / len(velocity_mismatches)),
        "samples": samples,
        "periodicity_condition": "For one constant translation to map the Earth-geocenter worldline through this interval, the deck spatial shift must be constant and the translated velocity must match at every paired event. A center-event fit alone is insufficient.",
        "interpretation": "This is a one-year necessary-condition screen, not a full matter-source calculation. It omits Earth's orientation and internal mass distribution, other solar-system bodies, uncertainty in ancient DE441 states, and any sourced chronology-changing metric. A nonzero annual residual rejects exact Earth-geocenter periodicity for this fixed translation in the stated kinematic model.",
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--output",
        type=Path,
        default=Path(__file__).resolve().parents[1] / "docs/_static/earth-quotient-worldtube-scan.json",
    )
    args = parser.parse_args()
    result = run_scan(Path(__file__).resolve().parents[1])
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "output": str(args.output),
        "daily_sample_count": result["daily_sample_count"],
        "center_event_geocenter_velocity_mismatch_km_s": result["center_event_geocenter_velocity_mismatch_km_s"],
        "one_day_after_position_residual_km": result["one_day_after_position_residual_km"],
        "position_residual_max_km": result["position_residual_max_km"],
        "position_residual_rms_km": result["position_residual_rms_km"],
        "velocity_mismatch_max_km_s": result["velocity_mismatch_max_km_s"],
        "velocity_mismatch_rms_km_s": result["velocity_mismatch_rms_km_s"],
    }, indent=2))


if __name__ == "__main__":
    main()
