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

/** Route-window Horizons vectors for a small, explicitly incomplete set of large asteroids and NEOs. */
object JplSmallBodyEphemeris {
    data class Target(val id: Int, val name: String, val radiusKm: Double)
    data class Coverage(val available: List<String>, val missing: List<String>, val startEpochMs: Long, val stopEpochMs: Long) {
        val complete: Boolean get() = missing.isEmpty()
    }
    private data class Range(val startMs: Long, val stopMs: Long, val states: List<JplPlanetEphemeris.State>)

    val targets = listOf(
        Target(1, "1 Ceres", 469.7), Target(2, "2 Pallas", 256.0), Target(4, "4 Vesta", 262.7),
        Target(10, "10 Hygiea", 217.0), Target(704, "704 Interamnia", 166.0),
        Target(433, "433 Eros", 8.4), Target(99942, "99942 Apophis", 0.185),
        Target(25143, "25143 Itokawa", 0.16)
    )

    private const val TAG = "JplSmallBodyEphemeris"
    private const val DAY_MS = 86_400_000L
    private const val TIMEOUT_MS = 30_000
    private const val WAIT_MS = 45_000L
    private const val MAX_RANGES_PER_TARGET = 4
    private val executor = Executors.newFixedThreadPool(targets.size)
    private val lock = Any()
    private val ranges = HashMap<Int, ArrayList<Range>>()
    @Volatile private var directory: File? = null

    fun initialize(cacheDir: File) {
        directory = File(cacheDir, "jpl-small-body-vectors").apply { mkdirs() }
    }

    /** Fetch route-bounded daily states; failures are returned as missing coverage, never as empty space. */
    fun prepareRoute(startEpochMs: Long, stopEpochMs: Long, waitMillis: Long = WAIT_MS): Coverage {
        require(stopEpochMs > startEpochMs) { "Small-body ephemeris interval must be positive." }
        val start = Math.floorDiv(startEpochMs, DAY_MS) * DAY_MS - DAY_MS
        val stop = Math.floorDiv(stopEpochMs, DAY_MS) * DAY_MS + 2 * DAY_MS
        val futures = targets.associateWith { target -> executor.submit<Range?> {
            cachedRange(target, start, stop) ?: runCatching { fetch(target, start, stop) }
                .onFailure { Log.w(TAG, "Horizons ${target.name} vectors unavailable", it) }
                .getOrNull()?.also { store(target, it) }
        } }
        val deadline = System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(waitMillis.coerceAtLeast(0))
        futures.values.forEach { future ->
            val remaining = deadline - System.nanoTime()
            if (remaining <= 0L) return@forEach
            runCatching { future.get(remaining, TimeUnit.NANOSECONDS) }
        }
        val available = targets.filter { rangeFor(it, start, stop) != null }.map { it.name }
        return Coverage(available, targets.map { it.name }.filterNot(available::contains), start, stop)
    }

    fun coverage(startEpochMs: Long, stopEpochMs: Long): Coverage {
        val start = Math.floorDiv(startEpochMs, DAY_MS) * DAY_MS - DAY_MS
        val stop = Math.floorDiv(stopEpochMs, DAY_MS) * DAY_MS + 2 * DAY_MS
        val available = targets.filter { rangeFor(it, start, stop) != null }.map { it.name }
        return Coverage(available, targets.map { it.name }.filterNot(available::contains), start, stop)
    }

    fun positionAu(target: Target, epochMs: Long): Triple<Double, Double, Double>? = stateAt(target, epochMs)?.let {
        Triple(it.xAu, it.yAu, it.zAu)
    }

    fun states(target: Target, startEpochMs: Long, stopEpochMs: Long): List<JplPlanetEphemeris.State>? {
        val range = rangeFor(target, startEpochMs, stopEpochMs) ?: return null
        return range.states.filter { it.epochMs in startEpochMs..stopEpochMs }
    }

