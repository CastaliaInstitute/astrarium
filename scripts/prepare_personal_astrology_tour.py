#!/usr/bin/env python3
"""Build privacy-minimized chart facts and an LLM prompt from a Castalia family profile."""
from __future__ import annotations

import argparse
import datetime as dt
import json
import pathlib
import ssl
import subprocess
import urllib.request
from typing import Any
from zoneinfo import ZoneInfo

import swisseph as swe

from astrology_sky import actual_constellation


BODY_IDS = {
    "Sun": swe.SUN,
    "Moon": swe.MOON,
    "Mercury": swe.MERCURY,
    "Venus": swe.VENUS,
    "Mars": swe.MARS,
    "Jupiter": swe.JUPITER,
    "Saturn": swe.SATURN,
    "Uranus": swe.URANUS,
    "Neptune": swe.NEPTUNE,
    "Pluto": swe.PLUTO,
}
SIGNS = ("Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces")
ASPECTS = ((0, "conjunction", 8), (60, "sextile", 5), (90, "square", 6), (120, "trine", 6), (180, "opposition", 8))
FLAGS = swe.FLG_MOSEPH | swe.FLG_SPEED


def github_json(repo: str, path: str) -> Any:
    result = subprocess.run(
        ["gh", "api", f"repos/{repo}/contents/{path}", "--jq", ".content"],
        check=True,
        capture_output=True,
        text=True,
    )
    import base64

    return json.loads(base64.b64decode(result.stdout).decode("utf-8"))


def fetch_json(url: str) -> dict[str, Any]:
    request = urllib.request.Request(url, headers={"Cache-Control": "no-cache"})
    with urllib.request.urlopen(request, context=ssl._create_unverified_context(), timeout=12) as response:
        return json.loads(response.read())


def jd_for_local(local_dt: dt.datetime) -> float:
    utc = local_dt.astimezone(dt.timezone.utc)
    hour = utc.hour + utc.minute / 60 + (utc.second + utc.microsecond / 1e6) / 3600
    return swe.julday(utc.year, utc.month, utc.day, hour, swe.GREG_CAL)


def body_longitude(jd: float, name: str) -> tuple[float, float]:
    values, _ = swe.calc_ut(jd, BODY_IDS[name], FLAGS)
    return values[0] % 360.0, values[3]


