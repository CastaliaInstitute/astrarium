#!/usr/bin/env python3
"""Generate a standalone flythrough from the local JPL asteroid catalog.

Install Skyfield in the build environment for UTC/TDB and TEME frame conversion.
"""

import argparse
import base64
from collections import Counter
from datetime import datetime, timezone
import gzip
import hashlib
import json
import math
from pathlib import Path
import sqlite3
import struct
from urllib.parse import urlencode
from urllib.request import urlopen


HORIZONS = "https://ssd.jpl.nasa.gov/api/horizons.api"
GP_SOURCE = "https://aboveus.space"
SGP4_DISTRIBUTION = "https://cdn.jsdelivr.net/npm/satellite.js@6.0.2"
GRAVITATIONAL_CONSTANT = 6.67430e-11  # m³ kg⁻¹ s⁻²
AU_KM = 149_597_870.7
ROOT = Path(__file__).resolve().parents[1]
OBLIQUITY = math.radians(84381.448 / 3600)
# Volume-equivalent radii in km. Source: JPL SSD planetary physical parameters.
PLANETS = (
    (199, "mercury", 2439.4, 0.14, (0.65, 0.58, 0.52)),
    (299, "venus", 6051.8, 0.69, (1.0, 0.87, 0.66)),
    (399, "earth", 6371.0, 0.37, (0.54, 0.71, 1.0)),
    (499, "mars", 3389.5, 0.17, (0.94, 0.54, 0.37)),
    (599, "jupiter", 69911.0, 0.54, (0.98, 0.85, 0.68)),
    (699, "saturn", 58232.0, 0.50, (0.96, 0.87, 0.69)),
    (799, "uranus", 25362.0, 0.49, (0.66, 0.89, 0.89)),
    (899, "neptune", 24622.0, 0.44, (0.49, 0.67, 0.95)),
)
SPACE_STATIONS = ((-125544, "iss", 0.109), (-148274, "tiangong", 0.0556))
STATION_STEP_SECONDS = 10
STATION_SAMPLES = 241
GP_FIELDS = (
    "MEAN_MOTION", "ECCENTRICITY", "INCLINATION", "RA_OF_ASC_NODE", "ARG_OF_PERICENTER",
    "MEAN_ANOMALY", "BSTAR", "MEAN_MOTION_DOT", "MEAN_MOTION_DDOT",
)
GP_TYPES = ("payload", "rocket-body", "debris", "unknown")


def satellite_snapshot(path):
    from skyfield.api import load
    from skyfield.api import wgs84
    from skyfield.framelib import ecliptic_J2000_frame
    from skyfield.sgp4lib import TEME

    if path.is_file():
        payload = path.read_bytes()
    else:
        with urlopen(f"{GP_SOURCE}/api/v1/catalog/manifest.json", timeout=30) as response:
            manifest = json.load(response)
        entry = next(item for item in manifest["files"] if item["name"] == "spacetrack.json.gz")
        if not entry["url"].startswith("/api/v1/catalog/snapshots/"):
            raise ValueError("Unexpected Space-Track snapshot URL")
        with urlopen(f"{GP_SOURCE}{entry['url']}", timeout=120) as response:
            payload = response.read()
        if hashlib.sha256(payload).hexdigest() != entry["sha256"]:
            raise ValueError("Space-Track catalog checksum mismatch")
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(payload)

    document = json.loads(gzip.decompress(payload))
    source = document["sources"]["spaceTrack"]
    utc = datetime.fromisoformat(source["fetchedAt"]).astimezone(timezone.utc)
    time = load.timescale().from_datetime(utc)
    from numpy import arange, einsum

    rotation_start = -2
    rotation_times = time + arange(rotation_start, 46)
    rotations = einsum("ij,kjn->nik", ecliptic_J2000_frame.rotation_at(time),
                       TEME.rotation_at(rotation_times))
    counts = Counter()
    elements = bytearray()
    modeled_stations = {-identifier - 100000 for identifier, _, _ in SPACE_STATIONS}
    station_slots = {}
    seen = set()
    for item in document["objects"]:
        omm = item["omm"]
        identifier = int(item["noradId"])
        if identifier in seen:
            raise ValueError(f"Duplicate NORAD catalog number {identifier}")
        seen.add(identifier)
        epoch = datetime.fromisoformat(omm["EPOCH"])
        if epoch.tzinfo is None:
            epoch = epoch.replace(tzinfo=timezone.utc)
        values = tuple(float(omm[field]) for field in GP_FIELDS)
        if not all(map(math.isfinite, values)) or values[0] <= 0 or not 0 <= values[1] < 1:
            raise ValueError(f"Invalid public orbital elements for NORAD {identifier}")
        kind = item["objectType"]
        counts[kind] += 1
        if identifier in modeled_stations:
            station_slots[identifier] = len(elements) // 96
        elements.extend(struct.pack("<12d", identifier, epoch.timestamp() * 1000, *values, GP_TYPES.index(kind)))
    if len(seen) != source["objectCount"]:
        raise ValueError("Space-Track catalog count does not match the source manifest")

    metadata = {
        "count": len(seen), "workerCount": len(elements) // 96, "counts": dict(counts),
        "source": "USSPACECOM / Space-Track.org via Above Us",
        "sourceUrl": f"{GP_SOURCE}/en/api/", "version": document["version"],
        "epochUtc": utc.isoformat(), "epochMillis": utc.timestamp() * 1000,
        "rotationStart": rotation_start, "temeToEcliptic": rotations.reshape(-1, 9).tolist(),
        "stationSlots": station_slots,
        "starbaseDirection": wgs84.latlon(25.9962, -97.1544).at(time)
            .frame_xyz(ecliptic_J2000_frame).au.tolist(),
    }
    return float(time.tdb), metadata, elements


def sgp4_library():
    files = (
        ("LICENSE.md", "1432ff8b94b91db9f242d908e09f2ecb1a0804a03f76ba844cf052c7bb614d9e"),
        ("dist/satellite.min.js", "14488fc910920924e6616f07f950ba307586e08fbb837407d8fe04c939b2059f"),
    )
    contents = []
    for name, expected in files:
        with urlopen(f"{SGP4_DISTRIBUTION}/{name}", timeout=30) as response:
            payload = response.read()
        if hashlib.sha256(payload).hexdigest() != expected:
            raise ValueError(f"Unexpected satellite.js distribution file: {name}")
        contents.append(payload.decode("utf-8"))
    license_text, library = contents
    return f"/* satellite.js 6.0.2\n{license_text}\n*/\n{library}\n"


def horizons_rows(command, center, ephemeris_type, **options):
    params = {
        "format": "json", "COMMAND": command, "CENTER": center,
        "EPHEM_TYPE": ephemeris_type, "REF_PLANE": "ECLIPTIC", "OUT_UNITS": "AU-D",
        "CSV_FORMAT": "YES", **options,
    }
    with urlopen(f"{HORIZONS}?{urlencode(params)}", timeout=60) as response:
        result = json.load(response)
    if "error" in result:
        raise ValueError(result["error"])
    data = result["result"]
    if "$$SOE" not in data:
        raise ValueError(f"Horizons returned no {ephemeris_type.lower()} for {command}: {data[-400:]}")
    return [line.split(",") for line in data.split("$$SOE")[1].split("$$EOE")[0].strip().splitlines()]


def planet_orbit(command, epoch, center="500@10"):
    row, = horizons_rows(command, center, "ELEMENTS", TLIST=epoch)
    if float(row[0]) != epoch:
        raise ValueError("Horizons returned a different epoch")
    e, _, inclination, node, perihelion, _, motion, anomaly, _, a = map(float, row[2:12])
    coefficients = orbit_coefficients(a, e, inclination, node, perihelion, anomaly)
    return *coefficients[:2], math.radians(motion), *coefficients[3:]


def station_tracks(epoch):
    epochs = [epoch + index * STATION_STEP_SECONDS / 86400 for index in range(STATION_SAMPLES)]
    tracks = []
    for command, name, span_km in SPACE_STATIONS:
        rows = horizons_rows(
            command, "500@399", "VECTORS", VEC_TABLE=2,
            START_TIME=f"'JD{epoch:.12f}'", STOP_TIME=f"'JD{epochs[-1]:.12f}'",
            STEP_SIZE=STATION_SAMPLES - 1,
        )
        if len(rows) != len(epochs) or any(abs(float(row[0]) - time) > 1e-8 for row, time in zip(rows, epochs)):
            raise ValueError(f"Horizons returned an incomplete {name} trajectory")
        samples = [[float(value) for value in row[2:8]] for row in rows]
        tracks.append({"name": name, "norad": -command - 100000, "span": span_km / AU_KM, "samples": samples})
    return tracks


def star_field(scene_epoch):
    catalog = json.loads((ROOT / "parent-pwa/stars.json").read_text())["stars"]
    stars = bytearray()
    motions = bytearray()

    def ecliptic(x, y, z):
        return (x, y * math.cos(OBLIQUITY) + z * math.sin(OBLIQUITY),
                z * math.cos(OBLIQUITY) - y * math.sin(OBLIQUITY))

    scene_year = 2000 + (scene_epoch - 2451545.0) / 365.25
    milliarcsecond = math.radians(1 / 3_600_000)
    for ra, dec, magnitude, color_index, *astrometry in catalog:
        if magnitude < -2 or magnitude > 7:
            continue
        ra, dec = math.radians(ra * 15), math.radians(dec)
        x, y, z = math.cos(dec) * math.cos(ra), math.cos(dec) * math.sin(ra), math.sin(dec)
        direction = ecliptic(x, y, z)
        drift = (0.0, 0.0, 0.0)
        inverse_distance = 0.0
        if len(astrometry) >= 4:
            pmra, pmdec, distance_pc, epoch = astrometry[:4]
            if distance_pc and distance_pc > 0:
                inverse_distance = 1 / (distance_pc * 206264.806247)
            if epoch is not None:
                east = (pmra or 0) * milliarcsecond
                north = (pmdec or 0) * milliarcsecond
                drift = ecliptic(-east * math.sin(ra) - north * math.sin(dec) * math.cos(ra),
                                 east * math.cos(ra) - north * math.sin(dec) * math.sin(ra),
                                 north * math.cos(dec))
                direction = tuple(value + rate * (scene_year - epoch) for value, rate in zip(direction, drift))
        bv = color_index or 0.6
        warm = max(0, min(1, (bv - 0.4) / 1.5))
        cool = max(0, min(1, (0.4 - bv) / 0.8))
        color = (1 - 0.28 * cool, 1 - 0.22 * warm - 0.12 * cool, 1 - 0.47 * warm)
        brightness = min(1, 0.78 * 10 ** (-0.18 * (magnitude - 2)))
        stars.extend(struct.pack("<7f", *direction, brightness, *color))
        motions.extend(struct.pack("<4f", *drift, inverse_distance))
    return stars, motions


def sky_guide():
    names = json.loads((ROOT / "parent-pwa/named-stars.json").read_text())["stars"]
    figures = json.loads((ROOT / "player/app/src/main/assets/sky/constellations3d.json").read_text())["figs"]
    return json.dumps({"stars": names, "figures": figures}, separators=(",", ":")).replace("<", "\\u003c")


def physical_properties(diameter, magnitude, albedo, gm, density):
    size_source = "JPL effective diameter"
    if not diameter or diameter <= 0:
        diameter = None
        if magnitude is not None and magnitude < 99:
            reflectivity = albedo if albedo and albedo > 0 else 0.14
            diameter = 1329 * 10 ** (-magnitude / 5) / math.sqrt(reflectivity)
            size_source = (
                "brightness + JPL albedo" if reflectivity == albedo
                else "brightness + assumed albedo 0.14"
            )
    volume = math.pi * diameter ** 3 / 6 if diameter else None
    if gm and gm > 0:
        mass = gm * 1e9 / GRAVITATIONAL_CONSTANT
        mass_source = "JPL GM ÷ G"
    elif volume is not None and density and density > 0:
        mass = volume * density * 1e12
        mass_source = "volume × JPL bulk density"
    elif volume is not None:
        mass = volume * 2e12
        mass_source = "volume × assumed density 2 g/cm³"
    else:
        mass = None
        mass_source = ""
    volume_source = f"sphere from {size_source}" if volume is not None else ""
    return volume, mass, volume_source, mass_source


def orbit_coefficients(a, e, inclination, node, perihelion, anomaly):
    inclination, node, perihelion, anomaly = map(
        math.radians, (inclination, node, perihelion, anomaly)
    )
    def basis(u, v):
        return (
            math.cos(node) * u - math.sin(node) * math.cos(inclination) * v,
            math.sin(node) * u + math.cos(node) * math.cos(inclination) * v,
            math.sin(inclination) * v,
        )

    major = basis(a * math.cos(perihelion), a * math.sin(perihelion))
    minor_length = a * math.sqrt(1 - e * e)
    minor = basis(-minor_length * math.sin(perihelion), minor_length * math.cos(perihelion))
    # Heliocentric two-body mean motion in radians per TDB day.
    motion = 0.01720209895 / a ** 1.5
    return e, anomaly, motion, *major, *minor


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", type=Path, default=Path("data/asteroids.sqlite"))
    parser.add_argument("--satellite-catalog", type=Path, default=Path("data/artificial-satellites.json.gz"),
                        help="Cached Space-Track GP snapshot. Download the public snapshot if missing.")
    parser.add_argument("--output", type=Path, default=Path("docs/_static/astrarium-simulator.html"))
    args = parser.parse_args()
    scene_epoch, satellite_metadata, satellite_elements = satellite_snapshot(args.satellite_catalog)
    with sqlite3.connect(args.catalog.resolve().as_uri() + "?mode=ro", uri=True) as database:
        epoch, equinox = database.execute("""
            SELECT epoch, equinox FROM asteroids WHERE epoch IS NOT NULL AND equinox IS NOT NULL
            GROUP BY epoch, equinox ORDER BY count(*) DESC, epoch DESC, equinox LIMIT 1
        """).fetchone()
        columns = {row[1].lower() for row in database.execute("PRAGMA table_info(asteroids)")}
        physical_columns = ", ".join(
            name if name.lower() in columns else "NULL" for name in ("albedo", "GM", "density")
        )
        rows = database.execute(f"""
            SELECT pdes, name, diameter, H, {physical_columns}, a, e, i, om, w, ma FROM asteroids
            WHERE epoch = ? AND equinox = ? AND a > 0 AND e >= 0 AND e < 1
              AND i IS NOT NULL AND om IS NOT NULL AND w IS NOT NULL AND ma IS NOT NULL
            ORDER BY spkid
        """, (epoch, equinox)).fetchall()

    bodies = bytearray()
    encounters = {}
    properties = []
    methods = []
    for index, (designation, name, diameter, magnitude, albedo, gm, density, *orbit) in enumerate(rows):
        volume, mass, *sources = physical_properties(diameter, magnitude, albedo, gm, density)
        radius = math.cbrt(volume * 3 / (4 * math.pi)) / AU_KM if volume else 0
        eccentricity, anomaly, motion, *basis = orbit_coefficients(*orbit)
        anomaly = (anomaly + motion * (scene_epoch - epoch)) % math.tau
        bodies.extend(struct.pack("<10d", radius, eccentricity, anomaly, motion, *basis))
        if name in {"Vesta", "Pallas", "Hygiea"} and radius:
            encounters[name] = index
        for source in sources:
            if source not in methods:
                methods.append(source)
        properties.append([
            designation, name,
            float(f"{volume:.4g}") if volume is not None else None,
            float(f"{mass:.4g}") if mass is not None else None,
            *(methods.index(source) for source in sources),
        ])
    if not rows:
        parser.error("No elliptical orbits available at the catalog epoch")
    if equinox != "J2000":
        parser.error(f"The solar system view requires J2000 elements, got {equinox}")

    planets = []
    textures = {}
    for index, (command, name, radius, albedo, color) in enumerate(PLANETS, start=len(rows)):
        bodies.extend(struct.pack("<10d", radius / AU_KM, *planet_orbit(command, scene_epoch)))
        planets.append({"index": index, "name": name, "albedo": albedo, "color": color})
        # Earth imagery: NASA/GSFC Scientific Visualization Studio, Blue Marble Next Generation.
        image_name = "earth-blue-marble.jpg" if name == "earth" else f"{name}.jpg"
        image = ROOT / "parent-pwa/sky/planets" / image_name
        textures[name] = "data:image/jpeg;base64," + base64.b64encode(image.read_bytes()).decode("ascii")
    planets.append({"index": len(rows) + len(planets), "name": "moon", "albedo": 0.12, "color": (0.68, 0.67, 0.64)})
    bodies.extend(struct.pack("<10d", 1737.4 / AU_KM, *planet_orbit(301, scene_epoch, "500@399")))
    moon_image = ROOT / "player/app/src/main/assets/sky/planets/moon.png"
    textures["moon"] = "data:image/png;base64," + base64.b64encode(moon_image.read_bytes()).decode("ascii")
    planets.append({"index": len(rows) + len(planets), "name": "sun", "albedo": 0, "color": (1, 0.85, 0.55)})
    bodies.extend(struct.pack("<10d", 695700 / AU_KM, *([0] * 9)))
    metadata = {
        "count": len(rows), "epoch": scene_epoch, "asteroidEpoch": epoch, "equinox": equinox,
        "planets": planets, "methods": methods,
        "encounters": [encounters[name] for name in ("Vesta", "Pallas", "Hygiea") if name in encounters],
        "encounterNames": {index: name for name, index in encounters.items()},
        "tourLanding": encounters.get("Vesta"),
        "stationStepDays": STATION_STEP_SECONDS / 86400, "stations": station_tracks(scene_epoch),
        "satellites": satellite_metadata,
    }
    stars, star_motions = star_field(scene_epoch)
    # USGS National Map NAIP, lon/lat bounds -97.1824,25.9710,-97.1264,26.0214.
    launch_terrain = (ROOT / "parent-pwa/sky/launch/starbase-naip.jpg").read_bytes()
    page = HTML.replace("__SKY_GUIDE__", sky_guide()).replace(
        "__LAUNCH_TERRAIN__", base64.b64encode(launch_terrain).decode("ascii")).replace(
        "__METADATA__", json.dumps(metadata)).replace(
        "__BODIES__", base64.b64encode(bodies).decode("ascii")
    ).replace(
        "__PROPERTIES__", json.dumps(properties, separators=(",", ":")).replace("<", "\\u003c")
    ).replace(
        "__STARS__", base64.b64encode(stars).decode("ascii")
    ).replace(
        "__STAR_MOTIONS__", base64.b64encode(star_motions).decode("ascii")
    ).replace(
        "__PLANET_TEXTURES__", json.dumps(textures, separators=(",", ":"))
    ).replace(
        "__GP_ELEMENTS__", base64.b64encode(satellite_elements).decode("ascii")
    ).replace(
        "__SGP4_LIBRARY__", json.dumps(sgp4_library()).replace("<", "\\u003c")
    )
    for token, module in (
        ("__THREE_CORE__", ROOT / "parent-pwa/vendor/three.core.js"),
        ("__THREE_MODULE__", ROOT / "parent-pwa/vendor/three.module.js"),
        ("__BRIDGE_MODULE__", ROOT / "scripts/astrarium_bridge.js"),
    ):
        page = page.replace(token, base64.b64encode(module.read_bytes()).decode("ascii"))
    science_missions = ROOT / "scripts/astrarium_science_missions.js"
    page = page.replace("__SCIENCE_MISSIONS__", science_missions.read_text(encoding="utf-8"))
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(page, encoding="utf-8")
    print(f"Wrote {len(rows):,} asteroids and {satellite_metadata['count']:,} satellites "
          f"at JD {scene_epoch:.9f} TDB to {args.output}")


HTML = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Astrarium Simulator</title>
<script>
  const requestedScene = new URLSearchParams(location.search);
  const deepSky = requestedScene.has("target") || requestedScene.get("scene") === "deep-sky";
  if (!deepSky && requestedScene.get("view") === "moon" && !requestedScene.has("orbit") &&
      location.pathname.startsWith("/nebulae/flight/")) {
    location.replace("/lunar/");
  }
  if (deepSky) {
    if (!requestedScene.has("target")) requestedScene.set("target", "orion");
    location.replace(new URL(`deep-sky.html?${requestedScene}${location.hash}`, location.href));
  }
