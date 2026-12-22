package institute.castalia.atlas.player.sky

import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.security.MessageDigest
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import kotlin.math.ceil
import kotlin.math.min

/** JPL/Horizons states for 79 catalogued natural moons, fetched only near their parent systems. */
object NaturalSatelliteEphemeris {
    data class Target(
        val id: Int, val name: String, val radiusKm: Double?,
        val ephemeris: String? = null,
        val coverageStartDate: String? = null,
        val coverageStopDate: String? = null,
        val gravitationalParameterKm3S2: Double? = null
    )
    data class System(val parent: String, val maxOrbitKm: Double, val kernel: String, val startYear: Int, val stopYear: Int,
                      val startDate: String, val stopDate: String, val targets: List<Target>)
    data class State(val epochMs: Long, val xKm: Double, val yKm: Double, val zKm: Double, val vxKmS: Double, val vyKmS: Double, val vzKmS: Double)
    data class Result(val target: Target, val state: String, val states: List<State>, val source: String, val kernel: String,
                      val coverageStartYear: Int, val coverageStopYear: Int, val coverageStartDate: String, val coverageStopDate: String)
    data class SkyMoon(val system: System, val target: Target, val state: State, val labelInSky: Boolean)

    val systems = listOf(
        System("Mars", 24_000.0, "MAR099", 1600, 2600, "1600-01-01", "2600-01-02", listOf(Target(401, "Phobos", 11.3, gravitationalParameterKm3S2 = 0.0007087), Target(402, "Deimos", 6.2, gravitationalParameterKm3S2 = 0.0000962))),
        System("Jupiter", 30_000_000.0, "JUP365", 1600, 2200, "1600-01-10", "2200-01-10", listOf(
            Target(501, "Io", 1_821.6, gravitationalParameterKm3S2 = 5_959.91547), Target(502, "Europa", 1_560.8, gravitationalParameterKm3S2 = 3_202.71210), Target(503, "Ganymede", 2_634.1, gravitationalParameterKm3S2 = 9_887.83275),
            Target(504, "Callisto", 2_410.3, gravitationalParameterKm3S2 = 7_179.28340), Target(505, "Amalthea", 83.5, gravitationalParameterKm3S2 = 0.16456),
            Target(514, "Thebe", 49.3, gravitationalParameterKm3S2 = 0.03015), Target(515, "Adrastea", 8.2, gravitationalParameterKm3S2 = 0.00014), Target(516, "Metis", 21.5, gravitationalParameterKm3S2 = 0.00250),
            Target(506, "Himalia", 85.0, "JUP344", "1799-12-25", "2199-01-10", 0.151552),
            // JPL Horizons supplies these irregular-moon trajectories, but not
            // collision radii. Keep their positions and routes while making
            // geometric clearance explicitly unknown.
            Target(507, "Elara", null, "JUP344", "1799-12-25", "2199-01-10"),
            Target(508, "Pasiphae", null, "JUP344", "1799-12-25", "2199-01-10"),
            Target(509, "Sinope", null, "JUP344", "1799-12-25", "2199-01-10"),
            Target(510, "Lysithea", null, "JUP344", "1799-12-25", "2199-01-10"),
            Target(511, "Carme", null, "JUP344", "1799-12-25", "2199-01-10"),
            Target(512, "Ananke", null, "JUP344", "1799-12-25", "2199-01-10"),
            Target(513, "Leda", null, "JUP344", "1799-12-25", "2199-01-10")
        )),
        System("Saturn", 14_000_000.0, "SAT441L", 1749, 2250, "1749-12-30", "2250-01-06", listOf(
            Target(601, "Mimas", 198.2, gravitationalParameterKm3S2 = 2.50349), Target(602, "Enceladus", 252.1, gravitationalParameterKm3S2 = 7.21037), Target(603, "Tethys", 531.1, gravitationalParameterKm3S2 = 41.21353),
            Target(604, "Dione", 561.4, gravitationalParameterKm3S2 = 73.11607), Target(605, "Rhea", 763.8, gravitationalParameterKm3S2 = 153.94175), Target(606, "Titan", 2_574.7, gravitationalParameterKm3S2 = 8_978.13710),
            Target(607, "Hyperion", 135.0, gravitationalParameterKm3S2 = 0.37049), Target(608, "Iapetus", 734.5, gravitationalParameterKm3S2 = 120.51511), Target(609, "Phoebe", 106.5, gravitationalParameterKm3S2 = 0.55479),
            Target(612, "Helene", 18.0, gravitationalParameterKm3S2 = 0.00048), Target(613, "Telesto", 12.4), Target(614, "Calypso", 10.6),
            Target(632, "Methone", 1.6), Target(634, "Polydeuces", 1.3),
            Target(610, "Janus", 89.5, "SAT415", "1990-06-14", "2018-01-18", 0.12662),
            Target(611, "Epimetheus", 58.1, "SAT415", "1990-06-14", "2018-01-18", 0.03514),
            Target(615, "Atlas", 15.1, "SAT415", "1990-06-14", "2018-01-18", 0.00037),
            Target(616, "Prometheus", 43.1, "SAT415", "1990-06-14", "2018-01-18", 0.01071),
            Target(617, "Pandora", 40.7, "SAT415", "1990-06-14", "2018-01-18", 0.00926),
            Target(618, "Pan", 14.1, "SAT415", "1990-06-14", "2018-01-18", 0.00028),
            Target(633, "Pallene", 2.5, "SAT415", "1990-06-14", "2018-01-18"),
            Target(649, "Anthe", 0.5, "SAT415", "1990-06-14", "2018-01-18"),
            Target(653, "Aegaeon", 0.25, "SAT415", "1990-06-14", "2018-01-18"),
            Target(635, "Daphnis", 3.8, "SAT415", "1990-06-14", "2018-01-18")
        )),
        System("Uranus", 600_000.0, "URA182", 1550, 2650, "1550-01-10", "2650-01-03", listOf(
            Target(701, "Ariel", 578.9, gravitationalParameterKm3S2 = 83.5), Target(702, "Umbriel", 584.7, gravitationalParameterKm3S2 = 85.1), Target(703, "Titania", 788.9, gravitationalParameterKm3S2 = 226.9),
            Target(704, "Oberon", 761.4, gravitationalParameterKm3S2 = 205.3), Target(705, "Miranda", 235.8, gravitationalParameterKm3S2 = 4.3), Target(715, "Puck", 81.0),
            Target(706, "Cordelia", 20.0, "URA184", "1900-01-01", "2100-01-24"),
            Target(707, "Ophelia", 21.0, "URA184", "1900-01-01", "2100-01-24"),
            Target(708, "Bianca", 27.0, "URA184", "1900-01-01", "2100-01-24"),
            Target(709, "Cressida", 41.0, "URA184", "1900-01-01", "2100-01-24"),
            Target(710, "Desdemona", 34.0, "URA184", "1900-01-01", "2100-01-24"),
            Target(711, "Juliet", 53.0, "URA184", "1900-01-01", "2100-01-24"),
            Target(712, "Portia", 67.0, "URA184", "1900-01-01", "2100-01-24"),
            Target(713, "Rosalind", 36.0, "URA184", "1900-01-01", "2100-01-24"),
            Target(714, "Belinda", 45.0, "URA184", "1900-01-01", "2100-01-24"),
            Target(725, "Perdita", 15.0, "URA184", "1900-01-01", "2100-01-24"),
            Target(726, "Mab", 12.0, "URA184", "1900-01-01", "2100-01-24"),
            Target(727, "Cupid", 9.0, "URA184", "1900-01-01", "2100-01-24")
        )),
        System("Neptune", 5_500_000.0, "NEP097", 1800, 2100, "1800-01-01", "2100-01-10", listOf(
            Target(801, "Triton", 1_353.4, gravitationalParameterKm3S2 = 1_428.49546), Target(803, "Naiad", 29.0, gravitationalParameterKm3S2 = 0.00853), Target(804, "Thalassa", 40.0, gravitationalParameterKm3S2 = 0.02359),
            Target(805, "Despina", 74.0, gravitationalParameterKm3S2 = 0.11673), Target(806, "Galatea", 79.0, gravitationalParameterKm3S2 = 0.18990), Target(807, "Larissa", 96.0, gravitationalParameterKm3S2 = 0.25484),
            Target(808, "Proteus", 208.0, gravitationalParameterKm3S2 = 2.58342), Target(814, "Hippocamp", 17.0),
            Target(802, "Nereid", 170.0, "NEP105", "1600-01-04", "2400-01-02"),
            Target(809, "Halimede", 30.0, "NEP104", "1600-01-04", "2399-12-25"),
            Target(810, "Psamathe", 20.0, "NEP104", "1600-01-04", "2399-12-25"),
            Target(811, "Sao", 22.0, "NEP104", "1600-01-04", "2399-12-25"),
            Target(812, "Laomedeia", 21.0, "NEP104", "1600-01-04", "2399-12-25"),
            Target(813, "Neso", 30.0, "NEP104", "1600-01-04", "2399-12-25")
        )),
        System("Pluto", 100_000.0, "PLU060", 1800, 2200, "1800-01-02", "2199-12-30", listOf(
            Target(901, "Charon", 606.0, gravitationalParameterKm3S2 = 106.1), Target(902, "Nix", 18.0, gravitationalParameterKm3S2 = 0.0015), Target(903, "Hydra", 18.5, gravitationalParameterKm3S2 = 0.0020),
            Target(904, "Kerberos", 6.0), Target(905, "Styx", 5.2)
        ))
    )

