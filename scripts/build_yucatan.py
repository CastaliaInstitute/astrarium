"""Build Reality View terrain. Requires numpy, rasterio, pyproj and shapely."""
import gzip
import urllib.request
from pathlib import Path
import numpy as np
import pyproj
import rasterio
from rasterio.transform import from_bounds
from rasterio.warp import reproject, Resampling
import shapely

out = Path(__file__).resolve().parents[1] / 'parent-pwa/terrain-data/yucatan'
out.mkdir(exist_ok=True, parents=True)
utm = pyproj.Transformer.from_crs(4326, 32616, always_xy=True)
lon, lat = -87.56930, 20.15800
for zone in [16, 15]:
    url = f'https://portal.opentopography.org/getGeoJson?host=OT&id=OTSDEM.112026.326{zone}.1&isRaster=true'
    shape = shapely.from_geojson(urllib.request.urlopen(url).read())
    assert not shape.covers(shapely.Point(lon, lat))
    if zone == 16:
        projected = shapely.transform(shape, utm.transform, interleaved=False)
        print('Nearest eastern footprint (m)', projected.distance(shapely.Point(*utm.transform(lon, lat))))

def save(name, grid, bounds):
    assert np.isfinite(grid).all() and grid.min() > -10 and grid.max() < 100
    h, w = grid.shape
    with rasterio.open(out / (name+'.tif'), 'w', driver='GTiff', width=w, height=h,
                       count=1, dtype='float32', crs='EPSG:4326', compress='deflate',
                       transform=from_bounds(*bounds, w, h)) as dst:
        dst.write(grid, 1)
    print(name, grid.shape, grid.min(), grid.max())

url = 'https://s3.amazonaws.com/elevation-tiles-prod/skadi/N20/N20W088.hgt.gz'
hgt = gzip.decompress(urllib.request.urlopen(url).read())
grid = np.frombuffer(hgt, dtype='>i2').reshape(3601, 3601)
i, j = round((21-lat)*3600), round((lon+88)*3600)
save('chan-hol', grid[i-96:i+97, j-96:j+97],
     (-88+(j-96.5)/3600, 21-(i+96.5)/3600, -88+(j+96.5)/3600, 21-(i-96.5)/3600))

url = ('https://opentopography.s3.sdsc.edu/raster/MX13E_Britton/DTM_1m/'
       'Yuc_Out_Yuc/Out_Yuc_Glas/Out_Yuc_Glas/OutYuc_GLAS_l1s447_DEM_1m_v1.tif')
# A continuous, fully measured square in the southern end of the flight line.
x, y = -87.5061728, 20.1588161
dx, dy = 128/104550, 128/110710
bounds = (x-dx,y-dy,x+dx,y+dy)
assert projected.covers(shapely.transform(shapely.box(*bounds), utm.transform, interleaved=False))
tile = np.empty((256,256), dtype=np.float32)
with rasterio.MemoryFile(urllib.request.urlopen(url).read()) as src, src.open() as dem:
    reproject(rasterio.band(dem,1), tile, dst_transform=from_bounds(*bounds,256,256),
              dst_crs='EPSG:4326', dst_nodata=np.nan, resampling=Resampling.bilinear)
save('gliht', tile, bounds)
