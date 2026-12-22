#!/usr/bin/env python3
"""Build a conditional proper-time versus excursion sweep for the two-bubble model.

This applies the published one-dimensional encounter calculation to the
DE441-anchored 6 BCE Earth-center placeholder. The transverse sidestep is only
the existing prescribed 3D candidate extension; this is not a sourced drive or
a full 3+1 geodesic.
"""
from __future__ import annotations

import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from estimate_earth_target_state_3d import estimate  # noqa: E402
from audit_two_bubble_local_geodesic import audit as audit_local_geodesic  # noqa: E402
from solve_two_bubble_encounter import (  # noqa: E402
    audit_timelike_normalization,
    calculate_encounter,
    sample_worldline,
)

SECONDS_PER_YEAR = 365.25 * 24 * 3600


def full_loop_proper_time_years(result: dict[str, float | str]) -> float:
    samples = sample_worldline(result, count=6000)
    return float(samples["closure_tau"][-1])


def summarize(result: dict[str, float | str], *, alpha: float, label: str) -> dict[str, float | str]:
    u = float(result["frame_speed_U"])
    v = float(result["average_bubble_speed_V"])
    threshold = 2.0 * v / (1.0 + v * v)
    return {
        "label": label,
        "alpha": alpha,
        "frame_speed_U": float(result["frame_speed_U"]),
        "duration_ratio_omega": float(result["omega"]),
        "transverse_sidestep_duration_seconds": float(result["return_sidestep_duration_years"]) * SECONDS_PER_YEAR,
        "target_proper_time_seconds": float(result["traveler_proper_time_at_target_years"]) * SECONDS_PER_YEAR,
        "target_coordinate_residual_seconds": float(result["target_coordinate_residual_years"]) * SECONDS_PER_YEAR,
        "target_coordinate_residual_km": float(result["target_coordinate_residual_km"]),
        "target_root_precision": str(result["target_root_precision"]),
        "full_loop_proper_time_years": full_loop_proper_time_years(result),
        "first_leg_separation_lightyears": float(result["first_leg_separation_lightyears"]),
        "bubble_speed_parameter_over_c": float(result["average_bubble_speed_V"]),
        "ctc_threshold_U": threshold,
        "ctc_condition_margin_U": u - threshold,
        "ctc_condition_satisfied": u > threshold,
        "timelike_normalization_audit": audit_timelike_normalization(result),
        "first_leg_coordinate_duration_seconds": float(result["T2_first_leg_years"]) * SECONDS_PER_YEAR,
        "outgoing_unit_lapse_window_seconds": float(result["outgoing_initial_unit_lapse_duration_years"]) * SECONDS_PER_YEAR,
        "return_unit_lapse_window_seconds": float(result["return_initial_unit_lapse_duration_years"]) * SECONDS_PER_YEAR,
        "sidestep_complete_at_target": bool(result["return_sidestep_complete_at_target"]),
    }


