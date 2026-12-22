#!/usr/bin/env python3
"""Rebuild cataloged textured meshes and lidar point clouds as standalone GLBs.

Requires NumPy. Lidar recipes also need laspy with lazrs and pyproj.
Some OBJ, FBX and COLLADA recipes use Blender, selected with the BLENDER environment variable.
JPEG resizing for Blender imports also requires Pillow.
Potree recipes require Brotli. CityGML recipes require mapbox-earcut and, for site boundary crops, Shapely.
"""
import argparse
from base64 import b64decode
from contextlib import ExitStack
from gzip import decompress
from io import BytesIO
import json
import os
from pathlib import Path, PurePosixPath
import re
from shutil import copyfile, copyfileobj, which
import struct
from subprocess import run
from tarfile import open as open_tar
from tempfile import NamedTemporaryFile, TemporaryDirectory
from urllib.parse import urljoin, urlsplit, urlunsplit
from urllib.request import Request, urlopen
from xml.etree import ElementTree
from zipfile import ZipFile, ZipInfo

import numpy as np

from build_heritage_catalog import MODELS, ROOT, valid_model


class Glb:
    def __init__(self, name, extras):
        self.document = {
            "asset": {"version": "2.0", "generator": "Atlas Projector heritage geometry builder"},
            "scene": 0, "scenes": [{"nodes": [0]}],
            "nodes": [{"mesh": 0, "name": name, "extras": extras}],
            "meshes": [{"primitives": []}],
            "bufferViews": [], "accessors": [],
        }
        self.binary = bytearray()

    def view(self, data, target=None):
        self.binary.extend(b"\0" * (-len(self.binary) % 4))
        offset = len(self.binary)
        self.binary.extend(memoryview(data).cast("B"))
        view = {"buffer": 0, "byteOffset": offset, "byteLength": len(self.binary) - offset}
        if target:
            view["target"] = target
        views = self.document["bufferViews"]
        views.append(view)
        return len(views) - 1

    def accessor(self, values, kind, component, target, bounds=False, normalized=False):
        values = np.ascontiguousarray(values)
        entry = {"bufferView": self.view(values, target), "componentType": component,
                 "type": kind, "count": len(values)}
        if bounds:
            entry.update(min=np.atleast_1d(values.min(axis=0)).tolist(),
                         max=np.atleast_1d(values.max(axis=0)).tolist())
        if normalized:
            entry["normalized"] = True
        records = self.document["accessors"]
        records.append(entry)
        return len(records) - 1

    def unlit_material(self, rgba, jpeg=None):
        self.document["extensionsUsed"] = ["KHR_materials_unlit"]
        pbr = {"baseColorFactor": rgba, "metallicFactor": 0, "roughnessFactor": 1}
        if jpeg is not None:
            if not jpeg.startswith(b"\xff\xd8"):
                raise ValueError("Expected a JPEG in the photogrammetry scene")
            images = self.document.setdefault("images", [])
            textures = self.document.setdefault("textures", [])
            images.append({"mimeType": "image/jpeg", "bufferView": self.view(jpeg)})
            textures.append({"source": len(images) - 1})
            pbr["baseColorTexture"] = {"index": len(textures) - 1}
        materials = self.document.setdefault("materials", [])
        materials.append({"pbrMetallicRoughness": pbr, "extensions": {"KHR_materials_unlit": {}}})
        return len(materials) - 1

    def add_primitive(self, **primitive):
        self.document["meshes"][0]["primitives"].append(primitive)

    @classmethod
    def read(cls, path):
        with path.open("rb") as source:
            return cls.read_stream(source)

    @classmethod
    def read_stream(cls, source):
        magic, version, size, json_size, kind = struct.unpack("<4sIII4s", source.read(20))
        if (magic, version, kind) != (b"glTF", 2, b"JSON"):
            raise ValueError("Expected a glTF 2.0 binary scene")
        glb = cls("", {})
        glb.document = json.loads(source.read(json_size))
        bin_size, kind = struct.unpack("<I4s", source.read(8))
        if kind != b"BIN\0" or source.tell() + bin_size != size:
            raise ValueError("Unexpected additional GLB chunks")
        glb.binary = bytearray(source.read(bin_size))
        return glb

    def triangle_count(self):
        return sum(self.document["accessors"][p["indices"]]["count"] // 3
                   for mesh in self.document["meshes"] for p in mesh["primitives"])

    def write(self, output):
        self.binary.extend(b"\0" * (-len(self.binary) % 4))
        self.document["buffers"] = [{"byteLength": len(self.binary)}]
        header = json.dumps(self.document, separators=(",", ":")).encode("ascii")
        header += b" " * (-len(header) % 4)
        output.write(struct.pack("<4sIII4s", b"glTF", 2, 28 + len(header) + len(self.binary),
                                 len(header), b"JSON"))
        output.write(header)
        output.write(struct.pack("<I4s", len(self.binary), b"BIN\0"))
        output.write(self.binary)


class RemoteZip:
    """Read the central directory and selected members of a large public ZIP."""

    block_size = 8 * 1024 * 1024

    def __init__(self, url, range_query=False):
        self.url = url
        self.range_query = range_query
        self.pos = 0
        self.blocks = {}
        with urlopen(self.request_range("0-0"), timeout=60) as response:
            if response.status != 206:
                raise ValueError("The source archive must support HTTP range requests")
            self.size = int(response.headers["Content-Range"].rsplit("/", 1)[1])

    def request_range(self, span):
        url = self.url
        if self.range_query:
            parts = urlsplit(url)
            query = "&".join(filter(None, (parts.query, f"part={span}")))
            url = urlunsplit(parts._replace(query=query))
        return Request(url, headers={"Range": f"bytes={span}"})

    def seek(self, offset, whence=0):
        self.pos = (0, self.pos, self.size)[whence] + offset
        return self.pos

    def tell(self):
        return self.pos

    def seekable(self):
        return True

    def read(self, count=-1):
        end = min(self.pos + count, self.size) if count >= 0 else self.size
        pieces = []
        while self.pos < end:
            start = self.pos // self.block_size * self.block_size
            stop = min(start + self.block_size, self.size)
            if start not in self.blocks:
                span = f"{start}-{stop-1}"
                with urlopen(self.request_range(span), timeout=90) as response:
                    if response.status != 206 or response.headers["Content-Range"] != f"bytes {span}/{self.size}":
                        raise ValueError("Unexpected byte range while reading the source archive")
                    block = response.read()
                if len(block) != stop - start:
                    raise ValueError("Incomplete source archive block")
                if len(self.blocks) == 8:
                    del self.blocks[next(iter(self.blocks))]
                self.blocks[start] = block
            next_pos = min(stop, end)
            pieces.append(self.blocks[start][self.pos-start:next_pos-start])
            self.pos = next_pos
        return b"".join(pieces)


def download_obj_subset(asset, output):
    with ZipFile(RemoteZip(asset["url"])) as upstream, ZipFile(output, "w") as selected:
        names = set(upstream.namelist())
        for name in sorted(names):
            folder, _, filename = name.partition("/")
            if folder not in asset["objFolders"] or f'_L{asset["level"]}_' not in filename:
                continue
            if name.lower().endswith((".obj", ".mtl", ".jpg", ".jpeg")):
                selected.writestr(ZipInfo(name), upstream.read(name))


def download_zip_members(asset, output):
    remote = RemoteZip(asset["url"], range_query=asset.get("rangeQuery", False))
    with ZipFile(remote) as upstream, ZipFile(output, "w") as selected:
        for name in asset["zipMembers"]:
            with upstream.open(name) as source, selected.open(ZipInfo(name), "w") as target:
                copyfileobj(source, target, 1024 * 1024)


