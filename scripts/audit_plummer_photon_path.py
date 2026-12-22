#!/usr/bin/env python3
"""Weak-field photon propagation through a transparent Plummer lens.

Uses the Born/straight-ray limit in the isotropic weak-field metric. This is
an optical lens calculation only; it has no chronology-changing geometry.
"""
from __future__ import annotations

import json
import math
from pathlib import Path

G = 6.67430e-11
C = 299_792_458.0
AU = 149_597_870_700.0
YEAR = 365.25 * 86400.0
OUT = Path(__file__).resolve().parents[1] / "docs/_static/plummer-photon-path.json"


def evaluate(mass_kg: float, scale_radius_m: float, impact_m: float,
             endpoint_distance_m: float, lookback_years: float) -> dict[str, float | str]:
    if min(mass_kg, scale_radius_m, impact_m, endpoint_distance_m) <= 0:
        raise ValueError("mass, scale radius, impact parameter and endpoint distance must be positive")
    q = math.sqrt(impact_m**2 + scale_radius_m**2)
    # Integrated transverse gradient of the Plummer potential along a straight ray.
    bend = 4.0 * G * mass_kg * impact_m / (C**2 * (impact_m**2 + scale_radius_m**2))
    # Finite-endpoint Shapiro excess in the first-order weak-field metric.
    excess = 4.0 * G * mass_kg / C**3 * math.asinh(endpoint_distance_m / q)
    compactness = G * mass_kg / (scale_radius_m * C**2)
    requested = lookback_years * YEAR
    return {
        "model": "static transparent Plummer lens; first-order weak-field straight-ray propagation",
        "mass_kg": mass_kg,
        "scale_radius_m": scale_radius_m,
        "impact_parameter_m": impact_m,
        "endpoint_distance_each_side_m": endpoint_distance_m,
        "straight_ray_bending_rad": bend,
        "straight_ray_bending_arcsec": bend * 206264.80624709636,
        "finite_endpoint_shapiro_excess_s": excess,
        "direct_dark_matter_absorption_probability": 0.0,
        "direct_dark_matter_scattering_probability": 0.0,
        "weak_field_parameter_GM_over_ac2": compactness,
        "requested_historical_lookback_years": lookback_years,
        "required_chronology_shift_s": requested,
        "lookback_to_shapiro_excess_ratio": requested / excess,
        "interpretation": "The ray is bent and delayed while remaining future-directed; this lens does not connect to a past-dated event.",
    }


def main() -> None:
    # Values correspond approximately to the interactive lens page's default
    # cloud controls: log sliders for M=10^6..10^30 kg and a=10..10^12 m.
    mass = 10.0 ** (6.0 + 24.0 * 0.520)
    radius = 10.0 ** (1.0 + 11.0 * 0.450)
    result = evaluate(mass, radius, radius, AU, 2030.964437489177)
    OUT.write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
