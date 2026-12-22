#!/usr/bin/env python3
"""Export the notebook's computed two-bubble centerline for the web scene.

The exported path is the published model's analytic t-z centerline plus an Astrarium
candidate transverse offset and early support fade. It is not a solved 3+1 metric,
a verified full geodesic, or a collision-safe route.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from estimate_earth_target_state_3d import estimate  # noqa: E402
from estimate_two_bubble_sidestep_adm_source import calculate as calculate_sidestep_adm_source  # noqa: E402
from verify_two_bubble_sidestep_geodesic import verify as verify_sidestep_geodesic  # noqa: E402
from solve_two_bubble_encounter import (  # noqa: E402
    audit_timelike_normalization,
    calculate_encounter,
    sample_worldline,
)


def main() -> None:
    target = estimate()
    encounter = calculate_encounter(
        target_time_years=float(target["target_time_in_departure_frame_years"]),
        target_z_lightyears=float(target["target_distance_lightyears"]),
        frame_speed=0.75,
        alpha=10.0,
        omega=0.95,
        sidestep_factor=2.01,
        support_fade_margin_factor=100.0,
    )
    samples = sample_worldline(encounter, count=2400)
    sidestep_duration = float(encounter["return_sidestep_duration_years"])
    sidestep_audit = verify_sidestep_geodesic(
        amplitude_km=float(encounter["sidestep_amplitude_km"]),
        duration_years=sidestep_duration,
        support_radius_km=float(encounter["support_radius_km"]),
    )
    adm_source_audit = calculate_sidestep_adm_source(
        frame_speed=0.75,
        alpha=10.0,
        omega=0.95,
        sidestep_duration_years=sidestep_duration,
        sidestep_amplitude_km=float(encounter["sidestep_amplitude_km"]),
        support_radius_km=float(encounter["support_radius_km"]),
        fade_factor=100.0,
        samples=2000,
    )
    points: list[dict[str, float | str]] = []
    for segment, prefix in (("outbound", "outbound"), ("return", "return"), ("closure", "closure")):
        ts = samples[f"{prefix}_t"]
        taus = samples[f"{prefix}_tau"]
        xs = samples[f"{prefix}_x"]
        zs = samples[f"{prefix}_z"]
        for t, tau, x, z in zip(ts, taus, xs, zs):
            point = {"t_years": t, "tau_years": tau, "x_lightyears": x, "z_lightyears": z, "segment": segment}
            same_time_as_previous = bool(points) and abs(tau - float(points[-1]["tau_years"])) <= 1e-10
            same_segment_as_previous = bool(points) and segment == points[-1]["segment"]
            if not points or not same_time_as_previous or not same_segment_as_previous:
                points.append(point)

    payload = {
        "model": "Shoshany-Snodgrass analytic two-bubble CTG centerline with Astrarium transverse and fade-margin candidate",
        "frame": "departure-comoving inertial frame S; z aligned with transformed Earth-center target; x is the source profile's transverse sidestep; y=0",
        "parameters": {
            "U": 0.75, "alpha": 10.0, "omega": 0.95,
            "support_radius_km": 1.0, "sidestep_factor": 2.01,
            "sidestep_duration_years": encounter["return_sidestep_duration_years"],
            "support_fade_margin_factor": 100.0,
        },
        "target": {
            "scenario": target["scenario"],
            "target_identity_status": target["target_identity_status"],
            "t_years": encounter["target_event_time_S_years"],
            "tau_years": encounter["traveler_proper_time_at_target_years"],
            "z_lightyears": encounter["target_event_z_S_lightyears"],
            "coordinate_residual_km": encounter["target_coordinate_residual_km"],
            "root_precision": encounter["target_root_precision"],
            "exact_waypoint_in_return_samples": True,
            "distance_lightyears": target["target_distance_lightyears"],
            "position_icrf_lightyears": target["target_position_departure_frame_icrf_lightyears"],
            "flat_spacetime_causal_screen": target["flat_spacetime_causal_screen"],
            "interpretation": "Earth-center scenario event; the constructed curve passes through the modeled Earth center and is a collision, not a safe sighting.",
        },
        "timelike_normalization_audit": audit_timelike_normalization(encounter),
        "proper_time_status": encounter["proper_time_status"],
        "transverse_centerline_audit": {
            "scope": "candidate 3D centerline in each initial N=1, a=1 segment only; not the combined two-bubble 3+1 metric",
            "outbound": {
                **sidestep_audit,
                "direction_sign": 1,
                "ramp_fits_unit_lapse_window": sidestep_duration <= float(encounter["outgoing_initial_unit_lapse_duration_years"]),
            },
            "return": {
                **sidestep_audit,
                "direction_sign": -1,
                "ramp_fits_unit_lapse_window": sidestep_duration <= float(encounter["return_initial_unit_lapse_duration_years"]),
            },
            "both_ramps_fit": (
                sidestep_duration <= float(encounter["outgoing_initial_unit_lapse_duration_years"])
                and sidestep_duration <= float(encounter["return_initial_unit_lapse_duration_years"])
            ),
        },
        "transverse_adm_source_audit": adm_source_audit,
        "earth_site_uncertainty": {
            "model": "spherical endpoint bound using the WGS84 equatorial radius",
            "one_event_site_offset_bound_km": 6378.137,
            "two_independent_site_endpoint_separation_bound_km": 12756.274,
            "applied_to_computed_path": False,
            "status": "coarse position bound only; site location, Earth orientation, site velocity, and surface clearance are not modeled",
        },
        "summary": {
            "first_leg_years_in_S": encounter["T2_first_leg_years"],
            "first_leg_separation_lightyears": encounter["first_leg_separation_lightyears"],
            "proper_time_at_target_years": encounter["traveler_proper_time_at_target_years"],
            "proper_time_at_first_leg_endpoint_years": encounter["proper_time_at_first_leg_endpoint_years"],
            "loop_finish_time_years_in_S": encounter["loop_finish_time_S_years"],
            "outgoing_initial_unit_lapse_duration_years": encounter["outgoing_initial_unit_lapse_duration_years"],
            "return_initial_unit_lapse_duration_years": encounter["return_initial_unit_lapse_duration_years"],
            "transverse_ramp_duration_years": encounter["return_sidestep_duration_years"],
            "max_coordinate_time_years_in_S": max(float(p["t_years"]) for p in points),
            "min_coordinate_time_years_in_S": min(float(p["t_years"]) for p in points),
            "max_tau_years": max(float(p["tau_years"]) for p in points),
        },
        "limitations": [
            "The t-z centerline follows the paper's analytic construction; the transverse path and early-fade margins use an Astrarium candidate extension, not a solved full 3+1 metric.",
            "The 2.01 support-radius sidestep and 100 support-radius light-time fade are local support-separation margins; the full Einstein source and global finite-hull clearance are not computed.",
            "The isolated initial unit-lapse transverse-shift source audit is reported separately; it is not the full two-bubble Einstein tensor or a physical matter model.",
            f"The solver enforces that the {encounter['return_sidestep_duration_years']:g}-year transverse ramps finish before both unit-lapse segments end; this does not verify the full 3+1 geodesic.",
            "The CTC is centered on Earth's departure event and the selected ancient Earth-center event; both are modeled collisions.",
            "No Earth-site worldline, finite hull, planetary hazards, self-consistent common ephemeris frame, or photon path is solved.",
        ],
        "points": points,
    }
    out = ROOT / "docs" / "_static" / "data" / "argo-computed-worldline.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(payload, separators=(",", ":")) + "\n")
    print(f"Wrote {len(points)} computed worldline samples to {out.relative_to(ROOT)}")
    print(json.dumps(payload["summary"], indent=2))


if __name__ == "__main__":
    main()
