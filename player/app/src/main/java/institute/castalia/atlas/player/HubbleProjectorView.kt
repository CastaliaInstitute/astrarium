package institute.castalia.atlas.player

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.util.AttributeSet
import android.view.View
import org.json.JSONObject
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min

/** Native, offline Hubble M16 image with a separately sourced Gaia DR3 overlay. */
class HubbleProjectorView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null
) : View(context, attrs) {
    private val image: Bitmap = context.assets.open("projector/hubble-m16.png").use {
        BitmapFactory.decodeStream(it) ?: error("Hubble M16 image could not be decoded")
    }
    private val field: JSONObject = context.assets.open("projector/hubble-m16-gaia.json").bufferedReader().use {
        JSONObject(it.readText())
    }
    private val stars = field.getJSONArray("stars")
    private val centerRa = field.getDouble("ra_deg")
    private val centerDec = field.getDouble("dec_deg")
    private val fieldArcsec = field.getDouble("field_arcsec")
    private val imagePaint = Paint(Paint.FILTER_BITMAP_FLAG)
    private val glowPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val corePaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val labelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.argb(165, 224, 231, 246)
        textSize = 12f * resources.displayMetrics.scaledDensity
        letterSpacing = 0.12f
    }
    private val imageRect = RectF()

    init {
        setLayerType(LAYER_TYPE_HARDWARE, null)
        setBackgroundColor(Color.BLACK)
        contentDescription = "Hubble Space Telescope image of the Pillars of Creation with Gaia DR3 catalog stars"
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        canvas.drawColor(Color.BLACK)
        if (width == 0 || height == 0) return
        val scale = min(width.toFloat() / image.width, height.toFloat() / image.height)
        val size = image.width * scale
        val left = (width - size) / 2f
        val top = (height - size) / 2f
        imageRect.set(left, top, left + size, top + size)
        canvas.drawBitmap(image, null, imageRect, imagePaint)

        for (index in 0 until stars.length()) {
            val star = stars.getJSONArray(index)
            val dra = ((star.getDouble(0) - centerRa + 540.0) % 360.0 - 180.0)
            val eastArcsec = dra * cos(Math.toRadians(centerDec)) * 3600.0
            val northArcsec = (star.getDouble(1) - centerDec) * 3600.0
            val x = left + ((0.5 - eastArcsec / fieldArcsec) * size).toFloat()
            val y = top + ((0.5 - northArcsec / fieldArcsec) * size).toFloat()
            if (x < left || x > left + size || y < top || y > top + size) continue
            val magnitude = star.getDouble(2)
            val colorIndex = star.getDouble(3)
            val color = when {
                colorIndex < 0.3 -> Color.rgb(160, 195, 255)
                colorIndex < 1.1 -> Color.rgb(245, 246, 255)
                else -> Color.rgb(255, 207, 148)
            }
            val intensity = max(0.25, min(1.8, Math.pow(2.512, (12.0 - magnitude) * 0.18))).toFloat()
            val radius = max(1.2f, min(4.0f, intensity * 1.1f))
            glowPaint.color = color
            glowPaint.alpha = 82
            canvas.drawCircle(x, y, radius * 3.2f, glowPaint)
            corePaint.color = color
            corePaint.alpha = 235
            canvas.drawCircle(x, y, radius, corePaint)
        }

        val label = "HUBBLE  ·  M16  ·  GAIA DR3"
        canvas.drawText(label, 22f, height - 22f, labelPaint)
    }
}
