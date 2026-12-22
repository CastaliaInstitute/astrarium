package institute.castalia.atlas.player.sky

import org.json.JSONArray
import org.json.JSONObject
import android.content.res.AssetManager
import java.util.Calendar
import java.util.GregorianCalendar
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.TimeUnit
import kotlin.math.pow
import kotlin.math.sqrt
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.cosh
import kotlin.math.sinh
import kotlin.math.abs
import kotlin.math.ceil

/** Lambert transfer and moving-body gravity screening against the solar system. */
object SolarTrajectoryPlanner {
    private const val AU_KM = 149_597_870.7
    private const val MU_SUN_KM3_S2 = 132_712_440_018.0
    private const val MU_EARTH_KM3_S2 = 398_600.4355
    private const val MU_MOON_KM3_S2 = 4_902.8001
    private val planetaryGravity = linkedMapOf(
        "Mercury" to 22_031.86855,
        "Venus" to 324_858.592,
        "Earth" to MU_EARTH_KM3_S2,
        "Moon" to MU_MOON_KM3_S2,
        "Mars" to 42_828.375214,
        "Jupiter" to 126_686_534.911,
        "Saturn" to 37_931_207.8,
        "Uranus" to 5_793_939.3,
        "Neptune" to 6_836_529.0,
        "Pluto" to 975.4
    )
    private const val EXTRA_ENDPOINT_ALTITUDE_KM = 100.0
    private const val INTEGRATION_STEP_SECONDS = 6.0 * 3600.0
    private const val MIN_INTEGRATION_STEP_SECONDS = 0.01
    private const val MAX_INTEGRATION_ATTEMPTS = 500_000
    private const val POSITION_ABSOLUTE_TOLERANCE_KM = 0.5
    private const val POSITION_RELATIVE_TOLERANCE = 1e-11
    private const val VELOCITY_ABSOLUTE_TOLERANCE_KM_S = 1e-7
    private const val VELOCITY_RELATIVE_TOLERANCE = 1e-10
    private const val SHOOTING_TOLERANCE_KM = 1_000.0
    private const val MAX_SHOOTING_ITERATIONS = 3
    private const val CLOSE_APPROACH_REFINEMENT_BAND_KM = 5_000_000.0
    private const val ALTERNATE_BRANCH_RETRY_CLEARANCE_KM = 100_000.0
    private const val SATELLITE_TRAIL_RADIUS_KM = 250_000.0
    private const val SATELLITE_COLLISION_RADIUS_KM = 1.0
    private const val SATELLITE_HERMITE_REFINEMENT_BAND_KM = 10_000.0
    private const val MAX_SATELLITE_INTERVAL_MS = 5 * 60_000L
    private const val CLOSE_EARTH_SATELLITE_RADIUS_KM = 50_000.0
    private const val MAX_CLOSE_EARTH_SATELLITE_INTERVAL_MS = 30_000L
    private const val SATELLITE_TRAIL_GAP_MS = 15 * 60_000L
    private const val MAX_ROUTE_SATELLITE_TRAILS = 2_000
    private const val SATURN_MAIN_RINGS_INNER_KM = 66_900.0
    private const val SATURN_MAIN_RINGS_OUTER_KM = 141_000.0
    private const val SATURN_RING_PLANE_HALF_THICKNESS_KM = 1.0
    private val bodyRadiiKm = linkedMapOf(
        "Sun" to 696_340.0,
        // Use equatorial radii where published as bounding spheres so oblateness
        // cannot make the collision screen smaller than the reference ellipsoid.
        // These are geometric surface bounds, not atmospheric or ring hazard zones.
        "Moon" to 1_738.1,
        "Mercury" to 2_440.53,
        "Venus" to 6_051.8,
        "Earth" to 6_378.1366,
        "Mars" to 3_396.19,
        "Jupiter" to 71_492.0,
        "Saturn" to 60_268.0,
        "Uranus" to 25_559.0,
        "Neptune" to 24_764.0,
        // Pluto is represented by the DE441 system barycenter; 3,350 km covers
        // Pluto's radius plus the maximum Charon-driven barycenter offset.
        "Pluto" to 3_350.0
    )
    private val planets = bodyRadiiKm.keys.filter { it != "Sun" }.toSet() +
        NaturalSatelliteEphemeris.systems.flatMap { it.targets }.filter { it.radiusKm != null }.map { it.name }

    private fun endpointRadiusKm(name: String): Double = bodyRadiiKm[name]
        ?: NaturalSatelliteEphemeris.systems.asSequence().flatMap { it.targets.asSequence() }
            .first { it.name.equals(name, ignoreCase = true) }.radiusKm ?: 0.0

    /** Plan a signed-time visualization. Reverse routes solve an ordinary forward-time
     * dynamical arc with swapped endpoints, then traverse its samples backward. This is
     * not a physical temporal-drive model or an operational reverse-time trajectory. */
    fun planSpacetime(
        originName: String,
        destinationName: String,
        departureEpochMs: Long,
        durationDays: Double,
        timeDirection: Int,
        safetyMarginKm: Double,
        satellites: Satellites,
        trajectoryAssets: AssetManager? = null
    ): JSONObject {
        require(timeDirection == -1 || timeDirection == 1) { "Time direction must be forward or backward." }
        require(durationDays.isFinite() && durationDays in 1.0..3650.0) {
            "Travel duration must be between 1 and 3650 days."
        }
        val result = if (timeDirection > 0) {
            plan(originName, destinationName, departureEpochMs, durationDays, safetyMarginKm,
                satellites, trajectoryAssets = trajectoryAssets, timeDirection = timeDirection)
        } else {
            val earlierEpochMs = departureEpochMs - (durationDays * MILLIS_PER_DAY).toLong()
            require(earlierEpochMs < departureEpochMs) { "Arrival time is outside the supported range." }
            // The force model is integrated forward from the earlier destination state
            // to the later origin state. The resulting worldline is then traversed in reverse.
            plan(destinationName, originName, earlierEpochMs, durationDays, safetyMarginKm,
                satellites, trajectoryAssets = trajectoryAssets, timeDirection = timeDirection)
                .put("origin", originName)
                .put("destination", destinationName)
                .put("departureEpochMs", departureEpochMs)
                .put("arrivalEpochMs", earlierEpochMs)
                .put("durationDays", -durationDays)
        }
        result.put("timeDirection", timeDirection)
            .put("temporalNavigation", JSONObject()
                .put("model", if (timeDirection > 0) "forward_dynamical_transfer" else "reverse_playback_of_forward_dynamical_transfer")
                .put("timeTravelAssumedPossible", timeDirection < 0)
                .put("temporalDriveMechanismSpecified", false)
                .put("travelerProperTimeModelSpecified", false)
                .put("temporalTransitionModelSpecified", false)
                .put("reverseTimeDynamicsSolved", false)
                .put("routeIsContinuous", true)
                .put("onboardTimeAdvances", true)
                .put("environmentEpochIsContinuous", true)
                .put("worldlineContinuityEnforced", false)
                .put("temporalTravelRequiresContinuousWorldline", true)
                .put("collisionScreenUsesChronologicalEphemerides", true)
                .put("warning", if (timeDirection > 0) "Ordinary forward-time transfer model." else
                    "Time travel is assumed possible and must be continuous, but no continuous temporal-drive or traveler proper-time physics is modeled. The displayed backward route is reverse playback of an ordinary forward-time gravity arc solved between the requested endpoints; it does not solve a forward-experiencing traveler's decreasing environment epoch. Collision checks only cover that modeled arc at chronological ephemeris epochs."))
        return result
    }

