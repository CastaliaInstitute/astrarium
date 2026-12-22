package institute.castalia.atlas.player.sky

import android.content.Context
import org.json.JSONArray
import java.util.Calendar
import java.time.Instant
import kotlin.math.cos
import kotlin.math.sqrt

/**
 * A sighting is a witness reception/observation event at an Earth location,
 * not a confirmed object track or source-emission timestamp. Recovering a
 * source event requires a range/worldline and a retarded-light calculation.
 */
data class UfoSighting(
    val id: String,
    val label: String,
    val source: String,
    val sourceUrl: String,
    val sourceRights: String,
    val redistributionPermitted: Boolean,
    /** Witness-reported reception time in UTC; never silently range-corrected. */
    val observedAtUtc: Long,
    val timeUncertaintySec: Double?,
    val latitudeDeg: Double,
    val longitudeDeg: Double,
    val observerAltitudeKm: Double?,
    val azimuthDeg: Double?,
    val elevationDeg: Double?,
    val angularUncertaintyDeg: Double?,
    val rangeKm: Double?,
    val rangeUncertaintyKm: Double?,
    val eventId: String?
)

data class UfoSkyMarker(
    val sighting: UfoSighting,
    val azimuthDeg: Double,
    val elevationDeg: Double,
    val ageHours: Double,
    val estimatedPosition: EstimatedCraftPosition? = null
)

data class EstimatedCraftPosition(
    val eventId: String,
    /**
     * Reference epoch assigned by the current common-point triangulation
     * (midpoint of overlapping witness reception-time intervals). This is
     * not a retarded emission epoch for a moving or distant source.
     */
    val observedAtUtc: Long,
    val latitudeDeg: Double,
    val longitudeDeg: Double,
    val altitudeKm: Double,
    val rmsMissDistanceKm: Double?,
    val rangeUncertaintyKm: Double?,
    val observerCount: Int,
    val observerElevationAssumed: Boolean
)

class UfoSightings {
    private val sightings = ArrayList<UfoSighting>()
    @Volatile private var solutionCache: Map<String, EstimatedCraftPosition> = emptyMap()

    fun load(context: Context) {
        if (sightings.isNotEmpty()) return
        try {
            val json = context.assets.open("sky/ufo-sightings.json").bufferedReader().use { it.readText() }
            val rows = JSONArray(json)
            for (i in 0 until rows.length()) {
                val row = rows.getJSONObject(i)
                val timestamp = parseUtc(row.getString("observedAtUtc")) ?: continue
                val lat = row.getDouble("latitudeDeg")
                val lon = row.getDouble("longitudeDeg")
                if (lat !in -90.0..90.0 || lon !in -180.0..180.0) continue
                val az = row.optDouble("azimuthDeg").takeIf { it.isFinite() }
                val el = row.optDouble("elevationDeg").takeIf { it.isFinite() }
                sightings.add(UfoSighting(
                    id = row.getString("id"), label = row.optString("label", "Unidentified aerial observation"),
                    source = row.getString("source"), sourceUrl = row.optString("sourceUrl"),
                    sourceRights = row.optString("sourceRights"), redistributionPermitted = row.optBoolean("redistributionPermitted", false),
                    observedAtUtc = timestamp,
                    timeUncertaintySec = row.optDouble("timeUncertaintySec").takeIf { it.isFinite() && it >= 0.0 },
                    latitudeDeg = lat, longitudeDeg = lon,
                    observerAltitudeKm = row.optDouble("observerAltitudeKm").takeIf { it.isFinite() && it >= 0.0 && it <= 20.0 },
                    azimuthDeg = az, elevationDeg = el,
                    angularUncertaintyDeg = row.optDouble("angularUncertaintyDeg").takeIf { it.isFinite() && it in 0.01..90.0 },
                    rangeKm = row.optDouble("rangeKm").takeIf { it.isFinite() && it > 0.0 },
                    rangeUncertaintyKm = row.optDouble("rangeUncertaintyKm").takeIf { it.isFinite() && it >= 0.0 },
                    eventId = row.optString("eventId").takeIf { it.isNotBlank() }
                ))
            }
        } catch (_: Exception) { }
        solutionCache = triangulatedPositions()
    }