class StoredZipMember:
    """Expose an uncompressed nested archive as a seekable slice of a remote ZIP."""

    def __init__(self, remote, member):
        if member.compress_type != 0 or member.flag_bits & 1:
            raise ValueError("Expected an uncompressed, unencrypted nested archive")
        remote.seek(member.header_offset)
        header = remote.read(30)
        if len(header) != 30 or header[:4] != b"PK\x03\x04":
            raise ValueError("Invalid nested ZIP member header")
        name_length, extra_length = struct.unpack_from("<HH", header, 26)
        self.remote = remote
        self.offset = member.header_offset + 30 + name_length + extra_length
        self.size = member.file_size
        self.pos = 0

    def seek(self, offset, whence=0):
        self.pos = (0, self.pos, self.size)[whence] + offset
        return self.pos

    def tell(self):
        return self.pos

    def seekable(self):
        return True

    def read(self, count=-1):
        available = max(0, self.size - self.pos)
        self.remote.seek(self.offset + self.pos)
        result = self.remote.read(available if count < 0 else min(count, available))
        self.pos += len(result)
        return result


def download_nested_zip_subset(asset, output):
    remote = RemoteZip(asset["url"])
    with ZipFile(remote) as outer:
        archive = StoredZipMember(remote, outer.getinfo(asset["nestedArchive"]))
        with ZipFile(archive) as upstream, ZipFile(output, "w") as selected:
            members = sorted((upstream.getinfo(item["member"]) for item in asset["members"]),
                             key=lambda member: member.header_offset)
            for member in members:
                selected.writestr(ZipInfo(member.filename), upstream.read(member))


def source_path(asset, cache):
    cache.mkdir(parents=True, exist_ok=True)
    path = cache / asset["sha256"]
    if valid_model(path, asset):
        return path
    with NamedTemporaryFile(dir=cache, delete=False) as output:
        temporary = Path(output.name)
        try:
            if "objFolders" in asset:
                download_obj_subset(asset, output)
            elif "nestedArchive" in asset:
                download_nested_zip_subset(asset, output)
            elif "zipMembers" in asset:
                download_zip_members(asset, output)
            else:
                request = Request(asset["url"], headers={"User-Agent": "Atlas Projector/1.0"})
                with urlopen(request, timeout=90) as response:
                    copyfileobj(response, output)
            output.flush()
            if not valid_model(temporary, asset):
                raise ValueError(f"Source bytes differ from their pin for {asset['url']}")
            temporary.replace(path)
        finally:
            temporary.unlink(missing_ok=True)
    return path


def ecef_frame(lon, lat, height):
    longitude, latitude = np.radians([lon, lat])
    slon, clon = np.sin(longitude), np.cos(longitude)
    slat, clat = np.sin(latitude), np.cos(latitude)
    radius = 6378137 / np.sqrt(1 - 0.0066943799901413165 * slat * slat)
    center = np.array([(radius + height) * clat * clon, (radius + height) * clat * slon,
                       (radius * (1 - 0.0066943799901413165) + height) * slat])
    basis = np.array([[-slon, clon, 0], [clat * clon, clat * slon, slat],
                      [slat * clon, slat * slon, -clat]])
    return center, basis


def legacy_arrays(tile):
    arrays = {name: b64decode(item["uri"].split(",", 1)[1]) for name, item in tile["buffers"].items()}
    shape = {"SCALAR": 1, "VEC2": 2, "VEC3": 3}
    dtypes = {5123: "<u2", 5125: "<u4", 5126: "<f4"}
    result = {}
    for name, entry in tile["accessors"].items():
        view = tile["bufferViews"][entry["bufferView"]]
        dtype = np.dtype(dtypes[entry["componentType"]])
        components = shape[entry["type"]]
        result[name] = np.ndarray(
            (entry["count"], components), dtype, arrays[view["buffer"]],
            view.get("byteOffset", 0) + entry.get("byteOffset", 0),
            (entry.get("byteStride") or components * dtype.itemsize, dtype.itemsize),
        )
    return result


def convert_czml(model, files):
    recipe = model["geometry"]
    scene_url = recipe["scene"]
    packets = json.loads(files[scene_url].read_bytes())
    anchor, anchor_basis = ecef_frame(*recipe["origin"])
    glb = Glb(model["name"], {"originEcef": anchor.tolist(), "localAxesEcef": anchor_basis.tolist()})
    triangles = 0
    excluded = set(recipe.get("excluded", []))
    for part in packets[1:]:
        if part["model"]["gltf"] in excluded:
            continue
        url = urljoin(scene_url, part["model"]["gltf"])
        tile = json.loads(files[url].read_bytes())
        arrays = legacy_arrays(tile)
        center, basis = ecef_frame(*part["position"]["cartographicDegrees"])
        translation = (center - anchor) @ anchor_basis.T
        rotation = basis @ anchor_basis.T
        # The legacy scene has a synthetic Y-up wrapper and a Z-up scanner mesh.
        root_name, = tile["scenes"][tile["scene"]]["nodes"]
        root = tile["nodes"][root_name]
        child_name, = root["children"]
        child = tile["nodes"][child_name]
        if root["matrix"] != [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1]:
            raise ValueError(f"Unexpected scanner axis transform in {url}")
        if not np.array_equal(np.array(child["matrix"]).reshape(4, 4), np.eye(4)):
            raise ValueError(f"Unexpected child transform in {url}")
        for mesh in child["meshes"]:
            for primitive in tile["meshes"][mesh]["primitives"]:
                if primitive.get("primitive", 4) != 4:
                    raise ValueError(f"Expected triangle geometry in {url}")
                attrs = primitive["attributes"]
                source = arrays[attrs["POSITION"]]
                position = source[:, [0, 2, 1]].copy()
                position[:, 2] *= -1
                position = (position @ rotation + translation).astype("<f4")
                attributes = {"POSITION": glb.accessor(position, "VEC3", 5126, 34962, bounds=True)}
                indices = arrays[primitive["indices"]].reshape(-1)
                if len(indices) % 3 or len(indices) == 0 or indices.max() >= len(position):
                    raise ValueError(f"Invalid triangle indices in {url}")
                index = glb.accessor(indices, "SCALAR", {2: 5123, 4: 5125}[indices.itemsize], 34963, bounds=True)
                diffuse = tile["materials"][primitive["material"]]["instanceTechnique"]["values"]["diffuse"]
                if isinstance(diffuse, str):
                    image = tile["images"][tile["textures"][diffuse]["source"]]["uri"]
                    jpeg = files[urljoin(url, image)].read_bytes()
                    material = glb.unlit_material([1, 1, 1, 1], jpeg)
                    uv = arrays[attrs["TEXCOORD_0"]]
                    attributes["TEXCOORD_0"] = glb.accessor(uv, "VEC2", 5126, 34962)
                else:
                    material = glb.unlit_material(diffuse)
                glb.add_primitive(attributes=attributes, indices=index, material=material)
                triangles += len(indices) // 3
    return glb, triangles


def convert_lidar(model, files):
    import laspy

    recipe = model["geometry"]
    origin = np.asarray(recipe["origin"])
    west, south, east, north = recipe["bounds"]
    tile, = recipe["tiles"]
    with laspy.open(files[tile["url"]]) as source:
        crs = source.header.parse_crs()
        data = source.read()
    if crs is None or not crs.is_projected or not all(a.unit_name == "metre" for a in crs.axis_info):
        raise ValueError("Point-cloud coordinates must be in metres")
    x, y, z = map(np.asarray, (data.x, data.y, data.z))
    keep = ((x >= west) & (x <= east) & (y >= south) & (y <= north)
            & np.isin(data.classification, [1, 2]) & ~np.asarray(data.withheld, dtype=bool))
    if not keep.any():
        raise ValueError("No above-water lidar returns in the requested window")
    xyz = (np.column_stack((x[keep], y[keep], z[keep])) - origin)[:, [0, 2, 1]]
    xyz[:, 2] *= -1
    glb = Glb(model["name"], {"origin": origin.tolist(), "sourceCrs": crs.to_wkt()})
    positions = glb.accessor(xyz.astype("<f4"), "VEC3", 5126, 34962, bounds=True)
    shade = np.rint(np.clip(np.sqrt(data.intensity[keep] / 65535), 0.2, 1) * 255).astype(np.uint8)
    color = np.full((len(shade), 4), 255, dtype=np.uint8)
    color[:, :3] = shade[:, None]
    intensity = glb.accessor(color, "VEC4", 5121, 34962, normalized=True)
    glb.add_primitive(attributes={"POSITION": positions, "COLOR_0": intensity}, mode=0,
                      material=glb.unlit_material([1, 1, 1, 1]))
    return glb, len(xyz)


