package institute.castalia.atlas.player.sky

import java.util.Calendar
import java.util.GregorianCalendar
import java.util.Date
import kotlin.math.PI
import kotlin.math.acos
import kotlin.math.asin
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

object SkyMath {

    fun lstDeg(cal: Calendar, lonDeg: Double): Double {
        val jd = julianDay(cal)
        val daysFromJ2000 = jd - 2451545.0
        val earthRotationAngle = 360.0 * (0.7790572732640 + 1.00273781191135448 * daysFromJ2000)
        val year = decimalYear(cal)
        // The J2000 equinox's date-coordinate RA is the accumulated equinox-origin
        // shift. Subtract it from ERA to express rotation in the same mean equinox
        // frame as precessEquatorial, including the Vondrak long-term precession.
        val j2000EquinoxRaOfDate = precessEquatorial(0.0, 0.0, 2000.0, year).first
        return norm(earthRotationAngle - j2000EquinoxRaOfDate + lonDeg)
    }

    private fun decimalYear(cal: Calendar): Double {
        val year = if (cal.get(Calendar.ERA) == GregorianCalendar.BC) 1 - cal.get(Calendar.YEAR) else cal.get(Calendar.YEAR)
        fun yearStart(astronomicalYear: Int): GregorianCalendar = GregorianCalendar(java.util.TimeZone.getTimeZone("UTC")).apply {
            gregorianChange = Date(Long.MIN_VALUE)
            clear()
            set(Calendar.ERA, if (astronomicalYear <= 0) GregorianCalendar.BC else GregorianCalendar.AD)
            set(Calendar.YEAR, if (astronomicalYear <= 0) 1 - astronomicalYear else astronomicalYear)
            set(Calendar.MONTH, Calendar.JANUARY)
            set(Calendar.DAY_OF_MONTH, 1)
        }
        val start = yearStart(year).timeInMillis
        val next = yearStart(year + 1).timeInMillis
        return year + ((cal.timeInMillis - start).toDouble() / (next - start).toDouble()).coerceIn(0.0, 1.0)
    }

    /** NASA GSFC/Espenak-Meeus estimate of TT−UT in seconds for historical ephemeris calculations. */
    fun deltaTSeconds(cal: Calendar): Double {
        val y = decimalYear(cal)
        return when {
            y < -500.0 || y >= 2150.0 -> {
                val u = (y - 1820.0) / 100.0
                -20.0 + 32.0 * u * u
            }
            y <= 500.0 -> {
                val u = y / 100.0
                10583.6 - 1014.41 * u + 33.78311 * u.pow(2) - 5.952053 * u.pow(3) -
                    0.1798452 * u.pow(4) + 0.022174192 * u.pow(5) + 0.0090316521 * u.pow(6)
            }
            y <= 1600.0 -> {
                val u = (y - 1000.0) / 100.0
                1574.2 - 556.01 * u + 71.23472 * u.pow(2) + 0.319781 * u.pow(3) -
                    0.8503463 * u.pow(4) - 0.005050998 * u.pow(5) + 0.0083572073 * u.pow(6)
            }
            y <= 1700.0 -> {
                val t = y - 1600.0
                120.0 - 0.9808 * t - 0.01532 * t.pow(2) + t.pow(3) / 7129.0
            }
            y <= 1800.0 -> {
                val t = y - 1700.0
                8.83 + 0.1603 * t - 0.0059285 * t.pow(2) + 0.00013336 * t.pow(3) - t.pow(4) / 1_174_000.0
            }
            y <= 1860.0 -> {
                val t = y - 1800.0
                13.72 - 0.332447 * t + 0.0068612 * t.pow(2) + 0.0041116 * t.pow(3) -
                    0.00037436 * t.pow(4) + 0.0000121272 * t.pow(5) - 0.0000001699 * t.pow(6) + 0.000000000875 * t.pow(7)
            }
            y <= 1900.0 -> {
                val t = y - 1860.0
                7.62 + 0.5737 * t - 0.251754 * t.pow(2) + 0.01680668 * t.pow(3) -
                    0.0004473624 * t.pow(4) + t.pow(5) / 233174.0
            }
            y <= 1920.0 -> {
                val t = y - 1900.0
                -2.79 + 1.494119 * t - 0.0598939 * t.pow(2) + 0.0061966 * t.pow(3) - 0.000197 * t.pow(4)
            }
            y <= 1941.0 -> {
                val t = y - 1920.0
                21.20 + 0.84493 * t - 0.076100 * t.pow(2) + 0.0020936 * t.pow(3)
            }
            y <= 1961.0 -> {
                val t = y - 1950.0
                29.07 + 0.407 * t - t.pow(2) / 233.0 + t.pow(3) / 2547.0
            }
            y <= 1986.0 -> {
                val t = y - 1975.0
                45.45 + 1.067 * t - t.pow(2) / 260.0 - t.pow(3) / 718.0
            }
            y <= 2005.0 -> {
                val t = y - 2000.0
                63.86 + 0.3345 * t - 0.060374 * t.pow(2) + 0.0017275 * t.pow(3) +
                    0.000651814 * t.pow(4) + 0.00002373599 * t.pow(5)
            }
            y <= 2050.0 -> {
                val t = y - 2000.0
                62.92 + 0.32217 * t + 0.005589 * t.pow(2)
            }
            else -> -20.0 + 32.0 * ((y - 1820.0) / 100.0).pow(2) - 0.5628 * (2150.0 - y)
        }
    }

