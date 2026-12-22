#!/usr/bin/env python3
"""Scale audit for the homogeneous Gödel rotating-dust cosmology.

This is not a local density-to-CTC prescription. It converts the exact
homogeneous solution's critical coordinate radius to SI units for chosen
reference densities, using its own required cosmological constant.
"""
from __future__ import annotations

import json
import math
from pathlib import Path

G = 6.67430e-11  # m^3 kg^-1 s^-2
C = 299_792_458.0  # m s^-1
ASINH_ONE = math.asinh(1.0)
OUT = Path(__file__).resolve().parents[1] / "docs/_static/godel-ctc-scale.json"


def scale(rho_kg_m3: float) -> dict[str, float]:
    # In the original Gödel dust solution: 4 pi G rho = Omega^2 and
    # r_c = sqrt(2) asinh(1) c/Omega.
    omega = math.sqrt(4.0 * math.pi * G * rho_kg_m3)
    radius_m = math.sqrt(2.0) * ASINH_ONE * C / omega
    # Lambda in SI geometric units: Lambda = -Omega^2/c^2.
    cosmological_lambda_m2 = -(omega / C) ** 2
    return {
        "dust_density_kg_m3": rho_kg_m3,
        "rotation_rate_rad_s": omega,
        "critical_radius_m": radius_m,
        "critical_radius_km": radius_m / 1e3,
        "critical_radius_au": radius_m / 149_597_870_700.0,
        "required_cosmological_constant_m_minus2": cosmological_lambda_m2,
    }


def main() -> None:
    # Illustrative inputs only: the local halo and Plummer values are not
    # homogeneous Gödel universes and cannot be substituted into its metric.
    local_halo_density = 7.13e-22
    plummer_central_density = 3.233510052e21
    target_radius = 5.0
    target_density = (math.sqrt(2.0) * ASINH_ONE * C) ** 2 / (
        4.0 * math.pi * G * target_radius**2
    )
    result = {
        "model": "homogeneous Gödel rotating-dust solution; scale conversion only",
        "equations": {
            "rotation_rate": "Omega^2 = 4 pi G rho",
            "critical_radius": "r_c = sqrt(2) asinh(1) c / Omega",
            "cosmological_constant": "Lambda = -Omega^2/c^2 = -4 pi G rho/c^2",
        },
        "examples": {
            "illustrative_local_halo_density_not_a_Godel_source": scale(local_halo_density),
            "illustrative_Plummer_central_density_not_a_Godel_source": scale(plummer_central_density),
            "homogeneous_Godel_density_for_5m_critical_radius": scale(target_density),
        },
        "limitations": [
            "The Gödel solution is globally homogeneous and rotating, with a negative cosmological constant fixed by the dust density.",
            "A local halo or inhomogeneous Plummer density does not inherit this critical-radius law.",
            "This calculation does not model a lens, a formation process, an A.R.G.O. metric, or any beacon photon path.",
        ],
    }
    OUT.write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps(result, indent=2))


if __name__ == "__main__":
    main()
