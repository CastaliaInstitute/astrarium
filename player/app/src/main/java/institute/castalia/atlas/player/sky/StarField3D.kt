package institute.castalia.atlas.player.sky

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Rect
import android.view.View
import institute.castalia.atlas.player.SetupQrView
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar
import java.net.HttpURLConnection
import java.net.URL
import java.io.File
import java.time.LocalDate
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import kotlin.math.abs
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

class StarField3D(context: Context) : View(context) {
    // Keep the two projectors distinguishable in a phone camera feed:
    // HY300 uses tag IDs 1–105; HY320 uses IDs 111–215.
    private val alignmentTagBase = if (android.os.Build.MODEL.contains("HY320", ignoreCase = true)) 111 else 1
    private val alignmentTags: List<Bitmap?> by lazy {
        (alignmentTagBase until alignmentTagBase + 105).map { id ->
            runCatching {
                context.assets.open("pwa/vendor/apriltag/tag36_11_%05d.png".format(id)).use(BitmapFactory::decodeStream)
            }.getOrNull()
        }
    }
    private var alignmentQrBitmap: Bitmap? = null

    fun setAlignmentQrUrl(url: String) {
        alignmentQrBitmap?.recycle()
        alignmentQrBitmap = runCatching { SetupQrView.QrCodeView(context).createBitmap(url, 512) }.getOrNull()
        postInvalidate()
    }

    private data class Star3D(
        val x: Double, val y: Double, val z: Double, val mag: Double, val ci: Double,
        val absM: Double, val r70Sq: Double, val r65Sq: Double,
        val pmRaMasYr: Double = 0.0, val pmDecMasYr: Double = 0.0,
        val distancePc: Double = 0.0, val radialVelocityKmS: Double = Double.NaN,
        val referenceEpoch: Double = 2000.0
    )
    private data class MissionPathStar(
        val star: Star3D, val x: Double, val y: Double, val z: Double,
        val routeCoordinatePc: Double, val visibilityRadiusPc: Double,
        val viewStartPc: Double, val viewEndPc: Double
    )
    private data class MissionPathInterval(val startPc: Double, val endPc: Double, val starIndex: Int)
    private data class MissionPathIntervalNode(
        val centerPc: Double,
        val byStart: Array<MissionPathInterval>, val byEnd: Array<MissionPathInterval>,
        val left: MissionPathIntervalNode?, val right: MissionPathIntervalNode?
    )
    private class MissionCatalogLoadCancelled : RuntimeException()
    private data class NamedStar(val name: String, val x: Double, val y: Double, val z: Double, val starIndex: Int = -1)
    private data class NamedStarSeed(val name: String, val x: Double, val y: Double, val z: Double)
    private data class Wp(val name: String, val constellation: String, val x: Double, val y: Double, val z: Double)
    private data class MissionTarget(
        val name: String, val raDeg: Double, val decDeg: Double,
        val pointingRaDeg: Double, val pointingDecDeg: Double, val startedAtMs: Long,
        val startX: Double, val startY: Double, val startZ: Double,
        val surveyUrl: String?, val surveyFallbackUrl: String?, val surveyLabel: String,
        val apparentMagnitude: Double?, val angularSizeArcsec: Double?, val angularSizeKind: String?, val surveyFieldArcsec: Double?,
        val axisRatio: Double?, val positionAngleDeg: Double?, val sersicIndex: Double?,
        val redshift: Double?, val redshiftKind: String?, val redshiftEstimator: String?, val redshiftLower68: Double?, val redshiftUpper68: Double?, val comovingDistancePc: Double?, val luminosityDistancePc: Double?,
        val arrivalStandoffPc: Double?, val angularScaleRatio: Double?, val journeyDistancePc: Double,
        val sourceProject: String?, val sourceSubjectId: String?, val sourceImage: String?,
        val sourceClassification: String?, val sourceUrl: String?
    )
    private data class MissionOverlayContent(
        val targetStartedAtMs: Long,
        val sourceLine: String?,
        val arrivalState: String,
        val transitDetailPrefix: String?,
        val arrivalDetails: List<String>,
        val legacyArrivalDetail: String?
    )
    private data class DeepFieldQuasar(val x: Double, val y: Double, val z: Double, val redshift: Double, val redshiftError: Double)
    private data class TwoMrsCatalogRow(
        val raDeg: Double, val decDeg: Double, val czKmS: Double, val czErrorKmS: Double,
        val ksMagnitude: Double, val logRadiusArcsec: Double
    )
    private data class DeepFieldGalaxy(
        val x: Double, val y: Double, val z: Double, val redshift: Double,
        val redshiftLower: Double, val redshiftUpper: Double, val redshiftError: Double,
        val magnitude: Double, val angularRadiusArcsec: Double, val raDeg: Double, val decDeg: Double,
        val catalog: String = "DESI Legacy Survey DR10 photo-z"
    )
    private data class MissionGalaxyLayerRequest(
        val targetStartedAtMs: Long, val galaxyReadyAtMs: Long, val quasarReadyAtMs: Long, val requestedAtMs: Long,
        val width: Int, val height: Int, val centerX: Float, val centerY: Float, val focal: Float, val density: Float,
        val cameraX: Double, val cameraY: Double, val cameraZ: Double,
        val forwardX: Double, val forwardY: Double, val forwardZ: Double,
        val rightX: Double, val rightY: Double, val rightZ: Double,
        val upX: Double, val upY: Double, val upZ: Double,
        val galaxies: List<DeepFieldGalaxy>, val quasars: List<DeepFieldQuasar>,
        val galaxySpatialRoot: GalaxySpatialNode?, val candidateIndices: IntArray,
        val twoMrsPointCounts: IntArray, val twoMrsPointBuckets: Array<FloatArray>
    )
    private data class MissionGalaxyLayerResult(
        val bitmap: Bitmap, val galaxyCandidateCount: Int, val visibleGalaxyCount: Int,
        val visibleQuasarCount: Int, val renderMs: Double
    )
    private data class GalaxySpatialNode(
        val centerX: Double, val centerY: Double, val centerZ: Double,
        val halfX: Double, val halfY: Double, val halfZ: Double,
        val indices: IntArray?, val children: Array<GalaxySpatialNode?>?
    )
    private data class OrbitSimulation(
        val mode: String, val name: String, val hostName: String, val originX: Double, val originY: Double, val originZ: Double,
        val raRad: Double, val decRad: Double,
        val distancePc: Double, val pmRaMasYr: Double, val pmDecMasYr: Double, val radialVelocityKmS: Double,
        val stellarMassSolar: Double, val planetMassEarth: Double, val planetRadiusKm: Double,
        val semiMajorAu: Double, val periodDays: Double, val eccentricity: Double, val inclinationRad: Double,
        val galacticState: MilkyWayDynamics.State, val initialEqX: Double, val initialEqY: Double, val initialEqZ: Double,
        val galacticKinematicsMeasured: Boolean,
        var hostX: Double = originX, var hostY: Double = originY, var hostZ: Double = originZ,
        var elapsedSimSeconds: Double = 0.0
    )

    private data class Planet(
        val name: String,
        val bmp: String,
        val baseR: Float,
        val ring: Boolean = false,
        val subtitle: String = "",
        val exagDistPc: Double = 0.1,
        val radiusKm: Double = 0.0
    )

    private fun trueRadiusPx(name: String, radiusKm: Double, focal: Float): Float {
        if (radiusKm <= 0.0) return 0f
        val cal = SkyTime.calendar()
        val distKm = when (name) {
            "Moon" -> SolarSystem.moonDistance(cal) * 0.2725  // center-to-center ≈ surface fixup ignored
            "Earth" -> 0.0
            else -> SolarSystem.planetDistanceAu(name, cal) * 1.495978707e8
        }
        if (distKm <= 0.0 || distKm.isNaN()) return 0f
        val ang = Math.atan2(radiusKm, distKm)
        return (focal * Math.tan(ang)).toFloat()
    }

    private fun nearestStarIndex(catalog: List<Star3D>, x: Double, y: Double, z: Double): Int {
        var bestIndex = -1
        var bestDistanceSquared = 0.25 * 0.25
        for (index in catalog.indices) {
            if ((index and 4095) == 0 && missionTarget != null) throw MissionCatalogLoadCancelled()
            val star = catalog[index]
            val dx = star.x - x; val dy = star.y - y; val dz = star.z - z
            val distanceSquared = dx * dx + dy * dy + dz * dz
            if (distanceSquared < bestDistanceSquared) {
                bestDistanceSquared = distanceSquared
                bestIndex = index
            }
        }
        return bestIndex
    }

    private fun readBaseSkyCatalog(): Pair<ArrayList<Star3D>, List<NamedStar>> {
        // The ordinary sky renderer never draws stars fainter than magnitude
        // 7. Read only that prefiltered compact catalog instead of parsing all
        // 83K rows from stars3d.json. Mission journeys use the route index and
        // do not depend on this all-sky view catalog.
        val base = ArrayList<Star3D>(16_000)
        val bytes = context.assets.open("sky/stars3d-visible.bin").use { it.readBytes() }
        val buffer = java.nio.ByteBuffer.wrap(bytes).order(java.nio.ByteOrder.LITTLE_ENDIAN)
        val magic = ByteArray(8)
        buffer.get(magic)
        require(String(magic, Charsets.US_ASCII) == "ASVIS01\u0000") { "Invalid visible-star catalog header" }
        val rowCount = buffer.int
        val sourceCatalogCount = buffer.int
        require(rowCount > 0 && sourceCatalogCount >= rowCount && buffer.remaining() == rowCount * 44) {
            "Invalid visible-star catalog length"
        }
        val originalToLocalIndex = IntArray(sourceCatalogCount) { -1 }
        repeat(rowCount) { row ->
            if ((row and 255) == 0 && missionTarget != null) throw MissionCatalogLoadCancelled()
            val originalIndex = buffer.int
            val x = buffer.double
            val y = buffer.double
            val z = buffer.double
            val mag = buffer.double
            val ci = buffer.double
            require(originalIndex in originalToLocalIndex.indices && mag <= 7.0) { "Invalid visible-star row $row" }
            val distance = sqrt(x * x + y * y + z * z).coerceAtLeast(1e-9)
            val absM = mag - 5 * (Math.log10(distance) - 1)
            originalToLocalIndex[originalIndex] = base.size
            base.add(Star3D(x, y, z, mag, ci, absM, rVisSq(absM, 7.0), rVisSq(absM, 6.5)))
        }
        val labelSeeds = ArrayList<NamedStarSeed>(128)
        val labelsJson = org.json.JSONArray(context.assets.open("sky/star-names.json").bufferedReader().use { it.readText() })
        for (i in 0 until labelsJson.length()) {
            val row = labelsJson.optJSONObject(i) ?: continue
            val name = row.optString("n")
            val x = row.optDouble("x", Double.NaN)
            val y = row.optDouble("y", Double.NaN)
            val z = row.optDouble("z", Double.NaN)
            if (name.isNotBlank() && x.isFinite() && y.isFinite() && z.isFinite()) {
                labelSeeds.add(NamedStarSeed(name, x, y, z))
            }
        }
        // Publish the parsed catalog without an O(labels × stars) nearest-row
        // scan. Named-star motion links are attached asynchronously afterward.
        val labelRows = labelSeeds.map { seed -> NamedStar(seed.name, seed.x, seed.y, seed.z) }
        val motion = runCatching {
            JSONObject(context.assets.open("sky/gaia3d-motion.json").bufferedReader().use { it.readText() })
                .optJSONArray("matches")
        }.getOrNull()
        if (motion != null) for (i in 0 until motion.length()) {
            if ((i and 255) == 0 && missionTarget != null) throw MissionCatalogLoadCancelled()
            val row = motion.optJSONArray(i) ?: continue
            val sourceIndex = row.optInt(0, -1)
            val index = originalToLocalIndex.getOrElse(sourceIndex) { -1 }
            val distance = row.optDouble(7, Double.NaN)
            if (index !in base.indices || !distance.isFinite() || distance <= 0.0) continue
            val ra = Math.toRadians(row.optDouble(1, 0.0) * 15.0)
            val dec = Math.toRadians(row.optDouble(2, 0.0))
            val x = distance * kotlin.math.cos(dec) * kotlin.math.cos(ra)
            val y = distance * kotlin.math.cos(dec) * kotlin.math.sin(ra)
            val z = distance * kotlin.math.sin(dec)
            val mag = row.optDouble(3, base[index].mag)
            val ci = row.optDouble(4, base[index].ci)
            val absM = mag - 5.0 * (Math.log10(distance) - 1.0)
            base[index] = Star3D(x, y, z, mag, ci, absM, rVisSq(absM, 7.0), rVisSq(absM, 6.5),
                row.optDouble(5, 0.0), row.optDouble(6, 0.0), distance,
                row.optDouble(9, Double.NaN), row.optDouble(8, 2016.0))
        }
        return base to labelRows
    }

    private fun scheduleGaiaCatalogExpansion(delayMs: Long) {
        if (!loaded || missionTarget != null || gaiaExpansionLoaded || gaiaExpansionLoading || gaiaExpansionScheduled) return
        gaiaExpansionScheduled = true
        android.os.Handler(android.os.Looper.getMainLooper()).postDelayed({
            gaiaExpansionScheduled = false
            if (!loaded || missionTarget != null || gaiaExpansionLoaded || gaiaExpansionLoading) return@postDelayed
            gaiaExpansionLoading = true
            kotlin.concurrent.thread(name = "gaia-sky-expansion", isDaemon = true) {
                try {
                    if (missionTarget != null) {
                        android.os.Handler(android.os.Looper.getMainLooper()).post { gaiaExpansionLoading = false }
                        return@thread
                    }
                    val bytes = context.assets.open("sky/gaia3d.bin").use { it.readBytes() }
                    val bb = java.nio.ByteBuffer.wrap(bytes).order(java.nio.ByteOrder.LITTLE_ENDIAN)
                    val n = bytes.size / 20
                    val extra = ArrayList<Star3D>(n)
                    var cancelledForMission = false
                    for (i in 0 until n) {
                        if (i % 4096 == 0 && missionTarget != null) {
                            cancelledForMission = true
                            break
                        }
                        val x = bb.getFloat().toDouble()
                        val y = bb.getFloat().toDouble()
                        val z = bb.getFloat().toDouble()
                        val absM = bb.getFloat().toDouble()
                        val ci = bb.getFloat().toDouble()
                        val d0 = sqrt(x * x + y * y + z * z).coerceAtLeast(1e-9)
                        extra.add(Star3D(x, y, z, absM + 5 * (Math.log10(d0) - 1), ci, absM,
                            rVisSq(absM, 7.0), rVisSq(absM, 6.5)))
                    }
                    android.os.Handler(android.os.Looper.getMainLooper()).post {
                        gaiaExpansionLoading = false
                        if (cancelledForMission || missionTarget != null || !loaded) return@post
                        val base = stars
                        if (base.size != baseStarCount) return@post
                        val all = ArrayList<Star3D>(base.size + extra.size)
                        all.addAll(base)
                        all.addAll(extra)
                        stars = all
                        gaiaExpansionLoaded = true
                        android.util.Log.i("StarField3D", "all-sky Gaia catalog expanded to ${all.size} stars")
                        postInvalidate()
                    }
                } catch (e: Exception) {
                    android.util.Log.w("StarField3D", "Gaia all-sky expansion failed", e)
                    android.os.Handler(android.os.Looper.getMainLooper()).post { gaiaExpansionLoading = false }
                }
            }
        }, delayMs.coerceAtLeast(0L))
    }

    private fun restoreBaseCatalogForAllSky() {
        if (restoringBaseCatalog || missionTarget != null) return
        restoringBaseCatalog = true
        loaded = false
        android.util.Log.i("StarField3D", "restoring base all-sky catalog")
        postInvalidate()
        kotlin.concurrent.thread(name = "star-catalog-restore", isDaemon = true) {
            try {
                val (base, labelRows) = readBaseSkyCatalog()
                android.os.Handler(android.os.Looper.getMainLooper()).post {
                    if (missionTarget != null) {
                        restoringBaseCatalog = false
                        return@post
                    }
                    stars = base
                    baseStarCount = base.size
                    labels.clear()
                    labels.addAll(labelRows)
                    rebuildStarRoute()
                    gaiaExpansionLoaded = false
                    restoringBaseCatalog = false
                    loaded = stars.isNotEmpty()
                    android.util.Log.i("StarField3D", "restored base all-sky catalog: ${stars.size} stars")
                    val pending = pendingMissionStart
                    pendingMissionStart = null
                    pending?.invoke()
                    bindNamedStarsToCatalog(base, labelRows)
                    scheduleGaiaCatalogExpansion(3_000L)
                    postInvalidate()
                }
            } catch (e: Exception) {
                if (e !is MissionCatalogLoadCancelled) {
                    android.util.Log.e("StarField3D", "All-sky catalog restore failed", e)
                }
                android.os.Handler(android.os.Looper.getMainLooper()).post {
                    restoringBaseCatalog = false
                    loaded = false
                    if (e is MissionCatalogLoadCancelled) {
                        android.util.Log.i("StarField3D", "base catalog restore canceled by mission")
                        if (missionTarget == null) restoreBaseCatalogForAllSky()
                    } else {
                        android.util.Log.e("StarField3D", "All-sky catalog restore ended without a catalog")
                    }
                }
            }
        }
    }

    private fun bindNamedStarsToCatalog(catalog: List<Star3D>, seeds: List<NamedStar>) {
        kotlin.concurrent.thread(name = "named-star-catalog-links", isDaemon = true) {
            val linked = runCatching {
                seeds.map { seed -> seed.copy(starIndex = nearestStarIndex(catalog, seed.x, seed.y, seed.z)) }
            }.getOrNull() ?: return@thread
            android.os.Handler(android.os.Looper.getMainLooper()).post {
                val catalogStillCurrent = stars.size >= catalog.size && stars.firstOrNull() == catalog.firstOrNull()
                if (missionTarget != null || !catalogStillCurrent) return@post
                labels.clear()
                labels.addAll(linked)
                rebuildStarRoute()
                postInvalidate()
                android.util.Log.i("StarField3D", "linked ${linked.count { it.starIndex >= 0 }}/${linked.size} named stars to catalog")
            }
        }
    }

    /** Keep the bulk all-sky catalog out of the mission's memory footprint.
     * The route index is queried by camera cone and is the sole foreground
     * star source while a mission is active. */
    private fun releaseAllSkyCatalogForMission() {
        stars = emptyList()
        gaiaExpansionLoaded = false
        if (gaiaExpansionLoading) {
            // The loader checks missionTarget while decoding and discards its
            // partial result; this flag also prevents a stale publish race.
            gaiaExpansionLoading = false
        }
    }

    /** Load only the small named-star route table needed for non-mission travel. */
    private fun readNamedStarRoute(catalog: List<Star3D>): List<NamedStar> {
        val seeds = ArrayList<NamedStarSeed>(128)
        val labelRows = org.json.JSONArray(context.assets.open("sky/star-names.json").bufferedReader().use { it.readText() })
        for (index in 0 until labelRows.length()) {
            val row = labelRows.optJSONObject(index) ?: continue
            val name = row.optString("n")
            val x = row.optDouble("x", Double.NaN)
            val y = row.optDouble("y", Double.NaN)
            val z = row.optDouble("z", Double.NaN)
            if (name.isNotBlank() && x.isFinite() && y.isFinite() && z.isFinite()) {
                seeds.add(NamedStarSeed(name, x, y, z))
            }
        }
        return seeds.map { seed ->
            NamedStar(seed.name, seed.x, seed.y, seed.z, nearestStarIndex(catalog, seed.x, seed.y, seed.z))
        }
    }

    private fun starPosition(star: Star3D): Triple<Double, Double, Double> = starPosition(star, stellarEpochYear)

    private fun starPosition(star: Star3D, epochYear: Double): Triple<Double, Double, Double> {
        val distance = star.distancePc
        if (distance <= 0.0 || (star.pmRaMasYr == 0.0 && star.pmDecMasYr == 0.0 && !star.radialVelocityKmS.isFinite())) {
            return Triple(star.x, star.y, star.z)
        }
        val years = epochYear - star.referenceEpoch
        val radius = sqrt(star.x * star.x + star.y * star.y + star.z * star.z).coerceAtLeast(1e-12)
        val ux = star.x / radius; val uy = star.y / radius; val uz = star.z / radius
        val ra = kotlin.math.atan2(uy, ux)
        val dec = kotlin.math.asin(uz.coerceIn(-1.0, 1.0))
        val eastX = -kotlin.math.sin(ra); val eastY = kotlin.math.cos(ra)
        val northX = -kotlin.math.sin(dec) * kotlin.math.cos(ra)
        val northY = -kotlin.math.sin(dec) * kotlin.math.sin(ra)
        val northZ = kotlin.math.cos(dec)
        val masToRad = Math.PI / (180.0 * 3600.0 * 1000.0)
        if (star.radialVelocityKmS.isFinite()) {
            val radialPcPerYear = star.radialVelocityKmS * 1.022712165e-6
            val vx = radialPcPerYear * ux + distance * masToRad * (star.pmRaMasYr * eastX + star.pmDecMasYr * northX)
            val vy = radialPcPerYear * uy + distance * masToRad * (star.pmRaMasYr * eastY + star.pmDecMasYr * northY)
            val vz = radialPcPerYear * uz + distance * masToRad * star.pmDecMasYr * northZ
            return Triple(star.x + years * vx, star.y + years * vy, star.z + years * vz)
        }
        val muRa = star.pmRaMasYr * masToRad
        val muDec = star.pmDecMasYr * masToRad
        val speed = Math.hypot(muRa, muDec)
        if (speed <= 1e-30) return Triple(star.x, star.y, star.z)
        val tx = (muRa * eastX + muDec * northX) / speed
        val ty = (muRa * eastY + muDec * northY) / speed
        val tz = muDec * northZ / speed
        val angle = speed * years
        val c = kotlin.math.cos(angle); val s = kotlin.math.sin(angle)
        return Triple(
            distance * (ux * c + tx * s),
            distance * (uy * c + ty * s),
            distance * (uz * c + tz * s)
        )
    }

    private fun namedStarPosition(star: NamedStar): Triple<Double, Double, Double> = namedStarPosition(star, stellarEpochYear)

    private fun namedStarPosition(star: NamedStar, epochYear: Double): Triple<Double, Double, Double> {
        val source = stars.getOrNull(star.starIndex)
        return source?.let { starPosition(it, epochYear) } ?: Triple(star.x, star.y, star.z)
    }

    private fun rebuildStarRoute() {
        starRoute.clear()
        labels.sortedBy { label ->
            val p = namedStarPosition(label)
            p.first * p.first + p.second * p.second + p.third * p.third
        }.forEach { label ->
            val p = namedStarPosition(label)
            starRoute.add(Wp(label.name, "", p.first, p.second, p.third))
        }
    }

    private var stars: List<Star3D> = emptyList()
    private val labels = ArrayList<NamedStar>()
    private val starRoute = ArrayList<Wp>()
    private val waypoints = ArrayList<Wp>()
    private val planetBmp = HashMap<String, android.graphics.Bitmap>()
    @Volatile private var solarImageRefreshAt = 0L
    @Volatile private var solarImageLoadInProgress = false
    @Volatile private var solarMovieFrames: List<Bitmap> = emptyList()
    @Volatile private var solarMovieStartedAt = 0L
    private val planetPos = HashMap<String, Triple<Double, Double, Double>>()
    @Volatile private var skyZoom = 1f
    @Volatile private var skyZoomTarget = 1f
    @Volatile private var astrologyEarthView = false
    private data class NaturalMoonRender(val parent: String, val target: NaturalSatelliteEphemeris.Target, val position: Triple<Double, Double, Double>)
    private var naturalMoonPositions: List<NaturalMoonRender> = emptyList()
    private var ringBmp: android.graphics.Bitmap? = null
    private val bmpPaint = Paint(android.graphics.Paint.FILTER_BITMAP_FLAG)
    @Volatile private var loaded = false
    @Volatile private var baseStarCount = 0
    @Volatile private var gaiaExpansionLoaded = false
    @Volatile private var gaiaExpansionLoading = false
    @Volatile private var gaiaExpansionScheduled = false
    @Volatile private var restoringBaseCatalog = false

