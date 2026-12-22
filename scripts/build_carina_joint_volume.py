#!/usr/bin/env python3
"""Register the Carina release filters onto one calibrated sky grid and modeled volume."""
import argparse
import gzip
import json
from pathlib import Path

from astropy.io import fits
from astropy.wcs import WCS
import numpy as np
from scipy.ndimage import distance_transform_edt, map_coordinates, median_filter

from build_roman_f213_flight import sample_product
from render_mast_observation import output_sky_grid

HST_ARCHIVE = "https://archive.stsci.edu/pub/hlsp/carina/"
ROMAN_ARCHIVE = "https://stpubdata.s3.amazonaws.com/roman/public/1059/L3/"
REFERENCES = {
    "hubble": "https://science.nasa.gov/asset/hubble/hubble-image-of-ngc-3324/",
    "webb": "https://science.nasa.gov/asset/webb/cosmic-cliffs-in-the-carina-nebula-nircam-image/",
    "roman": "https://science.nasa.gov/asset/roman/carina-nebula-complex/",
}
HUBBLE = {
    "F502N": ("wfpc2", (0, 0, 1)), "F658N": ("acs-wfc", (0, 1, 0)), "F673N": ("wfpc2", (1, 0, 0)),
}
WEBB = {
    "F090W": (0, 0, 1), "F187N": (0, 1, 1), "F200W": (0, 1, 0),
    "F335M": (1, 0.45, 0), "F444W": (1, 0, 0), "F470N": (1, 1, 0),
}
ROMAN = {
    "F062": (0, 0, 1), "F087": (0, 0, 1), "F106": (0, 1, 0), "F129": (0, 1, 0),
    "F158": (1, 0, 0), "F184": (1, 0, 0), "F213": (1, 0, 0),
}


def sample(data, pixels):
    return map_coordinates(data, pixels, order=1, output=np.float32,
                           mode="constant", cval=np.nan, prefilter=False)


def project_hubble(directory, band, instrument, ra, dec):
    if band == "F658N":
        with np.load(directory / "hubble-f658n-carina-grid.npz") as grid:
            return grid["values"], grid["valid"], grid["urls"].tolist()
    prefix = f"hlsp_carina_hst_{instrument}_33_{band.lower()}_v1_"
    science, weight = [prefix + plane + ".fits" for plane in ("drz", "wht")]
    with fits.open(directory / science, memmap=True) as hdus, fits.open(directory / weight, memmap=True) as weights:
        image = hdus[0]
        wcs = WCS(image.header, fobj=hdus).celestial
        x, y = wcs.all_world2pix(ra, dec, 0, ra_dec_order=True)
        restored_ra, restored_dec = wcs.all_pix2world(x, y, 0, ra_dec_order=True)
        residual = 3600 * np.max(np.hypot(
            (restored_ra - ra) * np.cos(np.deg2rad(dec)), restored_dec - dec))
        if residual > 0.01:
            raise ValueError(f"{band} WCS round-trip error {residual:g} arcsec")
        pixels = np.stack((y, x))
        values = sample(image.data, pixels)
        weights = sample(weights[0].data, pixels)
    valid = np.isfinite(values) & np.isfinite(weights) & (weights > 0)
    return values, valid, [HST_ARCHIVE + science, HST_ARCHIVE + weight]


def project_roman(directory, band, ra, dec, rows="3[01]"):
    numerator, denominator = np.zeros_like(ra), np.zeros_like(ra)
    sources = []
    for path in sorted(directory.glob(f"*y{rows}_{band.lower()}_coadd.asdf.prefix")):
        values, weights, valid = sample_product(path.name, ra, dec, path=path)
        if valid.any():
            sources.append(ROMAN_ARCHIVE + path.name.removesuffix(".prefix"))
            numerator += values * weights
            denominator += weights
    valid = denominator > 0
    return np.divide(numerator, denominator, out=numerator, where=valid), valid, sources


