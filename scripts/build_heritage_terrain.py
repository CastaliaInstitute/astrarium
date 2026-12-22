#!/usr/bin/env python3
"""Build cataloged terrain GLBs from elevation data.

Requires numpy and rasterio, plus laspy[lazrs,pyproj] for point-cloud recipes.
GSI elevation tiles also require Pillow.
The output uses local metre coordinates with Y up,
X east, and Z south. Each GLB records its projected grid origin and upstream tile.
"""
import argparse
from contextlib import ExitStack
from email import policy
from email.parser import BytesParser
import gzip
from io import BytesIO
import json
from math import floor, pi
from pathlib import Path
import struct
import tarfile
from shutil import copyfileobj
from tempfile import NamedTemporaryFile
from urllib.error import HTTPError
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen

import numpy as np
import rasterio
from rasterio.transform import from_origin
from rasterio.merge import merge
from rasterio.vrt import WarpedVRT
from rasterio.warp import reproject, transform_bounds
from rasterio.windows import Window

from build_heritage_catalog import MODELS, ROOT, valid_model


def terrain_arrays(elevation, resolution):
    height, width = elevation.shape
    row, col = np.indices((height, width), dtype=np.float32)
    vertices = np.stack((col * resolution, elevation - elevation.min(), row * resolution), axis=-1)
    base = np.arange(height * width, dtype=np.uint32).reshape(height, width)[:-1, :-1]
    faces = np.stack((base, base + width, base + 1,
                      base + 1, base + width, base + width + 1), axis=-1).reshape(-1, 3)
    if np.ma.is_masked(elevation):
        valid = ~np.ma.getmaskarray(elevation).ravel()
        faces = faces[valid[faces].all(axis=1)]
        if not len(faces):
            raise ValueError("The source has no complete triangles")
        used = np.zeros(valid.shape, dtype=bool)
        used[faces] = True
        mapping = np.cumsum(used, dtype=np.uint32) - 1
        faces = mapping[faces]
        vertices = vertices.reshape(-1, 3)[used]
        points = vertices[faces]
        area_normals = np.cross(points[:, 1] - points[:, 0], points[:, 2] - points[:, 0])
        normals = np.zeros_like(vertices)
        np.add.at(normals, faces, area_normals[:, None, :])
    else:
        south_slope, east_slope = np.gradient(elevation, resolution)
        normals = np.stack((-east_slope, np.ones_like(elevation), -south_slope), axis=-1)

    normals /= np.sqrt(np.sum(normals * normals, axis=-1, keepdims=True))
    return (vertices.reshape(-1, 3).astype("<f4"), normals.reshape(-1, 3).astype("<f4"),
            faces.ravel().astype("<u4"))