    /** Triangulated event positions plus sourced single-observer range estimates. */
    fun estimatedPositions(context: Context): List<EstimatedCraftPosition> {
        load(context)
        val ranged = sightings.mapNotNull { sighting ->
            val key = sighting.eventId ?: sighting.id
            if (solutionCache.containsKey(key)) null else rangedEstimate(sighting)
        }
        return (solutionCache.values + ranged).distinctBy { it.eventId }
    }

    /** Solve a common event's sight lines for the least-squares closest point. */
    fun triangulatedPositions(maxTimeSeparationMinutes: Double = 10.0): Map<String, EstimatedCraftPosition> {
        val grouped = sightings.filter {
            it.eventId != null && it.azimuthDeg != null && it.elevationDeg != null &&
                it.angularUncertaintyDeg != null && it.timeUncertaintySec != null
        }.groupBy { it.eventId!! }
        val out = HashMap<String, EstimatedCraftPosition>()
        for ((eventId, rows) in grouped) {
            if (rows.size < 2) continue
            val sorted = rows.sortedBy { it.observedAtUtc }
            if ((sorted.last().observedAtUtc - sorted.first().observedAtUtc) / 60_000.0 > maxTimeSeparationMinutes) continue
            val commonStart = sorted.maxOf { it.observedAtUtc - (it.timeUncertaintySec!! * 1000.0).toLong() }
            val commonEnd = sorted.minOf { it.observedAtUtc + (it.timeUncertaintySec!! * 1000.0).toLong() }
            if (commonStart > commonEnd) continue
            val epochUtc = commonStart + (commonEnd - commonStart) / 2L
            val rays = sorted.map { it to ray(it) }
            // Discard near-parallel pairs: their range solution is numerically unstable.
            val maxCross = rays.indices.flatMap { i -> (i + 1 until rays.size).map { j -> crossNorm(rays[i].second.direction, rays[j].second.direction) } }.maxOrNull() ?: 0.0
            if (maxCross < kotlin.math.sin(Math.toRadians(1.0))) continue
            val matrix = Array(3) { DoubleArray(3) }
            val rhs = DoubleArray(3)
            for ((_, sightline) in rays) {
                val d = sightline.direction
                val o = sightline.origin
                for (r in 0..2) for (c in 0..2) {
                    val a = (if (r == c) 1.0 else 0.0) - d[r] * d[c]
                    matrix[r][c] += a
                    rhs[r] += a * o[c]
                }
            }
            val point = solve3(matrix, rhs) ?: continue
            val distances = rays.map { (_, sightline) ->
                val v = DoubleArray(3) { point[it] - sightline.origin[it] }
                val along = dot(v, sightline.direction)
                if (along <= 0.0) Double.POSITIVE_INFINITY else sqrt((0..2).sumOf { (v[it] - along * sightline.direction[it]).let { q -> q * q } })
            }
            if (distances.any { !it.isFinite() }) continue
            val rms = sqrt(distances.sumOf { it * it } / distances.size)
            val (lat, lon, altitude) = ecefToGeodetic(point)
            // Reject solutions that miss the reported lines by more than their stated angular spread
            // at the estimated range, or that land underground / implausibly far away.
            val allowed = rays.mapIndexed { i, (_, sightline) ->
                val range = sqrt((0..2).sumOf { (point[it] - sightline.origin[it]).let { q -> q * q } })
                range * kotlin.math.sin(Math.toRadians(sorted[i].angularUncertaintyDeg!!))
            }.average().coerceAtLeast(1.0)
            if (rms > allowed || altitude < 0.0 || altitude > 100_000.0) continue
            out[eventId] = EstimatedCraftPosition(eventId, epochUtc, lat, lon, altitude, rms, null, rows.size,
                rows.any { it.observerAltitudeKm == null })
        }
        return out
    }

