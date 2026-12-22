#!/usr/bin/env python3
"""Resample the public Orion dust reconstruction into the flight coordinate frame."""
import gzip
import json
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

import numpy as np
from astropy.coordinates import SkyCoord
from astropy.io import fits
from scipy.ndimage import map_coordinates

ROOT = Path(__file__).resolve().parents[1]
ARTIFACT = ROOT / "artifacts/roman-orion"
ARCHIVE = ROOT / "data/orion-cloud/Dharmawardena-Orion.zip"
GRID = (132, 132, 188)
LOWER_PC = (-66, -66, -115)
UPPER_PC = (66, 66, 73)


def main():
    field = json.loads((ARTIFACT / "roman-f213-flight.json").read_text())
    ra, dec = np.deg2rad(field["center"])
    radial = np.array([np.cos(dec)*np.cos(ra), np.cos(dec)*np.sin(ra), np.sin(dec)])
    west = np.array([np.sin(ra), -np.cos(ra), 0])
    north = np.array([-np.sin(dec)*np.cos(ra), -np.sin(dec)*np.sin(ra), np.cos(dec)])
    axes = [
        lo + (np.arange(n) + 0.5) * (hi - lo) / n
        for lo, hi, n in zip(LOWER_PC, UPPER_PC, GRID)
    ]
    z, y, x = np.meshgrid(*axes[::-1], indexing="ij", sparse=True)
    position = (field["nominalDistancePc"] - z)[..., None] * radial + x[..., None] * west + y[..., None] * north
    galactic = SkyCoord(*np.moveaxis(position, -1, 0), representation_type="cartesian", unit="pc", frame="icrs").galactic

    baseline = 0.003
    with ZipFile(ARCHIVE) as archive:
        bounds = [
            np.load(BytesIO(archive.read(f"Orion/Density_Cart300grid/{axis}_bounds_pred.pkl.npy")),
                    allow_pickle=False)
            for axis in "xyz"
        ]
        with fits.open(BytesIO(archive.read("Orion/Orion_Dendrogram.fits"))) as dune:
            # The FITS DATA extension stores log10 of the median density cube.
            log_density = dune["DATA"].data
            expected = tuple(len(edges) - 1 for edges in bounds)
            if log_density.shape != expected:
                raise ValueError(f"Unexpected Orion density cube shape {log_density.shape}")
            indices = [
                (value - edges[0]) / (edges[1] - edges[0]) - 0.5
                for value, edges in zip(galactic.cartesian.xyz.to_value("pc"), bounds)
            ]
            floor = np.log10(baseline)
            log_density = np.where(np.isfinite(log_density), log_density, floor)
            log_sample = map_coordinates(log_density, indices, order=1, mode="constant", cval=floor)

    # Display dense structures against the smooth diffuse baseline. Roll off
    # the finite download and viewing bounds over several parsecs.
    signal = np.sqrt(np.clip((np.power(10., log_sample) - baseline) / 0.060, 0, 1))
    taper = np.ones(signal.shape, dtype=np.float32)
    for coords, lo, hi in zip((x, y, z), LOWER_PC, UPPER_PC):
        edge = np.clip(np.minimum(coords - lo, hi - coords) / 12, 0, 1)
        taper *= edge**2 * (3 - 2*edge)
    for idx, size in zip(indices, expected):
        edge = np.clip(np.minimum(idx, size - 1 - idx) / 12, 0, 1)
        taper *= edge**2 * (3 - 2*edge)
    output = np.rint(255 * signal * taper).astype(np.uint8)
    (ARTIFACT / "orion-dust.gz").write_bytes(gzip.compress(output.tobytes(), mtime=0))
    metadata = {
        "grid": GRID, "lowerPc": LOWER_PC, "upperPc": UPPER_PC,
        "layout": "R8, x fastest westward, y northward, z toward Earth; gzip",
        "source": "https://doi.org/10.5281/zenodo.7061955",
        "citation": "Dharmawardena et al. (2023), MNRAS 519, 228–247",
        "license": "CC BY 4.0",
        "nativeGridSpacingPc": [float(edges[1] - edges[0]) for edges in bounds],
        "display": "Median inferred dust density, reprojected with trilinear interpolation, density stretch and edge taper; neutral display tone.",
    }
    (ARTIFACT / "orion-dust.json").write_text(json.dumps(metadata, indent=2) + "\n")
    print(f"{np.count_nonzero(output):,} dust voxels after projection and display stretch")


if __name__ == "__main__":
    main()