    /** NASA's approximate one-sigma ΔT uncertainty where its published model supplies one. */
    fun deltaTUncertaintySeconds(cal: Calendar): Double? {
        val y = decimalYear(cal)
        return when {
            y < -500.0 -> huberDeltaTUncertainty(y, -500.0)
            y <= 1200.0 -> 0.8 * ((y - 1820.0) / 100.0).pow(2)
            y <= 1300.0 -> {
                val at1200 = 0.8 * ((1200.0 - 1820.0) / 100.0).pow(2)
                at1200 + (20.0 - at1200) * ((y - 1200.0) / 100.0)
            }
            y <= 1600.0 -> 20.0
            y <= 1700.0 -> 20.0 + (5.0 - 20.0) * ((y - 1600.0) / 100.0)
            y <= 1800.0 -> 5.0 + (1.0 - 5.0) * ((y - 1700.0) / 100.0)
            y <= 1900.0 -> 1.0 + (0.1 - 1.0) * ((y - 1800.0) / 100.0)
            y <= 2005.0 -> null // NASA gives no general-purpose uncertainty formula for this interval.
            else -> huberDeltaTUncertainty(y, 2005.0)
        }
    }

    private fun huberDeltaTUncertainty(year: Double, calibrationYear: Double): Double {
        val n = kotlin.math.abs(year - calibrationYear)
        val m = 2500.0
        val q = 0.058
        return 365.25 * n * sqrt((n * q / 3.0) * (1.0 + n / m)) / 1000.0
    }

    /** Convert the app's UT-like civil epoch to the estimated dynamical epoch used by compact orbits. */
    fun ephemerisJulianDay(cal: Calendar): Double = julianDay(cal) + deltaTSeconds(cal) / 86_400.0

    fun julianDay(cal: Calendar): Double {
        val utc = (GregorianCalendar(java.util.TimeZone.getTimeZone("UTC"))).apply {
            gregorianChange = Date(Long.MIN_VALUE)
        }
        utc.timeInMillis = cal.timeInMillis
        var y = if (utc.get(Calendar.ERA) == GregorianCalendar.BC) 1.0 - utc.get(Calendar.YEAR) else utc.get(Calendar.YEAR).toDouble()
        var m = utc.get(Calendar.MONTH).toDouble() + 1
        val d = utc.get(Calendar.DAY_OF_MONTH).toDouble()
        val hours = utc.get(Calendar.HOUR_OF_DAY) + utc.get(Calendar.MINUTE) / 60.0 +
            (utc.get(Calendar.SECOND) + utc.get(Calendar.MILLISECOND) / 1000.0) / 3600.0
        if (m <= 2) {
            y -= 1
            m += 12
        }
        val a = floor(y / 100)
        val b = 2 - a + floor(a / 4)
        return floor(365.25 * (y + 4716)) + floor(30.6001 * (m + 1)) + d + b - 1524.5 + hours / 24.0
    }

