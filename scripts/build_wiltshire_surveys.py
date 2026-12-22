"""Regenerate the two one-metre Wiltshire flight surfaces.

Run from the project root with input and output directories as arguments.
Use rasterio, pyproj, numpy and gltfpack. Source Environment Agency lidar
via OpenTopography, https://doi.org/10.5069/G99K48GP, OGL v3.
Use original TIFF filenames from the ENG_1mDEM_be and ENG_1mDEM_hh folders.
The printed entries belong in survey-surfaces.json under the GLB filenames.
"""

import json
import rasterio
import pyproj
from rasterio.merge import merge
from pathlib import Path
import sys
from heritage_grid_mesh import pack_surface

d = Path(sys.argv[1])
out = Path(sys.argv[2])
out.mkdir(exist_ok=True, parents=True)

for ix, x, y, w, tiles in [
    (1, 410223, 169965, 440, ["SU16nw_DTM_1m", "SU17sw_DTM_1m"]),
    (0, 412245, 142196, 100, ["SU14sw_FZ_DSM_1m"]),
]:
    m = json.load(open("scripts/heritage-models.json"))["373"][ix]
    name = m["filename"]

    datasets = [rasterio.open(d / (n + ".tif")) for n in tiles]
    assert all(s.crs.to_epsg() == 27700 and s.res == (1, 1) for s in datasets)
    a, transform = merge(
        datasets, bounds=(x - w // 2, y - w // 2, x + w // 2, y + w // 2), nodata=-9999
    )
    assert a.shape == (1, w, w) and a.min() > 0 and a.max() < 300
    surface = pack_surface(a, m, out)
    lat, lon = pyproj.Transformer.from_crs(27700, 4326).transform(x, y)
    print(name, lat, lon, a.min(), a.max())

    print(
        dict(
            site="373",
            **surface,
            lat=round(lat, 8),
            lon=round(lon, 8),
            sources=tiles,
        )
    )
    for src in datasets:
        src.close()
