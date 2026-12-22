#!/usr/bin/env python3
"""Eulerian-energy diagnostic for one compact spherical shift-bubble slice.

This uses the compact radial profile in Shoshany & Snodgrass (2024),
section 3.4, on a constant-center-speed, unit-lapse, flat-spatial-slice
segment. It is not the complete two-bubble CTC stress tensor, an ADM mass,
or an engineering energy budget.
"""
from __future__ import annotations

import argparse
import json
import math

C = 299_792_458.0
G = 6.67430e-11


def beta_function(a: int, b: int) -> float:
    return math.gamma(a) * math.gamma(b) / math.gamma(a + b)


def calculate(inner_radius_m: float, support_radius_m: float, center_speed_c: float) -> dict[str, float | str]:
    if inner_radius_m <= 0 or support_radius_m <= inner_radius_m:
        raise ValueError("require 0 < inner radius < outer support radius")
    if center_speed_c < 0:
        raise ValueError("center_speed_c must be nonnegative; it is a coordinate shift speed")

    wall = support_radius_m - inner_radius_m
    # Source profile q(u)=140 u^3(1-u)^3, F=1-integral_0^u q.
    # Thus |F'(u)|=q(u), with q_max=35/16 at u=1/2.
    q2_0 = 140.0**2 * beta_function(7, 7)
    q2_1 = 140.0**2 * beta_function(8, 7)
    q2_2 = 140.0**2 * beta_function(9, 7)
    radial_gradient_integral = (
        inner_radius_m**2 * q2_0 / wall
        + 2.0 * inner_radius_m * q2_1
        + wall * q2_2
    )

    # For beta^i = (0,0,beta F(r)),
    # epsilon = -c^4 beta^2 |grad_perp F|^2/(32 pi G).
    integrated_eulerian_energy = -(
        C**4 * center_speed_c**2 / (12.0 * G) * radial_gradient_integral
    )
    q_max = 35.0 / 16.0
    peak_density_magnitude = (
        C**4 * center_speed_c**2 / (32.0 * math.pi * G)
        * (q_max / wall) ** 2
    )
    # For fixed inner radius, the integrated slice magnitude is proportional
    # to J0*r1^2/wall + J2*wall plus a constant; its analytic minimum is here.
    optimal_wall = inner_radius_m * math.sqrt(q2_0 / q2_2)
    optimal_support_radius = inner_radius_m + optimal_wall
    optimal_radial_integral = (
        inner_radius_m**2 * q2_0 / optimal_wall
        + 2.0 * inner_radius_m * q2_1
        + optimal_wall * q2_2
    )
    optimal_integrated_magnitude = (
        C**4 * center_speed_c**2 / (12.0 * G) * optimal_radial_integral
    )
    return {
        "model": "one constant-speed compact spherical shift-bubble slice",
        "profile": "F=1-q^(-1)((r-r1)/(r2-r1)); q=140u^3(1-u)^3 on [0,1]",
        "inner_flat_radius_m": inner_radius_m,
        "outer_support_radius_m": support_radius_m,
        "wall_thickness_m": wall,
        "center_shift_speed_c": center_speed_c,
        "peak_profile_slope": q_max,
        "radial_gradient_integral_m": radial_gradient_integral,
        "peak_eulerian_density_magnitude_J_m3": peak_density_magnitude,
        "integrated_eulerian_density_J": integrated_eulerian_energy,
        "integrated_eulerian_density_mass_equivalent_kg": integrated_eulerian_energy / C**2,
        "support_radius_minimizing_slice_integral_m": optimal_support_radius,
        "minimum_integrated_eulerian_density_magnitude_J": optimal_integrated_magnitude,
        "limitation": "No non-unit lapse transition, acceleration terms, second bubble, full stress tensor, or source dynamics are included.",
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--inner-radius-m", type=float, default=5.0)
    parser.add_argument("--support-radius-m", type=float, default=1000.0)
    parser.add_argument("--center-speed-c", type=float, default=4.5)
    args = parser.parse_args()
    print(json.dumps(calculate(args.inner_radius_m, args.support_radius_m, args.center_speed_c), indent=2))


if __name__ == "__main__":
    main()