    fun plan(
        originName: String,
        destinationName: String,
        departureEpochMs: Long,
        durationDays: Double,
        safetyMarginKm: Double,
        satellites: Satellites,
        trajectoryAssets: AssetManager? = null,
        prepareSatelliteArchive: Boolean = true,
        screenSatellites: Boolean = true,
        evaluateNaturalSatellites: Boolean = true,
        preparePlanetaryEphemeris: Boolean = true,
        screenSmallBodies: Boolean = true,
        prepareSmallBodyEphemeris: Boolean = true,
        timeDirection: Int = 1
    ): JSONObject {
        require(originName in planets && destinationName in planets && originName != destinationName) {
            "Choose two different solar-system bodies."
        }
        require(durationDays.isFinite() && durationDays in 1.0..3650.0) {
            "Travel time must be between 1 and 3650 days."
        }
        require(safetyMarginKm.isFinite() && safetyMarginKm in 0.0..1_000_000.0) {
            "Safety margin must be between 0 and 1,000,000 km."
        }

        val durationMs = (durationDays * MILLIS_PER_DAY).toLong()
        val arrivalEpochMs = departureEpochMs + durationMs
        require(arrivalEpochMs > departureEpochMs) { "Arrival time is outside the supported range." }
        val smallBodyFuture = if (screenSmallBodies && prepareSmallBodyEphemeris)
            java.util.concurrent.CompletableFuture.supplyAsync { JplSmallBodyEphemeris.prepareRoute(departureEpochMs, arrivalEpochMs) }
        else null
        val planetaryEphemeris = if (preparePlanetaryEphemeris)
            JplPlanetEphemeris.prepareRoute(departureEpochMs, arrivalEpochMs)
        else JplPlanetEphemeris.coverage(departureEpochMs, arrivalEpochMs)
        val startCalendar = calendarAt(departureEpochMs)
        val endCalendar = calendarAt(arrivalEpochMs)
        val lunarEndpointNames = buildList {
            if (originName == "Earth" || originName == "Moon") add("departure (${originName}-Moon system)")
            if (destinationName == "Earth" || destinationName == "Moon") add("arrival (${destinationName}-Moon system)")
        }
        val lunarEndpointCalendars = buildList {
            if (originName == "Earth" || originName == "Moon") add(startCalendar)
            if (destinationName == "Earth" || destinationName == "Moon") add(endCalendar)
        }
        val lunarEndpointStates = if (evaluateNaturalSatellites && lunarEndpointCalendars.isNotEmpty())
            JplLunarEphemeris.prepareEpochs(lunarEndpointCalendars)
        else emptyList()
        val lunarEndpointCoverageIncomplete = lunarEndpointCalendars.isNotEmpty() &&
            (lunarEndpointStates.size != lunarEndpointCalendars.size || lunarEndpointStates.any { it == null })
        val naturalEndpointNames = buildList {
            if (originName !in bodyRadiiKm) add(originName)
            if (destinationName !in bodyRadiiKm) add(destinationName)
        }
        val naturalEndpointTimes = buildList {
            if (originName !in bodyRadiiKm) add(departureEpochMs)
            if (destinationName !in bodyRadiiKm) add(arrivalEpochMs)
        }
        val naturalEndpointStates = if (naturalEndpointNames.isNotEmpty())
            NaturalSatelliteEphemeris.endpointStates(naturalEndpointNames.zip(naturalEndpointTimes),
                waitMillis = if (preparePlanetaryEphemeris) 12_000L else 1_000L)
        else emptyList()
        val naturalEndpointDynamicsIncomplete = naturalEndpointNames.isNotEmpty()
        fun endpointPosition(name: String, epoch: Long, naturalIndex: Int): Triple<Double, Double, Double>? {
            if (name in bodyRadiiKm) return SolarSystem.heliocentricPositionAu(name, calendarAt(epoch),
                requestLunarData = false, useCachedLunarData = true)
            val state = naturalEndpointStates.getOrNull(naturalIndex) ?: return null
            val kmToAu = 1.0 / AU_KM
            return Triple(state.xKm * kmToAu, state.yKm * kmToAu, state.zKm * kmToAu)
        }
        val startBody = endpointPosition(originName, departureEpochMs, 0)
            ?: return unknown("Departure body has no position vector at this epoch; the selected body may be outside ephemeris coverage.")
        val endBody = endpointPosition(destinationName, arrivalEpochMs, if (originName !in bodyRadiiKm) 1 else 0)
            ?: return unknown("Arrival body has no position vector at this epoch; the selected body may be outside ephemeris coverage.")
        // Place endpoints above the local surface in the direction away from their parent body.
        // For planets the parent is the Sun; for moons it is the catalogued primary.
        val launch = endpointOffset(originName, startBody, departureEpochMs,
            endpointRadiusKm(originName) + safetyMarginKm + EXTRA_ENDPOINT_ALTITUDE_KM)
        val arrival = endpointOffset(destinationName, endBody, arrivalEpochMs,
            endpointRadiusKm(destinationName) + safetyMarginKm + EXTRA_ENDPOINT_ALTITUDE_KM)
        val durationSeconds = durationDays * 86400.0
        var lambertBranch = "short_way"
        var lambertVelocity = solveLambert(launch, arrival, durationSeconds, longWay = false)
            ?: return unknown("No converged Sun-centered Lambert transfer exists for these endpoints and travel time.")
        val roughPath = integratePlanetaryGravity(launch, lambertVelocity, departureEpochMs, durationSeconds)
            ?: return unknown("Could not build a preliminary route for natural-moon gravity coverage.")
        val preliminaryApproaches = approximateBodyApproaches(roughPath.path, safetyMarginKm)
        var preliminaryMoonScreen = if (evaluateNaturalSatellites) screenNaturalMoons(
            roughPath.path, preliminaryApproaches, departureEpochMs, arrivalEpochMs, safetyMarginKm
        ) else MoonScreen()
        fun preliminaryRisk(approaches: List<Approach>, moonScreen: MoonScreen): Pair<Int, Double> {
            val clearances = approaches.map { it.clearanceKm } + moonScreen.minimumClearanceKm
            return (approaches.count { it.clearanceKm <= 0.0 } + moonScreen.collisionCount) to
                (clearances.filter { it.isFinite() }.minOrNull() ?: Double.POSITIVE_INFINITY)
        }
        val shortWayRisk = preliminaryRisk(preliminaryApproaches, preliminaryMoonScreen)
        var longWayEvaluated = false
        var longWayCollisionCount: Int? = null
        var longWayClearanceKm: Double? = null
        var branchSelectionReason = "short_way_clearance_above_retry_band"
        if (shortWayRisk.first > 0 || shortWayRisk.second <= ALTERNATE_BRANCH_RETRY_CLEARANCE_KM) {
            longWayEvaluated = true
            branchSelectionReason = "long_way_unavailable_or_short_way_ranked_better"
            val longWayVelocity = solveLambert(launch, arrival, durationSeconds, longWay = true)
            val longWayPath = longWayVelocity?.let { integratePlanetaryGravity(launch, it, departureEpochMs, durationSeconds) }
            if (longWayVelocity != null && longWayPath != null) {
                val longWayApproaches = approximateBodyApproaches(longWayPath.path, safetyMarginKm)
                val longWayMoonScreen = if (evaluateNaturalSatellites) screenNaturalMoons(
                    longWayPath.path, longWayApproaches, departureEpochMs, arrivalEpochMs, safetyMarginKm
                ) else MoonScreen()
                val longWayRisk = preliminaryRisk(longWayApproaches, longWayMoonScreen)
                longWayCollisionCount = longWayRisk.first
                longWayClearanceKm = longWayRisk.second.takeIf { it.isFinite() }
                if (longWayRisk.first < shortWayRisk.first ||
                    (longWayRisk.first == shortWayRisk.first && longWayRisk.second > shortWayRisk.second)) {
                    lambertBranch = "long_way"
                    branchSelectionReason = if (longWayRisk.first < shortWayRisk.first)
                        "long_way_reduces_preliminary_collisions" else "long_way_improves_preliminary_clearance"
                    lambertVelocity = longWayVelocity
                    preliminaryMoonScreen = longWayMoonScreen
                }
            }
        }
        var transfer = correctTransfer(launch, arrival, lambertVelocity, departureEpochMs, durationSeconds,
            preliminaryMoonScreen.gravitySources)
            ?: return unknown("Planetary-gravity integration or endpoint correction could not meet its numerical error tolerance.")
        var lunarRouteCalendars = emptyList<Calendar>()
        var lunarRouteStates = emptyList<JplLunarEphemeris.State?>()
        var preparedLunarRouteDays = emptySet<Long>()
        for (coveragePass in 0 until 2) {
            lunarRouteCalendars = lunarEncounterCalendars(transfer.integration.path)
            val routeDays = lunarRouteCalendars.map { Math.floorDiv(it.timeInMillis, MILLIS_PER_DAY.toLong()) }.toSet()
            if (routeDays == preparedLunarRouteDays) break
            lunarRouteStates = if (evaluateNaturalSatellites && lunarRouteCalendars.isNotEmpty())
                JplLunarEphemeris.prepareEpochs(lunarRouteCalendars)
            else lunarRouteCalendars.map { JplLunarEphemeris.cachedStateAt(it) }
            preparedLunarRouteDays = routeDays
            // Re-shoot after near-Earth lunar days load so the Moon position and
            // Earth-Moon barycenter correction participate in the trajectory.
            if (evaluateNaturalSatellites && lunarRouteStates.any { it != null }) {
                transfer = correctTransfer(launch, arrival, lambertVelocity, departureEpochMs, durationSeconds,
                    preliminaryMoonScreen.gravitySources)
                    ?: return unknown("Could not re-correct the transfer using the loaded Earth-Moon ephemeris.")
            }
        }
        // Coverage is reported for the corrected path. Do not trigger more requests
        // here: an unseen date must remain an explicit coverage gap for this result.
        lunarRouteCalendars = lunarEncounterCalendars(transfer.integration.path)
        lunarRouteStates = lunarRouteCalendars.map { JplLunarEphemeris.cachedStateAt(it) }
        val lunarRouteCoverageIncomplete = lunarRouteStates.any { it == null }
        val initialVelocity = transfer.velocityKmS
        val integration = transfer.integration
        val trajectory = integration.path
        fun endpointBodyVelocity(name: String, epochMs: Long, naturalIndex: Int): Vec3? {
            if (name in bodyRadiiKm) return bodyVelocityKmS(name, epochMs)
            val state = naturalEndpointStates.getOrNull(naturalIndex) ?: return null
            return Vec3(state.vxKmS, state.vyKmS, state.vzKmS)
        }
        val departureBodyVelocity = endpointBodyVelocity(originName, departureEpochMs, 0)
        val arrivalBodyVelocity = endpointBodyVelocity(destinationName, arrivalEpochMs,
            if (originName !in bodyRadiiKm) 1 else 0)
        val departureRelativeSpeed = departureBodyVelocity?.let { norm(trajectory.first().velocity - it) }
        val arrivalRelativeSpeed = arrivalBodyVelocity?.let { norm(trajectory.last().velocity - it) }
        val satelliteEpochs = if (screenSatellites) satelliteScreenEpochs(trajectory, departureEpochMs, arrivalEpochMs) else emptyList()
        if (prepareSatelliteArchive && screenSatellites) {
            satellites.prepareTrajectoryTimes(satelliteEpochs.map(::calendarAt))
        }
        val approaches = JSONArray()
        var collisionCount = 0
        var minimumClearance = Double.POSITIVE_INFINITY
        var closestBody = ""
        val closestByBody = ArrayList<Approach>()

        for ((body, radiusKm) in bodyRadiiKm) {
            var best = Approach(body, Double.POSITIVE_INFINITY, departureEpochMs)
            for (step in 0 until trajectory.lastIndex) {
                val from = trajectory[step]
                val to = trajectory[step + 1]
                val bodyFrom = (bodyPosition(body, from.epochMs) ?: continue) * AU_KM
                val bodyTo = (bodyPosition(body, to.epochMs) ?: continue) * AU_KM
                val relativeFrom = from.position - bodyFrom
                val relativeTo = to.position - bodyTo
                val relativeDelta = relativeTo - relativeFrom
                val denominator = dot(relativeDelta, relativeDelta)
                val fraction = if (denominator > 0.0) (-dot(relativeFrom, relativeDelta) / denominator).coerceIn(0.0, 1.0) else 0.0
                var distanceKm = norm(relativeFrom + relativeDelta * fraction)
                var bestFraction = fraction
                if (distanceKm <= radiusKm + safetyMarginKm + CLOSE_APPROACH_REFINEMENT_BAND_KM ||
                    segmentMayContainEncounter(body, from, to, radiusKm + safetyMarginKm)) {
                    val refined = minimizeRelativeDistance(body, from, to)
                    if (refined.second < distanceKm) {
                        bestFraction = refined.first
                        distanceKm = refined.second
                    }
                }
                if (distanceKm < best.distanceKm) {
                    val time = from.epochMs + ((to.epochMs - from.epochMs) * bestFraction).toLong()
                    best = Approach(body, distanceKm, time)
                }
            }
            val clearance = best.distanceKm - radiusKm - safetyMarginKm
            if (clearance < minimumClearance) {
                minimumClearance = clearance
                closestBody = body
            }
            if (clearance <= 0.0) collisionCount++
            closestByBody.add(best.copy(clearanceKm = clearance))
        }
        val saturnRingScreen = screenSaturnMainRings(trajectory, safetyMarginKm)
        closestByBody.sortedBy { it.clearanceKm }.forEach { approach ->
            approaches.put(JSONObject()
                .put("body", approach.body)
                .put("distanceKm", approach.distanceKm)
                .put("clearanceKm", approach.clearanceKm)
                .put("epochMs", approach.epochMs)
                .put("collision", approach.clearanceKm <= 0.0))
        }

        val moonScreen = if (evaluateNaturalSatellites)
            screenNaturalMoons(trajectory, closestByBody, departureEpochMs, arrivalEpochMs, safetyMarginKm)
        else MoonScreen()
        for (i in 0 until moonScreen.approaches.length()) approaches.put(moonScreen.approaches.getJSONObject(i))
        if (moonScreen.minimumClearanceKm < minimumClearance) {
            minimumClearance = moonScreen.minimumClearanceKm
            closestBody = moonScreen.closestBody
        }
        val smallBodyCoverage = if (smallBodyFuture != null) {
            runCatching { smallBodyFuture.get(50, TimeUnit.SECONDS) }
                .getOrElse { JplSmallBodyEphemeris.coverage(departureEpochMs, arrivalEpochMs) }
        } else if (screenSmallBodies) JplSmallBodyEphemeris.coverage(departureEpochMs, arrivalEpochMs)
        else JplSmallBodyEphemeris.Coverage(emptyList(), JplSmallBodyEphemeris.targets.map { it.name }, departureEpochMs, arrivalEpochMs)
        val smallBodyScreen = if (screenSmallBodies)
            evaluateSmallBodies(trajectory, departureEpochMs, arrivalEpochMs, safetyMarginKm, smallBodyCoverage)
        else SmallBodyScreen(coverageIncomplete = true)
        for (i in 0 until smallBodyScreen.approaches.length()) approaches.put(smallBodyScreen.approaches.getJSONObject(i))
        if (smallBodyScreen.minimumClearanceKm < minimumClearance) {
            minimumClearance = smallBodyScreen.minimumClearanceKm
            closestBody = smallBodyScreen.closestBody
        }

        val recordedSpacecraft = trajectoryAssets?.let { RecordedSpacecraftEphemeris.load(it, departureEpochMs, arrivalEpochMs) }
        val spacecraftApproaches = JSONArray()
        var spacecraftCollisionCount = 0
        var spacecraftCoverageIncomplete = recordedSpacecraft == null
        recordedSpacecraft?.let { archive ->
            spacecraftCoverageIncomplete = archive.unavailable.isNotEmpty() || archive.tracks.isEmpty()
            for (history in archive.tracks) {
                var bestDistance = Double.POSITIVE_INFINITY
                var bestEpoch = departureEpochMs
                val routeStart = trajectory.first().epochMs
                val routeStop = trajectory.last().epochMs
                val overlapStart = maxOf(routeStart, history.samples.first().epochMs)
                val overlapStop = minOf(routeStop, history.samples.last().epochMs)
                var historyCoverageComplete = history.samples.first().epochMs <= routeStart &&
                    history.samples.last().epochMs >= routeStop
                val commonEpochs = java.util.TreeSet<Long>()
                trajectory.asSequence().map { it.epochMs }.filter { it in overlapStart..overlapStop }.forEach(commonEpochs::add)
                history.samples.asSequence().map { it.epochMs }.filter { it in overlapStart..overlapStop }.forEach(commonEpochs::add)
                val epochs = commonEpochs.toList()
                for (step in 0 until epochs.lastIndex) {
                    val fromEpoch = epochs[step]
                    val toEpoch = epochs[step + 1]
                    val a = recordedPositionAt(history, fromEpoch)
                    val b = recordedPositionAt(history, toEpoch)
                    if (a == null || b == null || toEpoch - fromEpoch > history.cadenceMs * 1.5) {
                        historyCoverageComplete = false
                        continue
                    }
                    val vehicleFrom = trajectoryPositionAt(trajectory, fromEpoch) * AU_KM
                    val vehicleTo = trajectoryPositionAt(trajectory, toEpoch) * AU_KM
                    val relativeFrom = vehicleFrom - a
                    val relativeDelta = (vehicleTo - b) - relativeFrom
                    val denom = dot(relativeDelta, relativeDelta)
                    val fraction = if (denom > 0.0) (-dot(relativeFrom, relativeDelta) / denom).coerceIn(0.0, 1.0) else 0.0
                    val distance = norm(relativeFrom + relativeDelta * fraction)
                    if (distance < bestDistance) {
                        bestDistance = distance
                        bestEpoch = fromEpoch + ((toEpoch - fromEpoch) * fraction).toLong()
                    }
                }
                if (!historyCoverageComplete) spacecraftCoverageIncomplete = true
                if (bestDistance.isFinite()) {
                    val clearance = bestDistance - safetyMarginKm - SATELLITE_COLLISION_RADIUS_KM
                    spacecraftApproaches.put(JSONObject().put("spacecraft", history.label).put("trajectoryId", history.id)
                        .put("distanceKm", bestDistance).put("clearanceKm", clearance).put("epochMs", bestEpoch)
                        .put("collision", clearance <= 0.0))
                    if (clearance <= 0.0) spacecraftCollisionCount++
                    if (clearance < minimumClearance) { minimumClearance = clearance; closestBody = history.label }
                    approaches.put(JSONObject().put("body", history.label).put("distanceKm", bestDistance)
                        .put("clearanceKm", clearance).put("epochMs", bestEpoch).put("collision", clearance <= 0.0))
                } else spacecraftCoverageIncomplete = true
            }
        }

        val track = JSONArray()
        val satelliteTracks = JSONArray()
        var satelliteCoverageCount = 0
        var satelliteRecordCount = 0
        val satelliteBest = LinkedHashMap<String, Approach>()
        val satelliteCollisionIds = HashSet<String>()
        val lastSatellitePositions = HashMap<String, SatellitePositionSample>()
        val satelliteHistories = LinkedHashMap<String, MutableList<JSONObject>>()
        val satelliteCoverageStates = LinkedHashMap<String, Int>()
        val satelliteSamplesSeen = HashSet<Long>()
        val satelliteCoveredEpochs = HashSet<Long>()
        fun evaluateSatelliteSample(time: Long): List<SatelliteState> {
            if (!screenSatellites || !satelliteSamplesSeen.add(time)) return emptyList()
            val sampleCalendar = calendarAt(time)
            val archiveState = satellites.trajectoryCoverage(sampleCalendar)
            satelliteCoverageStates[archiveState.state] = (satelliteCoverageStates[archiveState.state] ?: 0) + 1
            val states = satellites.trajectoryStates(sampleCalendar, requestArchive = false)
            if (states.isNotEmpty()) satelliteCoverageCount++
            if (archiveState.state == "available" && states.isNotEmpty()) {
                satelliteCoveredEpochs.add(time)
            }
            satelliteRecordCount = maxOf(satelliteRecordCount, states.size)
            val point = trajectoryPositionAt(trajectory, time)
            val earth = earthPositionAu(time)
            val earthVelocity = bodyVelocityKmS("Earth", time)
            val vehicleVelocity = trajectoryVelocityAt(trajectory, time)
            for (state in states) {
                val satelliteEphemeris = satelliteHeliocentricState(state, earth, earthVelocity)
                val satellitePosition = satelliteEphemeris.positionAu
                val distance = distanceKm(point, satellitePosition)
                val clearance = distance - safetyMarginKm - SATELLITE_COLLISION_RADIUS_KM
                val previous = lastSatellitePositions[state.noradId]
                if (previous != null) {
                    val intervalMs = time - previous.epochMs
                    if (intervalMs in 1..MAX_SATELLITE_INTERVAL_MS) {
                        val relativeFrom = (previous.vehicleAu - previous.satelliteAu) * AU_KM
                        val relativeTo = (point - satellitePosition) * AU_KM
                        val relativeVelocityFrom = previous.vehicleVelocityKmS - previous.satelliteVelocityKmS
                        val relativeVelocityTo = vehicleVelocity - satelliteEphemeris.velocityKmS
                        val relativeDelta = relativeTo - relativeFrom
                        val chordDenominator = dot(relativeDelta, relativeDelta)
                        val chordFraction = if (chordDenominator > 0.0)
                            (-dot(relativeFrom, relativeDelta) / chordDenominator).coerceIn(0.0, 1.0) else 0.0
                        val chordDistance = norm(relativeFrom + relativeDelta * chordFraction)
                        val arcMotionBoundKm = distanceKm(previous.vehicleAu, point) +
                            distanceKm(previous.satelliteAu, satellitePosition)
                        val (fraction, intervalDistance) = if (chordDistance <= safetyMarginKm +
                            SATELLITE_COLLISION_RADIUS_KM + SATELLITE_HERMITE_REFINEMENT_BAND_KM ||
                            chordDistance - arcMotionBoundKm <= safetyMarginKm + SATELLITE_COLLISION_RADIUS_KM) {
                            minimizeHermiteDistance(relativeFrom, relativeVelocityFrom, relativeTo,
                                relativeVelocityTo, intervalMs / 1000.0)
                        } else chordFraction to chordDistance
                        val intervalClearance = intervalDistance - safetyMarginKm - SATELLITE_COLLISION_RADIUS_KM
                        val closestEpoch = previous.epochMs + (intervalMs * fraction).toLong()
                        val elementAgeHours = maxOf(
                            kotlin.math.abs(closestEpoch - previous.elementEpochMs),
                            kotlin.math.abs(closestEpoch - state.elementEpochMs)
                        ) / 3_600_000.0
                        val prior = satelliteBest[state.noradId]
                        if (prior == null || intervalClearance < prior.clearanceKm) {
                            satelliteBest[state.noradId] = Approach(state.name, intervalDistance, closestEpoch,
                                intervalClearance, elementAgeHours,
                                if (previous.elementSource == state.elementSource) state.elementSource
                                else "mixed element sources: ${previous.elementSource}; ${state.elementSource}")
                        }
                        if (intervalClearance <= 0.0) satelliteCollisionIds.add(state.noradId)
                        if (intervalClearance < minimumClearance) {
                            minimumClearance = intervalClearance
                            closestBody = "Satellite ${state.name}"
                        }
                    }
                }
                lastSatellitePositions[state.noradId] = SatellitePositionSample(
                    time, point, satellitePosition, vehicleVelocity, satelliteEphemeris.velocityKmS,
                    state.elementEpochMs, state.elementSource
                )
                if (distance <= SATELLITE_TRAIL_RADIUS_KM &&
                    (state.noradId in satelliteHistories || satelliteHistories.size < MAX_ROUTE_SATELLITE_TRAILS)) {
                    satelliteHistories.getOrPut(state.noradId) { ArrayList() }.add(JSONObject()
                        .put("epochMs", time).put("xAu", satellitePosition.x)
                        .put("yAu", satellitePosition.y).put("zAu", satellitePosition.z))
                }
                val prior = satelliteBest[state.noradId]
                if (prior == null || clearance < prior.clearanceKm) {
                    satelliteBest[state.noradId] = Approach(state.name, distance, time, clearance,
                        kotlin.math.abs(time - state.elementEpochMs) / 3_600_000.0, state.elementSource)
                }
                if (clearance < minimumClearance) {
                    minimumClearance = clearance
                    closestBody = "Satellite ${state.name}"
                }
                if (clearance <= 0.0) satelliteCollisionIds.add(state.noradId)
            }
            return states
        }
        for (i in 0..64) {
            val f = i / 64.0
            val time = departureEpochMs + (durationMs * f).toLong()
            val point = trajectoryPositionAt(trajectory, time)
            val bodyPositions = JSONObject()
            bodyRadiiKm.keys.forEach { body ->
                bodyPosition(body, time)?.let { bodyPositions.put(body, JSONArray().put(it.x).put(it.y).put(it.z)) }
            }
            track.put(JSONObject()
                .put("epochMs", time)
                .put("xAu", point.x)
                .put("yAu", point.y)
                .put("zAu", point.z)
                .put("bodies", bodyPositions))
        }
        satelliteEpochs.forEach(::evaluateSatelliteSample)
        val satelliteCollisionCount = satelliteCollisionIds.size
        satelliteHistories.forEach { (noradId, unsortedPoints) ->
            val points = unsortedPoints.sortedBy { it.optLong("epochMs") }
            val segments = JSONArray()
            var segment = JSONArray()
            var previousEpoch: Long? = null
            fun flushSegment() {
                if (segment.length() >= 2) segments.put(segment)
                segment = JSONArray()
            }
            points.forEach { point ->
                val epoch = point.optLong("epochMs")
                if (previousEpoch != null && epoch - (previousEpoch ?: epoch) > SATELLITE_TRAIL_GAP_MS) flushSegment()
                segment.put(point)
                previousEpoch = epoch
            }
            flushSegment()
            if (segments.length() > 0) {
                val name = satelliteBest[noradId]?.body ?: "NORAD $noradId"
                satelliteTracks.put(JSONObject().put("name", name).put("noradId", noradId)
                    .put("segments", segments).put("sampleCount", points.size))
            }
        }
        val orderedSatelliteTimes = satelliteSamplesSeen.sorted()
        val satelliteCoveredIntervals = orderedSatelliteTimes.zipWithNext().count { (a, b) ->
            a in satelliteCoveredEpochs && b in satelliteCoveredEpochs
        }
        val satelliteCoverageIncomplete = screenSatellites && satelliteCoveredIntervals < (orderedSatelliteTimes.size - 1).coerceAtLeast(0)

        return JSONObject()
            .put("status", when {
            timeDirection < 0 -> "hypothetical_reverse_playback_incomplete"
            collisionCount > 0 || satelliteCollisionCount > 0 || moonScreen.collisionCount > 0 || smallBodyScreen.collisionCount > 0 || spacecraftCollisionCount > 0 -> "collision_detected"
            arrivalMissDistanceKm(trajectory, arrival) > SHOOTING_TOLERANCE_KM -> "transfer_miss"
            !planetaryEphemeris.complete || lunarEndpointCoverageIncomplete || lunarRouteCoverageIncomplete || naturalEndpointDynamicsIncomplete || moonScreen.coverageIncomplete || preliminaryMoonScreen.gravityIncomplete || satelliteCoverageIncomplete || smallBodyScreen.coverageIncomplete || spacecraftCoverageIncomplete || saturnRingScreen.coverageIncomplete -> "incomplete_coverage"
            else -> "no_modeled_collision_detected"
        })
            .put("lambertBranch", lambertBranch)
            .put("lambertBranchEvaluation", JSONObject()
                .put("selected", lambertBranch)
                .put("longWayEvaluated", longWayEvaluated)
                .put("selectionReason", branchSelectionReason)
                .put("retryClearanceThresholdKm", ALTERNATE_BRANCH_RETRY_CLEARANCE_KM)
                .put("shortWayPreliminaryCollisionCount", shortWayRisk.first)
                .put("shortWayPreliminaryClearanceKm", shortWayRisk.second.takeIf { it.isFinite() } ?: JSONObject.NULL)
                .put("longWayPreliminaryCollisionCount", longWayCollisionCount ?: JSONObject.NULL)
                .put("longWayPreliminaryClearanceKm", longWayClearanceKm ?: JSONObject.NULL))
            .put("coverage", "incomplete")
            .put("model", "Sun, planet, Earth-Moon, and covered major natural-moon point-mass gravity; zero-revolution short-way/long-way Lambert branch selected using preliminary planet and listed-moon clearance, then endpoint-corrected; adaptive RK4 step-doubling; DE441 vectors where downloaded, compact approximate positions for Mercury through Neptune only; missing Pluto vectors omit Pluto gravity")
            .put("planetaryEphemeris", JSONObject()
                .put("source", planetaryEphemeris.source)
                .put("complete", planetaryEphemeris.complete)
                .put("startEpochMs", planetaryEphemeris.startEpochMs)
                .put("stopEpochMs", planetaryEphemeris.stopEpochMs)
                .put("sampleCadenceDays", 1)
                .put("samplesPerAvailableBody", planetaryEphemeris.samplesPerBody)
                .put("bodyCount", planetaryEphemeris.availableBodies.size + planetaryEphemeris.missingBodies.size)
                .put("availableBodies", JSONArray(planetaryEphemeris.availableBodies))
                .put("missingBodies", JSONArray(planetaryEphemeris.missingBodies))
                .put("fallback", "Compact JPL approximate elements for Mercury through Neptune; Pluto has no fallback and its gravity is omitted when the DE441 system-barycenter vector is missing")
                .put("outerPlanetCenters", "DE441 system barycenters are used for Mars, outer planets, and Pluto; covered major-moon offsets are used to shift the parent gravity center where available"))
            .put("lunarEndpointEphemeris", JSONObject()
                .put("source", when {
                    lunarEndpointCalendars.isEmpty() && naturalEndpointNames.isEmpty() -> "not_requested"
                    lunarEndpointStates.size != lunarEndpointCalendars.size -> "JPL Horizons vectors not fully prepared"
                    else -> "JPL Horizons vectors"
                })
                .put("endpointNames", JSONArray(lunarEndpointNames))
                .put("requestedEndpoints", lunarEndpointCalendars.size)
                .put("availableEndpoints", lunarEndpointStates.count { it != null })
                .put("coverageIncomplete", lunarEndpointCoverageIncomplete || lunarRouteCoverageIncomplete || naturalEndpointStates.any { it == null })
                .put("nearEarthRouteDays", lunarRouteCalendars.size)
                .put("availableNearEarthRouteDays", lunarRouteStates.count { it != null })
                .put("nearEarthRouteCoverageIncomplete", lunarRouteCoverageIncomplete)
                .put("nearEarthRouteEpochs", JSONArray(lunarRouteCalendars.map { it.timeInMillis }))
                .put("naturalSatelliteEndpoints", JSONArray(naturalEndpointNames))
                .put("naturalSatelliteAvailableEndpoints", naturalEndpointStates.count { it != null })
                .put("naturalSatelliteSource", if (naturalEndpointNames.isEmpty()) "not_requested" else "JPL Horizons heliocentric vectors")
                .put("naturalSatelliteEndpointDynamicsIncomplete", naturalEndpointDynamicsIncomplete)
                .put("naturalSatelliteEndpointDynamicsNote", if (naturalEndpointDynamicsIncomplete) "Selected moon gravity is integrated only where a covered close-encounter ephemeris and gravitational parameter are available; powered departure/capture are not integrated" else "not_applicable")
                .put("fallback", "Earth's Moon uses compact lunar elements when Horizons data are unavailable; other natural moon endpoints require an in-kernel JPL Horizons vector"))
            .put("dynamics", JSONObject()
                .put("gravitySources", JSONArray(listOf("Sun") + planetaryGravity.keys + preliminaryMoonScreen.gravitySources.map { it.target.name }))
                .put("method", "Newtonian point-mass acceleration from time-dependent body positions, including covered close-encounter states for major natural moons")
                .put("muUnits", "km^3/s^2")
                .put("collisionRadiusFloor", "gravity is softened inside each body's physical radius; clearance checks still flag intersection")
                .put("planetaryPerturbations", true)
                .put("naturalMoonPerturbations", preliminaryMoonScreen.gravitySources.map { it.target.name }.distinct().sorted())
                .put("naturalMoonGravityIncomplete", preliminaryMoonScreen.gravityIncomplete))
            .put("endpointCorrection", JSONObject()
                .put("method", "finite-difference single shooting using the same adaptive planetary-gravity integrator")
                .put("initialGuess", "zero-revolution $lambertBranch Sun-centered Lambert solution")
                .put("endpointGeometry", "Selected-body surface clearance is measured along the local radial direction away from its parent body; launch and capture are still instantaneous and are not locally propagated")
                .put("iterations", transfer.iterations)
                .put("initialLambertMissDistanceKm", transfer.initialMissKm)
                .put("finalMissDistanceKm", arrivalMissDistanceKm(trajectory, arrival))
                .put("toleranceKm", SHOOTING_TOLERANCE_KM)
                .put("converged", arrivalMissDistanceKm(trajectory, arrival) <= SHOOTING_TOLERANCE_KM))
            .put("endpointKinematics", JSONObject()
                .put("departureBodyRelativeEndpointSpeedKmS", departureRelativeSpeed ?: JSONObject.NULL)
                .put("arrivalBodyRelativeEndpointSpeedKmS", arrivalRelativeSpeed ?: JSONObject.NULL)
                .put("departureBodyVelocityAvailable", departureBodyVelocity != null)
                .put("arrivalBodyVelocityAvailable", arrivalBodyVelocity != null)
                .put("frame", "Sun-centered inertial velocity minus selected-body heliocentric velocity")
                .put("measurementPoint", "route endpoint at selected-body radius plus safety margin and 100 km")
                .put("maneuversIntegrated", false)
                .put("note", "This is endpoint-relative speed, not hyperbolic excess speed at infinity; launch escape, parking-orbit injection, atmospheric effects, and arrival capture are not modeled"))
            .put("collisionSearch", JSONObject()
                .put("method", "per-integration-segment relative-motion checks with local minimum refinement for planets, moons, asteroids, recorded spacecraft, and sampled satellites")
                .put("planetaryGeometry", "spherical bounds use JPL equatorial radii where published; Pluto uses the DE441 barycenter with a 3,350 km system bound; atmospheric entry, local terrain, and body/ephemeris uncertainty are not included; Saturn D–F rings are checked separately")
                .put("saturnMainRings", "separate ring-plane annulus screen; not counted as a solid-body collision")
                .put("segmentsChecked", trajectory.lastIndex)
                .put("bodyModelsChecked", bodyRadiiKm.size + moonScreen.results.length() + smallBodyScreen.results.length())
                .put("certified", false))
            .put("origin", originName)
            .put("destination", destinationName)
            .put("departureEpochMs", departureEpochMs)
            .put("arrivalEpochMs", arrivalEpochMs)
            .put("durationDays", durationDays)
            .put("safetyMarginKm", safetyMarginKm)
            .put("minimumClearanceKm", minimumClearance)
            .put("closestBody", closestBody)
            .put("closestApproaches", approaches)
            .put("saturnRingScreening", JSONObject()
                .put("evaluated", saturnRingScreen.evaluated)
                .put("coverageIncomplete", saturnRingScreen.coverageIncomplete)
                .put("ringRegion", "main rings D through F, modeled as a continuous annulus")
                .put("innerRadiusKm", SATURN_MAIN_RINGS_INNER_KM)
                .put("outerRadiusKm", SATURN_MAIN_RINGS_OUTER_KM)
                .put("assumedHalfThicknessKm", SATURN_RING_PLANE_HALF_THICKNESS_KM)
                .put("minimumDistanceToAnnulusKm", saturnRingScreen.minimumDistanceToAnnulusKm.takeIf { it.isFinite() } ?: JSONObject.NULL)
                .put("safetyMarginKm", safetyMarginKm)
                .put("clearanceBeyondMarginKm", saturnRingScreen.clearanceBeyondMarginKm.takeIf { it.isFinite() } ?: JSONObject.NULL)
                .put("closestEpochMs", saturnRingScreen.closestEpochMs ?: JSONObject.NULL)
                .put("potentialRingPlaneEncounter", saturnRingScreen.potentialEncounter)
                .put("orientationModel", "IAU Saturn pole RA/Dec linear-in-century model, rotated from equatorial J2000 into ecliptic J2000")
                .put("source", "NASA Saturnian Rings Fact Sheet and Saturn Fact Sheet")
                .put("warning", "A potential encounter means the route enters the configured geometric margin around the D–F ring annulus. Ring gaps, particle density, the diffuse E/G rings, ring warps, and uncertainty are not resolved."))
            .put("naturalSatelliteScreening", JSONObject()
                .put("evaluated", evaluateNaturalSatellites)
                .put("method", if (evaluateNaturalSatellites) "JPL Horizons geometric state vectors, hourly around close parent-system approaches; cubic Hermite refinement near candidate encounters" else "not evaluated during sparse departure-window comparison")
                .put("collisionCount", moonScreen.collisionCount)
                .put("systemsConsidered", moonScreen.systemsConsidered)
                .put("coverageIncomplete", moonScreen.coverageIncomplete)
                .put("gravitySources", JSONArray(preliminaryMoonScreen.gravitySources.map { it.target.name }.distinct().sorted()))
                .put("gravityCoverageIncomplete", preliminaryMoonScreen.gravityIncomplete)
                .put("results", moonScreen.results)
                .put("warning", "Listed moons are screened only when the route approaches their parent system and inside the stated SPK coverage. Gravitational parameters are included for major moons with covered Horizons states; omitted moon masses and hourly sampling remain uncertain. This does not certify collision avoidance."))
            .put("naturalMoonTracks", moonScreen.tracks)
            .put("smallBodyScreening", JSONObject()
                .put("evaluated", screenSmallBodies)
                .put("method", "daily JPL Horizons geometric vectors for a curated asteroid and near-Earth-object set; relative-motion minima refined on integrated route segments")
                .put("catalogComplete", false)
                .put("coverageIncomplete", smallBodyScreen.coverageIncomplete)
                .put("coverageStartEpochMs", smallBodyCoverage.startEpochMs)
                .put("coverageStopEpochMs", smallBodyCoverage.stopEpochMs)
                .put("availableTargets", JSONArray(smallBodyCoverage.available))
                .put("missingTargets", JSONArray(smallBodyCoverage.missing))
                .put("results", smallBodyScreen.results)
                .put("warning", "Only the listed large asteroids and near-Earth objects are evaluated. The small-body population is much larger; absent objects and ephemeris gaps remain unknown."))
            .put("smallBodyTracks", smallBodyScreen.tracks)
            .put("satelliteScreening", JSONObject()
                .put("evaluated", screenSatellites)
                .put("method", if (screenSatellites) "archived TLE snapshots with SGP4/SDP4 position and velocity; relative state uses cubic Hermite minimum-distance refinement when the straight-chord estimate is within the safety margin plus 10,000 km, between samples up to five minutes apart; samples refine to 30 seconds within 50,000 km of Earth" else "not evaluated during sparse departure-window comparison")
                .put("assumedCollisionRadiusKm", SATELLITE_COLLISION_RADIUS_KM)
                .put("coverageIncomplete", satelliteCoverageIncomplete)
                .put("coveredSamples", satelliteCoverageCount)
                .put("totalSamples", satelliteSamplesSeen.size)
                .put("coverageFraction", if (satelliteSamplesSeen.isEmpty()) 0.0 else satelliteCoverageCount.toDouble() / satelliteSamplesSeen.size)
                .put("maximumCatalogCountAtSample", satelliteRecordCount)
                .put("collisionFlags", satelliteCollisionCount)
                .put("collisionObjects", JSONArray(satelliteCollisionIds.mapNotNull { id -> satelliteBest[id]?.body ?: id }))
                .put("minimumClearances", JSONArray(satelliteBest.values.sortedBy { it.clearanceKm }.take(20).map {
                    JSONObject().put("satellite", it.body).put("clearanceKm", it.clearanceKm).put("epochMs", it.epochMs)
                        .put("elementAgeHours", it.elementAgeHours ?: JSONObject.NULL)
                        .put("elementSource", it.elementSource ?: JSONObject.NULL)
                }))
                .put("coveredIntervals", satelliteCoveredIntervals)
                .put("totalIntervals", (satelliteSamplesSeen.size - 1).coerceAtLeast(0))
                .put("uncoveredIntervals", (satelliteSamplesSeen.size - 1 - satelliteCoveredIntervals).coerceAtLeast(0))
                .put("coverageStates", JSONObject().apply { satelliteCoverageStates.forEach { (state, count) -> put(state, count) } }))
            .put("satelliteTracks", satelliteTracks)
            .put("recordedSpacecraftScreening", JSONObject()
                .put("evaluated", recordedSpacecraft != null)
                .put("source", "Bundled NAIF SPICE and JPL Horizons reconstructed Sun-centered spacecraft histories")
                .put("coordinateFrame", "ICRF inertial vectors rotated into ecliptic J2000 for route comparison")
                .put("coverageIncomplete", spacecraftCoverageIncomplete)
                .put("checkedHistories", recordedSpacecraft?.tracks?.size ?: 0)
                .put("unavailableHistories", JSONArray(recordedSpacecraft?.unavailable ?: listOf("recorded history catalog unavailable")))
                .put("results", spacecraftApproaches)
                .put("warning", "Only bundled spacecraft histories overlapping this route are screened. Reconstructed tracks, source coverage, and linear interpolation are not collision-safety certification."))
            .put("path", track)
            .put("excludedOrUncovered", JSONArray(listOf("unlisted natural moons", "artificial satellites outside sampled TLE coverage", "debris", "asteroids and comets outside the curated small-body list", "spacecraft outside the recorded trajectory catalog", "uncertainty and gravity-driven trajectory dynamics")))
            .put("departureVelocityKmPerSecond", JSONArray().put(initialVelocity.x).put(initialVelocity.y).put(initialVelocity.z))
            .put("integrationStepSeconds", INTEGRATION_STEP_SECONDS)
            .put("integrationDiagnostics", JSONObject()
                .put("method", "adaptive RK4 step doubling")
                .put("acceptedSteps", integration.acceptedSteps)
                .put("rejectedSteps", integration.rejectedSteps)
                .put("estimatedMaximumPositionErrorKm", integration.maximumPositionErrorKm)
                .put("positionAbsoluteToleranceKm", POSITION_ABSOLUTE_TOLERANCE_KM)
                .put("positionRelativeTolerance", POSITION_RELATIVE_TOLERANCE))
            .put("arrivalMissDistanceKm", arrivalMissDistanceKm(trajectory, arrival))
            .put("warning", "A simplified dynamical screen. It omits powered departure and arrival maneuvers, body ephemeris uncertainty, and unmodeled objects. A clear result is not a collision-safe flight plan.")
    }

