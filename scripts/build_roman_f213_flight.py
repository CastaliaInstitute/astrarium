#!/usr/bin/env python3
"""Prepare calibrated Roman F146/F213 volumes and distance-anchored stars."""
import gzip
import json
import re
from pathlib import Path

import cv2
import numpy as np
import pyarrow.parquet as pq
from roman_datamodels import datamodels
from scipy.ndimage import distance_transform_edt, map_coordinates, median_filter
from scipy.spatial import cKDTree

from build_roman_orion_3d import direction
from render_mast_observation import output_sky_grid

ROOT = Path(__file__).resolve().parents[1]
ARTIFACT = ROOT / "artifacts/roman-orion"
CATALOG = ROOT / "data/roman-orion"
COADDS = ROOT / "data/roman-orion-images"
ARCHIVE = "https://stpubdata.s3.amazonaws.com/roman/public/1083/L3/"
GRID = (240, 240, 100)
FIELD = 720
DISTANCE_PC = 388.5
PC_TO_LY = 3.261563777
DEPTH_PC = 1.6
# SIMBAD ICRS J2000 position of theta-1 Ori C.
CENTER = [(5 + 35/60 + 16.466296728/3600)*15, -(5 + 23/60 + 22.92181188/3600)]
DISTANCE_SOURCE = "https://doi.org/10.1051/0004-6361/202558169"
DEPTH_SOURCE = "https://doi.org/10.1088/0004-6256/138/5/1235"
FRONT_SOURCE = "https://ntrs.nasa.gov/citations/19950036981"
LAYERS_SOURCE = "https://doi.org/10.1093/mnras/sty960"
CENTER_SOURCE = "https://simbad.u-strasbg.fr/simbad/sim-id?Ident=Theta1+Orionis+C"


def flux_by_band(stars, band):
    coords = np.array([(row["ra"], row["dec"]) for row in stars]).T
    tree = cKDTree(direction(*coords))
    radius = 2 * np.sin(np.deg2rad(0.35 / 3600) / 2)
    measurements = [{} for _ in stars]
    for path in sorted(CATALOG.glob(f"*_{band.lower()}_cat.parquet")):
        if not pq.ParquetFile(path).metadata.num_rows:
            continue
        table = pq.read_table(path, columns=["ra", "dec", "psf_flux"])
        positions = direction(table["ra"].to_numpy(), table["dec"].to_numpy())
        distances, indices = tree.query(positions, k=2, distance_upper_bound=radius)
        flux = table["psf_flux"].to_numpy()
        for i in np.flatnonzero(np.isfinite(distances[:, 0]) & ~np.isfinite(distances[:, 1])):
            visit = path.name.split("_")[2]
            measurements[indices[i, 0]].setdefault(visit, []).append(float(flux[i]))
    return [float(np.median([np.median(visit) for visit in values.values()])) if values else None for values in measurements]


def products(band):
    groups = {}
    for row in json.loads((CATALOG / "manifest.json").read_text())["products"]:
        match = re.search(rf"083m06x(\d+)y(\d+)_{band.lower()}", row["product"])
        if not match or not row["input_rows"]:
            continue
        x, y = map(int, match.groups())
        if 39 <= x <= 41 and 56 <= y <= 58:
            groups.setdefault((x, y), []).append(row)
    if len(groups) != 9:
        raise ValueError("Expected a complete 3×3 Roman skycell inventory")
    return [
        max(groups[key], key=lambda row: row["input_rows"])["product"].replace("_cat.parquet", "_coadd.asdf")
        for key in sorted(groups)
    ]


