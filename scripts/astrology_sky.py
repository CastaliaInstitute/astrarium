"""Earth-observed planetary constellation lookup for Astrarium astrology tours."""
from __future__ import annotations


def actual_constellation(planet: str, epoch_ms: int, latitude: float, longitude: float, elevation_m: float = 0.0) -> str:
    try:
        from astropy.coordinates import EarthLocation, get_body
        from astropy.time import Time
        from astropy.utils import iers
    except ImportError as exc:
        raise RuntimeError("Constellation verification needs Astropy. Install requirements-astrology-tour.txt.") from exc
    iers.conf.auto_download = False
    time = Time(epoch_ms / 1000.0, format="unix", scale="utc")
    if planet.casefold() == "pluto":
        try:
            import swisseph as swe
            import astropy.units as units
            from astropy.coordinates import FK5, SkyCoord
        except ImportError as exc:
            raise RuntimeError("Pluto constellation verification also needs pyswisseph.") from exc
        utc = time.to_datetime(timezone=__import__("datetime").timezone.utc)
        hour = utc.hour + utc.minute / 60 + utc.second / 3600
        jd = swe.julday(utc.year, utc.month, utc.day, hour, swe.GREG_CAL)
        values, _ = swe.calc_ut(jd, swe.PLUTO, swe.FLG_MOSEPH | swe.FLG_EQUATORIAL)
        apparent = SkyCoord(ra=values[0] * units.deg, dec=values[1] * units.deg, frame=FK5(equinox=time))
        return apparent.transform_to("icrs").get_constellation(short_name=False)
    location = EarthLocation.from_geodetic(longitude, latitude, elevation_m)
    observed = get_body(planet, time, location).icrs
    return observed.get_constellation(short_name=False)