    /** Compare ordinary forward-time transfer candidates. This search does not accept
     * a time direction and must not be presented as a search for time-travel routes. */
    fun searchWindow(
        originName: String,
        destinationName: String,
        centerDepartureEpochMs: Long,
        durationDays: Double,
        safetyMarginKm: Double,
        windowDays: Double,
        candidateCount: Int,
        satellites: Satellites,
        trajectoryAssets: AssetManager? = null
    ): JSONObject {
        require(windowDays.isFinite() && windowDays in 0.0..3650.0) { "Departure window must be between 0 and 3650 days." }
        require(candidateCount in 2.. nineCandidates) { "Choose between 2 and 9 departure candidates." }
        val halfWindowMs = (windowDays * MILLIS_PER_DAY).toLong()
        val earliest = centerDepartureEpochMs - halfWindowMs
        val latest = centerDepartureEpochMs + halfWindowMs
        val departures = (0 until candidateCount).map { index ->
            val fraction = index.toDouble() / (candidateCount - 1)
            earliest + ((latest - earliest) * fraction).toLong()
        }
        val latestArrival = latest + (durationDays * MILLIS_PER_DAY).toLong()
        val planetaryCoverageFuture = java.util.concurrent.CompletableFuture.supplyAsync {
            runCatching { JplPlanetEphemeris.prepareRoute(earliest, latestArrival) }.getOrNull()
        }
        val smallBodyCoverageFuture = java.util.concurrent.CompletableFuture.supplyAsync {
            runCatching { JplSmallBodyEphemeris.prepareRoute(earliest, latestArrival) }.getOrNull()
        }
        val naturalEndpointRequests = departures.flatMap { departure -> buildList {
            if (originName !in bodyRadiiKm) add(originName to departure)
            if (destinationName !in bodyRadiiKm) add(destinationName to departure + (durationDays * MILLIS_PER_DAY).toLong())
        } }
        if (naturalEndpointRequests.isNotEmpty()) NaturalSatelliteEphemeris.endpointStates(naturalEndpointRequests)
        val planetaryCoverage = runCatching { planetaryCoverageFuture.get(50, TimeUnit.SECONDS) }.getOrNull()
            ?: JplPlanetEphemeris.coverage(earliest, latestArrival)
        val smallBodyCoverage = runCatching { smallBodyCoverageFuture.get(50, TimeUnit.SECONDS) }.getOrNull()
            ?: JplSmallBodyEphemeris.coverage(earliest, latestArrival)
        val evaluateCandidate: (Long) -> JSONObject = { departure ->
            val result = plan(originName, destinationName, departure, durationDays, safetyMarginKm, satellites,
                trajectoryAssets = trajectoryAssets,
                prepareSatelliteArchive = true, screenSatellites = true, evaluateNaturalSatellites = true,
                preparePlanetaryEphemeris = false, screenSmallBodies = true, prepareSmallBodyEphemeris = false)
            val screenStatus = result.optString("status", "unknown")
            val moonScreen = result.optJSONObject("naturalSatelliteScreening")
            val planetScreen = result.optJSONObject("planetaryEphemeris")
            val smallScreen = result.optJSONObject("smallBodyScreening")
            val moonCollisions = moonScreen?.optInt("collisionCount", 0) ?: 0
            val satelliteScreen = result.optJSONObject("satelliteScreening")
            val ringScreen = result.optJSONObject("saturnRingScreening")
            val ringEncounter = ringScreen?.optBoolean("potentialRingPlaneEncounter", false) ?: false
            val smallCollisions = smallScreen?.optJSONArray("results")?.let { rows ->
                (0 until rows.length()).count { rows.optJSONObject(it)?.optBoolean("collision") == true }
            } ?: 0
            val planetCollisions = result.optJSONArray("closestApproaches")?.let { rows ->
                (0 until rows.length()).count { index ->
                    val row = rows.optJSONObject(index) ?: return@count false
                    row.optString("body") in bodyRadiiKm && row.optBoolean("collision")
                }
            } ?: 0
            val spacecraftScreen = result.optJSONObject("recordedSpacecraftScreening")
            val spacecraftCollisions = spacecraftScreen?.optJSONArray("results")?.let { rows ->
                (0 until rows.length()).count { rows.optJSONObject(it)?.optBoolean("collision") == true }
            } ?: 0
            val satelliteCollisions = satelliteScreen?.optInt("collisionFlags", 0) ?: 0
            val totalCollisions = planetCollisions + moonCollisions + satelliteCollisions + smallCollisions + spacecraftCollisions
            val collisionScreenAvailable = screenStatus != "unknown" && result.has("closestApproaches") &&
                moonScreen != null && satelliteScreen != null && smallScreen != null && spacecraftScreen != null && ringScreen != null
            val missDistanceKm = result.optDouble("arrivalMissDistanceKm", Double.POSITIVE_INFINITY)
            val transferMiss = !missDistanceKm.isFinite() || missDistanceKm > SHOOTING_TOLERANCE_KM
            val planetCoverageIncomplete = planetScreen?.optBoolean("complete", false) != true
            val moonCoverageIncomplete = moonScreen?.optBoolean("coverageIncomplete", true) != false
            val satelliteCoverageIncomplete = satelliteScreen?.optBoolean("coverageIncomplete", true) != false
            val smallCoverageIncomplete = smallScreen?.optBoolean("coverageIncomplete", true) != false
            val spacecraftCoverageIncomplete = spacecraftScreen?.optBoolean("coverageIncomplete", true) != false
            val ringCoverageIncomplete = ringScreen?.optBoolean("coverageIncomplete", true) != false
            val coverageGapCount = listOf(planetCoverageIncomplete, moonCoverageIncomplete,
                satelliteCoverageIncomplete, smallCoverageIncomplete, spacecraftCoverageIncomplete, ringCoverageIncomplete).count { it }
            val candidateStatus = when {
                !collisionScreenAvailable -> "unknown"
                totalCollisions > 0 -> "collision_detected"
                ringEncounter -> "potential_ring_encounter"
                transferMiss -> "transfer_miss"
                else -> "incomplete_coverage"
            }
            JSONObject()
                .put("departureEpochMs", departure)
                .put("status", candidateStatus)
                .put("planetaryAndEarthMoonScreen", screenStatus)
                .put("collisionCount", totalCollisions)
                .put("collisionScreenAvailable", collisionScreenAvailable)
                .put("collisionScreenStatus", if (!collisionScreenAvailable) "unknown" else if (totalCollisions > 0) "collision" else if (ringEncounter) "hazard" else "clear")
                .put("modeledCollisionFree", collisionScreenAvailable && totalCollisions == 0)
                .put("potentialSaturnRingEncounter", ringEncounter)
                .put("modeledHazardFree", collisionScreenAvailable && totalCollisions == 0 && !ringEncounter)
                .put("planetCollisionCount", planetCollisions)
                .put("transferMiss", transferMiss)
                .put("coverageGapCount", coverageGapCount)
                .put("planetaryEphemerisIncomplete", planetCoverageIncomplete)
                .put("planetaryAvailableBodies", planetScreen?.optJSONArray("availableBodies") ?: JSONArray())
                .put("planetaryMissingBodies", planetScreen?.optJSONArray("missingBodies") ?: JSONArray())
                .put("naturalMoonCollisionCount", moonCollisions)
                .put("naturalMoonCoverageIncomplete", moonCoverageIncomplete)
                .put("satelliteCollisionCount", satelliteCollisions)
                .put("satelliteCoverageIncomplete", satelliteCoverageIncomplete)
                .put("satelliteCoverageFraction", satelliteScreen?.optDouble("coverageFraction", 0.0) ?: 0.0)
                .put("satelliteCoverageStates", satelliteScreen?.optJSONObject("coverageStates") ?: JSONObject())
                .put("smallBodyCollisionCount", smallCollisions)
                .put("smallBodyCoverageIncomplete", smallCoverageIncomplete)
                .put("smallBodyAvailableTargets", smallScreen?.optJSONArray("availableTargets") ?: JSONArray())
                .put("recordedSpacecraftCollisionCount", spacecraftCollisions)
                .put("recordedSpacecraftCoverageIncomplete", spacecraftCoverageIncomplete)
                .put("saturnRingCoverageIncomplete", ringCoverageIncomplete)
                .put("saturnRingDistanceToAnnulusKm", ringScreen?.optDouble("minimumDistanceToAnnulusKm", Double.NaN)?.takeIf { it.isFinite() } ?: JSONObject.NULL)
                .put("saturnRingClearanceBeyondMarginKm", ringScreen?.optDouble("clearanceBeyondMarginKm", Double.NaN)?.takeIf { it.isFinite() } ?: JSONObject.NULL)
                .put("minimumClearanceKm", result.optDouble("minimumClearanceKm", Double.NaN))
                .put("closestBody", result.optString("closestBody", ""))
                .put("arrivalMissDistanceKm", missDistanceKm)
                .put("satelliteCoverageEvaluated", satelliteScreen?.optBoolean("evaluated", false) ?: false)
        }
        val evaluatedByEpoch = departures.map(evaluateCandidate)
            .associateByTo(LinkedHashMap()) { it.optLong("departureEpochMs") }
        val coarseCandidates = departures.mapNotNull(evaluatedByEpoch::get).sortedBy { it.optLong("departureEpochMs") }
        val interiorIntervals = coarseCandidates.zipWithNext()
            .filter { (a, b) ->
                val aStatus = a.optString("collisionScreenStatus")
                aStatus != "unknown" && aStatus == b.optString("collisionScreenStatus")
            }
            .sortedWith(compareBy<Pair<JSONObject, JSONObject>> { (a, b) ->
                val clearances = listOf(a.optDouble("minimumClearanceKm", Double.NaN), b.optDouble("minimumClearanceKm", Double.NaN))
                clearances.filter { it.isFinite() }.minOfOrNull { kotlin.math.abs(it) } ?: Double.POSITIVE_INFINITY
            }.thenByDescending { (a, b) -> b.optLong("departureEpochMs") - a.optLong("departureEpochMs") })
            .take(MAX_INTERIOR_SAMPLES)
        var interiorSamples = 0
        for ((a, b) in interiorIntervals) {
            val left = a.optLong("departureEpochMs")
            val right = b.optLong("departureEpochMs")
            val middle = left + (right - left) / 2L
            if (middle <= left || middle >= right || middle in evaluatedByEpoch) continue
            evaluatedByEpoch[middle] = evaluateCandidate(middle)
            interiorSamples++
        }
        var boundaryRefinements = 0
        val sampledCandidates = evaluatedByEpoch.values.sortedBy { it.optLong("departureEpochMs") }
        for ((leftCandidate, rightCandidate) in sampledCandidates.zipWithNext()) {
            var leftEpoch = leftCandidate.optLong("departureEpochMs")
            var rightEpoch = rightCandidate.optLong("departureEpochMs")
            val leftCollisionStatus = leftCandidate.optString("collisionScreenStatus")
            val rightCollisionStatus = rightCandidate.optString("collisionScreenStatus")
            if (leftEpoch >= rightEpoch || leftCollisionStatus == "unknown" || rightCollisionStatus == "unknown" ||
                leftCollisionStatus == rightCollisionStatus) continue
            for (level in 0 until COLLISION_BOUNDARY_REFINEMENT_LEVELS) {
                val middleEpoch = leftEpoch + (rightEpoch - leftEpoch) / 2L
                if (middleEpoch <= leftEpoch || middleEpoch >= rightEpoch) break
                val middle = evaluateCandidate(middleEpoch)
                evaluatedByEpoch[middleEpoch] = middle
                boundaryRefinements++
                val middleStatus = middle.optString("collisionScreenStatus")
                if (middleStatus == "unknown") break
                if (middleStatus == leftCollisionStatus) leftEpoch = middleEpoch
                else rightEpoch = middleEpoch
            }
        }
        val candidates = evaluatedByEpoch.values.sortedWith(compareBy<JSONObject> { if (it.optBoolean("modeledCollisionFree")) 0 else 1 }
            .thenBy { if (it.optBoolean("modeledHazardFree")) 0 else 1 }
            .thenBy { if (it.optBoolean("collisionScreenAvailable")) 0 else 1 }
            .thenBy { if (it.optBoolean("transferMiss")) 1 else 0 }
            .thenBy { it.optInt("coverageGapCount", Int.MAX_VALUE) }
            .thenByDescending { it.optDouble("minimumClearanceKm", Double.NEGATIVE_INFINITY) })
        val preferredCandidate = candidates.firstOrNull {
            it.optBoolean("modeledHazardFree") && !it.optBoolean("transferMiss")
        }
        return JSONObject()
            .put("status", "window_screened_incomplete")
            .put("windowStartEpochMs", earliest)
            .put("windowEndEpochMs", latest)
            .put("durationDays", durationDays)
            .put("candidateCount", candidates.size)
            .put("coarseCandidateCount", candidateCount)
            .put("interiorSamples", interiorSamples)
            .put("collisionBoundaryRefinements", boundaryRefinements)
            .put("collisionBoundaryResolutionDays", windowDays * 2.0 / (candidateCount - 1) / (1 shl COLLISION_BOUNDARY_REFINEMENT_LEVELS))
            .put("ranking", "modeled-collision-free and ring-hazard-free transfers first, then arrival-targeting error, fewer coverage gaps, and greater minimum modeled clearance; selected same-status intervals are midpoint-sampled and observed collision or ring-hazard status transitions are refined by bisection")
            .put("preferredCandidateEpochMs", preferredCandidate?.optLong("departureEpochMs") ?: JSONObject.NULL)
            .put("preferredCandidateStatus", if (preferredCandidate == null) "none" else "modeled_collision_and_ring_hazard_free_with_incomplete_coverage")
            .put("preferredCandidateIsCertifiedSafe", false)
            .put("candidates", JSONArray(candidates))
            .put("planetaryEphemerisCoverage", JSONObject()
                .put("source", planetaryCoverage.source)
                .put("availableBodies", JSONArray(planetaryCoverage.availableBodies))
                .put("missingBodies", JSONArray(planetaryCoverage.missingBodies))
                .put("samplesPerBody", planetaryCoverage.samplesPerBody)
                .put("coverageIncomplete", !planetaryCoverage.complete))
            .put("smallBodyEphemerisCoverage", JSONObject()
                .put("availableTargets", JSONArray(smallBodyCoverage.available))
                .put("missingTargets", JSONArray(smallBodyCoverage.missing))
                .put("coverageIncomplete", !smallBodyCoverage.complete))
            .put("warning", "Candidates screen the Sun, planets, Earth's Moon, the Saturn D–F ring annulus, listed natural moons near their parent systems, curated asteroids/NEOs, and archived artificial satellite snapshots. Satellite results use sparse route windows and partial TLE/OMM coverage; moon and small-body ephemerides are limited. Bisection refines only collision and ring-hazard status changes observed between coarse dates; narrow unsampled windows can be missed. Unlisted natural bodies and diffuse Saturn E/G rings remain unchecked. The ranking is not a flight-safety result.")
    }

