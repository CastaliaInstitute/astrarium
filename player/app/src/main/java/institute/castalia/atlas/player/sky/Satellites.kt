package institute.castalia.atlas.player.sky

import android.content.Context
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import org.json.JSONTokener
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.GregorianCalendar
import java.util.Locale
import java.util.TimeZone
import kotlin.math.asin
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

data class SatTrackPoint(val azDeg: Double, val altDeg: Double)
data class SatMarker(val name: String, val azDeg: Double, val altDeg: Double, val track: List<SatTrackPoint> = emptyList())
data class SatelliteState(
    val name: String,
    val noradId: String,
    val epochMs: Long,
    val xKm: Double,
    val yKm: Double,
    val zKm: Double,
    val vxKmS: Double,
    val vyKmS: Double,
    val vzKmS: Double,
    val elementEpochMs: Long,
    val elementSource: String
)
data class SatelliteTrackState(val name: String, val noradId: String, val points: List<SatelliteState>)
data class SatelliteArchiveCoverage(val state: String, val freshObjects: Int)

/** Historical GP/TLE snapshots, propagated locally as short orbital arcs. */
class Satellites {
    companion object {
        @Volatile private var shared: Satellites? = null
        fun shared(): Satellites = shared ?: synchronized(this) { shared ?: Satellites().also { shared = it } }
        private const val TAG = "Satellites"
        private const val MAX_PAGES = 100
        private const val MAX_CACHED_DAYS = 90
        private const val MAX_ELEMENT_AGE_SECONDS = 60.0 * 86400.0
        private const val GM = 398600.4418
        private const val EARTH_R = 6371.0
        private const val ARCHIVE_WAIT_MILLIS = 8_000L
        private val J2000_EPOCH = java.time.Instant.parse("2000-01-01T12:00:00Z")
        private val ARCHIVE_START_EPOCH_MS = GregorianCalendar(TimeZone.getTimeZone("UTC"), Locale.US).apply {
            gregorianChange = java.util.Date(Long.MIN_VALUE)
            clear()
            set(2023, Calendar.MARCH, 10, 0, 0, 0)
        }.timeInMillis
    }

    private data class Tle(
        val name: String,
        val noradId: String,
        val epochJ2000Days: Double,
        val n0RevPerDay: Double,
        val eccentricity: Double,
        val incDeg: Double,
        val raanDeg: Double,
        val argpDeg: Double,
        val maDeg: Double,
        val sgp4: sgp4.TLE,
        val ommJson: JSONObject? = null,
        val epochJ2000Seconds: Double = epochJ2000Days * 86_400.0,
        val source: String = "unknown"
    )

    private val lock = Any()
    @Volatile private var loaded = false
    private val bundled = ArrayList<Tle>()
    @Volatile private var archive = emptyList<Tle>()
    @Volatile private var archiveDay: String? = null
    @Volatile private var loadingDay: String? = null
    private val archiveByDay = LinkedHashMap<String, List<Tle>>()
    private val archiveLoadedDays = HashSet<String>()
    private val loadingDays = HashSet<String>()
    private val failedDays = HashSet<String>()
    private val archiveRetryAfter = HashMap<String, Long>()
    private var importedEpochDaysCache: List<String>? = null
    private var importedSelectionDay: String? = null
    private var importedSelectionCache: List<Tle> = emptyList()
    private val archiveExecutor = java.util.concurrent.Executors.newFixedThreadPool(4)
    @Volatile var onDataChanged: (() -> Unit)? = null
    private var appContext: Context? = null

    /** Import user-provided historical TLE/3LE or CCSDS OMM JSON without replacing network history. */
    fun importHistoricalTle(contents: String): JSONObject {
        require(contents.length in 1..20_000_000) { "TLE archive must be between 1 byte and 20 MB." }
        val parsed = parseLines(contents.lineSequence().toList(), "user import") +
            parseOmmJson(contents, "user import") + parseGpCsv(contents)
        require(parsed.isNotEmpty()) { "No valid TLE/3LE or SGP4 OMM JSON records were found." }
        val byEpochDay = parsed.groupBy { tle ->
            val epoch = y2kCal(2000).apply { timeInMillis += (tle.epochJ2000Days * 86_400_000.0).toLong() }
            dayKey(epoch)
        }
        val context = appContext ?: throw IllegalStateException("Satellite catalog is not initialized yet.")
        val directory = java.io.File(context.filesDir, "satellite-history-import").apply { mkdirs() }
        byEpochDay.forEach { (day, records) ->
            require(day.matches(Regex("\\d{8}"))) { "Invalid TLE epoch date." }
            val tleRecords = records.filter { it.ommJson == null }
            if (tleRecords.isNotEmpty()) {
                val file = java.io.File(directory, "$day.tle")
                val existing = if (file.isFile) parseLines(file.readLines(), "user import") else emptyList()
                val parsedDay = (existing + tleRecords).distinctBy { it.sgp4.getLine1() + it.sgp4.getLine2() }
                if (parsedDay.size > existing.size) {
                    writeAtomically(file, parsedDay.flatMap { listOf(it.name, it.sgp4.getLine1(), it.sgp4.getLine2()) }
                        .joinToString("\n", postfix = "\n"))
                }
            }
            val ommRows = records.mapNotNull { it.ommJson }
            if (ommRows.isNotEmpty()) {
                val file = java.io.File(directory, "$day.omm.json")
                val existingRows = if (file.isFile) parseOmmRows(file.readText(), "user import") else emptyList()
                val uniqueRows = LinkedHashMap<String, JSONObject>()
                (existingRows.mapNotNull { it.ommJson } + ommRows).forEach { row ->
                    ommIdentity(row)?.let { uniqueRows.putIfAbsent(it, row) }
                }
                val existingIdentities = existingRows.mapNotNull { it.ommJson?.let(::ommIdentity) }.toSet()
                val addedRows = ommRows.any { row -> ommIdentity(row)?.let { it !in existingIdentities } == true }
                if (addedRows) writeAtomically(file, JSONArray(uniqueRows.values.toList()).toString())
            }
        }
        synchronized(lock) {
            importedEpochDaysCache = null
            importedSelectionDay = null
            importedSelectionCache = emptyList()
            // Cached day selections may have chosen a farther or stale element set.
            // Rebuild from the newly persisted source data on the next epoch request.
            archiveByDay.clear()
            archiveLoadedDays.clear()
            archive = emptyList()
            archiveDay = null
            failedDays.clear()
            archiveRetryAfter.clear()
        }
        onDataChanged?.invoke()
        return JSONObject().put("importedRecords", parsed.size).put("objects", parsed.map { it.noradId }.distinct().size)
            .put("days", byEpochDay.size).put("firstEpochDay", byEpochDay.keys.minOrNull())
            .put("lastEpochDay", byEpochDay.keys.maxOrNull()).put("coverage", "partial user-supplied TLE/OMM archive")
    }

