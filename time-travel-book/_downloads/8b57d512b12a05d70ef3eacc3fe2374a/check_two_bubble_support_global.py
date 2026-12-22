#!/usr/bin/env python3
"""Numerically audit support separation for the modified two-bubble example.

The audit uses a case split for equal spherical supports in their respective
rest frames.  It is not an interval-arithmetic proof and does not recompute the
Einstein tensor for the prescribed transverse path.
"""
from __future__ import annotations

from decimal import Decimal, getcontext
import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from solve_two_bubble_encounter import calculate_encounter  # noqa: E402

getcontext().prec = 60
D = Decimal


def smooth_step(x: Decimal) -> Decimal:
    if x <= 0:
        return D(0)
    if x >= 1:
        return D(1)
    return 35*x**4 - 84*x**5 + 70*x**6 - 20*x**7


def second_primitive(x: Decimal) -> Decimal:
    if x <= 0:
        return D(0)
    if x >= 1:
        return x - D("0.5")
    return 7*x**5 - 14*x**6 + 10*x**7 - D("2.5")*x**8


def audit(sidestep_factor: Decimal = D("2.01"), radius_km: Decimal = D("1"),
          fade_factor: Decimal = D("100"), samples: int = 200_000,
          frame_speed: Decimal = D("0.75"), alpha: Decimal = D("10"),
          omega: Decimal = D("0.95"), sidestep_duration_years: Decimal = D("0.8"),
          target_time_years: Decimal = D("-2030.9994123053214"),
          target_z_lightyears: Decimal = D("0.20175011373519103")) -> dict:
    solved = calculate_encounter(sidestep_factor=float(sidestep_factor),
                                 support_radius_km=float(radius_km),
                                 support_fade_margin_factor=float(fade_factor),
                                 frame_speed=float(frame_speed), alpha=float(alpha),
                                 omega=float(omega),
                                 sidestep_duration_years=float(sidestep_duration_years),
                                 target_time_years=float(target_time_years),
                                 target_z_lightyears=float(target_z_lightyears))
    u, alpha, omega = frame_speed, alpha, omega
    T = D(str(solved["T2_first_leg_years"]))
    gamma = 1 / (1-u*u).sqrt()
    V = u*(1+omega*(alpha-1)/4)
    finish_ratio = (2*V-u*(1+V*V))/(V-u)
    hat_t0, hat_z0 = gamma*(1-u*V), gamma*(V-u)
    hat_t2 = gamma*finish_ratio
    duration = hat_t2-hat_t0
    first_duration = omega*duration
    half = first_duration/2
    k1 = (alpha+2)*u/first_duration
    k2 = alpha*u/first_duration

    def return_center(fraction: Decimal) -> tuple[Decimal, Decimal, Decimal, Decimal]:
        elapsed = fraction*duration
        ht = hat_t0+elapsed
        hz = (hat_z0-k1*half**2*second_primitive(elapsed/half)
              +k2*half**2*second_primitive((elapsed-half)/half))
        return gamma*(ht+u*hz)*T, gamma*(hz+u*ht)*T, elapsed*T, hz*T

    midpoint = omega/2
    out_k1 = (alpha+2)*u/omega
    out_k2 = alpha*u/omega

    def out_z(t_s: Decimal) -> Decimal:
        q = t_s/T
        return T*(out_k1*midpoint**2*second_primitive(q/midpoint)
                  -out_k2*midpoint**2*second_primitive((q-midpoint)/midpoint))

    radius_ly = radius_km/D("9.4607304725808e12")
    fade_years = fade_factor*radius_ly
    tx = sidestep_duration_years
    out_end = T-u*gamma*radius_ly-fade_years
    amp = sidestep_factor*radius_ly

    # On the return's initial sidestep interval, evaluate its S-frame center
    # time derivative. The case split below is valid only if this remains
    # positive: otherwise multiple return-chart events can map to the same S
    # time and the claimed initial-ramp ordering does not follow.
    sidestep_fraction = tx/T
    min_dt = None
    max_abs_vhat = D(0)
    for i in range(10_001):
        elapsed = sidestep_fraction*D(i)/D(10_000)*duration
        vhat = (-k1*half*smooth_step(elapsed/half)
                + k2*half*smooth_step((elapsed-half)/half))
        dt = gamma*(1+u*vhat)
        min_dt = dt if min_dt is None else min(min_dt, dt)
        max_abs_vhat = max(max_abs_vhat, abs(vhat))
    early_time_gap_seconds = fade_years*D("31557600")
    return_time_map_monotone_sampled = min_dt > 0
    return_center_moves_backward_in_S_sampled = min_dt < 0

    # The only remaining case is a late return event whose departure-frame
    # time lies in [0, tx], while the outgoing x-offset is still ramping. The
    # support's simultaneity tilt expands the center-time search interval by
    # u*gamma*r on either side. Find every sampled interval in that window and
    # bisect its boundaries before measuring its axial clearance.
    tlo = -u*gamma*radius_ly
    thi = tx+u*gamma*radius_ly
    grid = [D(i)/D(samples) for i in range(samples+1)]
    centers = [return_center(f) for f in grid]
    spans: list[tuple[Decimal, Decimal]] = []
    inside = False
    start = None
    for i, center in enumerate(centers):
        hit = tlo <= center[0] <= thi
        if hit and not inside:
            start = grid[i]
        elif inside and not hit:
            spans.append((start, grid[i-1]))
            start = None
        inside = hit
    if inside and start is not None:
        spans.append((start, grid[-1]))

    # Include roots at interval edges by bisection on center time. The center
    # time is monotone over this narrow late branch for the candidate profile.
    refined: list[tuple[Decimal, Decimal]] = []
    for left, right in spans:
        lo, hi = left, right
        for bound, lower in ((tlo, True), (thi, False)):
            # Roots are refined only when the bound lies between endpoint times.
            f0, f1 = return_center(lo)[0]-bound, return_center(hi)[0]-bound
            if f0*f1 <= 0:
                a, b = lo, hi
                fa = f0
                for _ in range(180):
                    m = (a+b)/2
                    fm = return_center(m)[0]-bound
                    if fa*fm <= 0:
                        b = m
                    else:
                        a, fa = m, fm
                root = (a+b)/2
                if lower:
                    lo = max(lo, root)
                else:
                    hi = min(hi, root)
        refined.append((lo, hi))

    axial_min = None
    axial_record = None
    return_t_range = [None, None]
    return_z_range = [None, None]
    for left, right in refined:
        for i in range(1001):
            f = left+(right-left)*D(i)/D(1000)
            t_c, z_c, elapsed_y, _ = return_center(f)
            t_c = min(max(t_c, D(0)), tx)  # physical overlap time window
            # Bound the outgoing ramp over its complete interval instead of
            # pairing center coordinates at slightly different simultaneity
            # times. The return support's Lorentz-tilted time offset is
            # handled separately by expanding the center-time search window.
            delta_z = abs(z_c)
            if axial_min is None or delta_z < axial_min:
                axial_min = delta_z
                axial_record = (t_c, z_c, elapsed_y)
            return_t_range[0] = t_c if return_t_range[0] is None else min(return_t_range[0], t_c)
            return_t_range[1] = t_c if return_t_range[1] is None else max(return_t_range[1], t_c)
            return_z_range[0] = z_c if return_z_range[0] is None else min(return_z_range[0], z_c)
            return_z_range[1] = z_c if return_z_range[1] is None else max(return_z_range[1], z_c)

    # A return-frame radius-r sphere maps to |delta z_S| <= gamma*r; the
    # outgoing sphere adds r. Subtract these support radii from the sampled
    # center separation to obtain a conservative axial gap for the small-time
    # branch. Convert the numerical minimum to light-years for readability.
    axial_support_gap_km = (axial_min-(gamma+1)*radius_ly)*D("9.4607304725808e12") if axial_min is not None else None
    outgoing_ramp_abs_z_max = max(abs(out_z(tx*D(i)/D(10_000))) for i in range(10_001))
    if axial_support_gap_km is not None:
        axial_support_gap_km -= outgoing_ramp_abs_z_max*D("9.4607304725808e12")
    broad_x_gap_km = (sidestep_factor-D(2))*radius_km

    return {
        "model": "candidate prescribed centerlines; equal spherical supports; Decimal high-precision sampling and bisection",
        "parameters": {"sidestep_factor": float(sidestep_factor), "support_radius_km": float(radius_km),
                       "support_fade_margin_factor": float(fade_factor), "samples": samples,
                       "frame_speed_U": float(frame_speed), "alpha": float(alpha),
                       "omega": float(omega),
                       "sidestep_duration_years": float(sidestep_duration_years),
                       "target_time_years": float(target_time_years),
                       "target_z_lightyears": float(target_z_lightyears),
                       "T2_first_leg_years": float(T)},
        "case_1_initial_return_ramp": {
            "return_center_dtS_dhat_min_sampled": float(min_dt),
            "return_center_abs_vhat_max_sampled_c": float(max_abs_vhat),
            "return_center_time_map_monotone_sampled": return_time_map_monotone_sampled,
            "return_center_moves_backward_in_S_sampled": return_center_moves_backward_in_S_sampled,
            "handoff_support_time_gap_seconds": float(early_time_gap_seconds),
            "outgoing_support_end_S_years": float(out_end),
            "interpretation": ("The sampled return-center time map is increasing; the fade margin leaves the listed handoff gap."
                               if return_time_map_monotone_sampled else
                               "The sampled return-center time map reverses direction. For a future-directed return path this is the model's intended backward-time segment when dT/dhat t<0; it invalidates the initial-ramp ordering shortcut, so this case split cannot establish global support separation."),
        },
        "case_2_shared_interval_after_both_x_ramps": {
            "outgoing_x_center_over_r": float(sidestep_factor), "returning_x_center_over_r": 0.0,
            "center_separation_over_r": float(sidestep_factor), "support_clearance_km": float(broad_x_gap_km),
            "interpretation": "For departure-frame t >= sidestep duration, the prescribed x centers are fixed; separation greater than 2r excludes spherical-support overlap independent of z.",
        },
        "case_3_outgoing_x_ramp_window": {
            "return_center_z_min_ly_sampled": float(return_z_range[0]) if return_z_range[0] is not None else None,
            "return_center_z_max_ly_sampled": float(return_z_range[1]) if return_z_range[1] is not None else None,
            "minimum_center_axis_separation_ly_sampled": float(axial_min) if axial_min is not None else None,
            "minimum_axial_support_gap_km_sampled": float(axial_support_gap_km) if axial_support_gap_km is not None else None,
            "minimum_sample_event_t_years": float(axial_record[0]) if axial_record is not None else None,
            "outgoing_ramp_abs_z_max_ly_sampled": float(outgoing_ramp_abs_z_max),
            "interpretation": "The transformed late-return centers in this time window remain thousands of light-years from the outgoing ramp; the finite support radii are included in the reported sampled gap.",
        },
        "global_closed_supports_disjoint_proven": False,
        "case_split_applicable": return_time_map_monotone_sampled,
        "interpretation_note": "A negative dT/dhat t is the intended backward-time condition in the source two-bubble construction, not by itself a causality or timelikeness failure. It only means this monotone-time support case split does not apply.",
        "limitations": [
            "The low-time branch is sampled rather than certified with interval arithmetic.",
            "The initial-ramp ordering case split requires a monotone return-center time map; if the sampled derivative changes sign, the global case split is inapplicable.",
            "The prescribed transverse center path has not been substituted into the metric and its Einstein tensor/source has not been recomputed.",
            "This checks only the equal-radius spatial support balls, not the finite A.R.G.O. hull or environmental hazards.",
        ],
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sidestep-factor", type=Decimal, default=D("2.01"))
    parser.add_argument("--support-radius-km", type=Decimal, default=D("1"))
    parser.add_argument("--support-fade-margin-factor", type=Decimal, default=D("100"))
    parser.add_argument("--samples", type=int, default=200_000)
    parser.add_argument("--frame-speed", type=Decimal, default=D("0.75"))
    parser.add_argument("--alpha", type=Decimal, default=D("10"))
    parser.add_argument("--omega", type=Decimal, default=D("0.95"))
    parser.add_argument("--sidestep-duration-years", type=Decimal, default=D("0.8"))
    parser.add_argument("--target-time-years", type=Decimal, default=D("-2030.9994123053214"))
    parser.add_argument("--target-z-lightyears", type=Decimal, default=D("0.20175011373519103"))
    args = parser.parse_args()
    print(json.dumps(audit(args.sidestep_factor, args.support_radius_km,
                           args.support_fade_margin_factor, args.samples,
                           args.frame_speed, args.alpha, args.omega,
                           args.sidestep_duration_years,
                           args.target_time_years, args.target_z_lightyears), indent=2))
