#!/usr/bin/env python3
"""Audit the prescribed 1+1 two-bubble traveler in each native ADM patch.

This checks tangent normalization, native future orientation, transition
proper-time quadrature, and a conservative positive-lapse bound for the
source paper's lapse construction. It does not evaluate the globally joined
Einstein tensor or certify support disjointness.
"""
from __future__ import annotations

import argparse
import json
import math

from solve_two_bubble_encounter import calculate_encounter, smooth_step, simpson

SECONDS_PER_YEAR = 365.25*24*3600
KM_PER_LY = 9.4607304725808e12


def audit(result: dict[str, float | str], samples: int = 100_001) -> dict[str, object]:
    if samples < 1001:
        raise ValueError("samples must be at least 1001")
    u = float(result["frame_speed_U"])
    omega = float(result["omega"])
    T = float(result["T2_first_leg_years"])
    radius_ly = float(result["support_radius_km"])/KM_PER_LY
    fade_years = float(result["support_fade_margin_years"])
    gamma = 1/math.sqrt(1-u*u)

    outgoing_start = omega*T
    outgoing_end = float(result["outgoing_support_end_S_years"])
    return_start = float(result["return_initial_unit_lapse_duration_years"])
    return_total = return_start/omega
    return_end = return_total-u*gamma*radius_ly-fade_years
    transitions = (
        ("outgoing", outgoing_start, outgoing_end),
        ("return_native", return_start, return_end),
    )

    def smooth_derivative(x: float) -> float:
        if not 0.0 < x < 1.0:
            return 0.0
        return 140.0*x**3*(1.0-x)**3

    transition_reports: dict[str, object] = {}
    for label, start, end in transitions:
        duration = end-start
        if duration <= 0:
            raise ValueError(f"{label} lapse transition has non-positive duration")
        max_deformation = -1.0
        max_record = None
        max_norm_residual = 0.0
        max_time_euler_lagrange_abs_residual = 0.0
        max_time_euler_lagrange_relative_residual = 0.0
        max_z_euler_lagrange_abs_residual = 0.0
        max_z_euler_lagrange_relative_residual = 0.0
        max_lapse_shift_identity_residual = 0.0
        min_native_dt_dtau = math.inf
        for i in range(samples):
            x = i/(samples-1)
            q = smooth_step(x)
            qprime = smooth_derivative(x)
            a = 1.0-q
            # The source defines lambda=[1-U^2(1-a)^2]^-1/2. Here
            # 1-a=q is the transition smoothstep.
            lam2 = 1.0/(1.0-u*u*(1.0-a)**2)
            lam = math.sqrt(lam2)
            # In the return-native patch, the central boost is -U instead of
            # +U. The absolute lapse-gradient bound is otherwise identical.
            deformation = u*lam2*qprime*radius_ly/duration
            if deformation > max_deformation:
                max_deformation = deformation
                max_record = {"transition_fraction": x, "shift_lapse_factor_a": a,
                              "lambda": lam}

            # At the center, N=1, beta=a*v and the tangent is
            # dot(t,z)=lambda*(1,v), with v=+/-U. Thus g(dot,dot)=-1.
            norm = -lam*lam+(lam*u*(1.0-a))**2
            max_norm_residual = max(max_norm_residual, abs(norm+1.0))
            min_native_dt_dtau = min(min_native_dt_dtau, lam)

            # The transition lapse gradient is chosen as
            # b=-v*lambda^2*da/dt. Check the defining geodesic identity.
            da_dt = -qprime/duration
            v = u if label == "outgoing" else -u
            b = -v*lam2*da_dt
            da2_dt2 = -420.0*x*x*(1.0-x)**2*(1.0-2.0*x)/(duration*duration)
            dlambda_da = -u*u*(1.0-a)*lam**3
            dlambda_dt = dlambda_da*da_dt
            # Evaluate the Euler-Lagrange equations (2.9) along the center.
            # The time equation uses partial_t N = b*v and partial_t beta
            # = v*da/dt in the native transition chart. The spatial equation
            # uses partial_z N = -b and zero shift gradient at the center.
            p_t = -lam-lam*u*u*a*(1.0-a)
            dp_t_dt = (-dlambda_dt
                       -u*u*(dlambda_dt*a*(1.0-a)
                             +lam*da_dt*(1.0-2.0*a)))
            dp_t_dtau = lam*dp_t_dt
            term_t_lapse = lam2*v*b
            term_t_shift = lam2*u*u*da_dt*(1.0-a)
            residual_t = dp_t_dtau+term_t_lapse+term_t_shift
            scale_t = max(1.0, abs(dp_t_dtau)+abs(term_t_lapse)+abs(term_t_shift))

            spatial_momentum_dt = v*(dlambda_dt*(1.0-a)-lam*da_dt)
            residual_z = lam*spatial_momentum_dt-lam2*b
            scale_z = max(1.0, abs(lam*spatial_momentum_dt)+abs(lam2*b))
            max_time_euler_lagrange_abs_residual = max(
                max_time_euler_lagrange_abs_residual, abs(residual_t))
            max_time_euler_lagrange_relative_residual = max(
                max_time_euler_lagrange_relative_residual, abs(residual_t)/scale_t)
            max_z_euler_lagrange_abs_residual = max(
                max_z_euler_lagrange_abs_residual, abs(residual_z))
            max_z_euler_lagrange_relative_residual = max(
                max_z_euler_lagrange_relative_residual, abs(residual_z)/scale_z)
            max_lapse_shift_identity_residual = max(
                max_lapse_shift_identity_residual, abs(v*lam2*da_dt+b))

        # If 0 <= s <= 1 and |z-Z| <= r2 on compact support, then
        # N=1-b(z-Z)s >= 1-max(|b|r2). This is a sufficient bound, not the
        # exact minimum for an unspecified spatial lapse profile s.
        transition_reports[label] = {
            "coordinate_duration_seconds": duration*SECONDS_PER_YEAR,
            "sample_count": samples,
            "sampled_max_abs_b_times_support_radius": max_deformation,
            "conservative_sampled_lapse_lower_bound_if_0_le_s_le_1": 1.0-max_deformation,
            "positive_lapse_bound_passed": max_deformation < 1.0,
            "max_location": max_record,
            "max_abs_center_tangent_norm_residual": max_norm_residual,
            "min_native_dt_dproper_time": min_native_dt_dtau,
            "max_abs_time_euler_lagrange_residual": max_time_euler_lagrange_abs_residual,
            "max_relative_time_euler_lagrange_residual": max_time_euler_lagrange_relative_residual,
            "max_abs_z_euler_lagrange_residual": max_z_euler_lagrange_abs_residual,
            "max_relative_z_euler_lagrange_residual": max_z_euler_lagrange_relative_residual,
            "max_abs_lapse_shift_identity_residual": max_lapse_shift_identity_residual,
        }

    def proper_integral(duration: float) -> float:
        return duration*simpson(
            lambda x: math.sqrt(1.0-u*u*smooth_step(x)**2),
            0.0, 1.0, intervals=20_000,
        )

    out_transition_tau = proper_integral(outgoing_end-outgoing_start)
    out_coast_tau = (u*gamma*radius_ly+fade_years)/gamma
    out_total_tau = outgoing_start+out_transition_tau+out_coast_tau
    native_tau_integral = out_total_tau+float(result["return_frame_elapsed_at_target_years"])
    target_tau = float(result["traveler_proper_time_at_target_years"])
    local_patches_positive = all(
        bool(report["positive_lapse_bound_passed"])
        for report in transition_reports.values()
    )

    return {
        "model_scope": "prescribed centerline in each isolated native ADM patch; global two-bubble join excluded",
        "assumed_lapse_shape_bound": "0 <= s <= 1 with |z-Z| <= support_radius on compact support",
        "native_time_orientation": "dt/dtau=1 on unit-lapse centerline phases and dt/dtau=lambda>0 in both rest-frame transitions",
        "common_chart_time_reversal": "allowed and intended on the return segment; native future orientation remains positive",
        "transition_patches": transition_reports,
        "proper_time_crosscheck": {
            "target_tau_from_solver_seconds": target_tau*SECONDS_PER_YEAR,
            "outgoing_tau_reintegrated_seconds": out_total_tau*SECONDS_PER_YEAR,
            "return_initial_unit_lapse_tau_seconds": float(result["return_frame_elapsed_at_target_years"])*SECONDS_PER_YEAR,
            "reintegrated_target_tau_seconds": native_tau_integral*SECONDS_PER_YEAR,
            "absolute_reintegration_difference_seconds": abs(native_tau_integral-target_tau)*SECONDS_PER_YEAR,
        },
        "both_isolated_transition_patches_have_positive_lapse_bound": local_patches_positive,
        "global_metric_signature_certified": False,
        "limitations": [
            "The lapse bound assumes an unspecified compact profile s satisfies 0<=s<=1 and is supported within the quoted spherical radius.",
            "The geodesic identity is checked on the prescribed centerline in each native patch; it does not compute a global joined metric or its Christoffel symbols.",
            "The two-bubble metric is Lorentzian globally only if the support construction and matching conditions are valid; this local audit does not prove disjointness.",
            "No Einstein tensor, conserved physical source, stability, hull clearance, or witness-photon path is calculated.",
        ],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--target-time-years", type=float, default=-2030.964437489177)
    parser.add_argument("--target-z-lightyears", type=float, default=0.20242229139339074)
    parser.add_argument("--frame-speed", type=float, default=0.9)
    parser.add_argument("--alpha", type=float, default=1490571572.2733812)
    parser.add_argument("--omega", type=float, default=0.999)
    parser.add_argument("--support-radius-km", type=float, default=1.0)
    parser.add_argument("--sidestep-seconds", type=float, default=60.0)
    parser.add_argument("--sidestep-factor", type=float, default=2.01)
    parser.add_argument("--fade-factor", type=float, default=100.0)
    parser.add_argument("--samples", type=int, default=100_001)
    args = parser.parse_args()
    result = calculate_encounter(
        target_time_years=args.target_time_years,
        target_z_lightyears=args.target_z_lightyears,
        frame_speed=args.frame_speed, alpha=args.alpha, omega=args.omega,
        support_radius_km=args.support_radius_km,
        sidestep_duration_years=args.sidestep_seconds/SECONDS_PER_YEAR,
        sidestep_factor=args.sidestep_factor,
        support_fade_margin_factor=args.fade_factor,
    )
    print(json.dumps(audit(result, args.samples), indent=2))


if __name__ == "__main__":
    main()