    private const val nineCandidates = 9
    private const val MAX_INTERIOR_SAMPLES = 4
    private const val COLLISION_BOUNDARY_REFINEMENT_LEVELS = 4

    private data class MoonScreen(
        val tracks: JSONArray = JSONArray(),
        val approaches: JSONArray = JSONArray(),
        val results: JSONArray = JSONArray(),
        val collisionCount: Int = 0,
        val coverageIncomplete: Boolean = false,
        val systemsConsidered: Int = 0,
        val minimumClearanceKm: Double = Double.POSITIVE_INFINITY,
        val closestBody: String = "",
        val gravitySources: List<MoonGravitySource> = emptyList(),
        val gravityIncomplete: Boolean = false
    )

    private data class SaturnRingScreen(
        val evaluated: Boolean = false,
        val coverageIncomplete: Boolean = false,
        val minimumDistanceToAnnulusKm: Double = Double.POSITIVE_INFINITY,
        val closestEpochMs: Long? = null,
        val safetyMarginKm: Double = 0.0
    ) {
        val clearanceBeyondMarginKm: Double get() = minimumDistanceToAnnulusKm - safetyMarginKm
        val potentialEncounter: Boolean get() = evaluated && clearanceBeyondMarginKm <= 0.0
    }

    private data class MoonGravitySource(
        val parent: String,
        val target: NaturalSatelliteEphemeris.Target,
        val muKm3S2: Double,
        val states: List<NaturalSatelliteEphemeris.State>
    )

