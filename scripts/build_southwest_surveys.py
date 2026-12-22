"""Build Mesa Verde and Chaco flight surfaces from the USGS 3DEP catalog.

Run at the repository root with the original Chaco GeoTIFF and an output
directory as arguments. Use the Chaco raster URL in scripts/heritage-models.json.
Mesa Verde uses the local full-resolution catalog mesh. Both sources are public domain.
"""

import hashlib
import json
from pathlib import Path
import struct
import sys
import numpy as np
import pyproj
import rasterio
from rasterio.windows import Window
from heritage_grid_mesh import pack_surface

out = Path(sys.argv[2])
out.mkdir(exist_ok=True, parents=True)
catalog = json.loads(Path("scripts/heritage-models.json").read_text())
entries = {}
for site, crs, width, lat, lon, name in [
    ("27", 26912, 280, 37.16646, -108.47344, "Cliff Palace"),
    ("353", 26913, 360, 36.06065, -107.96161, "Pueblo Bonito"),
]:
    model = next(
        v
        for v in catalog[site]
        if v.get("terrain")
        and v["filename"].startswith(("mesa-verde-cliff", "chaco-canyon"))
    )
    x, y = pyproj.Transformer.from_crs(4326, crs).transform(lat, lon)
    if site == "27":
        path = Path("data/heritage") / model["filename"]
        assert hashlib.sha256(path.read_bytes()).hexdigest() == model["sha256"]
        with path.open("rb") as f:
            size = struct.unpack_from("<I", f.read(20), 12)[0]
            gltf = json.loads(f.read(size))
        meta = gltf["nodes"][0]["extras"]
        ox, oy, oz = meta["originAtFirstSample"]
        assert meta["resolutionMeters"] == 1 and str(crs) in meta["sourceCrs"]
        _, _, cols, rows = meta["rasterWindow"]
        v = np.memmap(
            path, dtype="<f4", mode="r", offset=28 + size, shape=(rows, cols, 3)
        )
        col, row = round(x - ox + 0.5) - width // 2, round(oy - y + 0.5) - width // 2
        a = v[row : row + width, col : col + width, 1].copy()[None] + oz
        cx, cy = ox + col + (width - 1) / 2, oy - row - (width - 1) / 2
    else:
        with rasterio.open(sys.argv[1]) as ds:
            assert ds.crs.to_epsg() == crs and ds.res == (1, 1)
            u, v = ~ds.transform * (x, y)
            col, row = round(u) - width // 2, round(v) - width // 2
            a = ds.read([1], window=Window(col, row, width, width), masked=True)
            assert not np.ma.getmaskarray(a).any()
            a = a.data
            cx, cy = ds.transform * (col + width // 2, row + width // 2)
    assert a.shape == (1, width, width) and a.min() > 1500 and a.max() < 2400
    lat, lon = pyproj.Transformer.from_crs(crs, 4326).transform(cx, cy)
    grid = pack_surface(a, model, out)
    entries[model["filename"]] = dict(
        site=site,
        **grid,
        lat=round(lat, 8),
        lon=round(lon, 8),
        sources=[model["terrain"]["raster"].split("/")[-1]],
        landmark=name,
    )
print(json.dumps(entries, indent=2))
