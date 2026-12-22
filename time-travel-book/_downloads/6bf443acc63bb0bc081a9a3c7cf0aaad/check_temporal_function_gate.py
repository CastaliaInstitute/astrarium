#!/usr/bin/env python3
"""Small causal-order gate for the A.R.G.O. photon-guide planning contract.

This is deliberately not a GR solver.  It checks the necessary global-time
condition in two control models (Minkowski and a static weak-field lens) and
labels a requested earlier Earth event as unreachable in those controls.
Passing this screen would still not establish a chronology-violating metric.
"""

from __future__ import annotations

import argparse
import json
import math

C = 299_792_458.0
YEAR_S = 365.25 * 86400.0
G = 6.67430e-11


def evaluate(*, distance_m: float, requested_past_years: float,
             lens_mass_kg: float, impact_parameter_m: float) -> dict[str, object]:
    if distance_m <= 0 or impact_parameter_m <= 0:
        raise ValueError("distance and impact parameter must be positive")
    if requested_past_years < 0 or lens_mass_kg < 0:
        raise ValueError("past years and lens mass must be nonnegative")

    flat_flight_s = distance_m / C
    # Point-mass, weak-field, nearly aligned Shapiro delay. The logarithm's
    # finite-endpoint scale is represented by 4 r1 r2 / b^2 ~ 4(D/2)^2/b^2.
    # This is a scale screen only; it is not a solved finite-source lens ray.
    endpoint_distance = distance_m / 2.0
    log_arg = max(1.0, 4.0 * endpoint_distance**2 / impact_parameter_m**2)
    shapiro_s = 2.0 * G * lens_mass_kg / C**3 * math.log(log_arg)
    weak_field_parameter = G * lens_mass_kg / (impact_parameter_m * C**2)
    deflection_rad = 4.0 * G * lens_mass_kg / (impact_parameter_m * C**2)
    weak_field_valid = weak_field_parameter < 1e-3
    requested_past_s = requested_past_years * YEAR_S
    requested_target_coordinate_s = -requested_past_s
    earliest_coordinate_arrival_s = flat_flight_s + shapiro_s
    misses_requested_event = earliest_coordinate_arrival_s > requested_target_coordinate_s

    return {
        "model": "Minkowski plus static weak-field point-mass Shapiro-delay scale screen",
        "distance_m": distance_m,
        "requested_past_years": requested_past_years,
        "emission_coordinate_time_s": 0.0,
        "requested_target_coordinate_time_s": requested_target_coordinate_s,
        "flat_null_flight_time_s": flat_flight_s,
        "static_lens_shapiro_delay_s": shapiro_s,
        "weak_field_parameter_GM_over_bc2": weak_field_parameter,
        "weak_field_screen_valid": weak_field_valid,
        "point_mass_deflection_rad_weak_field": deflection_rad,
        "earliest_control_model_arrival_after_emission_s": earliest_coordinate_arrival_s,
        "causal_order": (
            "earlier exterior-date request" if requested_target_coordinate_s < 0 else
            "simultaneous-coordinate request" if requested_target_coordinate_s == 0 else
            "future exterior-date request"
        ),
        "earliest_arrival_later_than_requested_target": misses_requested_event,
        "control_model_result": (
            "REJECT: requested endpoint is not in the causal future of the emission event in these control metrics; no future-directed null geodesic reaches it."
            if misses_requested_event else
            "PASS ONLY FOR CAUSAL ORDER: a future endpoint is not proof of a ray hit, visibility, or mission success."
        ),
        "mission_gate": "NOT EVALUATED: require a specified global metric, time orientation, source, and boundary-value geodesic solution; a past date label or lens delay is not a chronology-changing path.",
        "assumptions": [
            "The weak-field delay is a point-mass scale estimate, not an exact lens solution.",
            "Only the static weak-field regime is screened; strong-field and chronology-violating metrics are outside the calculation.",
            "A positive delay or lensing solution cannot be extrapolated into a time machine.",
        ],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--distance-m", type=float, default=C * YEAR_S,
                        help="Euclidean endpoint distance for the control screen (default: one light-year)")
    parser.add_argument("--requested-past-years", type=float, default=1.0,
                        help="How many exterior-calendar years before emission the target is labeled")
    parser.add_argument("--lens-mass-kg", type=float, default=0.0,
                        help="Illustrative static point-lens mass")
    parser.add_argument("--impact-parameter-m", type=float, default=1.0e9,
                        help="Illustrative closest approach to the point lens")
    parser.add_argument("--output", help="Optional JSON output path")
    args = parser.parse_args()
    result = evaluate(distance_m=args.distance_m,
                      requested_past_years=args.requested_past_years,
                      lens_mass_kg=args.lens_mass_kg,
                      impact_parameter_m=args.impact_parameter_m)
    serialized = json.dumps(result, indent=2) + "\n"
    if args.output:
        with open(args.output, "w", encoding="utf-8") as out:
            out.write(serialized)
    print(serialized, end="")


if __name__ == "__main__":
    main()
