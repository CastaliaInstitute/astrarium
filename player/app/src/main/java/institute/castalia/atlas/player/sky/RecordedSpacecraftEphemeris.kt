package institute.castalia.atlas.player.sky

import android.content.res.AssetManager
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone

/** Recorded Sun-centered spacecraft histories bundled with the terrain replay catalog. */
internal object RecordedSpacecraftEphemeris {
    data class Sample(val epochMs: Long, val xKm: Double, val yKm: Double, val zKm: Double)
    data class Track(val id: String, val label: String, val cadenceMs: Long, val samples: List<Sample>)
    data class Result(val tracks: List<Track>, val unavailable: List<String>)

    private const val J2000_TDB_TO_UNIX_UTC_MS = 946_727_935_816L
    private const val OBLIQUITY = 0.40909280422232897
    private const val MAX_GAP_FACTOR = 1.5

    fun load(assets: AssetManager, startMs: Long, stopMs: Long): Result {
        val entries = runCatching {
            JSONObject(assets.open("trajectories/catalog.json").bufferedReader().use { it.readText() })
                .optJSONArray("entries")
        }.getOrNull() ?: return Result(emptyList(), listOf("recorded spacecraft catalog"))
        val dateFormat = SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { timeZone = TimeZone.getTimeZone("UTC") }
        val tracks = ArrayList<Track>()
        val unavailable = ArrayList<String>()
        for (i in 0 until entries.length()) {
            val entry = entries.optJSONObject(i) ?: continue
            if (entry.optString("status") != "available" || entry.optString("coordinateFrame") != "J2000_INERTIAL") continue
            val coverage = entry.optJSONArray("coverage") ?: continue
            val start = runCatching { dateFormat.parse(coverage.getString(0).take(10))?.time }.getOrNull() ?: continue
            val stop = (runCatching { dateFormat.parse(coverage.getString(1).take(10))?.time }.getOrNull() ?: continue) + 86_400_000L
            if (stop < startMs || start > stopMs) continue
            val id = entry.optString("id")
            val label = entry.optString("label", id)
            val cadenceMs = (entry.optDouble("nominalCadenceSeconds", 86_400.0) * 1000.0).toLong().coerceAtLeast(1_000L)
            val track = runCatching {
                val doc = JSONObject(assets.open("trajectories/$id/trajectory.json").bufferedReader().use { it.readText() })
                if (doc.optString("origin") != "Sun (NAIF 10)" || doc.optString("coordinateFrame") != "J2000_INERTIAL") return@runCatching null
                val raw = doc.optJSONArray("samples") ?: return@runCatching null
                val samples = ArrayList<Sample>(raw.length())
                for (j in 0 until raw.length()) {
                    val row = raw.optJSONObject(j) ?: continue
                    val et = row.optDouble("etSeconds", Double.NaN)
                    val xyz = row.optJSONArray("positionKm") ?: continue
                    if (!et.isFinite() || xyz.length() < 3) continue
                    val x = xyz.getDouble(0); val y = xyz.getDouble(1); val z = xyz.getDouble(2)
                    // Source vectors are ICRF equatorial; route integration is ecliptic J2000.
                    val eclipticY = y * kotlin.math.cos(OBLIQUITY) + z * kotlin.math.sin(OBLIQUITY)
                    val eclipticZ = -y * kotlin.math.sin(OBLIQUITY) + z * kotlin.math.cos(OBLIQUITY)
                    samples += Sample(J2000_TDB_TO_UNIX_UTC_MS + (et * 1000.0).toLong(), x, eclipticY, eclipticZ)
                }
                samples.sortBy { it.epochMs }
                if (samples.size < 2) null else Track(id, label, cadenceMs, samples)
            }.getOrNull()
            if (track == null) unavailable += label else tracks += track
        }
        return Result(tracks, unavailable)
    }
}