    private var camX = 0.0
    private var camY = 0.0
    private var camZ = 0.0
    private var lastFrame = 0L
    private var elapsed = 0.0
    private var running = false
    private var wpIndex = 0
    private var pauseUntil = 0L
    private var arrivalName: String? = null
    private var arrivalConst: String? = null
    private var curSpeed = 0.0
    private var homeStage = 0
    private var yaw180 = false
    private var legMs = 60_000L
    private var legTravelMs = 45_000L
    private var pauseMs = 16_000L
    private var journeyEnd = 0L
    private var midnight = 0L
    private var requestedDestConstellation: String? = null
    private var requestedFigStars: List<Pair<Double, Double>>? = null
    private var outboundStart = 0L
    private var returnStart = 0L
    private var destWp: Wp? = null
    private var orbitSimulation: OrbitSimulation? = null
    @Volatile private var missionTarget: MissionTarget? = null
    private var pendingMissionStart: (() -> Unit)? = null
    @Volatile private var missionPathStars: List<MissionPathStar>? = null
    @Volatile private var missionPathCatalogLoading = false
    @Volatile private var missionPathIntervalIndex: MissionPathIntervalNode? = null
    @Volatile private var missionPathViewIntervalIndex: MissionPathIntervalNode? = null
    @Volatile private var missionPathFrameIndices = IntArray(0)
    @Volatile private var missionDeepFieldQuasars: List<DeepFieldQuasar> = emptyList()
    @Volatile private var missionDeepFieldGalaxies: List<DeepFieldGalaxy> = emptyList()
    @Volatile private var missionDeepFieldGalaxySpatialRoot: GalaxySpatialNode? = null
    @Volatile private var missionDeepFieldGalaxyReady = false
    @Volatile private var missionDeepFieldGalaxyReadyAtMs = 0L
    @Volatile private var missionDeepFieldGalaxyCatalogVersion = 0L
    @Volatile private var missionDeepFieldQuasarReadyAtMs = 0L
    @Volatile private var missionDeepFieldVisibleCount = 0
    @Volatile private var missionDeepFieldGalaxyVisibleCount = 0
    @Volatile private var missionDeepFieldGalaxySourceLabel = ""
    @Volatile private var missionDeepFieldHasOnlyTwoMrs = false
    @Volatile private var missionDeepFieldHasPhotoZDepth = false
    // QUAIA sources are subpixel at this view scale. Batch their centers into
    // point buffers instead of constructing hundreds of vector circles on the
    // render thread every time the background cache follows the camera.
    private val missionQuasarPointCounts = IntArray(32)
    private val missionQuasarPointBuckets = Array(32) { FloatArray(2_200 * 2) }
    private val missionQuasarPointPaints = Array(32) { bucket ->
        val alphaBucket = bucket / 2
        val sizeBucket = bucket % 2
        Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.rgb(194, 127, 255)
            alpha = (alphaBucket + 1) * 255 / 16
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
            strokeWidth = (if (sizeBucket == 0) 1.4f else 1.8f) * resources.displayMetrics.density
        }
    }
    @Volatile private var missionStarRenderMs = 0.0
    @Volatile private var missionStarLoopMs = 0.0
    @Volatile private var missionStarBatchDrawMs = 0.0
    @Volatile private var missionStarsScanned = 0
    @Volatile private var missionStarsViewport = 0
    @Volatile private var missionTrailsRendered = 0
    @Volatile private var missionGalaxyRenderMs = 0.0
    @Volatile private var missionGalaxyCandidateCount = 0
    @Volatile private var missionOverlayRenderMs = 0.0
    private var missionGalaxyBitmap: Bitmap? = null
    private val missionGalaxyBitmapPaint = Paint(Paint.FILTER_BITMAP_FLAG)
    private var missionGalaxyCacheTargetStartedAtMs = 0L
    private var missionGalaxyCacheReadyAtMs = 0L
    private var missionGalaxyCacheQuasarReadyAtMs = 0L
    private var missionGalaxyCacheUpdatedAtMs = 0L
    @Volatile private var missionGalaxyRenderInFlight = false
    // The cosmological catalogs form a low-frequency background layer. Their
    // positions should move with the camera, but redrawing thousands of
    // projected markers at display cadence overwhelms embedded GPUs. Refresh
    // at most 4 Hz while moving; the completed bitmap is composited each frame.
    private val missionGalaxyCacheIntervalMs = 1_000L
    private val missionGalaxyMinimumRefreshIntervalMs = 250L
    private var missionGalaxyCacheCamera: DoubleArray? = null
    private var missionGalaxyCacheFocal = 0f
    private var missionGalaxyCacheWidth = 0
    private var missionGalaxyCacheHeight = 0
    @Volatile private var twoMrsCatalogRows: List<TwoMrsCatalogRow>? = null
    // Allocate mission galaxy buffers to the actual loaded catalog size. The
    // packaged 2MRS subset is 13,877 entries; reserving 43,507 slots in eight
    // buckets wasted several megabytes in every StarField3D instance.
    @Volatile private var missionTwoMrsPointCounts = IntArray(0)
    @Volatile private var missionTwoMrsPointBuckets = emptyArray<FloatArray>()
    @Volatile private var missionGalaxyCandidateIndices = IntArray(0)
    @Volatile private var missionTwoMrsPointCapacity = 0
    private val missionTwoMrsPointPaints = Array(8) { bucket ->
        Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = Color.rgb(92, 211, 255)
            alpha = 55 + ((bucket + 0.5f) / 8f * 145f).toInt()
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
        }
    }
    private val missionGalaxyPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.rgb(92, 211, 255); alpha = 205 }
    private val missionGalaxyUncertaintyPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.rgb(92, 211, 255)
        style = Paint.Style.STROKE
        strokeWidth = 0.7f
    }
    @Volatile private var missionDeepFieldCatalogName = ""
    private val missionGalaxyProfilePaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val missionGalaxyProfileRadialStops = floatArrayOf(0f, 0.15f, 0.35f, 0.60f, 0.82f, 1f)
    private var missionGalaxyProfileTargetStartedAtMs = Long.MIN_VALUE
    private var missionGalaxyProfileViewWidth = -1
    private var missionGalaxyProfileViewHeight = -1
    private var missionGalaxyProfileRadius = 0f
    private var missionGalaxyProfileAxisRatio = 0.65f
    private val missionUiMediumTypeface = android.graphics.Typeface.create("sans-serif-medium", android.graphics.Typeface.BOLD)
    private val missionUiRegularTypeface = android.graphics.Typeface.create("sans-serif", android.graphics.Typeface.NORMAL)
    private val missionOverlayBackgroundPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val missionOverlayTitlePaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val missionOverlayDetailPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val missionOverlaySourcePaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val missionOverlayArrivalDetailPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val missionOverlaySurveyCardPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val missionOverlaySurveyImagePaint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    private val missionOverlaySurveyCaptionPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val missionOverlayQuasarLabelPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val missionOverlayGalaxyLabelPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private var missionOverlayContent: MissionOverlayContent? = null
    @Volatile private var missionTravelProgress = 0.0
    private var missionElapsedRenderMs = 0.0
    private var missionPerfLogAtMs = 0L
    private var missionPreviousCamera: Triple<Double, Double, Double>? = null
    private var missionPreviousCameraAtMs = 0L
    private var missionStartFramePending = false
    @Volatile private var missionSurveyBitmap: Bitmap? = null
    @Volatile private var missionSurveyLoadedLabel: String? = null
    @Volatile private var missionSurveyRequestToken = 0L
    // Travel out through the measured Gaia volume first, then continue along
    // the same line of sight to the galaxy. This makes the foreground catalog
    // itself supply visible parallax instead of an invented starfield.
    private val missionFlythroughDistancePc = 1_200.0
    private val missionApproachDistancePc = 1_200.0
    // Crumey (2014), eqs. 56–57, gives μ∞≈24.94−2.5log10(F) for a
    // 21.83 mag/arcsec² dark sky; F≈2 yields 24.19. Use 24.2 as an
    // approximate r-band reference, not a universal human-visibility cutoff.
    private val missionExtendedSourceLimit = 24.2
    // Give the Gaia fly-through enough screen time to read as motion; the
    // cosmological leg remains time-compressed after the local catalog ends.
    private val missionLocalLegEnd = 0.65
    // Foreground stars are visible only during the local Gaia leg. A galaxy's
    // cosmological distance must not widen the star-index query to the sky.
    private val missionStarFieldDistancePc = 1_200.0
    private val missionFlythroughDurationMs = 90_000L
    // Gaia provides the local foreground segment. After it, travel in the same
    // comoving coordinates used for photo-z galaxies, with time compressed.
    private val missionVisualFlightDistancePc = 1_200.0
    // A bounded target-centered DESI photo-z sample fills the local deep-field
    // view while QUAIA supplies broader redshift context across the sky.
    private val missionDeepFieldConeRadiusDeg = 1.65
    // The target view has a high per-frame cost on embedded projector devices;
    // progressive rendering is ordered by route proximity so visible local
    // stars are drawn first while the full catalog remains available.
    private val missionRemoteStarFrameBudget = 6_000
    private var solarEphemerisAt = 0L
    private var orbitBodyWorld = Triple(0.0, 0.0, 0.0)

    data class SkyWindow(val quad: FloatArray, val dir: String, val surface: String = "front", val yawOffsetDegrees: Double = 0.0)
    private var alignMode = "sky"
    private val alignWindows = ArrayList<SkyWindow>()
    private val windowBmps = HashMap<SkyWindow, android.graphics.Bitmap>()
    var alignPattern = false
    private var alignmentSeamY: FloatArray? = null
    private var alignmentSeamLine: FloatArray? = null
    private var alignmentSeamPath: FloatArray? = null
    var debugAtDest = false

    // debug: compress the anchored journey timeline so it plays from departure
    private var timeScale = 1f
    @Volatile
    private var timeAnchorReal = 0L
    private var timeAnchorJourney = 0L

    fun setTimeScale(scale: Float) {
        val now = System.currentTimeMillis()
        val journeyNow = if (timeAnchorReal == 0L) now else
            timeAnchorJourney + ((now - timeAnchorReal) * timeScale).toLong()
        timeAnchorJourney = journeyNow
        timeAnchorReal = now
        timeScale = scale.coerceIn(-1000f, 1000f)
        SkyTime.setRate(timeScale.toDouble())
    }

    fun startOrbitSimulation(spec: JSONObject): Boolean {
        val mode = spec.optString("mode", "planet").takeIf { it == "planet" || it == "star" || it == "blackhole" } ?: return false
        val raHours = spec.optDouble("raHours", Double.NaN)
        val decDegrees = spec.optDouble("dec", Double.NaN)
        val distanceLy = spec.optDouble("distanceLy", Double.NaN)
        if (!raHours.isFinite() || !decDegrees.isFinite() || !distanceLy.isFinite() || distanceLy <= 0.0 || decDegrees !in -90.0..90.0) return false
        val stellarMass = spec.optDouble("stellarMassSolar", 1.0).takeIf { it.isFinite() && it > 0.0 } ?: 1.0
        val measuredMass = spec.optDouble("planetMassEarth", Double.NaN)
        val suppliedRadius = spec.optDouble("planetRadiusEarth", Double.NaN)
        val radiusEarth = if (suppliedRadius.isFinite() && suppliedRadius > 0.0) suppliedRadius else if (measuredMass.isFinite() && measuredMass > 0.0) when {
            measuredMass < 2.0 -> measuredMass.pow(1.0 / 3.7)
            measuredMass < 100.0 -> (measuredMass / 2.7).pow(1.0 / 1.3)
            else -> (measuredMass / 1.6).pow(1.0 / 1.8)
        } else 1.0
        val planetMass = if (measuredMass.isFinite() && measuredMass > 0.0) measuredMass else when {
            radiusEarth < 1.5 -> radiusEarth.pow(3.7)
            radiusEarth < 4.0 -> 2.7 * radiusEarth.pow(1.3)
            else -> 1.6 * radiusEarth.pow(1.8)
        }
        val periodDays = spec.optDouble("periodDays", Double.NaN)
        var semiMajorAu = spec.optDouble("semiMajorAu", Double.NaN)
        if (!semiMajorAu.isFinite() || semiMajorAu <= 0.0) {
            if (periodDays.isFinite() && periodDays > 0.0) semiMajorAu = (stellarMass * (periodDays / 365.25).pow(2.0)).pow(1.0 / 3.0)
            else semiMajorAu = 1.0
        }
        val effectivePeriodDays = if (periodDays.isFinite() && periodDays > 0.0) periodDays else 365.25 * sqrt(semiMajorAu.pow(3.0) / stellarMass)
        val ecc = spec.optDouble("eccentricity", 0.0).takeIf { it.isFinite() }?.coerceIn(0.0, 0.95) ?: 0.0
        val inclination = Math.toRadians(spec.optDouble("inclinationDeg", 0.0).takeIf { it.isFinite() }?.coerceIn(0.0, 180.0) ?: 0.0)
        val ra = Math.toRadians(raHours * 15.0)
        val dec = Math.toRadians(decDegrees)
        val dPc = distanceLy / 3.26156
        val pmRa = spec.optDouble("pmRaMasYr", 0.0)
        val pmDec = spec.optDouble("pmDecMasYr", 0.0)
        val radialVelocity = spec.optDouble("radialVelocityKmS", 0.0)
        val hasKinematics = spec.optBoolean("hasKinematics", false)
        val galacticState = MilkyWayDynamics.initialState(ra, dec, dPc, pmRa, pmDec, radialVelocity, hasKinematics)
        val initialEq = MilkyWayDynamics.equatorialPositionPc(ra, dec, dPc)
        // Shift the local simulation origin to the selected system so kilometer-scale
        // planet orbits retain precision even for hosts thousands of light-years away.
        val hx = 0.0
        val hy = 0.0
        val hz = 0.0
        orbitSimulation = OrbitSimulation(mode, spec.optString("name", "Planet"), spec.optString("hostName", "Host star"), hx, hy, hz,
            ra, dec, dPc, pmRa, pmDec, radialVelocity,
            stellarMass, planetMass, radiusEarth * 6371.0, semiMajorAu, effectivePeriodDays, ecc, inclination,
            galacticState, initialEq.x, initialEq.y, initialEq.z, hasKinematics)
        orbitSimulation?.let { sim ->
            val planet = orbitalOffsetPc(sim, sim.semiMajorAu, sim.eccentricity, 0.0)
            orbitBodyWorld = if (sim.mode != "planet") Triple(sim.hostX, sim.hostY, sim.hostZ)
                else Triple(sim.hostX + planet.first, sim.hostY + planet.second, sim.hostZ + planet.third)
            if (sim.mode != "planet") {
                val ship = orbitalOffsetPc(sim, sim.semiMajorAu * 2.0, 0.0, 0.0)
                camX = sim.hostX + ship.first; camY = sim.hostY + ship.second; camZ = sim.hostZ + ship.third
            } else {
                val orbitKm = (sim.planetRadiusKm * 4.0).coerceAtLeast(20_000.0)
                val phase = sqrt(G_KM3_KG_S2 * sim.planetMassEarth * EARTH_MASS_KG / orbitKm.pow(3.0)) * sim.elapsedSimSeconds
                val offset = orbitPlaneVector(sim, orbitKm / KM_PER_PC * kotlin.math.cos(phase), orbitKm / KM_PER_PC * kotlin.math.sin(phase))
                camX = orbitBodyWorld.first + offset.first; camY = orbitBodyWorld.second + offset.second; camZ = orbitBodyWorld.third + offset.third
            }
            lookTX = orbitBodyWorld.first - camX; lookTY = orbitBodyWorld.second - camY; lookTZ = orbitBodyWorld.third - camZ
        }
        running = true
        postInvalidate()
        return true
    }

    fun stopOrbitSimulation() {
        orbitSimulation = null
        running = false
        postInvalidate()
    }

    private fun orbitPlaneVector(sim: OrbitSimulation, xPc: Double, yPc: Double): Triple<Double, Double, Double> {
        val e1x = -sin(sim.raRad); val e1y = kotlin.math.cos(sim.raRad); val e1z = 0.0
        val e2x0 = -sin(sim.decRad) * kotlin.math.cos(sim.raRad)
        val e2y0 = -sin(sim.decRad) * sin(sim.raRad)
        val e2z0 = kotlin.math.cos(sim.decRad)
        val ci = kotlin.math.cos(sim.inclinationRad); val si = sin(sim.inclinationRad)
        val e2x = e2x0 * ci + e1x * si
        val e2y = e2y0 * ci + e1y * si
        val e2z = e2z0 * ci + e1z * si
        return Triple(e1x * xPc + e2x * yPc, e1y * xPc + e2y * yPc, e1z * xPc + e2z * yPc)
    }

    private fun orbitalOffsetPc(sim: OrbitSimulation, semiMajorAu: Double, eccentricity: Double, meanAnomaly: Double): Triple<Double, Double, Double> {
        val e = eccentricity.coerceIn(0.0, 0.95)
        var eccentricAnomaly = meanAnomaly
        repeat(8) { eccentricAnomaly -= (eccentricAnomaly - e * sin(eccentricAnomaly) - meanAnomaly) / (1.0 - e * kotlin.math.cos(eccentricAnomaly)) }
        val xAu = semiMajorAu * (kotlin.math.cos(eccentricAnomaly) - e)
        val yAu = semiMajorAu * kotlin.math.sqrt(1.0 - e * e) * sin(eccentricAnomaly)
        return orbitPlaneVector(sim, xAu * AU_TO_PC, yAu * AU_TO_PC)
    }

    private fun updateOrbitSimulation(dtSeconds: Double) {
        val sim = orbitSimulation ?: return
        sim.elapsedSimSeconds += dtSeconds * timeScale
        val deltaMyr = dtSeconds * timeScale / 31_557_600.0 / 1_000_000.0
        MilkyWayDynamics.advance(sim.galacticState, deltaMyr)
        val movedEq = MilkyWayDynamics.heliocentricEquatorialPc(sim.galacticState)
        sim.hostX = sim.originX + movedEq.x - sim.initialEqX
        sim.hostY = sim.originY + movedEq.y - sim.initialEqY
        sim.hostZ = sim.originZ + movedEq.z - sim.initialEqZ
        val planetMean = 2.0 * Math.PI * sim.elapsedSimSeconds / (sim.periodDays * 86400.0)
        val planetOffset = orbitalOffsetPc(sim, sim.semiMajorAu, sim.eccentricity, planetMean)
        orbitBodyWorld = if (sim.mode != "planet") Triple(sim.hostX, sim.hostY, sim.hostZ)
            else Triple(sim.hostX + planetOffset.first, sim.hostY + planetOffset.second, sim.hostZ + planetOffset.third)
        if (sim.mode != "planet") {
            val shipPeriod = 365.25 * sqrt((2.0 * sim.semiMajorAu).pow(3.0) / sim.stellarMassSolar) * 86400.0
            val shipPhase = 2.0 * Math.PI * sim.elapsedSimSeconds / shipPeriod
            val shipOffset = orbitalOffsetPc(sim, 2.0 * sim.semiMajorAu, 0.0, shipPhase)
            camX = sim.hostX + shipOffset.first; camY = sim.hostY + shipOffset.second; camZ = sim.hostZ + shipOffset.third
        } else {
            val orbitKm = (sim.planetRadiusKm * 4.0).coerceAtLeast(20_000.0)
            val mu = G_KM3_KG_S2 * sim.planetMassEarth * EARTH_MASS_KG
            val phase = sqrt(mu / orbitKm.pow(3.0)) * sim.elapsedSimSeconds
            val offset = orbitPlaneVector(sim, orbitKm / KM_PER_PC * kotlin.math.cos(phase), orbitKm / KM_PER_PC * sin(phase))
            camX = orbitBodyWorld.first + offset.first; camY = orbitBodyWorld.second + offset.second; camZ = orbitBodyWorld.third + offset.third
        }
        lookTX = orbitBodyWorld.first - camX; lookTY = orbitBodyWorld.second - camY; lookTZ = orbitBodyWorld.third - camZ
    }

    private fun updateSolarSystemPositions() {
        val cal = SkyTime.calendar()
        val sun = SolarSystem.sunEq(cal)
        planetPos["Sun"] = cartOf(sun.first, sun.second, AU_PC)
        val moon = SolarSystem.moon(cal)
        planetPos["Moon"] = cartOf(moon.raDeg, moon.decDeg, planets.firstOrNull { it.name == "Moon" }?.exagDistPc ?: 0.1)
        for (position in SolarSystem.planets(cal)) {
            planets.firstOrNull { it.name == position.name }?.let { planetPos[position.name] = cartOf(position.raDeg, position.decDeg, it.exagDistPc) }
        }
        naturalMoonPositions = NaturalSatelliteEphemeris.skyStatesAt(cal).mapNotNull { moonState ->
            val state = moonState.state
            // Horizons supplies heliocentric moon positions. Convert to the same
            // Earth-centered line of sight used by the planet RA/Dec positions.
            val earth = SolarSystem.heliocentricPositionAu("Earth", cal, requestLunarData = false, useCachedLunarData = false)
                ?: return@mapNotNull null
            val x = state.xKm / 149_597_870.7 - earth.first
            val y = state.yKm / 149_597_870.7 - earth.second
            val z = state.zKm / 149_597_870.7 - earth.third
            val equatorial = SolarSystem.geocentricEclipticJ2000ToEquatorial(x, y, z, cal)
            val radiusPc = sqrt(x * x + y * y + z * z) * AU_TO_PC
            NaturalMoonRender(moonState.system.parent, moonState.target, cartOf(equatorial.first, equatorial.second, radiusPc))
        }
        solarEphemerisAt = System.currentTimeMillis()
    }

    private fun drawOrbitSystem(canvas: Canvas, cx: Float, cy: Float, focal: Float, fx: Double, fy: Double, fz: Double,
                                rx: Double, ry: Double, rz: Double, ux: Double, uy: Double, uz: Double, sim: OrbitSimulation) {
        fun drawBody(position: Triple<Double, Double, Double>, radiusKm: Double, color: Int, minimumPx: Float, maximumPx: Float, ring: Boolean) {
            val vx = position.first - camX; val vy = position.second - camY; val vz = position.third - camZ
            val sz = vx * fx + vy * fy + vz * fz
            if (sz <= 0.0) return
            val x = cx + (focal * (vx * rx + vy * ry + vz * rz) / sz).toFloat()
            val y = cy - (focal * (vx * ux + vy * uy + vz * uz) / sz).toFloat()
            val distanceKm = sqrt(vx * vx + vy * vy + vz * vz) * KM_PER_PC
            val radiusPx = if (distanceKm > 0.0) (radiusKm / distanceKm * focal * SIZE_GAIN).toFloat().coerceIn(minimumPx, maximumPx) else maximumPx
            if (x < -radiusPx - 20 || x > width + radiusPx + 20 || y < -radiusPx - 20 || y > height + radiusPx + 20) return
            val base = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                shader = android.graphics.RadialGradient(x - radiusPx * 0.28f, y - radiusPx * 0.3f, radiusPx * 1.25f,
                    intArrayOf(Color.WHITE, color, Color.rgb(12, 13, 20)), floatArrayOf(0f, 0.48f, 1f), android.graphics.Shader.TileMode.CLAMP)
            }
            canvas.drawCircle(x, y, radiusPx, base)
            base.shader = null
            if (ring && radiusPx > 10f) {
                base.color = Color.argb(180, 220, 204, 158); base.style = Paint.Style.STROKE; base.strokeWidth = maxOf(2f, radiusPx * 0.12f)
                canvas.save(); canvas.rotate(-18f, x, y); canvas.drawOval(x - radiusPx * 1.8f, y - radiusPx * 0.45f, x + radiusPx * 1.8f, y + radiusPx * 0.45f, base); canvas.restore()
            }
        }
        if (sim.mode == "blackhole") {
            val center = Triple(sim.hostX, sim.hostY, sim.hostZ)
            val vx = center.first - camX; val vy = center.second - camY; val vz = center.third - camZ
            val sz = vx * fx + vy * fy + vz * fz
            if (sz > 0.0) {
                val x = cx + (focal * (vx * rx + vy * ry + vz * rz) / sz).toFloat()
                val y = cy - (focal * (vx * ux + vy * uy + vz * uz) / sz).toFloat()
                val px = minOf(width, height) * 0.12f
                val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = maxOf(3f, px * 0.15f); color = Color.rgb(255, 111, 53); setShadowLayer(px * 0.65f, 0f, 0f, Color.rgb(255, 83, 36)) }
                canvas.save(); canvas.rotate(-18f, x, y); canvas.drawOval(x - px * 1.8f, y - px * 0.48f, x + px * 1.8f, y + px * 0.48f, paint); canvas.restore()
                paint.clearShadowLayer(); paint.style = Paint.Style.FILL; paint.color = Color.rgb(2, 2, 5); canvas.drawCircle(x, y, px * 0.58f, paint)
                paint.style = Paint.Style.STROKE; paint.strokeWidth = maxOf(1.5f, px * 0.055f); paint.color = Color.rgb(255, 210, 150); canvas.drawCircle(x, y, px * 0.64f, paint)
            }
        } else {
            val starRadiusKm = 695_700.0 * kotlin.math.sqrt(sim.stellarMassSolar.coerceAtLeast(0.05))
            drawBody(Triple(sim.hostX, sim.hostY, sim.hostZ), starRadiusKm, Color.rgb(255, 190, 105), 3f, minOf(width, height) * 0.16f, false)
        }
        drawBody(orbitBodyWorld, sim.planetRadiusKm, if (sim.planetRadiusKm < 10_000) Color.rgb(105, 160, 205) else Color.rgb(204, 143, 97), 5f, minOf(width, height) * 0.34f, sim.planetRadiusKm > 25_000)
    }

    fun setAlign(mode: String, windows: List<SkyWindow>) {
        val patternWasOn = alignPattern
        alignMode = if (windows.isEmpty()) "sky" else mode
        alignWindows.clear()
        alignWindows.addAll(windows)
        windowBmps.values.forEach { it.recycle() }
        windowBmps.clear()
        alignPattern = patternWasOn
        institute.castalia.atlas.player.Settings.setAlignJson(context, alignJson().toString())
        postInvalidate()
    }

    fun setPattern(on: Boolean, seamY: FloatArray? = null, seamLine: FloatArray? = null, seamPath: FloatArray? = null, clearSeam: Boolean = false) {
        alignPattern = on
        if (clearSeam) { alignmentSeamY = null; alignmentSeamLine = null; alignmentSeamPath = null }
        if (seamY != null && seamY.size >= 2 && seamY.all { it.isFinite() && it in 0.05f..0.95f }) alignmentSeamY = seamY.copyOf()
        if (seamLine != null && seamLine.size == 4 && seamLine.all { it.isFinite() && it in 0f..1f }) alignmentSeamLine = seamLine.copyOf()
        if (seamPath != null) {
            alignmentSeamPath = if (seamPath.size >= 6 && seamPath.size % 2 == 0 && seamPath.all { it.isFinite() && it in 0f..1f }) seamPath.copyOf() else null
        }
        institute.castalia.atlas.player.Settings.setAlignJson(context, alignJson().toString())
        postInvalidate()
    }

    // camera basis (catalog frame): forward, up, right
    private var fX = 0.0; private var fY = 0.0; private var fZ = 1.0
    private var uX = 0.0; private var uY = 1.0; private var uZ = 0.0
    private var rX = 1.0; private var rY = 0.0; private var rZ = 0.0
    private var lookTX = 0.0; private var lookTY = 0.0; private var lookTZ = 1.0
    private var manualLookUntil = 0L
    private var lookYaw = 0.0
    private var lookPitch = 0.0

    // Sun's galactic-orbit velocity (~230 km/s toward l=86.4deg, b=0) in catalog-frame pc/s
    private val sunV: Triple<Double, Double, Double>
    private var journeyT0 = 0L

    init {
        val l = Math.toRadians(86.4)
        val g1 = kotlin.math.cos(l); val g2 = sin(l); val g3 = 0.0
        val ex = -0.0549 * g1 - 0.8734 * g2 - 0.4838 * g3
        val ey = 0.4941 * g1 - 0.4448 * g2 + 0.7470 * g3
        val ez = -0.8677 * g1 - 0.1981 * g2 + 0.4560 * g3
        val v = 230.0 / 3.085677581e13 // pc per second
        sunV = Triple(ex * v, ey * v, ez * v)
    }

    private fun earthPos(nowMs: Long): Triple<Double, Double, Double> {
        val el = (nowMs - journeyT0) / 1000.0
        return Triple(sunV.first * el, sunV.second * el, sunV.third * el)
    }

    // Orrery: true relative radii, proportional distances (AU × 0.04 pc; Moon pulled out to 0.02)
    private val AU_PC = 0.04
    private val AU_TO_PC = 1.0 / 206264.806
    private val KM_PER_PC = 3.085677581e13
    private val EARTH_MASS_KG = 5.9722e24
    private val G_KM3_KG_S2 = 6.67430e-20
    private val SIZE_GAIN = 5.5e6
    private val planets = listOf(
        // This is a sky-tour marker, so its drawable radius is intentionally
        // symbolic; the billboard standoff is not the physical solar distance.
        Planet("Sun", "sun", 18f, subtitle = "Our star", exagDistPc = AU_PC, radiusKm = 5000.0),
        Planet("Earth", "earth", 10f, subtitle = "Home", radiusKm = 6371.0),
        Planet("Moon", "moon", 9f, subtitle = "Earth's companion", exagDistPc = 0.02, radiusKm = 1737.0),
        Planet("Mercury", "mercury", 7f, subtitle = "The closest planet", exagDistPc = 0.39 * AU_PC, radiusKm = 2439.7),
        Planet("Venus", "venus", 9f, subtitle = "Morning star", exagDistPc = 0.72 * AU_PC, radiusKm = 6052.0),
        Planet("Mars", "mars", 9f, subtitle = "The red planet", exagDistPc = 1.52 * AU_PC, radiusKm = 3389.0),
        Planet("Jupiter", "jupiter", 15f, subtitle = "King of planets", exagDistPc = 5.2 * AU_PC, radiusKm = 69911.0),
        Planet("Saturn", "saturn", 13f, ring = true, subtitle = "Lord of the rings", exagDistPc = 9.54 * AU_PC, radiusKm = 58232.0),
        Planet("Uranus", "uranus", 8f, subtitle = "The tilted ice giant", exagDistPc = 19.2 * AU_PC, radiusKm = 25362.0),
        Planet("Neptune", "neptune", 8f, subtitle = "The distant ice giant", exagDistPc = 30.1 * AU_PC, radiusKm = 24622.0),
        Planet("Pluto", "pluto", 5f, subtitle = "Dwarf planet · system barycenter", exagDistPc = 39.5 * AU_PC, radiusKm = 1188.3)
    )

    init {
        // Prepare only named-star navigation metadata at startup. The large
        // all-sky catalog loads on demand after a mission is cleared.
        android.os.Handler(android.os.Looper.getMainLooper()).post {
            kotlin.concurrent.thread(name = "star-catalog-init", isDaemon = true) {
        try {
            labels.addAll(readNamedStarRoute(emptyList()))
            rebuildStarRoute()
            for (p in planets) {
                try {
                    context.assets.open("sky/planets/${p.bmp}.png").use {
                        android.graphics.BitmapFactory.decodeStream(it)
                    }?.let { bmp -> planetBmp[p.bmp] = bmp }
                } catch (e: Exception) {
                }
                try {
                    context.assets.open("sky/planets/${p.bmp}_globe.png").use {
                        android.graphics.BitmapFactory.decodeStream(it)
                    }?.let { bmp -> planetBmp[p.bmp + "_globe"] = bmp }
                } catch (e: Exception) {
                }
            }
            loadLiveSolarImage()
            try {
                context.assets.open("sky/planets/saturn-ring.png").use {
                    ringBmp = android.graphics.BitmapFactory.decodeStream(it)
                }
            } catch (e: Exception) {
            }
            loaded = false
        } catch (e: Exception) {
            loaded = false
            android.util.Log.e("StarField3D", "Sky route initialization failed", e)
        }
        android.util.Log.i("StarField3D", "Sky route initialized: ${labels.size} labels")
        android.os.Handler(android.os.Looper.getMainLooper()).postDelayed({
            if (missionTarget == null && stars.isEmpty() && !restoringBaseCatalog) restoreBaseCatalogForAllSky()
        }, 1_500L)
        postInvalidate()
            }
        }
        try {
            context.assets.open("sky/galactex.png").use { st ->
                mwBmp = android.graphics.BitmapFactory.decodeStream(st)
            }
            android.util.Log.d("StarField3D", "milky way texture loaded")
            val bmp = mwBmp
            if (bmp != null) {
                kotlin.concurrent.thread {
                    val band = buildBand()
                    android.os.Handler(android.os.Looper.getMainLooper()).post {
                        bandSegs = band
                        postInvalidate()
                    }
                }
            }
        } catch (e: Exception) {
            mwBmp = null
        }
        kotlin.concurrent.thread {
            try {
                val root = JSONObject(context.assets.open("sky/constellations3d.json").bufferedReader().readText())
                val figs = ArrayList<ConsFig>()
                val arr = root.getJSONArray("figs")
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    val polys = o.getJSONArray("poly")
                    val segList = ArrayList<Float>()
                    for (j in 0 until polys.length()) {
                        val line = polys.getJSONArray(j)
                        for (k in 0 until line.length() - 1) {
                            val a = line.getJSONArray(k)
                            val b = line.getJSONArray(k + 1)
                            segList.add(a.getDouble(0).toFloat()); segList.add(a.getDouble(1).toFloat()); segList.add(a.getDouble(2).toFloat())
                            segList.add(b.getDouble(0).toFloat()); segList.add(b.getDouble(1).toFloat()); segList.add(b.getDouble(2).toFloat())
                        }
                    }
                    if (segList.isNotEmpty()) figs.add(ConsFig(o.getString("n"), segList.toFloatArray()))
                }
                val arts = ArrayList<ArtFig>()
                val artRoot = JSONArray(context.assets.open("sky/art.json").bufferedReader().readText())
                for (i in 0 until artRoot.length()) {
                    val o = artRoot.getJSONObject(i)
                    val pts = o.getJSONArray("pts")
                    val fl = FloatArray(pts.length() * 4)
                    for (k in 0 until pts.length()) {
                        val p = pts.getJSONArray(k)
                        fl[k * 4] = p.getDouble(0).toFloat()
                        fl[k * 4 + 1] = p.getDouble(1).toFloat()
                        fl[k * 4 + 2] = p.getDouble(2).toFloat()
                        fl[k * 4 + 3] = p.getDouble(3).toFloat()
                    }
                    arts.add(ArtFig(o.getString("image"), o.getInt("w"), o.getInt("h"), fl))
                }
                android.os.Handler(android.os.Looper.getMainLooper()).post {
                    consFigs = figs
                    artFigs = arts
                    android.util.Log.d("StarField3D", "constellations: ${figs.size} figs, ${arts.size} art")
                    postInvalidate()
                }
            } catch (e: Exception) {
                android.util.Log.w("StarField3D", "cons load failed: ${e.message}")
            }
        }
        try {
            val saved = institute.castalia.atlas.player.Settings.alignJson(context)
            if (saved.isNotEmpty()) {
                val j = JSONObject(saved)
                alignMode = j.optString("mode", "sky")
                alignPattern = j.optBoolean("pattern", false)
                j.optJSONArray("seamY")?.let { values ->
                    val parsed = FloatArray(values.length()) { values.optDouble(it, Double.NaN).toFloat() }
                    if (parsed.size >= 2 && parsed.all { it.isFinite() && it in 0.05f..0.95f }) alignmentSeamY = parsed
                }
                j.optJSONArray("seamLine")?.let { values ->
                    val parsed = FloatArray(values.length()) { values.optDouble(it, Double.NaN).toFloat() }
                    if (parsed.size == 4 && parsed.all { it.isFinite() && it in 0f..1f }) alignmentSeamLine = parsed
                }
                j.optJSONArray("seamPath")?.let { values ->
                    val parsed = FloatArray(values.length()) { values.optDouble(it, Double.NaN).toFloat() }
                    if (parsed.size >= 6 && parsed.size % 2 == 0 && parsed.all { it.isFinite() && it in 0f..1f }) alignmentSeamPath = parsed
                }
                val wins = j.optJSONArray("windows")
                if (wins != null) {
                    for (i in 0 until wins.length()) {
                        val o = wins.getJSONObject(i)
                        val q = o.getJSONArray("quad")
                        val fa = FloatArray(8) { q.getDouble(it).toFloat() }
                        alignWindows.add(SkyWindow(fa, o.getString("dir"), o.optString("surface", "front"), o.optDouble("yawOffsetDegrees", 0.0)))
                    }
                }
                android.util.Log.d("StarField3D", "align restored: windows=${alignWindows.size}")
            }
        } catch (e: Exception) {
        }
    }

    private val density = resources.displayMetrics.density
    private val starPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val glowPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val missionTrailPointCounts = IntArray(8)
    private val missionTrailPointBuckets = Array(8) { FloatArray(500 * 4) }
    private val missionTrailBucketPaints = Array(8) { bucket ->
        val ci = when (bucket) {
            0 -> -0.35; 1 -> 0.0; 2 -> 0.30; 3 -> 0.575
            4 -> 0.90; 5 -> 1.375; 6 -> 1.95; else -> 2.5
        }
        Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = starColor(ci)
            // Trail opacity is an illustrative motion cue. Keep the catalog's
            // temperature color and every projected segment while batching all
            // three prior alpha classes into one draw call per color group.
            alpha = 135
            strokeWidth = maxOf(1.5f, density * 1.4f)
            strokeCap = Paint.Cap.ROUND
        }
    }
    private var mwBmp: android.graphics.Bitmap? = null
    private var bandSegs: FloatArray? = null
    private val bandPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
    }
    private val linePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0x3DB9D4FF.toInt()
        style = Paint.Style.STROKE
        strokeWidth = 1.0f * density
    }
    private val artPaint3D = Paint().apply { isFilterBitmap = true }
    private val artBmpCache = HashMap<String, android.graphics.Bitmap>()
    private var consFigs: List<ConsFig> = emptyList()
    private var artFigs: List<ArtFig> = emptyList()
    var showLines = institute.castalia.atlas.player.Settings.constellationLines(context)
        private set
    var showArt = institute.castalia.atlas.player.Settings.constellationArt(context)
        private set

    private class ConsFig(val name: String, val segs: FloatArray)

    private class ArtFig(val image: String, val w: Int, val h: Int, val pts: FloatArray)
    private val labelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0xCCF2B25C.toInt()
        textSize = 13f * density
    }
    private val footerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0xEAF2B25C.toInt()
        textSize = 12f * density
    }
    private val crossPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0xE6F2B25C.toInt()
        style = Paint.Style.STROKE
        strokeWidth = 1.6f * density
    }
    private val bigPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0xFFF2B25C.toInt()
        textSize = 20f * density
        textAlign = Paint.Align.CENTER
    }
    private val navPaintL = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0xFFF2B25C.toInt()
        textSize = 13f * density
    }
    private val navPaintR = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0xFFF2B25C.toInt()
        textSize = 13f * density
        textAlign = Paint.Align.RIGHT
    }
    private val subPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0xAA9AA3C0.toInt()
        textSize = 12f * density
        textAlign = Paint.Align.CENTER
    }
    private val yearPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = 0xFFF2B25C.toInt()
        textSize = 15f * density
        textAlign = Paint.Align.CENTER
    }
    private val dimBuckets = Array(16) { FloatArray(6000 * 2) }
    private val dimCount = IntArray(16)
    private val CLASS_BV = doubleArrayOf(-0.33, 0.0, 0.3, 0.58, 0.81, 1.4, 1.9, 2.6)
    private val dimPaints = Array(16) { Paint().apply {
        strokeWidth = 1.4f * density
        strokeCap = Paint.Cap.ROUND
        color = starColor(CLASS_BV[it / 2])
    } }

    fun start() {
        if (running || !loaded) return
        running = true
        start(0L)
    }

    fun start(journeyEndMs: Long) {
        start(journeyEndMs, 0L, 0L, null)
    }

    fun start(journeyEndMs: Long, midnightMs: Long, outboundStartMs: Long, destConstellation: String?, figStars: List<Pair<Double, Double>>? = null) {
        // A sleep-guide phase tick can arrive while a dashboard mission is
        // being posted to the UI thread. Preserve the mission until the user
        // explicitly clears it instead of silently replacing it with a tour.
        if (missionTarget != null) {
            running = true
            postInvalidateOnAnimation()
            return
        }
        if (!loaded) return
        astrologyEarthView = false
        running = true
        camX = 0.0
        camY = 0.0
        camZ = 0.0
        elapsed = 0.0
        wpIndex = 0
        pauseUntil = 0L
        arrivalName = null
        arrivalConst = null
        homeStage = 0
        yaw180 = false
        orbitSimulation = null
        missionPathCatalogLoading = false
        missionPathIntervalIndex = null
        missionPathViewIntervalIndex = null
        missionPathFrameIndices = IntArray(0)
        missionTarget = null
        missionPathStars = null
        missionPathCatalogLoading = false
        missionTravelProgress = 0.0
        missionElapsedRenderMs = 0.0
        missionPreviousCamera = null
        missionPreviousCameraAtMs = 0L
        missionStartFramePending = false
        planetPos.clear()
        waypoints.clear()
        updateSolarSystemPositions()
        planetPos["Earth"] = Triple(0.0, 0.0, 0.0)
        journeyEnd = journeyEndMs
        midnight = if (midnightMs > 0) midnightMs else 0L
        outboundStart = outboundStartMs
        timeAnchorReal = System.currentTimeMillis()
        timeAnchorJourney = timeAnchorReal
        returnStart = if (midnightMs > 0) midnightMs + STAY_MS else 0L
        requestedDestConstellation = destConstellation
        requestedFigStars = figStars
        destWp = destStarWp(destConstellation, figStars)
        journeyT0 = if (midnight > 0) outboundStart else System.currentTimeMillis()
        android.util.Log.d(
            "StarField3D",
            "dest=${destWp?.name ?: "GENERIC"} dist=${destWp?.let { sqrt(it.x * it.x + it.y * it.y + it.z * it.z) * 3.26156 } ?: 0.0} ly"
        )
        arrivalName = null

        val now = System.currentTimeMillis()
        if (destWp != null && midnight > now) {
            waypoints.add(destWp!!)
        } else {
            val slowTour = journeyEndMs > now + 30 * 60_000L
            waypoints.addAll(planetWps())
            waypoints.addAll(if (slowTour) starRoute.take(18) else starRoute)
        }
        if (destWp != null && midnight > 0) {
            val cd = cappedDest()
            when {
                now < midnight -> {
                    homeStage = 0
                    yaw180 = false
                    val span = (midnight - outboundStart).coerceAtLeast(60_000L)
                    val p = ((now - outboundStart).toDouble() / span).coerceIn(0.0, 1.0)
                    camX = cd.first * p
                    camY = cd.second * p
                    camZ = cd.third * p
                }
                now < returnStart -> {
                    homeStage = 1
                    yaw180 = true
                    camX = cd.first
                    camY = cd.second
                    camZ = cd.third
                    arrivalName = destWp!!.name
                    arrivalConst = destWp!!.constellation
                    pauseUntil = returnStart
                }
                else -> {
                    homeStage = 2
                    yaw180 = true
                    val span = (journeyEnd - returnStart).coerceAtLeast(60_000L)
                    val p = ((now - returnStart).toDouble() / span).coerceIn(0.0, 1.0)
                    camX = cd.first * (1 - p)
                    camY = cd.second * (1 - p)
                    camZ = cd.third * (1 - p)
                }
            }
        } else {
            val hoursToDawn = journeyEndMs > now + 30 * 60_000L
            legMs = if (hoursToDawn) (journeyEndMs - now - 30 * 60_000L) / (waypoints.size + 1).coerceAtLeast(1) else 0L
            legTravelMs = if (hoursToDawn) (legMs * 0.6).toLong().coerceAtLeast(30_000L) else 6_000L
            pauseMs = if (hoursToDawn) (legMs * 0.4).toLong().coerceAtLeast(60_000L) else 4_000L
        }
        lastFrame = System.currentTimeMillis()
        postInvalidateOnAnimation()
    }

    private fun planetWps(): List<Wp> {
        val out = ArrayList<Wp>()
        for (p in planets) {
            planetPos[p.name]?.let {
                out.add(Wp(p.name, p.subtitle, it.first, it.second, it.third))
            }
        }
        for (moon in naturalMoonPositions) {
            out.add(Wp(moon.target.name, "${moon.parent} moon", moon.position.first, moon.position.second, moon.position.third))
        }
        return out
    }

    private fun galactic(x: Double, y: Double, z: Double): Pair<Double, Double> {
        val d = sqrt(x * x + y * y + z * z).coerceAtLeast(1e-9)
        val g1 = -0.0549 * x - 0.8734 * y - 0.4838 * z
        val g2 = 0.4941 * x - 0.4448 * y + 0.7470 * z
        val g3 = -0.8677 * x - 0.1981 * y + 0.4560 * z
        var l = Math.toDegrees(kotlin.math.atan2(g2 / d, g1 / d))
        if (l < 0) l += 360.0
        val b = Math.toDegrees(kotlin.math.asin((g3 / d).coerceIn(-1.0, 1.0)))
        return Pair(l, b)
    }

    private fun destStarWp(constellation: String?, figStars: List<Pair<Double, Double>>?): Wp? {
        if (constellation == null) return null
        val epochYear = stellarEpochYear
        val father = FATHER_STAR[constellation]
        if (father != null) {
            labels.firstOrNull { it.name == father }?.let {
                val position = namedStarPosition(it, epochYear)
                return Wp(it.name, constellation, position.first, position.second, position.third)
            }
        }
        if (figStars != null && figStars.isNotEmpty()) {
            var best: Star3D? = null
            var bestD = Double.MAX_VALUE
            for ((raDeg, decDeg) in figStars) {
                val ra = Math.toRadians(raDeg)
                val dec = Math.toRadians(decDeg)
                val ux = kotlin.math.cos(dec) * kotlin.math.cos(ra)
                val uy = kotlin.math.cos(dec) * kotlin.math.sin(ra)
                val uz = kotlin.math.sin(dec)
                for (s in stars) {
                    val position = starPosition(s, epochYear)
                    val d = sqrt(position.first * position.first + position.second * position.second + position.third * position.third).coerceAtLeast(1e-9)
                    if (d >= bestD || d > 2000.0) continue
                    val dot = (position.first * ux + position.second * uy + position.third * uz) / d
                    if (dot > 0.9995) {
                        best = s
                        bestD = d
                    }
                }
            }
            best?.let {
                val position = starPosition(it, epochYear)
                val named = labels.firstOrNull { l ->
                    val p = namedStarPosition(l, epochYear)
                    val dx = p.first - position.first
                    val dy = p.second - position.second
                    val dz = p.third - position.third
                    sqrt(dx * dx + dy * dy + dz * dz) < 0.5
                }
                return Wp(named?.name ?: constellation, constellation, position.first, position.second, position.third)
            }
        }
        return null
    }

    private fun cappedDest(): Triple<Double, Double, Double> {
        val wp = destWp ?: return Triple(0.0, 0.0, 0.0)
        val d = sqrt(wp.x * wp.x + wp.y * wp.y + wp.z * wp.z)
        val s = if (d <= TRAVEL_CAP_PC) 1.0 else TRAVEL_CAP_PC / d
        return Triple(wp.x * s, wp.y * s, wp.z * s)
    }

    private fun cartOf(raDeg: Double, decDeg: Double, distPc: Double): Triple<Double, Double, Double> {
        val ra = Math.toRadians(raDeg)
        val dec = Math.toRadians(decDeg)
        val d = distPc
        return Triple(d * kotlin.math.cos(dec) * kotlin.math.cos(ra), d * kotlin.math.cos(dec) * kotlin.math.sin(ra), d * kotlin.math.sin(dec))
    }

    /** Mean observed r-band surface brightness within one effective radius.
     * For a half-light radius Re, half the integrated flux is spread over πRe²,
     * which is equivalent to total magnitude over 2πRe². This is an
     * optimistic detectability indicator, not a guarantee for an observer. */
    private fun effectiveSurfaceBrightness(magnitude: Double?, effectiveRadiusArcsec: Double?): Double? {
        if (magnitude == null || effectiveRadiusArcsec == null || effectiveRadiusArcsec <= 0.0) return null
        return magnitude + 2.5 * kotlin.math.log10(2.0 * Math.PI * effectiveRadiusArcsec * effectiveRadiusArcsec)
    }

    /** Approximate mean r-band surface brightness inside a Petrosian radius.
     * RMAG is treated as the integrated aperture magnitude; this is a useful
     * visibility estimate, not a profile fit or a naked-eye guarantee. */
    private fun petrosianMeanSurfaceBrightness(magnitude: Double?, petrosianRadiusArcsec: Double?): Double? {
        if (magnitude == null || petrosianRadiusArcsec == null || petrosianRadiusArcsec <= 0.0) return null
        return magnitude + 2.5 * kotlin.math.log10(Math.PI * petrosianRadiusArcsec * petrosianRadiusArcsec)
    }

    /** Tabulated integral for flat ΛCDM comoving distance, H0=70 km/s/Mpc and Ωm=0.3.
     * The catalog renderer converts tens of thousands of redshifts at once, so
     * integrate once and interpolate instead of repeating a numerical integral
     * for every galaxy. */
    private val comovingDistanceIntegralTable: DoubleArray by lazy(LazyThreadSafetyMode.PUBLICATION) {
        val intervals = 20_000
        val step = 20.0 / intervals
        val table = DoubleArray(intervals + 1)
        fun inverseExpansion(z: Double): Double = 1.0 / sqrt(0.3 * (1.0 + z).pow(3) + 0.7)
        var previous = inverseExpansion(0.0)
        for (index in 1..intervals) {
            val current = inverseExpansion(index * step)
            table[index] = table[index - 1] + (previous + current) * 0.5 * step
            previous = current
        }
        table
    }

    private fun comovingDistancePc(redshift: Double): Double? {
        if (!redshift.isFinite() || redshift <= 0.0 || redshift > 20.0) return null
        val scaledIndex = redshift * 1_000.0
        val lowerIndex = scaledIndex.toInt().coerceIn(0, 20_000)
        val table = comovingDistanceIntegralTable
        val integral = if (lowerIndex == 20_000) table[lowerIndex] else {
            val fraction = scaledIndex - lowerIndex
            table[lowerIndex] + (table[lowerIndex + 1] - table[lowerIndex]) * fraction
        }
        return (299_792.458 / 70.0) * integral * 1_000_000.0
    }

    fun startMissionTarget(
        name: String, raDeg: Double, decDeg: Double, surveyUrl: String? = null,
        surveyLabel: String = "Public survey cutout", apparentMagnitude: Double? = null,
        angularSizeArcsec: Double? = null, angularSizeKind: String? = null, surveyFieldArcsec: Double? = null,
        redshift: Double? = null, redshiftKind: String? = null, redshiftEstimator: String? = null,
        deepFieldQuasars: org.json.JSONArray? = null,
        axisRatio: Double? = null, positionAngleDeg: Double? = null,
        sersicIndex: Double? = null,
        redshiftLower68: Double? = null, redshiftUpper68: Double? = null,
        sourceProject: String? = null, sourceSubjectId: String? = null, sourceImage: String? = null,
        sourceClassification: String? = null, sourceUrl: String? = null,
        surveyFallbackUrl: String? = null
    ): Boolean {
        if (!raDeg.isFinite() || raDeg !in 0.0..360.0 || !decDeg.isFinite() || decDeg !in -90.0..90.0) {
            android.util.Log.w("StarField3D", "Mission target rejected: loaded=$loaded ra=$raDeg dec=$decDeg")
            return false
        }
        val now = System.currentTimeMillis()
        val safeName = name.trim().take(64).ifBlank { "Deep-sky galaxy target" }
        val trustedSurveyUrl = surveyUrl?.takeIf(::isTrustedSurveyUrl)
        val trustedSurveyFallbackUrl = surveyFallbackUrl?.takeIf(::isTrustedSurveyUrl)
        val defaultToPanStarrs = trustedSurveyUrl == null
        val pointing = SkyMath.precessEquatorial(raDeg, decDeg, 2000.0, stellarEpochYear)
        val safeMagnitude = apparentMagnitude?.takeIf { it.isFinite() && it in -10.0..40.0 }
        val safeRedshift = redshift?.takeIf { it.isFinite() && it in 0.000001..20.0 }
        val safeRedshiftLower68 = redshiftLower68?.takeIf { it.isFinite() && it >= 0.0 && it < (safeRedshift ?: 0.0) }
        val safeRedshiftUpper68 = redshiftUpper68?.takeIf { it.isFinite() && it > (safeRedshift ?: 0.0) && it <= 20.0 }
        val estimatedComovingDistancePc = safeRedshift?.let(::comovingDistancePc)
        val estimatedLuminosityDistancePc = if (estimatedComovingDistancePc != null) estimatedComovingDistancePc * (1.0 + safeRedshift!!) else null
        val visibilityDistanceRatio = safeMagnitude?.let { Math.pow(10.0, ((it - 6.5).coerceAtLeast(0.0)) / 5.0) }
        val arrivalStandoffPc = if (estimatedComovingDistancePc != null) {
            if (visibilityDistanceRatio != null) estimatedLuminosityDistancePc!! / visibilityDistanceRatio
            else minOf(1_000_000.0, estimatedLuminosityDistancePc!!)
        } else null
        val angularDiameterDistancePc = if (estimatedComovingDistancePc != null) {
            estimatedComovingDistancePc / (1.0 + safeRedshift!!)
        } else null
        val angularScaleRatio = if (angularDiameterDistancePc != null && arrivalStandoffPc != null) {
            angularDiameterDistancePc / arrivalStandoffPc
        } else visibilityDistanceRatio
        val journeyDistancePc = if (estimatedComovingDistancePc != null && arrivalStandoffPc != null) {
            (estimatedComovingDistancePc - arrivalStandoffPc).coerceAtLeast(0.0)
        } else missionApproachDistancePc
        val target = MissionTarget(
            safeName, raDeg, decDeg, pointing.first, pointing.second, now, 0.0, 0.0, 0.0,
            trustedSurveyUrl,
            trustedSurveyFallbackUrl,
            if (defaultToPanStarrs) "Pan-STARRS DR2 griz color stack" else surveyLabel.trim().take(80).ifBlank { "Public survey cutout" },
            safeMagnitude,
            angularSizeArcsec?.takeIf { it.isFinite() && it in 0.1..3600.0 },
            angularSizeKind?.takeIf { it in setOf("effective", "petrosian") },
            surveyFieldArcsec?.takeIf { it.isFinite() && it in 1.0..3600.0 } ?: if (defaultToPanStarrs) 60.0 else null,
            axisRatio?.takeIf { it.isFinite() && it in 0.0..1.0 },
            positionAngleDeg?.takeIf { it.isFinite() && it in -360.0..360.0 },
            sersicIndex?.takeIf { it.isFinite() && it in 0.3..8.0 },
            safeRedshift, redshiftKind?.takeIf { it == "photometric" || it == "spectroscopic" }, redshiftEstimator?.trim()?.take(80), safeRedshiftLower68, safeRedshiftUpper68,
            estimatedComovingDistancePc, estimatedLuminosityDistancePc, arrivalStandoffPc, angularScaleRatio, journeyDistancePc,
            sourceProject?.trim()?.take(80), sourceSubjectId?.trim()?.take(80), sourceImage?.trim()?.take(160),
            sourceClassification?.trim()?.take(100), sourceUrl?.takeIf { isTrustedZooniverseUrl(it) }
        )
        missionTarget = target
        // If the optional deep Gaia expansion completed before the user
        // launched a mission, keep only the ordinary naked-eye catalog during
        // route preparation. This avoids scanning hundreds of thousands of
        // unrelated stars while the mission-specific index is being selected.
        if (baseStarCount > 0 && stars.size > baseStarCount) {
            stars = ArrayList(stars.subList(0, baseStarCount))
            gaiaExpansionLoaded = false
        }
        missionOverlayContent = null
        // Keep the Earth sky visible and hold the journey clock until the
        // route-specific star set has finished loading and indexing.
        missionPathStars = emptyList()
        missionPathCatalogLoading = true
        missionPathIntervalIndex = null
        missionPathViewIntervalIndex = null
        missionPathFrameIndices = IntArray(0)
        missionDeepFieldQuasars = emptyList()
        missionDeepFieldQuasarReadyAtMs = 0L
        missionDeepFieldGalaxies = emptyList()
        missionDeepFieldGalaxySpatialRoot = null
        missionDeepFieldGalaxyReady = false
        missionDeepFieldGalaxyReadyAtMs = 0L
        missionDeepFieldGalaxyCatalogVersion = 0L
        missionDeepFieldGalaxySourceLabel = ""
        missionDeepFieldHasOnlyTwoMrs = false
        missionDeepFieldHasPhotoZDepth = false
        missionDeepFieldCatalogName = ""
        missionGalaxyCacheTargetStartedAtMs = 0L
        missionGalaxyCacheReadyAtMs = 0L
        missionGalaxyCacheQuasarReadyAtMs = 0L
        missionGalaxyCacheUpdatedAtMs = 0L
        missionGalaxyCacheCamera = null
        requestMissionPathStars(target)
        // The route query callback releases the broad sky catalog once its
        // compact mission-specific replacement is ready.
        requestMissionDeepFieldQuasars(target, deepFieldQuasars)
        requestMissionDeepFieldSpectroscopy(target)
        missionSurveyBitmap?.recycle(); missionSurveyBitmap = null
        missionSurveyLoadedLabel = null
        val surveyRequestToken = ++missionSurveyRequestToken
        loadMissionSurveyImage(target, surveyRequestToken)
        missionTravelProgress = 0.0
        missionElapsedRenderMs = 0.0
        missionPreviousCamera = null
        missionPreviousCameraAtMs = 0L
        missionStartFramePending = true
        running = true
        orbitSimulation = null
        waypoints.clear()
        destWp = null
        requestedDestConstellation = null
        requestedFigStars = null
        homeStage = 0
        pauseUntil = 0L
        arrivalName = null
        arrivalConst = null
        curSpeed = 0.0
        lastFrame = now
        postInvalidateOnAnimation()
        return true
    }

    fun clearMissionTarget() {
        android.util.Log.i("StarField3D", "clearing mission; baseStars=${stars.size} loaded=$loaded restoring=$restoringBaseCatalog")
        pendingMissionStart = null
        missionTarget = null
        missionOverlayContent = null
        missionPathStars = null
        missionPathCatalogLoading = false
        missionPathIntervalIndex = null
        missionPathViewIntervalIndex = null
        missionPathFrameIndices = IntArray(0)
        missionDeepFieldQuasars = emptyList()
        missionDeepFieldQuasarReadyAtMs = 0L
        missionDeepFieldGalaxies = emptyList()
        missionDeepFieldGalaxySpatialRoot = null
        missionDeepFieldGalaxyReady = false
        missionDeepFieldGalaxyReadyAtMs = 0L
        missionDeepFieldGalaxyCatalogVersion = 0L
        missionDeepFieldGalaxySourceLabel = ""
        missionDeepFieldHasOnlyTwoMrs = false
        missionDeepFieldHasPhotoZDepth = false
        missionDeepFieldCatalogName = ""
        missionGalaxyCacheTargetStartedAtMs = 0L
        missionGalaxyCacheReadyAtMs = 0L
        missionGalaxyCacheQuasarReadyAtMs = 0L
        missionGalaxyCacheUpdatedAtMs = 0L
        missionGalaxyCacheCamera = null
        missionSurveyRequestToken++
        missionSurveyBitmap?.recycle(); missionSurveyBitmap = null
        missionSurveyLoadedLabel = null
        missionTravelProgress = 0.0
        camX = 0.0; camY = 0.0; camZ = 0.0
        missionPreviousCamera = null
        missionPreviousCameraAtMs = 0L
        missionStartFramePending = false
        running = false
        curSpeed = 0.0
        arrivalName = null
        arrivalConst = null
        pauseUntil = 0L
        if (stars.size < baseStarCount.coerceAtLeast(1)) {
            // Clearing from a mission view must always restore the base sky;
            // that view may have been invisible during its normal init path.
            // restoreBaseCatalogForAllSky guards concurrent restore attempts.
            restoreBaseCatalogForAllSky()
        } else scheduleGaiaCatalogExpansion(0L)
        postInvalidate()
    }

    /** Preselect naked-eye stars from the local Gaia volume. The index reads
     * only sky cells that contain stars close enough to be visible during the
     * 1,200 pc local leg. Keeping the full angular distribution lets the
     * traveler look around without loading the all-sky catalog into objects. */
    private fun requestMissionPathStars(target: MissionTarget) {
        val epochYear = stellarEpochYear
        val startupCatalog = stars
        if (startupCatalog.isNotEmpty()) {
            kotlin.concurrent.thread(name = "mission-local-star-prefilter", isDaemon = true) {
                val localCandidates = runCatching { selectMissionPathStars(target, startupCatalog, epochYear) }
                    .onFailure { android.util.Log.w("StarField3D", "Local mission star prefilter failed: ${it.message}") }
                    .getOrElse { emptyList() }
                val intervalIndex = runCatching { buildMissionPathIntervalIndex(localCandidates) }.getOrNull()
                val viewIntervalIndex = runCatching { buildMissionPathIntervalIndex(localCandidates, viewOnly = true) }.getOrNull()
                android.os.Handler(android.os.Looper.getMainLooper()).post {
                    if (missionTarget?.startedAtMs == target.startedAtMs && missionPathCatalogLoading) {
                        missionPathStars = localCandidates
                        missionPathIntervalIndex = intervalIndex
                        missionPathViewIntervalIndex = viewIntervalIndex
                        missionPathFrameIndices = IntArray(localCandidates.size)
                        android.util.Log.i("StarField3D", "local sky prefilter selected ${localCandidates.size} route stars while the spatial index loads")
                        postInvalidateOnAnimation()
                    }
                }
            }
        }
        kotlin.concurrent.thread(name = "mission-path-stars", isDaemon = true) {
            val candidates = runCatching { queryMissionRouteIndex(target, epochYear) }
                .onFailure { android.util.Log.e("StarField3D", "Route index query failed; mission star field unavailable", it) }
                .getOrElse { emptyList() }
            val intervalIndex = runCatching { buildMissionPathIntervalIndex(candidates) }
                .onFailure { android.util.Log.e("StarField3D", "Route visibility index build failed", it) }
                .getOrNull()
            val viewIntervalIndex = runCatching { buildMissionPathIntervalIndex(candidates, viewOnly = true) }
                .onFailure { android.util.Log.e("StarField3D", "Route screen-visibility index build failed", it) }
                .getOrNull()
            android.util.Log.d("StarField3D", "mission route index selected ${candidates.size} stars")
            android.os.Handler(android.os.Looper.getMainLooper()).post {
                if (missionTarget?.startedAtMs == target.startedAtMs) {
                    if (candidates.isNotEmpty()) missionPathStars = candidates
                    missionPathIntervalIndex = intervalIndex
                    missionPathViewIntervalIndex = viewIntervalIndex
                    missionPathFrameIndices = IntArray(candidates.size)
                    android.util.Log.i("StarField3D", "built route visibility intervals for ${candidates.size} stars; forward-view index covers ${candidates.count { it.viewEndPc >= it.viewStartPc }}")
                    if (candidates.isNotEmpty()) {
                        releaseAllSkyCatalogForMission()
                    } else {
                        android.util.Log.w("StarField3D", "route query returned no stars; keeping the local sky catalog active")
                    }
                    missionPathCatalogLoading = false
                    postInvalidateOnAnimation()
                }
            }
        }
    }

    private fun buildMissionPathIntervalIndex(stars: List<MissionPathStar>, viewOnly: Boolean = false): MissionPathIntervalNode? {
        if (stars.isEmpty()) return null
        fun build(intervals: List<MissionPathInterval>): MissionPathIntervalNode? {
            if (intervals.isEmpty()) return null
            val midpoints = intervals.map { (it.startPc + it.endPc) * 0.5 }.sorted()
            val center = midpoints[midpoints.size / 2]
            val left = ArrayList<MissionPathInterval>()
            val right = ArrayList<MissionPathInterval>()
            val crossing = ArrayList<MissionPathInterval>()
            intervals.forEach { interval ->
                when {
                    interval.endPc < center -> left.add(interval)
                    interval.startPc > center -> right.add(interval)
                    else -> crossing.add(interval)
                }
            }
            return MissionPathIntervalNode(center,
                crossing.sortedBy { it.startPc }.toTypedArray(),
                crossing.sortedByDescending { it.endPc }.toTypedArray(),
                build(left), build(right))
        }
        val intervals = stars.mapIndexedNotNull { index, star ->
            val start = if (viewOnly) star.viewStartPc else star.routeCoordinatePc - star.visibilityRadiusPc
            val end = if (viewOnly) star.viewEndPc else star.routeCoordinatePc + star.visibilityRadiusPc
            if (start.isFinite() && end.isFinite() && end >= start) MissionPathInterval(start, end, index) else null
        }
        return build(intervals)
    }

    private fun collectMissionPathIntervals(
        node: MissionPathIntervalNode?, cameraAlongPc: Double, output: IntArray, offset: Int = 0
    ): Int {
        if (node == null) return offset
        var count = offset
        if (cameraAlongPc < node.centerPc) {
            for (interval in node.byStart) {
                if (interval.startPc > cameraAlongPc) break
                output[count++] = interval.starIndex
            }
            count = collectMissionPathIntervals(node.left, cameraAlongPc, output, count)
        } else if (cameraAlongPc > node.centerPc) {
            for (interval in node.byEnd) {
                if (interval.endPc < cameraAlongPc) break
                output[count++] = interval.starIndex
            }
            count = collectMissionPathIntervals(node.right, cameraAlongPc, output, count)
        } else {
            for (interval in node.byStart) output[count++] = interval.starIndex
        }
        return count
    }

    private data class MissionViewCone(
        val ax: Double, val ay: Double, val az: Double,
        val vx: Double, val vy: Double, val vz: Double,
        val lengthSquared: Double, val ux: Double, val uy: Double, val uz: Double,
        val tangent: Double, val horizontalTangent: Double, val verticalTangent: Double
    )

    private fun missionViewCone(target: MissionTarget): MissionViewCone {
        val end = cartOf(target.pointingRaDeg, target.pointingDecDeg, missionStarFieldDistancePc)
        val ax = target.startX; val ay = target.startY; val az = target.startZ
        val vx = end.first - ax; val vy = end.second - ay; val vz = end.third - az
        val lengthSquared = vx * vx + vy * vy + vz * vz
        val length = sqrt(lengthSquared).coerceAtLeast(1e-9)
        // Mission control can arrive while MainActivity is still switching
        // surfaces, before this View has nonzero measured bounds. Use the
        // actual display size as the fallback; width=0 would turn the cone
        // into an almost all-sky query and defeat the spatial index.
        val viewWidth = width.takeIf { it > 0 } ?: resources.displayMetrics.widthPixels
        val viewHeight = height.takeIf { it > 0 } ?: resources.displayMetrics.heightPixels
        val focal = minOf(viewWidth, viewHeight).coerceAtLeast(1) * 0.9
        // Match the star renderer's actual screen-frustum test. The query cone
        // is the circumscribed cone around that rectangle; cellHalfDiagonal in
        // queryMissionRouteIndex already pads sky-cell selection, so inflating
        // this tangent again only decompresses unrelated catalog regions.
        val horizontalTangent = (viewWidth / 2.0 + 20.0) / focal
        val verticalTangent = (viewHeight / 2.0 + 20.0) / focal
        val screenCornerTangent = kotlin.math.hypot(horizontalTangent, verticalTangent)
        return MissionViewCone(ax, ay, az, vx, vy, vz, lengthSquared,
            vx / length, vy / length, vz / length, screenCornerTangent,
            horizontalTangent, verticalTangent)
    }

    private fun selectMissionPathStars(target: MissionTarget, catalog: List<Star3D>, epochYear: Double): List<MissionPathStar> {
        val cone = missionViewCone(target)
        return catalog.mapNotNull { star ->
            missionPathCandidate(star, starPosition(star, epochYear), cone)
        }
    }

    private fun missionPathCandidate(
        star: Star3D,
        point: Triple<Double, Double, Double>,
        cone: MissionViewCone
    ): MissionPathStar? {
        val wx = point.first - cone.ax; val wy = point.second - cone.ay; val wz = point.third - cone.az
        val forward = wx * cone.ux + wy * cone.uy + wz * cone.uz
        if (forward <= 0.0) return null
        val perpendicularSquared = (wx * wx + wy * wy + wz * wz - forward * forward).coerceAtLeast(0.0)
        if (perpendicularSquared > forward * forward * cone.tangent * cone.tangent) return null
        val rawT = if (cone.lengthSquared > 1e-12)
            (wx * cone.vx + wy * cone.vy + wz * cone.vz) / cone.lengthSquared else 0.0
        val t = rawT.coerceIn(0.0, 1.0)
        val dx = wx - cone.vx * t; val dy = wy - cone.vy * t; val dz = wz - cone.vz * t
        val routeDistanceSquared = dx * dx + dy * dy + dz * dz
        val routeLengthPc = sqrt(cone.lengthSquared)
        if (routeDistanceSquared > star.r70Sq) return null

        // Keep broad route visibility for user look-around, but also precompute
        // the interval in which a source can enter the forward display frustum.
        val rawRouteCoordinate = rawT * routeLengthPc
        val perpendicularX = wx - cone.ux * rawRouteCoordinate
        val perpendicularY = wy - cone.uy * rawRouteCoordinate
        val perpendicularZ = wz - cone.uz * rawRouteCoordinate
        val routePerpendicularSquared = perpendicularX * perpendicularX + perpendicularY * perpendicularY + perpendicularZ * perpendicularZ
        val alongRadius = sqrt((star.r70Sq - routePerpendicularSquared).coerceAtLeast(0.0))
        val rightLength = kotlin.math.hypot(cone.ux, cone.uy).coerceAtLeast(1e-9)
        val rightX = cone.uy / rightLength; val rightY = -cone.ux / rightLength
        val upX = -cone.ux * cone.uz / rightLength
        val upY = -cone.uy * cone.uz / rightLength
        val upZ = rightLength
        val horizontalOffset = abs(perpendicularX * rightX + perpendicularY * rightY)
        val verticalOffset = abs(perpendicularX * upX + perpendicularY * upY + perpendicularZ * upZ)
        val viewStart = maxOf(0.0, rawRouteCoordinate - alongRadius)
        val viewEnd = minOf(routeLengthPc, rawRouteCoordinate + alongRadius,
            rawRouteCoordinate - horizontalOffset / cone.horizontalTangent,
            rawRouteCoordinate - verticalOffset / cone.verticalTangent + 0.1)
        return MissionPathStar(star, point.first, point.second, point.third,
            t * routeLengthPc, sqrt(star.r70Sq - routeDistanceSquared), viewStart, viewEnd)
    }

    private fun queryMissionRouteIndex(target: MissionTarget, epochYear: Double): List<MissionPathStar> {
        val asset = context.assets.openFd("sky/stars3d-route-index.bin")
        asset.use { descriptor ->
            java.io.FileInputStream(descriptor.fileDescriptor).channel.use { channel ->
                val header = java.nio.ByteBuffer.allocate(36).order(java.nio.ByteOrder.LITTLE_ENDIAN)
                channel.position(descriptor.startOffset)
                readMissionIndexBuffer(channel, header)
                val magic = ByteArray(8)
                header.get(magic)
                val raBins = header.int
                val decBins = header.int
                val tileRaCells = header.int
                val tileDecCells = header.int
                val recordBytes = header.int
                val rowCount = header.int
                val tileCount = header.int
                val tileRaBins = (raBins + tileRaCells - 1) / tileRaCells
                val tileDecBins = (decBins + tileDecCells - 1) / tileDecCells
                require(String(magic, Charsets.US_ASCII) == "ASRIX04\u0000" && raBins > 0 && decBins > 0 &&
                    tileRaCells > 0 && tileDecCells > 0 && tileCount == tileRaBins * tileDecBins &&
                    recordBytes == 36 && rowCount > 0) {
                    "Invalid route index header"
                }
                val cellCount = raBins * decBins
                val directory = java.nio.ByteBuffer.allocate(cellCount * 12).order(java.nio.ByteOrder.LITTLE_ENDIAN)
                readMissionIndexBuffer(channel, directory)
                val tileIds = IntArray(cellCount)
                val offsets = IntArray(cellCount)
                val counts = IntArray(cellCount)
                repeat(cellCount) { cell ->
                    tileIds[cell] = directory.int
                    offsets[cell] = directory.int
                    counts[cell] = directory.int
                }
                val tileDirectory = java.nio.ByteBuffer.allocate(tileCount * 12).order(java.nio.ByteOrder.LITTLE_ENDIAN)
                readMissionIndexBuffer(channel, tileDirectory)
                val tileOffsets = IntArray(tileCount)
                val tileCompressedSizes = IntArray(tileCount)
                val tileRawSizes = IntArray(tileCount)
                repeat(tileCount) { tile ->
                    tileOffsets[tile] = tileDirectory.int
                    tileCompressedSizes[tile] = tileDirectory.int
                    tileRawSizes[tile] = tileDirectory.int
                }
                val cone = missionViewCone(target)
                val coneHalfAngle = kotlin.math.atan(cone.tangent)
                val cellHalfDiagonal = kotlin.math.hypot(Math.PI / raBins, Math.PI / decBins)
                val minCellDot = kotlin.math.cos((coneHalfAngle + cellHalfDiagonal).coerceAtMost(Math.PI))
                val recordsStart = descriptor.startOffset + 36L + cellCount * 12L + tileCount * 12L
                val selected = ArrayList<MissionPathStar>(8_000)
                var queriedRows = 0
                var compressedBytesRead = 0
                val cellsByTile = HashMap<Int, MutableList<Int>>()
                fun inspectRows(rows: java.nio.ByteBuffer) {
                    while (rows.remaining() >= 36) {
                        val x = rows.float.toDouble()
                        val y = rows.float.toDouble()
                        val z = rows.float.toDouble()
                        val absMag = rows.float.toDouble()
                        val ci = rows.float.toDouble()
                        val pmRa = rows.float.toDouble()
                        val pmDec = rows.float.toDouble()
                        val radialVelocity = rows.float.toDouble()
                        val referenceEpoch = rows.float.toDouble()
                        // Cheap exact route-distance prefilter before creating
                        // Star3D objects or computing proper-motion positions.
                        // The precomputed radius is the same m=7 visibility
                        // limit later used by missionPathCandidate.
                        val wx = x - cone.ax; val wy = y - cone.ay; val wz = z - cone.az
                        val forward = wx * cone.ux + wy * cone.uy + wz * cone.uz
                        if (forward <= 0.0) continue
                        val perpendicularSquared = (wx * wx + wy * wy + wz * wz - forward * forward).coerceAtLeast(0.0)
                        if (perpendicularSquared > forward * forward * cone.tangent * cone.tangent) continue
                        val t = if (cone.lengthSquared > 1e-12)
                            ((wx * cone.vx + wy * cone.vy + wz * cone.vz) / cone.lengthSquared).coerceIn(0.0, 1.0) else 0.0
                        val dx = wx - cone.vx * t; val dy = wy - cone.vy * t; val dz = wz - cone.vz * t
                        val routeDistanceSquared = dx * dx + dy * dy + dz * dz
                        if (routeDistanceSquared > rVisSq(absMag, 7.0)) continue
                        val distance = sqrt(x * x + y * y + z * z)
                        val star = Star3D(x, y, z,
                            absMag + 5.0 * (Math.log10(distance.coerceAtLeast(1e-9)) - 1.0),
                            ci, absMag, rVisSq(absMag, 7.0), rVisSq(absMag, 6.5),
                            pmRa, pmDec, distance, radialVelocity, referenceEpoch)
                        val position = starPosition(star, epochYear)
                        missionPathCandidate(star, position, cone)?.let(selected::add)
                    }
                }
                for (decBin in 0 until decBins) {
                    val dec = Math.toRadians(-90.0 + (decBin + 0.5) * 180.0 / decBins)
                    val cosDec = kotlin.math.cos(dec)
                    for (raBin in 0 until raBins) {
                        val ra = Math.toRadians((raBin + 0.5) * 360.0 / raBins)
                        val dot = cosDec * kotlin.math.cos(ra) * cone.ux +
                            cosDec * kotlin.math.sin(ra) * cone.uy + kotlin.math.sin(dec) * cone.uz
                        if (dot < minCellDot) continue
                        val cell = decBin * raBins + raBin
                        val count = counts[cell]
                        if (count == 0) continue
                        queriedRows += count
                        cellsByTile.getOrPut(tileIds[cell]) { ArrayList() }.add(cell)
                    }
                }
                cellsByTile.toSortedMap().forEach { (tile, tileCells) ->
                    val compressedSize = tileCompressedSizes[tile]
                    require(compressedSize > 0) { "Missing compressed route tile $tile" }
                    val compressed = java.nio.ByteBuffer.allocate(compressedSize)
                    channel.position(recordsStart + tileOffsets[tile].toLong())
                    readMissionIndexBuffer(channel, compressed)
                    compressedBytesRead += compressedSize
                    val input = java.io.ByteArrayInputStream(compressed.array(), 0, compressed.limit())
                    val tileBytes = java.util.zip.InflaterInputStream(input).use { it.readBytes() }
                    require(tileBytes.size == tileRawSizes[tile]) { "Invalid decompressed route tile $tile" }
                    val tileBuffer = java.nio.ByteBuffer.wrap(tileBytes).order(java.nio.ByteOrder.LITTLE_ENDIAN)
                    tileCells.forEach { cell ->
                        val start = offsets[cell] * recordBytes
                        val end = start + counts[cell] * recordBytes
                        require(start >= 0 && end <= tileBuffer.limit()) { "Invalid route tile directory entry for cell $cell" }
                        val rows = tileBuffer.asReadOnlyBuffer().order(java.nio.ByteOrder.LITTLE_ENDIAN)
                        rows.position(start)
                        rows.limit(end)
                        inspectRows(rows)
                    }
                }
                android.util.Log.i("StarField3D", "mission index read $queriedRows/$rowCount rows from ${cellsByTile.size} compressed regions (${compressedBytesRead / 1024} KiB), selected ${selected.size} stars")
                return selected
            }
        }
    }

    private fun readMissionIndexBuffer(channel: java.nio.channels.FileChannel, buffer: java.nio.ByteBuffer) {
        while (buffer.hasRemaining()) {
            val read = channel.read(buffer)
            if (read < 0) throw java.io.EOFException("Unexpected end of route index")
        }
        buffer.flip()
    }

    /** Query a bounded target cone from the public all-sky Quaia catalog, then
     * convert its redshifts into comoving positions off the render thread. */
    private fun requestMissionDeepFieldQuasars(target: MissionTarget, rows: org.json.JSONArray?) {
        if (target.redshift == null && (rows == null || rows.length() == 0)) return
        val epochYear = stellarEpochYear
        kotlin.concurrent.thread(name = "mission-deep-field", isDaemon = true) {
            fun convert(source: org.json.JSONArray?, withErrors: Boolean): List<DeepFieldQuasar> {
                val converted = ArrayList<DeepFieldQuasar>(source?.length() ?: 0)
                if (source != null) for (index in 0 until source.length()) {
                    val row = source.optJSONArray(index) ?: continue
                    val ra = row.optDouble(0, Double.NaN)
                    val dec = row.optDouble(1, Double.NaN)
                    val redshift = row.optDouble(2, Double.NaN)
                    val error = if (withErrors) row.optDouble(3, Double.NaN) else 0.0
                    if (!ra.isFinite() || !dec.isFinite() || !redshift.isFinite()) continue
                    val distancePc = comovingDistancePc(redshift) ?: continue
                    val pointing = SkyMath.precessEquatorial(ra, dec, 2000.0, epochYear)
                    val point = cartOf(pointing.first, pointing.second, distancePc)
                    converted.add(DeepFieldQuasar(point.first, point.second, point.third, redshift, error.takeIf { it.isFinite() && it >= 0.0 } ?: 0.0))
                }
                return converted
            }
            val quaiaRows = runCatching {
                val query = "SELECT TOP 2200 ra,dec,redshift_quaia,redshift_quaia_err FROM quaia WHERE CONTAINS(POINT('ICRS',ra,dec),CIRCLE('ICRS',${target.raDeg},${target.decDeg},55))=1 AND redshift_quaia>0.005 AND phot_g_mean_mag<20"
                val encoded = java.net.URLEncoder.encode(query, "UTF-8")
                val connection = java.net.URL("https://irsa.ipac.caltech.edu/TAP/sync?QUERY=$encoded&FORMAT=csv").openConnection().apply {
                    connectTimeout = 5_000
                    readTimeout = 18_000
                }
                connection.getInputStream().bufferedReader().useLines { lines ->
                    org.json.JSONArray().apply {
                        lines.drop(1).forEach { line ->
                            val columns = line.split(',')
                            if (columns.size >= 4) {
                                val qRa = columns[0].toDoubleOrNull()
                                val qDec = columns[1].toDoubleOrNull()
                                val qRedshift = columns[2].toDoubleOrNull()
                                val qError = columns[3].toDoubleOrNull()
                                if (qRa != null && qDec != null && qRedshift != null && qError != null && qError <= 0.5) {
                                    put(org.json.JSONArray().put(qRa).put(qDec).put(qRedshift).put(qError))
                                }
                            }
                        }
                    }
                }
            }.getOrNull()
            val markers = if (quaiaRows != null && quaiaRows.length() > 0) convert(quaiaRows, true) else convert(rows, false)
            val catalogName = if (quaiaRows != null && quaiaRows.length() > 0) "QUAIA ALL-SKY QUASAR SAMPLE" else "SDSS DR16Q QUASAR SAMPLE"
            android.util.Log.i("AstrariumMission", "Loaded ${markers.size} $catalogName comoving background markers")
            android.os.Handler(android.os.Looper.getMainLooper()).post {
                if (missionTarget?.startedAtMs == target.startedAtMs) {
                    missionDeepFieldQuasars = markers
                    missionDeepFieldCatalogName = catalogName
                    missionDeepFieldQuasarReadyAtMs = System.currentTimeMillis()
                    postInvalidateOnAnimation()
                }
            }
        }
    }

    /** Load nearby measured redshifts first, then add a bounded DESI photo-z
     * cone for the longer intergalactic leg. The independent catalogs keep
     * their own provenance and photo-z intervals remain visible as depth
     * uncertainty instead of being presented as exact positions. */
    private fun requestMissionDeepFieldSpectroscopy(target: MissionTarget) {
        val maxRedshift = ((target.redshift ?: 0.03) + 0.15).coerceIn(0.02, 6.0)
        requestMissionDeepFieldLegacyPhotoZ(target, maxRedshift)
        kotlin.concurrent.thread(name = "mission-2mrs-galaxies", isDaemon = true) {
            val rows = runCatching {
                twoMrsCatalogRows ?: context.assets.open("sky/2mrs-galaxies.bin").use { it.readBytes() }.let { bytes ->
                    val buffer = java.nio.ByteBuffer.wrap(bytes).order(java.nio.ByteOrder.LITTLE_ENDIAN)
                    val magic = ByteArray(8)
                    buffer.get(magic)
                    val rowCount = buffer.int
                    require(String(magic, Charsets.US_ASCII) == "AS2MRS01" && rowCount > 0 && buffer.remaining() == rowCount * 24) {
                        "Invalid packed 2MRS catalog"
                    }
                    ArrayList<TwoMrsCatalogRow>(rowCount).apply {
                        repeat(rowCount) {
                            val ra = buffer.float.toDouble()
                            val dec = buffer.float.toDouble()
                            val cz = buffer.float.toDouble()
                            val czError = buffer.float.toDouble()
                            val ksMagnitude = buffer.float.toDouble()
                            val logRadiusArcsec = buffer.float.toDouble()
                            if (ra.isFinite() && dec.isFinite() && cz.isFinite() && cz > 0.0) {
                                add(TwoMrsCatalogRow(ra, dec, cz, czError.takeIf { it.isFinite() && it >= 0.0 } ?: 0.0,
                                    ksMagnitude, logRadiusArcsec))
                            }
                        }
                    }.also { twoMrsCatalogRows = it }
                }
            }.getOrElse { error ->
                android.util.Log.e("AstrariumMission", "2MRS catalog could not be loaded: ${error.message}")
                emptyList()
            }
            val targetRa = Math.toRadians(target.raDeg)
            val targetDec = Math.toRadians(target.decDeg)
            val minimumAngularDot = kotlin.math.cos(Math.toRadians(65.0))
            val galaxyMarkers = rows.mapNotNull { row ->
                val ra = Math.toRadians(row.raDeg)
                val dec = Math.toRadians(row.decDeg)
                val angularDot = kotlin.math.sin(targetDec) * kotlin.math.sin(dec) +
                    kotlin.math.cos(targetDec) * kotlin.math.cos(dec) * kotlin.math.cos(ra - targetRa)
                if (angularDot < minimumAngularDot) return@mapNotNull null
                val redshift = row.czKmS / 299_792.458
                if (redshift <= 0.005 || redshift >= maxRedshift) return@mapNotNull null
                val pointing = SkyMath.precessEquatorial(row.raDeg, row.decDeg, 2000.0, stellarEpochYear)
                val point = cartOf(pointing.first, pointing.second, comovingDistancePc(redshift) ?: return@mapNotNull null)
                val redshiftError = row.czErrorKmS / 299_792.458
                DeepFieldGalaxy(point.first, point.second, point.third, redshift, redshift, redshift,
                    redshiftError, row.ksMagnitude,
                    if (row.logRadiusArcsec.isFinite()) 10.0.pow(row.logRadiusArcsec) else Double.NaN,
                    row.raDeg, row.decDeg,
                    "2MRS all-sky spectroscopy")
            }
            android.util.Log.i("AstrariumMission", "Loaded ${galaxyMarkers.size} 2MRS all-sky spectroscopic galaxy positions")
            if (missionTarget?.startedAtMs == target.startedAtMs) publishMissionDeepFieldGalaxies(target, galaxyMarkers)
        }
    }

    private fun requestMissionDeepFieldLegacyPhotoZ(target: MissionTarget, maxRedshift: Double) {
        kotlin.concurrent.thread(name = "mission-desy-photoz-galaxies", isDaemon = true) {
            val photoZGalaxies = runCatching {
                queryMissionLegacyPhotoZCone(target, maxRedshift)
            }.onFailure { error ->
                android.util.Log.w("AstrariumMission", "DESI Legacy Survey photo-z cone unavailable: ${error.message}", error)
            }.getOrElse { emptyList() }
            if (photoZGalaxies.isNotEmpty() && missionTarget?.startedAtMs == target.startedAtMs) {
                android.util.Log.i("AstrariumMission", "Loaded ${photoZGalaxies.size} DESI Legacy Survey DR10 photo-z galaxy positions")
                publishMissionDeepFieldGalaxies(target, photoZGalaxies)
            }
        }
    }

    private fun queryMissionLegacyPhotoZCone(target: MissionTarget, maxRedshift: Double): List<DeepFieldGalaxy> {
        // A single TAP request over the full field is prone to timing out in
        // Data Lab's query planner. Four overlapping cones cover the full disk
        // while keeping each spatial query bounded. The overlap is removed
        // below after filtering back to the target-centered field.
        val tileRadiusDeg = missionDeepFieldConeRadiusDeg * 0.76
        val centerOffsetDeg = missionDeepFieldConeRadiusDeg * 0.48
        val raOffsetDeg = centerOffsetDeg / kotlin.math.cos(Math.toRadians(target.decDeg)).coerceAtLeast(0.1)
        val tileCenters = listOf(
            target.raDeg + raOffsetDeg to target.decDeg,
            target.raDeg - raOffsetDeg to target.decDeg,
            target.raDeg to (target.decDeg + centerOffsetDeg).coerceAtMost(89.9),
            target.raDeg to (target.decDeg - centerOffsetDeg).coerceAtLeast(-89.9)
        ).map { (ra, dec) -> (ra + 360.0) % 360.0 to dec }
        val executor = java.util.concurrent.Executors.newFixedThreadPool(tileCenters.size)
        val futures = tileCenters.map { (ra, dec) ->
            java.util.concurrent.CompletableFuture.supplyAsync({
                queryMissionLegacyPhotoZTile(ra, dec, tileRadiusDeg, maxRedshift)
            }, executor)
        }
        val candidates = mutableListOf<DeepFieldGalaxy>()
        try {
            futures.forEachIndexed { index, future ->
                runCatching { candidates.addAll(future.get(42, java.util.concurrent.TimeUnit.SECONDS)) }
                    .onFailure { error ->
                        future.cancel(true)
                        android.util.Log.w("AstrariumMission", "Legacy photo-z tile ${index + 1} unavailable: ${error.message}")
                    }
            }
        } finally {
            executor.shutdownNow()
        }
        val targetRa = Math.toRadians(target.raDeg)
        val targetDec = Math.toRadians(target.decDeg)
        val minimumDot = kotlin.math.cos(Math.toRadians(missionDeepFieldConeRadiusDeg))
        val unique = LinkedHashMap<Pair<Long, Long>, DeepFieldGalaxy>()
        candidates.forEach { galaxy ->
            val ra = Math.toRadians(galaxy.raDeg)
            val dec = Math.toRadians(galaxy.decDeg)
            val dot = kotlin.math.sin(targetDec) * kotlin.math.sin(dec) +
                kotlin.math.cos(targetDec) * kotlin.math.cos(dec) * kotlin.math.cos(ra - targetRa)
            if (dot >= minimumDot) {
                val key = Math.round(galaxy.raDeg * 1_000_000.0) to Math.round(galaxy.decDeg * 1_000_000.0)
                unique.putIfAbsent(key, galaxy)
            }
        }
        return unique.values.toList()
    }

    private fun queryMissionLegacyPhotoZTile(
        centerRaDeg: Double,
        centerDecDeg: Double,
        radiusDeg: Double,
        maxRedshift: Double
    ): List<DeepFieldGalaxy> {
        // A stable ls_id residue samples across Legacy Survey bricks. TOP by
        // itself returns a spatially lopsided patch; the residue distributes
        // the bounded sample across each tile.
        val query = "SELECT TOP 12000 t.ra,t.dec,COALESCE(p.z_phot_median_i,p.z_phot_median) AS zmedian," +
            "COALESCE(p.z_phot_l68_i,p.z_phot_l68) AS zl68,COALESCE(p.z_phot_u68_i,p.z_phot_u68) AS zu68," +
            "COALESCE(p.z_phot_std_i,p.z_phot_std) AS zstd,t.mag_r,t.shape_r " +
            "FROM ls_dr10.tractor AS t JOIN ls_dr10.photo_z AS p ON t.ls_id=p.ls_id " +
            "WHERE t.brick_primary=1 AND t.type!='PSF' AND t.mag_r<24 " +
            "AND COALESCE(p.z_phot_median_i,p.z_phot_median)>0.005 " +
            "AND COALESCE(p.z_phot_median_i,p.z_phot_median)<$maxRedshift AND mod(t.ls_id,17)=3 " +
            "AND 't'=q3c_radial_query(t.ra,t.dec,$centerRaDeg,$centerDecDeg,$radiusDeg)"
        val endpoint = java.net.URL("https://datalab.noirlab.edu/tap/sync?REQUEST=doQuery&LANG=ADQL&FORMAT=csv&QUERY=" +
            java.net.URLEncoder.encode(query, "UTF-8"))
        val connection = (endpoint.openConnection() as java.net.HttpURLConnection).apply {
            connectTimeout = 8_000
            readTimeout = 35_000
            setRequestProperty("Accept", "text/csv")
            setRequestProperty("User-Agent", "Astrarium/0.1 public-catalog-context")
        }
        try {
            val status = connection.responseCode
            val csv = (if (status in 200..299) connection.inputStream else connection.errorStream)
                ?.bufferedReader()?.use { it.readText() }.orEmpty()
            require(status in 200..299) { "NOIRLab Data Lab returned HTTP $status" }
            val lines = csv.lineSequence().map(String::trim).filter(String::isNotEmpty).toList()
            require(lines.isNotEmpty() && !lines.first().startsWith("<")) { "NOIRLab Data Lab returned an invalid photo-z response" }
            val columns = lines.first().split(',').mapIndexed { index, name -> name.trim().lowercase() to index }.toMap()
            fun value(fields: List<String>, key: String): Double? = columns[key]
                ?.let { fields.getOrNull(it)?.trim()?.toDoubleOrNull() }
                ?.takeIf(Double::isFinite)
            return lines.drop(1).mapNotNull { line ->
                val fields = line.split(',')
                val ra = value(fields, "ra") ?: return@mapNotNull null
                val dec = value(fields, "dec") ?: return@mapNotNull null
                val redshift = value(fields, "zmedian")?.takeIf { it in 0.005..maxRedshift } ?: return@mapNotNull null
                val lower = value(fields, "zl68")?.takeIf { it in 0.0..redshift } ?: redshift
                val upper = value(fields, "zu68")?.takeIf { it >= redshift && it <= 20.0 } ?: redshift
                val distance = comovingDistancePc(redshift) ?: return@mapNotNull null
                val pointing = SkyMath.precessEquatorial(ra, dec, 2000.0, stellarEpochYear)
                val point = cartOf(pointing.first, pointing.second, distance)
                val photoZError = value(fields, "zstd")
                    ?: ((upper - lower) / 2.0).takeIf { it.isFinite() }
                    ?: 0.0
                DeepFieldGalaxy(point.first, point.second, point.third, redshift, lower, upper,
                    photoZError, value(fields, "mag_r") ?: Double.NaN,
                    value(fields, "shape_r") ?: Double.NaN,
                    ra, dec,
                    "DESI Legacy Survey DR10 photo-z")
            }
        } finally {
            connection.disconnect()
        }
    }

    private fun publishMissionDeepFieldGalaxies(target: MissionTarget, additions: List<DeepFieldGalaxy>) {
        android.os.Handler(android.os.Looper.getMainLooper()).post {
            if (missionTarget?.startedAtMs == target.startedAtMs) {
                val previous = missionDeepFieldGalaxies
                val combined = ArrayList<DeepFieldGalaxy>(previous.size + additions.size).apply {
                    addAll(previous)
                    addAll(additions)
                }
                val catalogs = combined.asSequence().map { it.catalog }.distinct().toList()
                missionDeepFieldGalaxies = combined
                missionDeepFieldGalaxySpatialRoot = null
                missionDeepFieldGalaxySourceLabel = catalogs.joinToString(" + ").uppercase()
                missionDeepFieldHasOnlyTwoMrs = catalogs.size == 1 && catalogs[0] == "2MRS all-sky spectroscopy"
                missionDeepFieldHasPhotoZDepth = combined.any { it.redshiftUpper > it.redshiftLower }
                val twoMrsCount = combined.count { it.catalog == "2MRS all-sky spectroscopy" }
                missionTwoMrsPointCapacity = twoMrsCount
                missionTwoMrsPointCounts = IntArray(missionTwoMrsPointPaints.size)
                missionTwoMrsPointBuckets = Array(missionTwoMrsPointPaints.size) { FloatArray(twoMrsCount * 2) }
                missionGalaxyCandidateIndices = IntArray(combined.size)
                missionDeepFieldGalaxyReady = false
                val catalogVersion = ++missionDeepFieldGalaxyCatalogVersion
                kotlin.concurrent.thread(name = "mission-galaxy-spatial-index", isDaemon = true) {
                    val spatialRoot = buildMissionGalaxySpatialIndex(combined)
                    android.os.Handler(android.os.Looper.getMainLooper()).post {
                        if (missionTarget?.startedAtMs == target.startedAtMs &&
                            missionDeepFieldGalaxyCatalogVersion == catalogVersion &&
                            missionDeepFieldGalaxies === combined) {
                            missionDeepFieldGalaxySpatialRoot = spatialRoot
                            missionDeepFieldGalaxyReady = true
                            missionDeepFieldGalaxyReadyAtMs = System.currentTimeMillis()
                            postInvalidateOnAnimation()
                        }
                    }
                }
                postInvalidateOnAnimation()
            }
        }
    }

    /** Build an octree off the UI thread so each frame projects only catalog
     * cells that intersect the camera frustum. */
    private fun buildMissionGalaxySpatialIndex(galaxies: List<DeepFieldGalaxy>): GalaxySpatialNode? {
        if (galaxies.isEmpty()) return null
        fun build(indices: IntArray, depth: Int): GalaxySpatialNode {
            var minX = Double.POSITIVE_INFINITY; var minY = Double.POSITIVE_INFINITY; var minZ = Double.POSITIVE_INFINITY
            var maxX = Double.NEGATIVE_INFINITY; var maxY = Double.NEGATIVE_INFINITY; var maxZ = Double.NEGATIVE_INFINITY
            for (index in indices) {
                val galaxy = galaxies[index]
                minX = minOf(minX, galaxy.x); minY = minOf(minY, galaxy.y); minZ = minOf(minZ, galaxy.z)
                maxX = maxOf(maxX, galaxy.x); maxY = maxOf(maxY, galaxy.y); maxZ = maxOf(maxZ, galaxy.z)
            }
            val centerX = (minX + maxX) / 2.0
            val centerY = (minY + maxY) / 2.0
            val centerZ = (minZ + maxZ) / 2.0
            val halfX = maxX - centerX
            val halfY = maxY - centerY
            val halfZ = maxZ - centerZ
            // Smaller leaves keep the conservative AABB frustum test from
            // pulling large groups of off-screen galaxies into the projection
            // loop. The index is built once off the render thread.
            if (indices.size <= 16 || depth >= 18) {
                return GalaxySpatialNode(centerX, centerY, centerZ, halfX, halfY, halfZ, indices, null)
            }
            val bins = Array(8) { ArrayList<Int>() }
            for (index in indices) {
                val galaxy = galaxies[index]
                val octant = (if (galaxy.x >= centerX) 1 else 0) or
                    (if (galaxy.y >= centerY) 2 else 0) or
                    (if (galaxy.z >= centerZ) 4 else 0)
                bins[octant].add(index)
            }
            if (bins.count { it.isNotEmpty() } <= 1) {
                return GalaxySpatialNode(centerX, centerY, centerZ, halfX, halfY, halfZ, indices, null)
            }
            val children = arrayOfNulls<GalaxySpatialNode>(8)
            for (octant in bins.indices) {
                if (bins[octant].isNotEmpty()) children[octant] = build(bins[octant].toIntArray(), depth + 1)
            }
            return GalaxySpatialNode(centerX, centerY, centerZ, halfX, halfY, halfZ, null, children)
        }
        return build(galaxies.indices.toList().toIntArray(), 0)
    }

    private fun collectMissionGalaxyCandidates(
        node: GalaxySpatialNode, camX: Double, camY: Double, camZ: Double,
        fX: Double, fY: Double, fZ: Double, rX: Double, rY: Double, rZ: Double,
        uX: Double, uY: Double, uZ: Double, focal: Float, width: Int, height: Int, count: Int,
        output: IntArray = missionGalaxyCandidateIndices
    ): Int {
        val vx = node.centerX - camX; val vy = node.centerY - camY; val vz = node.centerZ - camZ
        val depth = vx * fX + vy * fY + vz * fZ
        val right = vx * rX + vy * rY + vz * rZ
        val up = vx * uX + vy * uY + vz * uZ
        val depthSupport = abs(fX) * node.halfX + abs(fY) * node.halfY + abs(fZ) * node.halfZ
        val rightSupport = abs(rX) * node.halfX + abs(rY) * node.halfY + abs(rZ) * node.halfZ
        val upSupport = abs(uX) * node.halfX + abs(uY) * node.halfY + abs(uZ) * node.halfZ
        if (depth + depthSupport < 0.05) return count
        // Test the full axis-aligned node against the four perspective-frustum
        // planes. Its projected support is much tighter than a sphere around
        // deep-field nodes, while remaining conservative for every child row.
        val halfWidthSlope = (width * 0.5 + 4.0) / focal
        val halfHeightSlope = (height * 0.5 + 4.0) / focal
        val horizontalSupport = rightSupport + depthSupport * halfWidthSlope
        val verticalSupport = upSupport + depthSupport * halfHeightSlope
        if (right - depth * halfWidthSlope > horizontalSupport || -right - depth * halfWidthSlope > horizontalSupport) return count
        if (up - depth * halfHeightSlope > verticalSupport || -up - depth * halfHeightSlope > verticalSupport) return count
        val indices = node.indices
        if (indices != null) {
            val remaining = output.size - count
            val copyCount = minOf(indices.size, remaining)
            if (copyCount > 0) indices.copyInto(output, count, 0, copyCount)
            return count + copyCount
        }
        var nextCount = count
        node.children?.forEach { child ->
            if (child != null) nextCount = collectMissionGalaxyCandidates(child, camX, camY, camZ,
                fX, fY, fZ, rX, rY, rZ, uX, uY, uZ, focal, width, height, nextCount, output)
        }
        return nextCount
    }

    /** Newly arrived network/catalog points ease into view so asynchronous
     * catalog completion does not look like galaxies or quasars materializing
     * instantaneously during the flight. */
    private fun missionCatalogReveal(readyAtMs: Long): Float {
        if (readyAtMs <= 0L) return 0f
        val progress = ((System.currentTimeMillis() - readyAtMs) / 3_500f).coerceIn(0f, 1f)
        return progress * progress * (3f - 2f * progress)
    }

    private fun isTrustedSurveyUrl(value: String): Boolean = runCatching {
        val url = java.net.URL(value)
        url.protocol == "https" && (url.host.lowercase() in setOf("ps1images.stsci.edu", "gsss.stsci.edu", "www.legacysurvey.org") ||
            (url.host.equals("irsa.ipac.caltech.edu", ignoreCase = true) && url.path.contains("/workspace/") && url.path.contains("/results/cosmosweb/")))
    }.getOrDefault(false)

    private fun isTrustedZooniverseUrl(value: String): Boolean = runCatching {
        val url = java.net.URL(value)
        url.protocol == "https" && (url.host.equals("zooniverse.org", true) || url.host.endsWith(".zooniverse.org", true))
    }.getOrDefault(false)

    private fun loadMissionSurveyImage(target: MissionTarget, requestToken: Long) {
        kotlin.concurrent.thread(name = "mission-survey-image", isDaemon = true) {
            fun decode(imageUrl: String): Bitmap? = runCatching {
                val connection = java.net.URL(imageUrl).openConnection().apply {
                    connectTimeout = 8_000
                    readTimeout = 15_000
                    useCaches = true
                    setRequestProperty("User-Agent", "Astrarium/0.1 public-survey-cutout")
                }
                connection.getInputStream().use { stream -> BitmapFactory.decodeStream(stream) }
            }.getOrNull()
            val primaryUrl = target.surveyUrl ?: runCatching {
                queryPanStarrsColorCutout(target.raDeg, target.decDeg)
            }.onFailure {
                android.util.Log.w("AstrariumMission", "Survey image lookup failed for ${target.name}", it)
            }.getOrNull()
            val primary = primaryUrl?.let(::decode)
            val (decoded, loadedLabel) = if (primary != null) primary to target.surveyLabel else {
                val fallback = target.surveyFallbackUrl?.let(::decode)
                fallback to if (fallback != null) "STScI Digitized Sky Survey fallback" else null
            }
            if (decoded == null) android.util.Log.w("AstrariumMission", "Target survey cutout unavailable for ${target.name}")
            else android.util.Log.i("AstrariumMission", "Loaded ${loadedLabel ?: target.surveyLabel} target cutout ${decoded.width}x${decoded.height}")
            android.os.Handler(android.os.Looper.getMainLooper()).post {
                if (requestToken == missionSurveyRequestToken && missionTarget?.startedAtMs == target.startedAtMs) {
                    missionSurveyBitmap?.recycle()
                    missionSurveyBitmap = decoded
                    missionSurveyLoadedLabel = loadedLabel
                    postInvalidate()
                } else decoded?.recycle()
            }
        }
    }

    /** Resolve the local PS1 stack filenames, then request a registered color
     * JPEG cutout centered on the Zooniverse target coordinates. */
    private fun queryPanStarrsColorCutout(raDeg: Double, decDeg: Double): String? {
        val lookupUrl = "https://ps1images.stsci.edu/cgi-bin/ps1filenames.py" +
            "?ra=${java.net.URLEncoder.encode(raDeg.toString(), "UTF-8")}" +
            "&dec=${java.net.URLEncoder.encode(decDeg.toString(), "UTF-8")}&filters=griz"
        val lookupConnection = java.net.URL(lookupUrl).openConnection().apply {
            connectTimeout = 8_000
            readTimeout = 15_000
            setRequestProperty("User-Agent", "Astrarium/0.1 public-survey-cutout")
        }
        val lines = lookupConnection.getInputStream().bufferedReader().use { it.readLines() }
        if (lines.size < 2) return null
        val headers = lines.first().trim().split(Regex("\\s+"))
        val filterIndex = headers.indexOf("filter")
        val filenameIndex = headers.indexOf("filename")
        if (filterIndex < 0 || filenameIndex < 0) return null
        val filenames = lines.drop(1).associate { line ->
            val fields = line.trim().split(Regex("\\s+"))
            (fields.getOrNull(filterIndex) ?: "") to (fields.getOrNull(filenameIndex) ?: "")
        }
        val red = filenames["i"]?.takeIf(String::isNotBlank) ?: return null
        val green = filenames["r"]?.takeIf(String::isNotBlank) ?: return null
        val blue = filenames["g"]?.takeIf(String::isNotBlank) ?: return null
        fun encode(value: String) = java.net.URLEncoder.encode(value, "UTF-8")
        return "https://ps1images.stsci.edu/cgi-bin/fitscut.cgi" +
            "?ra=${encode(raDeg.toString())}&dec=${encode(decDeg.toString())}" +
            "&size=240&output_size=512&format=jpg" +
            "&red=${encode(red)}&green=${encode(green)}&blue=${encode(blue)}"
    }

    val hasMissionTarget: Boolean
        get() = missionTarget != null

    fun stop() {
        running = false
    }

    val isRunning: Boolean
        get() = running

    override fun onDraw(canvas: Canvas) {
        if (!loaded && missionTarget == null) {
            canvas.drawColor(Color.BLACK)
            val title = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.rgb(69, 239, 226)
                textSize = 22f * density
                typeface = android.graphics.Typeface.create("sans-serif-medium", android.graphics.Typeface.BOLD)
            }
            val detail = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = Color.WHITE
                alpha = 210
                textSize = 13f * density
            }
            canvas.drawText("PREPARING ASTRARIUM SKY", 28f * density, height * 0.46f, title)
            canvas.drawText("Loading the all-sky catalog…", 28f * density, height * 0.46f + 28f * density, detail)
            postInvalidateDelayed(500L)
            return
        }
        val now = System.currentTimeMillis()
        if (missionTarget != null && missionStartFramePending) {
            // Start the travel clock on the first frame actually rendered by
            // the mission surface. A hidden/setup interval must not become a
            // single oversized camera step when that surface appears.
            lastFrame = now
            missionStartFramePending = false
        }
        val dt = ((now - lastFrame).coerceAtLeast(16)) / 1000.0
        lastFrame = now
        if (now - solarEphemerisAt > 1_000L) updateSolarSystemPositions()
        if (orbitSimulation != null) {
            updateOrbitSimulation(dt)
        } else if (running && missionTarget != null && missionPathCatalogLoading) {
            // Hold at Earth while the route query prepares the mission sky.
            // The local catalog stays visible, and no journey time is lost.
            val target = missionTarget!!
            camX = target.startX; camY = target.startY; camZ = target.startZ
            val direction = cartOf(target.pointingRaDeg, target.pointingDecDeg, 1.0)
            lookTX = direction.first; lookTY = direction.second; lookTZ = direction.third
            curSpeed = 0.0
            missionTravelProgress = 0.0
        } else if (running && missionTarget != null) {
            val target = missionTarget!!
            // Gaia stars and any available quasar landmarks are enough to begin
            // the journey. Do not freeze the camera while the optional DESI
            // deep-field galaxy request is slow or unavailable; late results
            // can still populate the background during flight or at arrival.
            missionElapsedRenderMs = (missionElapsedRenderMs + dt * 1000.0)
                .coerceAtMost(missionFlythroughDurationMs.toDouble())
            val linear = (missionElapsedRenderMs / missionFlythroughDurationMs).coerceIn(0.0, 1.0)
            val eased = linear * linear * (3.0 - 2.0 * linear)
            val distanceModelAvailable = target.comovingDistancePc != null
            val localLegDistance = minOf(missionFlythroughDistancePc, target.journeyDistancePc)
            val cameraDistance = if (distanceModelAvailable && target.journeyDistancePc > localLegDistance + 1.0) {
                // Spend the opening leg moving through the Gaia neighborhood;
                // use the rest of the mission for the much longer deep-space
                // transit implied by the target's redshift.
                val localLegEnd = missionLocalLegEnd
                if (linear < localLegEnd) {
                    val p = (linear / localLegEnd).coerceIn(0.0, 1.0)
                    localLegDistance * p * p * (3.0 - 2.0 * p)
                } else {
                    val p = ((linear - localLegEnd) / (1.0 - localLegEnd)).coerceIn(0.0, 1.0)
                    localLegDistance + (target.journeyDistancePc - localLegDistance) * p * p * (3.0 - 2.0 * p)
                }
            } else target.journeyDistancePc * eased
            val visualDistance = if (distanceModelAvailable && target.journeyDistancePc > missionVisualFlightDistancePc) {
                if (linear < missionLocalLegEnd) {
                    missionVisualFlightDistancePc * (linear / missionLocalLegEnd).coerceIn(0.0, 1.0).let { it * it * (3.0 - 2.0 * it) }
                } else {
                    val p = ((linear - missionLocalLegEnd) / (1.0 - missionLocalLegEnd)).coerceIn(0.0, 1.0)
                    val start = missionVisualFlightDistancePc
                    val end = target.journeyDistancePc.coerceAtLeast(start + 1.0)
                    Math.exp(kotlin.math.ln(start) * (1.0 - p) + kotlin.math.ln(end) * p)
                }
            } else {
                cameraDistance
            }
            val camera = cartOf(target.pointingRaDeg, target.pointingDecDeg, visualDistance)
            camX = camera.first; camY = camera.second; camZ = camera.third
            val lookDistance = (target.comovingDistancePc ?: 1.0e9) + 1.0e6
            val look = cartOf(target.pointingRaDeg, target.pointingDecDeg, lookDistance)
            lookTX = look.first - camX; lookTY = look.second - camY; lookTZ = look.third - camZ
            val totalDistance = target.journeyDistancePc
            curSpeed = if (linear < 1.0) totalDistance / (missionFlythroughDurationMs / 1000.0) * 6.0 * linear * (1.0 - linear) else 0.0
            missionTravelProgress = linear
            if (linear >= 1.0) {
                arrivalName = target.name
                arrivalConst = "Deep sky"
                pauseUntil = Long.MAX_VALUE
            }
            elapsed += dt
        } else if (running) {
            elapsed += dt
            val anchored = destWp != null && midnight > 0L
            val machineNow = if (anchored) {
                timeAnchorJourney + ((now - timeAnchorReal).toFloat() * timeScale).toLong()
            } else now
            val anchored2 = anchored
            if (debugAtDest && destWp != null) {
                val wp = destWp!!
                camX = wp.x; camY = wp.y; camZ = wp.z
                curSpeed = 0.0
                if (!manualLook()) { lookTX = -wp.x; lookTY = -wp.y; lookTZ = -wp.z }
                arrivalName = wp.name; arrivalConst = wp.constellation
                pauseUntil = Long.MAX_VALUE
            } else if (anchored2 && homeStage == 0) {
                // outbound: gentle drift toward the lesson star, capped so the sky stays recognizable
                val cd = cappedDest()
                if (!manualLook()) { lookTX = destWp!!.x; lookTY = destWp!!.y; lookTZ = destWp!!.z }
                val span = (midnight - outboundStart).coerceAtLeast(60_000L)
                val p = ((machineNow - outboundStart).toDouble() / span).coerceIn(0.0, 1.0)
                camX = cd.first * p
                camY = cd.second * p
                camZ = cd.third * p
                curSpeed = sqrt(cd.first * cd.first + cd.second * cd.second + cd.third * cd.third) / (span / 1000.0)
                if (machineNow >= midnight - 2_000L) {
                    camX = cd.first
                    camY = cd.second
                    camZ = cd.third
                    arrivalName = destWp!!.name
                    arrivalConst = destWp!!.constellation
                    homeStage = 1
                    yaw180 = true
                    pauseUntil = returnStart
                }
            } else if (anchored2 && homeStage == 1) {
                val cd = cappedDest()
                if (!manualLook()) { lookTX = -destWp!!.x; lookTY = -destWp!!.y; lookTZ = -destWp!!.z }
                camX = cd.first
                camY = cd.second
                camZ = cd.third
                curSpeed = 0.0
                if (machineNow >= returnStart) {
                    homeStage = 2
                    yaw180 = true
                }
            } else if (anchored2 && homeStage == 2) {
                // return: linear so 3am is just past halfway, easing only at the very end for the Earth approach
                // Earth drifts in the galactic frame while we travel, so we aim at where it will be
                val cd = cappedDest()
                val e = earthPos(machineNow)
                lookTX = e.first - camX; lookTY = e.second - camY; lookTZ = e.third - camZ
                val span = (journeyEnd - returnStart).coerceAtLeast(60_000L)
                val p = ((machineNow - returnStart).toDouble() / span).coerceIn(0.0, 1.0)
                val s: Double = if (p <= 0.85) 1.0 - p else 0.15 * Math.pow((1.0 - p) / 0.15, 2.0)
                val q = 1.0 - s
                camX = cd.first + (e.first - cd.first) * q
                camY = cd.second + (e.second - cd.second) * q
                camZ = cd.third + (e.third - cd.third) * q
                val d0 = sqrt(cd.first * cd.first + cd.second * cd.second + cd.third * cd.third)
                curSpeed = d0 / (span / 1000.0) * (if (p <= 0.85) 1.0 else 2.0 * (1.0 - p) / 0.15)
                if (s <= 0.004) {
                    curSpeed = 0.0
                    arrivalName = "Earth"
                    arrivalConst = "Home"
                    pauseUntil = journeyEnd
                }
            } else if (now < pauseUntil) {
                // gentle drift while parked, except at home where we hold still
                if (arrivalName == "Earth") {
                    curSpeed = 0.0
                } else {
                    curSpeed = 0.0008
                    camZ += curSpeed * dt
                }
            } else if (wpIndex < waypoints.size) {
                val wp = waypoints[wpIndex]
                if (!manualLook()) { lookTX = wp.x; lookTY = wp.y; lookTZ = wp.z }
                val dx = wp.x - camX
                val dy = wp.y - camY
                val dz = wp.z - camZ
                val dist = sqrt(dx * dx + dy * dy + dz * dz)
                val arriveDist = if (wp.name == "Earth") 0.05 else 0.2
                if (dist < arriveDist) {
                    arrivalName = wp.name
                    arrivalConst = wp.constellation
                    if (wp.name == "Earth") {
                        pauseUntil = if (journeyEnd > now) journeyEnd else now + 16_000L
                        wpIndex++
                    } else {
                        pauseUntil = now + pauseMs
                        wpIndex++
                    }
                } else {
                    val remaining = (if (now < pauseUntil) 0 else legTravelMs).coerceAtLeast(5_000L)
                    curSpeed = (dist / (remaining / 1000.0)).coerceIn(0.002, 60.0)
                    camX += dx / dist * curSpeed * dt
                    camY += dy / dist * curSpeed * dt
                    camZ += dz / dist * curSpeed * dt
                }
            } else if (homeStage == 0) {
                homeStage = 1
                yaw180 = true
                pauseUntil = if (journeyEnd > now) journeyEnd - 20 * 60_000L else now + 12_000L
            } else {
                curSpeed = 0.002
                camZ += curSpeed * dt
            }
        }

        canvas.drawColor(Color.TRANSPARENT)

        val cx = width / 2f
        val cy = height / 2f
        // Keep the mission camera at the human-eye field of view. The galaxy's
        // apparent angular size is already scaled from its catalog distance to
        // the calculated naked-eye standoff; zooming the camera here would
        // apply a second, unphysical magnification and make the arrival a
        // telescope view instead of the requested naked-eye vantage.
        skyZoom += (skyZoomTarget - skyZoom) * (dt / 1.25).coerceIn(0.0, 1.0).toFloat()
        val focal = minOf(width, height) * 0.9f * skyZoom

        // camera basis: smoothly turn forward toward the look target
        applyLookOffset()
        var tl = sqrt(lookTX * lookTX + lookTY * lookTY + lookTZ * lookTZ)
        if (tl < 1e-6) { lookTX = fX; lookTY = fY; lookTZ = fZ; tl = 1.0 }
        val turnSeconds = when {
            missionTarget != null -> 2.0
            manualLook() -> 1.25
            else -> 8.0
        }
        val k = (dt / turnSeconds).coerceIn(0.0, 1.0)
        var fx2 = fX + (lookTX / tl - fX) * k
        var fy2 = fY + (lookTY / tl - fY) * k
        var fz2 = fZ + (lookTZ / tl - fZ) * k
        var fl = sqrt(fx2 * fx2 + fy2 * fy2 + fz2 * fz2)
        if (fl < 1e-6) { fx2 = 0.0; fy2 = 0.0; fz2 = 1.0; fl = 1.0 }
        fX = fx2 / fl; fY = fy2 / fl; fZ = fz2 / fl
        // right = f x worldUp(0,0,1); if parallel use (1,0,0)
        var crx = fY * 1.0 - fZ * 0.0
        var cry = fZ * 0.0 - fX * 1.0
        var crz = fX * 0.0 - fY * 0.0
        var crl = sqrt(crx * crx + cry * cry + crz * crz)
        if (crl < 1e-6) { crx = 1.0; cry = 0.0; crz = 0.0; crl = 1.0 }
        rX = crx / crl; rY = cry / crl; rZ = crz / crl
        // up = r x f
        uX = rY * fZ - rZ * fY
        uY = rZ * fX - rX * fZ
        uZ = rX * fY - rY * fX
        // gentle roll around forward
        val roll = Math.toRadians(sin(elapsed * 0.04) * 2.5)
        val cosR = kotlin.math.cos(roll)
        val sinR = sin(roll)
        val rX2 = rX * cosR + uX * sinR
        val rY2 = rY * cosR + uY * sinR
        val rZ2 = rZ * cosR + uZ * sinR
        val uX2 = uX * cosR - rX * sinR
        val uY2 = uY * cosR - rY * sinR
        val uZ2 = uZ * cosR - rZ * sinR
        rX = rX2; rY = rY2; rZ = rZ2
        uX = uX2; uY = uY2; uZ = uZ2

        if (missionTarget == null && alignMode == "window" && alignWindows.isNotEmpty()) {
            for (w in alignWindows) drawWindow(canvas, w)
        } else {
            drawUniverse(canvas, cx, cy, focal, fX, fY, fZ, rX, rY, rZ, uX, uY, uZ, 7.0)
        }
        if (missionTarget != null && (missionPreviousCamera == null || now - missionPreviousCameraAtMs >= 500L)) {
            missionPreviousCamera = Triple(camX, camY, camZ)
            missionPreviousCameraAtMs = now
        }
        orbitSimulation?.let { drawOrbitSystem(canvas, cx, cy, focal, fX, fY, fZ, rX, rY, rZ, uX, uY, uZ, it) }

        if (alignPattern && missionTarget == null) {
            // Scale the calibration pattern over the full available display.
            // This uses HY320's native 16:9 width instead of clustering the
            // references around a portrait-style safe area.
            val patternInset = minOf(width, height) * .035f
            val patternLeft = patternInset
            val patternTop = patternInset
            val patternRight = width - patternInset
            val patternBottom = height - patternInset
            val patternWidth = patternRight - patternLeft
            val patternHeight = patternBottom - patternTop
            drawAlignmentPlaneTints(
                canvas,
                patternLeft,
                patternTop,
                patternRight,
                patternBottom,
                alignmentSeamPath,
                alignmentSeamLine
            )
            val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE; style = Paint.Style.STROKE; strokeWidth = 6f }
            canvas.drawRect(patternLeft, patternTop, patternRight, patternBottom, p)
            p.strokeWidth = 2f
            for (i in 1..7) {
                canvas.drawLine(patternLeft + patternWidth * i / 8f, patternTop, patternLeft + patternWidth * i / 8f, patternBottom, p)
                canvas.drawLine(patternLeft, patternTop + patternHeight * i / 8f, patternRight, patternTop + patternHeight * i / 8f, p)
            }
            p.strokeWidth = 5f
            p.color = Color.rgb(255, 204, 102)
            val seam = alignmentSeamY
            val seamLine = alignmentSeamLine
            val seamPath = alignmentSeamPath
            if (seamPath != null && seamPath.size >= 6 && seamPath.size % 2 == 0) {
                val path = android.graphics.Path()
                for (index in seamPath.indices step 2) {
                    val x = seamPath[index] * width
                    val y = seamPath[index + 1] * height
                    if (index == 0) path.moveTo(x, y) else path.lineTo(x, y)
                }
                canvas.drawPath(path, p)
            } else if (seamLine != null && seamLine.size == 4) {
                canvas.drawLine(seamLine[0] * width, seamLine[1] * height, seamLine[2] * width, seamLine[3] * height, p)
            } else if (seam != null && seam.size >= 2) {
                val path = android.graphics.Path()
                seam.forEachIndexed { index, y ->
                    val x = width * (index + 1f) / (seam.size + 1f)
                    val py = height * y
                    if (index == 0) path.moveTo(x, py) else path.lineTo(x, py)
                }
                canvas.drawPath(path, p)
            }
            p.strokeWidth = 2f
            p.color = Color.WHITE
            // Keep the existing interior grid, then append the extra border
            // rows. Four corners and one QR position precede these 100 tags.
            val gridIds = (alignmentTagBase + 5 until alignmentTagBase + 105).iterator()
            // These IDs are decoded from a phone several metres away and at
            // steep angles across the wall/ceiling fold. The previous 5.5%
            // tags collapsed to only a few camera pixels in that geometry.
            val gridCenters = buildList<Triple<Float, Float, Float>> {
                // Original 8×7 interior grid, leaving the center QR clear.
                val interiorColumns = List(8) { .20f + it * (.60f / 7f) }
                val interiorRows = List(7) { .20f + it * (.60f / 6f) }
                for (row in interiorRows.indices) for (column in interiorColumns.indices) {
                    val x = interiorColumns[column]; val y = interiorRows[row]
                    val overlapsQr = kotlin.math.abs(x - .5f) < .065f && kotlin.math.abs(y - .5f) < .11f
                    if (!overlapsQr) add(Triple(x, y, .08f))
                }
                // Added full-width top and bottom rows.
                for (column in 0 until 13) {
                    val x = .08f + column * (.84f / 12f)
                    add(Triple(x, .12f, .062f))
                    add(Triple(x, .88f, .062f))
                }
                // Two six-tag columns on each side.
                for (row in 0 until 6) {
                    val y = .30f + row * (.40f / 5f)
                    add(Triple(.08f, y, .062f)); add(Triple(.12f, y, .062f))
                    add(Triple(.88f, y, .062f)); add(Triple(.92f, y, .062f))
                }
            }
            val markerPaint = Paint().apply { isFilterBitmap = false }
            for ((gridX, gridY, sizeFactor) in gridCenters) {
                val id = gridIds.next()
                val gridTagSize = minOf(width, height) * sizeFactor
                val bounds = RectF(
                    patternLeft + patternWidth * gridX - gridTagSize / 2f,
                    patternTop + patternHeight * gridY - gridTagSize / 2f,
                    patternLeft + patternWidth * gridX + gridTagSize / 2f,
                    patternTop + patternHeight * gridY + gridTagSize / 2f
                )
                p.style = Paint.Style.FILL
                p.color = Color.WHITE
                canvas.drawRect(RectF(bounds.left - 3f, bounds.top - 3f, bounds.right + 3f, bounds.bottom + 3f), p)
                alignmentTags.getOrNull(id - alignmentTagBase)?.let { canvas.drawBitmap(it, null, bounds, markerPaint) }
            }
            val tags = alignmentTags
            if (tags.any { it != null }) {
                // Corner tags sit in the reserved outer margin, away from
                // the first/last grid lanes. This prevents the large frame
                // references from covering small AprilTags in projection.
                val size = minOf(width, height) * .17f
                val inset = patternInset
                val corners = listOf(
                    RectF(patternLeft, patternTop, patternLeft + size, patternTop + size),
                    RectF(patternRight - size, patternTop, patternRight, patternTop + size),
                    RectF(patternRight - size, patternBottom - size, patternRight, patternBottom),
                    RectF(patternLeft, patternBottom - size, patternLeft + size, patternBottom)
                )
                val markerPaint = Paint().apply { isFilterBitmap = false }
                corners.forEachIndexed { index, bounds ->
                    p.style = Paint.Style.FILL
                    p.color = Color.WHITE
                    canvas.drawRect(RectF(bounds.left - 8f, bounds.top - 8f, bounds.right + 8f, bounds.bottom + 8f), p)
                    tags.getOrNull(index)?.let { canvas.drawBitmap(it, null, bounds, markerPaint) }
                }
            }
            alignmentQrBitmap?.let { qr ->
                val qrSize = minOf(width, height) * .22f
                val qrBounds = RectF(cx - qrSize / 2f, cy - qrSize / 2f, cx + qrSize / 2f, cy + qrSize / 2f)
                p.style = Paint.Style.FILL
                p.color = Color.WHITE
                canvas.drawRect(RectF(qrBounds.left - 6f, qrBounds.top - 6f, qrBounds.right + 6f, qrBounds.bottom + 6f), p)
                canvas.drawBitmap(qr, null, qrBounds, Paint().apply { isFilterBitmap = false })
            }
        }

        if (running && missionTarget == null) drawCrosshair(canvas, cx, cy, focal)
        val missionOverlayStartedNs = if (missionTarget != null) System.nanoTime() else 0L
        drawMissionTargetOverlay(canvas, cx, cy, focal)
        if (missionOverlayStartedNs != 0L) {
            missionOverlayRenderMs = (System.nanoTime() - missionOverlayStartedNs) / 1_000_000.0
        }

        // Mission flight is rendered from the bundled Gaia/catalog set. Avoid
        // synchronous neighborhood lookups while the camera moves: scanning
        // 27 remote tiles on the UI thread can stall lower-powered projectors.
        if (running && missionTarget == null && now - lastTileFetch > 2000) {
            lastTileFetch = now
            if (starStore == null) {
                try {
                    starStore = StarStore(context, institute.castalia.atlas.player.Settings.atlasStarUrl(context))
                    android.util.Log.d("StarField3D", "star store created for ${institute.castalia.atlas.player.Settings.atlasStarUrl(context)}")
                } catch (e: Exception) {
                    android.util.Log.w("StarField3D", "star store: ${e.message}")
                }
            }
            fetchNeighborhood(now)
        }
        if (remoteStars.isNotEmpty()) drawRemoteStars(canvas, cx, cy, focal, fX, fY, fZ, rX, rY, rZ, uX, uY, uZ)

        if (running) postInvalidateDelayed(33)
    }

    fun setConsLines(on: Boolean) {
        showLines = on
        postInvalidate()
    }

    fun setConsArt(on: Boolean) {
        showArt = on
        postInvalidate()
    }

    /** Telescope-style angular magnification while keeping the Earth-based observer fixed. */
    fun setSkyZoom(factor: Float) {
        skyZoomTarget = factor.coerceIn(1f, 16f)
        postInvalidateOnAnimation()
    }

    fun resetSkyZoom() = setSkyZoom(1f)

    fun prepareAstrologyEarthView() {
        if (astrologyEarthView) return
        astrologyEarthView = true
        running = false
        orbitSimulation = null
        missionTarget = null
        missionPathStars = null
        camX = 0.0; camY = 0.0; camZ = 0.0
        lookTX = 0.0; lookTY = 0.0; lookTZ = 1.0
        manualLookUntil = 0L
        skyZoom = 1f; skyZoomTarget = 1f
        planetPos.clear()
        updateSolarSystemPositions()
        planetPos["Earth"] = Triple(0.0, 0.0, 0.0)
        postInvalidateOnAnimation()
    }

    fun lookAtPlanet(name: String): Boolean {
        val position = planetPos.entries.firstOrNull { it.key.equals(name, ignoreCase = true) }?.value ?: return false
        return lookAtPos(position.first, position.second, position.third)
    }

    fun lookAtStar(name: String): Boolean {
        val l = labels.firstOrNull { it.name.equals(name, ignoreCase = true) } ?: return false
        val position = namedStarPosition(l)
        return lookAtPos(position.first, position.second, position.third)
    }

    fun lookAtCons(name: String): Boolean {
        val fig = consFigs.firstOrNull { it.name.equals(name, ignoreCase = true) } ?: return false
        var sx = 0.0; var sy = 0.0; var sz = 0.0
        var i = 0
        var n = 0
        while (i + 3 <= fig.segs.size) { sx += fig.segs[i]; sy += fig.segs[i + 1]; sz += fig.segs[i + 2]; i += 3; n++ }
        if (n == 0) return false
        return lookAtPos(sx / n, sy / n, sz / n)
    }

    fun clearLook() {
        manualLookUntil = 0L
        lookYaw = 0.0
        lookPitch = 0.0
    }

    /** Manual look-around offsets (degrees), composed onto the journey gaze. */
    fun setLookOffset(yawDeg: Double, pitchDeg: Double) {
        lookYaw = yawDeg.coerceIn(-180.0, 180.0)
        lookPitch = pitchDeg.coerceIn(-85.0, 85.0)
        manualLookUntil = System.currentTimeMillis() + 120_000L
    }

    private fun applyLookOffset() {
        if (!manualLook() || (lookYaw == 0.0 && lookPitch == 0.0)) return
        var lx = lookTX; var ly = lookTY; var lz = lookTZ
        val l = sqrt(lx * lx + ly * ly + lz * lz)
        if (l < 1e-9) return
        lx /= l; ly /= l; lz /= l
        if (lookYaw != 0.0) {
            val a = Math.toRadians(lookYaw)
            val c = kotlin.math.cos(a); val s = sin(a)
            val nx = lx * c - ly * s
            val ny = lx * s + ly * c
            lx = nx; ly = ny
        }
        if (lookPitch != 0.0) {
            val a = Math.toRadians(lookPitch)
            val c = kotlin.math.cos(a); val s = sin(a)
            val rx = rX; val ry = rY; val rz = rZ
            val dot = lx * rx + ly * ry + lz * rz
            val cx = ry * lz - rz * ly
            val cy = rz * lx - rx * lz
            val cz = rx * ly - ry * lx
            lx = lx * c + cx * s + rx * dot * (1 - c)
            ly = ly * c + cy * s + ry * dot * (1 - c)
            lz = lz * c + cz * s + rz * dot * (1 - c)
        }
        lookTX = lx; lookTY = ly; lookTZ = lz
    }

    private fun lookAtPos(x: Double, y: Double, z: Double): Boolean {
        val dx = x - camX
        val dy = y - camY
        val dz = z - camZ
        val d = sqrt(dx * dx + dy * dy + dz * dz)
        if (d < 1e-9) return false
        lookTX = dx; lookTY = dy; lookTZ = dz
        manualLookUntil = System.currentTimeMillis() + 120_000L
        return true
    }

    fun lookAtRaDec(raHours: Double, decDegrees: Double): Boolean {
        if (!raHours.isFinite() || !decDegrees.isFinite() || decDegrees !in -90.0..90.0) return false
        val ra = Math.toRadians(raHours * 15.0)
        val dec = Math.toRadians(decDegrees)
        val reach = 1000.0
        val x = camX + reach * kotlin.math.cos(dec) * kotlin.math.cos(ra)
        val y = camY + reach * kotlin.math.cos(dec) * kotlin.math.sin(ra)
        val z = camZ + reach * kotlin.math.sin(dec)
        return lookAtPos(x, y, z)
    }

    private fun manualLook(): Boolean = System.currentTimeMillis() < manualLookUntil

    // ----- Atlas streaming catalog -----
    private var starStore: StarStore? = null
    private var lastTileFetch = 0L
    private var lastTileHits = 0
    private val remoteByCell = HashMap<Long, FloatArray>()
    private var remoteStars = FloatArray(0)
    private var remoteDirty = false
    private val stellarEpochYear: Double
        get() = SkyTime.decimalYear()

    /** Set the catalog epoch used to propagate Gaia stars (catalog reference epoch J2016.0). */
    fun setStellarEpochYear(year: Double) {
        if (!year.isFinite()) return
        SkyTime.setYear(year.toInt().coerceIn(SkyTime.MIN_YEAR, SkyTime.MAX_YEAR))
        setTimeScale(0f)
        rebuildStarRoute()
        val previousDestination = destWp
        destWp = destStarWp(requestedDestConstellation, requestedFigStars)
        for (index in waypoints.indices) {
            val waypoint = waypoints[index]
            val label = labels.firstOrNull { it.name == waypoint.name }
            val position = when {
                label != null -> namedStarPosition(label)
                previousDestination != null && waypoint.name == previousDestination.name && destWp != null ->
                    Triple(destWp!!.x, destWp!!.y, destWp!!.z)
                else -> null
            }
            if (position != null) waypoints[index] = waypoint.copy(x = position.first, y = position.second, z = position.third)
        }
        solarEphemerisAt = 0L
        postInvalidateOnAnimation()
    }

    fun setSkyTimeMillis(timestampMs: Long) {
        SkyTime.setInstant(timestampMs)
        setTimeScale(0f)
        solarEphemerisAt = 0L
        postInvalidateOnAnimation()
    }

    private fun fetchNeighborhood(now: Long) {
        val store = starStore ?: return
        val camR = sqrt(camX * camX + camY * camY + camZ * camZ)
        val lvl = (2 + Math.log(Math.max(1.0, camR / 16.0) + 1e-9) / Math.log(2.0)).toInt()
            .coerceIn(2, 11)
        val n = (1 shl StarStore.OCT_DEPTH) - 1
        val cx = (((camX + StarStore.PC_BOX) / (2 * StarStore.PC_BOX)) * (1 shl StarStore.OCT_DEPTH)).toInt().coerceIn(0, n)
        val cy = (((camY + StarStore.PC_BOX) / (2 * StarStore.PC_BOX)) * (1 shl StarStore.OCT_DEPTH)).toInt().coerceIn(0, n)
        val cz = (((camZ + StarStore.PC_BOX) / (2 * StarStore.PC_BOX)) * (1 shl StarStore.OCT_DEPTH)).toInt().coerceIn(0, n)
        val wanted = ArrayList<Pair<Long, Long>>(27)
        for (dx in -1..1) for (dy in -1..1) for (dz in -1..1) {
            val x = (cx + dx).coerceIn(0, n)
            val y = (cy + dy).coerceIn(0, n)
            val z = (cz + dz).coerceIn(0, n)
            wanted.add(Pair(StarStore.cellKey(
                (-StarStore.PC_BOX + x * StarStore.CELL_EDGE) + 1.0,
                (-StarStore.PC_BOX + y * StarStore.CELL_EDGE) + 1.0,
                (-StarStore.PC_BOX + z * StarStore.CELL_EDGE) + 1.0), 0L))
        }
        var changed = false
        for ((k, _) in wanted) {
            val key = "space/L$lvl/$k"
            if (!remoteByCell.containsKey(k) && store.get(key) == null) {
                store.request(key, 0)
            }
            val before = store.tileHits
            val b = store.get(key)
            if (b != null && !remoteByCell.containsKey(k)) {
                remoteByCell[k] = decodeTile(b, k)
                changed = true
            }
        }
        if (changed) {
            rebuildRemote()
            postInvalidate()
        }
    }

    /** Tint the two fitted flat regions while keeping all fiducials and grid lines legible. */
    private fun drawAlignmentPlaneTints(
        canvas: Canvas,
        left: Float,
        top: Float,
        right: Float,
        bottom: Float,
        seamPath: FloatArray?,
        seamLine: FloatArray?
    ) {
        val seam = when {
            seamPath != null && seamPath.size >= 6 && seamPath.size % 2 == 0 ->
                seamPath.indices.step(2).map { index ->
                    (seamPath[index].coerceIn(0f, 1f).toDouble() to seamPath[index + 1].coerceIn(0f, 1f).toDouble())
                }
            seamLine != null && seamLine.size == 4 -> listOf(
                seamLine[0].coerceIn(0f, 1f).toDouble() to seamLine[1].coerceIn(0f, 1f).toDouble(),
                seamLine[2].coerceIn(0f, 1f).toDouble() to seamLine[3].coerceIn(0f, 1f).toDouble()
            )
            else -> return
        }
        if (seam.size < 2) return

        fun edgePosition(point: Pair<Double, Double>): Double {
            val (x, y) = point
            val distances = doubleArrayOf(y, 1.0 - x, 1.0 - y, x)
            return when (distances.indices.minBy { distances[it] }) {
                0 -> x
                1 -> 1.0 + y
                2 -> 3.0 - x
                else -> 4.0 - y
            }
        }

        fun boundaryPoint(position: Double): Pair<Double, Double> = when (val t = ((position % 4.0) + 4.0) % 4.0) {
            in 0.0..1.0 -> t to 0.0
            in 1.0..2.0 -> 1.0 to (t - 1.0)
            in 2.0..3.0 -> (3.0 - t) to 1.0
            else -> 0.0 to (4.0 - t)
        }

        fun addBoundaryArc(path: android.graphics.Path, from: Pair<Double, Double>, to: Pair<Double, Double>) {
            val start = edgePosition(from)
            var end = edgePosition(to)
            while (end <= start + 1e-9) end += 4.0
            var corner = kotlin.math.floor(start).toInt() + 1
            while (corner < end - 1e-9) {
                val point = boundaryPoint(corner.toDouble())
                path.lineTo(left + (right - left) * point.first.toFloat(), top + (bottom - top) * point.second.toFloat())
                corner++
            }
            path.lineTo(left + (right - left) * to.first.toFloat(), top + (bottom - top) * to.second.toFloat())
        }

        fun regionPath(points: List<Pair<Double, Double>>): android.graphics.Path {
            val path = android.graphics.Path()
            path.moveTo(left + (right - left) * points.first().first.toFloat(), top + (bottom - top) * points.first().second.toFloat())
            points.drop(1).forEach { point ->
                path.lineTo(left + (right - left) * point.first.toFloat(), top + (bottom - top) * point.second.toFloat())
            }
            addBoundaryArc(path, points.last(), points.first())
            path.close()
            return path
        }

        val forward = regionPath(seam)
        val reverse = regionPath(seam.asReversed())
        val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
        paint.color = Color.argb(54, 32, 156, 220) // cool blue
        canvas.drawPath(forward, paint)
        paint.color = Color.argb(54, 238, 153, 57) // warm amber
        canvas.drawPath(reverse, paint)
    }

    private fun decodeTile(bytes: ByteArray, cellKey: Long): FloatArray {
        val decoded = StarStore.decode3D(bytes)
        val n = decoded[0].size
        val out = FloatArray(n * 7)
        // recover cell from the absolute center we used when requesting
        val xBits = (cellKey and 0x5555555555555555L.inv() shr 1) // unused; compute from stored center
        val n_ = (1 shl StarStore.OCT_DEPTH) - 1
        // decode absolute coords: we know the tile by key; invert morton
        fun gather(v: Long): Int {
            var r = 0
            for (b in 0 until 8) {
                r = r or (((v shr (b * 3)).toInt() and 1) shl b)
            }
            return r
        }
        val gx = gather(cellKey)
        val gy = gather(cellKey shr 1)
        val gz = gather(cellKey shr 2)
        val loX = -StarStore.PC_BOX + gx * StarStore.CELL_EDGE
        val loY = -StarStore.PC_BOX + gy * StarStore.CELL_EDGE
        val loZ = -StarStore.PC_BOX + gz * StarStore.CELL_EDGE
        for (i in 0 until n) {
            out[i * 7] = (loX + decoded[0][i] * StarStore.CELL_EDGE).toFloat()
            out[i * 7 + 1] = (loY + decoded[1][i] * StarStore.CELL_EDGE).toFloat()
            out[i * 7 + 2] = (loZ + decoded[2][i] * StarStore.CELL_EDGE).toFloat()
            out[i * 7 + 3] = decoded[3][i]
            out[i * 7 + 4] = decoded[4][i]
            out[i * 7 + 5] = decoded[5][i]
            out[i * 7 + 6] = decoded[6][i]
        }
        return out
    }

    private fun rebuildRemote() {
        var total = 0
        for (v in remoteByCell.values) total += v.size
        val out = FloatArray(total)
        var o = 0
        for (v in remoteByCell.values) {
            System.arraycopy(v, 0, out, o, v.size)
            o += v.size
        }
        remoteStars = out
    }

    fun skyObjects(): org.json.JSONObject {
        val cons = org.json.JSONArray()
        for (f in consFigs.map { it.name }.sorted()) cons.put(f)
        val stars = org.json.JSONArray()
        for (s in labels.map { it.name }.distinct().sorted()) stars.put(s)
        val visiblePlanets = org.json.JSONArray()
        for (p in planets.map { it.name }.filter { it != "Earth" }.sorted()) {
            if (planetPos.containsKey(p)) visiblePlanets.put(p)
        }
        return org.json.JSONObject().put("stars", stars).put("constellations", cons).put("planets", visiblePlanets)
            .put("camera", cameraDebugJson())
    }

    private fun cameraDebugJson(): org.json.JSONObject {
        val targets = org.json.JSONArray()
        val widthPx = width.toDouble().coerceAtLeast(1.0)
        val heightPx = height.toDouble().coerceAtLeast(1.0)
        val focalPx = minOf(widthPx, heightPx) * 0.9 * skyZoom
        for (planet in planets.map { it.name }.filter { it != "Earth" }) {
            val position = planetPos[planet] ?: continue
            val vx = position.first - camX
            val vy = position.second - camY
            val vz = position.third - camZ
            val distance = sqrt(vx * vx + vy * vy + vz * vz).coerceAtLeast(1e-12)
            val dx = vx / distance; val dy = vy / distance; val dz = vz / distance
            val forward = dx * fX + dy * fY + dz * fZ
            val right = dx * rX + dy * rY + dz * rZ
            val up = dx * uX + dy * uY + dz * uZ
            val angle = Math.toDegrees(kotlin.math.acos((forward).coerceIn(-1.0, 1.0)))
            targets.put(org.json.JSONObject().put("name", planet).put("angularErrorDegrees", angle)
                .put("inFront", forward > 0.0)
                .put("screenX", widthPx / 2.0 + focalPx * right / forward.coerceAtLeast(1e-12))
                .put("screenY", heightPx / 2.0 - focalPx * up / forward.coerceAtLeast(1e-12)))
        }
        return org.json.JSONObject().put("zoom", skyZoom).put("targetZoom", skyZoomTarget)
            .put("viewWidth", width).put("viewHeight", height).put("planets", targets)
    }

    private fun drawMilkyWay(
        canvas: Canvas, cx: Float, cy: Float, focal: Float,
        fX: Double, fY: Double, fZ: Double,
        rX: Double, rY: Double, rZ: Double,
        uX: Double, uY: Double, uZ: Double
    ) {
        val segs = bandSegs ?: return
        bandPaint.style = Paint.Style.STROKE
        for (pass in 0 until 2) {
            var i = 0
            while (i + 10 <= segs.size) {
                val w = segs[i + 6]
                if (w >= 0.02) {
                    val sz1 = segs[i] * fX + segs[i + 1] * fY + segs[i + 2] * fZ
                    val sz2 = segs[i + 3] * fX + segs[i + 4] * fY + segs[i + 5] * fZ
                    if (sz1 >= 0.05 && sz2 >= 0.05) {
                        val sx1 = segs[i] * rX + segs[i + 1] * rY + segs[i + 2] * rZ
                        val sy1 = segs[i] * uX + segs[i + 1] * uY + segs[i + 2] * uZ
                        val sx2 = segs[i + 3] * rX + segs[i + 4] * rY + segs[i + 5] * rZ
                        val sy2 = segs[i + 3] * uX + segs[i + 4] * uY + segs[i + 5] * uZ
                        bandPaint.color = Color.rgb(
                            (segs[i + 7] * 255.0).toInt().coerceIn(0, 255),
                            (segs[i + 8] * 255.0).toInt().coerceIn(0, 255),
                            (segs[i + 9] * 255.0).toInt().coerceIn(0, 255)
                        )
                        if (pass == 0) {
                            bandPaint.strokeWidth = (6.0f + 40.0f * w.toFloat()) * density
                            bandPaint.alpha = (36 * w).toInt().coerceIn(0, 255)
                        } else {
                            bandPaint.strokeWidth = (2.0f + 9.0f * w.toFloat()) * density
                            bandPaint.alpha = (130 * w).toInt().coerceIn(0, 255)
                        }
                        canvas.drawLine(
                            (cx + focal * sx1 / sz1).toFloat(),
                            (cy - focal * sy1 / sz1).toFloat(),
                            (cx + focal * sx2 / sz2).toFloat(),
                            (cy - focal * sy2 / sz2).toFloat(),
                            bandPaint
                        )
                    }
                }
                i += 10
            }
        }
    }

    private fun buildBand(): FloatArray {
        val bmp = mwBmp ?: return FloatArray(0)
        val bw = bmp.width
        val bh = bmp.height
        val px = IntArray(bw * bh)
        bmp.getPixels(px, 0, bw, 0, 0, bw, bh)
        val out = ArrayList<Float>(4096)
        val dg = Math.toRadians(27.12825)
        val ag = Math.toRadians(192.85948)
        val lncp = Math.toRadians(122.93192)
        var prev: DoubleArray? = null
        val rings = doubleArrayOf(-14.0, -10.5, -7.0, -3.5, 0.0, 3.5, 7.0, 10.5, 14.0)
        for (b in rings) {
            prev = null
            val bR = Math.toRadians(b)
            val sb = sin(bR)
            val cb = kotlin.math.cos(bR)
            for (li in 0..180) {
                val l = Math.toRadians(li * 2.0)
                val dl = lncp - l
                val sinDec = sin(dg) * sb + kotlin.math.cos(dg) * cb * kotlin.math.cos(dl)
                val dec = kotlin.math.asin(sinDec.coerceIn(-1.0, 1.0))
                var ra = ag + Math.atan2(
                    cb * sin(dl),
                    kotlin.math.cos(dg) * sb - sin(dg) * cb * kotlin.math.cos(dl)
                )
                if (ra < 0) ra += 2.0 * Math.PI
                if (ra >= 2.0 * Math.PI) ra -= 2.0 * Math.PI
                val uu = ((ra / (2.0 * Math.PI)) * bw).toInt().coerceIn(0, bw - 1)
                val vv = ((0.5 - dec / Math.PI) * bh).toInt().coerceIn(0, bh - 1)
                val argb = px[vv * bw + uu]
                val a = (argb ushr 24) / 255.0
                val cr = ((argb shr 16) and 0xff) / 255.0
                val cg = ((argb shr 8) and 0xff) / 255.0
                val cbl = (argb and 0xff) / 255.0
                val w = Math.pow(a, 1.5)
                val dir = doubleArrayOf(
                    kotlin.math.cos(dec) * kotlin.math.cos(ra),
                    kotlin.math.cos(dec) * sin(ra),
                    sin(dec)
                )
                val p = prev
                if (p != null) {
                    val wAvg = (w + p[3]) / 2.0
                    if (wAvg >= 0.02) {
                        out.add(p[0].toFloat()); out.add(p[1].toFloat()); out.add(p[2].toFloat())
                        out.add(dir[0].toFloat()); out.add(dir[1].toFloat()); out.add(dir[2].toFloat())
                        out.add(wAvg.toFloat())
                        out.add(((cr + p[4]) / 2.0).toFloat())
                        out.add(((cg + p[5]) / 2.0).toFloat())
                        out.add(((cbl + p[6]) / 2.0).toFloat())
                    }
                }
                prev = doubleArrayOf(dir[0], dir[1], dir[2], w, cr, cg, cbl)
            }
        }
        return out.toFiniteFloatArray()
    }

    private fun ArrayList<Float>.toFiniteFloatArray(): FloatArray {
        val arr = FloatArray(size)
        for (i in 0 until size) arr[i] = this[i]
        return arr
    }

    private fun drawConsLines(
        canvas: Canvas, cx: Float, cy: Float, focal: Float,
        fX: Double, fY: Double, fZ: Double,
        rX: Double, rY: Double, rZ: Double,
        uX: Double, uY: Double, uZ: Double
    ) {
        for (fig in consFigs) {
            val s = fig.segs
            var i = 0
            while (i + 6 <= s.size) {
                val vx1 = s[i] - camX
                val vy1 = s[i + 1] - camY
                val vz1 = s[i + 2] - camZ
                val vx2 = s[i + 3] - camX
                val vy2 = s[i + 4] - camY
                val vz2 = s[i + 5] - camZ
                val sz1 = vx1 * fX + vy1 * fY + vz1 * fZ
                val sz2 = vx2 * fX + vy2 * fY + vz2 * fZ
                if (sz1 >= 0.05 && sz2 >= 0.05) {
                    val px1 = cx + (focal * (vx1 * rX + vy1 * rY + vz1 * rZ) / sz1).toFloat()
                    val py1 = cy - (focal * (vx1 * uX + vy1 * uY + vz1 * uZ) / sz1).toFloat()
                    val px2 = cx + (focal * (vx2 * rX + vy2 * rY + vz2 * rZ) / sz2).toFloat()
                    val py2 = cy - (focal * (vx2 * uX + vy2 * uY + vz2 * uZ) / sz2).toFloat()
                    canvas.drawLine(px1, py1, px2, py2, linePaint)
                }
                i += 6
            }
        }
    }

    private fun drawArt3D(
        canvas: Canvas, cx: Float, cy: Float, focal: Float,
        fX: Double, fY: Double, fZ: Double,
        rX: Double, rY: Double, rZ: Double,
        uX: Double, uY: Double, uZ: Double
    ) {
        for (a in artFigs) {
            val pts = a.pts
            val nAnchors = pts.size / 4
            if (nAnchors < 2) continue
            var n = 0
            val src = FloatArray(8)
            val dst = FloatArray(8)
            for (k in 0 until nAnchors) {
                if (n >= 4) break
                val raR = Math.toRadians(pts[k * 4].toDouble())
                val decR = Math.toRadians(pts[k * 4 + 1].toDouble())
                val wx = kotlin.math.cos(decR) * kotlin.math.cos(raR)
                val wy = kotlin.math.cos(decR) * sin(raR)
                val wz = sin(decR)
                val sz = wx * fX + wy * fY + wz * fZ
                if (sz < 0.12) continue
                src[n * 2] = pts[k * 4 + 2]
                src[n * 2 + 1] = pts[k * 4 + 3]
                dst[n * 2] = (cx + focal * (wx * rX + wy * rY + wz * rZ) / sz).toFloat()
                dst[n * 2 + 1] = (cy - focal * (wx * uX + wy * uY + wz * uZ) / sz).toFloat()
                n++
            }
            if (n < 2) continue
            val m = Matrix()
            val order = if (n >= 3) intArrayOf(minOf(n, 4), 3, 2) else intArrayOf(2)
            var ok = false
            for (cnt in order) {
                ok = try {
                    m.setPolyToPoly(src, 0, dst, 0, cnt)
                } catch (e: Exception) {
                    false
                }
                if (ok) break
            }
            if (!ok) continue
            val bmp = artBitmap(a.image) ?: continue
            artPaint3D.alpha = 190
            canvas.drawBitmap(bmp, m, artPaint3D)
        }
    }

    private fun artBitmap(image: String): android.graphics.Bitmap? {
        artBmpCache[image]?.let { return it }
        return try {
            val opts = android.graphics.BitmapFactory.Options().apply {
                inPreferredConfig = android.graphics.Bitmap.Config.RGB_565
            }
            context.assets.open("sky/art/$image").use {
                android.graphics.BitmapFactory.decodeStream(it, null, opts)
            }?.let {
                artBmpCache[image] = it
                it
            }
        } catch (e: Exception) {
            null
        }
    }

    /** Project the deep-field catalog into a private bitmap off the UI/render thread. */
    private fun renderMissionGalaxyLayer(r: MissionGalaxyLayerRequest): MissionGalaxyLayerResult {
        val startedNs = System.nanoTime()
        val bitmap = Bitmap.createBitmap((r.width / 2).coerceAtLeast(1), (r.height / 2).coerceAtLeast(1), Bitmap.Config.ARGB_8888)
            .apply { setHasAlpha(true) }
        val out = Canvas(bitmap)
        out.drawColor(Color.TRANSPARENT, android.graphics.PorterDuff.Mode.CLEAR)
        out.scale(bitmap.width.toFloat() / r.width, bitmap.height.toFloat() / r.height)
        val galaxyReveal = missionCatalogReveal(r.galaxyReadyAtMs)
        val quasarReveal = missionCatalogReveal(r.quasarReadyAtMs)
        val twoMrsCount = r.galaxies.count { it.catalog == "2MRS all-sky spectroscopy" }
        val twoMrsCounts = r.twoMrsPointCounts.also { it.fill(0) }
        val twoMrsBuckets = r.twoMrsPointBuckets
        missionQuasarPointCounts.fill(0)
        val quasarCounts = missionQuasarPointCounts
        val quasarBuckets = missionQuasarPointBuckets
        missionGalaxyPaint.alpha = (205 * galaxyReveal).toInt().coerceIn(0, 205)
        missionGalaxyUncertaintyPaint.strokeWidth = maxOf(0.7f * r.density, 0.7f)
        missionTwoMrsPointPaints.forEachIndexed { bucket, paint ->
            paint.strokeWidth = (1.3f + (bucket + 0.5f) / 8.0f * 1.7f) * r.density
            val baseAlpha = 55 + ((bucket + 0.5f) / 8.0f * 145f).toInt()
            paint.alpha = (baseAlpha * galaxyReveal).toInt().coerceIn(0, baseAlpha)
        }
        val indices = r.candidateIndices
        val candidateCount = if (r.galaxies.isEmpty()) 0 else r.galaxySpatialRoot?.let { root ->
            collectMissionGalaxyCandidates(root, r.cameraX, r.cameraY, r.cameraZ,
                r.forwardX, r.forwardY, r.forwardZ, r.rightX, r.rightY, r.rightZ,
                r.upX, r.upY, r.upZ, r.focal, r.width, r.height, 0, indices)
        } ?: r.galaxies.size
        var visibleGalaxies = 0
        for (position in 0 until candidateCount) {
            val galaxy = r.galaxies[if (r.galaxySpatialRoot != null) indices[position] else position]
            val vx = galaxy.x - r.cameraX; val vy = galaxy.y - r.cameraY; val vz = galaxy.z - r.cameraZ
            val depth = vx * r.forwardX + vy * r.forwardY + vz * r.forwardZ
            if (depth < 0.05) continue
            val px = r.centerX + (r.focal * (vx * r.rightX + vy * r.rightY + vz * r.rightZ) / depth).toFloat()
            val py = r.centerY - (r.focal * (vx * r.upX + vy * r.upY + vz * r.upZ) / depth).toFloat()
            if (px < -4f || px > r.width + 4f || py < -4f || py > r.height + 4f) continue
            visibleGalaxies++
            if (galaxy.redshiftUpper > galaxy.redshiftLower) {
                val lower = comovingDistancePc(galaxy.redshiftLower)
                val upper = comovingDistancePc(galaxy.redshiftUpper)
                if (lower != null && upper != null && upper > lower) {
                    val relativeDepth = (((upper - lower) / 2.0) / depth.coerceAtLeast(1.0)).coerceIn(0.0, 0.18)
                    val glyph = 2.0 + 2.5 * kotlin.math.sqrt(relativeDepth / 0.18)
                    val radius = (glyph * r.density).toFloat().coerceIn(2f * r.density, 4.5f * r.density)
                    missionGalaxyUncertaintyPaint.color = if (galaxy.catalog == "SDSS DR17 spectroscopy") Color.rgb(255, 190, 108) else Color.rgb(92, 211, 255)
                    missionGalaxyUncertaintyPaint.alpha = ((74 - galaxy.redshiftError.coerceIn(0.0, 0.25) * 170).toInt().coerceIn(25, 74) * galaxyReveal).toInt()
                    out.drawCircle(px, py, radius, missionGalaxyUncertaintyPaint)
                }
            }
            missionGalaxyPaint.color = if (galaxy.catalog == "SDSS DR17 spectroscopy") Color.rgb(255, 190, 108) else Color.rgb(92, 211, 255)
            if (galaxy.catalog == "2MRS all-sky spectroscopy" && galaxy.magnitude.isFinite()) {
                val brightness = ((11.75 - galaxy.magnitude) / 5.5).toFloat().coerceIn(0f, 1f)
                val bucket = (brightness * 8).toInt().coerceIn(0, 7)
                val count = twoMrsCounts[bucket]
                if (count < twoMrsCount) {
                    twoMrsBuckets[bucket][count * 2] = px; twoMrsBuckets[bucket][count * 2 + 1] = py
                    twoMrsCounts[bucket] = count + 1
                }
            } else {
                missionGalaxyPaint.alpha = ((220 - galaxy.redshiftError.coerceIn(0.0, 0.25) * 560).toInt().coerceIn(80, 220) * galaxyReveal).toInt()
                val size = if (galaxy.magnitude.isFinite())
                    (0.8f + (23.5 - galaxy.magnitude).toFloat().coerceIn(0f, 8f) * 0.12f) * r.density else 1.8f * r.density
                out.drawCircle(px, py, size.coerceAtLeast(1f), missionGalaxyPaint)
            }
        }
        for (bucket in twoMrsBuckets.indices) if (twoMrsCounts[bucket] > 0)
            out.drawPoints(twoMrsBuckets[bucket], 0, twoMrsCounts[bucket] * 2, missionTwoMrsPointPaints[bucket])

        var visibleQuasars = 0
        for (marker in r.quasars) {
            val vx = marker.x - r.cameraX; val vy = marker.y - r.cameraY; val vz = marker.z - r.cameraZ
            val depth = vx * r.forwardX + vy * r.forwardY + vz * r.forwardZ
            if (depth < 0.05) continue
            val px = r.centerX + (r.focal * (vx * r.rightX + vy * r.rightY + vz * r.rightZ) / depth).toFloat()
            val py = r.centerY - (r.focal * (vx * r.upX + vy * r.upY + vz * r.upZ) / depth).toFloat()
            if (px < -3f || px > r.width + 3f || py < -3f || py > r.height + 3f) continue
            visibleQuasars++
            val uncertainty = (marker.redshiftError.coerceIn(0.0, 0.5) * 100.0).toInt()
            val alpha = (110 + (marker.redshift.coerceAtMost(3.0) / 3.0 * 65).toInt() - uncertainty).coerceIn(55, 175)
            val bucket = (alpha * 16 / 256).coerceIn(0, 15) * 2 + if (marker.redshift < 1.0) 0 else 1
            val count = quasarCounts[bucket]
            if (count < 2_200) {
                quasarBuckets[bucket][count * 2] = px; quasarBuckets[bucket][count * 2 + 1] = py
                quasarCounts[bucket] = count + 1
            }
        }
        for (bucket in quasarBuckets.indices) if (quasarCounts[bucket] > 0) {
            val paint = missionQuasarPointPaints[bucket]
            paint.alpha = ((((bucket / 2 + 0.5f) * 256f / 16) * quasarReveal).toInt()).coerceIn(0, 175)
            out.drawPoints(quasarBuckets[bucket], 0, quasarCounts[bucket] * 2, paint)
        }
        return MissionGalaxyLayerResult(bitmap, candidateCount, visibleGalaxies, visibleQuasars,
            (System.nanoTime() - startedNs) / 1_000_000.0)
    }

    private fun drawUniverse(
        canvas: Canvas, cx: Float, cy: Float, focal: Float,
        fX: Double, fY: Double, fZ: Double,
        rX: Double, rY: Double, rZ: Double,
        uX: Double, uY: Double, uZ: Double,
        magCut: Double
    ) {
        val missionFrameStartedNs = if (missionTarget != null) System.nanoTime() else 0L
        val W = canvas.width
        val H = canvas.height
        val missionMode = missionTarget != null
        if (!missionMode && mwBmp != null) {
            drawMilkyWay(canvas, cx, cy, focal, fX, fY, fZ, rX, rY, rZ, uX, uY, uZ)
        }
        if (!missionMode && showArt) {
            drawArt3D(canvas, cx, cy, focal, fX, fY, fZ, rX, rY, rZ, uX, uY, uZ)
        }
        if (!missionMode && showLines) {
            drawConsLines(canvas, cx, cy, focal, fX, fY, fZ, rX, rY, rZ, uX, uY, uZ)
        }
        for (b in 0 until 16) dimCount[b] = 0
        val epochYear = stellarEpochYear
        val missionCandidates = if (missionMode) missionPathStars else null
        val activeMissionTarget = if (missionMode) missionTarget else null
        val missionRouteRa = activeMissionTarget?.let { Math.toRadians(it.pointingRaDeg) } ?: 0.0
        val missionRouteDec = activeMissionTarget?.let { Math.toRadians(it.pointingDecDeg) } ?: 0.0
        val missionRouteCosDec = kotlin.math.cos(missionRouteDec)
        val missionRouteX = missionRouteCosDec * kotlin.math.cos(missionRouteRa)
        val missionRouteY = missionRouteCosDec * kotlin.math.sin(missionRouteRa)
        val missionRouteZ = kotlin.math.sin(missionRouteDec)
        val cameraAlignedToMissionTarget = activeMissionTarget != null && !manualLook() &&
            (fX * missionRouteX + fY * missionRouteY + fZ * missionRouteZ) >= kotlin.math.cos(Math.toRadians(12.0))
        val visibilityIndex = if (!missionMode) null else if (cameraAlignedToMissionTarget)
            missionPathViewIntervalIndex ?: missionPathIntervalIndex else missionPathIntervalIndex
        val indexedMissionFrame = missionCandidates != null && visibilityIndex != null &&
            missionPathFrameIndices.size >= missionCandidates.size
        val indexedMissionCount = if (indexedMissionFrame) {
            val target = missionTarget!!
            val offsetX = camX - target.startX
            val offsetY = camY - target.startY
            val offsetZ = camZ - target.startZ
            val cameraAlongPc = offsetX * missionRouteX + offsetY * missionRouteY + offsetZ * missionRouteZ
            collectMissionPathIntervals(visibilityIndex, cameraAlongPc, missionPathFrameIndices)
        } else 0
        val renderCount = if (indexedMissionFrame) indexedMissionCount else missionCandidates?.size ?: stars.size
        val missionStarRenderStartedNs = if (missionMode) System.nanoTime() else 0L
        var starIndex = 0
        var missionTrailCount = 0
        if (missionMode) missionTrailPointCounts.fill(0)
        var missionScannedCount = 0
        var missionViewportCount = 0
        while (starIndex < renderCount) {
            val candidateIndex = if (indexedMissionFrame) missionPathFrameIndices[starIndex] else starIndex
            val pathStar = missionCandidates?.get(candidateIndex)
            val st = pathStar?.star ?: stars[starIndex]
            starIndex++
            if (missionMode) missionScannedCount++
            val position = if (pathStar != null) null else starPosition(st, epochYear)
            val starX = pathStar?.x ?: position!!.first
            val starY = pathStar?.y ?: position!!.second
            val starZ = pathStar?.z ?: position!!.third
            val vx = starX - camX
            val vy = starY - camY
            val vz = starZ - camZ
            val depth = vx * fX + vy * fY + vz * fZ
            if (depth < 0.05) continue
            if (missionMode) {
                // Conservative perspective-frustum test before distance,
                // brightness, and rendering work. Margin matches the existing
                // 20 px clip allowance below, so no on-screen star is removed.
                val halfWidthTangent = (W * 0.5 + 20.0) / focal
                val halfHeightTangent = (H * 0.5 + 20.0) / focal
                val horizontal = vx * rX + vy * rY + vz * rZ
                val vertical = vx * uX + vy * uY + vz * uZ
                if (abs(horizontal) > depth * halfWidthTangent || abs(vertical) > depth * halfHeightTangent) continue
            }
            val d2 = vx * vx + vy * vy + vz * vz
            if (d2 > if (magCut >= 7.0) st.r70Sq else st.r65Sq) continue
            val sz = depth
            val dist = sqrt(d2)
            val mApp = st.absM + 5 * (Math.log10(dist.coerceAtLeast(1e-6)) - 1)
            if (mApp > magCut) continue
            val sx = vx * rX + vy * rY + vz * rZ
            val sy = vx * uX + vy * uY + vz * uZ
            val basePx = cx + (focal * sx / sz).toFloat()
            val basePy = cy - (focal * sy / sz).toFloat()
            // Project from the star's catalog position and the actual camera
            // position. Do not expand the displacement around the frame
            // center: that distorts catalog angular positions and makes the
            // journey look like a zoom instead of depth-driven parallax.
            val px = basePx
            val py = basePy
            if (px < -20 || px > W + 20 || py < -20 || py > H + 20) continue
            if (missionMode) missionViewportCount++
            val t = (7.0 - mApp).coerceIn(0.0, 9.0)
            val alpha = (((t / 7.0) * 0.85 + 0.15) * 255).toInt().coerceIn(40, 255)
            val previousCamera = if (missionMode) missionPreviousCamera else null
            if (previousCamera != null && missionTravelProgress > 0.005 && missionTravelProgress < missionLocalLegEnd && missionTrailCount < 500 && mApp <= 7.0) {
                val oldVx = starX - previousCamera.first
                val oldVy = starY - previousCamera.second
                val oldVz = starZ - previousCamera.third
                val oldDepth = oldVx * fX + oldVy * fY + oldVz * fZ
                if (oldDepth >= 0.05) {
                    val oldBaseX = cx + (focal * (oldVx * rX + oldVy * rY + oldVz * rZ) / oldDepth).toFloat()
                    val oldBaseY = cy - (focal * (oldVx * uX + oldVy * uY + oldVz * uZ) / oldDepth).toFloat()
                    val oldX = oldBaseX
                    val oldY = oldBaseY
                    val motionPx = kotlin.math.hypot((px - oldX).toDouble(), (py - oldY).toDouble())
                    // Large jumps happen for the closest stars on a time-
                    // compressed projector flight. Keep those as moving
                    // points instead of stretching them into hyperspace rays.
                    if (motionPx in 0.35..56.0) {
                        val colorClass = when {
                            st.ci < -0.15 -> 0
                            st.ci < 0.15 -> 1
                            st.ci < 0.45 -> 2
                            st.ci < 0.70 -> 3
                            st.ci < 1.10 -> 4
                            st.ci < 1.65 -> 5
                            st.ci < 2.25 -> 6
                            else -> 7
                        }
                        val bucket = colorClass
                        val count = missionTrailPointCounts[bucket]
                        if (count < 500) {
                            val points = missionTrailPointBuckets[bucket]
                            val offset = count * 4
                            points[offset] = oldX; points[offset + 1] = oldY
                            points[offset + 2] = px; points[offset + 3] = py
                            missionTrailPointCounts[bucket] = count + 1
                            missionTrailCount++
                        }
                    }
                }
            }
            if (mApp < 1.8) {
                starPaint.color = starColor(st.ci)
                starPaint.alpha = alpha
                canvas.drawCircle(px, py, 2.0f * density, starPaint)
            } else {
                val classIdx = when {
                    st.ci < -0.15 -> 0
                    st.ci < 0.15 -> 1
                    st.ci < 0.45 -> 2
                    st.ci < 0.70 -> 3
                    st.ci < 1.10 -> 4
                    st.ci < 1.65 -> 5
                    st.ci < 2.25 -> 6
                    else -> 7
                }
                val sizeIdx = if (mApp < 4.5) 0 else 1
                val bucket = classIdx * 2 + sizeIdx
                if (dimCount[bucket] < 6000) {
                    dimBuckets[bucket][dimCount[bucket] * 2] = px
                    dimBuckets[bucket][dimCount[bucket] * 2 + 1] = py
                    dimCount[bucket]++
                }
            }
        }
        val missionStarLoopEndedNs = if (missionMode) System.nanoTime() else 0L
        if (missionMode) {
            for (bucket in missionTrailPointBuckets.indices) {
                val count = missionTrailPointCounts[bucket]
                if (count > 0) canvas.drawLines(missionTrailPointBuckets[bucket], 0, count * 4, missionTrailBucketPaints[bucket])
            }
        }
        for (b in 0 until 16) {
            dimPaints[b].alpha = if (b % 2 == 0) 230 else 170
            canvas.drawPoints(dimBuckets[b], 0, dimCount[b] * 2, dimPaints[b])
        }
        if (missionMode) {
            val drawEndedNs = System.nanoTime()
            missionStarLoopMs = (missionStarLoopEndedNs - missionStarRenderStartedNs) / 1_000_000.0
            missionStarBatchDrawMs = (drawEndedNs - missionStarLoopEndedNs) / 1_000_000.0
            missionStarRenderMs = (drawEndedNs - missionStarRenderStartedNs) / 1_000_000.0
            missionStarsScanned = missionScannedCount
            missionStarsViewport = missionViewportCount
            missionTrailsRendered = missionTrailCount
        }
        if (missionMode && (missionDeepFieldGalaxies.isNotEmpty() || missionDeepFieldQuasars.isNotEmpty())) {
            val targetToken = missionTarget?.startedAtMs ?: 0L
            val readyAtMs = missionDeepFieldGalaxyReadyAtMs
            val quasarReadyAtMs = missionDeepFieldQuasarReadyAtMs
            val nowMs = android.os.SystemClock.uptimeMillis()
            val cacheWidth = (W / 2).coerceAtLeast(1)
            val cacheHeight = (H / 2).coerceAtLeast(1)
            val cachedCamera = missionGalaxyCacheCamera
            val cameraMoved = cachedCamera == null ||
                kotlin.math.abs(cachedCamera[0] - camX) + kotlin.math.abs(cachedCamera[1] - camY) + kotlin.math.abs(cachedCamera[2] - camZ) > 1_000_000.0 ||
                kotlin.math.abs(cachedCamera[3] - fX) + kotlin.math.abs(cachedCamera[4] - fY) + kotlin.math.abs(cachedCamera[5] - fZ) > 0.006 ||
                kotlin.math.abs(cachedCamera[6] - rX) + kotlin.math.abs(cachedCamera[7] - rY) + kotlin.math.abs(cachedCamera[8] - rZ) > 0.006 ||
                kotlin.math.abs(cachedCamera[9] - uX) + kotlin.math.abs(cachedCamera[10] - uY) + kotlin.math.abs(cachedCamera[11] - uZ) > 0.006
            val cacheKeyChanged = missionGalaxyCacheTargetStartedAtMs != targetToken ||
                missionGalaxyCacheReadyAtMs != readyAtMs ||
                missionGalaxyCacheQuasarReadyAtMs != quasarReadyAtMs ||
                missionGalaxyCacheWidth != W || missionGalaxyCacheHeight != H ||
                kotlin.math.abs(missionGalaxyCacheFocal - focal) > 1f
            val cacheAgeMs = nowMs - missionGalaxyCacheUpdatedAtMs
            val refreshGalaxyLayer = cacheKeyChanged ||
                (cameraMoved && cacheAgeMs >= missionGalaxyMinimumRefreshIntervalMs) ||
                cacheAgeMs >= missionGalaxyCacheIntervalMs
            if (refreshGalaxyLayer && !missionGalaxyRenderInFlight) {
                missionGalaxyRenderInFlight = true
                val request = MissionGalaxyLayerRequest(
                    targetToken, readyAtMs, quasarReadyAtMs, nowMs, W, H, cx, cy, focal, density,
                    camX, camY, camZ, fX, fY, fZ, rX, rY, rZ, uX, uY, uZ,
                    missionDeepFieldGalaxies, missionDeepFieldQuasars, missionDeepFieldGalaxySpatialRoot,
                    missionGalaxyCandidateIndices, missionTwoMrsPointCounts, missionTwoMrsPointBuckets
                )
                kotlin.concurrent.thread(name = "mission-galaxy-raster", isDaemon = true) {
                    val rendered = runCatching { renderMissionGalaxyLayer(request) }
                    android.os.Handler(android.os.Looper.getMainLooper()).post {
                        missionGalaxyRenderInFlight = false
                        rendered.onSuccess { result ->
                            val stillCurrent = missionTarget?.startedAtMs == request.targetStartedAtMs &&
                                width == request.width && height == request.height &&
                                missionDeepFieldGalaxyReadyAtMs == request.galaxyReadyAtMs &&
                                missionDeepFieldQuasarReadyAtMs == request.quasarReadyAtMs
                            if (stillCurrent) {
                                missionGalaxyBitmap?.recycle()
                                missionGalaxyBitmap = result.bitmap
                                missionGalaxyCacheTargetStartedAtMs = request.targetStartedAtMs
                                missionGalaxyCacheReadyAtMs = request.galaxyReadyAtMs
                                missionGalaxyCacheQuasarReadyAtMs = request.quasarReadyAtMs
                                missionGalaxyCacheUpdatedAtMs = android.os.SystemClock.uptimeMillis()
                                missionGalaxyCacheWidth = request.width
                                missionGalaxyCacheHeight = request.height
                                missionGalaxyCacheFocal = request.focal
                                missionGalaxyCacheCamera = doubleArrayOf(
                                    request.cameraX, request.cameraY, request.cameraZ,
                                    request.forwardX, request.forwardY, request.forwardZ,
                                    request.rightX, request.rightY, request.rightZ,
                                    request.upX, request.upY, request.upZ
                                )
                                missionGalaxyCandidateCount = result.galaxyCandidateCount
                                missionDeepFieldGalaxyVisibleCount = result.visibleGalaxyCount
                                missionDeepFieldVisibleCount = result.visibleQuasarCount
                                missionGalaxyRenderMs = result.renderMs
                                postInvalidateOnAnimation()
                            } else {
                                result.bitmap.recycle()
                            }
                        }.onFailure { error ->
                            android.util.Log.w("AstrariumMission", "Deep-field raster refresh failed: ${error.message}", error)
                        }
                    }
                }
            }
            if (missionGalaxyCacheTargetStartedAtMs == targetToken) {
                missionGalaxyBitmap?.let { bitmap ->
                    canvas.drawBitmap(bitmap, null, android.graphics.Rect(0, 0, W, H), missionGalaxyBitmapPaint)
                }
            }
        }
        val camHome = sqrt(camX * camX + camY * camY + camZ * camZ) < 1.0
        for (p in planets) {
            if (orbitSimulation != null || !camHome) break
            val pos = planetPos[p.name] ?: continue
            val vx = pos.first - camX
            val vy = pos.second - camY
            val vz = pos.third - camZ
            val dist = sqrt(vx * vx + vy * vy + vz * vz)
            if (dist < 1e-6) continue  // inside/next to the billboard: skip to avoid full-screen texture
            val sz = vx * fX + vy * fY + vz * fZ
            if (sz < 0.05) continue
            val sx = vx * rX + vy * rY + vz * rZ
            val sy = vx * uX + vy * uY + vz * uZ
            val screenX = cx + (focal * sx / sz).toFloat()
            val screenY = cy - (focal * sy / sz).toFloat()
            val rzF = sz.toFloat().coerceIn(0.12f, 6f)
            val bigCap = minOf(W, H) * (if (p.name == "Earth") 0.44f else 0.30f)
            // true-proportional angular size: (R_km / d_km) × focal × gain
            val dKm = dist * 3.086e13
            val rPx = ((p.radiusKm / dKm) * focal * SIZE_GAIN).toFloat().coerceIn(3f, bigCap)
            if (screenX < -rPx - 40 || screenX > W + rPx + 40 || screenY < -rPx - 40 || screenY > H + rPx + 40) continue
            drawPlanet(canvas, screenX, screenY, rPx, p)
        }
        if (orbitSimulation == null && camHome) {
            for (moon in naturalMoonPositions) {
                val vx = moon.position.first - camX
                val vy = moon.position.second - camY
                val vz = moon.position.third - camZ
                val distance = sqrt(vx * vx + vy * vy + vz * vz)
                if (distance < 1e-8) continue
                val sz = vx * fX + vy * fY + vz * fZ
                if (sz < 0.05) continue
                val screenX = cx + (focal * (vx * rX + vy * rY + vz * rZ) / sz).toFloat()
                val screenY = cy - (focal * (vx * uX + vy * uY + vz * uZ) / sz).toFloat()
                if (screenX < -30 || screenX > W + 30 || screenY < -30 || screenY > H + 30) continue
                val apparentRadius = (focal * (moon.target.radiusKm ?: 0.0) / (distance * 3.086e13)).toFloat()
                val radius = apparentRadius.coerceIn(1.2f * density, 5f * density)
                starPaint.color = when (moon.parent) {
                    "Jupiter" -> Color.rgb(235, 189, 132)
                    "Saturn" -> Color.rgb(230, 218, 166)
                    "Mars" -> Color.rgb(231, 142, 108)
                    else -> Color.rgb(185, 202, 228)
                }
                starPaint.alpha = 220
                canvas.drawCircle(screenX, screenY, radius, starPaint)
                labelPaint.alpha = 190
                canvas.drawText(moon.target.name, screenX + radius + 2f * density, screenY, labelPaint)
            }
        }
        if (missionMode) {
            val nowMs = android.os.SystemClock.uptimeMillis()
            if (nowMs - missionPerfLogAtMs >= 3_000L) {
                val frameMs = (System.nanoTime() - missionFrameStartedNs) / 1_000_000.0
                android.util.Log.d("AstrariumMissionPerf",
                    "frame=${"%.1f".format(frameMs)}ms stars=${missionStarsScanned}/${missionStarsViewport} " +
                        "starRender=${"%.1f".format(missionStarRenderMs)}ms galaxies=${missionGalaxyCandidateCount}/${missionDeepFieldGalaxyVisibleCount} " +
                        "galaxyRender=${"%.1f".format(missionGalaxyRenderMs)}ms overlay=${"%.1f".format(missionOverlayRenderMs)}ms " +
                        "quasars=${missionDeepFieldVisibleCount}")
                missionPerfLogAtMs = nowMs
            }
        }
    }

    private fun buildMissionOverlayContent(target: MissionTarget): MissionOverlayContent {
        val hasDistanceEstimate = target.comovingDistancePc != null
        val hasDistanceModel = hasDistanceEstimate && target.apparentMagnitude != null
        val hasSourceCitation = target.sourceProject != null || target.sourceSubjectId != null
        val ratio = target.apparentMagnitude?.let { Math.pow(10.0, ((it - 6.5).coerceAtLeast(0.0)) / 5.0) }
        val surfaceBrightness = when (target.angularSizeKind) {
            "effective" -> effectiveSurfaceBrightness(target.apparentMagnitude, target.angularSizeArcsec)
            "petrosian" -> petrosianMeanSurfaceBrightness(target.apparentMagnitude, target.angularSizeArcsec)
            else -> null
        }
        val surfaceBrightnessLabel = if (target.angularSizeKind == "petrosian") "μₚ" else "μₑ"
        val state = when {
            hasDistanceModel && surfaceBrightness != null && surfaceBrightness <= missionExtendedSourceLimit ->
                "NAKED-EYE VIEW · EXTENDED-SOURCE CANDIDATE · $surfaceBrightnessLabel≈${"%.1f".format(surfaceBrightness)} r-mag/arcsec²"
            hasDistanceModel && surfaceBrightness != null ->
                "NAKED-EYE VIEW · DIFFUSE LIGHT MAY BE TOO FAINT · $surfaceBrightnessLabel≈${"%.1f".format(surfaceBrightness)} r-mag/arcsec²"
            hasDistanceModel -> "NAKED-EYE VANTAGE · EXTENDED-SOURCE VISIBILITY UNKNOWN"
            hasDistanceEstimate -> "TARGET APPROACH · DISTANCE ESTIMATE · NAKED-EYE VISIBILITY UNKNOWN"
            ratio != null -> "DIRECTIONAL ARRIVAL · DISTANCE UNRESOLVED · r-BAND PROXY · ROUTE NOT TO SCALE"
            else -> "DIRECTIONAL ARRIVAL · DISTANCE UNRESOLVED · VISIBILITY UNKNOWN"
        }
        val angularDiameter = target.angularSizeArcsec?.let { arcsec ->
            val factor = target.angularScaleRatio ?: ratio ?: 1.0
            val diameter = "${"%.2f".format(arcsec * 2.0 * factor / 3600.0)}°"
            when (target.angularSizeKind) {
                "effective" -> "2×effective radius≈$diameter"
                "petrosian" -> "2×Petrosian radius≈$diameter"
                else -> "$diameter estimated diameter"
            }
        } ?: "angular size unavailable"
        val sourceLine = if (hasSourceCitation) {
            val project = target.sourceProject?.take(28) ?: "ZOONIVERSE"
            val subject = target.sourceSubjectId?.let { " · SUBJECT ${it.take(24)}" } ?: ""
            val classification = target.sourceClassification?.let { " · TASK ${it.take(32)}" } ?: ""
            "SOURCE · $project$subject$classification"
        } else null
        if (!hasDistanceEstimate) {
            val magnitude = target.apparentMagnitude?.let { "r=${"%.2f".format(it)} integrated · point-source standoff r≈6.5" } ?: "magnitude unavailable"
            val distanceRatio = ratio?.let { "~1/${"%.0f".format(it)} observed distance" } ?: "visibility distance unavailable"
            val detail = "RA ${"%.4f".format(target.raDeg)}°  Dec ${"%+.4f".format(target.decDeg)}°  ·  $magnitude  ·  $distanceRatio  ·  $angularDiameter"
            return MissionOverlayContent(target.startedAtMs, sourceLine, state, null, emptyList(), detail)
        }
        val comovingMpc = target.comovingDistancePc!! / 1_000_000.0
        val luminosityMpc = (target.luminosityDistancePc ?: target.comovingDistancePc!!) / 1_000_000.0
        val arrivalMpc = (target.arrivalStandoffPc ?: 0.0) / 1_000_000.0
        val travelMpc = target.journeyDistancePc / 1_000_000.0
        val estimator = target.redshiftEstimator.orEmpty()
        val usesIMedian = estimator.contains("i-band", true) || estimator.contains("median_i", true)
        val usesMean = estimator.contains("mean", true)
        val redshiftLabel = when {
            target.redshiftKind == "spectroscopic" -> "z_spec"
            usesIMedian -> "z_phot medianᵢ"
            usesMean -> "z_phot mean"
            else -> "z_phot"
        }
        val redshiftInterval = if (target.redshiftLower68 != null && target.redshiftUpper68 != null)
            " [68% ${"%.3f".format(target.redshiftLower68)}–${"%.3f".format(target.redshiftUpper68)}]" else ""
        val transitDetailPrefix = "$redshiftLabel=${"%.3f".format(target.redshift ?: 0.0)}$redshiftInterval · comoving≈${"%.1f".format(comovingMpc)} Mpc · point-source standoff≈${"%.2f".format(arrivalMpc)} Mpc"
        val arrivalDetails = mutableListOf(
            "RA ${"%.4f".format(target.raDeg)}° · Dec ${"%+.4f".format(target.decDeg)}° · $redshiftLabel=${"%.3f".format(target.redshift ?: 0.0)}$redshiftInterval",
            "Comoving≈${"%.1f".format(comovingMpc)} Mpc · D_L≈${"%.1f".format(luminosityMpc)} Mpc · travel≈${"%.1f".format(travelMpc)} Mpc",
            "r=${"%.2f".format(target.apparentMagnitude ?: 0.0)} integrated · point-source standoff≈${"%.2f".format(arrivalMpc)} Mpc",
            if (surfaceBrightness != null)
                "$angularDiameter · $surfaceBrightnessLabel≈${"%.1f".format(surfaceBrightness)} r-mag/arcsec²${if (target.angularSizeKind == "petrosian") " mean within Petrosian radius" else ""}"
            else "$angularDiameter · surface brightness unavailable",
            if (target.angularSizeKind == "effective" && surfaceBrightness != null)
                "Sérsic n≈${"%.1f".format(target.sersicIndex ?: 1.0)} · dark-sky reference≈${"%.1f".format(missionExtendedSourceLimit)} r-mag/arcsec² · r-band proxy"
            else if (target.angularSizeKind == "petrosian" && surfaceBrightness != null)
                "Petrosian-aperture estimate · dark-sky reference≈${"%.1f".format(missionExtendedSourceLimit)} r-mag/arcsec² · sky and profile affect visibility"
            else "Extended-source visibility is approximate · contrast-mapped render"
        )
        if (target.redshiftKind == "photometric" && target.redshiftLower68 != null && target.redshiftUpper68 != null) {
            val lower = target.redshiftLower68
            val upper = target.redshiftUpper68
            val lowerComovingMpc = (comovingDistancePc(lower) ?: target.comovingDistancePc!!) / 1_000_000.0
            val upperComovingMpc = (comovingDistancePc(upper) ?: target.comovingDistancePc!!) / 1_000_000.0
            val pointSourceRatio = target.apparentMagnitude?.let { Math.pow(10.0, ((it - 6.5).coerceAtLeast(0.0)) / 5.0) }
            val standoffRange = pointSourceRatio?.let {
                val nearMpc = lowerComovingMpc * (1.0 + lower) / it
                val farMpc = upperComovingMpc * (1.0 + upper) / it
                " · point-source standoff≈${"%.2f".format(nearMpc)}–${"%.2f".format(farMpc)} Mpc"
            }.orEmpty()
            arrivalDetails.add("68% photo-z range · comoving≈${"%.1f".format(lowerComovingMpc)}–${"%.1f".format(upperComovingMpc)} Mpc$standoffRange")
        }
        return MissionOverlayContent(target.startedAtMs, sourceLine, state, transitDetailPrefix, arrivalDetails, null)
    }

    private fun drawMissionTargetOverlay(canvas: Canvas, cx: Float, cy: Float, focal: Float) {
        val target = missionTarget ?: return
        val content = missionOverlayContent?.takeIf { it.targetStartedAtMs == target.startedAtMs }
            ?: buildMissionOverlayContent(target).also { missionOverlayContent = it }
        val accent = Color.rgb(69, 239, 226)
        val panelWidth = minOf(width * 0.82f, 760f * density)
        val panelLeft = (width - panelWidth) / 2f
        val panelTop = 18f * density
        val hasDistanceEstimate = content.transitDetailPrefix != null
        val hasDistanceModel = target.comovingDistancePc != null && target.apparentMagnitude != null
        val hasSourceCitation = content.sourceLine != null
        val detailStartY = if (hasSourceCitation) 82f else 70f
        val arrivalPanelHeight = maxOf(
            if (hasDistanceModel) 178f else 158f,
            detailStartY + (content.arrivalDetails.size - 1).coerceAtLeast(0) * 16f + 20f
        )
        val panelHeight = (if (missionTravelProgress >= 1.0 && hasDistanceEstimate) arrivalPanelHeight else 108f) * density
        missionOverlayBackgroundPaint.color = Color.argb(190, 3, 10, 20)
        canvas.drawRoundRect(RectF(panelLeft, panelTop, panelLeft + panelWidth, panelTop + panelHeight), 10f * density, 10f * density, missionOverlayBackgroundPaint)
        val title = missionOverlayTitlePaint.apply { color = accent; textSize = 19f * density; typeface = missionUiMediumTypeface }
        val detail = missionOverlayDetailPaint.apply { color = Color.WHITE; alpha = 220; textSize = 9f * density; typeface = missionUiRegularTypeface }
        val textWidth = panelWidth - 28f * density
        fun fitLine(text: String, paint: Paint): String {
            if (paint.measureText(text) <= textWidth) return text
            val ellipsis = "…"
            val availableWidth = textWidth - paint.measureText(ellipsis)
            var low = 0
            var high = text.length
            while (low < high) {
                val mid = (low + high + 1) ushr 1
                if (paint.measureText(text, 0, mid) <= availableWidth) low = mid else high = mid - 1
            }
            return text.substring(0, low).trimEnd() + ellipsis
        }
        val state = if (missionPathCatalogLoading) {
            "PREPARING ROUTE · LOCAL SKY READY · HOLDING AT EARTH"
        } else if (hasDistanceEstimate && !missionDeepFieldGalaxyReady && missionTravelProgress < 1.0) {
            if (missionTravelProgress < missionLocalLegEnd) "DEPARTURE · GAIA STARFIELD · PARALLAX ENHANCED · CATALOG LOADING"
            else "TRANSIT · ${if (target.redshiftKind == "spectroscopic") "SPEC-z" else "PHOTO-z"} ROUTE · DEEP-FIELD GALAXY CATALOG LOADING"
        } else if (missionTravelProgress < 1.0 && hasDistanceEstimate && missionTravelProgress >= missionLocalLegEnd) {
            "TRANSIT · TIME-COMPRESSED ${if (target.redshiftKind == "spectroscopic") "SPEC-z" else "PHOTO-z"} ROUTE · DEEP-FIELD APPROACH"
        } else if (missionTravelProgress < 1.0) {
            if (missionTravelProgress < missionLocalLegEnd) {
                if (hasDistanceEstimate) "DEPARTURE · GAIA STARFIELD · TARGET DISTANCE KNOWN"
                else "DEPARTURE · GAIA STARFIELD · DISTANCE UNRESOLVED"
            }
            else "DIRECTIONAL TRANSIT · DISTANCE UNRESOLVED · ROUTE NOT TO SCALE"
        } else content.arrivalState
        canvas.drawText(fitLine(state, detail), panelLeft + 14f * density, panelTop + 25f * density, detail)
        canvas.drawText(fitLine(target.name.take(80), title), panelLeft + 14f * density, panelTop + 49f * density, title)
        if (hasSourceCitation) {
            val sourceLine = missionOverlaySourcePaint.apply { color = Color.rgb(156, 190, 204); alpha = 225; textSize = 8f * density }
            canvas.drawText(fitLine(content.sourceLine!!, sourceLine), panelLeft + 14f * density, panelTop + 64f * density, sourceLine)
        }
        if (missionTravelProgress >= 1.0) {
            drawMissionGalaxy(canvas, cx, cy, target, focal)
            val missionDetail = missionOverlayArrivalDetailPaint.apply { color = Color.WHITE; alpha = 220; textSize = 8.5f * density }
            if (hasDistanceEstimate) {
                val detailX = panelLeft + 14f * density
                val firstDetailY = if (hasSourceCitation) 82f else 70f
                val detailStep = 16f * density
                for (index in content.arrivalDetails.indices) {
                    canvas.drawText(content.arrivalDetails[index], detailX,
                        panelTop + firstDetailY * density + index * detailStep, missionDetail)
                }
            } else {
                canvas.drawText(content.legacyArrivalDetail ?: "", panelLeft + 14f * density, panelTop + 70f * density, missionDetail)
            }
        } else if (hasDistanceEstimate) {
            val missionDetail = missionOverlayArrivalDetailPaint.apply { color = Color.WHITE; alpha = 220; textSize = 9f * density }
            val detailPrefix = content.transitDetailPrefix ?: ""
            canvas.drawText(
                    "$detailPrefix · transit ${(missionTravelProgress * 100).toInt()}%",
                panelLeft + 14f * density, panelTop + (if (hasSourceCitation) 82f else 70f) * density, missionDetail
            )
        }
        val survey = missionSurveyBitmap
        if (missionTravelProgress >= 1.0 && survey != null && !survey.isRecycled) {
            val side = minOf(width * 0.24f, 320f * density).coerceAtLeast(150f * density)
            val margin = 20f * density
            val right = width - margin
            val bottom = height - margin
            val imageRect = RectF(right - side, bottom - side, right, bottom)
            val card = missionOverlaySurveyCardPaint.apply { color = Color.argb(220, 2, 6, 14) }
            canvas.drawRoundRect(RectF(imageRect.left - 7f * density, imageRect.top - 31f * density, imageRect.right + 7f * density, imageRect.bottom + 7f * density), 8f * density, 8f * density, card)
            val fieldArcsec = target.surveyFieldArcsec ?: 128.0
            val targetDiameterArcsec = (target.angularSizeArcsec ?: 12.0) * 2.0
            val cropFraction = ((targetDiameterArcsec * 2.5) / fieldArcsec).coerceIn(0.22, 0.82)
            val cropSide = (minOf(survey.width, survey.height) * cropFraction).toInt().coerceAtLeast(32)
            val source = Rect(
                (survey.width / 2 - cropSide / 2).coerceAtLeast(0),
                (survey.height / 2 - cropSide / 2).coerceAtLeast(0),
                (survey.width / 2 + cropSide / 2).coerceAtMost(survey.width),
                (survey.height / 2 + cropSide / 2).coerceAtMost(survey.height)
            )
            canvas.drawBitmap(survey, source, imageRect, missionOverlaySurveyImagePaint)
            val caption = missionOverlaySurveyCaptionPaint.apply { color = accent; textSize = 8f * density; typeface = missionUiMediumTypeface }
            val loadedSurveyLabel = missionSurveyLoadedLabel ?: target.surveyLabel
            val surveyName = when {
                loadedSurveyLabel.contains("COSMOS-Web", ignoreCase = true) -> "COSMOS-WEB JWST F444W"
                loadedSurveyLabel.contains("Pan-STARRS", ignoreCase = true) -> "PAN-STARRS DR2"
                loadedSurveyLabel.contains("Legacy Survey", ignoreCase = true) -> "LEGACY DR10"
                else -> "STScI DSS"
            }
            val sourceFieldArcsec = fieldArcsec * cropSide / minOf(survey.width, survey.height)
            val sourcePixelScale = fieldArcsec / minOf(survey.width, survey.height)
            canvas.drawText(
                "$surveyName · EARTH CUTOUT · ${"%.0f".format(sourceFieldArcsec)}″",
                imageRect.left, imageRect.top - 17f * density, caption
            )
            canvas.drawText(
                "${"%.2f".format(sourcePixelScale)}″/PX · SURVEY PIXELS",
                imageRect.left, imageRect.top - 5f * density, caption
            )
        }
        fun fitCaption(text: String, paint: Paint): String {
            val maxWidth = (width - 40f * density).coerceAtLeast(0f)
            if (paint.measureText(text) <= maxWidth) return text
            val ellipsis = "…"
            var low = 0
            var high = text.length
            val available = maxWidth - paint.measureText(ellipsis)
            while (low < high) {
                val mid = (low + high + 1) ushr 1
                if (paint.measureText(text, 0, mid) <= available) low = mid else high = mid - 1
            }
            return text.substring(0, low).trimEnd() + ellipsis
        }
        val hasGalaxyLayer = missionDeepFieldGalaxyReady && missionDeepFieldGalaxies.isNotEmpty()
        if (missionDeepFieldQuasars.isNotEmpty()) {
            val contextLabel = missionOverlayQuasarLabelPaint.apply {
                color = Color.rgb(194, 127, 255); alpha = 210; textSize = 10f * density
                typeface = missionUiMediumTypeface
            }
            val quasarCaption = "$missionDeepFieldCatalogName · REDSHIFT POSITIONS · $missionDeepFieldVisibleCount IN VIEW"
            val baseline = if (hasGalaxyLayer) height - 46f * density else height - 18f * density
            canvas.drawText(fitCaption(quasarCaption, contextLabel), 20f * density, baseline, contextLabel)
        }
        if (hasGalaxyLayer) {
            val contextLabel = missionOverlayGalaxyLabelPaint.apply {
                color = Color.rgb(92, 211, 255); alpha = 210; textSize = 10f * density
                typeface = missionUiMediumTypeface
            }
            val hasTwoMrs = missionDeepFieldGalaxySourceLabel.contains("2MRS ALL-SKY SPECTROSCOPY")
            val hasDesiPhotoZ = missionDeepFieldGalaxySourceLabel.contains("DESI LEGACY SURVEY DR10 PHOTO-Z")
            val footprint = when {
                hasTwoMrs && hasDesiPhotoZ -> "2MRS 65° RADIUS CAP + DESI DR10 PHOTO-z ${"%.1f".format(missionDeepFieldConeRadiusDeg)}° RADIUS CONE"
                hasTwoMrs -> "2MRS SPECTROSCOPY · 65° RADIUS CAP"
                hasDesiPhotoZ -> "DESI DR10 PHOTO-z · ${"%.1f".format(missionDeepFieldConeRadiusDeg)}° RADIUS CONE"
                else -> "$missionDeepFieldGalaxySourceLabel · REDSHIFT POSITIONS"
            }
            val countCaption = "$footprint · $missionDeepFieldGalaxyVisibleCount IN VIEW"
            val depthCue = when {
                missionDeepFieldHasPhotoZDepth -> "PHOTO-z DISTANCES ARE UNCERTAIN · HALOS SHOW 68% RANGE"
                hasTwoMrs -> "SPECTROSCOPIC DISTANCES · MARKER BRIGHTNESS FOLLOWS Ks MAG"
                else -> "REDSHIFT-DERIVED DISTANCES"
            }
            canvas.drawText(fitCaption(countCaption, contextLabel), 20f * density, height - 31f * density, contextLabel)
            canvas.drawText(fitCaption(depthCue, contextLabel), 20f * density, height - 17f * density, contextLabel)
        }
    }

    /** Draw an elliptical Sérsic light profile at the estimated viewing vantage.
     * The catalog effective radius and Sérsic index shape the radial profile;
     * a contrast mapping references an ideal dark-sky surface brightness. */
    private fun drawMissionGalaxy(canvas: Canvas, cx: Float, cy: Float, target: MissionTarget, focal: Float) {
        if (missionGalaxyProfileTargetStartedAtMs != target.startedAtMs ||
            missionGalaxyProfileViewWidth != width || missionGalaxyProfileViewHeight != height) {
            val measuredMagnitude = target.apparentMagnitude
            val measuredAngularSize = target.angularSizeArcsec
            val ratio = measuredMagnitude?.let { Math.pow(10.0, ((it - 6.5).coerceAtLeast(0.0)) / 5.0) }
            val apparentDiameterArcsec = measuredAngularSize?.let { it * 2.0 * (target.angularScaleRatio ?: ratio ?: 1.0) }
            val diameterDegrees = apparentDiameterArcsec?.div(3600.0) ?: 0.0
            val projectedRadius = focal * kotlin.math.tan(Math.toRadians(diameterDegrees / 2.0)).toFloat()
            missionGalaxyProfileRadius = projectedRadius.coerceIn(2.5f, minOf(width, height) * 0.2f)
            missionGalaxyProfileAxisRatio = target.axisRatio?.toFloat()?.coerceIn(0.08f, 1f) ?: 0.65f
            val surfaceBrightness = when (target.angularSizeKind) {
                "effective" -> effectiveSurfaceBrightness(measuredMagnitude, measuredAngularSize)
                "petrosian" -> petrosianMeanSurfaceBrightness(measuredMagnitude, measuredAngularSize)
                else -> null
            }
            val contrastAtEffectiveRadius = surfaceBrightness?.let { Math.pow(10.0, 0.4 * (missionExtendedSourceLimit - it)) } ?: 0.8
            val effectiveAlpha = (255.0 * contrastAtEffectiveRadius / (contrastAtEffectiveRadius + 8.0)).toInt().coerceIn(10, 110)
            val sersic = if (target.angularSizeKind == "effective") target.sersicIndex?.coerceIn(0.3, 8.0) ?: 1.0 else 1.0
            val bn = 2.0 * sersic - 1.0 / 3.0 + 0.009876 / sersic
            val radialColors = IntArray(missionGalaxyProfileRadialStops.size) { index ->
                val fraction = missionGalaxyProfileRadialStops[index].toDouble()
                val intensityRatio = Math.exp(bn * (1.0 - fraction.pow(1.0 / sersic)))
                val alpha = (effectiveAlpha * intensityRatio).toInt().coerceIn(0, 235)
                Color.argb(alpha, 216, 226, 238)
            }
            missionGalaxyProfilePaint.shader = android.graphics.RadialGradient(
                0f, 0f, missionGalaxyProfileRadius, radialColors, missionGalaxyProfileRadialStops, android.graphics.Shader.TileMode.CLAMP
            )
            missionGalaxyProfileTargetStartedAtMs = target.startedAtMs
            missionGalaxyProfileViewWidth = width
            missionGalaxyProfileViewHeight = height
        }
        val radius = missionGalaxyProfileRadius
        val screenAngle = target.positionAngleDeg?.let { paDeg ->
            val ra = Math.toRadians(target.raDeg)
            val dec = Math.toRadians(target.decDeg)
            val pa = Math.toRadians(paDeg)
            val eastX = -sin(ra); val eastY = kotlin.math.cos(ra)
            val northX = -sin(dec) * kotlin.math.cos(ra)
            val northY = -sin(dec) * sin(ra)
            val northZ = kotlin.math.cos(dec)
            val dirX = kotlin.math.cos(pa) * northX + sin(pa) * eastX
            val dirY = kotlin.math.cos(pa) * northY + sin(pa) * eastY
            val dirZ = kotlin.math.cos(pa) * northZ
            val screenX = dirX * rX + dirY * rY + dirZ * rZ
            val screenY = -(dirX * uX + dirY * uY + dirZ * uZ)
            Math.toDegrees(kotlin.math.atan2(screenY, screenX)).toFloat()
        } ?: 0f
        canvas.save()
        canvas.translate(cx, cy)
        canvas.rotate(screenAngle)
        canvas.scale(1f, missionGalaxyProfileAxisRatio)
        canvas.drawCircle(0f, 0f, radius, missionGalaxyProfilePaint)
        canvas.restore()
    }

    private fun drawCrosshair(canvas: Canvas, cx: Float, cy: Float, focal: Float) {
        if (alignMode == "window") return
        val thr = minOf(width, height) * 0.13f
        val thrSq = (thr * thr).toDouble()
        var bestSq = Double.MAX_VALUE
        var bx = 0f
        var by = 0f
        var bn: String? = null
        val home = sqrt(camX * camX + camY * camY + camZ * camZ) < 1.0
        fun consider(nm: String, wx: Double, wy: Double, wz: Double) {
            val vx = wx - camX
            val vy = wy - camY
            val vz = wz - camZ
            val sz = vx * fX + vy * fY + vz * fZ
            if (sz < 0.05) return
            val sx = vx * rX + vy * rY + vz * rZ
            val sy = vx * uX + vy * uY + vz * uZ
            val px = cx + (focal * sx / sz).toFloat()
            val py = cy - (focal * sy / sz).toFloat()
            val d2 = (px - cx).toDouble() * (px - cx) + (py - cy).toDouble() * (py - cy)
            if (d2 < bestSq) {
                bestSq = d2
                bx = px
                by = py
                bn = nm
            }
        }
        val epochYear = stellarEpochYear
        for (l in labels) {
            val position = namedStarPosition(l, epochYear)
            val dvx = position.first - camX
            val dvy = position.second - camY
            val dvz = position.third - camZ
            if (dvx * dvx + dvy * dvy + dvz * dvz < 36.0) consider(l.name, position.first, position.second, position.third)
        }
        destWp?.let { consider(if (it.name.isBlank()) "STAR" else it.name, it.x, it.y, it.z) }
        if (home) for (p in planets) planetPos[p.name]?.let { consider(p.name, it.first, it.second, it.third) }
        if (bn == null || bestSq > thrSq) return
        val nm = bn ?: return
        val cr = 12f * density
        canvas.drawLine(bx - cr, by, bx - cr * 0.4f, by, crossPaint)
        canvas.drawLine(bx + cr * 0.4f, by, bx + cr, by, crossPaint)
        canvas.drawLine(bx, by - cr, bx, by - cr * 0.4f, crossPaint)
        canvas.drawLine(bx, by + cr * 0.4f, bx, by + cr, crossPaint)
        labelPaint.alpha = 235
        canvas.drawText(nm, bx, by - cr - 5f * density, labelPaint)
        labelPaint.alpha = 204
    }

        private fun drawRemoteStars(
        canvas: Canvas, cx: Float, cy: Float, focal: Float,
        fX: Double, fY: Double, fZ: Double,
        rX: Double, rY: Double, rZ: Double,
        uX: Double, uY: Double, uZ: Double
    ) {
        val rs = remoteStars
        val W = canvas.width
        val H = canvas.height
        var i = 0
        val remoteStride = if (missionTarget != null) {
            (((rs.size / 7) + missionRemoteStarFrameBudget - 1) / missionRemoteStarFrameBudget).coerceAtLeast(1)
        } else 1
        val years = stellarEpochYear - 2016.0
        while (i + 7 <= rs.size) {
            val x0 = rs[i].toDouble()
            val y0 = rs[i + 1].toDouble()
            val z0 = rs[i + 2].toDouble()
            val distancePc = sqrt(x0 * x0 + y0 * y0 + z0 * z0).coerceAtLeast(1e-9)
            val ra = kotlin.math.atan2(y0, x0)
            val dec = kotlin.math.asin((z0 / distancePc).coerceIn(-1.0, 1.0))
            val pmRa = rs[i + 5] * (Math.PI / (180.0 * 3600.0 * 1000.0))
            val pmDec = rs[i + 6] * (Math.PI / (180.0 * 3600.0 * 1000.0))
            val ux = x0 / distancePc
            val uy = y0 / distancePc
            val uz = z0 / distancePc
            val speed = Math.hypot(pmRa, pmDec)
            val (x, y, z) = if (speed <= 1e-30) Triple(x0, y0, z0) else {
                val eastX = -kotlin.math.sin(ra)
                val eastY = kotlin.math.cos(ra)
                val northX = -kotlin.math.sin(dec) * kotlin.math.cos(ra)
                val northY = -kotlin.math.sin(dec) * kotlin.math.sin(ra)
                val northZ = kotlin.math.cos(dec)
                val tx = (pmRa * eastX + pmDec * northX) / speed
                val ty = (pmRa * eastY + pmDec * northY) / speed
                val tz = pmDec * northZ / speed
                val angle = speed * years
                val c = kotlin.math.cos(angle)
                val s = kotlin.math.sin(angle)
                Triple(
                    (ux * c + tx * s) * distancePc,
                    (uy * c + ty * s) * distancePc,
                    (uz * c + tz * s) * distancePc
                )
            }
            val vx = x - camX
            val vy = y - camY
            val vz = z - camZ
            val sz = vx * fX + vy * fY + vz * fZ
            if (sz >= 0.05) {
                val dist = sqrt(vx * vx + vy * vy + vz * vz)
                val mApp = rs[i + 3] + 5 * (Math.log10(dist.coerceAtLeast(1e-6)) - 1)
                if (mApp < 9.0) {
                    val px = cx + (focal * (vx * rX + vy * rY + vz * rZ) / sz).toFloat()
                    val py = cy - (focal * (vx * uX + vy * uY + vz * uZ) / sz).toFloat()
                    if (px >= -20 && px <= W + 20 && py >= -20 && py <= H + 20) {
                        val t = (7.0 - mApp).coerceIn(0.0, 9.0)
                        val alpha = (((t / 7.0) * 0.85 + 0.15) * 255).toInt().coerceIn(40, 255)
                        starPaint.color = starColor(rs[i + 4].toDouble())
                        starPaint.alpha = alpha
                        canvas.drawPoint(px, py, starPaint)
                    }
                }
            }
            i += 7 * remoteStride
        }
    }

    fun telemetryJson(): org.json.JSONObject {
        val dec = Math.toDegrees(kotlin.math.asin(fZ.coerceIn(-1.0, 1.0)))
        val ra = (Math.toDegrees(Math.atan2(fY, fX)) + 360.0) % 360.0
        val now = System.currentTimeMillis()
        val atTarget = running && now < pauseUntil && arrivalName != null
        val dest = destWp
        val activeMission = missionTarget
        val warp = Math.pow((curSpeed * 1.0295e8).coerceAtLeast(0.0), 0.3)
        val cal = Calendar.getInstance()
        val clock = "%02d:%02d:%02d".format(
            cal.get(Calendar.HOUR_OF_DAY), cal.get(Calendar.MINUTE), cal.get(Calendar.SECOND)
        )
        return org.json.JSONObject()
            .put("clock", clock)
            .put("lookYaw", lookYaw)
            .put("lookPitch", lookPitch)
            .put("running", running)
            .put("starsLoaded", missionPathStars?.size ?: stars.size)
            .put("timeScale", timeScale.toDouble())
            .put("posX", camX * 3.26156)
            .put("posY", camY * 3.26156)
            .put("posZ", camZ * 3.26156)
            .put("speedC", curSpeed)
            .put("warp", warp)
            .put("headingRa", ra)
            .put("headingDec", dec)
            .put(
                "heading",
                if (atTarget && arrivalName != null) "\u2192 ${arrivalName}" else "RA %.1f\u00b0 DEC %+.1f\u00b0".format(ra, dec)
            )
            .put("targetName", activeMission?.name ?: arrivalName)
            .put("missionTarget", activeMission?.name)
            .put("missionSourceProject", activeMission?.sourceProject)
            .put("missionSourceSubjectId", activeMission?.sourceSubjectId)
            .put("missionSourceImage", activeMission?.sourceImage)
            .put("missionSourceClassification", activeMission?.sourceClassification)
            .put("missionSourceUrl", activeMission?.sourceUrl)
            .put("missionSurveyLabel", activeMission?.surveyLabel)
            .put("missionTravelProgress", missionTravelProgress)
            .put("missionRedshift", activeMission?.redshift ?: org.json.JSONObject.NULL)
            .put("missionRedshiftKind", activeMission?.redshiftKind ?: org.json.JSONObject.NULL)
            .put("missionRedshiftEstimator", activeMission?.redshiftEstimator ?: org.json.JSONObject.NULL)
            .put("missionComovingDistancePc", activeMission?.comovingDistancePc ?: org.json.JSONObject.NULL)
            .put("missionJourneyDistancePc", activeMission?.journeyDistancePc ?: org.json.JSONObject.NULL)
            .put("missionArrivalStandoffPc", activeMission?.arrivalStandoffPc ?: org.json.JSONObject.NULL)
            .put("missionDeepFieldQuasarCount", missionDeepFieldQuasars.size)
            .put("missionDeepFieldVisibleCount", missionDeepFieldVisibleCount)
            .put("missionDeepFieldGalaxyCount", missionDeepFieldGalaxies.size)
            .put("missionDeepFieldGalaxyReady", missionDeepFieldGalaxyReady)
            .put("missionDeepFieldGalaxyVisibleCount", missionDeepFieldGalaxyVisibleCount)
            .put("missionDeepFieldGalaxyCandidateCount", missionGalaxyCandidateCount)
            .put("missionStarRenderMs", missionStarRenderMs)
            .put("missionStarLoopMs", missionStarLoopMs)
            .put("missionStarBatchDrawMs", missionStarBatchDrawMs)
            .put("missionStarsScanned", missionStarsScanned)
            .put("missionStarsViewport", missionStarsViewport)
            .put("missionTrailsRendered", missionTrailsRendered)
            .put("missionGalaxyRenderMs", missionGalaxyRenderMs)
            .put("missionDeepFieldCatalog", missionDeepFieldCatalogName)
            .put("targetConst", arrivalConst)
            .put("destName", dest?.name)
            .put("destConst", dest?.constellation)
            .put("destDistLy", dest?.let { sqrt(it.x * it.x + it.y * it.y + it.z * it.z) * 3.26156 } ?: 0.0)
            .put("homeStage", homeStage)
            .put("wpIndex", wpIndex)
            .put("wpCount", waypoints.size)
            .put("outboundStartMs", outboundStart)
            .put("returnStartMs", returnStart)
            .put("journeyEndMs", journeyEnd)
    }

    fun alignJson(): org.json.JSONObject = org.json.JSONObject()
        .put("mode", alignMode)
        .put("pattern", alignPattern)
        .put("seamY", alignmentSeamY?.let { org.json.JSONArray(it.toList()) })
        .put("seamLine", alignmentSeamLine?.let { org.json.JSONArray(it.toList()) })
        .put("seamPath", alignmentSeamPath?.let { org.json.JSONArray(it.toList()) })
        .put(
            "windows",
            org.json.JSONArray().apply {
                alignWindows.forEach { w ->
                    put(
                        org.json.JSONObject()
                            .put("dir", w.dir)
                            .put("surface", w.surface)
                            .put("yawOffsetDegrees", w.yawOffsetDegrees)
                            .put("quad", org.json.JSONArray(w.quad.toList()))
                    )
                }
            }
        )

    fun isWindowAligned(): Boolean = alignMode == "window" && alignWindows.isNotEmpty()

    private fun windowBasis(dir: String, yawOffsetDegrees: Double = 0.0): Triple<Double, Double, Double> {
        // directions relative to the current travel heading
        val zw = 0.0; var ux = 0.0; var uy = 0.0; var uz = 1.0
        val base = when (dir.uppercase()) {
            "B" -> Triple(-fX, -fY, -fZ)
            "L", "R" -> {
                // horizontal side: f x worldUp
                var sx = fY * 1.0 - fZ * 0.0
                var sy = fZ * 0.0 - fX * 1.0
                var sz2 = fX * 0.0 - fY * 0.0
                var sl = sqrt(sx * sx + sy * sy + sz2 * sz2)
                if (sl < 1e-6) { sx = 1.0; sy = 0.0; sz2 = 0.0; sl = 1.0 }
                if (dir.uppercase() == "L") { sx = -sx; sy = -sy; sz2 = -sz2 }
                Triple(sx / sl, sy / sl, sz2 / sl)
            }
            "U" -> {
                // world up projected perpendicular to f
                val dot = uz * fZ
                var px2 = ux - fX * dot
                var py2 = uy - fY * dot
                var pz2 = uz - fZ * dot
                val pl = sqrt(px2 * px2 + py2 * py2 + pz2 * pz2)
                if (pl < 1e-6) Triple(-fX, -fY, -fZ) else Triple(px2 / pl, py2 / pl, pz2 / pl)
            }
            else -> Triple(fX, fY, fZ)
        }
        if (!yawOffsetDegrees.isFinite() || kotlin.math.abs(yawOffsetDegrees) < 1e-6) return base
        val angle = Math.toRadians(yawOffsetDegrees)
        val c = kotlin.math.cos(angle)
        val s = kotlin.math.sin(angle)
        // Compass offsets increase clockwise: from north (+Y) toward east (+X).
        return Triple(base.first * c + base.second * s, -base.first * s + base.second * c, base.third)
    }

    private fun drawWindow(canvas: Canvas, w: SkyWindow) {
        val q = w.quad
        val xs = floatArrayOf(q[0], q[2], q[4], q[6]).map { it * canvas.width }
        val ys = floatArrayOf(q[1], q[3], q[5], q[7]).map { it * canvas.height }
        val left = xs.min(); val right = xs.max()
        val top = ys.min(); val bot = ys.max()
        val wPx = (right - left).toInt().coerceIn(80, canvas.width)
        val hPx = (bot - top).toInt().coerceIn(60, canvas.height)
        var bmp = windowBmps[w]
        if (bmp == null || bmp.width != wPx || bmp.height != hPx) {
            if (bmp != null) bmp.recycle()
            bmp = android.graphics.Bitmap.createBitmap(wPx, hPx, android.graphics.Bitmap.Config.ARGB_8888)
            windowBmps[w] = bmp
        }
        val b = bmp!!
        b.eraseColor(Color.TRANSPARENT)
        val wf = windowBasis(w.dir, w.yawOffsetDegrees)
        val f = Triple(wf.first, wf.second, wf.third)
        // right = f x worldUp
        var sx = f.second; var sy = -f.first; var sz2 = 0.0
        var sl = sqrt(sx * sx + sy * sy + sz2 * sz2)
        if (sl < 1e-6) { sx = 1.0; sy = 0.0; sl = 1.0 }
        val r = Triple(sx / sl, sy / sl, sz2 / sl)
        val u = Triple(
            r.second * f.third - r.third * f.second,
            r.third * f.first - r.first * f.third,
            r.first * f.second - r.second * f.first
        )
        drawUniverse(
            Canvas(b), wPx / 2f, hPx / 2f,
            minOf(canvas.width, canvas.height) * 0.9f,
            f.first, f.second, f.third,
            r.first, r.second, r.third,
            u.first, u.second, u.third,
            6.5
        )
        drawQuadWarp(canvas, b, xs.toFloatArray(), ys.toFloatArray())
    }

    private fun drawQuadWarp(canvas: Canvas, bmp: android.graphics.Bitmap, xs: FloatArray, ys: FloatArray) {
        // quad: TL, TR, BR, BL — two affine triangles with clip
        val w = bmp.width.toFloat()
        val h = bmp.height.toFloat()
        for (t in 0..1) {
            val path = android.graphics.Path()
            if (t == 0) {
                path.moveTo(xs[0], ys[0]); path.lineTo(xs[1], ys[1]); path.lineTo(xs[2], ys[2])
            } else {
                path.moveTo(xs[0], ys[0]); path.lineTo(xs[2], ys[2]); path.lineTo(xs[3], ys[3])
            }
            path.close()
            val src = floatArrayOf(0f, 0f, w, 0f, w, h)
            val dst = if (t == 0) {
                floatArrayOf(xs[0], ys[0], xs[1], ys[1], xs[2], ys[2])
            } else {
                floatArrayOf(0f, 0f, xs[2] - xs[0], ys[2] - ys[0], xs[3] - xs[0], ys[3] - ys[0])
            }
            val m = android.graphics.Matrix()
            if (t == 0) {
                m.setPolyToPoly(floatArrayOf(0f, 0f, w, 0f, w, h), 0, dst, 0, 3)
            } else {
                m.setPolyToPoly(src, 0, dst, 0, 3)
            }
            canvas.save()
            canvas.clipPath(path)
            canvas.drawBitmap(bmp, m, bmpPaint)
            canvas.restore()
        }
    }

    private fun drawPlanet(canvas: Canvas, x: Float, y: Float, r: Float, p: Planet) {
        if (p.name == "Sun") loadLiveSolarImage()
        val bmp = if (p.name == "Sun" && solarMovieFrames.isNotEmpty()) {
            val frame = ((System.currentTimeMillis() - solarMovieStartedAt) / 100L).toInt() % solarMovieFrames.size
            postInvalidateDelayed(80L)
            solarMovieFrames[frame]
        } else planetBmp[p.bmp + "_globe"] ?: planetBmp[p.bmp]
        if (bmp == null) {
            if (p.name == "Sun") {
                starPaint.shader = android.graphics.RadialGradient(
                    x - r * 0.28f, y - r * 0.30f, r * 1.25f,
                    intArrayOf(0xFFFFF5C2.toInt(), 0xFFFFB02E.toInt(), 0xFFB94216.toInt()),
                    floatArrayOf(0f, 0.68f, 1f), android.graphics.Shader.TileMode.CLAMP
                )
                canvas.drawCircle(x, y, r, starPaint)
                starPaint.shader = null
                return
            }
            starPaint.color = when (p.name) {
                "Sun" -> 0xFFFFC65B.toInt()
                "Mercury" -> 0xFF9CA3AA.toInt()
                "Uranus" -> 0xFF88D8D6.toInt()
                "Neptune" -> 0xFF477BDE.toInt()
                "Pluto" -> 0xFFD1A98A.toInt()
                else -> 0xFFEAD9B0.toInt()
            }
            canvas.drawCircle(x, y, r, starPaint)
            return
        }
        val dst = android.graphics.RectF(x - r, y - r, x + r, y + r)
        canvas.drawBitmap(bmp, null, dst, bmpPaint)
        if (p.ring) {
            ringBmp?.let { ring ->
                canvas.save()
                canvas.rotate(-18f, x, y)
                val rw = r * 4.4f
                val rh = r * 1.6f
                canvas.drawBitmap(ring, null, android.graphics.RectF(x - rw, y - rh, x + rw, y + rh), bmpPaint)
                canvas.restore()
            }
        }
    }

    /** Load NASA/SDO's current flare-sensitive 131 Å image and daily movie off the UI thread. */
    private fun loadLiveSolarImage() {
        val now = System.currentTimeMillis()
        if (solarImageLoadInProgress || now - solarImageRefreshAt < 24 * 60 * 60 * 1000L) return
        solarImageLoadInProgress = true
        solarImageRefreshAt = now
        kotlin.concurrent.thread(name = "sdo-solar-texture", isDaemon = true) {
            var connection: HttpURLConnection? = null
            try {
                connection = (URL("https://sdo.gsfc.nasa.gov/assets/img/latest/latest_1024_0131.jpg").openConnection() as HttpURLConnection).apply {
                    connectTimeout = 8_000
                    readTimeout = 12_000
                    useCaches = false
                }
                connection.inputStream.use { stream ->
                    val decoded = BitmapFactory.decodeStream(stream) ?: return@thread
                    val size = minOf(decoded.width, decoded.height)
                    val left = (decoded.width - size) / 2
                    val top = (decoded.height - size) / 2
                    val square = Bitmap.createBitmap(decoded, left, top, size, size)
                    val globe = makeSolarGlobeTexture(square)
                    if (globe !== square) square.recycle()
                    decoded.recycle()
                    post {
                        planetBmp["sun_globe"]?.recycle()
                        planetBmp["sun_globe"] = globe
                        invalidate()
                    }
                }
                loadSolarDayMovie()
            } catch (e: Exception) {
                android.util.Log.d("StarField3D", "Live SDO image unavailable; keeping the Sun fallback", e)
            } finally {
                connection?.disconnect()
                solarImageLoadInProgress = false
            }
        }
    }

    /** Load the latest complete 24-hour AIA 131 movie, which shows flare evolution. */
    private fun loadSolarDayMovie() {
        val date = LocalDate.now(ZoneOffset.UTC).minusDays(1)
        val dayPath = date.format(DateTimeFormatter.ofPattern("yyyy/MM/dd"))
        val dayName = date.format(DateTimeFormatter.BASIC_ISO_DATE)
        val movieUrl = "https://sdo.gsfc.nasa.gov/assets/img/dailymov/$dayPath/${dayName}_1024_0131.mp4"
        val tempMovie = kotlin.runCatching {
            File.createTempFile("atlas-sdo-", ".mp4", context.cacheDir).also { target ->
                val movieConnection = URL(movieUrl).openConnection() as HttpURLConnection
                try {
                    movieConnection.connectTimeout = 12_000
                    movieConnection.readTimeout = 60_000
                    movieConnection.inputStream.use { input -> target.outputStream().use { output -> input.copyTo(output) } }
                } finally {
                    movieConnection.disconnect()
                }
            }
        }.getOrElse {
            android.util.Log.d("StarField3D", "SDO daily flare movie unavailable", it)
            return
        }
        val frames = ArrayList<Bitmap>()
        val retriever = android.media.MediaMetadataRetriever()
        try {
            retriever.setDataSource(tempMovie.absolutePath)
            val durationUs = (retriever.extractMetadata(android.media.MediaMetadataRetriever.METADATA_KEY_DURATION)?.toLongOrNull() ?: 0L) * 1000L
            val frameCount = (retriever.extractMetadata(android.media.MediaMetadataRetriever.METADATA_KEY_VIDEO_FRAME_COUNT)?.toIntOrNull() ?: 142).coerceIn(1, 180)
            if (durationUs <= 0L) return
            val bitmapParams = android.media.MediaMetadataRetriever.BitmapParams().apply {
                preferredConfig = Bitmap.Config.RGB_565
            }
            val batchSize = 8
            for (start in 0 until frameCount step batchSize) {
                val decodedBatch = retriever.getFramesAtIndex(start, minOf(batchSize, frameCount - start), bitmapParams)
                for (frame in decodedBatch) {
                    val scaled = Bitmap.createScaledBitmap(frame, 256, 256, true)
                    if (scaled !== frame) frame.recycle()
                    frames.add(makeSolarGlobeTexture(scaled))
                    if (scaled !== frames.last()) scaled.recycle()
                }
            }
            if (frames.isNotEmpty()) {
                post {
                    solarMovieFrames.forEach { it.recycle() }
                    solarMovieFrames = frames
                    solarMovieStartedAt = System.currentTimeMillis()
                    planetBmp["sun_globe"]?.recycle()
                    planetBmp["sun_globe"] = frames.first()
                    android.util.Log.i("StarField3D", "Loaded SDO AIA 131 daily flare movie for $dayName (${frames.size} frames)")
                    invalidate()
                }
            }
        } catch (e: Exception) {
            frames.forEach { it.recycle() }
            android.util.Log.d("StarField3D", "Could not decode SDO daily flare movie", e)
        } finally {
            retriever.release()
            tempMovie.delete()
        }
    }

    /** Crop the SDO disk from its square plate and shade its limb into a sphere texture. */
    private fun makeSolarGlobeTexture(source: Bitmap): Bitmap {
        val w = source.width
        val h = source.height
        val pixels = IntArray(w * h)
        source.getPixels(pixels, 0, w, 0, 0, w, h)
        val cx = (w - 1) * 0.5
        val cy = (h - 1) * 0.5
        val radius = minOf(w, h) * 0.475
        for (y in 0 until h) for (x in 0 until w) {
            val nx = (x - cx) / radius
            val ny = (cy - y) / radius
            val rr = nx * nx + ny * ny
            val i = y * w + x
            if (rr >= 1.0) {
                pixels[i] = android.graphics.Color.TRANSPARENT
            } else {
                val nz = kotlin.math.sqrt(1.0 - rr)
                val limb = (0.3 + 0.7 * nz).toFloat()
                val p = pixels[i]
                pixels[i] = android.graphics.Color.argb(255,
                    (android.graphics.Color.red(p) * limb).toInt().coerceIn(0,255),
                    (android.graphics.Color.green(p) * limb).toInt().coerceIn(0,255),
                    (android.graphics.Color.blue(p) * limb).toInt().coerceIn(0,255))
            }
        }
        return Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888).apply { setPixels(pixels, 0, w, 0, 0, w, h) }
    }

    private fun starColor(ci: Double): Int {
        val t = 4600.0 * (1.0 / (0.92 * ci + 1.7) + 1.0 / (0.92 * ci + 0.62))
        val temp = t.coerceIn(1200.0, 40000.0) / 100.0
        val r: Double
        val g: Double
        val b: Double
        if (temp <= 66) {
            r = 255.0
            g = 99.4708025861 * Math.log(temp) - 161.1195681661
        } else {
            r = 329.698727446 * Math.pow(temp - 60, -0.1332047592)
            g = 288.1221695283 * Math.pow(temp - 60, -0.0755148492)
        }
        b = when {
            temp >= 66 -> 255.0
            temp <= 19 -> 0.0
            else -> 138.5177312231 * Math.log(temp - 10) - 305.0447927307
        }
        return Color.rgb(
            ((0.5 + (r / 255.0 - 0.5) * 1.9) * 255).toInt().coerceIn(0, 255),
            ((0.5 + (g / 255.0 - 0.5) * 1.9) * 255).toInt().coerceIn(0, 255),
            ((0.5 + (b / 255.0 - 0.5) * 1.9) * 255).toInt().coerceIn(0, 255)
        )
    }

    companion object {
        private const val MAX_DIM = 4000
        const val TRAVEL_CAP_PC = 2.0
        const val RENDER_MAG = 7.0
        private const val STAY_MS = 20 * 60_000L

        private fun rVisSq(absM: Double, magCut: Double): Double {
            val d = Math.pow(10.0, (magCut - absM) / 5.0 + 1.0)
            return d * d
        }

        // the "father's star" for each nightly featured constellation
        private val FATHER_STAR = mapOf(
            "Cygnus" to "Deneb",
            "Lyra" to "Vega",
            "Ursa Minor" to "Polaris",
            "Ursa Major" to "Alioth",
            "Cassiopeia" to "Schedar",
            "Andromeda" to "Alpheratz",
            "Taurus" to "Aldebaran",
            "Scorpius" to "Antares",
            "Orion" to "Betelgeuse",
            "Pegasus" to "Enif"
        )
    }
}
