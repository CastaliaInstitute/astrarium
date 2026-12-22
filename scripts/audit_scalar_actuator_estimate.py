#!/usr/bin/env python3
"""Recompute the conditional long-range scalar-actuator scale audit.

This is an independent arithmetic audit of the weak-field, unscreened,
static point-source estimate documented in temporal-drive-candidate.md.
It is not a nonlinear scalar/Einstein solve, an actuator design, or evidence
for a past-directed signal. The deliberately extreme outputs are used to
flag where the assumed linear solution has left its own regime of validity.
"""
from __future__ import annotations

import json
import math
from pathlib import Path
import sys


C = 299_792_458.0                 # m/s
G = 6.67430e-11                    # m^3 kg^-1 s^-2
HBAR = 1.054571817e-34             # J s
EV_J = 1.602176634e-19             # J/eV
MPL_EV = 2.435e27                  # reduced Planck mass, eV
AU_M = 149_597_870_700.0           # m
LY_M = 9.4607304725808e15          # m
SECONDS_PER_DAY = 86_400.0
SECONDS_PER_YEAR = 365.25 * SECONDS_PER_DAY


def evaluate(local_response_s: float) -> dict[str, float | str | bool]:
    """Evaluate the point-source lower scale at one local response time."""
    if local_response_s <= 0:
        raise ValueError("local response time must be positive")

    distance_m = 5_000.0 * LY_M
    source_radius_m = 3.61
    # Convert SI lengths and times to natural units (eV^-1).
    hbar_c_ev_m = HBAR * C / EV_J
    hbar_ev_s = HBAR / EV_J
    length_au = AU_M / hbar_c_ev_m
    distance = distance_m / hbar_c_ev_m
    source_radius = source_radius_m / hbar_c_ev_m
    response_time = local_response_s / hbar_ev_s
    alpha_ev_inv = 1.0 / MPL_EV
    minimum_light_time_s = AU_M / C
    displacement_speed_fraction_c = AU_M / (local_response_s * C)
    triangular_peak_speed_fraction_c = 2.0 * displacement_speed_fraction_c
    kinematically_possible = local_response_s > minimum_light_time_s
    if not kinematically_possible:
        kinematic_status = "excluded: one-AU displacement exceeds the local light-time bound"
        source_estimate_status = "not_applicable_kinematically_excluded"
    elif triangular_peak_speed_fraction_c >= 1.0:
        kinematic_status = "not excluded by the mean-speed bound, but the assumed triangular profile is superluminal"
        source_estimate_status = "not_applicable_assumed_profile_superluminal"
    elif triangular_peak_speed_fraction_c >= 0.1:
        kinematic_status = "timelike profile scale, but nonrelativistic acceleration estimate is not controlled"
        source_estimate_status = "not_applicable_nonrelativistic_approximation"
    else:
        kinematic_status = "necessary local timelike/nonrelativistic screen passes"
        source_estimate_status = "conditional_point_source_scale_only"

    # Start-stop triangular-acceleration lower bound and Yukawa point source.
    source_charge = 16.0 * math.pi * length_au * distance**2 / (
        alpha_ev_inv * response_time**2
    )
    surface_field_ev = source_charge / (4.0 * math.pi * source_radius)
    planck_normalized_surface_field = abs(surface_field_ev) / MPL_EV
    exterior_energy_ev = source_charge**2 / (8.0 * math.pi * source_radius)
    exterior_energy_j = exterior_energy_ev * EV_J
    compactness = 2.0 * G * exterior_energy_j / (source_radius_m * C**4)
    if kinematically_possible and triangular_peak_speed_fraction_c < 0.1:
        if compactness >= 1.0 or planck_normalized_surface_field >= 1.0:
            source_estimate_status = "invalid_linear_weak_field_scale"
        else:
            source_estimate_status = "conditional_point_source_scale_only"

    mass_range_ev = hbar_c_ev_m / distance_m
    omega_c_rad_s = mass_range_ev / hbar_ev_s
    return {
        "local_response_time_s": local_response_s,
        "assumed_actuator_radius_m": source_radius_m,
        "assumed_dark_matter_range_ly": 5_000.0,
        "assumed_element_repositioning_au": 1.0,
        "minimum_one_way_light_time_for_displacement_s": minimum_light_time_s,
        "minimum_mean_speed_fraction_of_c": displacement_speed_fraction_c,
        "nonrelativistic_triangular_peak_speed_fraction_of_c": triangular_peak_speed_fraction_c,
        "timelike_repositioning_kinematically_possible": kinematically_possible,
        "nonrelativistic_start_stop_estimate_regime_valid": triangular_peak_speed_fraction_c < 0.1,
        "kinematic_status": kinematic_status,
        "point_source_estimate_status": source_estimate_status,
        "conformal_coupling_alpha_eV_inverse": alpha_ev_inv,
        "required_scalar_charge_dimensionless": source_charge,
        "source_surface_field_eV": surface_field_ev,
        "absolute_surface_field_over_reduced_planck_mass": planck_normalized_surface_field,
        "absolute_log_conformal_factor_change_if_C_exp_phi_over_Mpl": planck_normalized_surface_field,
        "exponential_conformal_coupling_order_unity_exceeded": planck_normalized_surface_field >= 1.0,
        "exterior_scalar_field_energy_J": exterior_energy_j,
        "exterior_compactness_2GE_over_Rc4": compactness,
        "maximum_scalar_mass_for_range_eV": mass_range_ev,
        "corresponding_compton_angular_frequency_rad_s": omega_c_rad_s,
        "compactness_exceeds_unity": compactness > 1.0,
        "interpretation": (
            "Conditional point-source estimate only. The q, field, energy, and "
            "compactness values are formal extrapolations if the kinematic screen "
            "fails or the nonrelativistic profile is outside its regime. Compactness far above one "
            "invalidates the assumed linear weak-field Yukawa solution; it is "
            "not a prediction for a realizable actuator. For C(phi)=exp(phi/M_Pl), "
            "the reported Planck-normalized field is also |delta ln C| and lies "
            "far outside an order-unity perturbation. The response time "
            "starts after the force is present and excludes propagation to the cloud."
        ),
    }


