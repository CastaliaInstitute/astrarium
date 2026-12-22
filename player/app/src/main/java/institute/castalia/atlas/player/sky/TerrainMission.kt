package institute.castalia.atlas.player.sky

import org.json.JSONObject

/** Shared mission controls for the projector renderer and parent dashboard. */
object TerrainMission {
    private val lock = Any()
    private var running = false
    private var paused = false
    private var body = "Mars"
    private var latitude = -14.0
    private var longitude = -70.0
    private var destination = "Valles Marineris"
    private var trajectoryId = ""
    private var trajectoryTimeDirection = 1
    private var startedAt = 0L
    private var elapsedBeforePause = 0L

    fun start(bodyName: String, lat: Double, lon: Double, destinationName: String): JSONObject = synchronized(lock) {
        require(bodyName in setOf("Mercury", "Venus", "Earth", "Moon", "Mars", "Jupiter", "Io", "Saturn", "Titan", "Uranus", "Neptune", "Ceres", "Vesta", "Pluto", "Charon"))
        require(lat.isFinite() && lat in -90.0..90.0 && lon.isFinite() && lon in -180.0..180.0)
        body = bodyName
        latitude = lat
        longitude = lon
        destination = destinationName.take(80).ifBlank { "Probe approach" }
        elapsedBeforePause = 0L
        startedAt = System.currentTimeMillis()
        paused = false
        running = true
        trajectoryId = ""
        trajectoryTimeDirection = 1
        jsonLocked()
    }

    fun startTrajectory(bodyName: String, id: String, timeDirection: Int = 1): JSONObject = synchronized(lock) {
        require(bodyName in setOf("Solar System", "Mercury", "Venus", "Earth", "Moon", "Mars", "Jupiter", "Io", "Saturn", "Titan", "Uranus", "Neptune", "Ceres", "Vesta", "Pluto", "Charon"))
        require(id.matches(Regex("[a-zA-Z0-9_-]{1,64}")))
        require(timeDirection == -1 || timeDirection == 1)
        body = bodyName
        trajectoryId = id
        trajectoryTimeDirection = timeDirection
        destination = "Recorded probe trajectory"
        elapsedBeforePause = 0L
        startedAt = System.currentTimeMillis()
        paused = false
        running = true
        jsonLocked()
    }

    fun pause(): JSONObject = synchronized(lock) {
        if (running && !paused) elapsedBeforePause += System.currentTimeMillis() - startedAt
        paused = true
        jsonLocked()
    }

    fun resume(): JSONObject = synchronized(lock) {
        if (running && paused) startedAt = System.currentTimeMillis()
        paused = false
        jsonLocked()
    }

    fun stop(): JSONObject = synchronized(lock) {
        running = false
        paused = false
        trajectoryId = ""
        trajectoryTimeDirection = 1
        elapsedBeforePause = 0L
        jsonLocked()
    }

    fun state(): JSONObject = synchronized(lock) { jsonLocked() }

    /** Apply a room's authoritative terrain clock without restarting a matching mission each poll. */
    fun applySharedState(shared: JSONObject) = synchronized(lock) {
        val sharedRunning = shared.optBoolean("running", false)
        if (!sharedRunning) {
            if (running) stop()
            return@synchronized
        }
        val sharedBody = shared.optString("body", body)
        val sharedLatitude = shared.optDouble("latitude", latitude)
        val sharedLongitude = shared.optDouble("longitude", longitude)
        val sharedDestination = shared.optString("destination", destination).take(80)
        val sharedTrajectory = shared.optString("trajectoryId", "")
        val sharedDirection = if (shared.optInt("timeDirection", 1) < 0) -1 else 1
        val sharedPaused = shared.optBoolean("paused", false)
        val sharedElapsed = shared.optLong("elapsedMs", 0L).coerceAtLeast(0L)
        val sameMission = running && body == sharedBody && trajectoryId == sharedTrajectory &&
            (sharedTrajectory.isNotBlank() || (latitude == sharedLatitude && longitude == sharedLongitude && destination == sharedDestination)) &&
            trajectoryTimeDirection == sharedDirection
        body = sharedBody
        latitude = sharedLatitude
        longitude = sharedLongitude
        destination = sharedDestination
        trajectoryId = sharedTrajectory
        trajectoryTimeDirection = sharedDirection
        if (!sameMission || paused != sharedPaused || kotlin.math.abs((elapsedBeforePause + if (running && !paused) System.currentTimeMillis() - startedAt else 0L) - sharedElapsed) > 500L) {
            elapsedBeforePause = sharedElapsed
            startedAt = System.currentTimeMillis()
        }
        paused = sharedPaused
        running = true
    }

    private fun jsonLocked(): JSONObject {
        val elapsed = elapsedBeforePause + if (running && !paused) System.currentTimeMillis() - startedAt else 0L
        return JSONObject()
            .put("running", running)
            .put("paused", paused)
            .put("body", body)
            .put("latitude", latitude)
            .put("longitude", longitude)
            .put("destination", destination)
            .put("trajectoryId", trajectoryId)
            .put("timeDirection", trajectoryTimeDirection)
            .put("elapsedMs", elapsed)
    }
}
