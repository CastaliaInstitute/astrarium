"""Prepare PNOA terrain and matching aerial crops for the flight simulator.

Run with a working directory and output folder. Requires rasterio, numpy,
pyproj and gltfpack. Cached downloads are reusable. The raster service's
absolute surface and ground are 5 m, with building height at 2.5 m.
"""

from pathlib import Path
import sys
import json
import subprocess
import hashlib
from urllib.parse import urlencode
from math import radians, cos, sin
import numpy as np
from pyproj import Transformer, Proj
import rasterio as rio
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_bounds
from heritage_grid_mesh import pack_surface

cache, out = map(Path, sys.argv[1:3])
for folder in [cache, out]:
    folder.mkdir(exist_ok=True, parents=True)
sites = [
    ("tower", "1312", "Tower of Hercules", 43.38594, -8.40648, 240, 1.12),
    ("theatre", "664", "Roman Theatre and Amphitheatre", 38.91522, -6.33830, 320, 1.18),
    ("bridge", "664", "Roman Bridge over the Guadiana", 38.91433, -6.35110, 460, 1.78),
    ("aqueduct", "664", "Los Milagros Aqueduct", 38.92428, -6.34845, 420, 1.13),
]
to_grid = Transformer.from_crs(4326, 25830)
to_geo = Transformer.from_crs(25830, 4326)
proj = Proj(25830)
entries = {}
for key, site, title, lat, lon, w, distance in sites:
    x, y = map(round, to_grid.transform(lat, lon))
    lat, lon = to_geo.transform(x, y)
    bounds = (x - w, y - w, x + w, y + w)
    left, bottom, right, top = bounds
    sources = []

    def load(layer):
        if layer == "image":
            url = "https://www.ign.es/wms-inspire/pnoa-ma?" + urlencode(
                dict(
                    service="WMS",
                    version="1.3.0",
                    request="GetMap",
                    layers="OI.OrthoimageCoverage",
                    styles="",
                    crs="EPSG:25830",
                    bbox=",".join(map(str, bounds)),
                    width=2048,
                    height=2048,
                    format="image/jpeg",
                )
            )
        else:
            base = (
                "https://servicios.idee.es/wcs-inspire/mdt?"
                if layer.startswith("Elevacion")
                else "https://wcs-mds.idee.es/mds?"
            )
            url = base + urlencode(
                [
                    ("service", "WCS"),
                    ("version", "2.0.1"),
                    ("request", "GetCoverage"),
                    ("coverageId", layer),
                    ("format", "image/tiff"),
                    ("subset", f"x({left},{right})"),
                    ("subset", f"y({bottom},{top})"),
                ]
            )
        file = cache / (key + "-" + layer)
        if not file.exists():
            subprocess.run(
                [
                    "curl",
                    "-fsSL",
                    "--max-time",
                    "90",
                    "--retry",
                    "2",
                    url,
                    "-o",
                    file.with_suffix(".part"),
                ],
                check=True,
            )
            file.with_suffix(".part").replace(file)
        sources.append(
            dict(url=url, sha256=hashlib.sha256(file.read_bytes()).hexdigest())
        )
        with rio.open(file) as ds:
            if layer == "image":
                assert ds.shape == (2048, 2048) and ds.count == 3
                return ds.read()
            assert ds.crs.to_epsg() in (25830, 3042) and np.allclose(
                ds.bounds, bounds, rtol=0, atol=0.1
            )
            assert ds.res == (2.5, 2.5) if layer == "mdsn_e025" else ds.res == (5, 5)
            n = round(w * 2 / 2.5)
            return ds.read(
                1, out_shape=(n, n), out_dtype="float32", resampling=Resampling.bilinear
            )

    surface = load("mds05")
    ground = load("Elevacion25830_5")
    buildings = load("mdsn_e025")
    assert surface.min() >= 0 and surface.max() < 300 and buildings.min() >= 0
    # Use the finer building returns for walls and rooftops. Retain the absolute
    # surface over water and vegetation where no building return is present.
    a = np.where(buildings > 0, ground + buildings, surface)
    factors = proj.get_factors(lon, lat)
    name = "pnoa-" + key + "-" + site + ".glb"
    meta = dict(
        filename=name,
        credit="© Instituto Geográfico Nacional de España · PNOA",
        license="CC BY 4.0",
    )
    grid = pack_surface(a[None], meta, out, 2.5 / factors.meridional_scale)
    # Inscribe the north-up image in the original UTM square so no black corners
    # appear under the feathered edges.
    angle = radians(factors.meridian_convergence)
    extent = w / (abs(sin(angle)) + abs(cos(angle))) / factors.meridional_scale
    dx = extent / (111195 * cos(radians(lat)))
    dy = extent / 111195
    rect = (lon - dx, lat - dy, lon + dx, lat + dy)
    image = load("image")
    dest = np.zeros_like(image)
    transform = from_bounds(*rect, 2048, 2048)
    reproject(
        image,
        dest,
        src_transform=from_bounds(*bounds, 2048, 2048),
        src_crs="EPSG:25830",
        dst_transform=transform,
        dst_crs="EPSG:4326",
        resampling=Resampling.cubic,
    )
    jpg = name[:-4] + ".jpg"
    with rio.open(
        out / jpg,
        "w",
        driver="JPEG",
        width=2048,
        height=2048,
        count=3,
        dtype="uint8",
        quality=96,
    ) as dst:
        dst.write(dest)
    entries[name] = dict(
        site=site,
        **grid,
        lat=lat,
        lon=lon,
        bearing=factors.meridian_convergence,
        landmark=title,
        distance=distance,
        ortho=dict(
            url="surfaces/" + jpg,
            west=rect[0],
            south=rect[1],
            east=rect[2],
            north=rect[3],
        ),
        sources=sources,
    )
    print(key, grid, a.min(), a.max())
(out / "pnoa.json").write_text(json.dumps(entries, indent=2) + "\n")