    /** Resolve an event in the selected local sky, using solved range when available. */
    fun visible(cal: Calendar, observerLat: Double, observerLon: Double, observerAltitudeKm: Double = 0.0): List<UfoSkyMarker> {
        val selectedMs = cal.timeInMillis
        val solutions = solutionCache
        return sightings.mapNotNull { sighting ->
            val delta = selectedMs - sighting.observedAtUtc
            val timeToleranceMs = ((sighting.timeUncertaintySec ?: 0.0) * 1000.0).toLong() + 1L
            if (kotlin.math.abs(delta.toDouble()) > timeToleranceMs) return@mapNotNull null
            val az = sighting.azimuthDeg ?: return@mapNotNull null
            val el = sighting.elevationDeg ?: return@mapNotNull null
            val ageHours = delta / 3_600_000.0
            // A historical event is not treated as a persistent object or trajectory.
            val estimate = sighting.eventId?.let { solutions[it] } ?: rangedEstimate(sighting)
            if (estimate != null) {
                val observer = geodeticToEcef(observerLat, observerLon, observerAltitudeKm)
                val target = geodeticToEcef(estimate.latitudeDeg, estimate.longitudeDeg, estimate.altitudeKm)
                val local = ecefToEnu(target, observer, observerLat, observerLon)
                val range = sqrt(local.sumOf { it * it })
                if (range <= 0.0) return@mapNotNull null
                val localAz = SkyMath.norm(Math.toDegrees(kotlin.math.atan2(local[0], local[1])))
                val localEl = Math.toDegrees(kotlin.math.asin((local[2] / range).coerceIn(-1.0, 1.0)))
                UfoSkyMarker(sighting, localAz, localEl, ageHours, estimate)
            } else {
                // An untriangulated ray is only valid at its reporting observer.
                val dLat = sighting.latitudeDeg - observerLat
                val dLon = ((sighting.longitudeDeg - observerLon + 540.0) % 360.0) - 180.0
                if (kotlin.math.hypot(dLat, dLon * kotlin.math.cos(Math.toRadians(observerLat))) > 0.15) return@mapNotNull null
                UfoSkyMarker(sighting, SkyMath.norm(az), el.coerceIn(-90.0, 90.0), ageHours)
            }
        }
    }

    private data class Ray(val origin: DoubleArray, val direction: DoubleArray)

    private fun rangedEstimate(sighting: UfoSighting): EstimatedCraftPosition? {
        val range = sighting.rangeKm ?: return null
        if (range <= 0.0 || sighting.azimuthDeg == null || sighting.elevationDeg == null) return null
        val sightline = ray(sighting)
        val point = DoubleArray(3) { sightline.origin[it] + sightline.direction[it] * range }
        val (lat, lon, altitude) = ecefToGeodetic(point)
        if (altitude !in 0.0..100_000.0) return null
        return EstimatedCraftPosition(sighting.eventId ?: sighting.id, sighting.observedAtUtc, lat, lon, altitude,
            null, sighting.rangeUncertaintyKm, 1, sighting.observerAltitudeKm == null)
    }

    private fun ray(s: UfoSighting): Ray {
        val origin = geodeticToEcef(s.latitudeDeg, s.longitudeDeg, s.observerAltitudeKm ?: 0.0)
        val az = Math.toRadians(s.azimuthDeg!!)
        val el = Math.toRadians(s.elevationDeg!!)
        val east = cos(el) * kotlin.math.sin(az)
        val north = cos(el) * kotlin.math.cos(az)
        val up = kotlin.math.sin(el)
        val lat = Math.toRadians(s.latitudeDeg)
        val lon = Math.toRadians(s.longitudeDeg)
        val direction = doubleArrayOf(
            -kotlin.math.sin(lon) * east - kotlin.math.sin(lat) * kotlin.math.cos(lon) * north + kotlin.math.cos(lat) * kotlin.math.cos(lon) * up,
            kotlin.math.cos(lon) * east - kotlin.math.sin(lat) * kotlin.math.sin(lon) * north + kotlin.math.cos(lat) * kotlin.math.sin(lon) * up,
            kotlin.math.cos(lat) * north + kotlin.math.sin(lat) * up
        )
        return Ray(origin, direction)
    }

