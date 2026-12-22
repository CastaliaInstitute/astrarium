package institute.castalia.atlas.player.sky

import java.util.Calendar
import kotlin.math.asin
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin
import kotlin.math.sqrt

data class MoonInfo(val raDeg: Double, val decDeg: Double, val illum: Double, val eclLon: Double, val source: String = "approximate")
data class PlanetInfo(val name: String, val raDeg: Double, val decDeg: Double, val color: Int, val eclLon: Double)

/** JPL long-range approximate solar-system positions for 3000 BCE through 3000 CE. */
object SolarSystem {
    private fun rev(x: Double): Double = ((x % 360.0) + 360.0) % 360.0
    private fun rad(x: Double) = Math.toRadians(x)

    private data class Elements(
        val a: Double, val da: Double, val e: Double, val de: Double, val i: Double, val di: Double,
        val l: Double, val dl: Double, val peri: Double, val dperi: Double, val node: Double, val dnode: Double,
        val b: Double = 0.0, val c: Double = 0.0, val s: Double = 0.0, val f: Double = 0.0
    )

    private fun kepler(meanAnomalyDeg: Double, e: Double): Double {
        val m = rad(((meanAnomalyDeg + 180.0) % 360.0 + 360.0) % 360.0 - 180.0)
        var eccentric = m
        repeat(12) {
            val delta = (eccentric - e * sin(eccentric) - m) / (1.0 - e * cos(eccentric))
            eccentric -= delta
            if (kotlin.math.abs(delta) < 1e-13) return eccentric
        }
        return eccentric
    }

    private fun eclipticToEquatorial(lonDeg: Double, latDeg: Double, obliquityDeg: Double = 23.43928): Pair<Double, Double> {
        val eps = rad(obliquityDeg)
        val lon = rad(lonDeg)
        val lat = rad(latDeg)
        val x = cos(lon) * cos(lat)
        val y = sin(lon) * cos(lat)
        val z = sin(lat)
        return rev(Math.toDegrees(atan2(y * cos(eps) - z * sin(eps), x))) to
            Math.toDegrees(asin((y * sin(eps) + z * cos(eps)).coerceIn(-1.0, 1.0)))
    }

    private fun heliocentric(el: Elements, t: Double): Triple<Double, Double, Double> {
        val a = el.a + el.da * t
        val e = el.e + el.de * t
        val inc = el.i + el.di * t
        val meanLongitude = el.l + el.dl * t
        val peri = el.peri + el.dperi * t
        val node = el.node + el.dnode * t
        val meanAnomaly = meanLongitude - peri + el.b * t * t +
            el.c * cos(rad(el.f * t)) + el.s * sin(rad(el.f * t))
        val eccentric = kepler(meanAnomaly, e)
        val xPrime = a * (cos(eccentric) - e)
        val yPrime = a * sqrt(1.0 - e * e) * sin(eccentric)
        val w = rad(peri - node)
        val nr = rad(node)
        val ir = rad(inc)
        val xv = xPrime * cos(w) - yPrime * sin(w)
        val yv = xPrime * sin(w) + yPrime * cos(w)
        val x = xv * cos(nr) - yv * sin(nr) * cos(ir)
        val y = xv * sin(nr) + yv * cos(nr) * cos(ir)
        val z = yv * sin(ir)
        return Triple(x, y, z)
    }

    private val earthMoonBary = Elements(1.00000018, -0.00000003, 0.01673163, -0.00003661,
        -0.00054346, -0.01337178, 100.46691572, 35999.37306329, 102.93005885, 0.31795260,
        -5.11260389, -0.24123856)

    private val planets = linkedMapOf(
        "Mercury" to Elements(0.38709843, 0.0, 0.20563661, 0.00002123, 7.00559432, -0.00590158,
            252.25166724, 149472.67486623, 77.45771895, 0.15940013, 48.33961819, -0.12214182),
        "Venus" to Elements(0.72332102, -0.00000026, 0.00676399, -0.00005107, 3.39777545, 0.00043494,
            181.97970850, 58517.81560260, 131.76755713, 0.05679648, 76.67261496, -0.27274174),
        "Mars" to Elements(1.52371243, 0.00000097, 0.09336511, 0.00009149, 1.85181869, -0.00724757,
            -4.56813164, 19140.29934243, -23.91744784, 0.45223625, 49.71320984, -0.26852431),
        "Jupiter" to Elements(5.20248019, -0.00002864, 0.04853590, 0.00018026, 1.29861416, -0.00322699,
            34.33479152, 3034.90371757, 14.27495244, 0.18199196, 100.29282654, 0.13024619,
            -0.00012452, 0.06064060, -0.35635438, 38.35125),
        "Saturn" to Elements(9.54149883, -0.00003065, 0.05550825, -0.00032044, 2.49424102, 0.00451969,
            50.07571329, 1222.11494724, 92.86136063, 0.54179478, 113.63998702, -0.25015002,
            0.00025899, -0.13434469, 0.87320147, 38.35125),
        "Uranus" to Elements(19.18797948, -0.00020455, 0.04685740, -0.00001550, 0.77298127, -0.00180155,
            314.20276625, 428.49512595, 172.43404441, 0.09266985, 73.96250215, 0.05739699,
            0.00058331, -0.97731848, 0.17689245, 7.67025),
        "Neptune" to Elements(30.06952752, 0.00006447, 0.00895439, 0.00000818, 1.77005520, 0.00022400,
            304.22289287, 218.46515314, 46.68158724, 0.01009938, 131.78635853, -0.00606302,
            -0.00041348, 0.68346318, -0.10162547, 7.67025)
    )