def convert_survey_lidar(model, files):
    import laspy
    from pyproj import CRS

    recipe = model["geometry"]
    west, south, east, north = recipe["bounds"]
    low, high = recipe.get("elevationRange", (-np.inf, np.inf))
    coordinate_parts = []
    color_parts = []
    color_max = recipe.get("colorMax")
    local_coordinates = recipe["kind"] == "surveyPointCloud" and "epsg" not in recipe
    source_crs = None if local_coordinates else CRS.from_epsg(recipe["epsg"])
    source_wkt = None
    point_stride = recipe.get("pointStride", 1)
    for asset in recipe["tiles"]:
        with ExitStack() as stack:
            path = files[asset["url"]]
            if member := asset.get("archiveMember"):
                archive = stack.enter_context(ZipFile(path))
                path = stack.enter_context(archive.open(member))
            source = stack.enter_context(laspy.open(path))
            crs = source.header.parse_crs()
            if crs is None and asset.get("crsFromTileIndex"):
                crs = source_crs
            projected_crs = crs.source_crs if crs is not None and crs.is_bound else crs
            if not local_coordinates and (projected_crs is None or projected_crs.to_epsg() != recipe["epsg"]):
                raise ValueError("Survey lidar coordinates use a different reference system")
            if crs is not None:
                source_wkt = crs.to_wkt()
            offset = 0
            for record in source.chunk_iterator(1_000_000):
                start = (-offset) % point_stride
                offset += len(record)
                if point_stride != 1:
                    record = record[start::point_stride]
                x, y, z = map(np.asarray, (record.x, record.y, record.z))
                keep = ((west <= x) & (x < east) & (south <= y) & (y < north)
                        & (low <= z) & (z <= high)
                        & ~np.isin(record.classification, recipe["excludedClasses"])
                        & ~np.asarray(record.withheld, dtype=bool))
                if not keep.any():
                    continue
                coordinate_parts.append(np.column_stack((x[keep], y[keep], z[keep])))
                if color_max is None:
                    color_parts.append(np.asarray(record.intensity[keep])[:, None])
                else:
                    color_parts.append(np.column_stack((record.red[keep], record.green[keep], record.blue[keep])))

    if not coordinate_parts:
        raise ValueError("No survey lidar returns in the requested window")
    points = np.concatenate(coordinate_parts)
    origin = [(west + east) / 2, (south + north) / 2, float(points[:, 2].min())]
    positions = (points - origin)[:, [0, 2, 1]] * [1, 1, -1]
    pixel = np.concatenate(color_parts)
    if color_max is None:
        shade = np.clip(np.sqrt(pixel / recipe["intensityMax"]), .16, 1)
    else:
        srgb = np.clip(pixel.astype(np.float32) / color_max, 0, 1)
        shade = np.where(srgb <= .04045, srgb / 12.92, ((srgb + .055) / 1.055) ** 2.4)
    colors = np.full((len(points), 4), 255, dtype=np.uint8)
    colors[:, :3] = np.rint(shade * 255)
    extras = {"origin": origin}
    if source_wkt is not None:
        extras["sourceCrs"] = source_wkt
    glb = Glb(model["name"], extras)
    glb.add_primitive(
        attributes={"POSITION": glb.accessor(positions.astype("<f4"), "VEC3", 5126, 34962, bounds=True),
                    "COLOR_0": glb.accessor(colors, "VEC4", 5121, 34962, normalized=True)},
        mode=0,
        material=glb.unlit_material([1, 1, 1, 1]),
    )
    return glb, len(points)


def convert_photogrammetry_grid(model, files):
    import laspy

    recipe = model["geometry"]
    west, south, east, north = recipe["bounds"]
    resolution = recipe["resolutionMeters"]
    width = round((east - west) / resolution)
    height = round((north - south) / resolution)
    elevation = np.full((height, width), np.nan, dtype=np.float32)
    rgb = np.zeros((height, width, 3), dtype=np.uint16)
    for asset in recipe["tiles"]:
        with laspy.open(files[asset["url"]]) as source:
            crs = source.header.parse_crs()
            if crs is None or crs.to_epsg() != recipe["epsg"]:
                raise ValueError("Photogrammetry grid uses a different reference system")
            for points in source.chunk_iterator(1_000_000):
                x, y = np.asarray(points.x), np.asarray(points.y)
                sample = ((x >= west) & (x < east) & (y >= south) & (y < north)
                          & ~np.asarray(points.withheld, dtype=bool))
                if not sample.any():
                    continue
                col = np.floor((x[sample] - west) / resolution).astype(np.intp)
                row = height - 1 - np.floor((y[sample] - south) / resolution).astype(np.intp)
                elevation[row, col] = points.z[sample]
                rgb[row, col] = np.stack((points.red[sample], points.green[sample], points.blue[sample]), axis=1)

    if not np.isfinite(elevation).any():
        raise ValueError("No photogrammetry cells in the requested window")
    origin = [west + resolution / 2, north - resolution / 2, float(np.nanmin(elevation))]
    row, col = np.indices((height, width), dtype=np.float32)
    positions = np.stack((col * resolution, elevation - origin[2], row * resolution), axis=-1).reshape(-1, 3)
    base = np.arange(height * width, dtype=np.uint32).reshape(height, width)[:-1, :-1]
    faces = np.stack((base, base + width, base + 1,
                      base + 1, base + width, base + width + 1), axis=-1).reshape(-1, 3)
    faces = faces[np.isfinite(elevation).ravel()[faces].all(axis=1)]
    if not len(faces):
        raise ValueError("The photogrammetry grid has no complete triangles")
    used = np.zeros(height * width, dtype=bool)
    used[faces] = True
    indexes = (np.cumsum(used, dtype=np.uint32) - 1)[faces.ravel()]
    samples = rgb.reshape(-1, 3)[used]
    srgb = np.linspace(0, 1, recipe.get("colorMax", 65535) + 1)
    lookup = np.rint(np.where(srgb <= .04045, srgb / 12.92, ((srgb + .055) / 1.055) ** 2.4) * 255)
    colors = np.full((len(samples), 4), 255, dtype=np.uint8)
    colors[:, :3] = lookup[samples]

    glb = Glb(model["name"], {"originAtFirstCell": origin, "epsg": recipe["epsg"],
                             "resolutionMeters": resolution})
    glb.add_primitive(
        attributes={"POSITION": glb.accessor(positions[used], "VEC3", 5126, 34962, bounds=True),
                    "COLOR_0": glb.accessor(colors, "VEC4", 5121, 34962, normalized=True)},
        indices=glb.accessor(indexes, "SCALAR", 5125, 34963, bounds=True),
        material=glb.unlit_material([1, 1, 1, 1]),
    )
    return glb, len(faces)


def convert_potree(model, files):
    from build_heritage_potree import load_cloud

    recipe = model["geometry"]
    tile, = recipe["tiles"]
    metadata = json.loads(files[tile["url"]].read_bytes())
    positions, colors, extras = load_cloud(tile["url"], metadata, recipe["pointLimit"], recipe.get("crop"))
    if "localColorCrop" in recipe:
        minimum, maximum = np.asarray(recipe["localColorCrop"], dtype=float)
        if colors is None or not np.isfinite([minimum, maximum]).all() or np.any(minimum >= maximum):
            raise ValueError("Invalid local crop for a colored Potree survey")
        inside = ((positions >= minimum) & (positions <= maximum)).all(axis=1)
        inside &= colors[:, :3].max(axis=1) > 4
        positions, colors = positions[inside], colors[inside]
        if not len(positions):
            raise ValueError("No colored Potree points in the local crop")
        srgb = np.arange(256) / 255
        linear = np.where(srgb <= .04045, srgb / 12.92, ((srgb + .055) / 1.055) ** 2.4)
        colors[:, :3] = np.rint(linear * 255).astype(np.uint8)[colors[:, :3]]
        if recipe.get("rejectClippedWhite"):
            colored = colors[:, :3].min(axis=1) < 230
            positions, colors = positions[colored], colors[colored]
            if not len(positions):
                raise ValueError("No usable colors remain in the local crop")
        extras["cropLocalMetres"] = recipe["localColorCrop"]
    glb = Glb(model["name"], extras)
    attributes = {"POSITION": glb.accessor(positions, "VEC3", 5126, 34962, bounds=True)}
    if colors is not None:
        attributes["COLOR_0"] = glb.accessor(colors, "VEC4", 5121, 34962, normalized=True)
    glb.add_primitive(attributes=attributes, mode=0, material=glb.unlit_material([1, 1, 1, 1]))
    return glb, len(positions)


