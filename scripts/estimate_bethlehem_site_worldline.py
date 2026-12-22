#!/usr/bin/env python3
"""Query a JPL Horizons topocentric endpoint proxy for the Bethlehem mission.

The target and reference use the same approximate Bethlehem city-center
geodetic coordinates. The BCE date is only the existing 6 BCE placeholder;
this is an orientation/site sensitivity artifact, not a historical sighting
date or a validated ancient Earth-orientation solution.
"""
from __future__ import annotations

import argparse
import json
import math
import urllib.parse
import urllib.request
from pathlib import Path

HORIZONS_API = "https://ssd.jpl.nasa.gov/api/horizons.api"
TARGET_JD_TDB = 1719520.5
REFERENCE_JD_TDB = 2461330.5
SITE_LON_E_DEG = 35.2024
SITE_LAT_DEG = 31.7054
SITE_ALT_KM = 0.0
KM_PER_LY = 9460730472580.8
SITE_SEPARATION_BOUND_KM = 12756.274
C_KM_S = 299792.458
SECONDS_PER_JULIAN_YEAR = 31557600.0


def horizons_sun_vectors(center: str, *, geodetic_site: bool) -> dict[float, dict[str, object]]:
    params = {
        "format": "json",
        "COMMAND": "'10'",
        "OBJ_DATA": "'NO'",
        "MAKE_EPHEM": "'YES'",
        "EPHEM_TYPE": "'VECTORS'",
        "CENTER": f"'{center}'",
        "TLIST": f"{TARGET_JD_TDB:.1f},{REFERENCE_JD_TDB:.1f}",
        "TLIST_TYPE": "'JD'",
        "TIME_TYPE": "'TDB'",
        "OUT_UNITS": "'KM-S'",
        "VEC_TABLE": "'2'",
        "REF_PLANE": "'FRAME'",
        "REF_SYSTEM": "'ICRF'",
        "VEC_CORR": "'NONE'",
        "CSV_FORMAT": "'YES'",
    }
    if geodetic_site:
        params.update(
            {
                "COORD_TYPE": "'GEODETIC'",
                "SITE_COORD": f"'{SITE_LON_E_DEG:.7f},{SITE_LAT_DEG:.7f},{SITE_ALT_KM:.3f}'",
            }
        )
    url = HORIZONS_API + "?" + urllib.parse.urlencode(params)
    with urllib.request.urlopen(url, timeout=90) as response:
        payload = json.load(response)
    if payload.get("error"):
        raise RuntimeError(f"Horizons error for center {center}: {payload['error']}")
    block = payload.get("result", "")
    if "$$SOE" not in block or "$$EOE" not in block:
        raise RuntimeError(f"Horizons returned no vector rows for center {center}")
    rows: dict[float, dict[str, object]] = {}
    for line in block.split("$$SOE", 1)[1].split("$$EOE", 1)[0].splitlines():
        cells = [cell.strip() for cell in line.strip().rstrip(",").split(",")]
        if len(cells) < 8:
            continue
        jd = float(cells[0])
        v = [float(value.replace("D", "E")) for value in cells[2:8]]
        rows[jd] = {
            "calendar_tdb": cells[1],
            "position_km": v[:3],
            "velocity_km_s": v[3:],
        }
    if set(rows) != {TARGET_JD_TDB, REFERENCE_JD_TDB}:
        raise RuntimeError(f"Horizons returned unexpected epochs for center {center}: {sorted(rows)}")
    return rows


def sub(a: list[float], b: list[float]) -> list[float]:
    return [x - y for x, y in zip(a, b, strict=True)]


def norm(a: list[float]) -> float:
    return math.sqrt(sum(x * x for x in a))


