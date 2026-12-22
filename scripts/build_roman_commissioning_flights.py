#!/usr/bin/env python3
"""Build Carina and Hercules renderer inputs from downloaded Roman WFI products."""
import argparse
import gzip
import json
import shutil

import cv2
import numpy as np
import pyarrow.parquet as pq
from scipy.ndimage import distance_transform_edt, median_filter
from scipy.spatial import cKDTree

import build_roman_f213_flight as flight

ROOT = flight.ROOT
ARCHIVE = "https://stpubdata.s3.amazonaws.com/"
DATASETS = "https://roman-docs.stsci.edu/roman-news-hub/roman-commissioning-datasets/image-mosaics-datasets"
CARINA_RELEASE = "https://science.nasa.gov/asset/roman/carina-nebula-complex/"
M13_REFERENCE = "https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/messier-13/"


def build_carina(config, source):
    nx, ny, nz = config["grid"]
    field = config["fieldArcsec"]
    ra, dec = np.rad2deg(flight.output_sky_grid(*config["center"], field, nx*2, ny*2, field))
    samples = []
    products = []
    for band in ("f146", "f213"):
        numerator = np.zeros_like(ra)
        weight = np.zeros_like(ra)
        for path in sorted(source.glob(f"*y3[01]_{band}_coadd.asdf.prefix")):
            image, weights, _ = flight.sample_product(path.name, ra, dec, path=path)
            numerator += image * weights
            weight += weights
            products.append(f"{ARCHIVE}roman/public/1059/L3/{path.name.removesuffix('.prefix')}")
        samples.append((np.divide(numerator, weight, out=np.zeros_like(ra), where=weight > 0), weight > 0))
    valid = samples[0][1] & samples[1][1]
    if valid.mean() < .95:
        raise ValueError(f"Two-band Carina coverage is only {valid.mean():.1%}")
    pedestals = [np.percentile(image[valid], 20) for image, _ in samples]
    high = np.percentile(np.concatenate([
        image[valid]-pedestal for (image,_),pedestal in zip(samples,pedestals)
    ]),99.55)
    config["stretchMJySr"] = dict(pedestals=list(map(float,pedestals)), sharedSpan=float(high))
    config["jointCoverage"] = float(valid.mean())
    config["products"] = products
    x, y = np.meshgrid(np.linspace(-1, 1, nx*2), np.linspace(1, -1, ny*2))
    taper = np.clip((1-np.hypot(x,y))/.35, 0, 1)
    coverage = np.clip(distance_transform_edt(valid)/16, 0, 1)
    channels = []
    for (image,_), pedestal in zip(samples,pedestals):
        scaled = np.arcsinh(5*np.clip((image-pedestal)/high, 0, 1))/np.arcsinh(5)
        signal = median_filter(np.where(valid, scaled, 0), size=5)
        channels.append(cv2.resize(signal*coverage*taper**2*(3-2*taper), (nx,ny), interpolation=cv2.INTER_AREA))
    x, y = np.meshgrid(np.linspace(-1, 1, nx), np.linspace(1, -1, ny))
    z = np.linspace(-.5, .5, nz)[:, None, None]
    # Curved, open cavity wall with a soft skin. Roman constrains the two
    # projected intensities. The relief and depth distribution are illustrative.
    wall = .09*np.tanh(2*x) + .10*y - .08*np.cos(5*x+2*y)
    skin = np.exp(-.5*((z-wall)/.058)**2)
    haze = np.exp(-.5*((z-wall-.08)/.15)**2)
    profile = .78*skin/skin.sum(axis=0) + .22*haze/haze.sum(axis=0)
    density = np.clip(255*5*profile[...,None]*np.stack(channels,axis=-1),0,255).astype(np.uint8)
    return density, build_carina_points(config, source)


