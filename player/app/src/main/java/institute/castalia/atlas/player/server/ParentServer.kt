package institute.castalia.atlas.player.server

import android.content.Context
import fi.iki.elonen.NanoHTTPD
import institute.castalia.atlas.player.Settings
import institute.castalia.atlas.player.astro.Astro
import institute.castalia.atlas.player.audio.AudioMonitor
import institute.castalia.atlas.player.data.AppDatabase
import institute.castalia.atlas.player.data.Lesson
import institute.castalia.atlas.player.data.QueueItem
import institute.castalia.atlas.player.sleep.SleepGuide
import org.json.JSONArray
import org.json.JSONObject
import java.io.InputStream
import java.net.URI
import java.util.Calendar

class ParentServer(
    private val ctx: Context,
    private val db: AppDatabase,
    private val sleepGuide: SleepGuide,
    private val monitor: AudioMonitor,
    private val port: Int = PORT
) : NanoHTTPD(port) {

    private val voice = institute.castalia.atlas.player.voice.VoiceControl(ctx.applicationContext, sleepGuide)

    private data class CrewCommand(val payload: String, val receivedAt: Long)

    private data class CameraCommand(val camera: String, val receivedAt: Long)

    private data class FlightFrame(val payload: String, val receivedAt: Long)

    companion object {
        private const val CREW_RELAY = "/api/nautilus-crew"
        private val crewCommands = java.util.concurrent.ConcurrentHashMap<String, CrewCommand>()
        private const val CAMERA_RELAY = "/api/nautilus-camera"
        private val cameraCommands = java.util.concurrent.ConcurrentHashMap<String, CameraCommand>()
        private val screenRoles = setOf("front", "port", "starboard")
        private val cameraViews = setOf("front", "port", "starboard", "cockpit", "follow")
        private const val FLIGHT_RELAY = "/api/nautilus-flight"
        private const val MAX_FLIGHT_FRAME = 4096

        // The projector listens on two ports. Both serve the same live flight.
        @Volatile
        private var flightFrame: FlightFrame? = null

        private const val PORT = 8080

        @Volatile
        private var server: ParentServer? = null

        @Volatile
        private var alt: ParentServer? = null

        @Volatile
        var webPort: Int = 8080
            private set

        fun start(ctx: Context, db: AppDatabase, sleepGuide: SleepGuide, monitor: AudioMonitor) {
            if (server == null) synchronized(this) {
                if (server == null) {
                    server = ParentServer(ctx.applicationContext, db, sleepGuide, monitor)
                    server?.start(5_000, false)
                    webPort = 8080
                    try {
                        alt = ParentServer(ctx.applicationContext, db, sleepGuide, monitor, 80)
                        alt?.start(5_000, false)
                        webPort = 80
                    } catch (e: Exception) {
                        alt = null
                    }
                }
            }
        }
    }

    override fun serve(session: IHTTPSession): Response {
        if (session.uri == CREW_RELAY) return relayCrew(session)
        if (session.uri == CAMERA_RELAY) return relayCamera(session)
        if (session.uri == FLIGHT_RELAY) return relayFlight(session)
        if (session.uri == "/projector") {
            return newFixedLengthResponse(Response.Status.REDIRECT, MIME_PLAINTEXT, "").apply {
                addHeader("Location", "/projector/")
            }
        }
        if (session.method == Method.OPTIONS) {
            return cors(newFixedLengthResponse(Response.Status.OK, MIME_PLAINTEXT, ""))
        }
        return try {
            val r = if (session.uri.startsWith("/api/")) api(session) else static(session.uri)
            cors(r)
        } catch (e: Exception) {
            cors(newFixedLengthResponse(Response.Status.INTERNAL_ERROR, MIME_PLAINTEXT, e.toString()))
        }
    }

    private fun relayResponse(status: Response.Status, json: String = "{}") =
        newFixedLengthResponse(status, "application/json", json).apply {
            addHeader("Cache-Control", "no-store")
        }

    private fun sameOrigin(session: IHTTPSession): Boolean {
        val origin = session.headers["origin"]?.let { runCatching { URI(it) }.getOrNull() } ?: return false
        return origin.scheme in listOf("http", "https") &&
            session.headers["host"].equals(origin.rawAuthority, ignoreCase = true)
    }

    private fun relayCrew(session: IHTTPSession): Response {
        if (session.method == Method.GET) {
            val now = System.nanoTime()
            val packet = JSONObject()
            crewCommands.forEach { (station, frame) ->
                val lifetime = if (station == "helm") 600_000_000L else 3_000_000_000L
                if (now - frame.receivedAt < lifetime) {
                    packet.put(station, JSONObject().put("sequence", frame.receivedAt.toString())
                        .put("command", JSONObject(frame.payload)))
                }
            }
            return relayResponse(Response.Status.OK, packet.toString())
        }
        if (session.method != Method.POST) return relayResponse(Response.Status.METHOD_NOT_ALLOWED)
        if (!sameOrigin(session)) return relayResponse(Response.Status.FORBIDDEN)
        val length = session.headers["content-length"]?.toIntOrNull() ?: 0
        if (length !in 1..1024 || session.headers["content-type"]?.substringBefore(';') != "application/json") {
            return relayResponse(Response.Status.BAD_REQUEST)
        }
        return try {
            val parsed = HashMap<String, String>()
            session.parseBody(parsed)
            val packet = JSONObject(parsed["postData"] ?: "{}")
            val station = packet.optString("station")
            val command = packet.optJSONObject("command") ?: return relayResponse(Response.Status.BAD_REQUEST)
            val valid = when (station) {
                "helm" -> listOf("yaw", "pitch").all { command.optDouble(it) in listOf(-1.0, 0.0, 1.0) }
                "engineering" -> command.opt("cut") == true || command.optDouble("power") in 0.0..100.0
                "navigation" -> command.opt("cancel") == true ||
                    ((command.opt("course") as? String)?.length ?: 0) in 1..400
                else -> false
            }
            if (!valid) return relayResponse(Response.Status.BAD_REQUEST)
            crewCommands[station] = CrewCommand(command.toString(), System.nanoTime())
            relayResponse(Response.Status.OK)
        } catch (_: Exception) {
            relayResponse(Response.Status.BAD_REQUEST)
        }
    }

    private fun relayCamera(session: IHTTPSession): Response {
        val screen = session.parameters["screen"]?.firstOrNull()
        if (screen == null || screen !in screenRoles) return relayResponse(Response.Status.BAD_REQUEST)

        if (session.method == Method.GET) {
            val command = cameraCommands[screen]?.takeIf { System.nanoTime() - it.receivedAt < 5_000_000_000L }
                ?: return relayResponse(Response.Status.OK)
            return relayResponse(Response.Status.OK, JSONObject()
                .put("camera", command.camera).put("sequence", command.receivedAt.toString()).toString())
        }
        if (session.method != Method.POST) return relayResponse(Response.Status.METHOD_NOT_ALLOWED)
        if (!sameOrigin(session)) return relayResponse(Response.Status.FORBIDDEN)
        val length = session.headers["content-length"]?.toIntOrNull() ?: 0
        if (length !in 1..256 || session.headers["content-type"]?.substringBefore(';') != "application/json") {
            return relayResponse(Response.Status.BAD_REQUEST)
        }
        return try {
            val parsed = HashMap<String, String>()
            session.parseBody(parsed)
            val camera = JSONObject(parsed["postData"] ?: "{}").optString("camera")
            if (camera !in cameraViews) return relayResponse(Response.Status.BAD_REQUEST)
            cameraCommands[screen] = CameraCommand(camera, System.nanoTime())
            relayResponse(Response.Status.OK)
        } catch (_: Exception) {
            relayResponse(Response.Status.BAD_REQUEST)
        }
    }

    private fun relayFlight(session: IHTTPSession): Response {
        if (session.method == Method.GET) {
            val current = flightFrame?.takeIf { System.nanoTime() - it.receivedAt < 5_000_000_000L }
            return relayResponse(Response.Status.OK, current?.payload ?: "{}")
        }
        if (session.method != Method.POST) {
            return relayResponse(Response.Status.METHOD_NOT_ALLOWED)
        }

        if (!sameOrigin(session)) return relayResponse(Response.Status.FORBIDDEN)
        val length = session.headers["content-length"]?.toIntOrNull() ?: 0
        if (length !in 1..MAX_FLIGHT_FRAME ||
            session.headers["content-type"]?.substringBefore(';') != "application/json") {
            return relayResponse(Response.Status.BAD_REQUEST)
        }
        return try {
            val parsed = HashMap<String, String>()
            session.parseBody(parsed)
            val packet = JSONObject(parsed["postData"] ?: "{}")
            val kind = packet.optString("kind")
            val activeSince = packet.optDouble("activeSince")
            val state = packet.optJSONObject("state")
            if (!activeSince.isFinite() || state == null || !validFlightState(kind, state)) {
                return relayResponse(Response.Status.BAD_REQUEST)
            }
            flightFrame = FlightFrame(packet.toString(), System.nanoTime())
            relayResponse(Response.Status.OK)
        } catch (_: Exception) {
            relayResponse(Response.Status.BAD_REQUEST)
        }
    }

    private fun validFlightState(kind: String, state: JSONObject): Boolean {
        fun numbers(vararg keys: String) = keys.all { state.optDouble(it).isFinite() }
        fun vector(key: String): Boolean {
            val values = state.optJSONArray(key) ?: return false
            return values.length() == 3 && (0..2).all { values.optDouble(it).isFinite() }
        }
        return when (kind) {
            "local" -> {
                val site = state.optJSONObject("site") ?: return false
                site.optDouble("latitude").isFinite() && site.optDouble("longitude").isFinite() &&
                    state.optString("state") in listOf("parked", "drive", "manual", "return", "touchdown") &&
                    numbers("thrust") && vector("position") && vector("velocity") && vector("heading")
            }
            "world" -> state.optString("domain") in listOf("earth", "space") &&
                state.optString("medium") in listOf("air", "water") && state.opt("isFlying") is Boolean &&
                numbers("latitude", "longitude", "altitude", "pitch", "bank", "vertical", "galacticYaw", "galacticPitch") &&
                vector("forward") && vector("galactic")
            else -> false
        }
    }

    private fun cors(r: Response): Response {
        r.addHeader("Access-Control-Allow-Origin", "*")
        r.addHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        r.addHeader("Access-Control-Allow-Headers", "Content-Type")
        return r
    }

    private fun api(session: IHTTPSession): Response {
        val body = if (session.method == Method.POST) {
            val parsed = HashMap<String, String>()
            session.parseBody(parsed)
            parsed["postData"] ?: ""
        } else ""
        val json = when (session.uri) {
            "/api/lessons" -> lessons(session.parameters["band"]?.firstOrNull()?.toIntOrNull())
            "/api/lessons/import" -> when (session.method) {
                Method.POST -> importLessons(body)
                else -> errorJson()
            }
            "/api/queue" -> when (session.method) {
                Method.GET -> queueJson()
                Method.POST -> {
                    replaceQueue(body)
                    queueJson()
                }
                else -> errorJson()
            }
            "/api/settings" -> when (session.method) {
                Method.POST -> {
                    saveSettings(body)
                    settingsJson()
                }
                else -> settingsJson()
            }
            "/api/wake" -> when (session.method) {
                Method.POST -> {
                    sleepGuide.wake()
                    status()
                }
                else -> errorJson()
            }
            "/api/telemetry" -> telemetry()
            "/api/launch" -> when (session.method) {
                Method.POST -> {
                    sleepGuide.skyNow()
                    telemetry()
                }
                else -> errorJson()
            }
            "/api/course" -> when (session.method) {
                Method.POST -> {
                    val s = JSONObject(body)
                    val name = if (s.isNull("constellation") || s.optString("constellation").isBlank())
                        null else s.getString("constellation")
                    sleepGuide.setCourse(name)
                    telemetry()
                }
                else -> errorJson()
            }
            "/api/cons" -> when (session.method) {
                Method.POST -> {
                    val s = JSONObject(body)
                    if (s.has("lines")) sleepGuide.setConsLines(s.getBoolean("lines"))
                    if (s.has("art")) sleepGuide.setConsArt(s.getBoolean("art"))
                    sleepGuide.consState()
                }
                else -> sleepGuide.consState()
            }
            "/api/look" -> when (session.method) {
                Method.POST -> {
                    val s = JSONObject(body)
                    if (s.has("clear")) sleepGuide.clearLook()
                    else if (s.has("yaw") || s.has("pitch")) {
                        sleepGuide.setLookOffset(s.optDouble("yaw", 0.0), s.optDouble("pitch", 0.0))
                    } else {
                        val t = s.optString("target")
                        if (t.isNotBlank() && !sleepGuide.lookAtStar(t) && !sleepGuide.lookAtCons(t)) {
                            JSONObject().put("error", "unknown target")
                        } else {
                            JSONObject().put("ok", true)
                        }
                    }
                }
                else -> sleepGuide.skyObjects()
            }
            "/api/astro" -> astro()
            "/api/status" -> status()
            "/api/sleep/start" -> when (session.method) {
                Method.POST -> {
                    sleepGuide.start()
                    status()
                }
                else -> errorJson()
            }
            "/api/sky" -> when (session.method) {
                Method.POST -> {
                    sleepGuide.skyNow()
                    status()
                }
                else -> errorJson()
            }
            "/api/skyview" -> when (session.method) {
                Method.GET -> sleepGuide.debugSkyJson()
                Method.POST -> {
                    val s = JSONObject(body)
                    sleepGuide.debugSky(
                        if (s.isNull("name")) null else s.getString("name"),
                        s.optInt("stage", 0)
                    )
                    sleepGuide.debugSkyJson()
                }
                else -> errorJson()
            }
            "/api/align" -> when (session.method) {
                Method.GET -> alignJson()
                Method.POST -> {
                    val s = JSONObject(body)
                    val windows = ArrayList<institute.castalia.atlas.player.sky.StarField3D.SkyWindow>()
                    val arr = s.optJSONArray("windows")
                    if (arr != null) {
                        for (i in 0 until arr.length()) {
                            val w = arr.getJSONObject(i)
                            val q = w.getJSONArray("quad")
                            val quad = FloatArray(8)
                            for (j in 0 until 8) quad[j] = q.getDouble(j).toFloat()
                            windows.add(
                                institute.castalia.atlas.player.sky.StarField3D.SkyWindow(
                                    quad, w.optString("dir", "F")
                                )
                            )
                        }
                    }
                    sleepGuide.setAlign(s.optString("mode", "sky"), windows)
                    alignJson()
                }
                else -> errorJson()
            }
            "/api/align/pattern" -> when (session.method) {
                Method.POST -> {
                    val s = JSONObject(body)
                    sleepGuide.setAlignPattern(s.optBoolean("on", true))
                    status()
                }
                else -> errorJson()
            }
            "/api/debug/dest" -> when (session.method) {
                Method.POST -> {
                    val s = JSONObject(body)
                    sleepGuide.setDebugAtDest(s.optBoolean("on", true))
                    status()
                }
                else -> errorJson()
            }
            "/api/debug/timescale" -> when (session.method) {
                Method.POST -> {
                    val s = JSONObject(body)
                    sleepGuide.setTimeScale(s.optDouble("x", 1.0).toFloat())
                    status()
                }
                else -> errorJson()
            }
            "/api/debug/mic" -> when (session.method) {
                Method.POST -> institute.castalia.atlas.player.audio.MicTest.scan(ctx)
                else -> errorJson()
            }
            "/api/voice" -> when (session.method) {
                Method.POST -> {
                    val s = JSONObject(body)
                    voice.handle(s.optString("text", ""))
                }
                else -> errorJson()
            }
            "/api/debug/gpio" -> when (session.method) {
                Method.POST -> {
                    val s = JSONObject(body)
                    val path = s.getString("path")
                    val ret = GpioBinder.write(path, s.optString("value", ""))
                    JSONObject().put("path", path).put("ret", ret ?: -999)
                }
                else -> {
                    val path = session.parameters["path"]?.firstOrNull() ?: ""
                    JSONObject().put("path", path).put("ret", GpioBinder.read(path) ?: -999)
                }
            }
            "/api/debug/gpio-probe" -> when (session.method) {
                Method.POST -> {
                    val s = JSONObject(body)
                    val path = s.getString("path")
                    val value = s.optString("value", "")
                    val token = s.optString("token", "com.softwinner.IGpioService")
                    val results = JSONArray()
                    val file = java.io.File(path)
                    for (code in 0..3) for (layout in 0..7) {
                        file.readText()
                        val before = runCatching { file.readText() }.getOrDefault("")
                        val r = GpioBinder.probe(token, path, value, code, layout)
                        val after = runCatching { file.readText() }.getOrDefault("")
                        results.put(
                            JSONObject()
                                .put("code", code)
                                .put("layout", layout)
                                .put("ret", r?.first ?: -999)
                                .put("reply", r?.second ?: "")
                                .put("changed", before != after)
                        )
                    }
                    JSONObject().put("results", results)
                }
                else -> errorJson()
            }
            else -> errorJson()
        }
        return newFixedLengthResponse(Response.Status.OK, "application/json", json.toString())
    }

    private fun lessons(band: Int?): JSONArray {
        val list = if (band == null || band < 0) db.lessons().all() else db.lessons().byBand(band)
        return JSONArray().apply {
            list.forEach {
                put(
                    JSONObject()
                        .put("id", it.id)
                        .put("title", it.title)
                        .put("band", it.band)
                        .put("subject", it.subject)
                        .put("durationSec", it.durationSec)
                )
            }
        }
    }

    private fun importLessons(body: String): JSONObject {
        val arr = JSONObject(body).getJSONArray("lessons")
        val rows = (0 until arr.length()).map { i ->
            val l = arr.getJSONObject(i)
            Lesson(
                id = l.getLong("id"),
                title = l.getString("title"),
                band = l.getInt("band"),
                subject = l.getString("subject"),
                filePath = l.getString("filePath"),
                durationSec = l.optInt("durationSec", 30)
            )
        }
        db.runInTransaction { db.lessons().upsertAll(rows) }
        return JSONObject().put("imported", rows.size)
    }

    private fun queueJson(): JSONArray = JSONArray().apply {
        db.queue().all().forEach { put(it.lessonId) }
    }

    private fun replaceQueue(body: String) {
        val ids = JSONObject(body).getJSONArray("lessonIds")
        db.runInTransaction {
            db.queue().clear()
            db.queue().insertAll(
                (0 until ids.length()).map {
                    QueueItem(lessonId = ids.getLong(it), position = it)
                }
            )
        }
    }

    private fun saveSettings(body: String) {
        val s = JSONObject(body)
        s.optInt("bedtimeMinutes", -1).takeIf { it >= 0 }?.let { Settings.setBedtimeMinutes(ctx, it) }
        s.optInt("sessionCap", -1).takeIf { it > 0 }?.let { Settings.setSessionCapMinutes(ctx, it) }
        s.optInt("musicMinutes", -1).takeIf { it > 0 }?.let { Settings.setMusicMinutes(ctx, it) }
        s.optInt("fadeMinutes", -1).takeIf { it > 0 }?.let { Settings.setFadeMinutes(ctx, it) }
        s.optDouble("nightBrightness", -1.0).takeIf { it >= 0 }
            ?.let { Settings.setNightBrightness(ctx, it.toFloat()) }
        s.optDouble("sootheBrightness", -1.0).takeIf { it >= 0 }
            ?.let { Settings.setSootheBrightness(ctx, it.toFloat()) }
        s.optDouble("arousalThreshold", -1.0).takeIf { it >= 0 }
            ?.let { Settings.setArousalThreshold(ctx, it.toFloat()) }
        s.optDouble("skyLat", 999.0).takeIf { it != 999.0 }
            ?.let { Settings.setSkyLat(ctx, it.toFloat()) }
        s.optDouble("skyLon", 999.0).takeIf { it != 999.0 }
            ?.let { Settings.setSkyLon(ctx, it.toFloat()) }
        s.optDouble("skyBottomAz", -1.0).takeIf { it >= 0 }
            ?.let { Settings.setSkyBottomAz(ctx, it.toFloat()) }
        s.optDouble("skyMagLimit", -1.0).takeIf { it >= 0 }
            ?.let { Settings.setSkyMagLimit(ctx, it.toFloat()) }
        s.optInt("speakerVolume", -1).takeIf { it >= 0 }
            ?.let { Settings.setSpeakerVolume(ctx, it) }
        if (s.has("skyMirror")) Settings.setSkyMirror(ctx, s.getBoolean("skyMirror"))
        s.optInt("activeBand", -1).takeIf { it >= 0 }?.let { Settings.setActiveBand(ctx, it) }
        s.optInt("amberAlpha", -1).takeIf { it >= 0 }?.let { Settings.setAmberAlpha(ctx, it) }
        if (s.has("kiosk")) Settings.setKiosk(ctx, s.getBoolean("kiosk"))
        if (s.has("monitorEnabled")) Settings.setMonitorEnabled(ctx, s.getBoolean("monitorEnabled"))
        if (s.has("skyDuringMusic")) Settings.setSkyDuringMusic(ctx, s.getBoolean("skyDuringMusic"))
        if (s.has("skyMode")) Settings.setSkyMode(ctx, s.getString("skyMode"))
        if (s.has("nocturneEnabled")) Settings.setNocturneEnabled(ctx, s.getBoolean("nocturneEnabled"))
        if (s.has("showLabels")) Settings.setShowLabels(ctx, s.getBoolean("showLabels"))
        s.optInt("lessonWindowMinutes", -1).takeIf { it >= 0 }?.let { Settings.setLessonWindowMinutes(ctx, it) }
        sleepGuide.applyLiveSettings()
    }

    private fun settingsJson(): JSONObject = JSONObject()
        .put("bedtimeMinutes", Settings.bedtimeMinutes(ctx))
        .put("sessionCap", Settings.sessionCapMinutes(ctx))
        .put("musicMinutes", Settings.musicMinutes(ctx))
        .put("fadeMinutes", Settings.fadeMinutes(ctx))
        .put("nightBrightness", Settings.nightBrightness(ctx).toDouble())
        .put("sootheBrightness", Settings.sootheBrightness(ctx).toDouble())
        .put("arousalThreshold", Settings.arousalThreshold(ctx).toDouble())
        .put("skyLat", Settings.skyLat(ctx).toDouble())
        .put("skyLon", Settings.skyLon(ctx).toDouble())
        .put("skyBottomAz", Settings.skyBottomAz(ctx).toDouble())
        .put("skyMagLimit", Settings.skyMagLimit(ctx).toDouble())
        .put("skyMirror", Settings.skyMirror(ctx))
        .put("speakerVolume", Settings.speakerVolume(ctx))
        .put("amberAlpha", Settings.amberAlpha(ctx))
        .put("kiosk", Settings.kiosk(ctx))
        .put("monitorEnabled", Settings.monitorEnabled(ctx))
        .put("skyDuringMusic", Settings.skyDuringMusic(ctx))
        .put("skyMode", Settings.skyMode(ctx))
        .put("nocturneEnabled", Settings.nocturneEnabled(ctx))
        .put("showLabels", Settings.showLabels(ctx))
        .put("lessonWindowMinutes", Settings.lessonWindowMinutes(ctx))
        .put("constellationLines", Settings.constellationLines(ctx))
        .put("constellationArt", Settings.constellationArt(ctx))

    private fun status(): JSONObject {
        val now = Calendar.getInstance()
        return JSONObject()
            .put("phase", sleepGuide.phase.name)
            .put("nowMinutes", now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE))
            .put("micLevel", monitor.lastLevel)
            .put("micWatch", monitor.watchFor.name)
            .put("freeBytes", ctx.getExternalFilesDir(null)?.usableSpace ?: 0L)
            .put("appVersion", "0.1.0")
            .put("settings", settingsJson())
    }

    private fun astro(): JSONObject {
        val s = Astro.snapshot(Calendar.getInstance())
        return JSONObject()
            .put("moon", JSONObject()
                .put("sign", s.moon.sign)
                .put("phase", s.moonPhase)
                .put("illum", s.moonIllum))
            .put("sun", JSONObject().put("sign", s.sun.sign))
            .put("planets", JSONArray().apply {
                s.planets.forEach { put(JSONObject().put("name", it.name).put("sign", it.sign)) }
            })
            .put("aspects", JSONArray().apply {
                s.aspects.forEach {
                    put(JSONObject().put("a", it.a).put("b", it.b).put("type", it.type).put("orb", it.orbDeg))
                }
            })
    }

    private fun errorJson(): JSONObject = JSONObject().put("error", "method not allowed")

    private fun telemetry(): JSONObject {
        val tel = sleepGuide.telemetryJson()
        val st = status()
        tel.keys().forEach { k -> st.put(k, tel.get(k)) }
        return st
    }

    private fun alignJson(): JSONObject = sleepGuide.alignState()

    private fun static(uri: String): Response {
        val path = when {
            uri == "/projector/" -> "projector/index.html"
            uri == "/align" || uri == "/align/" -> "pwa/align.html"
            else -> uri.trimStart('/').ifEmpty { "index.html" }
        }
        val mime = when (path.substringAfterLast('.')) {
            "html" -> "text/html"
            "js" -> "application/javascript"
            "css" -> "text/css"
            "svg" -> "image/svg+xml"
            "png" -> "image/png"
            "webmanifest", "json" -> "application/manifest+json"
            else -> "application/octet-stream"
        }
        val stream: InputStream = ctx.assets.open(path)
        return newChunkedResponse(Response.Status.OK, mime, stream)
    }
}
