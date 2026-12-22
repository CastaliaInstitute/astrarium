#!/usr/bin/env python3
"""Check centerline and handoff support-boundary contacts in the retargeted model.

This evaluates the published centerline polynomials at high precision and
checks the handoff support-time boundary plus a later common-(t,z) event. It is
a support-boundary diagnostic, not a full metric or hull-clearance solver.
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

getcontext().prec = 70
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


def check(sidestep_factor: Decimal = D("2"), support_radius_km: Decimal = D("1"),
          support_fade_margin_factor: Decimal = D("0")) -> dict[str, float | str | bool]:
    solved = calculate_encounter(support_fade_margin_factor=float(support_fade_margin_factor))
    u, alpha, omega = D("0.75"), D("10"), D("0.95")
    T = D(str(solved["T2_first_leg_years"]))
    gamma = 1 / (1-u*u).sqrt()
    V = u*(1+omega*(alpha-1)/4)
    finish_ratio = (2*V-u*(1+V*V))/(V-u)

    # Returning centerline, parameterized by elapsed hatted-frame time / full duration.
    hat_t0 = gamma*(1-u*V)
    hat_z0 = gamma*(V-u)
    hat_t2 = gamma*finish_ratio
    duration = hat_t2-hat_t0
    first_duration = omega*duration
    half = first_duration/2
    k1 = (alpha+2)*u/first_duration
    k2 = alpha*u/first_duration

    def returning(fraction: Decimal) -> tuple[Decimal, Decimal, Decimal, Decimal]:
        elapsed = fraction*duration
        ht = hat_t0+elapsed
        hz = (hat_z0-k1*half**2*second_primitive(elapsed/half)
              +k2*half**2*second_primitive((elapsed-half)/half))
        return gamma*(ht+u*hz)*T, gamma*(hz+u*ht)*T, ht*T, elapsed*T

    # Outgoing centerline, with T1 normalized to omega and t1=T1/2.
    midpoint = omega/2
    out_k1 = (alpha+2)*u/omega
    out_k2 = alpha*u/omega

    def outgoing_z(t_s: Decimal) -> Decimal:
        q = t_s/T
        return T*(out_k1*midpoint**2*second_primitive(q/midpoint)
                  -out_k2*midpoint**2*second_primitive((q-midpoint)/midpoint))

    def residual(fraction: Decimal) -> Decimal:
        t_s, z_s, _, _ = returning(fraction)
        return z_s-outgoing_z(t_s)

    # Locate a branch with both center events inside the active coordinate-time interval.
    brackets: list[tuple[Decimal, Decimal]] = []
    previous: tuple[Decimal, Decimal] | None = None
    nscan = 20000
    for i in range(nscan+1):
        fraction = D(i)/D(nscan)
        t_s, _, _, _ = returning(fraction)
        if D(0) <= t_s <= T:
            value = residual(fraction)
            if previous is not None and previous[1]*value < 0:
                brackets.append((previous[0], fraction))
            previous = (fraction, value)
        else:
            previous = None
    if not brackets:
        raise RuntimeError("No common-time centerline crossing found in active interval")

    # Choose the first root after the return bubble's initial event, avoiding endpoint contact.
    lo, hi = brackets[0]
    flo = residual(lo)
    for _ in range(190):
        mid_f = (lo+hi)/2
        fm = residual(mid_f)
        if flo*fm <= 0:
            hi = mid_f
        else:
            lo, flo = mid_f, fm
    fraction = (lo+hi)/2
    t_s, z_return, hat_t, elapsed = returning(fraction)
    z_out = outgoing_z(t_s)

    tx = D("0.8")
    out_x_over_r = sidestep_factor*smooth_step(t_s/tx)
    ret_x_over_r = sidestep_factor*(1-smooth_step(elapsed/tx))
    transverse_separation_over_r = out_x_over_r-ret_x_over_r
    hat_z = gamma*(z_return-u*t_s)

    # Source support ends before the centerline endpoints to address simultaneity.
    radius_ly = support_radius_km/D("9.4607304725808e12")  # km to light-years.
    fade_margin_years = support_fade_margin_factor*radius_ly
    t2_support = T-u*gamma*radius_ly-fade_margin_years
    hat_t_start = gamma*(T-u*V*T)
    hat_t2_center = gamma*finish_ratio*T
    hat_t2_support = hat_t2_center-u*gamma*radius_ly-fade_margin_years
    out_t1 = omega*T
    hat_t1 = omega*duration*T

    # At the handoff, the earliest return-support event is the -z edge of the
    # radius-r2 hatted ball. Its departure-frame distance from the outgoing
    # center at that same event is r2/gamma, inside the outgoing radius-r2 ball.
    handoff_return_earliest_t = T-u*gamma*radius_ly
    handoff_outgoing_end_t = handoff_return_earliest_t-fade_margin_years
    handoff_radial_distance_over_r = 1/gamma

    # Nonzero shift speeds establish that the support closures include the boundary point.
    return_half_years = first_duration*T/2
    return_k1 = (alpha+2)*u/(omega*duration*T)
    return_k2 = alpha*u/(omega*duration*T)
    return_speed = (-return_k1*return_half_years*smooth_step(elapsed/return_half_years)
                    +return_k2*return_half_years*smooth_step((elapsed-return_half_years)/return_half_years))

    return {
        "model": ("published 1+1 centerlines plus prescribed transverse sidestep"
                  if support_fade_margin_factor == 0 else
                  "published centerlines with a parameterized early compact-support fade"),
        "candidate_sidestep_factor": float(sidestep_factor),
        "support_radius_km": float(support_radius_km),
        "support_fade_margin_factor": float(support_fade_margin_factor),
        "handoff_return_earliest_support_t_S_years": float(handoff_return_earliest_t),
        "handoff_outgoing_support_end_t_S_years": float(handoff_outgoing_end_t),
        "handoff_support_time_gap_seconds": float(fade_margin_years*D("31557600")),
        "handoff_support_time_gap_microseconds": float(fade_margin_years*D("31557600e6")),
        "handoff_return_boundary_distance_from_outgoing_center_over_r2": float(handoff_radial_distance_over_r),
        "handoff_return_boundary_inside_outgoing_support_by_km": float((D(1)-handoff_radial_distance_over_r)*support_radius_km),
        "handoff_return_boundary_lies_inside_outgoing_spatial_support": bool(handoff_radial_distance_over_r < 1),
        "handoff_closed_support_contact": bool(support_fade_margin_factor == 0),
        "strict_handoff_support_time_separation": bool(support_fade_margin_factor > 0),
        "return_parameter_fraction": float(fraction),
        "departure_frame_t_years": float(t_s),
        "departure_frame_z_lightyears": float(z_return),
        "centerline_z_residual_lightyears": float(z_return-z_out),
        "return_frame_t_years": float(hat_t),
        "return_frame_z_lightyears": float(hat_z),
        "return_elapsed_hatted_years": float(elapsed),
        "outgoing_sidestepped_x_over_r2": float(out_x_over_r),
        "return_sidestepped_x_over_r2": float(ret_x_over_r),
        "transverse_center_separation_over_r2": float(transverse_separation_over_r),
        "outgoing_support_time_active": bool(D(0) < t_s < t2_support),
        "return_support_time_active": bool(hat_t_start < hat_t < hat_t2_support),
        "outgoing_transition_starts_at_year": float(out_t1),
        "return_transition_starts_at_hat_year": float(hat_t1),
        "outgoing_shift_speed_c": float(u),
        "return_shift_speed_hat_c": float(return_speed),
        "local_support_clearance_at_centerline_crossing_km": float((transverse_separation_over_r-D(2))*support_radius_km),
        "support_boundary_contact": bool(
            abs(transverse_separation_over_r-D(2)) < D("1e-50")
            and abs(z_return-z_out) < D("1e-50")
            and D(0) < t_s < t2_support
            and hat_t_start < hat_t < hat_t2_support
        ),
        "strict_closed_supports_disjoint_at_this_crossing": bool(transverse_separation_over_r > D(2)),
        "global_closed_supports_disjoint_proven": False,
        "interpretation": ("The computed centerline event is a support-boundary tangency; a global field-support and finite-hull audit remains necessary."
                           if abs(transverse_separation_over_r-D(2)) < D("1e-50")
                           else "The computed centerline event has positive transverse support clearance; a global field-support and finite-hull audit remains necessary."),
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sidestep-factor", type=Decimal, default=D("2"),
                        help="sidestep amplitude divided by support radius")
    parser.add_argument("--support-radius-km", type=Decimal, default=D("1"))
    parser.add_argument("--support-fade-margin-factor", type=Decimal, default=D("0"),
                        help="fade supports this many r2/c before the source endpoint")
    args = parser.parse_args()
    print(json.dumps(check(args.sidestep_factor, args.support_radius_km,
                           args.support_fade_margin_factor), indent=2))