def convert_obj_archive(model, files):
    recipe = model["geometry"]
    origin = np.asarray(recipe["origin"])
    projected_origin = origin + np.asarray(recipe.get("sourceOffset", [0, 0, 0]))
    glb = Glb(model["name"], {"origin": projected_origin.tolist(), "sourceCrs": recipe["crs"]})
    count = 0
    for asset in recipe["tiles"]:
        with ZipFile(files[asset["url"]]) as archive:
            objects = (name for name in archive.namelist() if name.lower().endswith(".obj"))
            for name in objects:
                points, texture_points, faces = [], [], {}
                materials = {}
                with archive.open(name) as obj:
                    for line in obj:
                        if line.startswith(b"v "):
                            points.append([float(value) for value in line.split()[1:4]])
                        elif line.startswith(b"vt "):
                            texture_points.append([float(value) for value in line.split()[1:3]])
                        elif line.startswith(b"f "):
                            refs = [word.split(b"/") for word in line.split()[1:]]
                            face = [(int(ref[0]) - 1, int(ref[1]) - 1 if len(ref) > 1 and ref[1] else -1)
                                    for ref in refs]
                            if len(face) != 3:
                                raise ValueError(f"Expected triangles in {name}")
                            faces[material].extend(face)
                        elif line.startswith(b"usemtl "):
                            material = line.split(maxsplit=1)[1].strip().decode()
                            faces.setdefault(material, [])
                        elif line.startswith(b"mtllib "):
                            path = PurePosixPath(name).parent / line.split(maxsplit=1)[1].strip().decode()
                            materials.update(obj_textures(archive, path))
                vertices = np.array(points, dtype=np.float64)
                uv = np.array(texture_points, dtype="<f4")
                vertices = (vertices - origin)[:, [0, 2, 1]]
                vertices[:, 2] *= -1
                if not np.isfinite(vertices).all() or np.abs(vertices).max() > 3000:
                    raise ValueError(f"{name} does not match the cataloged origin")
                if len(uv):
                    uv[:, 1] = 1 - uv[:, 1]
                for material, pairs in faces.items():
                    if not pairs:
                        continue
                    unique, indices = np.unique(np.asarray(pairs), axis=0, return_inverse=True)
                    if np.any(unique[:, 0] < 0):
                        raise ValueError(f"Expected positive OBJ indices in {name}")
                    xyz = glb.accessor(vertices[unique[:, 0]].astype("<f4"), "VEC3", 5126, 34962, bounds=True)
                    attributes = {"POSITION": xyz}
                    if material in materials:
                        if np.any(unique[:, 1] < 0):
                            raise ValueError(f"Missing UV indices for the textured material in {name}")
                        attributes["TEXCOORD_0"] = glb.accessor(uv[unique[:, 1]], "VEC2", 5126, 34962)
                    index = glb.accessor(indices.reshape(-1).astype("<u4"), "SCALAR", 5125, 34963, bounds=True)
                    if material in materials:
                        appearance = glb.unlit_material([1, 1, 1, 1], archive.read(materials[material]))
                    else:
                        appearance = glb.unlit_material([0.5, 0.5, 0.5, 1])
                    glb.add_primitive(attributes=attributes, indices=index, material=appearance)
                    count += len(pairs) // 3
    if not count:
        raise ValueError("No textured OBJ faces in the downloaded archives")
    return glb, count


def obj_textures(archive, path):
    textures = {}
    for line in archive.read(str(path)).decode().splitlines():
        if line.startswith("newmtl "):
            material = line.split(maxsplit=1)[1].strip()
        elif line.startswith("map_Kd "):
            textures[material] = str(path.parent / line.split(maxsplit=1)[1].strip())
    return textures


def convert_glb_scene(model, files):
    """Keep the surveyed objects while dropping display-only scene nodes."""
    recipe = model["geometry"]
    tile, = recipe["tiles"]
    glb = Glb.read(files[tile["url"]])
    document = glb.document
    nodes = document["nodes"]
    excluded = set(recipe["excludeNodes"])
    if not excluded <= {n.get("name") for n in nodes}:
        raise ValueError("The source scene no longer contains the expected display objects")
    kept = set()
    def walk(index):
        if index in kept or nodes[index].get("name") in excluded:
            return
        kept.add(index)
        for child in nodes[index].get("children", []):
            walk(child)
    for scene in document["scenes"]:
        for index in scene.get("nodes", []):
            walk(index)
    order = sorted(kept)
    remap = {old: new for new, old in enumerate(order)}
    mesh_order = sorted({nodes[i]["mesh"] for i in order if "mesh" in nodes[i]})
    mesh_remap = {old: new for new, old in enumerate(mesh_order)}
    for scene in document["scenes"]:
        scene["nodes"] = [remap[i] for i in scene.get("nodes", []) if i in remap]
    for i in order:
        if "children" in nodes[i]:
            nodes[i]["children"] = [remap[c] for c in nodes[i]["children"] if c in remap]
        if "mesh" in nodes[i]:
            nodes[i]["mesh"] = mesh_remap[nodes[i]["mesh"]]
    document["nodes"] = [nodes[i] for i in order]
    document["meshes"] = [document["meshes"][i] for i in mesh_order]
    return glb, glb.triangle_count()


def blender_executable():
    blender = os.environ.get("BLENDER") or which("blender")
    if not blender and Path("/Applications/Blender.app/Contents/MacOS/Blender").is_file():
        blender = "/Applications/Blender.app/Contents/MacOS/Blender"
    if not blender:
        raise ValueError("Set BLENDER or put Blender on PATH to convert this geometry")
    return blender


def convert_blender_archive(model, files):
    recipe = model["geometry"]
    blender = blender_executable()
    with TemporaryDirectory() as directory, ExitStack() as sources:
        directory = Path(directory)
        member = PurePosixPath(recipe["member"])
        if recipe["kind"] == "blenderObj":
            if member.suffix.lower() != ".obj" or member.name != str(member):
                raise ValueError("Expected a local OBJ filename")
            for tile in recipe["tiles"]:
                name = tile["sourceName"]
                if PurePosixPath(name).name != name or name in ("", ".", ".."):
                    raise ValueError("Expected a local filename for an OBJ asset")
                copyfile(files[tile["url"]], directory / name)
            archive_members = ()
        else:
            tile, = recipe["tiles"]
            archive = sources.enter_context(ZipFile(files[tile["url"]]))
            archive_members = archive.namelist()
        for name in archive_members:
            path = PurePosixPath(name)
            if path.parent != member.parent or (path != member and path.suffix.lower() not in (".jpg", ".jpeg", ".png", ".mtl")):
                continue
            target = directory / path.name
            with archive.open(name) as source:
                if recipe.get("maxTextureSize") and path.suffix.lower() in (".jpg", ".jpeg"):
                    from PIL import Image

                    with BytesIO(source.read()) as encoded, Image.open(encoded) as image:
                        limit = recipe["maxTextureSize"]
                        image.thumbnail((limit, limit), Image.Resampling.LANCZOS)
                        image.convert("RGB").save(target, quality=92)
                else:
                    with target.open("wb") as output:
                        copyfileobj(source, output)
        output = directory / "model.glb"
        script = """import bpy, sys
from pathlib import Path
source, target, up_axis = sys.argv[sys.argv.index('--') + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
if Path(source).suffix.lower() == '.dae':
    bpy.ops.wm.collada_import(filepath=source, import_units=True)
elif Path(source).suffix.lower() == '.obj':
    forward_axis = 'NEGATIVE_Z' if up_axis == 'Y' else 'Y'
    bpy.ops.wm.obj_import(filepath=source, forward_axis=forward_axis, up_axis=up_axis)
else:
    bpy.ops.import_scene.fbx(filepath=source, use_image_search=True)
bpy.ops.export_scene.gltf(filepath=target, export_format='GLB', export_image_format='AUTO', export_yup=True)
"""
        threads = ["-t", "1"] if member.suffix.lower() in (".dae", ".obj") else []
        run([blender, "-b", "--factory-startup", *threads, "--python-exit-code", "1",
             "--python-expr", script, "--", str(directory / member.name), str(output),
             recipe.get("sourceUp", "Y")], check=True)
        glb = Glb.read(output)
    return glb, glb.triangle_count()