    /** All targets are drawn as points; the 24 largest also receive labels in the local sky. */
    private val skyTargetsByParent = systems.flatMap { system ->
        system.targets.map { system.parent to it }
    }.sortedByDescending { it.second.radiusKm ?: 0.0 }.take(24).groupBy({ it.first }, { it.second.id })

    private const val MAX_QUERY_EPOCHS = 300
    private const val MAX_SKY_DAY_CACHES = 30
    private const val MAX_PENDING_SKY_REQUESTS = 100
    private const val MAX_MEMORY_RESULTS = 600
    private const val REQUEST_TIMEOUT_MS = 20_000
    private val executor = Executors.newFixedThreadPool(4)
    private val memoryCache = ConcurrentHashMap<String, Result>()
    private val skyDayResults = ConcurrentHashMap<String, ConcurrentHashMap<Int, Result>>()
    private val skyDayRequests = ConcurrentHashMap.newKeySet<String>()
    private val skyRetryAfter = ConcurrentHashMap<String, Long>()
    @Volatile private var cacheDirectory: File? = null
    @Volatile var onDataChanged: (() -> Unit)? = null

    fun initialize(cacheDir: File) {
        cacheDirectory = File(cacheDir, "jpl-natural-satellite-states").apply { mkdirs() }
    }

