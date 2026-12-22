package institute.castalia.atlas.player

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.IBinder
import android.os.SystemClock
import androidx.core.app.NotificationCompat
import institute.castalia.atlas.player.server.ParentServer

/** Captures the projector display so Astrarium's remote On Screen view can preview AirPlay input. */
class AirPlayScreenCaptureService : Service() {
    companion object {
        const val ACTION_START = "institute.castalia.atlas.player.airplay.START_CAPTURE"
        const val ACTION_STOP = "institute.castalia.atlas.player.airplay.STOP_CAPTURE"
        const val EXTRA_RESULT_CODE = "result_code"
        const val EXTRA_RESULT_DATA = "result_data"
        private const val CHANNEL_ID = "astrarium_airplay_viewfinder"
        private const val NOTIFICATION_ID = 7312
    }

    private var projection: MediaProjection? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var imageReader: ImageReader? = null
    private var worker: HandlerThread? = null
    private var workerHandler: Handler? = null
    private var lastPublishedAt = 0L

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopCapture()
            stopSelf(startId)
            return START_NOT_STICKY
        }
        if (projection != null) return START_STICKY

        val resultCode = intent?.getIntExtra(EXTRA_RESULT_CODE, 0) ?: 0
        @Suppress("DEPRECATION")
        val resultData = intent?.getParcelableExtra<Intent>(EXTRA_RESULT_DATA)
        if (resultCode == 0 || resultData == null) {
            stopSelf(startId)
            return START_NOT_STICKY
        }

        createNotificationChannel()
        val notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_menu_view)
            .setContentTitle("Astrarium screen viewfinder")
            .setContentText("Sharing preview is active on this projector")
            .setOngoing(true)
            .build()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }

        val manager = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        projection = runCatching { manager.getMediaProjection(resultCode, resultData) }
            .getOrElse {
                android.util.Log.e("AstrariumAirPlay", "Could not start display capture", it)
                stopSelf(startId)
                return START_NOT_STICKY
            }

        worker = HandlerThread("AstrariumAirPlayViewfinder").also { it.start() }
        workerHandler = Handler(worker!!.looper)
        val metrics = resources.displayMetrics
        val sourceWidth = metrics.widthPixels.coerceAtLeast(1)
        val sourceHeight = metrics.heightPixels.coerceAtLeast(1)
        val scale = (960f / sourceWidth).coerceAtMost(1f)
        val width = (sourceWidth * scale).toInt().coerceAtLeast(1)
        val height = (sourceHeight * scale).toInt().coerceAtLeast(1)
        imageReader = ImageReader.newInstance(width, height, PixelFormat.RGBA_8888, 3).also { reader ->
            reader.setOnImageAvailableListener({ source -> publishLatestFrame(source) }, workerHandler)
        }
        projection?.registerCallback(object : MediaProjection.Callback() {
            override fun onStop() {
                stopCapture()
                stopSelf()
            }
        }, workerHandler)
        virtualDisplay = projection?.createVirtualDisplay(
            "Astrarium AirPlay viewfinder",
            width,
            height,
            metrics.densityDpi,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
            imageReader?.surface,
            null,
            workerHandler
        )
        ParentServer.setExternalScreenCaptureActive(virtualDisplay != null)
        if (virtualDisplay == null) {
            stopCapture()
            stopSelf(startId)
            return START_NOT_STICKY
        }
        return START_STICKY
    }

    private fun publishLatestFrame(reader: ImageReader) {
        val image = runCatching { reader.acquireLatestImage() }.getOrNull() ?: return
        try {
            val now = SystemClock.elapsedRealtime()
            if (now - lastPublishedAt < 400L) return
            val plane = image.planes.firstOrNull() ?: return
            val pixelStride = plane.pixelStride
            if (pixelStride <= 0) return
            val paddedWidth = plane.rowStride / pixelStride
            val padded = Bitmap.createBitmap(paddedWidth, image.height, Bitmap.Config.ARGB_8888)
            try {
                plane.buffer.rewind()
                padded.copyPixelsFromBuffer(plane.buffer)
                val frame = if (paddedWidth == image.width) padded
                    else Bitmap.createBitmap(padded, 0, 0, image.width, image.height)
                try {
                    val bytes = java.io.ByteArrayOutputStream()
                    frame.compress(Bitmap.CompressFormat.JPEG, 76, bytes)
                    ParentServer.publishScreenFrame(bytes.toByteArray())
                    lastPublishedAt = now
                } finally {
                    if (frame !== padded) frame.recycle()
                }
            } finally {
                padded.recycle()
            }
        } catch (error: Exception) {
            android.util.Log.w("AstrariumAirPlay", "Could not publish viewfinder frame", error)
        } finally {
            image.close()
        }
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val manager = getSystemService(NotificationManager::class.java)
        manager.createNotificationChannel(
            NotificationChannel(CHANNEL_ID, "Astrarium AirPlay viewfinder", NotificationManager.IMPORTANCE_LOW)
        )
    }

    private fun stopCapture() {
        ParentServer.setExternalScreenCaptureActive(false)
        virtualDisplay?.release()
        virtualDisplay = null
        imageReader?.setOnImageAvailableListener(null, null)
        imageReader?.close()
        imageReader = null
        projection?.let { active ->
            runCatching { active.stop() }
        }
        projection = null
        worker?.quitSafely()
        worker = null
        workerHandler = null
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            stopForeground(STOP_FOREGROUND_REMOVE)
        } else {
            @Suppress("DEPRECATION")
            stopForeground(true)
        }
    }

    override fun onDestroy() {
        stopCapture()
        super.onDestroy()
    }
}
