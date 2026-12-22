#!/usr/bin/env python3
"""Build the calibrated Pillars volume and catalog-only Pleiades flight inputs."""
import csv
import gzip
import json
import struct
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import distance_transform_edt, map_coordinates, median_filter
from scipy.spatial import cKDTree

import build_m16_jwst_composite as jwst
from build_observation_volumes import GRID, profiles
from build_roman_orion_3d import PC_TO_LY, direction

ROOT = Path(__file__).resolve().parents[1]
OBS = ROOT / "parent-pwa/observations"
ARTIFACT = ROOT / "artifacts/flythroughs"
ART = {item["id"]: item for item in json.loads(
    (ROOT / "player/app/src/main/assets/sky/art.json").read_text()
)}


def gaia_star(source, center_distance=None, member=False):
    if not source["phot_g_mean_mag"]:
        return None
    ra, dec = float(source["ra"]), float(source["dec"])
    ra += float(source.get("pmra") or 0)*10.77/(3.6e6*np.cos(np.deg2rad(dec)))
    dec += float(source.get("pmdec") or 0)*10.77/3.6e6
    magnitude = float(source["phot_g_mean_mag"])
    parallax = float(source["parallax"] or 0)
    error = float(source["parallax_error"] or 0)
    good_fit = not source.get("ruwe") or float(source["ruwe"]) < 1.4
    reliable = good_fit and error > 0 and parallax >= (10 if member else 5)*error
    if not reliable and (center_distance is None or magnitude > 7.5):
        return None
    distance = 1000*PC_TO_LY/parallax if reliable else center_distance
    return {
        "gaia": source["source_id"], "gMag": magnitude, "member": member,
        "bpRp": float(source["bp_rp"]) if source.get("bp_rp") else None,
        "distanceMode": "inverse Gaia parallax" if reliable else "adopted cluster distance",
        "distanceErrorLy": distance*error/parallax if reliable else None,
        "positionLy": (direction(ra, dec)*distance).round(6).tolist(),
    }


def source_rows(path):
    with path.open() as stream:
        return list(csv.DictReader(stream))


def save(slug, config, stars, density):
    target = ARTIFACT / slug
    target.mkdir(parents=True, exist_ok=True)
    by_id = {}
    for star in stars:
        if star is not None:
            by_id.setdefault(star["gaia"],star)
    unique = list(by_id.values())
    payload = config | {"grid": list(density.shape[:3][::-1]), "stars": []}
    (target / "density.gz").write_bytes(gzip.compress(density.tobytes(), mtime=0))
    (target / "stars.json").write_text(json.dumps({
        "anchors": [], "matchedGaiaMagnitudes": [], "skyOnly": [], "gaiaOnly": unique,
    }, separators=(",", ":")) + "\n")
    (target / "flight.json").write_text(json.dumps(payload, separators=(",", ":")) + "\n")
    orion = ROOT/"artifacts/roman-orion"
    wide = np.fromfile(orion/"orion-wide-gaia.bin",dtype="<f4").reshape(-1,4)
    orion_context = json.loads((orion/"orion-sky-sources.json").read_text())["wideGaia"]["orionContextCount"]
    wide = wide[:len(wide)-orion_context]
    distances = np.linalg.norm(wide[:,:3],axis=1)
    local = np.array([star["positionLy"] for star in unique])
    local /= np.linalg.norm(local,axis=1,keepdims=True)
    wide_direction = wide[:,:3]/distances[:,None]
    near = wide_direction@direction(*config["center"]) > np.cos(np.deg2rad(10))
    separation, _ = cKDTree(local).query(wide_direction[near])
    keep = np.ones(len(wide),dtype=bool)
    keep[near] = separation > 2*np.sin(np.deg2rad(2/3600)/2)
    wide[keep].tofile(target/"wide-gaia.bin")
    print(slug, len(unique), "Gaia stars,", sum(star["member"] for star in unique), "published members")