    private val colors = mapOf(
        "Mercury" to 0xFFC9CDD4.toInt(), "Venus" to 0xFFF2E8C9.toInt(), "Mars" to 0xFFE07B5A.toInt(),
        "Jupiter" to 0xFFEAD9B0.toInt(), "Saturn" to 0xFFD9C48A.toInt(), "Uranus" to 0xFF9AD9D0.toInt(),
        "Neptune" to 0xFF8FA8FF.toInt(), "Pluto" to 0xFFB7A8A0.toInt()
    )

    private fun centuries(cal: Calendar) = (SkyMath.ephemerisJulianDay(cal) - 2451545.0) / 36525.0
    private fun earth(t: Double) = heliocentric(earthMoonBary, t)

    private fun inJplRange(cal: Calendar): Boolean = SkyMath.julianDay(cal) in JPL_START_JD..JPL_END_JD

    fun sunEclLon(cal: Calendar): Double {
        val earthPosition = heliocentricPositionAu("Earth", cal) ?: return Double.NaN
        val x = earthPosition.first
        val y = earthPosition.second
        return rev(Math.toDegrees(atan2(-y, -x)))
    }

    fun sunEq(cal: Calendar): Pair<Double, Double> {
        val earthPosition = heliocentricPositionAu("Earth", cal) ?: return Double.NaN to Double.NaN
        val x = earthPosition.first
        val y = earthPosition.second
        val z = earthPosition.third
        val j2000 = eclipticToEquatorial(Math.toDegrees(atan2(-y, -x)), Math.toDegrees(atan2(-z, hypot(x, y))))
        return SkyMath.precessEquatorial(j2000.first, j2000.second, 2000.0, astronomicalYear(cal))
    }

    fun planets(cal: Calendar): List<PlanetInfo> {
        JplPlanetEphemeris.requestSkyEpoch(cal.timeInMillis)
        val earth = heliocentricPositionAu("Earth", cal) ?: return emptyList()
        return (planets.keys + "Pluto").mapNotNull { name ->
            val p = heliocentricPositionAu(name, cal) ?: return@mapNotNull null
            val x = p.first - earth.first
            val y = p.second - earth.second
            val z = p.third - earth.third
            val lon = rev(Math.toDegrees(atan2(y, x)))
            val lat = Math.toDegrees(atan2(z, hypot(x, y)))
            val j2000 = eclipticToEquatorial(lon, lat)
            val (ra, dec) = SkyMath.precessEquatorial(j2000.first, j2000.second, 2000.0, astronomicalYear(cal))
            PlanetInfo(name, ra, dec, colors[name] ?: 0xFFFFFFFF.toInt(), lon)
        }
    }

    fun planetDistanceAu(name: String, cal: Calendar): Double {
        val earth = heliocentricPositionAu("Earth", cal) ?: return Double.NaN
        val p = heliocentricPositionAu(name, cal) ?: return Double.NaN
        val dx = p.first - earth.first
        val dy = p.second - earth.second
        val dz = p.third - earth.third
        return sqrt(dx * dx + dy * dy + dz * dz)
    }

    /** Convert an Earth-centered ecliptic J2000 vector into the equator of the selected date. */
    fun geocentricEclipticJ2000ToEquatorial(xAu: Double, yAu: Double, zAu: Double, cal: Calendar): Pair<Double, Double> {
        val lon = Math.toDegrees(atan2(yAu, xAu))
        val lat = Math.toDegrees(atan2(zAu, hypot(xAu, yAu)))
        val j2000 = eclipticToEquatorial(lon, lat)
        return SkyMath.precessEquatorial(j2000.first, j2000.second, 2000.0, astronomicalYear(cal))
    }