    private data class SmallBodyScreen(
        val tracks: JSONArray = JSONArray(),
        val approaches: JSONArray = JSONArray(),
        val results: JSONArray = JSONArray(),
        val collisionCount: Int = 0,
        val coverageIncomplete: Boolean = true,
        val minimumClearanceKm: Double = Double.POSITIVE_INFINITY,
        val closestBody: String = ""
    )

    private fun evaluateSmallBodies(
        trajectory: List<PathState>,
        departureEpochMs: Long,
        arrivalEpochMs: Long,
        safetyMarginKm: Double,
        coverage: JplSmallBodyEphemeris.Coverage
    ): SmallBodyScreen {
        val tracks = JSONArray()
        val approaches = JSONArray()
        val results = JSONArray()
        var collisions = 0
        // Even successful coverage of this curated set cannot cover the full asteroid population.
        var coverageIncomplete = true
        var minimumClearance = Double.POSITIVE_INFINITY
        var closestBody = ""
        for (target in JplSmallBodyEphemeris.targets) {
            val states = JplSmallBodyEphemeris.states(target, departureEpochMs, arrivalEpochMs)
            val result = JSONObject().put("name", target.name).put("targetId", target.id)
                .put("radiusKm", target.radiusKm).put("source", "NASA/JPL Horizons")
                .put("status", if (states == null || states.size < 2) "unavailable" else "available")
            if (states == null || states.size < 2) {
                results.put(result)
                continue
            }
            var bestDistance = Double.POSITIVE_INFINITY
            var bestEpoch = departureEpochMs
            for (index in 0 until trajectory.lastIndex) {
                val from = trajectory[index]
                val to = trajectory[index + 1]
                val bodyFrom = JplSmallBodyEphemeris.positionAu(target, from.epochMs)?.let { Vec3(it.first, it.second, it.third) }?.times(AU_KM) ?: continue
                val bodyTo = JplSmallBodyEphemeris.positionAu(target, to.epochMs)?.let { Vec3(it.first, it.second, it.third) }?.times(AU_KM) ?: continue
                val relativeFrom = from.position - bodyFrom
                val relativeTo = to.position - bodyTo
                val delta = relativeTo - relativeFrom
                val denominator = dot(delta, delta)
                val fraction = if (denominator > 0.0) (-dot(relativeFrom, delta) / denominator).coerceIn(0.0, 1.0) else 0.0
                var distance = norm(relativeFrom + delta * fraction)
                var bestFraction = fraction
                val unmodeledArcBoundKm = norm(to.position - from.position) + norm(bodyTo - bodyFrom)
                if (distance <= target.radiusKm + safetyMarginKm + CLOSE_APPROACH_REFINEMENT_BAND_KM ||
                    distance - unmodeledArcBoundKm <= target.radiusKm + safetyMarginKm) {
                    val refined = minimizeSmallBodyDistance(target, from, to)
                    if (refined.second < distance) { bestFraction = refined.first; distance = refined.second }
                }
                if (distance < bestDistance) {
                    bestDistance = distance
                    bestEpoch = from.epochMs + ((to.epochMs - from.epochMs) * bestFraction).toLong()
                }
            }
            if (!bestDistance.isFinite()) {
                result.put("status", "unavailable_during_route")
                coverageIncomplete = true
                results.put(result)
                continue
            }
            val clearance = bestDistance - target.radiusKm - safetyMarginKm
            val collision = clearance <= 0.0
            if (collision) collisions++
            if (clearance < minimumClearance) { minimumClearance = clearance; closestBody = target.name }
            result.put("minimumClearanceKm", clearance).put("closestEpochMs", bestEpoch).put("collision", collision)
            results.put(result)
            approaches.put(JSONObject().put("body", target.name).put("distanceKm", bestDistance)
                .put("clearanceKm", clearance).put("epochMs", bestEpoch).put("collision", collision)
                .put("source", "NASA/JPL Horizons"))
            val stride = ceil(states.size / 160.0).toInt().coerceAtLeast(1)
            val points = JSONArray()
            states.forEachIndexed { stateIndex, state ->
                if (stateIndex % stride == 0 || stateIndex == states.lastIndex) points.put(JSONObject()
                    .put("epochMs", state.epochMs).put("xAu", state.xAu).put("yAu", state.yAu).put("zAu", state.zAu))
            }
            tracks.put(JSONObject().put("name", target.name).put("targetId", target.id)
                .put("source", "NASA/JPL Horizons").put("points", points))
        }
        if (coverage.missing.isNotEmpty()) coverageIncomplete = true
        return SmallBodyScreen(tracks, approaches, results, collisions, coverageIncomplete, minimumClearance, closestBody)
    }

    private fun minimizeSmallBodyDistance(target: JplSmallBodyEphemeris.Target, from: PathState, to: PathState): Pair<Double, Double> {
        val spanSeconds = (to.epochMs - from.epochMs) / 1000.0
        fun distanceAt(fraction: Double): Double {
            val epoch = from.epochMs + ((to.epochMs - from.epochMs) * fraction).toLong()
            val position = JplSmallBodyEphemeris.positionAu(target, epoch) ?: return Double.POSITIVE_INFINITY
            return distanceKm(hermite(from, to, fraction, spanSeconds), Vec3(position.first, position.second, position.third) * AU_KM)
        }
        var left = 0.0
        var right = 1.0
        val ratio = (sqrt(5.0) - 1.0) / 2.0
        var c = right - ratio * (right - left)
        var d = left + ratio * (right - left)
        var fc = distanceAt(c)
        var fd = distanceAt(d)
        repeat(28) {
            if (fc <= fd) { right = d; d = c; fd = fc; c = right - ratio * (right - left); fc = distanceAt(c) }
            else { left = c; c = d; fc = fd; d = left + ratio * (right - left); fd = distanceAt(d) }
        }
        return listOf(0.0 to distanceAt(0.0), 1.0 to distanceAt(1.0), c to fc, d to fd).minByOrNull { it.second }
            ?: (0.5 to Double.POSITIVE_INFINITY)
    }