    /** Nonblocking interpolated states for visible-sky moons; missing UTC days load in the background. */
    fun skyStatesAt(cal: Calendar): List<SkyMoon> {
        val dayStart = utcDayStart(cal.timeInMillis)
        val dayKey = utcDayKey(dayStart)
        val out = ArrayList<SkyMoon>()
        for (system in systems) {
            val key = "${system.parent}:$dayKey"
            val available = skyDayResults[key]
            for (target in system.targets) {
                val bounds = coverageBounds(system, target)
                if (cal.timeInMillis !in bounds.first..bounds.second) continue
                val epochs = skyEpochsAt(cal, bounds)
                if (epochs.isEmpty()) continue
                val result = available?.get(target.id)
                if (result != null) {
                    if (result.state == "available") {
                        val state = interpolate(result, cal.timeInMillis)
                        if (state != null) {
                            out.add(SkyMoon(system, target, state, target.id in skyTargetsByParent[system.parent].orEmpty()))
                            continue
                        }
                        skyDayResults[key]?.remove(target.id)
                    }
                    if (result.state != "available") continue
                }
                requestSkyDayTarget(key, system, target, epochs)
            }
        }
        return out
    }

    /** Coverage summary for the selected UTC day, distinguishing unavailable SPKs from unloaded states. */
    fun skyCoverage(cal: Calendar): JSONObject {
        val start = utcDayStart(cal.timeInMillis)
        val key = "${utcDayKey(start)}"
        var eligible = 0
        var available = 0
        var loading = 0
        var unavailable = 0
        val now = java.lang.System.currentTimeMillis()
        val targetRows = JSONArray()
        for (system in systems) for (target in system.targets) {
            val bounds = coverageBounds(system, target)
            val coveredByKernel = cal.timeInMillis in bounds.first..bounds.second
            val result = if (coveredByKernel) skyDayResults["${system.parent}:$key"]?.get(target.id) else null
            val requestKey = "${system.parent}:$key:${target.id}"
            val state = when {
                !coveredByKernel -> "outside_kernel"
                result?.state == "available" && interpolate(result, cal.timeInMillis) != null -> "available"
                result?.state == "unavailable" -> "unavailable"
                requestKey in skyDayRequests -> "loading"
                now < (skyRetryAfter[requestKey] ?: 0L) -> "unavailable"
                else -> "not_loaded"
            }
            if (coveredByKernel) eligible++
            when (state) {
                "available" -> available++
                "loading" -> loading++
                "unavailable" -> unavailable++
            }
            targetRows.put(JSONObject()
                .put("name", target.name)
                .put("parent", system.parent)
                .put("targetId", target.id)
                .put("state", state)
                .put("kernel", target.ephemeris ?: system.kernel)
                .put("coverageStartDate", target.coverageStartDate ?: system.startDate)
                .put("coverageStopDate", target.coverageStopDate ?: system.stopDate))
        }
        return JSONObject()
            .put("catalogTargets", systems.sumOf { it.targets.size })
            .put("kernelCoveredTargets", eligible)
            .put("availableTargets", available)
            .put("loadingTargets", loading)
            .put("unavailableTargets", unavailable)
            .put("notLoadedTargets", (eligible - available - loading - unavailable).coerceAtLeast(0))
            .put("outsideKernelTargets", systems.sumOf { it.targets.size } - eligible)
            .put("targets", targetRows)
            .put("dateKey", key)
            .put("source", "JPL Horizons SPK kernels")
    }

