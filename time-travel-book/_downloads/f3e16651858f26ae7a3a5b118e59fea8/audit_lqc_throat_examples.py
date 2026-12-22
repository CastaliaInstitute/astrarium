#!/usr/bin/env python3
"""Reproduce a throat-pressure check for a plotted LQC dark-matter example.

This checks a necessary local field equation using parameters printed in the
curvature figures of de S. Silva et al. (2025). Choose the NFW, pseudo-
isothermal, or perfect-fluid profile. This audits displayed parameter sets;
it is not a solver for the full LQC wormhole model or a general exclusion.
It also numerically checks the radial and angular field equations away from the
throat by integrating b' and differentiating the printed redshift functions.
The source paper uses 8*pi*G = c = 1.
"""

from __future__ import annotations

import argparse
import json


def profile_density(profile: str, r: float, rs: float, rho0: float) -> float:
    x = r / rs
    if profile == "nfw":
        return rho0 / (x * (1.0 + x) ** 2)
    if profile == "pseudo-isothermal":
        return rho0 / (1.0 + x * x)
    if profile == "perfect-fluid":
        return rho0 / x**3
    raise ValueError(f"unsupported profile: {profile}")


def redshift_derivative(
    profile: str, r: float, omega: float, r0: float, rs: float,
    rho_c: float, rho0: float,
) -> float:
    if profile == "nfw":
        d = r * (r + rs) ** 2 * rho_c - 2.0 * rs**3 * rho0
        d_prime = rho_c * (r + rs) * (3.0 * r + rs)
        return (1.0 + 2.0 * omega) / (1.0 + omega) * (
            1.0 / r + 2.0 / (r + rs)
        ) - d_prime / d
    if profile == "pseudo-isothermal":
        denominator = 2.0 * rho0 * rs**2 - rho_c * (r**2 + rs**2)
        return (
            2.0 * r * rho_c / denominator
            + 2.0 * r * (2.0 * omega + 1.0)
            / ((omega + 1.0) * (r**2 + rs**2))
        )
    if profile == "perfect-fluid":
        denominator = 2.0 * rho0 * rs**3 - rho_c * r**3
        return (
            3.0 * rho_c * r**2 / denominator
            + (6.0 * omega + 3.0) / ((omega + 1.0) * r)
        )
    raise ValueError(f"unsupported profile: {profile}")


def simpson(function, low: float, high: float, intervals: int = 400) -> float:
    if intervals % 2:
        intervals += 1
    step = (high - low) / intervals
    total = function(low) + function(high)
    for i in range(1, intervals):
        total += (4.0 if i % 2 else 2.0) * function(low + i * step)
    return total * step / 3.0


