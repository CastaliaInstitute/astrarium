"""Pack a square metre-grid surface for the Nautilus flight renderer."""

import json
import struct
import subprocess
import tempfile
from pathlib import Path

import numpy as np


def pack_surface(a, m, out, step=1):
    w = a.shape[1]
    if a.shape != (1, w, w) or w < 2 or not np.isfinite(a).all():
        raise ValueError("A complete square elevation grid is required")
    name = m["filename"]
    lic = m["license"]
    pack = "gltfpack"
    elev = float(a.min() + a.max()) / 2
    h = w
    zz, xx = np.indices((w, w), dtype=np.float32) - (w - 1) / 2
    p = (
        np.stack([xx * step, a[0] - elev, zz * step], axis=2)
        .reshape(-1, 3)
        .astype("<f4")
    )
    i = np.arange(h * w, dtype="<u4").reshape(h, w)[:-1, :-1].flatten()
    t = np.stack([i, i + w, i + 1, i + 1, i + w, i + w + 1], axis=1).reshape(-1, 3)
    with tempfile.TemporaryDirectory() as tmp:
        blob = p.tobytes() + t.tobytes()
        g = dict(
            asset=dict(
                version="2.0",
                copyright=m["credit"]
                + " / "
                + lic
                + " / filtered surface derived from lidar",
            ),
            scene=0,
            scenes=[dict(nodes=[0])],
            nodes=[dict(mesh=0)],
            meshes=[dict(primitives=[dict(attributes=dict(POSITION=0), indices=1)])],
            buffers=[dict(byteLength=len(blob))],
            bufferViews=[
                dict(buffer=0, byteLength=p.nbytes),
                dict(buffer=0, byteOffset=p.nbytes, byteLength=t.nbytes),
            ],
            accessors=[
                dict(
                    bufferView=0,
                    componentType=5126,
                    count=len(p),
                    type="VEC3",
                    min=p.min(0).tolist(),
                    max=p.max(0).tolist(),
                ),
                dict(bufferView=1, componentType=5125, count=t.size, type="SCALAR"),
            ],
        )
        doc = json.dumps(g).encode()
        doc += b" " * (-len(doc) % 4)
        (Path(tmp) / "raw.glb").write_bytes(
            struct.pack(
                "<4sIII4s", b"glTF", 2, len(blob) + len(doc) + 28, len(doc), b"JSON"
            )
            + doc
            + struct.pack("<I4s", len(blob), b"BIN\0")
            + blob
        )
        subprocess.run(
            [pack, "-i", Path(tmp) / "raw.glb", "-o", out / name, "-cc", "-vp", "16"],
            check=True,
        )
    return dict(
        step=step, width=w, height=w, elevation=round(elev, 3), triangles=len(t)
    )