    fun toAltAz(raDeg: Double, decDeg: Double, lstDeg: Double, latDeg: Double): Pair<Double, Double> {
        val ha = Math.toRadians(norm(lstDeg - raDeg))
        val dec = Math.toRadians(decDeg)
        val lat = Math.toRadians(latDeg)
        val sinAlt = sin(dec) * sin(lat) + cos(dec) * cos(lat) * cos(ha)
        val alt = asin(sinAlt.coerceIn(-1.0, 1.0))
        val cosAz = (sin(dec) - sin(alt) * sin(lat)) / (cos(alt) * cos(lat))
        var az = acos(cosAz.coerceIn(-1.0, 1.0))
        if (sin(ha) > 0) az = 2 * PI - az
        return Pair(Math.toDegrees(alt), Math.toDegrees(az))
    }

    fun norm(deg: Double): Double = ((deg % 360.0) + 360.0) % 360.0

    /** Vondrak et al. long-term precession from a catalog epoch to the mean equator/equinox of date. */
    fun precessEquatorial(raDeg: Double, decDeg: Double, fromYear: Double, year: Double): Pair<Double, Double> {
        val transform = precessionMatrix(fromYear, year)
        val ra = Math.toRadians(raDeg)
        val dec = Math.toRadians(decDeg)
        val catalogVector = doubleArrayOf(cos(dec) * cos(ra), cos(dec) * sin(ra), sin(dec))
        // Convert coordinates from their catalog equator/equinox back to J2000,
        // then into the selected equator/equinox. Omitting this inverse makes
        // every non-J2000 source epoch behave as if it were already J2000.
        val dated = multiply(transform, catalogVector)
        return vectorToEquatorial(dated)
    }

    /** Rotation taking equatorial coordinates at fromYear into the equator/equinox of year. */
    fun precessionMatrix(fromYear: Double, year: Double): Array<DoubleArray> =
        multiplyMatrices(rotateLongTerm(year), transpose(rotateLongTerm(fromYear)))

    /** Build the long-term precession matrix described by Vondrak, Capitaine & Wallace (2011). */
    private fun rotateLongTerm(epoch: Double): Array<DoubleArray> {
        val t = (epoch - 2000.0) / 100.0
        val x = series(t, EQUATOR_POLY_X, EQUATOR_PERIODIC_X, EQUATOR_PERIODS) * ARCSEC_TO_RAD
        val y = series(t, EQUATOR_POLY_Y, EQUATOR_PERIODIC_Y, EQUATOR_PERIODS) * ARCSEC_TO_RAD
        val p = series(t, ECLIPTIC_POLY_P, ECLIPTIC_PERIODIC_P, ECLIPTIC_PERIODS) * ARCSEC_TO_RAD
        val q = series(t, ECLIPTIC_POLY_Q, ECLIPTIC_PERIODIC_Q, ECLIPTIC_PERIODS) * ARCSEC_TO_RAD

        val eqPole = doubleArrayOf(x, y, sqrt((1.0 - x * x - y * y).coerceAtLeast(0.0)))
        val eps0 = 84381.406 * ARCSEC_TO_RAD
        val eclipticZ = sqrt((1.0 - p * p - q * q).coerceAtLeast(0.0))
        val eclPole = doubleArrayOf(
            p,
            -q * cos(eps0) - eclipticZ * sin(eps0),
            -q * sin(eps0) + eclipticZ * cos(eps0)
        )
        val equinox = normalize(cross(eqPole, eclPole))
        val middle = cross(eqPole, equinox)
        return arrayOf(equinox, middle, eqPole)
    }