def eagle():
    jwst.OUTPUT_SIZE = GRID[0]*2
    ra, dec = jwst.output_grid()
    metadata = json.loads((OBS / "m16-jwst/metadata.json").read_text())["filters"]
    bands = ("F200W", "F444W")
    samples, masks = [], []
    for band in bands:
        record = metadata[band]
        sci, valid = jwst.project(np.load(jwst.CACHE/f"{band.lower()}-sci.npy", mmap_mode="r"),
                                  record["wcs"], record["source_cutout_xyxy"], ra, dec)
        wht, support = jwst.project(np.load(jwst.CACHE/f"{band.lower()}-wht.npy", mmap_mode="r"),
                                    record["wcs"], record["source_cutout_xyxy"], ra, dec)
        samples.append(sci)
        masks.append(valid & support & (wht > 0))
    valid = masks[0] & masks[1]
    u = (np.arange(GRID[0]*2)+.5)/GRID[0]-1
    radius = np.hypot(u[:, None],u)
    edge = np.clip((1-radius)/.47,0,1)
    coverage = np.minimum(distance_transform_edt(np.pad(valid,1))[1:-1,1:-1]/18,1)
    for index,sample in enumerate(samples):
        sample[~valid] = np.nan
        band_image, _ = jwst.display_stretch(sample, valid)
        signal = median_filter(np.nan_to_num(band_image),size=3)*coverage*edge**2*(3-2*edge)
        signal = signal.reshape(GRID[1],2,GRID[0],2).mean(axis=(1,3))
        samples[index] = signal
    density = np.clip(255*1.8*profiles("m16")[...,None]*np.stack(samples,axis=-1)[None],0,255).astype(np.uint8)
    field_rows = source_rows(ROOT / "data/m16-jwst/gaia-context.csv")
    local = json.loads((OBS/"m16-jwst/gaia-dr3-wide-stars.json").read_text())["stars"]
    local_rows = [{"source_id": r["source_id"], "ra": r["ra_deg"], "dec": r["dec_deg"],
                   "parallax": r["parallax_mas"], "parallax_error": r["parallax_error_mas"],
                   "phot_g_mean_mag": r["g_mag"], "bp_rp": r["bp_rp"]}
                  for r in local if r["g_mag"] is not None and r["parallax_error_mas"] > 0
                  and r["parallax_mas"] >= 10*r["parallax_error_mas"]]
    save("eagle", {
        "displayName": "Pillars of Creation",
        "subtitle": "Webb infrared · depth modeled",
        "center": [jwst.CENTER_RA,jwst.CENTER_DEC],
        "skyAim": [274,-7], "earthZenith": [340,20], "art": ART["Sct"],
        "nominalDistanceLy": 6500, "nominalDistancePc": 6500/PC_TO_LY,
        "fieldArcsec": 200, "depthWidthRatio": .8,
        "palette": [[.12,.70,1],[1,.40,.12]],
        "bands": bands,
        "geometry": "NASA/STScI Pillars visualization mesh guides the modeled front and depth. Calibrated Webb NIRCam SCI/WHT data supply projected brightness.",
        "references": ["https://science.nasa.gov/asset/webb/pillars-of-creation-nircam-image/",
                       "https://science.nasa.gov/asset/hubble/pillars-of-creation-3d-model/"],
    }, [gaia_star(row) for row in local_rows+field_rows], density)
    mesh = gzip.decompress((OBS/"m16-jwst/pillars-stsci-mesh.bin.gz").read_bytes())
    if mesh[:8] != b"ASTL3D1\0":
        raise ValueError("Unknown Pillars mesh format")
    count, index_count = struct.unpack_from("<II",mesh,8)
    verts = np.frombuffer(mesh,dtype="<f4",count=count*3,offset=40).reshape(-1,3)
    indices = np.frombuffer(mesh,dtype="<u4",count=index_count,offset=40+count*12)
    bounds = verts.min(axis=0), verts.max(axis=0)
    local = (verts-(bounds[0]+bounds[1])/2)/np.ptp(verts[:,[0,2]],axis=0).max()
    world = np.column_stack((-local[:,0],local[:,2],-.8*local[:,1])).astype("<f4")
    pixels = [(0.5-local[:,2])*GRID[1]-.5,(0.5+local[:,0])*GRID[0]-.5]
    values = np.stack([map_coordinates(layer,pixels,order=1,mode="nearest") for layer in samples],axis=1)
    palette = np.array([[.12,.70,1],[1,.40,.12]])
    colors = np.clip(.055+1.6*(values @ palette),0,1)
    data = struct.pack("<II",count,index_count)+world.tobytes()+indices.tobytes()+colors.astype("<f4").tobytes()
    (ARTIFACT/"eagle/pillars.gz").write_bytes(gzip.compress(data,mtime=0))


def pleiades():
    data = ROOT / "data/pleiades"
    rows = source_rows(data / "gaia-members.csv")
    valid = [1000/float(r["parallax"]) for r in rows if r["parallax"] and r["parallax_error"]
             and float(r["parallax"]) >= 10*float(r["parallax_error"])]
    center_distance = float(np.median(valid))*PC_TO_LY
    members = [gaia_star(r, center_distance, True) for r in rows]
    observed = {r["source_id"] for r in rows}
    with (data/"chulkov-members.tsv").open() as file:
        catalog = csv.DictReader((line for line in file if line.strip() and not line.startswith("#")),delimiter="\t")
        for r in catalog:
            if r["Member"].strip() != "1" or r["GaiaDR3"].strip() in observed or not r["Gmag"].strip():
                continue
            if float(r["Gmag"]) < 7.5 and r["_RA"].strip() and r["_DE"].strip():
                members.append(gaia_star({"source_id": r["GaiaDR3"].strip(),
                                          "ra": r["_RA"], "dec": r["_DE"],
                                          "phot_g_mean_mag": r["Gmag"],
                                          "parallax": "", "parallax_error": ""},
                                         center_distance, True))
    field = [gaia_star(row) for row in source_rows(data/"gaia-field.csv")]
    save("pleiades", {
        "displayName": "Pleiades",
        "subtitle": "Gaia DR3 · members highlighted",
        "center": [56.75,24.12], "skyAim": [61,28], "earthZenith": [145,25],
        "art": ART["Tau"] | {"pts": ART["Tau"]["pts"]+[[57.71840155,23.96158078,382,192]]},
        "stellarOnly": True,
        "nominalDistanceLy": center_distance, "nominalDistancePc": center_distance/PC_TO_LY,
        "fieldArcsec": 4.5*3600, "depthWidthRatio": 1,
        "references": ["https://arxiv.org/abs/2408.05423","https://gea.esac.esa.int/archive/"],
    }, members+field, np.zeros((1,1,1,2),dtype=np.uint8))


if __name__ == "__main__":
    targets = {"eagle": eagle, "pleiades": pleiades}
    for key in sys.argv[1:] or targets:
        targets[key]()
