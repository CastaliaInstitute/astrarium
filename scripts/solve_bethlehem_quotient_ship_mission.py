#!/usr/bin/env python3
"""Build a conditional open timelike segment and optional deck-loop audit.

The script uses the current Bethlehem endpoint artifact, then chooses a
time/space quotient translation so a C2 quintic ship worldline reaches a
point 10 km above the same-site witness proxy in a 300 s covering-chart leg.
The quotient is an imposed global spacetime topology, not a dark-matter source
solution or an engineering design. The endpoint source time is offset from
the witness by the ordinary 10 km light-travel time.
"""

from __future__ import annotations

import argparse
import csv
import json
import math
from pathlib import Path
from typing import Sequence

C_KM_S = 299_792.458
JULIAN_YEAR_S = 365.25 * 86_400.0
KM_PER_LY = C_KM_S * JULIAN_YEAR_S


def add(a: Sequence[float], b: Sequence[float]) -> list[float]:
    return [x + y for x, y in zip(a, b)]


def sub(a: Sequence[float], b: Sequence[float]) -> list[float]:
    return [x - y for x, y in zip(a, b)]


def scale(a: Sequence[float], factor: float) -> list[float]:
    return [x * factor for x in a]


def dot(a: Sequence[float], b: Sequence[float]) -> float:
    return sum(x * y for x, y in zip(a, b))


def cross(a: Sequence[float], b: Sequence[float]) -> list[float]:
    return [a[1] * b[2] - a[2] * b[1],
            a[2] * b[0] - a[0] * b[2],
            a[0] * b[1] - a[1] * b[0]]


def norm(a: Sequence[float]) -> float:
    return math.sqrt(dot(a, a))


def unit(a: Sequence[float]) -> list[float]:
    magnitude = norm(a)
    return scale(a, 1.0 / magnitude)


def rotate_about_axis(vector: Sequence[float], axis: Sequence[float], angle_rad: float) -> list[float]:
    """Rotate a 3-vector with Rodrigues' formula."""
    cosine, sine = math.cos(angle_rad), math.sin(angle_rad)
    return add(
        add(scale(vector, cosine), scale(cross(axis, vector), sine)),
        scale(axis, dot(axis, vector) * (1.0 - cosine)),
    )


def smooth5(u: float) -> float:
    return 10 * u**3 - 15 * u**4 + 6 * u**5


def quintic_state(u: float, duration_s: float, displacement_km: Sequence[float],
                  velocity0_km_s: Sequence[float], velocity1_km_s: Sequence[float]
                  ) -> tuple[list[float], list[float], list[float]]:
    """Position, velocity, acceleration; endpoint accelerations are zero."""
    p1 = list(displacement_km)
    v0 = scale(velocity0_km_s, duration_s)
    v1 = scale(velocity1_km_s, duration_s)
    a3 = [10 * p1[i] - 6 * v0[i] - 4 * v1[i] for i in range(3)]
    a4 = [-15 * p1[i] + 8 * v0[i] + 7 * v1[i] for i in range(3)]
    a5 = [6 * p1[i] - 3 * v0[i] - 3 * v1[i] for i in range(3)]
    pos = [v0[i] * u + a3[i] * u**3 + a4[i] * u**4 + a5[i] * u**5 for i in range(3)]
    d1 = [v0[i] + 3 * a3[i] * u**2 + 4 * a4[i] * u**3 + 5 * a5[i] * u**4 for i in range(3)]
    d2 = [6 * a3[i] * u + 12 * a4[i] * u**2 + 20 * a5[i] * u**3 for i in range(3)]
    return pos, scale(d1, 1.0 / duration_s), scale(d2, 1.0 / duration_s**2)


def slerp(a: Sequence[float], b: Sequence[float], u: float) -> list[float]:
    cosine = max(-1.0, min(1.0, dot(a, b)))
    angle = math.acos(cosine)
    if angle < 1e-12:
        return unit(add(scale(a, 1 - u), scale(b, u)))
    sine = math.sin(angle)
    return unit(add(scale(a, math.sin((1 - u) * angle) / sine),
                    scale(b, math.sin(u * angle) / sine)))


def slerp_state(a: Sequence[float], b: Sequence[float], s: float,
                sdot: float, sddot: float) -> tuple[list[float], list[float], list[float]]:
    cosine = max(-1.0, min(1.0, dot(a, b)))
    angle = math.acos(cosine)
    if angle < 1e-12:
        return list(a), [0.0, 0.0, 0.0], [0.0, 0.0, 0.0]
    sine = math.sin(angle)
    n = unit(add(scale(a, math.sin((1 - s) * angle) / sine),
                 scale(b, math.sin(s * angle) / sine)))
    n_s = scale(add(scale(a, -math.cos((1 - s) * angle)),
                    scale(b, math.cos(s * angle))), angle / sine)
    n_ss = scale(n, -(angle**2))
    return n, scale(n_s, sdot), add(scale(n_ss, sdot**2), scale(n_s, sddot))


def simpson(values: Sequence[float], step: float) -> float:
    if len(values) % 2 == 0:
        raise ValueError("Simpson integration requires an odd sample count")
    total = values[0] + values[-1]
    total += 4 * sum(values[1:-1:2])
    total += 2 * sum(values[2:-1:2])
    return total * step / 3


def power_to_bernstein_controls(power_coefficients: Sequence[Sequence[float]]) -> list[list[float]]:
    """Convert a vector polynomial on [0,1] to same-degree Bernstein controls."""
    degree = len(power_coefficients) - 1
    controls = []
    for i in range(degree + 1):
        controls.append([
            sum(power_coefficients[k][axis] * math.comb(i, k) / math.comb(degree, k)
                for k in range(i + 1))
            for axis in range(3)
        ])
    return controls


