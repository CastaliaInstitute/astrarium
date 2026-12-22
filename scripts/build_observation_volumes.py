#!/usr/bin/env python3
"""Build co-registered emission volumes from Atlas calibrated telescope renders."""
import gzip
import json
from pathlib import Path
import struct

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, median_filter
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parents[1]
OBS = ROOT / "parent-pwa/observations"
OUT = OBS / "volumes"
GRID = (160, 160, 80)
ROMAN = "imported/orion-roman-wfi-first-light"
ORION_WEBB = "imported/orion-nebula-m42-independent-2026-re-reduction-jwst-f277w-f300m-f335m-f360m-f444w-f470n-palette-rgb"
M16_WEBB = "m16-jwst/highres/m16-nircam-mast-composite"
M16_HUBBLE = "m16-hst/m16-wfc3uvis-mast-composite"

TARGETS = {
    "orion": {
        "name": "Orion Nebula", "distanceLy": 1400, "fieldArcsec": 240,
        "center": [83.8134232525, -5.3730811989], "depthWidthRatio": 0.8,
        "geometry": "Modeled curved emission layers. Roman and Webb constrain the Earth-view projection.",
        "inputs": [
            ("roman", "Roman WFI", ROMAN, [83.8134232525, -5.3730811989], 240),
            ("webb", "Webb NIRCam", ORION_WEBB, [83.8088, -5.3872], 60),
        ],
    },
    "m16": {
        "name": "Pillars of Creation", "distanceLy": 6500, "fieldArcsec": 200,
        "center": [274.721587, -13.841549], "depthWidthRatio": 0.8,
        "geometry": "Depth near the pillars follows the STScI visualization mesh, with modeled thickness and diffuse surroundings.",
        "inputs": [
            ("webb", "Webb NIRCam", M16_WEBB, [274.721587, -13.841549], 200),
            ("hubble", "Hubble WFC3/UVIS", M16_HUBBLE, [274.721587, -13.841549], 200),
        ],
    },
}


def aligned_image(stem, target, image_center, size):
    source = np.asarray(Image.open(OBS / (stem + ".png")).convert("RGB"), dtype=np.float32) / 255
    nx, ny, _ = GRID
    x, y = np.meshgrid((np.arange(nx) + 0.5) / nx - 0.5, 0.5 - (np.arange(ny) + 0.5) / ny)
    # Small-angle tangent-plane registration. These north-up fields are <= 4 arcmin.
    offset = (np.array(target["center"]) - image_center) * 3600
    offset[0] *= np.cos(np.deg2rad(image_center[1]))
    sx = ((x * target["fieldArcsec"] + offset[0]) / size + 0.5) * source.shape[1] - 0.5
    sy = (0.5 - (y * target["fieldArcsec"] + offset[1]) / size) * source.shape[0] - 0.5
    diffuse = median_filter(source, size=(5, 5, 1))
    return np.stack([map_coordinates(diffuse[:, :, i], (sy, sx), order=1, mode="constant") for i in range(3)], -1)


def profiles(target):
    nx, ny, nz = GRID
    x, y = np.meshgrid(np.linspace(-1, 1, nx), np.linspace(1, -1, ny))
    z = np.linspace(-1, 1, nz)[:, None, None]
    warp = 0.23 * np.sin(2.6 * x + y) - 0.20 * np.cos(2.5 * y - x)
    if target == "m16":
        raw = gzip.decompress((OBS / "m16-jwst/pillars-stsci-mesh.bin.gz").read_bytes())
        if raw[:8] != b"ASTL3D1\0":
            raise ValueError("Unknown Pillars mesh format")
        count, = struct.unpack_from("<I", raw, 8)
        vertices = np.frombuffer(raw, dtype="<f4", offset=40, count=count * 3).reshape(-1, 3)
        extent = np.ptp(vertices, axis=0)
        local = vertices - (vertices.min(axis=0) + vertices.max(axis=0)) / 2
        uv = local[:, [0, 2]] * 2 / max(extent[0], extent[2])
        distances, ids = cKDTree(uv).query(np.stack([x, y], axis=-1))
        confidence = np.exp(-np.square(distances / 0.16))
        warp = confidence * (-local[ids, 1] / extent[1]) + (1 - confidence) * warp
        warp = gaussian_filter(warp, 1.2)
    main = np.exp(-0.5 * np.square((z - warp) / (0.105 + 0.035 * (1 - x*x))))
    front = np.exp(-0.5 * np.square((z - warp - 0.33 - 0.12 * np.sin(5*y + 2*x)) / 0.10))
    rear = np.exp(-0.5 * np.square((z - warp + 0.33 + 0.12 * np.cos(4*x)) / 0.14))
    density = 0.64 * main + 0.19 * front + 0.17 * rear
    # Vary the emissivity at each depth, then renormalize each telescope sightline.
    rng = np.random.default_rng(20261209)
    structure = gaussian_filter(rng.normal(size=density.shape), (3.0, 6.0, 6.0))
    density *= np.exp(0.48 * structure / structure.std())
    return density / density.sum(axis=0)


def stars_for(target):
    if target == "orion":
        return json.loads((ROOT / "artifacts/roman-orion/roman-orion-3d.json").read_text())["stars"]
    rows = json.loads((OBS / "m16-jwst/gaia-dr3-wide-stars.json").read_text())["stars"]
    stars = []
    for row in rows:
        p, error = row["parallax_mas"], row["parallax_error_mas"]
        if p < 10 * error:
            continue
        distance = 3261.563777 / p
        ra, dec = np.deg2rad([row["ra_deg"], row["dec_deg"]])
        stars.append({
            "gaia": row["source_id"], "distanceLy": distance,
            "positionLy": (distance * np.array([np.cos(dec)*np.cos(ra),
                                                np.cos(dec)*np.sin(ra), np.sin(dec)])).tolist(),
            "gMag": row["g_mag"], "bpRp": row["bp_rp"],
        })
    return stars


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = {"grid": GRID, "encoding": "RGBA8 gzip; X then Y north-to-south then Z from far to near", "targets": {}}
    for key, target in TARGETS.items():
        distribution = profiles(key)
        layers = []
        for layer, name, stem, center, size in target["inputs"]:
            image = aligned_image(stem, target, center, size)
            peak = image.max(axis=2)
            rgb = image / np.maximum(peak[:, :, None], 1e-5)
            density = np.minimum(1, distribution * np.maximum(0, peak - 0.025) ** 1.3 * 8)
            voxels = np.empty((*density.shape, 4), dtype=np.uint8)
            voxels[..., :3] = np.rint(rgb[None] * 255)
            voxels[..., 3] = np.rint(density * 255)
            voxels[density < 0.002, :3] = 0
            filename = f"{key}-{layer}.rgba.gz"
            (OUT / filename).write_bytes(gzip.compress(voxels.tobytes(), mtime=0))
            layers.append({"name": name, "file": filename, "image": "../" + stem + ".png", "fieldArcsec": size})
        stars = stars_for(key)
        catalog = []
        for star in stars:
            catalog.append({name: star[name] for name in ("gaia", "distanceLy", "positionLy", "gMag", "bpRp")})
        stars_name = f"{key}-stars.json"
        (OUT / stars_name).write_text(json.dumps(catalog, separators=(",", ":")) + "\n")
        manifest["targets"][key] = {k: v for k, v in target.items() if k != "inputs"} | {"layers": layers, "stars": stars_name}
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")


if __name__ == "__main__":
    main()
