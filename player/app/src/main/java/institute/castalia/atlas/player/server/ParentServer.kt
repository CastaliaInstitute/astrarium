package institute.castalia.atlas.player.server

import android.content.Context
import android.content.Intent
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.hardware.usb.UsbManager
import android.view.InputDevice
import android.os.Environment
import android.os.storage.StorageManager
import fi.iki.elonen.NanoHTTPD
import institute.castalia.atlas.player.Settings
import institute.castalia.atlas.player.ProjectorScene
import institute.castalia.atlas.player.MainActivity
import institute.castalia.atlas.player.astro.Astro
import institute.castalia.atlas.player.audio.AudioMonitor
import institute.castalia.atlas.player.data.AppDatabase
import institute.castalia.atlas.player.data.Lesson
import institute.castalia.atlas.player.data.QueueItem
import institute.castalia.atlas.player.sleep.SleepGuide
import institute.castalia.atlas.player.sky.JoystickState
import institute.castalia.atlas.player.sky.TerrainMission
import institute.castalia.atlas.player.sky.SolarTrajectoryPlanner
import institute.castalia.atlas.player.sky.Satellites
import institute.castalia.atlas.player.sky.NaturalSatelliteEphemeris
import institute.castalia.atlas.player.sky.JplLunarEphemeris
import institute.castalia.atlas.player.sky.JplPlanetEphemeris
import institute.castalia.atlas.player.sky.JplSmallBodyEphemeris
import institute.castalia.atlas.player.sky.UfoSightings
import institute.castalia.atlas.player.sky.SkyMath
import institute.castalia.atlas.player.sky.SkyTime
import org.json.JSONArray
import org.json.JSONObject
import java.io.InputStream
import java.net.URI
import java.io.ByteArrayOutputStream
import java.io.BufferedInputStream
import java.io.BufferedOutputStream
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.FilterInputStream
import java.io.IOException
import java.net.HttpURLConnection
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.SocketTimeoutException
import java.net.URL
import java.util.zip.GZIPOutputStream
import java.util.zip.ZipInputStream
import java.util.Calendar
import java.util.LinkedHashMap
import java.util.Base64
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicReference

