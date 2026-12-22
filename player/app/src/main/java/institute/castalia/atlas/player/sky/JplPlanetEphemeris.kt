package institute.castalia.atlas.player.sky

import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/** Daily DE441 planet and Pluto-system barycenter vectors downloaded from Horizons and interpolated. */
object JplPlanetEphemeris {
    data class State(
        val epochMs: Long,
        val xAu: Double, val yAu: Double, val zAu: Double,
        val vxAuDay: Double, val vyAuDay: Double, val vzAuDay: Double
    )

    data class Coverage(
        val source: String,
        val startEpochMs: Long,
        val stopEpochMs: Long,
        val availableBodies: List<String>,
        val missingBodies: List<String>,
        val samplesPerBody: Int
    ) {
        val complete: Boolean get() = missingBodies.isEmpty()
    }

    private data class Body(val name: String, val horizonsId: Int)
    private data class Range(val startMs: Long, val stopMs: Long, val states: List<State>)

    private const val TAG = "JplPlanetEphemeris"
    private const val DAY_MS = 86_400_000L
    private const val REQUEST_TIMEOUT_MS = 20_000
    private const val PREPARE_WAIT_MS = 45_000L
    private const val MAX_RANGES_PER_BODY = 4
    private const val MAX_PENDING_SKY_RANGES = 2
    private const val RETRY_DELAY_MS = 5 * 60_000L
    private val bodies = listOf(
        Body("Mercury", 199), Body("Venus", 299), Body("Earth", 399), Body("Mars", 4),
        Body("Jupiter", 5), Body("Saturn", 6), Body("Uranus", 7), Body("Neptune", 8), Body("Pluto", 9)
    )
    private val executor = Executors.newFixedThreadPool(bodies.size) { runnable ->
        Thread(runnable, "jpl-de441-planets").apply { isDaemon = true }
    }
    private val lock = Any()
    private val ranges = HashMap<String, ArrayList<Range>>()
    private val skyRequestExecutor = Executors.newSingleThreadExecutor { runnable ->
        Thread(runnable, "jpl-de441-sky-request").apply { isDaemon = true }
    }
    private val pendingSkyRanges = ConcurrentHashMap.newKeySet<String>()
    private val retryAfter = ConcurrentHashMap<String, Long>()
    @Volatile private var directory: File? = null
    @Volatile var onDataChanged: (() -> Unit)? = null

    fun initialize(cacheDir: File) {
        directory = File(cacheDir, "jpl-de441-planet-vectors").apply { mkdirs() }
    }

    /** Schedule a small DE441 interval for sky rendering without blocking the frame thread. */
    fun requestSkyEpoch(epochMs: Long) {
        val (start, stop) = intervalBounds(epochMs, epochMs + 1L)
        val key = "$start:$stop"
        if (rangeCovered(start, stop)) return
        if (System.currentTimeMillis() < (retryAfter[key] ?: 0L)) return
        if (pendingSkyRanges.size >= MAX_PENDING_SKY_RANGES || !pendingSkyRanges.add(key)) return
        skyRequestExecutor.execute {
            try {
                val coverage = prepareRoute(epochMs, epochMs + 1L)
                if (coverage.complete) retryAfter.remove(key)
                else retryAfter[key] = System.currentTimeMillis() + RETRY_DELAY_MS
            } catch (e: Exception) {
                Log.w(TAG, "Could not prepare historical sky ephemeris", e)
                retryAfter[key] = System.currentTimeMillis() + RETRY_DELAY_MS
            } finally {
                pendingSkyRanges.remove(key)
                onDataChanged?.invoke()
            }
        }
    }

    fun skyStatus(epochMs: Long): String {
        val (start, stop) = intervalBounds(epochMs, epochMs + 1L)
        val count = bodies.count { rangeFor(it.name, start, stop) != null }
        val plutoAvailable = rangeFor("Pluto", start, stop) != null
        val plutoStatus = if (plutoAvailable) "Pluto barycenter available" else "Pluto unavailable without DE441"
        return if (count == bodies.size) "DE441 planetary states · $count/${bodies.size} bodies"
        else if ("$start:$stop" in pendingSkyRanges) "DE441 states loading · $count/${bodies.size} bodies · compact fallback for eight planets · $plutoStatus"
        else "DE441 states · $count/${bodies.size} bodies · compact fallback for eight planets · $plutoStatus"
    }

