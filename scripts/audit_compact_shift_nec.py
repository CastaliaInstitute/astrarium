#!/usr/bin/env python3
"""Audit null-energy contractions for a compact-profile unit-lapse bubble.

The model is one isolated, unit-lapse shift profile on a flat spatial slice.
Analytic ADM projections evaluate R_ab k^a k^b, including the time derivative
of extrinsic curvature for an accelerated center path. Centered finite
differences of the complete four-metric provide both low-shift static and
moderate-shift accelerated cross-checks. This is not the globally joined
two-bubble metric, a sourced matter model, or a temporal-drive solution.
"""
from __future__ import annotations

import argparse
import json
import math
from typing import Sequence

import numpy as np

from estimate_earth_target_state_3d import estimate as estimate_target
from solve_two_bubble_encounter import calculate_encounter, smooth_step

C = 299_792_458.0
G = 6.67430e-11
SECONDS_PER_YEAR = 365.25 * 24.0 * 60.0 * 60.0


def profile(radius: float) -> float:
    if radius <= 0.0:
        return 1.0
    if radius >= 1.0:
        return 0.0
    return math.exp(1.0 - 1.0 / (1.0 - radius * radius))


def profile_derivatives(radius: float) -> tuple[float, float, float]:
    """F, F', F'' for the compact radial profile at 0 < radius < 1."""
    if radius <= 0.0:
        return 1.0, 0.0, -2.0
    if radius >= 1.0:
        return 0.0, 0.0, 0.0
    gap = 1.0 - radius * radius
    value = math.exp(1.0 - 1.0 / gap)
    log_prime = -2.0 * radius / gap**2
    log_second = -2.0 / gap**2 - 8.0 * radius**2 / gap**3
    first = value * log_prime
    second = value * (log_prime**2 + log_second)
    return value, first, second


def adm_null_contraction(position: np.ndarray, shift: np.ndarray,
                         direction: np.ndarray,
                         acceleration: np.ndarray | None = None) -> float:
    """Return G_ab k^a k^b for a unit-lapse, flat-slice profile.

    ``shift`` is the bubble-center velocity in units of c. ``acceleration`` is
    its time derivative with respect to ct/R, where R is the support radius.
    In the comoving chart beta=shift*(F-1), so the standard ADM shift is
    B=-beta. The Eulerian null vector is k=n+s with |s|=1. Spatial derivatives
    are analytic; no subtraction of large four-metric components is needed.
    """
    radius = float(np.linalg.norm(position))
    if radius == 0.0:
        raise ValueError("sample away from the profile center")
    normal = position / radius
    value, first, second = profile_derivatives(radius)
    identity = np.eye(3)

    # K_ij = -1/2 (D_i beta_j + D_j beta_i), since the standard ADM shift is
    # B=-beta and K_ij=+1/2 L_B gamma_ij for the stationary flat slice.
    d_beta = np.outer(normal, shift) * first
    extrinsic = -0.5 * (d_beta + d_beta.T)
    trace_k = float(np.trace(extrinsic))
    rho = 0.5 * (trace_k**2 - float(np.sum(extrinsic * extrinsic)))

    d2_beta = np.zeros((3, 3, 3))  # [derivative q, derivative i, component j]
    for q in range(3):
        for i in range(3):
            radial_hessian = (
                second * normal[q] * normal[i]
                + first / radius * (identity[i, q] - normal[i] * normal[q])
            )
            d2_beta[q, i, :] = shift * radial_hessian
    d_extrinsic = np.zeros((3, 3, 3))  # [q, i, j]
    for q in range(3):
        d_extrinsic[q] = -0.5 * (
            d2_beta[q] + np.swapaxes(d2_beta[q], 0, 1)
        )
    d_extrinsic_dt = np.zeros((3, 3))
    if acceleration is not None:
        profile_gradient = first * normal
        d_extrinsic_dt = -0.5 * (
            np.outer(acceleration, profile_gradient)
            + np.outer(profile_gradient, acceleration)
        )

    # Momentum projection for the stated K convention: G_ni=-(D_j K^j_i-D_i K).
    momentum_divergence = np.array([
        sum(d_extrinsic[j, j, i] for j in range(3))
        - sum(d_extrinsic[i, k, k] for k in range(3))
        for i in range(3)
    ])
    g_ni = -momentum_divergence

    beta = shift * (value - 1.0)
    standard_shift = -beta
    d_standard_shift = -d_beta
    lie_k = np.zeros((3, 3))
    for i in range(3):
        for j in range(3):
            lie_k[i, j] = (
                sum(standard_shift[q] * d_extrinsic[q, i, j] for q in range(3))
                + sum(extrinsic[q, j] * d_standard_shift[i, q]
                      + extrinsic[i, q] * d_standard_shift[j, q]
                      for q in range(3))
            )
    # ADM evolution equation with N=1 and R_ij[gamma]=0. The time derivative
    # term matters whenever the center acceleration is nonzero.
    source_combo = (lie_k + trace_k * extrinsic - 2.0 * (extrinsic @ extrinsic)
                    - d_extrinsic_dt)
    g_ij = source_combo + identity * (rho - float(np.trace(source_combo)))
    return rho + 2.0 * float(g_ni @ direction) + float(direction @ g_ij @ direction)