    /** Summary of all imported snapshots, independent of the currently selected sky date. */
    fun importedHistorySummary(): JSONObject {
        var recordCount = 0
        val objectIds = HashSet<String>()
        var firstEpochMs: Long? = null
        var lastEpochMs: Long? = null
        val epochDates = JSONArray().apply {
            importedEpochDays().forEach { date ->
                val records = importedMetadataForDay(date)
                if (records.isEmpty()) return@forEach
                val epochMs = records.map { it.epochMs }
                val ids = records.map { it.noradId }.toSet()
                recordCount += records.size
                objectIds.addAll(ids)
                val dayFirst = epochMs.minOrNull()!!
                val dayLast = epochMs.maxOrNull()!!
                firstEpochMs = minOf(firstEpochMs ?: dayFirst, dayFirst)
                lastEpochMs = maxOf(lastEpochMs ?: dayLast, dayLast)
                put(JSONObject().put("date", date).put("firstEpochMs", dayFirst)
                    .put("lastEpochMs", dayLast).put("recordCount", records.size)
                    .put("objectCount", ids.size))
            }
        }
        return JSONObject()
            .put("recordCount", recordCount)
            .put("objectCount", objectIds.size)
            .put("epochDayCount", epochDates.length())
            .put("epochDates", epochDates)
            .put("firstEpochMs", firstEpochMs ?: JSONObject.NULL)
            .put("lastEpochMs", lastEpochMs ?: JSONObject.NULL)
            .put("coverage", if (recordCount == 0) "none" else "partial; gaps and object coverage vary")
    }

    /** Epochs available for one catalog object in the locally imported element archive. */
    fun importedObjectHistory(noradIdInput: String, selectedEpochMs: Long? = null): JSONObject {
        val noradId = noradIdInput.trim().toLongOrNull()?.takeIf { it > 0L }?.toString()
            ?: throw IllegalArgumentException("Enter a positive NORAD catalog ID.")
        val matches = importedRecordsForObject(noradId).map { it to elementEpochMs(it) }.sortedBy { it.second }
        val snapshots = matches.groupBy { it.second }.toSortedMap().map { (epochMs, recordsAtEpoch) ->
            val tle = recordsAtEpoch.last().first
            val point = eclipticJ2000Position(tle, epochMs)
            JSONObject().put("epochMs", epochMs).put("date", dayKey(GregorianCalendar(
                TimeZone.getTimeZone("UTC"), Locale.US
            ).apply { gregorianChange = java.util.Date(Long.MIN_VALUE); timeInMillis = epochMs }))
                .put("recordCount", recordsAtEpoch.size).put("source", tle.source)
                .put("position", point ?: JSONObject.NULL)
        }
        val selected = matches.minByOrNull { (_, epochMs) ->
            kotlin.math.abs(epochMs - (selectedEpochMs ?: matches.firstOrNull()?.second ?: epochMs))
        }?.first
        val orbit = selected?.let(::orbitTrackFor) ?: JSONArray()
        return JSONObject().put("noradId", noradId)
            .put("name", matches.lastOrNull()?.first?.name ?: "NORAD $noradId")
            .put("recordCount", matches.size).put("snapshotCount", snapshots.size)
            .put("firstEpochMs", matches.firstOrNull()?.second ?: JSONObject.NULL)
            .put("lastEpochMs", matches.lastOrNull()?.second ?: JSONObject.NULL)
            .put("snapshots", JSONArray(snapshots))
            .put("selectedOrbitEpochMs", selected?.let(::elementEpochMs) ?: JSONObject.NULL)
            .put("selectedOrbitSource", selected?.source ?: JSONObject.NULL)
            .put("selectedOrbitPeriodMinutes", selected?.let { 1440.0 / it.n0RevPerDay } ?: JSONObject.NULL)
            .put("selectedOrbit", orbit)
            .put("coordinateFrame", "TEME precessed approximately to ecliptic J2000; nutation and equation-of-equinoxes corrections omitted")
            .put("coverage", if (matches.isEmpty()) "no imported records" else "imported snapshots only; gaps are possible")
    }

    /** One SGP4 orbit from the nearest imported element set, selected by observation epoch. */
    fun importedObjectOrbit(noradIdInput: String, selectedEpochMs: Long): JSONObject {
        val noradId = noradIdInput.trim().toLongOrNull()?.takeIf { it > 0L }?.toString()
            ?: throw IllegalArgumentException("Enter a positive NORAD catalog ID.")
        val tle = importedRecordsForObject(noradId).minByOrNull { kotlin.math.abs(elementEpochMs(it) - selectedEpochMs) }
            ?: return JSONObject().put("noradId", noradId).put("status", "no_imported_records")
        return JSONObject().put("noradId", noradId).put("name", tle.name)
            .put("epochMs", elementEpochMs(tle)).put("source", tle.source)
            .put("periodMinutes", 1440.0 / tle.n0RevPerDay)
            .put("coordinateFrame", "TEME precessed approximately to ecliptic J2000; nutation and equation-of-equinoxes corrections omitted")
            .put("points", orbitTrackFor(tle))
    }

    private fun orbitTrackFor(tle: Tle): JSONArray {
        val periodSeconds = 86_400.0 / tle.n0RevPerDay
        return JSONArray().apply {
            (-36..36).forEach { step ->
                val epoch = elementEpochMs(tle) + (periodSeconds * step / 72.0 * 1000.0).toLong()
                eclipticJ2000Position(tle, epoch)?.let { point ->
                    point.put("epochMs", epoch)
                    put(point)
                }
            }
        }
    }

