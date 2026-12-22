package institute.castalia.astrarium.launcher

import android.app.Activity
import android.content.Context
import android.content.pm.ActivityInfo
import android.content.Intent
import android.hardware.input.InputManager
import android.speech.RecognizerIntent
import android.view.InputDevice
import android.view.KeyEvent
import android.net.wifi.WifiManager
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.View
import android.graphics.Color
import android.graphics.Typeface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import android.widget.TextView
import android.widget.Button
import android.widget.LinearLayout
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat

class LauncherActivity : Activity() {
    private val voiceRequestCode = 4102
    private lateinit var webView: WebView
    private lateinit var statusView: TextView
    private lateinit var lcarsStatusTitle: TextView
    private lateinit var nsdManager: NsdManager
    private var discoveryListener: NsdManager.DiscoveryListener? = null
    private var multicastLock: WifiManager.MulticastLock? = null
    private var resolvedUrl: String? = null
    private val handler = Handler(Looper.getMainLooper())
    private lateinit var inputManager: InputManager
    private val inputDeviceListener = object : InputManager.InputDeviceListener {
        override fun onInputDeviceAdded(deviceId: Int) = updateOrientationForGamepad()
        override fun onInputDeviceRemoved(deviceId: Int) = updateOrientationForGamepad()
        override fun onInputDeviceChanged(deviceId: Int) = updateOrientationForGamepad()
    }

    private val discoveryTimeout = Runnable {
        if (webView.url == null) webView.loadUrl(FALLBACK_URL)
        stopDiscovery()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val prefs = getSharedPreferences("lcars", MODE_PRIVATE)
        val station = intent.getStringExtra("display") ?: prefs.getString("display", null)
        if (station in StationActivity.stations) {
            startActivity(Intent(this, StationActivity::class.java).apply {
                putExtra("display", station)
                putExtra("local", this@LauncherActivity.intent.getBooleanExtra("local", prefs.getBoolean("local", false)))
            })
        } else if (station == "dashboard") {
            prefs.edit().clear().apply()
        }

        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.statusBarColor = Color.TRANSPARENT
        window.navigationBarColor = Color.BLACK
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility =
            window.decorView.systemUiVisibility or View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR

        inputManager = getSystemService(Context.INPUT_SERVICE) as InputManager
        inputManager.registerInputDeviceListener(inputDeviceListener, handler)
        updateOrientationForGamepad()

        nsdManager = getSystemService(Context.NSD_SERVICE) as NsdManager
        val wifiManager = getSystemService(Context.WIFI_SERVICE) as WifiManager
        multicastLock = wifiManager.createMulticastLock("astrarium-dashboard").apply {
            setReferenceCounted(false)
            acquire()
        }

        val root = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }
        webView = WebView(this).apply {
            setBackgroundColor(Color.BLACK)
            clipToPadding = true
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            webViewClient = object : WebViewClient() {
                override fun onPageFinished(view: WebView, url: String) {
                    view.evaluateJavascript(
                        """(function(){
                            document.body.classList.add('launcher-mode');
                            if (location.port === '8080' && localStorage.getItem('atlas_base') !== location.origin) {
                                localStorage.setItem('atlas_base', location.origin);
                                location.reload();
                                return;
                            }
                            let style = document.getElementById('a16-lcars-header');
                            if (!style) {
                                style = document.createElement('style');
                                style.id = 'a16-lcars-header';
                                style.textContent = '.lcars-top{display:none!important}@media(orientation:landscape){aside{padding-left:0!important}}';
                                document.head.appendChild(style);
                            }
                            // Keep the browser Gamepad API polling while the launcher is open.
                            // Android still needs to establish the Bluetooth HID connection.
                            const phoneJoyButton = document.getElementById('phoneJoyBtn');
                            if (phoneJoyButton && phoneJoyButton.textContent !== 'Phone joystick active') {
                                phoneJoyButton.click();
                            }
                        })();""".trimIndent(),
                        null
                    )
                    statusView.visibility = View.GONE
                }

                override fun onReceivedError(
                    view: WebView,
                    request: WebResourceRequest,
                    error: android.webkit.WebResourceError
                ) {
                    if (request.isForMainFrame) {
                        showStatus("Can’t reach Astrarium. Check that the HY320F is on the same Wi-Fi, then tap here to retry.")
                    }
                }
            }
            webChromeClient = WebChromeClient()
        }
        root.addView(webView, FrameLayout.LayoutParams(-1, -1))