def adm_contraction_scan(shift: float | np.ndarray, radius: float, polar_samples: int,
                         direction_samples: int,
                         acceleration: np.ndarray | None = None,
                         azimuth_samples: int = 1) -> dict[str, object]:
    if azimuth_samples < 1:
        raise ValueError("azimuth_samples must be positive")
    shift_vector = (np.array([0.0, 0.0, float(shift)]) if np.isscalar(shift)
                    else np.asarray(shift, dtype=float))
    if shift_vector.shape != (3,):
        raise ValueError("shift must be a scalar z component or a three-vector")
    shift_norm = float(np.linalg.norm(shift_vector))
    axis = shift_vector / shift_norm if shift_norm else np.array([0.0, 0.0, 1.0])
    reference = np.array([0.0, 1.0, 0.0]) if abs(axis[1]) < 0.9 else np.array([1.0, 0.0, 0.0])
    basis_1 = np.cross(axis, reference)
    basis_1 /= np.linalg.norm(basis_1)
    basis_2 = np.cross(axis, basis_1)
    directions = null_directions(direction_samples)
    values: list[tuple[float, float, np.ndarray]] = []
    for mu in np.linspace(-1.0, 1.0, polar_samples):
        transverse = math.sqrt(max(0.0, 1.0 - float(mu * mu)))
        for azimuth_index in range(azimuth_samples):
            azimuth = 2.0 * math.pi * azimuth_index / azimuth_samples
            radial = math.cos(azimuth) * basis_1 + math.sin(azimuth) * basis_2
            point = radius * (transverse * radial + float(mu) * axis)
            for direction in directions:
                contraction = adm_null_contraction(
                    point, shift_vector, direction, acceleration
                )
                values.append((contraction, float(mu), direction))
    minimum = min(values, key=lambda row: row[0])
    maximum = max(values, key=lambda row: row[0])
    return {
        "sample_count": len(values),
        "minimum_G_ab_k_a_k_b_dimensionless": minimum[0],
        "minimum_location_cos_polar_angle_to_shift_axis": minimum[1],
        "minimum_null_direction_in_local_Eulerian_frame": minimum[2].tolist(),
        "maximum_G_ab_k_a_k_b_dimensionless": maximum[0],
        "maximum_location_cos_polar_angle_to_shift_axis": maximum[1],
        "maximum_null_direction_in_local_Eulerian_frame": maximum[2].tolist(),
    }


def metric(position: Sequence[float], speed_c: float) -> np.ndarray:
    """Stationary comoving chart: beta=V(F-1) z-hat; lapse=1, gamma_ij=delta."""
    radius = math.sqrt(sum(component * component for component in position))
    beta = np.array([0.0, 0.0, speed_c * (profile(radius) - 1.0)])
    result = np.eye(4)
    result[0, 0] = -1.0 + float(beta @ beta)
    result[0, 1:] = -beta
    result[1:, 0] = -beta
    return result


def christoffel(position: Sequence[float], speed_c: float, step: float) -> np.ndarray:
    g = metric(position, speed_c)
    # ADM form gives this inverse exactly and avoids inverting a poorly
    # conditioned matrix when the coordinate shift is large.
    beta = -g[0, 1:]
    inverse = np.eye(4)
    inverse[0, 0] = -1.0
    inverse[0, 1:] = -beta
    inverse[1:, 0] = -beta
    inverse[1:, 1:] -= np.outer(beta, beta)
    dg = np.zeros((4, 4, 4))
    for axis in range(3):
        offset = np.zeros(3)
        offset[axis] = step
        dg[axis + 1] = (
            metric(np.asarray(position) + offset, speed_c)
            - metric(np.asarray(position) - offset, speed_c)
        ) / (2.0 * step)
    gamma = np.zeros((4, 4, 4))
    for a in range(4):
        for b in range(4):
            for c in range(4):
                gamma[a, b, c] = 0.5 * sum(
                    inverse[a, d] * (dg[b, d, c] + dg[c, d, b] - dg[d, b, c])
                    for d in range(4)
                )
    return gamma