    private fun screenNaturalMoons(
        trajectory: List<PathState>,
        planetaryApproaches: List<Approach>,
        departureEpochMs: Long,
        arrivalEpochMs: Long,
        safetyMarginKm: Double
    ): MoonScreen {
        val tracks = JSONArray()
        val approaches = JSONArray()
        val results = JSONArray()
        var collisionCount = 0
        var coverageIncomplete = false
        var systemsConsidered = 0
        var minimumClearance = Double.POSITIVE_INFINITY
        var closestBody = ""
        var gravityIncomplete = false
        val gravitySources = ArrayList<MoonGravitySource>()
        val moonQueryDeadlineMs = System.currentTimeMillis() + 20_000L

        for (system in NaturalSatelliteEphemeris.systems) {
            val parentRadius = bodyRadiiKm[system.parent] ?: continue
            val parentApproach = planetaryApproaches.firstOrNull { it.body == system.parent } ?: continue
            if (parentApproach.distanceKm > system.maxOrbitKm + parentRadius + safetyMarginKm) continue
            systemsConsidered++
            val centerPath = trajectory.minByOrNull { abs(it.epochMs - parentApproach.epochMs) } ?: continue
            val parentVelocity = bodyVelocityKmS(system.parent, centerPath.epochMs)
            val speed = norm(centerPath.velocity - parentVelocity).coerceAtLeast(0.1)
            val halfWindowSeconds = (system.maxOrbitKm + safetyMarginKm + 100_000.0) / speed
            val cappedWindow = halfWindowSeconds.coerceAtMost(5.0 * 86400.0)
            if (cappedWindow < halfWindowSeconds) coverageIncomplete = true
            val epochs = NaturalSatelliteEphemeris.encounterEpochs(
                parentApproach.epochMs, cappedWindow, departureEpochMs, arrivalEpochMs
            )
            if (epochs == null) {
                coverageIncomplete = true
                system.targets.forEach { target -> results.put(JSONObject()
                    .put("moon", target.name).put("parent", system.parent).put("status", "encounter_window_too_large")
                    .put("kernel", system.kernel).put("coverageStartYear", system.startYear).put("coverageStopYear", system.stopYear)
                    .put("coverageStartDate", system.startDate).put("coverageStopDate", system.stopDate)) }
                continue
            }
            val remainingWait = (moonQueryDeadlineMs - System.currentTimeMillis()).coerceAtLeast(0L)
            val fetched = NaturalSatelliteEphemeris.fetchAll(system, epochs, waitMillis = remainingWait)
            var systemAvailable = false
            for (moon in fetched) {
                val moonResult = JSONObject()
                    .put("moon", moon.target.name).put("parent", system.parent).put("status", moon.state)
                    .put("kernel", moon.kernel).put("coverageStartYear", moon.coverageStartYear)
                    .put("coverageStopYear", moon.coverageStopYear).put("coverageStartDate", moon.coverageStartDate)
                    .put("coverageStopDate", moon.coverageStopDate).put("sampleCount", moon.states.size)
                if (moon.state != "available" || moon.states.size < 2) {
                    coverageIncomplete = true
                    gravityIncomplete = true
                    results.put(moonResult)
                    continue
                }
                systemAvailable = true
                val moonMu = moon.target.gravitationalParameterKm3S2
                if (moonMu == null) gravityIncomplete = true
                else gravitySources.add(MoonGravitySource(system.parent, moon.target, moonMu, moon.states))
                var bestDistance = Double.POSITIVE_INFINITY
                var bestEpoch = epochs.first()
                for (index in 0 until moon.states.lastIndex) {
                    val from = moon.states[index]
                    val to = moon.states[index + 1]
                    val fromVehicle = trajectoryPositionAt(trajectory, from.epochMs)
                    val toVehicle = trajectoryPositionAt(trajectory, to.epochMs)
                    val fromMoon = Vec3(from.xKm, from.yKm, from.zKm)
                    val toMoon = Vec3(to.xKm, to.yKm, to.zKm)
                    val relativeFrom = fromVehicle - fromMoon
                    val relativeTo = toVehicle - toMoon
                    val delta = relativeTo - relativeFrom
                    val denominator = dot(delta, delta)
                    val fraction = if (denominator > 0.0) (-dot(relativeFrom, delta) / denominator).coerceIn(0.0, 1.0) else 0.0
                    var distance = norm(relativeFrom + delta * fraction)
                    var bestFraction = fraction
                    val collisionRadius = moon.target.radiusKm
                    // The moon samples are hourly, while the integrated vehicle steps can span
                    // much longer. Refine whenever the possible motion along either arc could
                    // bring the true relative path inside the collision/safety sphere, even if
                    // the endpoint chord itself passes farther away.
                    val relativeArcBoundKm = norm(toVehicle - fromVehicle) + norm(toMoon - fromMoon)
                    if (distance <= (collisionRadius ?: 0.0) + safetyMarginKm + 100_000.0 ||
                        distance - relativeArcBoundKm <= (collisionRadius ?: 0.0) + safetyMarginKm) {
                        val refined = minimizeMoonDistance(trajectory, from, to)
                        if (refined.second < distance) { bestFraction = refined.first; distance = refined.second }
                    }
                    if (distance < bestDistance) {
                        bestDistance = distance
                        bestEpoch = from.epochMs + ((to.epochMs - from.epochMs) * bestFraction).toLong()
                    }
                }
                val clearance = moon.target.radiusKm?.let { bestDistance - it - safetyMarginKm }
                val collision = clearance?.let { it <= 0.0 }
                if (collision == true) collisionCount++
                if (clearance != null && clearance < minimumClearance) {
                    minimumClearance = clearance
                    closestBody = "Moon ${moon.target.name}"
                }
                if (clearance == null) {
                    coverageIncomplete = true
                    moonResult.put("clearanceStatus", "unknown_radius").put("closestDistanceKm", bestDistance)
                } else moonResult.put("minimumClearanceKm", clearance)
                moonResult.put("closestEpochMs", bestEpoch).put("collision", collision ?: JSONObject.NULL)
                results.put(moonResult)
                val approach = JSONObject().put("body", moon.target.name).put("parent", system.parent)
                    .put("distanceKm", bestDistance).put("epochMs", bestEpoch)
                    .put("collision", collision ?: JSONObject.NULL).put("source", "JPL Horizons / ${moon.kernel}")
                if (clearance != null) approach.put("clearanceKm", clearance)
                else approach.put("clearanceStatus", "unknown_radius")
                approaches.put(approach)

                val stride = ceil(moon.states.size / 160.0).toInt().coerceAtLeast(1)
                val points = JSONArray()
                moon.states.forEachIndexed { index, state ->
                    if (index % stride == 0 || index == moon.states.lastIndex) points.put(JSONObject()
                        .put("epochMs", state.epochMs).put("xAu", state.xKm / AU_KM)
                        .put("yAu", state.yKm / AU_KM).put("zAu", state.zKm / AU_KM))
                }
                tracks.put(JSONObject().put("name", moon.target.name).put("parent", system.parent)
                    .put("kernel", moon.kernel).put("source", "JPL Horizons API").put("points", points))
            }
            if (!systemAvailable) coverageIncomplete = true
        }
        return MoonScreen(tracks, approaches, results, collisionCount, coverageIncomplete, systemsConsidered,
            minimumClearance, closestBody, gravitySources, gravityIncomplete)
    }

    private fun minimizeMoonDistance(trajectory: List<PathState>, from: NaturalSatelliteEphemeris.State, to: NaturalSatelliteEphemeris.State): Pair<Double, Double> {
        fun distanceAt(fraction: Double): Double {
            val epoch = from.epochMs + ((to.epochMs - from.epochMs) * fraction).toLong()
            val moon = hermite(
                PathState(from.epochMs, Vec3(from.xKm, from.yKm, from.zKm), Vec3(from.vxKmS, from.vyKmS, from.vzKmS)),
                PathState(to.epochMs, Vec3(to.xKm, to.yKm, to.zKm), Vec3(to.vxKmS, to.vyKmS, to.vzKmS)),
                fraction, (to.epochMs - from.epochMs) / 1000.0
            )
            return distanceKm(trajectoryPositionAt(trajectory, epoch), moon)
        }
        // A single golden-section search assumes the entire interval is unimodal. Sample
        // first so a fast transfer or a curved relative path can expose multiple minima.
        val slices = 16
        val samples = (0..slices).map { index ->
            val fraction = index.toDouble() / slices
            fraction to distanceAt(fraction)
        }
        var best = samples.minByOrNull { it.second } ?: (0.5 to Double.POSITIVE_INFINITY)
        val ratio = (sqrt(5.0) - 1.0) / 2.0
        for (index in 1 until samples.lastIndex) {
            val sample = samples[index]
            if (sample.second > samples[index - 1].second || sample.second > samples[index + 1].second) continue
            var left = samples[index - 1].first
            var right = samples[index + 1].first
            var c = right - ratio * (right - left)
            var d = left + ratio * (right - left)
            var fc = distanceAt(c)
            var fd = distanceAt(d)
            repeat(32) {
                if (fc <= fd) {
                    right = d; d = c; fd = fc
                    c = right - ratio * (right - left); fc = distanceAt(c)
                } else {
                    left = c; c = d; fc = fd
                    d = left + ratio * (right - left); fd = distanceAt(d)
                }
            }
            val local = listOf(sample, c to fc, d to fd).minByOrNull { it.second }
            if (local != null && local.second < best.second) best = local
        }
        return best
    }

    private data class Vec3(val x: Double, val y: Double, val z: Double) {
        operator fun plus(other: Vec3) = Vec3(x + other.x, y + other.y, z + other.z)
        operator fun minus(other: Vec3) = Vec3(x - other.x, y - other.y, z - other.z)
        operator fun times(scale: Double) = Vec3(x * scale, y * scale, z * scale)
    }
    private data class SatellitePositionSample(
        val epochMs: Long,
        val vehicleAu: Vec3,
        val satelliteAu: Vec3,
        val vehicleVelocityKmS: Vec3,
        val satelliteVelocityKmS: Vec3,
        val elementEpochMs: Long,
        val elementSource: String
    )
    private data class SatelliteHeliocentricState(val positionAu: Vec3, val velocityKmS: Vec3)
    private data class State(val position: Vec3, val velocity: Vec3)
    private data class PathState(val epochMs: Long, val position: Vec3, val velocity: Vec3)
    private data class IntegrationResult(val path: List<PathState>, val acceptedSteps: Int, val rejectedSteps: Int, val maximumPositionErrorKm: Double)
    private data class TransferSolution(val velocityKmS: Vec3, val integration: IntegrationResult, val iterations: Int, val initialMissKm: Double)
    private data class Approach(val body: String, val distanceKm: Double, val epochMs: Long, val clearanceKm: Double = Double.NaN,
                                val elementAgeHours: Double? = null, val elementSource: String? = null)

    private fun unknown(message: String) = JSONObject()
        .put("status", "unknown")
        .put("coverage", "unavailable")
        .put("warning", message)

    private fun endpointOffset(name: String, body: Triple<Double, Double, Double>, epochMs: Long, offsetKm: Double): Vec3 {
        val parentName = when {
            name.equals("Moon", ignoreCase = true) -> "Earth"
            else -> NaturalSatelliteEphemeris.systems.firstNotNullOfOrNull { system ->
                system.targets.firstOrNull { it.name.equals(name, ignoreCase = true) }?.let { system.parent }
            }
        }
        val parent = parentName?.let { bodyPosition(it, epochMs) }
            ?: if (parentName == null) Vec3(0.0, 0.0, 0.0) else null
        val radial = if (parent != null) Vec3(body.first, body.second, body.third) - parent
            else Vec3(body.first, body.second, body.third)
        val radius = norm(radial)
        if (radius <= 1e-15) return Vec3(body.first + offsetKm / AU_KM, body.second, body.third)
        val offsetAu = offsetKm / AU_KM
        return Vec3(
            body.first + radial.x / radius * offsetAu,
            body.second + radial.y / radius * offsetAu,
            body.third + radial.z / radius * offsetAu
        )
    }

    private fun interpolate(a: Vec3, b: Vec3, fraction: Double) = a + (b - a) * fraction

    private fun dot(a: Vec3, b: Vec3) = a.x * b.x + a.y * b.y + a.z * b.z
    private fun norm(a: Vec3) = sqrt(dot(a, a))

    /** Zero-revolution short-way or long-way Lambert solution in a Sun-centered inertial frame. */
    private fun solveLambert(startAu: Vec3, endAu: Vec3, durationSeconds: Double, longWay: Boolean = false): Vec3? {
        val r1 = startAu * AU_KM
        val r2 = endAu * AU_KM
        val r1m = norm(r1)
        val r2m = norm(r2)
        val cosDelta = (dot(r1, r2) / (r1m * r2m)).coerceIn(-1.0, 1.0)
        val crossZ = r1.x * r2.y - r1.y * r2.x
        val direction = if (crossZ >= 0.0) 1.0 else -1.0
        val sinDelta = sqrt((1.0 - cosDelta * cosDelta).coerceAtLeast(0.0)) * direction * if (longWay) -1.0 else 1.0
        if (abs(sinDelta) < 1e-8 || abs(1.0 - cosDelta) < 1e-10) return null
        val aParam = sinDelta * sqrt(r1m * r2m / (1.0 - cosDelta))

        fun c(z: Double): Double = when {
            z > 1e-8 -> (1.0 - cos(sqrt(z))) / z
            z < -1e-8 -> (cosh(sqrt(-z)) - 1.0) / -z
            else -> 0.5
        }
        fun s(z: Double): Double = when {
            z > 1e-8 -> (sqrt(z) - sin(sqrt(z))) / sqrt(z * z * z)
            z < -1e-8 -> (sinh(sqrt(-z)) - sqrt(-z)) / sqrt((-z) * (-z) * (-z))
            else -> 1.0 / 6.0
        }
        fun yAt(z: Double): Double {
            val cz = c(z)
            if (cz <= 0.0) return Double.NaN
            return r1m + r2m + aParam * (z * s(z) - 1.0) / sqrt(cz)
        }
        fun timeOfFlight(z: Double): Double {
            val cz = c(z)
            val y = yAt(z)
            if (cz <= 0.0 || y < 0.0 || !y.isFinite()) return Double.POSITIVE_INFINITY
            val x = sqrt(y / cz)
            return (x * x * x * s(z) + aParam * sqrt(y)) / sqrt(MU_SUN_KM3_S2)
        }

        val limit = 4.0 * Math.PI * Math.PI - 1e-5
        var low: Double
        var high: Double
        if (durationSeconds <= timeOfFlight(0.0)) {
            var z = -0.01
            var previousValid = 0.0
            var bracketFound = false
            low = 0.0
            high = 0.0
            while (z > -limit) {
                val flight = timeOfFlight(z)
                if (!flight.isFinite()) {
                    var invalid = z
                    var valid = previousValid
                    repeat(64) {
                        val mid = (invalid + valid) / 2.0
                        if (yAt(mid) >= 0.0) valid = mid else invalid = mid
                    }
                    low = valid
                    high = previousValid
                    bracketFound = true
                    break
                }
                if (flight <= durationSeconds) {
                    low = z
                    high = previousValid
                    bracketFound = true
                    break
                }
                previousValid = z
                z -= 0.01
            }
            if (!bracketFound) return null
        } else {
            low = 0.0
            high = limit
            if (timeOfFlight(high) < durationSeconds) return null
        }
        repeat(100) {
            val mid = (low + high) / 2.0
            if (timeOfFlight(mid) < durationSeconds) low = mid else high = mid
        }
        val z = (low + high) / 2.0
        val y = yAt(z)
        if (y <= 0.0) return null
        val f = 1.0 - y / r1m
        val g = aParam * sqrt(y / MU_SUN_KM3_S2)
        val gDot = 1.0 - y / r2m
        if (abs(g) < 1e-12) return null
        val velocity = (r2 - r1 * f) * (1.0 / g)
        if (!velocity.x.isFinite() || !velocity.y.isFinite() || !velocity.z.isFinite()) return null
        // gDot is used by the corresponding arrival velocity and retained here as a sanity check.
        if (!gDot.isFinite()) return null
        return velocity
    }

    private fun integratePlanetaryGravity(
        startAu: Vec3, velocityKmS: Vec3, startEpochMs: Long, durationSeconds: Double,
        moonGravitySources: List<MoonGravitySource> = emptyList()
    ): IntegrationResult? {
        val startPosition = startAu * AU_KM
        var state = State(startPosition, velocityKmS)
        var elapsed = 0.0
        val out = ArrayList<PathState>((durationSeconds / INTEGRATION_STEP_SECONDS).toInt() + 2)
        out.add(PathState(startEpochMs, state.position, state.velocity))
        var dt = minOf(INTEGRATION_STEP_SECONDS, durationSeconds)
        var accepted = 0
        var rejected = 0
        var maximumPositionError = 0.0
        var iterations = 0
        while (elapsed < durationSeconds) {
            if (++iterations > MAX_INTEGRATION_ATTEMPTS) return null
            val radius = norm(state.position).coerceAtLeast(1.0)
            val localStepLimit = 0.005 * sqrt(radius * radius * radius / MU_SUN_KM3_S2)
            dt = minOf(dt, INTEGRATION_STEP_SECONDS, localStepLimit, durationSeconds - elapsed)
            if (dt < MIN_INTEGRATION_STEP_SECONDS) return null
            val epochMs = startEpochMs + (elapsed * 1000.0).toLong()
            val full = rk4(state, dt, epochMs, moonGravitySources)
            val half = rk4(rk4(state, dt / 2.0, epochMs, moonGravitySources), dt / 2.0,
                epochMs + (dt * 500.0).toLong(), moonGravitySources)
            val positionError = norm(half.position - full.position) / 15.0
            val velocityError = norm(half.velocity - full.velocity) / 15.0
            val positionScale = POSITION_ABSOLUTE_TOLERANCE_KM + POSITION_RELATIVE_TOLERANCE * maxOf(radius, norm(half.position))
            val velocityScale = VELOCITY_ABSOLUTE_TOLERANCE_KM_S + VELOCITY_RELATIVE_TOLERANCE * maxOf(norm(state.velocity), norm(half.velocity))
            val errorRatio = maxOf(positionError / positionScale, velocityError / velocityScale)
            if (errorRatio <= 1.0) {
                state = half
                elapsed += dt
                accepted++
                maximumPositionError = maxOf(maximumPositionError, positionError)
                out.add(PathState(startEpochMs + (elapsed * 1000.0).toLong(), state.position, state.velocity))
                val factor = if (errorRatio <= 1e-12) 2.0 else (0.9 * errorRatio.pow(-0.2)).coerceIn(0.2, 2.0)
                dt *= factor
            } else {
                rejected++
                val factor = (0.9 * errorRatio.pow(-0.2)).coerceIn(0.1, 0.5)
                dt *= factor
            }
        }
        return IntegrationResult(out, accepted, rejected, maximumPositionError)
    }

