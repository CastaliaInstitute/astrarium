package institute.castalia.atlas.player

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.view.Gravity
import android.view.View
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.TextView
import java.net.NetworkInterface
import java.util.Collections

/** Startup phone setup card. A CA QR bootstraps local TLS; the other QR opens this unit's PWA. */
class SetupQrView(context: Context) : FrameLayout(context) {
    private val qr: QrCodeView
    private val detail: TextView
    private val hint: TextView
    private val switch: TextView
    private val tagViews = ArrayList<ImageView>(4)
    private val title: TextView
    private val alignmentTagBase = if (android.os.Build.MODEL.contains("HY320", ignoreCase = true)) 111 else 1
    private val alignmentTagBitmaps by lazy {
        (alignmentTagBase until alignmentTagBase + 4).mapNotNull { id ->
            runCatching { context.assets.open("pwa/vendor/apriltag/tag36_11_%05d.png".format(id)).use(android.graphics.BitmapFactory::decodeStream) }.getOrNull()
        }
    }
    private var caUrl = ""
    private var alignUrl = ""
    // Keep the useful destination on screen after first-time trust setup. The
    // certificate is a one-time bootstrap; showing it by default makes every
    // later scan look like another profile download.
    private var showingCa = false
    private var dismiss: (() -> Unit)? = null

    init {
        setBackgroundColor(Color.rgb(10, 11, 16))
        isClickable = true
        val card = FrameLayout(context).apply {
            background = android.graphics.drawable.GradientDrawable().apply {
                setColor(Color.rgb(22, 24, 36)); cornerRadius = 24f
                setStroke(2, Color.rgb(242, 178, 92))
            }
        }
        addView(card, LayoutParams((380 * resources.displayMetrics.density).toInt(), LayoutParams.WRAP_CONTENT, Gravity.CENTER))
        title = TextView(context).apply {
            text = "ASTRARIUM · LOCAL PHONE SETUP"
            setTextColor(Color.rgb(242, 178, 92)); textSize = 18f; gravity = Gravity.CENTER
            setPadding(18, 20, 18, 8)
        }
        card.addView(title, LayoutParams(-1, -2, Gravity.TOP))
        qr = QrCodeView(context)
        val density = resources.displayMetrics.density
        card.addView(qr, LayoutParams((220 * density).toInt(), (220 * density).toInt(), Gravity.TOP or Gravity.CENTER_HORIZONTAL).apply { topMargin = (60 * density).toInt() })
        val tagSize = (72 * density).toInt()
        val tagPositions = listOf(
            Gravity.TOP or Gravity.LEFT, Gravity.TOP or Gravity.RIGHT,
            Gravity.BOTTOM or Gravity.RIGHT, Gravity.BOTTOM or Gravity.LEFT
        )
        tagPositions.forEachIndexed { index, gravity ->
            val tag = ImageView(context).apply {
                setImageBitmap(alignmentTagBitmaps.getOrNull(index))
                setBackgroundColor(Color.WHITE)
                scaleType = ImageView.ScaleType.FIT_XY
            }
            tagViews += tag
            addView(tag, LayoutParams(tagSize, tagSize, gravity).apply {
                val margin = (14 * density).toInt()
                leftMargin = margin; rightMargin = margin; topMargin = margin; bottomMargin = margin
            })
        }
        detail = TextView(context).apply {
            setTextColor(Color.LTGRAY); textSize = 12f; gravity = Gravity.CENTER
            setPadding(18, 0, 18, 4)
        }
        card.addView(detail, LayoutParams(-1, -2, Gravity.TOP).apply { topMargin = (286 * density).toInt() })
        hint = TextView(context).apply {
            setTextColor(Color.rgb(154, 163, 192)); textSize = 11f; gravity = Gravity.CENTER
            setPadding(18, 6, 18, 4)
        }
        card.addView(hint, LayoutParams(-1, -2, Gravity.TOP).apply { topMargin = (332 * density).toInt() })
        switch = TextView(context).apply {
            setTextColor(Color.rgb(242, 178, 92)); textSize = 13f; gravity = Gravity.CENTER
            setPadding(18, 8, 18, 16); isClickable = true
        }
        card.addView(switch, LayoutParams(-1, -2, Gravity.TOP).apply { topMargin = (408 * density).toInt() })
        switch.setOnClickListener { showQr(!showingCa) }
        tagViews.forEach { it.visibility = View.VISIBLE }
        setOnClickListener { visibility = View.GONE; dismiss?.invoke() }
    }

    fun show(ip: String?, tlsHost: String, onDismiss: () -> Unit) {
        val lanHost = ip ?: "astrarium.local"
        caUrl = "http://$lanHost:8080/astrarium-ca.crt"
        // Use the LAN address for browser navigation: some mobile DNS stacks do
        // not resolve arbitrary .local hostnames even when Bonjour finds peers.
        alignUrl = if (!ip.isNullOrBlank()) "https://$ip:8443/align?auto=1" else "https://$tlsHost:8443/align?auto=1"
        hint.text = "Scan the Align QR to open the local PWA. First time only, install\nthe projector certificate from phone settings, then return here.\nCamera and motion stay on your local Wi-Fi."
        showingCa = false
        showQr(false)
        visibility = View.VISIBLE
        tagViews.forEach { it.visibility = View.VISIBLE }
        dismiss = onDismiss
    }