    private fun series(t: Double, polynomial: DoubleArray, periodic: Array<DoubleArray>, periods: DoubleArray): Double {
        var value = 0.0
        var power = 1.0
        for (coefficient in polynomial) {
            value += coefficient * power
            power *= t
        }
        for (i in periods.indices) {
            val angle = 2.0 * PI * t / periods[i]
            value += periodic[i][0] * cos(angle) + periodic[i][1] * sin(angle)
        }
        return value
    }

    private fun vectorToEquatorial(v: DoubleArray): Pair<Double, Double> =
        norm(Math.toDegrees(atan2(v[1], v[0]))) to
            Math.toDegrees(asin((v[2] / sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2])).coerceIn(-1.0, 1.0)))

    private fun cross(a: DoubleArray, b: DoubleArray) = doubleArrayOf(
        a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]
    )

    private fun normalize(v: DoubleArray): DoubleArray {
        val n = sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]).coerceAtLeast(1e-30)
        return doubleArrayOf(v[0] / n, v[1] / n, v[2] / n)
    }

    private fun multiply(m: Array<DoubleArray>, v: DoubleArray): DoubleArray = doubleArrayOf(
        m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
        m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
        m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2]
    )

    private fun multiplyMatrices(a: Array<DoubleArray>, b: Array<DoubleArray>): Array<DoubleArray> = Array(3) { row ->
        DoubleArray(3) { column -> (0..2).sumOf { k -> a[row][k] * b[k][column] } }
    }

    private fun transpose(m: Array<DoubleArray>): Array<DoubleArray> = Array(3) { r -> DoubleArray(3) { c -> m[c][r] } }

    private val ARCSEC_TO_RAD = PI / (180.0 * 3600.0)
    private val EQUATOR_POLY_X = doubleArrayOf(5453.282155, 0.4252841, -0.00037173, -0.000000152)
    private val EQUATOR_POLY_Y = doubleArrayOf(-73750.930350, -0.7675452, -0.00018725, 0.000000231)
    private val EQUATOR_PERIODS = doubleArrayOf(256.75, 708.15, 274.20, 241.45, 2309.00, 492.20, 396.10, 288.90, 231.10, 1610.00, 620.00, 157.87, 220.30, 1200.00)
    private val EQUATOR_PERIODIC_X = arrayOf(
        doubleArrayOf(-819.940624, 81491.287984), doubleArrayOf(-8444.676815, 787.163481), doubleArrayOf(2600.009459, 1251.296102), doubleArrayOf(2755.175630, -1257.950837),
        doubleArrayOf(-167.659835, -2966.799730), doubleArrayOf(871.855056, 639.744522), doubleArrayOf(44.769698, 131.600209), doubleArrayOf(-512.313065, -445.040117),
        doubleArrayOf(-819.415595, 584.522874), doubleArrayOf(-538.071099, -89.756563), doubleArrayOf(-189.793622, 524.429630), doubleArrayOf(-402.922932, -13.549067),
        doubleArrayOf(179.516345, -210.157124), doubleArrayOf(-9.814756, -44.919798)
    )
    private val EQUATOR_PERIODIC_Y = arrayOf(
        doubleArrayOf(75004.344875, 1558.515853), doubleArrayOf(624.033993, 7774.939698), doubleArrayOf(1251.136893, -2219.534038), doubleArrayOf(-1102.212834, -2523.969396),
        doubleArrayOf(-2660.664980, 247.850422), doubleArrayOf(699.291817, -846.485643), doubleArrayOf(153.167220, -1393.124055), doubleArrayOf(-950.865637, 368.526116),
        doubleArrayOf(499.754645, 749.045012), doubleArrayOf(-145.188210, 444.704518), doubleArrayOf(558.116553, 235.934465), doubleArrayOf(-23.923029, 374.049623),
        doubleArrayOf(-165.405086, -171.330180), doubleArrayOf(9.344131, -22.899655)
    )
    private val ECLIPTIC_PERIODS = doubleArrayOf(708.15, 2309.00, 1620.00, 492.20, 1183.00, 622.00, 882.00, 547.00)
    private val ECLIPTIC_POLY_P = doubleArrayOf(5851.607687, -0.1189000, -0.00028913, 0.000000101)
    private val ECLIPTIC_POLY_Q = doubleArrayOf(-1600.886300, 1.1689818, -0.00000020, -0.000000437)
    private val ECLIPTIC_PERIODIC_P = arrayOf(
        doubleArrayOf(-5486.751211, 667.666730), doubleArrayOf(-17.127623, -2354.886252), doubleArrayOf(-617.517403, -428.152441), doubleArrayOf(413.442940, 376.202861),
        doubleArrayOf(78.614193, 184.778874), doubleArrayOf(-180.732815, 335.321713), doubleArrayOf(-87.676083, -185.138669), doubleArrayOf(46.140315, -120.972830)
    )
    private val ECLIPTIC_PERIODIC_Q = arrayOf(
        doubleArrayOf(-684.661560, -5523.863691), doubleArrayOf(2446.283880, -549.747450), doubleArrayOf(399.671049, -310.998056), doubleArrayOf(-356.652376, 421.535876),
        doubleArrayOf(-186.387003, -36.776172), doubleArrayOf(-316.800070, -145.278396), doubleArrayOf(198.296701, -34.744450), doubleArrayOf(101.135679, 22.885731)
    )

    fun precessJ2016(raDeg: Double, decDeg: Double, year: Double): Pair<Double, Double> =
        precessEquatorial(raDeg, decDeg, 2016.0, year)

    fun sunAltDeg(cal: Calendar, latDeg: Double, lonDeg: Double): Double {
        val (raDeg, decDeg) = SolarSystem.sunEq(cal)
        if (!raDeg.isFinite() || !decDeg.isFinite()) return Double.NaN
        val ra = Math.toRadians(raDeg)
        val dec = Math.toRadians(decDeg)
        val ha = Math.toRadians(lstDeg(cal, lonDeg)) - ra
        val lat = Math.toRadians(latDeg)
        return Math.toDegrees(asin(sin(lat) * sin(dec) + cos(lat) * cos(dec) * cos(ha)))
    }

    fun nextDawnMs(cal: Calendar, latDeg: Double, lonDeg: Double): Long {
        var t = cal.timeInMillis + 30 * 60_000L
        var prev = sunAltDeg(Calendar.getInstance().apply { timeInMillis = t }, latDeg, lonDeg)
        for (i in 1..160) {
            t += 10 * 60_000L
            val c = Calendar.getInstance().apply { timeInMillis = t }
            val a = sunAltDeg(c, latDeg, lonDeg)
            if (prev < -18.0 && a >= -18.0) return t
            prev = a
        }
        return cal.timeInMillis + 8 * 3600_000L
    }

    fun galacticPlane(): List<Pair<Double, Double>> {
        val m = doubleArrayOf(
            -0.0549, -0.8734, -0.4838,
            0.4941, -0.4448, 0.7470,
            -0.8677, -0.1981, 0.4560
        )
        val pts = ArrayList<Pair<Double, Double>>(73)
        for (i in 0..72) {
            val l = Math.toRadians(i * 5.0)
            val gx = cos(l)
            val gy = sin(l)
            val ex = m[0] * gx + m[3] * gy
            val ey = m[1] * gx + m[4] * gy
            val ez = m[2] * gx + m[5] * gy
            val dec = asin(ez.coerceIn(-1.0, 1.0))
            val ra = kotlin.math.atan2(ey, ex)
            pts.add(Pair(norm(Math.toDegrees(ra)), Math.toDegrees(dec)))
        }
        return pts
    }
}