    private fun geodeticToEcef(latDeg: Double, lonDeg: Double, altitudeKm: Double): DoubleArray {
        val lat = Math.toRadians(latDeg); val lon = Math.toRadians(lonDeg)
        val normal = WGS84_A_KM / sqrt(1.0 - WGS84_E2 * kotlin.math.sin(lat) * kotlin.math.sin(lat))
        return doubleArrayOf(
            (normal + altitudeKm) * cos(lat) * cos(lon),
            (normal + altitudeKm) * cos(lat) * kotlin.math.sin(lon),
            (normal * (1.0 - WGS84_E2) + altitudeKm) * kotlin.math.sin(lat)
        )
    }

    private fun ecefToEnu(target: DoubleArray, origin: DoubleArray, latDeg: Double, lonDeg: Double): DoubleArray {
        val dx = target[0] - origin[0]; val dy = target[1] - origin[1]; val dz = target[2] - origin[2]
        val lat = Math.toRadians(latDeg); val lon = Math.toRadians(lonDeg)
        return doubleArrayOf(-kotlin.math.sin(lon) * dx + cos(lon) * dy,
            -kotlin.math.sin(lat) * cos(lon) * dx - kotlin.math.sin(lat) * kotlin.math.sin(lon) * dy + cos(lat) * dz,
            cos(lat) * cos(lon) * dx + cos(lat) * kotlin.math.sin(lon) * dy + kotlin.math.sin(lat) * dz)
    }

    private fun ecefToGeodetic(p: DoubleArray): Triple<Double, Double, Double> {
        val a = WGS84_A_KM
        val b = a * (1.0 - WGS84_F)
        val ep2 = (a * a - b * b) / (b * b)
        val horizontal = kotlin.math.hypot(p[0], p[1])
        val lon = kotlin.math.atan2(p[1], p[0])
        val theta = kotlin.math.atan2(p[2] * a, horizontal * b)
        val sinTheta = kotlin.math.sin(theta)
        val cosTheta = cos(theta)
        val lat = kotlin.math.atan2(
            p[2] + ep2 * b * sinTheta * sinTheta * sinTheta,
            horizontal - WGS84_E2 * a * cosTheta * cosTheta * cosTheta
        )
        val sinLat = kotlin.math.sin(lat)
        val normal = a / sqrt(1.0 - WGS84_E2 * sinLat * sinLat)
        val altitude = if (kotlin.math.abs(cos(lat)) > 1e-8) horizontal / cos(lat) - normal
            else kotlin.math.abs(p[2]) - normal * (1.0 - WGS84_E2)
        return Triple(Math.toDegrees(lat), Math.toDegrees(lon), altitude)
    }

    private fun dot(a: DoubleArray, b: DoubleArray) = (0..2).sumOf { a[it] * b[it] }
    private fun crossNorm(a: DoubleArray, b: DoubleArray): Double {
        val x = a[1] * b[2] - a[2] * b[1]; val y = a[2] * b[0] - a[0] * b[2]; val z = a[0] * b[1] - a[1] * b[0]
        return sqrt(x * x + y * y + z * z)
    }

    private fun solve3(a: Array<DoubleArray>, b: DoubleArray): DoubleArray? {
        val m = Array(3) { r -> DoubleArray(4) { c -> if (c == 3) b[r] else a[r][c] } }
        for (col in 0..2) {
            val pivot = (col..2).maxByOrNull { kotlin.math.abs(m[it][col]) } ?: return null
            if (kotlin.math.abs(m[pivot][col]) < 1e-12) return null
            val swap = m[col]; m[col] = m[pivot]; m[pivot] = swap
            val scale = m[col][col]
            for (c in col..3) m[col][c] /= scale
            for (r in 0..2) if (r != col) {
                val factor = m[r][col]
                for (c in col..3) m[r][c] -= factor * m[col][c]
            }
        }
        return DoubleArray(3) { m[it][3] }
    }

    companion object {
        private const val WGS84_A_KM = 6378.137
        private const val WGS84_F = 1.0 / 298.257223563
        private const val WGS84_E2 = WGS84_F * (2.0 - WGS84_F)
    }

    private fun parseUtc(value: String): Long? = try {
        Instant.parse(value).toEpochMilli()
    } catch (_: Exception) { null }
}