    /** Converts one SGP4 TEME position to the common ecliptic-J2000 plotting frame. */
    private fun eclipticJ2000Position(tle: Tle, epochMs: Long): JSONObject? {
        val calendar = GregorianCalendar(TimeZone.getTimeZone("UTC"), Locale.US).apply {
            gregorianChange = java.util.Date(Long.MIN_VALUE)
            timeInMillis = epochMs
        }
        val position = inertialPosition(tle, calendar) ?: return null
        val radius = sqrt(position.x * position.x + position.y * position.y + position.z * position.z)
        if (radius <= 0.0) return null
        val raDeg = Math.toDegrees(atan2(position.y, position.x))
        val decDeg = Math.toDegrees(asin((position.z / radius).coerceIn(-1.0, 1.0)))
        val epochYear = 2000.0 + (SkyMath.julianDay(calendar) - 2_451_545.0) / 365.25
        val (raJ2000Deg, decJ2000Deg) = SkyMath.precessEquatorial(raDeg, decDeg, epochYear, 2000.0)
        val ra = Math.toRadians(raJ2000Deg)
        val dec = Math.toRadians(decJ2000Deg)
        val xEquatorial = radius * cos(dec) * cos(ra)
        val yEquatorial = radius * cos(dec) * sin(ra)
        val zEquatorial = radius * sin(dec)
        val obliquity = Math.toRadians(23.439291111)
        return JSONObject().put("xKm", xEquatorial)
            .put("yKm", yEquatorial * cos(obliquity) + zEquatorial * sin(obliquity))
            .put("zKm", -yEquatorial * sin(obliquity) + zEquatorial * cos(obliquity))
    }

    fun load(ctx: Context) {
        appContext = ctx.applicationContext
        synchronized(lock) {
            if (loaded) return
            loaded = true
        }
        try {
            val lines = ctx.assets.open("sky/satellites.tle").bufferedReader().readLines()
            synchronized(lock) { bundled.addAll(parseLines(lines, "bundled snapshot")) }
        } catch (e: Exception) {
            Log.w(TAG, "Bundled TLE snapshot unavailable", e)
        }
    }

    fun visible(cal: Calendar, latDeg: Double, lonDeg: Double): List<SatMarker> {
        requestArchiveFor(cal)
        val sunAlt = SkyMath.sunAltDeg(cal, latDeg, lonDeg)
        if (sunAlt > -6.0) return emptyList()
        val out = ArrayList<SatMarker>()
        for (tle in selectedTles(cal)) {
            val position = position(tle, cal, latDeg, lonDeg) ?: continue
            if (position.second <= 10.0) continue
            out.add(SatMarker(tle.name, position.first, position.second, orbitTrack(tle, cal, latDeg, lonDeg)))
        }
        return out
    }

    fun archiveStatus(cal: Calendar): String {
        if (!inArchiveRange(cal)) {
            val imported = loadImported(cal).count { isFresh(it, cal) }
            return if (imported > 0) "SAT TLEs · $imported imported objects (partial archive)" else archiveRangeStatus(cal)
        }
        val day = dayKey(cal)
        if (synchronized(lock) { day in loadingDays }) {
            val imported = loadImported(cal).size
            val date = "${day.take(4)}-${day.substring(4, 6)}-${day.takeLast(2)}"
            return if (imported > 0) "SAT TLEs · loading $date · showing $imported imported objects (partial)"
                else "SAT TLEs · loading $date"
        }
        val records = synchronized(lock) { archiveByDay[day] }
        if (records != null) {
            val importedCount = loadImported(cal).size
            val availableObjects = records.filter { isFresh(it, cal) }.map { it.noradId }.distinct().size
            val partial = importedCount > 0 && importedCount >= availableObjects
            return when {
                availableObjects == 0 -> {
                    val fallback = selectedTles(cal).size
                    if (fallback > 0) "SAT TLE archive has no fresh records · showing $fallback imported/bundled objects (partial)"
                    else "SAT TLEs · no fresh archived records for this date"
                }
                partial -> "SAT TLEs · $availableObjects imported objects (partial archive)"
                else -> "SAT TLEs · $availableObjects archived objects for this date"
            }
        }
        if (synchronized(lock) { day in failedDays }) {
            val fallback = selectedTles(cal).size
            return if (fallback > 0) "SAT TLE archive unavailable · showing $fallback fresh imported/bundled objects (partial)"
                else "SAT TLEs · archive unavailable for this date"
        }
        val imported = loadImported(cal)
        if (imported.isNotEmpty()) return "SAT TLEs · showing ${imported.size} imported objects (partial archive)"
        val bundleCount = synchronized(lock) { bundled.count { isFresh(it, cal) } }
        if (bundleCount > 0) return "SAT TLEs · $bundleCount bundled objects near their TLE epoch (partial archive)"
        val fallback = selectedTles(cal).size
        return if (fallback > 0) "SAT TLEs · $fallback fresh imported/bundled objects (partial archive)"
            else "SAT TLEs · no records loaded for this date"
    }

    /** Describes the archive state for one sampled route epoch. */
    fun trajectoryCoverage(cal: Calendar): SatelliteArchiveCoverage {
        val day = dayKey(cal)
        if (!inArchiveRange(cal)) {
            val imported = loadImported(cal).count { isFresh(it, cal) }
            return SatelliteArchiveCoverage(if (imported > 0) "imported_partial" else "outside_archive_range", imported)
        }
        synchronized(lock) {
            if (day in loadingDays) {
                val imported = loadImported(cal).size
                return SatelliteArchiveCoverage(if (imported > 0) "pending_imported_partial" else "pending", imported)
            }
            if (day in failedDays) {
                val imported = loadImported(cal).count { isFresh(it, cal) }
                return SatelliteArchiveCoverage(if (imported > 0) "imported_partial" else "request_failed", imported)
            }
            val records = archiveByDay[day]
            if (records != null) {
                val fresh = records.filter { isFresh(it, cal) }.map { it.noradId }.distinct().size
                val importedFresh = loadImported(cal).size
                val state = when {
                    records.isEmpty() -> "no_records"
                    fresh == 0 -> "stale_records"
                    importedFresh > 0 && importedFresh >= fresh -> "imported_partial"
                    else -> "available"
                }
                return SatelliteArchiveCoverage(state, fresh)
            }
        }
        val imported = loadImported(cal)
        if (imported.isNotEmpty()) return SatelliteArchiveCoverage("imported_partial", imported.size)
        return SatelliteArchiveCoverage("not_loaded", 0)
    }

