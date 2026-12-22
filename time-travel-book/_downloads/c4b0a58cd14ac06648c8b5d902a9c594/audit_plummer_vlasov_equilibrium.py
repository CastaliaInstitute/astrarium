#!/usr/bin/env python3
"""Reconstruct a Plummer density from its isotropic collisionless DF.

This is a Newtonian Vlasov-Poisson equilibrium audit, not a formation,
perturbation-stability, actuator, GR, or chronology calculation.
"""
from __future__ import annotations

import argparse
import json
import math
from pathlib import Path

G = 6.67430e-11
C_LIGHT = 299_792_458.0
M_SUN = 1.98847e30
RHO_LOCAL = 0.4 * 1.782661921e-27 * 1e6


def simpson(func, lo: float, hi: float, intervals: int) -> float:
    if intervals % 2:
        raise ValueError("Simpson interval count must be even")
    h = (hi - lo) / intervals
    total = func(lo) + func(hi)
    total += 4.0 * sum(func(lo + i * h) for i in range(1, intervals, 2))
    total += 2.0 * sum(func(lo + i * h) for i in range(2, intervals, 2))
    return total * h / 3.0


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--mass-kg", type=float, default=1.66876404e24)
    parser.add_argument("--scale-radius-m", type=float, default=4.9759656)
    parser.add_argument("--simpson-intervals", type=int, default=8192)
    parser.add_argument("--velocity-kick-fraction", type=float, default=0.01)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()

    mass, a = args.mass_kg, args.scale_radius_m
    if mass <= 0 or a <= 0:
        parser.error("mass and scale radius must be positive")
    if args.simpson_intervals < 32 or args.simpson_intervals % 2:
        parser.error("Simpson interval count must be even and at least 32")

    # Plummer potential and density; relative binding energy is E=Psi-v^2/2>0.
    rho0 = 3.0 * mass / (4.0 * math.pi * a**3)
    psi0 = G * mass / a
    f0 = (24.0 * math.sqrt(2.0) / (7.0 * math.pi**3)) * a**2 / (G**5 * mass**4)
    sigma_1d = math.sqrt(math.pi * G * mass / (32.0 * a))
    t_dyn = math.sqrt(a**3 / (G * mass))
    schwarzschild_radius = 2.0 * G * mass / C_LIGHT**2
    kick = args.velocity_kick_fraction
    kinetic = 3.0 * math.pi * G * mass**2 / (64.0 * a)
    potential = -2.0 * kinetic
    kicked_energy = kinetic * (1.0 + kick)**2 + potential
    equilibrium_energy = kinetic + potential
    critical_kick = math.sqrt(2.0) - 1.0

    # For isotropic f(E)=f0 E^(7/2), integrate rho=4 pi int f(Psi-v^2/2)v^2 dv.
    # The substitution v=sqrt(2 Psi) x reduces each integral to [0,1].
    def density_ratio(r_over_a: float) -> float:
        psi = psi0 / math.sqrt(1.0 + r_over_a**2)
        integral = simpson(lambda x: x*x * (1.0-x*x)**3.5, 0.0, 1.0,
                           args.simpson_intervals)
        recovered = 4.0 * math.pi * f0 * (2.0 * psi)**1.5 * psi**3.5 * integral
        target = rho0 / (1.0 + r_over_a**2)**2.5
        return recovered / target

    radii = [0.0, 0.1, 0.5, 1.0, 2.0, 5.0, 10.0, 100.0]
    ratios = [density_ratio(r) for r in radii]
    max_rel_error = max(abs(q - 1.0) for q in ratios)
    report = {
        "model": "isolated Newtonian isotropic Plummer sphere",
        "purpose": "verify a positive stationary collisionless distribution reproduces the selected optical lens profile",
        "inputs": {"mass_kg": mass, "scale_radius_m": a},
        "plummer": {
            "central_density_kg_m3": rho0,
            "central_density_over_local_smooth_halo": rho0 / RHO_LOCAL,
            "central_relative_potential_m2_s2": psi0,
            "df": "f(E)=24*sqrt(2)/(7*pi^3) * a^2/(G^5 M^4) * E^(7/2), E=Psi-v^2/2>0",
            "df_coefficient_f0_si": f0,
            "global_1d_rms_velocity_m_s": sigma_1d,
            "global_1d_rms_velocity_over_c": sigma_1d / C_LIGHT,
            "dynamical_time_sqrt_a3_over_GM_s": t_dyn,
            "schwarzschild_radius_over_scale_radius": schwarzschild_radius / a,
        },
        "homologous_velocity_kick_screen": {
            "velocity_scale_change_fraction": kick,
            "equilibrium_kinetic_energy_j": kinetic,
            "equilibrium_gravitational_energy_j": potential,
            "equilibrium_total_energy_j": equilibrium_energy,
            "total_energy_after_kick_j": kicked_energy,
            "post_kick_energy_over_equilibrium_magnitude": kicked_energy / abs(equilibrium_energy),
            "energy_becomes_nonnegative_at_uniform_speed_increase_fraction": critical_kick,
            "post_kick_total_energy_remains_negative": kicked_energy < 0.0,
        },
        "density_reconstruction": {
            "method": "composite Simpson integration of 4*pi*f(E)*v^2 over bound speeds",
            "intervals": args.simpson_intervals,
            "r_over_a": radii,
            "rho_recovered_over_analytic": ratios,
            "maximum_relative_error": max_rel_error,
        },
        "status": {
            "df_nonnegative_for_bound_particles": True,
            "stationary_newtonian_vlasov_solution": True,
            "density_reconstruction_pass": max_rel_error < 1e-8,
            "formation_solved": False,
            "perturbation_stability_proven": False,
            "actuator_or_control_solved": False,
            "general_relativistic_metric_solved": False,
            "chronology_change_or_past_witness_ray_solved": False,
        },
        "limits": [
            "The ideal isotropic Plummer model is an exact Newtonian collisionless equilibrium; this is not evidence that such a compact halo forms in nature.",
            "The velocity-kick calculation is an energy screen, not a time evolution or stability proof; it does not integrate capture, baryons, a mediator, or an actuator.",
            "The calculation does not source a chronology-changing metric or connect any photon to a past event.",
        ],
    }
    rendered = json.dumps(report, indent=2) + "\n"
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(rendered, encoding="utf-8")
    print(rendered, end="")


if __name__ == "__main__":
    main()
