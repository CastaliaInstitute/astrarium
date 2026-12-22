#!/usr/bin/env python3
"""Build the HUDF12 calibrated HST layers for Astrarium's validation set."""
import json
import math
import os
import urllib.request
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "hudf12"
OUT = ROOT / "parent-pwa" / "observations" / "hudf12"
BASE = "https://archive.stsci.edu/pub/hlsp/hudf12/"
CENTER_RA, CENTER_DEC = 53.1624583333333, -27.7914
FIELD_ARCSEC, OUTPUT_SIZE = 120.0, 1800
FILES = {
    "F105W": "hlsp_hudf12_hst_wfc3ir_udfmain_f105w_v1.0_drz.fits",
    "F125W": "hlsp_hudf12_hst_wfc3ir_udfmain_f125w_v1.0_drz.fits",
    "F140W": "hlsp_hudf12_hst_wfc3ir_udfmain_f140w_v1.0_drz.fits",
    "F160W": "hlsp_hudf12_hst_wfc3ir_udfmain_f160w_v1.0_drz.fits",
}
WEIGHTS = {key: filename.replace("_drz.fits", "_wht.fits") for key, filename in FILES.items()}


def download(name):
    RAW.mkdir(parents=True, exist_ok=True)
    path = RAW / name
    if path.exists() and path.stat().st_size > 10_000_000:
        return path
    tmp = path.with_suffix(path.suffix + ".tmp")
    request = urllib.request.Request(BASE + name, headers={"User-Agent": "Astrarium HUDF12 validation ingest"})
    with urllib.request.urlopen(request, timeout=300) as response, open(tmp, "wb") as out:
        while True:
            data = response.read(1 << 20)
            if not data:
                break
            out.write(data)
    os.replace(tmp, path)
    return path


def header(path):
    result = {}
    with open(path, "rb") as stream:
        blocks = 0
        while True:
            block = stream.read(2880)
            if len(block) != 2880:
                raise RuntimeError(f"Incomplete FITS header: {path}")
            blocks += 1
            for offset in range(0, 2880, 80):
                card = block[offset:offset + 80].decode("ascii", "replace")
                key = card[:8].strip()
                if key == "END":
                    return result, blocks * 2880
                if card[8:10] == "= ":
                    raw = card[10:30].strip()
                    if raw.startswith("'"):
                        value = raw[1:].split("'", 1)[0].strip()
                    else:
                        value = raw.split("/", 1)[0].strip()
                        try:
                            value = float(value.replace("D", "E"))
                            if value.is_integer():
                                value = int(value)
                        except ValueError:
                            pass
                    result[key] = value


def project(path, weight_path):
    h, offset = header(path)
    if int(h["NAXIS"]) != 2 or int(h["BITPIX"]) != -32:
        raise RuntimeError(f"Expected 2-D float32 FITS: {path.name}")
    ny, nx = int(h["NAXIS2"]), int(h["NAXIS1"])
    src = np.memmap(path, dtype=">f4", mode="r", offset=offset, shape=(ny, nx))
    wh, woffset = header(weight_path)
    weight = np.memmap(weight_path, dtype=">f4", mode="r", offset=woffset, shape=(int(wh["NAXIS2"]), int(wh["NAXIS1"])))
    cd = np.array([[float(h.get("CD1_1", h.get("CDELT1"))), float(h.get("CD1_2", 0.0))],
                   [float(h.get("CD2_1", 0.0)), float(h.get("CD2_2", h.get("CDELT2")))]])
    inverse = np.linalg.inv(cd)
    n = OUTPUT_SIZE
    scale = FIELD_ARCSEC / n / 3600 * math.pi / 180
    xx, yy = np.meshgrid(np.arange(n, dtype=np.float64), np.arange(n, dtype=np.float64))
    xi, eta = (xx - (n - 1) / 2) * scale, -(yy - (n - 1) / 2) * scale
    rho = np.hypot(xi, eta); c = np.arctan(rho); safe_rho = np.where(rho == 0, 1, rho)
    ra0, dec0 = math.radians(CENTER_RA), math.radians(CENTER_DEC)
    dec = np.arcsin(np.cos(c) * math.sin(dec0) + eta * np.sin(c) * math.cos(dec0) / safe_rho)
    ra = ra0 + np.arctan2(xi * np.sin(c), safe_rho * math.cos(dec0) * np.cos(c) - eta * math.sin(dec0) * np.sin(c))
    dra = (ra - math.radians(float(h["CRVAL1"])) + math.pi) % (2 * math.pi) - math.pi
    dec_ref = math.radians(float(h["CRVAL2"]))
    cosc = np.sin(dec_ref) * np.sin(dec) + math.cos(dec_ref) * np.cos(dec) * np.cos(dra)
    safe = np.where(cosc <= 1e-8, 1e-8, cosc)
    plane = np.stack([np.cos(dec) * np.sin(dra) / safe * 180 / math.pi,
                      (math.cos(dec_ref) * np.sin(dec) - math.sin(dec_ref) * np.cos(dec) * np.cos(dra)) / safe * 180 / math.pi]).reshape(2, -1)
    delta = inverse @ plane
    sx = (float(h["CRPIX1"]) - 1 + delta[0]).reshape(n, n)
    sy = (float(h["CRPIX2"]) - 1 + delta[1]).reshape(n, n)
    x0, y0 = np.floor(sx).astype(np.int32), np.floor(sy).astype(np.int32)
    dx, dy = sx - x0, sy - y0
    valid = (cosc.reshape(n, n) > 0) & (x0 >= 0) & (y0 >= 0) & (x0 + 1 < nx) & (y0 + 1 < ny)
    x, y = np.clip(x0, 0, nx - 2), np.clip(y0, 0, ny - 2)
    valid &= (weight[y, x] > 0) & (weight[y, x + 1] > 0) & (weight[y + 1, x] > 0) & (weight[y + 1, x + 1] > 0)
    a, b = np.asarray(src[y, x], np.float32), np.asarray(src[y, x + 1], np.float32)
    c0, d = np.asarray(src[y + 1, x], np.float32), np.asarray(src[y + 1, x + 1], np.float32)
    image = (a * (1 - dx) + b * dx) * (1 - dy) + (c0 * (1 - dx) + d * dx) * dy
    image[~valid] = np.nan
    return image, valid, h, offset