def ricci(position: Sequence[float], speed_c: float, step: float) -> np.ndarray:
    gamma = christoffel(position, speed_c, step)
    derivative = np.zeros((4, 4, 4, 4))
    for axis in range(3):
        offset = np.zeros(3)
        offset[axis] = step
        derivative[axis + 1] = (
            christoffel(np.asarray(position) + offset, speed_c, step)
            - christoffel(np.asarray(position) - offset, speed_c, step)
        ) / (2.0 * step)
    result = np.zeros((4, 4))
    for a in range(4):
        for b in range(4):
            for c in range(4):
                result[a, b] += derivative[c, c, a, b] - derivative[b, c, a, c]
                for d in range(4):
                    result[a, b] += (
                        gamma[c, a, b] * gamma[d, c, d]
                        - gamma[d, a, c] * gamma[c, b, d]
                    )
    return result


def time_dependent_metric(position: np.ndarray, time_over_support: float,
                          shift: np.ndarray, acceleration: np.ndarray) -> np.ndarray:
    """Full four-metric for beta(t,x)=(V+A*t)(F-1), with N=1 and flat h."""
    radius = float(np.linalg.norm(position))
    beta = (shift + acceleration * time_over_support) * (profile(radius) - 1.0)
    result = np.eye(4)
    result[0, 0] = -1.0 + float(beta @ beta)
    result[0, 1:] = -beta
    result[1:, 0] = -beta
    return result


def time_dependent_christoffel(position: np.ndarray, time_over_support: float,
                               shift: np.ndarray, acceleration: np.ndarray,
                               step: float) -> np.ndarray:
    metric_value = time_dependent_metric(position, time_over_support, shift, acceleration)
    beta = -metric_value[0, 1:]
    inverse = np.eye(4)
    inverse[0, 0] = -1.0
    inverse[0, 1:] = -beta
    inverse[1:, 0] = -beta
    inverse[1:, 1:] -= np.outer(beta, beta)
    derivative = np.zeros((4, 4, 4))
    for coordinate in range(4):
        plus_position, minus_position = position.copy(), position.copy()
        plus_time = minus_time = time_over_support
        if coordinate == 0:
            plus_time += step
            minus_time -= step
        else:
            plus_position[coordinate - 1] += step
            minus_position[coordinate - 1] -= step
        derivative[coordinate] = (
            time_dependent_metric(plus_position, plus_time, shift, acceleration)
            - time_dependent_metric(minus_position, minus_time, shift, acceleration)
        ) / (2.0 * step)
    gamma = np.zeros((4, 4, 4))
    for a in range(4):
        for b in range(4):
            for c in range(4):
                gamma[a, b, c] = 0.5 * sum(
                    inverse[a, d] * (
                        derivative[b, d, c] + derivative[c, d, b] - derivative[d, b, c]
                    )
                    for d in range(4)
                )
    return gamma


def time_dependent_einstein(position: np.ndarray, time_over_support: float,
                            shift: np.ndarray, acceleration: np.ndarray,
                            step: float) -> tuple[np.ndarray, np.ndarray]:
    gamma = time_dependent_christoffel(
        position, time_over_support, shift, acceleration, step
    )
    derivative = np.zeros((4, 4, 4, 4))
    for coordinate in range(4):
        plus_position, minus_position = position.copy(), position.copy()
        plus_time = minus_time = time_over_support
        if coordinate == 0:
            plus_time += step
            minus_time -= step
        else:
            plus_position[coordinate - 1] += step
            minus_position[coordinate - 1] -= step
        derivative[coordinate] = (
            time_dependent_christoffel(
                plus_position, plus_time, shift, acceleration, step
            )
            - time_dependent_christoffel(
                minus_position, minus_time, shift, acceleration, step
            )
        ) / (2.0 * step)
    ricci_value = np.zeros((4, 4))
    for a in range(4):
        for b in range(4):
            for c in range(4):
                ricci_value[a, b] += derivative[c, c, a, b] - derivative[b, c, a, c]
                for d in range(4):
                    ricci_value[a, b] += (
                        gamma[c, a, b] * gamma[d, c, d]
                        - gamma[d, a, c] * gamma[c, b, d]
                    )
    metric_value = time_dependent_metric(position, time_over_support, shift, acceleration)
    beta = -metric_value[0, 1:]
    inverse = np.eye(4)
    inverse[0, 0] = -1.0
    inverse[0, 1:] = -beta
    inverse[1:, 0] = -beta
    inverse[1:, 1:] -= np.outer(beta, beta)
    scalar = float(np.einsum("ab,ab", inverse, ricci_value))
    return ricci_value - 0.5 * metric_value * scalar, ricci_value


