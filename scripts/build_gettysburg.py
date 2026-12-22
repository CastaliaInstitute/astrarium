"""Regenerate the Gettysburg atlas grid with rasterio, numpy and Pillow."""
from pathlib import Path
from urllib.request import urlopen
from io import BytesIO

import numpy as np
import rasterio
from PIL import Image
from rasterio.enums import Resampling

out = Path(__file__).resolve().parents[1] / 'parent-pwa/battles'
bounds = (-77.28, 39.78, -77.20, 39.86)
dem = 'https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/TIFF/current/n40w078/USGS_13_n40w078.tif'
aerial = ('https://imagery.pasda.psu.edu/arcgis/rest/services/pasda/NAIP2024/MapServer/export'
          '?bbox=-77.28,39.78,-77.20,39.86&bboxSR=4326&imageSR=4326&size=3072,3072&format=jpg&f=image')

def terrain():
    # Pad half a sample so the outer vertex centres lie exactly on the bounds.
    pad = .04 / 768
    west, south, east, north = bounds
    with rasterio.open('/vsicurl/' + dem) as src:
        window = src.window(west-pad, south-pad, east+pad, north+pad)
        grid = src.read(1, window=window, out_shape=(769,769), resampling=Resampling.bilinear)
    assert 0 < grid.min() < grid.max() < 500
    np.rint(grid*10).astype('<u2').tofile(out/'elevation.u16')

def photograph(data):
    image = Image.open(BytesIO(data))
    assert image.size == (3072,3072)
    image.convert('RGB').save(out/'naip.webp', quality=87)

if __name__ == '__main__':
    terrain()
    photograph(urlopen(aerial, timeout=180).read())
