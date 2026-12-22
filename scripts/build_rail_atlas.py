"""Run with pyshp 3 and a local Natural Earth archive downloaded from
https://naturalearth.s3.amazonaws.com/10m_cultural/ne_10m_railroads.zip
"""
import struct
import sys
from pathlib import Path
import shapefile

target = Path(__file__).resolve().parents[1] / "parent-pwa" / "rail-atlas.bin"
with shapefile.Reader(sys.argv[1]) as source, target.open("wb") as output:
    for shape in source.iterShapes():
        ends = [*shape.parts, len(shape.points)]
        for start, stop in zip(ends, ends[1:]):
            points = []
            for lon, lat in shape.points[start:stop]:
                point = struct.pack("<ff", lon, lat)
                if not points or points[-1] != point:
                    points.append(point)
            if len(points) >= 2:
                output.write(struct.pack("<f", len(points)))
                output.writelines(points)