    private fun requestSkyDayTarget(dayKey: String, system: System, target: Target, epochs: List<Long>) {
        val requestKey = "$dayKey:${target.id}"
        if (java.lang.System.currentTimeMillis() < (skyRetryAfter[requestKey] ?: 0L)) return
        if (skyDayRequests.size >= MAX_PENDING_SKY_REQUESTS) return
        if (!skyDayRequests.add(requestKey)) return
        executor.execute {
            val result = fetch(system, target, epochs)
            if (result.state == "unavailable") {
                skyRetryAfter[requestKey] = java.lang.System.currentTimeMillis() + 5 * 60_000L
            } else {
                skyRetryAfter.remove(requestKey)
                skyDayResults.computeIfAbsent(dayKey) { ConcurrentHashMap() }[target.id] = result
                if (skyDayResults.size > MAX_SKY_DAY_CACHES) {
                    skyDayResults.keys.firstOrNull { it != dayKey }?.let(skyDayResults::remove)
                }
            }
            skyDayRequests.remove(requestKey)
            onDataChanged?.invoke()
        }
    }

    private fun interpolate(result: Result, epochMs: Long): State? {
        val states = result.states
        if (states.isEmpty() || epochMs < states.first().epochMs || epochMs > states.last().epochMs) return null
        if (states.size == 1) return states.first().takeIf { it.epochMs == epochMs }
        val upper = states.binarySearch { it.epochMs.compareTo(epochMs) }.let { if (it >= 0) it else -it - 1 }.coerceIn(1, states.lastIndex)
        val a = states[upper - 1]
        val b = states[upper]
        val spanMs = b.epochMs - a.epochMs
        if (spanMs <= 0L) return a
        val u = ((epochMs - a.epochMs).toDouble() / spanMs).coerceIn(0.0, 1.0)
        val seconds = spanMs / 1000.0
        fun position(p0: Double, v0: Double, p1: Double, v1: Double): Double {
            val u2 = u * u
            val u3 = u2 * u
            return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * seconds * v0 +
                (-2 * u3 + 3 * u2) * p1 + (u3 - u2) * seconds * v1
        }
        return State(epochMs,
            position(a.xKm, a.vxKmS, b.xKm, b.vxKmS),
            position(a.yKm, a.vyKmS, b.yKm, b.vyKmS),
            position(a.zKm, a.vzKmS, b.zKm, b.vzKmS),
            a.vxKmS + (b.vxKmS - a.vxKmS) * u,
            a.vyKmS + (b.vyKmS - a.vyKmS) * u,
            a.vzKmS + (b.vzKmS - a.vzKmS) * u)
    }