def stretch(image):
    finite = image[np.isfinite(image)]
    positive = finite[finite > 0]
    black, white = np.percentile(positive, [20, 99.8])
    x = np.clip((np.nan_to_num(image, nan=black) - black) / max(float(white - black), 1e-20), 0, 1)
    return np.arcsinh(6 * x) / np.arcsinh(6)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    layers, products, common = {}, {}, None
    for filt, filename in FILES.items():
        path = download(filename)
        weight_path = download(WEIGHTS[filt])
        image, valid, h, offset = project(path, weight_path)
        layers[filt] = stretch(image)
        common = valid if common is None else common & valid
        Image.fromarray(np.clip(layers[filt] * 255, 0, 255).astype(np.uint8), "L").save(OUT / f"hudf12-{filt.lower()}-aligned.png", optimize=True)
        products[filt] = {"filename": filename, "url": BASE + filename, "archive": "MAST HUDF12 HLSP",
                          "instrument": "WFC3/IR", "source_level": "Calibrated, aligned, drizzled science mosaic",
                          "unit": h.get("BUNIT", "electrons/s"), "source_bytes": path.stat().st_size,
                          "weight_map_coverage_fraction": float(valid.mean()),
                          "weight_filename": weight_path.name, "coverage_mask": "weight-map pixels > 0",
                          "fits_header_bytes": offset,
                          "wcs": {k: h[k] for k in ("CRPIX1", "CRPIX2", "CRVAL1", "CRVAL2", "CD1_1", "CD1_2", "CD2_1", "CD2_2", "CTYPE1", "CTYPE2") if k in h}}
        print(f"Loaded HUDF12 {filt}: {valid.mean():.1%} coverage", flush=True)
    # HUDF12 false-color mapping: F105W blue, F125W green, F160W red; F140W contributes to red.
    rgb = np.stack([layers["F160W"] * 0.62 + layers["F140W"] * 0.38,
                    layers["F125W"], layers["F105W"]], axis=2)
    rgb = np.arcsinh(1.6 * rgb) / np.arcsinh(1.6)
    rgb = np.power(np.clip(rgb, 0, 1), 0.68)
    rgb[~common] = 0
    rgb = (rgb * 255).astype(np.uint8)
    Image.fromarray(rgb, "RGB").save(OUT / "hudf12-wfc3ir-composite.png", optimize=True)
    reference_url = "https://assets.science.nasa.gov/dynamicimage/assets/science/missions/hubble/releases/2014/06/STScI-01EVVKN5DC9ND41ZH26D4S7G8Q.tif?w=2000"
    request = urllib.request.Request(reference_url, headers={"User-Agent": "Astrarium HUDF validation reference"})
    with urllib.request.urlopen(request, timeout=120) as response, open(OUT / "hudf2014-nasa-reference.tif", "wb") as dest:
        while True:
            block = response.read(1 << 20)
            if not block: break
            dest.write(block)
    with Image.open(OUT / "hudf2014-nasa-reference.tif") as ref:
        ref.convert("RGB").save(OUT / "hudf2014-nasa-reference.jpg", quality=95)
        reference_dimensions = list(ref.size)
    manifest = {
        "id": "hudf12",
        "name": "Hubble Ultra Deep Field 2012/2014",
        "target_center_icrs_deg": [CENTER_RA, CENTER_DEC],
        "reference_center_from_nasa": "03h 32m 38.99s, -27° 47′ 29.04″",
        "field_arcsec": FIELD_ARCSEC,
        "output_dimensions": [OUTPUT_SIZE, OUTPUT_SIZE],
        "mission": "Hubble Space Telescope",
        "data_source": "MAST HUDF12 HLSP, WFC3/IR calibrated drizzle mosaics",
        "source_level": "Calibrated and drizzled FITS pixel data, in electrons/s",
        "filters": products,
        "composite_mapping": "F105W blue, F125W green, F140W/F160W red, chosen for a near-IR-only reconstruction",
        "official_reference": {"url": "https://science.nasa.gov/asset/hubble/hubble-ultra-deep-field-2014/",
                               "image_url": reference_url, "file": "hudf2014-nasa-reference.jpg",
                               "dimensions": reference_dimensions,
                               "description": "NASA/ESA 2014 reference composite from 13 HST filters across ACS/SBC, ACS/WFC, WFC3/UVIS, WFC3/IR; reference is broader spectrum than this 4-filter near-IR reconstruction."},
        "common_coverage_fraction": float(common.mean()),
        "references": ["https://archive.stsci.edu/prepds/hudf12/", "https://science.nasa.gov/asset/hubble/hubble-ultra-deep-field-2014/"],
    }
    (OUT / "metadata.json").write_text(json.dumps(manifest, indent=2) + "\n")
    print(f"HUDF12 render complete; common FITS coverage {common.mean():.1%}; NASA reference {reference_dimensions}")


if __name__ == "__main__":
    main()