def footprint_feather(valid, width):
    # Pad the mask so field limits and gaps in coverage both taper to zero.
    distance = distance_transform_edt(np.pad(valid, 1))[1:-1, 1:-1]
    t = np.clip((distance - 1) / width, 0, 1)
    return t * t * (3 - 2 * t)


def stretch(values, valid, feather_width):
    if valid.mean() < 0.03:
        raise ValueError(f"Insufficient coverage ({valid.mean():.1%})")
    floor, ceiling = np.percentile(values[valid], (20, 99.5))
    if ceiling <= floor:
        raise ValueError("No usable intensity range")
    signal = np.zeros(values.shape, dtype=np.float32)
    signal[valid] = np.arcsinh(5 * np.clip((values[valid] - floor) / (ceiling - floor), 0, 1)) / np.arcsinh(5)
    return median_filter(signal, size=3) * footprint_feather(valid, feather_width)


def combine(bands, feather_width=24):
    result = np.zeros((*bands[0][2].shape, 3), dtype=np.float32)
    inventory = {}
    coverage = []
    hue_total = np.sum([band[1] for band in bands], axis=0, dtype=np.float32)
    for name, color, values, valid, sources in bands:
        result += stretch(values, valid, feather_width)[..., None] * (np.asarray(color, dtype=np.float32) / hue_total)
        inventory[name] = {"coverage": float(valid.mean()), "products": sources, "rgbWeight": color}
        coverage.append(valid)
        print(f"{name}: {valid.mean():.1%} coverage", flush=True)
    return result, inventory, np.logical_or.reduce(coverage)



def write_volume(directory, name, emission, depth):
    light = emission[None, ...] * depth[..., None]
    density = light.max(axis=-1)
    rgb = np.divide(light, density[..., None], out=np.zeros_like(light), where=density[..., None] > 0)
    packed = np.rint(np.clip(np.concatenate((rgb, density[..., None]), axis=-1), 0, 1) * 255).astype(np.uint8)
    packed[packed[..., 3] == 0] = 0
    output = directory / name
    temporary = output.with_suffix(".tmp")
    temporary.write_bytes(gzip.compress(packed.tobytes(), mtime=0))
    temporary.replace(output)


def modeled_wall(x, y, depth_samples):
    z = np.linspace(-0.5, 0.5, depth_samples)[:, None, None]
    wall = 0.09 * np.tanh(2 * x) + 0.10 * y - 0.08 * np.cos(5 * x + 2 * y)
    skin = np.exp(-0.5 * ((z - wall) / 0.058) ** 2)
    haze = np.exp(-0.5 * ((z - wall - 0.08) / 0.15) ** 2)
    return (0.78 * skin / skin.sum(axis=0) + 0.22 * haze / haze.sum(axis=0)).astype(np.float32)