    /** Current archived catalog propagated to an inertial Earth-centered position, if its TLE is fresh. */
    fun trajectoryStates(cal: Calendar, requestArchive: Boolean = true, waitForArchive: Boolean = false): List<SatelliteState> {
        if (requestArchive) requestArchiveFor(cal)
        if (waitForArchive) waitForDay(dayKey(cal))
        return selectedTles(cal).mapNotNull { tle ->
            inertialState(tle, cal)?.let { state ->
                SatelliteState(tle.name, tle.noradId, cal.timeInMillis,
                    state.position.x, state.position.y, state.position.z,
                    state.velocity.x, state.velocity.y, state.velocity.z,
                    elementEpochMs(tle), tle.source)
            }
        }
    }

    /** Historical short-arc tracks from the same archive records used by the sky view. */
    fun trajectoryTracks(cal: Calendar, requestArchive: Boolean = true, waitForArchive: Boolean = false): List<SatelliteTrackState> {
        if (requestArchive) requestArchiveFor(cal)
        val key = dayKey(cal)
        if (waitForArchive) waitForDay(key)
        return selectedTles(cal).mapNotNull { tle ->
            val periodSeconds = 86400.0 / tle.n0RevPerDay
            val states = (-18..18).mapNotNull { step ->
                val sample = (cal.clone() as Calendar).apply {
                    timeInMillis += (periodSeconds * step / 36.0 * 1000.0).toLong()
                }
                inertialState(tle, sample)?.let { state ->
                    SatelliteState(tle.name, tle.noradId, sample.timeInMillis,
                        state.position.x, state.position.y, state.position.z,
                        state.velocity.x, state.velocity.y, state.velocity.z,
                        elementEpochMs(tle), tle.source)
                }
            }
            states.takeIf { it.size >= 30 }?.let { SatelliteTrackState(tle.name, tle.noradId, it) }
        }
    }

    /** Fetch the exact UTC days the route will sample, concurrently, within one bounded wait. */
    fun prepareTrajectoryTimes(times: List<Calendar>) {
        val days = times.distinctBy(::dayKey)
        val deadline = System.currentTimeMillis() + ARCHIVE_WAIT_MILLIS
        days.forEach(::requestArchiveFor)
        while (System.currentTimeMillis() < deadline && synchronized(lock) { days.any { dayKey(it) in loadingDays } }) {
            try { Thread.sleep(50) } catch (_: InterruptedException) { Thread.currentThread().interrupt(); return }
        }
    }

    private fun waitForDay(day: String) {
        val until = System.currentTimeMillis() + ARCHIVE_WAIT_MILLIS
        while (synchronized(lock) { day in loadingDays } && System.currentTimeMillis() < until) {
            try { Thread.sleep(50) } catch (_: InterruptedException) { Thread.currentThread().interrupt(); return }
        }
    }

    /** Nearest still-valid record per object across online, imported, and bundled sources. */
    private fun selectedTles(cal: Calendar): List<Tle> {
        val day = dayKey(cal)
        val archived = synchronized(lock) {
            archiveByDay[day] ?: if (archiveDay == day) archive else emptyList()
        }
        return (archived + loadImported(cal) + synchronized(lock) { bundled.toList() })
            .filter { isFresh(it, cal) }
            .groupBy { it.noradId }
            .values
            .mapNotNull { records -> records.minByOrNull { kotlin.math.abs(ageSeconds(it, cal)) } }
    }

    private fun requestArchiveFor(cal: Calendar) {
        val utc = GregorianCalendar(TimeZone.getTimeZone("UTC"), Locale.US).apply {
            gregorianChange = java.util.Date(Long.MIN_VALUE)
            timeInMillis = cal.timeInMillis
        }
        val key = dayKey(utc)
        val imported = loadImported(utc)
        if (!inArchiveRange(utc)) {
            synchronized(lock) {
                archive = imported
                archiveDay = key
                if (imported.isNotEmpty()) archiveByDay[key] = imported else archiveByDay.remove(key)
            }
            return
        }
        synchronized(lock) {
            if (imported.isNotEmpty() && key !in archiveLoadedDays) archiveByDay[key] = imported
            if (key in archiveLoadedDays || key in loadingDays ||
                java.lang.System.currentTimeMillis() < (archiveRetryAfter[key] ?: 0L)) return
        }
        val context = appContext ?: return
        synchronized(lock) {
            if (key in archiveLoadedDays || key in loadingDays ||
                java.lang.System.currentTimeMillis() < (archiveRetryAfter[key] ?: 0L)) return
            if (imported.isNotEmpty()) archiveByDay[key] = imported
            loadingDays.add(key)
            loadingDay = key
        }
        archiveExecutor.execute {
            try {
                val cache = java.io.File(context.cacheDir, "satellite-history/$key.tle")
                val lines = if (cache.isFile) cache.readLines().also { cache.setLastModified(System.currentTimeMillis()) }
                    else fetchDay(utc, cache)
                val records = nearestPerObject(parseLines(lines, "ETH Zurich archive"), SkyMath.julianDay(utc) - 2451545.0)
                synchronized(lock) {
                    val currentImported = loadImported(utc)
                    val combined = records + currentImported
                    archive = combined
                    archiveDay = key
                    archiveByDay[key] = combined
                    archiveLoadedDays.add(key)
                    failedDays.remove(key)
                    archiveRetryAfter.remove(key)
                    while (archiveByDay.size > MAX_CACHED_DAYS) {
                        val oldest = archiveByDay.keys.first()
                        archiveByDay.remove(oldest)
                        archiveLoadedDays.remove(oldest)
                        failedDays.remove(oldest)
                        archiveRetryAfter.remove(oldest)
                    }
                    loadingDays.remove(key)
                    loadingDay = null
                }
                onDataChanged?.invoke()
            } catch (e: Exception) {
                Log.w(TAG, "Historical satellite data unavailable for $key", e)
                synchronized(lock) {
                    loadingDays.remove(key)
                    loadingDay = loadingDays.lastOrNull()
                    failedDays.add(key)
                    archiveRetryAfter[key] = java.lang.System.currentTimeMillis() + 5 * 60_000L
                    val currentImported = loadImported(utc)
                    archive = currentImported
                    if (currentImported.isNotEmpty()) archiveByDay[key] = currentImported
                    else archiveByDay.remove(key)
                }
                // Mark this date attempted to avoid retrying the same failed request on every frame.
                archiveDay = key
                onDataChanged?.invoke()
            }
        }
    }