def accelerated_adm_crosscheck() -> dict[str, object]:
    """Compare analytic ADM contractions with a full dynamic four-metric FD."""
    shift = np.array([0.035, -0.02, 0.08])
    acceleration = np.array([0.012, 0.007, -0.009])
    radius = math.sqrt(2.0 / 3.0)
    normal = np.array([0.3, -0.4, math.sqrt(0.75)])
    position = radius * normal
    directions = [
        np.array([1.0, 0.0, 0.0]),
        np.array([0.0, 1.0, 0.0]),
        np.array([0.0, 0.0, 1.0]),
        np.array([1.0, 2.0, -1.0]) / math.sqrt(6.0),
    ]
    analytic = np.array([
        adm_null_contraction(position, shift, direction, acceleration)
        for direction in directions
    ])
    refinements = []
    for step in (0.004, 0.002, 0.001):
        einstein, ricci_value = time_dependent_einstein(
            position, 0.0, shift, acceleration, step
        )
        beta = shift * (profile(radius) - 1.0)
        coordinate_nulls = [np.r_[1.0, beta + direction] for direction in directions]
        finite_difference = np.array([
            float(vector @ einstein @ vector) for vector in coordinate_nulls
        ])
        differences = np.abs(finite_difference - analytic)
        refinements.append({
            "step_over_support": step,
            "maximum_absolute_difference": float(np.max(differences)),
            "maximum_relative_difference_to_sampled_full_metric": float(
                np.max(differences / np.maximum(np.abs(finite_difference), 1e-14))
            ),
            "finite_difference_null_contractions": finite_difference.tolist(),
            "analytic_ADM_null_contractions": analytic.tolist(),
            "ricci_symmetry_max_residual": float(np.max(np.abs(ricci_value - ricci_value.T))),
        })
    return {
        "scope": "Independent finite-difference Ricci/Einstein calculation from the time-dependent four-metric at low shift and nonzero, nonparallel acceleration.",
        "shift_over_c": shift.tolist(),
        "acceleration_R_a_over_c2": acceleration.tolist(),
        "position_over_support": position.tolist(),
        "null_direction_count": len(directions),
        "refinements": refinements,
        "interpretation": "Agreement under step refinement validates the ADM partial_t K_ij sign and projection for this local dynamic metric; it does not validate the high-shift calculation by finite differences or the globally joined two-bubble route.",
    }


def null_directions(count: int) -> list[np.ndarray]:
    golden = math.pi * (3.0 - math.sqrt(5.0))
    output = []
    for index in range(count):
        z = 1.0 - 2.0 * (index + 0.5) / count
        radial = math.sqrt(1.0 - z * z)
        angle = golden * index
        output.append(np.array([radial * math.cos(angle), radial * math.sin(angle), z]))
    return output


def smooth_step_derivative(value: float) -> float:
    if not 0.0 < value < 1.0:
        return 0.0
    return 140.0 * value**3 * (1.0 - value)**3


