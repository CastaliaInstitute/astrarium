#!/usr/bin/env python3
"""Compute a local-sky screen for the five-minute Bethlehem quotient ray.

This offline calculation uses the checked-in Earth-worldline and Bethlehem
site artifacts. It tests only the direction of one ray in the prescribed flat
covering-space quotient; it is not a sourced metric or a historical sighting.
"""
from __future__ import annotations

import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EARTH_PATH = ROOT / "docs/_static/earth-worldline-intercept.json"
SITE_PATH = ROOT / "docs/_static/bethlehem-site-worldline.json"
OUTPUT_PATH = ROOT / "docs/_static/quotient-beacon-local-sky.json"
C_M_S = 299_792_458.0
KM_PER_LY = 9_460_730_472_580.8
SECONDS_PER_JULIAN_YEAR = 31_557_600.0
LEG_SECONDS = 150.0
ILLUSTRATIVE_WAVELENGTH_M = 550e-9
ILLUSTRATIVE_APERTURE_DIAMETER_M = 7.224
ILLUSTRATIVE_PUPIL_DIAMETER_M = 5e-3
ILLUSTRATIVE_TARGET_IRRADIANCE_W_M2 = 1e-6
LAB_CONE_THRESHOLD_PHOTONS_AT_CORNEA = 203.0
LAB_CONE_THRESHOLD_DURATION_S = 0.034
LAB_CONE_THRESHOLD_PUPIL_DIAMETER_M = 2e-3
LAB_CONE_THRESHOLD_STIMULUS_FWHM_ARCMIN = 1.0
ILLUSTRATIVE_EYE_RESOLUTION_ARCMIN = 1.0
WGS84_FLATTENING = 1.0 / 298.257223563
SIDEREAL_DAY_SECONDS = 86_164.09890369035


def add(a: list[float], b: list[float]) -> list[float]:
    return [x + y for x, y in zip(a, b, strict=True)]


def sub(a: list[float], b: list[float]) -> list[float]:
    return [x - y for x, y in zip(a, b, strict=True)]


def scale(a: list[float], factor: float) -> list[float]:
    return [factor * x for x in a]


def dot(a: list[float], b: list[float]) -> float:
    return sum(x * y for x, y in zip(a, b, strict=True))


def norm(a: list[float]) -> float:
    return math.sqrt(dot(a, a))


def unit(a: list[float]) -> list[float]:
    length = norm(a)
    if length == 0:
        raise ValueError("Cannot normalize a zero vector")
    return [x / length for x in a]


def cross(a: list[float], b: list[float]) -> list[float]:
    return [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ]


def boost_spatial_axis(axis: list[float], beta: list[float], gamma: float) -> tuple[float, list[float]]:
    beta2 = dot(beta, beta)
    beta_dot_axis = dot(beta, axis)
    time_component = gamma * beta_dot_axis
    space_component = [
        axis[i] + ((gamma - 1.0) * beta_dot_axis / beta2) * beta[i]
        for i in range(3)
    ]
    return time_component, space_component


def rotate_about_axis(vector: list[float], axis: list[float], angle: float) -> list[float]:
    cosine, sine = math.cos(angle), math.sin(angle)
    return [
        vector[i] * cosine
        + cross(axis, vector)[i] * sine
        + axis[i] * dot(axis, vector) * (1.0 - cosine)
        for i in range(3)
    ]


def local_direction(
    ray: list[float], velocity_km_s: list[float], axes: dict[str, list[float]]
) -> dict[str, float]:
    beta = [component * 1000.0 / C_M_S for component in velocity_km_s]
    gamma = 1.0 / math.sqrt(1.0 - dot(beta, beta))
    denominator = gamma * (1.0 - dot(beta, ray))
    direction = {}
    for label, axis in axes.items():
        axis_time, axis_space = boost_spatial_axis(axis, beta, gamma)
        direction[label] = (-axis_time + dot(ray, axis_space)) / denominator
    return direction


