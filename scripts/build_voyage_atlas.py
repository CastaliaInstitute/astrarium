#!/usr/bin/env python3
"""Build Astrarium's layers and aortic flight path from HuBMAP United Female or Male v1.10."""
import argparse
import copy
import json
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile

import numpy as np


def read_glb(path):
    with path.open("rb") as source:
        magic, version, size, json_size, chunk = struct.unpack("<4s4I", source.read(20))
        if (magic, version, size, chunk) != (b"glTF", 2, path.stat().st_size, 0x4E4F534A):
            raise ValueError("Expected the complete HuBMAP GLB")
        document = json.loads(source.read(json_size))
        data_size, data_type = struct.unpack("<2I", source.read(8))
        if data_type != 0x004E4942:
            raise ValueError("Expected a binary geometry chunk")
        return document, source.tell(), data_size


def subset(document, root_names):
    nodes = document["nodes"]
    by_name = {node.get("name"): index for index, node in enumerate(nodes)}
    roots = [by_name[name] for name in root_names]
    selected = []

    def add_tree(index):
        selected.append(index)
        for child in nodes[index].get("children", []):
            add_tree(child)

    for root in roots:
        add_tree(root)
    node_ids = {old: new for new, old in enumerate(selected)}
    meshes = list(dict.fromkeys(nodes[i]["mesh"] for i in selected if "mesh" in nodes[i]))
    mesh_ids = {old: new for new, old in enumerate(meshes)}
    kept = []
    for index in selected:
        node = copy.deepcopy(nodes[index])
        if "children" in node:
            node["children"] = [node_ids[child] for child in node["children"]]
        if "mesh" in node:
            node["mesh"] = mesh_ids[node["mesh"]]
        kept.append(node)
    return {
        **document, "nodes": kept, "meshes": [document["meshes"][i] for i in meshes],
        "scenes": [{"nodes": [node_ids[root] for root in roots]}], "scene": 0
    }


def write_glb(path, model, binary_path, offset, binary_size):
    encoded = json.dumps(model, separators=(",", ":")).encode()
    encoded += b" " * (-len(encoded) % 4)
    with path.open("wb") as output, binary_path.open("rb") as binary:
        output.write(struct.pack("<4s4I", b"glTF", 2, 28 + len(encoded) + binary_size, len(encoded), 0x4E4F534A))
        output.write(encoded)
        output.write(struct.pack("<2I", binary_size, 0x004E4942))
        binary.seek(offset)
        shutil.copyfileobj(binary, output)