    private fun loadImported(epoch: Calendar): List<Tle> {
        val requestedDay = dayKey(epoch)
        synchronized(lock) {
            if (importedSelectionDay == requestedDay) return importedSelectionCache
        }
        val dayOffset = SkyMath.julianDay(epoch) - 2_451_545.0
        val lowerDay = (epoch.clone() as Calendar).apply { add(Calendar.DAY_OF_MONTH, -60) }.let(::dayKey)
        val upperDay = (epoch.clone() as Calendar).apply { add(Calendar.DAY_OF_MONTH, 60) }.let(::dayKey)
        val closestByObject = HashMap<String, Tle>()
        for (fileDay in importedEpochDays().filter { it in lowerDay..upperDay }) {
            for (record in importedRecordsForDay(fileDay)) {
                if (kotlin.math.abs(record.epochJ2000Days - dayOffset) > MAX_ELEMENT_AGE_SECONDS / 86400.0) continue
                val previous = closestByObject[record.noradId]
                if (previous == null || kotlin.math.abs(record.epochJ2000Days - dayOffset) <
                    kotlin.math.abs(previous.epochJ2000Days - dayOffset)) closestByObject[record.noradId] = record
            }
        }
        val selected = closestByObject.values.toList()
        synchronized(lock) {
            importedSelectionDay = requestedDay
            importedSelectionCache = selected
        }
        return selected
    }

    private fun importedEpochDays(): List<String> {
        synchronized(lock) { importedEpochDaysCache?.let { return it } }
        val context = appContext ?: return emptyList()
        val directory = java.io.File(context.filesDir, "satellite-history-import")
        val days = directory.listFiles()?.asSequence()
            ?.filter { it.isFile && it.name.matches(Regex("\\d{8}\\.(tle|omm\\.json)")) }
            ?.map { it.name.substringBefore('.') }
            ?.distinct()?.sorted()?.toList() ?: emptyList()
        synchronized(lock) { importedEpochDaysCache = days }
        return days
    }

    private fun importedRecordsForDay(day: String): List<Tle> {
        val context = appContext ?: return emptyList()
        val directory = java.io.File(context.filesDir, "satellite-history-import")
        val records = ArrayList<Tle>()
        val tleFile = java.io.File(directory, "$day.tle")
        val ommFile = java.io.File(directory, "$day.omm.json")
        if (tleFile.isFile) runCatching { records.addAll(parseLines(tleFile.readLines(), "user import")) }
        if (ommFile.isFile) runCatching { records.addAll(parseOmmRows(ommFile.readText(), "user import")) }
        return records
    }

    private fun importedRecordsForObject(noradId: String): List<Tle> = importedEpochDays().flatMap { day ->
        val context = appContext ?: return@flatMap emptyList()
        val directory = java.io.File(context.filesDir, "satellite-history-import")
        val tleFile = java.io.File(directory, "$day.tle")
        val ommFile = java.io.File(directory, "$day.omm.json")
        buildList {
            if (tleFile.isFile) runCatching { addAll(parseTleFileForObject(tleFile, noradId)) }
            if (ommFile.isFile) runCatching { addAll(parseOmmRowsForObject(ommFile.readText(), noradId)) }
        }
    }

    private fun importedMetadataForDay(day: String): List<ImportedEpochRecord> {
        val context = appContext ?: return emptyList()
        val directory = java.io.File(context.filesDir, "satellite-history-import")
        val tleFile = java.io.File(directory, "$day.tle")
        val ommFile = java.io.File(directory, "$day.omm.json")
        return buildList {
            if (tleFile.isFile) runCatching {
                addAll(tleFile.bufferedReader().use { parseTleMetadata(it.lineSequence()) })
            }
            if (ommFile.isFile) runCatching { addAll(parseOmmMetadata(ommFile.readText())) }
        }
    }

    private fun parseTleMetadata(lines: Sequence<String>): List<ImportedEpochRecord> = buildList {
        lines.forEach { raw ->
            val line = raw.trimEnd()
            if (!line.startsWith("1 ") || line.length < 32) return@forEach
            runCatching {
                val id = line.substring(2, 7).trim().toLong().toString()
                val yy = line.substring(18, 20).trim().toInt()
                val year = if (yy < 57) 2000 + yy else 1900 + yy
                val dayOfYear = line.substring(20, 32).trim().toDouble()
                val epochMs = y2kCal(year).timeInMillis + ((dayOfYear - 1.0) * 86_400_000.0).toLong()
                add(ImportedEpochRecord(id, epochMs))
            }
        }
    }

    private fun parseOmmMetadata(contents: String): List<ImportedEpochRecord> = runCatching {
        ommRows(contents).mapNotNull { row ->
            runCatching {
                val id = ommField(row, "NORAD_CAT_ID").trim().toLong().toString()
                ImportedEpochRecord(id, parseOmmEpochUtc(ommField(row, "EPOCH")).toEpochMilli())
            }.getOrNull()
        }
    }.getOrDefault(emptyList())

    private fun parseTleFileForObject(file: java.io.File, noradId: String): List<Tle> {
        val records = ArrayList<Tle>()
        file.bufferedReader().useLines { lines ->
            val iterator = lines.iterator()
            var previous = ""
            while (iterator.hasNext()) {
                val line = iterator.next().trimEnd()
                if (line.startsWith("1 ") && line.length >= 7 && line.substring(2, 7).trim() == noradId) {
                    val second = if (iterator.hasNext()) iterator.next().trimEnd() else ""
                    if (second.startsWith("2 ")) {
                        val name = previous.trim().takeUnless { it.isEmpty() || it.startsWith("1 ") || it.startsWith("2 ") }.orEmpty()
                        parse(name, line, second, "user import")?.let(records::add)
                    }
                    previous = second
                } else previous = line
            }
        }
        return records
    }

    private fun parseOmmRowsForObject(contents: String, noradId: String): List<Tle> =
        ommRows(contents).filter { ommField(it, "NORAD_CAT_ID").trim().toLongOrNull()?.toString() == noradId }
            .mapNotNull { parseOmmRow(it, "user import") }

    private fun ommField(row: JSONObject, name: String): String =
        row.keys().asSequence().firstOrNull { it.equals(name, ignoreCase = true) }
            ?.let { row.optString(it) }.orEmpty()