    /** Correct the Lambert initial velocity against the actual modeled force field. */
    private fun correctTransfer(
        launchAu: Vec3,
        arrivalAu: Vec3,
        initialVelocityKmS: Vec3,
        startEpochMs: Long,
        durationSeconds: Double,
        moonGravitySources: List<MoonGravitySource> = emptyList()
    ): TransferSolution? {
        var velocity = initialVelocityKmS
        var integration = integratePlanetaryGravity(launchAu, velocity, startEpochMs, durationSeconds, moonGravitySources) ?: return null
        val target = arrivalAu * AU_KM
        val initialMiss = norm(integration.path.last().position - target)
        var miss = initialMiss
        var iterations = 0
        val finiteDifferenceKmS = when {
            durationSeconds < 10.0 * 86400.0 -> 0.1
            durationSeconds < 180.0 * 86400.0 -> 0.01
            durationSeconds < 2.0 * 365.25 * 86400.0 -> 0.001
            else -> 0.0001
        }
        for (iteration in 0 until MAX_SHOOTING_ITERATIONS) {
            if (miss <= SHOOTING_TOLERANCE_KM) break
            val endpoint = integration.path.last().position
            val basis = listOf(Vec3(1.0, 0.0, 0.0), Vec3(0.0, 1.0, 0.0), Vec3(0.0, 0.0, 1.0))
            val columns = ArrayList<Vec3>(3)
            for (axis in basis) {
                val perturbed = integratePlanetaryGravity(
                    launchAu, velocity + axis * finiteDifferenceKmS, startEpochMs, durationSeconds, moonGravitySources
                ) ?: break
                columns.add((perturbed.path.last().position - endpoint) * (1.0 / finiteDifferenceKmS))
            }
            val correction = solveLinear3(
                arrayOf(
                    doubleArrayOf(columns[0].x, columns[1].x, columns[2].x),
                    doubleArrayOf(columns[0].y, columns[1].y, columns[2].y),
                    doubleArrayOf(columns[0].z, columns[1].z, columns[2].z)
                ),
                doubleArrayOf(target.x - endpoint.x, target.y - endpoint.y, target.z - endpoint.z)
            ) ?: break
            var deltaVelocity = Vec3(correction[0], correction[1], correction[2])
            val maxDelta = 5.0
            if (norm(deltaVelocity) > maxDelta) deltaVelocity *= maxDelta / norm(deltaVelocity)
            var accepted: Pair<Vec3, IntegrationResult>? = null
            for (fraction in listOf(1.0, 0.5)) {
                val candidateVelocity = velocity + deltaVelocity * fraction
                val candidate = integratePlanetaryGravity(launchAu, candidateVelocity, startEpochMs, durationSeconds, moonGravitySources) ?: continue
                val candidateMiss = norm(candidate.path.last().position - target)
                if (candidateMiss < miss) {
                    accepted = candidateVelocity to candidate
                    miss = candidateMiss
                    break
                }
            }
            val improved = accepted ?: break
            velocity = improved.first
            integration = improved.second
            iterations++
        }
        return TransferSolution(velocity, integration, iterations, initialMiss)
    }

    private fun solveLinear3(matrix: Array<DoubleArray>, rhs: DoubleArray): DoubleArray? {
        val a = Array(3) { row -> DoubleArray(4) { col -> if (col < 3) matrix[row][col] else rhs[row] } }
        for (pivot in 0..2) {
            val best = (pivot..2).maxByOrNull { kotlin.math.abs(a[it][pivot]) } ?: return null
            if (kotlin.math.abs(a[best][pivot]) < 1e-12) return null
            val swap = a[pivot]; a[pivot] = a[best]; a[best] = swap
            val divisor = a[pivot][pivot]
            for (col in pivot..3) a[pivot][col] /= divisor
            for (row in 0..2) {
                if (row == pivot) continue
                val factor = a[row][pivot]
                for (col in pivot..3) a[row][col] -= factor * a[pivot][col]
            }
        }
        return DoubleArray(3) { a[it][3] }.takeIf { values -> values.all(Double::isFinite) }
    }

    private fun acceleration(position: Vec3, epochMs: Long, moonGravitySources: List<MoonGravitySource> = emptyList()): Vec3 {
        var total = position * (-MU_SUN_KM3_S2 / norm(position).coerceAtLeast(1.0).let { it * it * it })
        for ((body, mu) in planetaryGravity) {
            val bodyAu = bodyPosition(body, epochMs) ?: continue
            val barycenterKm = bodyAu * AU_KM
            val systemMoons = moonGravitySources.filter { it.parent.equals(body, ignoreCase = true) }
            // Only shift a parent center when its vector is a Horizons system
            // barycenter. Compact fallback positions describe the primary body.
            val de441BarycenterAvailable = JplPlanetEphemeris.positionAu(body, epochMs) != null
            val activeSystemMoons = if (de441BarycenterAvailable) systemMoons.mapNotNull { moon ->
                moonPositionAt(moon, epochMs)?.let { moon to it }
            } else emptyList()
            val representedMoonMu = if (body == "Pluto") activeSystemMoons.sumOf { it.first.muKm3S2 } else 0.0
            val parentMu = (mu - representedMoonMu).coerceAtLeast(1e-6)
            val weightedMoonOffset = activeSystemMoons.fold(Vec3(0.0, 0.0, 0.0)) { sum, (moon, moonPosition) ->
                sum + (moonPosition - barycenterKm) * moon.muKm3S2
            }
            // For Mars through Neptune, DE441 supplies system barycenters while the
            // stored planet GM is the primary-body GM. Recover the primary center
            // from the sampled moon offsets. Pluto's table GM is for the full system,
            // so remove represented satellite GM before applying the primary force.
            val bodyKm = barycenterKm - weightedMoonOffset * (1.0 / parentMu)
            val relative = bodyKm - position
            val distance = norm(relative)
            val radius = bodyRadiiKm[body] ?: 1.0
            val softenedDistance = maxOf(distance, radius)
            total += relative * (parentMu / (softenedDistance * softenedDistance * softenedDistance))
        }
        for (moon in moonGravitySources) {
            val moonPosition = moonPositionAt(moon, epochMs) ?: continue
            val relative = moonPosition - position
            val distance = maxOf(norm(relative), moon.target.radiusKm ?: 1.0)
            total += relative * (moon.muKm3S2 / (distance * distance * distance))
        }
        return total
    }

    private fun rk4(initial: State, dt: Double, epochMs: Long, moonGravitySources: List<MoonGravitySource> = emptyList()): State {
        val a1 = acceleration(initial.position, epochMs, moonGravitySources)
        val p2 = initial.position + initial.velocity * (dt / 2.0)
        val v2 = initial.velocity + a1 * (dt / 2.0)
        val a2 = acceleration(p2, epochMs + (dt * 500.0).toLong(), moonGravitySources)
        val p3 = initial.position + v2 * (dt / 2.0)
        val v3 = initial.velocity + a2 * (dt / 2.0)
        val a3 = acceleration(p3, epochMs + (dt * 500.0).toLong(), moonGravitySources)
        val p4 = initial.position + v3 * dt
        val v4 = initial.velocity + a3 * dt
        val a4 = acceleration(p4, epochMs + (dt * 1000.0).toLong(), moonGravitySources)
        val position = initial.position + (initial.velocity + v2 * 2.0 + v3 * 2.0 + v4) * (dt / 6.0)
        val velocity = initial.velocity + (a1 + a2 * 2.0 + a3 * 2.0 + a4) * (dt / 6.0)
        return State(position, velocity)
    }

    private fun trajectoryPositionAt(path: List<PathState>, epochMs: Long): Vec3 {
        val index = path.binarySearchBy(epochMs) { it.epochMs }
        if (index >= 0) return path[index].position * (1.0 / AU_KM)
        val upperIndex = (-index - 1).coerceIn(1, path.lastIndex)
        val a = path[upperIndex - 1]
        val b = path[upperIndex]
        val f = ((epochMs - a.epochMs).toDouble() / (b.epochMs - a.epochMs).coerceAtLeast(1L)).coerceIn(0.0, 1.0)
        val intervalSeconds = (b.epochMs - a.epochMs) / 1000.0
        return hermite(a, b, f, intervalSeconds) * (1.0 / AU_KM)
    }

    private fun trajectoryVelocityAt(path: List<PathState>, epochMs: Long): Vec3 {
        val index = path.binarySearchBy(epochMs) { it.epochMs }
        if (index >= 0) return path[index].velocity
        val upperIndex = (-index - 1).coerceIn(1, path.lastIndex)
        val a = path[upperIndex - 1]
        val b = path[upperIndex]
        val f = ((epochMs - a.epochMs).toDouble() / (b.epochMs - a.epochMs).coerceAtLeast(1L)).coerceIn(0.0, 1.0)
        return hermiteVelocity(a, b, f, (b.epochMs - a.epochMs) / 1000.0)
    }

    private fun recordedPositionAt(track: RecordedSpacecraftEphemeris.Track, epochMs: Long): Vec3? {
        val samples = track.samples
        if (samples.size < 2 || epochMs !in samples.first().epochMs..samples.last().epochMs) return null
        val index = samples.binarySearch { it.epochMs.compareTo(epochMs) }
        if (index >= 0) {
            val p = samples[index]
            return Vec3(p.xKm, p.yKm, p.zKm)
        }
        val upper = (-index - 1).coerceIn(1, samples.lastIndex)
        val a = samples[upper - 1]; val b = samples[upper]
        val span = b.epochMs - a.epochMs
        if (span <= 0L || span > (track.cadenceMs * 1.5).toLong()) return null
        val u = (epochMs - a.epochMs).toDouble() / span
        return Vec3(a.xKm + (b.xKm - a.xKm) * u, a.yKm + (b.yKm - a.yKm) * u, a.zKm + (b.zKm - a.zKm) * u)
    }

    private fun arrivalMissDistanceKm(path: List<PathState>, targetAu: Vec3): Double =
        norm(path.last().position - targetAu * AU_KM)

    private fun minimizeRelativeDistance(body: String, from: PathState, to: PathState): Pair<Double, Double> {
        val slices = 8
        val samples = (0..slices).map { i ->
            val fraction = i.toDouble() / slices
            fraction to relativeDistanceAt(body, from, to, fraction)
        }
        var best = samples.minByOrNull { it.second } ?: (0.5 to Double.POSITIVE_INFINITY)
        for (i in 1 until samples.lastIndex) {
            val sample = samples[i]
            if (sample.second > samples[i - 1].second || sample.second > samples[i + 1].second) continue
            var left = samples[i - 1].first
            var right = samples[i + 1].first
            val ratio = 0.6180339887498949
            var c = right - (right - left) * ratio
            var d = left + (right - left) * ratio
            var fc = relativeDistanceAt(body, from, to, c)
            var fd = relativeDistanceAt(body, from, to, d)
            repeat(36) {
                if (fc <= fd) {
                    right = d; d = c; fd = fc
                    c = right - (right - left) * ratio
                    fc = relativeDistanceAt(body, from, to, c)
                } else {
                    left = c; c = d; fc = fd
                    d = left + (right - left) * ratio
                    fd = relativeDistanceAt(body, from, to, d)
                }
            }
            val local = listOf(sample, c to fc, d to fd).minByOrNull { it.second }
            if (local != null && local.second < best.second) best = local
        }
        return best
    }

    /** Conservative chord bound: refine if the relative chord approaches the body's safety sphere. */
    private fun segmentMayContainEncounter(body: String, from: PathState, to: PathState, thresholdKm: Double): Boolean {
        val bodyFrom = bodyPosition(body, from.epochMs)?.times(AU_KM) ?: return true
        val bodyTo = bodyPosition(body, to.epochMs)?.times(AU_KM) ?: return true
        val relativeFrom = from.position - bodyFrom
        val relativeTo = to.position - bodyTo
        val delta = relativeTo - relativeFrom
        val denominator = dot(delta, delta)
        val fraction = if (denominator > 0.0) (-dot(relativeFrom, delta) / denominator).coerceIn(0.0, 1.0) else 0.0
        val chordClearance = norm(relativeFrom + delta * fraction)
        val spacecraftArc = norm(to.position - from.position)
        val bodyArc = norm(bodyTo - bodyFrom)
        // Any point deviates from a straight chord by at most the sum of each arc length.
        return chordClearance - spacecraftArc - bodyArc <= thresholdKm
    }

    private fun relativeDistanceAt(body: String, from: PathState, to: PathState, fraction: Double): Double {
        val epochMs = from.epochMs + ((to.epochMs - from.epochMs) * fraction).toLong()
        val dtSeconds = (to.epochMs - from.epochMs) / 1000.0
        val spacecraft = hermite(from, to, fraction, dtSeconds)
        val obstacle = bodyPosition(body, epochMs)?.times(AU_KM) ?: return Double.POSITIVE_INFINITY
        return norm(spacecraft - obstacle)
    }

    private fun hermite(from: PathState, to: PathState, fraction: Double, dtSeconds: Double): Vec3 {
        val u = fraction
        val u2 = u * u
        val u3 = u2 * u
        val h00 = 2.0 * u3 - 3.0 * u2 + 1.0
        val h10 = u3 - 2.0 * u2 + u
        val h01 = -2.0 * u3 + 3.0 * u2
        val h11 = u3 - u2
        return from.position * h00 + from.velocity * (h10 * dtSeconds) +
            to.position * h01 + to.velocity * (h11 * dtSeconds)
    }

    private fun hermiteVelocity(from: PathState, to: PathState, fraction: Double, dtSeconds: Double): Vec3 {
        val u = fraction
        val u2 = u * u
        val h00 = (6.0 * u2 - 6.0 * u) / dtSeconds
        val h10 = 3.0 * u2 - 4.0 * u + 1.0
        val h01 = (-6.0 * u2 + 6.0 * u) / dtSeconds
        val h11 = 3.0 * u2 - 2.0 * u
        return from.position * h00 + from.velocity * h10 + to.position * h01 + to.velocity * h11
    }

    private fun hermiteVector(fromPosition: Vec3, fromVelocity: Vec3, toPosition: Vec3, toVelocity: Vec3,
                              fraction: Double, dtSeconds: Double): Vec3 {
        val u = fraction
        val u2 = u * u
        val u3 = u2 * u
        return fromPosition * (2.0 * u3 - 3.0 * u2 + 1.0) + fromVelocity * ((u3 - 2.0 * u2 + u) * dtSeconds) +
            toPosition * (-2.0 * u3 + 3.0 * u2) + toVelocity * ((u3 - u2) * dtSeconds)
    }

    /** Minimum relative distance on a short SGP4/vehicle state interval. */
    private fun minimizeHermiteDistance(fromPosition: Vec3, fromVelocity: Vec3, toPosition: Vec3,
                                       toVelocity: Vec3, durationSeconds: Double): Pair<Double, Double> {
        fun distanceAt(fraction: Double) = norm(hermiteVector(
            fromPosition, fromVelocity, toPosition, toVelocity, fraction, durationSeconds
        ))
        var left = 0.0
        var right = 1.0
        val ratio = (sqrt(5.0) - 1.0) / 2.0
        var c = right - ratio * (right - left)
        var d = left + ratio * (right - left)
        var fc = distanceAt(c)
        var fd = distanceAt(d)
        repeat(32) {
            if (fc <= fd) {
                right = d; d = c; fd = fc
                c = right - ratio * (right - left); fc = distanceAt(c)
            } else {
                left = c; c = d; fc = fd
                d = left + ratio * (right - left); fd = distanceAt(d)
            }
        }
        return listOf(0.0 to distanceAt(0.0), 1.0 to distanceAt(1.0), c to fc, d to fd)
            .minByOrNull { it.second } ?: (0.5 to Double.POSITIVE_INFINITY)
    }

