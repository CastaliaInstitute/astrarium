package institute.castalia.atlas.player.sky

import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF

/** Original, lightweight perspective cockpit frames drawn over the live sky. */
internal object CockpitOverlay {
    private const val W = 1920f
    private const val H = 1080f

    private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
    private val stroke = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.SQUARE
        strokeJoin = Paint.Join.ROUND
    }
    private val light = Paint(Paint.ANTI_ALIAS_FLAG)

    fun draw(canvas: Canvas, width: Int, height: Int, density: Float, model: String) {
        if (model == "none" || width <= 0 || height <= 0) return
        val save = canvas.save()
        canvas.scale(width / W, height / H)
        when (model) {
            "deathstar" -> deathStar(canvas, density)
            "tie" -> tie(canvas, density)
            "xwing" -> xwing(canvas, density)
            "enterprise" -> enterprise(canvas, density)
        }
        canvas.restoreToCount(save)
    }

    private fun deathStar(c: Canvas, d: Float) {
        val window = polygon(
            98f, 76f, 1822f, 76f, 1870f, 178f, 1882f, 790f,
            38f, 790f, 50f, 178f
        )
        ring(c, window, 0xD30A0D12.toInt())
        beam(c, 98f, 76f, 50f, 178f, 0xE4383B40.toInt(), 28f)
        beam(c, 1822f, 76f, 1870f, 178f, 0xE4383B40.toInt(), 28f)
        beam(c, 50f, 178f, 38f, 790f, 0xD9272B30.toInt(), 20f)
        beam(c, 1870f, 178f, 1882f, 790f, 0xD9272B30.toInt(), 20f)
        beam(c, 660f, 80f, 660f, 790f, 0xC52B2F35.toInt(), 16f)
        beam(c, 1260f, 80f, 1260f, 790f, 0xC52B2F35.toInt(), 16f)
        beam(c, 40f, 790f, 1880f, 790f, 0xE8494D51.toInt(), 24f)
        beam(c, 660f, 115f, 660f, 785f, 0x665B6064, 3f)
        beam(c, 1260f, 115f, 1260f, 785f, 0x665B6064, 3f)
        console(c, d, 0xE9101318.toInt(), 0xFF85784F.toInt())
        indicators(c, d, listOf(0xFFFF603F.toInt(), 0xFFCFB766.toInt(), 0xFF72876A.toInt()))
    }

    private fun tie(c: Canvas, d: Float) {
        val window = polygon(
            318f, 80f, 1602f, 80f, 1818f, 396f,
            1602f, 790f, 318f, 790f, 102f, 396f
        )
        ring(c, window, 0xE21B2027.toInt())
        beam(c, 318f, 80f, 102f, 396f, 0xF04B5055.toInt(), 48f)
        beam(c, 1602f, 80f, 1818f, 396f, 0xF04B5055.toInt(), 48f)
        beam(c, 102f, 396f, 318f, 790f, 0xF04B5055.toInt(), 48f)
        beam(c, 1818f, 396f, 1602f, 790f, 0xF04B5055.toInt(), 48f)
        beam(c, 318f, 80f, 1602f, 80f, 0xF04B5055.toInt(), 48f)
        beam(c, 318f, 790f, 1602f, 790f, 0xF04B5055.toInt(), 48f)
        beam(c, 960f, 94f, 960f, 776f, 0xE5393E43.toInt(), 32f)
        beam(c, 116f, 396f, 1804f, 396f, 0xE5393E43.toInt(), 32f)
        beam(c, 318f, 80f, 960f, 396f, 0xB82E3338.toInt(), 18f)
        beam(c, 1602f, 80f, 960f, 396f, 0xB82E3338.toInt(), 18f)
        beam(c, 318f, 790f, 960f, 396f, 0xB82E3338.toInt(), 18f)
        beam(c, 1602f, 790f, 960f, 396f, 0xB82E3338.toInt(), 18f)
        console(c, d, 0xEF101318.toInt(), 0xFF8F9A9F.toInt())
        indicators(c, d, listOf(0xFF8FB6A0.toInt(), 0xFFD8C37B.toInt(), 0xFF9F574B.toInt()))
    }

    private fun xwing(c: Canvas, d: Float) {
        val window = polygon(180f, 52f, 1740f, 52f, 1870f, 786f, 50f, 786f)
        ring(c, window, 0xD90D1118.toInt())
        beam(c, 180f, 52f, 50f, 786f, 0xEA4C5055.toInt(), 30f)
        beam(c, 1740f, 52f, 1870f, 786f, 0xEA4C5055.toInt(), 30f)
        beam(c, 180f, 52f, 960f, 252f, 0xDB41464C.toInt(), 20f)
        beam(c, 1740f, 52f, 960f, 252f, 0xDB41464C.toInt(), 20f)
        beam(c, 960f, 252f, 960f, 786f, 0xDB41464C.toInt(), 22f)
        beam(c, 50f, 786f, 960f, 700f, 0xCB353A40.toInt(), 18f)
        beam(c, 1870f, 786f, 960f, 700f, 0xCB353A40.toInt(), 18f)
        console(c, d, 0xE20C1016.toInt(), 0xFFAB6B50.toInt())
        reticle(c, d)
        indicators(c, d, listOf(0xFFE2774F.toInt(), 0xFFE0B65A.toInt(), 0xFF92A66C.toInt()))
    }

    private fun enterprise(c: Canvas, d: Float) {
        val window = Path().apply {
            addRoundRect(RectF(104f, 54f, 1816f, 796f), 96f, 96f, Path.Direction.CW)
        }
        ring(c, window, 0xD90C151C.toInt())
        stroke.color = 0xE18AB2C4.toInt()
        stroke.strokeWidth = 10f
        c.drawRoundRect(RectF(104f, 54f, 1816f, 796f), 96f, 96f, stroke)
        stroke.color = 0x804C7890.toInt()
        stroke.strokeWidth = 3f
        c.drawRoundRect(RectF(132f, 82f, 1788f, 768f), 74f, 74f, stroke)
        beam(c, 0f, 842f, 1920f, 842f, 0xDA8C9E9E.toInt(), 12f)
        beam(c, 420f, 806f, 360f, 1080f, 0xC1527180.toInt(), 14f)
        beam(c, 1500f, 806f, 1560f, 1080f, 0xC1527180.toInt(), 14f)
        polyFill(c, 0xD90B141B.toInt(), 0f, 850f, 360f, 810f, 1560f, 810f, 1920f, 850f, 1920f, 1080f, 0f, 1080f)
        stroke.color = 0xAF64BCD2.toInt()
        stroke.strokeWidth = 3f
        c.drawLine(410f, 836f, 1510f, 836f, stroke)
        c.drawLine(560f, 890f, 1360f, 890f, stroke)
        bracket(c, 238f, 205f, 1f, 1f, 0xA87CC7D9.toInt())
        bracket(c, 1682f, 205f, -1f, 1f, 0xA87CC7D9.toInt())
        bracket(c, 238f, 650f, 1f, -1f, 0xA87CC7D9.toInt())
        bracket(c, 1682f, 650f, -1f, -1f, 0xA87CC7D9.toInt())
        console(c, d, 0x00101419, 0xFFE0B45D.toInt())
        indicators(c, d, listOf(0xFF76C5D8.toInt(), 0xFFE0B45D.toInt(), 0xFF9CC8A4.toInt()))
    }

    private fun ring(c: Canvas, inner: Path, color: Int) {
        val p = Path().apply {
            fillType = Path.FillType.EVEN_ODD
            addRect(0f, 0f, W, H, Path.Direction.CW)
            addPath(inner)
        }
        fill.style = Paint.Style.FILL
        fill.color = color
        c.drawPath(p, fill)
    }

    private fun console(c: Canvas, d: Float, color: Int, accent: Int) {
        val p = polygon(0f, 844f, 360f, 798f, 1560f, 798f, 1920f, 844f, 1920f, 1080f, 0f, 1080f)
        fill.color = color
        c.drawPath(p, fill)
        beam(c, 70f, 850f, 1850f, 850f, accent and 0x66FFFFFF, 4f)
        beam(c, 140f, 1024f, 1780f, 1024f, 0x884D555B.toInt(), 3f)
        for (i in 0..15) {
            val x = 150f + i * 108f
            val y = if (i % 2 == 0) 900f else 914f
            fill.color = if (i % 4 == 0) accent and 0xCCFFFFFF.toInt() else 0x99343B40.toInt()
            c.drawRoundRect(RectF(x, y, x + 48f, y + 16f), 4f, 4f, fill)
            fill.color = 0xAA1A2024.toInt()
            c.drawRoundRect(RectF(x, y + 35f, x + 70f, y + 94f), 8f, 8f, fill)
            stroke.color = 0x666D777D
            stroke.strokeWidth = 2f
            c.drawRoundRect(RectF(x + 7f, y + 43f, x + 63f, y + 86f), 6f, 6f, stroke)
        }
        val scale = (d / 3f).coerceIn(0.8f, 2.5f)
        for (i in 0..6) {
            fill.color = accent
            c.drawCircle((680f + i * 94f), 1010f, 5f * scale, fill)
        }
    }

    private fun indicators(c: Canvas, d: Float, colors: List<Int>) {
        val scale = (d / 3f).coerceIn(0.8f, 2.5f)
        for (side in 0..1) for (i in colors.indices) {
            fill.color = colors[i]
            fill.alpha = if (i == 0) 210 else 155
            val x = if (side == 0) 66f + i * 26f else 1854f - i * 26f
            c.drawCircle(x, 812f, (4f + (i % 2)) * scale, fill)
        }
        fill.alpha = 255
    }

    private fun reticle(c: Canvas, d: Float) {
        stroke.color = 0x7782D2E2
        stroke.strokeWidth = (2f * d).coerceIn(2f, 5f)
        val cx = 960f
        val cy = 440f
        c.drawCircle(cx, cy, 88f, stroke)
        c.drawCircle(cx, cy, 126f, stroke)
        c.drawLine(cx - 160f, cy, cx - 50f, cy, stroke)
        c.drawLine(cx + 50f, cy, cx + 160f, cy, stroke)
        c.drawLine(cx, cy - 160f, cx, cy - 50f, stroke)
        c.drawLine(cx, cy + 50f, cx, cy + 160f, stroke)
        for (i in 0..7) {
            val a = Math.PI * i / 4.0
            val x1 = cx + (126.0 * kotlin.math.cos(a)).toFloat()
            val y1 = cy + (126.0 * kotlin.math.sin(a)).toFloat()
            val x2 = cx + (143.0 * kotlin.math.cos(a)).toFloat()
            val y2 = cy + (143.0 * kotlin.math.sin(a)).toFloat()
            c.drawLine(x1, y1, x2, y2, stroke)
        }
    }

    private fun bracket(c: Canvas, x: Float, y: Float, sx: Float, sy: Float, color: Int) {
        stroke.color = color
        stroke.strokeWidth = 7f
        c.drawLine(x, y, x + sx * 80f, y, stroke)
        c.drawLine(x, y, x, y + sy * 54f, stroke)
    }

    private fun beam(c: Canvas, x1: Float, y1: Float, x2: Float, y2: Float, color: Int, width: Float) {
        stroke.color = 0xAA080B0E.toInt()
        stroke.strokeWidth = width + 8f
        c.drawLine(x1 + 2f, y1 + 3f, x2 + 2f, y2 + 3f, stroke)
        stroke.color = color
        stroke.strokeWidth = width
        c.drawLine(x1, y1, x2, y2, stroke)
        stroke.color = color or 0x22000000
        stroke.strokeWidth = (width * 0.18f).coerceAtLeast(2f)
        c.drawLine(x1, y1, x2, y2, stroke)
    }

    private fun polyFill(c: Canvas, color: Int, vararg xy: Float) {
        fill.style = Paint.Style.FILL
        fill.color = color
        c.drawPath(polygon(*xy), fill)
    }

    private fun polygon(vararg xy: Float): Path = Path().apply {
        if (xy.size < 6) return@apply
        moveTo(xy[0], xy[1])
        var i = 2
        while (i + 1 < xy.size) {
            lineTo(xy[i], xy[i + 1])
            i += 2
        }
        close()
    }
}
