"""Verify the packaged survey inputs. This is not a frame-rate test."""
import io
import json
import math
from pathlib import Path
import struct
import sys
from zipfile import ZipFile

from PIL import Image


def verify(apk):
    root_dir = Path(__file__).resolve().parents[1]
    catalog = root_dir / "parent-pwa/heritage/catalog.json"
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    from national_parks_relief import PARKS
    expected = [str(s["id"]) for s in json.loads(catalog.read_text())]
    expected += [park["id"] for park in PARKS]
    root = "assets/scene/unesco/"
    with ZipFile(apk) as archive:
        def read(key):
            return archive.read(root + key)

        sites = json.loads(read("route.json"))
        directory = json.loads(read("directory.json"))
        route = io.BytesIO(read("route.bin"))
        count, = struct.unpack(">I", route.read(4))
        ids = [str(s["id"]) for s in sites]
        if (count != len(directory) or count != len(set(ids)) or
                sorted(expected) != sorted(ids) or count != len(ids)):
            raise ValueError("Catalog and packaged destination counts or IDs disagree")
        models = []
        for item, entry, key in zip(sites, directory, ids):
            length, = struct.unpack(">H", route.read(2))
            name = route.read(length).decode()
            size, = struct.unpack(">I", route.read(4))
            if (name != "unesco-" + key or json.loads(route.read(size)) != item or
                    entry != {k: item[k] for k in ("id", "name", "country")}):
                raise ValueError(f"Route or directory mismatch at {key}")
            dem = read(key + ".dem")
            span, = struct.unpack_from(">I", dem)
            if len(dem) != 132102 or span != item["span"] or not (
                    0 < item["orbitRadius"] < span / 2 and math.isfinite(item["orbitAltitude"])
                    and abs(item["latitude"]) <= 90 and abs(item["longitude"]) <= 180):
                raise ValueError(f"Invalid survey parameters at {key}")
            with Image.open(io.BytesIO(read(key + ".jpg"))) as image:
                image.load()
            if root + key + ".structure" in archive.namelist():
                models.append(key)
        if route.read(1):
            raise ValueError("Trailing records")
        return dict(destinations=count, terrain_maps=count, decoded_images=count, structures=models)


if __name__ == "__main__":
    print(json.dumps(verify(sys.argv[1]), indent=2))