def calibrated_return_state(fraction: float) -> tuple[dict[str, object], np.ndarray,
                                                       np.ndarray, float, dict[str, object]]:
    """Return shift and acceleration for the calibrated return-bubble profile.

    Acceleration components are scaled as R*a/c^2, so the ADM scan returns
    Einstein-tensor contractions in units of R^-2.
    """
    if not 0.0 <= fraction <= 1.0:
        raise ValueError("profile fraction must lie in [0, 1]")
    target = estimate_target()
    alpha, omega, frame_speed = 1_490_571_572.2733812, 0.999, 0.9
    sidestep_years, sidestep_factor, support_radius_km = 1.901285268841737e-6, 2.01, 1.0
    encounter = calculate_encounter(
        target_time_years=float(target["target_time_in_departure_frame_years"]),
        target_z_lightyears=float(target["target_distance_lightyears"]),
        frame_speed=frame_speed, alpha=alpha, omega=omega,
        support_radius_km=support_radius_km,
        sidestep_duration_years=sidestep_years,
        sidestep_factor=sidestep_factor,
        support_fade_margin_factor=100.0,
    )
    duration_years = float(encounter["return_initial_unit_lapse_duration_years"])
    duration_s = duration_years * SECONDS_PER_YEAR
    elapsed_years = fraction * duration_years
    elapsed_s = fraction * duration_s
    half = duration_years / 2.0
    k1 = (alpha + 2.0) * frame_speed / duration_years
    k2 = alpha * frame_speed / duration_years
    amplitude_m = support_radius_km * sidestep_factor * 1000.0
    sidestep_duration_s = sidestep_years * SECONDS_PER_YEAR
    sidestep_fraction = elapsed_s / sidestep_duration_s
    x_rate_m_s = (-(amplitude_m / sidestep_duration_s
                    * 140.0 * sidestep_fraction**3 * (1.0 - sidestep_fraction)**3)
                  if 0.0 < sidestep_fraction < 1.0 else 0.0)
    z_rate_c = (
        -k1 * half * smooth_step(elapsed_years / half)
        + k2 * half * smooth_step((elapsed_years - half) / half)
    )
    x_acceleration_m_s2 = (
        -amplitude_m / sidestep_duration_s**2
        * 420.0 * sidestep_fraction**2 * (1.0 - sidestep_fraction)**2
        * (1.0 - 2.0 * sidestep_fraction)
        if 0.0 < sidestep_fraction < 1.0 else 0.0
    )
    z_acceleration_c_per_year = (
        -k1 * smooth_step_derivative(elapsed_years / half)
        + k2 * smooth_step_derivative((elapsed_years - half) / half)
    )
    shift = np.array([x_rate_m_s / C, 0.0, z_rate_c])
    acceleration = (support_radius_km * 1000.0 / C) * np.array([
        x_acceleration_m_s2 / C,
        0.0,
        z_acceleration_c_per_year / SECONDS_PER_YEAR,
    ])
    context: dict[str, object] = {
        "case": "return-bubble unit-lapse profile sample in the 300-second calibrated scenario",
        "profile_fraction": fraction,
        "transverse_sidestep_fraction": sidestep_fraction,
        "return_unit_lapse_duration_years": duration_years,
        "transverse_sidestep_duration_years": sidestep_years,
        "return_shift_vector_over_c_native_frame": shift.tolist(),
        "return_acceleration_vector_R_a_over_c2": acceleration.tolist(),
        "peak_shift_parameter_over_c": float(np.linalg.norm(shift)),
        "center_acceleration_vanishes_at_sample": math.hypot(
            x_acceleration_m_s2,
            z_acceleration_c_per_year * C / SECONDS_PER_YEAR,
        ) < 1e-12,
        "longitudinal_acceleration_vanishes_at_sample": abs(z_acceleration_c_per_year) < 1e-12,
        "transverse_acceleration_m_s2": x_acceleration_m_s2,
        "support_radius_km": support_radius_km,
        "sidestep_duration_years": sidestep_years,
        "sidestep_amplitude_km": support_radius_km * sidestep_factor,
        "frame_speed_U": frame_speed,
        "alpha": alpha,
        "omega": omega,
        "support_fade_margin_factor": 100.0,
        "target_description": "6 BCE Earth-center placeholder; the source trajectory is a modeled collision",
        "second_bubble_and_lapse_transition_included": False,
    }
    return encounter, shift, acceleration, support_radius_km * 1000.0, context


def contraction_scan(speed_c: float, radius: float, polar_samples: int,
                     direction_samples: int, step: float) -> dict[str, object]:
    directions = null_directions(direction_samples)
    values: list[tuple[float, float, float, np.ndarray]] = []
    mus = np.linspace(-1.0, 1.0, polar_samples)
    for mu in mus:
        transverse = math.sqrt(max(0.0, 1.0 - float(mu * mu)))
        point = np.array([radius * transverse, 0.0, radius * mu])
        tensor = ricci(point, speed_c, step)
        beta = np.array([0.0, 0.0, speed_c * (profile(radius) - 1.0)])
        for direction in directions:
            # n^a=(1,beta) is the unit Eulerian normal; adding a unit spatial
            # vector gives a future-directed null vector in the ADM tetrad.
            k = np.r_[1.0, beta + direction]
            values.append((float(k @ tensor @ k), radius, mu, direction))
    minimum = min(values, key=lambda item: item[0])
    maximum = max(values, key=lambda item: item[0])
    return {
        "sample_count": len(values),
        "minimum_R_ab_k_a_k_b_dimensionless": minimum[0],
        "minimum_location_radius_over_support": radius,
        "minimum_location_cos_polar_angle_to_shift_axis": minimum[2],
        "minimum_null_direction_in_local_Eulerian_frame": minimum[3].tolist(),
        "maximum_R_ab_k_a_k_b_dimensionless": maximum[0],
        "maximum_location_cos_polar_angle_to_shift_axis": maximum[2],
        "maximum_null_direction_in_local_Eulerian_frame": maximum[3].tolist(),
    }