class ParentServer(
    private val ctx: Context,
    private val db: AppDatabase,
    @Volatile private var sleepGuide: SleepGuide,
    @Volatile private var monitor: AudioMonitor,
    private val port: Int = PORT,
    @Volatile private var speak: (String) -> Unit = {}
) : NanoHTTPD(port) {
    private val tourSpeechCompletion = java.util.concurrent.ConcurrentHashMap<String, Boolean>()

    private val mainHandler = android.os.Handler(android.os.Looper.getMainLooper())
    @Volatile private var lastConstellationSceneApplied = ""
    @Volatile private var lastConstellationTargetApplied = ""
    @Volatile private var lastConstellationAlignmentApplied = ""
    @Volatile private var constellationHeartbeatStarted = false

    private fun setSkyCameraPoseOnMain(azimuthDegrees: Double, altitudeDegrees: Double): JSONObject {
        if (android.os.Looper.myLooper() == android.os.Looper.getMainLooper()) {
            sleepGuide.setSkyCameraPose(azimuthDegrees, altitudeDegrees)
            return sleepGuide.cameraStateJson()
        }
        val completed = CountDownLatch(1)
        val result = AtomicReference<JSONObject?>()
        val failure = AtomicReference<Exception?>()
        mainHandler.post {
            try {
                sleepGuide.setSkyCameraPose(azimuthDegrees, altitudeDegrees)
                result.set(sleepGuide.cameraStateJson())
            } catch (error: Exception) {
                failure.set(error)
            } finally {
                completed.countDown()
            }
        }
        if (!completed.await(3, TimeUnit.SECONDS)) throw SocketTimeoutException("timed out applying projector camera pose")
        failure.get()?.let { throw IOException("could not apply projector camera pose", it) }
        return result.get() ?: throw IOException("projector camera pose returned no state")
    }

    private fun epochStateJson(requestedEpochMs: Long? = null): JSONObject {
        val epochMs = requestedEpochMs?.takeIf { candidate ->
            val candidateCalendar = java.util.GregorianCalendar(java.util.TimeZone.getTimeZone("UTC"), java.util.Locale.US).apply {
                gregorianChange = java.util.Date(Long.MIN_VALUE)
                timeInMillis = candidate
            }
            val candidateYear = if (candidateCalendar.get(Calendar.ERA) == java.util.GregorianCalendar.BC)
                1 - candidateCalendar.get(Calendar.YEAR) else candidateCalendar.get(Calendar.YEAR)
            candidateYear in SkyTime.MIN_YEAR..SkyTime.MAX_YEAR
        } ?: sleepGuide.skyTimeMillis()
        val calendar = java.util.GregorianCalendar(java.util.TimeZone.getTimeZone("UTC"), java.util.Locale.US).apply {
            gregorianChange = java.util.Date(Long.MIN_VALUE)
            timeInMillis = epochMs
        }
        val year = if (calendar.get(Calendar.ERA) == java.util.GregorianCalendar.BC) 1 - calendar.get(Calendar.YEAR)
            else calendar.get(Calendar.YEAR)
        val frameEpochMs = Math.floorDiv(epochMs, 86_400_000L) * 86_400_000L
        val precessionYear = SkyTime.decimalYearAt(frameEpochMs)
        val deltaTUncertaintySeconds = SkyMath.deltaTUncertaintySeconds(calendar)
        val rotationUncertaintyDeg = deltaTUncertaintySeconds?.times(360.98564736629 / 86_400.0)
        fun matrixJson(matrix: Array<DoubleArray>) = JSONArray().apply {
            matrix.forEach { row -> put(JSONArray().apply { row.forEach { put(it) } }) }
        }
        return JSONObject()
            .put("year", year)
            .put("epochMs", epochMs)
            .put("playbackRate", SkyTime.rate())
            .put("precessionYear", precessionYear)
            .put("deltaTSeconds", SkyMath.deltaTSeconds(calendar))
            .put("deltaTModel", "NASA GSFC Espenak-Meeus polynomial estimate; historical values are uncertain")
            .put("deltaTUncertaintySeconds", deltaTUncertaintySeconds ?: JSONObject.NULL)
            .put("deltaTRotationUncertaintyDeg", rotationUncertaintyDeg ?: JSONObject.NULL)
            .put("deltaTUncertaintyModel", "NASA GSFC approximate one-sigma estimates; linearly interpolated between tabulated values; null where no general estimate is published")
            .put("greenwichSiderealDeg", SkyMath.lstDeg(calendar, 0.0))
            .put("precession2000", matrixJson(SkyMath.precessionMatrix(2000.0, precessionYear)))
            .put("precession2016", matrixJson(SkyMath.precessionMatrix(2016.0, precessionYear)))
    }

    @Volatile private var voice = institute.castalia.atlas.player.voice.VoiceControl(ctx.applicationContext, sleepGuide)

    /** The HTTP servers are process singletons, while Android may recreate
     * MainActivity and its SleepGuide/StarField3D view. Keep their live
     * projector state pointed at the currently resumed Activity. */
    private fun updateRuntime(sleepGuide: SleepGuide, monitor: AudioMonitor, speak: (String) -> Unit) {
        this.sleepGuide = sleepGuide
        this.monitor = monitor
        this.speak = speak
        this.voice = institute.castalia.atlas.player.voice.VoiceControl(ctx.applicationContext, sleepGuide)
    }

    private data class CrewCommand(val payload: String, val receivedAt: Long)

    private data class CameraCommand(val camera: String, val receivedAt: Long)

    private data class FlightFrame(val payload: String, val receivedAt: Long)

    private data class CrewCommand(val payload: String, val receivedAt: Long)

    private data class CameraCommand(val camera: String, val receivedAt: Long)

    private data class FlightFrame(val payload: String, val receivedAt: Long)

    companion object {
        private const val CREW_RELAY = "/api/nautilus-crew"
        private val crewCommands = java.util.concurrent.ConcurrentHashMap<String, CrewCommand>()
        private const val CAMERA_RELAY = "/api/nautilus-camera"
        private val cameraCommands = java.util.concurrent.ConcurrentHashMap<String, CameraCommand>()
        private val screenRoles = setOf("front", "port", "starboard")
        private val cameraViews = setOf("front", "port", "starboard", "cockpit", "rearLeft", "rearRight", "follow")
        private const val FLIGHT_RELAY = "/api/nautilus-flight"
        private const val MAX_FLIGHT_FRAME = 4096

        // The projector listens on two ports. Both serve the same live flight.
        @Volatile
        private var flightFrame: FlightFrame? = null

        private const val PORT = 8080
        private const val TLS_PORT = 8443
        private const val MAX_SATELLITE_ARCHIVE_BYTES = 100L * 1024L * 1024L
        private const val MAX_SATELLITE_ARCHIVE_EXPANDED_BYTES = 200L * 1024L * 1024L
        private const val MAX_SATELLITE_ARCHIVE_ENTRY_BYTES = 20L * 1024L * 1024L
        private const val MAX_SATELLITE_ARCHIVE_ENTRIES = 2_000
        private const val MAX_TERRAIN_PACK_BYTES = 2_400_000_000L
        private const val MAX_TERRAIN_TILE_BYTES = 300 * 1024L
        private const val MAX_TERRAIN_MANIFEST_BYTES = 1024 * 1024L
        private const val MAX_TERRAIN_PACK_ENTRIES = 100_000
        private const val STREAM_CACHE_MAX_BYTES = 512L * 1024L * 1024L
        private val TERRAIN_LAYER_ID = Regex("[a-zA-Z0-9_-][a-zA-Z0-9._-]{0,63}")
        private val TERRAIN_TILE_PATH = Regex("([a-zA-Z0-9_-][a-zA-Z0-9._-]{0,63})/(\\d{1,2})/(\\d{1,3})/(\\d{1,3})\\.(?:i16|f32)\\.gz")
        private val crewLock = Any()
        private val crewMembers = LinkedHashMap<String, JSONObject>()
        private val constellationLock = Any()
        private var constellationState = JSONObject().put("revision", 0).put("updatedAt", System.currentTimeMillis())
        private val constellationPeers = java.util.concurrent.ConcurrentHashMap<String, JSONObject>()
        @Volatile private var constellationDiscoveryStarted = false
        @Volatile private var constellationBeaconStarted = false
        @Volatile private var constellationLocalId = ""
        @Volatile private var constellationLocalHost = ""
        @Volatile private var latestScreenJpeg: ByteArray? = null
        @Volatile private var externalScreenCaptureIsActive = false
        @Volatile private var fastScreenCaptureUntilMs = 0L

        fun publishScreenFrame(frame: ByteArray) {
            latestScreenJpeg = frame
        }

        fun setExternalScreenCaptureActive(active: Boolean) {
            externalScreenCaptureIsActive = active
        }

        fun externalScreenCaptureActive(): Boolean = externalScreenCaptureIsActive

        fun requestFastScreenCapture() {
            fastScreenCaptureUntilMs = System.currentTimeMillis() + 2_000L
        }

        fun fastScreenCaptureRequested(): Boolean = System.currentTimeMillis() < fastScreenCaptureUntilMs

        @Volatile
        private var server: ParentServer? = null
        @Volatile
        private var secureServer: ParentServer? = null
        @Volatile
        private var tlsRootCertificatePem: ByteArray? = null
        @Volatile
        var onAlignPageOpened: (() -> Unit)? = null
            private set
        @Volatile
        private var onAlignmentSaved: (() -> Unit)? = null
        @Volatile
        private var onMissionTargetCommand: ((JSONObject?) -> Unit)? = null

        fun setMissionTargetListener(listener: ((JSONObject?) -> Unit)?) {
            onMissionTargetCommand = listener
        }

        fun setAlignPageOpenedListener(listener: (() -> Unit)?) {
            onAlignPageOpened = listener
        }

        fun setAlignmentSavedListener(listener: (() -> Unit)?) {
            onAlignmentSaved = listener
        }
        @Volatile
        var localTlsHostName: String = "astrarium-device.local"
            private set

        @Volatile
        var webPort: Int = 8080
            private set

        @Volatile
        var secureWebPort: Int = TLS_PORT
            private set

        fun start(ctx: Context, db: AppDatabase, sleepGuide: SleepGuide, monitor: AudioMonitor, speak: (String) -> Unit = {}) {
            if (server == null) synchronized(this) {
                if (server == null) {
                    Satellites.shared().load(ctx.applicationContext)
                    NaturalSatelliteEphemeris.initialize(ctx.applicationContext.cacheDir)
                    JplLunarEphemeris.initialize(ctx.applicationContext.cacheDir)
                    JplPlanetEphemeris.initialize(ctx.applicationContext.cacheDir)
                    JplSmallBodyEphemeris.initialize(ctx.applicationContext.cacheDir)
                    server = ParentServer(ctx.applicationContext, db, sleepGuide, monitor, speak = speak)
                    server?.start(5_000, false)
                    webPort = 8080
                    server?.startConstellationDiscovery(ctx.applicationContext)
                    runCatching {
                        val deviceId = android.provider.Settings.Secure.getString(ctx.contentResolver, android.provider.Settings.Secure.ANDROID_ID)?.takeLast(8) ?: "device"
                        val identity = LocalTlsIdentity.loadOrCreate(ctx.applicationContext, deviceId, constellationLocalHost)
                        localTlsHostName = identity.hostName
                        tlsRootCertificatePem = identity.rootCertificatePem
                        val tls = ParentServer(ctx.applicationContext, db, sleepGuide, monitor, TLS_PORT, speak)
                        // Let Android's TLS provider enable its supported protocols (TLS 1.2+).
                        tls.makeSecure(identity.serverSocketFactory, null)
                        tls.start(5_000, false)
                        secureServer = tls
                        secureWebPort = TLS_PORT
                        android.util.Log.i("AstrariumTLS", "offline alignment PWA at https://${identity.hostName}:$TLS_PORT/align")
                    }.onFailure { android.util.Log.e("AstrariumTLS", "local HTTPS setup unavailable", it) }
                }
            }
            server?.updateRuntime(sleepGuide, monitor, speak)
            secureServer?.updateRuntime(sleepGuide, monitor, speak)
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
        if (session.method == Method.GET && (session.uri == "/align" || session.uri == "/align/")) {
            runCatching { onAlignPageOpened?.invoke() }
        }
        return try {
            val r = when {
                session.uri == "/astrarium-ca.crt" && session.method == Method.GET -> {
                    val pem = tlsRootCertificatePem
                        ?: return cors(newFixedLengthResponse(Response.Status.SERVICE_UNAVAILABLE, MIME_PLAINTEXT, "local certificate is not ready"))
                    newFixedLengthResponse(Response.Status.OK, "application/x-x509-ca-cert", pem.inputStream(), pem.size.toLong()).apply {
                        addHeader("Content-Disposition", "attachment; filename=astrarium-local-ca.crt")
                        addHeader("Cache-Control", "no-store")
                    }
                }
                session.uri == "/api/screen.jpg" && session.method == Method.GET -> {
                    requestFastScreenCapture()
                    val frame = latestScreenJpeg
                    if (frame == null) newFixedLengthResponse(Response.Status.SERVICE_UNAVAILABLE, MIME_PLAINTEXT, "Projector frame is not ready")
                    else newFixedLengthResponse(Response.Status.OK, "image/jpeg", frame.inputStream(), frame.size.toLong()).apply {
                        addHeader("Cache-Control", "no-store, max-age=0")
                    }
                }
                session.uri == "/api/terrain/import" && session.method == Method.POST -> importTerrainPack(session)
                session.uri == "/api/satellites/import/archive" && session.method == Method.POST -> importSatelliteArchive(session)
                session.uri.startsWith("/api/") -> api(session)
                else -> static(session.uri)
            }
            if (session.method == Method.POST && session.uri == "/api/align" && r.status == Response.Status.OK) {
                runCatching { onAlignmentSaved?.invoke() }
            }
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
        r.addHeader("Access-Control-Allow-Private-Network", "true")
        return r
    }

    private fun importTerrainPack(session: IHTTPSession): Response {
        val contentLength = session.headers["content-length"]?.toLongOrNull()
            ?: return newFixedLengthResponse(Response.Status.LENGTH_REQUIRED, MIME_PLAINTEXT, "content-length required")
        if (contentLength <= 0 || contentLength > MAX_TERRAIN_PACK_BYTES) {
            return newFixedLengthResponse(Response.Status.PAYLOAD_TOO_LARGE, MIME_PLAINTEXT, "terrain pack exceeds size limit")
        }
        val storageRoot = ctx.getExternalFilesDir(null) ?: ctx.filesDir
        val terrainRoot = File(storageRoot, "terrain-data/mars")
        if (!terrainRoot.exists() && !terrainRoot.mkdirs()) {
            return newFixedLengthResponse(Response.Status.INTERNAL_ERROR, MIME_PLAINTEXT, "could not create terrain storage")
        }
        val staging = File(terrainRoot, ".mars-pack-import-${System.currentTimeMillis()}")
        if (!staging.mkdirs()) {
            return newFixedLengthResponse(Response.Status.INTERNAL_ERROR, MIME_PLAINTEXT, "could not create import staging area")
        }
        try {
            val stagingRoot = staging.canonicalFile
            val tileCounts = LinkedHashMap<String, Int>()
            var totalBytes = 0L
            var entryCount = 0
            val requestBody = object : FilterInputStream(session.inputStream) {
                override fun close() = Unit
            }
            ZipInputStream(BufferedInputStream(requestBody)).use { zip ->
                var entry = zip.nextEntry
                while (entry != null) {
                    entryCount++
                    if (entryCount > MAX_TERRAIN_PACK_ENTRIES) throw IOException("terrain pack has too many entries")
                    if (entry.isDirectory) {
                        entry = zip.nextEntry
                        continue
                    }
                    val name = entry.name
                    val tileMatch = TERRAIN_TILE_PATH.matchEntire(name)
                    if (name != "manifest.json" && tileMatch == null) throw IOException("invalid terrain pack path")
                    val destination = File(stagingRoot, name).canonicalFile
                    if (!destination.path.startsWith(stagingRoot.path + File.separator)) throw IOException("terrain pack path escapes staging")
                    destination.parentFile?.mkdirs()
                    var entryBytes = 0L
                    BufferedOutputStream(FileOutputStream(destination)).use { output ->
                        val buffer = ByteArray(64 * 1024)
                        while (true) {
                            val read = zip.read(buffer)
                            if (read < 0) break
                            entryBytes += read
                            totalBytes += read
                            if (totalBytes > MAX_TERRAIN_PACK_BYTES || entryBytes > MAX_TERRAIN_TILE_BYTES) {
                                throw IOException("terrain pack expands beyond size limit")
                            }
                            output.write(buffer, 0, read)
                        }
                    }
                    if (tileMatch != null) {
                        val layerId = tileMatch.groupValues[1]
                        val z = tileMatch.groupValues[2].toInt()
                        val x = tileMatch.groupValues[3].toInt()
                        val y = tileMatch.groupValues[4].toInt()
                        if (z !in 0..16 || x !in 0 until (1 shl (z + 1)) || y !in 0 until (1 shl z)) {
                            throw IOException("terrain tile coordinates out of range")
                        }
                        tileCounts[layerId] = (tileCounts[layerId] ?: 0) + 1
                    } else if (entryBytes > MAX_TERRAIN_MANIFEST_BYTES) {
                        throw IOException("terrain manifest exceeds size limit")
                    }
                    zip.closeEntry()
                    entry = zip.nextEntry
                }
            }
            val manifestFile = File(stagingRoot, "manifest.json")
            if (!manifestFile.isFile) throw IOException("terrain pack is missing manifest.json")
            val manifest = JSONObject(manifestFile.readText())
            if (manifest.optString("body") != "Mars" || manifest.optString("tileMatrix") != "geographic-lonlat") {
                throw IOException("terrain pack must contain a geographic Mars manifest")
            }
            val layers = manifest.optJSONArray("layers") ?: throw IOException("terrain manifest is missing layers")
            val importedLayers = LinkedHashMap<String, Int>()
            for (index in 0 until layers.length()) {
                val layer = layers.getJSONObject(index)
                val id = layer.optString("id")
                if (!TERRAIN_LAYER_ID.matches(id)) throw IOException("invalid terrain layer id")
                if (tileCounts.containsKey(id)) importedLayers[id] = layer.optInt("tileCount", -1)
            }
            if (tileCounts.isEmpty() || importedLayers.keys != tileCounts.keys) throw IOException("manifest and terrain tiles do not match")
            for ((id, count) in tileCounts) {
                if (importedLayers[id] != count) throw IOException("tile count mismatch for $id")
            }
            for (id in tileCounts.keys) {
                val stagedLayer = File(stagingRoot, id)
                if (!stagedLayer.isDirectory) throw IOException("terrain layer $id has no tiles")
                val existing = File(terrainRoot, id)
                if (existing.exists() && !existing.deleteRecursively()) throw IOException("could not replace existing terrain layer $id")
                if (!stagedLayer.renameTo(existing)) throw IOException("could not install terrain layer $id")
            }
            val manifestTemp = File(terrainRoot, "manifest.json.new")
            manifestFile.copyTo(manifestTemp, overwrite = true)
            val installedManifest = File(terrainRoot, "manifest.json")
            if (installedManifest.exists() && !installedManifest.delete()) throw IOException("could not replace terrain manifest")
            if (!manifestTemp.renameTo(installedManifest)) throw IOException("could not install terrain manifest")
            return newFixedLengthResponse(
                Response.Status.OK,
                "application/json",
                JSONObject().put("body", "Mars").put("layers", JSONObject(tileCounts as Map<*, *>)).put("bytes", totalBytes).toString()
            )
        } catch (e: Exception) {
            return newFixedLengthResponse(Response.Status.BAD_REQUEST, MIME_PLAINTEXT, e.message ?: "invalid terrain pack")
        } finally {
            staging.deleteRecursively()
        }
    }

    /** Imports supported satellite-element files from a ZIP without extracting archive paths. */
    private fun importSatelliteArchive(session: IHTTPSession): Response {
        val contentLength = session.headers["content-length"]?.toLongOrNull()
            ?: return newFixedLengthResponse(Response.Status.LENGTH_REQUIRED, MIME_PLAINTEXT, "content-length required")
        if (contentLength !in 1..MAX_SATELLITE_ARCHIVE_BYTES) {
            return newFixedLengthResponse(Response.Status.PAYLOAD_TOO_LARGE, MIME_PLAINTEXT, "satellite archive must be at most 100 MB")
        }
        val staging = runCatching {
            File.createTempFile("satellite-import-", ".stage", ctx.cacheDir).apply {
                if (!delete() || !mkdir()) throw IOException("could not create satellite archive staging directory")
            }
        }.getOrElse { e ->
            return newFixedLengthResponse(Response.Status.INTERNAL_ERROR, MIME_PLAINTEXT,
                e.message ?: "could not stage satellite archive")
        }
        return try {
            var expandedBytes = 0L
            var entries = 0
            var importedFiles = 0
            var importedRecords = 0
            val failures = JSONArray()
            val stagedFiles = ArrayList<Pair<String, File>>()
            ZipInputStream(BufferedInputStream(session.inputStream)).use { zip ->
                var entry = zip.nextEntry
                while (entry != null) {
                    entries++
                    if (entries > MAX_SATELLITE_ARCHIVE_ENTRIES) throw IOException("satellite archive has too many entries")
                    val extension = entry.name.substringAfterLast('.', "").lowercase()
                    if (!entry.isDirectory && extension in setOf("tle", "txt", "json", "omm", "csv")) {
                        val stagedFile = File(staging, "entry-$entries.$extension")
                        var entryBytes = 0L
                        val buffer = ByteArray(32 * 1024)
                        FileOutputStream(stagedFile).use { output ->
                            while (true) {
                                val count = zip.read(buffer)
                                if (count < 0) break
                                if (count == 0) continue
                                entryBytes += count
                                expandedBytes += count
                                if (entryBytes > MAX_SATELLITE_ARCHIVE_ENTRY_BYTES ||
                                    expandedBytes > MAX_SATELLITE_ARCHIVE_EXPANDED_BYTES) {
                                    throw IOException("satellite archive expands beyond size limits")
                                }
                                output.write(buffer, 0, count)
                            }
                        }
                        stagedFiles.add(entry.name.takeLast(120) to stagedFile)
                    } else {
                        val buffer = ByteArray(8 * 1024)
                        while (true) {
                            val count = zip.read(buffer)
                            if (count < 0) break
                            if (count == 0) continue
                            expandedBytes += count
                            if (expandedBytes > MAX_SATELLITE_ARCHIVE_EXPANDED_BYTES) {
                                throw IOException("satellite archive expands beyond size limits")
                            }
                        }
                    }
                    zip.closeEntry()
                    entry = zip.nextEntry
                }
            }
            // No records are written until the entire ZIP stream has passed CRC and format checks.
            for ((label, file) in stagedFiles) {
                try {
                    val result = Satellites.shared().importHistoricalTle(file.readText(Charsets.UTF_8))
                    importedFiles++
                    importedRecords += result.optInt("importedRecords", 0)
                } catch (e: Exception) {
                    failures.put(JSONObject().put("file", label).put("error", e.message ?: "invalid satellite data"))
                }
            }
            if (importedFiles == 0) {
                return newFixedLengthResponse(Response.Status.BAD_REQUEST, "application/json",
                    JSONObject().put("status", "invalid_import").put("error", "No valid TLE/OMM/GP CSV files were found in the archive.").put("failures", failures).toString())
            }
            val summary = Satellites.shared().importedHistorySummary()
            val result = JSONObject().put("status", if (failures.length() == 0) "imported" else "partial_import")
                .put("filesImported", importedFiles).put("importedRecords", importedRecords)
                .put("objectCount", summary.optInt("objectCount", 0))
                .put("firstEpochMs", summary.opt("firstEpochMs")).put("lastEpochMs", summary.opt("lastEpochMs"))
                .put("expandedBytes", expandedBytes).put("failures", failures)
            newFixedLengthResponse(Response.Status.OK, "application/json", result.toString())
        } catch (e: Exception) {
            newFixedLengthResponse(Response.Status.BAD_REQUEST, "application/json",
                JSONObject().put("status", "invalid_import").put("error", e.message ?: "invalid ZIP archive").toString())
        } finally {
            staging.deleteRecursively()
        }
    }

    /** Cross-match a target against the wide-area DESI Legacy Survey DR10
     * imaging and row-matched photo-z catalogs. The public Data Lab TAP service
     * provides the cone query; no user account or local catalog download is
     * required. */
    private fun legacySurveyMissionEnrichment(ra: Double, dec: Double): JSONObject {
        val query = "SELECT TOP 20 t.ra,t.dec,t.mag_r,t.shape_r,t.shape_e1,t.shape_e2,t.sersic,t.type,p.z_phot_median,p.z_phot_std,p.z_phot_l68,p.z_phot_u68,p.z_phot_median_i,p.z_phot_std_i,p.z_phot_l68_i,p.z_phot_u68_i,p.z_spec,p.survey FROM ls_dr10.tractor AS t JOIN ls_dr10.photo_z AS p ON t.ls_id=p.ls_id WHERE t.brick_primary=1 AND 't'=q3c_radial_query(t.ra,t.dec,$ra,$dec,0.0002777778)"
        val endpoint = URL("https://datalab.noirlab.edu/tap/sync?REQUEST=doQuery&LANG=ADQL&FORMAT=csv&QUERY=${java.net.URLEncoder.encode(query, "UTF-8")}")
        val connection = (endpoint.openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 8_000
            readTimeout = 20_000
            setRequestProperty("Accept", "text/csv")
            setRequestProperty("User-Agent", "Astrarium/0.1 public-catalog-crossmatch")
        }
        try {
            val status = connection.responseCode
            val csv = (if (status in 200..299) connection.inputStream else connection.errorStream)
                ?.bufferedReader()?.use { it.readText() }.orEmpty()
            if (status !in 200..299) return JSONObject().put("ok", false).put("error", "NOIRLab Data Lab returned HTTP $status")
            val lines = csv.lineSequence().map(String::trim).filter(String::isNotEmpty).toList()
            if (lines.isEmpty() || lines.first().startsWith("<") || lines.first().startsWith("#")) {
                return JSONObject().put("ok", false).put("error", "NOIRLab Data Lab returned an invalid catalog response")
            }
            fun parseCsvLine(line: String): List<String> {
                val values = mutableListOf<String>()
                val field = StringBuilder()
                var quoted = false
                var index = 0
                while (index < line.length) {
                    val char = line[index]
                    if (char == '"') {
                        if (quoted && index + 1 < line.length && line[index + 1] == '"') { field.append('"'); index++ }
                        else quoted = !quoted
                    } else if (char == ',' && !quoted) {
                        values += field.toString(); field.setLength(0)
                    } else field.append(char)
                    index++
                }
                values += field.toString()
                return values
            }
            val columns = parseCsvLine(lines.first()).mapIndexed { index, name -> name.trim().lowercase() to index }.toMap()
            fun number(values: List<String>, name: String): Double? = columns[name]
                ?.let { values.getOrNull(it)?.trim()?.toDoubleOrNull() }?.takeIf(Double::isFinite)
            val nearest = lines.drop(1).mapNotNull { line ->
                val values = parseCsvLine(line)
                val candidateRa = number(values, "ra") ?: return@mapNotNull null
                val candidateDec = number(values, "dec") ?: return@mapNotNull null
                val dra = Math.toRadians(candidateRa - ra)
                val ddec = Math.toRadians(candidateDec - dec)
                val a = kotlin.math.sin(ddec / 2).let { it * it } +
                    kotlin.math.cos(Math.toRadians(dec)) * kotlin.math.cos(Math.toRadians(candidateDec)) *
                    kotlin.math.sin(dra / 2).let { it * it }
                val separationArcsec = 2 * kotlin.math.atan2(kotlin.math.sqrt(a.coerceIn(0.0, 1.0)), kotlin.math.sqrt((1 - a).coerceAtLeast(0.0))) * 206264.806247
                if (separationArcsec <= 1.0) values to separationArcsec else null
            }.minByOrNull { it.second }
            if (nearest == null) return JSONObject().put("ok", true).put("match", JSONObject.NULL)
            val values = nearest.first
            val matchRa = number(values, "ra")!!
            val matchDec = number(values, "dec")!!
            val zSpec = number(values, "z_spec")?.takeIf { it > 0 && it < 20 }
            val useI = number(values, "z_phot_median_i")?.let { it > 0 && it < 20 } == true
            val zPhoto = (if (useI) number(values, "z_phot_median_i") else null)
                ?: number(values, "z_phot_median")?.takeIf { it > 0 && it < 20 }
            val match = JSONObject()
                .put("catalog", "DESI Legacy Survey DR10")
                .put("ra", matchRa).put("dec", matchDec).put("separationArcsec", nearest.second)
            val redshift = zSpec ?: zPhoto
            if (redshift != null) {
                match.put("redshift", redshift)
                    .put("redshiftKind", if (zSpec != null) "spectroscopic" else "photometric")
                val lower = if (zSpec == null && useI) number(values, "z_phot_l68_i") else if (zSpec == null) number(values, "z_phot_l68") else null
                val upper = if (zSpec == null && useI) number(values, "z_phot_u68_i") else if (zSpec == null) number(values, "z_phot_u68") else null
                lower?.let { match.put("redshiftLower68", it) }
                upper?.let { match.put("redshiftUpper68", it) }
                val uncertainty = if (useI) number(values, "z_phot_std_i") else number(values, "z_phot_std")
                uncertainty?.let { match.put("redshiftStd", it) }
                if (zSpec == null) match.put("redshiftEstimator", if (useI) "DR10 photo-z median with i-band" else "DR10 photo-z median grz")
                columns["survey"]?.let { values.getOrNull(it)?.trim()?.takeIf(String::isNotEmpty) }?.let { match.put("redshiftSurvey", it) }
            }
            number(values, "mag_r")?.let { match.put("rMagnitude", it) }
            val modelType = columns["type"]?.let { values.getOrNull(it)?.trim()?.uppercase() }
                ?.takeIf(String::isNotEmpty)
            val hasExtendedModel = modelType != null && modelType != "PSF"
            if (hasExtendedModel) number(values, "shape_r")?.takeIf { it > 0 }?.let { match.put("effectiveRadiusArcsec", it) }
            val e1 = number(values, "shape_e1")
            val e2 = number(values, "shape_e2")
            if (e1 != null && e2 != null) {
                val ellipticity = kotlin.math.hypot(e1, e2).coerceIn(0.0, 0.95)
                match.put("axisRatio", (1 - ellipticity) / (1 + ellipticity))
                val phi = Math.toDegrees(0.5 * kotlin.math.atan2(e2, e1))
                match.put("positionAngleDeg", ((180 - phi) % 180 + 180) % 180)
            }
            val sersicIndex = when (modelType) {
                "DEV" -> 4.0
                "EXP", "REX" -> 1.0
                else -> number(values, "sersic")
            }
            sersicIndex?.takeIf { it in 0.3..8.0 }?.let { match.put("sersicIndex", it) }
            modelType?.let { match.put("modelType", it) }
            return JSONObject().put("ok", true).put("match", match)
        } finally {
            connection.disconnect()
        }
    }

    /** Find a nearby reliable SDSS DR18 galaxy spectrum. Keep the cone broad
     * at the service boundary, then require a <=2 arcsec positional match so
     * a neighboring foreground/background object cannot set the destination. */
    private fun sdssDr18MissionEnrichment(ra: Double, dec: Double): JSONObject {
        val query = "SELECT TOP 20 s.ra,s.dec,s.z,s.zErr,s.zWarning,s.class,s.sciencePrimary,p.r AS rMag,p.petroRad_r,n.distance AS distanceArcMin FROM SpecObjAll AS s JOIN dbo.fGetNearbySpecObjEq($ra,$dec,2.0) AS n ON s.specObjID=n.specObjID LEFT JOIN PhotoObjAll AS p ON p.objID=s.bestObjID WHERE s.sciencePrimary=1 AND s.class='GALAXY' AND s.zWarning=0 ORDER BY n.distance"
        val endpoint = URL("https://skyserver.sdss.org/dr18/SkyServerWS/SearchTools/SqlSearch?cmd=${java.net.URLEncoder.encode(query, "UTF-8")}&format=json")
        val connection = (endpoint.openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 6_000
            readTimeout = 12_000
            setRequestProperty("Accept", "application/json")
            setRequestProperty("User-Agent", "Astrarium/0.1 public-catalog-crossmatch")
        }
        try {
            val status = connection.responseCode
            val response = (if (status in 200..299) connection.inputStream else connection.errorStream)
                ?.bufferedReader()?.use { it.readText() }.orEmpty()
            if (status !in 200..299) return JSONObject().put("ok", false).put("error", "SDSS SkyServer returned HTTP $status")
            val tables = JSONArray(response)
            val rows = tables.optJSONObject(0)?.optJSONArray("Rows") ?: JSONArray()
            val nearest = (0 until rows.length()).mapNotNull { rows.optJSONObject(it) }
                .mapNotNull { row ->
                    val candidateRa = row.optDouble("ra", Double.NaN)
                    val candidateDec = row.optDouble("dec", Double.NaN)
                    if (!candidateRa.isFinite() || !candidateDec.isFinite()) return@mapNotNull null
                    val dra = Math.toRadians(candidateRa - ra)
                    val ddec = Math.toRadians(candidateDec - dec)
                    val a = kotlin.math.sin(ddec / 2).let { it * it } +
                        kotlin.math.cos(Math.toRadians(dec)) * kotlin.math.cos(Math.toRadians(candidateDec)) *
                        kotlin.math.sin(dra / 2).let { it * it }
                    val separation = 2 * kotlin.math.atan2(kotlin.math.sqrt(a.coerceIn(0.0, 1.0)), kotlin.math.sqrt((1 - a).coerceAtLeast(0.0))) * 206264.806247
                    if (separation <= 2.0) row to separation else null
                }.minByOrNull { it.second }
                ?: return JSONObject().put("ok", true).put("match", JSONObject.NULL).put("message", "No SDSS DR18 galaxy spectrum matched within 2 arcseconds.")
            val row = nearest.first
            val z = row.optDouble("z", Double.NaN)
            if (!z.isFinite() || z <= 0.0 || z > 20.0 || row.optInt("zWarning", 1) != 0 || row.optString("class") != "GALAXY") {
                return JSONObject().put("ok", true).put("match", JSONObject.NULL).put("message", "The nearest SDSS DR18 source did not have a reliable galaxy redshift.")
            }
            val match = JSONObject()
                .put("catalog", "SDSS DR18 spectroscopy")
                .put("ra", row.getDouble("ra"))
                .put("dec", row.getDouble("dec"))
                .put("separationArcsec", nearest.second)
                .put("redshift", z)
                .put("redshiftKind", "spectroscopic")
                .put("redshiftEstimator", "SDSS DR18 SpecObjAll · zWarning=0 · primary galaxy spectrum")
                .put("redshiftSurvey", "SDSS DR18")
            row.optDouble("rMag", Double.NaN).takeIf(Double::isFinite)?.let { match.put("rMagnitude", it) }
            row.optDouble("petroRad_r", Double.NaN).takeIf { it.isFinite() && it > 0.0 }?.let {
                match.put("shapeRadiusArcsec", it).put("angularSizeKind", "petrosian")
            }
            return JSONObject().put("ok", true).put("match", match)
        } finally {
            connection.disconnect()
        }
    }

    /** Find an exact, cataloged galaxy redshift in NASA/IPAC NED when the
     * subject metadata, Legacy Survey photo-z, and SDSS spectroscopy are
     * unavailable. The 3-arcsecond service cone is narrowed to a 2-arcsecond
     * match locally; unrelated nearby galaxies are never used as destinations.
     */
    private fun nedMissionEnrichment(ra: Double, dec: Double): JSONObject {
        val parameters = listOf(
            "LON=${java.net.URLEncoder.encode("${ra}d", "UTF-8")}",
            "LAT=${java.net.URLEncoder.encode("${dec}d", "UTF-8")}",
            "CSYS=Equatorial", "EQUINOX=J2000.0", "RADIUS=0.05", "MAXREC=100", "Z_CONSTRAINT=Available"
        ).joinToString("&")
        val connection = (URL("https://ned.ipac.caltech.edu/NED::API/ConeSearchByPosition?$parameters").openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 6_000
            readTimeout = 8_000
            setRequestProperty("Accept", "application/x-votable+xml")
            setRequestProperty("User-Agent", "Astrarium/0.1 public-catalog-crossmatch")
        }
        try {
            val status = connection.responseCode
            if (status !in 200..299) return JSONObject().put("ok", false).put("error", "NASA/IPAC NED returned HTTP $status")
            val parser = android.util.Xml.newPullParser()
            connection.inputStream.use { input ->
                parser.setInput(input, "UTF-8")
                val fields = mutableListOf<String>()
                val rows = mutableListOf<List<String>>()
                var row: MutableList<String>? = null
                var queryStatus = ""
                while (true) {
                    when (parser.next()) {
                        org.xmlpull.v1.XmlPullParser.START_TAG -> when (parser.name) {
                            "FIELD" -> if (row == null) fields += parser.getAttributeValue(null, "name").orEmpty()
                            "TR" -> row = mutableListOf()
                            "TD" -> row?.add(parser.nextText())
                            "PARAM" -> if (parser.getAttributeValue(null, "name").equals("QUERY_STATUS", true)) {
                                queryStatus = parser.getAttributeValue(null, "value").orEmpty()
                            }
                        }
                        org.xmlpull.v1.XmlPullParser.END_TAG -> if (parser.name == "TR") {
                            row?.takeIf { it.size == fields.size }?.let(rows::add)
                            row = null
                        }
                        org.xmlpull.v1.XmlPullParser.END_DOCUMENT -> break
                    }
                }
                if (queryStatus.equals("ERROR", true)) {
                    return JSONObject().put("ok", false).put("error", "NASA/IPAC NED could not complete the cone search")
                }
                val columns = fields.mapIndexed { index, name -> name.trim().lowercase() to index }.toMap()
                fun value(values: List<String>, column: String): String? = columns[column.lowercase()]
                    ?.let(values::getOrNull)?.trim()?.takeIf(String::isNotEmpty)
                val nearest = rows.mapNotNull { values ->
                    val candidateRa = value(values, "RA")?.toDoubleOrNull() ?: return@mapNotNull null
                    val candidateDec = value(values, "Dec")?.toDoubleOrNull() ?: return@mapNotNull null
                    val redshift = value(values, "Redshift (z)")?.toDoubleOrNull() ?: return@mapNotNull null
                    val physicalType = value(values, "Phys Type").orEmpty()
                    val redshiftFlag = value(values, "z flag").orEmpty()
                    val separationArcmin = value(values, "Separation")?.toDoubleOrNull() ?: return@mapNotNull null
                    val separationArcsec = separationArcmin * 60.0
                    if (!candidateRa.isFinite() || candidateRa !in 0.0..<360.0 ||
                        !candidateDec.isFinite() || candidateDec !in -90.0..90.0 ||
                        !redshift.isFinite() || redshift <= 0.0 || redshift > 20.0 ||
                        !physicalType.equals("G", ignoreCase = true) ||
                        !redshiftFlag.startsWith("S", ignoreCase = true) || redshiftFlag.contains("?") ||
                        !separationArcsec.isFinite() || separationArcsec > 2.0) return@mapNotNull null
                    Triple(values, separationArcsec, redshift)
                }.minByOrNull { it.second }
                    ?: return JSONObject().put("ok", true).put("match", JSONObject.NULL)
                        .put("message", "No NED galaxy spectrum matched within 2 arcseconds.")
                val values = nearest.first
                val name = value(values, "Object Name")
                val match = JSONObject()
                    .put("catalog", "NASA/IPAC NED")
                    .put("ra", value(values, "RA")!!.toDouble())
                    .put("dec", value(values, "Dec")!!.toDouble())
                    .put("separationArcsec", nearest.second)
                    .put("redshift", nearest.third)
                    .put("redshiftKind", "spectroscopic")
                    .put("redshiftEstimator", "NASA/IPAC NED fiducial spectroscopic redshift")
                    .put("redshiftSurvey", "NASA/IPAC NED")
                    .put("redshiftFlag", value(values, "z flag"))
                name?.let { match.put("nedObjectName", it) }
                return JSONObject().put("ok", true).put("match", match)
            }
        } finally {
            connection.disconnect()
        }
    }

    private fun api(session: IHTTPSession): Response {
        val body = if (session.method == Method.POST) {
            val parsed = HashMap<String, String>()
            session.parseBody(parsed)
            parsed["postData"] ?: ""
        } else ""
        val json = when (session.uri) {
            "/api/mission/enrich" -> when (session.method) {
                Method.POST -> runCatching {
                    val request = JSONObject(body)
                    val catalog = request.optString("catalog")
                    val ra = request.optDouble("ra", Double.NaN)
                    val dec = request.optDouble("dec", Double.NaN)
                    if (!ra.isFinite() || ra !in 0.0..<360.0 || !dec.isFinite() || dec !in -90.0..90.0) {
                        JSONObject().put("ok", false).put("error", "valid sky coordinates are required")
                    } else if (catalog == "legacy-dr10") {
                        legacySurveyMissionEnrichment(ra, dec)
                    } else if (catalog == "sdss-dr18") {
                        sdssDr18MissionEnrichment(ra, dec)
                    } else if (catalog == "ned") {
                        nedMissionEnrichment(ra, dec)
                    } else if (catalog != "cosmos2020") {
                        JSONObject().put("ok", false).put("error", "supported catalogs are cosmos2020, legacy-dr10, sdss-dr18, and ned")
                    } else {
                        val query = "SELECT TOP 20 ra,dec,zp_best,zp_gal,zl68_gal,zu68_gal,vmag,rmag,type,chi_gal,nbfilt,flagv,flagd FROM cosmos_zphot_mag25 WHERE CONTAINS(POINT('ICRS',ra,dec),CIRCLE('ICRS',$ra,$dec,0.0002777778))=1"
                        val endpoint = URL("https://irsa.ipac.caltech.edu/TAP/sync?REQUEST=doQuery&LANG=ADQL&QUERY=${java.net.URLEncoder.encode(query, "UTF-8")}&FORMAT=csv")
                        val connection = (endpoint.openConnection() as HttpURLConnection).apply {
                            requestMethod = "GET"
                            connectTimeout = 8_000
                            readTimeout = 25_000
                            setRequestProperty("Accept", "text/csv")
                            setRequestProperty("User-Agent", "Astrarium/0.1 public-catalog-crossmatch")
                        }
                        try {
                            val status = connection.responseCode
                            val csv = (if (status in 200..299) connection.inputStream else connection.errorStream)
                                ?.bufferedReader()?.use { it.readText() }.orEmpty()
                            if (status !in 200..299) {
                                JSONObject().put("ok", false).put("error", "IRSA catalog query returned HTTP $status")
                            } else {
                                val lines = csv.lineSequence().map(String::trim).filter(String::isNotEmpty).toList()
                                if (lines.size < 2 || lines[0].startsWith("#")) {
                                    JSONObject().put("ok", true).put("match", JSONObject.NULL).put("message", "No COSMOS2020 counterpart found within 1 arcsecond.")
                                } else {
                                    fun parseCsvLine(line: String): List<String> {
                                        val values = mutableListOf<String>()
                                        val field = StringBuilder()
                                        var quoted = false
                                        var index = 0
                                        while (index < line.length) {
                                            val char = line[index]
                                            if (char == '"') {
                                                if (quoted && index + 1 < line.length && line[index + 1] == '"') { field.append('"'); index++ }
                                                else quoted = !quoted
                                            } else if (char == ',' && !quoted) {
                                                values += field.toString(); field.setLength(0)
                                            } else field.append(char)
                                            index++
                                        }
                                        values += field.toString()
                                        return values
                                    }
                                    val columns = parseCsvLine(lines[0]).mapIndexed { index, name -> name.trim().lowercase() to index }.toMap()
                                    fun number(values: List<String>, name: String): Double? = columns[name]?.let { values.getOrNull(it)?.trim()?.toDoubleOrNull() }?.takeIf(Double::isFinite)
                                    val nearest = lines.drop(1).mapNotNull { line ->
                                        val values = parseCsvLine(line)
                                        val candidateRa = number(values, "ra") ?: return@mapNotNull null
                                        val candidateDec = number(values, "dec") ?: return@mapNotNull null
                                        val deltaRa = Math.toRadians((candidateRa - ra) * kotlin.math.cos(Math.toRadians(dec)))
                                        val deltaDec = Math.toRadians(candidateDec - dec)
                                        val separation = Math.hypot(deltaRa, deltaDec) * 206264.806247
                                        if (separation <= 1.0) values to separation else null
                                    }.minByOrNull { it.second }
                                    if (nearest == null) {
                                        JSONObject().put("ok", true).put("match", JSONObject.NULL).put("message", "No COSMOS2020 counterpart found within 1 arcsecond.")
                                    } else {
                                        val values = nearest.first
                                        val matchRa = number(values, "ra")!!
                                        val matchDec = number(values, "dec")!!
                                        val separationArcsec = nearest.second
                                        val zGal = number(values, "zp_gal")?.takeIf { it > 0.0 }
                                        val zBest = number(values, "zp_best")?.takeIf { it > 0.0 }
                                        val z = zGal ?: zBest
                                        val match = JSONObject()
                                            .put("catalog", "COSMOS2020 photo-z mag25")
                                            .put("ra", matchRa).put("dec", matchDec).put("separationArcsec", separationArcsec)
                                            .put("redshiftKind", "photometric")
                                        z?.let { match.put("redshift", it) }
                                        number(values, "zl68_gal")?.let { match.put("redshiftLower68", it) }
                                        number(values, "zu68_gal")?.let { match.put("redshiftUpper68", it) }
                                        number(values, "rmag")?.let { match.put("rMagnitude", it) }
                                        number(values, "vmag")?.let { match.put("vMagnitude", it) }
                                        number(values, "nbfilt")?.let { match.put("filterCount", it) }
                                        number(values, "flagv")?.let { match.put("variabilityFlag", it) }
                                        number(values, "flagd")?.let { match.put("deepFieldFlag", it) }
                                        JSONObject().put("ok", true).put("match", match)
                                    }
                                }
                            }
                        } finally { connection.disconnect() }
                    }
                }.getOrElse { JSONObject().put("ok", false).put("error", it.message ?: "catalog crossmatch failed") }
                else -> errorJson()
            }
            "/api/mission/morphology" -> when (session.method) {
                Method.POST -> runCatching {
                    val request = JSONObject(body)
                    val catalog = request.optString("catalog")
                    val ra = request.optDouble("ra", Double.NaN)
                    val dec = request.optDouble("dec", Double.NaN)
                    if (catalog != "cosmos2025" || !ra.isFinite() || ra !in 0.0..<360.0 || !dec.isFinite() || dec !in -90.0..90.0) {
                        JSONObject().put("ok", false).put("error", "cosmos2025 and valid sky coordinates are required")
                    } else {
                        val query = "SELECT TOP 20 RAJ2000,DEJ2000,\"Radius-Sersic\",\"e_Radius-Sersic\",\"axratio-Sersic\",Sersic,e_Sersic,\"angle-Sersic\",\"e_angle-Sersic\",\"mag-mod-F444W\",\"fmf-chi2\" FROM \"J/A+A/704/A339/phot\" WHERE CONTAINS(POINT('ICRS',RAJ2000,DEJ2000),CIRCLE('ICRS',$ra,$dec,0.0002777778))=1"
                        val endpoint = URL("https://tapvizier.cds.unistra.fr/TAPVizieR/tap/sync?REQUEST=doQuery&LANG=ADQL&QUERY=${java.net.URLEncoder.encode(query, "UTF-8")}&FORMAT=csv")
                        val connection = (endpoint.openConnection() as HttpURLConnection).apply {
                            requestMethod = "GET"
                            connectTimeout = 8_000
                            readTimeout = 25_000
                            setRequestProperty("Accept", "text/csv")
                            setRequestProperty("User-Agent", "Astrarium/0.1 public-catalog-crossmatch")
                        }
                        try {
                            val status = connection.responseCode
                            val csv = (if (status in 200..299) connection.inputStream else connection.errorStream)
                                ?.bufferedReader()?.use { it.readText() }.orEmpty()
                            if (status !in 200..299) {
                                JSONObject().put("ok", false).put("error", "COSMOS2025 catalog query returned HTTP $status")
                            } else {
                                val lines = csv.lineSequence().map(String::trim).filter(String::isNotEmpty).toList()
                                if (lines.size < 2 || lines[0].startsWith("#")) {
                                    JSONObject().put("ok", true).put("match", JSONObject.NULL).put("message", "No COSMOS2025 morphology found within 1 arcsecond.")
                                } else {
                                    fun parseCsvLine(line: String): List<String> {
                                        val values = mutableListOf<String>()
                                        val field = StringBuilder()
                                        var quoted = false
                                        var index = 0
                                        while (index < line.length) {
                                            val char = line[index]
                                            if (char == '"') {
                                                if (quoted && index + 1 < line.length && line[index + 1] == '"') { field.append('"'); index++ }
                                                else quoted = !quoted
                                            } else if (char == ',' && !quoted) {
                                                values += field.toString(); field.setLength(0)
                                            } else field.append(char)
                                            index++
                                        }
                                        values += field.toString()
                                        return values
                                    }
                                    val columns = parseCsvLine(lines[0]).mapIndexed { index, name -> name.trim().lowercase() to index }.toMap()
                                    fun number(values: List<String>, name: String): Double? = columns[name.lowercase()]?.let { values.getOrNull(it)?.trim()?.toDoubleOrNull() }?.takeIf(Double::isFinite)
                                    val nearest = lines.drop(1).mapNotNull { line ->
                                        val values = parseCsvLine(line)
                                        val candidateRa = number(values, "RAJ2000") ?: return@mapNotNull null
                                        val candidateDec = number(values, "DEJ2000") ?: return@mapNotNull null
                                        val deltaRa = Math.toRadians((candidateRa - ra) * kotlin.math.cos(Math.toRadians(dec)))
                                        val deltaDec = Math.toRadians(candidateDec - dec)
                                        val separation = Math.hypot(deltaRa, deltaDec) * 206264.806247
                                        if (separation <= 1.0) values to separation else null
                                    }.minByOrNull { it.second }
                                    if (nearest == null) {
                                        JSONObject().put("ok", true).put("match", JSONObject.NULL).put("message", "No COSMOS2025 morphology found within 1 arcsecond.")
                                    } else {
                                        val values = nearest.first
                                        val radiusArcsec = number(values, "Radius-Sersic")?.times(3600.0)?.takeIf { it in 0.01..120.0 }
                                        val match = JSONObject().put("catalog", "COSMOS2025 morphology")
                                            .put("ra", number(values, "RAJ2000")!!).put("dec", number(values, "DEJ2000")!!)
                                            .put("separationArcsec", nearest.second)
                                            .put("axisRatio", number(values, "axratio-Sersic")?.takeIf { it in 0.0..1.0 } ?: JSONObject.NULL)
                                            .put("sersicIndex", number(values, "Sersic")?.takeIf { it in 0.0..12.0 } ?: JSONObject.NULL)
                                            .put("positionAngleDeg", number(values, "angle-Sersic")?.takeIf { it in -360.0..360.0 } ?: JSONObject.NULL)
                                            .put("f444Magnitude", number(values, "mag-mod-F444W") ?: JSONObject.NULL)
                                            .put("fitChiSquared", number(values, "fmf-chi2") ?: JSONObject.NULL)
                                        radiusArcsec?.let { match.put("effectiveRadiusArcsec", it) }
                                        number(values, "e_Radius-Sersic")?.times(3600.0)?.takeIf { it in 0.0..120.0 }?.let { match.put("effectiveRadiusErrorArcsec", it) }
                                        number(values, "e_Sersic")?.takeIf { it in 0.0..20.0 }?.let { match.put("sersicError", it) }
                                        JSONObject().put("ok", true).put("match", match)
                                    }
                                }
                            }
                        } finally { connection.disconnect() }
                    }
                }.getOrElse { JSONObject().put("ok", false).put("error", it.message ?: "COSMOS2025 morphology query failed") }
                else -> errorJson()
            }
            "/api/mission/cutout" -> when (session.method) {
                Method.POST -> runCatching {
                    val request = JSONObject(body)
                    val catalog = request.optString("catalog")
                    val ra = request.optDouble("ra", Double.NaN)
                    val dec = request.optDouble("dec", Double.NaN)
                    if (catalog != "cosmosweb" || !ra.isFinite() || ra !in 0.0..<360.0 || !dec.isFinite() || dec !in -90.0..90.0) {
                        JSONObject().put("ok", false).put("error", "cosmosweb and valid sky coordinates are required")
                    } else {
                        val query = listOf(
                            "mission" to "COSMOS", "min_size" to "1", "max_size" to "180",
                            "units" to "arcsec", "locstr" to "$ra $dec eq", "sizeX" to "30",
                            "ntable_cutouts" to "1", "cutouttbl1" to "cosmosweb", "mode" to "PI"
                        ).joinToString("&") { (key, value) ->
                            "$key=${java.net.URLEncoder.encode(value, "UTF-8")}"
                        }
                        val endpoint = URL("https://irsa.ipac.caltech.edu/cgi-bin/Cutouts/nph-cutouts?$query")
                        val connection = (endpoint.openConnection() as HttpURLConnection).apply {
                            requestMethod = "GET"
                            connectTimeout = 8_000
                            readTimeout = 45_000
                            setRequestProperty("Accept", "text/xml")
                            setRequestProperty("User-Agent", "Astrarium/0.1 public-image-cutout")
                        }
                        try {
                            val status = connection.responseCode
                            val xml = (if (status in 200..299) connection.inputStream else connection.errorStream)
                                ?.bufferedReader()?.use { it.readText() }.orEmpty()
                            if (status !in 200..299) {
                                JSONObject().put("ok", false).put("error", "IRSA cutout query returned HTTP $status")
                            } else {
                                // Limit URL selection to IRSA's COSMOS-Web result path; prefer its native 30 mas mosaic.
                                val jpgs = Regex("<jpg>\\s*(https://irsa\\.ipac\\.caltech\\.edu(?::443)?/workspace/[^<]+?\\.jpg)\\s*</jpg>")
                                    .findAll(xml).map { it.groupValues[1].replace(":443/", "/") }.toList()
                                val selected = jpgs.firstOrNull { it.contains("/results/cosmosweb/") && it.contains("f444w", true) && it.contains("30mas", true) }
                                    ?: jpgs.firstOrNull { it.contains("/results/cosmosweb/") && it.contains("f444w", true) && it.contains("60mas", true) }
                                if (selected == null) {
                                    JSONObject().put("ok", false).put("error", "No COSMOS-Web F444W image covers this position")
                                } else {
                                    val pixelScale = if (selected.contains("30mas", true)) 0.03 else 0.06
                                    JSONObject().put("ok", true).put("url", selected)
                                        .put("viewerUrl", selected.substringBefore("/results/"))
                                        .put("survey", "COSMOS-Web JWST NIRCam F444W")
                                        .put("label", "COSMOS-Web JWST NIRCam F444W · ${"%.0f".format(pixelScale * 1000)} mas/pixel · 30″ field")
                                        .put("fieldArcsec", 30).put("pixelScaleArcsec", pixelScale)
                                }
                            }
                        } finally { connection.disconnect() }
                    }
                }.getOrElse { JSONObject().put("ok", false).put("error", it.message ?: "public image cutout failed") }
                else -> errorJson()
            }
            "/api/mission/target" -> when (session.method) {
                Method.POST -> runCatching {
                    val listener = onMissionTargetCommand
                        ?: return@runCatching JSONObject().put("ok", false).put("error", "projector mission control is unavailable")
                    val request = JSONObject(body)
                    if (request.optBoolean("clear")) {
                        ProjectorScene.current = "stars"
                        listener(null)
                        JSONObject().put("ok", true).put("active", false)
                    } else {
                        val name = request.optString("name").trim().take(64)
                        val ra = request.optDouble("ra", Double.NaN)
                        val dec = request.optDouble("dec", Double.NaN)
                        if (name.isBlank() || !ra.isFinite() || ra !in 0.0..<360.0 || !dec.isFinite() || dec !in -90.0..90.0) {
                            JSONObject().put("ok", false).put("error", "name, RA in [0, 360), and Dec in [-90, 90] are required")
                        } else {
                            // Sérsic shape is optional for a target journey. The
                            // PWA may already have a complete distance, flux, and
                            // size estimate while lacking a profile fit; do not
                            // repeat the Legacy Survey request just for that.
                            val needsEnrichment = listOf("redshift", "apparentMagnitude", "angularSizeArcsec")
                                .any { key -> !request.optDouble(key, Double.NaN).isFinite() }
                            val enrichmentResponse = if (needsEnrichment) runCatching {
                                legacySurveyMissionEnrichment(ra, dec)
                            }.getOrElse { error ->
                                android.util.Log.w("AstrariumMission", "Public catalog enrichment unavailable: ${error.message}")
                                JSONObject().put("ok", false)
                            } else null
                            val catalogMatch = enrichmentResponse?.optJSONObject("match")
                            val surveyUrl = request.optString("surveyUrl")
                            val surveyHost = runCatching { URL(surveyUrl).host.lowercase() }.getOrDefault("")
                            val trustedSurvey = surveyUrl.takeIf {
                                it.startsWith("https://") && (surveyHost in setOf("ps1images.stsci.edu", "gsss.stsci.edu", "www.legacysurvey.org") ||
                                    (surveyHost == "irsa.ipac.caltech.edu" && it.contains("/workspace/") && it.contains("/results/cosmosweb/")))
                            }
                            val surveyFallbackUrl = request.optString("surveyFallbackUrl")
                            val fallbackHost = runCatching { URL(surveyFallbackUrl).host.lowercase() }.getOrDefault("")
                            val trustedSurveyFallback = surveyFallbackUrl.takeIf {
                                it.startsWith("https://") && fallbackHost in setOf("gsss.stsci.edu", "ps1images.stsci.edu", "www.legacysurvey.org")
                            }
                            val target = JSONObject().put("name", name).put("ra", ra).put("dec", dec)
                            request.optString("sourceProject").trim()
                                .takeIf { it.matches(Regex("[A-Za-z0-9 _.-]{1,80}")) }
                                ?.let { target.put("sourceProject", it) }
                            request.optString("sourceSubjectId").trim()
                                .takeIf { it.matches(Regex("[A-Za-z0-9_-]{1,80}")) }
                                ?.let { target.put("sourceSubjectId", it) }
                            request.optString("sourceImage").trim()
                                .takeIf { it.isNotEmpty() && it.length <= 160 && !it.contains("..") && !it.startsWith("/") }
                                ?.let { target.put("sourceImage", it) }
                            request.optString("sourceClassification").trim()
                                .takeIf { it.isNotEmpty() && it.length <= 100 }
                                ?.let { target.put("sourceClassification", it) }
                            request.optString("sourceUrl").trim().takeIf { value ->
                                runCatching {
                                    val url = URL(value)
                                    url.protocol == "https" && (url.host.equals("zooniverse.org", true) || url.host.endsWith(".zooniverse.org", true))
                                }.getOrDefault(false)
                            }?.let { target.put("sourceUrl", it) }
                            if (trustedSurvey != null) {
                                target.put("surveyUrl", trustedSurvey)
                                    .put("surveyLabel", request.optString("surveyLabel", "Public survey cutout"))
                            }
                            trustedSurveyFallback?.let { target.put("surveyFallbackUrl", it) }
                            (request.optDouble("apparentMagnitude", Double.NaN).takeIf { it.isFinite() && it in -10.0..40.0 }
                                ?: catalogMatch?.optDouble("rMagnitude", Double.NaN)?.takeIf { it.isFinite() && it in -10.0..40.0 })
                                ?.let { target.put("apparentMagnitude", it) }
                            (request.optDouble("angularSizeArcsec", Double.NaN).takeIf { it.isFinite() && it in 0.1..3600.0 }
                                ?: catalogMatch?.optDouble("effectiveRadiusArcsec", Double.NaN)?.takeIf { it.isFinite() && it in 0.1..3600.0 })
                                ?.let { target.put("angularSizeArcsec", it) }
                            (request.optString("angularSizeKind").takeIf { it == "effective" || it == "petrosian" }
                                ?: if (catalogMatch?.has("effectiveRadiusArcsec") == true) "effective" else null)
                                ?.let { target.put("angularSizeKind", it) }
                            (request.optDouble("axisRatio", Double.NaN).takeIf { it.isFinite() && it in 0.0..1.0 }
                                ?: catalogMatch?.optDouble("axisRatio", Double.NaN)?.takeIf { it.isFinite() && it in 0.0..1.0 })
                                ?.let { target.put("axisRatio", it) }
                            (request.optDouble("positionAngleDeg", Double.NaN).takeIf { it.isFinite() && it in -360.0..360.0 }
                                ?: catalogMatch?.optDouble("positionAngleDeg", Double.NaN)?.takeIf { it.isFinite() && it in -360.0..360.0 })
                                ?.let { target.put("positionAngleDeg", it) }
                            (request.optDouble("sersicIndex", Double.NaN).takeIf { it.isFinite() && it in 0.3..8.0 }
                                ?: catalogMatch?.optDouble("sersicIndex", Double.NaN)?.takeIf { it.isFinite() && it in 0.3..8.0 })
                                ?.let { target.put("sersicIndex", it) }
                            request.optDouble("surveyFieldArcsec", Double.NaN).takeIf { it.isFinite() && it in 1.0..3600.0 }
                                ?.let { target.put("surveyFieldArcsec", it) }
                            (request.optDouble("redshift", Double.NaN).takeIf { it.isFinite() && it in 0.000001..20.0 }
                                ?: catalogMatch?.optDouble("redshift", Double.NaN)?.takeIf { it.isFinite() && it in 0.000001..20.0 })
                                ?.let { target.put("redshift", it) }
                            (request.optString("redshiftKind").takeIf { it == "photometric" || it == "spectroscopic" }
                                ?: catalogMatch?.optString("redshiftKind")?.takeIf { it == "photometric" || it == "spectroscopic" })
                                ?.let { target.put("redshiftKind", it) }
                            (request.optString("redshiftEstimator").trim().takeIf { it.isNotEmpty() }
                                ?: catalogMatch?.optString("redshiftEstimator")?.takeIf { it.isNotBlank() })
                                ?.let { target.put("redshiftEstimator", it.take(80)) }
                            (request.optDouble("redshiftLower68", Double.NaN).takeIf { it.isFinite() && it >= 0.0 && it <= 20.0 }
                                ?: catalogMatch?.optDouble("redshiftLower68", Double.NaN)?.takeIf { it.isFinite() && it >= 0.0 && it <= 20.0 })
                                ?.let { target.put("redshiftLower68", it) }
                            (request.optDouble("redshiftUpper68", Double.NaN).takeIf { it.isFinite() && it > 0.0 && it <= 20.0 }
                                ?: catalogMatch?.optDouble("redshiftUpper68", Double.NaN)?.takeIf { it.isFinite() && it > 0.0 && it <= 20.0 })
                                ?.let { target.put("redshiftUpper68", it) }
                            request.optJSONArray("deepFieldQuasars")?.let { rows ->
                                val bounded = JSONArray()
                                for (index in 0 until minOf(rows.length(), 2200)) {
                                    val row = rows.optJSONArray(index) ?: continue
                                    val qRa = row.optDouble(0, Double.NaN)
                                    val qDec = row.optDouble(1, Double.NaN)
                                    val qRedshift = row.optDouble(2, Double.NaN)
                                    if (qRa.isFinite() && qRa in 0.0..<360.0 && qDec.isFinite() && qDec in -90.0..90.0 && qRedshift.isFinite() && qRedshift in 0.005..20.0) {
                                        bounded.put(JSONArray().put(qRa).put(qDec).put(qRedshift))
                                    }
                                }
                                target.put("deepFieldQuasars", bounded)
                            }
                            ProjectorScene.current = "mission"
                            listener(target)
                            JSONObject().put("ok", true).put("active", true).put("name", name).put("ra", ra).put("dec", dec)
                                .put("sourceProject", target.opt("sourceProject"))
                                .put("sourceSubjectId", target.opt("sourceSubjectId"))
                                .put("redshift", target.opt("redshift"))
                                .put("redshiftKind", target.opt("redshiftKind"))
                                .put("redshiftEstimator", target.opt("redshiftEstimator"))
                                .put("enrichmentCatalog", catalogMatch?.optString("catalog") ?: "")
                        }
                    }
                }.getOrElse { JSONObject().put("ok", false).put("error", it.message ?: "invalid mission target") }
                else -> errorJson()
            }
            "/api/projector" -> when (session.method) {
                Method.GET -> JSONObject().put("scene", ProjectorScene.current)
                Method.POST -> {
                    val requested = JSONObject(body).optString("scene", "stars")
                    if (requested !in setOf("stars", "hubble", "astrology", "fireworks")) {
                        JSONObject().put("ok", false).put("error", "scene must be stars, hubble, astrology, or fireworks")
                    } else {
                        ProjectorScene.current = requested
                        if (requested == "stars" || requested == "astrology") sleepGuide.skyNow()
                        JSONObject().put("ok", true).put("scene", requested)
                    }
                }
                else -> errorJson()
            }
            "/api/terrain" -> when (session.method) {
                Method.GET -> TerrainMission.state()
                Method.POST -> {
                    val s = JSONObject(body)
                    val result = when (s.optString("action", "start")) {
                        "start" -> TerrainMission.start(
                            s.optString("body", "Mars"),
                            s.optDouble("latitude", -14.0),
                            s.optDouble("longitude", -70.0),
                            s.optString("destination", "Probe approach")
                        )
                        "trajectory" -> TerrainMission.startTrajectory(
                            s.optString("body", "Mars"),
                            s.optString("trajectoryId"),
                            s.optInt("timeDirection", 1)
                        )
                        "pause" -> TerrainMission.pause()
                        "resume" -> TerrainMission.resume()
                        "stop" -> TerrainMission.stop()
                        else -> JSONObject().put("error", "unknown terrain mission action")
                    }
                    if (result.has("running")) publishConstellationTerrain(result)
                    result
                }
                else -> errorJson()
            }
            "/api/crew" -> if (session.method == Method.GET) crewRoster() else errorJson()
            "/api/constellation" -> when (session.method) {
                Method.GET -> constellationSnapshot(session.parameters["room"]?.firstOrNull())
                Method.POST -> updateConstellation(body)
                else -> errorJson()
            }
            "/api/constellation/replica" -> if (session.method == Method.POST) acceptConstellationReplica(body) else errorJson()
            "/api/constellation/member" -> if (session.method == Method.POST) updateConstellationMember(body) else errorJson()
            "/api/constellation/peers" -> if (session.method == Method.GET) JSONObject().put("id", constellationLocalId).put("host", constellationLocalHost).put("port", webPort).put("model", android.os.Build.MODEL).put("peers", JSONArray().apply { constellationPeers.values.forEach { put(JSONObject(it.toString())) } }) else errorJson()
            "/api/crew/join", "/api/crew/heartbeat" -> if (session.method == Method.POST) updateCrewMember(body) else errorJson()
            "/api/crew/leave" -> if (session.method == Method.POST) removeCrewMember(body) else errorJson()
            "/api/usb" -> if (session.method == Method.GET) usbInfo() else errorJson()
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
            "/api/controller" -> controllerJson()
            "/api/controller/remote" -> if (session.method == Method.POST) remoteController(body) else errorJson()
            "/api/camera/status" -> sleepGuide.cameraStateJson()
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
            "/api/trajectory/plan" -> if (session.method == Method.POST) {
                val s = JSONObject(body)
                try {
                    SolarTrajectoryPlanner.planSpacetime(
                        s.optString("origin", "Earth"),
                        s.optString("destination", "Mars"),
                        s.optLong("departureEpochMs", sleepGuide.skyTimeMillis()),
                        s.optDouble("durationDays", 500.0),
                        s.optInt("timeDirection", 1),
                        s.optDouble("safetyMarginKm", 1_000.0),
                        Satellites.shared(),
                        trajectoryAssets = ctx.assets
                    ).put("referenceMission", s.optString("referenceMission"))
                } catch (e: IllegalArgumentException) {
                    JSONObject().put("status", "invalid_request").put("error", e.message ?: "Invalid trajectory request")
                }
            } else errorJson()
            "/api/trajectory/search" -> if (session.method == Method.POST) {
                val s = JSONObject(body)
                try {
                    SolarTrajectoryPlanner.searchWindow(
                        s.optString("origin", "Earth"),
                        s.optString("destination", "Mars"),
                        s.optLong("departureEpochMs", sleepGuide.skyTimeMillis()),
                        s.optDouble("durationDays", 500.0),
                        s.optDouble("safetyMarginKm", 1_000.0),
                        s.optDouble("windowDays", 30.0),
                        s.optInt("candidateCount", 5),
                        Satellites.shared(),
                        trajectoryAssets = ctx.assets
                    )
                } catch (e: IllegalArgumentException) {
                    JSONObject().put("status", "invalid_request").put("error", e.message ?: "Invalid departure window")
                }
            } else errorJson()
            "/api/natural-satellites" -> if (session.method == Method.GET) {
                JSONObject().put("moons", JSONArray().apply {
                    NaturalSatelliteEphemeris.systems.forEach { system -> system.targets.forEach { target ->
                        put(JSONObject().put("name", target.name).put("parent", system.parent)
                            .put("radiusKm", target.radiusKm ?: JSONObject.NULL)
                            .put("endpointSelectable", target.radiusKm != null)
                            .put("kernel", target.ephemeris ?: system.kernel)
                            .put("coverageStartDate", target.coverageStartDate ?: system.startDate)
                            .put("coverageStopDate", target.coverageStopDate ?: system.stopDate))
                    } }
                })
            } else errorJson()
            "/api/satellites/import" -> if (session.method == Method.POST) {
                try {
                    Satellites.shared().importHistoricalTle(body)
                } catch (e: IllegalArgumentException) {
                    JSONObject().put("status", "invalid_import").put("error", e.message ?: "Invalid TLE archive")
                }
            } else errorJson()
            "/api/satellites/import/coverage" -> if (session.method == Method.GET)
                Satellites.shared().importedHistorySummary() else errorJson()
            "/api/satellites/import/object" -> if (session.method == Method.POST) {
                try {
                    val request = JSONObject(body)
                    Satellites.shared().importedObjectHistory(request.optString("noradId"),
                        if (request.has("epochMs")) request.optLong("epochMs") else null)
                } catch (e: IllegalArgumentException) {
                    JSONObject().put("status", "invalid_request").put("error", e.message ?: "Invalid NORAD ID")
                }
            } else errorJson()
            "/api/satellites/import/object/orbit" -> if (session.method == Method.POST) {
                try {
                    val request = JSONObject(body)
                    Satellites.shared().importedObjectOrbit(request.optString("noradId"), request.optLong("epochMs"))
                } catch (e: IllegalArgumentException) {
                    JSONObject().put("status", "invalid_request").put("error", e.message ?: "Invalid satellite request")
                }
            } else errorJson()
            "/api/cons" -> when (session.method) {
                Method.POST -> {
                    val s = JSONObject(body)
                    if (s.has("lines")) sleepGuide.setConsLines(s.getBoolean("lines"))
                    if (s.has("art")) sleepGuide.setConsArt(s.getBoolean("art"))
                    sleepGuide.consState()
                }
                else -> sleepGuide.consState()
            }
            "/api/orbit" -> when (session.method) {
                Method.POST -> {
                    val s = JSONObject(body)
                    if (s.optBoolean("stop")) {
                        sleepGuide.stopOrbitSimulation()
                        JSONObject().put("ok", true).put("orbiting", false)
                    } else if (sleepGuide.startOrbitSimulation(s)) {
                        JSONObject().put("ok", true).put("orbiting", true).put("name", s.optString("name"))
                    } else JSONObject().put("ok", false).put("error", "A valid system position and orbit are required")
                }
                else -> errorJson()
            }
            "/api/look" -> when (session.method) {
                Method.POST -> {
                    val s = JSONObject(body)
                    val targetPatch = when {
                        s.has("clear") -> JSONObject().put("type", "clear")
                        s.has("yaw") || s.has("pitch") -> JSONObject().put("type", "offset")
                            .put("yaw", s.optDouble("yaw", 0.0)).put("pitch", s.optDouble("pitch", 0.0))
                        s.has("ra") && s.has("dec") -> JSONObject().put("type", "radec")
                            .put("ra", s.getDouble("ra")).put("dec", s.getDouble("dec"))
                        s.optString("target").isNotBlank() -> JSONObject().put("type", "name").put("name", s.optString("target"))
                        else -> null
                    }
                    val result = if (s.has("clear")) {
                        sleepGuide.clearLook()
                        sleepGuide.resetSkyZoom()
                        JSONObject().put("ok", true)
                    }
                    else if (s.has("yaw") || s.has("pitch")) {
                        sleepGuide.setLookOffset(s.optDouble("yaw", 0.0), s.optDouble("pitch", 0.0))
                        JSONObject().put("ok", true)
                    } else if (s.has("ra") && s.has("dec")) {
                        if (!sleepGuide.lookAtRaDec(s.getDouble("ra"), s.getDouble("dec"))) JSONObject().put("error", "invalid sky coordinate")
                        else JSONObject().put("ok", true)
                    } else {
                        val t = s.optString("target")
                        if (s.optBoolean("tour", false)) sleepGuide.prepareAstrologyEarthView()
                        if (t.isNotBlank() && !sleepGuide.lookAtStar(t) && !sleepGuide.lookAtCons(t) && !sleepGuide.lookAtPlanet(t)) {
                            JSONObject().put("error", "unknown target")
                        } else {
                            val zoom = s.optDouble("zoom", 1.0)
                            if (!zoom.isFinite() || zoom !in 1.0..16.0) JSONObject().put("error", "zoom must be between 1 and 16")
                            else {
                                if (s.has("zoom")) sleepGuide.setSkyZoom(zoom.toFloat())
                                JSONObject().put("ok", true)
                            }
                        }
                    }
                    if (targetPatch != null && result.optBoolean("ok")) {
                        targetPatch.put("issuedAt", System.currentTimeMillis())
                        publishConstellationTarget(targetPatch)
                    }
                    result
                }
                else -> sleepGuide.skyObjects()
            }
            "/api/astro" -> astro()
            "/api/status" -> status()
            "/api/airplay" -> when (session.method) {
                Method.GET -> JSONObject()
                    .put("ok", true)
                    .put("receiver", "AirPin PRO")
                    .put("target", "ATV_59")
                    .put("available", runCatching {
                        ctx.packageManager.getPackageInfo("com.waxrain.airplaydmr2", 0)
                    }.isSuccess)
                    .put("viewfinder", externalScreenCaptureActive())
                    .put("scene", ProjectorScene.current)
                Method.POST -> {
                    val activity = MainActivity.current
                    when (JSONObject(body).optString("action", "start")) {
                        "start" -> if (activity == null) {
                            JSONObject().put("ok", false).put("error", "Astrarium projector activity is not available")
                        } else {
                            ProjectorScene.current = "airplay"
                            activity.beginAirplayReceiver()
                            JSONObject().put("ok", true).put("receiver", "AirPin PRO").put("target", "ATV_59")
                                .put("viewfinderPermissionRequired", !externalScreenCaptureActive())
                        }
                        "stop" -> {
                            ProjectorScene.current = "stars"
                            activity?.endAirplayReceiver()
                            JSONObject().put("ok", true).put("scene", "stars")
                        }
                        else -> JSONObject().put("ok", false).put("error", "action must be start or stop")
                    }
                }
                else -> errorJson()
            }
            "/api/sleep/start" -> when (session.method) {
                Method.POST -> {
                    sleepGuide.start()
                    status()
                }
                else -> errorJson()
            }
            "/api/sky" -> when (session.method) {
                Method.POST -> {
                    if (ProjectorScene.current == "airplay") {
                        ProjectorScene.current = "stars"
                        MainActivity.current?.endAirplayReceiver() ?: sleepGuide.skyNow()
                    } else {
                        ProjectorScene.current = "stars"
                        sleepGuide.skyNow()
                    }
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
            "/api/camera/reset" -> when (session.method) {
                Method.POST -> { sleepGuide.resetSkyCamera(); sleepGuide.resetSkyZoom(); sleepGuide.debugSkyJson() }
                else -> errorJson()
            }
            "/api/constellation/view" -> when (session.method) {
                Method.POST -> {
                    val s = JSONObject(body)
                    val pose = s.optJSONObject("pose")
                    val facing = pose?.optDouble("headingDegrees", Double.NaN) ?: s.optDouble("facingDegrees", Double.NaN)
                    val pitch = pose?.optDouble("pitchDegrees", Double.NaN) ?: Double.NaN
                    val surfaceAltitude = pose?.optDouble("surfaceNormalAltitudeDegrees", Double.NaN) ?: Double.NaN
                    if (!facing.isFinite() || (pose?.has("pitchDegrees") == true && !pitch.isFinite()) || (pose?.has("surfaceNormalAltitudeDegrees") == true && !surfaceAltitude.isFinite())) JSONObject().put("error", "heading and optional pose angles must be finite")
                    else {
                        val surface = s.optString("surface", "front")
                        if (surface !in setOf("front", "side", "ceiling")) JSONObject().put("error", "surface must be front, side, or ceiling")
                        else {
                            val altitude = if (surfaceAltitude.isFinite()) kotlin.math.abs(surfaceAltitude).coerceIn(0.0, 90.0)
                                else if (pose?.has("pitchDegrees") == true) kotlin.math.abs(pitch).coerceIn(0.0, 90.0)
                                else 90.0
                            val cameraState = setSkyCameraPoseOnMain(facing, altitude)
                            val response = JSONObject().put("ok", true).put("surface", surface)
                                .put("cameraAzimuthDegrees", cameraState.optDouble("cameraAzimuthDegrees"))
                                .put("cameraAltitudeDegrees", cameraState.optDouble("cameraAltitudeDegrees"))
                            if (pose != null) response.put("pose", pose)
                            response
                        }
                    }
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
                            if (quad.any { !it.isFinite() || it < -0.05f || it > 1.05f }) continue
                            val surface = w.optString("surface", "front")
                            if (surface !in setOf("front", "side", "ceiling")) continue
                            windows.add(institute.castalia.atlas.player.sky.StarField3D.SkyWindow(
                                quad, w.optString("dir", "F"), surface, w.optDouble("yawOffsetDegrees", 0.0)
                            ))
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
                    val seamJson=s.optJSONArray("seamY")
                    val seam=seamJson?.let { values -> FloatArray(values.length()) { values.optDouble(it,Double.NaN).toFloat() } }
                    val seamLineJson=s.optJSONArray("seamLine")
                    val seamLine=seamLineJson?.let { values -> FloatArray(values.length()) { values.optDouble(it,Double.NaN).toFloat() } }
                    val seamPathJson=s.optJSONArray("seamPath")
                    val seamPath=seamPathJson?.let { values -> FloatArray(values.length()) { values.optDouble(it,Double.NaN).toFloat() } }
                    val on=s.optBoolean("on", true)
                    sleepGuide.setAlignPattern(on,seam,seamLine,seamPath,s.optBoolean("clearSeam",false))
                    publishConstellationAlignment(on)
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
            "/api/debug/epoch" -> when (session.method) {
                Method.GET -> epochStateJson(session.parameters["epochMs"]?.firstOrNull()?.toLongOrNull())
                Method.POST -> {
                    val s = JSONObject(body)
                    if (s.has("stepHours") || s.has("stepDays") || s.has("stepMonths") || s.has("stepYears")) {
                        val hours = s.optInt("stepHours", 0).coerceIn(-24_000, 24_000)
                        val days = s.optInt("stepDays", 0).coerceIn(-10_000, 10_000)
                        val months = s.optInt("stepMonths", 0).coerceIn(-120_000, 120_000)
                        val years = s.optInt("stepYears", 0).coerceIn(-10_000, 10_000)
                        val calendar = java.util.GregorianCalendar(java.util.TimeZone.getTimeZone("UTC"), java.util.Locale.US).apply {
                            gregorianChange = java.util.Date(Long.MIN_VALUE)
                            timeInMillis = sleepGuide.skyTimeMillis()
                            if (years != 0) add(Calendar.YEAR, years)
                            if (months != 0) add(Calendar.MONTH, months)
                            if (days != 0) add(Calendar.DAY_OF_MONTH, days)
                            if (hours != 0) add(Calendar.HOUR_OF_DAY, hours)
                        }
                        sleepGuide.setSkyTimeMillis(calendar.timeInMillis)
                    } else if (s.has("epochMs")) {
                        val epochMs = s.optLong("epochMs", Long.MIN_VALUE)
                        if (epochMs != Long.MIN_VALUE) sleepGuide.setSkyTimeMillis(epochMs)
                    } else {
                        val year = s.optDouble("year", Double.NaN)
                        if (year.isFinite()) sleepGuide.setStellarEpochYear(year)
                    }
                    if (s.has("playbackRate")) sleepGuide.setTimeScale(s.optDouble("playbackRate", 1.0).toFloat())
                    epochStateJson()
                }
                else -> errorJson()
            }
            "/api/ufo/sightings" -> when (session.method) {
                Method.GET -> JSONArray(ctx.assets.open("sky/ufo-sightings.json").bufferedReader().use { it.readText() })
                else -> errorJson()
            }
            "/api/apollo11/events" -> when (session.method) {
                Method.GET -> JSONObject(ctx.assets.open("sky/apollo11-events.json").bufferedReader().use { it.readText() })
                else -> errorJson()
            }
            "/api/ufo/positions" -> when (session.method) {
                Method.GET -> JSONArray().apply {
                    UfoSightings().estimatedPositions(ctx).forEach { position ->
                        put(JSONObject()
                            .put("eventId", position.eventId)
                            .put("observedAtUtc", position.observedAtUtc)
                            .put("latitudeDeg", position.latitudeDeg)
                            .put("longitudeDeg", position.longitudeDeg)
                            .put("altitudeKm", position.altitudeKm)
                            .put("method", if (position.observerCount > 1) "triangulated" else "range-based")
                            .put("observerCount", position.observerCount)
                            .put("rmsMissDistanceKm", position.rmsMissDistanceKm ?: JSONObject.NULL)
                            .put("rangeUncertaintyKm", position.rangeUncertaintyKm ?: JSONObject.NULL)
                            .put("observerElevationAssumed", position.observerElevationAssumed))
                    }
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
            "/api/tts/test" -> if (session.method == Method.POST) {
                val activity = institute.castalia.atlas.player.MainActivity.current
                if (activity == null) JSONObject().put("ok", false).put("error", "Projector activity is not active")
                else {
                    mainHandler.post { activity.testVoice("Astrarium online. Projector voice ready.") }
                    JSONObject().put("ok", true)
                }
            } else errorJson()
            "/api/tts/speak" -> if (session.method == Method.POST) {
                val activity = institute.castalia.atlas.player.MainActivity.current
                val s = JSONObject(body)
                val text = s.optString("text", "").trim().take(4000)
                val id = s.optString("utteranceId", "tour-${System.currentTimeMillis()}").take(128)
                if (text.isBlank()) JSONObject().put("ok", false).put("error", "Narration text is required")
                else if (activity == null) JSONObject().put("ok", false).put("error", "Projector activity is not active")
                else {
                    tourSpeechCompletion[id] = false
                    mainHandler.post { activity.speakTourNarration(text, id) { tourSpeechCompletion[id] = true } }
                    JSONObject().put("ok", true).put("utteranceId", id)
                }
            } else errorJson()
            "/api/tts/render" -> if (session.method == Method.POST) {
                val activity = institute.castalia.atlas.player.MainActivity.current
                val s = JSONObject(body)
                val text = s.optString("text", "").trim().take(4000)
                val id = s.optString("utteranceId", "tour-render-${System.currentTimeMillis()}").take(128)
                if (text.isBlank()) JSONObject().put("ok", false).put("error", "Narration text is required")
                else if (activity == null) JSONObject().put("ok", false).put("error", "Projector activity is not active")
                else runCatching {
                    val audio = activity.renderTourNarration(text, id)
                    JSONObject().put("ok", true).put("utteranceId", id)
                        .put("mimeType", "audio/wav")
                        .put("audioBase64", Base64.getEncoder().encodeToString(audio))
                        .put("tts", activity.tourTtsStatus())
                }.getOrElse { error ->
                    JSONObject().put("ok", false).put("error", error.message ?: "Narration synthesis failed")
                }
            } else errorJson()
            "/api/tts/picard/import" -> if (session.method == Method.POST) {
                val installedPackages = installedTtsEngines().map { it.first }.toSet()
                val packageName = listOf("institute.castalia.picardtts", "org.woheller69.ttsengine")
                    .firstOrNull { it in installedPackages }
                if (packageName == null) JSONObject().put("ok", false).put("error", "SherpaTTS is not installed on this projector")
                else {
                    Settings.setTtsEnginePackage(ctx, packageName)
                    institute.castalia.atlas.player.MainActivity.current?.refreshProjectorTtsEngine()
                    runCatching {
                        ctx.startActivity(Intent().setClassName(
                            packageName,
                            "com.k2fsa.sherpa.onnx.tts.engine.ManageLanguagesActivity"
                        ).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                        JSONObject().put("ok", true).put("engine", packageName)
                            .put("instructions", "Import from SD Card with language code eng and model name Picard; select Picard-model.onnx and Picard-tokens.txt")
                    }.getOrElse { error ->
                        JSONObject().put("ok", false).put("error", error.message ?: "Could not open SherpaTTS model manager")
                    }
                }
            } else errorJson()
            "/api/tts/picard/refresh" -> if (session.method == Method.POST) {
                val activity = institute.castalia.atlas.player.MainActivity.current
                if (activity == null) JSONObject().put("ok", false).put("error", "Projector activity is not active")
                else {
                    activity.refreshProjectorTtsEngine()
                    JSONObject().put("ok", true)
                }
            } else errorJson()
            "/api/tts/status" -> if (session.method == Method.GET) {
                val id = session.parameters["utteranceId"]?.firstOrNull().orEmpty()
                val activity = institute.castalia.atlas.player.MainActivity.current
                JSONObject().put("done", tourSpeechCompletion[id] ?: true)
                    .put("tts", activity?.tourTtsStatus() ?: JSONObject().put("ready", false))
            } else errorJson()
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

    private fun constellationSnapshot(room: String?): JSONObject = synchronized(constellationLock) {
        loadConstellationState()
        if (room == null) JSONObject(constellationState.toString()).also { snapshot ->
            val now=System.currentTimeMillis()
            snapshot.put("epochAgeMs",(now-snapshot.optLong("epochReceivedAt",now)).coerceAtLeast(0L))
        }
        else if (constellationState.optString("room") != room) JSONObject().put("room", room)
        else JSONObject(constellationState.toString()).also { snapshot ->
            val members = snapshot.optJSONObject("members") ?: JSONObject()
            val now = System.currentTimeMillis()
            snapshot.put("epochAgeMs", (now - snapshot.optLong("epochReceivedAt", now)).coerceAtLeast(0L))
            for (id in members.keys().asSequence().toList()) {
                members.optJSONObject(id)?.put("online", now - members.optJSONObject(id)?.optLong("seenAt", 0L).orZero() <= 12_000L)
            }
            snapshot.put("members", members)
        }
    }

    private fun Long?.orZero(): Long = this ?: 0L

    private fun updateConstellation(body: String): JSONObject = synchronized(constellationLock) {
        loadConstellationState()
        val incoming = JSONObject(body)
        val allowed = setOf("room", "leaderId", "frontId", "scene", "target", "alignment", "terrainMission", "epochMs", "playbackRate", "playing", "members")
        if (incoming.has("room") && incoming.optString("room") != constellationState.optString("room")) {
            val previousRoom = constellationState.optString("room")
            val previousLeader = constellationState.optString("leaderId")
            constellationState = JSONObject().put("room", incoming.optString("room"))
                .put("revision", 0).put("updatedAt", System.currentTimeMillis())
                .put("terrainMission", TerrainMission.state())
            if (previousRoom.isNotBlank() && incoming.optString("room").isBlank()) {
                constellationState.put("resetFrom", previousLeader.ifBlank { constellationLocalId })
            }
        }
        for (key in allowed) if (incoming.has(key)) constellationState.put(key, incoming.get(key))
        if(constellationState.optString("frontId").isBlank()) {
            val members=constellationState.optJSONObject("members")
            val frontId=members?.keys()?.asSequence()?.toList()?.sorted()?.firstOrNull { id ->
                val member=members.optJSONObject(id) ?: return@firstOrNull false
                val heading=member.optJSONObject("pose")?.optDouble("headingDegrees",Double.NaN)?:member.optDouble("heading",Double.NaN)
                member.optString("role")=="front"&&heading.isFinite()
            }
            if(frontId!=null)constellationState.put("frontId",frontId)
        }
        if (incoming.has("epochMs")) constellationState.put("epochReceivedAt", System.currentTimeMillis())
        constellationState.put("revision", constellationState.optLong("revision") + 1)
            .put("updatedAt", System.currentTimeMillis())
        saveConstellationState()
        val result = JSONObject(constellationState.toString())
        scheduleApplyConstellationState(result)
        Thread { replicateConstellation(result) }.apply { name = "constellation-replicate"; isDaemon = true; start() }
        result
    }

    private fun updateConstellationMember(body: String): JSONObject = synchronized(constellationLock) {
        loadConstellationState()
        val incoming=JSONObject(body)
        val room=incoming.optString("room")
        if(room.isBlank()||room!=constellationState.optString("room"))return@synchronized JSONObject().put("ok",false).put("reason","different_room")
        val id=incoming.optString("id")
        val member=incoming.optJSONObject("member")
        if(id.isBlank()||member==null)return@synchronized JSONObject().put("error","id and member are required")
        val members=constellationState.optJSONObject("members")?:JSONObject()
        members.put(id,JSONObject(member.toString()).put("seenAt",System.currentTimeMillis()))
        if(member.optString("role")=="front" && !constellationState.optString("frontId").isNotBlank() &&
            (member.optJSONObject("pose")?.optDouble("headingDegrees",Double.NaN)?.isFinite()==true || member.optDouble("heading",Double.NaN).isFinite())) {
            constellationState.put("frontId",id)
        }
        constellationState.put("members",members).put("revision",constellationState.optLong("revision")+1)
            .put("updatedAt",System.currentTimeMillis())
        if(constellationState.optString("leaderId")==constellationLocalId) {
            constellationState.put("epochMs",sleepGuide.skyTimeMillis())
                .put("playbackRate",SkyTime.rate()).put("epochReceivedAt",System.currentTimeMillis())
        }
        saveConstellationState()
        val result=JSONObject(constellationState.toString())
        if(constellationState.optString("leaderId")==constellationLocalId)
            Thread { replicateConstellation(result) }.apply { name="constellation-member-replicate";isDaemon=true;start() }
        else {
            val leaderPeer=constellationPeers[constellationState.optString("leaderId")]?.let { JSONObject(it.toString()) }
            if(leaderPeer!=null) Thread {
                runCatching {
                    val host=leaderPeer.optString("host");val port=leaderPeer.optInt("port",0)
                    if(host.isNotBlank()&&port in 1..65535) {
                        val payload=JSONObject().put("room",room).put("id",id).put("member",member)
                        val connection=URL("http://$host:$port/api/constellation/member").openConnection() as HttpURLConnection
                        connection.connectTimeout=1500;connection.readTimeout=1500;connection.requestMethod="POST";connection.doOutput=true
                        connection.setRequestProperty("Content-Type","application/json")
                        connection.outputStream.use { it.write(payload.toString().toByteArray(Charsets.UTF_8)) }
                        connection.inputStream.close();connection.disconnect()
                    }
                }
            }.apply { name="constellation-member-forward";isDaemon=true;start() }
        }
        result
    }

    /** Terrain control is sent to the elected room leader; it replicates only the compact mission clock/state. */
    private fun publishConstellationTerrain(mission: JSONObject) {
        val destination = synchronized(constellationLock) {
            loadConstellationState()
            if (constellationState.optString("room").isBlank()) return
            val leaderId = constellationState.optString("leaderId")
            if (leaderId.isBlank() || leaderId == constellationLocalId) null
            else constellationPeers[leaderId]?.let { JSONObject(it.toString()) }
        }
        if (destination == null) {
            updateConstellation(JSONObject().put("terrainMission", mission).toString())
            return
        }
        Thread {
            runCatching {
                val host = destination.optString("host")
                val peerPort = destination.optInt("port", 0)
                if (host.isBlank() || peerPort !in 1..65535) return@runCatching
                val connection = URL("http://$host:$peerPort/api/constellation").openConnection() as HttpURLConnection
                connection.connectTimeout = 1500
                connection.readTimeout = 1500
                connection.requestMethod = "POST"
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json")
                val payload = JSONObject().put("terrainMission", mission).toString()
                connection.outputStream.use { it.write(payload.toByteArray(Charsets.UTF_8)) }
                connection.inputStream.close()
                connection.disconnect()
            }
        }.apply { name = "constellation-terrain-control"; isDaemon = true; start() }
    }

    /** Keep a navigation/look command in room state so every projector follows the same sky target. */
    private fun publishConstellationTarget(target: JSONObject) {
        val destination = synchronized(constellationLock) {
            loadConstellationState()
            if (constellationState.optString("room").isBlank()) return
            val leaderId = constellationState.optString("leaderId")
            if (leaderId.isBlank() || leaderId == constellationLocalId) null
            else constellationPeers[leaderId]?.let { JSONObject(it.toString()) }
        }
        val patch = JSONObject().put("target", target).toString()
        if (destination == null) {
            updateConstellation(patch)
            return
        }
        Thread {
            runCatching {
                val host = destination.optString("host")
                val peerPort = destination.optInt("port", 0)
                if (host.isBlank() || peerPort !in 1..65535) return@runCatching
                val connection = URL("http://$host:$peerPort/api/constellation").openConnection() as HttpURLConnection
                connection.connectTimeout = 1500
                connection.readTimeout = 1500
                connection.requestMethod = "POST"
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json")
                connection.outputStream.use { it.write(patch.toByteArray(Charsets.UTF_8)) }
                connection.inputStream.close()
                connection.disconnect()
            }
        }.apply { name = "constellation-target-control"; isDaemon = true; start() }
    }

    /** Keep projector alignment-pattern mode in sync across every member of the room. */
    private fun publishConstellationAlignment(on: Boolean) {
        val destination = synchronized(constellationLock) {
            loadConstellationState()
            if (constellationState.optString("room").isBlank()) return
            val leaderId = constellationState.optString("leaderId")
            if (leaderId.isBlank() || leaderId == constellationLocalId) null
            else constellationPeers[leaderId]?.let { JSONObject(it.toString()) }
        }
        val patch = JSONObject().put("alignment", JSONObject().put("on", on)).toString()
        if (destination == null) {
            updateConstellation(patch)
            return
        }
        Thread {
            runCatching {
                val host = destination.optString("host")
                val peerPort = destination.optInt("port", 0)
                if (host.isBlank() || peerPort !in 1..65535) return@runCatching
                val connection = URL("http://$host:$peerPort/api/constellation").openConnection() as HttpURLConnection
                connection.connectTimeout = 1500
                connection.readTimeout = 1500
                connection.requestMethod = "POST"
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json")
                connection.outputStream.use { it.write(patch.toByteArray(Charsets.UTF_8)) }
                connection.inputStream.close()
                connection.disconnect()
            }
        }.apply { name = "constellation-alignment-control"; isDaemon = true; start() }
    }

    private fun startConstellationHeartbeat() {
        if(constellationHeartbeatStarted)return
        constellationHeartbeatStarted=true
        Thread {
            while(!Thread.currentThread().isInterrupted) {
                runCatching { constellationHeartbeat() }
                try { Thread.sleep(1_200L) } catch (_:InterruptedException) { Thread.currentThread().interrupt() }
            }
        }.apply { name="constellation-heartbeat";isDaemon=true;start() }
    }

    private fun constellationHeartbeat() {
        if(constellationLocalId.isBlank())return
        val state=synchronized(constellationLock) {
            loadConstellationState()
            if(!constellationState.optString("room").matches(Regex("[a-z0-9][a-z0-9_-]{1,31}")))return
            val now=System.currentTimeMillis()
            val members=constellationState.optJSONObject("members")?:JSONObject()
            constellationPeers.entries.removeIf { now-it.value.optLong("seenAt",0L)>8_000L }
            val own=members.optJSONObject(constellationLocalId)?:JSONObject()
            members.put(constellationLocalId,withProvisionalProjectorOrientation(own, android.os.Build.MODEL)
                .put("model",android.os.Build.MODEL).put("seenAt",now))
            // A peer beacon proves the device is present even when its saved pose
            // has not changed recently and it has no reason to POST calibration.
            for ((peerId, peer) in constellationPeers) {
                if (now-peer.optLong("seenAt",0L)<=8_000L) {
                    val member=members.optJSONObject(peerId)
                    if (member!=null) member.put("seenAt",now)
                }
            }
            val ids=members.keys().asSequence().filter { id -> id==constellationLocalId||constellationPeers.containsKey(id) }.sorted().toList()
            val preferred=constellationState.optString("leaderId")
            val preferredMember=members.optJSONObject(preferred)
            val leaderAlive=preferred==constellationLocalId||constellationPeers.containsKey(preferred)||
                (preferredMember!=null&&now-preferredMember.optLong("seenAt",0L)<=12_000L)
            val leader=if(leaderAlive&&preferred.isNotBlank())preferred else ids.firstOrNull()?:constellationLocalId
            constellationState.put("members",members).put("leaderId",leader)
            if(leader==constellationLocalId) {
                constellationState.put("scene",constellationState.optString("scene").ifBlank { "sky" })
                    .put("epochMs",sleepGuide.skyTimeMillis()).put("playbackRate",SkyTime.rate())
                    .put("epochReceivedAt",now).put("revision",constellationState.optLong("revision")+1)
                    .put("updatedAt",now)
                saveConstellationState()
                JSONObject(constellationState.toString())
            } else {
                saveConstellationState()
                JSONObject(constellationState.toString())
            }
        }
        val leaderId=state.optString("leaderId")
        if(leaderId==constellationLocalId) {
            scheduleApplyConstellationState(state)
            replicateConstellation(state)
        } else {
            scheduleApplyConstellationState(state)
            val peer=constellationPeers[leaderId]
            if(peer!=null)postConstellationMember(peer,state)
        }
    }

    /** Apply the user's known HY300/HY320 placement until a phone sensor replaces it. */
    private fun withProvisionalProjectorOrientation(current: JSONObject, model: String): JSONObject {
        if (current.optString("role").isNotBlank() && current.optString("role") != "unassigned") return current
        val currentPose = current.optJSONObject("pose")
        val currentSource = currentPose?.optString("headingSource")?.ifBlank { null }
            ?: current.optString("headingSource")
        if (currentSource == "magnetometer+imu" || currentSource == "front-reference") return current
        val assumption = when {
            model.contains("HY300", ignoreCase = true) -> Triple("front", 180.0, "south")
            model.contains("HY320", ignoreCase = true) -> Triple("side", 270.0, "west")
            else -> return current
        }
        val (role, heading, direction) = assumption
        val source = "user-assumed-projector-model"
        val result = JSONObject(current.toString())
        result.put("role", role)
            .put("heading", heading)
            .put("headingSource", source)
            .put("orientationAssumption", direction)
            .put("autoRegistered", true)
            .put("pose", JSONObject()
                .put("headingDegrees", heading)
                .put("surfaceNormalAltitudeDegrees", 0.0)
                .put("headingSource", source)
                .put("absolute", false))
        return result
    }

    private fun postConstellationMember(peer:JSONObject,state:JSONObject) {
        runCatching {
            val host=peer.optString("host");val peerPort=peer.optInt("port",0)
            val member=state.optJSONObject("members")?.optJSONObject(constellationLocalId)?:return
            val body=JSONObject().put("room",state.optString("room")).put("id",constellationLocalId).put("member",member)
            val connection=URL("http://$host:$peerPort/api/constellation/member").openConnection() as HttpURLConnection
            connection.connectTimeout=800;connection.readTimeout=800;connection.requestMethod="POST";connection.doOutput=true
            connection.setRequestProperty("Content-Type","application/json")
            connection.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            connection.inputStream.close();connection.disconnect()
        }
    }

    private fun replicateConstellation(state: JSONObject) {
        val peers = constellationPeers.values.map { JSONObject(it.toString()) }
        for (peer in peers) {
            val host = peer.optString("host")
            val port = peer.optInt("port", 0)
            if (host.isBlank() || port !in 1..65535) continue
            runCatching {
                val connection = URL("http://$host:$port/api/constellation/replica").openConnection() as HttpURLConnection
                connection.connectTimeout = 700
                connection.readTimeout = 700
                connection.requestMethod = "POST"
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json")
                connection.outputStream.use { it.write(state.toString().toByteArray(Charsets.UTF_8)) }
                connection.inputStream.close()
                connection.disconnect()
            }
        }
    }

    private fun acceptConstellationReplica(body: String): JSONObject = synchronized(constellationLock) {
        val incoming = JSONObject(body)
        val room = incoming.optString("room")
        if (room.isNotBlank() && !room.matches(Regex("[a-z0-9][a-z0-9_-]{1,31}"))) return@synchronized JSONObject().put("error", "invalid room")
        loadConstellationState()
        val currentRoom = constellationState.optString("room")
        val incomingTime = incoming.optLong("updatedAt", 0L)
        if (room.isBlank()) {
            if (currentRoom.isBlank()) return@synchronized JSONObject().put("ok", true).put("revision", constellationState.optLong("revision"))
            val currentLeader = constellationState.optString("leaderId")
            val authorizedReset = incoming.optString("resetFrom") == currentLeader && incomingTime >= constellationState.optLong("updatedAt", 0L)
            if (!authorizedReset) return@synchronized JSONObject().put("ok", false).put("reason", "unauthorized_or_stale_room_reset")
            constellationState = JSONObject(incoming.toString()).put("revision", maxOf(incoming.optLong("revision"), constellationState.optLong("revision")) + 1)
                .put("updatedAt", maxOf(System.currentTimeMillis(), incomingTime))
            saveConstellationState()
            scheduleApplyConstellationState(constellationState)
            return@synchronized JSONObject().put("ok", true).put("revision", constellationState.optLong("revision"))
        }
        if (currentRoom.isNotEmpty() && currentRoom != room) return@synchronized JSONObject().put("ok", false).put("reason", "different_room")
        val incomingLeader=incoming.optString("leaderId")
        val currentLeader=constellationState.optString("leaderId")
        val sameLeader=incomingLeader.isNotBlank()&&incomingLeader==currentLeader
        val currentLeaderSeen=constellationState.optJSONObject("members")?.optJSONObject(currentLeader)?.optLong("seenAt",0L)?:0L
        val currentLeaderExpired=currentLeader.isNotBlank()&&currentLeader!=constellationLocalId&&
            !constellationPeers.containsKey(currentLeader)&&System.currentTimeMillis()-currentLeaderSeen>12_000L
        // Lower IDs win simultaneous elections; a higher ID can replace a leader
        // only after that leader's lease expires and discovery no longer sees it.
        val electedLeaderChange=incomingLeader.isNotBlank()&&incomingLeader!=currentLeader&&
            (currentLeader.isBlank()||incomingLeader<currentLeader||currentLeaderExpired)
        if (currentRoom.isEmpty() || sameLeader && incomingTime >= constellationState.optLong("updatedAt", 0L) || electedLeaderChange) {
            val previousLocalMember=constellationState.optJSONObject("members")?.optJSONObject(constellationLocalId)
            constellationState = JSONObject(incoming.toString()).put("revision", maxOf(incoming.optLong("revision"), constellationState.optLong("revision")) + 1)
                .put("updatedAt", maxOf(System.currentTimeMillis(), incomingTime))
            val members=constellationState.optJSONObject("members")?:JSONObject()
            if(!members.has(constellationLocalId)) {
                members.put(constellationLocalId, previousLocalMember?.let { JSONObject(it.toString()) }
                    ?: JSONObject().put("role","unassigned").put("autoRegistered",true))
            }
            members.optJSONObject(constellationLocalId)?.put("seenAt",System.currentTimeMillis())
            constellationState.put("members",members)
            if (incoming.has("epochMs")) constellationState.put("epochReceivedAt", System.currentTimeMillis())
            saveConstellationState()
            scheduleApplyConstellationState(constellationState)
        }
        JSONObject().put("ok", true).put("revision", constellationState.optLong("revision"))
    }

    private fun applyConstellationState(state: JSONObject) {
        state.optJSONObject("terrainMission")?.let(TerrainMission::applySharedState)
        val leaderId=state.optString("leaderId")
        if(leaderId.isBlank())return
        val scene=state.optString("scene")
        if(scene=="sky"&&scene!=lastConstellationSceneApplied) {
            lastConstellationSceneApplied=scene
            sleepGuide.skyNow()
        }
        val alignment=state.optJSONObject("alignment")
        if(alignment!=null) {
            val serializedAlignment=alignment.toString()
            if(serializedAlignment!=lastConstellationAlignmentApplied) {
                lastConstellationAlignmentApplied=serializedAlignment
                sleepGuide.setAlignPattern(alignment.optBoolean("on",false))
            }
        }
        val target = state.optJSONObject("target")
        if (target != null) {
            val serializedTarget = target.toString()
            if (serializedTarget != lastConstellationTargetApplied) {
                val applied = when (target.optString("type")) {
                    "clear" -> { sleepGuide.clearLook(); true }
                    "offset" -> { sleepGuide.setLookOffset(target.optDouble("yaw", 0.0), target.optDouble("pitch", 0.0)); true }
                    "radec" -> sleepGuide.lookAtRaDec(target.optDouble("ra", Double.NaN), target.optDouble("dec", Double.NaN))
                    "name" -> {
                        val name = target.optString("name")
                        sleepGuide.lookAtStar(name) || sleepGuide.lookAtCons(name)
                    }
                    else -> false
                }
                if (applied) lastConstellationTargetApplied = serializedTarget
            }
        }
        val members=state.optJSONObject("members")
        val localMember=members?.optJSONObject(constellationLocalId)
        val pose=localMember?.optJSONObject("pose")
        val heading=pose?.optDouble("headingDegrees",Double.NaN)?:Double.NaN
        val explicitFrontId=state.optString("frontId")
        val explicitFront=members?.optJSONObject(explicitFrontId)
        val frontHeading=run {
            val candidates=if(explicitFront?.optString("role")=="front") listOf(explicitFront) else members?.keys()?.asSequence()?.toList()?.sorted()?.mapNotNull { id ->
                members.optJSONObject(id)?.takeIf { it.optString("role")=="front" }
            } ?: emptyList()
            candidates.asSequence().mapNotNull { member ->
                val frontPose=member.optJSONObject("pose")
                val value=frontPose?.optDouble("headingDegrees",Double.NaN)?:member.optDouble("heading",Double.NaN)
                value.takeIf { it.isFinite() }
            }.firstOrNull()?:Double.NaN
        }
        val yawOffset=if(heading.isFinite()&&frontHeading.isFinite())
            ((heading-frontHeading+540.0)%360.0)-180.0 else Double.NaN
        val viewport=localMember?.optJSONObject("viewport")
        if(viewport!=null) {
            val dir=viewport.optString("dir","F")
            val surface=viewport.optString("surface",localMember.optString("role","front"))
            val quadJson=viewport.optJSONArray("quad")
            if(dir in setOf("F","B","L","R","U") && surface in setOf("front","side","ceiling") && quadJson?.length()==8) {
                val quad=FloatArray(8) { quadJson.optDouble(it,Double.NaN).toFloat() }
                if(quad.all { it.isFinite()&&it in -0.05f..1.05f }) {
                    val orientedDir=when { surface=="ceiling"->"U";yawOffset.isFinite()->"F";else->dir }
                    val localYaw=if(surface!="ceiling"&&yawOffset.isFinite())yawOffset else viewport.optDouble("yawOffsetDegrees",0.0)
                    sleepGuide.setAlign("window",listOf(institute.castalia.atlas.player.sky.StarField3D.SkyWindow(quad,orientedDir,surface,localYaw)))
                }
            }
        }
        val surfaceAltitude=pose?.optDouble("surfaceNormalAltitudeDegrees",Double.NaN)?:Double.NaN
        val pitch=pose?.optDouble("pitchDegrees",Double.NaN)?:Double.NaN
        val altitude=if(surfaceAltitude.isFinite())kotlin.math.abs(surfaceAltitude)else kotlin.math.abs(pitch)
        val cameraHeading=if(localMember?.optString("role")=="ceiling"&&frontHeading.isFinite())frontHeading else heading
        if(cameraHeading.isFinite()&&altitude.isFinite())sleepGuide.setSkyCameraPose(cameraHeading,altitude.coerceIn(0.0,90.0))
        if(leaderId!=constellationLocalId&&state.has("epochMs")) {
            val rate=state.optDouble("playbackRate",1.0).coerceIn(-1000.0,1000.0)
            val age=(System.currentTimeMillis()-state.optLong("epochReceivedAt",System.currentTimeMillis())).coerceAtLeast(0L)
            val epoch=(state.optDouble("epochMs")+age*rate).toLong()
            sleepGuide.setSkyTimeMillis(epoch)
            sleepGuide.setTimeScale(rate.toFloat())
        }
    }

    private fun scheduleApplyConstellationState(state: JSONObject) {
        val snapshot=JSONObject(state.toString())
        val room=snapshot.optString("room")
        val revision=snapshot.optLong("revision")
        android.os.Handler(android.os.Looper.getMainLooper()).post {
            val stillCurrent=synchronized(constellationLock) {
                loadConstellationState()
                constellationState.optString("room")==room && constellationState.optLong("revision")==revision
            }
            if(stillCurrent)applyConstellationState(snapshot)
        }
    }

    private fun startConstellationDiscovery(context: Context) {
        if (constellationDiscoveryStarted) return
        constellationDiscoveryStarted = true
        val manager = context.getSystemService(Context.NSD_SERVICE) as NsdManager
        constellationLocalId = android.provider.Settings.Secure.getString(context.contentResolver, android.provider.Settings.Secure.ANDROID_ID)?.takeLast(8) ?: "device"
        constellationLocalHost = runCatching {
            java.util.Collections.list(java.net.NetworkInterface.getNetworkInterfaces())
                .firstOrNull { it.isUp && !it.isLoopback && it.name.startsWith("wlan") }
                ?.let { nif -> java.util.Collections.list(nif.inetAddresses).firstOrNull { it is java.net.Inet4Address && !it.isLoopbackAddress }?.hostAddress }
                ?: java.util.Collections.list(java.net.NetworkInterface.getNetworkInterfaces())
                    .asSequence().filter { it.isUp && !it.isLoopback }
                    .flatMap { java.util.Collections.list(it.inetAddresses).asSequence() }
                    .firstOrNull { it is java.net.Inet4Address && !it.isLoopbackAddress }?.hostAddress
        }.getOrNull().orEmpty()
        val listener = object : NsdManager.DiscoveryListener {
            override fun onDiscoveryStarted(serviceType: String) = Unit
            override fun onStartDiscoveryFailed(serviceType: String, errorCode: Int) { constellationDiscoveryStarted = false }
            override fun onStopDiscoveryFailed(serviceType: String, errorCode: Int) = Unit
            override fun onDiscoveryStopped(serviceType: String) = Unit
            override fun onServiceFound(serviceInfo: NsdServiceInfo) {
                if (!serviceInfo.serviceName.startsWith("Astrarium-", true)) return
                @Suppress("DEPRECATION")
                manager.resolveService(serviceInfo, object : NsdManager.ResolveListener {
                    override fun onResolveFailed(info: NsdServiceInfo, errorCode: Int) = Unit
                    override fun onServiceResolved(info: NsdServiceInfo) {
                        val host = info.host?.hostAddress ?: return
                        val id = info.serviceName.substringAfter("Astrarium-").substringBefore('.')
                        if (id.isBlank() || id.equals(constellationLocalId, true)) return
                        val model = constellationPeers[id]?.optString("model").orEmpty()
                        constellationPeers.remove(id)
                        val peer=JSONObject().put("id", id).put("host", host).put("port", info.port).put("model", model).put("seenAt", System.currentTimeMillis())
                        constellationPeers[id] = peer
                        Thread { synchronizeConstellationPeer(peer) }.apply { name="constellation-peer-sync";isDaemon=true;start() }
                    }
                })
            }
            override fun onServiceLost(serviceInfo: NsdServiceInfo) {
                constellationPeers.entries.removeIf { it.value.optString("id") == serviceInfo.serviceName.substringAfter("Astrarium-").substringBefore('.') }
            }
        }
        runCatching { manager.discoverServices("_http._tcp.", NsdManager.PROTOCOL_DNS_SD, listener) }
            .onFailure { constellationDiscoveryStarted = false }
        startConstellationBeacon()
        startConstellationHeartbeat()
    }

    /** Broadcast peer hints complement DNS-SD on projectors whose Android NSD cache is asymmetric. */
    private fun startConstellationBeacon() {
        if (constellationBeaconStarted) return
        constellationBeaconStarted = true
        Thread {
            val socket = runCatching { java.net.DatagramSocket(null).apply {
                reuseAddress = true
                broadcast = true
                bind(InetSocketAddress("0.0.0.0", 45789))
                soTimeout = 500
            } }.getOrElse {
                android.util.Log.w("AstrariumPeers", "LAN beacon unavailable: ${it.message}")
                constellationBeaconStarted = false
                return@Thread
            }
            val receiveBuffer = ByteArray(2048)
            var lastSent = 0L
            while (!Thread.currentThread().isInterrupted) {
                val now = System.currentTimeMillis()
                if (now - lastSent >= 2_000L) {
                    val host = constellationLocalHost
                    val id = constellationLocalId
                    if (host.isNotBlank() && id.isNotBlank()) {
                        val bytes = JSONObject().put("service", "astrarium-peer-v1").put("id", id).put("model", android.os.Build.MODEL)
                            .put("host", host).put("port", webPort).toString().toByteArray(Charsets.UTF_8)
                        val addresses = runCatching {
                            java.util.Collections.list(java.net.NetworkInterface.getNetworkInterfaces())
                                .filter { it.isUp && !it.isLoopback && it.name.startsWith("wlan") }
                                .flatMap { nif -> nif.interfaceAddresses.mapNotNull { it.broadcast } }
                        }.getOrDefault(emptyList()).ifEmpty { listOf(InetAddress.getByName("255.255.255.255")) }
                        for (address in addresses.distinct()) runCatching {
                            socket.send(DatagramPacket(bytes, bytes.size, address, 45789))
                        }
                    }
                    lastSent = now
                }
                try {
                    val packet = DatagramPacket(receiveBuffer, receiveBuffer.size)
                    socket.receive(packet)
                    val beacon = runCatching { JSONObject(String(packet.data, packet.offset, packet.length, Charsets.UTF_8)) }.getOrNull()
                    if (beacon?.optString("service") == "astrarium-peer-v1") {
                        val id = beacon.optString("id")
                        val model = beacon.optString("model")
                        val host = beacon.optString("host")
                        val port = beacon.optInt("port")
                        if (id.isNotBlank() && !id.equals(constellationLocalId, true) && host.isNotBlank() && port in 1..65535) {
                            val previous = constellationPeers[id]
                            val changed = previous == null || previous.optString("host") != host || previous.optInt("port") != port
                            constellationPeers[id] = JSONObject().put("id", id).put("host", host).put("port", port).put("model", model).put("seenAt", System.currentTimeMillis())
                            if (changed) {
                                val peer = JSONObject(constellationPeers[id].toString())
                                Thread { synchronizeConstellationPeer(peer) }.apply { name = "constellation-beacon-sync"; isDaemon = true; start() }
                            }
                        }
                    }
                } catch (_: SocketTimeoutException) {
                } catch (e: Exception) {
                    if (!socket.isClosed) android.util.Log.w("AstrariumPeers", "LAN beacon receive failed: ${e.message}")
                    break
                }
            }
            socket.close()
            constellationBeaconStarted = false
        }.apply { name = "constellation-lan-beacon"; isDaemon = true; start() }
    }

    private fun synchronizeConstellationPeer(peer: JSONObject) {
        val host=peer.optString("host");val peerPort=peer.optInt("port",0)
        if(host.isBlank()||peerPort !in 1..65535)return
        runCatching {
            val connection=URL("http://$host:$peerPort/api/constellation").openConnection() as HttpURLConnection
            connection.connectTimeout=900;connection.readTimeout=900
            val remote=connection.inputStream.bufferedReader().use { JSONObject(it.readText()) }
            connection.disconnect()
            val local=synchronized(constellationLock){loadConstellationState();JSONObject(constellationState.toString())}
            val localRoom=local.optString("room");val remoteRoom=remote.optString("room")
            when {
                localRoom.isBlank()&&remoteRoom.matches(Regex("[a-z0-9][a-z0-9_-]{1,31}")) -> acceptConstellationReplica(remote.toString())
                localRoom.isNotBlank()&&remoteRoom.isBlank() -> postConstellationReplica(host,peerPort,local)
                localRoom.isNotBlank()&&localRoom==remoteRoom&&remote.optLong("updatedAt",0L)>local.optLong("updatedAt",0L) -> acceptConstellationReplica(remote.toString())
                localRoom.isNotBlank()&&localRoom==remoteRoom -> postConstellationReplica(host,peerPort,local)
                else -> Unit
            }
        }
    }

    private fun postConstellationReplica(host:String, peerPort:Int, state:JSONObject) {
        runCatching {
            val connection=URL("http://$host:$peerPort/api/constellation/replica").openConnection() as HttpURLConnection
            connection.connectTimeout=900;connection.readTimeout=900;connection.requestMethod="POST";connection.doOutput=true
            connection.setRequestProperty("Content-Type","application/json")
            connection.outputStream.use { it.write(state.toString().toByteArray(Charsets.UTF_8)) }
            connection.inputStream.close();connection.disconnect()
        }
    }

    private fun constellationFile(): File = File(ctx.filesDir, "constellation-room.json")
    private fun loadConstellationState() {
        val file = constellationFile()
        if (file.isFile) runCatching { constellationState = JSONObject(file.readText()) }
    }
    private fun saveConstellationState() {
        runCatching {
            val file = constellationFile()
            val temporary = File(ctx.filesDir, "constellation-room.tmp")
            temporary.writeText(constellationState.toString())
            if (!temporary.renameTo(file)) { file.writeText(constellationState.toString()); temporary.delete() }
        }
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

    private fun crewRoster(): JSONObject {
        val now = System.currentTimeMillis()
        val members = synchronized(crewLock) {
            crewMembers.entries.removeAll { now - it.value.optLong("lastSeen", 0L) > 45_000L }
            crewMembers.values
                .sortedWith(compareBy<JSONObject> { it.optString("role") }.thenBy { it.optString("name") })
                .map { JSONObject(it.toString()) }
        }
        return JSONObject().put("members", JSONArray(members)).put("serverTime", now)
    }

    private fun updateCrewMember(body: String): JSONObject {
        val input = JSONObject(body)
        val id = input.optString("id").take(80)
        val name = input.optString("name").trim().take(24)
        val role = input.optString("role")
        val roles = setOf("captain", "executive", "navigation", "operations", "tactical", "science")
        if (id.isBlank() || name.isBlank() || role !in roles) {
            return JSONObject().put("ok", false).put("error", "A name and valid station are required")
        }
        val now = System.currentTimeMillis()
        val member = synchronized(crewLock) {
            val previous = crewMembers[id]
            JSONObject()
                .put("id", id)
                .put("name", name)
                .put("role", role)
                .put("device", input.optString("device", "Device").take(32))
                .put("joinedAt", previous?.optLong("joinedAt") ?: now)
                .put("lastSeen", now)
                .also { crewMembers[id] = it }
        }
        return JSONObject().put("ok", true).put("member", JSONObject(member.toString()))
    }

    private fun removeCrewMember(body: String): JSONObject {
        val id = JSONObject(body).optString("id").take(80)
        val removed = synchronized(crewLock) { crewMembers.remove(id) != null }
        return JSONObject().put("ok", true).put("removed", removed)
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
        s.optDouble("skyAltitudeKm", 999.0).takeIf { it != 999.0 }
            ?.let { Settings.setSkyAltitudeKm(ctx, it.toFloat()) }
        s.optDouble("skyBottomAz", -1.0).takeIf { it >= 0 }
            ?.let { Settings.setSkyBottomAz(ctx, it.toFloat()) }
        s.optDouble("skyMagLimit", -1.0).takeIf { it >= 0 }
            ?.let { Settings.setSkyMagLimit(ctx, it.toFloat()) }
        if (s.has("cockpitOverlay")) Settings.setCockpitOverlay(ctx, s.getString("cockpitOverlay"))
        s.optInt("speakerVolume", -1).takeIf { it >= 0 }
            ?.let { Settings.setSpeakerVolume(ctx, it) }
        if (s.has("ttsEnginePackage")) {
            val requested = s.optString("ttsEnginePackage", "")
            val installed = requested.isBlank() || installedTtsEngines().any { it.first == requested }
            if (installed) {
                Settings.setTtsEnginePackage(ctx, requested)
                institute.castalia.atlas.player.MainActivity.current?.refreshProjectorTtsEngine()
            }
        }
        if (s.has("rvcTtsServerUrl")) {
            val requested = s.optString("rvcTtsServerUrl", "").trim()
            val valid = requested.isBlank() ||
                ((requested.startsWith("http://") || requested.startsWith("https://")) && requested.length <= 512)
            if (valid) Settings.setRvcTtsServerUrl(ctx, requested)
        }
        if (s.has("rvcTtsServerToken")) {
            val requested = s.optString("rvcTtsServerToken", "").trim()
            if (requested.isNotEmpty() && requested.length <= 256) Settings.setRvcTtsServerToken(ctx, requested)
        }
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
        .put("skyAltitudeKm", Settings.skyAltitudeKm(ctx).toDouble())
        .put("skyBottomAz", Settings.skyBottomAz(ctx).toDouble())
        .put("skyMagLimit", Settings.skyMagLimit(ctx).toDouble())
        .put("skyMirror", Settings.skyMirror(ctx))
        .put("cockpitOverlay", Settings.cockpitOverlay(ctx))
        .put("speakerVolume", Settings.speakerVolume(ctx))
        .put("ttsEnginePackage", Settings.ttsEnginePackage(ctx))
        .put("rvcTtsServerUrl", Settings.rvcTtsServerUrl(ctx))
        .put("rvcTtsServerTokenConfigured", Settings.rvcTtsServerToken(ctx).isNotBlank())
        .put("ttsEngines", JSONArray().apply {
            installedTtsEngines().forEach { (packageName, label) ->
                put(JSONObject().put("package", packageName).put("label", label))
            }
        })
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

    private fun installedTtsEngines(): List<Pair<String, String>> =
        ctx.packageManager.queryIntentServices(
            Intent(android.speech.tts.TextToSpeech.Engine.INTENT_ACTION_TTS_SERVICE),
            0
        ).map { resolve ->
            val service = resolve.serviceInfo
            service.packageName to (resolve.loadLabel(ctx.packageManager)?.toString() ?: service.packageName)
        }.distinctBy { it.first }.sortedBy { it.second.lowercase() }

    private fun status(): JSONObject {
        val now = Calendar.getInstance()
        return JSONObject()
            .put("phase", sleepGuide.phase.name)
            .put("scene", ProjectorScene.current)
            .put("nowMinutes", now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE))
            .put("micLevel", monitor.lastLevel)
            .put("micWatch", monitor.watchFor.name)
            .put("freeBytes", ctx.getExternalFilesDir(null)?.usableSpace ?: 0L)
            .put("appVersion", "0.1.0")
            .put("settings", settingsJson())
    }

    private fun astro(): JSONObject {
        val calendar = SkyTime.calendar()
        val epochMs = calendar.timeInMillis
        val s = Astro.snapshot(calendar)
        return JSONObject()
            .put("epochMs", epochMs)
            .put("moon", JSONObject()
                .put("sign", s.moon.sign)
                .put("phase", s.moonPhase)
                .put("illum", s.moonIllum)
                .put("source", s.moonSource))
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

    private fun usbInfo(): JSONObject {
        val usbManager = ctx.getSystemService(Context.USB_SERVICE) as UsbManager
        val devices = JSONArray()
        for (device in usbManager.deviceList.values) {
            devices.put(JSONObject()
                .put("deviceName", device.deviceName)
                .put("deviceId", device.deviceId)
                .put("vendorId", "0x%04x".format(device.vendorId))
                .put("productId", "0x%04x".format(device.productId))
                .put("manufacturerName", runCatching { device.manufacturerName }.getOrNull())
                .put("productName", runCatching { device.productName }.getOrNull())
                .put("serialNumber", runCatching { device.serialNumber }.getOrNull())
                .put("deviceClass", device.deviceClass)
                .put("deviceSubclass", device.deviceSubclass)
                .put("deviceProtocol", device.deviceProtocol)
                .put("interfaceCount", device.interfaceCount))
        }

        val volumes = JSONArray()
        val storageManager = ctx.getSystemService(Context.STORAGE_SERVICE) as StorageManager
        for (volume in storageManager.storageVolumes.filter { it.isRemovable }) {
            val directory = runCatching { volume.directory }.getOrNull()
            val path = directory?.absolutePath
            val storage = path?.let { java.io.File(it) }
            val state = runCatching { volume.state }.getOrDefault(Environment.MEDIA_UNKNOWN)
            volumes.put(JSONObject()
                .put("description", runCatching { volume.getDescription(ctx) }.getOrNull())
                .put("state", state)
                .put("path", path)
                .put("uuid", runCatching { volume.uuid }.getOrNull())
                .put("removable", volume.isRemovable)
                .put("totalBytes", storage?.totalSpace ?: -1L)
                .put("usableBytes", storage?.usableSpace ?: -1L))
        }
        return JSONObject()
            .put("devices", devices)
            .put("volumes", volumes)
            .put("updatedAt", System.currentTimeMillis())
    }

    private fun telemetry(): JSONObject {
        val tel = sleepGuide.telemetryJson()
        val st = status()
        tel.keys().forEach { k -> st.put(k, tel.get(k)) }
        return st
    }

    private fun alignJson(): JSONObject = sleepGuide.alignState()

    private fun controllerJson(): JSONObject {
        val devices = InputDevice.getDeviceIds().asSequence()
            .mapNotNull(InputDevice::getDevice)
            .filter { it.supportsSource(InputDevice.SOURCE_JOYSTICK) }
            .toList()
        val device = devices.firstOrNull { it.name.contains("thrustmaster", ignoreCase = true) }
            ?: devices.firstOrNull { it.isExternal }
            ?: devices.firstOrNull()
        if (device != null) JoystickState.attach(device.name)
        return JoystickState.toJson()
    }

    private fun remoteController(body: String): JSONObject {
        val s = JSONObject(body)
        val x = s.optDouble("x", Double.NaN)
        val y = s.optDouble("y", Double.NaN)
        if (!x.isFinite() || !y.isFinite()) return JSONObject().put("error", "x and y axes are required")
        val throttle = if (s.has("throttle") && !s.isNull("throttle")) s.optDouble("throttle") else null
        fun readValues(key: String, limit: Int, min: Double, max: Double): List<Float> {
            val input = s.optJSONArray(key) ?: return emptyList()
            return (0 until minOf(input.length(), limit)).mapNotNull { index ->
                val value = input.optDouble(index, Double.NaN)
                if (value.isFinite()) value.coerceIn(min, max).toFloat() else null
            }
        }
        val axes = readValues("axes", 32, -1.0, 1.0)
        val buttons = readValues("buttons", 64, 0.0, 1.0)
        JoystickState.updateRemote(x.toFloat(), y.toFloat(), throttle?.toFloat(), s.optString("id", "Phone Bluetooth gamepad"), axes, buttons)
        return JoystickState.toJson()
    }

    private fun static(uri: String): Response {
        if (uri.startsWith("/trajectory-data/")) {
            val relative = uri.removePrefix("/trajectory-data/")
            if (relative == "catalog.json") {
                val asset = runCatching { ctx.assets.open("trajectories/catalog.json") }.getOrNull()
                    ?: return newFixedLengthResponse(Response.Status.NOT_FOUND, MIME_PLAINTEXT, "trajectory catalog not found")
                val bytes = asset.use(InputStream::readBytes)
                return newFixedLengthResponse(Response.Status.OK, "application/json", bytes.inputStream(), bytes.size.toLong())
            }
            if (!relative.matches(Regex("[a-zA-Z0-9_-]{1,64}/trajectory\\.json"))) {
                return newFixedLengthResponse(Response.Status.NOT_FOUND, MIME_PLAINTEXT, "trajectory not found")
            }
            val asset = runCatching { ctx.assets.open("trajectories/$relative") }.getOrNull()
                ?: return newFixedLengthResponse(Response.Status.NOT_FOUND, MIME_PLAINTEXT, "trajectory not found")
            val bytes = asset.use(InputStream::readBytes)
            return newFixedLengthResponse(Response.Status.OK, "application/json", bytes.inputStream(), bytes.size.toLong())
        }
        if (uri.startsWith("/terrain-data/")) {
            val storageRoot = ctx.getExternalFilesDir(null) ?: ctx.filesDir
            val root = java.io.File(storageRoot, "terrain-data").canonicalFile
            val relative = uri.removePrefix("/terrain-data/")
            if (!isStreamAssetPath(relative, terrain = true)) {
                return newFixedLengthResponse(Response.Status.NOT_FOUND, MIME_PLAINTEXT, "terrain tile not found")
            }
            val file = java.io.File(root, relative).canonicalFile
            if (!file.path.startsWith(root.path + java.io.File.separator)) {
                return newFixedLengthResponse(Response.Status.NOT_FOUND, MIME_PLAINTEXT, "terrain tile not found")
            }
            val response = if (file.isFile) {
                newFixedLengthResponse(Response.Status.OK, "application/octet-stream", java.io.FileInputStream(file), file.length())
            } else {
                val cached = streamedAsset("terrain-data/$relative")
                    ?: return newFixedLengthResponse(Response.Status.NOT_FOUND, MIME_PLAINTEXT, "terrain tile unavailable")
                newFixedLengthResponse(Response.Status.OK, "application/octet-stream", FileInputStream(cached), cached.length())
            }
            if (relative.endsWith(".gz")) response.addHeader("Content-Encoding", "gzip")
            return response
        }
        if (uri.startsWith("/observations/")) {
            val relative = uri.removePrefix("/")
            if (!isStreamAssetPath(relative, terrain = false)) {
                return newFixedLengthResponse(Response.Status.NOT_FOUND, MIME_PLAINTEXT, "observation not found")
            }
            val cached = streamedAsset(relative)
                ?: return newFixedLengthResponse(Response.Status.NOT_FOUND, MIME_PLAINTEXT, "observation unavailable")
            return newFixedLengthResponse(Response.Status.OK, mimeType(relative), FileInputStream(cached), cached.length())
        }
        val path = when {
            uri == "/projector/" -> "projector/index.html"
            uri == "/align" || uri == "/align/" -> "pwa/align.html"
            uri == "/astrology-tour" || uri == "/astrology-tour/" -> "astrology-tour/index.html"
            else -> uri.trimStart('/').ifEmpty { "index.html" }
        }
        val mime = mimeType(path)
        // NanoHTTPD's chunked asset response has emitted invalid Content-Length
        // headers on Android, which browsers reject although curl --http1.0 works.
        val bytes = ctx.assets.open(path).use(InputStream::readBytes)
        return newFixedLengthResponse(
            Response.Status.OK,
            mime,
            bytes.inputStream(),
            bytes.size.toLong()
        ).apply {
            if (path == "pwa/align.html") {
                addHeader("Cache-Control", "no-store, no-cache, must-revalidate")
                addHeader("Pragma", "no-cache")
            }
        }
    }

    private fun mimeType(path: String): String = when (path.substringAfterLast('.')) {
            "html" -> "text/html"
            "js" -> "application/javascript"
            "wasm" -> "application/wasm"
            "css" -> "text/css"
            "svg" -> "image/svg+xml"
            "png" -> "image/png"
            "wav" -> "audio/wav"
            "webmanifest", "json" -> "application/manifest+json"
            else -> "application/octet-stream"
        }

    private fun isStreamAssetPath(path: String, terrain: Boolean): Boolean {
        if (path.isBlank() || path.split('/').any { it.isBlank() || it == "." || it == ".." }) return false
        return if (terrain) {
            path.matches(Regex("[a-z0-9_-]{1,64}/manifest\\.json")) ||
                path.matches(Regex("[a-z0-9_-]{1,64}/[a-zA-Z0-9_-]{1,128}/\\d{1,2}/\\d{1,5}/\\d{1,5}\\.(?:i16|f32)\\.gz"))
        } else path.split('/').all { it.matches(Regex("[A-Za-z0-9._-]{1,128}")) }
    }

    private fun streamedAsset(relative: String): File? {
        val cacheRoot = File(ctx.cacheDir, "streamed-assets")
        val destination = File(cacheRoot, relative).canonicalFile
        if (!destination.path.startsWith(cacheRoot.canonicalPath + File.separator)) return null
        if (destination.isFile) {
            destination.setLastModified(System.currentTimeMillis())
            return destination
        }
        if (!cacheRoot.exists() && !cacheRoot.mkdirs()) return null
        val temp = File.createTempFile("download-", ".part", cacheRoot)
        try {
            val connection = (URL("https://astrarium.castalia.institute/lcars/$relative").openConnection() as HttpURLConnection).apply {
                connectTimeout = 12_000
                readTimeout = 45_000
                setRequestProperty("Accept-Encoding", "identity")
            }
            try {
                if (connection.responseCode != HttpURLConnection.HTTP_OK) return null
                destination.parentFile?.mkdirs()
                connection.inputStream.use { input -> FileOutputStream(temp).use(input::copyTo) }
            } finally {
                connection.disconnect()
            }
            if (!temp.renameTo(destination)) {
                temp.copyTo(destination, overwrite = true)
                temp.delete()
            }
            trimStreamCache(cacheRoot, STREAM_CACHE_MAX_BYTES)
            return destination.takeIf { it.isFile }
        } catch (_: Exception) {
            return null
        } finally {
            temp.delete()
        }
    }

    private fun trimStreamCache(root: File, maxBytes: Long) {
        val files = root.walkTopDown().filter { it.isFile && it.extension != "part" }.sortedBy { it.lastModified() }.toList()
        var total = files.sumOf { it.length() }
        for (file in files) {
            if (total <= maxBytes) break
            total -= file.length()
            file.delete()
        }
    }

}
