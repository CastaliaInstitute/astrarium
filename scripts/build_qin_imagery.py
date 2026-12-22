#!/usr/bin/env python3
"""Drape EOX Sentinel-2 cloudless imagery over the Qin elevation grid."""
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
import json
from pathlib import Path
from urllib.request import urlopen
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]/'parent-pwa/heritage/qin'
BASE='https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/GoogleMapsCompatible'

def main():
    site=json.loads((ROOT/'site.json').read_text())
    cx,cy=site['originPixel']; left,top=cx-256,cy-256; zoom=site['zoom']
    tiles=[(x,y) for y in range(top//256,(top+512)//256+1)
           for x in range(left//256,(left+512)//256+1)]
    def fetch(tile):
        x,y=tile
        with urlopen(f'{BASE}/{zoom}/{y}/{x}.jpg',timeout=30) as response:
            return tile,Image.open(BytesIO(response.read())).convert('RGB')
    x0,y0=left//256,top//256
    mosaic=Image.new('RGB',((max(x for x,y in tiles)-x0+1)*256,
                            (max(y for x,y in tiles)-y0+1)*256))
    with ThreadPoolExecutor(max_workers=6) as pool:
        for (x,y),image in pool.map(fetch,tiles):
            mosaic.paste(image,((x-x0)*256,(y-y0)*256))
    x,y=left-x0*256,top-y0*256
    mosaic.crop((x,y,x+513,y+513)).save(ROOT/'terrain-imagery.jpg',quality=94)
    (ROOT/'imagery-sources.json').write_text(json.dumps({
        'layer':'s2cloudless_3857','attribution':'Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2016 & 2017)',
        'license':'CC BY 4.0','tiles':[f'{BASE}/{zoom}/{y}/{x}.jpg' for x,y in tiles],
        'note':'Tiles cropped and mosaicked to match the terrain grid.'},indent=2)+'\n')

if __name__=='__main__':main()
