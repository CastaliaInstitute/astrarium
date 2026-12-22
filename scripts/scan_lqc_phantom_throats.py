#!/usr/bin/env python3
"""Coarsely scan throat-matched phantom LQC profiles for off-throat residuals.

This is an exploratory parameter scan, not a global existence or no-go proof.
For each profile, density ratio eta=rho(r0)/rho_c and scale ratio Rs/r0,
the scan tunes omega so the radial and angular pressure equations match at
the throat, then ranks candidates by residuals at four exterior radii. See the book
appendix for the sampled ranges and interpretation.
"""

from __future__ import annotations

import json
import math

from audit_lqc_throat_examples import audit, profile_density, redshift_derivative


def scan_profile(profile: str) -> dict[str, object] | None:
    best: tuple[float, dict[str, object]] | None = None
    roots_considered = 0
    # Uniform in log magnitude for x=1/(omega+1), covering
    # omega approximately -100001 through -1.000001.
    x_values = [-10.0 ** (-5.0 + 11.0 * i / 240.0) for i in range(241)]
    # 33 logarithmic scale ratios from 0.1 to 10; eta=0.01,...,0.48.
    alpha_values = [10.0 ** (-1.0 + 2.0 * i / 32.0) for i in range(33)]

    for alpha in alpha_values:
        profile_factor = profile_density(profile, 1.0, alpha, 1.0)
        for j in range(1, 49):
            eta = j / 100.0

            def throat_angular_residual(x: float) -> float:
                omega = 1.0 / x - 1.0
                # The radial throat equation p_eff*r0^2=-1 fixes q=rho(r0),
                # with r0=1, leaving eta and omega as the scan controls.
                q = -1.0 / (omega - (2.0 * omega + 1.0) * eta)
                rho0 = q / profile_factor
                rho_c = q / eta
                b_prime = q * (1.0 - eta)
                phi_prime = redshift_derivative(
                    profile, 1.0, omega, 1.0, alpha, rho_c, rho0
                )
                g_theta = (1.0 - b_prime) * (1.0 + phi_prime) / 2.0
                return g_theta + 1.0

            left_x = x_values[0]
            left_f = throat_angular_residual(left_x)
            for right_x in x_values[1:]:
                right_f = throat_angular_residual(right_x)
                if left_f * right_f < 0.0:
                    roots_considered += 1
                    lo, hi = left_x, right_x
                    flo = left_f
                    for _ in range(60):
                        mid = 0.5 * (lo + hi)
                        fm = throat_angular_residual(mid)
                        if flo * fm <= 0.0:
                            hi = mid
                        else:
                            lo, flo = mid, fm
                    x_root = 0.5 * (lo + hi)
                    omega = 1.0 / x_root - 1.0
                    q = -1.0 / (omega - (2.0 * omega + 1.0) * eta)
                    rho0 = q / profile_factor
                    rho_c = q / eta
                    result = audit(
                        profile=profile, omega=omega, r0=1.0, rs=alpha,
                        rho_c=rho_c, rho0=rho0,
                    )
                    residuals = result["off_throat_field_equation_residuals"]
                    score = math.sqrt(sum(
                        row[key] ** 2
                        for row in residuals
                        for key in (
                            "dimensionless_r0_squared_Grr_minus_p_eff",
                            "dimensionless_r0_squared_Gtheta_minus_p_eff",
                        )
                    ))
                    summary = {
                        "profile": profile,
                        "Rs_over_r0": alpha,
                        "eta_at_throat": eta,
                        "omega": omega,
                        "rho_r0_r0_squared": q,
                        "rho0": rho0,
                        "rho_c": rho_c,
                        "throat_checks": {
                            "dimensionless_p_eff_r0_squared": result["dimensionless_p_eff_r0_squared"],
                            "dimensionless_Gtheta_r0_squared": result["dimensionless_Gtheta_at_throat_r0_squared"],
                            "b_prime_at_throat": result["b_prime_at_throat_from_Gtt"],
                        },
                        "sampled_residual_norm": score,
                        "off_throat_residuals": result["off_throat_field_equation_residuals"],
                    }
                    if best is None or score < best[0]:
                        best = (score, summary)
                left_x, left_f = right_x, right_f
    if best is None:
        return None
    best[1]["sign_change_roots_considered"] = roots_considered
    return best[1]


def main() -> None:
    print(json.dumps({
        "scan": {
            "Rs_over_r0": "33 logarithmic values from 0.1 to 10",
            "eta": "0.01 to 0.48 in steps of 0.01",
            "omega": "phantom range approximately -100001 to -1.000001",
            "ranking": "smallest Euclidean radial/angular residual norm across r/r0=1.01, 1.1, 2, 5",
            "root_method": "bracket sign changes on 241 x=1/(omega+1) samples; tangent roots may be missed",
            "scope": "coarse exploratory grid; not exhaustive",
        },
        "best_candidates": [scan_profile(p) for p in (
            "nfw", "pseudo-isothermal", "perfect-fluid"
        )],
    }, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
