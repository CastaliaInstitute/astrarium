#!/usr/bin/env python3
"""Convert a SPICE kernel set into the projector's body-fixed trajectory format.

Requires spiceypy (pip install spiceypy) and a meta-kernel that loads the
spacecraft SPK plus the required planetary ephemeris, PCK and frame kernels.
"""

import argparse
import json
from pathlib import Path

import spiceypy as spice


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--meta-kernel", required=True, type=Path)
    parser.add_argument("--target", required=True, help="SPICE spacecraft name or NAIF ID, e.g. -74 for MRO")
    parser.add_argument("--body", required=True, help="Display body name, e.g. Mars")
    parser.add_argument("--body-id", required=True, type=int, help="SPICE center ID, e.g. 499 for Mars")
    parser.add_argument("--frame", required=True, help="IAU body-fixed frame, e.g. IAU_MARS")
    parser.add_argument("--start", required=True, help="Start UTC covered by the loaded SPK")
    parser.add_argument("--stop", required=True, help="Stop UTC covered by the loaded SPK")
    parser.add_argument("--step-seconds", type=float, default=60.0)
    parser.add_argument("--mission-name", required=True)
    parser.add_argument("--source-name", required=True, help="Kernel filename or archive identifier")
    parser.add_argument("--source-url", required=True)
    parser.add_argument("--citation", required=True)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()

    if args.step_seconds <= 0:
        parser.error("--step-seconds must be positive")
    spice.furnsh(str(args.meta_kernel))
    try:
        start, stop = spice.str2et(args.start), spice.str2et(args.stop)
        if stop <= start:
            parser.error("--stop must be after --start")
        radii = spice.bodvrd(args.body.upper(), "RADII", 3)[1]
        equatorial_radius = float(radii[0])
        flattening = (equatorial_radius - float(radii[2])) / equatorial_radius
        samples = []

        def sample_at(et):
            state, _ = spice.spkezr(args.target, et, args.frame, "NONE", str(args.body_id))
            _, lon, planetocentric_lat = spice.reclat(state[:3])
            _, _, altitude = spice.recgeo(state[:3], equatorial_radius, flattening)
            return {
                "etSeconds": et,
                "latitudeDeg": planetocentric_lat * spice.dpr(),
                "longitudeDeg": ((lon * spice.dpr() + 180) % 360) - 180,
                "altitudeKm": altitude,
            }

        count = int((stop - start) // args.step_seconds)
        for index in range(count + 1):
            et = min(start + index * args.step_seconds, stop)
            samples.append(sample_at(et))
        if samples[-1]["etSeconds"] < stop:
            samples.append(sample_at(stop))
        document = {
            "schemaVersion": 1,
            "missionName": args.mission_name,
            "body": args.body,
            "spacecraft": {"name": args.target},
            "coordinateFrame": "IAU_BODY_FIXED",
            "frameName": args.frame,
            "coordinateType": "PLANETOCENTRIC latitude and east longitude",
            "altitudeReference": "SPICE body reference ellipsoid",
            "epochScale": "ET (TDB seconds past J2000)",
            "source": {"shortName": args.source_name, "url": args.source_url,
                       "citation": args.citation, "metaKernel": args.meta_kernel.name},
            "samples": samples,
        }
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(document, separators=(",", ":")) + "\n")
        print(f"Wrote {len(samples)} samples to {args.output}")
    finally:
        spice.kclear()


if __name__ == "__main__":
    main()