</script>
<style>
  body { margin: 0; background: #070b16; height: 100vh; height: 100dvh;
    display: grid; grid-template: minmax(0, 1fr) auto / minmax(0, 1fr); overflow: hidden; }
  canvas { position: fixed; inset: 0; width: 100%; height: 100%; touch-action: none; }
  #flight { position: relative; grid-row: 1; display: block; min-height: 0; }
  #sky-tooltip { position: fixed; z-index: 2; pointer-events: none; max-width: calc(100vw - 16px);
    box-sizing: border-box; padding: 5px 8px; border: 1px solid #58748a; border-radius: 4px;
    color: #e8f4ff; background: #081522f5; font: 12px/1.3 system-ui, sans-serif; }
  #bridge-mesh { pointer-events: none; }
  #orion-renderer { position: fixed; inset: 0 auto auto 0; width: 2px; height: 2px;
    opacity: 0; pointer-events: none; border: 0; }
  #flight.bridge-view { opacity: 0; cursor: grab; }
  #flight.bridge-view:active { cursor: grabbing; }
  [hidden] { display: none !important; }
  #bridge { position: fixed; inset: 0; color: #e8f2ff; font: 14px system-ui, sans-serif;
    pointer-events: none; --rim: #47586c; }
  .viewscreen-hud { position: absolute; inset: 0 auto auto 0; width: 512px; height: 288px;
    transform-origin: 0 0; color: #b9ecff;
    font: 12px ui-monospace, monospace; text-shadow: 0 1px 5px #071019;
    background: transparent; pointer-events: none; }
  #piloting-hud { position: absolute; inset: 0; }
  #piloting-hud::before { content: ""; position: absolute; inset: 0;
    border: 1px solid #98d9f43b; clip-path: polygon(0 0,19% 0,19% 1%,1% 1%,1% 15%,0 15%,
      0 85%,1% 85%,1% 99%,19% 99%,19% 100%,0 100%); }
  .hud-heading { position: absolute; top: 8px; left: 50%; transform: translateX(-50%); white-space: nowrap; }
  .hud-feed { position: absolute; top: 8px; right: 10px; }
  .viewport-data { position: absolute; inset: auto 12px 11px; margin: 0; padding: 7px 10px;
    display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px 9px;
    color: #e2f6ff; background: #091929c7; border-top: 1px solid #8edcff; line-height: 1.2; }
  .viewport-data div { min-width: 0; }
  .viewport-data dt { color: #abd4e9; font-size: .85em; }
  .viewport-data dd { margin: 3px 0 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .viewport-data .primary-reading dd { font-size: 1.23em; font-weight: bold; }
  .viewport-data[data-mission="orion"] { grid-template-columns: 1fr 1fr; }
  .viewport-data[data-mission="orion"] .solar-reading { display: none; }
  .viewport-data[data-mission="orion"] #viewport-nav { font-size: 1.23em; font-weight: bold; }
  .viewport-data .mission-milestones { grid-column: 1 / -1; }
  .mission-milestones progress { width: 100%; height: 3px; accent-color: #8edcff; display: block; margin-bottom: 4px; }
  .mission-milestones dd { display: flex; gap: 5px 12px; justify-content: space-between; }
  .mission-milestones #mission-upcoming { color: #abd4e9; }
  .viewport-data .earth-imagery-status { grid-column: 1 / -1; display: flex; gap: .5em;
    align-items: baseline; color: #abd4e9; font-size: .8em; }
  .earth-imagery-status dd { margin: 0; }
  #focus-display .viewport-data { inset: auto 4% 5%; font-size: clamp(10px, 1.4vw, 20px); }
  .hud-reticle { position: absolute; top: 50%; left: 50%; width: 44px; height: 44px;
    transform: translate(-50%,-50%); opacity: .76;
    background: linear-gradient(currentColor,currentColor) center top/1px 9px no-repeat,
      linear-gradient(currentColor,currentColor) center bottom/1px 9px no-repeat,
      linear-gradient(currentColor,currentColor) left center/9px 1px no-repeat,
      linear-gradient(currentColor,currentColor) right center/9px 1px no-repeat; }
  #focus-display { position: fixed; inset: 0; width: 100%; height: 100%; max-width: none;
    max-height: none; box-sizing: border-box; margin: 0; border: 0; padding: 0; background: #070b16; }
  #focus-display::backdrop { background: #070b16; }
  #focus-display canvas { object-fit: contain; }
  #focus-display .viewscreen-hud { inset: 50% auto auto 50%; width: min(100vw, 177.7778vh);
    height: min(100vh, 56.25vw); transform: translate(-50%, -50%) !important; }
  #close-display { position: absolute; top: 14px; right: 14px; border: 1px solid #586e84; border-radius: 5px;
    color: #e8f2ff; background: #132236; padding: 8px 12px; font: 14px system-ui; cursor: pointer; }
  .console { position: absolute; bottom: 0; inset-inline: 5%; }
  .console summary { width: max-content; margin: 0 auto; padding: 8px 16px;
    border: 1px solid var(--rim); border-bottom: 0; border-radius: 10px 10px 0 0;
    background: #132236; color: inherit; list-style: none; cursor: pointer; pointer-events: auto; }
  .console summary::-webkit-details-marker { display: none; }
  .console summary::after { content: ""; display: inline-block; margin-left: 9px;
    width: 6px; height: 6px; border-top: 1px solid; border-left: 1px solid;
    transform: rotate(45deg); vertical-align: -1px; }
  .console[open] summary::after { transform: rotate(225deg); vertical-align: 2px; }
  .console summary:focus-visible { outline: 2px solid #c0e6ff; outline-offset: -4px; }
  .console-panel { padding: 10px max(12px, 3vw) 14px;
    border: 1px solid var(--rim); border-radius: 18px 18px 0 0;
    background: linear-gradient(#243243,#101823 29%,#0b111c); box-shadow: 0 -8px 34px #05080b99;
    pointer-events: auto; }
  .bridge-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
  .bridge-readouts { position: absolute; width: 1px; height: 1px; padding: 0;
    clip-path: inset(50%); overflow: hidden; white-space: nowrap; }
  .bridge-buttons { display: flex; gap: 5px; flex-wrap: wrap; }
  .bridge-buttons button, .bridge-buttons a { color: inherit; background: #111c2a; border: 1px solid #586e84; border-radius: 5px;
    padding: 6px 9px; font: inherit; cursor: pointer; text-decoration: none; }
  .bridge-buttons button[aria-pressed=true] { background: #264e67; border-color: #9acced; }
  .bridge-buttons :focus-visible { outline: 2px solid #c0e6ff; }
  .flight-telemetry { grid-row: 2; justify-self: center; box-sizing: border-box;
    width: min(960px, 100%); margin-bottom: env(safe-area-inset-bottom);
    display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 1px 6px;
    padding: 2px 6px; border-top: 1px solid #58748a; background: #081522;
    color: #f3faff; font: 11px/1.15 system-ui, sans-serif; font-variant-numeric: tabular-nums; pointer-events: none; }
  .flight-telemetry[hidden], .flight-telemetry dl > div[hidden] { display: none; }
  .flight-telemetry dl { display: grid; flex: 1 1 0; align-items: start;
    grid-template-columns: .8fr 1.4fr 1fr 1.15fr 1fr .8fr;
    gap: 2px 6px; margin: 0; min-width: 0; }
  .flight-telemetry dl > div { min-width: 0; }
  .flight-telemetry .mission-rail { flex: 0 0 100%; display: grid; grid-template-columns: repeat(8, minmax(0, 1fr));
    width: 100%; padding: 0 0 2px; border-bottom: 1px solid #385269; margin: 0; list-style: none; }
  .flight-telemetry[data-tour="asteroids"] .mission-rail { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .flight-telemetry.bridge-timeline { position: fixed; z-index: 1; top: max(6px, env(safe-area-inset-top));
    left: 50%; transform: translateX(-50%); margin: 0; }
  .flight-telemetry.bridge-timeline > :not(.mission-rail) { display: none; }
  .flight-telemetry.bridge-timeline .mission-rail { padding-bottom: 0; border-bottom: 0; }
  .mission-rail li { position: relative; display: grid; justify-items: center; gap: 1px;
    color: #9eb0c1; text-align: center; font-size: 10px; line-height: 1.1; }
  .mission-rail li:not(:last-child)::after { content: ""; position: absolute; top: 8px; left: calc(50% + 14px);
    width: calc(100% - 28px); border-top: 1px solid #385269; }
  .mission-rail li[data-state="done"] { color: #8dd2c4; }
  .mission-rail li[aria-current="step"] { color: #e6fff9; background: #2a514f; border-radius: 4px; }
  .mission-rail time { display: block; font-size: .9em; line-height: 1; white-space: nowrap; color: #abc6dc; }
  .flight-telemetry .mission-rail canvas { width: 26px; border: 0; }
  @media (max-width: 600px) {
    .mission-rail li { font-size: 9px; align-content: start; }
    .mission-rail li span { block-size: 2lh; max-width: 100%; overflow-wrap: anywhere; }
    .flight-telemetry .mission-rail canvas { width: 20px; }
    .mission-rail li:not(:last-child)::after { top: 6px; left: calc(50% + 11px); width: calc(100% - 22px); }
  }
  .flight-telemetry dt { color: #abc6dc; font-size: 10px; }
  .flight-telemetry dd { margin: 0; font-weight: 650; height: 2lh; overflow: hidden; overflow-wrap: anywhere;
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
  .flight-telemetry .time-multiplier { display: block; color: #9ce1d5; }
  #exterior-pace { position: fixed; top: max(8px, env(safe-area-inset-top)); right: max(8px, env(safe-area-inset-right));
    z-index: 1; pointer-events: auto; padding: 5px 9px; border: 1px solid #58748a; border-radius: 4px;
    color: #e8f4ff; background: #081522; font: 12px system-ui, sans-serif; cursor: pointer; }
  #exterior-pace[aria-pressed="true"] { background: #2a514f; border-color: #9ce1d5; }
  .flight-telemetry > canvas { width: 172px; aspect-ratio: 520 / 120; }
  @media (max-width: 700px) {
    .flight-telemetry dl { grid-template-columns: repeat(3, minmax(0, 1fr)); text-align: center; }
    .flight-telemetry > canvas { width: 76px; aspect-ratio: 224 / 180; }
  }
  .flight-telemetry canvas { position: static; inset: auto; flex: none; display: block;
    max-width: 100%; height: auto; }
  @media (max-width: 600px) {
    .flight-telemetry { padding-inline: 4px; gap: 1px 4px; }
    .flight-telemetry dl { column-gap: 3px; }
    .flight-telemetry dt { font-size: 9px; }
    .flight-telemetry dd { font-size: 10px; }
  }
  @media (max-width: 640px) { .console { inset-inline: 2%; } }
</style>
</head>
<body>
<canvas id="flight" aria-label="Starship simulator. Click Starship to enter the bridge, drag to look around, Alt-drag to steer in manual flight, W for thrust, S to brake, A and D to strafe, Q and E to roll, L to land or lift off, C for the bridge, K for the captain’s chair, Home to look forward, T to switch modes, R to reset."></canvas>
<output id="sky-tooltip" hidden aria-live="off"></output>

<section class="flight-telemetry" id="exterior-telemetry" aria-label="Flight telemetry" hidden>
  <button type="button" id="exterior-pace" data-mission-pace aria-pressed="false"
    title="About three minutes from countdown through flythrough. Press again for normal playback.">3 min</button>
  <ol class="mission-rail" id="mission-rail" aria-label="Mission phases">
    <li><canvas width="64" height="40" aria-hidden="true"></canvas><span>Launch</span></li>
    <li><canvas width="64" height="40" aria-hidden="true"></canvas><span>Staging</span></li>
    <li><canvas width="64" height="40" aria-hidden="true"></canvas><span>Ship ascent</span></li>
    <li><canvas width="64" height="40" aria-hidden="true"></canvas><span>Orbital escape</span></li>
    <li><canvas width="64" height="40" aria-hidden="true"></canvas><span>Warp</span></li>
    <li><canvas width="64" height="40" aria-hidden="true"></canvas><span>Brake</span></li>
    <li><canvas width="64" height="40" aria-hidden="true"></canvas><span>Approach</span></li>
    <li><canvas width="64" height="40" aria-hidden="true"></canvas><span>Flythrough</span></li>
  </ol>
  <dl>
    <div><dt>Mission elapsed</dt><dd><span id="external-clock"></span>
      <span id="external-time-multiplier" class="time-multiplier" hidden></span></dd></div>
    <div><dt>Phase</dt><dd id="external-phase"></dd></div>
    <div><dt>Speed</dt><dd id="external-speed"></dd></div>
    <div><dt>Thrust</dt><dd id="external-thrust"></dd></div>
    <div><dt id="external-range-label">Earth altitude</dt><dd><span id="external-range"></span>
      <span class="time-multiplier" id="external-weather" hidden></span></dd></div>
    <div id="external-observation-row"><dt>Observations</dt><dd id="external-observation"></dd></div>
  </dl>
  <canvas id="exterior-engines" width="520" height="120" aria-label="Engine state"></canvas>
</section>
<canvas id="bridge-mesh" aria-hidden="true" hidden></canvas>
<section id="bridge" aria-label="Starship bridge" hidden>
  <div class="viewscreen-hud" aria-label="Digital viewport overlays" hidden>
    <div id="piloting-hud">
      <span class="hud-heading" id="hud-heading"></span>
      <span class="hud-feed" id="hud-feed"></span>
      <span class="hud-reticle" aria-hidden="true"></span>
    </div>
    <dl class="viewport-data" id="viewport-data" aria-label="Flight telemetry">
      <div class="mission-milestones" id="mission-milestones" hidden>
        <dt><progress id="mission-ascent-progress" max="508" value="0" aria-label="Ascent progress"></progress></dt>
        <dd><strong id="mission-current"></strong><span id="mission-upcoming"></span></dd>
      </div>
      <div class="primary-reading"><dt>Speed</dt><dd id="viewport-speed"></dd></div>
      <div class="primary-reading solar-reading"><dt>Earth altitude</dt><dd id="viewport-altitude"></dd></div>
      <div class="primary-reading solar-reading"><dt>Engines</dt><dd id="viewport-engines"></dd></div>
      <div class="primary-reading"><dt id="viewport-clock-label">Flight clock</dt><dd id="viewport-clock"></dd></div>
      <div class="solar-reading"><dt>Vertical rate</dt><dd id="viewport-vertical"></dd></div>
      <div class="solar-reading"><dt>Pitch</dt><dd id="viewport-pitch"></dd></div>
      <div class="solar-reading"><dt>Mach</dt><dd id="viewport-mach"></dd></div>
      <div class="solar-reading"><dt>Acceleration</dt><dd id="viewport-acceleration"></dd></div>
      <div><dt>Navigation</dt><dd id="viewport-nav"></dd></div>
      <div><dt>Thrust</dt><dd id="viewport-throttle"></dd></div>
      <div id="viewport-range-row" hidden><dt>Destination range</dt><dd id="viewport-range"></dd></div>
      <div id="viewport-booster-row" hidden><dt>Super Heavy</dt><dd id="viewport-booster"></dd></div>
      <div id="viewport-ship-row" hidden><dt>Starship</dt><dd id="viewport-ship"></dd></div>
      <div class="earth-imagery-status"><dt>Earth imagery</dt><dd id="earth-imagery-status">NASA Blue Marble</dd></div>
    </dl>
  </div>
  <canvas id="exterior-preview" width="480" height="270" hidden aria-hidden="true"></canvas>
  <canvas id="route-preview" width="480" height="270" hidden aria-hidden="true"></canvas>
  <canvas id="dashboard-preview" width="640" height="360" hidden aria-hidden="true"></canvas>
  <dl class="bridge-readouts" id="telemetry-details" aria-label="Simulated flight telemetry">
    <div><dt>Navigation</dt><dd id="bridge-mode"></dd></div>
    <div><dt>Relative speed</dt><dd id="bridge-speed"></dd></div>
    <div><dt>Throttle</dt><dd id="bridge-throttle"></dd></div>
    <div><dt id="bridge-clock-label">UTC</dt><dd id="bridge-clock"></dd></div>
    <div><dt>Altitude above Earth</dt><dd id="telemetry-altitude"></dd></div>
    <div><dt>Vertical speed</dt><dd id="telemetry-vertical"></dd></div>
    <div><dt>Pitch above local horizon</dt><dd id="telemetry-pitch"></dd></div>
    <div><dt>Mach</dt><dd id="telemetry-mach"></dd></div>
    <div><dt>Acceleration</dt><dd id="telemetry-acceleration"></dd></div>
    <div><dt>Active engines</dt><dd id="telemetry-engines"></dd></div>
  </dl>
  <details class="console" id="flight-controls">
    <summary>Flight controls</summary>
    <div class="console-panel bridge-row">
      <div class="bridge-buttons" role="group" aria-label="Digital viewport">
        <button type="button" data-feed="viewport" aria-pressed="true">Viewport</button>
        <button type="button" data-feed="forward" aria-pressed="false">Forward</button>
        <button type="button" data-feed="aft" aria-pressed="false">Aft</button>
        <button type="button" data-feed="earth" aria-pressed="false">Earth</button>
        <button type="button" id="toggle-hud" aria-pressed="true">HUD</button>
        <button type="button" id="toggle-viewport-data" aria-pressed="true">Flight data</button>
      </div>
      <div class="bridge-buttons" role="group" aria-label="Camera position">
        <button type="button" id="bridge-chair" aria-pressed="false">Captain’s chair</button>
        <button type="button" id="bridge-exterior" aria-pressed="true">Exterior monitor</button>
        <button type="button" id="bridge-flight-mode">Asteroid tour</button>
        <button type="button" data-mission-pace aria-pressed="false">3 min playback</button>
        <a href="?mission=orion">Roman Orion mission</a>
        <a href="https://telemetry.starshipspaceprogram.com/" target="_blank" rel="noopener noreferrer">Flight 14 telemetry replay</a>
        <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Launch weather by Open-Meteo</a>
        <a href="?scene=deep-sky">Deep sky</a>
      </div>
    </div>
  </details>
</section>
<dialog id="focus-display" aria-label="Expanded Starship display">
  <canvas id="focus-display-image"></canvas>
  <button id="close-display" type="button" autofocus>Close display</button>
</dialog>
<script id="asteroid-properties" type="application/json">__PROPERTIES__</script>
<script>
const metadata = __METADATA__;
const planetImages = __PLANET_TEXTURES__;
const skyGuide = __SKY_GUIDE__;
const sgp4Library = __SGP4_LIBRARY__;
const canvas = document.querySelector("#flight");
const gl = canvas.getContext("webgl2", {alpha: false, antialias: true, stencil: true});
if (gl) start();

function satellitePropagator() {
  let records, originUtc, rotations, rotationStart, stepSeconds;
  self.onmessage = ({data}) => {
    if (data.elements) {
      const elements = new Float64Array(data.elements);
      records = [];
      for (let offset = 0; offset < elements.length; offset += 12) {
        const [id, epoch, motion, e, inclination, node, periapsis, anomaly, bstar, ndot, nddot, kind] =
          elements.subarray(offset, offset + 12);
        const record = satellite.json2satrec({
          NORAD_CAT_ID: id, EPOCH: new Date(epoch).toISOString(), MEAN_MOTION: motion,
          ECCENTRICITY: e, INCLINATION: inclination, RA_OF_ASC_NODE: node,
          ARG_OF_PERICENTER: periapsis, MEAN_ANOMALY: anomaly, BSTAR: bstar,
          MEAN_MOTION_DOT: ndot, MEAN_MOTION_DDOT: nddot,
        });
        records.push({record, kind});
      }
      ({originUtc, rotations, rotationStart, stepSeconds} = data);
      return;
    }
    const offsetDays = data.index * stepSeconds / 86400;
    const julianDay = 2440587.5 + originUtc / 86400000 + offsetDays;
    const rotationDay = Math.max(0, Math.min(rotations.length - 1, offsetDays - rotationStart));
    const day = Math.floor(rotationDay);
    const rotation = rotations[day].map((value, i) =>
      value + (rotations[Math.min(day + 1, rotations.length - 1)][i] - value) * (rotationDay - day));
    const states = new Float32Array(records.length * 7);
    for (let index = 0; index < records.length; index++) {
      const {record, kind} = records[index];
      const result = satellite.sgp4(record, (julianDay - record.jdsatepoch) * 1440);
      const offset = index * 7;
      if (!result || !Number.isFinite(result.position.x)) {
        states[offset] = NaN;
        continue;
      }
      const {position, velocity} = result;
      for (let axis = 0; axis < 3; axis++) {
        const a = rotation[axis * 3], b = rotation[axis * 3 + 1], c = rotation[axis * 3 + 2];
        states[offset + axis] = a * position.x + b * position.y + c * position.z;
        states[offset + axis + 3] = a * velocity.x + b * velocity.y + c * velocity.z;
      }
      states[offset + 6] = kind;
    }
    self.postMessage({index: data.index, states: states.buffer}, [states.buffer]);
  };
}

function start() {
  const bytes = Uint8Array.from(atob("__BODIES__"), character => character.charCodeAt(0));
  const catalog = new DataView(bytes.buffer);
  const positions = new Float64Array((metadata.count + metadata.planets.length) * 4);
  const visible = new Float32Array(metadata.count * 4);
  const earth = metadata.planets.find(planet => planet.name === "earth");
  const moon = metadata.planets.find(planet => planet.name === "moon");
  const asteroidMass = Float64Array.from(JSON.parse(document.querySelector("#asteroid-properties").textContent),
    record => record[3] ?? 0);
  // JPL DE440 GM in km³/s². Outer planets use the planet-system GM.
  const planetGM = {sun: 132712440041.279, mercury: 22031.8686, venus: 324858.592, earth: 398600.4355,
    moon: 4902.8001, mars: 42828.3758, jupiter: 126712764.1, saturn: 37940584.8418,
    uranus: 5794556.4, neptune: 6836527.1006};
  const gravityBodies = metadata.planets.map(({index, name}) => ({index, gm: planetGM[name]}));
  const mode = new URLSearchParams(location.search);
  const missionDestination = mode.get("mission") === "carina"
    ? {id: "carina", name: "Carina", title: "Carina Cosmic Cliffs", observations: "Hubble / Webb / Roman", distance: 7600, ra: 159.2126, dec: -58.62}
    : {id: "orion", name: "Orion", title: "Orion Nebula", observations: "Roman WFI", distance: 1400, ra: 83.8134232525, dec: -5.3730811989};
  let deepSkyMission = ["orion", "carina"].includes(mode.get("mission")) ||
    !["tour", "live", "seat", "bridge", "view"].some(key => mode.has(key));
  let liveMode = !deepSkyMission && !["asteroids", "1"].includes(mode.get("tour")) && mode.get("live") !== "0";
  const catalogStepSeconds = 30;
  const satelliteFrames = new Map();
  let pendingFrame = null;
  let catalogWorker;
  if (typeof Worker !== "undefined") {
    const blob = new Blob([sgp4Library, ";(", satellitePropagator.toString(), ")();"], {type: "text/javascript"});
    const workerUrl = URL.createObjectURL(blob);
    catalogWorker = new Worker(workerUrl);
    URL.revokeObjectURL(workerUrl);
    const elements = Uint8Array.from(atob("__GP_ELEMENTS__"), character => character.charCodeAt(0));
    catalogWorker.postMessage({
      elements: elements.buffer, originUtc: metadata.satellites.epochMillis, stepSeconds: catalogStepSeconds,
      rotations: metadata.satellites.temeToEcliptic, rotationStart: metadata.satellites.rotationStart,
    }, [elements.buffer]);
    catalogWorker.onmessage = ({data}) => {
      pendingFrame = null;
      satelliteFrames.set(data.index, new Float32Array(data.states));
      while (satelliteFrames.size > 4) satelliteFrames.delete(satelliteFrames.keys().next().value);
    };
    catalogWorker.onerror = () => {
      catalogWorker.terminate();
      catalogWorker = undefined;
    };
  }
  const upAxis = [0, 0, 1];
  const add = (a, b) => a.map((value, i) => value + b[i]);
  const subtract = (a, b) => a.map((value, i) => value - b[i]);
  const scale = (v, amount) => v.map(value => value * amount);
  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  const unit = v => scale(v, 1 / Math.hypot(...v));
  const cross = ([x, y, z], [a, b, c]) => [y * c - z * b, z * a - x * c, x * b - y * a];
  const mix = (a, b, t) => add(scale(a, 1 - t), scale(b, t));
  const smooth = t => {
    t = Math.min(1, Math.max(0, t));
    return t * t * (3 - 2 * t);
  };

  function eccentricAnomaly(e, mean) {
    let anomaly = mean + Math.sign(Math.sin(mean)) * 0.85 * e;
    for (let iteration = 0; iteration < 16; iteration++) {
      const correction = (anomaly - e * Math.sin(anomaly) - mean) / (1 - e * Math.cos(anomaly));
      anomaly -= correction;
      if (Math.abs(correction) < 1e-12) break;
    }
    return anomaly;
  }

  function updatePositions(days) {
    for (let index = 0; index < positions.length / 4; index++) {
      const offset = index * 80, slot = index * 4;
      const radius = catalog.getFloat64(offset, true);
      const e = catalog.getFloat64(offset + 8, true);
      const mean = (catalog.getFloat64(offset + 16, true) + days * catalog.getFloat64(offset + 24, true)) % (2 * Math.PI);
      const anomaly = eccentricAnomaly(e, mean);
      const major = Math.cos(anomaly) - e;
      const minor = Math.sin(anomaly);
      for (let axis = 0; axis < 3; axis++) {
        positions[slot + axis] = catalog.getFloat64(offset + 32 + axis * 8, true) * major
                              + catalog.getFloat64(offset + 56 + axis * 8, true) * minor;
      }
      positions[slot + 3] = radius;
    }
    for (let axis = 0; axis < 3; axis++) positions[moon.index * 4 + axis] += positions[earth.index * 4 + axis];
  }

  function center(index) {
    return Array.from(positions.subarray(index * 4, index * 4 + 3));
  }

  function orbitalVelocity(index) {
    if (index < 0) return [0, 0, 0];
    const offset = index * 80;
    const e = catalog.getFloat64(offset + 8, true);
    const motion = catalog.getFloat64(offset + 24, true);
    const anomaly = eccentricAnomaly(e, (catalog.getFloat64(offset + 16, true) + days * motion) % (2 * Math.PI));
    const cosine = Math.cos(anomaly), sine = Math.sin(anomaly);
    const rate = (motion / (1 - e * cosine)) * kmPerAu / 86400;
    const velocity = [0, 1, 2].map(axis => rate * (
      -sine * catalog.getFloat64(offset + 32 + axis * 8, true) +
      cosine * catalog.getFloat64(offset + 56 + axis * 8, true)
    ));
    return index === moon.index ? add(velocity, orbitalVelocity(earth.index)) : velocity;
  }

  function stationState(station, day) {
    const step = metadata.stationStepDays;
    const interval = day / step;
    if (interval < 0 || interval >= station.samples.length - 1) return null;
    const index = Math.floor(interval);
    const t = interval - index, t2 = t * t, t3 = t2 * t;
    const a = station.samples[index], b = station.samples[index + 1];
    const local = [0, 1, 2].map(axis => (2 * t3 - 3 * t2 + 1) * a[axis] +
      (t3 - 2 * t2 + t) * step * a[axis + 3] + (-2 * t3 + 3 * t2) * b[axis] +
      (t3 - t2) * step * b[axis + 3]);
    const radial = unit(local);
    const velocity = mix(a.slice(3), b.slice(3), t);
    const side = unit(cross(velocity, radial));
    const tangent = cross(radial, side);
    return {local, radial, side, tangent, position: add(center(earth.index), local)};
  }

  function earthDeparture() {
    const origin = center(earth.index);
    const direction = metadata.encounters.length
      ? unit(subtract(center(metadata.encounters[0]), origin)) : unit(origin);
    const offset = add(scale(direction, 0.00059), scale(cameraRight(direction), 0.00024));
    return {position: add(origin, offset), origin, offset};
  }

  function guided(progress) {
    let departure = earthDeparture().position;
    const route = metadata.encounters.map(index => {
      const target = center(index);
      const radius = positions[index * 4 + 3];
      const inbound = unit(subtract(target, departure));
      const bypass = add(target, scale(unit(cross(inbound, upAxis)), 4 * radius));
      const entrance = add(bypass, scale(inbound, -16 * radius));
      const exit = add(bypass, scale(inbound, 16 * radius));
      const leg = {departure, target, entrance, exit, index};
      departure = exit;
      return leg;
    });
    if (!route.length) {
      const forward = unit(center(earth.index));
      return {position: add(departure, scale(forward, progress * 3)), forward};
    }
    const leg = Math.min(route.length - 1, Math.floor(progress * route.length));
    const t = progress * route.length - leg;
    const {departure: legDeparture, target, entrance, exit, index} = route[leg];
    const approach = subtract(entrance, legDeparture);
    const distanceKm = Math.hypot(...approach) * kmPerAu;
    const startOfFlyby = 0.61;
    const burnFraction = 0.45, brakeAt = 1 - burnFraction;
    const cruiseAcceleration = 0.012;
    const cruiseSeconds = Math.sqrt(distanceKm / (cruiseAcceleration * burnFraction * (1 - burnFraction)));
    const course = unit(approach);
    const flybyCourse = unit(subtract(exit, entrance));
    let position, nose, speed, clockRate, powered, braking = false;
    if (t < startOfFlyby) {
      const phase = t / startOfFlyby;
      const seconds = phase * cruiseSeconds;
      const burnSeconds = burnFraction * cruiseSeconds;
      const remaining = cruiseSeconds - seconds;
      const distance = phase < burnFraction ? 0.5 * cruiseAcceleration * seconds ** 2 :
        phase < brakeAt ? cruiseAcceleration * burnSeconds * (seconds - burnSeconds / 2) :
          distanceKm - 0.5 * cruiseAcceleration * remaining ** 2;
      speed = cruiseAcceleration * Math.min(seconds, burnSeconds, remaining);
      position = mix(legDeparture, entrance, distance / distanceKm);
      nose = course;
      clockRate = cruiseSeconds / (42 * startOfFlyby / route.length);
      powered = phase < burnFraction;
      braking = phase >= brakeAt;
    } else {
      const pass = (t - startOfFlyby) / (1 - startOfFlyby);
      position = mix(entrance, exit, pass);
      nose = flybyCourse;
      speed = 1.2;
      clockRate = Math.hypot(...subtract(exit, entrance)) * kmPerAu / speed / (42 * (1 - startOfFlyby) / route.length);
      powered = false;
    }
    let forward = unit(subtract(target, position));
    const next = route[leg + 1];
    if (next) forward = unit(mix(forward, unit(subtract(next.target, position)), smooth((t - 0.84) / 0.16)));
    const velocity = add(orbitalVelocity(index), scale(t < startOfFlyby ? course : flybyCourse, speed));
    return {position, forward, guidance: {nose, powered, braking, velocity, speed, clockRate, index, entrance, exit, passing: t >= startOfFlyby}};
  }

  function sphereTriangles(depth = 3) {
    const phi = (1 + Math.sqrt(5)) / 2;
    const vertices = [
      [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
      [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
      [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1],
    ].map(unit);
    const faces = [
      [0,11,5], [0,5,1], [0,1,7], [0,7,10], [0,10,11],
      [1,5,9], [5,11,4], [11,10,2], [10,7,6], [7,1,8],
      [3,9,4], [3,4,2], [3,2,6], [3,6,8], [3,8,9],
      [4,9,5], [2,4,11], [6,2,10], [8,6,7], [9,8,1],
    ];
    const result = [];
    function subdivide(a, b, c, depth) {
      if (depth === 0) {
        result.push(...a, ...b, ...c);
        return;
      }
      const ab = unit(add(a, b)), bc = unit(add(b, c)), ca = unit(add(c, a));
      subdivide(a, ab, ca, depth - 1);
      subdivide(ab, b, bc, depth - 1);
      subdivide(ca, bc, c, depth - 1);
      subdivide(ab, bc, ca, depth - 1);
    }
    for (const [a, b, c] of faces) subdivide(vertices[a], vertices[b], vertices[c], depth);
    return new Float32Array(result);
  }

  function asteroidVertices(sphere, profile) {
    const axes = [
      [1.13, 0.99, 0.85], [1.08, 1.13, 0.83], [0.89, 1.12, 1.04], [1.05, 0.87, 1.10],
      [1.32, 0.90, 0.69], [0.76, 1.25, 0.88], [0.92, 0.68, 1.33], [1.24, 0.77, 0.96],
      [1.36, 0.82, 0.73], [0.71, 1.17, 1.04], [1.19, 1.02, 0.72], [0.84, 1.29, 0.76],
    ][profile];
    const angle = profile * 2.399963;
    const impact = unit([Math.cos(angle), Math.sin(angle), 0.47]);
    const ridgeStrength = profile < 4 ? 0.11 : 0.18;
    const vertices = new Float32Array(sphere.length);
    for (let offset = 0; offset < sphere.length; offset += 3) {
      const x = sphere[offset], y = sphere[offset + 1], z = sphere[offset + 2];
      const alignment = x * impact[0] + y * impact[1] + z * impact[2];
      const bowl = 0.20 * Math.exp((alignment - 1) * 12);
      const rim = 0.05 * Math.exp(-(((alignment - 0.82) / 0.064) ** 2));
      const lobes = ridgeStrength * Math.sin(x * 4.2 + z * 3.7 + angle) * Math.cos(y * 3.4 - z * 2.0);
      const ridges = 0.032 * Math.sin(x * 11 - y * 5 + z * 4 + angle) * Math.cos(y * 9 + z * 7);
      const radial = 1 - bowl + rim + lobes + ridges;
      vertices[offset] = x * axes[0] * radial;
      vertices[offset + 1] = y * axes[1] * radial;
      vertices[offset + 2] = z * axes[2] * radial;
    }
    let volume = 0;
    for (let offset = 0; offset < vertices.length; offset += 9) {
      const a = vertices.subarray(offset, offset + 3);
      const b = vertices.subarray(offset + 3, offset + 6);
      const c = vertices.subarray(offset + 6, offset + 9);
      volume += dot(a, cross(b, c)) / 6;
    }
    // One unit of radius still means the catalog's volume-equivalent radius.
    const normalizeVolume = Math.cbrt((4 * Math.PI / 3) / volume);
    for (let offset = 0; offset < vertices.length; offset++) vertices[offset] *= normalizeVolume;
    return vertices;
  }

  function shader(type, source) {
    const compiled = gl.createShader(type);
    gl.shaderSource(compiled, source);
    gl.compileShader(compiled);
    if (!gl.getShaderParameter(compiled, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(compiled));
    }
    return compiled;
  }
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, `#version 300 es
    layout(location = 0) in vec3 surface;
    layout(location = 1) in vec4 asteroid;
    layout(location = 2) in vec3 faceNormal;
    uniform vec3 right;
    uniform vec3 up;
    uniform vec3 forward;
    uniform vec3 camera;
    uniform vec2 focal;
    uniform float nearDistance;
    uniform mat3 modelRotation;
    uniform highp int materialMode;
    uniform sampler2D lunarHeight;
    uniform vec4 launchShadowPlane;
    uniform vec3 launchShadowSun;
    out vec3 rockSurface;
    out vec3 toObserver;
    flat out vec3 sunDirection;
    flat out vec3 surfaceNormal;
    flat out vec3 viewDirection;
    flat out float radiusKm;
    void main() {
      float radialScale = 1.0;
      if (materialMode == 15) {
        vec2 uv = vec2(0.5 + atan(surface.y, surface.x) / 6.2831853,
                       0.5 - asin(clamp(surface.z, -1.0, 1.0)) / 3.14159265);
        // LOLA height.png encodes -11 to +11 km around the mean radius.
        radialScale += (textureLod(lunarHeight, uv, 0.0).r - 0.5) * 22.0 / 1737.4;
      }
      vec3 position = asteroid.xyz + modelRotation * surface * (asteroid.w * radialScale);
      if (launchShadowPlane.w != 0.0) {
        float above = dot(position, launchShadowPlane.xyz) - launchShadowPlane.w;
        position -= launchShadowSun * max(0.0, above);
      }
      float depth = dot(position, forward);
      // Infinite reverse-Z projection. Closer surfaces win depth comparisons.
      gl_Position = vec4(dot(position, right) * focal.x, dot(position, up) * focal.y,
                         2.0 * nearDistance - depth, depth);
      rockSurface = surface;
      toObserver = -position * 149597870.7;
      sunDirection = normalize(-camera - asteroid.xyz);
      surfaceNormal = modelRotation * faceNormal;
      viewDirection = normalize(-asteroid.xyz);
      radiusKm = asteroid.w * 149597870.7;
    }
  `));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float;
    in vec3 rockSurface;
    in vec3 toObserver;
    flat in vec3 sunDirection;
    flat in vec3 surfaceNormal;
    flat in vec3 viewDirection;
    flat in float radiusKm;
    uniform highp int materialMode;
    uniform vec3 planetColor;
    uniform sampler2D lunarSlopes;
    uniform sampler2D planetMap;
    uniform sampler2D earthObservationMap;
    uniform vec3 launchLight;
    uniform float engineOpacity;
    uniform float earthRotation;
    uniform mat3 modelRotation;
    out vec4 color;
    float stoneGrain(vec3 position, float frequency) {
      vec3 p = position * frequency;
      vec3 footprint = fwidth(p);
      float visible = 1.0 - smoothstep(0.35, 1.5, max(footprint.x, max(footprint.y, footprint.z)));
      return visible * sin(dot(p, vec3(1.0, 0.8, 0.56)) + sin(p.z))
        * cos(dot(p, vec3(0.35, -1.16, 0.7)) + sin(p.x + p.y));
    }
    void main() {
      if (materialMode > 0) {
        vec3 hardwareLight = dot(launchLight, launchLight) > 0.1 ? launchLight : sunDirection;
        if (materialMode == 13) {
          color = vec4(0.10, 0.15, 0.19, 0.44);
          return;
        }
        if (materialMode == 11) {
          vec2 uv = vec2(rockSurface.x, -rockSurface.y) / 5600.0 + 0.5;
          vec2 edge = min(uv, 1.0 - uv);
          float blend = smoothstep(0.0, 0.065, min(edge.x, edge.y));
          float dither = fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)) * 52.9829189);
          if (dither > blend) discard;
          vec3 terrain = texture(planetMap, uv).rgb;
          color = vec4(terrain * vec3(0.96, 0.94, 0.89), 1.0);
          return;
        }
        if (materialMode == 9 || materialMode == 10) {
          vec3 grainPosition = rockSurface;
          float broad = stoneGrain(grainPosition, 0.033);
          float fine = stoneGrain(grainPosition, 1.25);
          vec3 finish = planetColor;
          if (materialMode == 9) {
            vec2 joints = abs(fract(grainPosition.xy / 11.0) - 0.5);
            finish *= (0.98 + 0.08 * fine) * mix(1.0, 0.75, smoothstep(0.47, 0.49, max(joints.x, joints.y)));
          }
          if (materialMode == 10) {
            float glint = pow(max(0.0, dot(reflect(-hardwareLight, surfaceNormal), viewDirection)), 20.0);
            finish *= 1.0 + 0.11 * broad + 0.05 * fine;
            finish += vec3(0.32, 0.24, 0.13) * glint;
          }
          color = vec4(finish, 1.0);
          return;
        }
        if (materialMode == 6) {
          color = vec4(planetColor, engineOpacity);
          return;
        }
        if (materialMode == 5 || materialMode == 7 || materialMode == 14) {
          vec3 hullPosition = rockSurface * (radiusKm / 0.052);
          float azimuth = atan(hullPosition.y, hullPosition.x);
          vec3 normal = surfaceNormal;
          if (materialMode == 7 || materialMode == 14) {
            vec3 face = transpose(modelRotation) * surfaceNormal;
            vec2 radial = length(hullPosition.xy) > 0.00001 ? normalize(hullPosition.xy) : vec2(1.0, 0.0);
            vec3 curved = vec3(radial * length(face.xy), face.z);
            float smoothSide = smoothstep(0.84, 0.98, dot(radial, normalize(face.xy + vec2(0.00001))));
            normal = normalize(mix(surfaceNormal, modelRotation * curved, smoothSide));
          }
          float diffuse = max(0.0, dot(normal, hardwareLight));
          float reflection = pow(max(0.0, dot(reflect(-hardwareLight, normal), viewDirection)), 34.0);
          float rim = pow(1.0 - max(0.0, dot(normal, viewDirection)), 3.0);
          vec3 finish = planetColor;
          if (materialMode == 7) {
            vec2 tile = vec2(azimuth * 18.0, hullPosition.z * 220.0);
            tile.x += mod(floor(tile.y), 2.0) * 0.5;
            float seam = smoothstep(0.035, 0.12, min(fract(tile.x), fract(tile.y)));
            vec2 footprint = fwidth(tile);
            float resolved = 1.0 - smoothstep(0.12, 0.65, max(footprint.x, footprint.y));
            finish *= mix(0.91, mix(0.48, 1.15, seam), resolved);
            reflection *= 0.18;
          } else {
            float bands = (hullPosition.z + 0.50) * 28.0;
            float weld = smoothstep(0.01, 0.055, fract(bands));
            float brushed = 0.95 + 0.05 * sin(azimuth * 36.0 + sin(hullPosition.z * 68.0));
            float visible = 1.0 - smoothstep(0.10, 0.52, fwidth(bands));
            finish *= mix(0.92, mix(0.64, brushed, weld), visible);
          }
          color = vec4(finish * (0.42 + 0.54 * diffuse + 0.24 * rim)
            + vec3(0.33, 0.29, 0.24) * reflection, 1.0);
          return;
        }
        if (materialMode == 4) {
          float shine = max(0.0, dot(surfaceNormal, hardwareLight));
          color = vec4(planetColor * (0.48 + 0.52 * shine), 1.0);
          return;
        }
        vec3 normal = normalize(rockSurface);
        if (materialMode == 15) {
          vec2 uv = vec2(0.5 + atan(normal.y, normal.x) / 6.2831853,
                         0.5 - asin(clamp(normal.z, -1.0, 1.0)) / 3.14159265);
          vec3 east = normalize(vec3(-normal.y, normal.x, 0.000001));
          vec3 north = cross(normal, east);
          vec3 slope = texture(lunarSlopes, uv).rgb * 2.0 - 1.0;
          vec3 n = normalize(modelRotation * mat3(east, north, normal) * slope);
          float incidence = dot(modelRotation * normal, sunDirection);
          float diffuse = max(0.0, dot(n, sunDirection)) * smoothstep(-0.025, 0.025, incidence);
          color = vec4(texture(planetMap, uv).rgb * (0.10 + 1.05 * sqrt(diffuse)), 1.0);
          return;
        }
        if (materialMode == 3) {
          color = vec4(planetColor * (0.84 + 0.16 * abs(dot(normal, normalize(vec3(1.0, 0.45, 0.2))))), 1.0);
          return;
        }
        vec3 equatorial = vec3(normal.x, 0.917482 * normal.y - 0.397777 * normal.z,
                              0.397777 * normal.y + 0.917482 * normal.z);
        float longitude = atan(equatorial.y, equatorial.x) / 6.283185 + 0.5;
        if (materialMode == 12) longitude -= earthRotation;
        vec2 uv = vec2(longitude, 0.5 - asin(clamp(equatorial.z, -1.0, 1.0)) / 3.141593);
        vec3 albedo = materialMode == 2 || materialMode == 12 ? texture(planetMap, uv).rgb : planetColor;
        if (materialMode == 12) {
          vec4 observed = texture(earthObservationMap, uv);
          albedo = mix(albedo, observed.rgb, observed.a);
        }
        float incidence = dot(normal, sunDirection);
        float sunlight = max(0.0, incidence);
        vec3 illuminated = albedo * (0.23 + 0.77 * sunlight);
        if (materialMode == 12) {
          vec3 sight = normalize(toObserver);
          float edge = pow(1.0 - max(0.0, dot(normal, sight)), 4.4);
          float twilight = smoothstep(-0.20, 0.20, incidence);
          illuminated = albedo * (0.055 + 0.38 * twilight + 0.565 * sunlight);
          illuminated += vec3(0.09, 0.24, 0.44) * edge * twilight;
        }
        color = vec4(illuminated, 1.0);
        return;
      }
      float sunlight = max(0.0, dot(surfaceNormal, sunDirection));
      float relief = sin(22.0 * rockSurface.x + 13.0 * rockSurface.z)
                   * cos(25.0 * rockSurface.y - 9.0 * rockSurface.z);
      vec3 ground = rockSurface * radiusKm;
      float grain = 0.035 * stoneGrain(ground, 12.0) + 0.09 * stoneGrain(ground, 190.0)
                  + 0.05 * stoneGrain(ground, 1300.0);
      vec3 stone = vec3(0.68, 0.65, 0.59) + relief * 0.075 + grain;
      color = vec4(stone * (0.18 + 0.82 * sunlight), 1.0);
    }
  `));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniforms = Object.fromEntries(
    ["right", "up", "forward", "camera", "focal", "nearDistance", "materialMode", "planetColor", "planetMap", "modelRotation", "launchLight",
      "launchShadowPlane", "launchShadowSun", "earthRotation", "earthObservationMap", "engineOpacity", "lunarHeight", "lunarSlopes"]
      .map(name => [name, gl.getUniformLocation(program, name)])
  );
  const instances = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, instances);
  gl.bufferData(gl.ARRAY_BUFFER, visible.byteLength, gl.DYNAMIC_DRAW);
  function meshGeometry(vertices) {
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    const normals = new Float32Array(vertices.length);
    let maxRadius = 0;
    for (let offset = 0; offset < vertices.length; offset += 9) {
      const a = vertices.subarray(offset, offset + 3);
      const b = vertices.subarray(offset + 3, offset + 6);
      const c = vertices.subarray(offset + 6, offset + 9);
      const normal = unit(cross(subtract(b, a), subtract(c, a)));
      for (let vertex = 0; vertex < 3; vertex++) normals.set(normal, offset + vertex * 3);
      maxRadius = Math.max(maxRadius, Math.hypot(...a), Math.hypot(...b), Math.hypot(...c));
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, normals, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
    gl.vertexAttribDivisor(1, 1);
    return {vao, vertices, maxRadius, visible: []};
  }
  const sphere = sphereTriangles();
  const planetGeometry = meshGeometry(sphere);
  const earthGlobeGeometry = meshGeometry(sphereTriangles(5));
  const asteroidGeometry = Array.from({length: 12}, (_, profile) => meshGeometry(asteroidVertices(sphere, profile)));
  const shapeByAsteroid = Uint8Array.from({length: metadata.count}, (_, index) => {
    if (index === metadata.tourLanding) return 0;
    const seed = Math.imul(index + 1, 0x9e3779b1) >>> 16;
    return catalog.getFloat64(index * 80, true) * 149597870.7 >= 75
      ? seed % 4 : 4 + seed % 8;
  });
  const identityRotation = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);

  function stationGeometry() {
    function boxes(parts) {
      const vertices = [];
      const faces = [
        [0, 3, 2, 1], [4, 5, 6, 7], [0, 1, 5, 4],
        [3, 7, 6, 2], [0, 4, 7, 3], [1, 2, 6, 5],
      ];
      for (const [x, y, z, w, h, d] of parts) {
        const corners = [
          [-1,-1,-1], [1,-1,-1], [1,1,-1], [-1,1,-1],
          [-1,-1,1], [1,-1,1], [1,1,1], [-1,1,1],
        ].map(([i,j,k]) => [x + i*w/2, y + j*h/2, z + k*d/2]);
        for (const [a,b,c,e] of faces) vertices.push(...corners[a], ...corners[b], ...corners[c],
          ...corners[a], ...corners[c], ...corners[e]);
      }
      return meshGeometry(new Float32Array(vertices));
    }
    const issPanels = [-0.45, -0.32, 0.32, 0.45].flatMap(x =>
      [-0.155, 0.155].map(y => [x, y, 0, 0.10, 0.27, 0.008]));
    const tiangongPanels = [-0.35, 0.35].flatMap(x =>
      [-0.105, 0.105].map(y => [x, y, 0, 0.30, 0.12, 0.008]));
    return {
      iss: [
        {mesh: boxes([[0,0,0,0.94,0.035,0.028], [0,0,0.025,0.040,0.47,0.045], [0,0.07,0.025,0.29,0.04,0.04]]),
          color: [0.88,0.89,0.92]},
        {mesh: boxes(issPanels), color: [0.56,0.36,0.18]},
      ],
      tiangong: [
        {mesh: boxes([[0,0.03,0,0.08,0.58,0.08], [0,0.12,0,0.47,0.08,0.08]]),
          color: [0.86,0.87,0.90]},
        {mesh: boxes(tiangongPanels), color: [0.21,0.44,0.73]},
      ],
    };
  }
  const stationMeshes = stationGeometry();
  const shipLengthMeters = 52;
  const shipHalfKm = shipLengthMeters / 2000;
  const starshipHullProfile = [[-26, 0.08], [-25.4, 0.93], [-23.5, 2.47], [-20, 3.61],
    [-15.5, 4.31], [-11, 4.5], [21.5, 4.5], [25.8, 4.45]];

  function buildStarship() {
    const steel = [], tiles = [], engines = [], flame = [], vacuumFlame = [], brakeFlame = [];
    const jets = new Map();
    const outlets = {main: [], vacuum: [], brake: []};
    const jetOutlets = new Map();
    function triangle(mesh, a, b, c) {
      for (const vertex of [a, b, c]) for (const axis of vertex) mesh.push(axis / shipLengthMeters);
    }
    function revolve(profile, material, x = 0, y = 0, segments = 48, transform = vertex => vertex) {
      const ringVertex = ([z, radius], angle) =>
        transform([x + radius * Math.cos(angle), y + radius * Math.sin(angle), z]);
      for (let ring = 0; ring < profile.length - 1; ring++) {
        for (let side = 0; side < segments; side++) {
          const start = side * 2 * Math.PI / segments, end = (side + 1) * 2 * Math.PI / segments;
          const a = ringVertex(profile[ring], start), b = ringVertex(profile[ring], end);
          const c = ringVertex(profile[ring + 1], end), d = ringVertex(profile[ring + 1], start);
          const mesh = material((start + end) / 2, ring);
          triangle(mesh, a, b, c);
          triangle(mesh, a, c, d);
        }
      }
    }
    revolve(starshipHullProfile, angle =>
      Math.sin(angle) < 0 ? tiles : steel);
    revolve([[25.24, 4.43], [25.25, 0.08]], () => tiles);
    for (const sign of [-1, 1]) {
      for (const polygon of [
        [[3.4, -18], [6.15, -13.6], [4.3, -9.4]],
        [[4.22, 13], [8.25, 20.8], [7.6, 25.4], [4.3, 24.3]],
      ]) {
        const front = polygon.map(([x,z]) => [x * sign, -0.42, z]);
        const back = polygon.map(([x,z]) => [x * sign, -0.10, z]);
        if (sign < 0) {
          front.reverse();
          back.reverse();
        }
        for (let i = 1; i < front.length - 1; i++) {
          triangle(tiles, front[0], front[i], front[i + 1]);
          triangle(steel, back[0], back[i + 1], back[i]);
        }
        for (let i = 0; i < front.length; i++) {
          const j = (i + 1) % front.length;
          triangle(steel, front[j], front[i], back[i]);
          triangle(steel, front[j], back[i], back[j]);
        }
      }
    }
    for (let nozzle = 0; nozzle < 6; nozzle++) {
      const angle = (nozzle % 3) * 2 * Math.PI / 3 + (nozzle < 3 ? 0 : Math.PI / 3);
      const radius = nozzle < 3 ? 1.04 : 2.72;
      const x = radius * Math.cos(angle), y = radius * Math.sin(angle);
      const bell = nozzle < 3 ? 0.69 : 1.03;
      revolve([[25.23, 0.33], [25.52, 0.44], [26, bell], [26, bell - 0.10],
        [25.59, 0.31]], () => engines, x, y, 12);
      const exhaustRadius = nozzle < 3 ? 0.52 : 0.78;
      outlets[nozzle < 3 ? "main" : "vacuum"].push({mount: [x, y, 26], axis: [0, 0, 1], radius: exhaustRadius});
      revolve([[26, exhaustRadius], [28, exhaustRadius * 1.12], [32, exhaustRadius * 0.80],
        [37, exhaustRadius * 0.50], [43, 0.02]], () => nozzle < 3 ? flame : vacuumFlame, x, y, 16);
    }
    // Simulator-only braking pods keep the ship nose-forward during guided deceleration.
    for (let pod = 0; pod < 4; pod++) {
      const angle = Math.PI / 4 + pod * Math.PI / 2;
      const radial = [Math.cos(angle), Math.sin(angle), 0];
      const axis = unit(add(scale(radial, 0.22), [0, 0, -1]));
      const right = unit(cross(radial, axis)), up = cross(axis, right);
      const mount = add(scale(radial, 4.42), [0, 0, -12]);
      const transform = ([x, y, z]) => add(mount, add(scale(right, x), add(scale(up, y), scale(axis, z))));
      outlets.brake.push({mount: add(mount, scale(axis, 0.46)), axis, radius: 0.22});
      revolve([[0, 0.24], [0.45, 0.32], [0.52, 0.24], [0.30, 0.16]],
        () => engines, 0, 0, 16, transform);
      revolve([[0.46, 0.22], [1.9, 0.36], [5, 0.23], [8.5, 0.02]],
        () => brakeFlame, 0, 0, 16, transform);
    }
    function jet(key, mount, outward) {
      const right = unit(cross([0, 0, 1], outward));
      const transform = ([x, y, z]) => add(mount, add(scale(right, x), add([0, 0, y], scale(outward, z))));
      revolve([[0, 0.19], [0.29, 0.19], [0.30, 0.12], [0.07, 0.10]], () => engines, 0, 0, 12, transform);
      const vertices = jets.get(key) ?? [];
      revolve([[0.29, 0.10], [0.63, 0.23], [2.5, 0.13], [4.5, 0.01]], () => vertices, 0, 0, 12, transform);
      jets.set(key, vertices);
      const group = jetOutlets.get(key) ?? [];
      group.push({mount: add(mount, scale(outward, 0.29)), axis: outward, radius: 0.10});
      jetOutlets.set(key, group);
    }
    for (const z of [-10, 18]) {
      jet("a", [4.43, 0, z], [1, 0, 0]);
      jet("d", [-4.43, 0, z], [-1, 0, 0]);
    }
    for (const sign of [-1, 1]) {
      jet("q", [sign * 3.71, sign * 2.56, 16], [0, sign, 0]);
      jet("e", [sign * 3.71, -sign * 2.56, 16], [0, -sign, 0]);
    }
    for (const [axis, outward] of [["x", [1, 0, 0]], ["y", [0, 1, 0]]]) {
      for (const sign of [-1, 1]) for (const end of [-1, 1]) {
        const direction = scale(outward, sign * end);
        const z = end < 0 ? -14 : 19;
        jet(`rcs-${axis}-${sign}`, add(scale(direction, 4.25), [0, 0, z]), direction);
        const side = scale(outward, -sign);
        jet(`translate-${axis}-${sign}`, add(scale(side, 4.25), [0, 0, z]), side);
      }
    }
    return [
      {mesh: meshGeometry(new Float32Array(steel)), color: [0.78, 0.82, 0.87], brushedHull: true},
      {mesh: meshGeometry(new Float32Array(tiles)), color: [0.13, 0.15, 0.17], tiles: true},
      {mesh: meshGeometry(new Float32Array(engines)), color: [0.49, 0.52, 0.58]},
      {mesh: meshGeometry(new Float32Array(flame)), color: [0.52, 0.74, 1.0], plume: true, outlets: outlets.main},
      {mesh: meshGeometry(new Float32Array(vacuumFlame)), color: [0.68, 0.81, 1.0], vacuumPlume: true, outlets: outlets.vacuum},
      {mesh: meshGeometry(new Float32Array(brakeFlame)), color: [0.58, 0.76, 1.0], brakePlume: true, outlets: outlets.brake},
      ...Array.from(jets, ([key, vertices]) => ({
        mesh: meshGeometry(new Float32Array(vertices)), color: [0.66, 0.80, 1.0], key, outlets: jetOutlets.get(key),
      })),
    ];
  }
  const starship = buildStarship();

  function buildLaunchHardware() {
    const steel = [], tower = [], dark = [], pad = [], dotted = [], marsh = [], water = [];
    const booster = [], boosterFire = [[], [], []], boosterDetails = [], stagingRing = [], arms = [];
    const terrain = [];
    function quad(mesh, a, b, c, d) { mesh.push(...a, ...b, ...c, ...a, ...c, ...d); }
    function box(mesh, origin, size, basis = [[1,0,0],[0,1,0],[0,0,1]]) {
      const corners = [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],
        [-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(sign =>
        basis.reduce((point, direction, i) => add(point, scale(direction, sign[i] * size[i] / 2)), origin));
      for (const [a,b,c,d] of [[0,3,2,1],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[1,2,6,5]]) {
        quad(mesh, corners[a], corners[b], corners[c], corners[d]);
      }
    }
    function beam(mesh, a, b, width, depth = width) {
      const axis = unit(subtract(b, a));
      const right = cameraRight(axis);
      box(mesh, mix(a, b, 0.5), [width, depth, Math.hypot(...subtract(b, a))],
        [right, cross(axis, right), axis]);
    }
    function lathe(mesh, profile, x = 0, y = 0, segments = 32) {
      const vertex = ([z, radius], i) => [x + radius * Math.cos(i * 2 * Math.PI / segments),
        y + radius * Math.sin(i * 2 * Math.PI / segments), z];
      for (let ring = 1; ring < profile.length; ring++) for (let i = 0; i < segments; i++) {
        quad(mesh, vertex(profile[ring-1],i), vertex(profile[ring-1],i+1),
          vertex(profile[ring],i+1), vertex(profile[ring],i));
      }
    }
    box(water, [0,0,-4], [5600,5600,3]);
    for (let x = -2800; x < 2800; x += 280) for (let y = -2800; y < 2800; y += 280) {
      const ground = (u, v) => [u, v, -0.15 - (u*u + v*v) / (2 * 6371000)];
      quad(terrain, ground(x,y), ground(x+280,y), ground(x+280,y+280), ground(x,y+280));
    }
    box(marsh, [-200,-88,-0.8], [890,16,0.18]);
    box(pad, [0,0,-0.31], [134,192,0.62]);
    box(pad, [-125,-83,-0.36], [158,35,0.6]);
    for (const x of [-61,61]) box(dotted, [x,0,0.035], [0.3,188,0.07]);
    for (let y = -87; y <= 84; y += 9) box(dotted, [-49,y,0.04], [0.22,4.8,0.08]);
    box(dark, [0,0,1.4], [27,33,2.8]);
    box(steel, [0,0,6.4], [16,16,5]);
    for (const x of [-8,8]) for (const y of [-8,8]) {
      box(steel, [x,y,5], [3,3,10]);
      const side = Math.sign(x);
      quad(pad, [x,y-1.85,7], [x+side*8.4,y-3.1,0.25],
        [x+side*8.4,y+3.1,0.25], [x,y+1.85,7]);
      dark.push(x,y-1.85,7, x,y-1.85,0.25, x+side*8.4,y-3.1,0.25);
      dark.push(x,y+1.85,7, x+side*8.4,y+3.1,0.25, x,y+1.85,0.25);
    }
    box(dark, [0,-21,0.26], [11,21,0.48]);
    for (const side of [-1, 1]) box(steel, [side*5.8,-21,0.92], [1.1,22,1.8]);
    const towerX = 28;
    for (const x of [-5,5]) for (const y of [-5,5]) {
      beam(tower, [towerX+x,y,0], [towerX+x,y,145], 0.86);
      box(dark, [towerX+x,y,1], [2.7,2.7,2]);
    }
    for (let z = 3; z < 141; z += 10.5) for (const side of [-5,5]) {
      beam(tower, [towerX-5,side,z], [towerX+5,side,z], 0.49);
      beam(tower, [towerX+side,-5,z], [towerX+side,5,z], 0.49);
      beam(tower, [towerX-5,side,z], [towerX+5,side,z+10], 0.35);
      beam(tower, [towerX+side,5,z], [towerX+side,-5,z+10], 0.35);
    }
    box(dark, [towerX+4,4,60], [1.3,1.4,118]);
    for (let level = 10; level <= 140; level += 13) {
      box(steel, [towerX,0,level], [10.9,10.9,0.22]);
      for (const y of [-5.55, 5.55]) {
        beam(steel, [towerX-5.45,y,level+1.05], [towerX+5.45,y,level+1.05], 0.08);
        for (const x of [-5.45,-2.7,0,2.7,5.45]) {
          beam(steel, [towerX+x,y,level], [towerX+x,y,level+1.05], 0.08);
        }
      }
    }
    for (const side of [-1,1]) {
      const arm = [];
      for (const z of [0,1.9]) {
        beam(arm, [0,0,z], [-17,side*2.8,z], 1.43, 0.84);
        beam(arm, [-17,side*2.8,z], [-28,side*5.5,z], 0.88, 0.65);
      }
      for (let x = -2; x >= -26; x -= 4) {
        const y = -x * side * 0.18;
        beam(arm, [x,y,0], [x-3,y+side*0.6,1.9], 0.24);
      }
      arms.push(arm);
    }
    for (const [x,y] of [[-82,-18],[-88,1],[-95,18]]) {
      box(dark, [x,y,2.2], [7,4,4.4]);
      box(steel, [x+3,y,4.55], [3.5,2.7,0.3]);
    }
    for (const [x,y] of [[-53,24],[-53,42],[-69,24],[-69,42]]) {
      lathe(steel, [[0,0.06],[0.17,5.1],[10,5.1],[12,0.09]], x, y, 32);
      lathe(dark, [[0.55,5.14],[0.65,5.14],[0.72,5.1]], x, y, 32);
      beam(steel,[x,y,11.8],[x,y,14.8],0.15);
    }
    for (const y of [20,42]) beam(steel, [-75,y,2.6], [-34,y,2.6], 0.31);
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      const x = 4.53 * Math.cos(angle), y = 4.53 * Math.sin(angle);
      box(stagingRing, [x,y,-34.9], [0.30,1.45,1.65],
        [[Math.cos(angle),Math.sin(angle),0],[-Math.sin(angle),Math.cos(angle),0],[0,0,1]]);
    }
    lathe(booster, [[-36.2,4.52],[-34.5,4.52],[-32.8,4.46],[29,4.46],[35.5,4.76],[36.2,4.76]]);
    lathe(booster, [[35.7,4.76],[35.9,0.06]]);
    for (let i = 0; i < 4; i++) {
      const angle = i * Math.PI / 2;
      const normal = [Math.cos(angle), Math.sin(angle), 0];
      const tangent = [-normal[1], normal[0], 0];
      const axial = [0, 0, 1];
      const frame = [normal, tangent, axial];
      const anchor = add(scale(normal, 5.27), [0, 0, -30.3]);
      for (const offset of [-1.22, 1.22]) {
        box(boosterDetails, add(anchor, scale(tangent, offset)), [2.04, 0.17, 2.63], frame);
      }
      for (const z of [-1.22, 1.22]) {
        box(boosterDetails, add(anchor, scale(axial, z)), [2.04, 2.53, 0.17], frame);
      }
      for (let cell = -2; cell <= 2; cell++) {
        box(boosterDetails, add(anchor, scale(tangent, cell * 0.40)), [1.96, 0.08, 2.38], frame);
        box(boosterDetails, add(anchor, scale(axial, cell * 0.40)), [1.96, 2.38, 0.08], frame);
      }
      const chineAngle = angle + Math.PI / 4;
      const chine = [Math.cos(chineAngle), Math.sin(chineAngle), 0];
      const chineTangent = [-chine[1], chine[0], 0];
      box(boosterDetails, add(scale(chine, 4.43), [0,0,3]), [0.23,0.36,33.3], [chine,chineTangent,axial]);
    }
    for (const [ring, [count, radius]] of [[3,0.9],[10,2.24],[20,3.73]].entries()) for (let i = 0; i < count; i++) {
      const x = radius * Math.cos(i * 2 * Math.PI / count);
      const y = radius * Math.sin(i * 2 * Math.PI / count);
      lathe(booster, [[35.6,0.20],[36.6,0.40],[36.8,0.38]], x, y, 6);
      lathe(boosterFire[ring], [[36.6,0.32],[38.0,0.42],[45.0,0.24],[55.0,0.018]], x, y, 6);
    }
    const part = (vertices, color, material = 4) =>
      ({mesh: meshGeometry(new Float32Array(vertices)), color, material});
    const towerBody = part(tower,[0.48,0.53,0.58]);
    const towerPlatforms = part(steel,[0.68,0.70,0.72]);
    return {
      terrain: part(terrain,[0.27,0.30,0.27],11),
      site: [part(water,[0.12,0.26,0.30],10), part(marsh,[0.28,0.28,0.26],9), part(pad,[0.51,0.51,0.48],9),
        part(dotted,[0.73,0.62,0.33]), part(dark,[0.23,0.24,0.26]), towerBody, towerPlatforms],
      shadowCasters: [towerBody, towerPlatforms],
      arms: arms.map(mesh => part(mesh,[0.45,0.55,0.62])),
      stagingRing: part(stagingRing,[0.40,0.43,0.46]),
      booster: part(booster,[0.69,0.72,0.77]),
      boosterDetails: part(boosterDetails,[0.38,0.43,0.48]),
      exhaust: boosterFire.map(ring => part(ring,[1,0.73,0.42])),
    };
  }
  const launchHardware = buildLaunchHardware();
  const launchTerrainTexture = gl.createTexture();
  const launchTerrainImage = new Image();
  let launchTerrainReady = false;
  launchTerrainImage.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, launchTerrainTexture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, launchTerrainImage);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    launchTerrainReady = true;
  };
  launchTerrainImage.src = "data:image/jpeg;base64,__LAUNCH_TERRAIN__";
  const atmosphereProgram = gl.createProgram();
  gl.attachShader(atmosphereProgram, shader(gl.VERTEX_SHADER, `#version 300 es
    out vec2 screen;
    void main() {
      screen = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
      gl_Position = vec4(screen, 0.0, 1.0);
    }
  `));
  gl.attachShader(atmosphereProgram, shader(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float;
    in vec2 screen;
    uniform vec3 cameraRight, cameraUp, cameraForward, localUp, sun;
    uniform vec2 focal;
    uniform float haze;
    uniform bool cloudPass;
    uniform vec3 weatherCamera, weatherSite, weatherEast, weatherNorth;
    uniform float earthRadius, weatherTime, cloudAmount;
    uniform vec4 cloudLayers[3];
    out vec4 color;
    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float noise(vec2 p) {
      vec2 cell = floor(p), f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(cell), hash(cell + vec2(1, 0)), u.x),
                 mix(hash(cell + vec2(0, 1)), hash(cell + vec2(1, 1)), u.x), u.y);
    }
    float shellHit(vec3 ray, float radius) {
      float along = dot(weatherCamera, ray);
      float offset = dot(weatherCamera, weatherCamera) - radius * radius;
      float discriminant = along * along - offset;
      if (discriminant < 0.0) return -1.0;
      float root = sqrt(discriminant);
      return offset < 0.0 ? -along + root : -along - root;
    }
    vec4 weatherClouds(vec3 ray) {
      vec4 result = vec4(0);
      float ground = shellHit(ray, earthRadius);
      for (int layer = 0; layer < 3; ++layer) {
        int index = dot(ray, weatherCamera) >= 0.0 ? 2 - layer : layer;
        vec4 cloud = cloudLayers[index];
        if (cloud.y <= 0.001) continue;
        float distance = shellHit(ray, earthRadius + cloud.x);
        if (distance <= 0.0 || (ground > 0.0 && distance > ground)) continue;
        vec3 relative = weatherCamera + ray * distance - weatherSite;
        vec2 local = vec2(dot(relative, weatherEast), dot(relative, weatherNorth));
        float region = 1.0 - smoothstep(140.0, 330.0, length(local));
        vec2 drift = cloud.zw * weatherTime * 0.001;
        vec2 p = (local - drift) / (2.6 + 1.5 * float(index));
        float field = 0.68 * noise(p) + 0.24 * noise(p * 2.8) + 0.08 * noise(p * 7.3);
        float crossing = smoothstep(0.05, 0.45, abs(length(weatherCamera) - earthRadius - cloud.x));
        float alpha = smoothstep(0.81 - 0.57 * cloud.y, 0.95 - 0.57 * cloud.y, field) * region * crossing * 0.86;
        vec3 light = mix(vec3(0.48, 0.57, 0.68), vec3(0.95, 0.95, 0.92), field);
        result.rgb = light * alpha + result.rgb * (1.0 - alpha);
        result.a = alpha + result.a * (1.0 - alpha);
      }
      return vec4(result.rgb / max(0.001, result.a), result.a * cloudAmount);
    }
    void main() {
      vec3 ray = normalize(cameraForward + cameraRight * (screen.x / focal.x) + cameraUp * (screen.y / focal.y));
      if (cloudPass) {
        color = weatherClouds(ray);
        return;
      }
      float height = max(0.0, dot(ray, localUp));
      float horizon = exp(-height * 6.0);
      float sunward = max(0.0, dot(ray, sun));
      vec3 air = mix(vec3(0.14, 0.34, 0.57), vec3(0.58, 0.69, 0.75), horizon);
      air += vec3(0.29, 0.19, 0.08) * (0.36 * pow(sunward, 6.0) + pow(sunward, 46.0));
      color = vec4(mix(vec3(0.018, 0.024, 0.046), air, haze), 1.0);
    }
  `));
  gl.linkProgram(atmosphereProgram);
  if (!gl.getProgramParameter(atmosphereProgram, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(atmosphereProgram));
  }
  const atmosphereUniforms = Object.fromEntries(["cameraRight", "cameraUp", "cameraForward", "localUp", "sun",
    "focal", "haze", "cloudPass", "weatherCamera", "weatherSite", "weatherEast", "weatherNorth", "earthRadius",
    "weatherTime", "cloudAmount", "cloudLayers"].map(name => [name, gl.getUniformLocation(atmosphereProgram, name)]));
  const atmosphereVao = gl.createVertexArray();
  function launchSun(launch) {
    const east = launch.siteRotation.slice(0, 3);
    const up = launch.siteRotation.slice(6, 9);
    return unit(add(scale(east, 0.43), add(scale(launch.north, 0.68), scale(up, 0.54))));
  }
  function drawLaunchAtmosphere(launch, right, up, forward, focal, haze, weatherCamera) {
    gl.useProgram(atmosphereProgram);
    gl.bindVertexArray(atmosphereVao);
    gl.uniform3fv(atmosphereUniforms.cameraRight, right);
    gl.uniform3fv(atmosphereUniforms.cameraUp, up);
    gl.uniform3fv(atmosphereUniforms.cameraForward, forward);
    gl.uniform3fv(atmosphereUniforms.localUp, launch.up);
    gl.uniform3fv(atmosphereUniforms.sun, launchSun(launch));
    gl.uniform2f(atmosphereUniforms.focal, 2 * focal / canvas.width, 2 * focal / canvas.height);
    gl.uniform1f(atmosphereUniforms.haze, haze);
    gl.uniform1i(atmosphereUniforms.cloudPass, Boolean(weatherCamera));
    if (weatherCamera) {
      const origin = center(earth.index);
      gl.uniform3fv(atmosphereUniforms.weatherCamera, scale(subtract(weatherCamera, origin), kmPerAu));
      gl.uniform3fv(atmosphereUniforms.weatherSite, scale(subtract(launch.site, origin), kmPerAu));
      gl.uniform3fv(atmosphereUniforms.weatherEast, launch.siteRotation.slice(0, 3));
      gl.uniform3fv(atmosphereUniforms.weatherNorth, launch.north);
      gl.uniform1f(atmosphereUniforms.earthRadius, positions[earth.index * 4 + 3] * kmPerAu);
      gl.uniform1f(atmosphereUniforms.weatherTime, launchElapsed);
      gl.uniform1f(atmosphereUniforms.cloudAmount, haze);
      gl.uniform4fv(atmosphereUniforms.cloudLayers, launchWeather.clouds);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (weatherCamera) gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
  }

  const plumeProgram = gl.createProgram();
  gl.attachShader(plumeProgram, shader(gl.VERTEX_SHADER, `#version 300 es
    layout(location = 0) in vec4 cloud;
    layout(location = 1) in vec4 tint;
    uniform vec3 right, up, forward;
    uniform vec2 focal;
    uniform float nearDistance;
    out vec2 uv;
    out vec4 pigment;
    flat out float seed;
    void main() {
      uv = vec2((gl_VertexID & 1) == 0 ? -1.0 : 1.0, gl_VertexID < 2 ? -1.0 : 1.0);
      float depth = dot(cloud.xyz, forward);
      vec2 position = vec2(dot(cloud.xyz, right), dot(cloud.xyz, up)) + uv * cloud.w;
      gl_Position = vec4(position * focal, 2.0 * nearDistance - depth, depth);
      pigment = tint;
      seed = float(gl_InstanceID);
    }
  `));
  gl.attachShader(plumeProgram, shader(gl.FRAGMENT_SHADER, `#version 300 es
    precision mediump float;
    in vec2 uv;
    in vec4 pigment;
    flat in float seed;
    uniform bool vacuum;
    out vec4 color;
    void main() {
      if (vacuum) {
        float rr = dot(uv, uv);
        float haze = exp(-3.9 * rr) * (1.0 - smoothstep(0.36, 1.0, rr));
        color = vec4(pigment.rgb, pigment.a * haze);
        return;
      }
      vec2 p = uv * 4.2;
      float scallop = sin(p.x * 2.2 + seed) * sin(p.y * 1.65 - seed) * 0.11
        + sin(p.y * 3.8 + p.x * 2.6) * 0.045;
      float coverage = 1.0 - smoothstep(0.17, 0.98, length(uv) + scallop);
      float light = 0.78 + 0.22 * smoothstep(-0.95, 0.70, uv.y + uv.x * 0.22);
      color = vec4(pigment.rgb * light, pigment.a * coverage * coverage);
    }
  `));
  gl.linkProgram(plumeProgram);
  if (!gl.getProgramParameter(plumeProgram, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(plumeProgram));
  const plumeUniforms = Object.fromEntries(["right", "up", "forward", "focal", "nearDistance", "vacuum"]
    .map(name => [name, gl.getUniformLocation(plumeProgram, name)]));
  const plumeVao = gl.createVertexArray();
  const plumeBuffer = gl.createBuffer();
  const plumeData = new Float32Array(512 * 8);
  gl.bindVertexArray(plumeVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, plumeBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, plumeData.byteLength, gl.DYNAMIC_DRAW);
  for (let slot = 0; slot < 2; slot++) {
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, 4, gl.FLOAT, false, 32, slot * 16);
    gl.vertexAttribDivisor(slot, 1);
  }
  gl.bindVertexArray(null);

  const cloudRandom = seed => {
    const value = Math.sin(seed * 91.731 + 7.132) * 43758.5453;
    return value - Math.floor(value);
  };

  function drawLaunchExhaust(view) {
    const {launch, position, forward, verticalAxis, shipPosition} = view;
    const right = cameraRight(forward, verticalAxis), up = cross(right, forward);
    const nose = scale(view.orientation.slice(6, 9), -1);
    const localUp = launch.siteRotation.slice(6, 9);
    const east = launch.siteRotation.slice(0, 3);
    const north = launch.siteRotation.slice(3, 6);
    const particles = [];
    const atmosphere = 1 - vacuumFraction(view);
    const smoke = [0.79, 0.82, 0.82], steam = [0.90, 0.92, 0.92];
    function cloud(origin, offsetMeters, radius, color, alpha) {
      if (alpha <= 0 || radius <= 0 || atmosphere === 0) return;
      const relative = add(subtract(origin, position), scale(offsetMeters, 0.001 / kmPerAu));
      const depth = dot(relative, forward);
      if (depth < 0.0005 / kmPerAu) return;
      particles.push({depth, values: [...relative, radius * 0.001 / kmPerAu, ...color, alpha * atmosphere]});
    }

    if (launch.altitude < 2.5) {
      const ignition = smooth((launchElapsed - 7) / 0.9);
      const fade = 1 - smooth((launch.altitude - 0.6) / 1.9);
      for (let i = 0; i < 102; i++) {
        const angle = 2 * Math.PI * cloudRandom(i * 3);
        const age = (cloudRandom(i * 3 + 1) + launchElapsed * (ignition ? 0.19 : 0.38)) % 1;
        const radius = (ignition ? 11 + 128 * age : 5 + 13 * age) * (0.72 + cloudRandom(i * 3 + 2) * 0.55);
        const drift = add(scale(east, Math.cos(angle) * radius + 26 * age * ignition),
          scale(north, Math.sin(angle) * radius));
        const offset = add(drift, scale(localUp, 2.5 + (ignition ? 18 : 6) * age * cloudRandom(i + 808)));
        cloud(launch.site, offset, (2 + age * 31 * ignition) * (0.64 + cloudRandom(i + 1043) * 0.62),
          steam, fade * (0.07 + 0.21 * ignition) * Math.sin(Math.PI * age));
      }
    }
    const engines = launchEngines(launch.seconds);
    const firing = engines.upper || (engines.booster && launch.seconds < launchEvents.staging);
    if (firing) {
      const staging = engines.upper;
      const length = staging ? 36 + 170 * smooth((launch.altitude - 56) / 120) : 22 + 90 * smooth(launch.altitude / 70);
      const cloudCount = staging ? 75 : 88;
      const axialOrigin = staging ? 25.8 : 98.7;
      const force = pose.maneuver?.thrust;
      const thrustAxis = force && dot(force, nose) > 0 ? turnToward(nose, unit(force), 0.15) : nose;
      const jetSide = cameraRight(thrustAxis, localUp);
      const jetUp = cross(jetSide, thrustAxis);
      for (let i = 0; i < cloudCount; i++) {
        const age = (cloudRandom(i + 131) + launchElapsed * (staging ? 1.85 : 2.4)) % 1;
        const angle = cloudRandom(i + 201) * 2 * Math.PI;
        const spread = (2 + 10 * age + (staging ? 8 : 0) * age) * cloudRandom(i + 321);
        const offset = add(add(scale(nose, -axialOrigin), scale(thrustAxis, -length * age)), add(
          scale(jetSide, Math.cos(angle) * spread), scale(jetUp, Math.sin(angle) * spread)));
        const hot = age < 0.44;
        const tint = hot ? (staging ? [1.0, 0.77, 0.48] : [1.0, 0.66, 0.32]) : smoke;
        cloud(shipPosition, offset, (2.7 + age * (staging ? 17 : 10)) * (0.75 + cloudRandom(i + 512) * 0.5),
          tint, (1 - age) * (hot ? 0.46 : 0.18));
      }
    }
    if (launch.separation > 0 && launch.separation < 11) {
      const shock = smooth(launch.separation / 1.8);
      for (let i = 0; i < 24; i++) {
        const angle = cloudRandom(i + 701) * 2 * Math.PI;
        const spread = 4 + 37 * shock * cloudRandom(i + 1000);
        const offset = add(scale(nose, -26 - 24 * shock), add(
          scale(right, spread * Math.cos(angle)), scale(up, spread * Math.sin(angle))));
        cloud(shipPosition, offset, 3 + 8 * shock, [1.0, 0.76, 0.46],
          0.24 * shock * (1 - smooth((launch.separation - 2) / 9)));
      }
    }
    paintExhaust(view, particles, false);
  }

  function vacuumFraction(view) {
    const altitude = view.launch?.altitude ??
      (Math.hypot(...subtract(view.shipPosition, center(earth.index))) - positions[earth.index * 4 + 3]) * kmPerAu;
    return smooth((altitude - 18) / 60);
  }

  function addVacuumPlume(particles, view, origin, orientation, outlet, length, spread, power, color, axisOverride) {
    const metersToAu = 0.001 / kmPerAu;
    const transform = ([x, y, z]) => [
      x * orientation[0] + y * orientation[3] + z * orientation[6],
      x * orientation[1] + y * orientation[4] + z * orientation[7],
      x * orientation[2] + y * orientation[5] + z * orientation[8],
    ];
    const axis = axisOverride ?? transform(outlet.axis);
    const mouth = add(subtract(origin, view.position), scale(transform(outlet.mount), metersToAu));
    const core = mix(color, [0.98, 0.99, 1.0], 0.62);
    for (let i = 0; i < 14; i++) {
      const t = (i / 13) ** 1.28;
      const distance = length * t;
      const relative = add(mouth, scale(axis, distance * metersToAu));
      const depth = dot(relative, view.forward);
      if (depth <= 0.0005 / kmPerAu) continue;
      const radius = (outlet.radius + distance * spread) * metersToAu;
      const alpha = power * (1 - t) ** 2;
      particles.push({depth, values: [...relative, radius * 1.45, ...color, 0.32 * alpha]});
      if (t < 0.34) particles.push({depth, values: [...relative, radius * 0.43, ...core, 0.85 * alpha * (1 - t / 0.34)]});
    }
  }

  function paintExhaust(view, particles, vacuum) {
    if (!particles.length) return;
    particles.sort((a, b) => b.depth - a.depth);
    particles.forEach(({values}, index) => plumeData.set(values, index * 8));
    const {forward, verticalAxis} = view;
    const right = cameraRight(forward, verticalAxis), up = cross(right, forward);
    gl.useProgram(plumeProgram);
    gl.uniform1i(plumeUniforms.vacuum, vacuum ? 1 : 0);
    gl.bindVertexArray(plumeVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, plumeBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, plumeData.subarray(0, particles.length * 8));
    gl.uniform3fv(plumeUniforms.forward, forward);
    gl.uniform3fv(plumeUniforms.right, right);
    gl.uniform3fv(plumeUniforms.up, up);
    const focal = Math.min(canvas.width, canvas.height) * 0.85;
    gl.uniform2f(plumeUniforms.focal, 2 * focal / canvas.width, 2 * focal / canvas.height);
    gl.uniform1f(plumeUniforms.nearDistance, 0.0005 / kmPerAu);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, vacuum ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.CULL_FACE);
    gl.depthMask(false);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, particles.length);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
  }

  const starProgram = gl.createProgram();
  gl.attachShader(starProgram, shader(gl.VERTEX_SHADER, `#version 300 es
    layout(location = 0) in vec3 direction;
    layout(location = 1) in float brightness;
    layout(location = 2) in vec3 tint;
    layout(location = 3) in vec4 astrometry;
    uniform vec3 right;
    uniform vec3 up;
    uniform vec3 forward;
    uniform vec2 focal;
    uniform float pixelRatio;
    uniform float nearDistance;
    uniform float elapsedYears;
    uniform vec3 observer;
    uniform float skyVisibility;
    out vec4 light;
    void main() {
      vec3 apparent = direction + astrometry.xyz * elapsedYears - observer * astrometry.w;
      float depth = dot(apparent, forward);
      float clipDepth = nearDistance > 0.0 ? 2.0 * nearDistance - depth : 0.0;
      gl_Position = vec4(dot(apparent, right) * focal.x, dot(apparent, up) * focal.y, clipDepth, depth);
      bool satellite = nearDistance > 0.0;
      gl_PointSize = pixelRatio * (satellite ? 1.18 + 1.5 * brightness : 1.55 + 2.5 * brightness);
      light = vec4(tint, clamp(brightness * skyVisibility, 0.0, 1.0));
    }
  `));
  gl.attachShader(starProgram, shader(gl.FRAGMENT_SHADER, `#version 300 es
    precision mediump float;
    in vec4 light;
    out vec4 color;
    void main() {
      vec2 p = 2.0 * gl_PointCoord - 1.0;
      float falloff = 1.0 - smoothstep(0.0, 1.0, dot(p, p));
      color = vec4(light.rgb, light.a * falloff * falloff);
    }
  `));
  gl.linkProgram(starProgram);
  if (!gl.getProgramParameter(starProgram, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(starProgram));
  const starUniforms = Object.fromEntries(
    ["right", "up", "forward", "focal", "pixelRatio", "nearDistance", "elapsedYears", "observer", "skyVisibility"]
      .map(name => [name, gl.getUniformLocation(starProgram, name)])
  );
  const stars = Uint8Array.from(atob("__STARS__"), character => character.charCodeAt(0));
  const starStride = 7 * 4;
  function lightGeometry() {
    const vao = gl.createVertexArray();
    const buffer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const [location, length, offset] of [[0, 3, 0], [1, 1, 12], [2, 3, 16]]) {
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, length, gl.FLOAT, false, starStride, offset);
    }
    return {vao, buffer};
  }
  const starGeometry = lightGeometry();
  const satelliteGeometry = lightGeometry();
  const catalogLights = new Float32Array(metadata.satellites.workerCount * 7);
  gl.bufferData(gl.ARRAY_BUFFER, catalogLights.byteLength, gl.DYNAMIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, starGeometry.buffer);
  const lightCapacity = metadata.planets.length + metadata.stations.length;
  gl.bufferData(gl.ARRAY_BUFFER, stars.byteLength + lightCapacity * starStride, gl.DYNAMIC_DRAW);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, stars);
  const starMotions = Uint8Array.from(atob("__STAR_MOTIONS__"), character => character.charCodeAt(0));
  gl.bindVertexArray(starGeometry.vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, starMotions.byteLength + lightCapacity * 16, gl.STATIC_DRAW);
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, starMotions);
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 4, gl.FLOAT, false, 16, 0);
  gl.vertexAttrib4f(3, 0, 0, 0, 0);

  const baseTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, baseTexture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
    new Uint8Array([255, 255, 255, 255]));
  for (const planet of metadata.planets) {
    if (!planetImages[planet.name]) continue;
    const image = new Image();
    image.addEventListener("load", () => {
      planet.texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, planet.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.generateMipmap(gl.TEXTURE_2D);
      if (animation === undefined) draw();
    });
    image.src = planetImages[planet.name];
  }
  // Keep the small embedded disk until the Moon is large enough to resolve relief.
  let lunarMaps, lunarGeometry, lunarRequested = false;
  function loadLunarMaps() {
    lunarRequested = true;
    const root = location.pathname.startsWith('/nebulae/flight/')
      ? '/lunar/lunar/' : 'https://astrarium.castalia.institute/lunar/lunar/';
    Promise.all(['moon.jpg', 'slopes.webp', 'height.png'].map(async file => {
      const image = new Image();
      image.crossOrigin = 'anonymous';
      image.src = root + file;
      await image.decode();
      if (image.width > gl.getParameter(gl.MAX_TEXTURE_SIZE)) {
        const small = document.createElement('canvas');
        small.width = gl.getParameter(gl.MAX_TEXTURE_SIZE);
        small.height = small.width / 2;
        small.getContext('2d').drawImage(image, 0, 0, small.width, small.height);
        return small;
      }
      return image;
    })).then(images => {
      lunarMaps = images.map(image => {
        const tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.generateMipmap(gl.TEXTURE_2D);
        return tex;
      });
      lunarGeometry = meshGeometry(sphereTriangles(6));
      if (animation === undefined) draw();
    }).catch(error => console.warn('Lunar relief unavailable', error));
  }
  const earthObservationTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, earthObservationTexture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  let observationDates = [];
  let loadingObservations = false;
  const imageryStatus = document.querySelector("#earth-imagery-status");
  const observationWidth = 2048, observationHeight = 1024;

  async function downloadEarthObservation(date) {
    const url = new URL("https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi");
    url.search = new URLSearchParams({
      SERVICE: "WMS", VERSION: "1.1.1", REQUEST: "GetMap", SRS: "EPSG:4326",
      BBOX: "-180,-90,180,90", WIDTH: observationWidth, HEIGHT: observationHeight,
      LAYERS: "VIIRS_NOAA21_CorrectedReflectance_TrueColor", STYLES: "", TIME: date,
      FORMAT: "image/png", TRANSPARENT: "TRUE",
    });
    const result = await fetch(url, {signal: AbortSignal.timeout(25000), cache: "reload"});
    if (!result.ok || !result.headers.get("Content-Type")?.startsWith("image/")) return null;
    const image = await createImageBitmap(await result.blob());
    try {
      if (image.width !== observationWidth || image.height !== observationHeight) return null;
      const layer = document.createElement("canvas");
      layer.width = image.width;
      layer.height = image.height;
      const context = layer.getContext("2d", {willReadFrequently: true});
      context.drawImage(image, 0, 0);
      const {width, height} = image;
      const frame = context.getImageData(0, 0, width, height);
      const pixels = frame.data;
      const edge = new Uint8Array(width * height);
      let covered = 0;
      // Some GIBS swaths return missing pixels as opaque black.
      for (let index = 0; index < edge.length; index++) {
        const i = index * 4;
        if (pixels[i+3] && Math.max(pixels[i], pixels[i+1], pixels[i+2]) > 6) {
          edge[index] = 7;
          covered++;
        }
      }
      if (covered < edge.length * 0.005) return null;
      for (let i = 0; i < edge.length; i++) {
        if (i % width) edge[i] = Math.min(edge[i], edge[i-1] + 1);
        if (i >= width) edge[i] = Math.min(edge[i], edge[i-width] + 1);
      }
      for (let i = edge.length - 1; i >= 0; i--) {
        if ((i + 1) % width) edge[i] = Math.min(edge[i], edge[i+1] + 1);
        if (i + width < edge.length) edge[i] = Math.min(edge[i], edge[i+width] + 1);
        pixels[4*i+3] = Math.round(pixels[4*i+3] * edge[i] / 7);
      }
      context.putImageData(frame, 0, 0);
      return {date, layer};
    } finally {
      image.close();
    }
  }

  async function refreshEarthImagery() {
    if (loadingObservations) return;
    loadingObservations = true;
    try {
      const now = Date.now();
      const dates = [1, 0].map(daysAgo => new Date(now - daysAgo * 86400000).toISOString().slice(0, 10));
      const results = await Promise.allSettled(dates.map(downloadEarthObservation));
      const observations = results.flatMap(result => result.status === "fulfilled" && result.value ? [result.value] : []);
      if (!observations.length || observations.at(-1).date < (observationDates.at(-1) ?? "")) return;
      const mosaic = document.createElement("canvas");
      mosaic.width = observationWidth;
      mosaic.height = observationHeight;
      const context = mosaic.getContext("2d");
      for (const {layer} of observations) context.drawImage(layer, 0, 0);
      gl.bindTexture(gl.TEXTURE_2D, earthObservationTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mosaic);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      observationDates = observations.map(({date}) => date);
      imageryStatus.textContent = `NASA GIBS · ${observationDates.join(" / ")} UTC`;
      awaken();
    } finally {
      loadingObservations = false;
    }
  }
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.depthFunc(gl.GREATER);
  gl.clearDepth(0);
  gl.clearColor(0.018, 0.024, 0.046, 1);

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ascentToOrbit = 5;
  const flybyEnd = 8;
  const earthRetreatEnd = 17;
  const earthPanStart = 14;
  const departureSeconds = 20;
  const kmPerAu = 149597870.7;
  const descentSeconds = 1.6;
  const surfaceSeconds = 6;
  const ascentSeconds = 2.4;
  const ascentStart = descentSeconds + surfaceSeconds;
  const tourLandingAt = (metadata.encounters.indexOf(metadata.tourLanding) + 0.73) / metadata.encounters.length;
  const [siteX, siteY, siteZ] = metadata.satellites.starbaseDirection;
  const earthRotationAtEpoch = Math.atan2(0.917482 * siteY - 0.397777 * siteZ, siteX) / (2 * Math.PI)
    + 97.1544 / 360;
  const wallClockDays = () => (Date.now() - metadata.satellites.epochMillis) / 86400000;
  // Flight 14 webcast milestones from Starship Space Program. MECO leads separation in this model.
  const launchEvents = {maxQ: 69, boosterCutoff: 137, staging: 139.267, boostbackStart: 151,
    boostbackEnd: 176, upperCutoff: 508};
  const ascentMilestones = [
    [-3, "Engine ignition"], [0, "Liftoff"], [launchEvents.maxQ, "Max Q"],
    [launchEvents.boosterCutoff, "Super Heavy MECO"], [launchEvents.staging, "Hot staging"],
    [launchEvents.boostbackStart, "Super Heavy boostback"], [launchEvents.boostbackEnd, "Boostback cutoff"],
    [launchEvents.upperCutoff, "Starship SECO"],
  ];
  function missionClock(seconds) {
    const magnitude = seconds < 0 ? Math.ceil(-seconds) : Math.floor(seconds);
    return `T${seconds < 0 ? "−" : "+"}${String(Math.floor(magnitude / 60)).padStart(2, "0")}:${String(magnitude % 60).padStart(2, "0")}`;
  }
  function launchEngines(seconds) {
    const boosterRings = launchElapsed < 7 ? 0 : seconds < launchEvents.boosterCutoff ? 3 :
      seconds < launchEvents.staging ? 1 : launchDynamics?.booster?.firing ? 2 : 0;
    const upper = seconds >= launchEvents.staging && seconds < launchEvents.upperCutoff;
    return {boosterRings, booster: [0, 3, 13, 33][boosterRings], upper};
  }
  const countdownSeconds = 10;
  const departureSecondsAfterLaunch = 530;
  const launchDuration = countdownSeconds + departureSecondsAfterLaunch;
  const quickLaunchRate = 4;
  const launchPaceTaper = 12;
  const launchPole = [0, 0.397777, 0.917482];
  const earthSpinRate = 2 * Math.PI * 1.0027378 / 86400;
  const launchSecondsAt = elapsed => Math.max(0, elapsed - countdownSeconds);
  const transferDuration = 7;
  const attitudeTransferDuration = 10;
  const attitudeDuration = 5.5;
  const transferClockRate = 24;
  const auPerLightYear = 63241.077;
  const easeMotion = t => t ** 3 * (10 + t * (-15 + 6 * t));
  const destinationDirection = (() => {
    const ra = missionDestination.ra * Math.PI / 180, dec = missionDestination.dec * Math.PI / 180;
    const y = Math.sin(ra) * Math.cos(dec), z = Math.sin(dec);
    return [Math.cos(ra) * Math.cos(dec), 0.917482 * y + 0.397777 * z, -0.397777 * y + 0.917482 * z];
  })();
  let days = liveMode ? wallClockDays() : 0;
  updatePositions(days);
  let launchElapsed = liveMode || reducedMotion ? launchDuration : 0;
  let transferElapsed = liveMode || reducedMotion ? (deepSkyMission ? attitudeTransferDuration : transferDuration) : 0;
  let departureElapsed = liveMode || reducedMotion ? departureSeconds : ascentToOrbit;
  let progress = reducedMotion ? 0.25 : 0;
  let launchDynamics;
  let pose = liveMode ? livePose() : reducedMotion && !deepSkyMission ? guided(progress) : launchState().pose;
  let previous;
  let animation;
  let manual = false;
  let nearestIndex = -1;
  let reference = -1;
  let landing;
  let tourStopStarted = false;
  let throttle = 1;
  let velocity = [0, 0, 0];
  let roll = 0;
  let powered = false;
  let liftRemaining = 0;
  const maxThrust = 0.018;
  const timeRates = [1, 10, 60, 600, 3600];
  let timeRateIndex = 2;
  let pointer;
  let lastTap = -Infinity;
  const held = new Set();
  const bridge = document.querySelector("#bridge");
  const bridgeCanvas = document.querySelector("#bridge-mesh");
  const exteriorButton = document.querySelector("#bridge-exterior");
  const exteriorPreview = document.querySelector("#exterior-preview");
  const exteriorContext = exteriorPreview.getContext("2d");
  const routePreview = document.querySelector("#route-preview");
  const routeContext = routePreview.getContext("2d");
  const dashboardPreview = document.querySelector("#dashboard-preview");
  const dashboardContext = dashboardPreview.getContext("2d");
  const focusDialog = document.querySelector("#focus-display");
  const focusImage = document.querySelector("#focus-display-image");
  const focusContext = focusImage.getContext("2d", {alpha: false});
  let focusedDisplay, nextFocusFrame = 0;
  let nextRouteFrame = 0;
  const routeHistory = [];
  const chairButton = document.querySelector("#bridge-chair");
  const feedButtons = Array.from(bridge.querySelectorAll("[data-feed]"));
  const bridgeMode = document.querySelector("#bridge-mode");
  const bridgeSpeed = document.querySelector("#bridge-speed");
  const bridgeThrottle = document.querySelector("#bridge-throttle");
  const bridgeClock = document.querySelector("#bridge-clock");
  const bridgeClockLabel = document.querySelector("#bridge-clock-label");
  const flightModeButton = document.querySelector("#bridge-flight-mode");
  const flightControls = document.querySelector("#flight-controls");
  const telemetryReadouts = ["altitude", "vertical", "pitch", "mach", "acceleration", "engines"]
    .map(name => document.querySelector(`#telemetry-${name}`));
  const hudHeading = document.querySelector("#hud-heading");
  const hudFeed = document.querySelector("#hud-feed");
  const hud = document.querySelector(".viewscreen-hud");
  const pilotingHud = document.querySelector("#piloting-hud");
  const hudButton = document.querySelector("#toggle-hud");
  const viewportData = document.querySelector("#viewport-data");
  const viewportDataButton = document.querySelector("#toggle-viewport-data");
  const viewportClockLabel = document.querySelector("#viewport-clock-label");
  const missionMilestones = document.querySelector("#mission-milestones");
  const missionAscentProgress = document.querySelector("#mission-ascent-progress");
  const missionCurrent = document.querySelector("#mission-current");
  const missionUpcoming = document.querySelector("#mission-upcoming");
  const viewportReadouts = ["speed", "altitude", "engines", "clock", "vertical", "pitch", "mach",
    "acceleration", "nav", "throttle", "booster", "ship"].map(name => document.querySelector(`#viewport-${name}`));
  const stageReadouts = [document.querySelector("#viewport-booster-row"),
    document.querySelector("#viewport-ship-row")];
  const tourFromBridge = mode.get("view") !== "exterior" &&
    (missionDestination.id !== "carina" || mode.get("view") === "interior");
  let captainStation = mode.get("seat") === "captain" || (!liveMode && tourFromBridge);
  let chairPosition = Number(captainStation);
  let cabinYaw = 0, cabinPitch = 0;
  let chaseYaw = 0, chasePitch = 0;
  let bridgeOpen = mode.get("bridge") === "1" || captainStation;
  let viewscreenFeed = "viewport";
  let nextBridgeReadout = 0;
  let bridgeModel;
  let bridgeLoading;
  let exteriorVisible = true;
  let nextExteriorFrame = 0;
  let orionFrame, orionState, orionImage, orionTimeout, gaiaReadyAt;
  let cruiseElapsed = 0;
  let departureState;
  let angularVelocity = [0, 0, 0];
  let previousHeading;
  let missionElapsed = reducedMotion && !liveMode ? launchDuration : 0;
  let quickPlayback = mode.get("pace") === "3min";
  let launchPlaybackRate = quickPlayback && deepSkyMission ? quickLaunchRate : 1;
  let launchWeather;
  const pressureLevels = [1000, 925, 850, 700, 600, 500, 400, 300, 250, 200, 100, 50];

  async function refreshLaunchWeather() {
    if (liveMode || launchElapsed >= launchDuration) return;
    const fields = ["temperature", "geopotential_height", "cloud_cover", "wind_speed", "wind_direction"];
    const query = new URLSearchParams({
      latitude: "25.9962", longitude: "-97.1544", timeformat: "unixtime", wind_speed_unit: "ms",
      current: "temperature_2m,surface_pressure,wind_speed_10m,wind_direction_10m,cloud_cover_low,cloud_cover_mid,cloud_cover_high",
      hourly: pressureLevels.flatMap(pressure => fields.map(field => `${field}_${pressure}hPa`)).join(","),
      forecast_hours: "2",
    });
    try {
      const response = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`, {signal: AbortSignal.timeout(8000)});
      if (!response.ok) return;
      const {current, hourly, elevation} = await response.json();
      if (![current.time, current.temperature_2m, current.surface_pressure, current.wind_speed_10m,
        current.wind_direction_10m].every(Number.isFinite)) return;
      if (Math.abs(Date.now() / 1000 - current.time) > 3600 || launchWeather?.time === current.time) return;
      const [before, after] = hourly.time;
      const fraction = after > before ? Math.min(1, Math.max(0, (current.time - before) / (after - before))) : 0;
      const sample = (field, pressure) => {
        const [a, b] = hourly[`${field}_${pressure}hPa`] ?? [];
        if (!Number.isFinite(a)) return b;
        if (!Number.isFinite(b)) return a;
        const delta = field === "wind_direction" ? ((b - a + 540) % 360) - 180 : b - a;
        return a + fraction * delta;
      };
      const air = (altitude, pressure, celsius, speed, direction, cover = 0) => {
        const temperature = 273.15 + celsius;
        const radians = direction * Math.PI / 180;
        return {altitude, density: pressure * 100 / (287.05 * temperature * 1.225), temperature,
          east: -speed * Math.sin(radians), north: -speed * Math.cos(radians), cover};
      };
      const profile = [air(0, current.surface_pressure, current.temperature_2m, current.wind_speed_10m, current.wind_direction_10m)];
      for (const pressure of pressureLevels) {
        const values = fields.map(field => sample(field, pressure));
        if (!values.every(Number.isFinite)) continue;
        const [temperature, height, cover, speed, direction] = values;
        const altitude = (height - (elevation ?? 0)) / 1000;
        if (altitude <= profile.at(-1).altitude) continue;
        profile.push(air(altitude, pressure, temperature, speed, direction, cover));
      }
      const clouds = ["low", "mid", "high"].flatMap((band, index) => {
        const edges = [0.15, 2.1, 6.2, 15];
        let layer;
        for (const point of profile) {
          if (point.altitude >= edges[index] && point.altitude < edges[index + 1] &&
            (!layer || point.cover > layer.cover)) layer = point;
        }
        const coverage = Math.min(1, Math.max(0, (current[`cloud_cover_${band}`] ?? 0) / 100));
        return [layer?.cover > 0 ? layer.altitude : [1.1, 3.8, 8.7][index], coverage,
          layer?.east ?? profile[0].east, layer?.north ?? profile[0].north];
      });
      launchWeather = {profile, clouds, time: current.time, received: performance.now()};
      awaken();
    } catch {
      // Retain the last valid profile or use the standard atmosphere.
    }
  }

  function launchAir(altitude) {
    const nominal = {density: Math.exp(-altitude / 7.5), temperature: Math.max(216.65, 288.15 - 6.5 * altitude),
      east: 0, north: 0};
    if (!launchWeather) return nominal;
    const {profile, received} = launchWeather;
    const index = profile.findIndex(point => point.altitude > altitude);
    const a = profile[index < 0 ? profile.length - 1 : index - 1];
    const b = profile[index] ?? a;
    const above = Math.max(0, altitude - b.altitude);
    const t = a === b ? 0 : (altitude - a.altitude) / (b.altitude - a.altitude);
    const weight = smooth((performance.now() - received) / 2000) * Math.exp(-above / 4);
    const blend = field => nominal[field] + (a[field] + t * (b[field] - a[field]) - nominal[field]) * weight;
    const density = a.density * (b.density / a.density) ** t * Math.exp(-above / 7.5);
    return {density: nominal.density + (density - nominal.density) * weight,
      temperature: blend("temperature"), east: blend("east"), north: blend("north")};
  }

  function airRelativeVelocity(velocity, position, up, air) {
    const east = unit(cross(launchPole, up));
    const north = cross(up, east);
    const wind = scale(add(scale(east, air.east), scale(north, air.north)), 0.001);
    return subtract(velocity, add(scale(cross(launchPole, position), earthSpinRate), wind));
  }

  function prepareOrion() {
    if (!deepSkyMission || orionFrame) return;
    orionFrame = document.createElement("iframe");
    orionFrame.id = "orion-renderer";
    orionFrame.title = `${missionDestination.name} renderer`;
    orionFrame.tabIndex = -1;
    orionFrame.setAttribute("aria-hidden", "true");
    orionFrame.src = `deep-sky.html?target=${missionDestination.id}&embed=starship&v=sky-hover`;
    document.body.append(orionFrame);
  }

  function resetOrion() {
    orionState = orionImage = orionTimeout = gaiaReadyAt = undefined;
    cruiseElapsed = 0;
    departureState = launchDynamics = previousHeading = undefined;
    angularVelocity = [0, 0, 0];
    missionElapsed = 0;
    missionPhaseStarts.clear();
    lastMissionStep = -1;
    if (deepSkyMission) orionFrame?.contentWindow?.astrariumOrion?.reset?.();
    else {
      orionFrame?.remove();
      orionFrame = undefined;
    }
    prepareOrion();
  }

  function deepSkyRenderer() {
    return orionFrame?.contentWindow?.astrariumOrion;
  }

  function awaitingFlightAssets() {
    return deepSkyMission && !manual && !reducedMotion && launchElapsed === 0 && !deepSkyRenderer()?.travel;
  }

  function updateDeepSky(elapsed) {
    const renderer = deepSkyRenderer();
    if (!renderer?.travel) {
      orionTimeout ??= performance.now() + 25000;
      return;
    }
    if (!orionState && (viewscreenFeed === "aft" || viewscreenFeed === "earth")) {
      viewscreenFeed = "viewport";
      for (const option of feedButtons) option.setAttribute("aria-pressed", String(option.dataset.feed === "viewport"));
    }
    if (!orionState && departureState) renderer.setDeparture(departureState.heading);
    cruiseElapsed += elapsed;
    orionState = renderer.travel(cruiseElapsed, reducedMotion, pose.forward);
  }

  function deepSkyNavigation(now) {
    if (orionState && !reducedMotion && orionState.traveled < 0.001) return "Earth departure";
    if (orionState?.flipping) return orionState.flightPhase === "arrival" ? "Turn prograde" : "Flip to brake";
    if (orionState?.flightPhase === "brake") return "Retrograde braking";
    if (orionState?.passed && orionState.distanceToTarget > orionState.approachDistance) return `Beyond ${missionDestination.name}`;
    if (orionState) return orionState.distanceToTarget > (orionState.approachDistance ?? 2) ?
      `Transit to ${missionDestination.name}` : `${missionDestination.title} flythrough`;
    if (orionFrame?.contentWindow?.astrariumOrion?.error || now >= orionTimeout) return `${missionDestination.name} camera unavailable`;
    return transferElapsed < attitudeDuration ? "Turning on attitude thrusters" :
      `Loading ${missionDestination.name} observations`;
  }


  async function loadBridgeModel() {
    const decode = packed => new TextDecoder().decode(Uint8Array.from(atob(packed), char => char.charCodeAt(0)));
    const moduleUrl = source => URL.createObjectURL(new Blob([source], {type: "text/javascript"}));
    const coreUrl = moduleUrl(decode("__THREE_CORE__"));
    const threeUrl = moduleUrl(decode("__THREE_MODULE__").replaceAll("./three.core.js", coreUrl));
    const bridgeUrl = moduleUrl(decode("__BRIDGE_MODULE__"));
    try {
      const [THREE, {createStarshipBridge}] = await Promise.all([import(threeUrl), import(bridgeUrl)]);
      bridgeModel = createStarshipBridge(THREE, bridgeCanvas, starship, shipLengthMeters, exteriorPreview, routePreview, dashboardPreview);
      awaken();
    } finally {
      for (const url of [coreUrl, threeUrl, bridgeUrl]) URL.revokeObjectURL(url);
    }
  }

  function showBridge(enabled) {
    bridgeOpen = enabled;
    bridge.hidden = !enabled;
    bridgeCanvas.hidden = !enabled;
    if (!enabled) {
      canvas.classList.remove("bridge-view");
      flightControls.open = false;
    }
    if (enabled && !bridgeLoading) bridgeLoading = loadBridgeModel().catch(error => {
      console.error("Could not load the Starship bridge model", error);
      bridgeLoading = null;
    });
    nextBridgeReadout = 0;
    nextExteriorFrame = nextRouteFrame = 0;
    flightModeButton.textContent = liveMode ? "Asteroid tour" : "Live simulator";
  }

  const exteriorTelemetry = document.querySelector("#exterior-telemetry");
  const missionPaceButtons = document.querySelectorAll("[data-mission-pace]");
  function updatePaceButtons() {
    for (const button of missionPaceButtons) button.setAttribute("aria-pressed", String(quickPlayback));
  }
  for (const button of missionPaceButtons) button.addEventListener("click", () => {
    quickPlayback = !quickPlayback;
    updatePaceButtons();
    awaken();
  });
  updatePaceButtons();
  const exteriorTimeMultiplier = document.querySelector("#external-time-multiplier");
  const exteriorWeather = document.querySelector("#external-weather");
  const externalFields = ["clock", "phase", "speed", "thrust", "range-label", "range"]
    .map(field => document.querySelector(`#external-${field}`));
  const viewportRangeRow = document.querySelector("#viewport-range-row");
  const viewportRange = document.querySelector("#viewport-range");
  const exteriorEngines = document.querySelector("#exterior-engines");
  const engineContext = exteriorEngines.getContext("2d");
  const observationValue = document.querySelector("#external-observation");

  const stackedEngines = matchMedia("(max-width: 700px)");

  function drawEngineDiagram(ctx, x, y, width, height, launching, compact = false, stacked = false) {
    const stage = launching ? launchEngines(launchSecondsAt(launchElapsed)) : null;
    const booster = stage?.booster ?? 0;
    const ship = stage ? stage.upper ? 6 : 0 : (pose.maneuver?.flame ?? 0) > 0.045 ? 6 : 0;
    ctx.save();
    ctx.translate(x, y);
    const drawingWidth = stacked ? 224 : 520;
    const drawingHeight = stacked ? 180 : 150;
    const factor = Math.min(width / drawingWidth, height / (compact && !stacked ? 120 : drawingHeight));
    ctx.translate((width - drawingWidth * factor) / 2, (height - drawingHeight * factor) / 2);
    ctx.scale(factor, factor);
    const units = [
      {label: stacked ? "Booster" : "Super Heavy", x: 44, y: stacked ? 45 : 73,
        radius: [10, 23, 37], rings: [3, 10, 20], active: booster},
      {label: "Starship", x: stacked ? 44 : 314, y: stacked ? 134 : 73,
        radius: [11, 27], rings: [3, 3], active: ship},
    ];
    for (const unit of units) {
      let engine = 0;
      for (const [ring, count] of unit.rings.entries()) {
        for (let slot = 0; slot < count; slot++) {
          const angle = 2 * Math.PI * slot / count - Math.PI / 2;
          const active = engine++ < unit.active;
          const radius = unit.radius[ring];
          ctx.beginPath();
          ctx.arc(unit.x + radius * Math.cos(angle), unit.y + radius * Math.sin(angle), 4.6, 0, 2 * Math.PI);
          ctx.fillStyle = active ? "#78e4cb" : "#293b50";
          ctx.fill();
          ctx.lineWidth = 1.3;
          ctx.strokeStyle = active ? "#c6fff1" : "#60768a";
          ctx.stroke();
        }
      }
      ctx.fillStyle = "#bdd6ed";
      ctx.font = "23px system-ui";
      ctx.fillText(unit.label, unit.x + 53, unit.y - 7);
      ctx.font = "bold 27px system-ui";
      ctx.fillStyle = "#f3faff";
      ctx.fillText(`${unit.active} / ${engine}`, unit.x + 53, unit.y + 27);
    }
    ctx.restore();
    return `Super Heavy ${booster} of 33 active. Starship ${ship} of 6 active.`;
  }

  let nextExteriorReadout = 0;

  const missionSteps = Array.from(document.querySelectorAll("#mission-rail li"), step => {
    const clock = document.createElement("time");
    step.append(clock);
    return {element: step, clock, context: step.querySelector("canvas").getContext("2d")};
  });
  const scheduledPhaseStarts = [0, launchEvents.boosterCutoff, 153, launchEvents.upperCutoff];
  const missionPhaseStarts = new Map();
  let lastMissionStep = -1;
  let lastMissionTour;
  const phaseLines = [
    [[[6, 16], [26, 16]], [[16, 13], [16, 3], [12, 7]], [[16, 3], [20, 7]]],
    [[[5, 12], [11, 12], [13, 10], [11, 8], [5, 8], [5, 12]],
      [[19, 12], [25, 12], [28, 10], [25, 8], [19, 8], [19, 12]]],
    [[[7, 15], [14, 8], [24, 4], [20, 9], [24, 4], [18, 4]], [[5, 12], [9, 8]]],
    [[[4, 15], [9, 10], [16, 7], [23, 6], [28, 3], [27, 7]], [[28, 3], [24, 3]]],
    [[[5, 11], [19, 11]], [[11, 6], [24, 6], [28, 10], [24, 14]], [[11, 16], [19, 16]]],
    [[[26, 10], [9, 10], [13, 6]], [[9, 10], [13, 14]], [[22, 6], [26, 4]], [[22, 14], [26, 16]]],
    [[[3, 13], [15, 9], [21, 9], [17, 6]], [[21, 9], [17, 12]], [[25, 5], [27, 9], [25, 13]]],
    [[[3, 13], [11, 8], [21, 12], [29, 7], [25, 7]], [[29, 7], [27, 11]],
      [[5, 5], [9, 4]], [[17, 16], [22, 16]]],
  ];

  function updateMissionRail() {
    const seconds = launchSecondsAt(launchElapsed);
    const stage = launchElapsed < launchDuration && seconds < launchEvents.boosterCutoff ? 0 :
      launchElapsed < launchDuration && seconds < 153 ? 1 :
      launchElapsed < launchDuration && seconds < launchEvents.upperCutoff ? 2 :
      !deepSkyMission ? (transferElapsed < transferDuration || departureElapsed < departureSeconds ? 3 : 7) :
      !orionState || orionState.traveled < 0.001 ? 3 :
      orionState.flightPhase === "warp" ? 4 : orionState.flightPhase === "brake" ? 5 :
      !orionState.passed && orionState.distanceToTarget > orionState.approachDistance ? 6 : 7;
    if (stage === lastMissionStep && deepSkyMission === lastMissionTour) return;
    lastMissionStep = stage;
    lastMissionTour = deepSkyMission;
    if (!reducedMotion && stage >= scheduledPhaseStarts.length && !missionPhaseStarts.has(stage)) {
      missionPhaseStarts.set(stage, missionElapsedSeconds());
    }
    exteriorTelemetry.dataset.tour = deepSkyMission ? missionDestination.id : "asteroids";
    missionSteps[3].element.querySelector("span").textContent = deepSkyMission ? "Orbital escape" : "Orbit transfer";
    for (const [index, {element, clock, context}] of missionSteps.entries()) {
      element.hidden = !deepSkyMission && index >= 4 && index <= 6;
      const active = stage === index;
      if (active) element.setAttribute("aria-current", "step");
      else element.removeAttribute("aria-current");
      element.dataset.state = stage > index ? "done" : active ? "current" : "upcoming";
      const scheduled = scheduledPhaseStarts[index];
      const start = scheduled ?? missionPhaseStarts.get(index);
      clock.textContent = start === undefined ? "—" : missionClock(start);
      if (start === undefined) clock.removeAttribute("datetime");
      else clock.dateTime = `PT${Math.floor(start)}S`;
      clock.setAttribute("aria-label", start === undefined ? "Start time pending" :
        `${scheduled === undefined ? "Actual" : "Scheduled"} start ${clock.textContent}`);
      context.clearRect(0, 0, 64, 40);
      context.save();
      context.scale(2, 2);
      context.strokeStyle = active ? "#abffe7" : stage > index ? "#7bb8af" : "#879eb2";
      context.lineWidth = 1.3;
      context.lineCap = context.lineJoin = "round";
      if (index === 3) {
        context.beginPath();
        context.arc(15.5, 13, 3.3, 0, Math.PI * 2);
        context.stroke();
      }
      for (const line of phaseLines[index]) {
        context.beginPath();
        context.moveTo(...line[0]);
        for (const point of line.slice(1)) context.lineTo(...point);
        context.stroke();
      }
      context.restore();
    }
  }

  function escapeElapsed(missionTime) {
    return Math.max(0, missionTime - launchDuration);
  }

  function escapeSimulationTime(elapsed) {
    // Integral of the smoothstep rate ramp. Use the same elapsed time for
    // the trajectory, ephemerides and mission clock, regardless of frame rate.
    const ramp = Math.min(1, elapsed / attitudeDuration);
    const acceleratedTime = attitudeDuration * ramp ** 3 * (1 - ramp / 2) +
      Math.max(0, elapsed - attitudeDuration);
    return elapsed + (transferClockRate - 1) * acceleratedTime;
  }

  function missionElapsedSeconds() {
    if (launchElapsed < launchDuration) return launchElapsed - countdownSeconds;
    const elapsed = escapeElapsed(missionElapsed);
    return departureSecondsAfterLaunch + (deepSkyMission ? escapeSimulationTime(elapsed) : elapsed);
  }

  function missionReadings(launching, now) {
    const seconds = launchSecondsAt(launchElapsed);
    const clock = missionClock(missionElapsedSeconds());
    const phase = awaitingFlightAssets() ?
      (deepSkyRenderer()?.error ? `${missionDestination.name} observations unavailable` : `Loading ${missionDestination.name} observations`) :
      launching ? launchElapsed < countdownSeconds ? "Countdown" :
      seconds < launchEvents.boosterCutoff ? "Booster ascent" :
      seconds < launchEvents.staging ? "Booster MECO" :
      seconds < 153 ? "Hot staging" : seconds < launchEvents.upperCutoff ? "Ship ascent" : "Ship SECO" :
      deepSkyMission ? deepSkyNavigation(now) :
      transferElapsed < transferDuration || departureElapsed < departureSeconds ? "Orbit transfer" : "Asteroid flythrough";
    const altitude = launching ? launchState().altitude : Math.max(0,
      (Math.hypot(...subtract(pose.position, center(earth.index))) - positions[earth.index * 4 + 3]) * kmPerAu);
    const localSpeed = pose.maneuver?.speed ?? 0;
    const speed = orionState ? `${(orionState.speed / transferClockRate).toFixed(3)} ly/s · warp` :
      launching ? `${Math.round(localSpeed * 3600).toLocaleString()} km/h` : `${localSpeed.toFixed(2)} km/s`;
    const steering = Math.hypot(...(pose.maneuver?.torque ?? [0, 0, 0])) > 0.004;
    const engineMode = orionState?.flipping ? "Flip to brake" :
      orionState?.braking > 0.045 ? "Main-engine braking" :
      pose.maneuver?.flame > 0.045 ? "Warp thrust" : pose.maneuver?.gimbal ? "Engine gimbal" : "";
    const thrust = [engineMode, steering && !pose.maneuver?.gimbal ? "RCS" : ""].filter(Boolean).join(" + ") || "Coast";
    const range = orionState ? `${orionState.distanceToTarget.toLocaleString(undefined, {maximumFractionDigits: 2})} ly` :
      `${altitude.toLocaleString(undefined, {maximumFractionDigits: 1})} km`;
    return {clock, phase, speed, thrust, range, rangeLabel: orionState ? `Range to ${missionDestination.name}` : "Earth altitude"};
  }

  function updateBridge(elapsed, time) {
    const showMission = !liveMode && !manual;
    exteriorTelemetry.hidden = !showMission;
    for (const button of missionPaceButtons) button.hidden = !showMission || !deepSkyMission || launchElapsed >= launchDuration;
    exteriorTelemetry.classList.toggle("bridge-timeline", bridgeOpen);
    if (showMission && time >= nextExteriorReadout) {
      nextExteriorReadout = time + 120;
      updateMissionRail();
      const inAscent = launchElapsed < launchDuration;
      const values = missionReadings(inAscent, time);
      [values.clock, values.phase, values.speed, values.thrust, values.rangeLabel, values.range]
        .forEach((value, index) => { externalFields[index].textContent = value; });
      const observation = orionState?.observation;
      observationValue.textContent = observation ?? "—";
      const multiplier = timeMultiplier(inAscent);
      exteriorTimeMultiplier.textContent = multiplier ? `${multiplier} sim` : "";
      exteriorTimeMultiplier.hidden = !multiplier;
      if (multiplier) exteriorTimeMultiplier.setAttribute("aria-label", `Simulation rate ${multiplier} real time`);
      exteriorWeather.hidden = !inAscent;
      if (inAscent) {
        const air = launchAir(launchState().altitude);
        exteriorWeather.textContent = launchWeather ? `Wind ${Math.hypot(air.east, air.north).toFixed(1)} m/s` : "Standard air";
        exteriorWeather.setAttribute("aria-label", launchWeather ?
          `${exteriorWeather.textContent} · Open-Meteo model ${new Date(launchWeather.time * 1000).toISOString()}` : "Standard atmosphere");
      }
      const stacked = stackedEngines.matches;
      const width = stacked ? 224 : 520, height = stacked ? 180 : 120;
      if (exteriorEngines.width !== width) {
        exteriorEngines.width = width;
        exteriorEngines.height = height;
      }
      engineContext.clearRect(0, 0, exteriorEngines.width, exteriorEngines.height);
      exteriorEngines.setAttribute("aria-label",
        drawEngineDiagram(engineContext, 0, 0, width, height, inAscent, true, stacked));
    }
    if (!bridgeOpen) return;
    const goal = Number(captainStation);
    chairPosition += (goal - chairPosition) * Math.min(1, elapsed * 6);
    if (time < nextBridgeReadout) return;
    nextBridgeReadout = time + 150;
    const launching = !manual && !liveMode && launchElapsed < launchDuration;
    const missionSeconds = launching ? launchSecondsAt(launchElapsed) : 0;
    bridgeMode.textContent = landing ? "Landing assist" : manual ? "Manual flight" : liveMode ? "Live UTC" :
      launching ? (launchElapsed < countdownSeconds ? "Starbase pad" : Math.abs(missionSeconds - launchEvents.maxQ) < 4 ? "Max Q" :
        missionSeconds < launchEvents.boosterCutoff ? "Booster ascent" :
        missionSeconds < launchEvents.staging ? "Booster MECO" :
        missionSeconds < 153 ? "Hot staging" : missionSeconds < launchEvents.upperCutoff ? "Ship ascent" : "Ship SECO") :
        deepSkyMission ? deepSkyNavigation(time) : transferElapsed < transferDuration ? "Orbit transfer" : "Guided tour";
    const guidance = !liveMode && !manual && !landing ? pose.guidance : null;
    const relativeSpeed = manual ? Math.hypot(...velocity) : pose.maneuver?.speed ?? guidance?.speed;
    bridgeSpeed.textContent = landing ? "0 m/s" : relativeSpeed === undefined ? "—" :
      relativeSpeed >= 1 ? `${relativeSpeed.toFixed(2)} km/s` : `${(relativeSpeed * 1000).toFixed(1)} m/s`;
    bridgeThrottle.textContent = manual && !landing ? `${Math.round(throttle * 100)}%` :
      guidance ? (guidance.braking ? "BRAKING" : guidance.powered ? "THRUST" : "COAST") : "AUTO";
    bridgeClockLabel.textContent = liveMode ? "UTC" : launching ? "Mission elapsed" :
      orionState ? `Range to ${missionDestination.name}` : deepSkyMission ? "Mission phase" : "Tour clock";
    const fixedMissionLayout = deepSkyMission && !manual && !liveMode;
    viewportData.dataset.mission = fixedMissionLayout ? "deep" : orionState ? "orion" : "solar";
    viewportClockLabel.textContent = orionState ? `Range to ${missionDestination.name}` : "Flight clock";
    const elapsedMission = launchElapsed - countdownSeconds;
    bridgeClock.textContent = launching ? missionClock(elapsedMission) : deepSkyMission && !manual ?
      (orionState ? `${orionState.distanceToTarget.toFixed(orionState.distanceToTarget < 2 ? 2 : 1)} ly` : "Earth departure") :
      new Date(metadata.satellites.epochMillis + days * 86400000).toISOString().slice(11, 19);
    missionMilestones.hidden = !launching && !fixedMissionLayout;
    if (launching && !viewportData.hidden) {
      const next = ascentMilestones.findIndex(([time]) => time > elapsedMission);
      missionCurrent.textContent = next === 0 ? "Countdown" :
        next === -1 ? ascentMilestones.at(-1)[1] : ascentMilestones[next - 1][1];
      missionUpcoming.textContent = next === -1 ? "Ascent complete" :
        `Next · ${ascentMilestones[next][1]} · ${missionClock(ascentMilestones[next][0])}`;
      missionAscentProgress.value = Math.max(0, elapsedMission);
    }
    if (!launching && fixedMissionLayout) {
      missionCurrent.textContent = "Ascent complete";
      missionUpcoming.textContent = bridgeMode.textContent;
      missionAscentProgress.value = missionAscentProgress.max;
    }
    if (deepSkyMission && !manual) {
      const readings = missionReadings(launching, time);
      bridgeClockLabel.textContent = viewportClockLabel.textContent = "Mission elapsed";
      bridgeClock.textContent = readings.clock;
      bridgeSpeed.textContent = readings.speed;
      bridgeThrottle.textContent = readings.thrust;
      if (awaitingFlightAssets()) bridgeMode.textContent = readings.phase;
    }
    const multiplier = timeMultiplier(launching);
    if (multiplier) bridgeClock.textContent += ` · ${multiplier}`;
    viewportRangeRow.hidden = !orionState && !fixedMissionLayout;
    viewportRange.textContent = orionState ? missionReadings(false, time).range : "—";
    imageryStatus.parentElement.hidden = Boolean(orionState) && !fixedMissionLayout;
    imageryStatus.parentElement.style.visibility = orionState && fixedMissionLayout ? "hidden" : "";
    drawDashboard(launching);
    const [x, y, z] = vehicleView().forward;
    const azimuth = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    const elevation = Math.atan2(z, Math.hypot(x, y)) * 180 / Math.PI;
    hudHeading.textContent = `AZ ${azimuth.toFixed(1)}° · EL ${elevation.toFixed(1)}°`;
    hudFeed.textContent = orionState ? (orionState.observation ?? missionDestination.observations).toUpperCase() :
      launchFeed() ?? viewscreenFeed.toUpperCase();
  }

  function selectChair(enabled) {
    captainStation = enabled;
    cabinYaw = cabinPitch = 0;
    chairButton.setAttribute("aria-pressed", String(enabled));
    chairButton.textContent = enabled ? "Move to helm" : "Captain’s chair";
    showBridge(true);
    awaken();
  }

  function livePose() {
    if (mode.get("view") === "moon") {
      const origin = center(moon.index);
      const sunlight = unit(scale(origin, -1));
      const radial = unit(add(sunlight, scale(cross([0,0,1], sunlight), 0.8)));
      return {position: add(origin, scale(radial, 5500 / kmPerAu)), forward: scale(radial, -1)};
    }
    const home = center(earth.index);
    const sunward = unit(scale(home, -1));
    const offset = scale(unit(add(sunward, [0, 0, 0.45])), 14000 / kmPerAu);
    return {position: add(home, offset), forward: unit(scale(offset, -1))};
  }

  function launchState() {
    const seconds = launchSecondsAt(launchElapsed);
    const site = unit(metadata.satellites.starbaseDirection);
    const rotation = days * 86400 * earthSpinRate;
    const radial = unit(add(add(scale(site, Math.cos(rotation)), scale(cross(launchPole, site), Math.sin(rotation))),
      scale(launchPole, dot(launchPole, site) * (1 - Math.cos(rotation)))));
    const east = unit(cross(launchPole, radial)), north = cross(radial, east);
    const radius = positions[earth.index * 4 + 3];
    const origin = center(earth.index);
    const base = add(origin, scale(radial, radius));
    const relative = launchDynamics?.position ?? scale(radial, radius * kmPerAu + 0.1074);
    const position = add(origin, scale(relative, 1 / kmPerAu));
    const altitude = Math.max(0, Math.hypot(...relative) - radius * kmPerAu - 0.1074);
    const separation = Math.max(0, seconds - launchEvents.staging);
    return {pose: {position, forward: launchDynamics?.forward ?? radial}, site: base, siteRotation: [...east, ...north, ...radial],
      seconds, altitude, up: unit(relative), north, separation};
  }

  const boosterMountKm = 0.0622;

  function boosterPose(shipPosition, nose) {
    const booster = launchDynamics?.booster;
    return booster ? {position: add(center(earth.index), scale(booster.position, 1 / kmPerAu)),
      forward: booster.forward} : {position: add(shipPosition, scale(nose, -boosterMountKm / kmPerAu)), forward: nose};
  }

  function integrateBooster(launch, seconds, dt, earthRadius) {
    if (seconds < launchEvents.staging) return;
    if (!launch.booster) {
      launch.booster = {position: add(launch.position, scale(launch.forward, -boosterMountKm)),
        velocity: add(launch.velocity, scale(launch.forward, -0.008)), forward: launch.forward, firing: false};
    }
    const booster = launch.booster;
    const radius = Math.hypot(...booster.position);
    if (radius < earthRadius) {
      booster.firing = false;
      return;
    }
    const air = launchAir(Math.max(0, radius - earthRadius));
    const airVelocity = airRelativeVelocity(booster.velocity, booster.position, scale(booster.position, 1 / radius), air);
    const airSpeed = Math.hypot(...airVelocity);
    const retrograde = scale(airVelocity, -1 / (airSpeed || 1));
    booster.forward = turnToward(booster.forward, retrograde, dt * 0.32);
    booster.firing = seconds >= launchEvents.boostbackStart && seconds < launchEvents.boostbackEnd &&
      dot(booster.forward, retrograde) > 0.985;
    const gravity = scale(booster.position, -398600.4355 / radius ** 3);
    const drag = scale(airVelocity, -0.0013 * air.density * airSpeed);
    const thrust = scale(booster.forward, booster.firing ? 0.024 : 0);
    const acceleration = add(add(gravity, drag), thrust);
    booster.position = add(add(booster.position, scale(booster.velocity, dt)), scale(acceleration, dt ** 2 / 2));
    booster.velocity = add(booster.velocity, scale(acceleration, dt));
  }

  function bounded(vector, limit) {
    const magnitude = Math.hypot(...vector);
    return magnitude > limit ? scale(vector, limit / magnitude) : vector;
  }

  function rotationError(from, to) {
    const axis = cross(from, to);
    const sine = Math.hypot(...axis);
    const cosine = dot(from, to);
    if (sine < 1e-9) return cosine < 0 ? scale(cameraRight(from), Math.PI) : [0, 0, 0];
    return scale(axis, Math.atan2(sine, cosine) / sine);
  }

  function guideAttitude(target, elapsed, maxTorque, initial = pose.forward) {
    let forward = initial;
    if (reducedMotion) return {forward: target, torque: [0, 0, 0]};
    const desiredRate = elapsed && previousHeading ? scale(rotationError(previousHeading, target), 1 / elapsed) : [0, 0, 0];
    previousHeading = target;
    let torque = [0, 0, 0];
    for (let left = elapsed; left > 0;) {
      const dt = Math.min(left, 1 / 120);
      torque = bounded(add(scale(rotationError(forward, target), 28),
        scale(subtract(desiredRate, angularVelocity), 10)), maxTorque);
      const turn = scale(add(angularVelocity, scale(torque, dt * 0.5)), dt);
      const angle = Math.hypot(...turn);
      if (angle > 1e-10) {
        const axis = scale(turn, 1 / angle);
        forward = unit(add(add(scale(forward, Math.cos(angle)), scale(cross(axis, forward), Math.sin(angle))),
          scale(axis, dot(axis, forward) * (1 - Math.cos(angle)))));
      }
      angularVelocity = add(angularVelocity, scale(torque, dt));
      left -= dt;
    }
    return {forward, torque};
  }

  function guidedLaunch() {
    const state = launchState();
    const earthCenter = center(earth.index);
    if (!launchDynamics || state.seconds === 0) {
      // Pad contact holds the stack until release. Preserve the pad's inertial velocity.
      const position = scale(subtract(state.pose.position, earthCenter), kmPerAu);
      launchDynamics = {position, forward: state.up, velocity: scale(cross(launchPole, position), earthSpinRate),
        thrust: [0, 0, 0], torque: [0, 0, 0], seconds: 0};
    }
    const dynamics = launchDynamics;
    const radiusOfEarth = positions[earth.index * 4 + 3] * kmPerAu;
    while (dynamics.seconds < state.seconds) {
      const dt = Math.min(state.seconds - dynamics.seconds, 0.05);
      const seconds = dynamics.seconds + dt / 2;
      const radius = Math.hypot(...dynamics.position);
      const up = scale(dynamics.position, 1 / radius);
      const east = unit(cross(launchPole, up));
      const altitude = Math.max(0, radius - radiusOfEarth);
      // Hold vertical off the tower, then pitch progressively toward downrange.
      const pitch = (35 * smooth((seconds - 8) / 61) +
        19.2 * smooth((seconds - launchEvents.maxQ) / (launchEvents.staging - launchEvents.maxQ)) +
        31.8 * smooth((seconds - launchEvents.staging) / 240)) * Math.PI / 180;
      const guidance = add(scale(up, Math.cos(pitch)), scale(east, Math.sin(pitch)));
      const {forward, torque} = guideAttitude(guidance, dt, 0.35, dynamics.forward);
      dynamics.forward = forward;
      dynamics.torque = torque;

      // Nominal stage thrust and propellant flow. Limit acceleration through max Q and late ascent.
      const booster = seconds < launchEvents.boosterCutoff;
      const hotStage = !booster && seconds < launchEvents.staging;
      const upper = seconds >= launchEvents.staging && seconds < launchEvents.upperCutoff;
      const massTonnes = booster ? 5100 - 22 * seconds : hotStage ? 2000 :
        Math.max(180, 1250 - 1.81 * (seconds - launchEvents.staging));
      const throttle = 1 - 0.12 * smooth((seconds - 35) / 26) * (1 - smooth((seconds - launchEvents.maxQ) / 23));
      const thrustKN = booster ? 69200 * throttle : hotStage ? 5000 : upper ? 14710 : 0;
      const gimbal = turnToward(forward, guidance, 0.035);
      dynamics.thrust = scale(gimbal, Math.min(31, thrustKN / massTonnes) / 1000);
      const air = launchAir(altitude);
      const airVelocity = airRelativeVelocity(dynamics.velocity, dynamics.position, up, air);
      const airSpeed = Math.hypot(...airVelocity);
      const drag = scale(airVelocity, -0.0009 * air.density * airSpeed);
      const gravity = scale(up, -398600.4355 / radius ** 2);
      const acceleration = add(add(gravity, drag), dynamics.thrust);
      integrateBooster(dynamics, seconds, dt, radiusOfEarth);
      dynamics.position = add(add(dynamics.position, scale(dynamics.velocity, dt)), scale(acceleration, dt ** 2 / 2));
      dynamics.velocity = add(dynamics.velocity, scale(acceleration, dt));
      dynamics.seconds += dt;
    }
    const altitude = Math.max(0, Math.hypot(...dynamics.position) - radiusOfEarth);
    const airVelocity = airRelativeVelocity(dynamics.velocity, dynamics.position, unit(dynamics.position), launchAir(altitude));
    const groundVelocity = subtract(dynamics.velocity, scale(cross(launchPole, dynamics.position), earthSpinRate));
    return {position: add(earthCenter, scale(dynamics.position, 1 / kmPerAu)), forward: dynamics.forward,
      maneuver: {torque: dynamics.torque, gimbal: Math.hypot(...dynamics.thrust) > 0, thrust: dynamics.thrust,
        speed: Math.hypot(...groundVelocity), airSpeed: Math.hypot(...airVelocity)}};
  }

  function deepSkyDeparturePose(elapsed, flightSeconds) {
    if (!departureState) {
      const position = launchDynamics?.position ?? scale(subtract(pose.position, center(earth.index)), kmPerAu);
      const radial = unit(position);
      const outward = dot(destinationDirection, radial);
      const tangent = subtract(destinationDirection, scale(radial, outward));
      const heading = outward >= 0.28 ? destinationDirection :
        unit(add(Math.hypot(...tangent) > 1e-8 ? unit(tangent) : cameraRight(radial), scale(radial, 0.35)));
      const inertial = launchDynamics?.velocity ?? [0, 0, 0];
      departureState = {pose, heading, position, velocity: inertial};
      if (orionState) deepSkyRenderer().setDeparture(heading);
    }
    const start = departureState;
    const turn = Math.min(1, transferElapsed / attitudeDuration);
    const target = orionState ? deepSkyRenderer().toEcliptic(orionState.direction) :
      blendDirection(start.pose.forward, start.heading, easeMotion(turn));
    const {forward, torque} = guideAttitude(target, elapsed, 2.5);
    const travel = orionState?.traveled ?? 0;
    const earthCenter = center(earth.index);
    const displacement = orionState ? deepSkyRenderer().toEcliptic(orionState.position) : [0, 0, 0];
    const localScale = Math.min(1, 0.1 / (travel || 1));
    const nearby = scale(displacement, localScale * auPerLightYear);
    // Integrate Earth gravity on the inertial coast. The warp solver supplies
    // the additional displacement in the same ecliptic coordinate frame.
    const radial = add(start.position, scale(nearby, kmPerAu));
    const radius = Math.hypot(...radial);
    const dt = flightSeconds;
    const gravity = scale(radial, -398600.4355 / radius ** 3);
    start.position = add(add(start.position, scale(start.velocity, dt)), scale(gravity, dt ** 2 / 2));
    start.velocity = add(start.velocity, scale(gravity, dt));
    const position = add(add(earthCenter, scale(start.position, 1 / kmPerAu)), nearby);
    const alignment = Math.max(0, dot(forward, target));
    return {position, forward, maneuver: {torque,
      flame: (orionState?.flame ?? 0) * alignment,
      force: orionState ? scale(deepSkyRenderer().toEcliptic(orionState.force), orionState.thrust) : [0, 0, 0],
      speed: Math.hypot(...subtract(start.velocity, scale(cross(launchPole, start.position), earthSpinRate)))}};
  }

  function transferPose() {
    const start = launchState().pose, end = openingPose(), origin = center(earth.index);
    const a = subtract(start.position, origin), b = subtract(end.position, origin);
    const blend = smooth(transferElapsed / transferDuration);
    const direction = blendDirection(unit(a), unit(b), blend);
    const distance = (1 - blend) * Math.hypot(...a) + blend * Math.hypot(...b);
    return {position: add(origin, scale(direction, distance)), forward: blendDirection(start.forward, end.forward, blend)};
  }

  function openingPose() {
    const {origin, offset} = earthDeparture();
    const iss = metadata.stations[0];
    const station = stationState(iss, days);
    const launch = stationState(iss, 0);
    const earthRadius = positions[earth.index * 4 + 3];
    const pass = smooth((departureElapsed - ascentToOrbit) / (flybyEnd - ascentToOrbit));
    const flyby = add(station.local, scale(add(add(scale(station.side, 0.18),
      scale(station.radial, 0.26)), scale(station.tangent, pass - 0.5)), 1 / kmPerAu));
    if (departureElapsed < ascentToOrbit) {
      const lift = smooth(departureElapsed / ascentToOrbit);
      const radial = unit(mix(launch.radial, unit(flyby), lift));
      let distance = earthRadius * (1 - lift) + Math.hypot(...flyby) * lift;
      if (distance < earthRadius + 0.1 / kmPerAu) {
        const foot = surfaceHit(planetGeometry.vertices, scale(radial, 2), scale(radial, -1));
        if (foot) distance -= (earthRadius * (1 - Math.hypot(...foot.point)) - 0.02 / kmPerAu) * (1 - lift);
      }
      const position = add(origin, scale(radial, distance));
      const horizon = unit(add(launch.tangent, scale(launch.radial, -0.20)));
      const forward = unit(mix(horizon, unit(subtract(station.position, position)), smooth(lift * 1.6)));
      return {position, forward};
    }
    if (departureElapsed < flybyEnd) {
      const position = add(origin, flyby);
      return {position, forward: unit(subtract(station.position, position))};
    }
    const climb = smooth((departureElapsed - flybyEnd) / (earthRetreatEnd - flybyEnd));
    const radial = blendDirection(unit(flyby), unit(offset), climb);
    const distance = (1 - climb) * Math.hypot(...flyby) + climb * Math.hypot(...offset);
    const position = add(origin, scale(radial, distance));
    const lookBack = blendDirection(unit(subtract(station.local, flyby)), scale(radial, -1),
      smooth((departureElapsed - flybyEnd) / 1.25));
    const turn = smooth((departureElapsed - earthPanStart) / (departureSeconds - earthPanStart));
    const forward = blendDirection(lookBack, guided(0).forward, turn);
    return {position, forward};
  }

  function cameraRight(forward, vertical = upAxis) {
    const axis = Math.abs(dot(forward, vertical)) > 0.9999
      ? (Math.abs(forward[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]) : vertical;
    return unit(cross(forward, axis));
  }

  function rollBasis(forward, vertical, angle) {
    const right = cameraRight(forward, vertical);
    const up = cross(right, forward);
    return {
      right: add(scale(right, Math.cos(angle)), scale(up, Math.sin(angle))),
      up: add(scale(up, Math.cos(angle)), scale(right, -Math.sin(angle))),
    };
  }

  function flightReference() {
    if (nearestIndex >= 0) {
      const radius = positions[nearestIndex * 4 + 3];
      const distance = Math.hypot(...subtract(pose.position, center(nearestIndex)));
      if (distance < radius * (reference === nearestIndex ? 96 : 48)) return nearestIndex;
    }
    for (const {index, name} of [moon, earth, ...metadata.planets.filter(p => !["sun", "moon", "earth"].includes(p.name))]) {
      const distance = Math.hypot(...subtract(pose.position, center(index))) * kmPerAu;
      const influence = name === "earth" ? 800000 : name === "moon" ? 44000 : positions[index * 4 + 3] * kmPerAu * 100;
      if (distance < influence * (index === reference ? 1.15 : 1)) return index;
    }
    return -1;
  }

  function changeReference(index) {
    if (index === reference) return;
    velocity = add(velocity, subtract(orbitalVelocity(reference), orbitalVelocity(index)));
    reference = index;
  }

  function initialVelocity() {
    if (pose.guidance) return subtract(pose.guidance.velocity, orbitalVelocity(reference));
    if (reference !== earth.index) return [0, 0, 0];
    for (const station of metadata.stations) {
      const state = liveMode ? liveStation(station) : stationState(station, days);
      if (state && Math.hypot(...subtract(pose.position, state.position)) * kmPerAu < 10) {
        return scale(state.tangent, Math.sqrt(planetGM.earth / (Math.hypot(...state.local) * kmPerAu)));
      }
    }
    const local = scale(subtract(pose.position, center(earth.index)), kmPerAu);
    const distance = Math.hypot(...local);
    if (distance < 6500 || distance > 42000) return [0, 0, 0];
    const normal = scale(local, 1 / distance);
    const tangent = subtract(pose.forward, scale(normal, dot(pose.forward, normal)));
    return scale(Math.hypot(...tangent) > 0.01 ? unit(tangent) : cameraRight(normal),
      Math.sqrt(planetGM.earth / distance));
  }

  function takeControl() {
    if (landing?.automatic) {
      if (landing.elapsed >= ascentStart) landing = undefined;
      else landing.automatic = false;
    }
    if (manual) return;
    reference = landing ? landing.index : flightReference();
    if (!landing && reference === earth.index && departureElapsed < ascentToOrbit) {
      const view = vehicleView();
      pose.position = view.shipPosition;
      pose.forward = scale(view.orientation.slice(6, 9), -1);
    }
    velocity = landing ? [0, 0, 0] : initialVelocity();
    manual = true;
  }

  function gravityAt(position, excluded = -1) {
    const acceleration = [0, 0, 0];
    const addGravity = (index, gm) => {
      if (index === excluded || !gm) return;
      const delta = scale(subtract(center(index), position), kmPerAu);
      const distance = Math.max(Math.hypot(...delta), positions[index * 4 + 3] * kmPerAu, 0.001);
      const factor = gm / (distance ** 3);
      for (let axis = 0; axis < 3; axis++) acceleration[axis] += factor * delta[axis];
    };
    for (const {index, gm} of gravityBodies) addGravity(index, gm);
    const asteroid = reference >= 0 && reference < metadata.count ? reference : nearestIndex;
    if (asteroid >= 0) addGravity(asteroid, 6.67430e-20 * asteroidMass[asteroid]);
    return acceleration;
  }

  function manualClockRate() {
    if (liveMode) return 1;
    let clearance = Infinity;
    if (reference >= 0) {
      const radius = positions[reference * 4 + 3];
      clearance = (Math.hypot(...subtract(pose.position, center(reference))) - radius) * kmPerAu;
    }
    return Math.min(timeRates[timeRateIndex], 1 + 3599 * smooth(clearance / 50000));
  }

  function flightClockRate(launching) {
    return manual && !landing ? manualClockRate() :
      deepSkyMission && !launching ? 1 + (transferClockRate - 1) * smooth(escapeElapsed(missionElapsed) / attitudeDuration) :
      !landing && progress < 1 ? (pose.guidance?.clockRate ?? 60) : 60;
  }

  function onAsteroidSurface() {
    return landing?.elapsed >= descentSeconds && (!landing.automatic || landing.elapsed < ascentStart);
  }

  function timeMultiplier(launching) {
    if (liveMode) return "";
    const rate = launching ? launchPlaybackRate : onAsteroidSurface() ? 3600 : flightClockRate(false);
    const roundedRate = Math.round(rate * 10) / 10;
    return roundedRate > 1 ? `×${roundedRate.toLocaleString()}` : "";
  }

  function turnToward(current, target, radians) {
    const cosine = Math.max(-1, Math.min(1, dot(current, target)));
    if (Math.acos(cosine) <= radians) return target;
    const rejection = subtract(target, scale(current, cosine));
    const tangent = Math.hypot(...rejection) > 1e-6 ? unit(rejection) : cameraRight(current);
    return add(scale(current, Math.cos(radians)), scale(tangent, Math.sin(radians)));
  }

  function blendDirection(current, target, weight) {
    return turnToward(current, target, Math.acos(Math.max(-1, Math.min(1, dot(current, target)))) * weight);
  }

  function surfaceClearance(position) {
    if (reference < 0) return null;
    const body = center(reference);
    const delta = subtract(position, body);
    const distance = Math.hypot(...delta);
    const radius = positions[reference * 4 + 3];
    const clearance = shipHalfKm / kmPerAu;
    const shape = reference < metadata.count ? asteroidGeometry[shapeByAsteroid[reference]] : planetGeometry;
    if (distance >= shape.maxRadius * radius + clearance) return null;
    const normal = distance > 0 ? scale(delta, 1 / distance) : scale(pose.forward, -1);
    const hit = surfaceHit(shape.vertices, scale(normal, shape.maxRadius + 0.01), scale(normal, -1));
    const limit = radius * (hit ? Math.hypot(...hit.point) : 1) + clearance;
    return distance < limit ? {position: add(body, scale(normal, limit)), normal} : null;
  }

  function integrateStarship(seconds, elapsed) {
    const brake = held.has("s");
    const move = held.has("w") || pointer?.touch || liftRemaining > 0;
    roll += (Number(held.has("e")) - Number(held.has("q"))) * elapsed * 1.4;
    const initialSpeed = Math.hypot(...velocity);
    if (brake && initialSpeed > 1e-6) {
      pose.forward = turnToward(pose.forward, scale(velocity, -1 / initialSpeed), elapsed * 1.7);
    }
    const {right} = rollBasis(pose.forward, upAxis, roll);
    const sideThrust = (Number(held.has("d")) - Number(held.has("a"))) * 0.0006;
    const anchorGravity = reference >= 0 ? gravityAt(center(reference), reference) : [0, 0, 0];
    const substeps = Math.max(1, Math.min(64, Math.ceil(seconds)));
    const timestep = seconds / substeps;
    powered = false;
    for (let step = 0; step < substeps; step++) {
      const speed = Math.hypot(...velocity);
      const aligned = speed > 1e-6 && dot(pose.forward, velocity) < -0.97 * speed;
      const engine = brake ? (aligned ? Math.min(maxThrust * throttle, speed / Math.max(1e-6, timestep)) : 0)
        : move ? maxThrust * throttle : 0;
      const thrust = add(scale(pose.forward, engine), scale(right, sideThrust));
      const gravity = subtract(gravityAt(pose.position), anchorGravity);
      const midpointVelocity = add(velocity, scale(add(gravity, thrust), timestep / 2));
      pose.position = add(pose.position, scale(midpointVelocity, timestep / kmPerAu));
      velocity = add(midpointVelocity, scale(add(subtract(gravityAt(pose.position), anchorGravity), thrust), timestep / 2));
      const contact = surfaceClearance(pose.position);
      if (contact) {
        pose.position = contact.position;
        const inward = Math.min(0, dot(velocity, contact.normal));
        velocity = subtract(velocity, scale(contact.normal, inward));
      }
      powered ||= engine > 0;
    }
    liftRemaining = Math.max(0, liftRemaining - seconds);
  }

  function surfaceHit(mesh, origin, direction) {
    let hit;
    let closest = Infinity;
    for (let offset = 0; offset < mesh.length; offset += 9) {
      const a = Array.from(mesh.subarray(offset, offset + 3));
      const edge1 = subtract(Array.from(mesh.subarray(offset + 3, offset + 6)), a);
      const edge2 = subtract(Array.from(mesh.subarray(offset + 6, offset + 9)), a);
      const p = cross(direction, edge2);
      const determinant = dot(edge1, p);
      if (determinant <= 1e-10) continue;
      const relative = subtract(origin, a);
      const u = dot(relative, p) / determinant;
      const crossOrigin = cross(relative, edge1);
      const v = dot(direction, crossOrigin) / determinant;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const range = dot(edge2, crossOrigin) / determinant;
      if (range > 0 && range < closest) {
        closest = range;
        hit = {point: add(origin, scale(direction, range)), normal: unit(cross(edge1, edge2))};
      }
    }
    return hit;
  }

  function toggleLanding() {
    if (landing) {
      const {index, normal} = landing;
      pose.position = add(pose.position, scale(normal, (shipHalfKm * surfaceBlend() + 0.002) / kmPerAu));
      pose.forward = normal;
      reference = index;
      landing = undefined;
      velocity = [0, 0, 0];
      liftRemaining = 4;
      manual = true;
      return;
    }
    beginLanding();
  }

  function beginLanding(tourIndex = null) {
    let target;
    let bestRange = Infinity;
    const first = tourIndex ?? 0;
    const last = tourIndex === null ? metadata.count : tourIndex + 1;
    for (let index = first; index < last; index++) {
      const radius = positions[index * 4 + 3];
      if (!radius) continue;
      const shape = asteroidGeometry[shapeByAsteroid[index]];
      const relative = subtract(pose.position, center(index));
      if (dot(relative, relative) > (24 * radius) ** 2) continue;
      const origin = scale(relative, 1 / radius);
      const along = dot(origin, pose.forward);
      const discriminant = along ** 2 - dot(origin, origin) + shape.maxRadius ** 2;
      if (along >= 0 || discriminant < 0) continue;
      const hit = surfaceHit(shape.vertices, origin, pose.forward);
      if (!hit) continue;
      const range = Math.hypot(...subtract(hit.point, origin)) * radius;
      if (range < bestRange) {
        bestRange = range;
        target = {index, radius, relative, ...hit};
      }
    }
    if (!target) return false;
    if (manual && tourIndex === null) {
      const relativeSpeed = Math.hypot(...add(velocity,
        subtract(orbitalVelocity(reference), orbitalVelocity(target.index))));
      if (relativeSpeed ** 2 > 2 * maxThrust * bestRange * kmPerAu) return false;
    }
    const {index, radius, relative, point, normal} = target;
    const deckHeight = Math.min(0.002 / 149597870.7, radius * 0.04);
    const tangent = subtract(pose.forward, scale(normal, dot(pose.forward, normal)));
    const horizon = Math.hypot(...tangent) > 1e-6 ? unit(tangent) : cameraRight(normal);
    landing = {
      index, radius, normal, deckHeight, elapsed: 0, relative, from: pose.forward,
      automatic: tourIndex !== null,
      offset: add(scale(point, radius), scale(normal, deckHeight)),
      facing: unit(add(horizon, scale(normal, -0.18))),
    };
    reference = index;
    manual = !landing.automatic;
    velocity = [0, 0, 0];
    awaken();
    return true;
  }

  function surfaceBlend() {
    if (!landing) return 0;
    if (landing.automatic && landing.elapsed >= ascentStart) {
      return 1 - smooth((landing.elapsed - ascentStart) / ascentSeconds);
    }
    return smooth(landing.elapsed / descentSeconds);
  }

  function updateLanding(elapsed) {
    const before = landing.elapsed;
    landing.elapsed += elapsed;
    const body = center(landing.index);
    const blend = surfaceBlend();
    if (landing.automatic && landing.elapsed >= ascentStart) {
      const onward = guided(progress);
      pose.position = mix(onward.position, add(body, landing.offset), blend);
      pose.forward = unit(mix(onward.forward, landing.facing, blend));
      if (landing.elapsed >= ascentStart + ascentSeconds) {
        landing = undefined;
        reference = -1;
      }
      return;
    }
    pose.position = add(body, mix(landing.relative, landing.offset, blend));
    if (before < descentSeconds) pose.forward = unit(mix(landing.from, landing.facing, blend));
  }

  function drawSky(right, up, forward, focal, camera, skyVisibility) {
    const resolved = [];
    const resolvedStations = [];
    const modeledSlots = new Set();
    const lights = [];
    for (const planet of metadata.planets) {
      const location = center(planet.index);
      const relative = subtract(location, camera);
      const distance = Math.hypot(...relative);
      const radius = positions[planet.index * 4 + 3];
      if (distance === 0) continue;
      if (focal * radius / distance >= 0.7) {
        resolved.push({planet, relative, radius, distance});
        continue;
      }
      // Below a pixel, display the reflected light without enlarging the globe.
      const direction = scale(relative, 1 / distance);
      let brightness = 1;
      if (planet.name !== "sun") {
        const solarDistance = Math.hypot(...location);
        const phase = Math.acos(Math.max(-1, Math.min(1, dot(unit(location), direction))));
        const illuminated = (Math.sin(phase) + (Math.PI - phase) * Math.cos(phase)) / Math.PI;
        const flux = planet.albedo * (radius * 149597870.7 / 6371) ** 2 * illuminated /
          (solarDistance * distance) ** 2;
        brightness = Math.min(1, Math.log1p(25 * flux) * 0.5);
      }
      if (brightness > 0.02) lights.push(...direction, brightness, ...planet.color);
    }
    for (const station of metadata.stations) {
      const state = liveMode ? liveStation(station) : stationState(station, days);
      if (!state) continue;
      modeledSlots.add(metadata.satellites.stationSlots[station.norad] * 7);
      const relative = subtract(state.position, camera);
      const distance = Math.hypot(...relative);
      if (focal * station.span / distance >= 0.8) {
        resolvedStations.push({station, state, relative, distance});
      } else {
        const sunward = unit(scale(state.position, -1));
        const eclipse = dot(state.local, sunward) < 0 &&
          Math.hypot(...cross(state.local, sunward)) < positions[earth.index * 4 + 3];
        if (!eclipse && distance > 0 && distance < 0.00025) {
          const brightness = Math.min(0.24, 0.09 * (0.00005 / distance) ** 2);
          if (brightness > 0.03) lights.push(...scale(relative, 1 / distance), brightness, 0.94, 0.97, 1.0);
        }
      }
    }

    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.useProgram(starProgram);
    gl.bindVertexArray(starGeometry.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, starGeometry.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, stars.byteLength, new Float32Array(lights));
    gl.uniform3fv(starUniforms.right, right);
    gl.uniform3fv(starUniforms.up, up);
    gl.uniform3fv(starUniforms.forward, forward);
    gl.uniform2f(starUniforms.focal, 2 * focal / canvas.width, 2 * focal / canvas.height);
    gl.uniform1f(starUniforms.pixelRatio, canvas.width / Math.max(1, innerWidth));
    gl.uniform1f(starUniforms.nearDistance, 0);
    gl.uniform1f(starUniforms.elapsedYears, days / 365.25);
    gl.uniform3fv(starUniforms.observer, camera);
    gl.uniform1f(starUniforms.skyVisibility, skyVisibility);
    gl.drawArrays(gl.POINTS, 0, stars.byteLength / starStride + lights.length / 7);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    return {planets: resolved, stations: resolvedStations, modeledSlots};
  }

  function catalogSlice() {
    if (!catalogWorker) return null;
    const seconds = days * 86400;
    const index = Math.floor(seconds / catalogStepSeconds);
    const base = satelliteFrames.get(index);
    const following = satelliteFrames.get(index + 1);
    const requested = !base ? index : !following ? index + 1 : null;
    if (pendingFrame === null && requested !== null) {
      pendingFrame = requested;
      catalogWorker.postMessage({index: requested});
    }
    const nearest = base ?? following ?? satelliteFrames.get(index - 1);
    if (!nearest) return null;
    const originIndex = base ? index : following ? index + 1 : index - 1;
    const dt = seconds - originIndex * catalogStepSeconds;
    const t = dt / catalogStepSeconds, t2 = t * t, t3 = t2 * t;
    const a = 2 * t3 - 3 * t2 + 1, b = -2 * t3 + 3 * t2;
    const c = (t3 - 2 * t2 + t) * catalogStepSeconds, d = (t3 - t2) * catalogStepSeconds;
    return {base, following, nearest, dt, a, b, c, d};
  }

  function liveStation(station) {
    const frame = catalogSlice();
    const offset = metadata.satellites.stationSlots[station.norad] * 7;
    if (!frame || !Number.isFinite(frame.nearest[offset])) return null;
    const {base, following, nearest, dt, a, b, c, d} = frame;
    const local = [0, 1, 2].map(axis => {
      const i = offset + axis;
      const km = base && following && Number.isFinite(following[offset])
        ? a * base[i] + b * following[i] + c * base[i + 3] + d * following[i + 3]
        : nearest[i] + dt * nearest[i + 3];
      return km / kmPerAu;
    });
    const radial = unit(local);
    const side = unit(cross(Array.from(nearest.subarray(offset + 3, offset + 6)), radial));
    const tangent = cross(radial, side);
    return {local, radial, side, tangent, position: add(center(earth.index), local)};
  }

  function drawCatalogSatellites(right, up, forward, focal, camera, nearDistance, modeledSlots, exposure) {
    const earthCenter = center(earth.index);
    const [cx, cy, cz] = scale(subtract(camera, earthCenter), kmPerAu);
    if (cx * cx + cy * cy + cz * cz > 500000 ** 2) return;
    const frame = catalogSlice();
    if (!frame) return;
    const {base, following, nearest, dt, a, b, c, d} = frame;
    const [sx, sy, sz] = unit(scale(earthCenter, -1));
    const [fx, fy, fz] = forward;
    const radiusSquared = (positions[earth.index * 4 + 3] * kmPerAu) ** 2;
    const palettes = [[0.91, 0.96, 1, 0.22], [0.84, 0.74, 0.59, 0.13],
      [0.76, 0.79, 0.83, 0.075], [0.83, 0.87, 0.91, 0.09]];
    let count = 0;
    for (let offset = 0; offset < nearest.length; offset += 7) {
      if (modeledSlots.has(offset) || !Number.isFinite(nearest[offset])) continue;
      let x, y, z;
      if (base && following && Number.isFinite(following[offset])) {
        x = a * base[offset] + b * following[offset] + c * base[offset + 3] + d * following[offset + 3];
        y = a * base[offset + 1] + b * following[offset + 1] + c * base[offset + 4] + d * following[offset + 4];
        z = a * base[offset + 2] + b * following[offset + 2] + c * base[offset + 5] + d * following[offset + 5];
      } else {
        x = nearest[offset] + dt * nearest[offset + 3];
        y = nearest[offset + 1] + dt * nearest[offset + 4];
        z = nearest[offset + 2] + dt * nearest[offset + 5];
      }
      const geocentric = x * x + y * y + z * z;
      if (geocentric <= radiusSquared) continue;
      const daySide = x * sx + y * sy + z * sz;
      if (daySide < 0 && geocentric - daySide * daySide < radiusSquared) continue;
      const dx = x - cx, dy = y - cy, dz = z - cz;
      if (dx * fx + dy * fy + dz * fz <= 0) continue;
      const rangeSquared = dx * dx + dy * dy + dz * dz;
      const [red, green, blue, strength] = palettes[nearest[offset + 6]];
      const illuminated = 0.5 - 0.5 * (dx * sx + dy * sy + dz * sz) / Math.max(1, Math.sqrt(rangeSquared));
      const brightness = strength * (0.22 + 0.78 * illuminated) / (1 + rangeSquared / (4900 ** 2));
      if (brightness < 0.008) continue;
      catalogLights[count++] = dx / kmPerAu;
      catalogLights[count++] = dy / kmPerAu;
      catalogLights[count++] = dz / kmPerAu;
      catalogLights[count++] = brightness;
      catalogLights[count++] = red;
      catalogLights[count++] = green;
      catalogLights[count++] = blue;
    }
    if (!count) return;
    gl.useProgram(starProgram);
    gl.bindVertexArray(satelliteGeometry.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, satelliteGeometry.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, catalogLights.subarray(0, count));
    gl.uniform3fv(starUniforms.right, right);
    gl.uniform3fv(starUniforms.up, up);
    gl.uniform3fv(starUniforms.forward, forward);
    gl.uniform2f(starUniforms.focal, 2 * focal / canvas.width, 2 * focal / canvas.height);
    gl.uniform1f(starUniforms.nearDistance, nearDistance);
    gl.uniform1f(starUniforms.skyVisibility, exposure);
    gl.depthFunc(gl.GEQUAL);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    gl.drawArrays(gl.POINTS, 0, count / 7);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.depthFunc(gl.GREATER);
  }

  function launchFeed() {
    if (exteriorVisible || manual || liveMode || viewscreenFeed !== "forward") return null;
    const seconds = launchSecondsAt(launchElapsed);
    if (seconds < 13) return "PAD CAMERA";
    if (seconds >= launchEvents.staging - 9 && seconds < launchEvents.staging + 40) return "STAGING CAMERA";
    return null;
  }

  function vehicleView(interior = bridgeOpen) {
    const direction = pose.forward;
    const launch = !liveMode && !manual && launchElapsed < launchDuration ? launchState() : null;
    let verticalAxis = upAxis;
    if (launch) verticalAxis = launch.up;
    else if (deepSkyMission && !manual && !landing) {
      const radial = unit(subtract(pose.position, center(earth.index)));
      verticalAxis = blendDirection(radial, upAxis, easeMotion(transferElapsed / attitudeTransferDuration));
    } else if (landing) verticalAxis = unit(mix(upAxis, landing.normal, surfaceBlend()));
    else if (!manual && departureElapsed < departureSeconds) {
      const radial = unit(subtract(pose.position, center(earth.index)));
      verticalAxis = unit(mix(radial, upAxis, smooth((departureElapsed - flybyEnd) / 1.35)));
    }
    let shipPosition = pose.position;
    let nose = !manual && !landing ? pose.guidance?.nose ?? direction : direction;
    if (landing) {
      const blend = surfaceBlend();
      nose = blendDirection(direction, landing.normal, blend);
      shipPosition = add(shipPosition, scale(landing.normal, shipHalfKm * blend / kmPerAu));
    } else if (!launch && !manual && departureElapsed < ascentToOrbit) {
      const radial = unit(subtract(pose.position, center(earth.index)));
      const upright = 1 - smooth(departureElapsed / ascentToOrbit);
      nose = unit(mix(direction, radial, upright));
      shipPosition = add(shipPosition, scale(radial, shipHalfKm * upright / kmPerAu));
    } else if (!manual && departureElapsed >= flybyEnd && departureElapsed < departureSeconds) {
      const radial = unit(subtract(pose.position, center(earth.index)));
      const outbound = blendDirection(radial, guided(0).forward, smooth((departureElapsed - flybyEnd) / 6));
      nose = blendDirection(direction, outbound, smooth((departureElapsed - flybyEnd) / 1.25));
    }
    const chaseHeading = !manual && !landing && pose.guidance ? nose : direction;
    const view = rollBasis(chaseHeading, verticalAxis, 0);
    const body = rollBasis(nose, verticalAxis, roll);
    const aftAlignment = deepSkyMission && !manual && !launch ? easeMotion(Math.min(1, transferElapsed / 2)) : 0;
    const offset = add(scale(nose, -0.145), add(scale(body.right, 0.042 - 0.032 * aftAlignment),
      scale(body.up, 0.024 - 0.014 * aftAlignment)));
    const chase = add(shipPosition, scale(offset, 1 / kmPerAu));
    let camera = (manual && !landing ? surfaceClearance(chase)?.position : null) ?? chase;
    const look = add(scale(chaseHeading, 0.031), scale(view.up, 0.008));
    let forward = blendDirection(unit(subtract(add(shipPosition, scale(look, 1 / kmPerAu)), camera)), nose, aftAlignment);
    const orientation = [...body.right, ...body.up, ...scale(nose, -1)];
    if (interior) {
      if (launch && launchFeed()) return {...vehicleView(false), externalFeed: true};
      const cabin = add(scale(nose, (0.01583 - 0.00117 * chairPosition) / kmPerAu),
        add(scale(body.right, (-0.00122 * (1 - chairPosition)) / kmPerAu),
          scale(body.up, -0.00035 / kmPerAu)));
      let screenPosition = add(shipPosition, cabin);
      let screenForward = viewscreenFeed === "viewport" ? nose : direction;
      if (viewscreenFeed === "aft") {
        screenPosition = add(shipPosition, scale(nose, -0.027 / kmPerAu));
        screenForward = scale(nose, -1);
      } else if (viewscreenFeed === "earth") {
        screenForward = unit(subtract(center(earth.index), screenPosition));
      }
      return {position: screenPosition, forward: screenForward, verticalAxis: body.up, shipPosition, orientation, launch};
    }
    if (launch) {
      const coast = smooth((launch.seconds - launchEvents.upperCutoff) / (departureSecondsAfterLaunch - launchEvents.upperCutoff));
      const side = launch.north;
      const opening = add(scale(direction, -0.102), scale(side, 0.17));
      const trailing = add(scale(direction, -0.185), scale(side, 0.11));
      const lift = smooth(launch.altitude / 0.35);
      const tracking = mix(opening, trailing, lift);
      const staging = smooth((launch.seconds - launchEvents.staging + 6) / 7) * (1 - smooth((launch.seconds - launchEvents.staging - 11) / 21));
      const stackDistance = Math.hypot(...subtract(boosterPose(shipPosition, nose).position, shipPosition)) * kmPerAu;
      const wideShot = add(scale(direction, -0.13 - Math.min(0.32, stackDistance)),
        add(scale(side, 0.14), scale(launch.up, 0.03)));
      const launchCamera = add(shipPosition, scale(mix(tracking, wideShot, staging), 1 / kmPerAu));
      camera = mix(launchCamera, camera, coast);
      const stacked = 1 - smooth((launch.seconds - launchEvents.staging + 2) / 5);
      const launchAim = add(shipPosition, scale(nose, -0.043 * stacked / kmPerAu));
      forward = blendDirection(unit(subtract(launchAim, launchCamera)), forward, coast);
    }
    if (chaseYaw || chasePitch) {
      const {right, up} = rollBasis(forward, verticalAxis, 0);
      const horizontal = add(scale(forward, Math.cos(chaseYaw)), scale(right, Math.sin(chaseYaw)));
      forward = add(scale(horizontal, Math.cos(chasePitch)), scale(up, Math.sin(chasePitch)));
    }
    return {position: camera, forward, verticalAxis, shipPosition, orientation, launch};
  }

  function drawStarship(view) {
    // The chase camera's nearby vehicle uses its own near plane.
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    gl.uniform1f(uniforms.nearDistance, 0.0005 / kmPerAu);
    gl.uniform1f(uniforms.engineOpacity, 1);
    function drawPart({mesh, color}, material) {
      gl.bindVertexArray(mesh.vao);
      gl.uniform1i(uniforms.materialMode, material);
      gl.uniform3fv(uniforms.planetColor, color);
      gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.vertices.length / 3, 1);
    }
    function place(origin, orientation, scaleKm) {
      gl.uniformMatrix3fv(uniforms.modelRotation, false, orientation);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0,
        new Float32Array([...subtract(origin, view.position), scaleKm / kmPerAu]));
    }
    const vacuum = vacuumFraction(view);
    const vacuumParticles = [];
    if (view.launch) {
      const {altitude, site, siteRotation, seconds, separation, north} = view.launch;
      const east = siteRotation.slice(0, 3);
      const up = siteRotation.slice(6, 9);
      gl.uniform3fv(uniforms.launchLight, launchSun(view.launch));
      if (altitude < 2) {
        place(site, siteRotation, 0.001);
        for (const part of launchHardware.site) drawPart(part, part.material);
        if (launchTerrainReady) {
          gl.bindTexture(gl.TEXTURE_2D, launchTerrainTexture);
          drawPart(launchHardware.terrain, launchHardware.terrain.material);
        }
        if (altitude < 0.65 && gl.getContextAttributes().stencil) {
          const sun = launchSun(view.launch);
          const shadowPlane = dot(subtract(site, view.position), up) + 0.00016 / kmPerAu;
          gl.uniform4fv(uniforms.launchShadowPlane, [...up, shadowPlane]);
          gl.uniform3fv(uniforms.launchShadowSun, scale(sun, 1 / dot(sun, up)));
          gl.clear(gl.STENCIL_BUFFER_BIT);
          gl.enable(gl.STENCIL_TEST);
          gl.stencilFunc(gl.EQUAL, 0, 0xFF);
          gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
          gl.disable(gl.CULL_FACE);
          gl.depthMask(false);
          for (const part of launchHardware.shadowCasters) drawPart(part, 13);
          const nose = scale(view.orientation.slice(6, 9), -1);
          place(boosterPose(view.shipPosition, nose).position, view.orientation, 0.001);
          drawPart(launchHardware.booster, 13);
          place(view.shipPosition, view.orientation, shipLengthMeters / 1000);
          for (const hull of starship.slice(0, 2)) drawPart(hull, 13);
          gl.uniform4f(uniforms.launchShadowPlane, 0, 0, 0, 0);
          gl.disable(gl.BLEND);
          gl.disable(gl.STENCIL_TEST);
          gl.enable(gl.CULL_FACE);
          gl.depthMask(true);
        }
        const open = 0.45 + 0.52 * smooth((launchElapsed - 0.5) / 4);
        for (let index = 0; index < launchHardware.arms.length; index++) {
          const side = index * 2 - 1;
          const angle = -side * open;
          const armX = add(scale(east, Math.cos(angle)), scale(north, Math.sin(angle)));
          const armY = add(scale(east, -Math.sin(angle)), scale(north, Math.cos(angle)));
          const pivot = add(site, scale(add(scale(east, 23), add(scale(north, side * 5), scale(up, 84))), 0.001 / kmPerAu));
          place(pivot, [...armX, ...armY, ...up], 0.001);
          drawPart(launchHardware.arms[index], 4);
        }
      }
      if (separation < 60) {
        const nose = scale(view.orientation.slice(6, 9), -1);
        const {position: boosterPosition, forward: boosterNose} = boosterPose(view.shipPosition, nose);
        const basis = rollBasis(boosterNose, north, 0);
        const boosterRotation = [...basis.right, ...basis.up, ...scale(boosterNose, -1)];
        place(boosterPosition, boosterRotation, 0.001);
        drawPart(launchHardware.booster, 14);
        drawPart(launchHardware.boosterDetails, 5);
        drawPart(launchHardware.stagingRing, 5);
        const {boosterRings} = launchEngines(seconds);
        if (boosterRings && vacuum) {
          addVacuumPlume(vacuumParticles, view, boosterPosition, boosterRotation,
            {mount: [0, 0, 36.6], axis: [0, 0, 1], radius: boosterRings === 1 ? 1.1 : 3.4},
            70, 0.32, vacuum * 0.94, [0.62, 0.79, 1.0]);
        }
        if (boosterRings && vacuum < 1) {
          gl.enable(gl.BLEND);
          gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
          gl.depthMask(false);
          gl.uniform1f(uniforms.engineOpacity, 1 - vacuum);
          for (let ring = 0; ring < boosterRings; ring++) drawPart(launchHardware.exhaust[ring], 6);
          gl.uniform1f(uniforms.engineOpacity, 1);
          gl.depthMask(true);
          gl.disable(gl.BLEND);
        }
      }
    }
    place(view.shipPosition, view.orientation, shipLengthMeters / 1000);
    const upperLaunchBurn = Boolean(view.launch && launchEngines(view.launch.seconds).upper);
    const exhaust = powered || (!manual && !landing && progress < 1 && pose.guidance?.powered) || upperLaunchBurn ||
      (landing?.automatic && landing.elapsed > ascentStart);
    const braking = !manual && !landing && progress < 1 && pose.guidance?.braking;
    const maneuver = !manual ? pose.maneuver : null;
    const warp = maneuver?.flame ?? 0;
    const torque = maneuver?.gimbal ? [0, 0, 0] : maneuver?.torque ?? [0, 0, 0];
    const right = view.orientation.slice(0, 3), up = view.orientation.slice(3, 6);
    const pitch = dot(torque, right), yaw = dot(torque, up);
    const force = maneuver?.force ?? [0, 0, 0];
    const sway = dot(force, right), lift = dot(force, up);
    const jets = new Map([
      ["rcs-x-1", Math.max(0, -yaw)], ["rcs-x--1", Math.max(0, yaw)],
      ["rcs-y-1", Math.max(0, pitch)], ["rcs-y--1", Math.max(0, -pitch)],
    ]);
    for (const {mesh, color, plume, vacuumPlume, brakePlume, tiles, brushedHull, key, outlets} of starship) {
      const translationJet = key?.startsWith("translate-");
      const attitudeJet = key?.startsWith("rcs-");
      const direction = translationJet ? key.startsWith("translate-x") ? sway : lift : 0;
      const translation = Math.max(0, key?.endsWith("--1") ? -direction : direction);
      const steeringJet = attitudeJet || translationJet;
      const strength = translationJet ? 1 - Math.exp(-Math.sqrt(translation)) :
        attitudeJet ? Math.min(1, (jets.get(key) ?? 0) * 5) : 0;
      if ((plume && !exhaust && !warp) || (vacuumPlume && !upperLaunchBurn && !warp) || (brakePlume && !braking)) continue;
      if (key && (steeringJet ? strength < 0.015 : !manual || landing || !held.has(key))) continue;
      const hot = upperLaunchBurn && (plume || vacuumPlume);
      const warpPlume = warp > 0 && (plume || vacuumPlume);
      const thrust = warpPlume ? warp : steeringJet ? strength : 1;
      if (outlets && vacuum) {
        const exhaustColor = warpPlume ? [0.69, 0.39, 1.0] : hot ? [0.60, 0.80, 1.0] : color;
        const main = plume || vacuumPlume;
        const force = maneuver?.thrust;
        const gimbal = main && hot && force && Math.hypot(...force) > 0 ? scale(unit(force), -1) : undefined;
        for (const outlet of outlets) {
          addVacuumPlume(vacuumParticles, view, view.shipPosition, view.orientation, outlet,
            main ? (vacuumPlume ? 47 : 33) : brakePlume ? 13 : 7,
            main ? 0.23 : 0.33, vacuum * thrust, exhaustColor, gimbal);
        }
      }
      if (outlets && vacuum === 1) continue;
      if (outlets) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        gl.depthMask(false);
        gl.uniform1f(uniforms.engineOpacity, thrust * (1 - vacuum));
      }
      drawPart({mesh, color: warpPlume ? [0.63, 0.20, 1.0] : hot ? [1, 0.79, 0.53] : color},
        outlets ? 6 : tiles ? 7 : brushedHull ? 14 : 5);
      if (outlets) {
        gl.uniform1f(uniforms.engineOpacity, 1);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
    }
    paintExhaust(view, vacuumParticles, true);
    gl.uniform3f(uniforms.launchLight, 0, 0, 0);
  }

  const deepSkyProgram = gl.createProgram();
  gl.attachShader(deepSkyProgram, shader(gl.VERTEX_SHADER, `#version 300 es
    out vec2 uv;
    void main() {
      vec2 position = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
      uv = position * vec2(0.5, -0.5) + 0.5;
      gl_Position = vec4(position, 0.0, 1.0);
    }
  `));
  gl.attachShader(deepSkyProgram, shader(gl.FRAGMENT_SHADER, `#version 300 es
    precision mediump float;
    uniform sampler2D image;
    uniform vec2 crop;
    uniform float opacity;
    in vec2 uv;
    out vec4 color;
    void main() {
      color = vec4(texture(image, (uv - 0.5) * crop + 0.5).rgb, opacity);
    }
  `));
  gl.linkProgram(deepSkyProgram);
  if (!gl.getProgramParameter(deepSkyProgram, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(deepSkyProgram));
  const deepSkyVao = gl.createVertexArray();
  const deepSkyTexture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, deepSkyTexture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  const deepSkyCrop = gl.getUniformLocation(deepSkyProgram, "crop");
  const deepSkyOpacity = gl.getUniformLocation(deepSkyProgram, "opacity");

  function drawDeepSkyBackground(opacity) {
    gl.useProgram(deepSkyProgram);
    gl.bindVertexArray(deepSkyVao);
    gl.bindTexture(gl.TEXTURE_2D, deepSkyTexture);
    const aspect = (canvas.width / canvas.height) / (orionImage.width / orionImage.height);
    gl.uniform2f(deepSkyCrop, Math.min(1, aspect), Math.min(1, 1 / aspect));
    gl.uniform1f(deepSkyOpacity, opacity);
    gl.disable(gl.DEPTH_TEST);
    if (opacity < 1) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
  }

  function setFlightCamera(right, up, forward, position, focal) {
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    gl.uniform3fv(uniforms.right, right);
    gl.uniform3fv(uniforms.up, up);
    gl.uniform3fv(uniforms.forward, forward);
    gl.uniform3fv(uniforms.camera, position);
    gl.uniform2f(uniforms.focal, 2 * focal / canvas.width, 2 * focal / canvas.height);
  }

  const skyTooltip = document.querySelector("#sky-tooltip");
  const toSkyEcliptic = ([x, y, z]) => unit([x, 0.917482 * y + 0.397777 * z, -0.397777 * y + 0.917482 * z]);
  const namedDirections = skyGuide.stars.map(({name, ra, dec}) => {
    const a = ra * Math.PI / 180, d = dec * Math.PI / 180;
    return {name, direction: toSkyEcliptic([Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)])};
  });
  const figureLines = skyGuide.figures.flatMap(({n: name, poly}) => poly.flatMap(path => {
    const directions = path.map(toSkyEcliptic);
    return directions.slice(1).map((end, i) => ({name, start: directions[i], end}));
  }));
  const starDirections = new Float32Array(stars.buffer);
  const starMotionData = new Float32Array(starMotions.buffer);
  let hoverPoint, nextSkyPick = 0;

  function skyStarLabel(direction, catalog, distance) {
    const [x, y, z] = unit(direction);
    const normalized = [x, y, z];
    let best = Math.cos(0.04 * Math.PI / 180), name;
    for (const entry of namedDirections) {
      const agreement = dot(normalized, entry.direction);
      if (agreement > best) {
        best = agreement;
        name = entry.name;
      }
    }
    const ra = ((Math.atan2(0.917482 * y - 0.397777 * z, x) * 180 / Math.PI + 360) % 360).toFixed(2);
    const dec = (Math.asin(Math.max(-1, Math.min(1, 0.397777 * y + 0.917482 * z))) * 180 / Math.PI).toFixed(2);
    const details = distance > 0 ? `${distance.toLocaleString(undefined, {maximumFractionDigits: 1})} ly` :
      `RA ${ra}° · Dec ${dec}°`;
    return `${name ?? (catalog ? `${catalog} star` : "Catalog star")} · ${details}`;
  }

  function updateSkyHover(view, right, up, deepRenderer, starExposure, localSky) {
    if (!hoverPoint || pointer || bridgeOpen || focusDialog.open) {
      skyTooltip.hidden = true;
      return;
    }
    const now = performance.now();
    if (now < nextSkyPick) return;
    nextSkyPick = now + 90;
    const rect = canvas.getBoundingClientRect();
    const {x, y} = hoverPoint;
    if (hitsStarship(x, y)) {
      skyTooltip.hidden = true;
      return;
    }
    const px = x - rect.left - rect.width / 2, py = rect.height / 2 - (y - rect.top);
    const focal = Math.min(rect.width, rect.height) * 0.85;
    const {position, forward} = view;
    const ray = unit(add(forward, add(scale(right, px / focal), scale(up, py / focal))));
    let label, planetDepth = Infinity;
    if (localSky) {
      for (const planet of metadata.planets) {
        const relative = subtract(center(planet.index), position);
        const depth = dot(relative, ray);
        if (depth <= 0) continue;
        const radius = positions[planet.index * 4 + 3];
        const apparentRadius = radius * focal / Math.hypot(...relative);
        const pickRadius = apparentRadius >= 0.7 ? radius : depth * 4 / focal;
        const miss = Math.hypot(...cross(relative, ray));
        if (miss > pickRadius) continue;
        const surface = depth - Math.sqrt(Math.max(0, radius ** 2 - miss ** 2));
        if (surface >= planetDepth) continue;
        planetDepth = surface;
        const distance = Math.max(0, surface * kmPerAu);
        const name = planet.name[0].toUpperCase() + planet.name.slice(1);
        label = `${name} · ${Math.round(distance).toLocaleString()} km`;
      }
    }
    if (!label && deepRenderer?.pick && starExposure > 0.05) {
      const hit = deepRenderer.pick(2 * px / rect.width, 2 * py / rect.height, 4 / rect.width, 4 / rect.height);
      if (hit) label = hit.constellation ? `${hit.constellation} · Constellation artwork` :
        skyStarLabel(hit.direction, hit.catalog, hit.distance);
    }
    if (!label && !deepRenderer && starExposure > 0.05) {
      let best = 25, selected = -1;
      const years = days / 365.25;
      for (let i = 0, j = 0; i < starDirections.length; i += 7, j += 4) {
        if (starDirections[i + 3] * starExposure < 0.025) continue;
        const a = starDirections[i] + starMotionData[j] * years - position[0] * starMotionData[j + 3];
        const b = starDirections[i + 1] + starMotionData[j + 1] * years - position[1] * starMotionData[j + 3];
        const c = starDirections[i + 2] + starMotionData[j + 2] * years - position[2] * starMotionData[j + 3];
        const depth = a * forward[0] + b * forward[1] + c * forward[2];
        if (depth <= 0) continue;
        const dx = (a * right[0] + b * right[1] + c * right[2]) * focal / depth - px;
        const dy = (a * up[0] + b * up[1] + c * up[2]) * focal / depth - py;
        const distance = dx * dx + dy * dy;
        if (distance >= best) continue;
        best = distance;
        selected = i;
      }
      if (selected >= 0) {
        const inverseDistance = starMotionData[selected / 7 * 4 + 3];
        label = skyStarLabel(starDirections.subarray(selected, selected + 3), null,
          inverseDistance > 0 ? 1 / (inverseDistance * auPerLightYear) : 0);
      }
    }
    if (!label && starExposure > 0.05) {
      let best = 36;
      const project = direction => {
        const depth = dot(direction, forward);
        return depth > 0 ? [dot(direction, right) * focal / depth, dot(direction, up) * focal / depth] : null;
      };
      for (const figure of figureLines) {
        const a = project(figure.start), b = project(figure.end);
        if (!a || !b) continue;
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const fraction = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / Math.max(1, dx * dx + dy * dy)));
        const distance = (px - a[0] - fraction * dx) ** 2 + (py - a[1] - fraction * dy) ** 2;
        if (distance >= best) continue;
        best = distance;
        label = `${figure.name} · Constellation`;
      }
    }
    skyTooltip.hidden = !label;
    if (!label) return;
    skyTooltip.textContent = label;
    skyTooltip.style.left = `${Math.max(4, Math.min(x + 12, rect.right - skyTooltip.offsetWidth - 4))}px`;
    skyTooltip.style.top = `${Math.max(4, Math.min(y + 12, rect.bottom - skyTooltip.offsetHeight - 4))}px`;
  }

  function drawFlight(view, exterior = false) {
    const {position, forward, verticalAxis} = view;
    const [cx, cy, cz] = position;
    const [fx, fy, fz] = forward;
    const [rx, ry, rz] = cameraRight(forward, verticalAxis);
    const [ux, uy, uz] = cross([rx, ry, rz], forward);
    const focal = Math.min(canvas.width, canvas.height) * 0.85;
    const launchAltitude = view.launch?.altitude ??
      (deepSkyMission && !manual && transferElapsed < attitudeDuration ?
        (Math.hypot(...subtract(view.shipPosition, center(earth.index))) - positions[earth.index * 4 + 3]) * kmPerAu : Infinity);
    const launchStarExposure = 1 - Math.exp(-Math.max(0, launchAltitude - 24) / 32);
    const renderer = deepSkyMission && !manual ? deepSkyRenderer() : null;
    let gaiaBlend = 0;
    if (renderer?.allSkyStarCount) {
      const now = performance.now();
      gaiaReadyAt ??= now;
      gaiaBlend = smooth((now - gaiaReadyAt) / 950);
    }
    const deepVisibility = launchStarExposure * gaiaBlend;
    if (deepVisibility) {
      renderer.frame(forward, [ux, uy, uz], canvas.width, canvas.height, focal, Boolean(orionState),
        orionState?.flightPhase === "warp" && !orionState.flipping ? pose.maneuver?.flame ?? 0 : 0);
      orionImage = renderer.canvas;
      gl.bindTexture(gl.TEXTURE_2D, deepSkyTexture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, orionImage);
    }
    if (!exterior) updateSkyHover(view, [rx, ry, rz], [ux, uy, uz],
      deepVisibility > 0.5 ? renderer : null, launchStarExposure, (orionState?.traveled ?? 0) < 0.1);
    if (orionState?.traveled >= 0.1 && deepVisibility === 1) {
      drawDeepSkyBackground(1);
      if (exterior || !bridgeOpen) {
        setFlightCamera([rx, ry, rz], [ux, uy, uz], forward, position, focal);
        drawStarship(view);
      }
      return;
    }
    const edgeX = canvas.width / 2 / focal, edgeY = canvas.height / 2 / focal;
    for (const shape of asteroidGeometry) shape.visible.length = 0;
    let closest = Infinity;
    let closestSurface = Infinity;
    for (let slot = 0; slot < visible.length; slot += 4) {
      const radius = positions[slot + 3];
      if (!radius) continue;
      const shape = asteroidGeometry[shapeByAsteroid[slot / 4]];
      const bound = radius * shape.maxRadius;
      const x = positions[slot] - cx;
      const y = positions[slot + 1] - cy;
      const z = positions[slot + 2] - cz;
      const distanceSquared = x * x + y * y + z * z;
      if (distanceSquared < closest) {
        closest = distanceSquared;
        nearestIndex = slot / 4;
      }
      const depth = x * fx + y * fy + z * fz;
      if (depth + bound <= 0 || bound * focal < 0.15 * depth) continue;
      const horizontal = x * rx + y * ry + z * rz;
      const vertical = x * ux + y * uy + z * uz;
      if (Math.abs(horizontal) > edgeX * (depth + bound) + bound ||
          Math.abs(vertical) > edgeY * (depth + bound) + bound) continue;
      closestSurface = Math.min(closestSurface, Math.sqrt(distanceSquared) - bound);
      shape.visible.push(x, y, z, radius);
    }
    const haze = view.launch ? Math.exp(-view.launch.altitude / 13) : 0;
    gl.clearColor(0.018, 0.024, 0.046, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (deepVisibility) drawDeepSkyBackground(deepVisibility);
    if (view.launch && haze > 0.001) drawLaunchAtmosphere(view.launch, [rx, ry, rz], [ux, uy, uz], forward, focal, haze);
    const {planets, stations, modeledSlots} = drawSky([rx, ry, rz], [ux, uy, uz], forward, focal, position, launchStarExposure * (1 - gaiaBlend));
    setFlightCamera([rx, ry, rz], [ux, uy, uz], forward, position, focal);
    gl.uniformMatrix3fv(uniforms.modelRotation, false, identityRotation);
    gl.uniform1i(uniforms.materialMode, 0);
    gl.bindTexture(gl.TEXTURE_2D, baseTexture);
    for (const {radius, distance} of planets) closestSurface = Math.min(closestSurface, distance - radius);
    for (const {station, distance} of stations) closestSurface = Math.min(closestSurface, distance - station.span / 2);
    const onLaunch = !manual && departureElapsed < ascentToOrbit;
    const minimumNear = landing ? landing.deckHeight * 0.05 : onLaunch ? 0.001 / kmPerAu : 1e-14;
    const nearDistance = Math.max(minimumNear, Math.min(1e-6, closestSurface * 0.02));
    gl.uniform1f(uniforms.nearDistance, nearDistance);
    for (const shape of asteroidGeometry) {
      if (!shape.visible.length) continue;
      gl.bindVertexArray(shape.vao);
      visible.set(shape.visible);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, visible.subarray(0, shape.visible.length));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, shape.vertices.length / 3, shape.visible.length / 4);
    }
    for (const {planet, relative, radius} of planets) {
      const closeMoon = planet.name === "moon" && focal * radius / Math.hypot(...relative) >= 12;
      if (closeMoon && !lunarRequested) loadLunarMaps();
      const lunar = closeMoon && lunarGeometry;
      const geometry = lunar || (planet.name === "earth" ? earthGlobeGeometry : planetGeometry);
      if (lunar) {
        // Approximate synchronous orientation in ecliptic coordinates.
        const near = unit(subtract(center(earth.index), center(moon.index)));
        const east = unit(cross([0,0,1], near));
        gl.uniformMatrix3fv(uniforms.modelRotation, false, [...near, ...east, ...cross(near, east)]);
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, lunarMaps[1]);
        gl.uniform1i(uniforms.lunarSlopes, 2);
        gl.activeTexture(gl.TEXTURE3);
        gl.bindTexture(gl.TEXTURE_2D, lunarMaps[2]);
        gl.uniform1i(uniforms.lunarHeight, 3);
        gl.activeTexture(gl.TEXTURE0);
      }
      gl.bindVertexArray(geometry.vao);
      if (planet.name === "earth") {
        gl.uniform1f(uniforms.earthRotation, (earthRotationAtEpoch + days * 1.0027378) % 1);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, earthObservationTexture);
        gl.uniform1i(uniforms.earthObservationMap, 1);
        gl.activeTexture(gl.TEXTURE0);
      }
      gl.uniform1i(uniforms.materialMode, lunar ? 15 : planet.name === "earth" && planet.texture ? 12 :
        planet.name === "sun" ? 3 : planet.texture ? 2 : 1);
      gl.uniform3fv(uniforms.planetColor, planet.color);
      gl.bindTexture(gl.TEXTURE_2D, lunar ? lunarMaps[0] : planet.texture || baseTexture);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array([...relative, radius]));
      gl.drawArraysInstanced(gl.TRIANGLES, 0, geometry.vertices.length / 3, 1);
      if (lunar) gl.uniformMatrix3fv(uniforms.modelRotation, false, identityRotation);
    }
    gl.uniform1i(uniforms.materialMode, 4);
    for (const {station, state, relative} of stations) {
      gl.uniformMatrix3fv(uniforms.modelRotation, false, [...state.side, ...state.tangent, ...state.radial]);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array([...relative, station.span]));
      for (const {mesh, color} of stationMeshes[station.name]) {
        gl.bindVertexArray(mesh.vao);
        gl.uniform3fv(uniforms.planetColor, color);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.vertices.length / 3, 1);
      }
    }
    drawCatalogSatellites([rx, ry, rz], [ux, uy, uz], forward, focal, position, nearDistance,
      modeledSlots, launchStarExposure);
    if (view.launch && launchWeather && launchAltitude < 110) {
      const opacity = smooth((performance.now() - launchWeather.received) / 2000) *
        (1 - smooth((launchAltitude - 65) / 45));
      if (opacity > 0) drawLaunchAtmosphere(view.launch, [rx, ry, rz], [ux, uy, uz], forward, focal, opacity, position);
    }
    if (exterior || !bridgeOpen || view.externalFeed) {
      drawStarship(view);
      if (view.launch) drawLaunchExhaust(view);
    }
  }

  function openDisplay(id) {
    focusedDisplay = id;
    nextFocusFrame = 0;
    if (id === "viewport") {
      focusDialog.insertBefore(hud, focusDialog.lastElementChild);
      hud.hidden = false;
    }
    focusDialog.showModal();
    awaken();
  }

  document.querySelector("#close-display").addEventListener("click", () => focusDialog.close());
  focusDialog.addEventListener("close", () => {
    focusedDisplay = undefined;
    bridge.prepend(hud);
    awaken();
  });

  function renderFocusedDisplay(now) {
    if (!focusedDisplay || now < nextFocusFrame) return;
    nextFocusFrame = now + 40;
    const source = {viewport: bridgeModel.viewportDisplay, exterior: exteriorPreview, route: routePreview,
      dashboard: dashboardPreview}[focusedDisplay];
    if (focusImage.width !== source.width || focusImage.height !== source.height) {
      focusImage.width = source.width;
      focusImage.height = source.height;
    }
    focusContext.drawImage(source, 0, 0);
  }

  function renderBridge() {
    if (!bridgeOpen || !bridgeModel) return;
    const corners = bridgeModel.render(chairPosition, cabinYaw, cabinPitch,
      Math.max(1, innerWidth), Math.max(1, innerHeight), Math.min(devicePixelRatio || 1, 2));
    canvas.classList.add("bridge-view");
    if (focusDialog.open) return;
    hud.hidden = !corners;
    if (!corners) return;
    // Map the flat overlay onto the display's projected quadrilateral as the chair camera turns.
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = corners;
    const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
    const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
    const determinant = dx1 * dy2 - dx2 * dy1;
    if (Math.abs(determinant) < 1e-6) {
      hud.hidden = true;
      return;
    }
    const g = (dx3 * dy2 - dx2 * dy3) / determinant;
    const h = (dx1 * dy3 - dx3 * dy1) / determinant;
    const width = hud.offsetWidth, height = hud.offsetHeight;
    hud.style.transform = `matrix3d(${[
      (x1 - x0 + g * x1) / width, (y1 - y0 + g * y1) / width, 0, g / width,
      (x3 - x0 + h * x3) / height, (y3 - y0 + h * y3) / height, 0, h / height,
      0, 0, 1, 0, x0, y0, 0, 1,
    ].join(",")})`;
  }

  function dashboardTelemetry(launching) {
    if (orionState) return {altitude: null, speed: null, engines: bridgeThrottle.textContent};
    const altitude = Math.max(0, (Math.hypot(...subtract(pose.position, center(earth.index))) -
      positions[earth.index * 4 + 3]) * kmPerAu);
    if (!launching) {
      const guidance = !manual && !landing ? pose.guidance : null;
      const engines = guidance?.braking ? "4 braking" :
        (guidance?.powered || powered ? "3 / 6" : "0 / 6");
      return {altitude, speed: null, engines};
    }
    const seconds = launchSecondsAt(launchElapsed);
    const radial = unit(subtract(pose.position, center(earth.index)));
    const vertical = launchDynamics ? dot(launchDynamics.velocity, radial) : 0;
    const speed = pose.maneuver?.speed ?? 0;
    const acceleration = launchDynamics ? Math.hypot(...launchDynamics.thrust) * 1000 : 0;
    const pitch = Math.asin(Math.max(-1, Math.min(1, dot(pose.forward, radial)))) * 180 / Math.PI;
    const temperature = launchAir(altitude).temperature;
    const mach = altitude < 86 ? (pose.maneuver?.airSpeed ?? speed) * 1000 / Math.sqrt(1.4 * 287.05 * temperature) : null;
    const stage = launchEngines(seconds);
    const booster = `${stage.booster} / 33`, ship = `${stage.upper ? 6 : 0} / 6`;
    const engines = seconds < launchEvents.staging ? booster : ship;
    return {altitude: launchState().altitude, vertical, pitch, mach, acceleration, speed, engines, booster, ship};
  }

  function drawDashboard(launching) {
    const ctx = dashboardContext;
    const {width, height} = dashboardPreview;
    const data = dashboardTelemetry(launching);
    const altitude = data.altitude === null ? "—" : data.altitude < 1000 ? `${data.altitude.toFixed(1)} km` :
      `${Math.round(data.altitude).toLocaleString()} km`;
    const vertical = data.vertical === undefined ? "—" : `${Math.round(data.vertical * 1000)} m/s`;
    const pitch = data.pitch === undefined ? "—" : `${data.pitch.toFixed(0)}°`;
    const mach = data.mach == null ? "—" : data.mach.toFixed(2);
    const acceleration = data.acceleration === undefined ? "—" : `${(data.acceleration / 9.80665).toFixed(2)} g`;
    [altitude, vertical, pitch, mach, acceleration, data.engines].forEach((value, index) => {
      telemetryReadouts[index].textContent = value;
    });
    const speed = data.speed == null ? bridgeSpeed.textContent : `${Math.round(data.speed * 3600)} km/h`;
    if (!viewportData.hidden) {
      [speed, altitude, data.engines, bridgeClock.textContent, vertical, pitch, mach, acceleration,
        bridgeMode.textContent, bridgeThrottle.textContent, data.booster ?? "—", data.ship ?? "—"]
        .forEach((value, index) => { viewportReadouts[index].textContent = value; });
      for (const readout of stageReadouts) readout.hidden = !launching && viewportData.dataset.mission !== "deep";
    }
    const missionDashboard = viewportData.dataset.mission === "deep";
    const metrics = missionDashboard ? [
      ["Mission elapsed", bridgeClock.textContent], ["Navigation", bridgeMode.textContent],
      ["Speed", speed], ["Thrust", bridgeThrottle.textContent],
      ["Earth altitude", altitude], ["Destination range", viewportRange.textContent],
      ["Vertical rate", vertical], ["Pitch", pitch],
      ["Mach", mach], ["Accel.", acceleration],
      ["Engines", data.engines], ["Observations", orionState?.observation ?? (orionState ? missionDestination.observations : "—")],
    ] : [
      ["Speed", speed], ["Earth altitude", altitude], ["Vertical rate", vertical], ["Pitch", pitch],
      ["Mach", mach], ["Accel.", acceleration], ["Engines", data.engines], ["Throttle", bridgeThrottle.textContent],
      ["Navigation", bridgeMode.textContent], [bridgeClockLabel.textContent, bridgeClock.textContent],
    ];
    const showEngines = deepSkyMission || launching;
    const metricsHeight = showEngines ? height - 84 : height;
    const columns = missionDashboard ? 3 : 2;
    const cell = width / columns, rowHeight = metricsHeight / (metrics.length / columns);
    ctx.fillStyle = "#091725";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "#284156";
    ctx.lineWidth = 2;
    for (let column = 1; column < columns; column++) ctx.strokeRect(cell * column, 10, 0, metricsHeight - 10);
    for (let i = 0; i < metrics.length; i++) {
      const [label, value] = metrics[i];
      const x = (i % columns) * cell, y = Math.floor(i / columns) * rowHeight;
      if (i && i % columns === 0) ctx.strokeRect(10, y, width - 20, 0);
      ctx.fillStyle = "#a6c6df";
      ctx.font = showEngines ? "18px system-ui" : "22px system-ui";
      ctx.fillText(label, x + 17, y + (showEngines ? 19 : 25), cell - 32);
      ctx.fillStyle = "#f4fbff";
      ctx.font = showEngines ? "bold 26px system-ui" : "bold 34px system-ui";
      ctx.fillText(value, x + 17, y + (showEngines ? 43 : 59), cell - 32);
    }
    if (showEngines) drawEngineDiagram(ctx, 0, metricsHeight, width, height - metricsHeight, launching);
    bridgeModel?.updateDashboard();
  }

  function drawRouteMap() {
    const {width, height} = routePreview;
    const ctx = routeContext;
    if (deepSkyMission && !manual && !liveMode) {
      const distance = orionState?.distanceToTarget ?? missionDestination.distance;
      const total = orionState?.targetDistance ?? missionDestination.distance;
      const progress = Math.max(0, Math.min(1, 1 - distance / total));
      const left = 38, right = width - 38, centerY = height * 0.53;
      ctx.fillStyle = "#091725";
      ctx.fillRect(0, 0, width, height);
      ctx.font = "bold 26px system-ui";
      ctx.fillStyle = "#d2e6f8";
      ctx.fillText(`Route to ${missionDestination.name}`, 16, 33);
      ctx.strokeStyle = "#e9bd6b";
      ctx.lineWidth = 4;
      ctx.setLineDash([11, 8]);
      ctx.beginPath();
      ctx.moveTo(left, centerY);
      ctx.lineTo(right, centerY);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#a6c6df";
      ctx.font = "23px system-ui";
      ctx.fillText("Earth", left, centerY + 38);
      ctx.textAlign = "right";
      ctx.fillText(missionDestination.name, right, centerY + 38);
      ctx.textAlign = "left";
      ctx.fillStyle = "#e9fffb";
      ctx.beginPath();
      ctx.arc(left + (right - left) * progress, centerY, 8, 0, 2 * Math.PI);
      ctx.fill();
      ctx.fillText(`${distance.toLocaleString(undefined, {maximumFractionDigits: 1})} ly to ${missionDestination.name}`, 16, height - 14);
      return;
    }
    const home = center(earth.index);
    const guidance = !manual && !landing ? pose.guidance : null;
    const targetIndex = landing?.index ?? guidance?.index ?? (!manual && !liveMode ? metadata.encounters[0] : undefined);
    const target = targetIndex === undefined ? null : center(targetIndex);
    const targetName = target ? metadata.encounterNames[targetIndex] ??
      metadata.planets.find(planet => planet.index === targetIndex)?.name ?? "Landing target" : "";
    const planned = !target || landing ? (target ? [target] : []) :
      guidance ? (guidance.passing ? [guidance.exit] : [guidance.entrance, guidance.exit]) : [target];
    if (!liveMode && routeHistory.at(-1)?.days !== days) {
      routeHistory.push({days, position: pose.position});
      if (routeHistory.length > 240) routeHistory.shift();
    }
    const points = [home, pose.position, ...(target ? [target] : []), ...planned,
      ...routeHistory.map(sample => sample.position)];
    const xs = points.map(point => point[0]), ys = points.map(point => point[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const zoom = Math.min((width - 108) / Math.max(maxX - minX, 1e-7),
      (height - 126) / Math.max(maxY - minY, 1e-7));
    const project = point => [width / 2 + (point[0] - (minX + maxX) / 2) * zoom,
      height / 2 + 5 - (point[1] - (minY + maxY) / 2) * zoom];
    function trace(path, color, dashed = false) {
      if (path.length < 2) return;
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.setLineDash(dashed ? [11, 8] : []);
      ctx.beginPath();
      ctx.moveTo(...project(path[0]));
      for (const point of path.slice(1)) ctx.lineTo(...project(point));
      ctx.stroke();
      ctx.setLineDash([]);
    }
    function marker(point, color, radius) {
      const [x, y] = project(point);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, 2 * Math.PI);
      ctx.fill();
      return [x, y];
    }
    ctx.fillStyle = "#091725";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = "#213447";
    ctx.lineWidth = 1;
    for (let x = 30; x < width; x += 30) ctx.strokeRect(x, 48, 0, height - 96);
    for (let y = 64; y < height - 40; y += 24) ctx.strokeRect(18, y, width - 36, 0);
    trace([...routeHistory.map(sample => sample.position), pose.position], "#70b7fa");
    trace([pose.position, ...planned], "#e9bd6b", true);
    if (target) marker(target, "#ffc970", 7);
    const [earthX, earthY] = marker(home, "#53a9ff", 8);
    const [shipX, shipY] = marker(pose.position, "#e9fffb", 5);
    ctx.font = "bold 26px system-ui";
    ctx.fillStyle = "#d2e6f8";
    ctx.fillText(target ? `Route to ${targetName}` : "Earth relative", 16, 33, width - 32);
    ctx.font = "23px system-ui";
    ctx.fillStyle = "#9bcfff";
    ctx.fillText("Earth", Math.min(width - 66, earthX + 11), earthY + 24);
    ctx.fillStyle = "#e9fffb";
    ctx.fillText("Starship", Math.min(width - 96, shipX + 11), shipY - 12);
    const range = Math.hypot(...subtract(target ?? home, pose.position));
    ctx.fillStyle = "#a8c0d1";
    ctx.fillText(`${range >= 0.01 ? `${range.toFixed(2)} AU` : `${Math.round(range * kmPerAu).toLocaleString()} km`}${target ? " to target" : " from Earth"}`,
      16, height - 14, width - 32);
  }

  function copyDisplay(source, context) {
    const {width, height} = context.canvas;
    const scale = Math.max(width / source.width, height / source.height);
    const cropWidth = width / scale, cropHeight = height / scale;
    context.drawImage(source, (source.width - cropWidth) / 2, (source.height - cropHeight) / 2,
      cropWidth, cropHeight, 0, 0, width, height);
  }

  function draw() {
    const now = performance.now();
    const refreshExterior = bridgeOpen && exteriorVisible && now >= nextExteriorFrame;
    if (refreshExterior) {
      drawFlight(vehicleView(false), true);
      copyDisplay(canvas, exteriorContext);
      nextExteriorFrame = now + 66;
    }
    drawFlight(vehicleView());
    const refreshRoute = bridgeOpen && bridgeModel && now >= nextRouteFrame;
    if (refreshRoute) {
      nextRouteFrame = now + 200;
      drawRouteMap();
    }
    for (const button of feedButtons) button.disabled = Boolean(orionState) &&
      (button.dataset.feed === "aft" || button.dataset.feed === "earth");
    if (bridgeOpen && bridgeModel) {
      bridgeModel.updateMonitors(exteriorVisible, refreshExterior, refreshRoute);
      bridgeModel.updateViewport(canvas, now);
    }
    renderFocusedDisplay(now);
    if (!focusDialog.open) renderBridge();
  }

  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    draw();
  }

  function frame(time) {
    animation = undefined;
    const wallElapsed = previous === undefined ? 0 : Math.max(0, time - previous) / 1000;
    const elapsed = Math.min(0.1, wallElapsed);
    previous = time;
    const launching = !manual && !liveMode && launchElapsed < launchDuration;
    const taper = smooth((launchDuration - launchElapsed) / launchPaceTaper);
    const targetRate = 1 + (quickPlayback && deepSkyMission ? (quickLaunchRate - 1) * taper : 0);
    launchPlaybackRate += (targetRate - launchPlaybackRate) * (1 - Math.exp(-8 * elapsed));
    const missionStep = awaitingFlightAssets() ? 0 :
      launching ? Math.min(wallElapsed * launchPlaybackRate, launchDuration - launchElapsed) : elapsed;
    const previousMissionTime = missionElapsed;
    if (!liveMode) missionElapsed += missionStep;
    if (launching) launchElapsed = Math.min(launchDuration, launchElapsed + missionStep);
    if (manual && !landing) changeReference(flightReference());
    const flightSeconds = deepSkyMission && !manual && !liveMode && !launching ?
      escapeSimulationTime(escapeElapsed(missionElapsed)) - escapeSimulationTime(escapeElapsed(previousMissionTime)) :
      elapsed * flightClockRate(launching);
    if ((elapsed || liveMode) && (orionState?.traveled ?? 0) < 0.1) {
      const oldCenter = reference >= 0 ? center(reference) : null;
      // Keep a controllable approach speed, then let a landed observer ride a faster clock.
      days = liveMode ? wallClockDays() : launching ? launchSecondsAt(launchElapsed) / 86400 :
        days + (onAsteroidSurface() ? elapsed * 3600 : flightSeconds) / 86400;
      updatePositions(days);
      if (oldCenter) pose.position = add(pose.position, subtract(center(reference), oldCenter));
    }
    if (landing) {
      powered = false;
      updateLanding(elapsed);
    } else if (manual) {
      integrateStarship(flightSeconds, elapsed);
    } else if (liveMode) {
      pose = livePose();
    } else if (launching) {
      pose = guidedLaunch();
    } else if (deepSkyMission) {
      const previousTransfer = transferElapsed;
      transferElapsed = Math.min(attitudeTransferDuration, transferElapsed + elapsed);
      if (transferElapsed >= attitudeDuration) {
        updateDeepSky(Math.max(0, elapsed - Math.max(0, attitudeDuration - previousTransfer)));
      }
      pose = deepSkyDeparturePose(elapsed, flightSeconds);
    } else if (transferElapsed < transferDuration) {
      transferElapsed = Math.min(transferDuration, transferElapsed + elapsed);
      pose = transferPose();
    } else if (!deepSkyMission && departureElapsed < departureSeconds) {
      departureElapsed = Math.min(departureSeconds, departureElapsed + elapsed);
      pose = openingPose();
    } else if (!deepSkyMission) {
      progress = Math.min(1, progress + elapsed / 42);
      pose = guided(progress);
      if (!tourStopStarted && metadata.tourLanding !== null &&
          progress >= tourLandingAt && progress < tourLandingAt + 0.04) {
        tourStopStarted = beginLanding(metadata.tourLanding);
      }
    }
    updateBridge(elapsed, time);
    draw();
    awaken();
  }

  function awaken() {
    if (animation === undefined) animation = requestAnimationFrame(frame);
  }

  function resetFlight(realtime) {
    const startingTour = liveMode && !realtime;
    liveMode = realtime;
    if (realtime) deepSkyMission = false;
    manual = false;
    chaseYaw = chasePitch = 0;
    resetOrion();
    landing = undefined;
    tourStopStarted = false;
    routeHistory.length = 0;
    nextRouteFrame = 0;
    reference = -1;
    velocity = [0, 0, 0];
    roll = 0;
    liftRemaining = 0;
    powered = false;
    timeRateIndex = 2;
    held.clear();
    days = realtime ? wallClockDays() : 0;
    updatePositions(days);
    launchElapsed = realtime ? launchDuration : 0;
    launchPlaybackRate = quickPlayback && deepSkyMission ? quickLaunchRate : 1;
    transferElapsed = realtime ? transferDuration : 0;
    departureElapsed = realtime ? departureSeconds : ascentToOrbit;
    progress = 0;
    previous = undefined;
    pose = realtime ? livePose() : launchState().pose;
    if (!realtime) void refreshLaunchWeather();
    if (startingTour && tourFromBridge) {
      viewscreenFeed = "viewport";
      for (const option of feedButtons) option.setAttribute("aria-pressed", String(option.dataset.feed === "viewport"));
      selectChair(true);
    }
    flightModeButton.textContent = liveMode ? "Asteroid tour" : "Live simulator";
    awaken();
  }

  addEventListener("keydown", event => {
    if (focusDialog.open) return;
    const key = event.key.toLowerCase();
    if (key === "r" && !event.repeat) {
      resetFlight(liveMode);
    } else if (key === "t" && !event.repeat) {
      resetFlight(!liveMode);
    } else if (key === "c" && !event.repeat) {
      showBridge(!bridgeOpen);
      awaken();
    } else if (key === "k" && !event.repeat) {
      selectChair(!bridgeOpen || !captainStation);
    } else if (key === "home" && !event.repeat) {
      event.preventDefault();
      recenterView();
      awaken();
    } else if (key === "h" && bridgeOpen && !event.repeat) {
      hudButton.click();
    } else if (key === "l" && !event.repeat) {
      if (!orionState) toggleLanding();
    } else if ((key === "[" || key === "]") && !event.repeat) {
      timeRateIndex = Math.max(0, Math.min(timeRates.length - 1, timeRateIndex + (key === "]" ? 1 : -1)));
    } else if ("wasdqe".includes(key) && key.length === 1) {
      event.preventDefault();
      if (orionState) return;
      takeControl();
      held.add(key);
      awaken();
    }
  });
  addEventListener("keyup", event => held.delete(event.key.toLowerCase()));
  addEventListener("blur", () => held.clear());

  function hitsStarship(x, y) {
    const {position, orientation, shipPosition, forward, verticalAxis} = vehicleView(false);
    const nose = scale(orientation.slice(6, 9), -1);
    const right = cameraRight(forward, verticalAxis), up = cross(right, forward);
    const rect = canvas.getBoundingClientRect(), focal = Math.min(rect.width, rect.height) * 0.85;
    const relative = subtract(shipPosition, position);
    const depth = dot(relative, forward);
    if (depth <= shipHalfKm / kmPerAu) return false;
    const project = offset => {
      const point = add(relative, scale(nose, offset * shipHalfKm / kmPerAu));
      const z = dot(point, forward);
      return [rect.left + rect.width / 2 + focal * dot(point, right) / z,
        rect.top + rect.height / 2 - focal * dot(point, up) / z];
    };
    const [ax, ay] = project(-1), [bx, by] = project(1);
    const dx = bx - ax, dy = by - ay;
    const along = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / Math.max(1, dx * dx + dy * dy)));
    return Math.hypot(x - ax - along * dx, y - ay - along * dy) < Math.max(12, focal * 0.008 / kmPerAu / depth);
  }

  canvas.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    pointer = {interior: bridgeOpen, ship: !bridgeOpen && hitsStarship(event.clientX, event.clientY),
      steer: manual && event.altKey, id: event.pointerId, x: event.clientX, y: event.clientY,
      touch: event.pointerType === "touch", travel: 0, started: event.timeStamp};
    canvas.setPointerCapture(event.pointerId);
    skyTooltip.hidden = true;
    awaken();
  });
  canvas.addEventListener("pointermove", event => {
    if (!pointer && event.pointerType !== "touch") {
      hoverPoint = {x: event.clientX, y: event.clientY};
      nextSkyPick = 0;
      awaken();
    }
    if (event.pointerId !== pointer?.id) return;
    const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
    pointer.travel += Math.abs(dx) + Math.abs(dy);
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (pointer.interior) {
      cabinYaw = (cabinYaw + dx * 0.005) % (2 * Math.PI);
      cabinPitch = Math.max(-1.35, Math.min(1.35, cabinPitch - dy * 0.005));
      awaken();
      return;
    }
    if (pointer.travel <= 10) return;
    if (!pointer.steer) {
      chaseYaw = (chaseYaw - dx * 0.005) % (2 * Math.PI);
      chasePitch = Math.max(-1.35, Math.min(1.35, chasePitch + dy * 0.005));
      awaken();
      return;
    }
    takeControl();
    const forward = pose.forward;
    const yaw = Math.atan2(forward[1], forward[0]) + dx * 0.003;
    const pitch = Math.max(-1.54, Math.min(1.54, Math.asin(forward[2]) + dy * 0.003));
    pose.forward = [Math.cos(yaw) * Math.cos(pitch), Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch)];
    awaken();
  });
  canvas.addEventListener("pointerleave", () => {
    hoverPoint = undefined;
    skyTooltip.hidden = true;
  });
  canvas.addEventListener("lostpointercapture", event => {
    if (event.pointerId === pointer?.id) pointer = undefined;
  });
  canvas.addEventListener("pointerup", event => {
    if (event.pointerId !== pointer?.id || pointer.travel > 10) return;
    if (pointer.ship && hitsStarship(event.clientX, event.clientY)) {
      selectChair(true);
      return;
    }
    if (pointer.interior) {
      const display = bridgeModel?.displayAt(event.clientX, event.clientY);
      if (display) {
        openDisplay(display);
        return;
      }
    }
    if (!pointer.touch || event.timeStamp - pointer.started > 280) return;
    if (event.timeStamp - lastTap < 350) {
      if (pointer.interior || chaseYaw || chasePitch || (deepSkyMission && !manual)) {
        recenterView();
        awaken();
      } else if (!orionState) {
        toggleLanding();
      }
      lastTap = -Infinity;
    } else {
      lastTap = event.timeStamp;
    }
  });
  function recenterView() {
    if (bridgeOpen) cabinYaw = cabinPitch = 0;
    else chaseYaw = chasePitch = 0;
  }
  canvas.addEventListener("dblclick", () => {
    recenterView();
    awaken();
  });
  canvas.addEventListener("wheel", event => {
    event.preventDefault();
    throttle = Math.max(0.1, Math.min(1, throttle * Math.exp(-event.deltaY * 0.001)));
  }, {passive: false});
  for (const button of feedButtons) button.addEventListener("click", () => {
    viewscreenFeed = button.dataset.feed;
    nextBridgeReadout = 0;
    for (const option of feedButtons) option.setAttribute("aria-pressed", String(option === button));
    awaken();
  });
  chairButton.addEventListener("click", () => selectChair(!captainStation));
  for (const [button, overlay] of [[hudButton, pilotingHud], [viewportDataButton, viewportData]]) {
    button.addEventListener("click", () => {
      overlay.hidden = !overlay.hidden;
      button.setAttribute("aria-pressed", String(!overlay.hidden));
      nextBridgeReadout = 0;
      awaken();
    });
  }
  flightModeButton.addEventListener("click", () => resetFlight(!liveMode));
  exteriorButton.addEventListener("click", () => {
    exteriorVisible = !exteriorVisible;
    exteriorButton.setAttribute("aria-pressed", String(exteriorVisible));
    nextExteriorFrame = 0;
    awaken();
  });
  prepareOrion();
  if (captainStation) selectChair(true);
  else showBridge(bridgeOpen);
  updateBridge(0, 0);
  addEventListener("resize", resize);
  new ResizeObserver(resize).observe(canvas);
  resize();
  refreshEarthImagery();
  void refreshLaunchWeather();
  setInterval(refreshEarthImagery, 30 * 60 * 1000);
  setInterval(refreshLaunchWeather, 10 * 60 * 1000);
  if (!reducedMotion || liveMode || deepSkyMission) awaken();
}
</script>