    private fun utcDayStart(epochMs: Long): Long = Math.floorDiv(epochMs, 86_400_000L) * 86_400_000L
    private fun utcDayKey(epochMs: Long): String {
        val calendar = java.util.GregorianCalendar(TimeZone.getTimeZone("UTC"), Locale.US).apply {
            gregorianChange = java.util.Date(Long.MIN_VALUE)
            timeInMillis = epochMs
        }
        val year = if (calendar.get(Calendar.ERA) == java.util.GregorianCalendar.BC) 1 - calendar.get(Calendar.YEAR) else calendar.get(Calendar.YEAR)
        val yearKey = if (year < 0) "-${(-year).toString().padStart(4, '0')}" else year.toString().padStart(4, '0')
        return "$yearKey${(calendar.get(Calendar.MONTH) + 1).toString().padStart(2, '0')}${calendar.get(Calendar.DAY_OF_MONTH).toString().padStart(2, '0')}"
    }

    /** Hourly UTC sample epochs around a close planetary encounter; bounded to keep API requests practical. */
    fun encounterEpochs(centerEpochMs: Long, halfWindowSeconds: Double, routeStartMs: Long, routeEndMs: Long): List<Long>? {
        val start = maxOf(routeStartMs, centerEpochMs - (halfWindowSeconds * 1000.0).toLong())
        val end = min(routeEndMs, centerEpochMs + (halfWindowSeconds * 1000.0).toLong())
        if (end < start) return null
        val count = ceil((end - start) / 3_600_000.0).toInt().coerceAtLeast(1)
        if (count + 1 > MAX_QUERY_EPOCHS) return null
        return (0..count).map { i ->
            if (i == count) end else start + ((end - start) * i / count)
        }.distinct()
    }

    fun fetchAll(system: System, epochsMs: List<Long>, waitMillis: Long = 12_000L): List<Result> {
        if (epochsMs.size < 2) return system.targets.map { resultFor(system, it, "insufficient_times") }
        val futures = system.targets.map { target -> executor.submit<Result> { fetch(system, target, epochsMs) } }
        val deadline = java.lang.System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(waitMillis)
        return futures.mapIndexed { index, future ->
            val remaining = deadline - java.lang.System.nanoTime()
            if (remaining <= 0L) return@mapIndexed resultFor(system, system.targets[index], "pending")
            try { future.get(remaining, TimeUnit.NANOSECONDS) }
            catch (_: Exception) { resultFor(system, system.targets[index], "unavailable") }
        }
    }

    /** Resolve heliocentric Horizons states for route endpoints, preserving per-target kernel limits. */
    fun endpointStates(requests: List<Pair<String, Long>>, waitMillis: Long = 12_000L): List<State?> {
        val grouped = requests.groupBy { it.first.lowercase(Locale.US) }
        val futures = grouped.mapValues { (_, entries) -> executor.submit<Map<Long, State>?> {
            val name = entries.first().first
            val system = systems.firstOrNull { candidate -> candidate.targets.any { it.name.equals(name, ignoreCase = true) } }
                ?: return@submit null
            val target = system.targets.first { it.name.equals(name, ignoreCase = true) }
            val bounds = coverageBounds(system, target)
            if (entries.any { it.second !in bounds.first..bounds.second }) return@submit null
            val epochs = entries.flatMap { (_, epochMs) ->
                val offsets = listOf(-3_600_000L, 0L, 3_600_000L).map { epochMs + it }
                when {
                    offsets.first() >= bounds.first && offsets.last() <= bounds.second -> offsets
                    epochMs <= bounds.first + 3_600_000L -> listOf(epochMs, epochMs + 3_600_000L, epochMs + 7_200_000L)
                    else -> listOf(epochMs - 7_200_000L, epochMs - 3_600_000L, epochMs)
                }
            }.distinct().sorted()
            if (epochs.size > MAX_QUERY_EPOCHS || epochs.first() < bounds.first || epochs.last() > bounds.second) return@submit null
            val result = fetch(system, target, epochs)
            if (result.state != "available") return@submit null
            result.states.associateBy { it.epochMs }
        } }
        val deadline = java.lang.System.nanoTime() + TimeUnit.MILLISECONDS.toNanos(waitMillis)
        val statesByTarget = futures.mapValues { (_, future) ->
            val remaining = deadline - java.lang.System.nanoTime()
            if (remaining <= 0L) null else try { future.get(remaining, TimeUnit.NANOSECONDS) } catch (_: Exception) { null }
        }
        return requests.map { (name, epoch) -> statesByTarget[name.lowercase(Locale.US)]?.get(epoch) }
    }