def sample_product(product, ra, dec, path=None):
    if path is None:
        path = COADDS / product
        if not path.is_file():
            path = COADDS / "f213-prefixes" / (product + ".prefix")
    if not path.is_file():
        raise FileNotFoundError(f"Missing calibrated Roman coadd or SCI/WHT prefix: {product}")
    with path.open("rb") as handle, datamodels.open(handle) as model:
        x, y = model.meta.wcs.invert(ra, dec, with_bounding_box=False)
        values = np.asarray(model.data)
        weights = np.asarray(model.weight)
        valid = np.isfinite(values) & (weights > 0)
        # Area-filter calibrated pixels before sampling to suppress small DQ holes.
        good = cv2.GaussianBlur(valid.astype(np.float32), (0, 0), 2.2)
        positive_weight = np.where(valid, weights, 0).astype(np.float32)
        filtered_weight = cv2.GaussianBlur(positive_weight, (0, 0), 2.2)
        signal = cv2.GaussianBlur(
            np.where(valid, values, 0).astype(np.float32) * positive_weight, (0, 0), 2.2
        )
        sampled = map_coordinates(signal, [y, x], order=1, prefilter=False)
        support = map_coordinates(good, [y, x], order=1, prefilter=False)
        inverse_variance = map_coordinates(filtered_weight, [y, x], order=1, prefilter=False)
        image = np.divide(sampled, inverse_variance, out=np.zeros_like(sampled), where=inverse_variance > 0)
    mask = support >= 0.35
    padded = np.pad(mask, 1)
    distance = distance_transform_edt(padded)[1:-1, 1:-1]
    return image, np.minimum(distance / 16, 1) * inverse_variance, mask


def combine_band(band, ra, dec):
    numerator, denominator = np.zeros_like(ra), np.zeros_like(ra)
    coverage = {}
    for product in products(band):
        image, weights, valid = sample_product(product, ra, dec)
        numerator += image * weights
        denominator += weights
        coverage[product] = int(valid.sum())
        print(f"{product}: {valid.sum():,} valid grid samples", flush=True)
    supported = denominator > 0
    science = np.divide(numerator, denominator, out=np.zeros_like(numerator), where=supported)
    return science, supported, coverage


def ionization_profile():
    nx, ny, nz = GRID
    width_pc = 2 * DISTANCE_PC * np.tan(np.deg2rad(FIELD / 7200))
    x, y = np.meshgrid(
        ((np.arange(nx) + 0.5) / nx - 0.5) * width_pc,
        (0.5 - (np.arange(ny) + 0.5) / ny) * width_pc,
    )
    # The inferred front rises toward the plane of theta-1 Ori C at
    # about 0.5 pc from the substellar point. Keep it open at the edges.
    radius = np.hypot(x, y)
    front = -0.25 * np.exp(-(radius / 0.34) ** 2)
    # The Orion-S ridge is southwest. The Bright Bar is a steep
    # escarpment southeast. Their relief amplitudes are model parameters.
    pc_per_arcsec = DISTANCE_PC * np.deg2rad(1 / 3600)
    southwest = 60 * pc_per_arcsec / np.sqrt(2)
    ridge = np.exp(-0.5 * ((x + southwest)**2 + (y + southwest)**2) / 0.051**2)
    southeast = (x - y) / np.sqrt(2)
    along_bar = (x + y) / np.sqrt(2)
    bar = np.tanh((southeast - 110 * pc_per_arcsec) / 0.021)
    front += 0.10 * ridge - 0.058 * (bar + 1) * np.exp(-(along_bar / 0.19)**2)
    z = (((np.arange(nz) + 0.5) / nz - 0.5) * DEPTH_PC)[:, None, None]
    offset = z - front
    skin = np.exp(-0.5 * (offset / (0.05 / 2.355)) ** 2)
    # Photoevaporating gas extends toward the observer from the front.
    flow = np.exp(-np.maximum(offset, 0) / 0.105) * np.exp(
        -0.5 * (np.minimum(offset, 0) / 0.017) ** 2
    )
    return 0.65 * skin / skin.sum(axis=0) + 0.35 * flow / flow.sum(axis=0)


