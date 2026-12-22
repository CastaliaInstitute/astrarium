package institute.castalia.astrarium.launcher

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat

/** A dedicated LCARS instrument on a physical landscape display. */
class StationActivity : Activity() {
    private lateinit var browser: WebView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val prefs = getSharedPreferences("lcars", MODE_PRIVATE)
        val display = intent.getStringExtra("display")?.takeIf { it in stations }
            ?: prefs.getString("display", "navigation") ?: "navigation"
        val local = intent.getBooleanExtra("local", prefs.getBoolean("local", false))
        prefs.edit().putString("display", display).putBoolean("local", local).apply()
        val path = "saucer-world.html?camera=reality&atlas=earth&display=$display"
        val hosted = "https://astrarium.castalia.institute/lcars/$path"
        browser = WebView(this).apply {
            setBackgroundColor(Color.BLACK)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            webChromeClient = WebChromeClient()
            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                    val u = request.url
                    if ((u.scheme=="https" && u.host=="astrarium.castalia.institute") ||
                        (u.scheme=="http" && u.host=="127.0.0.1" && u.port==8951)) return false
                    if (u.scheme=="https") startActivity(Intent(Intent.ACTION_VIEW, u))
                    return true
                }
                override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                    if (request.isForMainFrame && request.url.host=="127.0.0.1") view.loadUrl(hosted)
                }
            }
        }
        setContentView(browser)
        browser.loadUrl(if(local) "http://127.0.0.1:8951/$path" else hosted)
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) WindowCompat.getInsetsController(window, window.decorView).apply {
            systemBarsBehavior = WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            hide(WindowInsetsCompat.Type.systemBars())
        }
    }

    override fun onDestroy() {
        browser.destroy()
        super.onDestroy()
    }
    companion object { val stations = setOf("navigation","flight","warp","science") }
}
