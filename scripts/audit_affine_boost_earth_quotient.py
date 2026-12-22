#!/usr/bin/env python3
"""First-order boost screen for the annual Earth worldtube in the quotient.

The input is the existing JPL Horizons-based fixed-translation scan. A small
Lorentz boost, evaluated to first order about the selected center event, adds
an approximately linear spatial drift across the paired annual interval.
This screen does not replace an exact 4D affine-isometry/event-matching solve.
"""
from __future__ import annotations

import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INPUT = ROOT / "docs/_static/earth-quotient-worldtube-scan.json"
OUTPUT = ROOT / "docs/_static/earth-quotient-affine-boost-screen.json"
C_KM_S = 299_792.458


def norm(v: list[float]) -> float:
    return math.sqrt(sum(x * x for x in v))


def main() -> None:
    data = json.loads(INPUT.read_text())
    rows = data["samples"]
    rows = sorted(rows, key=lambda row: row["offset_from_selected_event_days"])
    times = [row["offset_from_selected_event_days"] * 86_400.0 for row in rows]
    shifts = [row["deck_position_shift_km"] for row in rows]
    center = min(range(len(rows)), key=lambda i: abs(times[i]))
    if center == 0 or center == len(rows) - 1:
        raise ValueError("center event must have samples on both sides")

    # The derivative of the target-to-image displacement is the relative
    # velocity required for tangent matching at the center event.
    dt = times[center + 1] - times[center - 1]
    tangent_drift = [
        (shifts[center + 1][axis] - shifts[center - 1][axis]) / dt
        for axis in range(3)
    ]
    center_shift = shifts[center]

    # Least-squares constant velocity drift, with the intercept freely fit.
    mean_t = sum(times) / len(times)
    mean_shift = [sum(v[axis] for v in shifts) / len(shifts) for axis in range(3)]
    denom = sum((t - mean_t) ** 2 for t in times)
    fitted_drift = [
        sum((times[i] - mean_t) * (shifts[i][axis] - mean_shift[axis])
            for i in range(len(rows))) / denom
        for axis in range(3)
    ]
    fitted_intercept = [mean_shift[axis] - fitted_drift[axis] * mean_t
                        for axis in range(3)]

    translation_residual = [
        norm([shifts[i][axis] - center_shift[axis] for axis in range(3)])
        for i in range(len(rows))
    ]
    tangent_residual = [
        norm([shifts[i][axis] - center_shift[axis] - tangent_drift[axis] * times[i]
              for axis in range(3)])
        for i in range(len(rows))
    ]
    fitted_residual = [
        norm([shifts[i][axis] - fitted_intercept[axis] - fitted_drift[axis] * times[i]
              for axis in range(3)])
        for i in range(len(rows))
    ]

    def stats(values: list[float]) -> dict[str, float]:
        return {
            "max_km": max(values),
            "rms_km": math.sqrt(sum(x * x for x in values) / len(values)),
        }

    output = {
        "title": "First-order affine-boost screen for the annual Earth quotient",
        "input": "earth-quotient-worldtube-scan.json",
        "approximation": "At low relative speed, a Lorentz boost contributes an approximately linear spatial drift on the paired reference time slices. We compare that screen with the fixed-translation residuals.",
        "paired_interval_days": [min(row["offset_from_selected_event_days"] for row in rows),
                                 max(row["offset_from_selected_event_days"] for row in rows)],
        "sample_count": len(rows),
        "center_event_relative_drift_km_s": tangent_drift,
        "center_event_relative_drift_over_c": norm(tangent_drift) / C_KM_S,
        "least_squares_drift_km_s": fitted_drift,
        "least_squares_drift_over_c": norm(fitted_drift) / C_KM_S,
        "difference_between_tangent_and_best_fit_drift_km_s": norm(
            [tangent_drift[i] - fitted_drift[i] for i in range(3)]
        ),
        "fixed_translation_position_residual": stats(translation_residual),
        "center_tangent_matched_linear_boost_position_residual": stats(tangent_residual),
        "best_fit_linear_drift_position_residual": stats(fitted_residual),
        "conclusion": "A single constant translation fails; a first-order constant boost correction cannot both match the center-event tangent and close the full annual Earth worldline. This is not an exact no-go for every affine Lorentz quotient because event-time remapping and the full 4D isometry have not been solved.",
        "limitations": [
            "The input pairs equal target-time offsets with the corresponding deck-image offsets from the translation scan.",
            "The fit is a low-velocity linearized screen, not an exact Lorentz transformation or optimized spacetime event correspondence.",
            "Earth orientation, finite mass distribution, other bodies, metric sourcing, and witness illumination are outside this calculation.",
        ],
    }
    OUTPUT.write_text(json.dumps(output, indent=2) + "\n")
    print(json.dumps(output, indent=2))


if __name__ == "__main__":
    main()
