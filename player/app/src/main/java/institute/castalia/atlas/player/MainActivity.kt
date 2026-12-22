package institute.castalia.atlas.player

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.drawable.ColorDrawable
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.projection.MediaProjectionManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.view.Gravity
import android.view.KeyEvent
import android.view.InputDevice
import android.view.MotionEvent
import android.view.PixelCopy
import android.view.View
import android.view.WindowManager
import android.webkit.WebView
import institute.castalia.nautilusgl.WebSceneView
import institute.castalia.nautilusgl.CelestialWorld
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.TextView
import android.widget.Toast
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.PlayerView
import institute.castalia.atlas.player.audio.AudioMonitor
import institute.castalia.atlas.player.data.ContentSeeder
import institute.castalia.atlas.player.data.AppDatabase
import institute.castalia.atlas.player.server.ParentServer
import institute.castalia.atlas.player.server.MdnsResponder
import institute.castalia.atlas.player.sleep.SleepGuide
import institute.castalia.atlas.player.sky.ProjectorSensors
import institute.castalia.atlas.player.sky.JoystickState
import institute.castalia.atlas.player.sky.SkyView
import institute.castalia.atlas.player.sky.FireworksView
import institute.castalia.atlas.player.audio.FireworksMusic
import institute.castalia.atlas.player.sky.StarField3D
import institute.castalia.atlas.player.voice.VoiceControl
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.CompletableFuture
import java.util.concurrent.TimeUnit
import java.util.concurrent.ConcurrentHashMap
import org.json.JSONObject
import kotlin.concurrent.thread

private const val REMOTE_RVC_ENGINE = "__remote_rvc__"
private const val AIRPLAY_CAPTURE_REQUEST = 17402
private val PICARD_TTS_ENGINE_PACKAGES = setOf(
    "institute.castalia.picardtts",
    "org.woheller69.ttsengine"
)

class MainActivity : Activity() {
    companion object {
        @Volatile var current: MainActivity? = null
            private set
    }

    private lateinit var db: AppDatabase
    private lateinit var player: ExoPlayer
    private lateinit var sleepGuide: SleepGuide
    private lateinit var monitor: AudioMonitor
    private lateinit var skyView: SkyView
    private lateinit var starField: StarField3D
    private lateinit var playerView: PlayerView
    private var terrainView: WebView? = null
    private var terrainLayer: View? = null
    private lateinit var projectorRoot: FrameLayout
    private lateinit var hubbleView: HubbleProjectorView
    private lateinit var fireworksView: FireworksView
    private val fireworksMusic = FireworksMusic()
    private lateinit var amberOverlay: View
    private lateinit var clock: TextView
    private lateinit var setupQr: SetupQrView
    private var terrainShown = false
    private var displayedProjectorScene = "stars"
    private var speechRecognizer: SpeechRecognizer? = null
    private var textToSpeech: TextToSpeech? = null
    private var ttsReady = false
    private var ttsInitStatus = TextToSpeech.ERROR
    private var ttsLanguageStatus = TextToSpeech.LANG_NOT_SUPPORTED
    private var ttsVoicePollAttempts = 0
    private var activeTtsEnginePackage = ""
    private var pendingTtsMessage: String? = null
    private val tourSpeechCallbacks = ConcurrentHashMap<String, () -> Unit>()
    private val tourSynthesisFiles = ConcurrentHashMap<String, File>()
    private val tourSynthesisResults = ConcurrentHashMap<String, CompletableFuture<File>>()
    private var remoteVoicePlayer: MediaPlayer? = null
    @Volatile private var remoteVoiceGeneration = 0L
    private val remoteVoiceExecutor = Executors.newSingleThreadExecutor()
    private val remoteGamepadKeys = intArrayOf(
        KeyEvent.KEYCODE_DPAD_CENTER, KeyEvent.KEYCODE_ENTER,
        0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
        KeyEvent.KEYCODE_DPAD_UP, KeyEvent.KEYCODE_DPAD_DOWN,
        KeyEvent.KEYCODE_DPAD_LEFT, KeyEvent.KEYCODE_DPAD_RIGHT
    )
    private var remoteGamepadPressed = BooleanArray(remoteGamepadKeys.size)
    private var mirrorCaptureInFlight = false
    private var airplayStartPending = false
    private var kioskLockActive = false

    private val handler = Handler(Looper.getMainLooper())