    /** Heliocentric ecliptic J2000-frame position in AU for trajectory screening. */
    fun heliocentricPositionAu(
        name: String,
        cal: Calendar,
        requestLunarData: Boolean = true,
        useCachedLunarData: Boolean = true
    ): Triple<Double, Double, Double>? {
        if (name == "Sun") return Triple(0.0, 0.0, 0.0)
        JplPlanetEphemeris.positionAu(name, cal.timeInMillis)?.let { return it }
        if (!inJplRange(cal)) return null
        if (name == "Moon") {
            val lunar = moonGeocentricEclipticAu(cal, requestLunarData, useCachedLunarData)
            val earthPosition = JplPlanetEphemeris.positionAu("Earth", cal.timeInMillis)
                ?: run {
                    val emb = earth(centuries(cal))
                    val earthCenter = Triple(emb.first - lunar.first / 82.30056,
                        emb.second - lunar.second / 82.30056, emb.third - lunar.third / 82.30056)
                    earthCenter
                }
            return Triple(earthPosition.first + lunar.first, earthPosition.second + lunar.second, earthPosition.third + lunar.third)
        }
        if (name == "Earth") {
            val emb = earth(centuries(cal))
            val lunar = moonGeocentricEclipticAu(cal, requestLunarData, useCachedLunarData)
            // The JPL elements represent the Earth-Moon barycenter.
            val earthCenter = Triple(emb.first - lunar.first / 82.30056, emb.second - lunar.second / 82.30056, emb.third - lunar.third / 82.30056)
            return earthCenter
        }
        val elements = planets[name] ?: return null
        return heliocentric(elements, centuries(cal))
    }

    private fun moonGeocentricEclipticAu(cal: Calendar, requestLunarData: Boolean, useCachedLunarData: Boolean): Triple<Double, Double, Double> {
        (when {
            requestLunarData -> JplLunarEphemeris.stateAt(cal)
            useCachedLunarData -> JplLunarEphemeris.cachedStateAt(cal)
            else -> null
        })?.let { state ->
            val kmToAu = 1.0 / 149_597_870.7
            return Triple(state.xKm * kmToAu, state.yKm * kmToAu, state.zKm * kmToAu)
        }
        val d = SkyMath.ephemerisJulianDay(cal) - 2451543.5
        val n = rev(125.1228 - 0.0529538083 * d)
        val w = rev(318.0634 + 0.1643573223 * d)
        val eccentricity = 0.054900
        val m = rev(115.3654 + 13.0649929509 * d)
        val eccentric = kepler(m, eccentricity)
        val xv = 60.2666 * (cos(eccentric) - eccentricity)
        val yv = 60.2666 * sqrt(1.0 - eccentricity * eccentricity) * sin(eccentric)
        val v = Math.toDegrees(atan2(yv, xv))
        var lon = rev(v + w + n)
        val ir = rad(5.1454)
        var lat = Math.toDegrees(asin((sin(rad(v) + rad(w)) * sin(ir)).coerceIn(-1.0, 1.0)))
        val ms = rev(356.0470 + 0.9856002585 * d)
        val ls = rev(ms + 282.9404 + 4.70935e-5 * d)
        val lm = rev(n + w + m)
        val bigD = rev(lm - ls)
        val f = lm
        lon += -1.274 * sin(rad(m - 2 * bigD)) + 0.658 * sin(rad(2 * bigD)) -
            0.186 * sin(rad(ms)) - 0.114 * sin(rad(2 * f))
        lon += 0.059 * sin(rad(2 * m - 2 * bigD)) + 0.057 * sin(rad(m - 2 * bigD + ms)) + 0.053 * sin(rad(m + 2 * bigD))
        lon += 0.046 * sin(rad(2 * bigD - ms)) + 0.041 * sin(rad(m - ms)) - 0.035 * sin(rad(bigD))
        lat += -0.173 * sin(rad(f - 2 * bigD)) - 0.055 * sin(rad(m - f - 2 * bigD)) - 0.046 * sin(rad(m + f - 2 * bigD)) + 0.033 * sin(rad(f + 2 * bigD))
        val distanceAu = 60.2666 * (1.0 - eccentricity * cos(eccentric)) * 6371.0 / 149_597_870.7
        val lr = rad(lon)
        val br = rad(lat)
        return Triple(distanceAu * cos(br) * cos(lr), distanceAu * cos(br) * sin(lr), distanceAu * sin(br))
    }

