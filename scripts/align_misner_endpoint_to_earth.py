#!/usr/bin/env python3
"""Align the joined Misner toy's timelike endpoint vector with a flat Earth chord.

This computes a Lorentz-frame endpoint match only. It does not embed Earth's
worldline, source the quotient metric, or establish a physical time drive.
"""

from __future__ import annotations

import argparse
import json
import math
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
EARTH_FILE = ROOT / "docs/_static/earth-worldline-intercept.json"
SECONDS_PER_JULIAN_YEAR = 365.25 * 86400.0
C = 299_792_458.0


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--duration-seconds", type=float, default=300.0)
    parser.add_argument("--length-scale-ly", type=float, default=1000.0)
    parser.add_argument("--winding", type=int, default=13)
    parser.add_argument("--event-name", default="6 BCE candidate epoch (17 October placeholder)")
    parser.add_argument("--earth-file", type=Path, default=EARTH_FILE)
    args = parser.parse_args()

    if args.duration_seconds <= 0 or args.length_scale_ly <= 0 or args.winding <= 0:
        parser.error("duration, length scale, and winding must be positive")

    data = json.loads(args.earth_file.read_text())
    event = next((e for e in data["candidate_events"] if e["name"] == args.event_name), None)
    if event is None:
        parser.error(f"event not found: {args.event_name}")

    earth_dt = float(event["lookback_julian_years"])
    past_relative = [float(x) for x in event["position_relative_to_present_earth_center_ly"]]
    earth_delta_x = [-x for x in past_relative]  # target epoch -> present event
    earth_distance = math.sqrt(sum(x * x for x in earth_delta_x))
    earth_chord_proper_years = math.sqrt(earth_dt * earth_dt - earth_distance * earth_distance)

    tau = args.duration_seconds
    L_ly = args.length_scale_ly
    k = args.winding
    target_ratio = earth_chord_proper_years * SECONDS_PER_JULIAN_YEAR / tau
    ek = math.exp(k * math.pi)
    emk = math.exp(-k * math.pi)
    q_squared = ek - (math.pi * target_ratio) ** 2 / (1.0 - emk)
    if q_squared <= 1.0:
        parser.error("chosen winding cannot reach the target proper-time ratio on this radial branch")
    q = math.sqrt(q_squared)

    # Upper fixed-T orbit and lower source share this dimensionless source event.
    T_source = (C * tau / (2.0 * math.pi * L_ly * SECONDS_PER_JULIAN_YEAR * C)) ** 2
    # The c factors cancel; retain the expression above to document seconds/length.
    T_witness = q_squared * T_source
    rho_source = C * tau / (math.pi * L_ly * SECONDS_PER_JULIAN_YEAR * C)

    # Minkowski null coordinates u=ct+x=rho*exp(eta), v=ct-x=-rho*exp(-eta).
    delta_u_return = rho_source * (ek - q_squared)
    delta_v_return = rho_source * (1.0 - emk)
    cover_ct_return = 0.5 * (delta_u_return + delta_v_return)  # units of L
    cover_x_return = 0.5 * (delta_u_return - delta_v_return)  # units of L
    cover_rapidity = 0.5 * math.log(delta_u_return / delta_v_return)
    earth_rapidity = math.atanh(earth_distance / earth_dt)
    frame_rapidity_difference = cover_rapidity - earth_rapidity

    beacon_ct = 0.5 * rho_source * (q_squared - 1.0)
    return_proper_years = target_ratio * tau / SECONDS_PER_JULIAN_YEAR
    report = {
        "title": "Joined Misner quotient endpoint-vector alignment (flat-screen comparison)",
        "status": "endpoint vector alignment only; not an Earth worldline or sourced metric",
        "inputs": {
            "earth_event": event["name"],
            "earth_file": str(args.earth_file.relative_to(ROOT) if args.earth_file.is_relative_to(ROOT) else args.earth_file),
            "duration_seconds": tau,
            "length_scale_ly": L_ly,
            "return_winding": k,
        },
        "earth_flat_screen": {
            "future_coordinate_interval_julian_years": earth_dt,
            "future_displacement_ly": earth_delta_x,
            "spatial_distance_ly": earth_distance,
            "inertial_chord_proper_time_julian_years": earth_chord_proper_years,
            "chord_rapidity": earth_rapidity,
        },
        "quotient_candidate": {
            "source_T_tilde": T_source,
            "witness_T_tilde": T_witness,
            "q_sqrt_witness_over_source": q,
            "log10_source_T_tilde": math.log10(T_source),
            "log10_witness_T_tilde": math.log10(T_witness),
            "beacon_future_null": True,
            "beacon_c_delta_t_over_L": beacon_ct,
            "beacon_delta_x_over_L": beacon_ct,
            "return_future_timelike": delta_u_return > 0 and delta_v_return > 0,
            "return_proper_time_julian_years": return_proper_years,
            "return_c_delta_t_over_L": cover_ct_return,
            "return_delta_x_over_L": cover_x_return,
            "return_cover_rapidity": cover_rapidity,
            "frame_rapidity_difference_to_earth_chord": frame_rapidity_difference,
            "frame_gamma": math.cosh(frame_rapidity_difference),
            "frame_speed_deficit": 2.0 / (math.exp(2.0 * abs(frame_rapidity_difference)) + 1.0),
            "cover_coordinate_time_julian_years": cover_ct_return * L_ly,
            "cover_spatial_displacement_ly": cover_x_return * L_ly,
        },
        "interpretation": [
            "A spatial rotation and Lorentz transformation can align this timelike return displacement with the Earth flat-screen displacement because their invariant proper times were matched.",
            "The transformation is a change of covering chart, not a spacecraft maneuver or drive mechanism.",
            "The match does not embed Earth's accelerated/site worldline, match endpoint four-velocities, solve the scene-light return, or source the quotient geometry.",
        ],
    }
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