    override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
        super.onSizeChanged(w, h, oldw, oldh)
        if (w <= 0 || h <= 0) return
        val size = (minOf(w, h) * .28f).toInt()
        val centerSize = (minOf(w, h) * .14f).toInt()
        val inset = (minOf(w, h) * 16f / 720f).toInt()
        tagViews.forEachIndexed { index, tag ->
            val params = tag.layoutParams as LayoutParams
            params.width = if (index == 4) centerSize else size
            params.height = if (index == 4) centerSize else size
            val markerSize = if (index == 4) centerSize else size
            alignmentTagBitmaps.getOrNull(index)?.let { bitmap -> tag.setImageBitmap(android.graphics.Bitmap.createScaledBitmap(bitmap, markerSize, markerSize, false)) }
            params.leftMargin = inset
            params.rightMargin = inset
            params.topMargin = inset
            params.bottomMargin = inset
            params.gravity = when (index) {
                0 -> Gravity.TOP or Gravity.LEFT
                1 -> Gravity.TOP or Gravity.RIGHT
                2 -> Gravity.BOTTOM or Gravity.RIGHT
                3 -> Gravity.BOTTOM or Gravity.LEFT
                else -> Gravity.CENTER
            }
            tag.layoutParams = params
        }
    }

    fun showAlignmentTarget() {
        if (showingCa) return
        getChildAt(0)?.visibility = View.GONE
        tagViews.forEach { it.visibility = View.VISIBLE }
    }

    fun showSetupQr() {
        showQr(false)
        visibility = View.VISIBLE
        tagViews.forEach { it.visibility = View.VISIBLE }
    }

    private fun showQr(certificate: Boolean) {
        showingCa = certificate
        getChildAt(0)?.visibility = View.VISIBLE
        title.text = "ASTRARIUM · LOCAL PHONE SETUP"
        tagViews.forEach { it.visibility = View.VISIBLE }
        qr.setUrl(if (certificate) caUrl else alignUrl)
        detail.text = if (certificate) "First-time phone certificate: $caUrl" else "Local alignment PWA: $alignUrl"
        switch.text = if (certificate) "Show Align QR  →" else "First-time setup: show certificate QR  →"
    }

    class QrCodeView(context: Context) : View(context) {
        private val paint = Paint(Paint.ANTI_ALIAS_FLAG)
        private var modules = emptyArray<BooleanArray>()

        fun createBitmap(url: String, sizePx: Int): android.graphics.Bitmap {
            val code = encodeQrByteMode(url)
            val bitmap = android.graphics.Bitmap.createBitmap(sizePx, sizePx, android.graphics.Bitmap.Config.ARGB_8888)
            val canvas = Canvas(bitmap)
            canvas.drawColor(Color.WHITE)
            val modulePaint = Paint().apply { color = Color.BLACK; isAntiAlias = false; isFilterBitmap = false }
            val scale = sizePx.toFloat() / (code.size + 8)
            for (y in code.indices) for (x in code.indices) if (code[y][x]) {
                canvas.drawRect((x + 4) * scale, (y + 4) * scale, (x + 5) * scale + .5f, (y + 5) * scale + .5f, modulePaint)
            }
            return bitmap
        }

        fun setUrl(url: String) {
            modules = encodeQrByteMode(url)
            invalidate()
        }

        override fun onDraw(canvas: Canvas) {
            super.onDraw(canvas)
            canvas.drawColor(Color.WHITE)
            if (modules.isEmpty()) return
            val size = modules.size + 8
            val scale = width.toFloat() / size
            paint.color = Color.BLACK
            for (y in modules.indices) for (x in modules.indices) {
                if (modules[y][x]) canvas.drawRect((x + 4) * scale, (y + 4) * scale, (x + 5) * scale + .25f, (y + 5) * scale + .25f, paint)
            }
        }

        // QR Code Model 2, byte mode, error correction level L, versions 1–5.
        private fun encodeQrByteMode(value: String): Array<BooleanArray> {
            val bytes = value.toByteArray(Charsets.UTF_8)
            val versions = listOf(17, 32, 53, 78, 106)
            val versionIndex = versions.indexOfFirst { bytes.size <= it }
            require(versionIndex >= 0) { "QR URL exceeds local setup QR capacity" }
            val version = versionIndex + 1
            val dataCodewords = listOf(19, 34, 55, 80, 108)[version - 1]
            val eccCodewords = listOf(7, 10, 15, 20, 26)[version - 1]
            val bits = ArrayList<Int>(dataCodewords * 8)
            fun append(n: Int, count: Int) { for (i in count - 1 downTo 0) bits.add((n ushr i) and 1) }
            append(0b0100, 4); append(bytes.size, 8)
            bytes.forEach { append(it.toInt() and 255, 8) }
            repeat(minOf(4, dataCodewords * 8 - bits.size)) { bits.add(0) }
            while (bits.size % 8 != 0) bits.add(0)
            val data = ByteArray(dataCodewords)
            for (i in data.indices) { var b = 0; for (j in 0..7) b = (b shl 1) or bits.getOrElse(i * 8 + j) { 0 }; data[i] = b.toByte() }
            var pad = 0xEC
            var di = bits.size / 8
            while (di < data.size) { data[di++] = pad.toByte(); pad = if (pad == 0xEC) 0x11 else 0xEC }
            val all = data + reedSolomon(data, eccCodewords)
            val count = 17 + 4 * version
            val matrix = Array(count) { BooleanArray(count) }
            val reserved = Array(count) { BooleanArray(count) }
            fun set(x: Int, y: Int, value: Boolean) { if (x in 0 until count && y in 0 until count) { matrix[y][x] = value; reserved[y][x] = true } }
            fun finder(x0: Int, y0: Int) { for (dy in -1..7) for (dx in -1..7) {
                val x=x0+dx; val y=y0+dy
                val on=dx in 0..6 && dy in 0..6 && (dx==0||dx==6||dy==0||dy==6||(dx in 2..4&&dy in 2..4))
                set(x,y,on)
            } }
            finder(0,0); finder(count-7,0); finder(0,count-7)
            for (i in 8 until count-8) { set(i,6,i%2==0); set(6,i,i%2==0) }
            val centers = when(version) { 1 -> emptyList(); 2 -> listOf(6,18); 3 -> listOf(6,22); 4 -> listOf(6,26); else -> listOf(6,30) }
            for (cy in centers) for (cx in centers) {
                if (reserved[cy][cx]) continue
                for (dy in -2..2) for (dx in -2..2) set(cx+dx,cy+dy,maxOf(kotlin.math.abs(dx),kotlin.math.abs(dy))!=1)
            }
            val formatData = 0b01 shl 3
            var rem = formatData shl 10
            for (i in 14 downTo 10) if (((rem ushr i) and 1) != 0) rem = rem xor (0x537 shl (i-10))
            val format = ((formatData shl 10) or rem) xor 0x5412
            fun formatBit(i: Int) = ((format ushr i) and 1) != 0
            for (i in 0..5) set(8,i,formatBit(i)); set(8,7,formatBit(6)); set(8,8,formatBit(7)); set(7,8,formatBit(8))
            for (i in 9..14) set(14-i,8,formatBit(i))
            for (i in 0..7) set(count-1-i,8,formatBit(i))
            for (i in 8..14) set(8,count-15+i,formatBit(i))
            set(8,count-8,true)
            var bitIndex=0; var right=count-1; var upward=true
            while (right>0) {
                if (right==6) right--
                for (vert in 0 until count) {
                    val y=if(upward) count-1-vert else vert
                    for (offset in 0..1) {
                        val x=right-offset
                        if (!reserved[y][x]) {
                            val raw=if(bitIndex<all.size*8) ((all[bitIndex/8].toInt() ushr (7-bitIndex%8)) and 1)!=0 else false
                            matrix[y][x]=raw xor ((x+y)%2==0); bitIndex++
                        }
                    }
                }
                upward=!upward; right-=2
            }
            return matrix
        }

        private fun reedSolomon(data: ByteArray, degree: Int): ByteArray {
            val exp=IntArray(512); val log=IntArray(256); var x=1
            for(i in 0..254){exp[i]=x;log[x]=i;x=x shl 1;if(x and 0x100!=0)x=x xor 0x11D}
            for(i in 255 until exp.size)exp[i]=exp[i-255]
            fun mul(a:Int,b:Int)=if(a==0||b==0)0 else exp[log[a]+log[b]]
            var poly=intArrayOf(1)
            for(i in 0 until degree){val next=IntArray(poly.size+1);for(j in poly.indices){next[j]=next[j] xor poly[j];next[j+1]=next[j+1] xor mul(poly[j],exp[i])};poly=next}
            val rem=IntArray(degree)
            for(byte in data){val factor=(byte.toInt() and 255) xor rem[0];for(i in 0 until degree-1)rem[i]=rem[i+1] xor mul(poly[i+1],factor);rem[degree-1]=mul(poly[degree],factor)}
            return ByteArray(degree){rem[it].toByte()}
        }
    }

    companion object {
        fun localIpv4(): String? = runCatching {
            Collections.list(NetworkInterface.getNetworkInterfaces()).firstOrNull { nif ->
                nif.isUp && !nif.isLoopback && (nif.name.startsWith("wlan") || nif.name.startsWith("eth"))
            }?.let { nif -> Collections.list(nif.inetAddresses).firstOrNull { it is java.net.Inet4Address && !it.isLoopbackAddress }?.hostAddress }
                ?: Collections.list(NetworkInterface.getNetworkInterfaces()).asSequence().filter { it.isUp && !it.isLoopback }
                    .flatMap { Collections.list(it.inetAddresses).asSequence() }.firstOrNull { it is java.net.Inet4Address && !it.isLoopbackAddress }?.hostAddress
        }.getOrNull()
    }
}