    fun moon(cal: Calendar): MoonInfo {
        val jplState = JplLunarEphemeris.stateAt(cal)
        if (jplState != null) {
            val lon = rev(Math.toDegrees(atan2(jplState.yKm, jplState.xKm)))
            val lat = Math.toDegrees(atan2(jplState.zKm, hypot(jplState.xKm, jplState.yKm)))
            val j2000 = eclipticToEquatorial(lon, lat)
            val (ra, dec) = SkyMath.precessEquatorial(j2000.first, j2000.second, 2000.0, astronomicalYear(cal))
            val earth = heliocentricPositionAu("Earth", cal) ?: earth(centuries(cal))
            val sunFromMoon = Triple(-earth.first - jplState.xKm / 149_597_870.7,
                -earth.second - jplState.yKm / 149_597_870.7,
                -earth.third - jplState.zKm / 149_597_870.7)
            val earthFromMoon = Triple(-jplState.xKm, -jplState.yKm, -jplState.zKm)
            val sunLength = sqrt(sunFromMoon.first * sunFromMoon.first + sunFromMoon.second * sunFromMoon.second + sunFromMoon.third * sunFromMoon.third)
            val earthLength = sqrt(earthFromMoon.first * earthFromMoon.first + earthFromMoon.second * earthFromMoon.second + earthFromMoon.third * earthFromMoon.third)
            val cosine = ((sunFromMoon.first * earthFromMoon.first + sunFromMoon.second * earthFromMoon.second + sunFromMoon.third * earthFromMoon.third) /
                (sunLength * earthLength)).coerceIn(-1.0, 1.0)
            return MoonInfo(ra, dec, (1.0 - cosine) / 2.0, lon, "JPL Horizons")
        }
        val d = SkyMath.ephemerisJulianDay(cal) - 2451543.5
        val n = rev(125.1228 - 0.0529538083 * d)
        val w = rev(318.0634 + 0.1643573223 * d)
        val eccentricity = 0.054900
        val m = rev(115.3654 + 13.0649929509 * d)
        val eccentric = kepler(m, eccentricity)
        val xv = 60.2666 * (cos(eccentric) - eccentricity)
        val yv = 60.2666 * sqrt(1.0 - eccentricity * eccentricity) * sin(eccentric)
        val v = Math.toDegrees(atan2(yv, xv))
        var lon = rev(v + w + n)
        val ir = rad(5.1454)
        var lat = Math.toDegrees(asin((sin(rad(v) + rad(w)) * sin(ir)).coerceIn(-1.0, 1.0)))
        val ms = rev(356.0470 + 0.9856002585 * d)
        val ls = rev(ms + 282.9404 + 4.70935e-5 * d)
        val lm = rev(n + w + m)
        val bigD = rev(lm - ls)
        val f = lm
        lon += -1.274 * sin(rad(m - 2 * bigD)) + 0.658 * sin(rad(2 * bigD)) -
            0.186 * sin(rad(ms)) - 0.114 * sin(rad(2 * f))
        lon += 0.059 * sin(rad(2 * m - 2 * bigD)) + 0.057 * sin(rad(m - 2 * bigD + ms)) + 0.053 * sin(rad(m + 2 * bigD))
        lon += 0.046 * sin(rad(2 * bigD - ms)) + 0.041 * sin(rad(m - ms)) - 0.035 * sin(rad(bigD))
        lat += -0.173 * sin(rad(f - 2 * bigD)) - 0.055 * sin(rad(m - f - 2 * bigD)) - 0.046 * sin(rad(m + f - 2 * bigD)) + 0.033 * sin(rad(f + 2 * bigD))
        val illum = (1.0 - cos(rad(lon - ls))) / 2.0
        val (ra, dec) = eclipticToEquatorial(lon, lat, 23.4393 - 0.0000004 * d)
        return MoonInfo(ra, dec, illum, lon, "approximate")
    }

    fun moonDistance(cal: Calendar): Double {
        JplLunarEphemeris.stateAt(cal)?.let { return sqrt(it.xKm * it.xKm + it.yKm * it.yKm + it.zKm * it.zKm) }
        val d = SkyMath.ephemerisJulianDay(cal) - 2451543.5
        val m = rev(115.3654 + 13.0649929509 * d)
        val eccentric = kepler(m, 0.054900)
        return 60.2666 * (1.0 - 0.054900 * cos(eccentric)) * 6371.0
    }

    private const val JPL_START_JD = 625332.5 // 3000 BCE, start of JPL's fitted range.
    private const val JPL_END_JD = 2817152.5 // 3000 CE, end of JPL's fitted range.

    private fun astronomicalYear(cal: Calendar): Double =
        if (cal.get(Calendar.ERA) == java.util.GregorianCalendar.BC) 1.0 - cal.get(Calendar.YEAR) else cal.get(Calendar.YEAR).toDouble()
}
