#!/usr/bin/env python3
"""Kinematically embed a sampled Earth-center curve in the joined Misner toy.

The embedding uses a Poincare isometry to match the flat-screen target-to-present
Earth endpoint vector to the quotient's W-to-S_k vector, then maps the sampled
Earth curve between them. It is not a sourced Einstein solution, a site model, or
a physical time-drive construction.
"""

from __future__ import annotations

import argparse
import json
import math
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
EARTH_FILE = ROOT / "docs/_static/earth-worldline-intercept.json"
SECONDS_PER_JULIAN_YEAR = 365.25 * 86400.0


def dot(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b))


def norm(a: list[float]) -> float:
    return math.sqrt(dot(a, a))


def hermite(p0, p1, v0, v1, dt, u):
    u2, u3 = u * u, u * u * u
    h00, h10 = 2 * u3 - 3 * u2 + 1, u3 - 2 * u2 + u
    h01, h11 = -2 * u3 + 3 * u2, u3 - u2
    p = [h00 * p0[i] + h10 * dt * v0[i] + h01 * p1[i] + h11 * dt * v1[i] for i in range(3)]
    dh00, dh10 = 6 * u2 - 6 * u, 3 * u2 - 4 * u + 1
    dh01, dh11 = -6 * u2 + 6 * u, 3 * u2 - 2 * u
    v = [(dh00 * p0[i] + dh10 * dt * v0[i] + dh01 * p1[i] + dh11 * dt * v1[i]) / dt for i in range(3)]
    return p, v