def convert_native_blender_archive(model, files):
    recipe = model["geometry"]
    tile, = recipe["tiles"]
    with TemporaryDirectory() as directory, ZipFile(files[tile["url"]]) as archive:
        source = Path(directory) / "source.blend"
        target = Path(directory) / "model.glb"
        with archive.open(recipe["member"]) as member, source.open("wb") as output:
            copyfileobj(member, output)
        for name in recipe.get("textureFiles", ()):
            path = PurePosixPath(name)
            if path.is_absolute() or ".." in path.parts or path.suffix.lower() not in (".jpg", ".jpeg", ".png"):
                raise ValueError("Expected a relative image path in the Blender archive")
            image = Path(directory).joinpath(*path.parts)
            image.parent.mkdir(parents=True, exist_ok=True)
            with archive.open(name) as member, image.open("wb") as output:
                copyfileobj(member, output)
        script = """import bpy, json, sys
from mathutils import Matrix, Vector
target, options = sys.argv[sys.argv.index('--') + 1:]
options = json.loads(options)
collection = bpy.data.collections[options['collection']] if 'collection' in options else bpy.context.scene.collection
excluded = set(options.get('excludedObjects', []))
objects = [obj for obj in collection.all_objects
           if obj.type == 'MESH' and not obj.hide_render and obj.name not in excluded]
if not objects:
    raise ValueError('The archive collection contains no exportable geometry')
units = bpy.context.scene.unit_settings
scene = bpy.data.scenes.new(collection.name)
scene.unit_settings.system = units.system
scene.unit_settings.scale_length = units.scale_length
transform = Matrix.Identity(4)
if span := options.get('displaySpan'):
    corners = [obj.matrix_world @ Vector(pt) for obj in objects for pt in obj.bound_box]
    lower = Vector([min(pt[axis] for pt in corners) for axis in range(3)])
    upper = Vector([max(pt[axis] for pt in corners) for axis in range(3)])
    transform = Matrix.Scale(span / max(upper - lower), 4) @ Matrix.Translation(-(lower + upper) / 2)
for obj in objects:
    copy = obj.copy()
    copy.parent = None
    copy.matrix_world = transform @ obj.matrix_world
    scene.collection.objects.link(copy)
bpy.context.window.scene = scene
bpy.ops.export_scene.gltf(filepath=target, export_format='GLB',
                          use_active_scene=True, export_animations=False)
"""
        run([blender_executable(), "-b", "--factory-startup", "--disable-autoexec", "-t", "1",
             str(source), "--python-exit-code", "1", "--python-expr", script,
             "--", str(target), json.dumps({key: recipe[key] for key in
                                           ("collection", "excludedObjects", "displaySpan") if key in recipe})],
            check=True)
        glb = Glb.read(target)
    return glb, glb.triangle_count()


def convert_i3s(model, files):
    """Combine native geographic I3S node geometry and its original JPEG textures."""
    from pyproj import Transformer

    recipe = model["geometry"]
    project = Transformer.from_crs("EPSG:4326", recipe["crs"], always_xy=True)
    origin = np.asarray(recipe["origin"], dtype=np.float64)
    west, south, east, north = recipe["bounds"]
    glb = Glb(model["name"], {"origin": origin.tolist(), "sourceCrs": recipe["crs"],
                             "cropBounds": recipe["bounds"], "verticalDatum": recipe["verticalDatum"]})
    triangles = 0
    for node in recipe["nodes"]:
        metadata = files[node["node"]].read_bytes()
        metadata = json.loads(decompress(metadata) if metadata.startswith(b"\x1f\x8b") else metadata)
        origin_geo = np.asarray(metadata["mbs"][:3])
        data = files[node["geometry"]].read_bytes()
        if data.startswith(b"\x1f\x8b"):
            data = decompress(data)
        vertex_count, feature_count = struct.unpack_from("<II", data)
        if not vertex_count or vertex_count % 3 or len(data) != 8 + 36 * vertex_count + 16 * feature_count:
            raise ValueError(f"Unexpected I3S geometry layout for {node['geometry']}")
        geographic = (np.frombuffer(data, dtype="<f4", offset=8, count=vertex_count * 3)
                      .reshape(-1, 3) + origin_geo)
        bx, by = project.transform(geographic[:, 0], geographic[:, 1])
        xyz = np.column_stack((bx, by, geographic[:, 2]))
        if not np.isfinite(xyz).all():
            raise ValueError("Invalid I3S vertex coordinates")
        centers = xyz.reshape(-1, 3, 3).mean(axis=1)
        keep = ((centers[:, 0] >= west) & (centers[:, 0] <= east)
                & (centers[:, 1] >= south) & (centers[:, 1] <= north))
        if not keep.any():
            continue
        selected = np.repeat(keep, 3)
        positions = (xyz[selected] - origin)[:, [0, 2, 1]]
        positions[:, 2] *= -1
        attributes = {"POSITION": glb.accessor(positions.astype("<f4"), "VEC3", 5126, 34962, bounds=True)}
        texture_url = node.get("texture")
        if texture_url:
            uv = np.frombuffer(data, dtype="<f4", offset=8 + vertex_count * 24,
                               count=vertex_count * 2).reshape(-1, 2)[selected]
            attributes["TEXCOORD_0"] = glb.accessor(uv, "VEC2", 5126, 34962)
            material = glb.unlit_material([1, 1, 1, 1], files[texture_url].read_bytes())
        else:
            material = glb.unlit_material([0.65, 0.65, 0.65, 1])
        glb.document["materials"][material]["doubleSided"] = True
        glb.add_primitive(attributes=attributes, material=material)
        triangles += int(np.count_nonzero(keep))
    if not triangles:
        raise ValueError("No I3S triangles inside the requested bounds")
    return glb, triangles


def b3dm_tiles(recipe, files):
    for asset in recipe["tiles"]:
        path = files[asset["url"]]
        if "nestedArchive" in asset:
            with ZipFile(path) as archive:
                for item in asset["members"]:
                    yield archive.read(item["member"]), item["transform"]
        else:
            yield path.read_bytes(), asset["transform"]


def b3dm_meshes(document, indices, parent_transform):
    for index in indices:
        node = document["nodes"][index]
        transform = np.array(node["matrix"]).reshape(4, 4, order="F") if "matrix" in node else np.eye(4)
        if ({"translation", "rotation", "scale"} & node.keys()
                or not np.allclose(transform[3], [0, 0, 0, 1])):
            raise ValueError("Expected an affine B3DM node matrix")
        transform = parent_transform @ transform
        if "mesh" in node:
            yield document["meshes"][node["mesh"]], transform
        yield from b3dm_meshes(document, node.get("children", []), transform)