    private val clockTick = object : Runnable {
        override fun run() {
            clock.visibility =
                if (sleepGuide.phase == SleepGuide.Phase.DARK || institute.castalia.atlas.player.sky.TerrainMission.state().optBoolean("running")) View.INVISIBLE else View.VISIBLE
            clock.text = SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date())
            handler.postDelayed(this, 30_000L)
        }
    }

    private val skyTick = object : Runnable {
        override fun run() {
            if (skyView.visibility == View.VISIBLE) skyView.invalidate()
            handler.postDelayed(this, 2_000L)
        }
    }

    private val mirrorTick = object : Runnable {
        override fun run() {
            if (!ParentServer.externalScreenCaptureActive() && !mirrorCaptureInFlight && window.decorView.width > 0 && window.decorView.height > 0) {
                mirrorCaptureInFlight = true
                val frame = Bitmap.createBitmap(window.decorView.width, window.decorView.height, Bitmap.Config.ARGB_8888)
                PixelCopy.request(window, frame, { result ->
                    try {
                        if (result == PixelCopy.SUCCESS) {
                            val maxWidth = 960
                            val scaled = if (frame.width > maxWidth) {
                                Bitmap.createScaledBitmap(frame, maxWidth, (frame.height * maxWidth.toFloat() / frame.width).toInt(), true)
                            } else frame
                            val bytes = java.io.ByteArrayOutputStream()
                            scaled.compress(Bitmap.CompressFormat.JPEG, 78, bytes)
                            ParentServer.publishScreenFrame(bytes.toByteArray())
                            if (scaled !== frame) scaled.recycle()
                        }
                    } finally {
                        frame.recycle()
                        mirrorCaptureInFlight = false
                    }
                }, handler)
            }
            handler.postDelayed(this, if (ParentServer.fastScreenCaptureRequested()) 125L else 1_000L)
        }
    }

    private val remoteJoystickTick = object : Runnable {
        override fun run() {
            val (x, y, remoteActive) = JoystickState.remoteAxes()
            if (remoteActive) {
                val buttons = JoystickState.toJson().optJSONArray("buttons")
                for (index in remoteGamepadKeys.indices) {
                    val pressed = (buttons?.optDouble(index, 0.0) ?: 0.0) >= 0.5
                    if (pressed != remoteGamepadPressed[index] && remoteGamepadKeys[index] != 0) {
                        val key = remoteGamepadKeys[index]
                        if (pressed) onKeyDown(key, KeyEvent(KeyEvent.ACTION_DOWN, key))
                        else onKeyUp(key, KeyEvent(KeyEvent.ACTION_UP, key))
                    }
                    remoteGamepadPressed[index] = pressed
                }
                sleepGuide.setTimeScale(1f + JoystickState.toJson().optDouble("throttle", 0.0).toFloat() * 9f)
                if (sleepGuide.phase == SleepGuide.Phase.SKY) skyView.setJoystickAxes(x, y)
            } else if (JoystickState.consumeRemoteExpiry()) {
                for (index in remoteGamepadPressed.indices) {
                    if (remoteGamepadPressed[index] && remoteGamepadKeys[index] != 0) {
                        val key = remoteGamepadKeys[index]
                        onKeyUp(key, KeyEvent(KeyEvent.ACTION_UP, key))
                    }
                    remoteGamepadPressed[index] = false
                }
                sleepGuide.setTimeScale(1f)
                if (sleepGuide.phase == SleepGuide.Phase.SKY) skyView.setJoystickAxes(0f, 0f)
            }
            handler.postDelayed(this, 50L)
        }
    }

    private val projectorSensorTick = object : Runnable {
        override fun run() {
            skyView.updateProjectorSensors(ProjectorSensors.read())
            handler.postDelayed(this, 200L)
        }
    }

    private val monitorSync = object : Runnable {
        override fun run() {
            monitor.watchFor = when (sleepGuide.phase) {
                SleepGuide.Phase.DARK -> AudioMonitor.WatchFor.DARK
                SleepGuide.Phase.SOOTHE -> AudioMonitor.WatchFor.SOOTHE
                else -> AudioMonitor.WatchFor.NONE
            }
            handler.postDelayed(this, 5_000L)
        }
    }

    private val terrainTick = object : Runnable {
        override fun run() {
            if (!::sleepGuide.isInitialized) return
            if (ProjectorScene.current == "mission") {
                if (starField.hasMissionTarget && displayedProjectorScene != "mission") showMissionProjectorSurface()
                handler.postDelayed(this, 150L)
                return
            }
            if (displayedProjectorScene == "mission") {
                displayedProjectorScene = "stars"
                onPhaseChanged(sleepGuide.phase, playerView, starField)
            }
            if (ProjectorScene.current == "hubble") {
                if (displayedProjectorScene != "hubble") showHubbleProjector()
                handler.postDelayed(this, 150L)
                return
            }
            if (ProjectorScene.current == "fireworks") {
                if (displayedProjectorScene != "fireworks") showFireworksProjector()
                handler.postDelayed(this, 150L)
                return
            }
            if (displayedProjectorScene == "fireworks") {
                displayedProjectorScene = "stars"
                fireworksMusic.stop()
                fireworksView.stop()
                onPhaseChanged(sleepGuide.phase, playerView, starField)
            }
            if (displayedProjectorScene == "hubble") {
                displayedProjectorScene = "stars"
                if (institute.castalia.atlas.player.sky.TerrainMission.state().optBoolean("running")) showTerrainProjector()
                else onPhaseChanged(sleepGuide.phase, playerView, starField)
            }
            val active = institute.castalia.atlas.player.sky.TerrainMission.state().optBoolean("running")
            if (active != terrainShown) {
                terrainShown = active
                if (active) showTerrainProjector()
                else onPhaseChanged(sleepGuide.phase, playerView, starField)
            }
            handler.postDelayed(this, 150L)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        current = this

        val root = FrameLayout(this)
        projectorRoot = root
        playerView = PlayerView(this)
        playerView.useController = false
        root.addView(playerView, FrameLayout.LayoutParams(-1, -1))

        skyView = SkyView(this)
        skyView.visibility = View.INVISIBLE
        root.addView(skyView, FrameLayout.LayoutParams(-1, -1))

        starField = StarField3D(this)
        starField.visibility = View.INVISIBLE
        root.addView(starField, FrameLayout.LayoutParams(-1, -1))

        hubbleView = HubbleProjectorView(this)
        hubbleView.visibility = View.INVISIBLE
        root.addView(hubbleView, FrameLayout.LayoutParams(-1, -1))

        fireworksView = FireworksView(this)
        fireworksView.visibility = View.INVISIBLE
        root.addView(fireworksView, FrameLayout.LayoutParams(-1, -1))

        amberOverlay = View(this)
        amberOverlay.background = ColorDrawable(Color.argb(Settings.amberAlpha(this), 242, 178, 92))
        root.addView(amberOverlay, FrameLayout.LayoutParams(-1, -1))

        clock = TextView(this).apply {
            setTextColor(0xFFF2B25C.toInt())
            textSize = 22f
            setPadding(0, 48, 48, 0)
        }
        root.addView(clock, FrameLayout.LayoutParams(-2, -2, Gravity.TOP or Gravity.END))

        setupQr = SetupQrView(this).apply { visibility = View.GONE }
        root.addView(setupQr, FrameLayout.LayoutParams(-1, -1))

        setContentView(root)

        WindowCompat.setDecorFitsSystemWindows(window, false)
        WindowInsetsControllerCompat(window, root).apply {
            hide(WindowInsetsCompat.Type.systemBars())
            systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        }
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        db = AppDatabase.get(this)
        configureTextToSpeech()
        if (SpeechRecognizer.isRecognitionAvailable(this) && SpeechRecognizer.isOnDeviceRecognitionAvailable(this)) {
            speechRecognizer = SpeechRecognizer.createOnDeviceSpeechRecognizer(this).apply {
                setRecognitionListener(object : RecognitionListener {
                    override fun onReadyForSpeech(params: Bundle?) = Unit
                    override fun onBeginningOfSpeech() = Unit
                    override fun onRmsChanged(rmsdB: Float) = Unit
                    override fun onBufferReceived(buffer: ByteArray?) = Unit
                    override fun onEndOfSpeech() = Unit
                    override fun onError(error: Int) { speak("I didn't catch that. Try again.") }
                    override fun onResults(results: Bundle?) {
                        val phrase = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty()
                        if (phrase.isBlank()) {
                            speak("I didn't catch that. Try again.")
                            return
                        }
                        val result = VoiceControl(this@MainActivity, sleepGuide).handle(phrase)
                        speak(replyFor(result))
                    }
                    override fun onPartialResults(partialResults: Bundle?) = Unit
                    override fun onEvent(eventType: Int, params: Bundle?) = Unit
                })
            }
        } else {
            android.util.Log.w("AstrariumVoice", "On-device speech recognition is unavailable")
        }
        player = ExoPlayer.Builder(this).build()
        playerView.player = player

        thread {
            ContentSeeder(this, db).sync()
        }

        sleepGuide = SleepGuide(this, window, amberOverlay, skyView, starField, db, player) { phase ->
            runOnUiThread { onPhaseChanged(phase, playerView, starField) }
        }
        sleepGuide.showLiveSky()
        if (!starField.isWindowAligned()) sleepGuide.setAlignPattern(true)
        handler.post(clockTick)
        handler.post(monitorSync)

        monitor = AudioMonitor(
            onLevel = { },
            onArousal = { sleepGuide.onArousal() },
            onCalm = { sleepGuide.onCalm() }
        )
        if (monitor.hasPermission(this)) {
            monitor.start()
        } else {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 1)
        }

        ParentServer.start(applicationContext, db, sleepGuide, monitor) { message ->
            runOnUiThread { speak(message) }
        }
        val alignHost = SetupQrView.localIpv4()?.takeIf { it.isNotBlank() } ?: ParentServer.localTlsHostName
        starField.setAlignmentQrUrl("https://$alignHost:${ParentServer.secureWebPort}/align?auto=1")
        ParentServer.setAlignPageOpenedListener {
            runOnUiThread {
                if (starField.alignPattern || starField.isWindowAligned()) setupQr.visibility = View.GONE
                else setupQr.showAlignmentTarget()
            }
        }
        ParentServer.setAlignmentSavedListener {
            runOnUiThread { setupQr.visibility = View.GONE }
        }
        ParentServer.setMissionTargetListener { target ->
            runOnUiThread {
                if (target == null) {
                    android.util.Log.i("AstrariumMission", "Clear command reached MainActivity")
                    starField.clearMissionTarget()
                    ProjectorScene.current = "stars"
                    displayedProjectorScene = "stars"
                    if (starField.alignPattern || starField.isWindowAligned()) {
                        setupQr.visibility = View.GONE
                    } else {
                        setupQr.show(SetupQrView.localIpv4(), ParentServer.localTlsHostName) { }
                    }
                    onPhaseChanged(sleepGuide.phase, playerView, starField)
                } else {
                    val started = starField.startMissionTarget(
                        target.optString("name"), target.optDouble("ra", Double.NaN), target.optDouble("dec", Double.NaN),
                        target.optString("surveyUrl").takeIf { it.isNotBlank() }, target.optString("surveyLabel", "Public survey cutout"),
                        target.optDouble("apparentMagnitude", Double.NaN).takeIf { it.isFinite() },
                        target.optDouble("angularSizeArcsec", Double.NaN).takeIf { it.isFinite() },
                        target.optString("angularSizeKind").takeIf { it == "effective" || it == "petrosian" },
                        target.optDouble("surveyFieldArcsec", Double.NaN).takeIf { it.isFinite() },
                        target.optDouble("redshift", Double.NaN).takeIf { it.isFinite() },
                        target.optString("redshiftKind").takeIf { it == "photometric" || it == "spectroscopic" },
                        target.optString("redshiftEstimator").takeIf { it.isNotBlank() },
                        target.optJSONArray("deepFieldQuasars"),
                        target.optDouble("axisRatio", Double.NaN).takeIf { it.isFinite() },
                        target.optDouble("positionAngleDeg", Double.NaN).takeIf { it.isFinite() },
                        target.optDouble("sersicIndex", Double.NaN).takeIf { it.isFinite() },
                        target.optDouble("redshiftLower68", Double.NaN).takeIf { it.isFinite() },
                        target.optDouble("redshiftUpper68", Double.NaN).takeIf { it.isFinite() },
                        target.optString("sourceProject").takeIf { it.isNotBlank() },
                        target.optString("sourceSubjectId").takeIf { it.isNotBlank() },
                        target.optString("sourceImage").takeIf { it.isNotBlank() },
                        target.optString("sourceClassification").takeIf { it.isNotBlank() },
                        target.optString("sourceUrl").takeIf { it.isNotBlank() },
                        surveyFallbackUrl = target.optString("surveyFallbackUrl").takeIf { it.isNotBlank() }
                    )
                    android.util.Log.i("AstrariumMission", "Target ${target.optString("name")} accepted=$started")
                    if (started) {
                        ProjectorScene.current = "mission"
                        showMissionProjectorSurface()
                    }
                }
            }
        }
        MdnsResponder(ParentServer.webPort).start(applicationContext)
        // Unaligned projectors use one alignment screen with a center QR.
        if (starField.alignPattern || starField.isWindowAligned()) setupQr.visibility = View.GONE
        else setupQr.show(SetupQrView.localIpv4(), ParentServer.localTlsHostName) { }
        handler.post(terrainTick)

        if (Settings.kiosk(this)) {
            startLockTask()
            kioskLockActive = true
        }
    }

    private fun onPhaseChanged(phase: SleepGuide.Phase, playerView: PlayerView, starField: StarField3D) {
        if (ProjectorScene.current == "mission" && starField.hasMissionTarget) {
            showMissionProjectorSurface()
            return
        }
        if (starField.hasMissionTarget) starField.clearMissionTarget()
        // The QR setup card is only for first boot. The pattern toggle is also
        // used while alignment is active, so it must never reopen the QR after
        // the window calibration has been saved.
        if (starField.alignPattern) setupQr.visibility = View.GONE
        if (institute.castalia.atlas.player.sky.TerrainMission.state().optBoolean("running")) {
            terrainShown = true
            showTerrainProjector()
            return
        }
        amberOverlay.visibility = View.VISIBLE
        hubbleView.visibility = View.INVISIBLE
        terrainLayer?.visibility = View.INVISIBLE
        val astrologyTour = ProjectorScene.current == "astrology"
        val journey = Settings.skyMode(this) == "journey"
        val showSky = !astrologyTour && (phase == SleepGuide.Phase.SKY || (!journey && Settings.skyDuringMusic(this) &&
            (phase == SleepGuide.Phase.MUSIC || phase == SleepGuide.Phase.FADE)
        ))
        val showJourney = (journey && (phase == SleepGuide.Phase.MUSIC || phase == SleepGuide.Phase.FADE)) ||
            phase == SleepGuide.Phase.JOURNEY || phase == SleepGuide.Phase.LESSONS || starField.alignPattern
        val showStarfield = showJourney || astrologyTour
        if (!showSky) skyView.setJoystickAxes(0f, 0f)
        playerView.visibility = View.INVISIBLE
        skyView.visibility = if (showSky) View.VISIBLE else View.INVISIBLE
        if (astrologyTour) {
            sleepGuide.prepareAstrologyEarthView()
        } else if (showJourney) {
            if (!starField.isRunning) {
                starField.start()
            }
        } else {
            starField.stop()
        }
        starField.visibility = if (showStarfield) View.VISIBLE else View.INVISIBLE
        skyView.animate().cancel()
        starField.animate().cancel()
        if (showSky) {
            if (phase == SleepGuide.Phase.FADE) {
                skyView.animate().alpha(0f)
                    .setDuration(Settings.fadeMinutes(this) * 60_000L).start()
            } else {
                skyView.alpha = 1f
            }
        }
        if (showJourney) {
            if (phase == SleepGuide.Phase.FADE) {
                starField.animate().alpha(0f)
                    .setDuration(Settings.fadeMinutes(this) * 60_000L).start()
            } else {
                starField.alpha = 1f
            }
        } else if (astrologyTour) {
            starField.alpha = 1f
        }
        clock.visibility =
            if (astrologyTour || phase == SleepGuide.Phase.DARK || phase == SleepGuide.Phase.JOURNEY || starField.alignPattern) View.INVISIBLE else View.VISIBLE
    }

    /** Start the projector's built-in AirPlay receiver from Astrarium's control page. */
    fun beginAirplayReceiver() {
        runOnUiThread {
            if (kioskLockActive) {
                runCatching { stopLockTask() }
                kioskLockActive = false
            }
            if (ParentServer.externalScreenCaptureActive()) {
                openAirplayReceiver()
                return@runOnUiThread
            }
            val manager = getSystemService(MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
            airplayStartPending = true
            runCatching { startActivityForResult(manager.createScreenCaptureIntent(), AIRPLAY_CAPTURE_REQUEST) }
                .onFailure {
                    airplayStartPending = false
                    Toast.makeText(this, "Viewfinder capture could not start; opening AirPlay receiver only.", Toast.LENGTH_LONG).show()
                    openAirplayReceiver()
                }
        }
    }

    fun endAirplayReceiver() {
        runOnUiThread {
            airplayStartPending = false
            startService(Intent(this, AirPlayScreenCaptureService::class.java).setAction(AirPlayScreenCaptureService.ACTION_STOP))
            ProjectorScene.current = "stars"
            sleepGuide.skyNow()
            startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP))
        }
    }

    private fun openAirplayReceiver() {
        val intent = Intent().setClassName("com.waxrain.airplaydmr2", "com.waxrain.ui.WaxPlayerSetting")
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP)
        if (packageManager.resolveActivity(intent, 0) == null) {
            ProjectorScene.current = "stars"
            Toast.makeText(this, "The built-in AirPin PRO receiver is not installed.", Toast.LENGTH_LONG).show()
            return
        }
        runCatching { startActivity(intent) }.onFailure {
            ProjectorScene.current = "stars"
            Toast.makeText(this, "Could not open the built-in AirPlay receiver.", Toast.LENGTH_LONG).show()
        }
    }

    @Deprecated("Deprecated in Android, retained for MediaProjection consent result compatibility")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != AIRPLAY_CAPTURE_REQUEST || !airplayStartPending) return
        airplayStartPending = false
        if (resultCode == Activity.RESULT_OK && data != null) {
            val captureIntent = Intent(this, AirPlayScreenCaptureService::class.java).apply {
                action = AirPlayScreenCaptureService.ACTION_START
                putExtra(AirPlayScreenCaptureService.EXTRA_RESULT_CODE, resultCode)
                putExtra(AirPlayScreenCaptureService.EXTRA_RESULT_DATA, data)
            }
            runCatching { startForegroundService(captureIntent) }.onFailure {
                Toast.makeText(this, "Screen viewfinder could not start; opening AirPlay receiver only.", Toast.LENGTH_LONG).show()
            }
        } else {
            Toast.makeText(this, "Screen viewfinder permission was declined; AirPlay can still be used without preview.", Toast.LENGTH_LONG).show()
        }
        openAirplayReceiver()
    }

    private fun showMissionProjectorSurface() {
        displayedProjectorScene = "mission"
        setupQr.visibility = View.GONE
        playerView.visibility = View.INVISIBLE
        skyView.setJoystickAxes(0f, 0f)
        skyView.visibility = View.INVISIBLE
        starField.alpha = 1f
        starField.visibility = View.VISIBLE
        terrainLayer?.visibility = View.INVISIBLE
        hubbleView.visibility = View.INVISIBLE
        amberOverlay.visibility = View.INVISIBLE
        clock.visibility = View.INVISIBLE
    }

    private fun showTerrainProjector() {
        playerView.visibility = View.INVISIBLE
        skyView.visibility = View.INVISIBLE
        starField.stop()
        starField.visibility = View.INVISIBLE
        hubbleView.visibility = View.INVISIBLE
        terrainSurface().visibility = View.VISIBLE
        amberOverlay.visibility = View.INVISIBLE
        clock.visibility = View.INVISIBLE
    }

    private fun showHubbleProjector() {
        displayedProjectorScene = "hubble"
        playerView.visibility = View.INVISIBLE
        skyView.setJoystickAxes(0f, 0f)
        skyView.visibility = View.INVISIBLE
        starField.stop()
        starField.visibility = View.INVISIBLE
        terrainLayer?.visibility = View.INVISIBLE
        hubbleView.visibility = View.VISIBLE
        amberOverlay.visibility = View.INVISIBLE
        clock.visibility = View.INVISIBLE
    }

    private fun showFireworksProjector() {
        displayedProjectorScene = "fireworks"
        setupQr.visibility = View.GONE
        playerView.visibility = View.INVISIBLE
        skyView.setJoystickAxes(0f, 0f)
        skyView.visibility = View.INVISIBLE
        starField.stop()
        starField.visibility = View.INVISIBLE
        terrainLayer?.visibility = View.INVISIBLE
        hubbleView.visibility = View.INVISIBLE
        amberOverlay.visibility = View.INVISIBLE
        clock.visibility = View.INVISIBLE
        fireworksView.visibility = View.VISIBLE
        fireworksView.start()
        fireworksMusic.start()
    }

    override fun onResume() {
        super.onResume()
        (terrainLayer as? WebSceneView)?.resume()
        if (Settings.kiosk(this) && ProjectorScene.current != "airplay" && !kioskLockActive) {
            runCatching { startLockTask() }
            kioskLockActive = true
        }
        handler.post(skyTick)
        handler.post(mirrorTick)
        handler.post(remoteJoystickTick)
        handler.post(projectorSensorTick)
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (sleepGuide.phase == SleepGuide.Phase.SKY) {
            when (keyCode) {
                KeyEvent.KEYCODE_DPAD_LEFT, KeyEvent.KEYCODE_DPAD_RIGHT,
                KeyEvent.KEYCODE_DPAD_UP, KeyEvent.KEYCODE_DPAD_DOWN -> {
                    skyView.setCameraPanKey(keyCode, true)
                    return true
                }
                KeyEvent.KEYCODE_DPAD_CENTER -> {
                    if (event?.repeatCount == 0) skyView.toggleWindowedMode()
                    return true
                }
                KeyEvent.KEYCODE_ENTER -> {
                    if (event?.repeatCount == 0) skyView.resetCamera()
                    return true
                }
            }
        }
        if (keyCode == KeyEvent.KEYCODE_ASSIST || keyCode == KeyEvent.KEYCODE_VOICE_ASSIST ||
            keyCode == KeyEvent.KEYCODE_SEARCH) {
            startLocalVoiceInput()
            return true
        }
        return super.onKeyDown(keyCode, event)
    }

    override fun onKeyUp(keyCode: Int, event: KeyEvent?): Boolean {
        when (keyCode) {
            KeyEvent.KEYCODE_DPAD_LEFT, KeyEvent.KEYCODE_DPAD_RIGHT,
            KeyEvent.KEYCODE_DPAD_UP, KeyEvent.KEYCODE_DPAD_DOWN -> {
                skyView.setCameraPanKey(keyCode, false)
                return true
            }
        }
        return super.onKeyUp(keyCode, event)
    }

    override fun onGenericMotionEvent(event: MotionEvent): Boolean {
        val isController = event.isFromSource(InputDevice.SOURCE_JOYSTICK) ||
            event.isFromSource(InputDevice.SOURCE_GAMEPAD)
        if (event.action == MotionEvent.ACTION_MOVE && isController) {
            val device = event.device
            val horizontal = centeredAxis(event, device, MotionEvent.AXIS_X)
            // Pushing the stick forward (negative Android Y) looks upward.
            val vertical = -centeredAxis(event, device, MotionEvent.AXIS_Y)
            val throttle = normalizedThrottle(event, device)
            JoystickState.update(device?.name ?: "Thrustmaster joystick", horizontal, vertical, throttle)
            if (throttle != null) sleepGuide.setTimeScale(1f + throttle * 9f)
            if (sleepGuide.phase == SleepGuide.Phase.SKY) skyView.setJoystickAxes(horizontal, vertical)
            return true
        }
        return super.onGenericMotionEvent(event)
    }

    private fun centeredAxis(event: MotionEvent, device: InputDevice?, axis: Int): Float {
        val value = event.getAxisValue(axis)
        val flat = device?.getMotionRange(axis, event.source)?.flat ?: 0f
        val magnitude = kotlin.math.abs(value)
        if (magnitude <= flat) return 0f
        return (kotlin.math.sign(value) * ((magnitude - flat) / (1f - flat).coerceAtLeast(0.01f)))
            .coerceIn(-1f, 1f)
    }

    private fun normalizedThrottle(event: MotionEvent, device: InputDevice?): Float? {
        val range = device?.getMotionRange(MotionEvent.AXIS_THROTTLE, event.source) ?: return null
        val span = (range.max - range.min).coerceAtLeast(0.001f)
        return ((event.getAxisValue(MotionEvent.AXIS_THROTTLE) - range.min) / span).coerceIn(0f, 1f)
    }

    override fun onPause() {
        handler.removeCallbacks(skyTick)
        handler.removeCallbacks(mirrorTick)
        handler.removeCallbacks(remoteJoystickTick)
        handler.removeCallbacks(projectorSensorTick)
        skyView.stopCameraPan()
        (terrainLayer as? WebSceneView)?.pause()
        super.onPause()
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<String>,
        grantResults: IntArray
    ) {
        if (requestCode == 1 && grantResults.firstOrNull() == PackageManager.PERMISSION_GRANTED) {
            monitor.start()
        }
    }

    override fun onDestroy() {
        if (current === this) current = null
        handler.removeCallbacks(terrainTick)
        terrainView?.let { view ->
            view.stopLoading()
            view.destroy()
        }
        speechRecognizer?.destroy()
        textToSpeech?.shutdown()
        remoteVoiceGeneration++
        remoteVoicePlayer?.release()
        remoteVoicePlayer = null
        remoteVoiceExecutor.shutdownNow()
        monitor.stop()
        super.onDestroy()
    }

    private fun startLocalVoiceInput() {
        val recognizer = speechRecognizer ?: run {
            speak("Offline speech recognition isn't available on this projector.")
            return
        }
        if (!monitor.hasPermission(this)) {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 2)
            return
        }
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault().toLanguageTag())
            putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
            putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false)
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
        }
        recognizer.startListening(intent)
    }

    private fun speak(message: String) {
        val remoteServer = Settings.rvcTtsServerUrl(this)
        if (remoteServer.isNotBlank()) {
            speakWithRemoteRvc(message, remoteServer, Settings.rvcTtsServerToken(this))
            return
        }
        val requestedEngine = Settings.ttsEnginePackage(this)
        if (requestedEngine != activeTtsEnginePackage) {
            pendingTtsMessage = message
            configureTextToSpeech()
            return
        }
        if (ttsReady) textToSpeech?.speak(message, TextToSpeech.QUEUE_FLUSH, null, "astrarium-voice-reply")
        else pendingTtsMessage = message
    }

    fun testVoice(message: String) = speak(message)

    fun refreshProjectorTtsEngine() {
        runOnUiThread { configureTextToSpeech() }
    }

    fun speakTourNarration(message: String, utteranceId: String, onDone: (() -> Unit)? = null) {
        runOnUiThread {
            val remoteServer = Settings.rvcTtsServerUrl(this)
            if (remoteServer.isNotBlank()) {
                speak(message)
                onDone?.invoke()
                return@runOnUiThread
            }
            val requestedEngine = Settings.ttsEnginePackage(this)
            if (requestedEngine != activeTtsEnginePackage) {
                pendingTtsMessage = message
                configureTextToSpeech()
                handler.postDelayed({ speakTourNarration(message, utteranceId, onDone) }, 500L)
                return@runOnUiThread
            }
            val tts = textToSpeech
            if (!ttsReady || tts == null) {
                pendingTtsMessage = message
                handler.postDelayed({ speakTourNarration(message, utteranceId, onDone) }, 500L)
                return@runOnUiThread
            }
            if (onDone != null) tourSpeechCallbacks[utteranceId] = onDone
            tts.speak(message, TextToSpeech.QUEUE_FLUSH, null, utteranceId)
            if (onDone != null) handler.postDelayed({ tourSpeechCallbacks.remove(utteranceId)?.invoke() }, 120_000L)
        }
    }

    /** Render narration through the currently selected Android TTS engine as a WAV clip. */
    fun renderTourNarration(message: String, utteranceId: String): ByteArray {
        require(message.isNotBlank()) { "Narration text is required" }
        require(Settings.ttsEnginePackage(this) == activeTtsEnginePackage) { "Projector TTS engine is changing; retry shortly" }
        val safeId = utteranceId.replace(Regex("[^A-Za-z0-9_-]"), "_").take(100).ifBlank { "tour" }
        val output = File(cacheDir, "tour-$safeId.wav")
        val result = CompletableFuture<File>()
        tourSynthesisFiles[utteranceId] = output
        tourSynthesisResults[utteranceId] = result
        runOnUiThread {
            val engine = textToSpeech
            if (!ttsReady || engine == null) {
                tourSynthesisResults.remove(utteranceId)?.completeExceptionally(IllegalStateException("Projector TTS engine is not ready"))
            } else {
                output.delete()
                val status = engine.synthesizeToFile(message, Bundle(), output, utteranceId)
                if (status != TextToSpeech.SUCCESS) {
                    tourSynthesisResults.remove(utteranceId)?.completeExceptionally(IllegalStateException("TTS engine rejected synthesis (status $status)"))
                }
            }
        }
        return try {
            val file = result.get(120, TimeUnit.SECONDS)
            if (!file.isFile || file.length() == 0L) throw IllegalStateException("TTS engine returned an empty audio file")
            file.readBytes()
        } finally {
            tourSynthesisResults.remove(utteranceId)
            tourSynthesisFiles.remove(utteranceId)
            output.delete()
        }
    }

    fun tourTtsStatus(): JSONObject {
        val voice = runCatching { textToSpeech?.voice }.getOrNull()
        val locale = runCatching { textToSpeech?.language }.getOrNull()
        val selectedEngine = Settings.ttsEnginePackage(this)
        val picardReady = selectedEngine in PICARD_TTS_ENGINE_PACKAGES &&
            activeTtsEnginePackage == selectedEngine && ttsReady &&
            ttsLanguageStatus >= TextToSpeech.LANG_AVAILABLE
        return JSONObject()
            .put("ready", ttsReady)
            .put("selectedEngine", Settings.ttsEnginePackage(this))
            .put("activeEngine", activeTtsEnginePackage)
            .put("initStatus", ttsInitStatus)
            .put("languageStatus", ttsLanguageStatus)
            .put("picardReady", picardReady)
            .put("voice", if (picardReady) "Picard" else voice?.name ?: JSONObject.NULL)
            .put("locale", locale?.toLanguageTag() ?: voice?.locale?.toLanguageTag() ?: if (picardReady) "eng" else JSONObject.NULL)
    }

    private fun speakWithRemoteRvc(message: String, serverUrl: String, token: String) {
        val generation = ++remoteVoiceGeneration
        remoteVoicePlayer?.let { player ->
            runCatching { if (player.isPlaying) player.stop() }
            player.release()
        }
        remoteVoicePlayer = null
        remoteVoiceExecutor.execute {
            var audioFile: File? = null
            try {
                val connection = (URL("${serverUrl.trimEnd('/')}/synthesize").openConnection() as HttpURLConnection).apply {
                    requestMethod = "POST"
                    connectTimeout = 5_000
                    readTimeout = 90_000
                    doOutput = true
                    setRequestProperty("Content-Type", "application/json; charset=utf-8")
                    setRequestProperty("Authorization", "Bearer $token")
                }
                val request = JSONObject().put("text", message).toString().toByteArray(Charsets.UTF_8)
                connection.setFixedLengthStreamingMode(request.size)
                connection.outputStream.use { it.write(request) }
                val status = connection.responseCode
                if (status !in 200..299) {
                    val detail = runCatching {
                        connection.errorStream?.bufferedReader()?.use { it.readText() }
                    }.getOrNull().orEmpty()
                    throw IllegalStateException("RVC server returned HTTP $status ${detail.take(240)}")
                }
                val contentType = connection.contentType.orEmpty()
                if (!contentType.startsWith("audio/wav", ignoreCase = true) &&
                    !contentType.startsWith("audio/x-wav", ignoreCase = true)
                ) {
                    throw IllegalStateException("RVC server returned unexpected content type: $contentType")
                }
                val audio = connection.inputStream.use { input ->
                    val output = ByteArrayOutputStream()
                    val buffer = ByteArray(16 * 1024)
                    var total = 0
                    while (true) {
                        val count = input.read(buffer)
                        if (count < 0) break
                        total += count
                        if (total > 16 * 1024 * 1024) throw IllegalStateException("RVC audio exceeded 16 MiB")
                        output.write(buffer, 0, count)
                    }
                    output.toByteArray()
                }
                connection.disconnect()
                if (generation != remoteVoiceGeneration || isFinishing || isDestroyed) return@execute
                audioFile = File(cacheDir, "astrarium-rvc-$generation.wav")
                FileOutputStream(audioFile).use { it.write(audio) }
                android.util.Log.i("AstrariumVoice", "Remote RVC audio received: ${audio.size} bytes")
                val readyFile = audioFile
                handler.post {
                    if (generation != remoteVoiceGeneration || isFinishing || isDestroyed) {
                        readyFile.delete()
                        return@post
                    }
                    playRemoteVoiceFile(readyFile, generation)
                }
            } catch (error: Exception) {
                audioFile?.delete()
                android.util.Log.e("AstrariumVoice", "Remote RVC speech failed", error)
            }
        }
    }

    private fun playRemoteVoiceFile(file: File, generation: Long) {
        val mediaPlayer = MediaPlayer()
        remoteVoicePlayer = mediaPlayer
        mediaPlayer.setAudioAttributes(
            AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_ASSISTANCE_ACCESSIBILITY)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build()
        )
        mediaPlayer.setOnCompletionListener { finished ->
            android.util.Log.i("AstrariumVoice", "Remote RVC playback completed")
            if (remoteVoicePlayer === finished) remoteVoicePlayer = null
            finished.release()
            file.delete()
        }
        mediaPlayer.setOnErrorListener { failed, what, extra ->
            android.util.Log.e("AstrariumVoice", "Remote RVC playback failed ($what/$extra)")
            if (remoteVoicePlayer === failed) remoteVoicePlayer = null
            failed.release()
            file.delete()
            true
        }
        mediaPlayer.setOnPreparedListener { ready ->
            if (generation == remoteVoiceGeneration && remoteVoicePlayer === ready) {
                android.util.Log.i("AstrariumVoice", "Remote RVC playback started")
                ready.start()
            }
            else {
                ready.release()
                file.delete()
            }
        }
        runCatching {
            mediaPlayer.setDataSource(file.absolutePath)
            mediaPlayer.prepareAsync()
        }.onFailure { error ->
            android.util.Log.e("AstrariumVoice", "Could not prepare remote RVC audio", error)
            if (remoteVoicePlayer === mediaPlayer) remoteVoicePlayer = null
            mediaPlayer.release()
            file.delete()
        }
    }

    private fun terrainSurface(): View {
        terrainLayer?.let { return it }
        val view = WebView(this).apply {
            setBackgroundColor(Color.BLACK)
            setLayerType(View.LAYER_TYPE_HARDWARE, null)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            webViewClient = WebViewClient()
            visibility = View.VISIBLE
            layoutParams = FrameLayout.LayoutParams(-1, -1)
        }
        // Keep the same stacking order as the original eager child: terrain
        // sits above the projector surfaces and below the amber/clock overlays.
        val graphics = getSystemService(android.app.ActivityManager::class.java)
        val layer = if (graphics.deviceConfigurationInfo.reqGlEsVersion >= 0x30000)
            WebSceneView(this, view, CelestialWorld(CelestialWorld.Layer.GAIA)) else view
        projectorRoot.addView(layer, 4, FrameLayout.LayoutParams(-1, -1))
        terrainLayer = layer
        terrainView = view
        view.loadUrl("http://127.0.0.1:${ParentServer.webPort}/terrain-projector.html")
        return layer
    }

    private fun configureTextToSpeech() {
        ttsReady = false
        ttsInitStatus = TextToSpeech.ERROR
        ttsLanguageStatus = TextToSpeech.LANG_NOT_SUPPORTED
        textToSpeech?.shutdown()
        textToSpeech = null
        if (Settings.rvcTtsServerUrl(this).isNotBlank()) {
            activeTtsEnginePackage = REMOTE_RVC_ENGINE
            pendingTtsMessage = null
            return
        }
        val engine = Settings.ttsEnginePackage(this).takeIf { it.isNotBlank() }
        activeTtsEnginePackage = engine.orEmpty()
        ttsVoicePollAttempts = 0
        textToSpeech = TextToSpeech(this, { status ->
            ttsInitStatus = status
            val instance = textToSpeech
            if (status != TextToSpeech.SUCCESS || instance == null) {
                ttsReady = false
                return@TextToSpeech
            }

            instance.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
                override fun onStart(utteranceId: String?) {
                    android.util.Log.i("AstrariumVoice", "TTS started")
                }

                override fun onDone(utteranceId: String?) {
                    android.util.Log.i("AstrariumVoice", "TTS completed")
                    utteranceId?.let { id ->
                        tourSynthesisFiles.remove(id)?.let { file -> tourSynthesisResults.remove(id)?.complete(file) }
                        runOnUiThread { tourSpeechCallbacks.remove(id)?.invoke() }
                    }
                }

                @Deprecated("Deprecated in Java")
                override fun onError(utteranceId: String?) {
                    android.util.Log.w("AstrariumVoice", "TTS failed")
                    utteranceId?.let { id ->
                        tourSynthesisFiles.remove(id)
                        tourSynthesisResults.remove(id)?.completeExceptionally(IllegalStateException("TTS synthesis failed"))
                        runOnUiThread { tourSpeechCallbacks.remove(id)?.invoke() }
                    }
                }

                override fun onError(utteranceId: String?, errorCode: Int) {
                    android.util.Log.w("AstrariumVoice", "TTS failed with code $errorCode")
                    utteranceId?.let { id ->
                        tourSynthesisFiles.remove(id)
                        tourSynthesisResults.remove(id)?.completeExceptionally(IllegalStateException("TTS synthesis failed with code $errorCode"))
                        runOnUiThread { tourSpeechCallbacks.remove(id)?.invoke() }
                    }
                }
            })

            if (engine in PICARD_TTS_ENGINE_PACKAGES) {
                ttsLanguageStatus = instance.setLanguage(Locale("eng"))
                ttsReady = ttsLanguageStatus >= TextToSpeech.LANG_AVAILABLE
                sendPendingTtsMessage(instance)
            } else if (engine?.startsWith("com.nekospeak.tts") == true) {
                // NekoSpeak exposes its selected clone through Voice metadata;
                // treating that clone ID as a locale makes Android reject it.
                waitForNekoSpeakVoice(instance)
            } else {
                ttsReady = (instance.setLanguage(Locale.getDefault())) >= TextToSpeech.LANG_AVAILABLE
                sendPendingTtsMessage(instance)
            }
        }, engine)
    }

    private fun waitForNekoSpeakVoice(instance: TextToSpeech) {
        if (textToSpeech !== instance || !activeTtsEnginePackage.startsWith("com.nekospeak.tts")) return
        val voices = runCatching { instance.voices.orEmpty() }.getOrDefault(emptySet())
        if (voices.isNotEmpty()) {
            ttsReady = true
            sendPendingTtsMessage(instance)
        } else if (ttsVoicePollAttempts++ < 30) {
            handler.postDelayed({ waitForNekoSpeakVoice(instance) }, 1_000L)
        } else {
            android.util.Log.e("AstrariumVoice", "NekoSpeak did not expose a ready voice")
        }
    }

    private fun sendPendingTtsMessage(instance: TextToSpeech) {
        if (!ttsReady) return
        pendingTtsMessage?.also { message ->
            pendingTtsMessage = null
            instance.speak(message, TextToSpeech.QUEUE_FLUSH, null, "astrarium-voice-reply")
        }
    }

    private fun replyFor(result: JSONObject): String {
        if (!result.optBoolean("ok")) return result.optString("error", "I didn't understand that command.")
        val target = result.optString("target")
        return when (result.optString("action")) {
            "sky", "launch" -> "Showing the stars."
            "look" -> if (target.isNotBlank()) "Looking at $target." else "Looking there."
            "course" -> if (target.isNotBlank()) "Course set to $target." else "Course set."
            "wake" -> "Good morning."
            "sleep-start" -> "Starting bedtime."
            "look-clear" -> "Free view restored."
            else -> "Okay."
        }
    }
}