    private fun rangeCovered(start: Long, stop: Long): Boolean = bodies.all { rangeFor(it.name, start, stop) != null }

    /** Fetches all heliocentric planet histories for a requested route window, using UTC Julian days. */
    fun prepareRoute(startEpochMs: Long, stopEpochMs: Long, waitMillis: Long = PREPARE_WAIT_MS): Coverage {
        require(stopEpochMs > startEpochMs) { "Ephemeris interval must be positive." }
        val (start, stop) = intervalBounds(startEpochMs, stopEpochMs)
        val futures = LinkedHashMap<Body, java.util.concurrent.Future<Range?>>()
        for (body in bodies) {
            val diskRange = loadRangeFromDisk(body, start, stop)
            if (diskRange != null) {
                store(body.name, diskRange)
                continue
            }
            if (rangeFor(body.name, start, stop) != null) continue
            futures[body] = executor.submit<Range?> {
                try {
                    fetch(body, start, stop).also { range -> if (range != null) store(body.name, range) }
                } catch (e: Exception) {
                    Log.w(TAG, "DE441 ${body.name} vectors unavailable", e)
                    null
                }
            }
        }
        val deadline = System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(waitMillis.coerceAtLeast(0L))
        for ((_, future) in futures) {
            val remaining = deadline - System.nanoTime()
            if (remaining <= 0L) break
            try { future.get(remaining, TimeUnit.NANOSECONDS) } catch (_: Exception) { }
        }
        return coverage(startEpochMs, stopEpochMs)
    }

    /** Coverage already on disk or in memory; does not initiate network requests. */
    fun coverage(startEpochMs: Long, stopEpochMs: Long): Coverage {
        require(stopEpochMs > startEpochMs) { "Ephemeris interval must be positive." }
        val (start, stop) = intervalBounds(startEpochMs, stopEpochMs)
        val available = bodies.filter { rangeFor(it.name, start, stop) != null }.map { it.name }
        val counts = bodies.mapNotNull { rangeFor(it.name, start, stop)?.states?.size }
        return Coverage(
            source = "NASA/JPL Horizons DE441, geometric vectors; 1-day cadence with cubic Hermite interpolation",
            startEpochMs = start,
            stopEpochMs = stop,
            availableBodies = available,
            missingBodies = bodies.map { it.name }.filterNot(available::contains),
            samplesPerBody = counts.minOrNull() ?: 0
        )
    }

    private fun intervalBounds(startEpochMs: Long, stopEpochMs: Long): Pair<Long, Long> =
        (Math.floorDiv(startEpochMs, DAY_MS) * DAY_MS - DAY_MS) to
            (Math.floorDiv(stopEpochMs, DAY_MS) * DAY_MS + 2 * DAY_MS)

    /** Heliocentric ecliptic-J2000 state if a cached route interval covers this epoch. */
    fun positionAu(body: String, epochMs: Long): Triple<Double, Double, Double>? =
        stateAt(body, epochMs)?.let { Triple(it.xAu, it.yAu, it.zAu) }

    fun stateAt(body: String, epochMs: Long): State? {
        val range = synchronized(lock) {
            ranges[body]?.firstOrNull { epochMs in it.startMs..it.stopMs }
        } ?: return null
        val states = range.states
        if (states.size < 2 || epochMs < states.first().epochMs || epochMs > states.last().epochMs) return null
        val found = states.binarySearch { it.epochMs.compareTo(epochMs) }
        if (found >= 0) return states[found]
        val upper = (-found - 1).coerceIn(1, states.lastIndex)
        val a = states[upper - 1]
        val b = states[upper]
        val spanDays = (b.epochMs - a.epochMs) / DAY_MS.toDouble()
        if (spanDays <= 0.0) return a
        val u = ((epochMs - a.epochMs).toDouble() / (b.epochMs - a.epochMs)).coerceIn(0.0, 1.0)
        fun hermite(p0: Double, v0: Double, p1: Double, v1: Double): Double {
            val u2 = u * u
            val u3 = u2 * u
            return (2.0 * u3 - 3.0 * u2 + 1.0) * p0 + (u3 - 2.0 * u2 + u) * spanDays * v0 +
                (-2.0 * u3 + 3.0 * u2) * p1 + (u3 - u2) * spanDays * v1
        }
        return State(epochMs,
            hermite(a.xAu, a.vxAuDay, b.xAu, b.vxAuDay),
            hermite(a.yAu, a.vyAuDay, b.yAu, b.vyAuDay),
            hermite(a.zAu, a.vzAuDay, b.zAu, b.vzAuDay),
            a.vxAuDay + (b.vxAuDay - a.vxAuDay) * u,
            a.vyAuDay + (b.vyAuDay - a.vyAuDay) * u,
            a.vzAuDay + (b.vzAuDay - a.vzAuDay) * u)
    }