def build_audit() -> dict[str, object]:
    one_day = evaluate(SECONDS_PER_DAY)
    five_minutes = evaluate(300.0)
    project_root = Path(__file__).resolve().parents[1]
    # Recompute the selected reference endpoint from the same deterministic
    # estimator used by the interactive trajectory exporter. This prevents a
    # stale or hand-edited web artifact from silently changing the audit.
    sys.path.insert(0, str(project_root / "scripts"))
    from estimate_earth_target_state_3d import estimate

    computed_reference = estimate()
    reference_worldline_path = project_root / "docs/_static/data/argo-computed-worldline.json"
    reference_worldline = json.loads(reference_worldline_path.read_text())
    reference_target = reference_worldline["target"]
    reference_flat_screen = reference_target["flat_spacetime_causal_screen"]
    recomputed_position = computed_reference["target_position_departure_frame_icrf_lightyears"]
    exported_position = reference_target["position_icrf_lightyears"]
    position_error_ly = math.sqrt(sum((a - b) ** 2 for a, b in zip(recomputed_position, exported_position)))
    target_time_error_years = abs(
        computed_reference["target_time_in_departure_frame_years"] - reference_target["t_years"]
    )
    target_distance_error_ly = abs(
        computed_reference["target_distance_lightyears"] - reference_target["distance_lightyears"]
    )
    if reference_worldline.get("model") != "Shoshany-Snodgrass analytic two-bubble CTG centerline with Astrarium transverse and fade-margin candidate":
        raise ValueError("Reference worldline artifact has an unexpected model; regenerate it before auditing.")
    if "departure-comoving inertial frame S" not in reference_worldline.get("frame", ""):
        raise ValueError("Reference worldline artifact has an unexpected frame; regenerate it before auditing.")
    if position_error_ly > 1e-12 or target_time_error_years > 1e-9 or target_distance_error_ly > 1e-12:
        raise ValueError("Reference worldline target does not match the current deterministic 6 BCE estimator; regenerate it.")
    if reference_flat_screen.get("causal_classification") != computed_reference["flat_spacetime_causal_screen"]["causal_classification"]:
        raise ValueError("Reference worldline causal screen does not match the recomputed endpoint.")
    control_interval_s = 300.0
    target_range_m = 5_000.0 * LY_M
    front_distance_m = C * control_interval_s
    exterior_light_time_s = target_range_m / C
    def ordinary_control_completion(case: dict[str, object]) -> dict[str, object]:
        response_s = float(case["local_response_time_s"])
        profile_valid = bool(case["nonrelativistic_start_stop_estimate_regime_valid"])
        return {
            "same_frame_approximation": "static source-cloud separation in a nearly inertial exterior; local response time treated as the same-frame duration",
            "command_front_time_s": exterior_light_time_s,
            "local_response_time_s": response_s,
            "completion_lower_bound_s": exterior_light_time_s + response_s if profile_valid else None,
            "completion_lower_bound_years": (exterior_light_time_s + response_s) / SECONDS_PER_YEAR if profile_valid else None,
            "status": "conditional ordinary-exterior timing bound" if profile_valid else "unavailable: assumed local start-stop profile fails the kinematic/nonrelativistic screen",
        }
    return {
        "title": "Conditional scalar-actuator point-source scale audit",
        "model_scope": (
            "Unscreened, static, linear Yukawa point source; local start-stop "
            "repositioning bound; generic 5,000 ly range; 1 AU displacement; "
            "3.61 m source radius. This is not the Bethlehem target separation or route."
        ),
        "mission_scope_note": (
            "The 5,000 ly distance is a generic range stress test. The illustrative "
            "Bethlehem event is about 0.202422 ly in spatial coordinates and "
            "-2030.9644 years in the departure-rest frame; that frame-dependent "
            "event separation is not a static actuator range or a propagated path. "
            "A Bethlehem-specific actuator estimate requires a source worldline, "
            "target event, global metric, and retarded field solution."
        ),
        "reference_bethlehem_event_causal_screen": {
            "source_artifact": "docs/_static/data/argo-computed-worldline.json",
            "provenance_status": "validated_against_current_estimator",
            "provenance_checks": {
                "reference_model_and_frame_checked": True,
                "target_coordinates_recomputed_from_estimator": True,
                "position_mismatch_lightyears": position_error_ly,
                "time_mismatch_years": target_time_error_years,
                "distance_mismatch_lightyears": target_distance_error_ly,
                "flat_causal_classification_matches": True,
            },
            "event_label": "illustrative 6 BCE Earth-center placeholder; not a historical sighting date or safe site",
            "target_time_in_departure_frame_years": reference_target["t_years"],
            "spatial_endpoint_separation_lightyears": reference_target["distance_lightyears"],
            "flat_minkowski_interval_squared_lightyears2": reference_flat_screen["interval_in_departure_frame_ly2"],
            "flat_causal_classification": reference_flat_screen["causal_classification"],
            "ordinary_retarded_control_reaches_target": False,
            "interpretation": (
                "The 0.202 light-year value is only the spatial component; the complete event pair is past-timelike in the flat-background screen. "
                "A canonical scalar in an ordinary globally hyperbolic exterior cannot send a retarded command from the present to that past event. "
                "The separate 5,000 ly static Yukawa case is a generic force-range stress test, not this target's range or route."
            ),
        },
        "equations": {
            "source_charge": "|alpha q_A| >= 16 pi L D^2 / T^2",
            "surface_field": "|delta_phi(R_A)| = |q_A| exp(-m_eff R_A)/(4 pi R_A)",
            "dimensionless_coupling_excursion": "|alpha delta_phi(R_A)| = |delta_phi(R_A)|/M_Pl for alpha=M_Pl^-1",
            "exterior_energy_long_range": "E_phi(r>R_A) ~= q_A^2/(8 pi R_A)",
            "compactness": "2 G E_phi / (R_A c^4)",
            "range_mass": "m_eff c^2 <= hbar c / D",
        },
        "constants": {
            "speed_of_light_m_s": C,
            "newton_G_m3_kg_s2": G,
            "hbar_J_s": HBAR,
            "joules_per_eV": EV_J,
            "reduced_planck_mass_eV": MPL_EV,
            "astronomical_unit_m": AU_M,
            "light_year_m": LY_M,
        },
        "one_day_local_response": one_day,
        "five_minute_local_response": five_minutes,
        "overall_status": (
            "The one-day point-source estimate fails its weak-field/compactness checks; "
            "the five-minute local-response case is kinematically excluded. No actuator solution exists."
        ),
        "five_minute_to_one_day_ratios": {
            "charge": (
                five_minutes["required_scalar_charge_dimensionless"]
                / one_day["required_scalar_charge_dimensionless"]
            ),
            "exterior_energy": (
                five_minutes["exterior_scalar_field_energy_J"]
                / one_day["exterior_scalar_field_energy_J"]
            ),
            "status": "formal scaling only; the 300 s, 1 AU local-response case is superluminal and physically excluded",
        },
        "ordinary_exterior_control_signal": {
            "control_interval_s": control_interval_s,
            "target_range_m": target_range_m,
            "light_front_distance_m": front_distance_m,
            "light_front_distance_km": front_distance_m / 1000.0,
            "target_range_light_years": target_range_m / LY_M,
            "minimum_one_way_light_time_years": exterior_light_time_s / SECONDS_PER_YEAR,
            "required_endpoint_time_compression": exterior_light_time_s / control_interval_s,
            "one_day_response_completion": ordinary_control_completion(one_day),
            "five_minute_response_completion": ordinary_control_completion(five_minutes),
            "interpretation": (
                "Minkowski/ordinary chronology-respecting exterior only. This is a "
                "causal-front bound, not a bound on an unspecified chronology-violating "
                "metric; such a metric must be solved before it can route the actuator signal."
            ),
        },
        "canonical_scalar_characteristics": {
            "principal_operator": "Box_g",
            "wavefront_condition": "g^(mu nu) grad_mu(Sigma) grad_nu(Sigma) = 0",
            "local_front_speed": "c in a local orthonormal frame",
            "source_strength_changes_front": False,
            "assumptions": [
                "Canonical scalar kinetic term from the stated action.",
                "Fixed Lorentzian metric for this characteristic test.",
                "No derivative coupling that changes the principal symbol."
            ],
            "interpretation": (
                "The source and coupling set amplitude and response, not the causal "
                "front. A modified principal part or chronology-changing metric "
                "requires a new global causal and hyperbolicity analysis."
            ),
        },
        "global_limit": (
            "For the stated canonical scalar action, increasing source strength "
            "does not move the retarded front outside the metric light cone in "
            "an ordinary globally hyperbolic exterior. A 5,000 ly command leg "
            "is not a five-minute signal; a chronology-changing path would need "
            "its own solved characteristic, geometry, and loop consistency."
        ),
    }


if __name__ == "__main__":
    output = Path(__file__).resolve().parents[1] / "docs/_static/data/scalar-actuator-stress-audit.json"
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(build_audit(), indent=2) + "\n")
    print(f"Wrote {output}")