    private fun ommIdentity(row: JSONObject): String? = runCatching {
        val id = ommField(row, "NORAD_CAT_ID").trim().toLong().toString()
        val epoch = parseOmmEpochUtc(ommField(row, "EPOCH")).toString()
        "$id:$epoch"
    }.getOrNull()

    private fun writeAtomically(destination: java.io.File, contents: String) {
        val parent = destination.parentFile ?: throw java.io.IOException("Archive directory is unavailable.")
        val temporary = java.io.File.createTempFile("${destination.name}.", ".tmp", parent)
        try {
            java.io.FileOutputStream(temporary).use { output ->
                java.io.OutputStreamWriter(output, Charsets.UTF_8).apply { write(contents); flush() }
                output.fd.sync()
            }
            java.nio.file.Files.move(temporary.toPath(), destination.toPath(),
                java.nio.file.StandardCopyOption.ATOMIC_MOVE,
                java.nio.file.StandardCopyOption.REPLACE_EXISTING)
        } finally {
            temporary.delete()
        }
    }

    private fun ommRows(contents: String): List<JSONObject> {
        val root = JSONTokener(contents).nextValue()
        return when (root) {
            is JSONArray -> (0 until root.length()).mapNotNull(root::optJSONObject)
            is JSONObject -> {
                val collection = root.optJSONArray("data") ?: root.optJSONArray("results")
                if (collection != null) (0 until collection.length()).mapNotNull(collection::optJSONObject)
                else listOf(root)
            }
            else -> emptyList()
        }
    }

    private fun fetchDay(day: Calendar, cache: java.io.File): List<String> {
        val start = (day.clone() as Calendar).apply {
            set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
        }
        val end = (start.clone() as Calendar).apply { add(Calendar.DAY_OF_MONTH, 1); add(Calendar.MINUTE, -1) }
        val fmt = SimpleDateFormat("yyyyMMdd'T'HHmm", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }
        val query = listOf(
            "start-datetime" to fmt.format(start.time),
            "end-datetime" to fmt.format(end.time),
            "before" to "3",
            "after" to "3",
            "without-frequency-data" to "True"
        ).joinToString("&") { (k, v) -> "${URLEncoder.encode(k, "UTF-8")}=${URLEncoder.encode(v, "UTF-8")}" }
        var next: String? = "https://satdb.ethz.ch/api/satellitedata/?$query"
        val lines = LinkedHashMap<String, List<String>>()
        var pageCount = 0
        while (next != null && pageCount < MAX_PAGES) {
            val connection = (URL(next).openConnection() as HttpURLConnection).apply {
                connectTimeout = 10_000
                readTimeout = 20_000
                requestMethod = "GET"
                setRequestProperty("Accept", "application/json")
                setRequestProperty("User-Agent", "Astrarium/0.1 satellite history viewer")
            }
            val json = try {
                connection.inputStream.bufferedReader().use { JSONObject(it.readText()) }
            } finally {
                connection.disconnect()
            }
            val results = json.optJSONArray("results") ?: org.json.JSONArray()
            for (i in 0 until results.length()) {
                val raw = results.optJSONObject(i)?.optString("norad_str").orEmpty()
                val block = raw.lineSequence().map(String::trimEnd).filter(String::isNotBlank).toList()
                if (block.size >= 3 && block[1].startsWith("1 ") && block[2].startsWith("2 ")) {
                    lines[block[1] + block[2]] = block.takeLast(3)
                }
            }
            next = json.optString("next").takeIf { it.isNotBlank() && it != "null" }
            pageCount++
        }
        if (next != null) throw IllegalStateException("Historical TLE query exceeded $MAX_PAGES pages")
        val flat = lines.values.flatMap { it }
        cache.parentFile?.mkdirs()
        cache.writeText(flat.joinToString("\n", postfix = if (flat.isEmpty()) "" else "\n"))
        pruneCache(cache.parentFile)
        Log.i(TAG, "Loaded ${lines.size} archived TLEs from ETH Zurich Satellite Database for ${dayKey(day)}")
        return flat
    }

    private fun pruneCache(directory: java.io.File?) {
        val files = directory?.listFiles()?.filter { it.isFile && it.extension == "tle" }
            ?.sortedByDescending { it.lastModified() } ?: return
        files.drop(MAX_CACHED_DAYS).forEach { it.delete() }
    }

    private fun parseLines(lines: List<String>, source: String = "imported snapshot"): List<Tle> {
        val out = ArrayList<Tle>()
        var i = 0
        while (i + 1 < lines.size) {
            val first = lines[i].trimEnd()
            val second = lines[i + 1].trimEnd()
            if (first.startsWith("1 ") && second.startsWith("2 ")) {
                val optionalName = lines.getOrNull(i - 1)?.trim().orEmpty()
                    .takeUnless { it.isEmpty() || it.startsWith("1 ") || it.startsWith("2 ") }
                parse(optionalName.orEmpty(), first, second, source)?.let(out::add)
                i += 2
            } else if (i + 2 < lines.size && second.startsWith("1 ") && lines[i + 2].trimEnd().startsWith("2 ")) {
                parse(first.trim(), second.trimEnd(), lines[i + 2].trimEnd(), source)?.let(out::add)
                i += 3
            } else i++
        }
        return out
    }

    private fun nearestPerObject(records: List<Tle>, dayOffset: Double): List<Tle> =
        records.groupBy { it.noradId }.values.mapNotNull { objectRecords ->
            objectRecords.minByOrNull { kotlin.math.abs(it.epochJ2000Days - dayOffset) }
        }

    private fun parseOmmJson(contents: String, source: String = "user import"): List<Tle> =
        runCatching { parseOmmRows(contents, source) }.getOrDefault(emptyList())

    private fun parseOmmRows(contents: String, source: String = "user import"): List<Tle> {
        val root = JSONTokener(contents).nextValue()
        val rows = when (root) {
            is JSONArray -> (0 until root.length()).mapNotNull(root::optJSONObject)
            is JSONObject -> {
                val collection = root.optJSONArray("data") ?: root.optJSONArray("results")
                if (collection != null) (0 until collection.length()).mapNotNull(collection::optJSONObject)
                else listOf(root)
            }
            else -> emptyList()
        }
        return rows.mapNotNull { parseOmmRow(it, source) }
    }

