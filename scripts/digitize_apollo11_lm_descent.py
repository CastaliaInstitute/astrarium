#!/usr/bin/env python3
"""Digitize NASA's reconstructed Apollo 11 LM P-66 downrange/altitude profile.

The NASA technical memorandum reports that original raw data were unavailable
and reconstructs a 140-second profile from published plots. This script samples
Figure 11 of that report; it does not recover raw Apollo telemetry.

Requires Poppler's pdftoppm and Pillow. Example:
  python scripts/digitize_apollo11_lm_descent.py \
    --output player/app/src/main/assets/trajectories/apollo11-lm-p66-descent/trajectory.json
"""

import argparse
import datetime as dt
import json
import subprocess
import tempfile
import urllib.request
from pathlib import Path

from PIL import Image

REPORT_URL = "https://ntrs.nasa.gov/api/citations/20220007267/downloads/NASA-TM-20220007267.pdf"
J2000_TDB_TO_UNIX_UTC_MS = 946_727_935_816
LAUNCH_UTC = dt.datetime(1969, 7, 16, 13, 32, tzinfo=dt.timezone.utc)
P66_GET_SECONDS = 102 * 3600 + 43 * 60 + 20

# Figure 11, rendered at 200 dpi from page 28 of the 32-page NASA TM.
X0, X1 = 557, 1410
ALT_Y0, ALT_Y1 = 455, 970       # 400 ft to 0 ft
RANGE_Y0, RANGE_Y1 = 1061, 1572  # 2000 ft to -1000 ft


def trace_y(image, x, y0, y1):
    candidates = []
    for xx in range(max(X0, x - 2), min(X1, x + 2) + 1):
        for yy in range(y0, y1 + 1):
            red, green, blue = image.getpixel((xx, yy))
            if blue > red + 40 and green > red + 40 and blue > 100 and green > 70:
                candidates.append(yy)
    if candidates:
        candidates.sort()
        return candidates[len(candidates) // 2]
    for radius in range(3, 31):
        for xx in (x - radius, x + radius):
            if not X0 <= xx <= X1:
                continue
            for yy in range(y0, y1 + 1):
                red, green, blue = image.getpixel((xx, yy))
                if blue > red + 40 and green > red + 40 and blue > 100 and green > 70:
                    candidates.append(yy)
        if candidates:
            candidates.sort()
            return candidates[len(candidates) // 2]
    raise ValueError(f"Could not find the plotted trace near pixel x={x}")


def delta_t_1961_1986(utc):
    """NASA GSFC 1961–1986 ΔT polynomial, in seconds (TT minus UT)."""
    start = dt.datetime(utc.year, 1, 1, tzinfo=dt.timezone.utc)
    end = dt.datetime(utc.year + 1, 1, 1, tzinfo=dt.timezone.utc)
    year = utc.year + (utc - start).total_seconds() / (end - start).total_seconds()
    u = year - 1975.0
    return 45.45 + 1.067 * u - u * u / 260.0 - u * u * u / 718.0


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, type=Path)
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(prefix="apollo11-lm-p66-") as temp:
        pdf = Path(temp) / "report.pdf"
        request = urllib.request.Request(REPORT_URL, headers={"User-Agent": "Astrarium trajectory ingest"})
        with urllib.request.urlopen(request, timeout=120) as response:
            pdf.write_bytes(response.read())
        prefix = Path(temp) / "figure"
        subprocess.run([
            "pdftoppm", "-f", "28", "-l", "28", "-singlefile", "-png", "-r", "200",
            str(pdf), str(prefix),
        ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        image = Image.open(prefix.with_suffix(".png")).convert("RGB")
        if image.size != (1700, 2200):
            raise ValueError(f"Unexpected report render size {image.size}; expected 1700x2200")

        samples = []
        for step in range(281):
            seconds = step * 0.5
            x = round(X0 + (X1 - X0) * seconds / 140.0)
            altitude_y = trace_y(image, x, ALT_Y0, ALT_Y1)
            range_y = trace_y(image, x, RANGE_Y0, RANGE_Y1)
            altitude_ft = 400.0 * (ALT_Y1 - altitude_y) / (ALT_Y1 - ALT_Y0)
            if step == 0:
                # The graph clips its first point at 400 ft; the report text
                # records the P-66 initial altitude as 410 ft.
                altitude_ft = 410.0
            downrange_ft = 2000.0 - 3000.0 * (range_y - RANGE_Y0) / (RANGE_Y1 - RANGE_Y0)
            utc = LAUNCH_UTC + dt.timedelta(seconds=P66_GET_SECONDS + seconds)
            unix_ms = utc.timestamp() * 1000.0
            delta_t_seconds = delta_t_1961_1986(utc)
            et = (unix_ms + delta_t_seconds * 1000.0 - J2000_TDB_TO_UNIX_UTC_MS) / 1000.0
            samples.append({
                "etSeconds": round(et, 3),
                "utcEpochMs": round(unix_ms),
                "missionElapsedSeconds": round(P66_GET_SECONDS + seconds, 1),
                "downrangeKm": round(downrange_ft * 0.0003048, 6),
                "altitudeKm": round(altitude_ft * 0.0003048, 6),
            })

    document = {
        "schemaVersion": 1,
        "missionName": "Apollo 11 LM P-66 final descent · reconstructed local profile",
        "body": "Moon",
        "spacecraft": {"name": "Eagle · LM-5 descent stage"},
        "coordinateFrame": "MOON_LOCAL_PROFILE",
        "frameName": "LUNAR_LOCAL_DOWNRANGE_ALTITUDE",
        "coordinateType": "Downrange from planned landing point and altitude above lunar surface",
        "epochScale": "ET (TDB seconds past J2000), converted from report GMT with NASA GSFC's 1961–1986 ΔT polynomial",
        "source": {
            "shortName": "NASA TM 20220007267, Figure 11",
            "url": REPORT_URL,
            "citation": "Sagliano and Mooij, Reconstruction of the Apollo 11 Moon Landing Final Descent Trajectory, NASA TM 20220007267 (2022), Figure 11. This is a digitization of the report's reconstructed profile, not original raw telemetry.",
            "reportLandingSiteReference": "Downrange is relative to the planned landing point; the profile ends about 1000 ft beyond it.",
            "coverageUtc": ["1969-07-20T20:15:20Z", "1969-07-20T20:17:40Z"],
            "coverageGet": ["102:43:20", "102:45:40"],
            "deltaTModel": "NASA GSFC 1961–1986 polynomial; UT is approximated by the report's GMT time scale",
            "digitization": "Blue Figure 11 curves sampled every 0.5 s after pixel-to-axis calibration; P-66 initial altitude set to 410 ft as specified in the report text because the plotted curve is clipped at 400 ft.",
            "uncertainty": "The report notes source-plot digitization and reconstruction errors; no defensible per-sample position uncertainty is published here.",
            "lateralOrientation": "Not included: this profile has no geodetic latitude/longitude or crossrange state and must not be overlaid on terrain or treated as a global 3D state vector.",
        },
        "samples": samples,
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(document, separators=(",", ":")) + "\n")
    print(f"Wrote {len(samples)} samples ({document['source']['coverageUtc'][0]} to {document['source']['coverageUtc'][1]}) to {args.output}")


if __name__ == "__main__":
    main()
