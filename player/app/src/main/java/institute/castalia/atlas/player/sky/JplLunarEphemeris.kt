package institute.castalia.atlas.player.sky

import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.Calendar
import java.util.GregorianCalendar
import java.util.LinkedHashMap
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.Executors

/** On-demand JPL Horizons lunar vectors, persisted by UTC day and interpolated locally. */
object JplLunarEphemeris {
    data class State(val epochMs: Long, val xKm: Double, val yKm: Double, val zKm: Double,
                     val vxKmS: Double, val vyKmS: Double, val vzKmS: Double)
    data class Coverage(val state: String, val source: String, val sampleCount: Int, val firstEpochMs: Long?, val lastEpochMs: Long?)

    private const val TAG = "JplLunarEphemeris"
    private const val HOURS_PER_DAY = 24
    private const val DAY_MS = 86_400_000L
    private const val CONNECT_TIMEOUT_MS = 8_000
    private const val READ_TIMEOUT_MS = 12_000
    private const val MAX_MEMORY_DAYS = 45
    private val lock = Any()
    private val executor = Executors.newSingleThreadExecutor { runnable -> Thread(runnable, "jpl-lunar-ephemeris").apply { isDaemon = true } }
    private val byDay = LinkedHashMap<String, List<State>>()
    private val loadingDays = HashSet<String>()
    private val failedAt = HashMap<String, Long>()
    @Volatile private var directory: File? = null
    @Volatile var onDataChanged: (() -> Unit)? = null

    fun initialize(cacheDir: File) {
        directory = File(cacheDir, "jpl-lunar-ephemeris").apply { mkdirs() }
    }

    /** Returns a cubic-Hermite interpolated geocentric state; schedules a day fetch on cache miss. */
    fun stateAt(cal: Calendar): State? = stateAt(cal, requestMissing = true)

    /** Returns an interpolated state only if already cached; never starts network work. */
    fun cachedStateAt(cal: Calendar): State? = stateAt(cal, requestMissing = false)

    /** Load a bounded set of route endpoint days before integration, then freeze availability for the caller. */
    fun prepareEpochs(calendars: List<Calendar>, waitMillis: Long = 12_000L): List<State?> {
        val unique = calendars.distinctBy { dayKey(it.timeInMillis) }
        unique.forEach { cal ->
            if (cachedStateAt(cal) == null) requestDay(dayKey(cal.timeInMillis), cal.timeInMillis)
        }
        val deadline = System.currentTimeMillis() + waitMillis
        while (System.currentTimeMillis() < deadline && unique.any { cachedStateAt(it) == null }) {
            try { Thread.sleep(25) } catch (_: InterruptedException) {
                Thread.currentThread().interrupt()
                break
            }
        }
        return calendars.map(::cachedStateAt)
    }

    private fun stateAt(cal: Calendar, requestMissing: Boolean): State? {
        val epochMs = cal.timeInMillis
        val key = dayKey(epochMs)
        val states = cachedDay(key) ?: run {
            if (requestMissing) requestDay(key, epochMs)
            return null
        }
        if (states.size < 2) return null
        val index = ((epochMs - dayStart(epochMs)) / 3_600_000L).toInt().coerceIn(0, HOURS_PER_DAY - 1)
        val from = states[index]
        val to = states[index + 1]
        val durationSeconds = (to.epochMs - from.epochMs) / 1000.0
        if (durationSeconds <= 0.0) return from
        val fraction = ((epochMs - from.epochMs).toDouble() / (to.epochMs - from.epochMs)).coerceIn(0.0, 1.0)
        fun component(p0: Double, v0: Double, p1: Double, v1: Double): Double {
            val u2 = fraction * fraction
            val u3 = u2 * fraction
            val h00 = 2.0 * u3 - 3.0 * u2 + 1.0
            val h10 = u3 - 2.0 * u2 + fraction
            val h01 = -2.0 * u3 + 3.0 * u2
            val h11 = u3 - u2
            return p0 * h00 + v0 * (h10 * durationSeconds) + p1 * h01 + v1 * (h11 * durationSeconds)
        }
        val x = component(from.xKm, from.vxKmS, to.xKm, to.vxKmS)
        val y = component(from.yKm, from.vyKmS, to.yKm, to.vyKmS)
        val z = component(from.zKm, from.vzKmS, to.zKm, to.vzKmS)
        val vx = from.vxKmS + (to.vxKmS - from.vxKmS) * fraction
        val vy = from.vyKmS + (to.vyKmS - from.vyKmS) * fraction
        val vz = from.vzKmS + (to.vzKmS - from.vzKmS) * fraction
        return State(epochMs, x, y, z, vx, vy, vz)
    }

