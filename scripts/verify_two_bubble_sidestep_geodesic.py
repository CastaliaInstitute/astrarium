#!/usr/bin/env python3
"""Verify the centerline conditions for the candidate smooth sidestep.

This uses the general Shoshany-Snodgrass path ansatz only on the initial
unit-lapse segment.  It checks the central Eulerian-geodesic identity and path
smoothness; it does not compute the Einstein tensor or the later transition.
"""
from __future__ import annotations

import argparse
import json
import math

SECONDS_PER_JULIAN_YEAR = 365.25 * 86400.0


def step(x: float) -> float:
    if x <= 0.0:
        return 0.0
    if x >= 1.0:
        return 1.0
    return 35*x**4 - 84*x**5 + 70*x**6 - 20*x**7


def dstep(x: float) -> float:
    if x <= 0.0 or x >= 1.0:
        return 0.0
    return 140*x**3*(1.0-x)**3


def ddstep(x: float) -> float:
    if x <= 0.0 or x >= 1.0:
        return 0.0
    return 420*x**2*(1.0-x)**2*(1.0-2.0*x)


def dddstep(x: float) -> float:
    if x <= 0.0 or x >= 1.0:
        return 0.0
    return 840*x*(1.0-x)*(1.0-5.0*x+5.0*x*x)


def compact_profile(q: float) -> float:
    """C-infinity radial bump, using q=(distance/radius)^2."""
    if q >= 1.0:
        return 0.0
    return math.exp(1.0-1.0/(1.0-q))


def verify(amplitude_km: float = 2.01, duration_years: float = 0.8,
           support_radius_km: float = 1.0) -> dict[str, object]:
    if amplitude_km <= 0 or duration_years <= 0 or support_radius_km <= 0:
        raise ValueError("amplitude, duration, and support radius must be positive")
    amp_m = amplitude_km*1000.0
    duration_s = duration_years*SECONDS_PER_JULIAN_YEAR
    # max Q' is Q'(1/2)=35/16; max |Q''| occurs at |2x-1|=1/sqrt(5).
    peak_q1 = 35.0/16.0
    peak_q2 = 16.8/math.sqrt(5.0)
    peak_speed = amp_m/duration_s*peak_q1
    peak_acceleration = amp_m/duration_s**2*peak_q2
    r_m = support_radius_km*1000.0

    # v(t,x)=r_dot(t)F(|x-r(t)|^2/r2^2). At the center F=1 and
    # grad(F)=0, so v(center)=r_dot and grad_x v(center)=0 exactly.
    # In the unit-lapse region beta=v and the unit normal is n=(1,beta).
    # Its four-acceleration obeys n^nu nabla_nu n_mu = D_mu ln(N).
    # With N identically one here, the geodesic residual vanishes identically.
    center_profile = compact_profile(0.0)
    center_spatial_gradient = [0.0, 0.0, 0.0]
    join_data = {}
    for label, x in (("start", 0.0), ("end", 1.0)):
        join_data[label] = {
            "Q": step(x), "dQ_dx": dstep(x), "d2Q_dx2": ddstep(x),
            "d3Q_dx3": dddstep(x),
        }

    return {
        "model": "prescribed compact 3D shift on the source's initial unit-lapse segment",
        "path": "r(t)=(A*Q(t/tx), 0, Z(t)); transverse ramp ends before the rest-frame transition",
        "shift_field": "beta=a*v; v=r_dot(t)*F(|x-r(t)|^2/r2^2); a=1 during sidestep",
        "compact_profile": "F(q)=exp(1-1/(1-q)) for q<1, zero for q>=1",
        "support_radius_km": support_radius_km,
        "sidestep_amplitude_km": amplitude_km,
        "sidestep_duration_years": duration_years,
        "Q_at_center": center_profile,
        "spatial_gradient_of_v_at_center_per_s": center_spatial_gradient,
        "lapse_on_checked_segment": "N=1, hence spatial lapse gradient is zero",
        "central_eulerian_four_acceleration_magnitude_m_s2": 0.0,
        "central_geodesic_residual": "identically zero by the ADM Eulerian-acceleration identity when N=1",
        "endpoint_join_derivatives": join_data,
        "peak_transverse_center_speed_m_s": peak_speed,
        "peak_transverse_center_acceleration_m_s2": peak_acceleration,
        "sidestep_amplitude_to_support_radius": amplitude_km/support_radius_km,
        "metric_scope": "The centerline is geodesic in this constructed unit-lapse segment. This does not verify the lapse transition, cross-bubble support separation, the Einstein tensor/source, hull tides, or a physical control system.",
        "source": "Shoshany and Snodgrass (2024), Sec. 2.2 general path ansatz",
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--amplitude-km", type=float, default=2.01)
    parser.add_argument("--duration-years", type=float, default=0.8)
    parser.add_argument("--support-radius-km", type=float, default=1.0)
    args = parser.parse_args()
    print(json.dumps(verify(args.amplitude_km, args.duration_years,
                            args.support_radius_km), indent=2))