def aorta_path(model, path, offset, female):
    node_names = {node.get("name"): node for node in model["nodes"]}
    buffer = np.memmap(path, dtype="u1", mode="r")

    def accessor(index):
        entry = model["accessors"][index]
        view = model["bufferViews"][entry["bufferView"]]
        count = {"VEC3": 3, "SCALAR": 1}[entry["type"]]
        dtype = np.dtype({5126: "<f4", 5125: "<u4", 5123: "<u2"}[entry["componentType"]])
        start = offset + view.get("byteOffset", 0) + entry.get("byteOffset", 0)
        stride = view.get("byteStride", dtype.itemsize * count)
        return np.ndarray((entry["count"], count), dtype=dtype, buffer=buffer, offset=start,
                          strides=(stride, dtype.itemsize))

    sections = [
        ("VH_M_ascending_aorta", 1, [.508, .514, .520, .527, .531]),
        ("VH_M_aortic_arch", 2, [.035, .030, .025, .020, .015, .010, .005, 0, -.005, -.010, -.015, -.020, -.023]),
        ("VH_M_descending_aorta_a", 1, [.541, .534, .528, .520, .510, .495, .480, .464, .448, .432, .416, .404]),
        ("VH_M_descending_aorta_b", 1, [.401, .388, .370, .352, .332, .315, .298, .282, .265, .244, .225, .207, .198]),
    ]
    if female:
        sections = [
            ("VH_F_ascending_aorta", 1, [.467, .474, .483, .492, .501, .510, .518]),
            ("VH_F_aortic_arch", 2, [-.060, -.066, -.073, -.080, -.087, -.094, -.101]),
            ("VH_F_descending_aorta_a", 1, [.521, .512, .502, .490, .475, .460, .445, .430, .415, .400, .386]),
            ("VH_F_descending_aorta_b", 1, [.376, .363, .348, .333, .318, .303, .288, .273, .258, .243, .228, .213, .198, .183]),
        ]
    stations = []
    for name, axis, levels in sections:
        node = node_names[name]
        if any(key in node for key in ("translation", "rotation", "scale", "matrix")):
            raise ValueError(f"Unexpected transform on {name}")
        primitive = model["meshes"][node["mesh"]]["primitives"][0]
        triangles = accessor(primitive["attributes"]["POSITION"])[accessor(primitive["indices"]).reshape(-1, 3)]
        edges = np.concatenate([triangles[:, [0, 1]], triangles[:, [1, 2]], triangles[:, [2, 0]]])
        start, end = edges[:, 0], edges[:, 1]
        for level in levels:
            crosses = (start[:, axis] < level) != (end[:, axis] < level)
            first, last = start[crosses], end[crosses]
            fraction = (level - first[:, axis]) / (last[:, axis] - first[:, axis])
            points = np.unique(np.round(first + fraction[:, None] * (last - first), 6), axis=0)
            if len(points) < 6:
                raise ValueError(f"Insufficient intersection for {name} at {level}")
            center = np.mean(points, axis=0)
            # The median cross-section radius is resistant to adjacent branch geometry.
            radius = np.median(np.linalg.norm(points - center, axis=1))
            stations.append([round(float(value), 6) for value in (*center, radius)])
    return stations


def main():
    command = argparse.ArgumentParser(description=__doc__)
    command.add_argument("source", type=Path)
    command.add_argument("output", type=Path)
    command.add_argument("--gltfpack", default="gltfpack")
    args = command.parse_args()
    document, binary, size = read_glb(args.source)
    args.output.mkdir(parents=True, exist_ok=True)
    layers = [
        ("skin", .24, ["VH_M_skin"]),
        ("vessels", .80, ["VH_M_blood_vasculature"]),
        ("organs", .28, ["Allen_brain", "VH_M_eye_L", "VH_M_eye_R", "VH_M_heart",
                         "VH_M_respiratory_system", "VH_M_liver", "VH_M_pancreas",
                         "VH_M_small_intestine", "VH_M_colon", "VH_M_gallbladder_",
                         "VH_M_urinary_system", "VH_M_spleen"]),
        ("skeleton", .32, ["VH_M_skeletal_system"])
    ]
    female = any(node.get("name") == "VH_F_skin" for node in document["nodes"])
    if female:
        layers = [
            ("skin", .24, ["VH_F_skin"]),
            ("vessels", .70, ["VH_F_blood_vasculature"]),
            ("organs", .27, ["Allen_brain", "VH_F_eyes", "VH_F_mouth", "VH_F_heart", "VH_F_respiratory_system",
                             "VH_F_liver", "VH_F_pancreas", "VH_F_small_intestine", "VH_F_colon", "VH_F_gallbladder_",
                             "VH_F_urinary_system", "VH_F_spleen", "VH_F_uterus", "VH_F_ovary", "VH_F_fallopian_tube"]),
            ("skeleton", .32, ["VH_F_skeletal_system", "VH_F_lower_limb"]),
        ]
    stations = aorta_path(document, args.source, binary, female)
    with tempfile.TemporaryDirectory() as directory:
        temporary = Path(directory) / "layer.glb"
        for name, ratio, roots in layers:
            write_glb(temporary, subset(document, roots), args.source, binary, size)
            subprocess.run([args.gltfpack, "-i", temporary, "-o", args.output / f"{name}.glb",
                            "-c", "-kn", "-vp", "16", "-vn", "10", "-si", str(ratio),
                            "-se", "0.002", "-slb"], check=True)
    path = args.output / "aorta.json"
    path.write_text(json.dumps(stations, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