    private fun bodyPosition(body: String, epochMs: Long): Vec3? =
        SolarSystem.heliocentricPositionAu(body, calendarAt(epochMs), requestLunarData = false, useCachedLunarData = true)
            ?.let { Vec3(it.first, it.second, it.third) }

    /** JPL lunar days are prepared only around route segments passing near Earth. */
    private fun lunarEncounterCalendars(path: List<PathState>): List<Calendar> {
        val days = LinkedHashMap<Long, Calendar>()
        val earthScreenRadiusKm = 1_000_000.0
        for (index in 0 until path.lastIndex) {
            val from = path[index]
            val to = path[index + 1]
            val earthFrom = bodyPosition("Earth", from.epochMs)?.times(AU_KM) ?: continue
            val earthTo = bodyPosition("Earth", to.epochMs)?.times(AU_KM) ?: continue
            val relativeFrom = from.position - earthFrom
            val relativeTo = to.position - earthTo
            val delta = relativeTo - relativeFrom
            val denominator = dot(delta, delta)
            val fraction = if (denominator > 0.0) (-dot(relativeFrom, delta) / denominator).coerceIn(0.0, 1.0) else 0.0
            if (norm(relativeFrom + delta * fraction) > earthScreenRadiusKm) continue
            val epochMs = from.epochMs + ((to.epochMs - from.epochMs) * fraction).toLong()
            val calendar = calendarAt(epochMs)
            val day = Math.floorDiv(epochMs, MILLIS_PER_DAY.toLong())
            days.putIfAbsent(day, calendar)
        }
        return days.values.toList()
    }

    private fun approximateBodyApproaches(path: List<PathState>, safetyMarginKm: Double): List<Approach> =
        bodyRadiiKm.filterKeys { it != "Sun" }.mapNotNull { (body, radiusKm) ->
            var best = Approach(body, Double.POSITIVE_INFINITY, path.firstOrNull()?.epochMs ?: 0L)
            for (index in 0 until path.lastIndex) {
                val from = path[index]
                val to = path[index + 1]
                val bodyFrom = (bodyPosition(body, from.epochMs) ?: continue) * AU_KM
                val bodyTo = (bodyPosition(body, to.epochMs) ?: continue) * AU_KM
                val relativeFrom = from.position - bodyFrom
                val relativeDelta = (to.position - bodyTo) - relativeFrom
                val denominator = dot(relativeDelta, relativeDelta)
                val fraction = if (denominator > 0.0) (-dot(relativeFrom, relativeDelta) / denominator).coerceIn(0.0, 1.0) else 0.0
                val distance = norm(relativeFrom + relativeDelta * fraction)
                if (distance < best.distanceKm) best = Approach(body, distance,
                    from.epochMs + ((to.epochMs - from.epochMs) * fraction).toLong())
            }
            if (best.distanceKm.isFinite()) best.copy(clearanceKm = best.distanceKm - radiusKm - safetyMarginKm) else null
        }

    /** Screen the dense D–F ring annulus as a separate geometric hazard, not a planet collision. */
    private fun screenSaturnMainRings(path: List<PathState>, safetyMarginKm: Double): SaturnRingScreen {
        if (path.size < 2) return SaturnRingScreen(evaluated = true, coverageIncomplete = true,
            safetyMarginKm = safetyMarginKm)
        var incomplete = false
        var minimumDistance = Double.POSITIVE_INFINITY
        var closestEpochMs: Long? = null

        fun ringDistanceAt(from: PathState, to: PathState, fraction: Double): Double? {
            val epochMs = from.epochMs + ((to.epochMs - from.epochMs) * fraction).toLong()
            val saturn = bodyPosition("Saturn", epochMs)?.times(AU_KM) ?: return null
            val relative = hermite(from, to, fraction, (to.epochMs - from.epochMs) / 1000.0) - saturn
            val julianDay = epochMs / MILLIS_PER_DAY + 2_440_587.5
            val centuries = (julianDay - 2_451_545.0) / 36_525.0
            val rightAscension = Math.toRadians(40.589 - 0.036 * centuries)
            val declination = Math.toRadians(83.537 - 0.004 * centuries)
            val equatorialPole = Vec3(cos(declination) * cos(rightAscension),
                cos(declination) * sin(rightAscension), sin(declination))
            val pole = Vec3(equatorialPole.x,
                equatorialPole.y * cos(OBLIQUITY) + equatorialPole.z * sin(OBLIQUITY),
                -equatorialPole.y * sin(OBLIQUITY) + equatorialPole.z * cos(OBLIQUITY))
            val height = dot(relative, pole)
            val projectedRadius = norm(relative - pole * height)
            val radialGap = when {
                projectedRadius < SATURN_MAIN_RINGS_INNER_KM -> SATURN_MAIN_RINGS_INNER_KM - projectedRadius
                projectedRadius > SATURN_MAIN_RINGS_OUTER_KM -> projectedRadius - SATURN_MAIN_RINGS_OUTER_KM
                else -> 0.0
            }
            val verticalGap = (abs(height) - SATURN_RING_PLANE_HALF_THICKNESS_KM).coerceAtLeast(0.0)
            return sqrt(radialGap * radialGap + verticalGap * verticalGap)
        }

        fun retain(distance: Double, epochMs: Long) {
            if (distance < minimumDistance) {
                minimumDistance = distance
                closestEpochMs = epochMs
            }
        }

        for (index in 0 until path.lastIndex) {
            val from = path[index]
            val to = path[index + 1]
            val saturnFrom = bodyPosition("Saturn", from.epochMs)?.times(AU_KM)
            val saturnTo = bodyPosition("Saturn", to.epochMs)?.times(AU_KM)
            if (saturnFrom == null || saturnTo == null) {
                incomplete = true
                continue
            }
            val relativeFrom = from.position - saturnFrom
            val relativeTo = to.position - saturnTo
            val delta = relativeTo - relativeFrom
            val denominator = dot(delta, delta)
            val chordFraction = if (denominator > 0.0)
                (-dot(relativeFrom, delta) / denominator).coerceIn(0.0, 1.0) else 0.0
            val chordDistance = norm(relativeFrom + delta * chordFraction)
            val possibleArcDeviation = norm(to.position - from.position) + norm(saturnTo - saturnFrom)
            if (chordDistance - possibleArcDeviation > SATURN_MAIN_RINGS_OUTER_KM + safetyMarginKm + 1_000.0) continue

            val slices = 24
            val samples = (0..slices).map { sampleIndex ->
                val fraction = sampleIndex.toDouble() / slices
                fraction to ringDistanceAt(from, to, fraction)
            }
            samples.forEach { (fraction, distance) ->
                if (distance == null) incomplete = true
                else retain(distance, from.epochMs + ((to.epochMs - from.epochMs) * fraction).toLong())
            }
            for (sampleIndex in 1 until samples.lastIndex) {
                val current = samples[sampleIndex]
                val before = samples[sampleIndex - 1].second ?: continue
                val center = current.second ?: continue
                val after = samples[sampleIndex + 1].second ?: continue
                if (center > before || center > after) continue
                var left = samples[sampleIndex - 1].first
                var right = samples[sampleIndex + 1].first
                val ratio = (sqrt(5.0) - 1.0) / 2.0
                var c = right - ratio * (right - left)
                var d = left + ratio * (right - left)
                var fc = ringDistanceAt(from, to, c) ?: Double.POSITIVE_INFINITY
                var fd = ringDistanceAt(from, to, d) ?: Double.POSITIVE_INFINITY
                repeat(32) {
                    if (fc <= fd) {
                        right = d; d = c; fd = fc; c = right - ratio * (right - left)
                        fc = ringDistanceAt(from, to, c) ?: Double.POSITIVE_INFINITY
                    } else {
                        left = c; c = d; fc = fd; d = left + ratio * (right - left)
                        fd = ringDistanceAt(from, to, d) ?: Double.POSITIVE_INFINITY
                    }
                }
                val fraction = if (fc <= fd) c else d
                val distance = minOf(fc, fd)
                if (distance.isFinite()) retain(distance,
                    from.epochMs + ((to.epochMs - from.epochMs) * fraction).toLong())
                else incomplete = true
            }
        }
        return SaturnRingScreen(evaluated = true, coverageIncomplete = incomplete,
            minimumDistanceToAnnulusKm = minimumDistance, closestEpochMs = closestEpochMs,
            safetyMarginKm = safetyMarginKm)
    }

    private fun moonPositionAt(source: MoonGravitySource, epochMs: Long): Vec3? {
        val states = source.states
        if (states.size < 2 || epochMs < states.first().epochMs || epochMs > states.last().epochMs) return null
        val upper = states.binarySearch { it.epochMs.compareTo(epochMs) }.let { if (it >= 0) it else -it - 1 }.coerceIn(1, states.lastIndex)
        val a = states[upper - 1]
        val b = states[upper]
        val spanMs = b.epochMs - a.epochMs
        if (spanMs <= 0L) return Vec3(a.xKm, a.yKm, a.zKm)
        val u = ((epochMs - a.epochMs).toDouble() / spanMs).coerceIn(0.0, 1.0)
        val seconds = spanMs / 1000.0
        fun coordinate(p0: Double, v0: Double, p1: Double, v1: Double): Double {
            val u2 = u * u
            val u3 = u2 * u
            return (2.0 * u3 - 3.0 * u2 + 1.0) * p0 + (u3 - 2.0 * u2 + u) * seconds * v0 +
                (-2.0 * u3 + 3.0 * u2) * p1 + (u3 - u2) * seconds * v1
        }
        return Vec3(coordinate(a.xKm, a.vxKmS, b.xKm, b.vxKmS),
            coordinate(a.yKm, a.vyKmS, b.yKm, b.vyKmS), coordinate(a.zKm, a.vzKmS, b.zKm, b.vzKmS))
    }

    /** Baseline route samples plus denser epochs through near-Earth satellite encounter segments. */
    private fun satelliteScreenEpochs(path: List<PathState>, startMs: Long, endMs: Long): List<Long> {
        val epochs = LinkedHashSet<Long>()
        for (i in 0..64) epochs.add(startMs + ((endMs - startMs) * i / 64))
        val screeningRadiusKm = 250_000.0
        for (index in 0 until path.lastIndex) {
            val from = path[index]
            val to = path[index + 1]
            val earthFrom = bodyPosition("Earth", from.epochMs)?.times(AU_KM) ?: continue
            val earthTo = bodyPosition("Earth", to.epochMs)?.times(AU_KM) ?: continue
            val relativeFrom = from.position - earthFrom
            val relativeTo = to.position - earthTo
            val relativeDelta = relativeTo - relativeFrom
            val denominator = dot(relativeDelta, relativeDelta)
            val fraction = if (denominator > 0.0) (-dot(relativeFrom, relativeDelta) / denominator).coerceIn(0.0, 1.0) else 0.0
            val closestEarthDistanceKm = norm(relativeFrom + relativeDelta * fraction)
            if (closestEarthDistanceKm > screeningRadiusKm) continue
            val span = to.epochMs - from.epochMs
            val maxSatelliteStepMs = if (closestEarthDistanceKm <= CLOSE_EARTH_SATELLITE_RADIUS_KM)
                MAX_CLOSE_EARTH_SATELLITE_INTERVAL_MS else MAX_SATELLITE_INTERVAL_MS
            val subdivisions = ceil(span.toDouble() / maxSatelliteStepMs).toInt().coerceAtLeast(1)
            for (step in 0..subdivisions) epochs.add(from.epochMs + span * step / subdivisions)
        }
        return epochs.sorted()
    }

    private fun bodyVelocityKmS(body: String, epochMs: Long): Vec3 {
        val halfSpanMs = 3_600_000L
        val before = bodyPosition(body, epochMs - halfSpanMs) ?: return Vec3(0.0, 0.0, 0.0)
        val after = bodyPosition(body, epochMs + halfSpanMs) ?: return Vec3(0.0, 0.0, 0.0)
        return (after - before) * (AU_KM / (2.0 * halfSpanMs / 1000.0))
    }

    private fun earthPositionAu(epochMs: Long): Vec3 = bodyPosition("Earth", epochMs) ?: Vec3(0.0, 0.0, 0.0)

    /** Converts SGP4 TEME position and velocity to the route's approximate J2000 ecliptic frame. */
    private fun satelliteHeliocentricState(state: SatelliteState, earth: Vec3, earthVelocity: Vec3): SatelliteHeliocentricState {
        val relativePositionKm = temeToEclipticJ2000(state.xKm, state.yKm, state.zKm, state.epochMs)
        val relativeVelocityKmS = temeToEclipticJ2000(state.vxKmS, state.vyKmS, state.vzKmS, state.epochMs)
        return SatelliteHeliocentricState(
            earth + relativePositionKm * (1.0 / AU_KM),
            earthVelocity + relativeVelocityKmS
        )
    }

    private fun temeToEclipticJ2000(x: Double, y: Double, z: Double, epochMs: Long): Vec3 {
        val radiusKm = sqrt(x * x + y * y + z * z)
        if (radiusKm == 0.0) return Vec3(0.0, 0.0, 0.0)
        val ra = Math.toDegrees(kotlin.math.atan2(y, x))
        val dec = Math.toDegrees(kotlin.math.asin((z / radiusKm).coerceIn(-1.0, 1.0)))
        val epochYear = 2000.0 +
            (SkyMath.julianDay(calendarAt(epochMs)) - 2_451_545.0) / 365.25
        val (raJ2000Deg, decJ2000Deg) = SkyMath.precessEquatorial(ra, dec, epochYear, 2000.0)
        val raJ2000 = Math.toRadians(raJ2000Deg)
        val decJ2000 = Math.toRadians(decJ2000Deg)
        val xEquatorial = radiusKm * cos(decJ2000) * cos(raJ2000)
        val yEquatorial = radiusKm * cos(decJ2000) * sin(raJ2000)
        val zEquatorial = radiusKm * sin(decJ2000)
        val xEcliptic = xEquatorial
        val yEcliptic = yEquatorial * cos(OBLIQUITY) + zEquatorial * sin(OBLIQUITY)
        val zEcliptic = -yEquatorial * sin(OBLIQUITY) + zEquatorial * cos(OBLIQUITY)
        return Vec3(xEcliptic, yEcliptic, zEcliptic)
    }

    private fun distanceKm(a: Vec3, b: Vec3): Double =
        sqrt((a.x - b.x).pow(2) + (a.y - b.y).pow(2) + (a.z - b.z).pow(2)) * AU_KM

    private fun calendarAt(epochMs: Long): Calendar = GregorianCalendar(TimeZone.getTimeZone("UTC"), Locale.US).apply {
        gregorianChange = java.util.Date(Long.MIN_VALUE)
        timeInMillis = epochMs
    }

    private const val MILLIS_PER_DAY = 86_400_000.0
    private const val OBLIQUITY = 0.40909280422232897
}