def cubic_extrema_values(y0, y1, m0, m1, dt):
    """Return endpoint and interior-extremum values of a cubic Hermite segment."""
    a = 2 * y0 - 2 * y1 + dt * (m0 + m1)
    b = -3 * y0 + 3 * y1 - dt * (2 * m0 + m1)
    c = dt * m0

    def value(u):
        return ((a * u + b) * u + c) * u + y0

    us = [0.0, 1.0]
    if abs(a) < 1e-30:
        if abs(b) > 1e-30:
            root = -c / (2 * b)
            if 0 < root < 1:
                us.append(root)
    else:
        disc = 4 * b * b - 12 * a * c
        if disc >= 0:
            root_disc = math.sqrt(disc)
            for root in ((-2 * b - root_disc) / (6 * a), (-2 * b + root_disc) / (6 * a)):
                if 0 < root < 1:
                    us.append(root)
    return [value(u) for u in us]


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--duration-seconds", type=float, default=300.0)
    parser.add_argument("--length-scale-ly", type=float, default=1000.0)
    parser.add_argument("--winding", type=int, default=13)
    parser.add_argument("--event-name", default="6 BCE candidate epoch (17 October placeholder)")
    parser.add_argument("--earth-file", type=Path, default=EARTH_FILE)
    args = parser.parse_args()
    if args.duration_seconds <= 0 or args.length_scale_ly <= 0 or args.winding <= 0:
        parser.error("duration, length scale, and winding must be positive")

    data = json.loads(args.earth_file.read_text())
    target = next((e for e in data["candidate_events"] if e["name"] == args.event_name), None)
    if target is None:
        parser.error(f"event not found: {args.event_name}")

    lookback = float(target["lookback_julian_years"])
    target_position = [float(v) for v in target["position_relative_to_present_earth_center_ly"]]
    event_samples = [s for s in data["earth_worldline_samples"] if 0 <= float(s["lookback_julian_years"]) < lookback]
    raw = [(0.0, [0.0, 0.0, 0.0])]
    for s in event_samples:
        t = lookback - float(s["lookback_julian_years"])
        p = [float(s["position_relative_to_present_earth_center_ly"][i]) - target_position[i] for i in range(3)]
        raw.append((t, p))
    raw.append((lookback, [-v for v in target_position]))
    raw.sort(key=lambda item: item[0])
    # Collapse duplicate times while preserving the exact target and present endpoints.
    points = []
    for t, p in raw:
        if points and abs(t - points[-1][0]) < 1e-10:
            points[-1] = (t, p)
        else:
            points.append((t, p))

    times = [p[0] for p in points]
    positions = [p[1] for p in points]
    velocities = []
    for i in range(len(points)):
        if i == 0:
            a, b = 0, 1
        elif i == len(points) - 1:
            a, b = i - 1, i
        else:
            a, b = i - 1, i + 1
        dt = times[b] - times[a]
        velocities.append([(positions[b][j] - positions[a][j]) / dt for j in range(3)])

    # Smooth C1 cubic-Hermite interpolation and flat-chart proper-time integral.
    earth_proper = 0.0
    max_earth_speed = 0.0
    max_earth_speed_bezier_bound = 0.0
    simpson_n = 16
    for i in range(len(points) - 1):
        dt = times[i + 1] - times[i]
        middle_velocity = [3 * (positions[i + 1][j] - positions[i][j]) / dt - velocities[i][j] - velocities[i + 1][j] for j in range(3)]
        segment_speed_bound = max(norm(velocities[i]), norm(middle_velocity), norm(velocities[i + 1]))
        max_earth_speed_bezier_bound = max(max_earth_speed_bezier_bound, segment_speed_bound)
        if segment_speed_bound >= 1:
            parser.error(f"Hermite tangent convex hull is not strictly timelike in segment {i}")
        weighted = 0.0
        for j in range(simpson_n + 1):
            u = j / simpson_n
            _, v = hermite(positions[i], positions[i + 1], velocities[i], velocities[i + 1], dt, u)
            speed = norm(v)  # c = 1 ly / Julian year
            if speed >= 1:
                parser.error(f"Earth interpolation is not timelike in segment {i}")
            max_earth_speed = max(max_earth_speed, speed)
            weight = 1 if j in (0, simpson_n) else (4 if j % 2 else 2)
            weighted += weight * math.sqrt(1 - speed * speed)
        earth_proper += dt * weighted / (3 * simpson_n)

    chord = math.sqrt(lookback * lookback - dot(target_position, target_position))
    tau_s = args.duration_seconds
    L_ly = args.length_scale_ly
    k = args.winding
    target_ratio = chord * SECONDS_PER_JULIAN_YEAR / tau_s
    exp_k, exp_mk = math.exp(k * math.pi), math.exp(-k * math.pi)
    q2 = exp_k - (math.pi * target_ratio) ** 2 / (1 - exp_mk)
    if q2 <= 1:
        parser.error("chosen winding cannot reach the target chord interval")
    q = math.sqrt(q2)
    source_T = (tau_s / (2 * math.pi * L_ly * SECONDS_PER_JULIAN_YEAR)) ** 2
    witness_T = q2 * source_T
    rho_s = tau_s / (math.pi * L_ly * SECONDS_PER_JULIAN_YEAR)

    # Work in a globally boosted cover chart with source rapidity eta_S = 0.
    eta_w, eta_k = math.log(q), k * math.pi
    earth_delta = [-v for v in target_position]  # target -> present, ly
    earth_distance = norm(earth_delta)
    q_delta_u = rho_s * (exp_k - q2)
    q_delta_v = rho_s * (1.0 - exp_mk)
    q_ct, q_x = 0.5 * (q_delta_u + q_delta_v), 0.5 * (q_delta_u - q_delta_v)
    # Match future null components directly; this remains stable when ct and X
    # are equal to many displayed digits in the highly boosted chart.
    earth_u, earth_v = lookback + earth_distance, lookback - earth_distance
    boost_chi = math.log(q_delta_u * L_ly / earth_u)
    gamma = math.cosh(boost_chi)
    exp_boost, exp_minus_boost = math.exp(boost_chi), math.exp(-boost_chi)

    # Rotate the Earth chord onto +x, then boost it to the quotient return vector.
    direction = [v / earth_distance for v in earth_delta]
    ref = [0.0, 0.0, 1.0] if abs(direction[2]) < 0.9 else [0.0, 1.0, 0.0]
    e2raw = [ref[1] * direction[2] - ref[2] * direction[1], ref[2] * direction[0] - ref[0] * direction[2], ref[0] * direction[1] - ref[1] * direction[0]]
    e2n = norm(e2raw)
    e2 = [v / e2n for v in e2raw]
    e3 = [direction[1] * e2[2] - direction[2] * e2[1], direction[2] * e2[0] - direction[0] * e2[2], direction[0] * e2[1] - direction[1] * e2[0]]

    def map_offset(t, p):
        # Rotate to chord basis, then transform the two null coordinates.
        x, y, z = dot(p, direction), dot(p, e2), dot(p, e3)
        u = rho_s * q2 + exp_boost * (t + x) / L_ly
        # Anchor v at the present deck image. A forward sum would subtract two
        # nearly equal ~rho_s terms at the terminal event when k is large.
        earth_v = lookback - earth_distance
        v = -rho_s * exp_mk + exp_minus_boost * ((t - x) - earth_v) / L_ly
        return [u, v, y / L_ly, z / L_ly]

    # C1 control points for the transformed Earth-center worldline.
    mapped = []
    min_tilde = math.inf
    max_gamma_cover = 0.0
    for i, (t, p) in enumerate(points):
        u, vnull, y, zz = map_offset(t, p)
        t_tilde = -u * vnull / 4.0
        if u <= 0 or vnull >= 0 or t_tilde <= 0:
            parser.error(f"mapped Earth worldline leaves the chronology-violating wedge at sample {i}")
        min_tilde = min(min_tilde, t_tilde)
        # Transform tangent components in the same null chart.
        earth_velocity = velocities[i]
        vx, vy, vz = dot(earth_velocity, direction), dot(earth_velocity, e2), dot(earth_velocity, e3)
        du = exp_boost * (1.0 + vx)
        dv = exp_minus_boost * (1.0 - vx)
        tangent_norm = du * dv - vy * vy - vz * vz
        if du <= 0 or dv <= 0 or tangent_norm <= 0:
            parser.error(f"mapped Earth worldline is not future timelike at sample {i}")
        dct = 0.5 * (du + dv)
        gamma_cover = dct / math.sqrt(tangent_norm)
        max_gamma_cover = max(max_gamma_cover, gamma_cover)
        eta = 0.5 * math.log(u / -vnull)
        psi = 2 * eta - math.log(t_tilde)
        mapped.append({
            "earth_elapsed_julian_years": t,
            "cover_u_ct_plus_X_over_L": u,
            "cover_v_ct_minus_X_over_L": vnull,
            "cover_y_over_L": y,
            "cover_z_over_L": zz,
            "cover_null_derivative_per_earth_year": [du / L_ly, dv / L_ly, vy / L_ly, vz / L_ly],
            "T_tilde": t_tilde,
            "psi_unwrapped": psi,
        })

    # A transformed cubic has cubic null coordinates. Check each coordinate's
    # exact extrema so wedge positivity is established over every segment.
    min_u_all, max_v_all = math.inf, -math.inf
    for i in range(len(points) - 1):
        dt = times[i + 1] - times[i]
        a, b = mapped[i], mapped[i + 1]
        u_values = cubic_extrema_values(a["cover_u_ct_plus_X_over_L"], b["cover_u_ct_plus_X_over_L"], a["cover_null_derivative_per_earth_year"][0], b["cover_null_derivative_per_earth_year"][0], dt)
        v_values = cubic_extrema_values(a["cover_v_ct_minus_X_over_L"], b["cover_v_ct_minus_X_over_L"], a["cover_null_derivative_per_earth_year"][1], b["cover_null_derivative_per_earth_year"][1], dt)
        min_u_all = min(min_u_all, min(u_values))
        max_v_all = max(max_v_all, max(v_values))
        if min(u_values) <= 0 or max(v_values) >= 0:
            parser.error(f"mapped Earth cubic leaves the chronology-violating wedge in segment {i}")

    # Additional interior scan reports a sampled minimum T, while the exact
    # cubic-coordinate extrema above establish the wedge signs.
    wedge_subdivisions = 32
    for i in range(len(points) - 1):
        dt = times[i + 1] - times[i]
        for j in range(1, wedge_subdivisions):
            upar = j / wedge_subdivisions
            t = times[i] + upar * dt
            p, earth_velocity = hermite(positions[i], positions[i + 1], velocities[i], velocities[i + 1], dt, upar)
            u, vnull, _, _ = map_offset(t, p)
            t_tilde = -u * vnull / 4.0
            if u <= 0 or vnull >= 0 or t_tilde <= 0:
                parser.error(f"mapped Earth interpolation leaves the chronology-violating wedge in segment {i}")
            min_tilde = min(min_tilde, t_tilde)
            vx, vy, vz = dot(earth_velocity, direction), dot(earth_velocity, e2), dot(earth_velocity, e3)
            du = exp_boost * (1.0 + vx)
            dv = exp_minus_boost * (1.0 - vx)
            tangent_norm = du * dv - vy * vy - vz * vz
            if du <= 0 or dv <= 0 or tangent_norm <= 0:
                parser.error(f"mapped Earth interpolation is not future timelike in segment {i}")
            max_gamma_cover = max(max_gamma_cover, 0.5 * (du + dv) / math.sqrt(tangent_norm))

    source_psi = -math.log(source_T)  # eta_S=0 in the chosen rapidity gauge.
    witness_psi_residual = mapped[0]["psi_unwrapped"] - source_psi
    terminal_psi_residual = mapped[-1]["psi_unwrapped"] - source_psi - 2 * math.pi * k
    terminal_T_residual = mapped[-1]["T_tilde"] - source_T
    earth_source = str(args.earth_file.relative_to(ROOT) if args.earth_file.is_relative_to(ROOT) else args.earth_file)

    report = {
        "title": "C1 kinematic embedding of the DE441-anchored Earth-center worldline in the Misner cover",
        "status": "continuous timelike worldline embedding in the prescribed flat quotient cover; not a sourced spacetime solution",
        "source": {"earth_file": earth_source, "event": target["name"], "interpolation": "nonuniform cubic Hermite through the annual Earth-center samples; C1 positions and velocities"},
        "assumptions": {"duration_seconds": tau_s, "length_scale_ly": L_ly, "return_winding": k, "source_rapidity_gauge": "eta_S = 0 by a global Lorentz boost", "site_offset": "none; Earth geocenter only", "metric": "flat Misner cover with the deck identification imposed"},
        "endpoint_match": {
            "earth_chord_proper_julian_years": chord,
            "sampled_earth_worldline_proper_julian_years_SR_only": earth_proper,
            "chord_minus_sampled_worldline_seconds_SR_only": (chord - earth_proper) * SECONDS_PER_JULIAN_YEAR,
            "earth_max_sampled_speed_c": max_earth_speed,
            "earth_max_speed_bezier_bound_c": max_earth_speed_bezier_bound,
            "q": q,
            "T_tilde_source": source_T,
            "T_tilde_witness": witness_T,
            "witness_eta_in_source_rapidity_gauge": eta_w,
            "source_image_eta": eta_k,
            "cover_boost_rapidity_magnitude": abs(boost_chi),
            "cover_boost_gamma": gamma,
            "return_geodesic_chord_proper_julian_years": chord,
            "embedded_earth_worldline_proper_julian_years_SR_only": earth_proper,
            "endpoint_vector_cover_coordinate_time_julian_years": q_ct * L_ly,
            "endpoint_vector_cover_spatial_displacement_ly": q_x * L_ly,
            "positive_wedge_certified_from_cubic_null_coordinate_extrema": True,
            "minimum_cover_u_over_L": min_u_all,
            "maximum_cover_v_over_L": max_v_all,
            "minimum_T_tilde_on_nodes_and_segment_scan": min_tilde,
            "maximum_cover_frame_gamma_on_nodes_and_segment_scan": max_gamma_cover,
            "witness_psi_residual_radians": witness_psi_residual,
            "terminal_deck_T_tilde_residual": terminal_T_residual,
            "terminal_deck_psi_residual_radians": terminal_psi_residual,
            "mapped_terminal_event_equals_source_deck_image": abs(terminal_T_residual) < 1e-30 and abs(terminal_psi_residual) < 1e-10,
        },
        "limits": [
            "The Earth data use DE441 Solar-System states plus a local Galactic-motion approximation; the interpolated curve is a kinematic input, not an Earth gravity-field solution.",
            "Proper time is integrated with special-relativistic kinematics only; gravitational clock-rate terms and ancient site orientation are omitted.",
            "The mapped path is the Earth geocenter, not a topocentric witness worldtube or a collision-clear spacecraft route.",
            "The quotient is prescribed. No dark-matter stress-energy, formation mechanism, stability analysis, quantum-field consistency, or photon-source solution is supplied.",
        ],
        "worldline_nodes": mapped,
    }
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main()