    private fun rangeFor(body: String, start: Long, stop: Long): Range? = synchronized(lock) {
        ranges[body]?.firstOrNull { it.startMs <= start && it.stopMs >= stop }
    }

    private fun store(body: String, range: Range) {
        var merged = range
        val absorbedRanges = ArrayList<Range>()
        synchronized(lock) {
            val stored = ranges.getOrPut(body) { ArrayList() }
            var absorbed: List<Range>
            do {
                absorbed = stored.filter { it.startMs <= merged.stopMs && it.stopMs >= merged.startMs }
                if (absorbed.isNotEmpty()) {
                    absorbedRanges.addAll(absorbed)
                    val all = (absorbed.flatMap { it.states } + merged.states)
                        .distinctBy { it.epochMs }.sortedBy { it.epochMs }
                    merged = Range(
                        minOf(merged.startMs, absorbed.minOf { it.startMs }),
                        maxOf(merged.stopMs, absorbed.maxOf { it.stopMs }),
                        all
                    )
                    stored.removeAll(absorbed.toSet())
                }
            } while (absorbed.isNotEmpty())
            stored.add(merged)
            while (stored.size > MAX_RANGES_PER_BODY) stored.removeAt(0)
        }
        val file = rangeFile(body, merged.startMs, merged.stopMs) ?: return
        runCatching {
            file.parentFile?.mkdirs()
            file.writeText(encode(body, merged).toString())
            val prefix = "${body.lowercase(Locale.US)}-"
            absorbedRanges.forEach { old ->
                val oldFile = rangeFile(body, old.startMs, old.stopMs)
                if (oldFile != null && oldFile != file && oldFile.name.startsWith(prefix)) oldFile.delete()
            }
        }.onFailure { Log.w(TAG, "Could not cache DE441 ${body} vectors", it) }
        onDataChanged?.invoke()
    }

    private fun loadRangeFromDisk(body: Body, start: Long, stop: Long): Range? {
        val root = directory ?: return null
        val prefix = "${body.name.lowercase(Locale.US)}-"
        val candidates = root.listFiles { file -> file.isFile && file.name.startsWith(prefix) && file.name.endsWith(".json") }
            ?: return null
        return candidates.asSequence().mapNotNull { file -> runCatching {
            val json = JSONObject(file.readText())
            val rangeStart = json.optLong("startEpochMs", Long.MIN_VALUE)
            val rangeStop = json.optLong("stopEpochMs", Long.MIN_VALUE)
            if (rangeStart > start || rangeStop < stop) return@runCatching null
            val rows = json.optJSONArray("states") ?: JSONArray()
            val states = (0 until rows.length()).mapNotNull stateRows@{ i ->
                val row = rows.optJSONArray(i) ?: return@stateRows null
                if (row.length() < 7) return@stateRows null
                State(row.getLong(0), row.getDouble(1), row.getDouble(2), row.getDouble(3),
                    row.getDouble(4), row.getDouble(5), row.getDouble(6))
            }
            if (states.size < 2) null else Range(rangeStart, rangeStop, states)
        }.getOrNull() }.minByOrNull { it.stopMs - it.startMs }
    }