    private fun fetch(system: System, target: Target, epochsMs: List<Long>): Result {
        val bounds = coverageBounds(system, target)
        val kernel = target.ephemeris ?: system.kernel
        val startDate = target.coverageStartDate ?: system.startDate
        val stopDate = target.coverageStopDate ?: system.stopDate
        if (epochsMs.first() < bounds.first || epochsMs.last() > bounds.second) {
            return Result(target, "outside_kernel_coverage", emptyList(), "", kernel, startDate.take(4).toInt(), stopDate.take(4).toInt(), startDate, stopDate)
        }
        val keyInput = "${target.id}:${kernel}:" + epochsMs.joinToString(",")
        val key = sha256(keyInput)
        memoryCache[key]?.let { return it }
        val file = cacheDirectory?.let { File(it, "$key.json") }
        if (file?.isFile == true) {
            runCatching { resultFromJson(JSONObject(file.readText()), system, target) }.getOrNull()?.let {
                remember(key, it)
                return it
            }
        }
        return try {
            val jdList = epochsMs.joinToString(",") { "%.9f".format(Locale.US, jdUtc(it)) }
            val params = linkedMapOf(
                "format" to "json", "COMMAND" to "${target.id}", "CENTER" to "500@10",
                "EPHEM_TYPE" to "VECTORS", "VEC_TABLE" to "2", "VEC_CORR" to "NONE",
                "REF_PLANE" to "ECLIPTIC", "OUT_UNITS" to "KM-S", "TIME_TYPE" to "UT",
                "TLIST_TYPE" to "JD", "TLIST" to jdList, "OBJ_DATA" to "NO"
            )
            val query = params.entries.joinToString("&") { (k, v) -> "$k=${URLEncoder.encode(v, "UTF-8")}" }
            val connection = (URL("https://ssd.jpl.nasa.gov/api/horizons.api?$query").openConnection() as HttpURLConnection).apply {
                connectTimeout = REQUEST_TIMEOUT_MS
                readTimeout = REQUEST_TIMEOUT_MS
                requestMethod = "GET"
                setRequestProperty("Accept", "application/json")
                setRequestProperty("User-Agent", "Astrarium/0.1 natural satellite trajectory viewer")
            }
            val json = try { connection.inputStream.bufferedReader().use { JSONObject(it.readText()) } }
                finally { connection.disconnect() }
            val resultText = json.optString("result")
            if (json.has("error") || resultText.isBlank()) throw IllegalStateException(json.optString("error", "Empty Horizons response"))
            val states = parseVectors(resultText, epochsMs)
            if (states.size != epochsMs.size) throw IllegalStateException("Horizons returned ${states.size}/${epochsMs.size} requested states")
            val result = Result(target, "available", states, "JPL Horizons API", kernel, startDate.take(4).toInt(), stopDate.take(4).toInt(), startDate, stopDate)
            val stored = resultToJson(result)
            file?.let { runCatching { it.parentFile?.mkdirs(); it.writeText(stored.toString()) } }
            remember(key, result)
            result
        } catch (_: Exception) {
            resultFor(system, target, "unavailable")
        }
    }

    private fun resultFor(system: System, target: Target, state: String) = Result(
        target, state, emptyList(), "", target.ephemeris ?: system.kernel,
        (target.coverageStartDate ?: system.startDate).take(4).toInt(),
        (target.coverageStopDate ?: system.stopDate).take(4).toInt(),
        target.coverageStartDate ?: system.startDate, target.coverageStopDate ?: system.stopDate
    )

    private fun coverageBounds(system: System, target: Target): Pair<Long, Long> =
        parseDateUtc(target.coverageStartDate ?: system.startDate) to
            (parseDateUtc(target.coverageStopDate ?: system.stopDate) + 86_400_000L - 1L)