def build_result(repo: Path) -> dict[str, object]:
    geocenter = horizons_sun_vectors("500@399", geodetic_site=False)
    site = horizons_sun_vectors("coord@399", geodetic_site=True)
    earth = json.loads((repo / "docs/_static/earth-worldline-intercept.json").read_text())
    marker = next(item for item in earth["candidate_events"] if "6 BCE" in item["name"])
    site_offsets: dict[str, dict[str, object]] = {}
    for name, jd in (("target", TARGET_JD_TDB), ("reference", REFERENCE_JD_TDB)):
        # Sun/geocenter minus Sun/site equals site/geocenter in the same frame.
        position = sub(geocenter[jd]["position_km"], site[jd]["position_km"])
        velocity = sub(geocenter[jd]["velocity_km_s"], site[jd]["velocity_km_s"])
        site_offsets[name] = {
            "jd_tdb": jd,
            "calendar_tdb": geocenter[jd]["calendar_tdb"],
            "site_position_relative_to_geocenter_icrf_km": position,
            "site_velocity_relative_to_geocenter_icrf_km_s": velocity,
            "site_speed_relative_to_geocenter_km_s": norm(velocity),
        }
    correction = sub(
        site_offsets["target"]["site_position_relative_to_geocenter_icrf_km"],
        site_offsets["reference"]["site_position_relative_to_geocenter_icrf_km"],
    )
    correction_ly = [value / KM_PER_LY for value in correction]
    earth_chord = marker["position_relative_to_present_earth_center_ly"]
    corrected_chord = [earth_chord[i] + correction_ly[i] for i in range(3)]
    solar_velocity = earth["coordinate_model"]["solar_velocity_icrf_km_s"]
    solar_acceleration = earth["coordinate_model"]["solar_acceleration_icrf_km_s2"]
    for name, jd in (("target", TARGET_JD_TDB), ("reference", REFERENCE_JD_TDB)):
        dt = (jd - REFERENCE_JD_TDB) * 86400.0
        # The geocenter query is Sun relative Earth; negate it to get Earth's
        # heliocentric velocity, then add the artifact's local solar motion.
        earth_orbit_velocity = [-v for v in geocenter[jd]["velocity_km_s"]]
        sun_galactic_velocity = [solar_velocity[i] + solar_acceleration[i] * dt for i in range(3)]
        earth_velocity = [sun_galactic_velocity[i] + earth_orbit_velocity[i] for i in range(3)]
        site_velocity = site_offsets[name]["site_velocity_relative_to_geocenter_icrf_km_s"]
        site_offsets[name]["estimated_geocenter_velocity_icrf_km_s"] = earth_velocity
        site_offsets[name]["estimated_site_velocity_icrf_km_s"] = [
            earth_velocity[i] + site_velocity[i] for i in range(3)
        ]
        site_offsets[name]["estimated_site_speed_icrf_km_s"] = norm(
            site_offsets[name]["estimated_site_velocity_icrf_km_s"]
        )

    chord_norm = norm(corrected_chord)
    ray_direction = [-value / chord_norm for value in corrected_chord]
    target_years = float(marker["lookback_julian_years"])
    leg_seconds = 150.0
    leg_ly = leg_seconds / SECONDS_PER_JULIAN_YEAR
    quotient_length_ly = chord_norm + leg_ly
    quotient_shift_years = target_years + leg_ly

    def doppler_factor(source_velocity: list[float], receiver_velocity: list[float], direction: list[float]) -> float:
        beta_s = [value / C_KM_S for value in source_velocity]
        beta_r = [value / C_KM_S for value in receiver_velocity]
        gamma_s = 1.0 / math.sqrt(1.0 - sum(value * value for value in beta_s))
        gamma_r = 1.0 / math.sqrt(1.0 - sum(value * value for value in beta_r))
        return gamma_r * (1.0 - sum(beta_r[i] * direction[i] for i in range(3))) / (
            gamma_s * (1.0 - sum(beta_s[i] * direction[i] for i in range(3)))
        )

    source_velocity = site_offsets["reference"]["estimated_site_velocity_icrf_km_s"]
    witness_velocity = site_offsets["target"]["estimated_site_velocity_icrf_km_s"]
    benchmark = {
        "assumption": "One-winding, perfectly aligned 300 s paired photon route; source and witness use the same geodetic site proxy; flat-cover special-relativistic endpoint Doppler only.",
        "leg_duration_seconds": leg_seconds,
        "target_lookback_julian_years": target_years,
        "quotient_spatial_length_ly": quotient_length_ly,
        "quotient_time_shift_julian_years": quotient_shift_years,
        "ray_direction_icrf": ray_direction,
        "outbound_frequency_ratio_witness_over_argo": doppler_factor(source_velocity, witness_velocity, ray_direction),
        "return_frequency_ratio_argo_over_scene": doppler_factor(witness_velocity, source_velocity, [-value for value in ray_direction]),
        "limits": "Not a prediction for a sourced chronology-changing metric; lensing, gravitational frequency shift, pulse transfer, and source/witness uncertainties are omitted.",
    }
    return {
        "title": "Bethlehem geodetic-site endpoint correction in ICRF",
        "source": {
            "name": "NASA/JPL Horizons API",
            "url": HORIZONS_API,
            "vector_frame": "ICRF",
            "time_scale": "TDB",
            "earth_orientation": "Horizons geodetic-site observer solution; ancient-epoch accuracy is not established here",
        },
        "site_proxy": {
            "name": "Bethlehem city-center proxy; not a recovered historical witness location",
            "longitude_east_deg": SITE_LON_E_DEG,
            "latitude_deg": SITE_LAT_DEG,
            "altitude_above_reference_ellipsoid_km": SITE_ALT_KM,
            "coordinate_source": "https://www.capstonebible.com/place/bethlehem",
            "assumption": "The same geodetic site is used for the present A.R.G.O. reference and the 6 BCE target solely to isolate the Earth-rotation/orientation endpoint correction.",
        },
        "target_event": {
            "name": marker["name"],
            "jd_tdb": TARGET_JD_TDB,
            "lookback_julian_years": marker["lookback_julian_years"],
            "date_status": "17 October is a computational placeholder, not a Star-of-Bethlehem date determination.",
        },
        "reference_event": {
            "jd_tdb": REFERENCE_JD_TDB,
            "calendar_tdb": "A.D. 2026-Oct-17 00:00:00.0000",
        },
        "site_states": site_offsets,
        "300_second_route_doppler_benchmark": benchmark,
        "site_position_correction_target_minus_reference_icrf_km": correction,
        "site_position_correction_target_minus_reference_ly": correction_ly,
        "site_position_correction_norm_km": norm(correction),
        "surface_to_surface_bound_km": SITE_SEPARATION_BOUND_KM,
        "geocenter_chord_ly": earth_chord,
        "same_site_proxy_chord_ly": corrected_chord,
        "same_site_proxy_chord_norm_ly": norm(corrected_chord),
        "limits": [
            "Uses a modern city-center coordinate and zero ellipsoidal altitude; neither is a historical observer survey.",
            "The same site is assigned to A.R.G.O. and the witness; the actual A.R.G.O. base is unknown.",
            "The event date/time is the existing placeholder, not a witnessed event.",
            "Horizons returns a geodetic-site orientation at the requested BCE epoch, but this artifact does not validate the long-term orientation model accuracy.",
            "The Galactic displacement remains the local-velocity approximation in the Earth-worldline artifact; this adds site rotation only and does not create a spacetime route.",
        ],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--output",
        type=Path,
        default=Path(__file__).resolve().parents[1] / "docs/_static/bethlehem-site-worldline.json",
    )
    args = parser.parse_args()
    result = build_result(Path(__file__).resolve().parents[1])
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({
        "output": str(args.output),
        "site_position_correction_target_minus_reference_icrf_km": result["site_position_correction_target_minus_reference_icrf_km"],
        "site_position_correction_norm_km": result["site_position_correction_norm_km"],
        "same_site_proxy_chord_ly": result["same_site_proxy_chord_ly"],
        "same_site_proxy_chord_norm_ly": result["same_site_proxy_chord_norm_ly"],
    }, indent=2))


if __name__ == "__main__":
    main()