    private fun fetch(body: Body, startMs: Long, stopMs: Long): Range? {
        val startJd = startMs / DAY_MS.toDouble() + 2_440_587.5
        val stopJd = stopMs / DAY_MS.toDouble() + 2_440_587.5
        val parameters = linkedMapOf(
            "format" to "json", "COMMAND" to body.horizonsId.toString(), "CENTER" to "500@10",
            "EPHEM_TYPE" to "VECTORS", "VEC_TABLE" to "2", "VEC_CORR" to "NONE",
            "REF_PLANE" to "ECLIPTIC", "OUT_UNITS" to "AU-D", "TIME_TYPE" to "UT",
            "START_TIME" to "JD ${"%.9f".format(Locale.US, startJd)}",
            "STOP_TIME" to "JD ${"%.9f".format(Locale.US, stopJd)}", "STEP_SIZE" to "1d", "OBJ_DATA" to "NO"
        )
        val query = parameters.entries.joinToString("&") { (key, value) ->
            "${URLEncoder.encode(key, "UTF-8")}=${URLEncoder.encode(value, "UTF-8")}"
        }
        val connection = (URL("https://ssd.jpl.nasa.gov/api/horizons.api?$query").openConnection() as HttpURLConnection).apply {
            connectTimeout = REQUEST_TIMEOUT_MS
            readTimeout = REQUEST_TIMEOUT_MS
            requestMethod = "GET"
            setRequestProperty("Accept", "application/json")
            setRequestProperty("User-Agent", "Astrarium/0.1 DE441 route ephemeris")
        }
        val json = try { connection.inputStream.bufferedReader().use { JSONObject(it.readText()) } }
            finally { connection.disconnect() }
        if (json.has("error")) throw IllegalStateException(json.optString("error"))
        val result = json.optString("result")
        val begin = result.indexOf("\$\$SOE")
        val end = result.indexOf("\$\$EOE")
        if (begin < 0 || end <= begin) throw IllegalStateException("Horizons vector table missing for ${body.name}")
        val epochLine = Regex("^\\s*([+-]?[0-9]+(?:\\.[0-9]+)?)\\s*=")
        val component = Regex("\\b([XYZ]|VX|VY|VZ)\\s*=\\s*([+-]?(?:[0-9]+\\.?[0-9]*|\\.[0-9]+)(?:[Ee][+-]?[0-9]+)?)")
        val states = ArrayList<State>()
        val values = HashMap<String, Double>()
        var jd = Double.NaN
        fun flush() {
            if (jd.isFinite() && listOf("X", "Y", "Z", "VX", "VY", "VZ").all(values::containsKey)) {
                val epoch = ((jd - 2_440_587.5) * DAY_MS).toLong()
                states.add(State(epoch, values.getValue("X"), values.getValue("Y"), values.getValue("Z"),
                    values.getValue("VX"), values.getValue("VY"), values.getValue("VZ")))
            }
            values.clear()
            jd = Double.NaN
        }
        for (line in result.substring(begin + 5, end).lineSequence()) {
            val match = epochLine.find(line)
            if (match != null) {
                flush()
                jd = match.groupValues[1].toDouble()
            } else {
                component.findAll(line).forEach { values[it.groupValues[1]] = it.groupValues[2].toDouble() }
            }
        }
        flush()
        if (states.size < 2) throw IllegalStateException("Horizons returned too few ${body.name} vectors")
        return Range(startMs, stopMs, states)
    }

    private fun encode(body: String, range: Range) = JSONObject()
        .put("schemaVersion", 1).put("source", "NASA/JPL Horizons API")
        .put("ephemeris", "DE441").put("target", body).put("center", "Sun")
        .put("frame", "Ecliptic J2000").put("timeScale", "UTC input; geometric states")
        .put("startEpochMs", range.startMs).put("stopEpochMs", range.stopMs)
        .put("states", JSONArray().apply { range.states.forEach { s ->
            put(JSONArray().put(s.epochMs).put(s.xAu).put(s.yAu).put(s.zAu)
                .put(s.vxAuDay).put(s.vyAuDay).put(s.vzAuDay))
        } })

    private fun rangeFile(body: String, start: Long, stop: Long): File? = directory?.let { root ->
        File(root, "${body.lowercase(Locale.US)}-${start}-${stop}.json")
    }
}