def write_glb(output, elevation, extras, texture=None):
    vertices, normals, indexes = terrain_arrays(elevation, extras["resolutionMeters"])
    if texture is not None:
        from build_heritage_geometry import Glb

        resolution = extras["resolutionMeters"]
        size = np.array(elevation.shape[::-1]) * resolution
        uvs = (vertices[:, [0, 2]] + resolution / 2) / size
        glb = Glb("Elevation surface", extras)
        glb.add_primitive(
            attributes={"POSITION": glb.accessor(vertices, "VEC3", 5126, 34962, bounds=True),
                        "TEXCOORD_0": glb.accessor(uvs.astype("<f4"), "VEC2", 5126, 34962)},
            indices=glb.accessor(indexes, "SCALAR", 5125, 34963, bounds=True),
            material=glb.unlit_material([1, 1, 1, 1], texture),
        )
        glb.write(output)
        return len(indexes) // 3
    arrays = [vertices, normals, indexes]
    views = []
    offset = 0
    for array, target in zip(arrays, (34962, 34962, 34963), strict=True):
        views.append({"buffer": 0, "byteOffset": offset, "byteLength": array.nbytes, "target": target})
        offset += array.nbytes

    document = {
        "asset": {"version": "2.0", "generator": "Atlas Projector terrain builder"},
        "scene": 0,
        "scenes": [{"nodes": [0]}],
        "nodes": [{"mesh": 0, "extras": extras}],
        "meshes": [{"primitives": [{"attributes": {"POSITION": 0, "NORMAL": 1}, "indices": 2,
                                    "material": 0}]}],
        "materials": [{"pbrMetallicRoughness": {"baseColorFactor": [0.63, 0.57, 0.43, 1],
                                                "metallicFactor": 0, "roughnessFactor": 1}}],
        "buffers": [{"byteLength": offset}],
        "bufferViews": views,
        "accessors": [
            {"bufferView": 0, "componentType": 5126, "count": len(vertices), "type": "VEC3",
             "min": vertices.min(axis=0).tolist(), "max": vertices.max(axis=0).tolist()},
            {"bufferView": 1, "componentType": 5126, "count": len(normals), "type": "VEC3"},
            {"bufferView": 2, "componentType": 5125, "count": len(indexes), "type": "SCALAR",
             "min": [0], "max": [len(vertices) - 1]},
        ],
    }
    header = json.dumps(document, separators=(",", ":"), ensure_ascii=True).encode("ascii")
    header += b" " * (-len(header) % 4)
    output.write(struct.pack("<4sII", b"glTF", 2, 28 + len(header) + offset))
    output.write(struct.pack("<I4s", len(header), b"JSON"))
    output.write(header)
    output.write(struct.pack("<I4s", offset, b"BIN\0"))
    for array in arrays:
        output.write(memoryview(array).cast("B"))
    return len(indexes) // 3


def write_raster_response(response, output):
    content_type = response.headers.get("Content-Type", "application/octet-stream")
    if content_type.lower().startswith("multipart/"):
        message = BytesParser(policy=policy.default).parsebytes(
            b"Content-Type: " + content_type.encode("ascii") + b"\r\n\r\n" + response.read()
        )
        rasters = [part for part in message.iter_parts() if part.get_content_type() == "image/tiff"]
        if len(rasters) != 1:
            raise ValueError("Expected one GeoTIFF in the raster coverage response")
        output.write(rasters[0].get_payload(decode=True))
    else:
        copyfileobj(response, output)


def rasterize_ground_points(recipe, output, cache_directory):
    """Build a DEM from the lowest classified ground return in each cell."""
    import laspy

    settings = recipe["groundPoints"]
    west, north = settings["upperLeft"]
    width, height = settings["shape"]
    resolution = recipe["resolutionMeters"]
    grid = rasterio.transform.from_origin(west, north, resolution, resolution)
    elevation = np.full((height, width), np.inf, dtype=np.float32)
    crs = None
    for asset in settings["tiles"]:
        path = cache_directory / (asset["sha256"] + ".laz")
        if not valid_model(path, asset):
            with NamedTemporaryFile(dir=cache_directory, delete=False) as download:
                temporary = Path(download.name)
                try:
                    with urlopen(asset["url"], timeout=120) as response:
                        copyfileobj(response, download)
                    download.flush()
                    if not valid_model(temporary, asset):
                        raise ValueError(f"Point cloud differs from the pinned bytes for {path.name}")
                    temporary.replace(path)
                finally:
                    temporary.unlink(missing_ok=True)
        with laspy.open(path) as source:
            source_crs = source.header.parse_crs()
            if source_crs is None and asset.get("crsFromTileIndex"):
                from pyproj import CRS

                source_crs = CRS.from_user_input(settings["crs"])
            if source_crs is None or (crs is not None and source_crs != crs):
                raise ValueError("Point-cloud tiles must declare the same coordinate system")
            crs = source_crs
            for points in source.chunk_iterator(250_000):
                ground = (points.classification == 2) & ~np.asarray(points.withheld, dtype=bool)
                col = np.floor((np.asarray(points.x)[ground] - west) / resolution).astype(np.intp)
                row = np.floor((north - np.asarray(points.y)[ground]) / resolution).astype(np.intp)
                inside = (row >= 0) & (row < height) & (col >= 0) & (col < width)
                np.minimum.at(elevation, (row[inside], col[inside]), np.asarray(points.z)[ground][inside])
    if crs is None:
        raise ValueError("At least one point-cloud tile is required")

    nodata = -9999
    elevation[~np.isfinite(elevation)] = nodata
    with rasterio.open(output, "w", driver="GTiff", height=height, width=width, count=1,
                       dtype="float32", crs=crs.to_wkt(), transform=grid,
                       nodata=nodata, compress="deflate") as raster:
        raster.write(elevation, 1)


