"""Prepare the Chichén Itzá map collar. Run with a download cache directory.
Requires numpy, pyproj and rasterio. Credits are in docs/chichen-journey.md.
"""

import subprocess
import sys
from pathlib import Path
import numpy as np
import rasterio
from pyproj import Transformer
from rasterio.warp import reproject, Resampling
from rasterio.transform import from_bounds

cache = Path(sys.argv[1])
cache.mkdir(parents=True, exist_ok=True)
out = Path("parent-pwa/terrain-data/chichen")
out.mkdir(parents=True, exist_ok=True)


def source(name, url):
    f = cache / name
    if not f.exists():
        subprocess.run(
            ["curl", "-fsSL", "--retry", "2", url, "-o", f.with_suffix(".part")],
            check=True,
        )
        f.with_suffix(".part").replace(f)
    return f


image = source(
    "map.jpg",
    "https://tiles.maps.eox.at/wms?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&SRS=EPSG:4326&BBOX=-88.64546,20.61047,-88.49184,20.75501&WIDTH=1600&HEIGHT=1600&LAYERS=s2cloudless&STYLES=&FORMAT=image/jpeg",
)
dem = source(
    "dem.tif",
    "https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N20_00_W089_00_DEM/Copernicus_DSM_COG_10_N20_00_W089_00_DEM.tif",
)
with rasterio.open(image) as img:
    assert img.shape == (1600, 1600) and img.count == 3 and img.read(1).std() > 5
(out / "satellite.jpg").write_bytes(image.read_bytes())
# Match the azimuthal equidistant metre grid in build_chichen_grounds.py.
crs = "+proj=aeqd +lat_0=20.68274 +lon_0=-88.56865 +datum=WGS84 +units=m"
step = 16000 / 512
edge = 8000 + step / 2
z = np.full((513, 513), -9999, dtype="float32")
with rasterio.open(dem) as src:
    reproject(
        rasterio.band(src, 1),
        z,
        dst_transform=from_bounds(-edge, -edge, edge, edge, 513, 513),
        dst_crs=crs,
        resampling=Resampling.bilinear,
        dst_nodata=-9999,
    )
assert z.min() > 0 and z.max() < 128
print(z.min(), z.max(), z[256, 256])
np.rint(z * 2).astype("uint8").tofile(out / "heights.bin")
transform = Transformer.from_crs(crs, 4326, always_xy=True)
print(transform.transform(8000, 8000))
