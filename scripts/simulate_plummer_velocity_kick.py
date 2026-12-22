#!/usr/bin/env python3
"""Finite-N exploratory response of a Plummer halo to a small velocity kick.

Dimensionless direct N-body integration; not a continuum Vlasov solver or a
formation, actuator, general-relativistic, or chronology simulation.
"""
from __future__ import annotations

import argparse
import json
import math
from pathlib import Path

import numpy as np

PROJECTED_IMPACT_RADII_OVER_A = (0.1, 0.25, 0.5, 1.0, 2.0, 5.0)


def sample_plummer(n: int, seed: int) -> tuple[np.ndarray, np.ndarray]:
    rng = np.random.default_rng(seed)
    u = rng.random(n)
    radius = 1.0 / np.sqrt(np.maximum(u, 1e-15) ** (-2.0 / 3.0) - 1.0)
    direction = rng.normal(size=(n, 3))
    direction /= np.linalg.norm(direction, axis=1)[:, None]
    position = radius[:, None] * direction

    # Sample f(E) in speed using p(x) proportional to x^2(1-x^2)^(7/2),
    # x=v/sqrt(2 Psi), 0<=x<=1.
    x = np.empty(n)
    mode2 = 2.0 / 9.0
    pmax = mode2 * (1.0 - mode2) ** 3.5
    count = 0
    while count < n:
        proposals = rng.random(max(64, 2 * (n - count)))
        accept = rng.random(proposals.size) < (
            proposals**2 * (1.0 - proposals**2) ** 3.5 / pmax
        )
        accepted = proposals[accept]
        take = min(accepted.size, n - count)
        x[count:count + take] = accepted[:take]
        count += take
    psi = 1.0 / np.sqrt(1.0 + radius**2)
    speed = np.sqrt(2.0 * psi) * x
    v_direction = rng.normal(size=(n, 3))
    v_direction /= np.linalg.norm(v_direction, axis=1)[:, None]
    return position, speed[:, None] * v_direction


def acceleration_and_potential(position: np.ndarray, eps: float) -> tuple[np.ndarray, float]:
    delta = position[:, None, :] - position[None, :, :]
    r2 = np.einsum("ijk,ijk->ij", delta, delta) + eps**2
    inv_r = 1.0 / np.sqrt(r2)
    np.fill_diagonal(inv_r, 0.0)
    inv_r3 = inv_r**3
    n = position.shape[0]
    summed = inv_r3.sum(axis=1)
    acceleration = -(position * summed[:, None] - inv_r3 @ position) / n
    potential = -0.5 * inv_r.sum() / n**2
    return acceleration, potential


def diagnostics(position: np.ndarray, velocity: np.ndarray, eps: float) -> dict[str, float]:
    acceleration, potential = acceleration_and_potential(position, eps)
    n = position.shape[0]
    kinetic = 0.5 * np.sum(velocity**2) / n
    radii = np.linalg.norm(position, axis=1)
    projected_radii = np.linalg.norm(position[:, :2], axis=1)
    ordered = np.sort(radii)
    r10 = float(ordered[min(n - 1, int(0.10 * n))])
    half_mass_radius = float(ordered[min(n - 1, int(0.50 * n))])
    r90 = float(ordered[min(n - 1, int(0.90 * n))])
    virial_ratio = 2.0 * kinetic / abs(potential)
    result = {
        "kinetic_energy_dimensionless": float(kinetic),
        "potential_energy_dimensionless": float(potential),
        "total_energy_dimensionless": float(kinetic + potential),
        "virial_ratio_2K_over_absU": float(virial_ratio),
        "r10_over_a": r10,
        "half_mass_radius_over_a": half_mass_radius,
        "r90_over_a": r90,
        "mass_fraction_inside_1a": float(np.mean(radii < 1.0)),
        "mass_fraction_inside_2a": float(np.mean(radii < 2.0)),
        "mass_fraction_inside_5a": float(np.mean(radii < 5.0)),
        "projected_mass_fraction_inside_0p5a": float(np.mean(projected_radii < 0.5)),
        "projected_mass_fraction_inside_1a": float(np.mean(projected_radii < 1.0)),
        "projected_mass_fraction_inside_2a": float(np.mean(projected_radii < 2.0)),
    }
    for impact in PROJECTED_IMPACT_RADII_OVER_A:
        result[f"projected_mass_fraction_inside_{impact:g}a"] = float(
            np.mean(projected_radii < impact)
        )
    return result