    /** CelesTrak and Space-Track GP CSV exports use the same element fields as OMM. */
    private fun parseGpCsv(contents: String): List<Tle> = runCatching {
        val rows = parseCsvRecords(contents)
        if (rows.size < 2) return emptyList()
        val headers = rows.first().mapIndexed { index, value ->
            value.trim().removePrefix("\uFEFF").uppercase(Locale.US) to index
        }.toMap()
        val required = listOf("NORAD_CAT_ID", "EPOCH", "MEAN_MOTION", "ECCENTRICITY", "INCLINATION",
            "RA_OF_ASC_NODE", "ARG_OF_PERICENTER", "MEAN_ANOMALY")
        if (required.any { it !in headers }) return emptyList()
        rows.drop(1).mapNotNull { values ->
            val row = JSONObject()
            headers.forEach { (name, index) -> row.put(name, values.getOrNull(index)?.trim().orEmpty()) }
            parseOmmRow(row, "user import · GP CSV")
        }
    }.getOrDefault(emptyList())

    /** RFC 4180 field quoting, escaped quotes, and CRLF/LF record endings. */
    private fun parseCsvRecords(contents: String): List<List<String>> {
        val records = ArrayList<List<String>>()
        var record = ArrayList<String>()
        val field = StringBuilder()
        var quoted = false
        var index = 0
        while (index < contents.length) {
            val char = contents[index]
            if (quoted) {
                if (char == '"') {
                    if (index + 1 < contents.length && contents[index + 1] == '"') {
                        field.append('"')
                        index++
                    } else quoted = false
                } else field.append(char)
            } else when (char) {
                '"' -> if (field.isEmpty()) quoted = true else field.append(char)
                ',' -> { record.add(field.toString()); field.setLength(0) }
                '\n', '\r' -> {
                    record.add(field.toString())
                    field.setLength(0)
                    if (record.any { it.isNotBlank() }) records.add(record)
                    record = ArrayList()
                    if (char == '\r' && index + 1 < contents.length && contents[index + 1] == '\n') index++
                }
                else -> field.append(char)
            }
            index++
        }
        if (quoted) throw IllegalArgumentException("Unclosed quoted CSV field")
        if (field.isNotEmpty() || record.isNotEmpty()) {
            record.add(field.toString())
            if (record.any { it.isNotBlank() }) records.add(record)
        }
        return records
    }

    private fun parseOmmRow(row: JSONObject, source: String): Tle? = runCatching {
        val fields = row.keys().asSequence().associateBy({ it.uppercase(Locale.US) }, { row.opt(it) })
        fun field(name: String): String = fields[name]?.toString()?.takeUnless { it == "null" }.orEmpty()
        val id = field("NORAD_CAT_ID").trim().toLongOrNull()?.toString() ?: return null
        val name = field("OBJECT_NAME").ifBlank { "NORAD $id" }
        val epoch = parseOmmEpochUtc(field("EPOCH"))
        val meanMotion = field("MEAN_MOTION").toDouble()
        val eccentricity = field("ECCENTRICITY").toDouble()
        val inclination = field("INCLINATION").toDouble()
        val raan = field("RA_OF_ASC_NODE").toDouble()
        val argPericenter = field("ARG_OF_PERICENTER").toDouble()
        val meanAnomaly = field("MEAN_ANOMALY").toDouble()
        require(meanMotion > 0.0 && eccentricity in 0.0..0.99)
        require(field("CENTER_NAME").isBlank() || field("CENTER_NAME").equals("EARTH", true))
        require(field("REF_FRAME").isBlank() || field("REF_FRAME").equals("TEME", true))
        require(field("TIME_SYSTEM").isBlank() || field("TIME_SYSTEM").equals("UTC", true))
        require(field("MEAN_ELEMENT_THEORY").isBlank() || field("MEAN_ELEMENT_THEORY").equals("SGP4", true))

        val rec = sgp4.ElsetRec()
        rec.satID = id
        val epochUtc = epoch.atOffset(java.time.ZoneOffset.UTC)
        val utcDaysSinceUnix = epochUtc.toLocalDate().toEpochDay()
        val jdAtUtcMidnight = 2_440_587.5 + utcDaysSinceUnix
        val secondsOfDay = epochUtc.hour * 3_600.0 + epochUtc.minute * 60.0 + epochUtc.second + epoch.nano / 1e9
        val jdFraction = (jdAtUtcMidnight - Math.floor(jdAtUtcMidnight)) + secondsOfDay / 86_400.0
        val jdFractionDay = Math.floor(jdFraction)
        rec.jdsatepoch = Math.floor(jdAtUtcMidnight) + jdFractionDay
        rec.jdsatepochF = jdFraction - jdFractionDay
        rec.bstar = field("BSTAR").ifBlank { "0" }.toDouble()
        val revPerDayToRadiansPerMinute = 2.0 * Math.PI / 1440.0
        rec.ndot = field("MEAN_MOTION_DOT").ifBlank { "0" }.toDouble() * 2.0 * Math.PI / (2.0 * 1440.0 * 1440.0)
        rec.nddot = field("MEAN_MOTION_DDOT").ifBlank { "0" }.toDouble() * 2.0 * Math.PI / (6.0 * 1440.0 * 1440.0 * 1440.0)
        rec.inclo = Math.toRadians(inclination)
        rec.nodeo = Math.toRadians(raan)
        rec.ecco = eccentricity
        rec.argpo = Math.toRadians(argPericenter)
        rec.mo = Math.toRadians(meanAnomaly)
        rec.no_kozai = meanMotion * revPerDayToRadiansPerMinute
        require(sgp4.SGP4.sgp4init('a', rec))
        val model = sgp4.TLE().apply { setElsetRec(rec) }
        val epochJ2000Seconds = java.time.Duration.between(J2000_EPOCH, epoch).let { it.seconds + it.nano / 1e9 }
        val epochJ2000Days = epochJ2000Seconds / 86_400.0
        Tle(name, id, epochJ2000Days, meanMotion, eccentricity, inclination, raan,
            argPericenter, meanAnomaly, model, JSONObject(row.toString()), epochJ2000Seconds, source)
    }.getOrNull()

