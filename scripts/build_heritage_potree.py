"""Read licensed Potree 2.0 point-cloud levels from a published survey viewer.

Brotli point blocks use interleaved integer coordinates and planar attributes.
See https://github.com/potree/potree/blob/develop/src/modules/loader/2.0/DecoderWorker_brotli.js
for the wire format. Requires brotli and NumPy.
"""

from collections import deque
from concurrent.futures import ThreadPoolExecutor
import struct
from urllib.parse import urljoin
from urllib.request import Request, urlopen

import numpy as np


RECORD = struct.Struct("<BBIQQ")


def response_bytes(url, *, byte_range=None, limit=96 * 1024**2):
    headers = {"User-Agent": "Atlas Projector/1.0"}
    if byte_range:
        start, end = byte_range
        headers["Range"] = f"bytes={start}-{end - 1}"
        limit = end - start
    with urlopen(Request(url, headers=headers), timeout=35) as response:
        if byte_range and (response.status != 206 or
                           not response.headers.get("Content-Range", "").startswith(f"bytes {start}-{end-1}/")):
            raise ValueError(f"Server returned a different range for {url}")
        result = response.read(limit + 1)
    if len(result) > limit or (byte_range and len(result) != limit):
        raise ValueError(f"Unexpected response length for {url}")
    return result


def child_bounds(bounds, index):
    if bounds is None:
        return None
    lower, upper = bounds
    middle = (lower + upper) / 2
    high = np.array([bool(index & 4), bool(index & 2), bool(index & 1)])
    return np.where(high, middle, lower), np.where(high, upper, middle)


def hierarchy_levels(hierarchy, root_size, depth_limit, point_limit=None, *, root_bounds=None, crop=None):
    """Read breadth-first hierarchy chunks, following proxy records as needed."""
    pending = deque([(0, root_size, 0, root_bounds)])
    levels = [[] for _ in range(depth_limit + 1)]
    totals = [0] * len(levels)
    first_excluded_depth = len(levels)
    visited = set()
    while pending:
        offset, length, root_depth, bounds = pending.popleft()
        if root_depth >= first_excluded_depth:
            continue
        if offset in visited or not length or length % RECORD.size:
            raise ValueError("Invalid Potree hierarchy chunk")
        visited.add(offset)
        chunk = hierarchy(offset, offset + length) if callable(hierarchy) else hierarchy[offset:offset+length]
        if len(chunk) != length:
            raise ValueError("Invalid Potree hierarchy chunk length")
        nodes = deque([(root_depth, bounds)])
        for index, (kind, children, count, start, size) in enumerate(RECORD.iter_unpack(chunk)):
            if not nodes:
                raise ValueError("Extra records in Potree hierarchy chunk")
            depth, bounds = nodes.popleft()
            overlaps = (crop is None or
                        (np.all(bounds[1][:2] >= crop[0]) and np.all(bounds[0][:2] <= crop[1])))
            if kind == 2:
                if index == 0:
                    raise ValueError("Potree proxy chunk starts with a proxy")
                if overlaps and depth < first_excluded_depth:
                    pending.append((start, size, depth, bounds))
            elif kind in (0, 1):
                if overlaps and depth < first_excluded_depth and count and size:
                    levels[depth].append((start, size, count))
                    totals[depth] += count
                    if point_limit is not None and sum(totals[:depth+1]) > point_limit:
                        first_excluded_depth = depth
                for child in range(8):
                    if children & (1 << child):
                        nodes.append((depth + 1, child_bounds(bounds, child) if overlaps else bounds))
            else:
                raise ValueError("Unknown Potree node type")
        if nodes:
            raise ValueError("Incomplete Potree hierarchy chunk")
    return levels[:first_excluded_depth]


def selected_nodes(levels, point_limit):
    nodes = []
    points = 0
    depth = 0
    for level, group in enumerate(levels):
        group_count = sum(count for _, _, count in group)
        if points + group_count > point_limit:
            break
        if group:
            nodes.extend(group)
            points += group_count
            depth = level
    if not nodes:
        raise ValueError("Potree selection has no points")
    return sorted(nodes), depth, points


def range_groups(nodes):
    """Merge nearby requests while bounding the size of each HTTP response."""
    group = []
    for node in nodes:
        start, length, _ = node
        if group:
            previous_start, previous_length, _ = group[-1]
            if start < previous_start + previous_length:
                raise ValueError("Overlapping Potree octree blocks")
            if start - (previous_start + previous_length) > 8192 or start + length - group[0][0] > 4 * 1024**2:
                yield group
                group = []
        group.append(node)
    if group:
        yield group


def morton_axes(words):
    """Deinterleave 16 coordinate bits per axis from each Potree word."""
    axes = np.zeros((len(words), 3), dtype=np.uint32)
    for bit in range(16):
        values = (words >> (3 * bit)).astype(np.uint32)
        for axis in range(3):
            axes[:, axis] |= ((values >> axis) & 1) << bit
    return axes


