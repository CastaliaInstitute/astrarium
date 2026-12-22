#!/usr/bin/env python3
"""Sample the folded return-bubble support against the outgoing support.

For each common-chart time in the outgoing bubble's active interval, this
script solves for a return-frame center event and samples the return sphere's
longitudinal offset. The remaining transverse offset is minimized analytically.
It screens the early branch that maps across the outgoing active time interval
and samples the later return interval after the transverse sidestep. It is not
a proof for the entire four-dimensional supports.
"""
from __future__ import annotations

import argparse
from decimal import Decimal, getcontext
import json

from solve_two_bubble_encounter import calculate_encounter

getcontext().prec = 70
D = Decimal
SECONDS_PER_YEAR = D("31557600")
KM_PER_LY = D("9.4607304725808e12")


def smooth_step(x: D) -> D:
    if x <= 0:
        return D(0)
    if x >= 1:
        return D(1)
    return 35*x**4 - 84*x**5 + 70*x**6 - 20*x**7


def second_primitive(x: D) -> D:
    if x <= 0:
        return D(0)
    if x >= 1:
        return x-D("0.5")
    return 7*x**5 - 14*x**6 + 10*x**7 - D("2.5")*x**8


def audit(time_samples: int = 41, longitudinal_samples: int = 201,
          late_time_samples: int = 100_001,
          early_map_samples: int = 100_001,
          root_bracket_seconds: D = D("1")) -> dict:
    # The calibrated 300-second scenario used by the book's candidate sweep.
    u, alpha, omega = D("0.9"), D("1490571572.2733812"), D("0.999")
    target_t = D("-2030.964437489177")
    target_z = D("0.20242229139339074")
    tx = D("1.901285268841737e-6")
    radius_km, sidestep_factor, fade_factor = D(1), D("2.01"), D(100)
    solved = calculate_encounter(
        target_time_years=float(target_t), target_z_lightyears=float(target_z),
        frame_speed=float(u), alpha=float(alpha), omega=float(omega),
        support_radius_km=float(radius_km), sidestep_duration_years=float(tx),
        sidestep_factor=float(sidestep_factor),
        support_fade_margin_factor=float(fade_factor),
    )

    T = D(str(solved["T2_first_leg_years"]))
    gamma = 1/(1-u*u).sqrt()
    V = u*(1+omega*(alpha-1)/4)
    finish_ratio = (2*V-u*(1+V*V))/(V-u)
    hat_t0, hat_z0 = gamma*(1-u*V), gamma*(V-u)
    hat_t2 = gamma*finish_ratio
    duration = hat_t2-hat_t0
    first_duration = omega*duration
    half = first_duration/2
    k1, k2 = (alpha+2)*u/first_duration, alpha*u/first_duration

    radius = radius_km/KM_PER_LY
    fade = fade_factor*radius
    amplitude = sidestep_factor*radius
    out_end = T-u*gamma*radius-fade
    tx_seconds = tx*SECONDS_PER_YEAR

    def return_center(elapsed_seconds: D) -> tuple[D, D, D]:
        # elapsed_seconds is physical elapsed time in the return rest frame.
        elapsed = (elapsed_seconds/SECONDS_PER_YEAR)/T
        ht = hat_t0+elapsed
        hz = (hat_z0-k1*half**2*second_primitive(elapsed/half)
              +k2*half**2*second_primitive((elapsed-half)/half))
        return gamma*(ht+u*hz)*T, gamma*(hz+u*ht)*T, elapsed*T

    out_mid = omega/2
    out_k1, out_k2 = (alpha+2)*u/omega, alpha*u/omega

    def outgoing_z(t: D) -> D:
        q = t/T
        return T*(out_k1*out_mid**2*second_primitive(q/out_mid)
                  -out_k2*out_mid**2*second_primitive((q-out_mid)/out_mid))

    def outgoing_x(t: D) -> D:
        return amplitude*smooth_step(t/tx) if t < tx else amplitude

    def return_x(elapsed_seconds: D) -> D:
        return amplitude*(1-smooth_step(elapsed_seconds/tx_seconds))

    # Resolve the early return time-map turning points separately. The first
    # extremum lies above the outgoing support's active interval; the later
    # descending branch is the one inverted by the common-time screen below.
    early_dt_min = early_dt_max = None
    early_dt_sign_changes = 0
    early_map_time_max = None
    early_map_time_max_seconds = None
    previous_dt = None
    for i in range(early_map_samples):
        elapsed_seconds = root_bracket_seconds*D(i)/D(early_map_samples-1)
        elapsed = (elapsed_seconds/SECONDS_PER_YEAR)/T
        vhat = (-k1*half*smooth_step(elapsed/half)
                +k2*half*smooth_step((elapsed-half)/half))
        dt_dhat = gamma*(1+u*vhat)
        if previous_dt is not None and ((previous_dt < 0) != (dt_dhat < 0)):
            early_dt_sign_changes += 1
        previous_dt = dt_dhat
        early_dt_min = dt_dhat if early_dt_min is None else min(early_dt_min, dt_dhat)
        early_dt_max = dt_dhat if early_dt_max is None else max(early_dt_max, dt_dhat)
        tc, _, _ = return_center(elapsed_seconds)
        if early_map_time_max is None or tc > early_map_time_max:
            early_map_time_max = tc
            early_map_time_max_seconds = float(elapsed_seconds)

    samples: list[tuple[D, tuple[float, ...]]] = []
    skipped = 0
    for it in range(time_samples+1):
        t = out_end*D(it)/D(time_samples)
        zo, xo = outgoing_z(t), outgoing_x(t)
        for iz in range(longitudinal_samples+1):
            xi_z = radius*(D(2)*D(iz)/D(longitudinal_samples)-1)
            # The Lorentz-transformed return sphere has event-time offset
            # gamma*u*xi_z. Solve its center event at the corresponding time.
            target_center_t = t-gamma*u*xi_z
            lo, hi = D(0), root_bracket_seconds
            flo = return_center(lo)[0]-target_center_t
            fhi = return_center(hi)[0]-target_center_t
            if flo*fhi > 0:
                skipped += 1
                continue
            # This root is on the descending early folded branch. Endpoint
            # bracketing and the dense common-time grid do not certify that no
            # additional roots or unsampled contacts exist.
            for _ in range(160):
                mid = (lo+hi)/2
                fm = return_center(mid)[0]-target_center_t
                if flo*fm <= 0:
                    hi = mid
                else:
                    lo, flo = mid, fm
            elapsed_seconds = (lo+hi)/2
            tc, zc, elapsed_years = return_center(elapsed_seconds)
            del tc
            z_return = zc+gamma*xi_z
            x_return = return_x(elapsed_seconds)
            transverse_radius = (radius*radius-xi_z*xi_z).sqrt()
            dx_after_return_offset = max(abs(x_return-xo)-transverse_radius, D(0))
            dz = z_return-zo
            distance = (dx_after_return_offset**2+dz*dz).sqrt()
            samples.append((distance, (float(t*SECONDS_PER_YEAR),
                                       float(elapsed_seconds),
                                       float(xi_z*KM_PER_LY),
                                       float(dz*KM_PER_LY),
                                       float((x_return-xo)*KM_PER_LY),
                                       float(elapsed_years*SECONDS_PER_YEAR))))

    if not samples:
        raise RuntimeError("no transformed support events were bracketed in the selected window")
    min_distance, record = min(samples, key=lambda item: item[0])

    # After the return sidestep is complete, inspect the entire remaining
    # active return-center interval. If its largest common-chart center time,
    # even after adding the support's Lorentz time tilt, is still before t=0,
    # none of this later support can share an event with the outgoing support.
    return_total_years = duration*T
    return_active_fraction = (return_total_years-u*gamma*radius-fade)/return_total_years
    return_sidestep_fraction = tx/return_total_years
    late_min_t = late_max_t = None
    late_min_fraction = late_max_fraction = None
    for i in range(late_time_samples):
        fraction = return_sidestep_fraction + (
            return_active_fraction-return_sidestep_fraction
        )*D(i)/D(late_time_samples-1)
        elapsed = fraction*duration
        ht = hat_t0+elapsed
        hz = (hat_z0-k1*half**2*second_primitive(elapsed/half)
              +k2*half**2*second_primitive((elapsed-half)/half))
        common_t = gamma*(ht+u*hz)*T
        if late_min_t is None or common_t < late_min_t:
            late_min_t, late_min_fraction = common_t, fraction
        if late_max_t is None or common_t > late_max_t:
            late_max_t, late_max_fraction = common_t, fraction
    return_support_time_tilt_years = gamma*u*radius
    late_latest_support_event_t = late_max_t+return_support_time_tilt_years
    late_branch_no_common_event_sampled = late_latest_support_event_t < 0

    return {
        "model": "direct sampled common-chart screen of equal spherical supports on the early folded return branch",
        "parameters": {
            "U": float(u), "alpha": float(alpha), "omega": float(omega),
            "support_radius_km": float(radius_km),
            "sidestep_factor": float(sidestep_factor),
            "fade_factor_r_over_c": float(fade_factor),
            "sidestep_duration_seconds": float(tx_seconds),
            "target_time_years": float(target_t),
            "target_z_lightyears": float(target_z),
            "first_leg_scale_years": float(T),
            "outgoing_support_end_seconds": float(out_end*SECONDS_PER_YEAR),
        },
        "sampling": {
            "common_time_samples": time_samples+1,
            "return_longitudinal_offset_samples": longitudinal_samples+1,
            "late_return_center_time_samples": late_time_samples,
            "early_return_time_map_samples": early_map_samples,
            "root_bracket_seconds": float(root_bracket_seconds),
            "bracketed_event_samples": len(samples),
            "unbracketed_samples_skipped": skipped,
        },
        "early_fold_window": {
            "sampled_return_center_dtS_dhat_min": float(early_dt_min),
            "sampled_return_center_dtS_dhat_max": float(early_dt_max),
            "sampled_dtS_dhat_sign_changes_in_root_bracket": early_dt_sign_changes,
            "sampled_early_time_map_max_seconds_after_departure": float(early_map_time_max*SECONDS_PER_YEAR),
            "sampled_early_time_map_max_at_return_elapsed_seconds": early_map_time_max_seconds,
            "early_rising_branch_stays_after_outgoing_support_end_sampled": early_map_time_max > out_end+return_support_time_tilt_years,
            "minimum_sampled_distance_from_return_support_to_outgoing_center_km": float(min_distance*KM_PER_LY),
            "outgoing_support_radius_km": float(radius_km),
            "minimum_sampled_clearance_after_outgoing_radius_km": float((min_distance-radius)*KM_PER_LY),
            "minimizing_sample": {
                "common_time_seconds_after_departure": record[0],
                "return_frame_elapsed_seconds": record[1],
                "return_frame_longitudinal_offset_km": record[2],
                "common_chart_center_z_separation_km": record[3],
                "return_minus_outgoing_center_x_km": record[4],
                "return_frame_center_elapsed_seconds": record[5],
            },
        },
        "late_return_after_sidestep": {
            "return_native_elapsed_start_seconds": float(tx_seconds),
            "return_native_elapsed_end_seconds": float(return_active_fraction*return_total_years*SECONDS_PER_YEAR),
            "sampled_center_time_range_S_seconds": [
                float(late_min_t*SECONDS_PER_YEAR),
                float(late_max_t*SECONDS_PER_YEAR),
            ],
            "sampled_max_center_time_fraction_of_return_duration": float(late_max_fraction),
            "support_time_tilt_half_width_seconds": float(return_support_time_tilt_years*SECONDS_PER_YEAR),
            "latest_sampled_return_support_event_S_seconds": float(late_latest_support_event_t*SECONDS_PER_YEAR),
            "sampled_return_support_is_entirely_before_outgoing_active_interval": late_branch_no_common_event_sampled,
            "transverse_center_separation_if_outgoing_time_is_after_both_ramps_km": float(sidestep_factor*radius_km),
            "spherical_support_clearance_if_outgoing_time_is_after_both_ramps_km": float((sidestep_factor-2)*radius_km),
        },
        "global_closed_supports_disjoint_proven": False,
        "limitations": [
            "The early branch is root-solved at sampled common times and support offsets; root bracketing does not certify all roots between samples.",
            "The later active return interval is sampled uniformly in return-frame time; an unsampled extremum could change its maximum common-chart event time.",
            "The common-time and support-offset grids are finite; this is not interval arithmetic or a proof of global disjointness.",
            "Spherical supports are idealized; the finite A.R.G.O. hull, field tails, lapse/source tensors, and environmental hazards are excluded.",
            "The prescribed transverse paths are not substituted into a fully joined metric, and the traveler proper time is still the 1+1 centerline result.",
        ],
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--time-samples", type=int, default=41)
    parser.add_argument("--longitudinal-samples", type=int, default=201)
    parser.add_argument("--late-time-samples", type=int, default=100_001)
    parser.add_argument("--early-map-samples", type=int, default=100_001)
    parser.add_argument("--root-bracket-seconds", type=Decimal, default=D("1"))
    args = parser.parse_args()
    print(json.dumps(audit(args.time_samples, args.longitudinal_samples,
                           args.late_time_samples, args.early_map_samples,
                           args.root_bracket_seconds), indent=2))