    private fun stateAt(target: Target, epochMs: Long): JplPlanetEphemeris.State? {
        val range = synchronized(lock) { ranges[target.id]?.firstOrNull { epochMs in it.startMs..it.stopMs } }
            ?: loadStoredRanges(target).firstOrNull { epochMs in it.startMs..it.stopMs } ?: return null
        val states = range.states
        if (states.size < 2 || epochMs < states.first().epochMs || epochMs > states.last().epochMs) return null
        val found = states.binarySearch { it.epochMs.compareTo(epochMs) }
        if (found >= 0) return states[found]
        val upper = (-found - 1).coerceIn(1, states.lastIndex)
        val a = states[upper - 1]
        val b = states[upper]
        val spanDays = (b.epochMs - a.epochMs) / DAY_MS.toDouble()
        val u = ((epochMs - a.epochMs).toDouble() / (b.epochMs - a.epochMs)).coerceIn(0.0, 1.0)
        fun h(p0: Double, v0: Double, p1: Double, v1: Double): Double {
            val u2 = u * u; val u3 = u2 * u
            return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * spanDays * v0 +
                (-2 * u3 + 3 * u2) * p1 + (u3 - u2) * spanDays * v1
        }
        return JplPlanetEphemeris.State(epochMs,
            h(a.xAu, a.vxAuDay, b.xAu, b.vxAuDay), h(a.yAu, a.vyAuDay, b.yAu, b.vyAuDay), h(a.zAu, a.vzAuDay, b.zAu, b.vzAuDay),
            a.vxAuDay + (b.vxAuDay - a.vxAuDay) * u, a.vyAuDay + (b.vyAuDay - a.vyAuDay) * u,
            a.vzAuDay + (b.vzAuDay - a.vzAuDay) * u)
    }

    private fun rangeFor(target: Target, start: Long, stop: Long): Range? = synchronized(lock) {
        ranges[target.id]?.firstOrNull { it.startMs <= start && it.stopMs >= stop }
    } ?: loadStoredRanges(target).firstOrNull { it.startMs <= start && it.stopMs >= stop }

    private fun cachedRange(target: Target, start: Long, stop: Long): Range? = rangeFor(target, start, stop)

    private fun store(target: Target, range: Range) {
        runCatching { file(target, range.startMs, range.stopMs)?.writeText(encode(target, range).toString()) }
            .onFailure { Log.w(TAG, "Could not cache ${target.name} vectors", it) }
        synchronized(lock) {
            val stored = ranges.getOrPut(target.id) { ArrayList() }
            stored.removeAll { it.startMs == range.startMs && it.stopMs == range.stopMs }
            stored.add(range)
            while (stored.size > MAX_RANGES_PER_TARGET) stored.removeAt(0)
        }
        directory?.listFiles()?.filter { it.isFile && it.name.startsWith("${target.id}-") && it.extension == "json" }
            ?.sortedByDescending(File::lastModified)?.drop(MAX_RANGES_PER_TARGET)?.forEach(File::delete)
    }

    private fun loadStoredRanges(target: Target): List<Range> {
        val root = directory ?: return emptyList()
        val prefix = "${target.id}-"
        val loaded = root.listFiles()?.filter { it.isFile && it.name.startsWith(prefix) && it.extension == "json" }
            ?.mapNotNull { f -> runCatching {
            val json = JSONObject(f.readText())
            val rows = json.optJSONArray("states") ?: JSONArray()
            val states = (0 until rows.length()).mapNotNull stateMap@{ i ->
                val row = rows.optJSONArray(i) ?: return@stateMap null
                if (row.length() < 7) return@stateMap null
                JplPlanetEphemeris.State(row.getLong(0), row.getDouble(1), row.getDouble(2), row.getDouble(3),
                    row.getDouble(4), row.getDouble(5), row.getDouble(6))
            }
            if (states.size < 2) null else Range(json.getLong("startEpochMs"), json.getLong("stopEpochMs"), states)
        }.getOrNull() } ?: emptyList()
        synchronized(lock) {
            val stored = ranges.getOrPut(target.id) { ArrayList() }
            loaded.forEach { range -> if (stored.none { it.startMs == range.startMs && it.stopMs == range.stopMs }) stored.add(range) }
            while (stored.size > MAX_RANGES_PER_TARGET) stored.removeAt(0)
        }
        return loaded
    }