def convert_b3dm_scene(model, files):
    recipe = model["geometry"]
    center, basis = ecef_frame(*recipe["origin"])
    half_width, half_depth = recipe["halfExtent"]
    glb = Glb(model["name"], {"geographicOrigin": recipe["origin"], "halfExtent": recipe["halfExtent"]})
    y_up_to_z_up = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1]])
    dtype = {5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}
    count = 0
    for data, transform in b3dm_tiles(recipe, files):
        magic, version, length, *sizes = struct.unpack_from("<4s6I", data)
        if (magic, version, length) != (b"b3dm", 1, len(data)):
            raise ValueError("Expected a complete version 1 B3DM tile")
        feature = json.loads(data[28:28 + sizes[0]]) if sizes[0] else {}
        tile = Glb.read_stream(BytesIO(data[28 + sum(sizes):]))
        doc = tile.document
        if set(doc.get("extensionsRequired", ())) - {"KHR_materials_unlit"}:
            raise ValueError("B3DM source uses an unsupported glTF extension")

        def view(index):
            record = doc["bufferViews"][index]
            if record["buffer"] != 0 or "byteStride" in record:
                raise ValueError("Expected an embedded, tightly packed B3DM buffer")
            offset = record.get("byteOffset", 0)
            return memoryview(tile.binary)[offset:offset + record["byteLength"]]

        def attribute(index, width):
            record = doc["accessors"][index]
            return np.frombuffer(view(record["bufferView"]), dtype[record["componentType"]],
                                 count=record["count"] * width,
                                 offset=record.get("byteOffset", 0)).reshape(-1, width)

        frame = np.array(transform).reshape(4, 4, order="F")
        rtc = np.eye(4)
        rtc[:3, 3] = feature.get("RTC_CENTER", [0, 0, 0])
        roots = doc["scenes"][doc.get("scene", 0)]["nodes"]
        meshes = b3dm_meshes(doc, roots, frame @ rtc @ y_up_to_z_up)
        for primitive, matrix in ((primitive, matrix) for mesh, matrix in meshes
                                  for primitive in mesh["primitives"]):
            if primitive.get("mode", 4) != 4:
                raise ValueError("Expected triangles in the B3DM source")
            attributes = primitive["attributes"]
            positions = attribute(attributes["POSITION"], 3).astype(np.float64)
            positions = (positions @ matrix[:3, :3].T + (matrix[:3, 3] - center)) @ basis.T
            faces = attribute(primitive["indices"], 1).reshape(-1, 3)
            centroids = positions[faces].mean(axis=1)
            faces = faces[(abs(centroids[:, 0]) <= half_width) & (abs(centroids[:, 2]) <= half_depth)]
            if not len(faces):
                continue
            used, faces = np.unique(faces, return_inverse=True)
            uvs = attribute(attributes["TEXCOORD_0"], 2)[used]
            source_material = doc["materials"][primitive["material"]]
            texture_index = source_material["pbrMetallicRoughness"]["baseColorTexture"]["index"]
            image = doc["images"][doc["textures"][texture_index]["source"]]
            material = glb.unlit_material([1, 1, 1, 1], bytes(view(image["bufferView"])))
            glb.document["materials"][material]["doubleSided"] = source_material.get("doubleSided", False)
            glb.add_primitive(
                attributes={"POSITION": glb.accessor(positions[used].astype("<f4"), "VEC3", 5126, 34962, bounds=True),
                            "TEXCOORD_0": glb.accessor(uvs.astype("<f4"), "VEC2", 5126, 34962)},
                indices=glb.accessor(faces.reshape(-1).astype("<u4"), "SCALAR", 5125, 34963, bounds=True),
                material=material,
            )
            count += faces.size // 3
    if not count:
        raise ValueError("No B3DM triangles within the requested bounds")
    return glb, count


def convert_lod2_tiles(model, files):
    recipe = model["geometry"]
    origin, basis = ecef_frame(*recipe["origin"])
    half_width, half_depth = recipe["halfExtent"]
    y_up_to_z_up = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1]])
    colors = {"roof": [.51, .29, .20, 1], "wall": [.78, .72, .61, 1], "bridge": [.56, .54, .49, 1]}
    buildings = {}
    retained = set()
    for asset in recipe["tiles"]:
        tile = Glb.read(files[asset["url"]])
        doc = tile.document

        def view(index):
            info = doc["bufferViews"][index]
            if info["buffer"] != 0:
                raise ValueError("Building tiles must embed their geometry")
            offset = info.get("byteOffset", 0)
            return memoryview(tile.binary)[offset:offset + info["byteLength"]]

        def accessor(index, components):
            item = doc["accessors"][index]
            info = doc["bufferViews"][item["bufferView"]]
            dtype = np.dtype({5123: "<u2", 5125: "<u4", 5126: "<f4"}[item["componentType"]])
            return np.ndarray((item["count"], components), dtype, view(item["bufferView"]),
                              offset=item.get("byteOffset", 0),
                              strides=(info.get("byteStride", dtype.itemsize * components), dtype.itemsize))

        def strings(table, name):
            entry = table["properties"][name]
            values = view(entry["values"])
            offsets = np.frombuffer(view(entry["stringOffsets"]), dtype="<u4")
            return [bytes(values[a:b]).decode() for a, b in zip(offsets[:-1], offsets[1:])]

        frame = np.asarray(asset["transform"]).reshape(4, 4, order="F") @ y_up_to_z_up
        nodes = doc["scenes"][doc.get("scene", 0)]["nodes"]
        tables = doc["extensions"]["EXT_structural_metadata"]["propertyTables"]
        for mesh, matrix in b3dm_meshes(doc, nodes, frame):
            for primitive in mesh["primitives"]:
                if primitive.get("mode", 4) != 4:
                    raise ValueError("Expected indexed building triangles")
                attributes = primitive["attributes"]
                feature, = primitive["extensions"]["EXT_mesh_features"]["featureIds"]
                table = tables[feature["propertyTable"]]
                ids, surfaces = strings(table, "gml_id"), strings(table, "surface")
                positions = accessor(attributes["POSITION"], 3).astype(np.float64)
                positions = (positions @ matrix[:3, :3].T + (matrix[:3, 3] - origin)) @ basis.T
                faces = accessor(primitive["indices"], 1).reshape(-1, 3)
                feature_ids = accessor(attributes[f"_FEATURE_ID_{feature['attribute']}"], 1).ravel()
                face_features = feature_ids[faces].astype(np.intp)
                if (not np.all(face_features == face_features[:, :1])
                        or not np.all(face_features == feature_ids[faces])
                        or np.any(face_features < 0) or np.any(face_features >= len(ids))):
                    raise ValueError("Building triangles need a valid shared feature ID")
                triangles = positions[faces]
                centers = triangles.mean(axis=1)
                inside = (abs(centers[:, 0]) <= half_width) & (abs(centers[:, 2]) <= half_depth)
                for feature_id in np.unique(face_features[:, 0]):
                    selected = face_features[:, 0] == feature_id
                    building_id = ids[feature_id]
                    buildings.setdefault(building_id, []).append((surfaces[feature_id], triangles[selected]))
                    if inside[selected].any():
                        retained.add(building_id)

    batches = {}
    for building_id, parts in buildings.items():
        if building_id not in retained:
            continue
        for surface, triangles in parts:
            batches.setdefault(surface, []).append(triangles)

    glb = Glb(model["name"], {"geographicOrigin": recipe["origin"], "buildingCount": len(retained)})
    count = 0
    light = np.array([-.47, .81, .35])
    for surface, parts in batches.items():
        triangles = np.concatenate(parts)
        normal = np.cross(triangles[:, 1] - triangles[:, 0], triangles[:, 2] - triangles[:, 0])
        length = np.linalg.norm(normal, axis=1)
        valid = length > 1e-8
        if not valid.any():
            continue
        normal = normal[valid] / length[valid, None]
        vertices = triangles[valid].reshape(-1, 3)
        shade = np.rint((.60 + .40 * np.abs(normal @ light)) * 255).astype(np.uint8)
        rgba = np.full((len(vertices), 4), 255, dtype=np.uint8)
        rgba[:, :3] = np.repeat(shade, 3)[:, None]
        material = glb.unlit_material(colors.get(surface, [.61, .56, .48, 1]))
        glb.add_primitive(attributes={
            "POSITION": glb.accessor(vertices.astype("<f4"), "VEC3", 5126, 34962, bounds=True),
            "COLOR_0": glb.accessor(rgba, "VEC4", 5121, 34962, normalized=True),
        }, material=material)
        count += len(vertices) // 3
    if not count:
        raise ValueError("No LoD2 building triangles within the requested bounds")
    return glb, count


