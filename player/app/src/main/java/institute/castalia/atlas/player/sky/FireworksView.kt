package institute.castalia.atlas.player.sky

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RadialGradient
import android.graphics.Shader
import android.view.View
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin
import kotlin.random.Random

/** Radial, center-originating fireworks composed for a rotating Catherine-wheel projection. */
class FireworksView(context: Context) : View(context) {
    private data class Burst(val start: Long, val seed: Int, val hue: Float, val rays: Int)
    private val bursts = ArrayList<Burst>()
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val random = Random(74021)
    private var startedAt = 0L
    private var lastBeat = -1L
    private var active = false

    fun start() {
        active = true
        startedAt = System.nanoTime()
        lastBeat = -1L
        bursts.clear()
        invalidate()
    }

    fun stop() { active = false; bursts.clear(); invalidate() }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        canvas.drawColor(Color.BLACK)
        if (!active || width == 0 || height == 0) return
        val now = System.nanoTime()
        val elapsed = (now - startedAt) / 1_000_000L
        // A 100 BPM pulse anchors both the visible bursts and the musical pattern.
        val beat = elapsed / 600L
        if (beat != lastBeat) {
            lastBeat = beat
            if (beat % 2L == 0L) bursts.add(Burst(now, random.nextInt(), (beat * 47 % 360).toFloat(), 28 + random.nextInt(20)))
            if (beat % 8L == 4L) bursts.add(Burst(now, random.nextInt(), (beat * 71 % 360).toFloat(), 18 + random.nextInt(16)))
        }
        val cx = width / 2f
        val cy = height / 2f
        val radius = minOf(width, height) * 0.47f
        paint.shader = RadialGradient(cx, cy, radius * 0.95f,
            intArrayOf(Color.rgb(12, 5, 24), Color.BLACK), floatArrayOf(0f, 1f), Shader.TileMode.CLAMP)
        canvas.drawCircle(cx, cy, radius, paint)
        paint.shader = null
        paint.style = Paint.Style.STROKE
        paint.strokeWidth = 1.4f
        paint.color = Color.argb(42, 255, 210, 140)
        for (i in 0 until 12) {
            val a = i * (2 * PI / 12)
            canvas.drawLine(cx, cy, cx + cos(a).toFloat() * radius, cy + sin(a).toFloat() * radius, paint)
        }
        val iterator = bursts.iterator()
        while (iterator.hasNext()) {
            val burst = iterator.next()
            val age = (now - burst.start) / 1_000_000_000f
            if (age > 2.2f) { iterator.remove(); continue }
            val growth = (age / 1.45f).coerceIn(0f, 1f)
            val fade = (1f - age / 2.2f).coerceIn(0f, 1f)
            val outer = radius * growth * (0.72f + (burst.seed % 25) / 100f)
            val inner = outer * 0.13f
            val hue = (burst.hue + (burst.seed % 38)) % 360f
            for (i in 0 until burst.rays) {
                val angle = 2 * PI * i / burst.rays + burst.seed % 100 * 0.01
                val jitter = 0.88 + ((i * 29 + burst.seed) % 19) / 100.0
                val ex = cx + cos(angle).toFloat() * outer * jitter.toFloat()
                val ey = cy + sin(angle).toFloat() * outer * jitter.toFloat()
                val sx = cx + cos(angle).toFloat() * inner
                val sy = cy + sin(angle).toFloat() * inner
                paint.style = Paint.Style.STROKE
                paint.strokeWidth = if (i % 4 == 0) 2.4f else 1.15f
                paint.color = Color.HSVToColor((fade * 235).toInt(), floatArrayOf((hue + i * 4) % 360f, 0.82f, 1f))
                canvas.drawLine(sx, sy, ex, ey, paint)
                paint.style = Paint.Style.FILL
                canvas.drawCircle(ex, ey, if (i % 4 == 0) 2.7f else 1.5f, paint)
            }
            // Bright central flash gives the wheel a strong, legible hub.
            paint.style = Paint.Style.FILL
            paint.color = Color.HSVToColor((fade * 255).toInt(), floatArrayOf(hue, 0.48f, 1f))
            canvas.drawCircle(cx, cy, 3f + 12f * (1f - growth), paint)
        }
        postInvalidateOnAnimation()
    }
}