def catalog(source, band, center, program):
    chunks = []
    products = []
    for path in sorted(source.glob(f"*_{band}_cat.parquet")):
        columns = ["ra", "dec", "psf_flux", "psf_flux_err", "is_extended", "psf_flags"]
        table = pq.read_table(path, columns=columns)
        ra, dec, flux, error, extended, flags = [table[k].to_numpy() for k in columns]
        offset = np.hypot((ra-center[0])*np.cos(np.deg2rad(center[1])),dec-center[1])
        keep = (offset < .20) & np.isfinite(flux) & (error > 0) & (flux > 8*error) & (flags == 0) & (~extended.astype(bool))
        if keep.any():
            chunks.append(np.column_stack((ra[keep],dec[keep],flux[keep])))
            products.append(f"{ARCHIVE}roman/public/{program}/L4/{path.name}")
    return np.concatenate(chunks), products


def build_carina_points(config, source):
    gaia = np.genfromtxt(source/"gaia-cliffs.csv",delimiter=",",names=True,dtype=None,encoding="utf-8")
    xyz = flight.direction(gaia["ra"], gaia["dec"])
    matched = {}
    tolerance = 2*np.sin(np.deg2rad(.3/3600)/2)
    for band in ("f146","f213"):
        rows, products = catalog(source,band,config["center"],1059)
        config["products"].extend(products)
        separations, indices = cKDTree(xyz).query(
            flight.direction(rows[:,0],rows[:,1]),distance_upper_bound=tolerance
        )
        # Only use Roman detections with a nearby Gaia match and a vetted distance.
        for i in np.flatnonzero(np.isfinite(separations)):
            point = matched.setdefault(indices[i],{})
            point[band] = max(point.get(band,0), rows[i,2])
    log_fluxes = [np.log10(point["f213"]) for point in matched.values() if "f213" in point]
    low, high = np.percentile(log_fluxes,[5,99])
    stars = []
    for i, bands in matched.items():
        if "f213" not in bands:
            continue
        long = bands["f213"]
        short = bands.get("f146")
        stars.append(dict(ra=float(gaia[i]["ra"]),dec=float(gaia[i]["dec"]),
                          gaiaId=int(gaia[i]["source_id"]),
                          distanceLy=1000*flight.PC_TO_LY/float(gaia[i]["parallax"]),
                          brightness=float(np.clip((np.log10(long)-low)/(high-low),0,1)),
                          shortFraction=float(short/(short+long)) if short else None))
    config["detectedPoints"] = len(stars)
    return stars