def quintic_velocity_controls(displacement_km: Sequence[float],
                              velocity0_km_s: Sequence[float],
                              velocity1_km_s: Sequence[float],
                              duration_s: float) -> list[list[float]]:
    """Bernstein controls for the velocity of a zero-end-acceleration quintic."""
    v0 = scale(velocity0_km_s, duration_s)
    v1 = scale(velocity1_km_s, duration_s)
    a3 = [10 * displacement_km[i] - 6 * v0[i] - 4 * v1[i] for i in range(3)]
    a4 = [-15 * displacement_km[i] + 8 * v0[i] + 7 * v1[i] for i in range(3)]
    a5 = [6 * displacement_km[i] - 3 * v0[i] - 3 * v1[i] for i in range(3)]
    velocity_power = [
        list(velocity0_km_s),
        [0.0, 0.0, 0.0],
        scale(a3, 3.0 / duration_s),
        scale(a4, 4.0 / duration_s),
        scale(a5, 5.0 / duration_s),
    ]
    return power_to_bernstein_controls(velocity_power)


def solve(repo: Path, leg_seconds: float, source_clearance_m: float,
          target_altitude_km: float, winding: int, samples: int,
          closure_mode: str = "departure") -> tuple[dict, list[dict]]:
    if closure_mode not in {"departure", "site"}:
        raise ValueError("closure_mode must be 'departure' or 'site'")
    data = json.loads((repo / "docs/_static/bethlehem-site-worldline.json").read_text())
    tangent_scan = json.loads((repo / "docs/_static/earth-quotient-tangent-scan.json").read_text())
    worldtube_scan = json.loads((repo / "docs/_static/earth-quotient-worldtube-scan.json").read_text())
    target = data["site_states"]["target"]
    reference = data["site_states"]["reference"]
    lookback_years = data["target_event"]["lookback_julian_years"]
    ground_chord_ly = data["same_site_proxy_chord_ly"]
    ground_chord_km = scale(ground_chord_ly, KM_PER_LY)
    v0 = reference["estimated_site_velocity_icrf_km_s"]
    v1 = target["estimated_site_velocity_icrf_km_s"]
    ship_v1 = v0 if closure_mode == "departure" else v1
    n0 = unit(reference["site_position_relative_to_geocenter_icrf_km"])
    n1 = unit(target["site_position_relative_to_geocenter_icrf_km"])
    h0 = source_clearance_m / 1000.0
    h1 = target_altitude_km

    # The endoscope is 10 km above the witness proxy. Its flash then follows
    # an ordinary future null ray to the witness at the specified range.
    emitter_witness_range_km = h1
    photon_delay_s = emitter_witness_range_km / C_KM_S
    emission_lookback_years = lookback_years + photon_delay_s / JULIAN_YEAR_S
    delta_t_s = leg_seconds
    site_cover_displacement_km = scale(add(v0, v1), 0.5 * delta_t_s)
    ship_endpoint_chord_km = add(
        ground_chord_km,
        sub(scale(n1, h1), scale(n0, h0)),
    )
    # The endpoint is fixed by the chosen historical source and departure
    # events. The quotient translation is derived from that endpoint, not
    # retuned to make a desired tangent appear to close.
    ship_cover_displacement_km = add(
        site_cover_displacement_km,
        sub(scale(n1, h1), scale(n0, h0)),
    )
    spatial_identification_km = scale(
        sub(ship_cover_displacement_km, ship_endpoint_chord_km), 1.0 / winding
    )
    time_identification_years = (
        emission_lookback_years + delta_t_s / JULIAN_YEAR_S
    ) / winding
    identification_length_ly = norm(spatial_identification_km) / KM_PER_LY
    timelike_generator_margin_years = time_identification_years - identification_length_ly

    # A quotient source must be invariant under every deck translation. Screen
    # whether the translated target Earth site image lands inside a simple
    # Earth-sized sphere around the reference site's short-time inertial
    # continuation. This is only an endpoint overlap flag, not a worldtube solve.
    deck_image_time_after_reference_s = delta_t_s + photon_delay_s
    reference_site_offset_km = reference["site_position_relative_to_geocenter_icrf_km"]
    target_site_offset_km = target["site_position_relative_to_geocenter_icrf_km"]
    target_geocenter_deck_image_km = add(
        site_cover_displacement_km,
        sub(reference_site_offset_km, target_site_offset_km),
    )
    nominal_tangent_sample = min(
        tangent_scan["coarse_samples"],
        key=lambda row: abs(row["offset_from_placeholder_days"]),
    )
    reference_geocenter_velocity_km_s = reference["estimated_geocenter_velocity_icrf_km_s"]
    reference_image_geocenter_velocity_km_s = tangent_scan[
        "reference_earth_geocenter_velocity_icrf_km_s"
    ]
    target_image_geocenter_velocity_km_s = nominal_tangent_sample[
        "translated_earth_geocenter_velocity_icrf_km_s"
    ]
    target_image_site_velocity_km_s = nominal_tangent_sample["translated_site_velocity_icrf_km_s"]
    reference_image_site_velocity_km_s = tangent_scan["reference_site_velocity_icrf_km_s"]
    earth_geocenter_deck_velocity_mismatch_km_s = norm(
        sub(target_image_geocenter_velocity_km_s, reference_image_geocenter_velocity_km_s)
    )
    earth_site_deck_velocity_mismatch_km_s = norm(
        sub(target_image_site_velocity_km_s, reference_image_site_velocity_km_s)
    )
    reference_linear_continuation_km = scale(
        reference_geocenter_velocity_km_s, deck_image_time_after_reference_s
    )
    deck_image_center_separation_km = norm(
        sub(target_geocenter_deck_image_km, reference_linear_continuation_km)
    )
    earth_diameter_proxy_km = 12_756.274
    earth_radius_proxy_km = earth_diameter_proxy_km / 2.0
    target_site_normal = unit(target_site_offset_km)
    deck_image_exit_point_km = add(
        target_geocenter_deck_image_km,
        scale(target_site_normal, earth_radius_proxy_km + h1),
    )
    exit_point_relative_to_reference_earth_center_km = sub(
        deck_image_exit_point_km, reference_linear_continuation_km
    )
    exit_point_distance_to_reference_earth_center_km = norm(
        exit_point_relative_to_reference_earth_center_km
    )
    exit_point_spherical_earth_clearance_km = (
        exit_point_distance_to_reference_earth_center_km - earth_radius_proxy_km
    )

    # Sweep the unknown target sidereal phase while holding the modeled pole,
    # latitude, geocenter state, and endpoint scenario fixed. Rotate the
    # geodetic offset and its rigid-body rotational velocity together.
    # Recover the spin axis using the site's geodetic latitude. r×v is only
    # parallel to the spin axis at the equator; at latitude phi, n·k=sin(phi).
    site_normal = unit(target_site_offset_km)
    rotational_velocity = target["site_velocity_relative_to_geocenter_icrf_km_s"]
    horizontal_axis = unit(cross(site_normal, rotational_velocity))
    latitude_rad = math.radians(data["site_proxy"]["latitude_deg"])
    target_rotation_axis = add(
        scale(site_normal, math.sin(latitude_rad)),
        scale(horizontal_axis, math.cos(latitude_rad)),
    )
    target_rotation_axis = unit(target_rotation_axis)
    if dot(cross(target_rotation_axis, site_normal), rotational_velocity) < 0:
        target_rotation_axis = sub(target_rotation_axis,
                                   scale(horizontal_axis, 2 * dot(target_rotation_axis, horizontal_axis)))
    target_geocenter_velocity_km_s = target["estimated_geocenter_velocity_icrf_km_s"]
    target_rotational_velocity_km_s = target["site_velocity_relative_to_geocenter_icrf_km_s"]
    phase_sweep: list[dict] = []
    for phase_index in range(720):
        phase_deg = phase_index * 0.5
        phase_rad = math.radians(phase_deg)
        phase_offset_km = rotate_about_axis(target_site_offset_km, target_rotation_axis, phase_rad)
        phase_rotation_velocity_km_s = rotate_about_axis(
            target_rotational_velocity_km_s, target_rotation_axis, phase_rad
        )
        phase_site_velocity_km_s = add(target_geocenter_velocity_km_s, phase_rotation_velocity_km_s)
        phase_site_cover_displacement_km = scale(
            add(v0, phase_site_velocity_km_s), 0.5 * delta_t_s
        )
        phase_target_geocenter_image_km = add(
            phase_site_cover_displacement_km,
            sub(reference_site_offset_km, phase_offset_km),
        )
        phase_site_normal = unit(phase_offset_km)
        phase_exit_point_km = add(
            phase_target_geocenter_image_km,
            scale(phase_site_normal, earth_radius_proxy_km + h1),
        )
        phase_exit_relative_km = sub(phase_exit_point_km, reference_linear_continuation_km)
        phase_exit_clearance_km = norm(phase_exit_relative_km) - earth_radius_proxy_km
        phase_sweep.append({
            "target_rotation_phase_deg_from_placeholder": phase_deg,
            "exit_point_signed_spherical_earth_clearance_km": phase_exit_clearance_km,
            "exit_point_distance_to_reference_earth_center_km": norm(phase_exit_relative_km),
            "earth_center_separation_km": norm(
                sub(phase_target_geocenter_image_km, reference_linear_continuation_km)
            ),
        })
    phase_clearances = [row["exit_point_signed_spherical_earth_clearance_km"] for row in phase_sweep]
    phase_min_clearance_km = min(phase_clearances)
    phase_max_clearance_km = max(phase_clearances)
    phase_clear_samples = sum(value >= 0.0 for value in phase_clearances)
    phase_rho_km = norm(cross(target_rotation_axis, target_site_offset_km))
    phase_clearance_lipschitz_km_per_rad = (
        0.5 * delta_t_s * norm(target_rotational_velocity_km_s)
        + abs((earth_radius_proxy_km + h1) / norm(target_site_offset_km) - 1.0) * phase_rho_km
    )
    phase_half_step_rad = math.radians(0.25)
    phase_inter_sample_uncertainty_km = phase_clearance_lipschitz_km_per_rad * phase_half_step_rad

    # Bound the separate Earth-site and ship quintics analytically. Their
    # velocity difference controls the hull's off-site Earth-clearance screen.
    site_velocity_bernstein_controls = quintic_velocity_controls(
        site_cover_displacement_km, v0, v1, delta_t_s
    )
    ship_velocity_bernstein_controls = quintic_velocity_controls(
        site_cover_displacement_km, v0, ship_v1, delta_t_s
    )
    site_speed_bound_km_s = max(norm(control) for control in site_velocity_bernstein_controls)
    ship_speed_bound_km_s = max(norm(control) for control in ship_velocity_bernstein_controls)
    relative_base_velocity_controls = [
        sub(ship_control, site_control)
        for ship_control, site_control in zip(ship_velocity_bernstein_controls,
                                              site_velocity_bernstein_controls)
    ]
    relative_base_speed_bound_km_s = max(norm(control) for control in relative_base_velocity_controls)
    normal_angle = math.acos(max(-1.0, min(1.0, dot(n0, n1))))
    altitude_speed_bound_km_s = (
        1.875 / delta_t_s
        * math.sqrt((h1 - h0)**2 + (max(abs(h0), abs(h1)) * normal_angle)**2)
    )
    continuous_speed_bound_km_s = ship_speed_bound_km_s + altitude_speed_bound_km_s
    if continuous_speed_bound_km_s >= C_KM_S:
        raise RuntimeError("conservative continuous speed bound does not certify a timelike route")

    if samples < 3:
        raise ValueError("samples must be at least 3")
    if samples % 2 == 0:
        samples += 1
    step_u = 1.0 / (samples - 1)
    proper_time_integrand: list[float] = []
    path_length_integrand: list[float] = []
    route: list[dict] = []
    max_speed = 0.0
    max_site_relative_speed = 0.0
    max_acceleration = 0.0
    min_hull_clearance_m = math.inf
    min_hull_clearance_time_s = 0.0
    max_ship_site_separation_km = 0.0
    sampled_hull_clearances_m: list[float] = []
    sampled_hull_clearance_times_s: list[float] = []
    earth_radius_proxy_km = 6378.137
    for index in range(samples):
        u = index * step_u
        site_pos, site_v, site_a = quintic_state(
            u, delta_t_s, site_cover_displacement_km, v0, v1
        )
        ship_base_pos, ship_base_v, ship_base_a = quintic_state(
            u, delta_t_s, site_cover_displacement_km, v0, ship_v1
        )
        h = h0 + (h1 - h0) * smooth5(u)
        s = smooth5(u)
        sdot = 30 * u**2 * (1 - u)**2 / delta_t_s
        sddot = 60 * u * (1 - u) * (1 - 2 * u) / delta_t_s**2
        normal, ndot, nddot = slerp_state(n0, n1, s, sdot, sddot)
        # Absolute positions use the departure site as origin. The hull starts
        # h0 above that origin and ends h1 above the target site; subtracting
        # h0 belongs only in the endpoint displacement, not in ship_pos.
        ship_pos = add(ship_base_pos, scale(normal, h))
        # smooth5 has zero first and second derivatives at both ends.
        hdot = (h1 - h0) * sdot
        hddot = (h1 - h0) * sddot
        altitude_v = add(scale(normal, hdot), scale(ndot, h))
        altitude_a = add(add(scale(normal, hddot), scale(ndot, 2 * hdot)), scale(nddot, h))
        ship_v = add(ship_base_v, altitude_v)
        ship_a = add(ship_base_a, altitude_a)
        speed = norm(ship_v)
        beta = speed / C_KM_S
        if beta >= 1:
            raise RuntimeError("computed material worldline is not timelike")
        gamma = 1.0 / math.sqrt(1 - beta * beta)
        vdot_a = dot(ship_v, ship_a)
        proper_accel_km_s2 = math.sqrt(
            gamma**4 * dot(ship_a, ship_a) + gamma**6 * (vdot_a / C_KM_S)**2
        )
        max_speed = max(max_speed, speed)
        max_site_relative_speed = max(max_site_relative_speed, norm(altitude_v))
        max_acceleration = max(max_acceleration, proper_accel_km_s2)
        # Compare the displaced ship to a spherical Earth centered beneath the
        # interpolated surface site. The surface-following path reduces to the
        # previous altitude-minus-hull-radius screen.
        relative_to_earth_center = add(
            sub(ship_base_pos, site_pos), scale(normal, earth_radius_proxy_km + h)
        )
        hull_clearance = (norm(relative_to_earth_center) - earth_radius_proxy_km
                          - 0.003612) * 1000.0
        sampled_hull_clearances_m.append(hull_clearance)
        sampled_hull_clearance_times_s.append(u * delta_t_s)
        max_ship_site_separation_km = max(
            max_ship_site_separation_km, norm(sub(ship_pos, site_pos))
        )
        if hull_clearance < min_hull_clearance_m:
            min_hull_clearance_m = hull_clearance
            min_hull_clearance_time_s = u * delta_t_s
        proper_time_integrand.append(math.sqrt(1 - beta * beta))
        path_length_integrand.append(speed)
        if index % max(1, (samples - 1) // 1000) == 0 or index == samples - 1:
            route.append({
                "u": u,
                "cover_coordinate_seconds": u * delta_t_s,
                "position_from_departure_icrf_km": ship_pos,
                "site_position_from_departure_icrf_km": site_pos,
                "site_normal_icrf": normal,
                "velocity_icrf_km_s": ship_v,
                "altitude_above_interpolated_site_m": h * 1000.0,
                "sampled_clearance_m": hull_clearance,
                "speed_km_s": speed,
                "proper_acceleration_m_s2": proper_accel_km_s2 * 1000.0,
            })

    proper_time_s = delta_t_s * simpson(proper_time_integrand, step_u)
    path_length_km = delta_t_s * simpson(path_length_integrand, step_u)
    normal_rate_bound_s_inv = 1.875 * normal_angle / delta_t_s
    altitude_rate_bound_km_s = 1.875 * abs(h1 - h0) / delta_t_s
    earth_relative_speed_bound_km_s = (
        relative_base_speed_bound_km_s + altitude_rate_bound_km_s
        + (earth_radius_proxy_km + max(h0, h1)) * normal_rate_bound_s_inv
    )
    if closure_mode == "site":
        # Here ship_base_pos == site_pos for the full curve. The hull center
        # therefore remains exactly (Earth radius + h) from the proxy center,
        # and smooth5(u) is monotone on [0, 1]. This is an analytic clearance
        # certificate, not a sample-based Lipschitz estimate.
        clearance_between_sample_allowance_m = 0.0
        continuous_hull_clearance_lower_bound_m = min(h0, h1) * 1000.0 - 0.003612 * 1000.0
        clearance_certificate_method = "Exact in the spherical-Earth/site-interpolation model: ship base equals interpolated site, radial altitude is monotone smooth5, so minimum hull clearance is min(h0,h1) minus the 3.612 m bounding-sphere radius."
    else:
        clearance_between_sample_allowance_m = (
            earth_relative_speed_bound_km_s * 1000.0 * step_u * delta_t_s / 2.0
        )
        continuous_hull_clearance_lower_bound_m = (
            min_hull_clearance_m - clearance_between_sample_allowance_m
        )
        clearance_certificate_method = "Lipschitz lower bound from sampled clearance and an analytic upper bound on Earth-relative hull speed between samples."
    collision_clearance_satisfied = continuous_hull_clearance_lower_bound_m >= 0.0
    negative_clearance_indices = [
        i for i, clearance in enumerate(sampled_hull_clearances_m) if clearance < 0.0
    ]
    def interpolate_zero_crossing(i0: int, i1: int) -> float:
        c0, c1 = sampled_hull_clearances_m[i0], sampled_hull_clearances_m[i1]
        t0, t1 = sampled_hull_clearance_times_s[i0], sampled_hull_clearance_times_s[i1]
        return t0 + (t1 - t0) * (-c0) / (c1 - c0)
    if negative_clearance_indices:
        first_inside = negative_clearance_indices[0]
        last_inside = negative_clearance_indices[-1]
        sampled_earth_entry_time_s = (
            interpolate_zero_crossing(first_inside - 1, first_inside)
            if first_inside > 0 else 0.0
        )
        sampled_earth_exit_time_s = (
            interpolate_zero_crossing(last_inside, last_inside + 1)
            if last_inside + 1 < samples else delta_t_s
        )
    else:
        sampled_earth_entry_time_s = None
        sampled_earth_exit_time_s = None
    result = {
        "title": "Open Bethlehem ship-route segment with deck-continuation and Earth-clearance audit",
        "model": "Minkowski covering chart with a prescribed spacetime translation quotient; the quotient is imposed, not sourced by dark matter or derived from Einstein's equations.",
        "target": {
            "historical_witness_proxy": data["site_proxy"],
            "witness_event": data["target_event"],
            "source_event_is_before_witness_by_seconds": photon_delay_s,
            "source_point_assumption": f"{target_altitude_km:g} km radially above the same-site witness proxy",
            "source_clearance_above_departure_site_m": source_clearance_m,
            "witness_range_km": emitter_witness_range_km,
        },
        "covering_chart_route": {
            "coordinate_duration_s": delta_t_s,
            "proper_time_s": proper_time_s,
            "winding_number": winding,
            "initial_site_velocity_icrf_km_s": v0,
            "final_site_velocity_icrf_km_s": v1,
            "final_ship_velocity_icrf_km_s": ship_v1,
            "terminal_velocity_mode": closure_mode,
            "endpoint_velocity_difference_km_s": norm(sub(v1, v0)),
            "deck_loop_continuation": {
                "deck_map_differential": "identity (constant spacetime translation)",
                "tangent_mismatch_if_continued_km_s": norm(sub(ship_v1, v0)),
                "tangent_mismatch_if_continued_over_c": norm(sub(ship_v1, v0)) / C_KM_S,
                "smooth_deck_loop_continuation_satisfied": norm(sub(ship_v1, v0)) < 1e-9,
                "interpretation": "This compares the open mission segment's endpoint tangent with its departure tangent only for an optional continuation across the deck identification. A one-way S-to-W mission ends at a different spacetime event and does not require the two tangents to match. The quotient and its matter source still require global consistency.",
            },
            "mission_worldline_segment_is_open": True,
            "covering_displacement_km": ship_cover_displacement_km,
            "covering_displacement_km_magnitude": norm(ship_cover_displacement_km),
            "ship_endpoint_minus_site_endpoint_km": scale(n1, h1),
            "ship_endpoint_minus_historical_flash_point_km": sub(
                ship_cover_displacement_km,
                add(site_cover_displacement_km, sub(scale(n1, h1), scale(n0, h0))),
            ),
            "historical_flash_endpoint_match_satisfied": norm(sub(
                ship_cover_displacement_km,
                add(site_cover_displacement_km, sub(scale(n1, h1), scale(n0, h0))),
            )) < 1e-6,
            "integrated_covering_path_length_km": path_length_km,
            "maximum_speed_km_s": max_speed,
            "maximum_speed_over_c": max_speed / C_KM_S,
            "continuous_site_velocity_bernstein_control_vectors_icrf_km_s": site_velocity_bernstein_controls,
            "continuous_ship_velocity_bernstein_control_vectors_icrf_km_s": ship_velocity_bernstein_controls,
            "continuous_speed_certificate_method": "The material base velocity is a quartic vector polynomial in normalized time. Its Bernstein basis is a convex combination of the stored control vectors, bounding its norm by the largest control-vector norm. The altitude-offset velocity is bounded separately using the maximum smoothstep rate and the orthogonal radial/tangential terms of the unit-sphere slerp; the two bounds are added.",
            "continuous_site_speed_bound_km_s": site_speed_bound_km_s,
            "continuous_ship_base_speed_bound_km_s": ship_speed_bound_km_s,
            "endpoint_site_normal_angle_rad": normal_angle,
            "continuous_altitude_offset_speed_bound_km_s": altitude_speed_bound_km_s,
            "conservative_continuous_speed_bound_km_s": continuous_speed_bound_km_s,
            "conservative_continuous_speed_bound_over_c": continuous_speed_bound_km_s / C_KM_S,
            "maximum_speed_relative_to_interpolated_site_km_s": max_site_relative_speed,
            "maximum_proper_acceleration_m_s2": max_acceleration * 1000.0,
            "sampled_minimum_clearance_of_7_224m_bounding_sphere_from_spherical_earth_m": min_hull_clearance_m,
            "sampled_time_of_minimum_spherical_earth_clearance_s": min_hull_clearance_time_s,
            "sampled_earth_proxy_entry_time_s": sampled_earth_entry_time_s,
            "sampled_earth_proxy_exit_time_s": sampled_earth_exit_time_s,
            "sampled_duration_inside_earth_proxy_s": (
                sampled_earth_exit_time_s - sampled_earth_entry_time_s
                if sampled_earth_entry_time_s is not None else 0.0
            ),
            "maximum_sampled_hull_center_separation_from_interpolated_site_km": max_ship_site_separation_km,
            "clearance_between_sample_allowance_m": clearance_between_sample_allowance_m,
            "clearance_certificate_method": clearance_certificate_method,
            "continuous_minimum_clearance_lower_bound_of_7_224m_bounding_sphere_from_spherical_earth_m": continuous_hull_clearance_lower_bound_m,
            "continuous_spherical_earth_clearance_satisfied": collision_clearance_satisfied,
            "clearance_model": "Spherical Earth radius 6378.137 km centered beneath the interpolated surface-site path; 7.224 m bounding-sphere hull. A Lipschitz speed bound expands each sample by half the sample interval to provide a conservative full-segment lower bound.",
        },
        "quotient": {
            "lookback_to_source_event_julian_years": emission_lookback_years,
            "time_identification_julian_years_per_winding": time_identification_years,
            "spatial_identification_vector_icrf_km_per_winding": spatial_identification_km,
            "spatial_identification_length_ly": identification_length_ly,
            "timelike_identification_margin_years": timelike_generator_margin_years,
            "dimensionless_time_to_space_ratio": time_identification_years / identification_length_ly,
            "causal_structure": "The identification generator is timelike, so the quotient contains closed timelike curves. This is a global topology assumption, not a localized drive field.",
        },
        "quotient_source_compatibility_screen": {
            "requirement": "Any physical stress-energy field on this translation quotient must be invariant under the deck map; the Earth worldtube and its finite body must be included in that global source solution. A pure translation has identity differential, so mapped source tangents must also agree.",
            "status": "Nominal endpoint Earth tangent periodicity fails in the supplied local-velocity model; full source periodicity and its complete worldtube are not solved.",
            "deck_image_time_after_reference_s": deck_image_time_after_reference_s,
            "deck_translated_target_geocenter_displacement_from_reference_km": target_geocenter_deck_image_km,
            "reference_geocenter_velocity_extrapolation_km": reference_linear_continuation_km,
            "center_separation_under_local_linear_extrapolation_km": deck_image_center_separation_km,
            "deck_map_differential": "identity (constant spacetime translation)",
            "target_earth_geocenter_velocity_icrf_km_s": target_image_geocenter_velocity_km_s,
            "reference_earth_geocenter_velocity_icrf_km_s": reference_image_geocenter_velocity_km_s,
            "earth_geocenter_velocity_mismatch_under_translation_km_s": earth_geocenter_deck_velocity_mismatch_km_s,
            "target_site_velocity_icrf_km_s": target_image_site_velocity_km_s,
            "reference_site_velocity_icrf_km_s": reference_image_site_velocity_km_s,
            "earth_site_velocity_mismatch_under_translation_km_s": earth_site_deck_velocity_mismatch_km_s,
            "tangent_periodicity_satisfied_under_supplied_endpoint_model": earth_geocenter_deck_velocity_mismatch_km_s < 1e-9,
            "tangent_periodicity_assumptions": "The deck map is a constant translation and therefore preserves four-velocity. Compare JPL Horizons Earth and geodetic-site states at the target epoch and at the deck-translated reference image 300 s after departure. The Sun's Galactic motion still uses the book's local constant-acceleration approximation; the target date is a placeholder. These are conditional endpoint diagnostics, not a full Earth source solution.",
            "tangent_periodicity_ephemeris_scan": "earth-quotient-tangent-scan.json; Horizons DE441 target and reference-image states, including the reference state 300 s after departure",
            "earth_diameter_spherical_proxy_km": earth_diameter_proxy_km,
            "spherical_support_overlap_flag_under_local_linear_extrapolation": deck_image_center_separation_km < earth_diameter_proxy_km,
            "assumed_target_site_normal_icrf": target_site_normal,
            "deck_image_exit_point_relative_to_reference_earth_center_km": exit_point_relative_to_reference_earth_center_km,
            "exit_point_distance_to_reference_earth_center_km": exit_point_distance_to_reference_earth_center_km,
            "earth_radius_spherical_proxy_km": earth_radius_proxy_km,
            "target_exit_point_signed_spherical_earth_clearance_km": exit_point_spherical_earth_clearance_km,
            "nominal_orientation_exit_point_inside_reference_epoch_earth": exit_point_spherical_earth_clearance_km < 0,
            "exit_point_screen_assumptions": "The target site normal uses the placeholder ancient Earth-orientation state in the input artifact; the reference Earth center is continued at constant endpoint velocity; Earth is a sphere of equatorial radius. The actual 6 BCE rotation phase, Earth acceleration, shape, and field are not solved.",
            "target_rotation_phase_sweep": {
                "model": "Rotate the target geodetic site vector and its rigid-body velocity around a spin axis reconstructed from the geodetic latitude and the local rigid-body velocity; hold pole direction, geocenter endpoints, and all other scenario inputs fixed.",
                "assumed_geodetic_latitude_deg": data["site_proxy"]["latitude_deg"],
                "modeled_spin_axis_icrf": target_rotation_axis,
                "spin_axis_unit_norm": norm(target_rotation_axis),
                "spin_axis_dot_site_normal": dot(target_rotation_axis, site_normal),
                "phase_interval_deg": [0.0, 359.5],
                "phase_step_deg": 0.5,
                "sample_count": len(phase_sweep),
                "minimum_exit_clearance_km": phase_min_clearance_km,
                "minimum_clearance_phase_deg": phase_sweep[phase_clearances.index(phase_min_clearance_km)]["target_rotation_phase_deg_from_placeholder"],
                "maximum_exit_clearance_km": phase_max_clearance_km,
                "maximum_clearance_phase_deg": phase_sweep[phase_clearances.index(phase_max_clearance_km)]["target_rotation_phase_deg_from_placeholder"],
                "phases_at_or_above_spherical_surface_sampled": phase_clear_samples,
                "all_sampled_phases_inside_reference_epoch_earth_proxy": phase_clear_samples == 0,
                "clearance_lipschitz_bound_km_per_radian": phase_clearance_lipschitz_km_per_rad,
                "inter_sample_clearance_uncertainty_km": phase_inter_sample_uncertainty_km,
                "continuous_phase_clearance_upper_bound_km": phase_max_clearance_km + phase_inter_sample_uncertainty_km,
                "continuous_phase_inside_earth_proxy_certified": phase_max_clearance_km + phase_inter_sample_uncertainty_km < 0.0,
                "samples": phase_sweep,
                "interpretation": "All 720 sampled longitude phases leave the target exit point inside the reference-epoch spherical Earth proxy. A Lipschitz bound between samples also certifies that the best possible clearance over the continuous phase interval remains negative. This is conditional on the fixed pole, latitude, local-linear geocenter continuation, and spherical Earth; it is not a probability statement or full collision proof. Ancient pole direction, geocenter acceleration, Earth shape, and the periodic material worldtube remain unresolved.",
            },
            "one_year_earth_geocenter_periodicity_screen": {
                "scope": "Separate best-fit September 6 BCE candidate, not the October 17 placeholder route above. The time shift is fixed by that candidate; the spatial translation is optimistically refit to map the Earth geocenter exactly at the center event.",
                "report": "earth-quotient-worldtube-scan.json",
                "time_shift_julian_years": worldtube_scan["deck_time_shift_julian_years"],
                "daily_samples": worldtube_scan["daily_sample_count"],
                "center_position_match_by_construction": True,
                "center_velocity_mismatch_km_s": worldtube_scan["center_event_geocenter_velocity_mismatch_km_s"],
                "position_residual_one_day_after_center_km": worldtube_scan["one_day_after_position_residual_km"],
                "maximum_annual_position_residual_km": worldtube_scan["position_residual_max_km"],
                "rms_annual_position_residual_km": worldtube_scan["position_residual_rms_km"],
                "maximum_annual_velocity_mismatch_km_s": worldtube_scan["velocity_mismatch_max_km_s"],
                "rms_annual_velocity_mismatch_km_s": worldtube_scan["velocity_mismatch_rms_km_s"],
                "periodicity_satisfied_in_screen": False,
                "interpretation": "Even the center-fitted constant translation does not map the Earth geocenter worldline onto itself over the sampled year. This separate candidate-date screen is still only a necessary-condition check; it omits internal Earth structure, site orientation, other matter, and a sourced metric.",
            },
            "interpretation": "The endpoint construction places the deck-translated historical Earth geocenter within one Earth diameter of a constant-velocity continuation of the reference geocenter, but the supplied target and reference geocenter velocities differ by about 13 km/s. Since a translation preserves tangents, those nominal Earth endpoint states cannot be the same periodic source state under this quotient. The target-longitude phase sweep also leaves the 10 km-high exit point inside the reference-epoch spherical Earth proxy at every sampled phase. These diagnostics reject the nominal endpoint source closure under the stated model; endpoint acceleration, actual shape, ancient pole uncertainty, and the full periodic Earth worldtube remain unsolved.",
        },
        "optical_output": {
            "ordinary_future_null_leg_s": photon_delay_s,
            "conditional_full_hull_outline_width_m": 7.224,
            "conditional_apparent_outline_diameter_arcmin": math.degrees(
                2.0 * math.atan(7.224 / (2.0 * target_altitude_km * 1000.0))
            ) * 60.0,
            "conditional_geometry_assumption": "The full 7.224 m bounding-sphere diameter is treated as a visible outline at the specified source-to-witness range; this is angular geometry only.",
            "local_point_beacon_example": {
                "visible_optical_power_w": 3.0,
                "beam_half_angle_deg": 180.0,
                "wavelength_nm": 550.0,
                "witness_range_m": target_altitude_km * 1000.0,
                "pupil_diameter_mm": 2.0,
                "comparison_pulse_duration_s": 0.034,
                "laboratory_reference_photons": 203,
                "solid_angle_sr": 4.0 * math.pi,
                "ideal_witness_irradiance_w_m2": 3.0 / (4.0 * math.pi * (target_altitude_km * 1000.0)**2),
                "photons_at_pupil_per_comparison_pulse": (
                    (3.0 / (4.0 * math.pi * (target_altitude_km * 1000.0)**2))
                    * (math.pi * 0.001**2) * 0.034
                    / (6.62607015e-34 * 299_792_458.0 / 550e-9)
                ),
                "ratio_to_laboratory_reference": (
                    ((3.0 / (4.0 * math.pi * (target_altitude_km * 1000.0)**2))
                     * (math.pi * 0.001**2) * 0.034
                     / (6.62607015e-34 * 299_792_458.0 / 550e-9)) / 203.0
                ),
                "optical_power_for_laboratory_reference_w": (
                    (203.0 * (6.62607015e-34 * 299_792_458.0 / 550e-9)
                     / (math.pi * 0.001**2 * 0.034)) * 4.0 * math.pi
                    * (target_altitude_km * 1000.0)**2
                ),
                "interpretation": "Conditional isotropic point source only. The laboratory count is not an outdoor visibility threshold; this does not model a luminous hull, atmosphere, sky background, observer response, reflected sunlight, or a sighting track.",
            },
            "status": "The assumed ship event precedes the witness by the ordinary light-travel time. An adjustable point-source photon budget is provided as a conditional example, not as A.R.G.O.'s specified emission or a prediction that an outdoor witness sees it. The open-route hull clears the local spherical-Earth proxy analytically, but the imposed quotient has an Earth-image overlap and fails the Earth-source periodicity screen. Surface brightness, atmospheric transfer, and human detection probability remain unmodeled; no visible UFO sighting is established.",
        },
        "mission_feasibility": {
            "deck_loop_tangent_match_satisfied_if_continued": norm(sub(ship_v1, v0)) < 1e-9,
            "one_way_mission_worldline_tangent_continuous": True,
            "one_way_mission_worldline_proper_time_s": proper_time_s,
            "hull_earth_clearance_satisfied": collision_clearance_satisfied,
            "no_sampled_local_earth_intersection": not negative_clearance_indices,
            "continuous_clearance_certified": collision_clearance_satisfied,
            "historical_flash_endpoint_match_satisfied": norm(sub(
                ship_cover_displacement_km,
                add(site_cover_displacement_km, sub(scale(n1, h1), scale(n0, h0))),
            )) < 1e-6,
            "earth_source_periodicity_satisfied": False,
            "visible_ufo_sighting_established": False,
            "route_navigable_under_all_screened_conditions": (
                collision_clearance_satisfied
                and norm(sub(
                    ship_cover_displacement_km,
                    add(site_cover_displacement_km, sub(scale(n1, h1), scale(n0, h0))),
                )) < 1e-6
                and earth_geocenter_deck_velocity_mismatch_km_s < 1e-9
                and worldtube_scan["position_residual_max_km"] == 0
            ),
            "interpretation": ("The one-way material worldline is continuous and timelike in the covering chart and matches the assumed endpoint. Equal start/end tangents are not required because the mission segment is open. Local clearance is analytically positive in the stated spherical-Earth/site-interpolation model, but the deck-translated Earth image overlaps the present-Earth proxy and the quotient fails the global Earth-source periodicity screen. No visible sighting is predicted because the emitted/reflected photon budget and observer response are unsolved."),
        },
        "clearance_scope": [
            "Local clearance is measured from a spherical Earth of radius 6,378.137 km centered under the interpolated site path; it is not a terrain-resolved Earth model.",
            "The local spherical-Earth clearance is not a check against the quotient-translated Earth worldtube; the separate endpoint source-compatibility screen finds an Earth-sized image overlap in the declared proxy model.",
            "Terrain, buildings, air traffic, atmosphere, the Moon, satellites, debris, and field support are not screened.",
            "The source date is the 6 BCE October 17 placeholder, not a determined Star-of-Bethlehem date.",
            "The same modern Bethlehem city-center proxy is used at both endpoint epochs; ancient site orientation accuracy is not established.",
            "No dynamical source for the quotient, chronology-horizon quantum state, or global self-consistency solution is provided.",
        ],
    }
    return result, route


def main() -> None:
    repo = Path(__file__).resolve().parents[1]
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--leg-seconds", type=float, default=300.0)
    parser.add_argument("--source-clearance-m", type=float, default=5.0)
    parser.add_argument("--target-altitude-km", type=float, default=10.0)
    parser.add_argument("--winding", type=int, default=1)
    parser.add_argument("--samples", type=int, default=20001)
    parser.add_argument("--closure-mode", choices=("departure", "site"), default="site",
                        help="Use the historical site's terminal velocity for the open one-way mission (default), or match departure velocity as an optional deck-loop continuation comparison.")
    parser.add_argument("--output", type=Path, default=repo / "docs/_static/bethlehem-quotient-ship-mission.json")
    parser.add_argument("--trajectory", type=Path, default=repo / "docs/_static/bethlehem-quotient-ship-trajectory.csv")
    parser.add_argument("--trajectory-json", type=Path, default=repo / "docs/_static/bethlehem-quotient-ship-trajectory.json")
    args = parser.parse_args()
    if args.leg_seconds <= 0 or args.winding <= 0 or args.target_altitude_km <= 0:
        parser.error("leg duration, winding, and target altitude must be positive")
    result, route = solve(repo, args.leg_seconds, args.source_clearance_m,
                          args.target_altitude_km, args.winding, args.samples,
                          args.closure_mode)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, indent=2) + "\n")
    with args.trajectory.open("w", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=list(route[0]))
        writer.writeheader()
        writer.writerows(route)
    viz_route = [{
        "u": row["u"],
        "seconds": row["cover_coordinate_seconds"],
        "ship_km": row["position_from_departure_icrf_km"],
        "site_km": row["site_position_from_departure_icrf_km"],
        "ship_minus_site_km": sub(row["position_from_departure_icrf_km"], row["site_position_from_departure_icrf_km"]),
        "altitude_m": row["altitude_above_interpolated_site_m"],
        "sampled_clearance_m": row["sampled_clearance_m"],
        "speed_km_s": row["speed_km_s"],
        "proper_acceleration_m_s2": row["proper_acceleration_m_s2"],
    } for row in route]
    args.trajectory_json.write_text(json.dumps(viz_route, separators=(",", ":")) + "\n")
    print(json.dumps({
        "output": str(args.output), "trajectory": str(args.trajectory),
        "trajectory_json": str(args.trajectory_json),
        "covering_duration_s": result["covering_chart_route"]["coordinate_duration_s"],
        "proper_time_s": result["covering_chart_route"]["proper_time_s"],
        "integrated_covering_path_length_km": result["covering_chart_route"]["integrated_covering_path_length_km"],
        "maximum_speed_over_c": result["covering_chart_route"]["maximum_speed_over_c"],
        "conservative_continuous_speed_bound_km_s": result["covering_chart_route"]["conservative_continuous_speed_bound_km_s"],
        "maximum_speed_relative_to_site_km_s": result["covering_chart_route"]["maximum_speed_relative_to_interpolated_site_km_s"],
        "maximum_proper_acceleration_m_s2": result["covering_chart_route"]["maximum_proper_acceleration_m_s2"],
        "tangent_mismatch_if_open_mission_is_extended_through_deck_map_km_s": result["covering_chart_route"]["deck_loop_continuation"]["tangent_mismatch_if_continued_km_s"],
        "smooth_deck_loop_continuation": result["covering_chart_route"]["deck_loop_continuation"]["smooth_deck_loop_continuation_satisfied"],
        "one_way_mission_worldline_is_open": result["covering_chart_route"]["mission_worldline_segment_is_open"],
        "spatial_identification_length_ly": result["quotient"]["spatial_identification_length_ly"],
        "time_identification_julian_years": result["quotient"]["time_identification_julian_years_per_winding"],
        "timelike_generator_margin_years": result["quotient"]["timelike_identification_margin_years"],
        "terminal_velocity_mode": result["covering_chart_route"]["terminal_velocity_mode"],
        "historical_flash_endpoint_match": result["mission_feasibility"]["historical_flash_endpoint_match_satisfied"],
        "route_navigable_under_screened_conditions": result["mission_feasibility"]["route_navigable_under_all_screened_conditions"],
        "sampled_hull_clearance_from_spherical_earth_m": result["covering_chart_route"]["sampled_minimum_clearance_of_7_224m_bounding_sphere_from_spherical_earth_m"],
        "sampled_earth_proxy_entry_time_s": result["covering_chart_route"]["sampled_earth_proxy_entry_time_s"],
        "sampled_earth_proxy_exit_time_s": result["covering_chart_route"]["sampled_earth_proxy_exit_time_s"],
        "sampled_duration_inside_earth_proxy_s": result["covering_chart_route"]["sampled_duration_inside_earth_proxy_s"],
        "continuous_hull_clearance_lower_bound_from_spherical_earth_m": result["covering_chart_route"]["continuous_minimum_clearance_lower_bound_of_7_224m_bounding_sphere_from_spherical_earth_m"],
        "ordinary_light_time_to_witness_s": result["optical_output"]["ordinary_future_null_leg_s"],
        "deck_image_center_separation_km": result["quotient_source_compatibility_screen"]["center_separation_under_local_linear_extrapolation_km"],
        "earth_sized_image_overlap_candidate": result["quotient_source_compatibility_screen"]["spherical_support_overlap_flag_under_local_linear_extrapolation"],
    }, indent=2))


if __name__ == "__main__":
    main()