    /** Space-Track JSON commonly omits the UTC suffix; OMM TIME_SYSTEM=UTC makes that unambiguous. */
    private fun parseOmmEpochUtc(value: String): java.time.Instant {
        val epoch = value.trim()
        return runCatching { java.time.Instant.parse(epoch) }
            .recoverCatching { java.time.OffsetDateTime.parse(epoch).toInstant() }
            .recoverCatching {
                java.time.LocalDateTime.parse(epoch, java.time.format.DateTimeFormatter.ISO_LOCAL_DATE_TIME)
                    .toInstant(java.time.ZoneOffset.UTC)
            }
            .getOrThrow()
    }

    private fun parse(name: String, l1: String, l2: String, source: String): Tle? = try {
        val yy = l1.substring(18, 20).trim().toInt()
        val year = if (yy < 57) 2000 + yy else 1900 + yy
        val doy = l1.substring(20, 32).trim().toDouble()
        val epoch = SkyMath.julianDay(y2kCal(year)) + (doy - 1.0) - 2451545.0
        val sgp4Model = sgp4.TLE(l1, l2)
        if (!sgp4Model.getParseErrors().isNullOrBlank()) null else Tle(
            name = name.ifBlank { "NORAD ${l1.substring(2, 7).trim()}" },
            noradId = l1.substring(2, 7).trim(),
            epochJ2000Days = epoch,
            n0RevPerDay = l2.substring(52, 63).trim().toDouble(),
            eccentricity = ("0." + l2.substring(26, 33).trim()).toDouble(),
            incDeg = l2.substring(8, 16).trim().toDouble(),
            raanDeg = l2.substring(17, 25).trim().toDouble(),
            argpDeg = l2.substring(34, 42).trim().toDouble(),
            maDeg = l2.substring(43, 51).trim().toDouble(),
            sgp4 = sgp4Model,
            source = source
        ).takeIf { it.n0RevPerDay > 0.0 && it.eccentricity in 0.0..0.99 }
    } catch (_: Exception) { null }

    private fun y2kCal(year: Int): Calendar = GregorianCalendar(TimeZone.getTimeZone("UTC"), Locale.US).apply {
        gregorianChange = java.util.Date(Long.MIN_VALUE)
        clear(); set(year, Calendar.JANUARY, 1, 0, 0, 0)
    }

    private fun position(t: Tle, cal: Calendar, latDeg: Double, lonDeg: Double): Pair<Double, Double>? {
        val (x, y, z) = inertialPosition(t, cal) ?: return null
        val r = sqrt(x * x + y * y + z * z)
        val gst = Math.toRadians(SkyMath.lstDeg(cal, 0.0))
        val lon = atan2(y, x) - gst
        val lat = asin((z / r).coerceIn(-1.0, 1.0))
        val radius = r
        val latR = Math.toRadians(latDeg)
        val lonR = Math.toRadians(lonDeg)
        val e = radius * cos(lat) * sin(lon - lonR)
        val north = radius * (cos(latR) * sin(lat) - sin(latR) * cos(lat) * cos(lon - lonR))
        val up = radius * (sin(latR) * sin(lat) + cos(latR) * cos(lat) * cos(lon - lonR)) - EARTH_R
        val distance = sqrt(e * e + north * north + up * up)
        val altitude = Math.toDegrees(asin((up / distance).coerceIn(-1.0, 1.0)))
        val azimuth = SkyMath.norm(Math.toDegrees(atan2(e, north)))
        return azimuth to altitude
    }

    private data class Vec3(val x: Double, val y: Double, val z: Double)
    private data class OrbitState(val position: Vec3, val velocity: Vec3)
    private data class ImportedEpochRecord(val noradId: String, val epochMs: Long)

    /** SGP4 propagation of TLE mean elements into the TEME frame, in kilometres. */
    private fun inertialState(t: Tle, cal: Calendar): OrbitState? {
        if (!isFresh(t, cal)) return null
        return synchronized(t.sgp4) {
            if (!t.sgp4.getParseErrors().isNullOrBlank()) return@synchronized null
            val state = if (t.ommJson != null) t.sgp4.getRV(ageSeconds(t, cal) / 60.0)
                else t.sgp4.getRV(java.util.Date(cal.timeInMillis))
            if (t.sgp4.getSgp4Error() != 0 || state.size < 2 || state[0].size < 3) return@synchronized null
            val r = state[0]
            val v = state[1]
            if (r.any { !it.isFinite() } || v.size < 3 || v.any { !it.isFinite() }) return@synchronized null
            if (sqrt(r[0] * r[0] + r[1] * r[1] + r[2] * r[2]) < EARTH_R + 80.0) return@synchronized null
            OrbitState(Vec3(r[0], r[1], r[2]), Vec3(v[0], v[1], v[2]))
        }
    }

    private fun inertialPosition(t: Tle, cal: Calendar): Vec3? = inertialState(t, cal)?.position

    private fun ageSeconds(t: Tle, cal: Calendar) =
        (cal.timeInMillis - J2000_EPOCH.toEpochMilli()) / 1000.0 - t.epochJ2000Seconds

    private fun elementEpochMs(t: Tle) = J2000_EPOCH.toEpochMilli() + (t.epochJ2000Seconds * 1000.0).toLong()
    private fun isFresh(t: Tle, cal: Calendar) = kotlin.math.abs(ageSeconds(t, cal)) <= MAX_ELEMENT_AGE_SECONDS
    private fun orbitTrack(t: Tle, epoch: Calendar, latDeg: Double, lonDeg: Double): List<SatTrackPoint> {
        val periodSeconds = 86400.0 / t.n0RevPerDay
        return (-18..18).mapNotNull { step ->
            val sample = (epoch.clone() as Calendar).apply { timeInMillis += (periodSeconds * step / 36.0 * 1000.0).toLong() }
            position(t, sample, latDeg, lonDeg)?.let { SatTrackPoint(it.first, it.second) }
        }
    }

    private fun dayKey(calendar: Calendar): String = SimpleDateFormat("yyyyMMdd", Locale.US).apply {
        timeZone = TimeZone.getTimeZone("UTC")
    }.format(calendar.time)

    private fun inArchiveRange(cal: Calendar): Boolean =
        cal.timeInMillis >= ARCHIVE_START_EPOCH_MS && cal.timeInMillis <= System.currentTimeMillis()

    private fun archiveRangeStatus(cal: Calendar): String = when {
        cal.timeInMillis < ARCHIVE_START_EPOCH_MS -> "SAT TLE archive · ETH history begins 2023-03-10"
        else -> "SAT TLE archive · no future records are available"
    }

}