def volume():
    nx, ny, nz = GRID
    ra, dec = np.rad2deg(output_sky_grid(*CENTER, FIELD, nx * 2, ny * 2, FIELD))
    samples = [combine_band(band, ra, dec) for band in ("F146", "F213")]
    valid = np.logical_and.reduce([support for _, support, _ in samples])
    footprint = cv2.morphologyEx(valid.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    edge = distance_transform_edt(np.pad(footprint, 1))[1:-1, 1:-1]
    window = np.clip(edge / 42, 0, 1)
    # Fade the finite high-resolution field into the large-scale dust view
    # without tracing the rectangular crop in oblique views.
    column = (np.arange(nx * 2) + 0.5) / nx - 1
    row = (np.arange(ny * 2) + 0.5) / ny - 1
    radius = np.hypot(column, row[:, None])
    blend = np.clip((1 - radius) / 0.47, 0, 1)
    window *= blend**2 * (3 - 2*blend)
    bands, limits, coverage = [], {}, {}
    # One pooled stretch keeps brightness ratios between the two measured bands.
    low, high = np.percentile(np.concatenate([science[valid] for science, _, _ in samples]), [3, 99.4])
    for band, (science, supported, products_used) in zip(("F146", "F213"), samples):
        intensity = np.arcsinh(6 * np.clip((science - low) / (high - low), 0, 1)) / np.arcsinh(6)
        intensity = np.where(valid, intensity, 0)
        intensity = median_filter(intensity, size=3) * window
        bands.append(cv2.resize(intensity, (nx, ny), interpolation=cv2.INTER_AREA))
        limits[band] = [float(low), float(high)]
        coverage.update(products_used)

    profile = ionization_profile()
    intensity = np.stack(bands, axis=-1)
    density = np.clip(255 * 5 * profile[..., None] * intensity[None], 0, 255).astype(np.uint8)
    return density, limits, "MJy/sr", coverage, float(valid.mean())


def main():
    catalog = json.loads((ARTIFACT / "roman-orion-3d.json").read_text())
    stars = [star for star in catalog["stars"] if "F213" in star["romanFilters"]]
    long_flux = flux_by_band(stars, "F213")
    short_flux = flux_by_band(stars, "F146")
    rows = [
        {"gaia": star["gaia"], "positionLy": star["positionLy"], "distanceErrorLy": star["distanceErrorLy"], "flux": observed, "f146Flux": short}
        for star, observed, short in zip(stars, long_flux, short_flux) if observed is not None
    ]
    density, limits, unit, coverage, fraction = volume()
    (ARTIFACT / "roman-f213-density.gz").write_bytes(gzip.compress(density.tobytes(), mtime=0))
    result = {
        "bands": ["F146", "F213"], "paletteRGB": {"F146": [0.06, 0.61, 1], "F213": [1, 0.36, 0.10]},
        "program": 1083, "center": CENTER,
        "coadds": [{"product": name, "url": ARCHIVE + name, "validGridSamples": count}
                   for name, count in coverage.items()],
        "densityFile": "roman-f213-density.gz", "astrometricEpoch": catalog["epoch"],
        "fieldArcsec": FIELD, "nominalDistanceLy": DISTANCE_PC * PC_TO_LY,
        "nominalDistancePc": DISTANCE_PC, "nominalDistanceUncertaintyPc": 1.7,
        "depthWidthRatio": DEPTH_PC / (2 * DISTANCE_PC * np.tan(np.deg2rad(FIELD / 7200))),
        "grid": GRID, "coverageFraction": fraction, "coaddStretchLimits": limits, "coaddUnit": unit,
        "layout": "RG8 scalar volume (F146, F213), x fastest with east right, y north to south, z far to near; gzip",
        "cloudDepth": "Parameterized reconstruction of the main ionization front on the near face of OMC-1; about 0.25 pc behind theta-1 Ori C at the center, rising toward its sky plane over 0.5 pc, with a southwest Orion-S ridge and southeast Bright Bar escarpment. Their relief and the 0.05 pc skin and foreground emission profiles are modeled. Roman intensities constrain the projected view.",
        "references": {"targetPosition": CENTER_SOURCE, "distance": DISTANCE_SOURCE,
                       "depthPrior": DEPTH_SOURCE, "frontReconstruction": FRONT_SOURCE,
                       "ionizationLayers": LAYERS_SOURCE},
        "starPhotometry": "Median per-visit Roman F146 and F213 PSF flux; Gaia DR3 positions and inverse-parallax distance",
        "stars": rows,
    }
    (ARTIFACT / "roman-f213-flight.json").write_text(json.dumps(result, separators=(",", ":")) + "\n")
    print(f"{len(rows):,} stars with Roman F213 flux and Gaia 3D coordinates; {np.count_nonzero(density):,} populated voxels")


if __name__ == "__main__":
    main()