def rasterize_gsi_tiles(recipe, output):
    """Project GSI's signed centimetre PNG tiles to the local metre grid."""
    from PIL import Image

    tiles = recipe["gsiTiles"]
    zoom = tiles["zoom"]
    layer = tiles["layer"]
    resolution = recipe["resolutionMeters"]
    west, north = tiles["west"], tiles["north"]
    width, height = tiles["width"], tiles["height"]
    crs = tiles["crs"]
    grid = from_origin(west, north, resolution, resolution)
    bounds = (west, north - height * resolution, west + width * resolution, north)
    xmin, ymin, xmax, ymax = transform_bounds(crs, "EPSG:3857", *bounds)
    half_world = pi * 6378137
    tile_width = 2 * half_world / (2 ** zoom)
    first_x, last_x = (floor((x + half_world) / tile_width) for x in (xmin, xmax))
    first_y, last_y = (floor((half_world - y) / tile_width) for y in (ymax, ymin))
    nodata = -9999
    mosaic = np.full(((last_y - first_y + 1) * 256, (last_x - first_x + 1) * 256),
                     nodata, dtype=np.float32)
    for y in range(first_y, last_y + 1):
        for x in range(first_x, last_x + 1):
            url = f"https://cyberjapandata.gsi.go.jp/xyz/{layer}/{zoom}/{x}/{y}.png"
            request = Request(url, headers={"User-Agent": "Atlas Projector/1.0"})
            try:
                with urlopen(request, timeout=25) as response:
                    data = response.read()
            except HTTPError as exc:
                if exc.code == 404:
                    continue
                raise
            with Image.open(BytesIO(data)) as image:
                if image.size != (256, 256):
                    raise ValueError(f"Unexpected elevation tile size for {url}")
                rgb = np.asarray(image.convert("RGB"), dtype=np.int32)
            code = rgb @ np.array([65536, 256, 1], dtype=np.int32)
            signed = np.where(code < 2**23, code, code - 2**24)
            elevation = np.where(code == 2**23, nodata, signed * 0.01)
            row, col = (y - first_y) * 256, (x - first_x) * 256
            mosaic[row:row+256, col:col+256] = elevation
    source_grid = from_origin(first_x * tile_width - half_world,
                              half_world - first_y * tile_width, tile_width / 256, tile_width / 256)
    elevation = np.full((height, width), nodata, dtype=np.float32)
    reproject(mosaic, elevation, src_transform=source_grid, src_crs="EPSG:3857",
              src_nodata=nodata, dst_transform=grid, dst_crs=crs, dst_nodata=nodata)
    with rasterio.open(output, "w", driver="GTiff", width=width, height=height, count=1,
                       dtype="float32", crs=crs, transform=grid, nodata=nodata) as raster:
        raster.write(elevation, 1)