def convert_citygml(model, files):
    import mapbox_earcut

    recipe = model["geometry"]
    core_version = recipe.get("cityGmlVersion", "2.0")
    namespaces = {"gml": "http://www.opengis.net/gml", "core": f"http://www.opengis.net/citygml/{core_version}"}
    polygon_tag = f"{{{namespaces['gml']}}}Polygon"
    origin = np.array(recipe["origin"])
    if recipe.get("boundary"):
        from shapely import Polygon, intersects_xy, prepare

        boundary = Polygon(recipe["boundary"])
        prepare(boundary)
    else:
        boundary = None
    glb = Glb(model["name"], {"projectedOrigin": recipe["origin"], "crs": recipe["crs"]})
    palette = {"RoofSurface": [.50, .30, .22, 1], "WallSurface": [.74, .68, .57, 1],
               "GroundSurface": [.36, .33, .28, 1], "Window": [.23, .34, .39, 1]}
    batches = {surface: [] for surface in (*palette, "Other")}

    def collect(element, surface="Other"):
        tag = element.tag.rsplit("}", 1)[-1]
        if tag in palette:
            surface = tag
        if element.tag != polygon_tag:
            for child in element:
                collect(child, surface)
            return
        rings = []
        for ring_element in (element.find("gml:exterior", namespaces), *element.findall("gml:interior", namespaces)):
            encoded = ring_element.findtext("gml:LinearRing/gml:posList", namespaces=namespaces)
            ring = np.fromstring(encoded, sep=" ").reshape(-1, 3) - origin
            if np.array_equal(ring[0], ring[-1]):
                ring = ring[:-1]
            rings.append(ring)
        exterior = rings[0]
        if len(rings) == 1 and len(exterior) == 3:
            triangles = exterior[None, :, :]
        else:
            normal = np.cross(exterior, np.roll(exterior, -1, axis=0)).sum(axis=0)
            axis = int(np.argmax(np.abs(normal)))
            if abs(normal[axis]) < 1e-9:
                return
            points = np.concatenate(rings)
            projected = np.delete(points, axis, axis=1)
            indices = mapbox_earcut.triangulate_float64(projected, np.cumsum([len(r) for r in rings], dtype=np.uint32))
            triangles = points[indices.reshape(-1, 3)]
        normals = np.cross(triangles[:, 1] - triangles[:, 0], triangles[:, 2] - triangles[:, 0])
        triangles = triangles[np.linalg.norm(normals, axis=1) > 1e-8]
        batches[surface].append(triangles)

    envelope = f"{{{namespaces['gml']}}}Envelope"
    member = f"{{{namespaces['core']}}}cityObjectMember"
    for asset in recipe["tiles"]:
        with ExitStack() as stack:
            source = stack.enter_context(files[asset["url"]].open("rb"))
            for name in asset.get("archiveMembers", []):
                archive = stack.enter_context(ZipFile(source))
                source = stack.enter_context(archive.open(name))
            for _, element in ElementTree.iterparse(source):
                if element.tag == envelope and element.get("srsName") != recipe["crs"]:
                    raise ValueError("CityGML coordinates use a different reference system")
                if element.tag == member:
                    if boundary is None:
                        collect(element)
                    else:
                        position = element.findtext(".//gml:posList", namespaces=namespaces)
                        if position:
                            x, y, _ = position.split(maxsplit=2)
                            if intersects_xy(boundary, float(x), float(y)):
                                collect(element)
                    element.clear()

    count = 0
    for surface, batch in batches.items():
        if not batch:
            continue
        triangles = np.concatenate(batch)
        if not len(triangles):
            continue
        axes = [1, 2, 0] if recipe.get("northingFirst") else [0, 2, 1]
        triangles = triangles[:, :, axes] * [1, 1, -1]
        normals = np.cross(triangles[:, 1] - triangles[:, 0], triangles[:, 2] - triangles[:, 0])
        normals /= np.linalg.norm(normals, axis=1, keepdims=True)
        light = np.array([-.47, .81, .35])
        shade = .52 + .48 * np.abs(normals @ light)
        colors = np.full((len(triangles) * 3, 4), 255, dtype=np.uint8)
        colors[:, :3] = np.repeat(np.rint(shade * 255).astype(np.uint8), 3)[:, None]
        points = triangles.reshape(-1, 3)
        positions = glb.accessor(points.astype("<f4"), "VEC3", 5126, 34962, bounds=True)
        colors = glb.accessor(colors, "VEC4", 5121, 34962, normalized=True)
        material = glb.unlit_material(palette.get(surface, [.57, .49, .39, 1]))
        glb.document["materials"][material]["doubleSided"] = True
        glb.add_primitive(attributes={"POSITION": positions, "COLOR_0": colors}, material=material)
        count += len(points) // 3
    if not count:
        raise ValueError("CityGML source produced no building triangles")
    return glb, count


def convert_planlauf_terrain(model, files):
    recipe = model["geometry"]
    asset, = recipe["tiles"]
    with ZipFile(files[asset["url"]]) as archive:
        scene = archive.read(recipe["sceneMember"]).decode("utf-8-sig")

    overlay = re.search(r"overlayimage\.src\s*=\s*'data:image/jpeg;base64,([A-Za-z0-9+/=]+)'", scene)
    if overlay is None:
        raise ValueError("The Planlauf terrain export must contain a JPEG overlay")
    glb = Glb(model["name"], {"projectedOrigin": recipe["origin"], "crs": recipe["crs"]})
    material = glb.unlit_material([1, 1, 1, 1], b64decode(overlay[1], validate=True))
    pattern = re.compile(
        r"vertices\s*=\s*new Float32Array\(\[([\d.,eE+\s-]+)\]\);\s*"
        r"triangles\s*=\s*new Int32Array\(\[([\d,\s]+)\]\);\s*"
        r"var geometry(\d+)\s*=\s*new THREE\.BufferGeometry"
    )
    settings = {}
    for tile, key, value in re.findall(
        r"shm(\d+)\.uniforms\.(\w+)\.value\s*=\s*(-?[\d.]+(?:[eE][+-]?\d+)?);", scene
    ):
        settings.setdefault(tile, {})[key] = float(value)
    count = 0
    for raw_vertices, raw_faces, tile in pattern.findall(scene):
        vertices = np.fromstring(raw_vertices, dtype=np.float32, sep=",").reshape(-1, 3)
        indices = np.fromstring(raw_faces, dtype=np.uint32, sep=",").reshape(-1, 3)
        if not len(indices) or indices.max() >= len(vertices) or not np.isfinite(vertices).all():
            raise ValueError("Invalid Planlauf terrain mesh")
        uniform = settings[tile]
        u = (vertices[:, 0] - uniform["XMin"]) / (uniform["XMax"] - uniform["XMin"])
        v = (vertices[:, 1] - uniform["YMin"]) / (uniform["YMax"] - uniform["YMin"])
        uv = np.column_stack((uniform["ImageTexMinX"] + u * uniform["ImageTexMaxX_m_MinX"],
                              1 - (uniform["ImageTexMinY"] + v * uniform["ImageTexMaxY_m_MinY"])))
        uv = np.clip(uv, 0, 1)
        positions = vertices[:, [0, 2, 1]] * [1, 1, -1]
        glb.add_primitive(
            attributes={"POSITION": glb.accessor(positions.astype("<f4"), "VEC3", 5126, 34962, bounds=True),
                        "TEXCOORD_0": glb.accessor(uv.astype("<f4"), "VEC2", 5126, 34962)},
            indices=glb.accessor(indices.ravel().astype("<u4"), "SCALAR", 5125, 34963, bounds=True),
            material=material,
        )
        count += len(indices)
    if not count:
        raise ValueError("The Planlauf terrain export contains no terrain triangles")
    return glb, count


