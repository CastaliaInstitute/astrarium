"""Match GeoNames railway stations and stops to Natural Earth rail geometry.

Download https://download.geonames.org/export/dump/allCountries.zip then run
python3 scripts/build_rail_stations.py allCountries.zip
GeoNames CC BY 4.0 https://www.geonames.org/
"""
from collections import defaultdict
from math import cos, radians, hypot, floor, ceil
from pathlib import Path
from struct import iter_unpack, unpack
from zipfile import ZipFile
import json
import sys

root = Path(__file__).resolve().parents[1] / 'parent-pwa'
radius = 1.0  # maximum offset in km
scale = radians(1)*6371
grid = defaultdict(list)
with (root/'rail-atlas.bin').open('rb') as stream:
    edge = 0
    while header := stream.read(4):
        count = int(unpack('<f', header)[0])
        points = iter_unpack('<ff', stream.read(count*8))
        x, y = next(points)
        distance = 0
        for u, v in points:
            c = cos(radians((y+v)/2))
            dx, dy = (u-x)*c, v-y
            length = hypot(dx, dy)*scale
            segment = (edge, x, y, dx, dy, c, distance, length)
            for i in range(floor(min(x,u)*40), floor(max(x,u)*40)+1):
                for j in range(floor(min(y,v)*40), floor(max(y,v)*40)+1):
                    grid[i,j].append(segment)
            distance += length
            x, y = u, v
        edge += 1


def match(lon, lat):
    a, b = floor(lon*40), floor(lat*40)
    width = ceil(radius*40/scale/max(.01, cos(radians(lat))))
    best, result = (radius/scale)**2, None
    for i in range(a-width, a+width+1):
        for j in range(b-1, b+2):
            for edge, x, y, dx, dy, c, distance, length in grid.get((i,j), ()):
                rx, ry = (lon-x)*c, lat-y
                f = min(1, max(0, (rx*dx+ry*dy)/(dx*dx+dy*dy)))
                error = (rx-f*dx)**2+(ry-f*dy)**2
                if error < best:
                    best = error
                    result = edge, round(distance+f*length, 5)
    return result


def rows():
    with ZipFile(sys.argv[1]) as archive, archive.open('allCountries.txt') as source:
        for row in source:
            if b'\tS\tRSTN\t' in row or b'\tS\tRSTP\t' in row:
                fields = row.decode().split('\t')
                yield fields[1], fields[4], fields[5], fields[8]


stations = set()
for name, lat, lon, country in rows():
    location = match(float(lon), float(lat))
    if location:
        stations.add((name, country, *location))
(root/'rail-stations.json').write_text(json.dumps(sorted(stations), ensure_ascii=False, separators=(',', ':')))
print(len(stations), 'matched stations')