def raster_path(recipe, cache_directory):
    asset = recipe.get("rasterAsset")
    member = recipe.get("rasterArchiveMember")
    if not asset:
        if member:
            return f"/vsizip//vsicurl/{recipe['raster']}/{member}"
        return recipe["raster"]
    cache_directory.mkdir(parents=True, exist_ok=True)
    raster_suffix = Path(urlsplit(recipe["raster"]).path).suffix.lower()
    suffix = ".bag" if raster_suffix == ".bag" else ".tif"
    if member:
        suffix = ".zip"
    target = cache_directory / (asset["sha256"] + suffix)
    location = f"/vsizip/{target.resolve()}/{member}" if member else target
    if valid_model(target, asset):
        return location

    temporary = None
    try:
        with NamedTemporaryFile(dir=cache_directory, delete=False) as output:
            temporary = Path(output.name)
            if "groundPoints" in recipe:
                rasterize_ground_points(recipe, temporary, cache_directory)
            elif "gsiTiles" in recipe:
                rasterize_gsi_tiles(recipe, temporary)
            else:
                request = Request(recipe["raster"], headers={"User-Agent": "Atlas Projector/1.0"})
                with urlopen(request, timeout=90) as response:
                    write_raster_response(response, output)
        if not valid_model(temporary, asset):
            raise ValueError(f"Source GeoTIFF differs from the pinned bytes for {target.name}")
        temporary.replace(target)
        return location
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def read_raster_mosaic(recipe, cache_directory):
    from build_heritage_geometry import source_path

    mosaic = recipe["rasterMosaic"]
    resolution = recipe["resolutionMeters"]
    crs = rasterio.crs.CRS.from_user_input(mosaic["crs"])
    with ExitStack() as stack:
        sources = []
        for asset in mosaic["tiles"]:
            if member := asset.get("archiveMember"):
                raster = {"raster": asset["url"], "rasterArchiveMember": member}
                if "sha256" in asset:
                    raster["rasterAsset"] = asset
                path = raster_path(raster, cache_directory)
            elif asset.get("multipart"):
                path = raster_path({"raster": asset["url"], "rasterAsset": asset}, cache_directory)
            else:
                path = source_path(asset, cache_directory)
            sources.append(stack.enter_context(rasterio.open(path)))
        if mosaic.get("reproject"):
            west, south, east, north = mosaic["bounds"]
            width = round((east - west) / resolution)
            height = round((north - south) / resolution)
            transform = from_origin(west, north, resolution, resolution)
            values = np.ma.masked_all((height, width), dtype="float32")
            for source in sources:
                with WarpedVRT(source, crs=crs, transform=transform, width=width, height=height,
                               nodata=-9999, dtype="float32") as projected:
                    tile = projected.read(1, masked=True)
                    available = np.ma.getmaskarray(values) & ~np.ma.getmaskarray(tile)
                    values[available] = tile[available]
            return values, transform, crs
        west, _, _, north = mosaic["bounds"]
        for source in sources:
            if source.crs is not None and source.crs != crs:
                raise ValueError("Raster tile uses a different reference system")
            grid = source.transform
            if not np.allclose((grid.a, grid.b, grid.d, grid.e), (resolution, 0, 0, -resolution)):
                raise ValueError("Raster tile uses a different grid resolution or orientation")
            offsets = np.array([(grid.c - west) / resolution, (grid.f - north) / resolution])
            # GeoTIFF origins can differ from the nominal grid by a fraction of a millimeter.
            if not np.allclose(offsets, np.rint(offsets), rtol=0, atol=1e-4):
                raise ValueError("Raster tiles do not share the requested grid alignment")
        values, transform = merge(sources, bounds=mosaic["bounds"], res=resolution,
                                  dtype="float32", nodata=-9999, masked=True)
    return values[0], transform, crs