def build() -> dict[str, object]:
    target = estimate()
    target_t = float(target["target_time_in_departure_frame_years"])
    target_z = float(target["target_distance_lightyears"])

    # Hold the target and support scale fixed; only vary the profile parameter
    # alpha. A 60 s sidestep is needed for the compact candidate clock setting
    # to finish before both unit-lapse intervals end.
    u, omega = 0.9, 0.999
    sidestep_seconds = 60.0
    support_radius_km = 1.0
    sidestep_factor = 2.01
    fade_factor = 100.0

    def calculate(alpha: float) -> dict[str, float | str]:
        return calculate_encounter(
            target_time_years=target_t,
            target_z_lightyears=target_z,
            frame_speed=u,
            alpha=alpha,
            omega=omega,
            support_radius_km=support_radius_km,
            sidestep_duration_years=sidestep_seconds / SECONDS_PER_YEAR,
            sidestep_factor=sidestep_factor,
            support_fade_margin_factor=fade_factor,
        )

    target_seconds = 300.0
    low, high = 1.0e9, 1.5e9
    low_result, high_result = calculate(low), calculate(high)
    if not (float(low_result["traveler_proper_time_at_target_years"]) * SECONDS_PER_YEAR > target_seconds):
        raise RuntimeError("calibration lower bracket must arrive slower than the target proper time")
    if not (float(high_result["traveler_proper_time_at_target_years"]) * SECONDS_PER_YEAR < target_seconds):
        raise RuntimeError("calibration upper bracket must arrive faster than the target proper time")
    for _ in range(60):
        midpoint = 0.5 * (low + high)
        result = calculate(midpoint)
        proper_seconds = float(result["traveler_proper_time_at_target_years"]) * SECONDS_PER_YEAR
        if proper_seconds > target_seconds:
            low = midpoint
        else:
            high = midpoint
    calibrated_alpha = 0.5 * (low + high)
    calibrated_result = calculate(calibrated_alpha)

    # Logarithmic sample set with the exact 300 s calibration inserted.
    alphas = [10 ** (2.0 + i * (7.25 / 28.0)) for i in range(29)]
    alphas.append(calibrated_alpha)
    alphas = sorted(set(alphas))
    points = [summarize(calculate(alpha), alpha=alpha, label="profile sweep") for alpha in alphas]

    baseline_result = calculate_encounter(
        target_time_years=target_t,
        target_z_lightyears=target_z,
        frame_speed=0.75,
        alpha=10.0,
        omega=0.95,
        support_radius_km=support_radius_km,
        sidestep_duration_years=0.8,
        sidestep_factor=2.01,
        support_fade_margin_factor=fade_factor,
    )
    calibration = summarize(calibrated_result, alpha=calibrated_alpha, label="300 s target calibration")
    calibration["local_native_metric_audit"] = audit_local_geodesic(
        calibrated_result, samples=100_001
    )
    baseline = summarize(baseline_result, alpha=10.0, label="current scene parameters")

    # A compact gate ledger is generated alongside the kinematics so that a
    # tuned proper-time value cannot be mistaken for a viable mission.
    mission_gates = [
        {
            "gate": "Closed timelike loop criterion",
            "status": "met within 1+1 model" if calibration["ctc_condition_satisfied"] else "not met",
            "evidence": (f"U={calibration['frame_speed_U']:.6g} exceeds 2V/(1+V^2)="
                        f"{calibration['ctc_threshold_U']:.6g} by "
                        f"{calibration['ctc_condition_margin_U']:.6g}; this is the source model's symmetric closure condition."),
        },
        {
            "gate": "Timelike tangent normalization",
            "status": ("met in sampled 1+1 metric" if
                       calibration["timelike_normalization_audit"]["all_sampled_tangents_timelike"]
                       and calibration["timelike_normalization_audit"]["maximum_abs_normalization_residual"] < 1e-10
                       else "failed sampled 1+1 metric check"),
            "evidence": (f"Across {calibration['timelike_normalization_audit']['sample_count']} native-frame samples, "
                         f"max |g(u,u)+1|={calibration['timelike_normalization_audit']['maximum_abs_normalization_residual']:.3g}; "
                         "this checks normalization only, not the unsolved transverse geodesic or source."),
        },
        {
            "gate": "Local native-patch geodesic and positive lapse",
            "status": ("passes sampled isolated-patch check" if
                       calibration["local_native_metric_audit"]["both_isolated_transition_patches_have_positive_lapse_bound"]
                       and all(
                           report["max_relative_time_euler_lagrange_residual"] < 1e-12
                           and report["max_relative_z_euler_lagrange_residual"] < 1e-12
                           for report in calibration["local_native_metric_audit"]["transition_patches"].values()
                       ) else "fails sampled isolated-patch check"),
            "evidence": ("The lapse-gradient relation makes the sampled centerline Euler-Lagrange residuals vanish to relative precision "
                         f"{max(max(r['max_relative_time_euler_lagrange_residual'], r['max_relative_z_euler_lagrange_residual']) for r in calibration['local_native_metric_audit']['transition_patches'].values()):.3g}; "
                         "the conservative N lower bound is positive under 0<=s<=1 within the 1 km support. This does not test the joined metric or source."),
        },
        {
            "gate": "Target is a historical sighting event",
            "status": "not met",
            "evidence": "The selected event is the Earth's center placeholder, not a witness location or observation interval.",
        },
        {
            "gate": "Traveler reaches target in 300 s proper time",
            "status": "1+1 centerline fit only; not a 3+1 ship-clock result",
            "evidence": (f"The prescribed 1+1 profile gives {calibration['target_proper_time_seconds']:.6f} s at alpha={calibrated_alpha:.6g}. "
                         "The added transverse path has no solved combined metric, geodesic, or independently integrated proper time."),
        },
        {
            "gate": "Numerical target-event intersection",
            "status": "met in the 1+1 formula",
            "evidence": (f"The return-ray root is refined with 80-digit Decimal arithmetic; "
                         f"the calculated spatial residual is {calibration['target_coordinate_residual_km']:.3g} km. "
                         "This is only arithmetic precision for the prescribed centerline, not physical navigation accuracy."),
        },
        {
            "gate": "Continuous modeled centerline",
            "status": "met within 1+1 model",
            "evidence": "The sampled centerline is continuous; this does not establish formation or control of the required metric.",
        },
        {
            "gate": "Physical stress-energy source and backreaction",
            "status": "not calculated",
            "evidence": "No source field, stress-energy tensor, Einstein-equation solution, or coupled evolution is supplied.",
        },
        {
            "gate": "Chronology and global self-consistency",
            "status": "not calculated",
            "evidence": "The local centerline fit does not solve chronology-horizon behavior, global boundary conditions, or repeated-visit consistency.",
        },
        {
            "gate": "Finite-size collision clearance",
            "status": "fails at selected target",
            "evidence": "The selected target and loop closure are Earth's center; the plotted path is a collision and has no all-hazards clearance analysis.",
        },
        {
            "gate": "Optical route and witness-visible signal",
            "status": "not calculated",
            "evidence": "No null-geodesic bundle, photon transfer, brightness, spectrum, or witness-view prediction is part of this material-transit model.",
        },
    ]

    return {
        "title": "Conditional two-bubble target-clock versus excursion sweep",
        "model": "Shoshany-Snodgrass 1+1 analytic centerline, uniformly scaled to the selected event; prescribed transverse candidate path only",
        "target": {
            "description": "6 BCE October 17 Earth-center placeholder in the departure-rest frame; computational target only and a material collision",
            "time_S_years": target_t,
            "distance_lightyears": target_z,
            "source_estimator": "scripts/estimate_earth_target_state_3d.py",
        },
        "fixed_parameters": {
            "frame_speed_U": u,
            "duration_ratio_omega": omega,
            "support_radius_km": support_radius_km,
            "transverse_sidestep_factor": sidestep_factor,
            "transverse_sidestep_duration_seconds": sidestep_seconds,
            "support_fade_margin_factor_r2_over_c": fade_factor,
        },
        "baseline": baseline,
        "calibration": calibration,
        "mission_gates": mission_gates,
        "sweep": points,
        "interpretation_limits": [
            "The target proper time is calculated on the source paper's 1+1 centerline; the transverse sidestep is not a fully instantiated 3+1 metric or geodesic.",
            "The plotted traveler clock is inherited from the 1+1 formula and normalized to its endpoint; it is not independently integrated along the proposed 3D path.",
            "The isolated native-patch check verifies the prescribed centerline identities and a sufficient local lapse bound only; it does not certify the globally joined metric, support disjointness, or physical source.",
            "The high-precision root controls cancellation in the target-event intersection; the visualization's sampled worldline and all physical inputs are not thereby promoted to navigation-grade accuracy.",
            "The plotted V/c is the model's average bubble-speed parameter in the asymptotic chart, not the local speed of the traveler; it is superluminal for this calibration.",
            "The calibrated target is Earth's center, not a historical witness or safe surface site.",
            "Completing the full mathematical loop includes a long flat closure segment and takes about 2,031 traveler-years; the 300 s number is only departure-to-target proper time.",
            "No Einstein source, formation mechanism, stability analysis, energy budget, collision clearance, or photon path is solved.",
        ],
    }


if __name__ == "__main__":
    payload = build()
    out = ROOT / "docs" / "_static" / "data" / "two-bubble-clock-sweep.json"
    out.write_text(json.dumps(payload, indent=2) + "\n")
    print(f"Wrote conditional clock sweep to {out.relative_to(ROOT)}")
    print(json.dumps({"baseline": payload["baseline"], "calibration": payload["calibration"]}, indent=2))