    fun coverage(cal: Calendar): Coverage {
        val epoch = cal.timeInMillis
        val key = dayKey(epoch)
        cachedDay(key)?.let { return Coverage("available", "JPL Horizons API", it.size, it.firstOrNull()?.epochMs, it.lastOrNull()?.epochMs) }
        synchronized(lock) {
            if (key in loadingDays) return Coverage("loading", "JPL Horizons API", 0, null, null)
            if (key in failedAt && System.currentTimeMillis() - (failedAt[key] ?: 0L) < 5 * 60_000L)
                return Coverage("unavailable", "JPL Horizons API", 0, null, null)
        }
        return Coverage("not_loaded", "JPL Horizons API", 0, null, null)
    }

    private fun cachedDay(key: String): List<State>? {
        synchronized(lock) { byDay[key]?.let { return it } }
        val file = directory?.let { File(it, "$key.json") } ?: return null
        if (!file.isFile) return null
        val states = runCatching { decode(JSONObject(file.readText())) }.getOrNull() ?: return null
        synchronized(lock) { putMemory(key, states) }
        return states
    }

    private fun requestDay(key: String, exampleEpochMs: Long) {
        val now = System.currentTimeMillis()
        synchronized(lock) {
            if (key in byDay || key in loadingDays || (now - (failedAt[key] ?: 0L) < 5 * 60_000L && failedAt.containsKey(key))) return
            loadingDays.add(key)
        }
        executor.execute {
            try {
                val states = fetchDay(exampleEpochMs)
                val encoded = encode(states)
                directory?.let { cache ->
                    val file = File(cache, "$key.json")
                    file.parentFile?.mkdirs()
                    file.writeText(encoded.toString())
                }
                synchronized(lock) { putMemory(key, states); failedAt.remove(key); loadingDays.remove(key) }
            } catch (e: Exception) {
                Log.w(TAG, "Lunar vectors unavailable for $key", e)
                synchronized(lock) { loadingDays.remove(key); failedAt[key] = System.currentTimeMillis() }
            }
            onDataChanged?.invoke()
        }
    }