def sign_at(longitude: float) -> tuple[str, float]:
    index = int(longitude // 30) % 12
    return SIGNS[index], longitude % 30


def build_natal(profile: dict[str, Any]) -> tuple[list[dict[str, Any]], str]:
    birth_day = dt.date.fromisoformat(str(profile["birth_date"]))
    timezone = ZoneInfo(str(profile.get("timezone") or "UTC"))
    status = str(profile.get("birth_time_status") or "unknown").casefold()
    raw_time = str(profile.get("birth_time") or "12:00")
    if status not in {"exact", "confirmed", "verified"}:
        raw_time = "12:00"
    hour, minute, *_ = [int(piece) for piece in raw_time.split(":")]
    local_noon = dt.datetime.combine(birth_day, dt.time(hour, minute), timezone)
    jd = jd_for_local(local_noon)
    day_start = dt.datetime.combine(birth_day, dt.time.min, timezone)
    day_end = dt.datetime.combine(birth_day, dt.time(23, 59, 59), timezone)
    moon_start, _ = body_longitude(jd_for_local(day_start), "Moon")
    moon_end, _ = body_longitude(jd_for_local(day_end), "Moon")
    moon_stable = sign_at(moon_start)[0] == sign_at(moon_end)[0]
    placements = []
    for planet in BODY_IDS:
        longitude, speed = body_longitude(jd, planet)
        sign, degree = sign_at(longitude)
        item: dict[str, Any] = {"planet": planet, "sign": sign, "retrograde": speed < 0}
        if planet != "Moon" or status in {"exact", "confirmed", "verified"}:
            item["longitude"] = round(longitude, 4)
            item["degree"] = round(degree, 2)
        else:
            item["signStableAcrossBirthDate"] = moon_stable
            if not moon_stable:
                item["signUncertain"] = True
        placements.append(item)
    note = "confirmed birth time" if status in {"exact", "confirmed", "verified"} else "birth time is a placeholder; houses and Ascendant are omitted, and Moon degree is not asserted"
    return placements, note


def build_transits(placements: list[dict[str, Any]], epoch_ms: int) -> list[dict[str, Any]]:
    utc = dt.datetime.fromtimestamp(epoch_ms / 1000, dt.timezone.utc)
    transit_jd = swe.julday(utc.year, utc.month, utc.day, utc.hour + utc.minute / 60 + utc.second / 3600, swe.GREG_CAL)
    results = []
    natal_by_planet = {item["planet"]: item for item in placements if "longitude" in item}
    for transit_planet in BODY_IDS:
        transit_lon, transit_speed = body_longitude(transit_jd, transit_planet)
        transit_sign, transit_degree = sign_at(transit_lon)
        for natal_planet, natal in natal_by_planet.items():
            delta = abs((transit_lon - float(natal["longitude"]) + 180) % 360 - 180)
            for angle, aspect, max_orb in ASPECTS:
                orb = abs(delta - angle)
                if orb <= max_orb:
                    results.append({
                        "transitingPlanet": transit_planet,
                        "transitSign": transit_sign,
                        "transitDegree": round(transit_degree, 2),
                        "natalPlanet": natal_planet,
                        "natalSign": natal["sign"],
                        "aspect": aspect,
                        "orbDegrees": round(orb, 2),
                        "retrograde": transit_speed < 0,
                    })
                    break
    results.sort(key=lambda item: (item["orbDegrees"], item["transitingPlanet"], item["natalPlanet"]))
    return results


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-repo", default="CastaliaInstitute/castalia-family-mcshan")
    parser.add_argument("--family-json", type=pathlib.Path, help="Use a local export instead of gh api")
    parser.add_argument("--profile", required=True, help="GitHub handle, child key, or exact profile name")
    parser.add_argument("--projector", default="https://192.168.86.59:8443")
    parser.add_argument("--sky-epoch-ms", type=int, help="Transit epoch; defaults to the projector's current epoch")
    parser.add_argument("--latitude", type=float, help="Observer latitude; defaults to projector settings")
    parser.add_argument("--longitude", type=float, help="Observer longitude; defaults to projector settings")
    parser.add_argument("--altitude-m", type=float, help="Observer elevation; defaults to projector settings")
    parser.add_argument("--out", type=pathlib.Path, required=True, help="Private output directory for chart-facts.json and llm-prompt.md")
    args = parser.parse_args()

    family = json.loads(args.family_json.read_text(encoding="utf-8")) if args.family_json else github_json(args.source_repo, "castalia-family.json")
    matches = []
    for group in ("guardians", "children"):
        for item in family.get(group, []):
            identifiers = {str(item.get("github") or "").casefold(), str(item.get("key") or "").casefold(), str(item.get("name") or "").casefold()}
            if args.profile.casefold() in identifiers:
                matches.append(item)
    if len(matches) != 1:
        raise SystemExit(f"Expected one matching profile for {args.profile!r}; found {len(matches)}")
    profile = matches[0]
    if not profile.get("birth_date"):
        raise SystemExit("Selected profile has no birth date")

    epoch_ms = args.sky_epoch_ms
    latitude, longitude, altitude = args.latitude, args.longitude, args.altitude_m
    if epoch_ms is None or latitude is None or longitude is None:
        telemetry = fetch_json(args.projector.rstrip("/") + "/api/telemetry")
        settings = telemetry.get("settings", {})
        if epoch_ms is None:
            epoch_ms = int(fetch_json(args.projector.rstrip("/") + "/api/astro")["epochMs"])
        latitude = latitude if latitude is not None else float(settings.get("skyLat", 0))
        longitude = longitude if longitude is not None else float(settings.get("skyLon", 0))
        altitude = altitude if altitude is not None else 1000 * float(settings.get("skyAltitudeKm", 0))
    assert epoch_ms is not None and latitude is not None and longitude is not None
    altitude = altitude or 0.0

    placements, birth_note = build_natal(profile)
    transits = build_transits(placements, epoch_ms)
    sky_targets = []
    for planet in BODY_IDS:
        sky_targets.append({
            "planet": planet,
            "constellation": actual_constellation(planet, epoch_ms, latitude, longitude, altitude),
            "skyEpochMs": epoch_ms,
        })

    facts = {
        "schema": "castalia.astrology-tour-facts.v1",
        "chartMode": "earthSky",
        "person": {"displayName": str(profile.get("name") or profile.get("display_name") or args.profile), "profileId": str(profile.get("github") or profile.get("key") or args.profile)},
        "chart": {"zodiac": "tropical", "ephemeris": "Swiss Ephemeris Moshier", "birthTimeStatus": str(profile.get("birth_time_status") or "unknown"), "houseStatus": "omitted", "uncertainty": birth_note},
        "source": {"repository": args.source_repo, "path": "castalia-family.json"},
        "transitAsOf": dt.datetime.fromtimestamp(epoch_ms / 1000, dt.timezone.utc).isoformat(),
        "placements": placements,
        "transits": transits,
        "availableSkyTargets": sky_targets,
    }
    prompt = f"""Create one JSON object matching the Astrarium personal-tour script schema. Output JSON only.

Use the supplied natal placements and transit aspects only. Treat astrology as reflective symbolism, not prediction. Do not invent houses, Ascendant, aspects, dates, or missing degrees. The birth-time status may limit precision; preserve the chart uncertainty in the narration.

The camera uses Astrarium's real Earth-facing planetarium, never a zodiac dial. Every scene with focusPlanet MUST copy the matching planet and constellation pair from availableSkyTargets, and use that pair's exact skyEpochMs. Do not infer constellation membership from the tropical sign. Prefer scenes about current transiting planets while relating them to the selected person's natal placements. Include a brief constellation-wide view, a centered context view, and a zoom cue; use camera.contextZoom between 2 and 4 and camera.zoom between 8 and 14. Keep each narration concise and include relevant transit facts.

Required shape: {{"chartMode":"earthSky","person":{{"displayName":"...","profileId":"..."}},"chart":{{...}},"placements":[...],"transits":[...],"scenes":[{{"tag":"...","title":"...","narration":"...","transit":"...","focusPlanet":"Jupiter","focusConstellation":"Leo","skyEpochMs":1794308408608,"camera":{{"zoom":12,"contextZoom":3,"moveSeconds":2.5}},"durationSeconds":12}}]}}.

FACTS (no raw birth date, time, or coordinates):
{json.dumps(facts, ensure_ascii=False, indent=2)}
"""
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / "chart-facts.json").write_text(json.dumps(facts, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (args.out / "llm-prompt.md").write_text(prompt, encoding="utf-8")
    print(json.dumps({"out": str(args.out), "placementCount": len(placements), "transitCount": len(transits), "skyTargetCount": len(sky_targets), "houses": "omitted"}, indent=2))


if __name__ == "__main__":
    main()