def decode_points(buffer, count, attributes):
    import brotli

    decoded = brotli.decompress(buffer)
    offset = 0
    position = colors = None
    for attr in attributes:
        name = attr["name"].lower()
        if name in ("position_cartesian", "position"):
            words = np.frombuffer(decoded, dtype="<u8", count=count * 2, offset=offset).reshape(-1, 2)
            position = (morton_axes(words[:, 1]) | (morton_axes(words[:, 0]) << 16)).view(np.int32)
            offset += 16 * count
        elif name in ("rgb", "rgba"):
            words = np.frombuffer(decoded, dtype="<u8", count=count, offset=offset)
            rgb = morton_axes(words)
            colors = np.full((count, 4), 255, dtype=np.uint8)
            colors[:, :3] = np.where(rgb > 255, rgb >> 8, rgb)
            offset += 8 * count
        else:
            offset += attr["size"] * count
    if offset != len(decoded) or position is None:
        raise ValueError("Potree attribute sizes do not match the decoded block")
    return position, colors


def load_cloud(url, metadata, point_limit, crop=None):
    if metadata["version"] != "2.0" or metadata["encoding"].upper() != "BROTLI":
        raise ValueError("Only Brotli-compressed Potree 2.0 is supported")
    hierarchy_url = urljoin(url, "hierarchy.bin")
    if metadata["points"] > 4_000_000_000:
        def hierarchy(first, last):
            return response_bytes(hierarchy_url, byte_range=(first, last))
    else:
        hierarchy = response_bytes(hierarchy_url)
    origin = np.asarray(metadata["boundingBox"]["min"])
    limit = np.asarray(metadata["boundingBox"]["max"])
    clip = np.asarray(crop["bounds"]).reshape(2, 2) if crop else None
    if clip is not None and (not np.isfinite(clip).all() or np.any(clip[0] >= clip[1]) or
                             np.any(clip[1] < origin[:2]) or np.any(clip[0] > limit[:2])):
        raise ValueError("Invalid Potree crop bounds")
    levels = hierarchy_levels(hierarchy, metadata["hierarchy"]["firstChunkSize"],
                              metadata["hierarchy"]["depth"], point_limit,
                              root_bounds=(origin, limit) if crop else None, crop=clip)
    selected, depth, count = selected_nodes(levels, point_limit)
    mesh_origin = origin.copy()
    if clip is not None:
        mesh_origin[:2] = clip[0]
    scale = np.asarray(metadata["scale"])
    offset = np.asarray(metadata["offset"])
    # Potree may round a boundary sample to the next coordinate quantum.
    # Allow that rounding and floating-point error in the decoded coordinates.
    tolerance = scale * 2
    octree = urljoin(url, "octree.bin")

    def load_group(group):
        start = group[0][0]
        last_start, last_size, _ = group[-1]
        payload = response_bytes(octree, byte_range=(start, last_start + last_size))
        return [decode_points(payload[pos-start:pos-start+size], points, metadata["attributes"])
                for pos, size, points in group]

    positions = np.empty((count, 3), dtype="<f4")
    colors = np.empty((count, 4), dtype=np.uint8)
    uses_color = any(a["name"].lower() in ("rgb", "rgba") for a in metadata["attributes"])
    current = 0
    with ThreadPoolExecutor(max_workers=5) as pool:
        for group in pool.map(load_group, range_groups(selected)):
            for quantized, rgba in group:
                xyz = quantized * scale + offset
                if (not np.isfinite(xyz).all() or np.any(xyz < origin - tolerance) or
                        np.any(xyz > limit + tolerance)):
                    raise ValueError(f"Decoded Potree block bounds {xyz.min(axis=0)}–{xyz.max(axis=0)} "
                                     f"fall outside {origin}–{limit} from {url}")
                if clip is not None:
                    inside = ((xyz[:, :2] >= clip[0]) & (xyz[:, :2] <= clip[1])).all(axis=1)
                    xyz = xyz[inside]
                    if uses_color:
                        rgba = rgba[inside]
                stop = current + len(xyz)
                positions[current:stop] = (xyz - mesh_origin)[:, [0, 2, 1]]
                positions[current:stop, 2] *= -1
                if uses_color:
                    colors[current:stop] = rgba
                current = stop
    if current == 0:
        raise ValueError("No Potree points inside the requested bounds")
    extras = {
        "source": url,
        "sourceOrigin": mesh_origin.tolist(),
        "sourceCrs": metadata.get("projection") or None,
        "sourceEncoding": "Potree 2.0 BROTLI",
        "maximumDepth": depth,
        "finestNominalSpacingMeters": metadata["spacing"] / 2**depth,
        "sourcePointCount": metadata["points"],
    }
    if crop:
        extras.update(cropBounds=crop["bounds"], sourceCrs=crop["crs"])
    return positions[:current], colors[:current] if uses_color else None, extras