def build_terrain(model, target):
    recipe = model["terrain"]
    window = Window(*recipe["window"])
    resolution = recipe.get("resolutionMeters", 1)
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_TIMEOUT="30",
                      GDAL_HTTP_MAX_RETRY="2"):
        if "rasterMosaic" in recipe:
            values, grid, crs = read_raster_mosaic(recipe, target.parent / "sources")
            mask_url = None
        elif "mgdsAsciiGrid" in recipe:
            values, grid, crs = read_mgds_ascii_window(recipe, target.parent / "sources", window)
            mask_url = None
        else:
            values, grid, crs, mask_url = read_raster_window(recipe, target, window, resolution)
        if not np.allclose((grid.a, grid.b, grid.d, grid.e), (resolution, 0, 0, -resolution), rtol=0, atol=1e-8):
            raise ValueError(f"Unexpected grid resolution or orientation for {target.name}")
        valid = values.compressed()
        if (values.shape != (window.height, window.width) or not len(valid)
                or not np.isfinite(valid).all()
                or (np.ma.is_masked(values) and not recipe.get("allowNoData"))):
            raise ValueError(f"Incomplete DEM window for {target.name}")
        extras = {
            "source": recipe["raster"], "sourceCrs": crs.to_wkt(),
            "originAtFirstSample": [*(grid * (0.5, 0.5)), float(values.min())],
            "resolutionMeters": resolution, "rasterWindow": recipe["window"],
        }
        if notice := model.get("attributionNotice"):
            extras["attributionNotice"] = notice
        if mask_url:
            extras["validDataRaster"] = mask_url
        if tiles := recipe.get("gsiTiles"):
            extras["elevationTileLayer"] = tiles["layer"]

    texture = None
    if asset := recipe.get("textureAsset"):
        from build_heritage_geometry import source_path

        texture = source_path(asset, target.parent / "sources").read_bytes()
        extras["textureSource"] = asset["url"]
    elif ortho := recipe.get("textureRaster"):
        from PIL import Image
        from rasterio.enums import Resampling
        from rasterio.transform import Affine

        max_dimension = ortho.get("maxDimension", 4096)
        ortho_path = raster_path({"raster": ortho["url"], "rasterAsset": ortho.get("asset")},
                                 target.parent / "sources")
        ortho_options = {"overview_level": ortho["overview"]} if "overview" in ortho else {}
        with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_HTTP_TIMEOUT="30",
                          GDAL_HTTP_MAX_RETRY="2"):
            with rasterio.open(ortho_path, **ortho_options) as image:
                if image.count < 3 or image.dtypes[:3] != ("uint8",) * 3:
                    raise ValueError(f"Expected an RGB byte orthophoto for {target.name}")
                image_scale = resolution / min(image.res) if image.crs == crs else 1
                scale = min(image_scale, max_dimension / max(values.shape))
                height, width = (max(1, round(size * scale)) for size in values.shape)
                texture_grid = grid * Affine.scale(values.shape[1] / width, values.shape[0] / height)
                with WarpedVRT(image, crs=crs, transform=texture_grid, width=width, height=height,
                               resampling=Resampling.bilinear) as aligned:
                    rgb = aligned.read((1, 2, 3))
        encoded = BytesIO()
        Image.fromarray(np.moveaxis(rgb, 0, -1)).save(
            encoded, format="JPEG", quality=92, subsampling=0,
        )
        texture = encoded.getvalue()
        extras["textureSource"] = ortho["url"]

    temporary = None
    try:
        with NamedTemporaryFile(dir=target.parent, delete=False) as output:
            temporary = Path(output.name)
            elevation = values if np.ma.is_masked(values) else values.data
            triangles = write_glb(output, elevation, extras, texture)
        if "sha256" in model and not valid_model(temporary, model):
            raise ValueError(f"Rebuilt model differs from the catalog checksum for {target.name}")
        temporary.replace(target)
        return triangles
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


