#!/usr/bin/env python3
"""Compute the local Eulerian energy density required by a unit-lapse sidestep.

This is the 3+1 ADM Hamiltonian-constraint density for one isolated,
compact-support bubble on a flat spatial slice. It evaluates the source-paper
general path ansatz during the initial unit-lapse sidestep windows. It is not
the complete two-bubble Einstein tensor, an ADM mass, a matter model, or a
physical drive-energy budget.
"""
from __future__ import annotations

import argparse
import json
import math

from estimate_earth_target_state_3d import estimate
from solve_two_bubble_encounter import calculate_encounter, smooth_step

C = 299_792_458.0
G = 6.67430e-11
SECONDS_PER_YEAR = 365.25 * 86400.0


def compact_profile_derivative(s: float) -> float:
    if not 0.0 < s < 1.0:
        return 0.0
    f = math.exp(1.0 - 1.0/(1.0-s*s))
    return -2.0*s*f/(1.0-s*s)**2


def simpson(values: list[float], step: float) -> float:
    n = len(values)-1
    if n % 2:
        raise ValueError("Simpson integration requires an even interval count")
    return step/3.0*(values[0]+values[-1]
        +4.0*sum(values[1:-1:2])+2.0*sum(values[2:-1:2]))


def profile_integrals(samples: int = 20_000) -> tuple[float, float]:
    """Return I=integral s^2(F')^2 ds and max (F')^2 on [0,1]."""
    if samples < 100 or samples % 2:
        raise ValueError("samples must be an even number of at least 100")
    step = 1.0/samples
    derivs = [compact_profile_derivative(i*step) for i in range(samples+1)]
    integral = simpson([((i*step)**2)*derivs[i]**2
                        for i in range(samples+1)], step)
    # F'(s)^2 has one interior maximum; refine it rather than reporting a
    # grid-dependent peak density.
    left, right = 0.05, 0.95
    ratio = (math.sqrt(5.0)-1.0)/2.0
    x1, x2 = right-ratio*(right-left), left+ratio*(right-left)
    objective = lambda x: compact_profile_derivative(x)**2
    f1, f2 = objective(x1), objective(x2)
    for _ in range(100):
        if f1 < f2:
            left, x1, f1 = x1, x2, f2
            x2 = left+ratio*(right-left)
            f2 = objective(x2)
        else:
            right, x2, f2 = x2, x1, f1
            x1 = right-ratio*(right-left)
            f1 = objective(x1)
    return integral, max(f1, f2)