    private fun fetch(target: Target, startMs: Long, stopMs: Long): Range {
        val startJd = startMs / DAY_MS.toDouble() + 2_440_587.5
        val stopJd = stopMs / DAY_MS.toDouble() + 2_440_587.5
        val params = linkedMapOf(
            "format" to "json", "COMMAND" to "${target.id};", "CENTER" to "500@10", "EPHEM_TYPE" to "VECTORS",
            "VEC_TABLE" to "2", "VEC_CORR" to "NONE", "REF_PLANE" to "ECLIPTIC", "OUT_UNITS" to "AU-D",
            "TIME_TYPE" to "UT", "START_TIME" to "JD ${"%.9f".format(Locale.US, startJd)}",
            "STOP_TIME" to "JD ${"%.9f".format(Locale.US, stopJd)}", "STEP_SIZE" to "1d", "OBJ_DATA" to "NO"
        )
        val query = params.entries.joinToString("&") { (k, v) -> "${URLEncoder.encode(k, "UTF-8")}=${URLEncoder.encode(v, "UTF-8")}" }
        val connection = (URL("https://ssd.jpl.nasa.gov/api/horizons.api?$query").openConnection() as HttpURLConnection).apply {
            connectTimeout = TIMEOUT_MS; readTimeout = TIMEOUT_MS; requestMethod = "GET"
            setRequestProperty("Accept", "application/json")
            setRequestProperty("User-Agent", "Astrarium/0.1 curated small-body route screen")
        }
        val json = try { connection.inputStream.bufferedReader().use { JSONObject(it.readText()) } } finally { connection.disconnect() }
        if (json.has("error")) throw IllegalStateException(json.optString("error"))
        val text = json.optString("result")
        val begin = text.indexOf("\$\$SOE"); val end = text.indexOf("\$\$EOE")
        if (begin < 0 || end <= begin) throw IllegalStateException(text.lineSequence().take(8).joinToString(" ").take(500))
        val epochLine = Regex("^\\s*([+-]?[0-9]+(?:\\.[0-9]+)?)\\s*=")
        val component = Regex("\\b([XYZ]|VX|VY|VZ)\\s*=\\s*([+-]?(?:[0-9]+\\.?[0-9]*|\\.[0-9]+)(?:[Ee][+-]?[0-9]+)?)")
        val states = ArrayList<JplPlanetEphemeris.State>()
        val values = HashMap<String, Double>()
        var jd = Double.NaN
        fun flush() {
            if (jd.isFinite() && listOf("X", "Y", "Z", "VX", "VY", "VZ").all(values::containsKey)) {
                states.add(JplPlanetEphemeris.State(((jd - 2_440_587.5) * DAY_MS).toLong(),
                    values.getValue("X"), values.getValue("Y"), values.getValue("Z"), values.getValue("VX"), values.getValue("VY"), values.getValue("VZ")))
            }
            values.clear(); jd = Double.NaN
        }
        for (line in text.substring(begin + 5, end).lineSequence()) {
            val match = epochLine.find(line)
            if (match != null) { flush(); jd = match.groupValues[1].toDouble() }
            else component.findAll(line).forEach { values[it.groupValues[1]] = it.groupValues[2].toDouble() }
        }
        flush()
        if (states.size < 2) throw IllegalStateException("Horizons returned fewer than two ${target.name} vectors")
        val endpointToleranceMs = DAY_MS / 10
        if (kotlin.math.abs(states.first().epochMs - startMs) > endpointToleranceMs ||
            kotlin.math.abs(states.last().epochMs - stopMs) > endpointToleranceMs) {
            throw IllegalStateException("Horizons ${target.name} vectors do not span the requested route interval")
        }
        if (states.zipWithNext().any { (a, b) -> b.epochMs - a.epochMs !in (DAY_MS * 9 / 10)..(DAY_MS * 11 / 10) }) {
            throw IllegalStateException("Horizons ${target.name} vectors contain a gap in the requested daily series")
        }
        return Range(startMs, stopMs, states)
    }

    private fun encode(target: Target, range: Range) = JSONObject()
        .put("schemaVersion", 1).put("source", "NASA/JPL Horizons API").put("target", target.name)
        .put("center", "Sun").put("frame", "Ecliptic J2000").put("timeScale", "UTC input; geometric states")
        .put("startEpochMs", range.startMs).put("stopEpochMs", range.stopMs)
        .put("states", JSONArray().apply { range.states.forEach { s ->
            put(JSONArray().put(s.epochMs).put(s.xAu).put(s.yAu).put(s.zAu).put(s.vxAuDay).put(s.vyAuDay).put(s.vzAuDay))
        } })

    private fun file(target: Target, start: Long, stop: Long): File? = directory?.let { root ->
        File(root, "${target.id}-${start}-${stop}.json")
    }
}