def roman_context(directory, roman_coadds, target):
    field = 900
    grid = [216, 216, 48]
    nx, ny, nz = grid
    ra, dec = np.rad2deg(output_sky_grid(*target["center"], field, nx, ny, field))
    rgb, inventory, valid = combine([
        (band, color, *project_roman(roman_coadds, band, ra, dec))
        for band, color in ROMAN.items()
    ], feather_width=46)
    x, y = np.meshgrid(np.linspace(-1, 1, nx), np.linspace(1, -1, ny))
    radius = np.hypot(x, y)
    inner = np.clip((radius * field / target["fieldArcsec"] - 0.87) / 0.23, 0, 1)
    outer = np.clip((1.18 - radius) / 0.32, 0, 1)
    emission = 1.45 * rgb * (inner ** 2 * (3 - 2 * inner) * outer ** 2 * (3 - 2 * outer))[..., None]
    name = "carina-roman-context-feathered.rgba.gz"
    write_volume(directory, name, emission, modeled_wall(x, y, nz))
    return {"center": target["center"], "distanceLy": target["distanceLy"], "fieldArcsec": field,
            "depthWidthRatio": target["depthWidthRatio"] * target["fieldArcsec"] / field, "grid": grid,
            "layers": [{"name": "Roman release filters · wide context", "file": name}],
            "filters": inventory, "coverage": float(valid.mean())}

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("fits_directory", type=Path)
    parser.add_argument("volume_directory", type=Path)
    parser.add_argument("--roman-coadds", type=Path, default=Path("data/roman-carina"))
    args = parser.parse_args()
    directory = args.volume_directory
    manifest_path = directory / "manifest.json"
    manifest = json.loads(manifest_path.read_text())
    carina = manifest["targets"]["carina"]
    nx, ny, nz = carina["grid"]
    field = carina["fieldArcsec"]
    ra, dec = np.rad2deg(output_sky_grid(*carina["center"], field, nx, ny, field))
    hubble, hst_filters, hst_valid = combine([
        (band, color, *project_hubble(args.fits_directory, band, instrument, ra, dec))
        for band, (instrument, color) in HUBBLE.items()
    ])
    webb_bands = []
    for band, color in WEBB.items():
        with np.load(args.fits_directory / f"webb-{band.lower()}-carina-grid.npz") as grid:
            webb_bands.append((band, color, grid["values"], grid["valid"], [str(grid["url"])]))
    webb, webb_filters, webb_valid = combine(webb_bands)
    roman, roman_filters, roman_valid = combine([
        (band, color, *project_roman(args.roman_coadds, band, ra, dec))
        for band, color in ROMAN.items()
    ])
    x, y = np.meshgrid(np.linspace(-1, 1, nx), np.linspace(1, -1, ny))
    edge = np.clip((1.12 - np.hypot(x, y)) / 0.27, 0, 1)
    feather = (edge ** 2 * (3 - 2 * edge))[..., None]
    depth = modeled_wall(x, y, nz)
    roman_emission = 2.25 * roman
    webb_footprint = footprint_feather(webb_valid, 24)[..., None]
    hubble_footprint = footprint_feather(hst_valid, 24)[..., None]
    # Give each inspection its own wavelength emphasis while retaining the
    # wider context wherever the nearer observation has no coverage.
    webb_emission = roman_emission * (1 - 0.74 * webb_footprint) + 2.15 * webb
    hubble_emission = webb_emission * (1 - 0.76 * hubble_footprint) + 2.35 * hubble
    stages = [
        ("Roman", "carina-roman-approach-feathered.rgba.gz", roman_emission),
        ("Webb", "carina-webb-approach-feathered.rgba.gz", webb_emission),
        ("Hubble", "carina-hubble-approach-feathered.rgba.gz", hubble_emission),
    ]
    for _, name, emission in stages:
        write_volume(directory, name, emission * feather, depth)
    carina["layers"][0] = {"name": "Hubble / Webb / Roman release filters", "file": stages[-1][1]}
    carina["flightLayers"] = [{"name": title, "file": name} for title, name, _ in stages]
    carina["flightContext"] = roman_context(directory, args.roman_coadds, carina)
    carina["geometry"] = (
        "Calibrated measurements from the Hubble NGC 3324, Webb NIRCam Cosmic Cliffs and Roman Carina releases "
        "share one angular grid. The color assignments follow the releases. Cloud depth is modeled."
    )
    carina["registration"] = {
        "frame": "ICRS", "pixelScaleArcsec": field / nx, "method": "FITS WCS and Roman GWCS on a shared tangent grid",
        "coverage": {"hubble": float(hst_valid.mean()), "webb": float(webb_valid.mean()),
                     "roman": float(roman_valid.mean()), "threeObservatoryOverlap": float(
                         (hst_valid & webb_valid & roman_valid).mean())},
        "filters": {"hubble": hst_filters, "webb": webb_filters, "roman": roman_filters},
        "references": REFERENCES,
    }
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")
    print(json.dumps(carina["registration"]["coverage"], indent=2))


if __name__ == "__main__":
    main()