def calculate(shift_parameter_c: float, support_radius_m: float, polar_samples: int,
              direction_samples: int, step: float,
              context: dict[str, object] | None = None,
              shift_vector_c: np.ndarray | None = None,
              acceleration_per_support: np.ndarray | None = None,
              azimuth_samples: int = 1) -> dict[str, object]:
    if shift_parameter_c <= 0.0 or support_radius_m <= 0.0:
        raise ValueError("shift parameter and support radius must be positive")
    if polar_samples < 3 or direction_samples < 12:
        raise ValueError("use at least 3 position angles and 12 null directions")
    radius = math.sqrt(2.0 / 3.0)
    analytic_scan = adm_contraction_scan(
        shift_vector_c if shift_vector_c is not None else shift_parameter_c,
        radius, polar_samples, direction_samples,
        acceleration_per_support, azimuth_samples,
    )
    curvature_to_energy_density = C**4 / (8.0 * math.pi * G * support_radius_m**2)
    minimum = analytic_scan["minimum_G_ab_k_a_k_b_dimensionless"]
    maximum = analytic_scan["maximum_G_ab_k_a_k_b_dimensionless"]
    finite_difference_check = None
    if shift_parameter_c <= 1.0:
        direct_scan = contraction_scan(
            shift_parameter_c, radius, polar_samples, direction_samples, step
        )
        finite_difference_check = {
            "scope": "independent full-metric centered finite-difference cross-check at low shift parameter",
            "step_over_support": step,
            "finite_difference_minimum_R_ab_k_a_k_b": direct_scan[
                "minimum_R_ab_k_a_k_b_dimensionless"
            ],
            "ADM_minimum_G_ab_k_a_k_b": minimum,
            "minimum_absolute_difference": abs(
                direct_scan["minimum_R_ab_k_a_k_b_dimensionless"] - minimum
            ),
            "finite_difference_maximum_R_ab_k_a_k_b": direct_scan[
                "maximum_R_ab_k_a_k_b_dimensionless"
            ],
            "ADM_maximum_G_ab_k_a_k_b": maximum,
            "maximum_absolute_difference": abs(
                direct_scan["maximum_R_ab_k_a_k_b_dimensionless"] - maximum
            ),
        }
    return {
        "title": "Analytic ADM null-energy audit for a compact-profile bubble",
        "scope": "Single unit-lapse, flat-slice compact-profile patch. The ADM calculation includes the time derivative of extrinsic curvature when a center acceleration is supplied. It is not the full joined two-bubble source.",
        "metric": "ds^2=-dt^2+delta_ij(dx^i-beta^i dt)(dx^j-beta^j dt), beta=V(t)(F(r/R)-1) in the isolated comoving chart",
        "coordinate_relation_to_source_ansatz": "The source's isolated inertial-chart profile is beta_lab=V(t)F(|x-r(t)|/R) in ds^2=-dt^2+delta_ij(dx^i-beta_lab^i dt)(dx^j-beta_lab^j dt). The time-dependent translation y=x-r(t) gives beta_com=V(t)(F(|y|/R)-1), used here. It does not define how the outgoing and returning bubbles are joined.",
        "profile": "F(s)=exp(1-1/(1-s^2)) for 0<=s<1 and zero for s>=1",
        "units_and_normalization": "c=1 in coordinates; R_ab k^a k^b is reported in units R_support^-2 for k=n_Eulerian+s, |s|=1. For null k, G_ab k^a k^b=R_ab k^a k^b.",
        "parameters": {
            "shift_parameter_over_c": shift_parameter_c,
            "support_radius_m": support_radius_m,
            "sampled_radius_over_support": radius,
            "position_polar_samples": polar_samples,
            "position_azimuth_samples": azimuth_samples,
            "null_directions_per_position": direction_samples,
            "finite_difference_crosscheck_step_over_support": step,
            "shift_vector_over_c_native_frame": (shift_vector_c.tolist() if shift_vector_c is not None else [0.0, 0.0, shift_parameter_c]),
            "acceleration_vector_R_a_over_c2": (acceleration_per_support.tolist() if acceleration_per_support is not None else [0.0, 0.0, 0.0]),
        },
        "candidate_context": context,
        "analytic_ADM_scan": analytic_scan,
        "low_shift_full_metric_crosscheck": finite_difference_check,
        "accelerated_ADM_full_metric_crosscheck": accelerated_adm_crosscheck(),
        "sampled_null_contraction_signs": {
            "minimum_T_ab_k_a_k_b_J_m3_at_support_radius": minimum * curvature_to_energy_density,
            "maximum_T_ab_k_a_k_b_J_m3_at_support_radius": maximum * curvature_to_energy_density,
            "minimum_is_negative": minimum < 0.0,
            "maximum_is_positive": maximum > 0.0,
            "interpretation": "Analytic ADM projections of the stated isolated patch require a negative null contraction for at least one sampled direction and give a positive contraction for another. This is a finite directional/position scan, not a proof over the continuum or the combined two-bubble source.",
        },
        "method": "Analytic spatial derivatives of the compact profile form the dimensionless Einstein projections G_nn, G_ni, and G_ij from the ADM constraints and evolution equation; the optional R*a/c^2 input supplies partial_t K_ij. Evaluate G_nn+2G_ni s^i+G_ij s^i s^j for a unit Eulerian spatial direction s, then convert to T_ab with c^4/(8 pi G). Centered finite differences of the full four-metric independently check both a low-shift static case and a moderate-shift accelerated case.",
        "causal_structure": {
            "inverse_metric_time_component_g^{tt}": -1.0,
            "global_time_function_in_model_domain": True,
            "closed_causal_curves_in_this_metric": False,
            "interpretation": "The gradient of t is timelike everywhere, so t is a global time function. This NEC-violating steady bubble is not a time machine.",
        },
        "limitations": [
            "The isolated-patch metric keeps unit lapse and a flat spatial slice for arbitrary prescribed center motion; the Astrarium route's joined metric, lapse transitions, second bubble, and global chronology are not solved.",
            "The scan samples positions at one radial shell and a finite set of polar angles and null directions; it does not establish the NEC sign everywhere.",
            "The scan samples a single time slice; an optional time sweep follows the isolated return bubble but does not join it to the outgoing bubble or lapse transitions.",
            "Einstein-required T_ab is not a matter theory. Negative NEC does not establish a realizable source, chronology violation, formation, or control.",
        ],
    }


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--shift-parameter-c", "--speed-c", dest="shift_parameter_c", type=float, default=0.1,
                        help="Magnitude of the bubble's coordinate-shift parameter in units of c; this is not a material speed bound.")
    parser.add_argument("--support-radius-m", type=float, default=1_000.0)
    parser.add_argument("--position-polar-samples", type=int, default=9)
    parser.add_argument("--position-azimuth-samples", type=int, default=12)
    parser.add_argument("--null-direction-samples", type=int, default=48)
    parser.add_argument("--step-over-support", type=float, default=0.001)
    parser.add_argument("--calibrated-return-peak", action="store_true",
                        help="derive shift and acceleration from the calibrated return-profile midpoint")
    parser.add_argument("--calibrated-return-sweep", action="store_true",
                        help="scan the isolated return bubble across its full calibrated unit-lapse segment")
    parser.add_argument("--sweep-samples", type=int, default=21)
    parser.add_argument("--output")
    args = parser.parse_args()
    context = None
    shift_parameter_c = args.shift_parameter_c
    support_radius_m = args.support_radius_m
    shift_vector = None
    acceleration = None
    if args.calibrated_return_peak or args.calibrated_return_sweep:
        if args.calibrated_return_peak and args.calibrated_return_sweep:
            parser.error("choose either --calibrated-return-peak or --calibrated-return-sweep")
        if args.calibrated_return_sweep:
            if args.sweep_samples < 3:
                parser.error("--sweep-samples must be at least 3")
            fractions = np.linspace(0.0, 1.0, args.sweep_samples)
            rows = []
            _, _, _, support_radius_m, candidate_context = calibrated_return_state(0.5)
            factor = C**4 / (8.0 * math.pi * G * support_radius_m**2)
            for fraction in fractions:
                _, shift_vector, acceleration, _, sample_context = calibrated_return_state(float(fraction))
                speed = float(np.linalg.norm(shift_vector))
                scan = adm_contraction_scan(
                    shift_vector, math.sqrt(2.0 / 3.0), args.position_polar_samples,
                    args.null_direction_samples, acceleration,
                    args.position_azimuth_samples,
                )
                steady_scan = adm_contraction_scan(
                    shift_vector, math.sqrt(2.0 / 3.0), args.position_polar_samples,
                    args.null_direction_samples, None,
                    args.position_azimuth_samples,
                )
                static_scale = max(
                    abs(steady_scan["minimum_G_ab_k_a_k_b_dimensionless"]),
                    abs(steady_scan["maximum_G_ab_k_a_k_b_dimensionless"]),
                    1e-300,
                )
                acceleration_fraction = max(
                    abs(scan["minimum_G_ab_k_a_k_b_dimensionless"]
                        - steady_scan["minimum_G_ab_k_a_k_b_dimensionless"]),
                    abs(scan["maximum_G_ab_k_a_k_b_dimensionless"]
                        - steady_scan["maximum_G_ab_k_a_k_b_dimensionless"]),
                ) / static_scale
                rows.append({
                    "profile_fraction": float(fraction),
                    "shift_vector_over_c": shift_vector.tolist(),
                    "acceleration_vector_R_a_over_c2": acceleration.tolist(),
                    "minimum_G_ab_k_a_k_b_over_R2": scan["minimum_G_ab_k_a_k_b_dimensionless"],
                    "maximum_G_ab_k_a_k_b_over_R2": scan["maximum_G_ab_k_a_k_b_dimensionless"],
                    "minimum_T_ab_k_a_k_b_J_m3_at_support_radius": scan["minimum_G_ab_k_a_k_b_dimensionless"] * factor,
                    "maximum_T_ab_k_a_k_b_J_m3_at_support_radius": scan["maximum_G_ab_k_a_k_b_dimensionless"] * factor,
                    "acceleration_term_change_fraction_of_steady_snapshot_extremum": acceleration_fraction,
                })
            report = {
                "title": "Time-sampled ADM null-energy audit for the calibrated return bubble",
                "scope": "A finite time/position/direction scan of the isolated unit-lapse, flat-slice return bubble. It includes the center-acceleration term in the ADM evolution equation. The other bubble, lapse transition, global join, and matter source are not defined by this candidate metric and are excluded.",
                "coordinate_relation_to_source_ansatz": "The source's isolated inertial-chart profile beta_lab=V(t)F(|x-r(t)|/R) transforms under y=x-r(t) to beta_com=V(t)(F(|y|/R)-1). This applies to each isolated patch only; no global two-bubble join is defined.",
                "spatial_shell_radius_over_support": math.sqrt(2.0 / 3.0),
                "position_polar_samples": args.position_polar_samples,
                "position_azimuth_samples": args.position_azimuth_samples,
                "null_directions_per_position": args.null_direction_samples,
                "candidate_context": candidate_context,
                "time_samples": rows,
                "accelerated_ADM_full_metric_crosscheck": accelerated_adm_crosscheck(),
                "minimum_sampled_null_contraction_is_negative": min(row["minimum_G_ab_k_a_k_b_over_R2"] for row in rows) < 0,
                "maximum_sampled_null_contraction_is_positive": max(row["maximum_G_ab_k_a_k_b_over_R2"] for row in rows) > 0,
                "maximum_acceleration_term_change_fraction": max(row["acceleration_term_change_fraction_of_steady_snapshot_extremum"] for row in rows),
                "caution": "This time sweep is not the joined two-bubble CTG metric. Its lapse is unity everywhere, so t remains a global time function and no closed causal curve exists in this isolated patch.",
            }
        else:
            _, shift_vector, acceleration, support_radius_m, context = calibrated_return_state(0.5)
            shift_parameter_c = float(np.linalg.norm(shift_vector))
            support_radius_m = float(support_radius_m)
            context["why_instantaneous_ADM_data_apply"] = "The ADM evolution includes the center-acceleration contribution. Longitudinal acceleration vanishes at its profile midpoint; the independent transverse sidestep is at approximately 77 percent of its 60-second ramp and its nonzero acceleration is included."
            report = calculate(
                shift_parameter_c, support_radius_m,
                args.position_polar_samples, args.null_direction_samples,
                args.step_over_support, context, shift_vector, acceleration,
                args.position_azimuth_samples,
            )
    else:
        report = calculate(shift_parameter_c, support_radius_m,
                           args.position_polar_samples, args.null_direction_samples,
                           args.step_over_support, context)
    rendered = json.dumps(report, indent=2) + "\n"
    if args.output:
        with open(args.output, "w", encoding="utf-8") as handle:
            handle.write(rendered)
    print(rendered, end="")


if __name__ == "__main__":
    main()