def main() -> None:
    earth = json.loads(EARTH_PATH.read_text())
    site = json.loads(SITE_PATH.read_text())
    target = next(
        row for row in earth["candidate_events"]
        if row["name"].startswith("6 BCE candidate epoch")
    )
    target_site = site["site_states"]["target"]
    reference_site = site["site_states"]["reference"]

    # Target-minus-present site chord in the declared local Galactic frame.
    geocenter_ly = target["position_relative_to_present_earth_center_ly"]
    site_offset_km = [
        target_site["site_position_relative_to_geocenter_icrf_km"][i]
        - reference_site["site_position_relative_to_geocenter_icrf_km"][i]
        for i in range(3)
    ]
    chord_ly = [geocenter_ly[i] + site_offset_km[i] / KM_PER_LY for i in range(3)]
    chord_length_ly = norm(chord_ly)

    # For n=1 and perfect cancellation, the quotient axis points opposite
    # the modeled present-to-target chord; the residual ray points along it.
    ray_direction = unit([-component for component in chord_ly])
    site_position = target_site["site_position_relative_to_geocenter_icrf_km"]
    radial_up = unit(site_position)
    site_latitude = math.radians(site["site_proxy"]["latitude_deg"])
    # Recover the pole's component transverse to the site radius from
    # r × v_rot. The geodetic latitude and WGS 84 ellipsoid supply its
    # otherwise undetermined radial component.
    pole_transverse = unit(
        cross(site_position, target_site["site_velocity_relative_to_geocenter_icrf_km_s"])
    )
    eccentricity2 = WGS84_FLATTENING * (2.0 - WGS84_FLATTENING)
    geocentric_latitude = math.atan((1.0 - eccentricity2) * math.tan(site_latitude))
    earth_pole = [
        math.sin(geocentric_latitude) * radial_up[i]
        + math.cos(geocentric_latitude) * pole_transverse[i]
        for i in range(3)
    ]
    equatorial_radial = unit(
        [radial_up[i] - math.sin(geocentric_latitude) * earth_pole[i] for i in range(3)]
    )
    geodetic_up = [
        math.cos(site_latitude) * equatorial_radial[i]
        + math.sin(site_latitude) * earth_pole[i]
        for i in range(3)
    ]
    geodetic_east = unit(cross(earth_pole, equatorial_radial))
    geodetic_north = unit(cross(geodetic_up, geodetic_east))
    velocity = target_site["estimated_site_velocity_icrf_km_s"]
    beta_vector = [component * 1000.0 / C_M_S for component in velocity]
    beta2 = dot(beta_vector, beta_vector)
    if beta2 >= 1:
        raise ValueError("Observer velocity must be subluminal")
    gamma = 1.0 / math.sqrt(1.0 - beta2)

    axes = {"east": geodetic_east, "north": geodetic_north, "up": geodetic_up}
    leg_ly = LEG_SECONDS / SECONDS_PER_JULIAN_YEAR
    lookback_years = float(target["lookback_julian_years"])
    quotient_shift_years = lookback_years + leg_ly
    quotient_length_ly = chord_length_ly + leg_ly
    local_photon_propagation_enu = local_direction(ray_direction, velocity, axes)
    # A sky position points from the observer back toward the source, opposite
    # the future-directed photon momentum measured in the local frame.
    local_sky_enu = {label: -component for label, component in local_photon_propagation_enu.items()}
    denominator = gamma * (1.0 - dot(beta_vector, ray_direction))
    n_east, n_north, n_up = local_sky_enu["east"], local_sky_enu["north"], local_sky_enu["up"]
    local_direction_norm = norm([n_east, n_north, n_up])
    altitude = math.degrees(math.asin(max(-1.0, min(1.0, n_up))))
    azimuth = math.degrees(math.atan2(n_east, n_north)) % 360.0

    # Keep the earlier spherical/radial result as a comparison value.
    radial_beta_dot = dot(beta_vector, radial_up)
    radial_time = gamma * radial_beta_dot
    radial_space = [
        radial_up[i]
        + ((gamma - 1.0) * radial_beta_dot / beta2) * beta_vector[i]
        for i in range(3)
    ]
    radial_num = -radial_time + dot(ray_direction, radial_space)
    radial_photon_altitude = math.degrees(
        math.asin(
            max(
                -1.0,
                min(1.0, radial_num / denominator),
            )
        )
    )
    radial_altitude = -radial_photon_altitude

    # Sweep one rigid sidereal rotation while holding the inertial ray and
    # geocenter velocity fixed. This estimates the geometric visibility
    # window without assigning the narrative an observation time.
    rotation_velocity = target_site["site_velocity_relative_to_geocenter_icrf_km_s"]
    geocenter_velocity = [velocity[i] - rotation_velocity[i] for i in range(3)]
    samples = 1440
    visible_count = 0
    sampled_altitudes = []
    for sample in range(samples):
        angle = 2.0 * math.pi * sample / samples
        sample_axes = {
            label: rotate_about_axis(axis, earth_pole, angle)
            for label, axis in axes.items()
        }
        sample_rotation_velocity = rotate_about_axis(rotation_velocity, earth_pole, angle)
        sample_velocity = [geocenter_velocity[i] + sample_rotation_velocity[i] for i in range(3)]
        sample_propagation = local_direction(ray_direction, sample_velocity, sample_axes)
        sample_direction = {label: -component for label, component in sample_propagation.items()}
        sample_altitude = math.degrees(
            math.asin(max(-1.0, min(1.0, sample_direction["up"])))
        )
        sampled_altitudes.append(sample_altitude)
        visible_count += sample_altitude > 0.0
    visibility_fraction = visible_count / samples
    visibility_hours = visibility_fraction * SIDEREAL_DAY_SECONDS / 3600.0
    # A horizon sweep alone is not an arrival window for one fixed quotient
    # and source event. Re-solve the null condition against the moving site
    # worldline while keeping the deck translation fixed at its selected
    # endpoint value.
    omega_earth = 2.0 * math.pi / SIDEREAL_DAY_SECONDS
    initial_chord_km = scale(chord_ly, KM_PER_LY)
    quotient_translation_km = scale(ray_direction, quotient_length_ly * KM_PER_LY)

    def fixed_quotient_endpoint(delta_seconds: float) -> tuple[float, list[float]]:
        rotated_site = rotate_about_axis(
            site_position, earth_pole, omega_earth * delta_seconds
        )
        geocenter_displacement = scale(geocenter_velocity, delta_seconds)
        chord_at_event = add(
            initial_chord_km,
            add(geocenter_displacement, sub(rotated_site, site_position)),
        )
        image_residual = add(chord_at_event, quotient_translation_km)
        cover_time_seconds = LEG_SECONDS + delta_seconds
        return norm(image_residual) - C_M_S / 1000.0 * cover_time_seconds, image_residual

    lower_delta = -LEG_SECONDS + 1e-6
    upper_delta = SIDEREAL_DAY_SECONDS
    lower_value, _ = fixed_quotient_endpoint(lower_delta)
    upper_value, _ = fixed_quotient_endpoint(upper_delta)
    if lower_value <= 0.0 or upper_value >= 0.0:
        raise ValueError("Could not bracket the fixed-quotient moving-site null intercept")
    for _ in range(100):
        midpoint = 0.5 * (lower_delta + upper_delta)
        midpoint_value, _ = fixed_quotient_endpoint(midpoint)
        if midpoint_value > 0.0:
            lower_delta = midpoint
        else:
            upper_delta = midpoint
    null_intercept_delta_seconds = 0.5 * (lower_delta + upper_delta)
    null_residual_km, null_endpoint_vector_km = fixed_quotient_endpoint(
        null_intercept_delta_seconds
    )
    null_propagation_direction = unit(null_endpoint_vector_km)
    intercept_rotation_angle = omega_earth * null_intercept_delta_seconds
    intercept_axes = {
        label: rotate_about_axis(axis, earth_pole, intercept_rotation_angle)
        for label, axis in axes.items()
    }
    intercept_rotation_velocity = rotate_about_axis(
        rotation_velocity, earth_pole, intercept_rotation_angle
    )
    intercept_velocity = add(geocenter_velocity, intercept_rotation_velocity)
    intercept_photon_direction = local_direction(
        null_propagation_direction, intercept_velocity, intercept_axes
    )
    intercept_sky_direction = {
        label: -component for label, component in intercept_photon_direction.items()
    }
    intercept_altitude = math.degrees(
        math.asin(max(-1.0, min(1.0, intercept_sky_direction["up"])))
    )
    intercept_azimuth = math.degrees(
        math.atan2(intercept_sky_direction["east"], intercept_sky_direction["north"])
    ) % 360.0
    maximum_site_speed_bound_km_s = norm(geocenter_velocity) + norm(rotation_velocity)
    cross_track_limit_km = C_M_S * LEG_SECONDS / 1000.0
    axis_tolerance_arcsec = math.degrees(math.asin(cross_track_limit_km / (chord_length_ly * KM_PER_LY))) * 3600.0
    one_arcsec_leg_seconds = (
        chord_length_ly
        * math.sin(math.radians(1.0 / 3600.0))
        * SECONDS_PER_JULIAN_YEAR
    )
    tangent_east = unit(
        [geodetic_east[i] - dot(geodetic_east, ray_direction) * ray_direction[i]
         for i in range(3)]
    )
    tangent_orthogonal = unit(cross(ray_direction, tangent_east))
    # Formal flat 3+1D point-pulse support check on the same translation
    # quotient. A massless retarded Green function in 3+1 Minkowski space is
    # supported on the null cone, unlike the 1+1D scalar diagnostic below.
    # The axis is aligned so the n=1 image is exactly the selected 150 s ray.
    windings_to_screen = (0, 1, 2)
    quotient_images = []
    for winding in windings_to_screen:
        image_time_years = winding * quotient_shift_years - lookback_years
        image_position = [
            chord_ly[i] + winding * quotient_length_ly * ray_direction[i]
            for i in range(3)
        ]
        image_distance_ly = norm(image_position)
        interval_ly2 = image_time_years**2 - image_distance_ly**2
        if image_time_years <= 0.0:
            classification = "past-directed image; no retarded contribution"
        elif abs(interval_ly2) < 1.0e-10:
            classification = "future-null image; contributes to the flat retarded point-pulse kernel"
        elif interval_ly2 > 0.0:
            classification = "future-timelike image; no flat 3+1D massless Green-function support"
        else:
            classification = "spacelike image; no retarded contribution"
        quotient_images.append({
            "integer_winding": winding,
            "cover_time_from_source_years": image_time_years,
            "cover_distance_from_source_lightyears": image_distance_ly,
            "minkowski_interval_squared_ly2": interval_ly2,
            "classification": classification,
        })
    second_real_null_winding = (
        lookback_years**2 - chord_length_ly**2
    ) / (quotient_shift_years**2 - quotient_length_ly**2)
    second_real_null_time_years = (
        second_real_null_winding * quotient_shift_years - lookback_years
    )

    def retuned_axis_case(error_arcsec: float, tangent: list[float]) -> dict[str, object]:
        angle = math.radians(error_arcsec / 3600.0)
        axis = unit([
            math.cos(angle) * ray_direction[i] + math.sin(angle) * tangent[i]
            for i in range(3)
        ])
        parallel = dot(chord_ly, axis)
        cross_track = [chord_ly[i] - parallel * axis[i] for i in range(3)]
        cross_track_ly = norm(cross_track)
        cross_track_seconds = cross_track_ly * SECONDS_PER_JULIAN_YEAR
        case: dict[str, object] = {
            "axis_misalignment_arcsec": error_arcsec,
            "quotient_axis_icrf": axis,
            "cross_track_miss_km": cross_track_ly * KM_PER_LY,
            "minimum_one_leg_time_seconds": cross_track_seconds,
        }
        if cross_track_ly > leg_ly:
            case["five_minute_route_feasible"] = False
            case["reason"] = "Cross-track distance alone exceeds the 150-second null-leg budget."
            return case
        parallel_residual_ly = math.sqrt(max(0.0, leg_ly**2 - cross_track_ly**2))
        quotient_length_ly = -parallel + parallel_residual_ly
        residual = [chord_ly[i] + quotient_length_ly * axis[i] for i in range(3)]
        computed_leg_seconds = norm(residual) * SECONDS_PER_JULIAN_YEAR
        photon_direction = unit(residual)
        local_photon = local_direction(photon_direction, velocity, axes)
        local = {label: -component for label, component in local_photon.items()}
        generator_interval_ly2 = quotient_length_ly**2 - quotient_shift_years**2
        timelike_generator = generator_interval_ly2 < 0.0
        case.update({
            "five_minute_route_feasible": True,
            "retuned_quotient_length_ly": quotient_length_ly,
            "parallel_residual_seconds": parallel_residual_ly * SECONDS_PER_JULIAN_YEAR,
            "endpoint_residual_norm_ly": norm(residual),
            "computed_one_leg_seconds": computed_leg_seconds,
            "computed_paired_round_trip_seconds": 2.0 * computed_leg_seconds,
            "scene_photon_propagation_direction_icrf": photon_direction,
            "local_scene_photon_propagation_direction_enu": local_photon,
            "apparent_scene_source_direction_enu": local,
            "apparent_source_azimuth_deg": math.degrees(math.atan2(local["east"], local["north"])) % 360.0,
            "apparent_source_altitude_deg": math.degrees(math.asin(max(-1.0, min(1.0, local["up"])))),
            "scene_ray_angle_from_quotient_axis_deg": math.degrees(
                math.asin(min(1.0, cross_track_ly / leg_ly))
            ),
            "identification_time_shift_years": quotient_shift_years,
            "identification_spatial_shift_length_ly": quotient_length_ly,
            "identification_generator_interval_ly2_c_equals_1": generator_interval_ly2,
            "identification_generator_timelike": timelike_generator,
            "closed_timelike_curves_everywhere_in_translation_quotient": timelike_generator,
            "proper_time_per_identification_years": math.sqrt(-generator_interval_ly2) if timelike_generator else None,
            "time_shift_over_spatial_shift_over_c": quotient_shift_years / quotient_length_ly,
        })
        return case

    def maximum_altitude_axis_case(error_arcsec: float) -> dict[str, object]:
        angular_samples = 720
        step = 2.0 * math.pi / angular_samples
        evaluated = [
            retuned_axis_case(
                error_arcsec,
                add(
                    scale(tangent_east, math.cos(index * step)),
                    scale(tangent_orthogonal, math.sin(index * step)),
                ),
            )
            for index in range(angular_samples)
        ]
        best_index = max(
            range(angular_samples),
            key=lambda index: evaluated[index].get("apparent_source_altitude_deg", -90.0),
        )
        left = (best_index - 1) * step
        right = (best_index + 1) * step
        golden = (math.sqrt(5.0) - 1.0) / 2.0
        x1 = right - golden * (right - left)
        x2 = left + golden * (right - left)

        def evaluate_phase(phase: float) -> dict[str, object]:
            tangent = add(
                scale(tangent_east, math.cos(phase)),
                scale(tangent_orthogonal, math.sin(phase)),
            )
            return retuned_axis_case(error_arcsec, tangent)

        y1 = evaluate_phase(x1)
        y2 = evaluate_phase(x2)
        for _ in range(48):
            alt1 = float(y1.get("apparent_source_altitude_deg", -90.0))
            alt2 = float(y2.get("apparent_source_altitude_deg", -90.0))
            if alt1 < alt2:
                left, x1, y1 = x1, x2, y2
                x2 = left + golden * (right - left)
                y2 = evaluate_phase(x2)
            else:
                right, x2, y2 = x2, x1, y1
                x1 = right - golden * (right - left)
                y1 = evaluate_phase(x1)
        refined = y1 if float(y1.get("apparent_source_altitude_deg", -90.0)) >= float(y2.get("apparent_source_altitude_deg", -90.0)) else y2
        coarse = evaluated[best_index]
        return refined if float(refined.get("apparent_source_altitude_deg", -90.0)) >= float(coarse.get("apparent_source_altitude_deg", -90.0)) else coarse

    visibility_axis_lower_arcsec = 0.0
    visibility_axis_upper_arcsec = axis_tolerance_arcsec * (1.0 - 1e-10)
    upper_visibility_case = maximum_altitude_axis_case(visibility_axis_upper_arcsec)
    if float(upper_visibility_case.get("apparent_source_altitude_deg", -90.0)) >= 0.0:
        for _ in range(40):
            middle_axis_arcsec = 0.5 * (
                visibility_axis_lower_arcsec + visibility_axis_upper_arcsec
            )
            middle_case = maximum_altitude_axis_case(middle_axis_arcsec)
            if float(middle_case.get("apparent_source_altitude_deg", -90.0)) >= 0.0:
                visibility_axis_upper_arcsec = middle_axis_arcsec
                upper_visibility_case = middle_case
            else:
                visibility_axis_lower_arcsec = middle_axis_arcsec
        minimum_visible_axis_case = maximum_altitude_axis_case(
            visibility_axis_upper_arcsec
        )
        visibility_axis_status = "horizon crossing found within the 150-second timing cone"
    else:
        minimum_visible_axis_case = None
        visibility_axis_status = "no horizon-visible direction within the 150-second timing cone"

    axis_tolerance_cases = {}
    for label, tangent in (
        ("toward_projected_local_east", tangent_east),
        ("orthogonal_tangent", tangent_orthogonal),
    ):
        axis_tolerance_cases[label] = [
            retuned_axis_case(axis_tolerance_arcsec * fraction, tangent)
            for fraction in (0.0, 0.25, 0.5, 0.75, 0.999)
        ]
    one_arcsecond_cases = {
        label: retuned_axis_case(1.0, tangent)
        for label, tangent in (
            ("toward_projected_local_east", tangent_east),
            ("orthogonal_tangent", tangent_orthogonal),
        )
    }

    flat_leg_distance_m = C_M_S * LEG_SECONDS
    airy_angle_rad = 1.22 * ILLUSTRATIVE_WAVELENGTH_M / ILLUSTRATIVE_APERTURE_DIAMETER_M
    pupil_radius_m = ILLUSTRATIVE_PUPIL_DIAMETER_M / 2.0
    pupil_acceptance_angle_rad = math.atan(pupil_radius_m / flat_leg_distance_m)
    target_irradiance = ILLUSTRATIVE_TARGET_IRRADIANCE_W_M2
    pupil_area_m2 = math.pi * pupil_radius_m**2
    received_power_w = target_irradiance * pupil_area_m2
    photon_energy_j = 6.62607015e-34 * C_M_S / ILLUSTRATIVE_WAVELENGTH_M
    received_photon_rate_s = received_power_w / photon_energy_j
    isotropic_source_power_w = 4.0 * math.pi * flat_leg_distance_m**2 * target_irradiance
    lab_threshold_pupil_area_m2 = math.pi * (LAB_CONE_THRESHOLD_PUPIL_DIAMETER_M / 2.0)**2
    lab_threshold_energy_j = LAB_CONE_THRESHOLD_PHOTONS_AT_CORNEA * photon_energy_j
    lab_threshold_cornea_power_w = lab_threshold_energy_j / LAB_CONE_THRESHOLD_DURATION_S
    lab_threshold_irradiance_w_m2 = lab_threshold_cornea_power_w / lab_threshold_pupil_area_m2
    lab_threshold_isotropic_power_w = 4.0 * math.pi * flat_leg_distance_m**2 * lab_threshold_irradiance_w_m2
    transmitter_radius_m = ILLUSTRATIVE_APERTURE_DIAMETER_M / 2.0
    pupil_to_airy_radius_ratio = pupil_radius_m / (flat_leg_distance_m * airy_angle_rad)
    airy_centered_pupil_fraction = (
        math.pi * transmitter_radius_m**2 * lab_threshold_pupil_area_m2
        / (ILLUSTRATIVE_WAVELENGTH_M**2 * flat_leg_distance_m**2)
    )
    airy_lab_threshold_source_power_w = lab_threshold_cornea_power_w / airy_centered_pupil_fraction
    apparent_source_angle_rad = ILLUSTRATIVE_APERTURE_DIAMETER_M / flat_leg_distance_m
    apparent_source_angle_arcsec = math.degrees(apparent_source_angle_rad) * 3600.0
    eye_resolution_angle_arcsec = ILLUSTRATIVE_EYE_RESOLUTION_ARCMIN * 60.0
    receiver_aperture_for_rayleigh_resolution_m = (
        1.22 * ILLUSTRATIVE_WAVELENGTH_M / apparent_source_angle_rad
    )
    result = {
        "title": "Local sky direction for the five-minute Bethlehem quotient-ray screen",
        "inputs": {
            "earth_worldline_artifact": "earth-worldline-intercept.json",
            "site_worldline_artifact": "bethlehem-site-worldline.json",
            "target_event": target["calendar_tdb"],
            "reference_event": earth["reference_event"]["calendar_tdb"],
            "site_proxy": site["site_proxy"],
            "leg_seconds": LEG_SECONDS,
        },
        "route_screen": {
            "target_minus_present_site_chord_ly": chord_ly,
            "chord_length_ly": chord_length_ly,
            "flat_cover_ray_direction_icrf": ray_direction,
            "one_leg_light_time_seconds": LEG_SECONDS,
            "quotient_spatial_shift_length_ly": quotient_length_ly,
            "quotient_time_shift_julian_years": quotient_shift_years,
            "quotient_ratio_delta_over_L_over_c": quotient_shift_years / quotient_length_ly,
        },
        "flat_3plus1_point_pulse_image_support": {
            "model": "formal method-of-images support check for a massless retarded Green function on the aligned flat translation quotient; not a globally defined propagator on the CTC quotient or a sourced dark-matter metric",
            "covering_space_green_support": "exactly null-separated events in 3+1D Minkowski space (Huygens form); Maxwell's Lorenz-gauge potential has the same support in this flat test",
            "integer_winding_samples": quotient_images,
            "second_real_null_winding": second_real_null_winding,
            "second_real_null_cover_time_years": second_real_null_time_years,
            "second_real_null_root_direction": "past-directed non-integer root; not a retarded image",
            "second_real_root_is_integer_image": abs(second_real_null_winding-round(second_real_null_winding)) < 1.0e-10,
            "all_integer_winding_classification_for_aligned_case": "n<=0 images are not future-directed; n=1 is the selected future-null ray; n>=2 are future-timelike because t_n-r_n=(n-1)(lookback-chord)>0 and therefore do not contribute to the flat 3+1D null-supported kernel",
            "scope": "This corrects neither the 1+1D toy nor the unsolved curved-space Maxwell problem. Curvature tails, finite sources, polarization, global consistency, and the CTC quotient's lack of a unique retarded ordering remain unresolved.",
        },
        "observer_frame_screen": {
            "estimated_target_site_velocity_icrf_km_s": velocity,
            "beta_vector": beta_vector,
            "radial_up_icrf": radial_up,
            "reconstructed_earth_pole_icrf": earth_pole,
            "geodetic_up_icrf_wgs84": geodetic_up,
            "geodetic_east_icrf_wgs84": geodetic_east,
            "geodetic_north_icrf_wgs84": geodetic_north,
            "local_photon_propagation_direction_enu": local_photon_propagation_enu,
            "apparent_source_direction_enu": local_sky_enu,
            "apparent_source_direction_norm": local_direction_norm,
            "azimuth_clockwise_from_geodetic_north_deg": azimuth,
            "local_source_up_component": n_up,
            "local_photon_propagation_up_component": local_photon_propagation_enu["up"],
            "altitude_above_wgs84_geodetic_horizon_deg": altitude,
            "photon_propagation_altitude_above_wgs84_tangent_plane_deg": -altitude,
            "altitude_above_geocentric_radial_horizon_deg": radial_altitude,
            "geodetic_minus_radial_altitude_deg": altitude - radial_altitude,
        },
        "five_minute_axis_alignment_sensitivity": {
            "leg_time_target_seconds": LEG_SECONDS,
            "cross_track_limit_km_with_axial_component_retuned": cross_track_limit_km,
            "maximum_axis_misalignment_arcsec_with_axial_component_retuned": axis_tolerance_arcsec,
            "one_arcsecond_misalignment_minimum_leg_seconds_if_axially_retuned": one_arcsec_leg_seconds,
            "one_arcsecond_misalignment_minimum_two_way_seconds_if_axially_retuned": 2.0 * one_arcsec_leg_seconds,
            "assumption": "The along-axis quotient length is reoptimized to remove the parallel residual; the remaining miss is cross-track only.",
        },
        "endpoint_constrained_axis_error_sweep": {
            "tangent_basis": {
                "toward_projected_local_east": tangent_east,
                "orthogonal_tangent": tangent_orthogonal,
            },
            "sub_tolerance_cases": axis_tolerance_cases,
            "one_arcsecond_cases": one_arcsecond_cases,
            "assumption": "For each perturbed quotient axis, retune its length so the full source-to-target residual is exactly 150 light-seconds when possible. The photon-propagation direction is the normalized endpoint residual, not the quotient-axis direction; the apparent source direction at reception is its opposite in the local observer frame.",
        },
        "minimum_horizon_visible_retuned_axis": {
            "status": visibility_axis_status,
            "minimum_axis_misalignment_arcsec": visibility_axis_upper_arcsec if minimum_visible_axis_case is not None else None,
            "maximum_timing_cone_axis_misalignment_arcsec": axis_tolerance_arcsec,
            "fraction_of_timing_cone_radius": visibility_axis_upper_arcsec / axis_tolerance_arcsec if minimum_visible_axis_case is not None else None,
            "apparent_source_azimuth_deg": minimum_visible_axis_case.get("apparent_source_azimuth_deg") if minimum_visible_axis_case is not None else None,
            "apparent_source_altitude_deg": minimum_visible_axis_case.get("apparent_source_altitude_deg") if minimum_visible_axis_case is not None else None,
            "retuned_quotient_length_ly": minimum_visible_axis_case.get("retuned_quotient_length_ly") if minimum_visible_axis_case is not None else None,
            "computed_one_leg_seconds": minimum_visible_axis_case.get("computed_one_leg_seconds") if minimum_visible_axis_case is not None else None,
            "quotient_axis_icrf": minimum_visible_axis_case.get("quotient_axis_icrf") if minimum_visible_axis_case is not None else None,
            "apparent_source_direction_enu": minimum_visible_axis_case.get("apparent_scene_source_direction_enu") if minimum_visible_axis_case is not None else None,
            "optimization": "For each axis error, maximize apparent altitude over all azimuths in the tangent plane using a 720-point periodic scan followed by golden-section refinement; bisect the error radius to the first horizon crossing.",
            "scope": "Each retuned axis/length defines a different translation quotient while targeting the same placeholder witness event. This is a geometric feasibility result, not a steerable drive or a global source-consistency solution.",
        },
        "flat_cover_finite_beam_scale": {
            "path_length_m": flat_leg_distance_m,
            "illustrative_wavelength_m": ILLUSTRATIVE_WAVELENGTH_M,
            "illustrative_circular_aperture_diameter_m": ILLUSTRATIVE_APERTURE_DIAMETER_M,
            "airy_first_null_half_angle_rad": airy_angle_rad,
            "airy_first_null_footprint_radius_km_without_lensing": flat_leg_distance_m * math.tan(airy_angle_rad) / 1000.0,
            "illustrative_witness_pupil_diameter_m": ILLUSTRATIVE_PUPIL_DIAMETER_M,
            "pupil_radius_angular_acceptance_rad": pupil_acceptance_angle_rad,
            "pupil_radius_angular_acceptance_microarcsec": math.degrees(pupil_acceptance_angle_rad) * 3_600_000_000.0,
            "diffraction_limited_aperture_diameter_for_pupil_radius_m": 1.22 * ILLUSTRATIVE_WAVELENGTH_M / pupil_acceptance_angle_rad,
            "uniform_circular_aperture_on_axis_irradiance_per_watt_w_m2_per_w": (
                math.pi * transmitter_radius_m**2
                / (ILLUSTRATIVE_WAVELENGTH_M**2 * flat_leg_distance_m**2)
            ),
            "centered_2mm_pupil_power_fraction_small_pupil_airy_approx": airy_centered_pupil_fraction,
            "2mm_pupil_radius_over_airy_first_null_radius": pupil_to_airy_radius_ratio,
            "source_power_for_lab_threshold_energy_in_centered_2mm_pupil_w": airy_lab_threshold_source_power_w,
            "source_energy_for_lab_threshold_stimulus_duration_j": airy_lab_threshold_source_power_w * LAB_CONE_THRESHOLD_DURATION_S,
            "airy_first_null_half_angle_arcsec": math.degrees(airy_angle_rad) * 3600.0,
            "apparent_angular_diameter_of_7_224m_source_arcsec": apparent_source_angle_arcsec,
            "apparent_angular_diameter_of_7_224m_source_microarcsec": apparent_source_angle_arcsec * 1e6,
            "idealized_eye_resolution_arcmin": ILLUSTRATIVE_EYE_RESOLUTION_ARCMIN,
            "eye_resolution_to_source_diameter_ratio": eye_resolution_angle_arcsec / apparent_source_angle_arcsec,
            "diffraction_limited_receiver_aperture_to_resolve_source_m": receiver_aperture_for_rayleigh_resolution_m,
            "interpretation": "The 4.18 km Airy radius is the outgoing beam footprint at the target plane; the apparent 7.224 m source angle is a separate image-resolution question. A 1-arcmin eye-resolution reference cannot resolve this source; it would appear point-like even if detectable.",
            "assumption": "Fraunhofer circular-aperture Airy scale in an otherwise flat 150-second covering-space leg. The 7.224 m aperture is only a dome-scale proxy, not an optical transmitter specification. The 5 mm pupil is an illustrative receiver aperture. Gravitational focusing, aberrations, source radiance, photon count, and a solved endoscope metric are not included.",
        },
        "unfocused_isotropic_beacon_budget": {
            "model": "Isotropic point source in flat space, no lensing, no extinction; solves an illustrative irradiance at the witness",
            "target_irradiance_w_m2": target_irradiance,
            "illustrative_pupil_diameter_m": ILLUSTRATIVE_PUPIL_DIAMETER_M,
            "pupil_area_m2": pupil_area_m2,
            "received_optical_power_w": received_power_w,
            "illustrative_wavelength_m": ILLUSTRATIVE_WAVELENGTH_M,
            "photon_energy_j": photon_energy_j,
            "received_photons_per_second": received_photon_rate_s,
            "required_isotropic_source_power_w": isotropic_source_power_w,
            "required_isotropic_source_energy_per_150_s_leg_j": isotropic_source_power_w * LEG_SECONDS,
            "assumption": "The irradiance is a user-visible scale input, not a validated human visual threshold. This applies inverse-square spreading to an isotropic emitter; a beam, optical system, gravitational caustic, redshift, or extinction changes the transfer and must be modeled separately. No beacon power source or global time-machine metric is implied.",
            "laboratory_cone_threshold_comparison": {
                "study": "Koenig and Hofer (2011), The absolute threshold of cone vision, Journal of Vision 11(1):21, doi:10.1167/11.1.21",
                "threshold_photons_at_cornea": LAB_CONE_THRESHOLD_PHOTONS_AT_CORNEA,
                "stimulus_wavelength_nm": ILLUSTRATIVE_WAVELENGTH_M * 1e9,
                "stimulus_duration_s": LAB_CONE_THRESHOLD_DURATION_S,
                "stimulus_fwhm_arcmin": LAB_CONE_THRESHOLD_STIMULUS_FWHM_ARCMIN,
                "experimental_artificial_pupil_diameter_m": LAB_CONE_THRESHOLD_PUPIL_DIAMETER_M,
                "threshold_energy_at_cornea_j": lab_threshold_energy_j,
                "equivalent_irradiance_at_experimental_pupil_w_m2": lab_threshold_irradiance_w_m2,
                "isotropic_source_power_at_150_second_flat_range_w": lab_threshold_isotropic_power_w,
                "isotropic_energy_in_threshold_duration_j": lab_threshold_isotropic_power_w * LAB_CONE_THRESHOLD_DURATION_S,
                "scope": "Optimized, dark-adapted laboratory detection of a tiny brief foveal cone stimulus; not a naked-eye threshold for recognition, apparent shape, outdoor background, or historical detection. The study used a 2 mm artificial pupil; the irradiance conversion is an ideal uniform-pupil estimate.",
            },
        },
        "one_sidereal_day_visibility_sweep": {
            "assumed_sidereal_day_seconds": SIDEREAL_DAY_SECONDS,
            "samples": samples,
            "step_seconds": SIDEREAL_DAY_SECONDS / samples,
            "fraction_above_geometric_horizon": visibility_fraction,
            "hours_above_geometric_horizon_per_sidereal_day": visibility_hours,
            "minimum_altitude_deg": min(sampled_altitudes),
            "maximum_altitude_deg": max(sampled_altitudes),
            "assumptions": "Rigid rotation of the reconstructed WGS 84 local basis and site rotational velocity around the reconstructed pole; fixed inertial ray and geocenter velocity.",
        },
        "fixed_quotient_moving_site_intercept": {
            "model": "Flat covering-space null condition for the same fixed n=1 deck translation and A.R.G.O. source event, intersected with a rigidly rotating, linearly translating site worldline",
            "equation": "|d(delta_t)+L_vector| = c*(150 s + delta_t), with d(delta_t) formed from the modeled geocenter velocity and rigid site rotation",
            "unique_future_null_intercept_in_one_sidereal_day": True,
            "intercept_offset_from_placeholder_target_event_seconds": null_intercept_delta_seconds,
            "future_cover_flight_time_seconds": LEG_SECONDS + null_intercept_delta_seconds,
            "null_condition_residual_km": null_residual_km,
            "apparent_source_azimuth_deg_at_intercept": intercept_azimuth,
            "apparent_source_altitude_deg_at_intercept": intercept_altitude,
            "maximum_modeled_site_speed_bound_km_s": maximum_site_speed_bound_km_s,
            "null_condition_derivative_upper_bound_km_s": maximum_site_speed_bound_km_s - C_M_S / 1000.0,
            "interpretation": "The fixed quotient and fixed source event select one null reception event on this subluminal site worldline, not a multi-hour reception window. The sidereal horizon sweep is only a geometric orientation envelope; changing the target event requires re-solving or retuning the endpoint connection.",
            "limitations": "Rigid Earth rotation and constant geocenter velocity only; no precession, nutation, Earth-orientation covariance, terrain, atmosphere, witness gaze, or sourced chronology-changing metric.",
        },
        "limits": [
            "The target date and 00:00 TDB local time are computational placeholders, not a recovered sighting time.",
            "The observer is a Bethlehem city-center proxy reused at the reference and target events, not an identified A.R.G.O. site or historical witness.",
            "The local-up axis uses a reconstructed WGS 84 ellipsoid normal; the Horizons-derived ancient Earth orientation and site solution are not validated at this epoch.",
            "This is a flat-cover tangent calculation in an imposed translation quotient. It supplies no dark-matter source, physical metric, or Maxwell field.",
            "Terrain, atmosphere, buildings, observer gaze, source aperture, radiance, and detection probability are not modeled.",
            "The finite-beam figure is a flat-space optical scale comparison, not a prediction for the dark-matter endoscope or the imposed quotient's physical optics.",
            "The daily sweep gives a geometric visibility fraction, not a historical observation time or a forecast for the uncertain Star narrative.",
            "The horizon fraction is not an arrival-duration prediction for one fixed quotient: a moving-witness null-intercept solve yields a single reception event for the fixed source and deck map.",
        ],
    }
    OUTPUT_PATH.write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps(result["observer_frame_screen"], indent=2))
    print(f"Wrote {OUTPUT_PATH.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