def read_mgds_ascii_window(recipe, cache_directory, window):
    settings = recipe["mgdsAsciiGrid"]
    asset = settings["asset"]
    cache_directory.mkdir(parents=True, exist_ok=True)
    path = cache_directory / (asset["sha256"] + ".asc.gz")
    if not valid_model(path, asset):
        fields = {"purpose": "Educational", "client": "DataLink", "force_download": 1,
                  "data_uids": settings["fileId"]}
        request = Request("https://api.marine-geo.org/services/download/download_accept.php",
                          data=urlencode(fields).encode("ascii"))
        with NamedTemporaryFile(dir=cache_directory, delete=False) as output:
            temporary = Path(output.name)
            try:
                with urlopen(request, timeout=90) as response, tarfile.open(fileobj=response, mode="r|*") as archive:
                    for member in archive:
                        if member.name == settings["archiveMember"] and member.isfile():
                            with archive.extractfile(member) as source:
                                copyfileobj(source, output)
                            break
                output.flush()
                if not valid_model(temporary, asset):
                    raise ValueError("MGDS grid differs from the pinned source bytes")
                temporary.replace(path)
            finally:
                temporary.unlink(missing_ok=True)

    col, row, width, height = map(int, window.flatten())
    with gzip.open(path, "rb") as source:
        header = {}
        for _ in range(6):
            key, value = source.readline().lower().split()
            header[key] = float(value.replace(b",", b"."))
        cols, rows = int(header[b"ncols"]), int(header[b"nrows"])
        if not (0 <= col < col + width <= cols and 0 <= row < row + height <= rows):
            raise ValueError("Requested window falls outside the MGDS grid")
        values = np.empty((height, width), dtype=np.float32)
        for _ in range(row):
            source.readline()
        for index in range(height):
            samples = source.readline().split()
            if len(samples) != cols:
                raise ValueError("MGDS grid row differs from the declared width")
            values[index] = np.fromstring(b" ".join(samples[col:col + width]).replace(b",", b"."), sep=" ")
    cell = header[b"cellsize"]
    west = header[b"xllcorner"] + col * cell
    north = header[b"yllcorner"] + (rows - row) * cell
    return (np.ma.masked_equal(values, header[b"nodata_value"]), from_origin(west, north, cell, cell),
            rasterio.crs.CRS.from_user_input(settings["crs"]))


def read_raster_window(recipe, target, window, resolution):
    with ExitStack() as stack:
        raster_options = {"overview_level": recipe["rasterOverview"]} if "rasterOverview" in recipe else {}
        source = stack.enter_context(rasterio.open(raster_path(recipe, target.parent / "sources"),
                                                   **raster_options))
        if projected := recipe.get("projectedGrid"):
            transform = from_origin(projected["west"], projected["north"], resolution, resolution)
            source = stack.enter_context(WarpedVRT(
                source, crs=projected["crs"], transform=transform, width=projected["width"],
                height=projected["height"], nodata=projected.get("nodata", -9999),
                src_crs=projected.get("sourceCrs", source.crs),
                src_nodata=projected.get("sourceNoData", source.nodata),
            ))
        grid = source.window_transform(window)
        values = source.read(1, window=window, masked=True)
        crs = source.crs
        if declared := recipe.get("rasterCrs"):
            expected = rasterio.crs.CRS.from_user_input(declared)
            # Some WMS GeoTIFFs report the requested CRS as a name, without its authority tag.
            matches_name = crs and crs.to_wkt().startswith(f'PROJCS["{declared}",')
            authority = expected.to_epsg()
            matches_authority = crs and authority is not None and crs.to_epsg() == authority
            if crs != expected and not (matches_authority or matches_name):
                raise ValueError("Raster does not report the requested coordinate reference system")
            crs = expected
        if mask_url := recipe.get("validDataRaster"):
            with rasterio.open(mask_url) as mask:
                if (mask.crs, mask.transform, mask.shape) != (source.crs, source.transform, source.shape):
                    raise ValueError(f"Validity raster does not match the DEM grid for {target.name}")
                measured = mask.read(1, window=window, masked=True)
            valid_value = recipe.get("validDataValue", 1)
            valid = ~np.ma.getmaskarray(measured) & (measured.data == valid_value)
            values = np.ma.masked_where(~valid, values)
        return values, grid, crs, mask_url


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--site", action="append", help="UNESCO property ID, repeat to select several")
    args = parser.parse_args()
    models = [model for site_id, assets in MODELS.items() for model in assets
              if "terrain" in model and (not args.site or site_id in args.site)]
    if not models:
        parser.error("No terrain recipes match those property IDs")
    directory = ROOT / "data/heritage"
    directory.mkdir(parents=True, exist_ok=True)
    for model in models:
        target = directory / model["filename"]
        if "sha256" not in model or not valid_model(target, model):
            build_terrain(model, target)
        print(f"Terrain ready at {target.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