def convert_binary_ply_mesh(model, files):
    recipe = model["geometry"]
    asset, = recipe["tiles"]
    with files[asset["url"]].open("rb") as source:
        if source.readline().strip() != b"ply" or source.readline().strip() != b"format binary_little_endian 1.0":
            raise ValueError("Expected a binary little-endian PLY mesh")
        header = []
        for _ in range(128):
            line = source.readline(4096).strip()
            if line == b"end_header":
                break
            header.append(line.decode("ascii"))
        else:
            raise ValueError("Missing end of the PLY header")
        declarations = [line for line in header if line.startswith(("element ", "property "))]
        vertex = declarations.pop(0).split()
        face_start = next(i for i, line in enumerate(declarations) if line.startswith("element "))
        face = declarations[face_start].split()
        if vertex[:2] != ["element", "vertex"] or face[:2] != ["element", "face"] or (
            declarations[face_start + 1:] != ["property list uchar int vertex_indices"]
        ):
            raise ValueError("Expected PLY vertices followed by face indices")
        types = {"float": "<f4", "uchar": "u1", "double": "<f8"}
        fields = [(name, types[kind]) for _, kind, name in
                  (line.split() for line in declarations[:face_start])]
        vertices = np.fromfile(source, dtype=fields, count=int(vertex[2]))
        faces = np.fromfile(source, dtype=[("count", "u1"), ("indices", "<i4", (3,))], count=int(face[2]))
        if len(vertices) != int(vertex[2]) or len(faces) != int(face[2]) or source.read(1):
            raise ValueError("PLY data length differs from the declared mesh")

    indices = faces["indices"]
    if not len(indices) or np.any(faces["count"] != 3) or indices.min() < 0 or indices.max() >= len(vertices):
        raise ValueError("Expected valid triangular PLY faces")
    xyz = np.column_stack([vertices[name] for name in ("x", "y", "z")])
    if not np.isfinite(xyz).all():
        raise ValueError("PLY coordinates must be finite")
    origin = (xyz.min(axis=0) + xyz.max(axis=0)) / 2
    xyz -= origin
    if recipe.get("sourceUp") == "Z":
        xyz = xyz[:, [0, 2, 1]] * [1, 1, -1]

    rgb = np.column_stack([vertices[name] for name in ("red", "green", "blue")]).astype(np.float32) / 255
    rgb = np.where(rgb <= .04045, rgb / 12.92, ((rgb + .055) / 1.055) ** 2.4)
    colors = np.full((len(vertices), 4), 255, dtype=np.uint8)
    colors[:, :3] = np.rint(rgb * 255)
    glb = Glb(model["name"], {"sourceOrigin": origin.tolist(), "sourceUp": recipe.get("sourceUp", "Y")})
    material = glb.unlit_material([1, 1, 1, 1])
    glb.document["materials"][material]["doubleSided"] = True
    glb.add_primitive(
        attributes={"POSITION": glb.accessor(xyz.astype("<f4"), "VEC3", 5126, 34962, bounds=True),
                    "COLOR_0": glb.accessor(colors, "VEC4", 5121, 34962, normalized=True)},
        indices=glb.accessor(indices.ravel().astype("<u4"), "SCALAR", 5125, 34963, bounds=True),
        material=material,
    )
    return glb, len(indices)


def convert_glb_archive(model, files):
    recipe = model["geometry"]
    path, = files.values()
    with ZipFile(path) as archive, archive.open(recipe["member"]) as source:
        glb = Glb.read_stream(source)
    # Some exports pack geometry immediately after 16-bit indices. Move
    # misaligned vertex views to a four-byte boundary without changing their data.
    vertex_views = {glb.document["accessors"][index]["bufferView"]
                    for mesh in glb.document["meshes"] for primitive in mesh["primitives"]
                    for index in primitive["attributes"].values()
                    if "bufferView" in glb.document["accessors"][index]}
    for index in sorted(vertex_views):
        view = glb.document["bufferViews"][index]
        offset = view.get("byteOffset", 0)
        if offset % 4:
            glb.binary.extend(b"\0" * (-len(glb.binary) % 4))
            view["byteOffset"] = len(glb.binary)
            glb.binary.extend(glb.binary[offset:offset + view["byteLength"]])
    return glb, glb.triangle_count()


def build_geometry(model, target):
    recipe = model["geometry"]
    inputs = {asset["url"]: source_path(asset, target.parent / "sources") for asset in recipe["tiles"]}
    converters = {"czml": convert_czml, "lidar": convert_lidar, "potree": convert_potree,
                  "objArchive": convert_obj_archive, "glbScene": convert_glb_scene,
                  "glbArchive": convert_glb_archive,
                  "fbxArchive": convert_blender_archive, "colladaArchive": convert_blender_archive,
                  "blenderObjArchive": convert_blender_archive, "blenderObj": convert_blender_archive,
                  "blendArchive": convert_native_blender_archive,
                  "i3s": convert_i3s, "cityGml": convert_citygml,
                  "photogrammetryGrid": convert_photogrammetry_grid, "surveyLidar": convert_survey_lidar,
                  "surveyPointCloud": convert_survey_lidar,
                  "b3dmScene": convert_b3dm_scene, "lod2Tiles": convert_lod2_tiles,
                  "planlaufTerrain": convert_planlauf_terrain,
                  "binaryPlyMesh": convert_binary_ply_mesh}
    with NamedTemporaryFile(dir=target.parent, delete=False) as output:
        path = Path(output.name)
        try:
            if recipe["kind"] == "glbFromTarZip":
                archive_path, = inputs.values()
                with open_tar(archive_path) as archive:
                    with archive.extractfile(recipe["tarMember"]) as nested_zip:
                        with ZipFile(nested_zip) as package, package.open(recipe["zipMember"]) as source:
                            glb = Glb.read_stream(source)
                if recipe.get("normalizeNormals"):
                    document = glb.document
                    normals = {primitive["attributes"]["NORMAL"]
                               for mesh in document["meshes"] for primitive in mesh["primitives"]
                               if "NORMAL" in primitive["attributes"]}
                    for index in normals:
                        accessor = document["accessors"][index]
                        view = document["bufferViews"][accessor["bufferView"]]
                        if accessor["componentType"] != 5126 or accessor["type"] != "VEC3" or "sparse" in accessor:
                            raise ValueError("Expected a dense float32 normal accessor")
                        vectors = np.ndarray((accessor["count"], 3), dtype="<f4", buffer=glb.binary,
                                             offset=view.get("byteOffset", 0) + accessor.get("byteOffset", 0),
                                             strides=(view.get("byteStride", 12), 4))
                        lengths = np.linalg.norm(vectors, axis=1)
                        if not np.isfinite(lengths).all() or np.any(lengths == 0):
                            raise ValueError("Invalid normal vectors in source GLB")
                        mask = np.abs(lengths - 1) > 1e-5
                        vectors[mask] /= lengths[mask, None]
                        if "min" in accessor:
                            accessor["min"] = vectors.min(axis=0).tolist()
                        if "max" in accessor:
                            accessor["max"] = vectors.max(axis=0).tolist()
                        del vectors
                glb.write(output)
                count = glb.triangle_count()
            else:
                glb, count = converters[recipe["kind"]](model, inputs)
                glb.write(output)
            output.flush()
            if "sha256" in model and not valid_model(path, model):
                raise ValueError(f"Rebuilt geometry differs from the catalog checksum for {target.name}")
            path.replace(target)
        finally:
            path.unlink(missing_ok=True)
    return count


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--site", action="append", required=True, help="UNESCO property ID")
    args = parser.parse_args()
    directory = ROOT / "data/heritage"
    directory.mkdir(parents=True, exist_ok=True)
    for site in args.site:
        models = [model for model in MODELS.get(site, []) if "geometry" in model]
        if not models:
            parser.error(f"No geometry recipes for property {site}")
        for model in models:
            target = directory / model["filename"]
            if not valid_model(target, model):
                build_geometry(model, target)
            print(f"Verified {target.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