def build_m13(config, source):
    center = config["center"]
    long, long_products = catalog(source, "f213", center, 1055)
    short, short_products = catalog(source, "f146", center, 1055)
    xyz = flight.direction(long[:,0], long[:,1])
    radius = 2*np.sin(np.deg2rad(.16/3600)/2)
    tree = cKDTree(xyz)
    # Retain the brightest measurement among angular duplicates from overlapping epochs.
    order = np.argsort(-long[:,2], kind="stable")
    remaining = np.ones(len(long), dtype=bool)
    selected = []
    neighbors = tree.query_ball_point(xyz[order], radius)
    for i, near in zip(order, neighbors):
        if remaining[i]:
            selected.append(i)
            remaining[near] = False
    long = long[selected]
    xyz = xyz[selected]
    distances, indices = cKDTree(flight.direction(short[:,0], short[:,1])).query(xyz, distance_upper_bound=radius)
    ratio = np.full(len(long), np.nan)
    matched = np.isfinite(distances)
    short_flux = short[indices[matched],2]
    ratio[matched] = short_flux/(short_flux+long[matched,2])
    log = np.log10(long[:,2])
    low, high = np.percentile(log,[5,99.9])
    brightness = .06 + .92*np.clip((log-low)/(high-low),0,1)
    projected = np.rad2deg(np.arccos(np.clip(xyz @ flight.direction(*center),-1,1)))
    rng = np.random.default_rng(1055)
    # Illustrative spherical cluster. Broaden the depth distribution at
    # larger projected radii without implying measured individual distances.
    scale = np.hypot(6,config["nominalDistanceLy"]*np.deg2rad(projected))*.55
    depth = np.clip(rng.standard_t(4,len(long))*scale,-90,90)
    stars = [
        dict(ra=round(ra,7),dec=round(dec,7),distanceLy=round(config["nominalDistanceLy"]+d,3),
             brightness=round(b,4),shortFraction=round(r,4) if np.isfinite(r) else None)
        for (ra,dec,_),d,b,r in zip(long,depth,brightness,ratio)
    ]
    config.update(products=long_products+short_products, detectedPoints=len(stars),
                  twoBandMatches=int(matched.sum()))
    return np.zeros((1,1,1,2), dtype=np.uint8), stars


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("target", choices=("carina","m13"))
    target = parser.parse_args().target
    is_carina = target == "carina"
    art_id = "Car" if is_carina else "Her"
    arts = json.loads((ROOT/"player/app/src/main/assets/sky/art.json").read_text())
    config = dict(
        displayName="Carina · Cosmic Cliffs" if is_carina else "Hercules Globular Cluster",
        subtitle="Roman infrared · depth modeled" if is_carina else "Roman stars · depths modeled",
        center=[159.2126,-58.6200] if is_carina else [250.4235,36.4613],
        skyAim=[147,-59] if is_carina else [252,34],
        earthZenith=[213,-22] if is_carina else [321,7],
        art=next(row for row in arts if row["id"] == art_id),
        nominalDistanceLy=7600 if is_carina else 25000,
        fieldArcsec=360 if is_carina else 1440,
        depthWidthRatio=.65 if is_carina else 1,
        grid=[192,192,88] if is_carina else [1,1,1],
        palette=[[.06,.61,1],[1,.36,.10]], bands=["F146","F213"],
        stellarOnly=not is_carina, romanCluster=not is_carina, openCloud=is_carina, stars=[],
        references=[DATASETS,CARINA_RELEASE if is_carina else M13_REFERENCE],
    )
    config["nominalDistancePc"] = config["nominalDistanceLy"]/flight.PC_TO_LY
    source = ROOT/f"data/roman-{target}"
    density, roman_points = (build_carina if is_carina else build_m13)(config, source)
    out = ROOT/f"artifacts/flythroughs/{target}"
    out.mkdir(parents=True,exist_ok=True)
    (out/"density.gz").write_bytes(gzip.compress(density.tobytes(),mtime=0))
    shutil.copyfile(ROOT/"artifacts/flythroughs/eagle/wide-gaia.bin",out/"wide-gaia.bin")
    gaia = []
    represented_ids = {p.get("gaiaId") for p in roman_points}
    catalogs = [(source/"gaia-field.csv", False)]
    if not is_carina:
        catalogs.append((source/"gaia-approach.csv", True))
    for catalog_path, approach in catalogs:
        if not catalog_path.exists():
            continue
        table = np.genfromtxt(catalog_path, delimiter=",", names=True, dtype=None, encoding="utf-8")
        for row in np.atleast_1d(table):
            source_id = row["source_id"]
            if source_id in represented_ids:
                continue
            represented_ids.add(source_id)
            distance = 1000/row["parallax"]*flight.PC_TO_LY
            star = dict(positionLy=(flight.direction(row["ra"],row["dec"])*distance).tolist(),
                        gMag=float(row["phot_g_mean_mag"]))
            if approach:
                star["approachField"] = True
            gaia.append(star)
    config["gaiaFieldPoints"] = len(gaia)
    if not is_carina:
        config["gaiaApproachPoints"] = sum(star.get("approachField", False) for star in gaia)
        if config["gaiaApproachPoints"]:
            config["gaiaApproachSelection"] = (
                "Gaia DR3, within 32 degrees of M13. 10.01 < G < 16.2, "
                "0.04 <= parallax < 0.42 mas, parallax S/N >= 5, RUWE < 1.4. "
                "Distance estimate is inverse parallax. Gaia IDs already in the local field are removed."
            )
    (out/"stars.json").write_text(json.dumps(dict(anchors=[],gaiaOnly=gaia,skyOnly=[],
                                                 matchedGaiaMagnitudes=[],romanPoints=roman_points),
                                            separators=(",",":")))
    (out/"flight.json").write_text(json.dumps(config,separators=(",",":")))
    print(target, len(roman_points), len(gaia), config.get("jointCoverage"),len(config["products"]))


if __name__ == "__main__":
    main()