def audit(
    *, profile: str = "nfw", omega: float = 1.0, r0: float = 1.0,
    rs: float = 2.0, rho_c: float = 1e-5, rho0: float = 1e-6,
) -> dict[str, float | bool]:
    """Evaluate rho, p_eff and the necessary regular-throat condition."""
    rho = profile_density(profile, r0, rs, rho0)
    pressure = omega * rho
    rho_eff = rho * (1.0 - rho / rho_c)
    p_eff = pressure - rho * (2.0 * pressure + rho) / rho_c
    eta = rho / rho_c
    effective_nec = rho_eff + p_eff
    required = -1.0 / (r0 * r0)
    residual = p_eff - required
    phi_prime = redshift_derivative(profile, r0, omega, r0, rs, rho_c, rho0)
    b_prime = rho_eff * r0**2
    # Limit of Eq. (13) as r approaches a regular throat, with finite Phi'
    # and Phi'': G^theta_theta=(1-b'(r0))*(Phi'(r0)+1/r0)/(2*r0).
    g_theta = (1.0 - b_prime) * (phi_prime + 1.0 / r0) / (2.0 * r0)
    angular_residual = g_theta - p_eff
    omega_coefficient = rho - 2.0 * rho * rho / rho_c
    omega_required = (
        (required + rho * rho / rho_c) / omega_coefficient
        if omega_coefficient != 0.0 else float("nan")
    )
    off_throat = []
    for r in (r0 * 1.01, r0 * 1.1, r0 * 2.0, r0 * 5.0):
        def b_prime_at(s: float) -> float:
            density = profile_density(profile, s, rs, rho0)
            return s**2 * density * (1.0 - density / rho_c)

        b = r0 + simpson(b_prime_at, r0, r)
        bp = b_prime_at(r)
        phip = redshift_derivative(profile, r, omega, r0, rs, rho_c, rho0)
        h = 1e-5 * max(r0, r)
        phipp = (
            redshift_derivative(profile, r + h, omega, r0, rs, rho_c, rho0)
            - redshift_derivative(profile, r - h, omega, r0, rs, rho_c, rho0)
        ) / (2.0 * h)
        radial = -b / r**3 + 2.0 * (r - b) * phip / r**2
        tangential = (1.0 - b / r) * (
            phipp + phip**2
            + (b - r * bp) * phip / (2.0 * r * (r - b))
            + (b - r * bp) / (2.0 * r**2 * (r - b))
            + phip / r
        )
        density = profile_density(profile, r, rs, rho0)
        p_local = omega * density - density * (2.0 * omega * density + density) / rho_c
        off_throat.append({
            "r_over_r0": r / r0,
            "Grr_minus_p_eff": radial - p_local,
            "Gtheta_minus_p_eff": tangential - p_local,
            "dimensionless_r0_squared_Grr_minus_p_eff": (radial - p_local) * r0**2,
            "dimensionless_r0_squared_Gtheta_minus_p_eff": (tangential - p_local) * r0**2,
        })
    return {
        "profile": profile,
        "omega": omega,
        "r0": r0,
        "Rs": rs,
        "rho_c": rho_c,
        "rho0": rho0,
        "rho_at_throat": rho,
        "rho_over_rho_c_at_throat": eta,
        "rho_eff_at_throat": rho_eff,
        "p_eff_at_throat": p_eff,
        "effective_nec_at_throat": effective_nec,
        "dimensionless_effective_nec_r0_squared": effective_nec * r0**2,
        "geometry_required_nec_r0_squared_from_flare_out": b_prime - 1.0,
        "regularity_bound_eta_below_one_half": eta < 0.5,
        "required_Grr_at_regular_throat": required,
        "pressure_residual": residual,
        "b_prime_at_throat_from_Gtt": b_prime,
        "Phi_prime_at_throat_from_paper": phi_prime,
        "Gtheta_at_throat_from_Eq_13_limit": g_theta,
        "angular_pressure_residual": angular_residual,
        "dimensionless_p_eff_r0_squared": p_eff * r0 * r0,
        "dimensionless_Gtheta_at_throat_r0_squared": g_theta * r0 * r0,
        "dimensionless_angular_pressure_residual": angular_residual * r0 * r0,
        "omega_required_by_throat_pressure_equation": omega_required,
        "off_throat_field_equation_residuals": off_throat,
        "passes_necessary_throat_pressure_check": abs(residual) < 1e-10 * max(1.0, abs(required)),
        "passes_isotropic_angular_pressure_check": abs(angular_residual) < 1e-10 * max(1.0, abs(p_eff)),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--profile", choices=("nfw", "pseudo-isothermal", "perfect-fluid"), default="nfw")
    parser.add_argument("--omega", type=float, default=1.0)
    parser.add_argument("--r0", type=float, default=1.0)
    parser.add_argument("--Rs", type=float, default=2.0)
    parser.add_argument("--rho-c", type=float, default=1e-5)
    parser.add_argument("--rho0", type=float, default=1e-6)
    args = parser.parse_args()
    print(json.dumps(audit(
        profile=args.profile, omega=args.omega, r0=args.r0, rs=args.Rs,
        rho_c=args.rho_c, rho0=args.rho0,
    ), indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
