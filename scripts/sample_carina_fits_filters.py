#!/usr/bin/env python3
"""Sample calibrated Carina FITS science and weight planes using HTTP byte ranges."""
import argparse
import asyncio
import json
from pathlib import Path

import aiohttp
from astropy.io import fits
from astropy.wcs import WCS
import fsspec
import numpy as np
from scipy.ndimage import map_coordinates

from render_mast_observation import output_sky_grid

BASE = "https://stpubdata.s3.amazonaws.com/jwst/public/jw02731/L3/t/o001/"
FILTERS = {
    "F090W": "clear-f090w", "F187N": "clear-f187n", "F200W": "clear-f200w",
    "F335M": "clear-f335m", "F444W": "clear-f444w", "F470N": "f444w-f470n",
}


def mosaic_grid(url, ra, dec):
    with fsspec.open(url, block_size=262144, cache_type="readahead") as remote, fits.open(remote) as hdus:
        image = hdus["SCI"]
        wcs = WCS(image.header, fobj=hdus).celestial
        x, y = wcs.all_world2pix(ra, dec, 0, ra_dec_order=True)
        restored_ra, restored_dec = wcs.all_pix2world(x, y, 0, ra_dec_order=True)
        residual = np.max(np.hypot(
            (restored_ra - ra) * np.cos(np.deg2rad(dec)), restored_dec - dec)) * 3600
        if residual > 0.01:
            raise ValueError(f"Unexpected JWST WCS round-trip residual {residual}")
        for name in ("SCI", "WHT"):
            header = hdus[name].header
            if hdus[name].shape != image.shape or header["BITPIX"] != -32 or header.get("BSCALE", 1) != 1:
                raise ValueError(f"Unexpected JWST {name} mosaic format")
        offsets = [hdus.fileinfo(name)["datLoc"] for name in ("SCI", "WHT")]
        return x, y, image.shape, offsets, float(residual)


async def read_row(client, url, offset, width):
    end = offset + width * 4 - 1
    for attempt in range(6):
        try:
            async with client.get(url, headers={"Range": f"bytes={offset}-{end}"}) as response:
                if response.status in {429, 500, 502, 503, 504}:
                    response.raise_for_status()
                if response.status != 206 or not response.headers.get("Content-Range", "").startswith(
                    f"bytes {offset}-{end}/"
                ):
                    raise ValueError(f"Unexpected range response {response.status}")
                return np.frombuffer(await response.read(), dtype=">f4")
        except (aiohttp.ClientError, TimeoutError):
            if attempt == 5:
                raise
            await asyncio.sleep(0.5 * 2 ** attempt)


async def project(client, label, product, ra, dec, directory):
    path = directory / f"webb-{label.lower()}-carina-grid.npz"
    if path.exists():
        return
    url = BASE + f"jw02731-o001_t017_nircam_{product}_i2d.fits"
    x, y, (height, width), offsets, residual = await asyncio.to_thread(mosaic_grid, url, ra, dec)
    # Sample a regular lattice at about 0.85 arcsec in the native mosaic.
    # The common tangent grid is 1.875 arcsec, so this preserves useful detail.
    step = 16 if label in {"F335M", "F444W", "F470N"} else 32
    y_indices = np.arange(0, height, step)
    x_slice = slice(None, None, step)
    planes = []
    for base in offsets:
        requests = [read_row(client, url, base + 4 * width * int(row), width) for row in y_indices]
        rows = np.stack(await asyncio.gather(*requests))[:, x_slice]
        planes.append(map_coordinates(rows, (y / step, x / step), order=1,
                                      mode="constant", cval=np.nan, prefilter=False))
    values, weights = planes
    valid = (x >= 0) & (x < width) & (y >= 0) & (y < height) & np.isfinite(values) & (weights > 0)
    if valid.mean() < 0.05:
        raise ValueError(f"{label} coverage is implausibly small")
    np.savez_compressed(path, values=values, valid=valid, url=url, residual=residual)
    print(f"{label}: {valid.mean():.1%} coverage", flush=True)


async def sample_hubble_acs(client, ra, dec, directory):
    path = directory / "hubble-f658n-carina-grid.npz"
    if path.exists():
        return
    base = "https://archive.stsci.edu/pub/hlsp/carina/hlsp_carina_hst_acs-wfc_33_f658n_v1_"
    urls = [base + plane + ".fits" for plane in ("drz", "wht")]

    def metadata(url):
        with fsspec.open(url, block_size=32768) as remote, fits.open(remote) as hdus:
            image = hdus[0]
            if image.header["BITPIX"] != -32:
                raise ValueError("Unexpected ACS mosaic format")
            return WCS(image.header).celestial, image.shape, hdus.fileinfo(0)["datLoc"]

    planes = []
    for url in urls:
        wcs, (height, width), offset = await asyncio.to_thread(metadata, url)
        x, y = wcs.all_world2pix(ra, dec, 0, ra_dec_order=True)
        restored_ra, restored_dec = wcs.all_pix2world(x, y, 0, ra_dec_order=True)
        residual = np.max(np.hypot(
            (restored_ra - ra) * np.cos(np.deg2rad(dec)), restored_dec - dec)) * 3600
        if residual > 0.01:
            raise ValueError(f"Unexpected Hubble WCS round-trip residual {residual}")
        step = 20
        y0 = max(0, int(np.floor(y.min())) // step * step)
        y1 = min(height, int(np.ceil(y.max())) + 2 * step)
        work = [read_row(client, url, offset + 4 * width * row, width) for row in range(y0, y1, step)]
        rows = np.stack(await asyncio.gather(*work))[:, ::step]
        planes.append(map_coordinates(rows, ((y - y0) / step, x / step), order=1,
                                      mode="constant", cval=np.nan, prefilter=False))
    values, weights = planes
    valid = np.isfinite(values) & np.isfinite(weights) & (weights > 0)
    np.savez_compressed(path, values=values, valid=valid, urls=urls)
    print(f"Hubble F658N: {valid.mean():.1%} coverage", flush=True)


async def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("manifest", type=Path)
    parser.add_argument("output_directory", type=Path)
    args = parser.parse_args()
    config = json.loads(args.manifest.read_text())["targets"]["carina"]
    nx, ny, _ = config["grid"]
    field = config["fieldArcsec"]
    ra, dec = np.rad2deg(output_sky_grid(*config["center"], field, nx, ny, field))
    args.output_directory.mkdir(parents=True, exist_ok=True)
    timeout = aiohttp.ClientTimeout(total=180, sock_read=35)
    async with aiohttp.ClientSession(connector=aiohttp.TCPConnector(limit=24, limit_per_host=8), timeout=timeout) as client:
        await asyncio.gather(sample_hubble_acs(client, ra, dec, args.output_directory),
                             *(project(client, label, product, ra, dec, args.output_directory)
                               for label, product in FILTERS.items()))


if __name__ == "__main__":
    asyncio.run(run())