<style>
  #science-missions {
    position: fixed; z-index: 5; top: .75rem; right: .75rem; margin: 0;
    max-width: min(24rem, calc(100vw - 1.5rem)); max-height: calc(100dvh - 1.5rem);
    overflow: auto; box-sizing: border-box; padding: .6rem .85rem;
    border: 1px solid #537485; border-radius: .65rem;
    background: #101c2a; color: #ecf7fa; font: 1rem/1.45 system-ui, sans-serif;
  }
  #science-missions summary { cursor: pointer; font-weight: 650; }
  #science-missions label { display: block; margin-top: .75rem; }
  #science-missions select, #science-missions button {
    max-width: 100%; font: inherit; padding: .35rem .5rem;
    background: #1b3243; color: inherit; border: 1px solid #7393a8; border-radius: .3rem;
  }
  #science-missions button:disabled { opacity: .55; }
  #science-mission-phase { margin: .8rem 0 0; color: #aeeadf; font-weight: 650; }
  #science-mission-cue { margin: .35rem 0 .8rem; }
</style>
<details id="science-missions">
  <summary>Science missions</summary>
  <label for="science-mission-topic">Choose a mission</label>
  <select id="science-mission-topic"></select>
  <div aria-live="polite" aria-atomic="true">
    <p id="science-mission-phase"></p>
    <p id="science-mission-cue"></p>
  </div>
  <button type="button" id="science-mission-previous">Previous</button>
  <button type="button" id="science-mission-next">Next</button>
</details>
<script type="module">
__SCIENCE_MISSIONS__
</script>
</body>
</html>
"""


if __name__ == "__main__":
    main()