def calculate(
    *,
    frame_speed: float = 0.75,
    alpha: float = 10.0,
    omega: float = 0.95,
    sidestep_duration_years: float = 0.8,
    sidestep_amplitude_km: float = 2.01,
    support_radius_km: float = 1.0,
    fade_factor: float = 100.0,
    samples: int = 20_000,
) -> dict[str, object]:
    target = estimate()
    encounter = calculate_encounter(
        target_time_years=float(target["target_time_in_departure_frame_years"]),
        target_z_lightyears=float(target["target_distance_lightyears"]),
        frame_speed=frame_speed,
        alpha=alpha,
        omega=omega,
        support_radius_km=support_radius_km,
        sidestep_duration_years=sidestep_duration_years,
        sidestep_factor=sidestep_amplitude_km/support_radius_km,
        support_fade_margin_factor=fade_factor,
    )
    out_window = float(encounter["outgoing_initial_unit_lapse_duration_years"])
    return_window = float(encounter["return_initial_unit_lapse_duration_years"])
    if sidestep_duration_years > min(out_window, return_window):
        raise ValueError("sidestep does not fit inside both unit-lapse windows")

    radius_m = support_radius_km*1000.0
    amplitude_m = sidestep_amplitude_km*1000.0
    duration_s = sidestep_duration_years*SECONDS_PER_YEAR
    shape_integral, max_shape_slope_squared = profile_integrals(samples)
    energy_coefficient = C**4*radius_m*shape_integral/(12.0*G)
    density_coefficient = C**4*max_shape_slope_squared/(32.0*math.pi*G*radius_m**2)

    # On the isolated initial unit-lapse bubble, beta^i = rdot^i F(s).
    # The transverse component is prescribed by the C3 smoothstep; the
    # longitudinal component is the source paper's compact-profile path.
    T2 = float(encounter["T2_first_leg_years"])
    t1 = omega*T2
    half_out = 0.5*t1
    k1 = (alpha+2.0)*frame_speed/t1
    k2 = alpha*frame_speed/t1
    return_first = float(encounter["return_initial_unit_lapse_duration_years"])
    half_return = 0.5*return_first
    hk1 = (alpha+2.0)*frame_speed/return_first
    hk2 = alpha*frame_speed/return_first

    def ramp_audit(direction: str) -> dict[str, float | str | int]:
        speeds: list[float] = []
        energy_values: list[float] = []
        density_values: list[float] = []
        count = 2001
        for index in range(count):
            q = index/(count-1)
            if direction == "outbound":
                t = q*sidestep_duration_years
                x_rate = amplitude_m/duration_s*140.0*q**3*(1.0-q)**3
                z_rate = (k1*half_out*smooth_step(t/half_out)
                          -k2*half_out*smooth_step((t-half_out)/half_out))
            else:
                elapsed = q*sidestep_duration_years
                x_rate = -amplitude_m/duration_s*140.0*q**3*(1.0-q)**3
                z_rate = (-hk1*half_return*smooth_step(elapsed/half_return)
                          +hk2*half_return*smooth_step((elapsed-half_return)/half_return))
            speed_fraction_c = math.hypot(x_rate/C, z_rate)
            speeds.append(speed_fraction_c)
            energy_values.append(-energy_coefficient*speed_fraction_c**2)
            density_values.append(-density_coefficient*speed_fraction_c**2)
        peak = max(range(count), key=lambda i: speeds[i])
        return {
            "direction": direction,
            "time_samples": count,
            "peak_shift_magnitude_fraction_c": speeds[peak],
            "peak_eulerian_density_J_m3": density_values[peak],
            "integrated_eulerian_energy_J": energy_values[peak],
            "eulerian_density_sign": "nonpositive for the selected Eulerian observers; negative away from the shift axis inside the compact support",
            "null_energy_condition_status": "not evaluated; Eulerian density alone does not determine T_munu k^mu k^nu for null k",
            "peak_location_dimensionless_radius": math.sqrt(2.0/3.0),
            "outbound_or_return_unit_lapse_window_years": out_window if direction == "outbound" else return_window,
            "ramp_fits_unit_lapse_window": sidestep_duration_years <= (out_window if direction == "outbound" else return_window),
        }

    return {
        "model": "isolated 3+1 unit-lapse compact-support shift along the candidate transverse path",
        "metric": "ds^2=-(c dt)^2+delta_ij(dx^i-beta^i c dt)(dx^j-beta^j c dt), beta^i=(rdot^i/c) F(|x-r|/R)",
        "source_equation": "rho_E=c^4/(16 pi G)[(partial_i beta_i)^2-partial_(i beta_j) partial_(i beta_j)] at N=1 and flat spatial metric; here beta_i=(rdot_i/c)F(r/R)",
        "profile": "F(s)=exp(1-1/(1-s^2)) for 0<=s<1; zero for s>=1",
        "parameters": {
            "frame_speed_U": frame_speed,
            "alpha": alpha,
            "omega": omega,
            "support_radius_km": support_radius_km,
            "sidestep_amplitude_km": sidestep_amplitude_km,
            "sidestep_duration_years": sidestep_duration_years,
            "shape_integral_int_s2_Fprime2_ds": shape_integral,
            "max_dimensionless_Fprime_squared": max_shape_slope_squared,
        },
        "outbound": ramp_audit("outbound"),
        "return": ramp_audit("return"),
        "limitations": [
            "This uses the ADM Hamiltonian constraint for the isolated compact-support shift in its N=1 initial segment; it excludes the lapse transition and the other bubble.",
            "It computes the Eulerian energy density required by the chosen metric, not a physical matter/field source or the complete stress-energy tensor.",
            "It does not include the full coupled two-bubble shift, finite-hull stresses, backreaction, or an energy-conserving control system.",
            "The integrated slice density is not an ADM mass and is not a total drive-energy budget.",
        ],
        "source": "Shoshany and Snodgrass (2024), Eq. 3.33 for Eulerian density; Sec. 2.2 for the arbitrary center-path ansatz",
    }


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--frame-speed", type=float, default=0.75)
    parser.add_argument("--alpha", type=float, default=10.0)
    parser.add_argument("--omega", type=float, default=0.95)
    parser.add_argument("--sidestep-duration-years", type=float, default=0.8)
    parser.add_argument("--sidestep-amplitude-km", type=float, default=2.01)
    parser.add_argument("--support-radius-km", type=float, default=1.0)
    parser.add_argument("--fade-factor", type=float, default=100.0)
    parser.add_argument("--samples", type=int, default=20_000)
    args = parser.parse_args()
    print(json.dumps(calculate(
        frame_speed=args.frame_speed,
        alpha=args.alpha,
        omega=args.omega,
        sidestep_duration_years=args.sidestep_duration_years,
        sidestep_amplitude_km=args.sidestep_amplitude_km,
        support_radius_km=args.support_radius_km,
        fade_factor=args.fade_factor,
        samples=args.samples,
    ), indent=2))