        statusView = TextView(this).apply {
            setTextColor(0xFFFFFFFF.toInt())
            textSize = 18f
            gravity = Gravity.CENTER
            setPadding(32, 32, 32, 32)
            setOnClickListener { discoverDashboard() }
        }
        root.addView(statusView, FrameLayout.LayoutParams(-1, -1))

        val controls = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setBackgroundColor(0xCC101522.toInt())
            setPadding(8, 4, 8, 4)
        }
        val inputButton = Button(this).apply {
            text = "Switch input · HDMI 2"
            isAllCaps = false
            textSize = 14f
            setOnClickListener { showInputPicker() }
        }
        controls.addView(inputButton, LinearLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
        ))
        val voiceButton = Button(this).apply {
            text = "Voice command"
            isAllCaps = false
            textSize = 14f
            setOnClickListener { startVoiceCommand() }
        }
        controls.addView(voiceButton, LinearLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
        ))
        root.addView(controls, FrameLayout.LayoutParams(
            FrameLayout.LayoutParams.WRAP_CONTENT,
            FrameLayout.LayoutParams.WRAP_CONTENT,
            Gravity.BOTTOM or Gravity.END
        ).apply {
            rightMargin = (20 * resources.displayMetrics.density).toInt()
            bottomMargin = (20 * resources.displayMetrics.density).toInt()
        })

        lcarsStatusTitle = TextView(this).apply {
            text = "ASTRARIUM  ·  PROJECTOR DASHBOARD"
            setTextColor(0xFF080812.toInt())
            textSize = 13f
            letterSpacing = 0.16f
            typeface = Typeface.create("sans-serif-condensed", Typeface.BOLD)
            gravity = Gravity.CENTER
            setBackgroundColor(0xFFFF9C00.toInt())
            elevation = 8f
            maxLines = 1
        }
        root.addView(lcarsStatusTitle, FrameLayout.LayoutParams(-1, 0, Gravity.TOP))

        ViewCompat.setOnApplyWindowInsetsListener(root) { _, insets ->
            val statusInsets = insets.getInsets(WindowInsetsCompat.Type.statusBars())
            val navigationInsets = insets.getInsets(WindowInsetsCompat.Type.navigationBars())
            webView.layoutParams = FrameLayout.LayoutParams(
                -1,
                -1,
                Gravity.TOP or Gravity.START
            ).apply {
                topMargin = statusInsets.top
                rightMargin = navigationInsets.right
            }
            lcarsStatusTitle.layoutParams = FrameLayout.LayoutParams(
                -1,
                statusInsets.top,
                Gravity.TOP
            )
            insets
        }
        setContentView(root)
        ViewCompat.requestApplyInsets(root)

        val savedUrl = savedInstanceState?.getString(STATE_URL)
        val restored = savedUrl != null && webView.restoreState(savedInstanceState) != null
        if (restored) {
            resolvedUrl = savedUrl
            statusView.visibility = View.GONE
        } else {
            discoverDashboard()
        }
    }

    private fun discoverDashboard() {
        stopDiscovery()
        showStatus("Looking for Astrarium on this Wi-Fi network…")
        handler.removeCallbacks(discoveryTimeout)
        handler.postDelayed(discoveryTimeout, DISCOVERY_TIMEOUT_MS)

        val listener = object : NsdManager.DiscoveryListener {
            override fun onDiscoveryStarted(serviceType: String) = Unit
            override fun onStartDiscoveryFailed(serviceType: String, errorCode: Int) {
                stopDiscovery()
                showStatus("Couldn’t search this Wi-Fi network. Tap here to try again.")
            }

            override fun onStopDiscoveryFailed(serviceType: String, errorCode: Int) = Unit
            override fun onDiscoveryStopped(serviceType: String) = Unit

            override fun onServiceFound(serviceInfo: NsdServiceInfo) {
                if (!serviceInfo.serviceName.equals(SERVICE_NAME, ignoreCase = true)) return
                @Suppress("DEPRECATION")
                nsdManager.resolveService(serviceInfo, object : NsdManager.ResolveListener {
                    override fun onResolveFailed(info: NsdServiceInfo, errorCode: Int) = Unit

                    override fun onServiceResolved(info: NsdServiceInfo) {
                        val address = info.host?.hostAddress ?: return
                        handler.removeCallbacks(discoveryTimeout)
                        stopDiscovery()
                        resolvedUrl = "http://$address:${info.port}/"
                        statusView.visibility = View.GONE
                        webView.loadUrl(resolvedUrl!!)
                    }
                })
            }

            override fun onServiceLost(serviceInfo: NsdServiceInfo) = Unit
        }

        discoveryListener = listener
        try {
            nsdManager.discoverServices(SERVICE_TYPE, NsdManager.PROTOCOL_DNS_SD, listener)
            webView.loadUrl(FALLBACK_URL)
        } catch (_: Exception) {
            stopDiscovery()
            webView.loadUrl(FALLBACK_URL)
        }
    }

    private fun showStatus(message: String) {
        statusView.text = message
        statusView.visibility = View.VISIBLE
    }

    private fun showInputPicker() {
        // Android TV exposes source selection through the system TV input picker.
        // The picker presents the inputs available on this projector; the user
        // selects HDMI 2 there.
        try {
            startActivity(android.content.Intent("android.intent.action.TV_INPUT"))
        } catch (_: Exception) {
            try {
                startActivity(android.content.Intent("android.intent.action.MAIN").apply {
                    addCategory("android.intent.category.LEANBACK_LAUNCHER")
                    setPackage("com.android.tv")
                })
            } catch (_: Exception) {
                showStatus("Open the projector’s Input or Source menu to choose HDMI 2.")
            }
        }
    }

    private fun startVoiceCommand() {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_PROMPT, "Try ‘switch to HDMI 2’ or ‘let’s go to Saturn’")
            putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 3)
        }
        try {
            startActivityForResult(intent, voiceRequestCode)
        } catch (_: Exception) {
            showStatus("Voice input isn’t available on this projector. Use the HDMI 2 button or the projector’s Source menu.")
        }
    }

    @Deprecated("Deprecated in Android API")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != voiceRequestCode || resultCode != RESULT_OK) return
        val spoken = data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)
            ?.firstOrNull()?.lowercase().orEmpty()
        if (spoken.contains("hdmi") && (spoken.contains("2") || spoken.contains("two"))) {
            showInputPicker()
        } else if (spoken.isNotBlank()) {
            sendVoiceCommand(spoken)
        } else {
            showStatus("I didn’t catch that. Try again.")
        }
    }

    private fun sendVoiceCommand(spoken: String) {
        val payload = org.json.JSONObject().put("text", spoken).toString()
        val script = """fetch('/api/voice',{method:'POST',headers:{'Content-Type':'application/json'},body:${org.json.JSONObject.quote(payload)}})
            .then(r=>r.json()).then(r=>JSON.stringify(r)).catch(e=>JSON.stringify({ok:false,error:String(e)}))"""
        webView.evaluateJavascript(script) { encodedResult ->
            val result = runCatching {
                org.json.JSONObject(org.json.JSONTokener(encodedResult).nextValue().toString())
            }.getOrNull()
            val ok = result?.optBoolean("ok", false) == true
            val target = result?.optString("target")?.takeIf { it.isNotBlank() }
            val action = result?.optString("action", "")
            showStatus(if (ok) {
                if (target != null) "Going to $target." else "Done: ${action ?: "command"}."
            } else "I heard ‘$spoken’, but couldn’t use that command.")
            handler.postDelayed({ statusView.visibility = View.GONE }, 2500L)
        }
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        if (keyCode == KeyEvent.KEYCODE_TV_INPUT && event?.repeatCount == 0) {
            showInputPicker()
            return true
        }
        return super.onKeyDown(keyCode, event)
    }

    private fun updateOrientationForGamepad() {
        requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
    }

    private fun stopDiscovery() {
        val listener = discoveryListener ?: return
        discoveryListener = null
        try {
            nsdManager.stopServiceDiscovery(listener)
        } catch (_: Exception) {
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        outState.putString(STATE_URL, resolvedUrl)
        webView.saveState(outState)
        super.onSaveInstanceState(outState)
    }

    @Deprecated("Deprecated in Android API")
    override fun onBackPressed() {
        if (webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }

    override fun onDestroy() {
        handler.removeCallbacks(discoveryTimeout)
        stopDiscovery()
        inputManager.unregisterInputDeviceListener(inputDeviceListener)
        multicastLock?.let { if (it.isHeld) it.release() }
        webView.destroy()
        super.onDestroy()
    }

    private companion object {
        const val SERVICE_TYPE = "_http._tcp."
        const val SERVICE_NAME = "Astrarium"
        const val DISCOVERY_TIMEOUT_MS = 12_000L
        const val STATE_URL = "dashboard_url"
        const val FALLBACK_URL = "http://192.168.86.242:8080/"
    }
}
