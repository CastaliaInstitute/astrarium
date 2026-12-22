"""Bake CC0 MakeHuman head and hand meshes for the field scene. Requires NumPy."""
from functools import lru_cache
from hashlib import sha256
from pathlib import Path
from urllib.request import urlopen
from io import StringIO
from struct import pack
import numpy as np

ROOT = "https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/"
OUT = Path(__file__).resolve().parents[1] / "parent-pwa/battles/people.bin"


@lru_cache(None)
def asset(path, checksum):
    raw = urlopen(ROOT + path, timeout=40).read()
    if sha256(raw).hexdigest() != checksum:
        raise ValueError(f"Review updated upstream asset {path}")
    return raw.decode()


def source():
    points, groups = [], {}
    for line in asset("3dobjs/base.obj", "8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c").splitlines():
        if line.startswith("v "):
            points.append(line.split()[1:])
        elif line.startswith("g "):
            faces = groups.setdefault(line.split()[1], [])
        elif line.startswith("f "):
            faces.append([int(s.split("/")[0])-1 for s in line.split()[1:]])
    return np.array(points, float), groups


def target(base, name, digest):
    offsets = np.zeros_like(base)
    data = np.loadtxt(StringIO(asset("targets/macrodetails/" + name + ".target", digest)))
    offsets[data[:, 0].astype(int)] = data[:, 1:]
    return base + offsets


def mesh(vertices, quads, mask, color):
    indices, remap = np.unique(quads[mask[quads].all(axis=1)], return_inverse=True)
    triangles = remap.reshape(-1, 4)[:, [0, 1, 2, 0, 2, 3]].flatten()
    assert len(indices) < 65536 and len(triangles) > 0
    # Signed tenths of a millimetre, then 8-bit linear RGB and 16-bit indices.
    xyz = np.rint(vertices[indices]*10000).astype("<i2")
    rgb = np.clip(color[indices]*255, 0, 255).astype("u1")
    return (pack("<II", len(indices), len(triangles)) + xyz.tobytes() +
            rgb.tobytes() + bytes(len(indices) % 2) + triangles.astype("<u2").tobytes())


# Local facial targets keep the eye joints in the same coordinate frame.
FEATURES = {
    "nose-hump-incr": "87f167e76cc908e8f28fed8623cf55e737f59499e8338cfe78f5d635382a5191",
    "nose-point-width-decr": "b9abb0a0fa7acf3208acee76ab9e329c89b4e7b6c83fcf8429ffd004aae1a4cc",
    "chin-width-incr": "deef506bfe1883d9d4c38667332c9970785226566efbae4724fd3d60c02efcf4",
    "chin-prominent-incr": "d2493ca5f69aabeb8557d77a56c49cfcf2062ff90c0cad03073d87990d11448b",
    "chin-height-decr": "acf83b5b7f2d6665f19d0d91205472878c23ab78b3f43d48420f75afe8e82818",
    "l-cheek-volume-incr": "edb0bf9389aa7fd00f9d735603729b687b3899e9a6df0934ca14aa4d44574e27",
    "r-cheek-volume-incr": "dfdde51eb34b3e2c70a4c0c9fe876339dd80ee6ec0fbb3f798e630af556f9695",
    "mouth-scale-horiz-incr": "ccfc39cca249883ebc46af6f2c96c4130df13a67ebce30a2550af17a48637770",
    "nose-flaring-incr": "697eccedc27b77abbbdc8de87af193e2a5818b9a535e7f0ec8016ce848892fad",
    "nose-scale-depth-incr": "6bb03c3065e048d6e9abbcfa58961bfbe1753a307be0d3de477cac6aeaf5f750",
}


def portrait(vertices, **weights):
    result = vertices.copy()
    for key, weight in weights.items():
        name = key.replace("_", "-")
        folder = "cheek" if "-cheek-" in name else name.split("-")[0]
        raw = asset(f"targets/{folder}/{name}.target", FEATURES[name])
        offsets = np.loadtxt(StringIO(raw))
        result[offsets[:, 0].astype(int)] += weight * offsets[:, 1:]
    return result


def bake():
    base, groups = source()
    quads = np.array(groups["body"])
    young = target(base, "caucasian-male-young", "70e228ba7164737dae664454394536fc5935fa48d333c1a97d77e2dc6eacc5f5")
    old = target(base, "caucasian-male-old", "b0d2b1d58cba0358af59833740e70229265f7da1c20a11240f4123b7192cfd6d")
    other = target(base, "african-male-young", "894abc1fbb3d28543a51fef16f89d5d4bdf9aa2e1534413339811a3d47818b7d")
    woman = target(base, "caucasian-female-young", "118379f6e8ba9266247fdb8788a20e1df40a239f97ced0b9905bcbcc74f6e820")
    mature = target(base, "caucasian-female-old", "6560982486c4b1a7a0b1d82b0ad3f09770c16b4f87c8f949537dc9cfc941a0b0")
    adult = target(base, "african-female-young", "92d61eeb3c164b421fd5a7c3537ee45e7e1a51de4d49bf312e19c3df2be1d8fc")
    data = bytearray()
    # Preserve the original six indices used by the town and farm scenes.
    angular = portrait(.69*young+.31*old, nose_hump_incr=.57, nose_point_width_decr=.39,
                       chin_prominent_incr=.38, nose_scale_depth_incr=.21)
    full = portrait(.82*young+.18*other, chin_height_decr=.44, chin_width_incr=.47,
                    l_cheek_volume_incr=.63, r_cheek_volume_incr=.59, nose_flaring_incr=.42)
    lean = portrait(.51*other+.49*old, mouth_scale_horiz_incr=.41, nose_scale_depth_incr=.49,
                    chin_prominent_incr=.31, chin_width_incr=.26)
    for v in (young, .35*young+.65*old, other, woman, .35*woman+.65*mature, adult,
              angular, full, lean):
        eye = v[np.unique(groups["joint-l-eye"])].mean(axis=0)
        coords = (v - [0, eye[1], eye[2]-.73]) * .103
        x, y, z = coords.T
        face = (y > -.161) & (abs(x) < .108)
        color = np.ones_like(v)
        # Soft local colour at the mouth, temples, eye sockets and brows.
        for cy, cx, ry, rx, tint in [
            (-.077, 0, .007, .025, [.19,.47,.38]),
            (-.032, .043, .017, .024, [0,.14,.11]),
            (0, .032, .013, .022, [.34,.39,.38]),
            (.014, .034, .0045, .019, [.85,.88,.91]),
        ]:
            amount = np.exp(-((abs(x)-cx)/rx)**2-((y-cy)/ry)**2)*(z>.048)
            color *= 1-amount[:, None]*tint
        data.extend(pack("<f", eye[0]*.103))
        data.extend(mesh(coords, quads, face, color))
    # Change from the source rest pose to a hand hanging from the sleeve.
    def joint(name):
        return young[np.unique(groups['joint-l-'+name])].mean(axis=0)
    origin = joint('hand')
    def unit(u):
        return u / np.linalg.norm(u)
    up = unit(origin-joint('finger-3-4'))
    lateral = unit(np.cross(up, joint('finger-1-4')-origin))
    forward = np.cross(lateral, up)
    coords = (young-origin) @ np.stack([lateral, up, forward], axis=1)*.095
    hand = (coords[:,1]<.024) & (np.linalg.norm(coords, axis=1)<.235)
    coords[:,0] -= np.maximum(-coords[:,1]-.09,0)**2 * 2.4
    data.extend(mesh(coords, quads, hand, np.ones_like(young)))
    OUT.write_bytes(data)


if __name__ == "__main__":
    bake()
