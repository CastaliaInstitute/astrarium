"""Produce flight copies with the original base colour image and compressed geometry."""

import hashlib
import json
from pathlib import Path
import struct
import subprocess
import sys
import tempfile


def build(out):
    out.mkdir(exist_ok=True, parents=True)
    catalog = json.loads(Path("scripts/heritage-models.json").read_text())
    manifest = []
    for site in ("243", "190", "1018"):
        for m in catalog[site]:
            name = m["filename"]
            if any(
                s in name for s in ("little-dwarapala", "apollo-statue", "nike-relief")
            ):
                continue
            data = Path("data/heritage", name).read_bytes()
            assert hashlib.sha256(data).hexdigest() == m["sha256"]
            n = struct.unpack_from("<I", data, 12)[0]
            g = json.loads(data[20 : 20 + n])
            material = g["materials"][0]
            for key in ("normalTexture", "occlusionTexture"):
                material.pop(key, None)
            color = material["pbrMetallicRoughness"]["baseColorTexture"]
            tex = g["textures"][color["index"]]
            g["images"] = [g["images"][tex["source"]]]
            tex["source"] = 0
            g["textures"] = [tex]
            color["index"] = 0
            g["asset"]["copyright"] = (
                m["credit"] + " / " + m["license"] + " / " + m["source"]
            )
            doc = json.dumps(g).encode()
            doc += b" " * (-len(doc) % 4)
            blob = data[20 + n :]
            with tempfile.TemporaryDirectory() as tmp:
                raw = Path(tmp) / "source.glb"
                raw.write_bytes(
                    struct.pack(
                        "<4sIII4s",
                        b"glTF",
                        2,
                        20 + len(doc) + len(blob),
                        len(doc),
                        b"JSON",
                    )
                    + doc
                    + blob
                )
                subprocess.run(
                    [
                        "gltfpack",
                        "-i",
                        raw,
                        "-o",
                        out / name,
                        "-cc",
                        "-vp",
                        "16",
                        "-vt",
                        "14",
                    ],
                    check=True,
                )
            packed = (out / name).read_bytes()
            size = struct.unpack_from("<I", packed, 12)[0]
            doc = json.loads(packed[20 : 20 + size])
            assert (
                len(doc["images"]) == 1
                and "baseColorTexture" in doc["materials"][0]["pbrMetallicRoughness"]
            )

            def image(model, buffer):
                ix = model["materials"][0]["pbrMetallicRoughness"]["baseColorTexture"][
                    "index"
                ]
                view = model["bufferViews"][
                    model["images"][model["textures"][ix]["source"]]["bufferView"]
                ]
                start = view.get("byteOffset", 0)
                return buffer[start : start + view["byteLength"]]

            assert image(g, blob[8:]) == image(doc, packed[28 + size :])
            manifest.append(
                dict(
                    site=site,
                    filename=name,
                    name=m["name"],
                    credit=m["credit"],
                    license=m["license"],
                    licenseUrl=m["licenseUrl"],
                    source=m["source"],
                    sha256=hashlib.sha256(packed).hexdigest(),
                )
            )
            print(name, len(packed), flush=True)
    (out / "carvings.json").write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False) + "\n"
    )


if __name__ == "__main__":
    build(Path(sys.argv[1]))