def evolve(position0: np.ndarray, velocity0: np.ndarray, eps: float,
           dt: float, steps: int, sample_every: int) -> tuple[list[dict], float]:
    position = position0.copy()
    velocity = velocity0.copy()
    acceleration, _ = acceleration_and_potential(position, eps)
    initial_energy = diagnostics(position, velocity, eps)["total_energy_dimensionless"]
    history = []
    for step in range(steps + 1):
        if step % sample_every == 0 or step == steps:
            row = {"time_over_tdyn": step * dt, **diagnostics(position, velocity, eps)}
            history.append(row)
        if step == steps:
            break
        velocity += 0.5 * dt * acceleration
        position += dt * velocity
        acceleration, _ = acceleration_and_potential(position, eps)
        velocity += 0.5 * dt * acceleration
    final_energy = diagnostics(position, velocity, eps)["total_energy_dimensionless"]
    drift = abs(final_energy - initial_energy) / max(abs(initial_energy), 1e-30)
    return history, drift


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--particles", type=int, default=512)
    parser.add_argument("--seed", type=int, default=20261019)
    parser.add_argument("--kick-fraction", type=float, default=0.01)
    parser.add_argument("--softening-over-a", type=float, default=0.02)
    parser.add_argument("--dt-over-tdyn", type=float, default=0.005)
    parser.add_argument("--duration-over-tdyn", type=float, default=5.0)
    parser.add_argument("--sample-every", type=int, default=10)
    parser.add_argument("--mass-kg", type=float, default=1.66876404e24)
    parser.add_argument("--scale-radius-m", type=float, default=4.9759656)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if args.particles < 64 or args.dt_over_tdyn <= 0 or args.duration_over_tdyn <= 0:
        parser.error("use at least 64 particles and positive time steps/duration")
    if args.scale_radius_m <= 0 or args.mass_kg <= 0 or args.softening_over_a <= 0:
        parser.error("mass, scale radius, and softening must be positive")
    steps = round(args.duration_over_tdyn / args.dt_over_tdyn)
    dt = args.duration_over_tdyn / steps
    pos, vel = sample_plummer(args.particles, args.seed)
    eps = args.softening_over_a
    baseline, baseline_drift = evolve(pos, vel, eps, dt, steps, args.sample_every)
    kicked, kicked_drift = evolve(pos, vel * (1.0 + args.kick_fraction), eps,
                                  dt, steps, args.sample_every)
    base0 = baseline[0]["half_mass_radius_over_a"]
    kick0 = kicked[0]["half_mass_radius_over_a"]
    response = []
    for b, k in zip(baseline, kicked):
        response.append({
            "time_over_tdyn": b["time_over_tdyn"],
            "baseline_half_mass_radius_over_a": b["half_mass_radius_over_a"],
            "kicked_half_mass_radius_over_a": k["half_mass_radius_over_a"],
            "kicked_to_baseline_half_mass_radius": k["half_mass_radius_over_a"] / b["half_mass_radius_over_a"],
            "kicked_to_baseline_r10": k["r10_over_a"] / b["r10_over_a"],
            "kicked_to_baseline_r90": k["r90_over_a"] / b["r90_over_a"],
            "kicked_minus_baseline_mass_fraction_inside_1a": k["mass_fraction_inside_1a"] - b["mass_fraction_inside_1a"],
            "kicked_minus_baseline_mass_fraction_inside_2a": k["mass_fraction_inside_2a"] - b["mass_fraction_inside_2a"],
            "kicked_minus_baseline_mass_fraction_inside_5a": k["mass_fraction_inside_5a"] - b["mass_fraction_inside_5a"],
            "kicked_minus_baseline_projected_mass_fraction_inside_0p5a": k["projected_mass_fraction_inside_0p5a"] - b["projected_mass_fraction_inside_0p5a"],
            "kicked_minus_baseline_projected_mass_fraction_inside_1a": k["projected_mass_fraction_inside_1a"] - b["projected_mass_fraction_inside_1a"],
            "kicked_minus_baseline_projected_mass_fraction_inside_2a": k["projected_mass_fraction_inside_2a"] - b["projected_mass_fraction_inside_2a"],
            "projected_lens_profile_delta_fraction": {
                str(impact): k[f"projected_mass_fraction_inside_{impact:g}a"] - b[f"projected_mass_fraction_inside_{impact:g}a"]
                for impact in PROJECTED_IMPACT_RADII_OVER_A
            },
            "baseline_projected_lens_profile_fraction": {
                str(impact): b[f"projected_mass_fraction_inside_{impact:g}a"]
                for impact in PROJECTED_IMPACT_RADII_OVER_A
            },
            "kicked_projected_lens_profile_fraction": {
                str(impact): k[f"projected_mass_fraction_inside_{impact:g}a"]
                for impact in PROJECTED_IMPACT_RADII_OVER_A
            },
            "baseline_virial_ratio": b["virial_ratio_2K_over_absU"],
            "kicked_virial_ratio": k["virial_ratio_2K_over_absU"],
        })
    kick_ratios = [x["kicked_to_baseline_half_mass_radius"] for x in response]
    tdyn_seconds = math.sqrt(args.scale_radius_m**3 / (6.67430e-11 * args.mass_kg))
    report = {
        "model": "paired finite-N Newtonian Plummer realizations with softened direct gravity and leapfrog integration",
        "projection_axis": "line of sight is z; projected radius is sqrt(x^2+y^2)",
        "inputs": {
            "particles": args.particles,
            "seed": args.seed,
            "velocity_kick_fraction": args.kick_fraction,
            "softening_over_scale_radius": eps,
            "time_step_over_dynamical_time": dt,
            "duration_over_dynamical_time": args.duration_over_tdyn,
            "steps": steps,
            "sample_every_steps": args.sample_every,
            "physical_mass_kg": args.mass_kg,
            "physical_scale_radius_m": args.scale_radius_m,
            "physical_dynamical_time_s": tdyn_seconds,
        },
        "response": response,
        "analytic_plummer_projected_profile_fraction": {
            str(impact): impact**2 / (1.0 + impact**2)
            for impact in PROJECTED_IMPACT_RADII_OVER_A
        },
        "summary": {
            "initial_virial_ratio_baseline": baseline[0]["virial_ratio_2K_over_absU"],
            "initial_virial_ratio_kicked": kicked[0]["virial_ratio_2K_over_absU"],
            "initial_kicked_to_baseline_half_mass_radius": kick0 / base0,
            "min_kicked_to_baseline_half_mass_radius": min(kick_ratios),
            "max_kicked_to_baseline_half_mass_radius": max(kick_ratios),
            "final_kicked_to_baseline_half_mass_radius": kick_ratios[-1],
            "max_abs_kicked_to_baseline_r10_fractional_change": max(abs(x["kicked_to_baseline_r10"] - 1.0) for x in response),
            "max_abs_kicked_to_baseline_r90_fractional_change": max(abs(x["kicked_to_baseline_r90"] - 1.0) for x in response),
            "max_abs_kicked_minus_baseline_mass_fraction_inside_1a": max(abs(x["kicked_minus_baseline_mass_fraction_inside_1a"]) for x in response),
            "max_abs_kicked_minus_baseline_mass_fraction_inside_2a": max(abs(x["kicked_minus_baseline_mass_fraction_inside_2a"]) for x in response),
            "max_abs_kicked_minus_baseline_projected_mass_fraction_inside_1a": max(abs(x["kicked_minus_baseline_projected_mass_fraction_inside_1a"]) for x in response),
            "max_abs_projected_lens_profile_delta_fraction": {
                str(impact): max(abs(float(x["projected_lens_profile_delta_fraction"][str(impact)])) for x in response)
                for impact in PROJECTED_IMPACT_RADII_OVER_A
            },
            "baseline_relative_energy_drift": baseline_drift,
            "kicked_relative_energy_drift": kicked_drift,
        },
        "status": {
            "small_kick_time_evolution_computed": True,
            "continuum_vlasov_limit_established": False,
            "resolution_or_softening_convergence_established": False,
            "perturbation_stability_proven": False,
            "formation_or_actuator_modeled": False,
            "relativistic_or_chronology_geometry_modeled": False,
        },
        "limits": [
            "This is a finite-N sampled Plummer realization, not a continuum Vlasov solver.",
            "Particle noise, force softening, and integration resolution can affect the apparent breathing response.",
            "A matched unperturbed control subtracts some sampling transients but does not prove stability; convergence across N, softening, and timestep is required.",
            "No formation process, dark-sector actuator, general-relativistic metric, photon propagation, or past event connection is included.",
        ],
    }
    rendered = json.dumps(report, indent=2) + "\n"
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(rendered, encoding="utf-8")
    print(rendered, end="")


if __name__ == "__main__":
    main()