    private fun fetchDay(exampleEpochMs: Long): List<State> {
        val start = dayStart(exampleEpochMs)
        val epochs = (0..HOURS_PER_DAY).map { start + it * 3_600_000L }
        val tlist = epochs.joinToString(",") { "%.9f".format(Locale.US, it / DAY_MS.toDouble() + 2_440_587.5) }
        val parameters = linkedMapOf(
            "format" to "json", "COMMAND" to "301", "CENTER" to "500@399",
            "EPHEM_TYPE" to "VECTORS", "VEC_TABLE" to "2", "VEC_CORR" to "NONE",
            "REF_PLANE" to "ECLIPTIC", "OUT_UNITS" to "KM-S", "TIME_TYPE" to "UT",
            "TLIST_TYPE" to "JD", "TLIST" to tlist, "OBJ_DATA" to "NO"
        )
        val query = parameters.entries.joinToString("&") { (key, value) -> "$key=${URLEncoder.encode(value, "UTF-8")}" }
        val connection = (URL("https://ssd.jpl.nasa.gov/api/horizons.api?$query").openConnection() as HttpURLConnection).apply {
            connectTimeout = CONNECT_TIMEOUT_MS
            readTimeout = READ_TIMEOUT_MS
            requestMethod = "GET"
            setRequestProperty("Accept", "application/json")
            setRequestProperty("User-Agent", "Astrarium/0.1 historical lunar sky")
        }
        val json = try { connection.inputStream.bufferedReader().use { JSONObject(it.readText()) } }
            finally { connection.disconnect() }
        if (json.has("error")) throw IllegalStateException(json.optString("error"))
        val result = json.optString("result")
        val begin = result.indexOf("\$\$SOE")
        val end = result.indexOf("\$\$EOE")
        if (begin < 0 || end <= begin) throw IllegalStateException("Horizons lunar vector table is missing")
        val epochLine = Regex("^\\s*([+-]?[0-9]+(?:\\.[0-9]+)?)\\s*=")
        val component = Regex("\\b([XYZ]|VX|VY|VZ)\\s*=\\s*([+-]?(?:[0-9]+\\.?[0-9]*|\\.[0-9]+)(?:[Ee][+-]?[0-9]+)?)")
        val rows = ArrayList<State>()
        val values = HashMap<String, Double>()
        var index = 0
        fun flush() {
            if (values.size == 6 && index < epochs.size) {
                rows.add(State(epochs[index], values.getValue("X"), values.getValue("Y"), values.getValue("Z"),
                    values.getValue("VX"), values.getValue("VY"), values.getValue("VZ")))
                index++
            }
            values.clear()
        }
        for (line in result.substring(begin + 5, end).lineSequence()) {
            if (epochLine.containsMatchIn(line)) { flush(); continue }
            component.findAll(line).forEach { values[it.groupValues[1]] = it.groupValues[2].toDouble() }
        }
        flush()
        if (rows.size != epochs.size) throw IllegalStateException("Horizons returned ${rows.size}/${epochs.size} lunar states")
        return rows
    }

    private fun encode(states: List<State>) = JSONObject()
        .put("schemaVersion", 1).put("source", "JPL Horizons API")
        .put("target", 301).put("center", 399).put("frame", "ECLIPTIC J2000")
        .put("timeScale", "UT input; states evaluated by Horizons")
        .put("states", JSONArray().apply { states.forEach { s ->
            put(JSONArray().put(s.epochMs).put(s.xKm).put(s.yKm).put(s.zKm).put(s.vxKmS).put(s.vyKmS).put(s.vzKmS))
        } })

    private fun decode(json: JSONObject): List<State> {
        val array = json.optJSONArray("states") ?: JSONArray()
        return (0 until array.length()).mapNotNull { index ->
            val state = array.optJSONArray(index) ?: return@mapNotNull null
            if (state.length() < 7) return@mapNotNull null
            State(state.getLong(0), state.getDouble(1), state.getDouble(2), state.getDouble(3),
                state.getDouble(4), state.getDouble(5), state.getDouble(6))
        }
    }

    private fun putMemory(key: String, states: List<State>) {
        byDay[key] = states
        while (byDay.size > MAX_MEMORY_DAYS) byDay.remove(byDay.keys.first())
    }

    private fun dayStart(epochMs: Long): Long = Math.floorDiv(epochMs, DAY_MS) * DAY_MS
    private fun dayKey(epochMs: Long): String {
        val calendar = GregorianCalendar(TimeZone.getTimeZone("UTC"), Locale.US).apply {
            gregorianChange = java.util.Date(Long.MIN_VALUE)
            timeInMillis = epochMs
        }
        val year = if (calendar.get(Calendar.ERA) == GregorianCalendar.BC) 1 - calendar.get(Calendar.YEAR) else calendar.get(Calendar.YEAR)
        val yearKey = if (year < 0) "-${(-year).toString().padStart(4, '0')}" else year.toString().padStart(4, '0')
        return "$yearKey-${(calendar.get(Calendar.MONTH) + 1).toString().padStart(2, '0')}-${calendar.get(Calendar.DAY_OF_MONTH).toString().padStart(2, '0')}"
    }

}