    private fun skyEpochsAt(cal: Calendar, bounds: Pair<Long, Long>): List<Long> {
        val dayStart = utcDayStart(cal.timeInMillis)
        return ((0..24).map { dayStart + it * 3_600_000L } + cal.timeInMillis)
            .filter { it in bounds.first..bounds.second }
            .distinct()
            .sorted()
    }

    private fun remember(key: String, result: Result) {
        memoryCache[key] = result
        while (memoryCache.size > MAX_MEMORY_RESULTS) {
            val oldest = memoryCache.keys.firstOrNull { it != key } ?: break
            memoryCache.remove(oldest)
        }
    }

    private fun parseVectors(text: String, requestedEpochsMs: List<Long>): List<State> {
        val begin = text.indexOf("\$\$SOE")
        val end = text.indexOf("\$\$EOE")
        if (begin < 0 || end <= begin) return emptyList()
        val rows = text.substring(begin + 5, end).lines()
        val epoch = Regex("^\\s*([+-]?[0-9]+(?:\\.[0-9]+)?)\\s*=")
        val component = Regex("\\b([XYZ]|VX|VY|VZ)\\s*=\\s*([+-]?(?:[0-9]+\\.?[0-9]*|\\.[0-9]+)(?:[Ee][+-]?[0-9]+)?)")
        val states = ArrayList<State>()
        var rowIndex = 0
        val values = LinkedHashMap<String, Double>()
        fun flush() {
            if (rowIndex >= requestedEpochsMs.size) return
            if (listOf("X", "Y", "Z", "VX", "VY", "VZ").all(values::containsKey)) {
                states.add(State(requestedEpochsMs[rowIndex], values.getValue("X"), values.getValue("Y"), values.getValue("Z"),
                    values.getValue("VX"), values.getValue("VY"), values.getValue("VZ")))
                rowIndex++
            }
            values.clear()
        }
        for (line in rows) {
            val epochMatch = epoch.find(line)
            if (epochMatch != null) {
                flush()
                continue
            }
            component.findAll(line).forEach { match -> values[match.groupValues[1]] = match.groupValues[2].toDouble() }
        }
        flush()
        return states
    }

    private fun resultToJson(result: Result) = JSONObject()
        .put("state", result.state).put("source", result.source).put("kernel", result.kernel)
        .put("startYear", result.coverageStartYear).put("stopYear", result.coverageStopYear)
        .put("startDate", result.coverageStartDate).put("stopDate", result.coverageStopDate)
        .put("vectors", JSONArray().apply { result.states.forEach { s ->
            put(JSONArray().put(s.epochMs).put(s.xKm).put(s.yKm).put(s.zKm).put(s.vxKmS).put(s.vyKmS).put(s.vzKmS))
        } })

    private fun resultFromJson(json: JSONObject, system: System, target: Target): Result {
        val vectors = json.optJSONArray("vectors") ?: JSONArray()
        val states = (0 until vectors.length()).mapNotNull { i ->
            val v = vectors.optJSONArray(i) ?: return@mapNotNull null
            if (v.length() < 7) return@mapNotNull null
            State(v.getLong(0), v.getDouble(1), v.getDouble(2), v.getDouble(3), v.getDouble(4), v.getDouble(5), v.getDouble(6))
        }
        return Result(target, json.optString("state", "available"), states, json.optString("source", "JPL Horizons API"),
            json.optString("kernel", system.kernel), json.optInt("startYear", system.startYear), json.optInt("stopYear", system.stopYear),
            json.optString("startDate", system.startDate), json.optString("stopDate", system.stopDate))
    }

    private fun sha256(value: String): String = MessageDigest.getInstance("SHA-256")
        .digest(value.toByteArray()).joinToString("") { "%02x".format(it) }

    /** Parse kernel date labels with the same proleptic-Gregorian calendar as Astrarium's shared clock. */
    private fun parseDateUtc(value: String): Long = java.time.LocalDate.parse(value)
        .atStartOfDay(java.time.ZoneOffset.UTC).toInstant().toEpochMilli()
    private fun jdUtc(epochMs: Long): Double = epochMs / 86_400_000.0 + 2_440_587.5
}
